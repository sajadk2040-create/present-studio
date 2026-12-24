/**
 * متن‌های قابلِ ویرایشِ هر بخشِ صحنه (۲٫۱٫۷).
 *
 * خواستهٔ کاربر: «با دوبار کلیک روی هر قسمت بتونیم متنش را تغییر بدیم». یعنی
 * ویرایش باید از خودِ بوم ممکن باشد، نه فقط از پنلِ کنار یا ردیفِ تایم‌لاین.
 * این فایل تنها منبعِ حقیقت است که می‌گوید هر ناحیهٔ کلیک (`heading`،
 * `subtitle`، `item-N` یا خودِ صحنه) چه متن‌هایی دارد و هر متن چطور روی
 * `Scene` نوشته می‌شود — همان‌طور که رندرر و پنل هم همان `Scene` را می‌خوانند،
 * پس هر حرفی که این‌جا تایپ شود بلافاصله در رندر اثر می‌گذارد.
 */
import type { Scene } from '../types';
import { normalizeSpatial } from './spatial';

/** جای تقریبیِ متن داخلِ کادر؛ برای اینکه دوبار کلیک، همان خط را هدف بگیرد */
export type TextSlot = 'top' | 'middle' | 'bottom';

export interface TextField {
  /** کلیدِ یکتا داخلِ همین بخش؛ برای فوکوس و React key */
  key: string;
  /** برچسبِ فارسی بالای ورودی */
  label: string;
  value: string;
  slot: TextSlot;
  /** چندخطی (سطرِ فهرست، نقل‌قول…) */
  multiline?: boolean;
  placeholder?: string;
  apply: (scene: Scene, value: string) => Scene;
}

export interface TextTarget {
  /** شناسهٔ ناحیه در رندرر: `heading` | `subtitle` | `item-N` | `scene` */
  id: string;
  /** عنوانِ کارتِ ویرایشگر */
  title: string;
  fields: TextField[];
}

const clampText = (value: string, limit: number) => value.slice(0, limit);

/** متن‌های سرصفحه (عنوان یا زیرعنوان) */
function headerFields(scene: Scene, block: 'heading' | 'subtitle'): TextField[] {
  if (block === 'heading') {
    return [
      {
        key: 'title',
        label: 'متنِ عنوان',
        value: scene.title ?? '',
        slot: 'middle',
        placeholder: 'عنوانِ این صحنه',
        apply: (target, value) => ({ ...target, title: clampText(value, 140) }),
      },
    ];
  }
  return [
    {
      key: 'subtitle',
      label: 'متنِ زیرعنوان',
      value: scene.subtitle ?? '',
      slot: 'middle',
      placeholder: 'زیرعنوان (خالی = بدونِ زیرعنوان)',
      apply: (target, value) => ({ ...target, subtitle: clampText(value, 200) }),
    },
  ];
}

