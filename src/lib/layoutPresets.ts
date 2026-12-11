/**
 * الگوی چیدمان (از ۱٫۹۹٫۵، چندالگویی از ۱٫۹۹٫۶).
 *
 * کاربر می‌تواند چیدمان دستی یک صحنه را با یک نام «ذخیره» کند و بعد روی صحنه‌ی
 * دیگری از همان نوع اعمال کند. هر تعداد الگو برای هر نوع صحنه می‌شود نگه داشت؛
 * فهرست هر صحنه فقط الگوهای همان نوع را نشان می‌دهد تا چیدمان نامربوط ننشیند.
 * ذخیره در `localStorage` است (مثل بقیه‌ی حالت‌های رابط) و کلیدش نسخه‌دار است؛
 * الگوی تک‌نفره‌ی نسخه‌ی قبل (v1) یک‌بار به همین فهرست منتقل می‌شود.
 */
import type { SceneKind } from '../types';
import type { Scene } from '../types';
import { hasCustomOffset, lockCustomOffsets, normalizeItemOffset } from './layers';

const KEY = 'present-studio:layout-presets:v2';
/** کلید نسخه‌ی ۱٫۹۹٫۵؛ فقط برای انتقال یک‌باره خوانده می‌شود */
const LEGACY_KEY = 'present-studio:layout-preset:v1';
const MAX_NAME = 40;
const MIGRATED_NAME = 'الگوی قبلی';

export interface LayoutPreset {
  id: string;
  name: string;
  kind: SceneKind;
  offsets: ({ x: number; y: number } | null)[];
  savedAt: number;
}

interface Store {
  version: 2;
  presets: LayoutPreset[];
}

const EMPTY: Store = { version: 2, presets: [] };

function readRaw(key: string): unknown {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as unknown) : null;
  } catch {
    return null;
  }
}

function writeStore(store: Store): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(store));
    return true;
  } catch {
    return false;
  }
}

/** یک رکورد ذخیره‌شده را به شکل معتبر تبدیل می‌کند (نامعتبر = null) */
function toPreset(input: unknown): LayoutPreset | null {
  if (!input || typeof input !== 'object') return null;
  const parsed = input as Partial<LayoutPreset>;
  if (typeof parsed.kind !== 'string') return null;
  const offsets = normalizeItemOffset(parsed.offsets);
  if (!offsets) return null;
  const id =
    typeof parsed.id === 'string' && parsed.id.trim()
      ? parsed.id.trim()
      : `preset-${parsed.kind}-${Number(parsed.savedAt) || Date.now()}`;
  const name =
    typeof parsed.name === 'string' && parsed.name.trim()
      ? parsed.name.trim().slice(0, MAX_NAME)
      : MIGRATED_NAME;
  return {
    id,
    name,
    kind: parsed.kind as SceneKind,
    offsets,
    savedAt: Number(parsed.savedAt) || 0,
  };
}

/** الگوی تک‌نفره‌ی ۱٫۹۹٫۵ را به فهرست جدید می‌آورد */
function legacyPreset(): LayoutPreset | null {
  const parsed = readRaw(LEGACY_KEY);
  if (!parsed) return null;
  const preset = toPreset({ ...(parsed as object), id: undefined, name: undefined });
  return preset;
}

/** همه‌ی الگوهای ذخیره‌شده (تازه‌ترین اول) */
export function listLayoutPresets(): LayoutPreset[] {
  const parsed = readRaw(KEY) as Partial<Store> | null;
  let presets: LayoutPreset[] = [];
  if (parsed && Array.isArray(parsed.presets)) {
    const seen = new Set<string>();
    for (const entry of parsed.presets) {
      const preset = toPreset(entry);
      if (!preset || seen.has(preset.id)) continue;
      seen.add(preset.id);
      presets.push(preset);
    }
  }
  if (!presets.length) {
    const legacy = legacyPreset();
    if (legacy) {
      presets = [legacy];
      writeStore({ version: 2, presets });
    }
  }
  return presets.sort((a, b) => b.savedAt - a.savedAt);
}

