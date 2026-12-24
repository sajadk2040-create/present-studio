/**
 * «کیتِ ظاهر» (۲٫۲۶٫۰).
 *
 * خواستهٔ کاربر: «از این حالت یک کیت بساز» — همان حالتِ برنده (افکت + استایل +
 * قاب) با یک نام ذخیره شود و بعداً روی هر قسمتِ دیگر با یک کلیک بنشیند.
 *
 * تفاوت با «کیتِ افکت» (۲٫۱۰٫۰): آن یکی فقط فهرستِ لایه‌هاست؛ این یکی کلِ
 * «ظاهر» است — همان چیزی که `lookClip` کپی می‌کند، ولی نام‌دار و ماندگار.
 * ذخیره در `localStorage`، مثلِ کیت‌های افکت.
 */
import type { Scene } from '../types';
import { isStyleablePart } from './partStyle';
import { itemTitleKey, supportsItemTitleText } from './fxParts';
import { lookIsEmpty, normalizeLookClip, type LookSnapshot } from './lookClip';

export interface LookKit {
  id: string;
  name: string;
  /** همان ساختاری که کپی/چسباندنِ ظاهر استفاده می‌کند */
  look: LookSnapshot;
  /** زمانِ ساخت (میلی‌ثانیه) — برای مرتب‌کردنِ تازه‌ها بالا */
  at: number;
}

const STORE_KEY = 'present-studio:look-kits';
const MAX_KITS = 40;

/**
 * کلیدِ استایلِ متن برای یک هدفِ افکت.
 *
 * کارت `item:2` در صحنه‌هایی که متنِ عنوان دارند، استایلش روی `item:2:title`
 * می‌نشیند؛ بقیهٔ هدف‌ها (عنوان/زیرنویس/زیرنویسِ نریشن) خودشان کلیدِ استایل‌اند.
 */
export function styleKeyForTarget(scene: Pick<Scene, 'kind'>, target: string): string | null {
  const item = /^item:(\d+)$/.exec(target);
  if (item) {
    const index = Number(item[1]);
    return supportsItemTitleText(scene.kind) ? itemTitleKey(index) : null;
  }
  return isStyleablePart(target) ? target : null;
}

export function makeLookKit(name: string, look: LookSnapshot, at = Date.now()): LookKit | null {
  const clean = name.trim().slice(0, 40);
  if (!clean || lookIsEmpty(look)) return null;
  return {
    id: `look-${at.toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    name: clean,
    look,
    at,
  };
}

/** فهرست را سالم می‌کند: نامعتبر/تکراری دور ریخته می‌شود، تازه‌ها اول */
export function normalizeLookKits(input: unknown): LookKit[] {
  if (!Array.isArray(input)) return [];
  const seen = new Set<string>();
  const out: LookKit[] = [];
  for (const entry of input) {
    if (!entry || typeof entry !== 'object') continue;
    const raw = entry as Partial<LookKit>;
    const name = typeof raw.name === 'string' ? raw.name.trim().slice(0, 40) : '';
    const look = normalizeLookClip(raw.look);
    if (!name || !look) continue;
    const id = typeof raw.id === 'string' && raw.id ? raw.id.slice(0, 60) : `look-${out.length}`;
    if (seen.has(id)) continue;
    seen.add(id);
    out.push({
      id,
      name,
      look,
      at: Number.isFinite(raw.at) ? Number(raw.at) : 0,
    });
    if (out.length >= MAX_KITS) break;
  }
  return out.sort((a, b) => b.at - a.at);
}

/** افزودن یا جایگزینیِ کیتِ هم‌نام (تا فهرست پر از تکرار نشود) */
export function upsertLookKit(kits: readonly LookKit[], kit: LookKit): LookKit[] {
  const rest = kits.filter((entry) => entry.name !== kit.name && entry.id !== kit.id);
  return [kit, ...rest].slice(0, MAX_KITS);
}

export function removeLookKit(kits: readonly LookKit[], id: string): LookKit[] {
  return kits.filter((entry) => entry.id !== id);
}

export function readLookKits(): LookKit[] {
  try {
    const raw = window.localStorage.getItem(STORE_KEY);
    return raw ? normalizeLookKits(JSON.parse(raw)) : [];
  } catch {
    return [];
  }
}

export function writeLookKits(kits: readonly LookKit[]): void {
  try {
    window.localStorage.setItem(STORE_KEY, JSON.stringify(kits.slice(0, MAX_KITS)));
  } catch {
    /* حالتِ خصوصی/بستهٔ مرورگر: فقط در حافظه می‌ماند */
  }
}
