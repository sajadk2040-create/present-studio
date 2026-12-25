/**
 * Element Package contract and pure config resolution.
 *
 * A package owns its config schema, renderable parts, states and motion
 * recipe metadata. Card and scene overrides are plain data patches; they
 * never mutate the package or another placement.
 */
import type {
  CardBlock,
  CardChartData,
  CardProgressData,
  CardRadioData,
  CardToggleData,
} from '../types';
import {
  defaultProgressData,
  defaultRadioData,
  defaultToggleData,
  normalizeChartData,
  normalizeProgressData,
  normalizeRadioData,
  normalizeToggleData,
} from './cardData';

export type ElementPackageId = 'radio' | 'toggle' | 'progress' | 'pie' | 'donut';
export type ElementConfigFieldType = 'number' | 'boolean' | 'string' | 'color' | 'select' | 'collection';
export type ElementConfigScope = 'package' | 'card' | 'scene' | 'none';

/** Explicit permissions are evaluated for each placement, not hidden in UI. */
export interface ElementOverridePermissions {
  card?: boolean;
  scene?: boolean;
}

export interface ElementConfigOption {
  value: string | number | boolean;
  label: string;
}

export interface ElementConfigField {
  id: string;
  label: string;
  type: ElementConfigFieldType;
  defaultValue?: unknown;
  min?: number;
  max?: number;
  step?: number;
  options?: readonly ElementConfigOption[];
  /** Keyed collections can be patched by stable id with mergeKeyedElementCollection. */
  collection?: 'keyed';
  advanced?: boolean;
  /** package-only fields cannot be changed by a card or scene placement. */
  scope?: ElementConfigScope;
  /** Fine-grained permission; omitted means both card and scene may override. */
  override?: ElementOverridePermissions;
  required?: boolean;
}

export interface ElementPartDefinition {
  id: string;
  label: string;
  collection?: boolean;
  targetable?: boolean;
}

export interface ElementStateDefinition {
  id: string;
  label: string;
}

export interface ElementMotionRecipeDefinition {
  id: string;
  label: string;
  target: 'element' | 'part' | 'collection';
  partId?: string;
  properties: readonly string[];
}

export interface ElementPackage {
  /** Bump when the serialized contract changes incompatibly. */
  version: number;
  id: ElementPackageId;
  name: string;
  config: readonly ElementConfigField[];
  parts: readonly ElementPartDefinition[];
  states: readonly ElementStateDefinition[];
  motion: readonly ElementMotionRecipeDefinition[];
}

export type ElementConfig = CardRadioData | CardToggleData | CardProgressData | CardChartData;
export type ElementConfigPatch = Record<string, unknown>;

const select = (id: string, label: string, options: readonly ElementConfigOption[], advanced = true): ElementConfigField => ({
  id, label, type: 'select', options, advanced,
});

const numberField = (id: string, label: string, advanced = false): ElementConfigField => ({
  id, label, type: 'number', advanced,
});

const booleanField = (id: string, label: string, advanced = false): ElementConfigField => ({
  id, label, type: 'boolean', advanced,
});

const stringField = (id: string, label: string, advanced = false): ElementConfigField => ({
  id, label, type: 'string', advanced,
});

const radioPackage: ElementPackage = {
  version: 1,
  id: 'radio',
  name: 'دکمه رادیویی',
  config: [
    { id: 'options', label: 'گزینه‌ها', type: 'collection', collection: 'keyed' },
    { id: 'selectedId', label: 'گزینه انتخاب‌شده', type: 'string' },
    booleanField('checked', 'انتخاب‌شده (تک‌standalone)', true),
    stringField('name', 'نام گروه', true),
    select('orientation', 'جهت گزینه‌ها', [
      { value: 'vertical', label: 'عمودی' },
      { value: 'horizontal', label: 'افقی' },
    ]),
    booleanField('disabled', 'غیرفعال'),
  ],
  parts: [
    { id: 'well', label: 'قاب رادیو', targetable: true },
    { id: 'dot', label: 'نقطه انتخاب', targetable: true },
    { id: 'label', label: 'برچسب', targetable: true },
    { id: 'option', label: 'گزینه', collection: true, targetable: true },
  ],
  states: [
    { id: 'unchecked', label: 'انتخاب‌نشده' },
    { id: 'checked', label: 'انتخاب‌شده' },
    { id: 'pressed', label: 'فشرده' },
    { id: 'disabled', label: 'غیرفعال' },
    { id: 'error', label: 'خطا' },
  ],
  motion: [
    { id: 'check', label: 'انتخاب', target: 'part', partId: 'dot', properties: ['opacity', 'scale', 'color'] },
    { id: 'uncheck', label: 'لغو انتخاب', target: 'part', partId: 'dot', properties: ['opacity', 'scale'] },
    { id: 'press', label: 'فشردن', target: 'element', properties: ['transform', 'opacity'] },
    { id: 'enter', label: 'ورود گروه', target: 'collection', properties: ['opacity', 'position', 'scale'] },
    { id: 'exit', label: 'خروج گروه', target: 'collection', properties: ['opacity', 'position'] },
  ],
};

