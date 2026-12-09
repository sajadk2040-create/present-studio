"""گفتار فارسیِ سبک با eSpeak NG (بدون torch و بدون مدل).

سرور اصلی گفتار به مدل Chatterbox و torch نیاز دارد. اگر آن‌ها نصب نباشند، این
ماژول با کتابخانه‌ی `libespeak-ng` (بسته‌ی `espeakng-loader` از PyPI که خودش
داده‌ی زبان‌ها از جمله فارسی را همراه دارد) یک WAV می‌سازد. صدای رباتیک است ولی
«خواندن متن» را در محیط‌هایی که مدل سنگین در دسترس نیست کار می‌اندازد.
"""

from __future__ import annotations

import ctypes
import io
import threading
import wave
from typing import Optional

# مقادیر ثابتِ هدر espeak-ng
AUDIO_OUTPUT_RETRIEVAL = 1
POS_CHARACTER = 1
CHARS_UTF8 = 1

_CALLBACK = ctypes.CFUNCTYPE(
    ctypes.c_int, ctypes.POINTER(ctypes.c_short), ctypes.c_int, ctypes.c_void_p
)

_lock = threading.Lock()
_state: dict = {"lib": None, "rate": 0, "voice": None, "error": None, "chunks": []}


def available() -> bool:
    """آیا کتابخانه و داده‌ی eSpeak در دسترس است؟"""
    try:
        import espeakng_loader  # noqa: F401
    except Exception:  # noqa: BLE001
        return False
    return True


def _init() -> bool:
    if _state["lib"] is not None:
        return True
    if _state["error"]:
        return False
    try:
        import os

        import espeakng_loader

        lib = ctypes.CDLL(espeakng_loader.get_library_path())
        base = os.path.dirname(str(espeakng_loader.get_data_path())).encode()
        lib.espeak_Initialize.restype = ctypes.c_int
        rate = lib.espeak_Initialize(AUDIO_OUTPUT_RETRIEVAL, 0, base, 0)
        if rate <= 0:
            raise RuntimeError("espeak_Initialize ناموفق بود")

        def _collect(pcm, count, _events):
            if pcm and count:
                _state["chunks"].append(ctypes.string_at(pcm, count * 2))
            return 0

        callback = _CALLBACK(_collect)
        lib.espeak_SetSynthCallback(callback)
        _state.update(lib=lib, rate=rate, voice=callback)
        return True
    except Exception as exc:  # noqa: BLE001
        _state["error"] = f"{type(exc).__name__}: {exc}"
        return False


def error() -> Optional[str]:
    return _state["error"]


def status() -> dict:
    ok = available() and (_state["lib"] is not None or _state["error"] is None)
    return {
        "available": available(),
        "ready": _state["lib"] is not None,
        "rate": _state["rate"],
        "error": _state["error"],
    }


def synthesize_wav(text: str, voice: str = "fa", speed: int = 165) -> bytes:
    """متن را می‌خواند و بایت‌های یک فایل WAV برمی‌گرداند."""
    if not _init():
        raise RuntimeError(_state["error"] or "eSpeak در دسترس نیست")
    lib = _state["lib"]
    with _lock:
        lib.espeak_SetVoiceByName(voice.encode())
        try:
            lib.espeak_SetParameter(1, int(speed), 0)  # espeakRATE
        except Exception:  # noqa: BLE001
            pass
        _state["chunks"] = []
        payload = text.encode("utf-8")
        lib.espeak_Synth(payload, len(payload) + 1, 0, POS_CHARACTER, 0, CHARS_UTF8, None, None, None)
        lib.espeak_Synchronize()
        pcm = b"".join(_state["chunks"])
        _state["chunks"] = []
    buffer = io.BytesIO()
    with wave.open(buffer, "wb") as wav:
        wav.setnchannels(1)
        wav.setsampwidth(2)
        wav.setframerate(_state["rate"] or 22050)
        wav.writeframes(pcm)
    return buffer.getvalue()
