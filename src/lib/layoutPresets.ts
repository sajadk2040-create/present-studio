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
import {
  clearLayerOffsets,
  hasCustomOffset,
  lockCustomOffsets,
  MOVABLE_ITEM_KINDS,
  normalizeItemOffset,
} from './layers';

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

/** حالت‌های نمایش فهرست الگوها (از ۱٫۹۹٫۱۳) */
export type PresetSort = 'manual' | 'name' | 'recent';

/**
 * مرتب‌سازی نمایشی فهرست الگوها (از ۱٫۹۹٫۱۳).
 *
 * `manual` همان ترتیب دلخواه پروژه است، `name` الفبایی فارسی و `recent`
 * تازه‌ترین ذخیره اول (آماده‌های داخلی `savedAt: 0` دارند و آخر می‌آیند).
 * این تابع فقط برای نمایش است و ترتیب ذخیره‌شده را عوض نمی‌کند.
 */
export function sortPresetsFor(presets: LayoutPreset[], sort: PresetSort): LayoutPreset[] {
  if (sort === 'manual') return presets;
  const list = presets.slice();
  if (sort === 'name') {
    list.sort((a, b) => a.name.localeCompare(b.name, 'fa'));
  } else {
    list.sort((a, b) => b.savedAt - a.savedAt);
  }
  return list;
}

/**
 * شماره‌ی الگو از کد کلید میان‌بر (از ۱٫۹۹٫۱۴): `Digit1`..`Digit9` و
 * `Numpad1`..`Numpad9` به اندیس صفرپایه‌ی فهرست تبدیل می‌شوند؛ بقیه `null`.
 * جدا گذاشته شده تا بشود بدون مرورگر تستش کرد.
 */
export function presetShortcutIndex(code: string): number | null {
  const match = /^(?:Digit|Numpad)([1-9])$/.exec(code);
  return match ? Number(match[1]) - 1 : null;
}

/** انواع صحنه‌ای که پروژه می‌شناسد (برای اعتبارسنجی پیش‌فرض‌ها) */
const KNOWN_KINDS = new Set<string>([
  'title',
  'map',
  'focus',
  'highlight',
  'gallery',
  'chart',
  'bullets',
  'stats',
  'quote',
  'social',
  'trail',
  'report',
  'table',
  'newspaper',
  'clip',
  'spatial',
  'org',
  'board',
]);

/**
 * نرمال‌سازی «الگوی پیش‌فرض هر نوع صحنه» (از ۱٫۹۹٫۱۴): فقط نوع‌های شناخته‌شده
 * و شناسه‌های متنی می‌مانند و نقشه‌ی خالی `undefined` می‌دهد تا پروژه‌های
 * قدیمی همان JSON قبلی را داشته باشند.
 */
export function normalizeLayoutDefaults(
  input: unknown,
): Partial<Record<SceneKind, string>> | undefined {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return undefined;
  const out: Partial<Record<SceneKind, string>> = {};
  let count = 0;
  for (const [kind, value] of Object.entries(input as Record<string, unknown>)) {
    if (!KNOWN_KINDS.has(kind)) continue;
    if (typeof value !== 'string' || !value.trim()) continue;
    out[kind as SceneKind] = value.trim();
    count += 1;
  }
  return count ? out : undefined;
}

/** الگوی پیش‌فرض یک نوع صحنه (الگوی پروژه، وگرنه چیدمان آماده) */
export function defaultPresetFor(
  project: Project,
  kind: SceneKind,
  count: number,
): LayoutPreset | null {
  const id = project.layoutDefaults?.[kind];
  if (!id) return null;
  const stored = project.layoutPresets?.find((preset) => preset.id === id);
  if (stored) return stored.kind === kind ? stored : null;
  return builtinPresetsFor(kind, count).find((preset) => preset.id === id) ?? null;
}

/**
 * اعمال الگوی پیش‌فرض روی یک صحنه‌ی تازه (از ۱٫۹۹٫۱۴). صحنه‌ای که پیش‌فرض
 * ندارد یا پیش‌فرضش برای نوع دیگری است، دست‌نخورده برمی‌گردد.
 */
export function applyDefaultPreset(project: Project, scene: Scene): Scene {
  const preset = defaultPresetFor(project, scene.kind, itemCountOf(scene));
  if (!preset) return scene;
  return applyLayoutPreset(scene, preset);
}

/** تعیین/برداشتن الگوی پیش‌فرض یک نوع صحنه (`null` = برداشتن) */
export function withDefaultPreset(
  project: Project,
  kind: SceneKind,
  id: string | null,
): Project {
  const current = { ...(project.layoutDefaults ?? {}) };
  if (id) current[kind] = id;
  else delete current[kind];
  return {
    ...project,
    layoutDefaults: Object.keys(current).length ? current : undefined,
  };
}

/**
 * پاک‌کردن همه‌ی الگوهای یک نوع صحنه (از ۱٫۹۹٫۱۳)؛ آماده‌های داخلی در
 * فهرست پروژه نیستند، پس دست‌نخورده می‌مانند. فهرست خالی `undefined` می‌دهد.
 */