/** متن‌های یک آیتمِ صحنه (کارت/سطر/ردیف/گره…) */
function itemFields(scene: Scene, index: number): { title: string; fields: TextField[] } | null {
  if (!Number.isInteger(index) || index < 0) return null;
  switch (scene.kind) {
    case 'bullets': {
      const value = scene.bullets[index];
      if (value === undefined) return null;
      return {
        title: `سطرِ ${index + 1}`,
        fields: [
          {
            key: 'bullet',
            label: 'متنِ سطر',
            value,
            slot: 'middle',
            multiline: true,
            apply: (target, next) => {
              if (target.kind !== 'bullets') return target;
              const bullets = target.bullets.slice();
              bullets[index] = next;
              return { ...target, bullets };
            },
          },
        ],
      };
    }
    case 'stats': {
      const stat = scene.stats[index];
      if (!stat) return null;
      const patch = (next: Partial<typeof stat>) => (target: Scene) => {
        if (target.kind !== 'stats') return target;
        const stats = target.stats.slice();
        stats[index] = { ...stats[index], ...next };
        return { ...target, stats };
      };
      return {
        title: `کارتِ ${index + 1}`,
        fields: [
          {
            key: 'label',
            label: 'عنوانِ کارت',
            value: stat.label ?? '',
            slot: 'top',
            apply: (target, next) => patch({ label: next })(target),
          },
          {
            key: 'value',
            label: 'عدد',
            value: stat.value ?? '',
            slot: 'middle',
            apply: (target, next) => patch({ value: next })(target),
          },
          {
            key: 'hint',
            label: 'توضیحِ زیرِ عدد',
            value: stat.hint ?? '',
            slot: 'bottom',
            placeholder: 'مثلاً ۱۸٪ رشد فصلی',
            apply: (target, next) => patch({ hint: next })(target),
          },
        ],
      };
    }
    case 'chart': {
      const item = scene.chart?.items?.[index];
      if (!item) return null;
      const patch = (next: Partial<typeof item>) => (target: Scene) => {
        if (target.kind !== 'chart') return target;
        const items = target.chart.items.slice();
        items[index] = { ...items[index], ...next };
        return { ...target, chart: { ...target.chart, items } };
      };
      return {
        title: `ستونِ ${index + 1}`,
        fields: [
          {
            key: 'label',
            label: 'برچسب',
            value: item.label ?? '',
            slot: 'bottom',
            apply: (target, next) => patch({ label: next })(target),
          },
          {
            key: 'value',
            label: 'مقدار',
            value: item.value ?? '',
            slot: 'middle',
            apply: (target, next) => patch({ value: next })(target),
          },
        ],
      };
    }
    case 'table': {
      const row = scene.table?.rows?.[index];
      if (!row) return null;
      return {
        title: `ردیفِ ${index + 1}`,
        fields: row.map((cell, column) => ({
          key: `cell-${column}`,
          label: scene.table.columns[column] || `ستونِ ${column + 1}`,
          value: cell ?? '',
          slot: column === 0 ? 'top' : 'middle',
          placeholder: '',
          apply: (target: Scene, next: string) => {
            if (target.kind !== 'table') return target;
            const rows = target.table.rows.map((entry) => entry.slice());
            if (!rows[index]) return target;
            rows[index][column] = next;
            return { ...target, table: { ...target.table, rows } };
          },
        })),
      };
    }
    case 'report': {
      const item = scene.report?.items?.[index];
      if (!item) return null;
      const patch = (next: Partial<typeof item>) => (target: Scene) => {
        if (target.kind !== 'report') return target;
        const items = target.report.items.slice();
        items[index] = { ...items[index], ...next };
        return { ...target, report: { ...target.report, items } };
      };
      return {
        title: `کارِ ${index + 1}`,
        fields: [
          {
            key: 'text',
            label: 'متنِ کار',
            value: item.text ?? '',
            slot: 'middle',
            multiline: true,
            apply: (target, next) => patch({ text: next })(target),
          },
          {
            key: 'owner',
            label: 'مسئول',
            value: item.owner ?? '',
            slot: 'bottom',
            apply: (target, next) => patch({ owner: next })(target),
          },
        ],
      };
    }
    case 'org': {
      const node = scene.org?.nodes?.[index];
      if (!node) return null;
      const patch = (next: Partial<typeof node>) => (target: Scene) => {
        if (target.kind !== 'org') return target;
        const nodes = target.org.nodes.slice();
        nodes[index] = { ...nodes[index], ...next };
        return { ...target, org: { ...target.org, nodes } };
      };
      return {
        title: `خانهٔ ${index + 1}`,
        fields: [
          {
            key: 'title',
            label: 'عنوانِ خانه',
            value: node.title ?? '',
            slot: 'top',
            apply: (target, next) => patch({ title: next })(target),
          },
          {
            key: 'detail',
            label: 'توضیح',
            value: node.detail ?? '',
            slot: 'bottom',
            apply: (target, next) => patch({ detail: next })(target),
          },
        ],
      };
    }
    case 'board': {
      const widget = scene.elements?.[index];
      if (!widget) return null;
      const patch = (next: Partial<typeof widget>) => (target: Scene) => {
        if (target.kind !== 'board') return target;
        const elements = target.elements.slice();
        elements[index] = { ...elements[index], ...next };
        return { ...target, elements };
      };
      return {
        title: `المانِ ${index + 1}`,
        fields: [
          {
            key: 'title',
            label: 'عنوانِ المان',
            value: widget.title ?? '',
            slot: 'top',
            apply: (target, next) => patch({ title: next })(target),
          },
          {
            key: 'value',
            label: 'عددِ بزرگ',
            value: widget.value ?? '',
            slot: 'middle',
            apply: (target, next) => patch({ value: next })(target),
          },
          {
            key: 'note',
            label: 'توضیحِ کوچک',
            value: widget.note ?? '',
            slot: 'bottom',
            apply: (target, next) => patch({ note: next })(target),
          },
        ],
      };
    }
    case 'spatial': {
      const data = normalizeSpatial(scene.spatial);
      const item = data.items[index];
      if (!item) return null;
      const patch = (next: Partial<typeof item>) => (target: Scene) => {
        if (target.kind !== 'spatial') return target;
        const current = normalizeSpatial(target.spatial);
        const items = current.items.map((entry, cursor) =>
          cursor === index ? { ...entry, ...next } : entry,
        );
        return { ...target, spatial: { ...current, items } };
      };
      return {
        title: `آیتمِ ${index + 1}`,
        fields: [
          {
            key: 'title',
            label: 'عنوانِ آیتم',
            value: item.title ?? '',
            slot: 'top',
            apply: (target, next) => patch({ title: next })(target),
          },
          {
            key: 'value',
            label: 'عدد / برچسب',
            value: item.value ?? '',
            slot: 'middle',
            apply: (target, next) => patch({ value: next })(target),
          },
        ],
      };
    }
    default:
      return null;
  }
}

