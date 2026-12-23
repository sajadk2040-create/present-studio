/**
 * «انتخاب روی بوم ↔ تنظیماتِ همان چیز» (۲٫۱۳٫۰).
 *
 * خواستهٔ کاربر: «کلِ محیط مثلِ canvas باشد؛ هر چیزی را انتخاب کنیم و تنظیماتِ
 * همان باز شود؛ مثلاً متن → سایز و رنگ و انیمیشن، تصویر → تنظیماتِ تصویر؛ و
 * تنظیماتِ شلوغ به کاربر نشان داده نشود».
 *
 * سازوکار: یک لایهٔ کوچکِ «متنِ انتخاب» بینِ بوم و پنل.
 *
 *   hitTest روی بوم  ─┐
 *                     ├→  selectionContext(scene, ids)  →  { kind, key, label, groups }
 *   فهرستِ لایه‌ها ────┘
 *
 * `kind` می‌گوید چه چیزی انتخاب شده (متن، کارت، المان) و `key` همان کلیدِ
 * پشتهٔ افکت است (`heading`، `item:2`، `overlay:<id>`)؛ `groups` می‌گوید کدام
 * دسته‌های تنظیمات برای همین انتخاب معنا دارند، تا پنل فقط همان‌ها را باز کند.
 *
 * این فایل بدونِ مرورگر و بدونِ React است، پس `npm run kit:check` آن را می‌سنجد.
 */
import type { Scene } from '../types';
import { sceneLayers } from './layers';
import { fxTargetLabel, itemTitleKey, stageTargetFromSelection, supportsItemTitleText } from './fxParts';
import { layerIdToTarget } from './layerTargets';

/** دستهٔ تنظیماتی که برای یک انتخاب معنا دارد */
export type SelectionGroup = 'text' | 'image' | 'fx' | 'layout';

export const SELECTION_GROUP_LABELS: Record<SelectionGroup, string> = {
  text: 'متن',
  image: 'تصویر',
  fx: 'انیمیشن و افکت',
  layout: 'جا و اندازه',
};

export type SelectionKind = 'text' | 'item' | 'overlay' | 'media';

export interface SelectionContext {
  kind: SelectionKind;
  /** کلیدِ قسمت در `scene.fx` */
  key: string;
  /** چیزی که کاربر می‌بیند: «متنِ عنوان»، «کارتِ ۲» … */
  label: string;
  /** توضیحِ کوتاه: از کدام صحنه/نوع */
  detail: string;
  /** کدام دسته‌ها را نشان بده */
  groups: SelectionGroup[];
  /** برای تبِ «متن»: شناسهٔ ناحیه در `textTargetAt` */
  textTargetId: string | null;
  /** اگر انتخاب آیتم است: شماره‌اش */
  itemIndex: number | null;
}

/**
 * شناسه‌های انتخاب‌شدهٔ روی بوم (آخرین = اصلی) را به تنظیماتِ قابلِ‌نمایش تبدیل
 * می‌کند. `null` یعنی چیزی انتخاب نشده و باید همان پنلِ کاملِ صحنه بیاید.
 */
export function selectionContext(scene: Scene, stageIds: readonly string[]): SelectionContext | null {
  const id = stageIds[stageIds.length - 1];
  /** شناسهٔ روی بوم (`item-2`) یا شناسهٔ لایهٔ تایم‌لاین (`overlay-3`، `caption`) */
  const key = stageTargetFromSelection(id) ?? layerIdToTarget(id);
  if (!key) return null;

  if (key === 'media') {
    return {
      kind: 'media',
      key,
      label: fxTargetLabel(key),
      detail: 'گردیِ گوشه، محو و تیرگیِ همهٔ قاب‌های همین صحنه',
      groups: ['image', 'fx'],
      textTargetId: null,
      itemIndex: null,
    };
  }

  if (key === 'caption') {
    const sentences = (scene.narration ?? '')
      .split(/(?<=[.!؟?])\s+|\n+/)
      .map((entry) => entry.trim())
      .filter(Boolean).length;
    return {
      kind: 'text',
      key,
      label: fxTargetLabel(key),
      detail: sentences
        ? `زیرنویسِ نریشنِ همین صحنه (${sentences} جمله)`
        : 'این صحنه نریشن ندارد؛ زیرنویسی هم ندارد',
      groups: ['text', 'fx'],
      textTargetId: null,
      itemIndex: null,
    };
  }

  if (key === 'heading' || key === 'subtitle') {
    return {
      kind: 'text',
      key,
      label: fxTargetLabel(key),
      detail: `متنِ سرصفحهٔ «${scene.title || 'این صحنه'}»`,
      groups: ['text', 'fx'],
      textTargetId: key,
      itemIndex: null,
    };
  }

  const itemMatch = /^item:(\d+)$/.exec(key);
  if (itemMatch) {
    const index = Number(itemMatch[1]);
    /** برچسبِ خودِ آیتم از فهرستِ لایه‌ها می‌آید تا با بقیهٔ پنل یکی باشد */
    const label = sceneLayers(scene).find((layer) => layer.kind === 'item' && layer.index === index)?.label;
    /** انتخابِ کهنه (مثلاً بعدِ عوض‌شدنِ صحنه) نباید کارتِ خالی باز کند */
    if (!label) return null;
    return {
      kind: 'item',
      key,
      label,
      detail: supportsItemTitleText(scene.kind)
        ? 'کارت با متنش؛ تبِ «متن» فقط همین کارت را ویرایش می‌کند'
        : 'کارت؛ تنظیماتِ حرکت روی همین کارت می‌نشیند',
      groups: ['text', 'fx', 'layout'],
      textTargetId: `item-${index}`,
      itemIndex: index,
    };
  }

  if (key.startsWith('overlay:')) {
    const overlays = scene.overlays ?? [];
    const overlay = overlays.find((entry) => `overlay:${entry.id}` === key);
    return {
      kind: 'overlay',
      key,
      label: overlay?.title || fxTargetLabel(key),
      detail: 'المانِ رویدادی روی صحنه',
      groups: ['fx', 'layout'],
      textTargetId: null,
      itemIndex: null,
    };
  }

  return null;
}

/** کلیدِ «متنِ» همین انتخاب، اگر چنین چیزی وجود دارد (برای دکمهٔ دومِ پنل) */
export function textKeyFor(context: SelectionContext, scene: Scene): string | null {
  if (context.kind === 'text') return context.key;
  if (context.kind === 'item' && context.itemIndex !== null && supportsItemTitleText(scene.kind)) {
    return itemTitleKey(context.itemIndex);
  }
  return null;
}