export function clearPresetsForKind(
  presets: LayoutPreset[] | undefined,
  kind: SceneKind,
): { presets: LayoutPreset[] | undefined; cleared: number } {
  const list = presets ?? [];
  // آماده‌های داخلی در فهرست پروژه نیستند؛ اگر هم بودند پاک نمی‌شوند
  const kept = list.filter((preset) => preset.kind !== kind || preset.builtin);
  const cleared = list.length - kept.length;
  if (!cleared) return { presets, cleared: 0 };
  return { presets: kept.length ? kept : undefined, cleared };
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

/**
 * چیدمان‌های آماده‌ی داخلی (از ۱٫۹۹٫۱۰، وابسته به تعداد آیتم از همان نسخه).
 *
 * چند آرایش سرراست برای صحنه‌های «فهرست» و «آمار» که از ابتدا در گالری
 * هستند؛ در فایل پروژه ذخیره نمی‌شوند (پرچم `builtin`) و فقط با «اعمال»
 * روی صحنه می‌نشینند. آفست‌ها با تعداد آیتم‌های همان صحنه ساخته می‌شوند تا
 * روی صحنه‌ی دو، سه یا چهارآیتمی هم مرتب بنشیند و از قاب بیرون نزند
 * (بیشترین جابه‌جایی ۱۳۵ پیکسل از ۷۸۰/۲۸۰ مجاز).
 */
type BuiltinShape = {
  /** بخش آخر شناسه؛ کاملش می‌شود `builtin-<kind>-<slug>` */
  slug: string;
  name: string;
  kind: SceneKind;
  offsets: (count: number) => { x: number; y: number }[];
};

const step = (index: number, count: number, amount: number) =>
  Math.round((index - (count - 1) / 2) * amount);

const SHAPES: BuiltinShape[] = [
  {
    slug: 'open',
    name: 'کارت‌ها بازتر',
    kind: 'stats',
    offsets: (count) =>
      Array.from({ length: count }, (_, index) => ({ x: step(index, count, 90), y: 0 })),
  },
  {
    slug: 'stair',
    name: 'پله‌ی نزولی',
    kind: 'stats',
    offsets: (count) =>
      Array.from({ length: count }, (_, index) => ({
        x: step(index, count, 90),
        y: step(index, count, 70),
      })),
  },
  {
    slug: 'arc',
    name: 'قوس بالا',
    kind: 'stats',
    offsets: (count) => {
      const center = (count - 1) / 2;
      return Array.from({ length: count }, (_, index) => ({
        x: 0,
        y: Math.round((Math.abs(index - center) - center) * 70),
      }));
    },
  },
  {
    slug: 'air',
    name: 'سطرهای بازتر',
    kind: 'bullets',
    offsets: (count) =>
      Array.from({ length: count }, (_, index) => ({ x: 0, y: step(index, count, 90) })),
  },
  {
    slug: 'stair',
    name: 'پله‌ی ملایم',
    kind: 'bullets',
    offsets: (count) =>
      Array.from({ length: count }, (_, index) => ({
        x: step(index, count, 90),
        y: step(index, count, 45),
      })),
  },
  {
    slug: 'slope',
    name: 'شیب افقی',
    kind: 'bullets',
    offsets: (count) =>
      Array.from({ length: count }, (_, index) => ({ x: step(index, count, 80), y: 0 })),
  },
];

/**
 * چیدمان‌های آماده برای یک نوع صحنه با تعداد مشخص آیتم (کمتر از دو آیتم =
 * فهرست خالی، چون جابه‌جایی معنایی ندارد).
 */
export function builtinPresetsFor(kind: SceneKind, count = 3): LayoutPreset[] {
  const n = Math.max(0, Math.floor(count));
  if (n < 2) return [];
  return SHAPES.filter((shape) => shape.kind === kind).map((shape) => ({
    id: `builtin-${shape.kind}-${shape.slug}`,
    name: shape.name,
    kind: shape.kind,
    offsets: shape.offsets(n),
    savedAt: 0,
    builtin: true,
  }));
}

/** آیا این شناسه مربوط به یک چیدمان آماده‌ی داخلی است؟ */
export function isBuiltinPreset(id: string): boolean {
  return id.startsWith('builtin-');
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
  if (!MOVABLE_ITEM_KINDS.has(scene.kind)) return null;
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
  if (scene.kind !== preset.kind || !MOVABLE_ITEM_KINDS.has(scene.kind)) return scene;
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
  options: { lock?: boolean } = {},
): { project: Project; applied: number; locked: number } {
  let applied = 0;
  let locked = 0;
  const scenes = project.scenes.map((scene) => {
    if (scene.kind !== preset.kind || !MOVABLE_ITEM_KINDS.has(scene.kind)) return scene;
    applied += 1;
    const next = applyLayoutPreset(scene, preset);
    if (!options.lock) return next;
    const lockedScene = lockCustomOffsets(next);
    if (lockedScene !== next) locked += 1;
    return lockedScene;
  });
  if (!applied) return { project, applied: 0, locked: 0 };
  return { project: { ...project, scenes }, applied, locked };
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
 * برون‌بری الگوها به یک فایل JSON (از ۱٫۹۹٫۱۲).
 *
 * برای جابه‌جایی الگوها بین پروژه‌ها یا نگه‌داشتن نسخه‌ی پشتیبان. چیدمان‌های
 * آماده‌ی داخلی در فایل نمی‌آیند (همه‌جا از قبل هستند) و شکل خروجی نسخه‌دار
 * است تا اگر ساختار داده عوض شد، فایل قدیمی با پیام روشن رد شود.
 */
export function exportPresetsJson(presets: LayoutPreset[] | undefined): string {
  const list = (presets ?? []).filter((preset) => !preset.builtin);
  return JSON.stringify({ app: 'present-studio', kind: 'layout-presets', version: 1, presets: list }, null, 2);
}

/**
 * درون‌بری الگوها از فایل (از ۱٫۹۹٫۱۲).
 *
 * هر رکورد نرمال می‌شود؛ اگر الگویی با همان شناسه **یا** همان نام و همان
 * نوع صحنه در پروژه باشد، به‌روز می‌شود و بقیه اضافه می‌شوند. تعداد افزوده و
 * به‌روزشده برمی‌گردد تا پیام روشن باشد.
 */
export function importPresetsJson(
  presets: LayoutPreset[] | undefined,
  raw: string,
): { presets: LayoutPreset[]; added: number; updated: number } | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== 'object') return null;
  const payload = parsed as { presets?: unknown; kind?: unknown };
  if (payload.kind !== undefined && payload.kind !== 'layout-presets') return null;
  if (!Array.isArray(payload.presets)) return null;
  const incoming = normalizeLayoutPresets(payload.presets);
  if (!incoming) return null;

  const list = (presets ?? []).slice();
  let added = 0;
  let updated = 0;
  for (const preset of incoming) {
    const index = list.findIndex(
      (entry) =>
        entry.id === preset.id ||
        (entry.kind === preset.kind && entry.name === preset.name),
    );
    if (index >= 0) {
      list[index] = { ...preset, id: list[index].id };
      updated += 1;
    } else {
      list.unshift(preset);
      added += 1;
    }
  }
  return { presets: list.slice(0, MAX_PRESETS), added, updated };
}