/** الگوهای یک نوع صحنه */
export function layoutPresetsFor(kind: SceneKind): LayoutPreset[] {
  return listLayoutPresets().filter((preset) => preset.kind === kind);
}

/** نام پیشنهادی بعدی برای همین نوع صحنه */
function nextName(kind: SceneKind, presets: LayoutPreset[]): string {
  const used = new Set(presets.filter((preset) => preset.kind === kind).map((preset) => preset.name));
  let cursor = 1;
  while (used.has(`الگو ${toFaDigits(cursor)}`)) cursor += 1;
  return `الگو ${toFaDigits(cursor)}`;
}

function toFaDigits(value: number): string {
  return String(value).replace(/\d/g, (digit) => '۰۱۲۳۴۵۶۷۸۹'[Number(digit)]);
}

function newId(kind: SceneKind, presets: LayoutPreset[]): string {
  const base = `preset-${kind}-${Date.now().toString(36)}`;
  let id = base;
  let cursor = 1;
  while (presets.some((preset) => preset.id === id)) {
    cursor += 1;
    id = `${base}-${cursor}`;
  }
  return id;
}

/**
 * ذخیره‌ی چیدمان فعلی صحنه به‌عنوان الگو.
 * اگر صحنه چیدمان دستی نداشته باشد `null` برمی‌گرداند. نام تکراری در همان نوع
 * صحنه، الگوی قبلی را به‌روز می‌کند تا فهرست پر از نام‌های یکسان نشود.
 */
export function saveLayoutPreset(scene: Scene, name?: string): LayoutPreset | null {
  const offsets = normalizeItemOffset(scene.itemOffset);
  if (!offsets || !hasCustomOffset(scene)) return null;
  const presets = listLayoutPresets();
  const clean = (name ?? '').trim().slice(0, MAX_NAME);
  const previous = clean
    ? presets.find((preset) => preset.kind === scene.kind && preset.name === clean)
    : undefined;
  const preset: LayoutPreset = {
    id: previous?.id ?? newId(scene.kind, presets),
    name: clean || nextName(scene.kind, presets),
    kind: scene.kind,
    offsets,
    savedAt: Date.now(),
  };
  const next = previous
    ? presets.map((entry) => (entry.id === preset.id ? preset : entry))
    : [preset, ...presets];
  if (!writeStore({ version: 2, presets: next })) return null;
  return preset;
}

/** حذف یک الگو و برگرداندن فهرست تازه */
export function deleteLayoutPreset(id: string): LayoutPreset[] {
  const next = listLayoutPresets().filter((preset) => preset.id !== id);
  writeStore({ version: 2, presets: next });
  return next;
}

/**
 * اعمال الگو روی یک صحنه: فقط به تعداد آیتم‌های همان صحنه، و اگر نوع صحنه
 * یکی نباشد کاری نمی‌کند تا چیدمان نامربوط روی صحنه ننشیند.
 */
export function applyLayoutPreset(scene: Scene, preset: LayoutPreset): Scene {
  if (scene.kind !== preset.kind) return scene;
  const offsets = preset.offsets.slice(0, Math.max(1, sceneItemCount(scene)));
  return { ...scene, itemOffset: offsets.some((entry) => entry !== null) ? offsets : null };
}

/**
 * قفل‌کردن موقعیت آیتم‌هایی که در همین صحنه جابه‌جایی دستی دارند؛ برای وقتی
 * که کاربر می‌خواهد چیدمان ذخیره‌شده با کشیدن ناخواسته به هم نریزد.
 */
export function lockPresetPositions(scene: Scene): Scene {
  return lockCustomOffsets(scene);
}

/** تعداد آیتم‌های صحنه بدون وابستگی به لایه‌ها (برای بریدن الگو) */
function sceneItemCount(scene: Scene): number {
  switch (scene.kind) {
    case 'bullets':
      return scene.bullets.length;
    case 'stats':
      return scene.stats.length;
    case 'table':
      return scene.table?.rows?.length ?? 0;
    case 'spatial':
      return scene.spatial?.items?.length ?? 0;
    case 'board':
      return scene.elements?.length ?? 0;
    case 'gallery':
      return scene.gallery?.mediaIds?.length ?? 0;
    default:
      return 0;
  }
}