/**
 * متن‌های بدنهٔ صحنه که روی «آیتم» نمی‌نشینند (نقل‌قول، کیکر، زیرنویسِ جدول،
 * کارتِ شبکهٔ اجتماعی…). با دوبار کلیک روی فضای خالیِ همان صحنه می‌آیند تا
 * هیچ متنی بی‌راه نماند.
 */
function sceneFields(scene: Scene): TextField[] {
  const fields: TextField[] = [];
  const push = (field: TextField) => fields.push(field);
  if (scene.kind === 'title') {
    push({
      key: 'kicker',
      label: 'متنِ بالای عنوان',
      value: scene.kicker ?? '',
      slot: 'top',
      placeholder: 'مثلاً گزارشِ فصلی',
      apply: (target, value) => ({ ...target, kicker: value }),
    });
  }
  if (scene.kind === 'quote') {
    push({
      key: 'quote',
      label: 'متنِ نقل‌قول',
      value: scene.quote ?? '',
      slot: 'middle',
      multiline: true,
      apply: (target, value) => ({ ...target, quote: value }),
    });
    push({
      key: 'author',
      label: 'گوینده',
      value: scene.author ?? '',
      slot: 'bottom',
      apply: (target, value) => ({ ...target, author: value }),
    });
  }
  if (scene.kind === 'table') {
    push({
      key: 'caption',
      label: 'یادداشتِ زیرِ جدول',
      value: scene.table?.caption ?? '',
      slot: 'bottom',
      apply: (target, value) =>
        target.kind === 'table'
          ? { ...target, table: { ...target.table, caption: value } }
          : target,
    });
  }
  if (scene.kind === 'social') {
    const social = scene.social;
    const patch = (next: Partial<typeof social>) => (target: Scene) =>
      target.kind === 'social' ? { ...target, social: { ...target.social, ...next } } : target;
    push({
      key: 'caption',
      label: 'متنِ پست',
      value: social?.caption ?? '',
      slot: 'middle',
      multiline: true,
      apply: (target, value) => patch({ caption: value })(target),
    });
    push({
      key: 'handle',
      label: 'شناسه',
      value: social?.handle ?? '',
      slot: 'top',
      apply: (target, value) => patch({ handle: value })(target),
    });
    push({
      key: 'author',
      label: 'نام',
      value: social?.author ?? '',
      slot: 'bottom',
      apply: (target, value) => patch({ author: value })(target),
    });
  }
  if (scene.kind === 'highlight') {
    push({
      key: 'text',
      label: 'متنِ روی تصویر',
      value: scene.highlight?.text ?? '',
      slot: 'middle',
      multiline: true,
      apply: (target, value) =>
        target.kind === 'highlight'
          ? { ...target, highlight: { ...target.highlight, text: value } }
          : target,
    });
    push({
      key: 'phrase',
      label: 'عبارتِ برجسته',
      value: scene.highlight?.phrase ?? '',
      slot: 'bottom',
      placeholder: 'این عبارت با رنگِ تأکید نشان داده می‌شود',
      apply: (target, value) =>
        target.kind === 'highlight'
          ? { ...target, highlight: { ...target.highlight, phrase: value } }
          : target,
    });
  }
  return fields;
}