/**
 * برداشتن یک چیدمان آماده به فهرست الگوهای خودِ کاربر (از ۱٫۹۹٫۱۱): همان
 * آرایش روی صحنه‌ی جاری می‌نشیند، هم‌زمان به‌عنوان یک الگوی نام‌دار در پروژه
 * ذخیره می‌شود و (اختیاری) موقعیت آیتم‌ها قفل می‌شود. همه در یک به‌روزرسانی.
 */
export function adoptPresetIntoProject(
  project: Project,
  scene: Scene,
  preset: LayoutPreset,
  options: { lock?: boolean } = {},
): { project: Project; preset: LayoutPreset; locked: boolean } | null {
  if (scene.kind !== preset.kind) return null;
  const saved = saveLayoutPreset(
    project.layoutPresets,
    { ...scene, itemOffset: preset.offsets } as Scene,
    preset.name,
  );
  if (!saved) return null;
  const applied = applyLayoutPreset(scene, preset);
  const next = options.lock ? lockCustomOffsets(applied) : applied;
  return {
    project: {
      ...project,
      layoutPresets: saved.presets,
      scenes: project.scenes.map((entry) => (entry.id === scene.id ? next : entry)),
    },
    preset: saved.preset,
    locked: next !== applied,
  };
}

/**
 * پاک‌کردن جابه‌جایی‌های دستی همه‌ی صحنه‌های یک نوع (از ۱٫۹۹٫۱۱) — جفتِ
 * «اعمال روی همه‌ی هم‌نوع‌ها» تا با یک کلیک به چیدمان خودکار برگردند.
 */
export function resetOffsetsForKind(
  project: Project,
  kind: SceneKind,
): { project: Project; cleared: number } {
  let cleared = 0;
  const scenes = project.scenes.map((scene) => {
    if (scene.kind !== kind || !MOVABLE_ITEM_KINDS.has(scene.kind) || !hasCustomOffset(scene)) return scene;
    cleared += 1;
    return clearLayerOffsets(scene);
  });
  if (!cleared) return { project, cleared: 0 };
  return { project: { ...project, scenes }, cleared };
}

/**
 * قفل‌کردن موقعیت آیتم‌هایی که در همین صحنه جابه‌جایی دستی دارند؛ برای وقتی
 * که کاربر می‌خواهد چیدمان ذخیره‌شده با کشیدن ناخواسته به هم نریزد.
 */
export function lockPresetPositions(scene: Scene): Scene {
  return MOVABLE_ITEM_KINDS.has(scene.kind) ? lockCustomOffsets(scene) : scene;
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
export function itemCountOf(scene: Scene): number {
  return sceneItemCount(scene);
}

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
