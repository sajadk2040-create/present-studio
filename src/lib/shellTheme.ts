/**
 * «پوستهٔ رابط» (۲٫۳۶٫۰).
 *
 * خواستهٔ کاربر: «پوستهٔ کلیِ برنامه هم پوسته‌های متفاوت داشته باشد». تا حالا
 * قابِ برنامه همیشه تیره بود و پوستهٔ روشنِ صحنه، فقط خودِ بوم را عوض می‌کرد؛
 * نتیجه یک برنامهٔ تیره با بومِ کرم‌رنگ بود.
 *
 * راه‌حل: قابِ برنامه از همان پوستهٔ پروژه رنگ می‌گیرد —
 *   · پوستهٔ تیره → قابِ تیره (همان چیزی که بود)
 *   · پوستهٔ روشن/پاستیلی → قابِ روشن
 * و رنگِ لهجهٔ قاب از رنگِ لهجهٔ پروژه می‌آید، ولی با تضادِ کنترل‌شده
 * (`ensureContrast`) تا متنِ رابط همیشه خوانا بماند.
 *
 * حالتِ «auto» یعنی همین رفتار؛ «dark»/«light» یعنی دستِ کاربر روی دستِ
 * پوسته. انتخاب در `localStorage` می‌ماند (تنظیمِ رابط، نه بخشی از پروژه).
 */
import type { ThemeId } from '../types';
import { ensureContrast } from './contrast';
import { themeSpec } from './themes';

export type ShellMode = 'auto' | 'dark' | 'light';

export interface ShellTokens {
  /** قاب تیره است یا روشن */
  dark: boolean;
  /** متغیرهای CSS که روی `:root` می‌نشینند */
  vars: Record<string, string>;
}

const MODE_KEY = 'present-studio:shell-mode';

/** همهٔ آلفاهایی که قابِ برنامه لازم دارد (پیش‌تر ۳۲ رنگِ ثابتِ نعنایی بود) */
export const UI_ACCENT_ALPHAS = [
  0, 0.04, 0.05, 0.06, 0.07, 0.08, 0.09, 0.1, 0.12, 0.13, 0.14, 0.16, 0.18, 0.2, 0.22, 0.24,
  0.28, 0.3, 0.32, 0.35, 0.4, 0.42, 0.45, 0.5, 0.55, 0.6, 0.7, 0.75, 0.8, 0.85, 0.9, 0.95,
] as const;

/** توکن‌های «سایهٔ لهجه» که CSS می‌خواهد: --accent-a35 یعنی لهجه با ۳۵٪ */
export function accentTintVars(accent: string): Record<string, string> {
  const vars: Record<string, string> = {};
  for (const alpha of UI_ACCENT_ALPHAS) {
    vars[`--accent-a${Math.round(alpha * 100).toString().padStart(2, '0')}`] = tint(accent, alpha);
  }
  return vars;
}

/** rgba از یک رنگِ هگز + آلفا (برای سایه‌های ملایمِ لهجه) */
function tint(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return `rgba(56, 232, 200, ${alpha})`;
  const red = parseInt(clean.slice(0, 2), 16);
  const green = parseInt(clean.slice(2, 4), 16);
  const blue = parseInt(clean.slice(4, 6), 16);
  return `rgba(${red}, ${green}, ${blue}, ${alpha})`;
}

/** آیا با این پوسته، قابِ برنامه روشن می‌شود؟ */
export function shellIsDark(theme: ThemeId | string, mode: ShellMode = 'auto'): boolean {
  if (mode === 'dark') return true;
  if (mode === 'light') return false;
  return themeSpec(theme).dark;
}

