/**
 * کتابخانه‌ی پوسته‌های رنگی.
 *
 * هر پوسته یک «طرح رنگ هماهنگ» است: گرادیان پس‌زمینه، مرکب (متن) و چند رنگ
 * لهجه‌ی هم‌خانواده که با همان زمینه تضاد کافی دارند. پوسته‌ها چهار دسته‌اند
 * (تیره، روشن/اداری، پاستیلی و لوکس) تا هر سلیقه‌ای گزینه داشته باشد.
 *
 * قاعده‌ی هماهنگی: مرکب و سایه‌ها همیشه از رنگ مرکبِ همان پوسته با شفافیت
 * ساخته می‌شوند (نه از خاکستری ثابت)؛ بنابراین سطح‌ها با زمینه یکی می‌مانند و
 * پوسته‌ی سبز، خاکستریِ سرد نمی‌گیرد. رنگ لهجه هم دستی انتخاب شده تا با
 * خانواده‌ی رنگی زمینه (نه فقط با سفید/سیاه) جفت شود.
 */
import type { ThemeId } from '../types';

export type { ThemeId };

export type ThemeGroup = 'dark' | 'light' | 'pastel' | 'luxe';

export interface ThemeSpec {
  id: ThemeId;
  /** نام فارسی که در گالری پوسته دیده می‌شود */
  label: string;
  group: ThemeGroup;
  dark: boolean;
  /** گرادیان پس‌زمینه‌ی صحنه: [بالا-چپ، پایین-راست] */
  bg: [string, string];
  /** رنگ مرکب (متن اصلی) */
  ink: string;
  /** رنگ لهجه‌ی پیشنهادی همین پوسته */
  accent: string;
  /** رنگ‌های لهجه‌ی هماهنگ با زمینه (برای پیشنهاد به کاربر) */
  accents: string[];
}

/**
 * اعداد پوسته‌های قدیمی دست نمی‌خورند؛ پروژه‌هایی که از قبل با «شبانه/گرافیتی/
 * روشن» ساخته شده‌اند باید دقیقاً همان تصویر قبلی را بدهند.
 */
const LEGACY: Record<string, Omit<ThemePalette, 'accent' | 'accentSoft' | 'mapFillActive' | 'mapStrokeActive' | 'legacy'>> = {
  midnight: {
    bgFrom: '#05080f',
    bgTo: '#0a1424',
    ink: '#eef6ff',
    inkDim: 'rgba(222,238,255,0.72)',
    inkFaint: 'rgba(190,214,240,0.4)',
    panel: 'rgba(148,196,255,0.07)',
    panelStrong: 'rgba(7,14,26,0.82)',
    border: 'rgba(148,196,255,0.16)',
    mapFill: 'rgba(112,166,224,0.10)',
    mapStroke: 'rgba(130,180,235,0.20)',
    grid: 'rgba(120,170,230,0.055)',
    shadow: 'rgba(0,0,0,0.55)',
    dark: true,
    mapBase: '#0b1016',
  },
  graphite: {
    bgFrom: '#0b0b0f',
    bgTo: '#17171f',
    ink: '#f4f4f8',
    inkDim: 'rgba(244,244,248,0.7)',
    inkFaint: 'rgba(244,244,248,0.4)',
    panel: 'rgba(255,255,255,0.05)',
    panelStrong: 'rgba(16,16,22,0.86)',
    border: 'rgba(255,255,255,0.1)',
    mapFill: 'rgba(255,255,255,0.055)',
    mapStroke: 'rgba(255,255,255,0.16)',
    grid: 'rgba(255,255,255,0.045)',
    shadow: 'rgba(0,0,0,0.5)',
    dark: true,
    mapBase: '#0a0a0e',
  },
  sand: {
    bgFrom: '#f7f3ea',
    bgTo: '#e9e0d1',
    ink: '#1b2532',
    inkDim: 'rgba(27,37,50,0.66)',
    inkFaint: 'rgba(27,37,50,0.38)',
    panel: 'rgba(255,255,255,0.76)',
    panelStrong: 'rgba(255,255,255,0.92)',
    border: 'rgba(27,37,50,0.12)',
    mapFill: 'rgba(255,255,255,0.72)',
    mapStroke: 'rgba(27,37,50,0.16)',
    grid: 'rgba(27,37,50,0.05)',
    shadow: 'rgba(27,37,50,0.16)',
    dark: false,
    mapBase: '#e9ecf0',
  },
};

