"""گفتار فارسیِ طبیعی با Microsoft Edge TTS (بدون کلید و بدون ثبت‌نام).

بسته‌ی `edge-tts` از سرویس رایگان Edge استفاده می‌کند و صدای عصبی فارسی
(`fa-IR-DilaraNeural` و `fa-IR-FaridNeural`) می‌دهد — بسیار طبیعی‌تر از eSpeak.
به اینترنت نیاز دارد؛ اگر شبکه بسته باشد خطا می‌دهد و سرور به eSpeak برمی‌گردد.
"""

from __future__ import annotations

import asyncio
from typing import Optional

DEFAULT_VOICE = "fa-IR-DilaraNeural"
FALLBACK_VOICES = ["fa-IR-DilaraNeural", "fa-IR-FaridNeural"]


def available() -> bool:
    try:
        import edge_tts  # noqa: F401
    except Exception:  # noqa: BLE001
        return False
    return True


async def _synth_async(text: str, voice: str, rate: str) -> bytes:
    import edge_tts

    communicate = edge_tts.Communicate(text, voice, rate=rate)
    chunks = bytearray()
    async for chunk in communicate.stream():
        if chunk.get("type") == "audio":
            chunks.extend(chunk["data"])
    return bytes(chunks)


def synthesize(
    text: str,
    voice: Optional[str] = None,
    rate: float = 1.0,
    timeout: float = 8.0,
) -> bytes:
    """MP3 برمی‌گرداند؛ در خطای شبکه Exception می‌دهد."""
    if not text.strip():
        raise ValueError("متن خالی است")
    # rate در edge-tts به شکل «+10%» یا «-5%» داده می‌شود
    percent = int(round((max(0.5, min(2.0, rate)) - 1) * 100))
    rate_str = f"{percent:+d}%"
    candidates = [voice] if voice else []
    candidates += [item for item in FALLBACK_VOICES if item not in candidates]
    last_error: Exception | None = None
    for candidate in candidates:
        try:
            return asyncio.run(
                asyncio.wait_for(_synth_async(text, candidate, rate_str), timeout=timeout)
            )
        except Exception as exc:  # noqa: BLE001
            last_error = exc
    raise RuntimeError(f"edge-tts: {type(last_error).__name__}: {last_error}")