const togglePackage: ElementPackage = {
  version: 1,
  id: 'toggle',
  name: 'سوئیچ',
  config: [
    booleanField('on', 'روشن'),
    stringField('label', 'برچسب'),
    booleanField('disabled', 'غیرفعال'),
    select('size', 'اندازه', [
      { value: 'small', label: 'کوچک' },
      { value: 'medium', label: 'متوسط' },
      { value: 'large', label: 'بزرگ' },
    ]),
  ],
  parts: [
    { id: 'track', label: 'مسیر', targetable: true },
    { id: 'thumb', label: 'دسته', targetable: true },
    { id: 'label', label: 'برچسب', targetable: true },
  ],
  states: [
    { id: 'off', label: 'خاموش' },
    { id: 'on', label: 'روشن' },
    { id: 'pressed', label: 'فشرده' },
    { id: 'disabled', label: 'غیرفعال' },
  ],
  motion: [
    { id: 'toggle', label: 'تغییر حالت', target: 'part', partId: 'thumb', properties: ['position', 'color', 'transform'] },
    { id: 'enter', label: 'ورود', target: 'element', properties: ['opacity', 'position', 'scale'] },
    { id: 'exit', label: 'خروج', target: 'element', properties: ['opacity', 'position'] },
  ],
};

const progressPackage: ElementPackage = {
  version: 1,
  id: 'progress',
  name: 'نوار پیشرفت',
  config: [
    { ...numberField('min', 'حداقل'), required: true },
    { ...numberField('max', 'حداکثر'), required: true },
    { ...numberField('value', 'مقدار فعلی'), required: true },
    { ...numberField('step', 'قدم ویرایش', true), min: 0.0001 },
    stringField('unit', 'واحد'),
    stringField('label', 'برچسب'),
    booleanField('showValue', 'نمایش مقدار'),
    booleanField('indeterminate', 'حالت نامشخص', true),
    select('direction', 'جهت پرشدن', [
      { value: 'ltr', label: 'چپ به راست' },
      { value: 'rtl', label: 'راست به چپ' },
    ]),
  ],
  parts: [
    { id: 'track', label: 'مسیر', targetable: true },
    { id: 'fill', label: 'بخش پرشده', targetable: true },
    { id: 'thumb', label: 'دستگیره', targetable: true },
    { id: 'label', label: 'برچسب', targetable: true },
    { id: 'valueLabel', label: 'مقدار', targetable: true },
  ],
  states: [
    { id: 'empty', label: 'خالی' },
    { id: 'active', label: 'فعال' },
    { id: 'complete', label: 'تکمیل' },
    { id: 'error', label: 'خطا' },
    { id: 'disabled', label: 'غیرفعال' },
    { id: 'indeterminate', label: 'نامشخص' },
  ],
  motion: [
    { id: 'value-change', label: 'تغییر مقدار', target: 'part', partId: 'fill', properties: ['progress', 'color', 'opacity', 'scale'] },
    { id: 'indeterminate', label: 'حرکت نامشخص', target: 'part', partId: 'fill', properties: ['position', 'opacity'] },
    { id: 'enter', label: 'ورود', target: 'element', properties: ['opacity', 'position', 'scale'] },
    { id: 'exit', label: 'خروج', target: 'element', properties: ['opacity', 'position'] },
  ],
};