/** شفافیت رنگ لهجه روی شکل‌های فعال نقشه (هر پوسته عدد خودش را دارد) */
const ACTIVE_ALPHA: Record<string, { fill: number; stroke: number }> = {
  midnight: { fill: 0.07, stroke: 0.38 },
  graphite: { fill: 0.07, stroke: 0.4 },
  sand: { fill: 0.12, stroke: 0.5 },
};

export const THEMES: ThemeSpec[] = [
  /* ---------------- تیره و شبانه ---------------- */
  {
    id: 'midnight',
    label: 'شبانه',
    group: 'dark',
    dark: true,
    bg: ['#05080f', '#0a1424'],
    ink: '#eef6ff',
    accent: '#38e8c8',
    accents: ['#38e8c8', '#4aa8ff', '#a78bfa', '#ffc857', '#ff7a90', '#8ce99a'],
  },
  {
    id: 'graphite',
    label: 'گرافیتی',
    group: 'dark',
    dark: true,
    bg: ['#0b0b0f', '#17171f'],
    ink: '#f4f4f8',
    accent: '#9aa7ff',
    accents: ['#9aa7ff', '#7ee7c7', '#ffb86b', '#ff8fa3', '#c4b5fd', '#e4e4ea'],
  },
  {
    id: 'abyss',
    label: 'اقیانوس',
    group: 'dark',
    dark: true,
    bg: ['#03121a', '#072736'],
    ink: '#e6f9ff',
    accent: '#2ad1c4',
    accents: ['#2ad1c4', '#3f9bff', '#7fd4ff', '#66e0b8', '#f4c15d', '#b48bff'],
  },
  {
    id: 'plum',
    label: 'بادمجانی',
    group: 'dark',
    dark: true,
    bg: ['#120a1a', '#241030'],
    ink: '#f7ecff',
    accent: '#b78bff',
    accents: ['#b78bff', '#ff8fd0', '#7fd3ff', '#ffc36b', '#c4a3ff', '#9ef0c9'],
  },
  {
    id: 'forest',
    label: 'جنگل شب',
    group: 'dark',
    dark: true,
    bg: ['#04120c', '#0b2419'],
    ink: '#e8fff2',
    accent: '#4ade80',
    accents: ['#4ade80', '#a3e635', '#2dd4bf', '#fbbf24', '#86efac', '#7dd3fc'],
  },
  {
    id: 'wine',
    label: 'شرابی',
    group: 'dark',
    dark: true,
    bg: ['#17060f', '#2b0a1b'],
    ink: '#ffeef5',
    accent: '#ff6f9c',
    accents: ['#ff6f9c', '#ffb3c7', '#d9a05b', '#c084fc', '#7fd4ff', '#ff8f6b'],
  },

  /* ---------------- روشن و اداری ---------------- */
  {
    id: 'sand',
    label: 'شنی',
    group: 'light',
    dark: false,
    bg: ['#f7f3ea', '#e9e0d1'],
    ink: '#1b2532',
    accent: '#a9743a',
    accents: ['#a9743a', '#0f766e', '#1d4ed8', '#b3261e', '#6b7280', '#7c3aed'],
  },
  {
    id: 'office',
    label: 'اداری',
    group: 'light',
    dark: false,
    bg: ['#f6f8fb', '#e3e9f1'],
    ink: '#12202f',
    accent: '#1d4ed8',
    accents: ['#1d4ed8', '#0f766e', '#b45309', '#6d28d9', '#0e7490', '#475569'],
  },
  {
    id: 'paper',
    label: 'کاغذی',
    group: 'light',
    dark: false,
    bg: ['#fdfbf7', '#efece3'],
    ink: '#241f18',
    accent: '#8a5a2b',
    accents: ['#8a5a2b', '#3f6212', '#1e40af', '#9d174d', '#57534e', '#0f766e'],
  },
  {
    id: 'mist',
    label: 'مه‌آلود',
    group: 'light',
    dark: false,
    bg: ['#eef2f7', '#dbe3ec'],
    ink: '#101c28',
    accent: '#2563eb',
    accents: ['#2563eb', '#0e7490', '#7c3aed', '#c2410c', '#15803d', '#334155'],
  },

  /* ---------------- پاستیلی و ملایم ---------------- */
  {
    id: 'mint',
    label: 'نعنایی',
    group: 'pastel',
    dark: false,
    bg: ['#f3fbf7', '#dcf2e6'],
    ink: '#14372b',
    accent: '#0b8a5f',
    accents: ['#0b8a5f', '#2b8a3e', '#0c8599', '#b07816', '#7c5cf0', '#d6336c'],
  },
  {
    id: 'lilac',
    label: 'یاسی',
    group: 'pastel',
    dark: false,
    bg: ['#f7f4ff', '#e9e2fb'],
    ink: '#2a1f45',
    accent: '#7c5cf0',
    accents: ['#7c5cf0', '#c026d3', '#0369a1', '#a16207', '#0b8a63', '#e11d48'],
  },
  {
    id: 'peach',
    label: 'هلویی',
    group: 'pastel',
    dark: false,
    bg: ['#fff7f1', '#ffe6d6'],
    ink: '#3d2318',
    accent: '#c9541f',
    accents: ['#c9541f', '#c2410c', '#0f766e', '#b45309', '#be185d', '#7c3aed'],
  },
  {
    id: 'sky',
    label: 'آبی روشن',
    group: 'pastel',
    dark: false,
    bg: ['#f3f9ff', '#dfecfc'],
    ink: '#12293f',
    accent: '#1f7ae0',
    accents: ['#1f7ae0', '#0891b2', '#7c3aed', '#0d8a5f', '#b45309', '#db2777'],
  },
  {
    id: 'rose',
    label: 'گلی',
    group: 'pastel',
    dark: false,
    bg: ['#fff5f8', '#fbe1ea'],
    ink: '#3d1b28',
    accent: '#d6336c',
    accents: ['#d6336c', '#be123c', '#7c3aed', '#0e7490', '#b45309', '#4d7c0f'],
  },

  /* ---------------- لوکس و مجلسی ---------------- */
  {
    id: 'navy',
    label: 'سرمه‌ای',
    group: 'luxe',
    dark: true,
    bg: ['#08182f', '#10294a'],
    ink: '#e9f1ff',
    accent: '#f0b64c',
    accents: ['#f0b64c', '#e8e2d2', '#4aa8ff', '#7ee7c7', '#ff8fa3', '#c9a227'],
  },
  {
    id: 'champagne',
    label: 'شامپاینی',
    group: 'luxe',
    dark: true,
    bg: ['#17130c', '#2a2116'],
    ink: '#f8f0de',
    accent: '#d8a75a',
    accents: ['#d8a75a', '#e8c99b', '#7fb3a0', '#c98a6b', '#9aa7ff', '#efe6d0'],
  },
  {
    id: 'emerald',
    label: 'زمردی',
    group: 'luxe',
    dark: true,
    bg: ['#05120f', '#0a2a24'],
    ink: '#e7fef7',
    accent: '#2fd6a5',
    accents: ['#2fd6a5', '#e6c877', '#7fd4ff', '#a3e635', '#ffb86b', '#c4b5fd'],
  },

  /* ---------------- افزودهٔ ۲٫۳۶٫۰: تنوعِ بیشتر در هر چهار خانواده ---------------- */
  {
    id: 'nebula',
    label: 'سحابی',
    group: 'dark',
    dark: true,
    bg: ['#0a0618', '#211148'],
    ink: '#f2ecff',
    accent: '#c084fc',
    accents: ['#c084fc', '#7dd3fc', '#f0abfc', '#fcd34d', '#6ee7b7', '#fda4af'],
  },
  {
    id: 'carbon',
    label: 'کربنی',
    group: 'dark',
    dark: true,
    bg: ['#0c0d10', '#1b1d24'],
    ink: '#f5f5f7',
    accent: '#ff9f43',
    accents: ['#ff9f43', '#8fd694', '#7cc6ff', '#ffd166', '#f78da7', '#c7d2fe'],
  },
  {
    id: 'linen',
    label: 'کتانی',
    group: 'light',
    dark: false,
    bg: ['#fbf7f0', '#efe7db'],
    ink: '#2a2018',
    accent: '#b4602f',
    accents: ['#b4602f', '#8a6a3d', '#3f7a63', '#7a5aa6', '#a33a52', '#2f6f94'],
  },
  {
    id: 'arctic',
    label: 'یخی',
    group: 'light',
    dark: false,
    bg: ['#f4f9fd', '#e2edf8'],
    ink: '#14283c',
    accent: '#1d7fb8',
    accents: ['#1d7fb8', '#0f8f8a', '#6b4fbb', '#b03a6a', '#2f7d4f', '#a76b16'],
  },
  {
    id: 'seafoam',
    label: 'کفِ دریا',
    group: 'pastel',
    dark: false,
    bg: ['#eefbf7', '#d8f0ea'],
    ink: '#173a34',
    accent: '#0f8f7a',
    accents: ['#0f8f7a', '#2f7fb8', '#7a5aa6', '#a8762a', '#b04a6a', '#3d8a4a'],
  },
  {
    id: 'copper',
    label: 'مسی',
    group: 'luxe',
    dark: true,
    bg: ['#120a07', '#2a140c'],
    ink: '#fbeade',
    accent: '#e08a4c',
    accents: ['#e08a4c', '#f3c98b', '#8fb8a8', '#c98a8a', '#9aa7ff', '#ecd9c4'],
  },
];

