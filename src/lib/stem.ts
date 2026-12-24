/**
 * جدا کردن صدای خواننده از موسیقی — «حذف صدای مرکزی» (از ۱٫۸۳٫۰).
 *
 * این کار بدون مدل عصبی و کاملاً روی خود صدا انجام می‌شود: در بیشتر
 * میکس‌های موسیقی، صدای خواننده دقیقاً وسط (چپ و راست مساوی) می‌نشیند و
 * سازها کمی چپ/راست پخش می‌شوند. پس:
 *
 * - **حذف صدا (کارائوکه):** مولفه‌ی مرکزی از هر کانال کم می‌شود
 *   (`L - s·mid`, `R - s·mid`)؛ با شدت ۱ صدای وسط کامل حذف می‌شود و
 *   موسیقی می‌ماند.
 * - **فقط صدا:** برعکسش؛ کانال‌ها به سمت همان مرکز می‌روند
 *   (`L + s·(mid - L)`) و سازهای کناری کم می‌شوند.
 *
 * محدودیت صادقانه: اگر خواننده در میکس وسط نباشد (یا افکت استریو داشته
 * باشد) کامل حذف نمی‌شود؛ این همان محدودیت همه‌ی ابزارهای کارائوکه‌ی
 * بدون مدل است. برای استم واقعی باید مدل جداسازی صدا اجرا شود.
 */

export type StemMode = 'off' | 'instrumental' | 'vocal';

export interface StemSettings {
  mode: StemMode;
  /** شدت ۰ تا ۱ */
  strength: number;
}

export const DEFAULT_STEM: StemSettings = { mode: 'off', strength: 0.85 };

export function normalizeStem(input: unknown): StemSettings {
  if (!input || typeof input !== 'object') return { ...DEFAULT_STEM };
  const raw = input as Partial<StemSettings>;
  const strength = Number(raw.strength);
  return {
    mode: raw.mode === 'instrumental' || raw.mode === 'vocal' ? raw.mode : 'off',
    strength: Number.isFinite(strength) ? Math.min(1, Math.max(0, strength)) : DEFAULT_STEM.strength,
  };
}

/** آیا این تنظیم کاری می‌کند؟ (برای نمایش وضعیت در پنل) */
export function stemActive(settings: StemSettings): boolean {
  return settings.mode !== 'off' && settings.strength > 0.01;
}

/**
 * پردازش کانال‌های یک صدا. ورودی/خروجی آرایه‌ی Float32 (یکی برای هر کانال)
 * است تا هم در مرورگر و هم در تست بدون AudioContext کار کند.
 *
 * اگر صدا مونو باشد کاری نمی‌شود (چیزی برای جدا کردن نیست) و همان کپی
 * برگردانده می‌شود.
 */
export function processStem(
  channels: ArrayLike<number>[],
  settings: StemSettings,
): Float32Array[] {
  const normalized = normalizeStem(settings);
  if (!stemActive(normalized) || channels.length < 2) {
      return channels.map((channel) => new Float32Array(channel));
  }
  const left = channels[0];
  const right = channels[1];
  const length = Math.min(left.length, right.length);
  const outLeft = new Float32Array(length);
  const outRight = new Float32Array(length);
  const s = normalized.strength;
  for (let i = 0; i < length; i += 1) {
    const l = left[i];
    const r = right[i];
    const mid = (l + r) / 2;
    if (normalized.mode === 'instrumental') {
      // مرکز (خواننده) کم می‌شود
      outLeft[i] = clampSample(l - s * mid);
      outRight[i] = clampSample(r - s * mid);
    } else {
      // همه‌چیز به سمت مرکز می‌رود؛ سازهای کناری کم می‌شوند
      outLeft[i] = clampSample(l + s * (mid - l));
      outRight[i] = clampSample(r + s * (mid - r));
    }
  }
  const result: Float32Array[] = [outLeft, outRight];
  for (let channel = 2; channel < channels.length; channel += 1) {
    result.push(new Float32Array(channels[channel]));
  }
  return result;
}

const clampSample = (value: number): number => (value > 1 ? 1 : value < -1 ? -1 : value);

/**
 * اعمال پردازش روی یک AudioBuffer و ساختن بافر تازه.
 * بافر ورودی دست نمی‌خورد؛ اگر حالت خاموش باشد همان بافر برمی‌گردد.
 */
export function applyStemToBuffer(
  context: BaseAudioContext,
  buffer: AudioBuffer,
  settings: StemSettings,
): AudioBuffer {
  const normalized = normalizeStem(settings);
  if (!stemActive(normalized) || buffer.numberOfChannels < 2) return buffer;
  const channels: ArrayLike<number>[] = [];
  for (let channel = 0; channel < buffer.numberOfChannels; channel += 1) {
    channels.push(buffer.getChannelData(channel));
  }
  const processed = processStem(channels, normalized);
  const next = context.createBuffer(
    buffer.numberOfChannels,
    processed[0].length,
    buffer.sampleRate,
  );
  processed.forEach((data, index) => {
    // set روی خود کانال، بدون دردسر نوع‌های Float32Array<ArrayBuffer>
    next.getChannelData(index).set(data);
  });
  return next;
}
