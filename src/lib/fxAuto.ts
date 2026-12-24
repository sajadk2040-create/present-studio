/**
 * «زمان‌بندیِ خودکارِ پشته» (۲٫۳۵٫۰).
 *
 * خواستهٔ کاربر: یک دکمه، انیمیشن‌های یک قسمت را بر اساسِ **طولِ کلیپ** پخش
 * کند — نه اینکه هر لایه را دستی روی ۰٫۰، ۰٫۴، ۱٫۱… بگذارد.
 *
 * تصمیم‌ها:
 * - ورودی و خروجی خالص است (بدونِ React و مرورگر)، پس `kit:check` هم می‌سنجد.
 * - ترتیبِ پشته (فیلدِ `order`) حفظ می‌شود؛ فقط `start` و در صورتِ لزوم
 *   `duration` عوض می‌شود. کیت/نوع/شدت/جهت دست نمی‌خورد.
 * - دو حالت: «هموار» (پخشِ یکنواخت در درصدی از کلیپ) و «روی ضرب» (گامِ ضربِ
 *   موسیقی). اگر تعداد لایه‌ها از جای موجود بیشتر باشد، گام خودش جمع می‌شود
 *   تا هیچ انیمیشنی بیرونِ کلیپ نیفتد.
 * - همهٔ عددها روی گامِ رسمیِ ۰٫۰۵ می‌نشینند (همان `snapFx`) تا با نوارِ
 *   تایم‌لاین و پنل یکی باشند.
 */
import type { FxLayer, Project } from '../types';
import { FX_LIMITS } from './fxStack';
import { snapFx } from './fxTrack';

/** چند درصدِ کلیپ زیرِ پوششِ زمان‌بندی برود (بقیه «نفس» آخرِ کلیپ است) */
export const AUTO_FILL = 0.85;

export type AutoMode = 'even' | 'beat';

export interface AutoScheduleOptions {
  /** طولِ همین قسمت/کلیپ (ثانیه) */
  sceneDuration: number;
  mode: AutoMode;
  /** ضربِ موسیقی؛ بدونش حالتِ «روی ضرب» به «هموار» برمی‌گردد */
  bpm?: number | null;
  /** هر چند ضرب یک لایه شروع شود */
  beatsPerStep?: number;
  /** درصدِ کلیپ که زمان‌بندی در آن جا می‌شود (۰٫۱ تا ۱) */
  fill?: number;
}

