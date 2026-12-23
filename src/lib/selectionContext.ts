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

export type SelectionKind = 'text' | 'item' | 'overlay' | 'media' | 'multi';

/** کلیدِ انتخابِ چندگانه؛ هیچ‌وقت کلیدِ یک قسمتِ واقعی نیست */
export const MULTI_SELECTION_KEY = '__multi__';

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
  /**
   * انتخابِ چندگانه (۲٫۱۷٫۰): کلیدِ همهٔ قسمت‌های انتخاب‌شده. پنل با همین‌ها
   * استایل/افکت را یک‌جا روی همه می‌نویسد. در انتخابِ تک‌تایی تعریف نشده.
   */
  keys?: string[];
  /** برچسبِ هر قسمت، به همان ترتیبِ `keys` (فقط برای نمایشِ فهرست) */
  labels?: string[];
  /** کلیدهای استایل‌پذیر (متنِ همان قسمت) برای تبِ «متن» در انتخابِ چندگانه */
  styleKeys?: string[];
}

/**
 * شناسه‌های انتخاب‌شدهٔ روی بوم (آخرین = اصلی) را به تنظیماتِ قابلِ‌نمایش تبدیل
 * می‌کند. `null` یعنی چیزی انتخاب نشده و باید همان پنلِ کاملِ صحنه بیاید.
 */
export function selectionContext(scene: Scene, stageIds: readonly string[]): SelectionContext | null {
  /**
   * انتخابِ چندگانه (۲٫۱۷٫۰): هر شناسه جدا به تنظیماتش تبدیل می‌شود و بعد
   * اجتماع/اشتراکشان یک «انتخابِ چندگانه» می‌سازد. این‌طور Shift+کلیک روی چند
   * کارت، یک پنلِ واحد می‌دهد که استایل و افکت را روی همه می‌نویسد.
   */
  if (stageIds.length > 1) {
    const parts = stageIds
      .map((stageId) => selectionContext(scene, [stageId]))
      .filter((entry): entry is SelectionContext => entry !== null);
    return mergeSelectionContexts(parts);
  }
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

/**
 * چند انتخاب → یک تنظیماتِ واحد.
 *
 * `groups` اشتراکِ دسته‌هاست: اگر یک کارت «جا و اندازه» دارد و یک متن ندارد،
 * آن تب در انتخابِ چندگانه نمی‌آید تا هیچ‌کدام بی‌اثر نباشد. `keys` کلیدِ
 * قسمت‌ها به ترتیبِ انتخاب و بی‌تکرار است (همان چیزی که پشتهٔ افکت می‌خواهد).
 */
export function mergeSelectionContexts(
  parts: readonly SelectionContext[],
): SelectionContext | null {
  const unique = parts.filter((part) => part && part.kind !== 'multi');
  if (!unique.length) return null;
  if (unique.length === 1) return unique[0];
  const keys = [...new Set(unique.map((part) => part.key))];
  const order: SelectionGroup[] = ['text', 'image', 'fx', 'layout'];
  const groups = order.filter((group) => unique.every((part) => part.groups.includes(group)));
  const labels = unique.map((part) => part.label);
  /**
   * استایل روی «متنِ» هر مورد می‌نشیند، نه روی کلِ کارت: کارتِ `item:2` ←
   * `item:2:title`. متن‌های صحنه (`heading`/`subtitle`/`caption`) خودشان کلیدِ
   * استایل‌اند.
   */
  const styleKeys = [
    ...new Set(
      unique.flatMap((part) => {
        if (part.kind === 'text') return [part.key];
        const itemTarget = /^item-(\d+)$/.exec(part.textTargetId ?? '');
        if (itemTarget) return [itemTitleKey(Number(itemTarget[1]))];
        return [];
      }),
    ),
  ];
  return {
    kind: 'multi',
    key: MULTI_SELECTION_KEY,
    label: `${unique.length} مورد انتخاب‌شده`,
    detail:
      groups.includes('text') && groups.includes('fx')
        ? 'استایل و افکت را یک‌جا روی همه می‌نویسی'
        : 'هر تغییر روی همهٔ موردهای انتخاب‌شده می‌نشیند',
    groups: groups.length ? groups : ['fx'],
    textTargetId: null,
    itemIndex: null,
    keys,
    labels,
    styleKeys,
  };
}
