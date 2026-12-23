/**
 * «خروجی/ورودِ کتابخانه» (۲٫۲۷٫۰).
 *
 * خواستهٔ کاربر: کارِ ساخته‌شده بین نسخه‌ها/دستگاه‌ها گم نشود. یک فایلِ کوچکِ
 * JSON با هر دو کتابخانه:
 *
 *   { format: 'present-studio.kits', v: 1, fxKits: [...], lookKits: [...] }
 *
 * تصمیم‌ها:
 * - **ادغام، نه جایگزینی**: هنگامِ ورود، کیت‌های هم‌نام (بی‌توجه به بزرگیِ حروف)
 *   رد می‌شوند تا کارِ فعلی پاک نشود؛ بقیه اضافه می‌شوند.
 * - **همه‌چیز سالم‌سازی می‌شود** با همان نرمال‌سازهای خودِ کتابخانه‌ها؛ فایلِ
 *   خراب یا نسخهٔ ناشناس هیچ‌وقت برنامه را نمی‌شکند.
 * - بدونِ مرورگر است (به‌جز نامِ فایل)، پس `kit:check` آن را می‌سنجد.
 */
import type { FxKit } from './fxKits';
import { normalizeUserKits } from './fxKits';
import { normalizeLookKits, type LookKit } from './lookKits';
import { normalizeProjectStyles, type ProjectStyle } from './projectStyle';

export const KIT_BUNDLE_FORMAT = 'present-studio.kits';
export const KIT_BUNDLE_VERSION = 1;

export interface KitBundle {
  format: typeof KIT_BUNDLE_FORMAT;
  v: typeof KIT_BUNDLE_VERSION;
  exportedAt: number;
  fxKits: FxKit[];
  lookKits: LookKit[];
  /** سبک‌های پروژه (۲٫۲۹٫۰) — فایلِ قدیمی بدونِ این کلید هم خوانده می‌شود */
  projectStyles?: ProjectStyle[];
}

export function buildBundle(
  fxKits: readonly FxKit[],
  lookKits: readonly LookKit[],
  now = Date.now(),
  projectStyles: readonly ProjectStyle[] = [],
): KitBundle {
  const bundle: KitBundle = {
    format: KIT_BUNDLE_FORMAT,
    v: KIT_BUNDLE_VERSION,
    exportedAt: now,
    fxKits: normalizeUserKits([...fxKits]),
    lookKits: normalizeLookKits([...lookKits]),
  };
  const styles = normalizeProjectStyles([...projectStyles]);
  if (styles.length) bundle.projectStyles = styles;
  return bundle;
}

export interface KitBundleContent {
  fxKits: FxKit[];
  lookKits: LookKit[];
  projectStyles: ProjectStyle[];
  exportedAt: number;
}

/** فایلِ ورودی → محتوای سالم؛ `null` یعنی این فایل مالِ این برنامه نیست */
export function parseBundle(raw: unknown): KitBundleContent | null {
  const input = raw as Partial<KitBundle> | null;
  if (!input || typeof input !== 'object') return null;
  if (input.format !== KIT_BUNDLE_FORMAT || input.v !== KIT_BUNDLE_VERSION) return null;
  return {
    fxKits: normalizeUserKits(input.fxKits ?? []),
    lookKits: normalizeLookKits(input.lookKits ?? []),
    projectStyles: normalizeProjectStyles(input.projectStyles ?? []),
    exportedAt: Number.isFinite(input.exportedAt) ? Number(input.exportedAt) : 0,
  };
}

const key = (name: string) => name.trim().toLowerCase();

export interface MergeResult<T> {
  items: T[];
  added: number;
  skipped: number;
}

/** کیت‌های تازه را اضافه می‌کند و هم‌نام‌ها را رد می‌کند (بدونِ پاک‌کردنِ فعلی‌ها) */
export function mergeByName<T extends { name: string }>(
  current: readonly T[],
  incoming: readonly T[],
): MergeResult<T> {
  const seen = new Set(current.map((entry) => key(entry.name)));
  const fresh: T[] = [];
  let skipped = 0;
  for (const entry of incoming) {
    const id = key(entry.name);
    if (!id || seen.has(id)) {
      skipped += 1;
      continue;
    }
    seen.add(id);
    fresh.push(entry);
  }
  return { items: [...fresh, ...current], added: fresh.length, skipped };
}

/** نامِ فایلِ خروجی: `present-studio-kits-2026-12-08.json` */
export function bundleFileName(now = new Date()): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `present-studio-kits-${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}.json`;
}