export const THEME_GROUPS: Array<{ id: ThemeGroup; label: string; hint: string }> = [
  { id: 'dark', label: 'تیره و شبانه', hint: 'برای سالن تاریک و ویدئوهای شبانه' },
  { id: 'light', label: 'روشن و اداری', hint: 'برای گزارش، آموزش و چاپ' },
  { id: 'pastel', label: 'پاستیلی و ملایم', hint: 'برای محتوای نرم، آموزشی و شبکه‌های اجتماعی' },
  { id: 'luxe', label: 'لوکس و مجلسی', hint: 'برای معرفی برند و رویداد رسمی' },
];

export const THEME_IDS = THEMES.map((theme) => theme.id);

export interface ThemePalette {
  bgFrom: string;
  bgTo: string;
  ink: string;
  inkDim: string;
  inkFaint: string;
  panel: string;
  panelStrong: string;
  border: string;
  mapFill: string;
  mapFillActive: string;
  mapStroke: string;
  mapStrokeActive: string;
  grid: string;
  accent: string;
  accentSoft: string;
  shadow: string;
  /** زمینه‌ی نقشه‌ی برداری/داخلی (خنثی، با رگه‌ی ملایم از پوسته) */
  mapBase: string;
  dark: boolean;
  /**
   * پوسته‌ی قدیمی (شبانه/گرافیتی/شنی)؟ خروجی این پوسته‌ها باید بایت‌به‌بایت
   * مثل نسخه‌های قبل بماند، پس رنگ‌های ثابت قدیمی برایشان حفظ می‌شود.
   */
  legacy: boolean;
}

