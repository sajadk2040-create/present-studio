/**
 * «کیتِ پشته» (۲٫۱۰٫۰) — پشتهٔ افکت به‌عنوان ابزارِ قابلِ حمل.
 *
 * خواستهٔ کاربر: «هدف toolkit است، نه چند قالب؛ راهکار عمومی و ترکیب‌پذیر باشد».
 * در ۲٫۸٫۰/۲٫۹٫۰ پشته روی هر قسمت ساخته می‌شد، ولی هر بار از صفر: پریست‌ها
 * داخلِ پنل و غیرقابلِ‌حمل بودند. این‌جا همان پشته‌ها «کیت» می‌شوند:
 *
 *  - کیت = نام + توضیح + برچسب‌ها + فهرستِ لایه‌ها (بدونِ شناسه).
 *  - کتابخانهٔ کیت‌ها **سراسری** است: یک کیت را در صحنهٔ ۳ روی یک کارت ذخیره
 *    می‌کنی و در صحنهٔ ۷ روی ردیف یا کالاوت درج می‌کنی.
 *  - صافیِ برچسب («ورود»، «خروج»، «هایلایت»…) همان «ابزارها» را یک‌جا نشان می‌دهد.
 *  - درج دو حالت دارد: «افزودن» به پشتهٔ فعلی یا «جایگزینیِ» آن؛ چون هر تعداد
 *    افکت مجاز است، هیچ سقفی روی تعدادِ لایه‌ها گذاشته نمی‌شود.
 *
 * اسکلتِ داده همان `scene.fx` است که رندرر می‌خواند، پس این ماژول فقط نقشه را
 * می‌سازد و هیچ وابستگی‌ای به رندرر/مرورگر ندارد (آزمون: `npm run kit:check`).
 */
import type { FxKind, FxLayer } from '../types';
import {
  DEFAULT_FX_LAYER,
  fxLayersFor,
  newFxId,
  normalizeFxLayer,
} from './fxStack';

export type FxKitTag = 'enter' | 'exit' | 'highlight' | 'zoom' | 'structure' | 'attention';

export const FX_KIT_TAGS: readonly FxKitTag[] = [
  'enter',
  'exit',
  'highlight',
  'zoom',
  'structure',
  'attention',
];

export const FX_KIT_TAG_LABELS: Record<FxKitTag, string> = {
  enter: 'ورود',
  exit: 'خروج',
  highlight: 'هایلایت',
  zoom: 'زوم',
  structure: 'بازشدن',
  attention: 'توجه',
};

export const FX_KIT_TAG_NOTES: Record<FxKitTag, string> = {
  enter: 'قسمت از حالتِ غیرفعال وارد می‌شود',
  exit: 'قسمت در پایان محو/دور می‌شود',
  highlight: 'نوارِ رنگی پشتِ متن',
  zoom: 'بزرگ‌نماییِ آرام یا کوبشی',
  structure: 'بازشدنِ کشویی و ساختنِ شکل',
  attention: 'پاپ و چرخش برای جلبِ نگاه',
};

/** لایهٔ کیت: مثلِ لایهٔ واقعی، ولی بی‌شناسه و بی‌ترتیب (هنگامِ درج ساخته می‌شوند) */
export type FxKitLayer = Omit<Partial<FxLayer>, 'kind' | 'id' | 'order'> & { kind: FxKind };

export interface FxKit {
  id: string;
  name: string;
  note: string;
  tags: FxKitTag[];
  layers: FxKitLayer[];
}

/** «افزودن» = کیت روی پشتهٔ فعلی سوار می‌شود؛ «جایگزینی» = پشتهٔ فعلی کنار می‌رود */
export type FxKitApply = 'append' | 'replace';

/**
 * کتابخانهٔ آماده — هر کیت یک پشتهٔ کامل است، نه یک قالبِ صحنه.
 * پنج موردِ اول همان پریست‌های ۲٫۸٫۰ هستند تا رفتارِ قبلی عوض نشود.
 */