export interface AutoScheduleResult {
  layers: FxLayer[];
  /** گامِ واقعیِ بینِ شروعِ دو لایه (ثانیه) */
  step: number;
  /** آخرین لحظه‌ای که انیمیشنی شروع می‌شود */
  lastStart: number;
  /** آیا حالتِ درخواستی واقعاً اعمال شد (مثلاً «روی ضرب» بدونِ bpm نه) */
  mode: AutoMode;
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** گامِ ضربِ موسیقی، گردشده روی ۰٫۰۵ ثانیه */
export function beatStep(bpm: number, beatsPerStep = 1): number {
  if (!(bpm > 0)) return 0;
  const step = (60 / bpm) * Math.max(0.25, beatsPerStep);
  return Math.max(FX_LIMITS.start.step, snapFx(step));
}

/**
 * پشته را زمان‌بندی می‌کند. خروجی آرایهٔ تازه است (بدونِ تغییرِ ورودی) و
 * ترتیبش همان ترتیبِ `order` است.
 */
export function autoScheduleFx(
  layers: readonly FxLayer[],
  options: AutoScheduleOptions,
): AutoScheduleResult {
  const fill = clamp(Number(options.fill ?? AUTO_FILL) || AUTO_FILL, 0.1, 1);
  const duration = Math.max(0.2, Number(options.sceneDuration) || 0);
  const sorted = [...layers].sort((a, b) => a.order - b.order);
  if (!sorted.length) return { layers: [], step: 0, lastStart: 0, mode: options.mode };

  /** بازه‌ای که شروع‌ها باید داخلش بمانند */
  const window = Math.max(FX_LIMITS.start.step, snapFx(duration * fill));
  const gapCount = Math.max(1, sorted.length - 1);
  const bpmStep = options.mode === 'beat' ? beatStep(options.bpm ?? 0, options.beatsPerStep ?? 1) : 0;
  /** گامِ حالتِ ضرب فقط وقتی می‌ماند که همه داخلِ بازه جا شوند */
  const mode: AutoMode = bpmStep > 0 && (sorted.length === 1 || bpmStep * gapCount <= window)
    ? 'beat'
    : 'even';
  const step = mode === 'beat' ? bpmStep : snapFx(window / gapCount);

  const next = sorted.map((layer, index) => {
    const start = clamp(
      snapFx(index * step),
      FX_LIMITS.start.min,
      Math.min(FX_LIMITS.start.max, window),
    );
    /** مدتِ خودِ لایه می‌ماند، مگر اینکه از انتهای کلیپ رد شود */
    const room = snapFx(duration - start);
    const keep = Math.max(FX_LIMITS.duration.min, snapFx(layer.duration));
    return {
      ...layer,
      start,
      duration: clamp(
        Math.min(keep, Math.max(FX_LIMITS.duration.min, room)),
        FX_LIMITS.duration.min,
        FX_LIMITS.duration.max,
      ),
    };
  });

  return {
    layers: next,
    step,
    lastStart: next.length ? next[next.length - 1].start : 0,
    mode,
  };
}

/** خلاصهٔ فارسی برای توست: «۴ انیمیشن، هر ۰٫۵ ثانیه، تا ۱٫۵ ثانیه» */
export function describeAutoSchedule(result: AutoScheduleResult, toFaText: (value: number) => string): string {
  if (!result.layers.length) return 'انیمیشنی برای چیدن نیست.';
  const seconds = (value: number) => `${toFaText(Number(value.toFixed(2))).replace('.', '٫')} ثانیه`;
  const each = result.layers.length > 1 ? ` · هر ${seconds(result.step)}` : '';
  const how = result.mode === 'beat' ? 'روی ضرب' : 'هموار';
  return `${toFaText(result.layers.length)} انیمیشن، ${how}${each} · تا ${seconds(result.lastStart)}`;
}

export interface AutoProjectResult {
  /** پروژهٔ تازه؛ اگر انیمیشنی نبود، همان ورودی برمی‌گردد */
  project: Project;
  /** چند صحنه واقعاً چیده شد */
  scenes: number;
  /** چند لایه زمان‌بندی شد */
  layers: number;
  /** حالتی که واقعاً اعمال شد (اگر bpm نبود، «هموار») */
  mode: AutoMode;
}

/**
 * چیدمانِ خودکار برای **همهٔ صحنه‌ها** (۲٫۳۸٫۰).
 *
 * همان منطقِ تک‌پشته، ولی صحنه‌به‌صحنه: هر صحنه با طولِ خودش چیده می‌شود، پس
 * صحنهٔ ۴ ثانیه‌ای و ۱۲ ثانیه‌ای هر کدام ریتمِ خودشان را می‌گیرند. صحنه‌هایی
 * که انیمیشن ندارند دست نمی‌خورند و بقیهٔ فیلدهای پروژه هم دست‌نخورده‌اند.
 */
export function autoScheduleProject(
  project: Project,
  options: { mode: AutoMode; bpm?: number | null; beatsPerStep?: number; fill?: number },
): AutoProjectResult {
  let scenes = 0;
  let layers = 0;
  let mode: AutoMode = options.mode;
  const nextScenes = project.scenes.map((scene) => {
    const map = scene.fx;
    if (!map) return scene;
    const keys = Object.keys(map).filter((key) => (map[key]?.length ?? 0) > 0);
    if (!keys.length) return scene;
    const scheduled: Record<string, FxLayer[]> = { ...map };
    let touched = 0;
    for (const key of keys) {
      const result = autoScheduleFx(map[key], {
        sceneDuration: scene.duration,
        mode: options.mode,
        bpm: options.bpm,
        beatsPerStep: options.beatsPerStep,
        fill: options.fill,
      });
      if (!result.layers.length) continue;
      scheduled[key] = result.layers;
      touched += result.layers.length;
      /** حالتِ واقعیِ اولین صحنه مرجع است؛ بقیه هم با همان سنجیده می‌شوند */
      if (scenes === 0) mode = result.mode;
    }
    if (!touched) return scene;
    scenes += 1;
    layers += touched;
    return { ...scene, fx: scheduled };
  });
  if (!scenes) return { project, scenes: 0, layers: 0, mode };
  return { project: { ...project, scenes: nextScenes }, scenes, layers, mode };
}
