/**
 * «کپیِ ظاهر» (۲٫۱۸٫۰).
 *
 * خواستهٔ کاربر: «همان ظاهر را این‌جا هم بگذار» — یک دکمه، بدونِ تنظیمِ دوبارهٔ
 * اندازه و رنگ و پشتهٔ افکت.
 *
 *   captureLook(scene, key, styleKey)  →  LookSnapshot   (در حافظه/کلیپ‌بورد)
 *   applyLook(scene, targets, look)    →  صحنهٔ تازه
 *
 * ظاهرِ یک قسمت سه تکه است: استایلِ متن (`partStyle`)، پشتهٔ افکت (`scene.fx`) و
 * — اگر تصویر باشد — قابِ تصویر (`mediaStyle`). همه با هم کپی می‌شوند تا «همان
 * ظاهر» واقعاً همان باشد، ولی هر کدام فقط جایی می‌نشیند که معنا دارد (استایلِ متن
 * روی کلیدِ متنی، قابِ تصویر روی خودِ تصویر).
 *
 * بدونِ مرورگر (به‌جز خواندن/نوشتنِ اختیاریِ کلیپ‌بورد)، پس `kit:check` هم آن را
 * می‌سنجد.
 */
import type { FxLayer, MediaStyle, PartStyle, Scene } from '../types';
import { normalizeFxMap } from './fxStack';
import { isStyleablePart, normalizePartStyle, normalizePartStyleMap } from './partStyle';
import { normalizeMediaStyle } from './mediaStyle';

/** حالتِ چسباندن: «جایگزینیِ» افکت‌های فعلی یا «افزودن» به آن‌ها */
export type LookPasteMode = 'replace' | 'append';

export interface LookSnapshot {
  /** نسخهٔ ساختار؛ اگر روزی عوض شد، کلیپ‌بوردِ کهنه نادیده گرفته می‌شود */
  v: 1;
  /** کلیدی که از آن کپی شده (برای برچسب: «از کارتِ ۲») */
  sourceLabel: string;
  /** استایلِ متن، اگر منبع چنین چیزی داشت */
  partStyle: PartStyle | null;
  /** پشتهٔ افکتِ منبع (همیشه آرایه، ممکن است خالی باشد) */
  fx: FxLayer[];
  /** قابِ تصویر، اگر منبع تصویر بود */
  mediaStyle: MediaStyle | null;
}

/** هدف‌های چسباندن: کلیدِ افکت + کلیدِ استایل (+ تصویر) */
export interface LookTargets {
  keys: readonly string[];
  styleKeys?: readonly string[];
  /** آیا «تصویر» هم بین هدف‌ها هست؟ */
  media?: boolean;
}

export function captureLook(
  scene: Scene,
  key: string,
  styleKey?: string | null,
  sourceLabel = 'همین مورد',
): LookSnapshot {
  const textKey = styleKey && isStyleablePart(styleKey) ? styleKey : null;
  return {
    v: 1,
    sourceLabel,
    partStyle: textKey ? normalizePartStyle(scene.partStyle?.[textKey]) : null,
    fx: (scene.fx?.[key] ?? []).map((layer) => ({ ...layer })),
    mediaStyle: key === 'media' ? normalizeMediaStyle(scene.mediaStyle) : null,
  };
}

/** آیا این ظاهر چیزی برای چسباندن دارد؟ */
export function lookIsEmpty(look: LookSnapshot | null): boolean {
  if (!look) return true;
  return !look.partStyle && !look.fx.length && !look.mediaStyle;
}

/**
 * ظاهر را روی چند قسمت می‌نشاند.
 *
 * - استایل به **اولین** کلیدِ استایل‌پذیر می‌نشیند (در انتخابِ چندگانه، به همه).
 * - افکت به همهٔ `keys` می‌نشیند؛ `mode` می‌گوید پشتهٔ قبلی بماند یا نه.
 * - قابِ تصویر فقط اگر `media` در هدف‌ها باشد.
 */