export const BUILTIN_FX_KITS: readonly FxKit[] = [
  {
    id: 'kit-soft-in',
    name: 'ورودِ ملایم',
    note: 'محو + زومِ کوچک از پایین',
    tags: ['enter', 'zoom'],
    layers: [
      { kind: 'fade', mode: 'in', start: 0, duration: 0.6, amount: 0.9, dir: 'down' },
      { kind: 'zoom', mode: 'in', start: 0, duration: 0.8, amount: 0.4 },
      { kind: 'slide', mode: 'in', start: 0, duration: 0.7, amount: 0.25, dir: 'down' },
    ],
  },
  {
    id: 'kit-cinematic-out',
    name: 'خروجِ سینمایی',
    note: 'بلور + محو + زومِ آرام در پایان',
    tags: ['exit', 'zoom'],
    layers: [
      { kind: 'blur', mode: 'out', start: 1.6, duration: 1, amount: 0.7 },
      { kind: 'fade', mode: 'out', start: 1.8, duration: 0.9, amount: 0.8 },
      { kind: 'zoom', mode: 'out', start: 1.6, duration: 1.2, amount: 0.3 },
    ],
  },
  {
    id: 'kit-kenburns',
    name: 'زومِ آرام (کن‌برنز)',
    note: 'در کلِ مدت، بی‌صدا بزرگ می‌شود',
    tags: ['zoom'],
    layers: [{ kind: 'kenburns', mode: 'in', start: 0, duration: 4, amount: 0.8 }],
  },
  {
    id: 'kit-highlight',
    name: 'هایلایتِ ماژیکی',
    note: 'نوارِ رنگی پشتِ عنوان، با جهت و رنگ',
    tags: ['highlight'],
    layers: [{ kind: 'highlight', mode: 'in', start: 0.25, duration: 0.7, amount: 0.8, dir: 'end', radius: 12 }],
  },
  {
    id: 'kit-punch',
    name: 'کوبش + بازشدن',
    note: 'کارتی باز می‌شود و پاپ می‌کند',
    tags: ['structure', 'attention', 'enter'],
    layers: [
      { kind: 'unfold', mode: 'in', start: 0, duration: 0.5, amount: 1 },
      { kind: 'pop', mode: 'in', start: 0.1, duration: 0.5, amount: 0.8 },
    ],
  },
  {
    id: 'kit-card-reveal',
    name: 'ظهورِ کارتی',
    note: 'از باریکه باز می‌شود، هم‌زمان محو می‌شود',
    tags: ['structure', 'enter'],
    layers: [
      { kind: 'unfold', mode: 'in', start: 0, duration: 0.45, amount: 1 },
      { kind: 'fade', mode: 'in', start: 0.05, duration: 0.5, amount: 0.7 },
      { kind: 'pop', mode: 'in', start: 0.2, duration: 0.45, amount: 0.4 },
    ],
  },
  {
    id: 'kit-focus-blur',
    name: 'تمرکز با بلور',
    note: 'از تار به واضح؛ برای آوردنِ نگاه به یک عدد',
    tags: ['attention', 'enter', 'zoom'],
    layers: [
      { kind: 'blur', mode: 'in', start: 0, duration: 0.7, amount: 0.9 },
      { kind: 'zoom', mode: 'in', start: 0, duration: 0.8, amount: 0.3 },
      { kind: 'fade', mode: 'in', start: 0, duration: 0.5, amount: 0.6 },
    ],
  },
  {
    id: 'kit-tilt-in',
    name: 'چرخشِ ملایم',
    note: 'کج می‌آید و صاف می‌نشیند',
    tags: ['enter', 'attention'],
    layers: [
      { kind: 'rotate', mode: 'in', start: 0, duration: 0.7, amount: 0.5, dir: 'up' },
      { kind: 'fade', mode: 'in', start: 0.1, duration: 0.6, amount: 0.8 },
    ],
  },
  {
    id: 'kit-highlight-zoom',
    name: 'هایلایت + زومِ کوتاه',
    note: 'نوار کشیده می‌شود و متن کمی جلو می‌آید',
    tags: ['highlight', 'zoom', 'attention'],
    layers: [
      { kind: 'highlight', mode: 'in', start: 0.2, duration: 0.6, amount: 0.7, dir: 'start' },
      { kind: 'zoom', mode: 'in', start: 0.15, duration: 0.5, amount: 0.2 },
    ],
  },
  {
    id: 'kit-exit-quick',
    name: 'خروجِ سریع',
    note: 'محو و بالا رفتن در نیم‌ثانیه',
    tags: ['exit'],
    layers: [
      { kind: 'fade', mode: 'out', start: 0, duration: 0.35, amount: 0.95 },
      { kind: 'slide', mode: 'out', start: 0, duration: 0.4, amount: 0.3, dir: 'up' },
    ],
  },
];

