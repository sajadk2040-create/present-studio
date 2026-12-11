/**
 * الگوی چیدمان (از ۱٫۹۹٫۵؛ نام‌دار از ۱٫۹۹٫۶؛ داخل فایل پروژه از ۱٫۹۹٫۷).
 *
 * کاربر چیدمان دستی یک صحنه را با یک نام ذخیره می‌کند و بعد روی صحنه‌ی دیگری
 * از همان نوع (یا روی همه‌ی صحنه‌های همان نوع با یک کلیک) می‌نشاند. این فایل
 * دیگر خودش جایی نمی‌نویسد: فهرست الگوها بخشی از `Project` است، پس با فایل
 * پروژه جابه‌جا و پشتیبان‌گیری می‌شود. تنها استثنا خواندن یک‌باره‌ی الگوهای
 * نسخه‌ی قبل است که در `localStorage` جا مانده‌اند.
 */
import type { LayoutPreset, Project, Scene, SceneKind } from '../types';
import { hasCustomOffset, lockCustomOffsets, normalizeItemOffset } from './layers';

export type { LayoutPreset };

const MAX_NAME = 40;
const MAX_PRESETS = 40;
/** الگوهای نسخه‌های ۱٫۹۹٫۵ و ۱٫۹۹٫۶ که در مرورگر مانده‌اند */
const LEGACY_KEY = 'present-studio:layout-presets:v2';
const LEGACY_KEY_V1 = 'present-studio:layout-preset:v1';

function readRaw(key: string): unknown {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as unknown) : null;
  } catch {
    return null;
  }
}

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
      : 'الگوی قبلی';
  return {
    id,
    name,
    kind: parsed.kind as SceneKind,
    offsets,
    savedAt: Number(parsed.savedAt) || 0,
  };
}

/**
 * نرمال‌سازی فهرست الگوهای پروژه: رکورد خراب دور ریخته می‌شود، شناسه‌ی تکراری
 * یکی می‌شود و فهرست خالی `undefined` می‌دهد تا پروژه‌های قدیمی همان JSON قبلی
 * را داشته باشند.
 */
export function normalizeLayoutPresets(input: unknown): LayoutPreset[] | undefined {
  if (!Array.isArray(input)) return undefined;
  const out: LayoutPreset[] = [];
  const seen = new Set<string>();
  for (const entry of input) {
    const preset = toPreset(entry);
    if (!preset || seen.has(preset.id)) continue;
    seen.add(preset.id);
    out.push(preset);
    if (out.length >= MAX_PRESETS) break;
  }
  return out.length ? out : undefined;
}

/**
 * الگوهای یک نوع صحنه، به همان ترتیبی که در پروژه ذخیره شده‌اند.
 * (تا ۱٫۹۹٫۸ اینجا بر اساس `savedAt` مرتب می‌شد؛ از ۱٫۹۹٫۹ ترتیب دلخواه
 * کاربر حفظ می‌شود و الگوی تازه اول فهرست می‌آید.)
 */
export function presetsFor(
  presets: LayoutPreset[] | undefined,
  kind: SceneKind,
): LayoutPreset[] {
  return (presets ?? []).filter((preset) => preset.kind === kind);
}

/**
 * تغییر نام یک الگو (از ۱٫۹۹٫۹). نام خالی نادیده گرفته می‌شود؛ اگر نام روی
 * الگوی دیگری از همان نوع بیفتد، شماره می‌گیرد تا دو الگوی هم‌نام نداشته
 * باشیم (چون ذخیره‌ی نام تکراری همان الگو را به‌روز می‌کند).
 */
