"""
سرور محلی تبدیل متن به گفتار فارسی برای «پریزنتیشن استودیو».

مدل: ramin-mahmoodi/Chatterbox-Persian-Expressive (مجوز MIT)
  https://huggingface.co/ramin-mahmoodi/Chatterbox-Persian-Expressive

نحوه‌ی کار:
  - مدل یک بار در حافظه بارگذاری می‌شود (اگر روی GPU باشید سریع است).
  - برنامه با درخواست POST /tts متن را می‌فرستد و فایل WAV می‌گیرد.
  - اگر فایل persian_tts_engine.py کنار همین فایل باشد، از موتور کامل
    (با تشخیص کسره و چانک‌بندی هوشمند) استفاده می‌شود؛ در غیر این صورت
    از خود chatterbox-tts با همان چک‌پوینت فارسی استفاده می‌کنیم.

اجرا:
  pip install -r requirements.txt
  uvicorn server:app --host 127.0.0.1 --port 8765
"""

from __future__ import annotations

import io
import threading
from pathlib import Path
from typing import List, Optional

try:  # numpy فقط برای مسیر مدل سنگین لازم است
    import numpy as np
except Exception:  # noqa: BLE001
    np = None  # type: ignore[assignment]

try:
    import soundfile as sf
except Exception:  # noqa: BLE001
    sf = None  # type: ignore[assignment]

from fastapi import FastAPI, HTTPException

try:  # جایگزین سبک گفتار (بدون torch)
    import espeak_fallback as _espeak
except Exception:  # noqa: BLE001 - اختیاری است
    _espeak = None  # type: ignore[assignment]

try:  # گفتار عصبیِ طبیعی (بدون کلید، نیازمند اینترنت)
    import edge_fallback as _edge
except Exception:  # noqa: BLE001 - اختیاری است
    _edge = None  # type: ignore[assignment]
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response
from pydantic import BaseModel, Field

MODEL_REPO = "ramin-mahmoodi/Chatterbox-Persian-Expressive"
CKPT_NAME = "t3_fa_expressive.safetensors"
SAMPLE_RATE = 24000

BASE_DIR = Path(__file__).resolve().parent
VOICES_DIR = BASE_DIR / "voices"
ENGINE_FILE = BASE_DIR / "persian_tts_engine.py"

STATE = {
    "model": None,
    "kind": None,
    "device": "cpu",
    "ready": False,
    "error": None,
}
LOAD_LOCK = threading.Lock()
SYNTH_LOCK = threading.Lock()


# ---------------------------------------------------------------- models


class TTSRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=4000)
    voice: Optional[str] = None
    exaggeration: float = 0.5
    cfg_weight: float = 0.5
    temperature: float = 0.6
    repetition_penalty: float = 1.6


def _voice_path(voice: Optional[str]) -> Optional[str]:
    """مسیر فایل نمونه‌ی صدا برای کلون‌سازی؛ None یعنی صدای پیش‌فرض مدل."""
    if not voice:
        default = VOICES_DIR / "default.wav"
        return str(default) if default.exists() else None
    candidate = (VOICES_DIR / Path(voice).name).resolve()
    if not str(candidate).startswith(str(VOICES_DIR.resolve())):
        raise HTTPException(status_code=400, detail="مسیر صدا معتبر نیست")
    if not candidate.exists():
        raise HTTPException(status_code=404, detail="فایل صدا پیدا نشد")
    return str(candidate)


def _chunk(text: str, size: int = 240) -> List[str]:
    """تقسیم متن بلند به تکه‌های کوتاه روی مرز جمله/کلمه."""
    text = " ".join(text.split())
    if len(text) <= size:
        return [text] if text else []
    parts: List[str] = []
    rest = text
    while len(rest) > size:
        cut = -1
        for mark in ("۔", ".", "؟", "!", "؛", "،", " "):
            found = rest.rfind(mark, 0, size)
            if found > size * 0.4:
                cut = found + 1
                break
        if cut < 0:
            cut = size
        parts.append(rest[:cut].strip())
        rest = rest[cut:].strip()
    if rest:
        parts.append(rest)
    return [part for part in parts if part]


def load_model() -> None:
    """بارگذاری تنبل مدل؛ خطاها در /health گزارش می‌شوند."""
    with LOAD_LOCK:
        if STATE["ready"] or STATE["error"]:
            return
        try:
            import torch
            from huggingface_hub import hf_hub_download

            device = "cuda" if torch.cuda.is_available() else "cpu"
            STATE["device"] = device
            checkpoint = hf_hub_download(MODEL_REPO, CKPT_NAME)

            if ENGINE_FILE.exists():
                from persian_tts_engine import PersianCommercialTTS  # type: ignore

                tts = PersianCommercialTTS(checkpoint, device=device, load_ezafe=False)
                STATE.update(model=tts, kind="engine")
            else:
                from chatterbox.mtl_tts import ChatterboxMultilingualTTS  # type: ignore
                from safetensors.torch import load_file  # type: ignore

                model = ChatterboxMultilingualTTS.from_pretrained(device=device)
                weights = load_file(checkpoint, device="cpu")
                model.t3.load_state_dict(weights, strict=True)
                model.t3.eval()
                STATE.update(model=model, kind="vanilla")

            STATE["ready"] = True
            STATE["error"] = None
            print(f"[chatterbox] model ready ({STATE['kind']} on {device})", flush=True)
        except Exception as exc:  # noqa: BLE001 - خطا برای کاربر نمایش داده می‌شود
            STATE["error"] = f"{type(exc).__name__}: {exc}"
            print(f"[chatterbox] load failed: {STATE['error']}", flush=True)
            # جایگزین‌ها: اول گفتار عصبی edge-tts (طبیعی، نیازمند اینترنت) و
            # بعد eSpeak (کاملاً آفلاین، رباتیک). هیچ‌کدام مدل سنگین لازم ندارند.
            kind = None
            if _edge and _edge.available():
                # آزمایش کوتاه: اگر شبکه بسته باشد، همان اول eSpeak انتخاب شود
                try:
                    _edge.synthesize("سلام", timeout=4.0)
                    kind = "edge"
                except Exception as edge_error:  # noqa: BLE001
                    print(f"[chatterbox] edge unavailable: {edge_error}", flush=True)
            if kind is None and _espeak and _espeak.available():
                kind = "espeak"
            if kind:
                STATE.update(ready=True, kind=kind, error=None)
                print(f"[chatterbox] using {kind} fallback", flush=True)