/* ---------------- سالم‌سازی و کتابخانهٔ کاربر ---------------- */

export const USER_KIT_KEY = 'present-studio.fx-kits.v1';
export const MAX_USER_KITS = 40;

const isTag = (value: unknown): value is FxKitTag => FX_KIT_TAGS.includes(value as FxKitTag);

function cleanName(value: unknown): string {
  return typeof value === 'string' ? value.trim().slice(0, 40) : '';
}

/** یک کیتِ خام (از حافظهٔ مرورگر یا ورودیِ کاربر) را سالم می‌کند */
export function normalizeFxKit(raw: unknown, fallbackId?: string): FxKit | null {
  if (!raw || typeof raw !== 'object') return null;
  const input = raw as Partial<FxKit>;
  const name = cleanName(input.name);
  if (!name || !Array.isArray(input.layers)) return null;
  const layers: FxKitLayer[] = [];
  input.layers.forEach((entry) => {
    const layer = normalizeFxLayer(entry);
    if (!layer) return;
    layers.push({
      kind: layer.kind,
      mode: layer.mode,
      start: layer.start,
      duration: layer.duration,
      amount: layer.amount,
      dir: layer.dir,
      easing: layer.easing,
      color: layer.color,
      radius: layer.radius,
    });
  });
  if (!layers.length) return null;
  return {
    id: typeof input.id === 'string' && input.id ? input.id : fallbackId ?? newFxId(),
    name,
    note: typeof input.note === 'string' ? input.note.slice(0, 120) : '',
    tags: Array.isArray(input.tags) ? input.tags.filter(isTag).slice(0, 4) : [],
    layers,
  };
}

export function normalizeUserKits(input: unknown): FxKit[] {
  if (!Array.isArray(input)) return [];
  const out: FxKit[] = [];
  const seen = new Set<string>();
  for (const entry of input) {
    const kit = normalizeFxKit(entry);
    if (!kit || seen.has(kit.id)) continue;
    seen.add(kit.id);
    out.push(kit);
    if (out.length >= MAX_USER_KITS) break;
  }
  return out;
}

/** پشتهٔ یک قسمت را به کیت تبدیل می‌کند («این پشته را نگه دار») */
export function makeUserKit(name: string, layers: readonly FxLayer[], note = ''): FxKit | null {
  return normalizeFxKit({
    id: newFxId(),
    name,
    note,
    tags: guessTags(layers),
    layers: layers.map((layer) => ({
      kind: layer.kind,
      mode: layer.mode,
      start: layer.start,
      duration: layer.duration,
      amount: layer.amount,
      dir: layer.dir,
      easing: layer.easing,
      color: layer.color,
      radius: layer.radius,
    })),
  });
}

/** برچسبِ خودکار از نوعِ لایه‌ها، تا کیتِ ذخیره‌شده هم در صافی پیدا شود */
export function guessTags(layers: readonly FxLayer[]): FxKitTag[] {
  const tags = new Set<FxKitTag>();
  for (const layer of layers) {
    if (layer.mode === 'out') tags.add('exit');
    else tags.add('enter');
    if (layer.kind === 'highlight') tags.add('highlight');
    if (layer.kind === 'zoom' || layer.kind === 'kenburns') tags.add('zoom');
    if (layer.kind === 'unfold') tags.add('structure');
    if (layer.kind === 'pop' || layer.kind === 'rotate') tags.add('attention');
  }
  return FX_KIT_TAGS.filter((tag) => tags.has(tag));
}