/**
 * شخصیت «کارت شیشه‌ای» هر پوسته (از ۱٫۷۸٫۰).
 *
 * نمودارها روی یک کارت شیشه‌ای می‌نشینند، ولی هر خانواده‌ی پوسته بافت خودش را
 * دارد: شبانه نقطه‌چین و درخشان، روشن خط‌کشی کاغذی، پاستیلی لکه‌ی نرم و
 * شبنمی، لوکس قاب دوتایی و گوشه‌های برنجی‌رنگ.
 */
export type GlassTexture = 'dots' | 'lines' | 'grain' | 'frame';

export interface GlassStyle {
  texture: GlassTexture;
  /** گردی گوشه‌ی کارت */
  radius: number;
  /** شدت پوشش روشن بالای کارت */
  bodyFrom: number;
  /** شدت تیرگی پایین کارت */
  bodyTo: number;
  /** شدت خط مویِ لهجه‌ای بالای کارت */
  hairline: number;
  /** هاله‌ی لهجه‌ای پشت کارت */
  glow: number;
  /** چگالی و شدت بافت */
  textureStep: number;
  textureAlpha: number;
  /** قاب داخلی دوم (حس قاب‌سازی) */
  doubleFrame: boolean;
}

const GLASS_BY_GROUP: Record<ThemeGroup, GlassStyle> = {
  dark: {
    texture: 'dots',
    radius: 30,
    bodyFrom: 0.05,
    bodyTo: 0.18,
    hairline: 0.5,
    glow: 0.28,
    textureStep: 34,
    textureAlpha: 0.05,
    doubleFrame: false,
  },
  light: {
    texture: 'lines',
    radius: 24,
    bodyFrom: 0.5,
    bodyTo: 0.05,
    hairline: 0.35,
    glow: 0.16,
    textureStep: 46,
    textureAlpha: 0.045,
    doubleFrame: false,
  },
  pastel: {
    texture: 'grain',
    radius: 34,
    bodyFrom: 0.42,
    bodyTo: 0.06,
    hairline: 0.28,
    glow: 0.3,
    textureStep: 26,
    textureAlpha: 0.05,
    doubleFrame: false,
  },
  luxe: {
    texture: 'frame',
    radius: 18,
    bodyFrom: 0.06,
    bodyTo: 0.22,
    hairline: 0.8,
    glow: 0.36,
    textureStep: 0,
    textureAlpha: 0,
    doubleFrame: true,
  },
};

