/**
 * الگوهای کارت (۲٫۱٫۱).
 *
 * خواستهٔ کاربر: «از المان‌ها این کارت را بتوان به‌عنوان الگو ذخیره کرد و چند
 * بار استفاده کرد؛ همچنین این سازوکار برای سایر المان‌ها باشد.»
 *
 * هر الگو یک «بدنهٔ المان» است (`kind` + دادهٔ همان المان) و در همین مرورگر
 * نگه داشته می‌شود؛ دقیقاً مثل الگوهای چیدمان که از قبل داشتیم. ساختار عمداً
 * عمومی است تا انواع دیگرِ المان هم بدونِ تغییرِ ذخیره‌سازی اضافه شوند.
 */

import type { OverlayItem, StatItem, Widget } from '../types';
import { normalizeStatParts } from './cardParts';

export type ElementPresetKind = 'stat' | 'widget' | 'overlay';

/** بدنهٔ الگو، بسته به نوعش */
export type ElementPresetBody = StatItem | Widget | OverlayItem;

export interface ElementPreset {
  id: string;
  kind: ElementPresetKind;
  /** نامی که کاربر می‌دهد (پیش‌فرض: عنوان/برچسبِ خودِ المان) */
  name: string;
  /** بدنهٔ المان؛ کارتِ شاخص، کارتِ داشبورد یا المانِ رویدادی */
  body: ElementPresetBody;
  savedAt: number;
}

const STORAGE_KEY = 'present-studio:element-presets:v1';
const MAX_PRESETS = 40;
export const ELEMENT_PRESETS_EVENT = 'present-studio:element-presets';

const hasStorage = (): boolean => {
  try {
    return typeof localStorage !== 'undefined';
  } catch {
    return false;
  }
};

let counter = 0;
const newPresetId = (): string => {
  counter += 1;
  return `preset-${Date.now().toString(36)}-${counter}`;
};

/** نرمال‌سازیِ الگوی ذخیره‌شده (فایلِ خراب یا نسخهٔ قدیمی پروژه را نمی‌شکند) */
function normalizePreset(raw: unknown): ElementPreset | null {
  if (!raw || typeof raw !== 'object') return null;
  const entry = raw as Partial<ElementPreset>;
  const kind = entry.kind;
  if (kind !== 'stat' && kind !== 'widget' && kind !== 'overlay') return null;
  const savedAt = Number(entry.savedAt) || Date.now();
  const fallbackName = entry.name ? String(entry.name).slice(0, 60) : '';
  if (kind === 'stat') {
    const body = (entry.body ?? {}) as StatItem;
    if (typeof body.label !== 'string' && typeof body.value !== 'string') return null;
    return {
      id: typeof entry.id === 'string' && entry.id ? entry.id : newPresetId(),
      kind,
      name: fallbackName || (body.label ?? 'کارت').toString().slice(0, 60),
      body: {
        ...body,
        label: (body.label ?? '').toString(),
        value: (body.value ?? '').toString(),
        hint: body.hint ? body.hint.toString() : undefined,
        parts: normalizeStatParts(body.parts) ?? undefined,
      },
      savedAt,
    };
  }
  const body = (entry.body ?? {}) as { kind?: string; title?: string } & Record<string, unknown>;
  if (typeof body.kind !== 'string') return null;
  return {
    id: typeof entry.id === 'string' && entry.id ? entry.id : newPresetId(),
    kind,
    name: fallbackName || (body.title ?? 'المان').toString().slice(0, 60),
    body: body as unknown as Widget | OverlayItem,
    savedAt,
  };
}

const readAll = (): ElementPreset[] => {
  if (!hasStorage()) return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map(normalizePreset)
      .filter((entry): entry is ElementPreset => entry !== null);
  } catch {
    return [];
  }
};

const writeAll = (list: ElementPreset[]): void => {
  if (!hasStorage()) return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list.slice(0, MAX_PRESETS)));
    window.dispatchEvent(new Event(ELEMENT_PRESETS_EVENT));
  } catch {
    /* حافظهٔ مرورگر پر/بسته است؛ ذخیره‌سازی بی‌صدا رد می‌شود */
  }
};

/** همهٔ الگوها، تازه‌ترین اول */
export function listElementPresets(kind?: ElementPresetKind): ElementPreset[] {
  const all = readAll().sort((a, b) => b.savedAt - a.savedAt);
  return kind ? all.filter((entry) => entry.kind === kind) : all;
}

/**
 * ذخیرهٔ هر المان به‌عنوان الگو (۲٫۱٫۱ برای کارت، ۲٫۱٫۲ برای بقیهٔ المان‌ها).
 * شناسه‌ها هنگامِ «افزودن» تازه می‌شوند تا دو نسخه در یک صحنه قاطی نشوند.
 */
export function saveElementPreset(
  kind: ElementPresetKind,
  body: ElementPresetBody,
  name?: string,
): ElementPreset {
  const label =
    kind === 'stat'
      ? (body as StatItem).label
      : ((body as { title?: string }).title ?? '');
  const preset: ElementPreset = {
    id: newPresetId(),
    kind,
    name: (name?.trim() || (label ?? '').trim() || 'المان بدونِ نام').slice(0, 60),
    body:
      kind === 'stat'
        ? {
            ...(body as StatItem),
            parts: normalizeStatParts((body as StatItem).parts) ?? undefined,
          }
        : { ...(body as unknown as Record<string, unknown>) } as unknown as Widget | OverlayItem,
    savedAt: Date.now(),
  };
  writeAll([preset, ...readAll()]);
  return preset;
}

/** ذخیرهٔ یک کارت به‌عنوان الگو؛ خروجی = همان الگوی ساخته‌شده */
export function saveCardPreset(stat: StatItem, name?: string): ElementPreset {
  return saveElementPreset('stat', stat, name);
}

export function removeElementPreset(id: string): void {
  writeAll(readAll().filter((entry) => entry.id !== id));
}

export function renameElementPreset(id: string, name: string): void {
  const clean = name.trim().slice(0, 60);
  if (!clean) return;
  writeAll(
    readAll().map((entry) => (entry.id === id ? { ...entry, name: clean } : entry)),
  );
}