/**
 * با دوبار کلیک روی نقطه‌ای از بوم، این متن‌ها باز می‌شوند.
 * `ratio` = جای عمودیِ کلیک داخلِ کادر (۰ بالای کادر، ۱ پایینِ آن) و برای
 * انتخابِ فیلدی است که کاربر دقیقاً رویش کلیک کرده است.
 */
export function textTargetAt(
  scene: Scene,
  hitId: string | null,
  ratio = 0.5,
): (TextTarget & { focusKey: string }) | null {
  /** متنِ بالای عنوان (kicker) ناحیهٔ کلیکِ خودش را دارد (۲٫۳۱٫۰) */
  if (hitId === 'kicker') {
    const field = sceneFields(scene).find((entry) => entry.key === 'kicker' || entry.key === 'quote');
    if (!field) return null;
    return {
      id: 'scene',
      title: field.label,
      fields: [field],
      focusKey: field.key,
    };
  }

  if (hitId === 'heading' || hitId === 'subtitle') {
    const fields = headerFields(scene, hitId === 'heading' ? 'heading' : 'subtitle');
    return {
      id: hitId,
      title: hitId === 'heading' ? 'عنوانِ صحنه' : 'زیرعنوانِ صحنه',
      fields,
      focusKey: fields[0]?.key ?? '',
    };
  }

  if (hitId && /^item-\d+$/.test(hitId)) {
    const index = Number(hitId.slice(5));
    const item = itemFields(scene, index);
    if (item) {
      return {
        id: hitId,
        title: `${item.title} — ${scene.title || 'این صحنه'}`,
        fields: item.fields,
        focusKey: pickSlot(item.fields, ratio),
      };
    }
  }

  const extras = sceneFields(scene);
  if (!extras.length) return null;
  return {
    id: 'scene',
    title: `متن‌های «${scene.title || 'این صحنه'}»`,
    fields: extras,
    focusKey: pickSlot(extras, ratio),
  };
}

/** نزدیک‌ترین فیلد به جای کلیک: بالا/میانه/پایینِ کادر */
function pickSlot(fields: TextField[], ratio: number): string {
  const slot: TextSlot = ratio < 0.34 ? 'top' : ratio > 0.66 ? 'bottom' : 'middle';
  const sameSlot = fields.find((field) => field.slot === slot);
  if (sameSlot) return sameSlot.key;
  /** اگر آن ناحیه فیلدی نداشت، نزدیک‌ترین ناحیه‌ی موجود */
  const order: TextSlot[] = slot === 'top' ? ['top', 'middle', 'bottom'] : slot === 'bottom' ? ['bottom', 'middle', 'top'] : ['middle', 'top', 'bottom'];
  for (const candidate of order) {
    const found = fields.find((field) => field.slot === candidate);
    if (found) return found.key;
  }
  return fields[0]?.key ?? '';
}

/** برای تست و برای راهنمای بوم: این صحنه چند متنِ قابلِ ویرایش دارد؟ */
export function countEditableTexts(scene: Scene): number {
  let total = 2; // عنوان و زیرعنوان
  for (let index = 0; index < 24; index += 1) {
    const item = itemFields(scene, index);
    if (!item) break;
    total += item.fields.length;
  }
  return total + sceneFields(scene).length;
}