export function glassStyleFor(theme: ThemeId | string | undefined): GlassStyle {
  return GLASS_BY_GROUP[themeSpec(theme).group];
}

export function isThemeId(value: unknown): value is ThemeId {
  return typeof value === 'string' && THEMES.some((theme) => theme.id === value);
}

export function themeSpec(id: ThemeId | string | undefined): ThemeSpec {
  return THEMES.find((theme) => theme.id === id) ?? THEMES[0];
}

export function isDarkTheme(id: ThemeId | string | undefined): boolean {
  return themeSpec(id).dark;
}

/**
 * رنگ‌های لهجه‌ی هماهنگ با پوسته (همیشه حداقل یک رنگ دارد).
 *
 * از ۲٫۳۶٫۰ هر رنگ با **زمینهٔ همان پوسته** سنجیده و در صورتِ نیاز با همان
 * فامیلی تیره/روشن می‌شود؛ پس هیچ لهجهٔ پیشنهادی‌ای روی بومِ روشن محو نمی‌شود
 * و کاربر رنگی انتخاب نمی‌کند که بعداً مجبور شود دستی درستش کند.
 */
export function themeAccents(id: ThemeId | string | undefined): string[] {
  const spec = themeSpec(id);
  const list = spec.accents.length ? spec.accents : [spec.accent];
  const answers = list.map((accent) => readableOn(spec.bg[0], accent, 3));
  return [...new Set(answers)];
}

/** آیا رنگِ لهجه روی همین پوسته خواناست؟ (برای نشان‌دادن در گالری) */
export function accentReadability(id: ThemeId | string | undefined, accent: string): number {
  return contrastRatio(accent, themeSpec(id).bg[0]);
}

/* ---------------- ریاضیات رنگ ---------------- */