export function renameLayoutPreset(
  presets: LayoutPreset[] | undefined,
  id: string,
  name: string,
): LayoutPreset[] | undefined {
  const list = presets ?? [];
  const target = list.find((preset) => preset.id === id);
  if (!target) return presets;
  const clean = name.trim().slice(0, MAX_NAME);
  if (!clean || clean === target.name) return presets;
  const used = new Set(
    list
      .filter((preset) => preset.kind === target.kind && preset.id !== id)
      .map((preset) => preset.name),
  );
  let next = clean;
  let cursor = 2;
  while (used.has(next)) {
    next = `${clean} ${toFaDigits(cursor)}`.slice(0, MAX_NAME);
    cursor += 1;
  }
  return list.map((preset) => (preset.id === id ? { ...preset, name: next } : preset));
}

/**
 * جابه‌جایی یک الگو در فهرست دلخواه (از ۱٫۹۹٫۹) — فقط با هم‌نوع‌های خودش
 * عوض می‌شود تا الگوهای نوع‌های دیگر جابه‌جا نشوند.
 */
export function moveLayoutPreset(
  presets: LayoutPreset[] | undefined,
  id: string,
  direction: 'up' | 'down',
): LayoutPreset[] | undefined {
  const list = presets ?? [];
  const target = list.find((preset) => preset.id === id);
  if (!target) return presets;
  const sameKind = list
    .map((preset, index) => ({ preset, index }))
    .filter((entry) => entry.preset.kind === target.kind);
  const at = sameKind.findIndex((entry) => entry.preset.id === id);
  const other = at + (direction === 'up' ? -1 : 1);
  if (at < 0 || other < 0 || other >= sameKind.length) return presets;
  const a = sameKind[at].index;
  const b = sameKind[other].index;
  const next = list.slice();
  [next[a], next[b]] = [next[b], next[a]];
  return next;
}

function toFaDigits(value: number): string {
  return String(value).replace(/\d/g, (digit) => '۰۱۲۳۴۵۶۷۸۹'[Number(digit)]);
}