export function shellTokens(
  theme: ThemeId | string,
  accent: string,
  mode: ShellMode = 'auto',
): ShellTokens {
  const dark = shellIsDark(theme, mode);
  const spec = themeSpec(theme);
  /**
   * لهجهٔ رابط با زمینهٔ خودِ قاب سنجیده می‌شود (نه با بومِ صحنه): روی قابِ
   * روشن، لهجهٔ نعناییِ روشن برای متن/دکمه کم‌کنتراست می‌شد.
   */
  const base = dark ? '#0b121c' : '#ffffff';
  const uiAccent = ensureContrast(accent || spec.accent, base, 3.2);
  const vars = dark
    ? {
        '--bg': '#06090f',
        '--bg-soft': '#0a1018',
        '--panel': '#0b121c',
        '--panel-2': '#101a27',
        '--border': 'rgba(148, 196, 255, 0.1)',
        '--border-strong': 'rgba(148, 196, 255, 0.2)',
        '--text': '#e9f2fb',
        '--muted': '#90a5ba',
        '--faint': '#61748a',
        '--accent': uiAccent,
        '--accent-soft': tint(uiAccent, 0.14),
        '--focus-ring': tint(uiAccent, 0.55),
        '--stage-mat': '#05080f',
        '--warn': '#f0b64c',
        '--danger': '#ff6b81',
        /** سطح‌های قاب (۲٫۳۷٫۰) — پیش‌تر این‌ها ثابت و تیره بودند */
        '--chrome': 'rgba(11, 17, 27, 0.94)',
        '--chrome-deep': 'rgba(7, 11, 17, 0.98)',
        '--chrome-bar': 'rgba(8, 12, 19, 0.72)',
        '--chrome-card-a': 'rgba(12, 19, 29, 0.9)',
        '--chrome-card-b': 'rgba(9, 14, 21, 0.9)',
        '--chrome-menu': 'rgba(9, 14, 22, 0.97)',
        '--chrome-solid': '#0d1621',
        '--chrome-solid-2': '#080d14',
        '--field-bg': 'rgba(0, 0, 0, 0.25)',
        '--surface-sunk': 'rgba(0, 0, 0, 0.14)',
        '--surface-1': 'rgba(255, 255, 255, 0.025)',
        '--surface-2': 'rgba(255, 255, 255, 0.045)',
        '--surface-3': 'rgba(255, 255, 255, 0.075)',
        '--scrim': 'rgba(3, 6, 11, 0.72)',
        '--glow-a': tint(uiAccent, 0.08),
        '--glow-b': tint(uiAccent, 0.05),
        ...accentTintVars(uiAccent),
      }
    : {
        '--bg': '#f2f5fa',
        '--bg-soft': '#e8edf5',
        '--panel': '#ffffff',
        '--panel-2': '#f5f8fd',
        '--border': 'rgba(15, 23, 42, 0.12)',
        '--border-strong': 'rgba(15, 23, 42, 0.22)',
        '--text': '#0f172a',
        '--muted': '#4d5b73',
        '--faint': '#76839a',
        '--accent': uiAccent,
        '--accent-soft': tint(uiAccent, 0.12),
        '--focus-ring': tint(uiAccent, 0.5),
        '--stage-mat': '#dbe3ee',
        '--warn': '#8a5300',
        '--danger': '#b3213a',
        /** همان سطح‌ها، روشن (۲٫۳۷٫۰) */
        '--chrome': 'rgba(255, 255, 255, 0.94)',
        '--chrome-deep': 'rgba(243, 247, 252, 0.98)',
        '--chrome-bar': 'rgba(255, 255, 255, 0.84)',
        '--chrome-card-a': 'rgba(255, 255, 255, 0.92)',
        '--chrome-card-b': 'rgba(243, 247, 252, 0.92)',
        '--chrome-menu': 'rgba(255, 255, 255, 0.98)',
        '--chrome-solid': '#ffffff',
        '--chrome-solid-2': '#f4f7fb',
        '--field-bg': 'rgba(15, 23, 42, 0.05)',
        '--surface-sunk': 'rgba(15, 23, 42, 0.045)',
        /**
         * روی قابِ روشن، «سطحِ روشن‌تر» باید تیره‌تر از زمینه باشد؛ وگرنه
         * کارت‌ها محو می‌شوند و متنِ داخلشان خوانا نمی‌ماند.
         */
        '--surface-1': 'rgba(15, 23, 42, 0.03)',
        '--surface-2': 'rgba(15, 23, 42, 0.06)',
        '--surface-3': 'rgba(15, 23, 42, 0.1)',
        '--scrim': 'rgba(15, 23, 42, 0.45)',
        '--glow-a': tint(uiAccent, 0.07),
        '--glow-b': tint(uiAccent, 0.05),
        ...accentTintVars(uiAccent),
      };
  return { dark, vars };
}

export function readShellMode(): ShellMode {
  if (typeof localStorage === 'undefined') return 'auto';
  try {
    const value = localStorage.getItem(MODE_KEY);
    return value === 'dark' || value === 'light' ? value : 'auto';
  } catch {
    return 'auto';
  }
}

export function writeShellMode(mode: ShellMode): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(MODE_KEY, mode);
  } catch {
    /* حالتِ خصوصی/پرِ پرشده نباید چیزی را بشکند */
  }
}

/** برچسب‌های فارسیِ حالتِ پوسته، برای پنل */
export const SHELL_MODE_LABELS: Record<ShellMode, string> = {
  auto: 'خودکار (هم‌رنگِ پوسته)',
  dark: 'همیشه تیره',
  light: 'همیشه روشن',
};