const pieConfigFields = (kind: 'pie' | 'donut'): readonly ElementConfigField[] => [
  { id: 'points', label: 'بخش‌ها', type: 'collection', collection: 'keyed' },
  stringField('unit', 'واحد'),
  booleanField('showLegend', 'نمایش راهنما'),
  select('legendPosition', 'جای راهنما', [
    { value: 'right', label: 'راست' },
    { value: 'left', label: 'چپ' },
    { value: 'top', label: 'بالا' },
    { value: 'bottom', label: 'پایین' },
    { value: 'none', label: 'بدون راهنما' },
  ]),
  booleanField('showLabels', 'نمایش برچسب‌ها', true),
  booleanField('showValues', 'نمایش مقادیر', true),
  booleanField('showPercentages', 'نمایش درصدها', true),
  { ...numberField('startAngle', 'زاویه شروع', true), min: -360, max: 360 },
  { ...booleanField('clockwise', 'جهت ساعت‌گرد', true), defaultValue: true },
  { ...numberField('gapAngle', 'فاصله بین بخش‌ها', true), min: 0 },
  ...(kind === 'donut' ? [{ ...numberField('holeRatio', 'نسبت حفره', true), min: 0, max: 0.9, step: 0.05 }] : []),
  stringField('centerLabel', 'برچسب مرکز', true),
];

const pieParts: readonly ElementPartDefinition[] = [
  { id: 'slice', label: 'بخش نمودار', collection: true, targetable: true },
  { id: 'legend', label: 'راهنما', targetable: true },
  { id: 'labels', label: 'برچسب‌ها', targetable: true },
  { id: 'center', label: 'مرکز', targetable: true },
  { id: 'hole', label: 'حفره', targetable: true },
];

const pieMotion: readonly ElementMotionRecipeDefinition[] = [
  { id: 'enter', label: 'ورود گروه', target: 'collection', properties: ['opacity', 'progress', 'scale'] },
  { id: 'exit', label: 'خروج گروه', target: 'collection', properties: ['opacity', 'progress'] },
  { id: 'value-change', label: 'تغییر مقادیر', target: 'collection', properties: ['progress', 'color', 'opacity'] },
  { id: 'slice-enter', label: 'ورود یک بخش', target: 'part', partId: 'slice', properties: ['opacity', 'progress', 'scale'] },
  { id: 'slice-exit', label: 'خروج یک بخش', target: 'part', partId: 'slice', properties: ['opacity', 'progress'] },
];

const piePackage = (kind: 'pie' | 'donut'): ElementPackage => ({
  version: 1,
  id: kind,
  name: kind === 'pie' ? 'نمودار پای' : 'نمودار دونات',
  config: pieConfigFields(kind),
  parts: pieParts,
  states: [
    { id: 'default', label: 'عادی' },
    { id: 'emphasized', label: 'برجسته' },
    { id: 'muted', label: 'کم‌رنگ' },
    { id: 'empty', label: 'خالی' },
  ],
  motion: pieMotion,
});

const radialDefaults = (kind: 'pie' | 'donut'): ElementConfigPatch => ({
  ...normalizeChartData({
    kind,
    points: [
      { id: 'chart-point-1', label: 'داده ۱', value: 4 },
      { id: 'chart-point-2', label: 'داده ۲', value: 7 },
      { id: 'chart-point-3', label: 'داده ۳', value: 5 },
    ],
  }),
  unit: '',
  showLegend: true,
  legendPosition: 'right',
  showLabels: false,
  showValues: false,
  showPercentages: false,
  startAngle: -90,
  clockwise: true,
  gapAngle: 0,
  ...(kind === 'donut' ? { holeRatio: 0.55 } : {}),
  centerLabel: '',
});

const PACKAGE_DEFAULTS: Record<ElementPackageId, ElementConfigPatch> = {
  radio: { ...defaultRadioData(), name: '', disabled: false },
  toggle: { ...defaultToggleData(), disabled: false },
  progress: { ...defaultProgressData(), step: 1, indeterminate: false },
  pie: radialDefaults('pie'),
  donut: radialDefaults('donut'),
};

const withPackageDefaults = (pkg: ElementPackage): ElementPackage => ({
  ...pkg,
  config: pkg.config.map((field) => ({
    ...field,
    defaultValue: cloneValue(PACKAGE_DEFAULTS[pkg.id][field.id] ?? null),
    override: field.override ?? {
      card: field.scope !== 'package' && field.scope !== 'none' && field.scope !== 'scene',
      scene: field.scope !== 'package' && field.scope !== 'none' && field.scope !== 'card',
    },
  })),
});