export function hexToRgba(hex: string, alpha: number): string {
  const clean = String(hex).replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const num = Number.parseInt(full, 16);
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r},${g},${b},${alpha})`;
}

function hexToRgb(hex: string): [number, number, number] | null {
  const clean = String(hex).replace('#', '').trim();
  if (!/^[0-9a-fA-F]{3}$/.test(clean) && !/^[0-9a-fA-F]{6}$/.test(clean)) return null;
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  const num = Number.parseInt(full, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function rgbToHex(r: number, g: number, b: number): string {
  const part = (value: number) =>
    Math.max(0, Math.min(255, Math.round(value))).toString(16).padStart(2, '0');
  return `#${part(r)}${part(g)}${part(b)}`;
}

/** ترکیب دو رنگ: t=0 رنگ a، t=1 رنگ b */
export function mixHex(a: string, b: string, t: number): string {
  const ca = hexToRgb(a);
  const cb = hexToRgb(b);
  if (!ca || !cb) return a;
  const k = Math.max(0, Math.min(1, t));
  return rgbToHex(
    ca[0] + (cb[0] - ca[0]) * k,
    ca[1] + (cb[1] - ca[1]) * k,
    ca[2] + (cb[2] - ca[2]) * k,
  );
}

/** تبدیل RGB به HSL (h بین ۰ تا ۳۶۰) */
function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const sat = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === rn) h = ((gn - bn) / d + (gn < bn ? 6 : 0)) / 6;
  else if (max === gn) h = ((bn - rn) / d + 2) / 6;
  else h = ((rn - gn) / d + 4) / 6;
  return [h * 360, sat, l];
}

function hslToHex(h: number, s: number, l: number): string {
  const hue = ((h % 360) + 360) % 360 / 360;
  const sat = Math.max(0, Math.min(1, s));
  const light = Math.max(0, Math.min(1, l));
  if (sat === 0) {
    const v = Math.round(light * 255);
    return rgbToHex(v, v, v);
  }
  const q = light < 0.5 ? light * (1 + sat) : light + sat - light * sat;
  const p = 2 * light - q;
  const channel = (t: number) => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };
  return rgbToHex(
    Math.round(channel(hue + 1 / 3) * 255),
    Math.round(channel(hue) * 255),
    Math.round(channel(hue - 1 / 3) * 255),
  );
}

/**
 * چرخش فام رنگ با حفظ روشنایی/اشباع (از ۱٫۹۷٫۰).
 *
 * برای ساختن پالت هم‌خانواده از خود رنگ لهجه استفاده می‌شود؛ نتیجه این است که
 * نمودارها و حلقه‌ها با هر پوسته‌ای که کاربر انتخاب کند هم‌رنگ همان پوسته‌اند.
 */
export function shiftHue(hex: string, degrees: number, lightDelta = 0): string {
  const rgb = hexToRgb(hex);
  if (!rgb) return hex;
  const [h, sat, light] = rgbToHsl(rgb[0], rgb[1], rgb[2]);
  return hslToHex(h + degrees, sat, Math.max(0.08, Math.min(0.92, light + lightDelta)));
}

/** پالت هم‌خانواده از رنگ لهجه (۶ رنگ قابل تفکیک) */
export function accentHarmony(hex: string, count = 6): string[] {
  const steps: Array<[number, number]> = [
    [0, 0],
    [36, -0.06],
    [-32, 0.06],
    [72, 0.1],
    [-64, -0.1],
    [150, 0.04],
  ];
  const out: string[] = [];
  for (let i = 0; i < count; i += 1) {
    const [deg, light] = steps[i % steps.length];
    out.push(i === 0 ? hex : shiftHue(hex, deg, light));
  }
  return out;
}