def synthesize(req: TTSRequest) -> np.ndarray:
    model = STATE["model"]
    if not STATE["ready"] or model is None:
        raise HTTPException(status_code=503, detail=STATE["error"] or "مدل هنوز آماده نیست")
    prompt = _voice_path(req.voice)
    pieces: List[np.ndarray] = []

    with SYNTH_LOCK:
        for chunk in _chunk(req.text):
            if STATE["kind"] == "engine":
                wav = model.synthesize(
                    chunk,
                    audio_prompt_path=prompt,
                    exaggeration=req.exaggeration,
                    cfg_weight=req.cfg_weight,
                    temperature=req.temperature,
                    auto_ezafe=False,
                )
                audio = np.asarray(wav, dtype=np.float32).reshape(-1)
            else:
                import torch

                out = model.generate(
                    chunk,
                    language_id=None,
                    audio_prompt_path=prompt,
                    exaggeration=req.exaggeration,
                    cfg_weight=req.cfg_weight,
                    temperature=req.temperature,
                    repetition_penalty=req.repetition_penalty,
                )
                audio = out.squeeze().cpu().numpy().astype(np.float32, copy=False)
            pieces.append(audio)
            pieces.append(np.zeros(int(SAMPLE_RATE * 0.18), dtype=np.float32))

    if not pieces:
        raise HTTPException(status_code=400, detail="متنی برای خواندن پیدا نشد")
    merged = np.concatenate(pieces[:-1])
    peak = float(np.max(np.abs(merged))) if merged.size else 0.0
    if peak > 1.0:
        merged = merged / peak
    return merged


# ---------------------------------------------------------------- app


app = FastAPI(title="Present Studio · Chatterbox Persian TTS", version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
    allow_credentials=False,
    max_age=600,
)


@app.middleware("http")
async def private_network_headers(request, call_next):
    """اجازه‌ی دسترسی از صفحه‌های عمومی (https) به سرور محلی.

    کروم برای درخواست از یک سایت عمومی به شبکه‌ی محلی (Private Network Access)
    این هدر را در پاسخ پیش‌پرواز (OPTIONS) می‌خواهد؛ بدون آن، برنامه‌ای که روی
    https باز شده باشد نمی‌تواند به 127.0.0.1 وصل شود.
    """
    if request.method == "OPTIONS":
        response = Response(status_code=204)
    else:
        response = await call_next(request)
    response.headers["Access-Control-Allow-Private-Network"] = "true"
    response.headers["Access-Control-Allow-Origin"] = "*"
    response.headers["Access-Control-Allow-Headers"] = "*"
    response.headers["Access-Control-Allow-Methods"] = "*"
    return response


@app.on_event("startup")
def _startup() -> None:
    threading.Thread(target=load_model, daemon=True).start()


@app.get("/health")
def health() -> dict:
    voices = []
    if VOICES_DIR.exists():
        for file in sorted(VOICES_DIR.glob("*.wav")):
            voices.append({"id": file.name, "label": file.stem})
    return {
        "ok": True,
        "ready": STATE["ready"],
        "kind": STATE["kind"],
        "device": STATE["device"],
        "model": MODEL_REPO,
        "error": STATE["error"],
        "voices": voices,
        "fallback": _espeak.status() if _espeak else None,
        "edge": _edge.available() if _edge else False,
        "espeak": _espeak.available() if _espeak else False,
    }


@app.get("/voices")
def voices() -> dict:
    return health()


@app.post("/tts")
def tts(req: TTSRequest) -> Response:
    if STATE["kind"] == "edge" and _edge:
        try:
            data = _edge.synthesize(req.text, rate=1.0)
            return Response(
                content=data,
                media_type="audio/mpeg",
                headers={"Cache-Control": "no-store"},
            )
        except Exception as exc:  # noqa: BLE001 - شبکه بسته است: برو سراغ eSpeak
            print(f"[chatterbox] edge failed → espeak: {exc}", flush=True)
            if _espeak and _espeak.available():
                STATE["kind"] = "espeak"
            else:
                raise HTTPException(status_code=502, detail=f"edge-tts: {exc}") from exc
    if STATE["kind"] == "espeak" and _espeak:
        try:
            data = _espeak.synthesize_wav(req.text)
            return Response(
                content=data,
                media_type="audio/wav",
                headers={"Cache-Control": "no-store"},
            )
        except Exception as exc:  # noqa: BLE001
            raise HTTPException(status_code=500, detail=f"eSpeak: {exc}") from exc
    audio = synthesize(req)
    buffer = io.BytesIO()
    sf.write(buffer, audio, SAMPLE_RATE, format="WAV", subtype="PCM_16")
    return Response(
        content=buffer.getvalue(),
        media_type="audio/wav",
        headers={"Cache-Control": "no-store"},
    )


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host="127.0.0.1", port=8765)