function deepFreeze<T>(value: T): T {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const entry of Object.values(value as Record<string, unknown>)) deepFreeze(entry);
  }
  return value;
}

export const ELEMENT_PACKAGES: readonly ElementPackage[] = deepFreeze([
  radioPackage,
  togglePackage,
  progressPackage,
  piePackage('pie'),
  piePackage('donut'),
].map(withPackageDefaults));

export function getElementPackage(id: string): ElementPackage | undefined {
  return ELEMENT_PACKAGES.find((entry) => entry.id === id);
}

export function elementPackageForBlock(block: CardBlock): ElementPackage | undefined {
  if (block.kind === 'radio' || block.kind === 'toggle' || block.kind === 'progress') {
    return getElementPackage(block.kind);
  }
  if (block.kind === 'chart' && (block.chart?.kind === 'pie' || block.chart?.kind === 'donut')) {
    return getElementPackage(block.chart.kind);
  }
  return undefined;
}

export function elementConfigForBlock(block: CardBlock): ElementConfig | null {
  if (block.kind === 'radio') return normalizeRadioData(block.radio ?? defaultRadioData());
  if (block.kind === 'toggle') return normalizeToggleData(block.toggle ?? defaultToggleData());
  if (block.kind === 'progress') return normalizeProgressData(block.progress ?? defaultProgressData());
  if (block.kind === 'chart' && (block.chart?.kind === 'pie' || block.chart?.kind === 'donut')) {
    return normalizeChartData(block.chart);
  }
  return null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function cloneValue<T>(value: T): T {
  if (Array.isArray(value)) return value.map((entry) => cloneValue(entry)) as T;
  if (isRecord(value)) {
    return Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, cloneValue(entry)])) as T;
  }
  return value;
}

export function defaultElementPackageConfig(packageId: ElementPackageId): ElementConfigPatch {
  return cloneValue(PACKAGE_DEFAULTS[packageId] ?? {});
}

export function getElementConfigField(packageId: ElementPackageId, fieldId: string): ElementConfigField | undefined {
  return getElementPackage(packageId)?.config.find((field) => field.id === fieldId);
}

/** Whether this placement level may write a field. Package metadata is never a scene override. */
export function canOverrideElementField(
  packageId: ElementPackageId,
  fieldId: string,
  level: 'card' | 'scene',
): boolean {
  const field = getElementConfigField(packageId, fieldId);
  if (!field) return false;
  if (field.override && typeof field.override[level] === 'boolean') return field.override[level] === true;
  if (field.scope === 'package' || field.scope === 'none') return false;
  if (field.scope === 'card') return level === 'card';
  if (field.scope === 'scene') return level === 'scene';
  return true;
}

/**
 * Sanitize a partial override without filling missing fields with defaults.
 * This distinction matters: `{ showLegend: false }` must not replace a
 * placement's points with the package's sample points.
 */
export function normalizeElementConfigPatch(
  packageId: ElementPackageId,
  value: unknown,
): ElementConfigPatch {
  const pkg = getElementPackage(packageId);
  if (!pkg || !isRecord(value)) return {};
  const result: ElementConfigPatch = {};
  for (const field of pkg.config) {
    if (!Object.prototype.hasOwnProperty.call(value, field.id)) continue;
    const fieldValue = value[field.id];
    if (field.type === 'collection') {
      if (!Array.isArray(fieldValue)) continue;
      if (packageId === 'radio' && field.id === 'options') {
        result.options = normalizeRadioData({ options: fieldValue }).options;
      } else if ((packageId === 'pie' || packageId === 'donut') && field.id === 'points') {
        result.points = normalizeChartData({ kind: packageId, points: fieldValue }).points;
      } else {
        result[field.id] = cloneValue(fieldValue);
      }
      continue;
    }
    if (field.type === 'boolean') {
      if (typeof fieldValue === 'boolean') result[field.id] = fieldValue;
      continue;
    }
    if (field.type === 'number') {
      const parsed = Number(fieldValue);
      if (Number.isFinite(parsed)) result[field.id] = parsed;
      continue;
    }
    if (field.type === 'string' || field.type === 'color') {
      if (typeof fieldValue === 'string') result[field.id] = fieldValue;
      else if (fieldValue === null && field.id === 'selectedId') result[field.id] = null;
      continue;
    }
    if (field.type === 'select') {
      if (field.options?.some((option) => option.value === fieldValue)) result[field.id] = fieldValue;
    }
  }
  return result;
}

