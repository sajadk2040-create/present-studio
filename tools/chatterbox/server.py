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
  python tools/chatterbox/server.py            # فقط همین رایانه (127.0.0.1)
  python tools/chatterbox/server.py --lan      # برای موبایل روی همان وای‌فای (0.0.0.0)
  uvicorn server:app --host 127.0.0.1 --port 8765
"""

from __future__ import annotations

import io
import os
import shutil
import tempfile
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

from fastapi import FastAPI, File, Form, HTTPException, UploadFile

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

# ---------------------------------------------------------------- صداها
# فهرست صداهای مخزن مدل (نمونه‌های رسمی همان ریپو). هر نمونه به‌عنوان
# «صدای مرجع» برای کلون‌سازی صفر-شات استفاده می‌شود؛ نخستین بار از
# huggingface دانلود و در پوشه‌ی voices ذخیره می‌شود.
VOICE_CATALOG = [
    {
        "id": "mana",
        "file": "samples/01_mana_cinema.wav",
        "label": "مانا — استودیویی / رسمی",
        "detail": "گویندگی خبری و روایت رسمی، دیکسیون استودیویی",
        "exaggeration": 0.40,
    },
    {
        "id": "tahami",
        "file": "samples/02_tahami_long_ezafe.wav",
        "label": "ابوالحسن تهامی — دوبلور",
        "detail": "صدای گرم دوبله، مناسب متن بلند و چندپاراگرافی",
        "exaggeration": 0.46,
    },
    {
        "id": "medghalchi",
        "file": "samples/03_medghalchi_epic.wav",
        "label": "نصرالله مدقالچی — حماسی",
        "detail": "روایت حماسی و سینمایی با طنین قوی",
        "exaggeration": 0.52,
    },
    {
        "id": "yakideh",
        "file": "samples/04_yakideh_drama.wav",
        "label": "منوچهر یکیده — دراماتیک",
        "detail": "لحن درام و تعلیق، مناسب روایت داستانی",
        "exaggeration": 0.50,
    },
    {
        "id": "shokoofandeh",
        "file": "samples/05_shokoofandeh_expressive.wav",
        "label": "زهره شکوفنده — محاوره‌ای و هیجانی",
        "detail": "گفتار روزمره با هیجان بالا و لحن صمیمی",
        "exaggeration": 0.62,
    },
    {
        "id": "conversational",
        "file": "samples/06_conversational_numbers.wav",
        "label": "محاوره‌ای — اعداد و پرسش",
        "detail": "مناسب جمله‌های گفتاری، قیمت و عدد فارسی",
        "exaggeration": 0.54,
    },
]

VOICE_BY_ID = {voice["id"]: voice for voice in VOICE_CATALOG}
# حداکثر طول نمونه‌ی مرجع (ثانیه)؛ نمونه‌ی بلند، استنتاج را کند می‌کند
REFERENCE_MAX_SEC = 10.0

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


def _voice_url(file: str) -> str:
    return f"https://huggingface.co/{MODEL_REPO}/resolve/main/{file}"


def _trim_reference(path: Path) -> None:
    """نمونه‌ی مرجع را به REFERENCE_MAX_SEC کوتاه می‌کند (اگر soundfile هست)."""
    if sf is None or np is None:
        return
    try:
        data, rate = sf.read(str(path), dtype="float32")
        limit = int(REFERENCE_MAX_SEC * rate)
        if len(data) > limit:
            sf.write(str(path), data[:limit], rate)
    except Exception as exc:  # noqa: BLE001 - کوتاه‌کردن اختیاری است
        print(f"[chatterbox] trim failed: {exc}", flush=True)


def ensure_voice(voice_id: str) -> Optional[Path]:
    """فایل نمونه‌ی صدای کاتالوگ را (یک‌بار) دانلود می‌کند."""
    entry = VOICE_BY_ID.get(voice_id)
    if not entry:
        return None
    target = VOICES_DIR / f"{voice_id}.wav"
    if target.exists() and target.stat().st_size > 1024:
        return target
    VOICES_DIR.mkdir(parents=True, exist_ok=True)
    try:
        from huggingface_hub import hf_hub_download

        downloaded = hf_hub_download(MODEL_REPO, entry["file"])
        target.write_bytes(Path(downloaded).read_bytes())
    except Exception:  # noqa: BLE001 - بدون huggingface_hub هم باید کار کند
        import urllib.request

        with urllib.request.urlopen(_voice_url(entry["file"]), timeout=30) as response:
            target.write_bytes(response.read())
    _trim_reference(target)
    print(f"[chatterbox] voice ready: {voice_id} ({target.stat().st_size} bytes)", flush=True)
    return target


def voice_list() -> List[dict]:
    """فهرست صداها برای رابط کاربری: کاتالوگ + هر فایل دستی در پوشه‌ی voices."""
    voices: List[dict] = []
    for entry in VOICE_CATALOG:
        path = VOICES_DIR / f"{entry['id']}.wav"
        voices.append({**entry, "ready": path.exists() and path.stat().st_size > 1024})
    known = {voice["id"] for voice in voices}
    if VOICES_DIR.exists():
        for file in sorted(VOICES_DIR.glob("*.wav")):
            if file.stem in known or file.stem == "default":
                continue
            voices.append(
                {
                    "id": file.stem,
                    "label": file.stem,
                    "detail": "نمونه‌ی صوتی دستی در پوشه‌ی voices",
                    "exaggeration": None,
                    "ready": True,
                }
            )
    return voices


def _voice_path(voice: Optional[str]) -> Optional[str]:
    """مسیر فایل نمونه‌ی صدا برای کلون‌سازی؛ None یعنی صدای پیش‌فرض مدل."""
    if not voice:
        default = VOICES_DIR / "default.wav"
        return str(default) if default.exists() else None
    if voice in VOICE_BY_ID:
        try:
            path = ensure_voice(voice)
        except Exception as exc:  # noqa: BLE001 - شبکه/دسترسی
            raise HTTPException(
                status_code=503,
                detail=f"نمونه‌ی صدا دانلود نشد ({exc})",
            ) from exc
        if path is None:
            raise HTTPException(status_code=503, detail="نمونه‌ی صدا دانلود نشد")
        return str(path)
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


# ---------------------------------------------------------------------------
# گفتار به متن (از ۱٫۷۹٫۰) — اختیاری
#
# اگر faster-whisper نصب باشد، فایل صدا/ویدیوی کلیپ را می‌شنود و متن زمان‌دار
# می‌دهد. اگر نصب نباشد، /stt با کد ۵۰۱ و توضیح فارسی جواب می‌دهد و برنامه
# مسیر «فایل زیرنویس» را پیشنهاد می‌کند.
# ---------------------------------------------------------------------------

_STT: dict = {"model": None, "error": None, "tried": False}


def _stt_model():
    if _STT["tried"]:
        return _STT["model"]
    _STT["tried"] = True
    try:
        from faster_whisper import WhisperModel  # type: ignore

        size = os.environ.get("STT_MODEL", "small")
        device = os.environ.get("STT_DEVICE", "auto")
        _STT["model"] = WhisperModel(size, device=device, compute_type="int8")
        print(f"[chatterbox] stt model ready: {size}", flush=True)
    except Exception as exc:  # noqa: BLE001
        _STT["error"] = str(exc)
        print(f"[chatterbox] stt disabled: {exc}", flush=True)
    return _STT["model"]


@app.post("/stt")
async def stt(file: UploadFile = File(...), language: str = Form("fa")) -> dict:
    model = _stt_model()
    if model is None:
        raise HTTPException(
            status_code=501,
            detail="مدل گفتار-به-متن نصب نیست؛ pip install faster-whisper",
        )
    suffix = Path(file.filename or "clip.mp4").suffix or ".mp4"
    temporary = Path(tempfile.mkdtemp(prefix="stt-")) / f"input{suffix}"
    try:
        with temporary.open("wb") as handle:
            shutil.copyfileobj(file.file, handle)
        segments, info = model.transcribe(
            str(temporary),
            language=(language or "fa"),
            vad_filter=True,
            beam_size=5,
        )
        cues = []
        for segment in segments:
            text = (segment.text or "").strip()
            if not text:
                continue
            cues.append(
                {
                    "start": round(float(segment.start), 3),
                    "end": round(float(segment.end), 3),
                    "text": text,
                }
            )
        return {
            "ok": True,
            "cues": cues,
            "language": getattr(info, "language", language),
            "duration": round(float(getattr(info, "duration", 0) or 0), 3),
        }
    finally:
        shutil.rmtree(temporary.parent, ignore_errors=True)


@app.get("/health")
def health() -> dict:
    return {
        "ok": True,
        "ready": STATE["ready"],
        "kind": STATE["kind"],
        "device": STATE["device"],
        "model": MODEL_REPO,
        "error": STATE["error"],
        "voices": voice_list(),
        "fallback": _espeak.status() if _espeak else None,
        "edge": _edge.available() if _edge else False,
        "espeak": _espeak.available() if _espeak else False,
        "stt": _stt_model() is not None,
        "stt_model": os.environ.get("STT_MODEL", "small") if _STT["model"] is not None else None,
        "stt_error": _STT["error"],
    }


@app.get("/voices")
def voices(download: int = 0) -> dict:
    """فهرست صداهای مدل؛ با ?download=1 همه‌ی نمونه‌ها گرفته و آماده می‌شوند."""
    if download:
        for entry in VOICE_CATALOG:
            try:
                ensure_voice(entry["id"])
            except Exception as exc:  # noqa: BLE001 - بقیه ادامه می‌یابند
                print(f"[chatterbox] voice {entry['id']} failed: {exc}", flush=True)
    return {"ok": True, "model": MODEL_REPO, "voices": voice_list()}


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


def lan_addresses(port: int) -> list[str]:
    """نشانی‌های قابل استفاده از موبایل روی همین شبکه (IPv4)"""
    import socket

    out: list[str] = []
    try:
        host = socket.gethostname()
        for info in socket.getaddrinfo(host, None, socket.AF_INET):
            ip = info[4][0]
            if ip and not ip.startswith("127.") and ip not in [u.split("//")[1].split(":")[0] for u in out]:
                out.append(f"http://{ip}:{port}")
    except OSError:
        pass
    if not out:
        try:
            probe = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
            probe.connect(("8.8.8.8", 80))
            out.append(f"http://{probe.getsockname()[0]}:{port}")
            probe.close()
        except OSError:
            pass
    return out


def startup_banner(host: str, port: int, app_port: int = 5173) -> str:
    lines = ["", "=" * 62, "سرور گفتار فارسی پریزنتیشن استودیو", f"  روی این رایانه : http://127.0.0.1:{port}"]
    if host not in ("127.0.0.1", "localhost"):
        for url in lan_addresses(port):
            lines.append(f"  روی موبایل/شبکه: {url}")
        lines.append("")
        lines.append(f"  اپلیکیشن را هم روی شبکه باز کنید: http://<همین-IP>:{app_port}")
        lines.append("  در موبایل: تب نریشن ← موتور «سرور Chatterbox» ← آدرس سرور را")
        lines.append("  با همان نشانی شبکه بگذارید (۱۲۷٫۰٫۰٫۱ در گوشی یعنی خود گوشی).")
    else:
        lines.append("  برای موبایل: python tools/chatterbox/server.py --lan")
    lines.append("=" * 62)
    lines.append("")
    return "\n".join(lines)


def main(argv: list[str] | None = None) -> None:
    import argparse

    import uvicorn

    parser = argparse.ArgumentParser(description="سرور گفتار Chatterbox فارسی")
    parser.add_argument("--lan", action="store_true", help="باز کردن سرور روی شبکه‌ی محلی برای موبایل")
    parser.add_argument("--host", default=None, help="آدرس اتصال (پیش‌فرض 127.0.0.1)")
    parser.add_argument("--port", type=int, default=8765, help="پورت (پیش‌فرض 8765)")
    parser.add_argument("--app-port", type=int, default=5173, help="پورت اپلیکیشن وب برای نمایش در راهنما")
    args = parser.parse_args(argv)

    host = args.host or ("0.0.0.0" if args.lan else "127.0.0.1")
    print(startup_banner(host, args.port, args.app_port), flush=True)
    uvicorn.run(app, host=host, port=args.port)


if __name__ == "__main__":
    main()
