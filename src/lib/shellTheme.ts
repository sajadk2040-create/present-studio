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