export function filterElementConfigOverride(
  packageId: ElementPackageId,
  value: unknown,
  level: 'card' | 'scene',
): ElementConfigPatch {
  const normalized = normalizeElementConfigPatch(packageId, value);
  return Object.fromEntries(Object.entries(normalized).filter(([fieldId]) => canOverrideElementField(packageId, fieldId, level)));
}

/** Return only fields which differ from the resolved reusable-card config. */
export function elementConfigDiff(
  packageId: ElementPackageId,
  base: unknown,
  next: unknown,
  level: 'card' | 'scene' = 'scene',
): ElementConfigPatch {
  const pkg = getElementPackage(packageId);
  if (!pkg || !isRecord(next)) return {};
  const before = isRecord(base) ? base : {};
  const result: ElementConfigPatch = {};
  for (const field of pkg.config) {
    if (!canOverrideElementField(packageId, field.id, level)) continue;
    const after = next[field.id];
    if (after === undefined) continue;
    if (JSON.stringify(before[field.id]) !== JSON.stringify(after)) result[field.id] = cloneValue(after);
  }
  return result;
}

export type ElementConfigFieldError = 'required' | 'invalid-type' | 'out-of-range' | 'invalid-option' | 'missing-id';

/** Field-level validation is metadata-driven and does not mutate the value. */
export function elementConfigFieldError(
  packageId: ElementPackageId,
  fieldId: string,
  value: unknown,
): ElementConfigFieldError | null {
  const field = getElementConfigField(packageId, fieldId);
  if (!field) return 'invalid-option';
  if (field.required && (value == null || value === '' || (Array.isArray(value) && value.length === 0))) return 'required';
  if (value == null) return null;
  if (field.type === 'number' && !Number.isFinite(Number(value))) return 'invalid-type';
  if ((field.type === 'boolean') && typeof value !== 'boolean') return 'invalid-type';
  if ((field.type === 'string' || field.type === 'color') && typeof value !== 'string') return 'invalid-type';
  if (field.type === 'collection' && !Array.isArray(value)) return 'invalid-type';
  if (field.type === 'number') {
    const parsed = Number(value);
    if ((field.min != null && parsed < field.min) || (field.max != null && parsed > field.max)) return 'out-of-range';
  }
  if (field.type === 'select' && !field.options?.some((option) => option.value === value)) return 'invalid-option';
  if (field.collection === 'keyed' && Array.isArray(value) && value.some((entry) => !isRecord(entry) || typeof entry.id !== 'string' || !entry.id)) return 'missing-id';
  return null;
}

export interface ElementPackagePlacementLayers {
  /** Theme tokens are the lowest-precedence layer. */
  theme?: ElementConfigPatch;
  /** Additional package defaults, merged over the versioned built-in defaults. */
  packageDefaults?: ElementConfigPatch;
  card?: ElementConfigPatch;
  scene?: ElementConfigPatch;
}

export interface ResolvedElementPackagePlacement {
  config: ElementConfig;
  /** Non-schema values (for example accent/ink) remain available to renderers. */
  tokens: ElementConfigPatch;
}

function normalizeResolvedConfig(packageId: ElementPackageId, merged: ElementConfigPatch): ElementConfig {
  if (packageId === 'radio') return normalizeRadioData(merged);
  if (packageId === 'toggle') return normalizeToggleData(merged);
  if (packageId === 'progress') return normalizeProgressData(merged);
  return normalizeChartData({ ...merged, kind: packageId });
}

/**
 * Resolve Theme tokens → Package defaults → Card placement → Scene instance.
 * Inputs are cloned and never mutated; keyed collection patches can be made
 * explicitly with mergeKeyedElementCollection before passing them here.
 */