/** روشنایی نسبی (فرمول WCAG) */
export function luminance(hex: string): number {
  const rgb = hexToRgb(hex);
  if (!rgb) return 0;
  const [r, g, b] = rgb.map((channel) => {
    const c = channel / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** نسبت تضاد دو رنگ (۱ تا ۲۱) */
export function contrastRatio(a: string, b: string): number {
  const la = luminance(a);
  const lb = luminance(b);
  const light = Math.max(la, lb);
  const dark = Math.min(la, lb);
  return (light + 0.05) / (dark + 0.05);
}

/**
 * اگر رنگ روی زمینه خوانا نباشد، کم‌کم به سمت مرکبِ مخالف می‌رود تا حداقل
 * تضاد لازم برسد. اگر از اول خوانا باشد، همان رشته‌ی ورودی (بدون تغییر) برمی‌گردد
 * تا رنگ‌های موجود دست‌نخورده بمانند.
 */
export function readableOn(bg: string, color: string, min = 3): string {
  if (!hexToRgb(color) || !hexToRgb(bg)) return color;
  if (contrastRatio(bg, color) >= min) return color;
  const towards = luminance(bg) > 0.35 ? '#000000' : '#ffffff';
  for (let step = 1; step <= 8; step += 1) {
    const candidate = mixHex(color, towards, step / 8);
    if (contrastRatio(bg, candidate) >= min) return candidate;
  }
  return mixHex(color, towards, 1);
}

/* ---------------- ساخت پالت ---------------- */

const ACTIVE_DEFAULT = { dark: { fill: 0.08, stroke: 0.4 }, light: { fill: 0.12, stroke: 0.5 } };

function derive(spec: ThemeSpec): Omit<ThemePalette, 'accent' | 'accentSoft' | 'mapFillActive' | 'mapStrokeActive' | 'legacy'> {
  const { ink, dark, bg } = spec;
  // سطح کارت‌ها از رنگ زمینه‌ی همان پوسته گرفته می‌شود؛ در پوسته‌های روشن
  // دیگر کارت سفید خالص نمی‌نشیند و ته‌رنگ پوسته را دارد (۱٫۹۷٫۰).
  const surface = mixHex('#ffffff', bg[1], 0.62);
  const surfaceStrong = mixHex('#ffffff', bg[1], 0.46);
  return {
    bgFrom: bg[0],
    bgTo: bg[1],
    ink,
    inkDim: hexToRgba(ink, dark ? 0.72 : 0.66),
    inkFaint: hexToRgba(ink, dark ? 0.4 : 0.4),
    // سطح‌ها از رنگ مرکبِ همان پوسته ساخته می‌شوند تا ته‌رنگ هم‌خانواده بماند
    panel: dark ? hexToRgba(ink, 0.06) : hexToRgba(surface, 0.82),
    panelStrong: dark ? hexToRgba(bg[1], 0.9) : hexToRgba(surfaceStrong, 0.94),
    border: hexToRgba(ink, dark ? 0.14 : 0.12),
    mapFill: dark ? hexToRgba(ink, 0.07) : hexToRgba(ink, 0.05),
    mapStroke: hexToRgba(ink, dark ? 0.17 : 0.14),
    grid: hexToRgba(ink, dark ? 0.05 : 0.05),
    shadow: dark ? 'rgba(0,0,0,0.5)' : hexToRgba(ink, 0.14),
    // نقشه خنثی می‌ماند؛ فقط ۱۵–۲۲٪ رگه‌ی پوسته می‌گیرد تا هم‌خانواده دیده شود
    mapBase: mixHex(dark ? '#0b1016' : '#e9ecf0', bg[1], dark ? 0.16 : 0.22),
    dark,
  };
}

/** پالت کامل یک پوسته با رنگ لهجه‌ی دلخواه */
export function buildPalette(theme: ThemeId | string | undefined, accent?: string): ThemePalette {
  const spec = themeSpec(theme);
  const base = LEGACY[spec.id] ?? derive(spec);
  const acc = accent || spec.accent;
  const alpha = ACTIVE_ALPHA[spec.id] ?? (spec.dark ? ACTIVE_DEFAULT.dark : ACTIVE_DEFAULT.light);
  return {
    ...base,
    accent: acc,
    accentSoft: hexToRgba(acc, 0.15),
    mapFillActive: hexToRgba(acc, alpha.fill),
    mapStrokeActive: hexToRgba(acc, alpha.stroke),
    legacy: Boolean(LEGACY[spec.id]),
  };
}