/** نام پیشنهادی بعدی برای همین نوع صحنه */
function nextName(kind: SceneKind, presets: LayoutPreset[]): string {
  const used = new Set(
    presets.filter((preset) => preset.kind === kind).map((preset) => preset.name),
  );
  let cursor = 1;
  while (used.has(`الگو ${toFaDigits(cursor)}`)) cursor += 1;
  return `الگو ${toFaDigits(cursor)}`;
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
 * ذخیره‌ی چیدمان فعلی صحنه به‌عنوان الگو در همان فهرست پروژه.
 * صحنه‌ی بدون جابه‌جایی دستی `null` می‌دهد. نام تکراری در همان نوع صحنه،
 * الگوی قبلی را به‌روز می‌کند تا فهرست پر از نام‌های یکسان نشود.
 */
export function saveLayoutPreset(
  presets: LayoutPreset[] | undefined,
  scene: Scene,
  name?: string,
): { presets: LayoutPreset[]; preset: LayoutPreset } | null {
  const offsets = normalizeItemOffset(scene.itemOffset);
  if (!offsets || !hasCustomOffset(scene)) return null;
  const list = presets ?? [];
  const clean = (name ?? '').trim().slice(0, MAX_NAME);
  const previous = clean
    ? list.find((preset) => preset.kind === scene.kind && preset.name === clean)
    : undefined;
  const preset: LayoutPreset = {
    id: previous?.id ?? newId(scene.kind, list),
    name: clean || nextName(scene.kind, list),
    kind: scene.kind,
    offsets,
    savedAt: Date.now(),
  };
  const next = previous
    ? list.map((entry) => (entry.id === preset.id ? preset : entry))
    : [preset, ...list];
  return { presets: next.slice(0, MAX_PRESETS), preset };
}

/** حذف یک الگو؛ فهرست خالی `undefined` می‌دهد تا از JSON حذف شود */
export function deleteLayoutPreset(
  presets: LayoutPreset[] | undefined,
  id: string,
): LayoutPreset[] | undefined {
  const next = (presets ?? []).filter((preset) => preset.id !== id);
  return next.length ? next : undefined;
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
 * اعمال یک الگو روی **همه‌ی صحنه‌های هم‌نوع** پروژه (از ۱٫۹۹٫۷)؛ برای وقتی
 * که می‌خواهی یک آرایش را در کل ارائه یک‌دست کنی. تعداد صحنه‌های هم‌نوعی که
 * دست خوردند برمی‌گردد.
 */
export function applyPresetToProject(
  project: Project,
  preset: LayoutPreset,
): { project: Project; applied: number } {
  let applied = 0;
  const scenes = project.scenes.map((scene) => {
    if (scene.kind !== preset.kind) return scene;
    applied += 1;
    return applyLayoutPreset(scene, preset);
  });
  if (!applied) return { project, applied: 0 };
  return { project: { ...project, scenes }, applied };
}

/**
 * ذخیره‌ی الگو از این صحنه + (اختیاری) اعمال فوری روی همه‌ی هم‌نوع‌ها +
 * (اختیاری) قفل‌کردن موقعیت آیتم‌های همین صحنه، همه در یک به‌روزرسانی پروژه
 * (از ۱٫۹۹٫۸). یک‌جا حساب می‌شود تا قفل و اعمال گروهی روی هم نیفتند.
 */
export function createPresetInProject(
  project: Project,
  scene: Scene,
  name: string,
  options: { lock?: boolean; applyAll?: boolean } = {},
): { project: Project; preset: LayoutPreset; applied: number; locked: boolean } | null {
  const saved = saveLayoutPreset(project.layoutPresets, scene, name);
  if (!saved) return null;
  let next: Project = { ...project, layoutPresets: saved.presets };
  let applied = 0;
  if (options.applyAll) {
    const result = applyPresetToProject(next, saved.preset);
    next = result.project;
    applied = result.applied;
  }
  let locked = false;
  if (options.lock) {
    next = {
      ...next,
      scenes: next.scenes.map((entry) => {
        if (entry.id !== scene.id) return entry;
        const patched = lockCustomOffsets(entry);
        if (patched !== entry) locked = true;
        return patched;
      }),
    };
  }
  return { project: next, preset: saved.preset, applied, locked };
}

/**
 * قفل‌کردن موقعیت آیتم‌هایی که در همین صحنه جابه‌جایی دستی دارند؛ برای وقتی
 * که کاربر می‌خواهد چیدمان ذخیره‌شده با کشیدن ناخواسته به هم نریزد.
 */
export function lockPresetPositions(scene: Scene): Scene {
  return lockCustomOffsets(scene);
}

/**
 * الگوهایی که نسخه‌ی ۱٫۹۹٫۶ در `localStorage` این مرورگر گذاشته بود؛ فقط
 * یک‌بار (در بارگذاری اول پروژه) خوانده می‌شوند و بعد کلیدشان پاک می‌شود تا
 * الگوی حذف‌شده با ری‌لود برنگردد.
 */
export function readLegacyPresets(): LayoutPreset[] {
  const fromV2 = (() => {
    const parsed = readRaw(LEGACY_KEY) as { presets?: unknown } | null;
    if (!parsed || !Array.isArray(parsed.presets)) return [];
    return normalizeLayoutPresets(parsed.presets) ?? [];
  })();
  const fromV1 = (() => {
    const parsed = readRaw(LEGACY_KEY_V1);
    if (!parsed) return [];
    const preset = toPreset({ ...(parsed as object), id: undefined, name: undefined });
    return preset ? [preset] : [];
  })();
  if (fromV2.length || fromV1.length) {
    try {
      localStorage.removeItem(LEGACY_KEY);
      localStorage.removeItem(LEGACY_KEY_V1);
    } catch {
      /* دسترسی به حافظه ممکن نیست */
    }
  }
  const seen = new Set(fromV2.map((preset) => preset.id));
  return [...fromV2, ...fromV1.filter((preset) => !seen.has(preset.id))];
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
