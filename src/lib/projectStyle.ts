/**
 * «سبکِ پروژه» (۲٫۲۸٫۰).
 *
 * خواستهٔ کاربر: ترکیبِ ظاهر — پوسته/رنگ لهجه/کادر خروجی/زیرنویس/حسِ حرکت — در
 * یک بستهٔ نام‌دار ذخیره شود و با یک کلیک روی کلِ پروژه بنشیند.
 *
 * تصمیم‌ها:
 * - ظاهرِ سراسری (`theme`, `accent`, `aspect`, `watermark`, `showProgress`,
 *   `caption`, `motion`) با هم اعمال می‌شود؛ رنگ‌های وابسته به پوسته در صحنه‌ها
 *   و کارت‌ها هم به‌روز می‌شوند. متن، هندسه و رسانه دست‌نخورده می‌مانند تا
 *   اعمالِ سبک هیچ محتوایی را پاک نکند.
 * - مقادیر با `THEMES` و الگوی رنگِ هگز سنجیده می‌شوند؛ سبکِ خراب وارد نمی‌شود.
 * - بدونِ مرورگر (به‌جز ذخیره‌سازی)، پس `kit:check` هم آن را می‌سنجد.
 */
import type { Project, ThemeId } from '../types';
import { THEMES } from './themes';
import { normalizeLookKits, type LookKit } from './lookKits';
import { applyProjectTheme } from './projectTheme';

export type ProjectMotion = NonNullable<Project['motion']>;

export interface ProjectStyle {
  id: string;
  name: string;
  at: number;
  theme: ThemeId;
  accent: string;
  aspect?: Project['aspect'];
  watermark: boolean;
  showProgress: boolean;
  caption?: Project['caption'];
  motion?: ProjectMotion;
  /**
   * کیت‌های ظاهرِ همراهِ این سبک (۲٫۲۹٫۰). با ذخیرهٔ سبک برداشته می‌شوند و با
   * اعمالش به کتابخانه اضافه می‌شوند تا «سبکِ کامل» واقعاً کامل باشد.
   */
  lookKits?: LookKit[];
}

const STORE_KEY = 'present-studio:project-styles';
const MAX_STYLES = 24;
const HEX = /^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
const THEME_IDS = new Set<string>(THEMES.map((theme) => theme.id));

export function normalizeProjectStyle(raw: unknown): ProjectStyle | null {
  if (!raw || typeof raw !== 'object') return null;
  const input = raw as Partial<ProjectStyle>;
  const name = typeof input.name === 'string' ? input.name.trim().slice(0, 40) : '';
  if (!name) return null;
  const theme = typeof input.theme === 'string' && THEME_IDS.has(input.theme)
    ? (input.theme as ThemeId)
    : 'midnight';
  const accent =
    typeof input.accent === 'string' && HEX.test(input.accent.trim())
      ? input.accent.trim().toLowerCase()
      : (THEMES.find((entry) => entry.id === theme)?.accent ?? '#38e8c8');
  const at = Number.isFinite(input.at) ? Number(input.at) : 0;
  const lookKits = normalizeLookKits(input.lookKits ?? []);
  return {
    id: typeof input.id === 'string' && input.id ? input.id.slice(0, 60) : `style-${at || name}`,
    name,
    at,
    theme,
    accent,
    aspect: input.aspect,
    watermark: Boolean(input.watermark),
    showProgress: Boolean(input.showProgress),
    caption: input.caption ?? undefined,
    motion: input.motion ?? undefined,
    lookKits: lookKits.length ? lookKits : undefined,
  };
}

export function captureProjectStyle(
  project: Project,
  name: string,
  at = Date.now(),
  lookKits: readonly LookKit[] = [],
): ProjectStyle | null {
  const clean = name.trim().slice(0, 40);
  if (!clean) return null;
  return {
    id: `style-${at.toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    name: clean,
    at,
    theme: project.theme,
    accent: project.accent,
    aspect: project.aspect,
    watermark: project.watermark,
    showProgress: project.showProgress,
    caption: project.caption,
    motion: project.motion,
    lookKits: lookKits.length ? normalizeLookKits([...lookKits]) : undefined,
  };
}

/**
 * اعمال روی پروژه: ظاهرِ سراسری و همهٔ overrideهای رنگِ وابسته به پوسته.
 * محتوا، رسانه و هندسه دست نمی‌خورند؛ رنگِ کارت/صحنه هم با پوسته می‌آید.
 */
export function applyProjectStyle(project: Project, style: ProjectStyle): Project {
  return applyProjectTheme(
    {
      ...project,
      theme: style.theme,
      accent: style.accent,
      aspect: style.aspect,
      watermark: style.watermark,
      showProgress: style.showProgress,
      caption: style.caption,
      motion: style.motion,
    },
    style.theme,
    style.accent,
  );
}

export function normalizeProjectStyles(input: unknown): ProjectStyle[] {
  if (!Array.isArray(input)) return [];
  const seen = new Set<string>();
  const out: ProjectStyle[] = [];
  for (const entry of input) {
    const style = normalizeProjectStyle(entry);
    if (!style || seen.has(style.id)) continue;
    seen.add(style.id);
    out.push(style);
    if (out.length >= MAX_STYLES) break;
  }
  return out.sort((a, b) => b.at - a.at);
}

export function upsertProjectStyle(
  styles: readonly ProjectStyle[],
  style: ProjectStyle,
): ProjectStyle[] {
  const rest = styles.filter((entry) => entry.name !== style.name && entry.id !== style.id);
  return [style, ...rest].slice(0, MAX_STYLES);
}

export function removeProjectStyle(styles: readonly ProjectStyle[], id: string): ProjectStyle[] {
  return styles.filter((entry) => entry.id !== id);
}

/** خلاصهٔ کوتاه: «شبانه · #38e8c8 · ۹:۱۶ · زیرنویس رنگی» */
export function describeProjectStyle(style: ProjectStyle): string {
  const theme = THEMES.find((entry) => entry.id === style.theme)?.label ?? style.theme;
  const parts = [theme, style.accent];
  if (style.aspect) parts.push(style.aspect);
  if (style.caption) parts.push('زیرنویسِ رنگی');
  if (style.lookKits?.length) parts.push(`${style.lookKits.length} کیتِ ظاهر`);
  if (style.watermark) parts.push('امضای برند');
  return parts.join(' · ');
}

export function readProjectStyles(): ProjectStyle[] {
  try {
    const raw = window.localStorage.getItem(STORE_KEY);
    return raw ? normalizeProjectStyles(JSON.parse(raw)) : [];
  } catch {
    return [];
  }
}

export function writeProjectStyles(styles: readonly ProjectStyle[]): void {
  try {
    window.localStorage.setItem(STORE_KEY, JSON.stringify(styles.slice(0, MAX_STYLES)));
  } catch {
    /* حالتِ خصوصی/بستهٔ مرورگر */
  }
}