export function applyLook(
  scene: Scene,
  targets: LookTargets,
  look: LookSnapshot,
  mode: LookPasteMode = 'replace',
): Scene {
  let next: Scene = scene;

  if (look.partStyle) {
    const styleKeys = (targets.styleKeys?.length ? targets.styleKeys : targets.keys).filter(
      (key) => isStyleablePart(key),
    );
    if (styleKeys.length) {
      const map: Record<string, PartStyle> = { ...(next.partStyle ?? {}) };
      for (const key of styleKeys) map[key] = { ...look.partStyle };
      next = { ...next, partStyle: map };
    }
  }

  if (look.fx.length || mode === 'replace') {
    const fx: Record<string, FxLayer[]> = { ...(next.fx ?? {}) };
    for (const key of targets.keys) {
      const base = mode === 'replace' ? [] : fx[key] ?? [];
      const merged = [...base, ...look.fx].map((layer, index) => ({ ...layer, order: index }));
      if (merged.length) fx[key] = merged;
      else delete fx[key];
    }
    next = { ...next, fx: Object.keys(fx).length ? fx : null };
  }

  if (look.mediaStyle && targets.media) {
    next = { ...next, mediaStyle: normalizeMediaStyle(look.mediaStyle) };
  }

  return next;
}

/** خلاصهٔ فارسی برای دکمه: «۲ افکت · ۱۳۰٪ · #ffd166» */
export function describeLook(look: LookSnapshot | null): string {
  if (!look) return 'چیزی کپی نشده';
  const parts: string[] = [];
  if (look.fx.length) parts.push(`${look.fx.length} افکت`);
  if (look.partStyle?.scale && Math.abs(look.partStyle.scale - 1) > 0.001) {
    parts.push(`${Math.round(look.partStyle.scale * 100)}٪`);
  }
  if (look.partStyle?.color) parts.push(look.partStyle.color);
  if (look.partStyle?.weight) parts.push(String(look.partStyle.weight));
  if (look.mediaStyle) parts.push('قابِ تصویر');
  return parts.length ? parts.join(' · ') : 'ظاهرِ خالی (همان پیش‌فرض)';
}

/* ---------- نگه‌داشتن بینِ نشست‌ها ---------- */

const STORE_KEY = 'present-studio:look-clip';

export function readLookClip(): LookSnapshot | null {
  try {
    const raw = window.localStorage.getItem(STORE_KEY);
    if (!raw) return null;
    return normalizeLookClip(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function writeLookClip(look: LookSnapshot | null): void {
  try {
    if (!look) window.localStorage.removeItem(STORE_KEY);
    else window.localStorage.setItem(STORE_KEY, JSON.stringify(look));
  } catch {
    /* حالتِ خصوصی/بستهٔ مرورگر: فقط در حافظه می‌ماند */
  }
}

/** کلیپ‌بوردِ کهنه/خراب نباید پنل را بشکند */
export function normalizeLookClip(raw: unknown): LookSnapshot | null {
  if (!raw || typeof raw !== 'object') return null;
  const input = raw as Partial<LookSnapshot>;
  if (input.v !== 1) return null;
  const fx = normalizeFxMap({ _: input.fx ?? [] })?._ ?? [];
  const partStyle = normalizePartStyle(input.partStyle);
  const mediaStyle = normalizeMediaStyle(input.mediaStyle);
  const partStyleMap = normalizePartStyleMap({ a: partStyle })?.a ?? null;
  const look: LookSnapshot = {
    v: 1,
    sourceLabel: typeof input.sourceLabel === 'string' ? input.sourceLabel.slice(0, 60) : 'یک مورد',
    partStyle: partStyleMap,
    fx,
    mediaStyle,
  };
  return lookIsEmpty(look) ? null : look;
}

/**
 * «ظاهرِ کلِ صحنه» (۲٫۲۵٫۰).
 *
 * برای «قبل/بعد» فقط عکس کافی نیست: تصمیم که گرفتی، باید خودِ همان حالت برگردد.
 * پس هنگامِ عکس‌برداری یک عکسِ فوری از سه چیز گرفته می‌شود — پشتهٔ افکتِ همهٔ
 * قسمت‌ها، استایلِ متن‌ها و قابِ تصویر — و «این را نگه دار» همین را برمی‌گرداند.
 */
export interface SceneLook {
  fx: Record<string, FxLayer[]> | null;
  partStyle: Record<string, PartStyle> | null;
  mediaStyle: MediaStyle | null;
}

export function captureSceneLook(scene: Scene): SceneLook {
  return {
    fx: normalizeFxMap(scene.fx ?? null),
    partStyle: normalizePartStyleMap(scene.partStyle),
    mediaStyle: normalizeMediaStyle(scene.mediaStyle),
  };
}

export function applySceneLook(scene: Scene, look: SceneLook): Scene {
  return {
    ...scene,
    fx: look.fx ? (normalizeFxMap(look.fx) ?? null) : null,
    partStyle: look.partStyle ? (normalizePartStyleMap(look.partStyle) ?? null) : null,
    mediaStyle: look.mediaStyle ? normalizeMediaStyle(look.mediaStyle) : null,
  };
}
