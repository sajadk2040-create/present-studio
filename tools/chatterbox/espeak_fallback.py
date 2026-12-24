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


_ONES = ["صفر", "یک", "دو", "سه", "چهار", "پنج", "شش", "هفت", "هشت", "نه"]
_TEENS = [
    "ده", "یازده", "دوازده", "سیزده", "چهارده", "پانزده", "شانزده", "هفده", "هجده", "نوزده",
]
_TENS = ["", "", "بیست", "سی", "چهل", "پنجاه", "شصت", "هفتاد", "هشتاد", "نود"]
_HUNDREDS = ["", "صد", "دویست", "سیصد", "چهارصد", "پانصد", "ششصد", "هفتصد", "هشتصد", "نهصد"]


def _number_words(value: int) -> str:
    if value == 0:
        return _ONES[0]
    parts: list[str] = []
    if value >= 1000:
        thousands = value // 1000
        parts.append(_number_words(thousands) + " هزار")
        value %= 1000
    if value >= 100:
        parts.append(_HUNDREDS[value // 100])
        value %= 100
    if 10 <= value < 20:
        parts.append(_TEENS[value - 10])
    elif value >= 20:
        tens, ones = divmod(value, 10)
        parts.append(_TENS[tens])
        if ones:
            parts.append(_ONES[ones])
    elif value > 0:
        parts.append(_ONES[value])
    return " و ".join(part for part in parts if part)


def prepare_text(text: str) -> str:
    """رقم‌ها را به واژه تبدیل می‌کند تا eSpeak درست بخواند («۳۷٪» → «سی و هفت درصد»)."""
    import re

    normalized = text.replace("٪", "%").replace("‏", "").strip()

    def replace(match: "re.Match[str]") -> str:
        try:
            return _number_words(int(match.group(0)))
        except ValueError:
            return match.group(0)

    normalized = re.sub(r"\d+", replace, normalized)
    normalized = normalized.replace("%", " درصد ")
    normalized = re.sub(r"\s+", " ", normalized)
    return normalized.strip()


def synthesize_wav(text: str, voice: str = "fa", speed: int = 145) -> bytes:
    """متن را می‌خواند و بایت‌های یک فایل WAV برمی‌گرداند."""
    if not _init():
        raise RuntimeError(_state["error"] or "eSpeak در دسترس نیست")
    spoken = prepare_text(text)
    lib = _state["lib"]
    with _lock:
        lib.espeak_SetVoiceByName(voice.encode())
        try:
            lib.espeak_SetParameter(1, int(speed), 0)  # espeakRATE (کلمه در دقیقه)
            lib.espeak_SetParameter(3, 45, 0)  # espeakPITCH: کمی بم‌تر، کم‌تر نازک
            lib.espeak_SetParameter(4, 30, 0)  # espeakINFLECTION: آهنگ ملایم‌تر
        except Exception:  # noqa: BLE001
            pass
        _state["chunks"] = []
        payload = spoken.encode("utf-8")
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