export function readUserKits(): FxKit[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(USER_KIT_KEY);
    return raw ? normalizeUserKits(JSON.parse(raw)) : [];
  } catch {
    return [];
  }
}

export function writeUserKits(kits: readonly FxKit[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(USER_KIT_KEY, JSON.stringify(kits.slice(0, MAX_USER_KITS)));
  } catch {
    /* حافظهٔ مرورگر بسته باشد؛ کیت فقط در همین نشست می‌ماند */
  }
}

/* ---------------- صافی و درج ---------------- */

/** «ابزارها» را یک‌جا نشان می‌دهد: برچسب + جست‌وجوی متنی */
export function filterFxKits(
  kits: readonly FxKit[],
  tag: FxKitTag | null,
  query = '',
): FxKit[] {
  const needle = query.trim().toLowerCase();
  return kits.filter((kit) => {
    if (tag && !kit.tags.includes(tag)) return false;
    if (!needle) return true;
    return (
      kit.name.toLowerCase().includes(needle) ||
      kit.note.toLowerCase().includes(needle) ||
      kit.tags.some((item) => FX_KIT_TAG_LABELS[item].includes(needle))
    );
  });
}

/** لایه‌های آمادهٔ درج؛ هر بار شناسهٔ تازه، پس دو بار درج = دو پشتهٔ مستقل */
export function kitLayers(kit: FxKit): FxLayer[] {
  const out: FxLayer[] = [];
  for (const layer of kit.layers) {
    const normalized = normalizeFxLayer({ ...DEFAULT_FX_LAYER, ...layer, id: newFxId(), order: out.length }, out.length);
    if (normalized) out.push(normalized);
  }
  return out;
}

interface FxScene {
  fx?: Record<string, FxLayer[]> | null;
}

function writeFxTarget(scene: FxScene, target: string, layers: FxLayer[]): Record<string, FxLayer[]> | null {
  const map: Record<string, FxLayer[]> = { ...(scene.fx ?? {}) };
  if (layers.length) map[target] = layers.map((layer, index) => ({ ...layer, order: index }));
  else delete map[target];
  return Object.keys(map).length ? map : null;
}

export function applyKitToTarget<T extends FxScene>(
  scene: T,
  target: string,
  kit: FxKit,
  mode: FxKitApply = 'append',
): T {
  const base = mode === 'replace' ? [] : fxLayersFor(scene, target);
  return { ...scene, fx: writeFxTarget(scene, target, [...base, ...kitLayers(kit)]) };
}

/** یک کیت روی چند قسمت با هم (مثلاً همهٔ آیتم‌های صحنه) */
export function applyKitToTargets<T extends FxScene>(
  scene: T,
  targets: readonly string[],
  kit: FxKit,
  mode: FxKitApply = 'append',
): T {
  return targets.reduce((next, target) => applyKitToTarget(next, target, kit, mode), scene);
}

/** پاک‌کردنِ پشتهٔ افکتِ چند قسمت با هم (۲٫۱۷٫۰) */
export function clearFxTargets<T extends FxScene>(scene: T, targets: readonly string[]): T {
  const next = targets.reduce<T>(
    (current, target) => ({ ...current, fx: writeFxTarget(current, target, []) }),
    scene,
  );
  return next;
}

/** برای شمارشِ چیپ‌های صافی */
export function countByTag(kits: readonly FxKit[]): Record<FxKitTag, number> {
  const out = {} as Record<FxKitTag, number>;
  for (const tag of FX_KIT_TAGS) out[tag] = kits.filter((kit) => kit.tags.includes(tag)).length;
  return out;
}