export function resolveElementPackagePlacement(
  packageId: ElementPackageId,
  layers: ElementPackagePlacementLayers,
): ResolvedElementPackagePlacement {
  const pkg = getElementPackage(packageId);
  if (!pkg) throw new Error(`Unknown element package: ${packageId}`);
  const packageDefaults = mergeElementConfig(defaultElementPackageConfig(packageId), layers.packageDefaults);
  const merged = mergeElementConfig(
    layers.theme ?? {},
    packageDefaults,
    filterElementConfigOverride(packageId, layers.card, 'card'),
    filterElementConfigOverride(packageId, layers.scene, 'scene'),
  );
  const schemaIds = new Set([...pkg.config.map((field) => field.id), 'kind']);
  const tokens = Object.fromEntries(Object.entries(merged).filter(([key]) => !schemaIds.has(key)));
  return { config: normalizeResolvedConfig(packageId, merged), tokens };
}

/**
 * Deep-merges plain objects and replaces arrays. Array replacement is
 * intentional: a scene list/points override is a complete data value. Use
 * mergeKeyedElementCollection for an explicit partial collection patch.
 */
export function mergeElementConfig(
  base: ElementConfigPatch,
  ...overrides: Array<ElementConfigPatch | undefined>
): ElementConfigPatch {
  const merge = (left: ElementConfigPatch, right: ElementConfigPatch): ElementConfigPatch => {
    const result: ElementConfigPatch = cloneValue(left);
    for (const [key, value] of Object.entries(right)) {
      if (value === undefined) continue;
      const previous = result[key];
      result[key] = isRecord(previous) && isRecord(value)
        ? merge(previous, value)
        : cloneValue(value);
    }
    return result;
  };
  return overrides.reduce<ElementConfigPatch>((result, override) => override ? merge(result, override) : result, cloneValue(base));
}

/** Partial keyed collection patch: update/add by id, optionally remove ids. */
export function mergeKeyedElementCollection<T extends { id: string }>(
  base: readonly T[],
  incoming: readonly T[],
  removeIds: readonly string[] = [],
): T[] {
  const removed = new Set(removeIds);
  const incomingById = new Map(incoming.map((entry) => [entry.id, entry]));
  const baseIds = new Set(base.map((entry) => entry.id));
  const result = base
    .filter((entry) => !removed.has(entry.id))
    .map((entry) => {
      const patch = incomingById.get(entry.id);
      return patch ? ({ ...cloneValue(entry), ...cloneValue(patch) }) : cloneValue(entry);
    });
  for (const entry of incoming) {
    if (!baseIds.has(entry.id) && !removed.has(entry.id)) result.push(cloneValue(entry));
  }
  return result;
}

/** Resolve package defaults + card patch + scene patch without mutating inputs. */
export function resolveElementPackageConfig(
  packageId: ElementPackageId,
  base: ElementConfigPatch,
  cardOverride?: ElementConfigPatch,
  sceneOverride?: ElementConfigPatch,
): ElementConfig {
  const merged = mergeElementConfig(
    defaultElementPackageConfig(packageId),
    base,
    filterElementConfigOverride(packageId, cardOverride, 'card'),
    filterElementConfigOverride(packageId, sceneOverride, 'scene'),
  );
  return normalizeResolvedConfig(packageId, merged);
}

export type ElementConfigWarning =
  | 'progress-domain'
  | 'progress-value'
  | 'radio-selection'
  | 'pie-negative'
  | 'pie-empty';

/** Validation is deliberately separate from normalization: no silent data rewrite. */
export function elementConfigWarnings(packageId: ElementPackageId, config: ElementConfig): ElementConfigWarning[] {
  const warnings: ElementConfigWarning[] = [];
  if (packageId === 'progress') {
    const progress = config as CardProgressData;
    if (progress.max <= progress.min) warnings.push('progress-domain');
    if (progress.value < progress.min || progress.value > progress.max) warnings.push('progress-value');
  }
  if (packageId === 'radio') {
    const radio = config as CardRadioData;
    if (radio.selectedId && !radio.options.some((option) => option.id === radio.selectedId)) {
      warnings.push('radio-selection');
    }
  }
  if (packageId === 'pie' || packageId === 'donut') {
    const chart = config as CardChartData;
    if (chart.points.some((point) => point.value < 0)) warnings.push('pie-negative');
    if (!chart.points.length || chart.points.every((point) => point.value === 0)) warnings.push('pie-empty');
  }
  return warnings;
}
