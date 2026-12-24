import type { GlyphName } from '../types';

/** آیکون‌های متحرک آماده برای کارت‌های گزارش */
export const GLYPH_OPTIONS: Array<{ value: GlyphName; label: string }> = [
  { value: 'truck', label: 'کامیون' },
  { value: 'box', label: 'محموله' },
  { value: 'clock', label: 'زمان' },
  { value: 'pin', label: 'مکان' },
  { value: 'chart', label: 'نمودار' },
  { value: 'check', label: 'تأیید' },
  { value: 'star', label: 'کیفیت' },
  { value: 'globe', label: 'شبکه' },
  { value: 'bolt', label: 'انرژی' },
  { value: 'users', label: 'مشتری' },
];

export const GLYPH_NAMES = GLYPH_OPTIONS.map((option) => option.value);
