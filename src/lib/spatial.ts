/**
 * پک صحنه‌ی سه‌بعدی آیتم‌ها (از ۱٫۷۶٫۰).
 *
 * آیتم‌ها روی یک صفحه‌ی سه‌بعدی (با زاویه و عمق) می‌نشینند و یکی‌یکی وارد
 * می‌شوند: هر آیتم تازه فوکوس می‌گیرد، آیتم‌های قبلی کمی محو می‌شوند و
 * دوربین هم‌زمان با ورود هر آیتم عقب می‌رود (یا به‌صورت برعکس، جلو می‌آید).
 * شماره‌ی هر آیتم از مرکز صحنه به گوشه‌ی خودش «پرتاب» می‌شود؛ هر کدام به
 * نقطه‌ی متفاوتی. همه‌ی محاسبات قطعی‌اند.
 */

/**
 * نوع محتوای هر آیتم (از ۱٫۷۸٫۰): محیط سه‌بعدی فقط کارت عددی نیست؛ می‌تواند
 * عکس، نمودار کوچک یا متن تایپوگرافی هم روی همان صفحه بنشاند.
 */
export type SpatialItemKind = 'card' | 'image' | 'chart' | 'text';

export const SPATIAL_ITEM_KINDS: SpatialItemKind[] = ['card', 'image', 'chart', 'text'];

export const SPATIAL_ITEM_KIND_LABELS: Record<SpatialItemKind, string> = {
  card: 'کارت عددی',
  image: 'عکس',
  chart: 'نمودار کوچک',
  text: 'متن بزرگ',
};

/** یک ردیف نمودار کوچک داخل کارت سه‌بعدی */
export interface SpatialRow {
  label: string;
  value: number;
}

export interface SpatialItem {
  id: string;
  title: string;
  /** عدد یا برچسب کوتاه زیر عنوان */
  value?: string;
  /** توضیح یک‌خطی */
  note?: string;
  /** نوع محتوا؛ خالی یعنی کارت عددی */
  kind?: SpatialItemKind;
  /** شناسه‌ی تصویر کتابخانه برای آیتم عکس */
  mediaId?: string;
  /** ردیف‌های نمودار کوچک */
  rows?: SpatialRow[];
  /** جابه‌جایی عمق همین آیتم (‎−۱ تا ۱)؛ مثبت = جلوتر به دوربین */
  z?: number;
  /** جابه‌جایی افقی همین آیتم در فضای سه‌بعدی (‎−۱ تا ۱، مثبت = راست) */
  x?: number;
  /** جابه‌جایی عمودی همین آیتم در فضای سه‌بعدی (‎−۱ تا ۱، مثبت = پایین) */
  y?: number;
  /** چرخش مستقیم کارت حول مرکز، بر حسب درجه */
  rotation?: number;
  /** بزرگیِ مستقیم همین کارت؛ ۱ یعنی اندازهٔ عادی */
  scale?: number;
}

/**
 * ضریب تبدیل جابه‌جایی −۱..۱ به واحدهای فضای سه‌بعدی (از ۱٫۹۸٫۰).
 * کاربر با سه اسلایدر x/y/z مکان هر آیتم را دقیق می‌گذارد.
 */
export const SPATIAL_ITEM_MOVE = { x: 420, y: 250, z: 300 } as const;

/**
 * چیدمان آیتم‌ها (از ۱٫۹۰٫۰): شبکه‌ای مثل قبل، یا «استک» که آیتم‌ها روی هم
 * می‌نشینند و فاصله‌ی لایه‌هاست که عمق می‌سازد.
 */
export type SpatialLayout = 'grid' | 'stack';

export interface SpatialData {
  items: SpatialItem[];
  /** چیدمان آیتم‌ها؛ پیش‌فرض شبکه‌ای تا خروجی نسخه‌های قبل همان بماند */
  layout?: SpatialLayout;
  /** فاصله‌ی عمق هر لایه در حالت استک (۲۰ تا ۵۰۰) */
  stackGap?: number;
  /** بادبزنی‌شدن استک: ۰ = کاملاً روی هم، ۱ = بیشترین پراکندگی (۰ تا ۱) */
  stackFan?: number;
  /**
   * آیتم فعال همیشه وسط قاب بیاید (از ۱٫۹۰٫۰). در استک پیش‌فرض روشن است و در
   * چیدمان شبکه‌ای پیش‌فرض خاموش تا خروجی نسخه‌های قبل بایت‌به‌بایت بماند.
   */
  centerFocus?: boolean;
  /** بازشدگی چیدمان (۰٫۴ تا ۱٫۸) */
  spread: number;
  /** عمق: آیتم‌ها در چند لایه‌ی جلو/عقب می‌نشینند (۰ تا ۱) */
  depth: number;
  /** زاویه‌ی صفحه حول محور افقی (رادیان، ۰٫۶- تا ۰٫۶) */
  tiltX: number;
  /** زاویه‌ی صفحه حول محور عمودی (رادیان، ۰٫۶- تا ۰٫۶) */
  tiltY: number;
  /** زوم اولیه (نزدیک): ۱ تا ۲٫۴ */
  zoomStart: number;
  /** زوم پایانی (دور): ۰٫۴۵ تا ۱٫۲ */
  zoomEnd: number;
  /** برعکس: از دور به نزدیک */
  reverse: boolean;
  /** فاصله‌ی زمانی ورود آیتم‌ها (ثانیه) */
  stagger: number;
  /** شفافیت آیتم‌های غیرفعال (۰٫۱۵ تا ۰٫۹) */
  focusDim: number;
  /** نمایش شماره‌ی آیتم‌ها */
  numbers: boolean;
  /** شماره‌گذاری از چه عددی شروع شود (۰ تا ۹) */
  numberStart: number;
  /** شماره‌ها دو‌رقمی (۰۱، ۰۲…) نوشته شوند */
  numberPad: boolean;
  /** چرخش آرام صحنه در طول صحنه (۰ تا ۱) */
  drift: number;
}

export const SPATIAL_LIMITS = {
  items: 8,
  stackGapMin: 20,
  stackGapMax: 500,
  titleChars: 46,
  noteChars: 90,
  valueChars: 16,
  spreadMin: 0.4,
  spreadMax: 1.8,
  tiltMin: -0.6,
  tiltMax: 0.6,
  zoomStartMin: 1,
  // از ۱٫۹۸٫۰ سقف زوم بالا رفت تا آیتم فعال بتواند بخش بزرگی از قاب را بگیرد
  zoomStartMax: 3.4,
  zoomEndMin: 0.45,
  zoomEndMax: 1.2,
  staggerMin: 0.15,
  staggerMax: 1.2,
  focusMin: 0.15,
  focusMax: 0.9,
};

const clampNumber = (value: unknown, fallback: number, min: number, max: number): number => {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
};

export const DEFAULT_SPATIAL_ITEMS: SpatialItem[] = [
  { id: 'sp-1', title: 'ورود کالا', value: '۱۲٬۴۰۰', note: 'تن در هفته' },
  { id: 'sp-2', title: 'انبار مرکزی', value: '۹', note: 'پایانه‌ی فعال' },
  { id: 'sp-3', title: 'زمان تحویل', value: '۱٫۸', note: 'روز به‌طور میانگین' },
  { id: 'sp-4', title: 'پوشش مسیر', value: '۳۸', note: 'شهر در شبکه' },
  { id: 'sp-5', title: 'دقت بارنامه', value: '۹۷٪', note: 'بدون مغایرت' },
];

export const DEFAULT_SPATIAL: SpatialData = {
  items: DEFAULT_SPATIAL_ITEMS,
  layout: 'grid',
  stackGap: 150,
  stackFan: 0.35,
  centerFocus: true,
  spread: 1.02,
  depth: 0.78,
  tiltX: -0.3,
  tiltY: 0.22,
  zoomStart: 2.1,
  zoomEnd: 0.82,
  reverse: false,
  stagger: 0.55,
  focusDim: 0.42,
  numbers: true,
  numberStart: 1,
  numberPad: false,
  drift: 0.35,
};

/** نرمال‌سازی امن داده‌ی صحنه‌ی سه‌بعدی */
export function normalizeSpatial(input: unknown): SpatialData {
  const raw = (input ?? {}) as Partial<SpatialData>;
  const items = Array.isArray(raw.items) ? raw.items : [];
  const normalizedItems: SpatialItem[] = items
    .slice(0, SPATIAL_LIMITS.items)
    .map((item, index) => {
      const kind: SpatialItemKind = SPATIAL_ITEM_KINDS.includes(item?.kind as SpatialItemKind)
        ? (item.kind as SpatialItemKind)
        : 'card';
      const rows = Array.isArray(item?.rows)
        ? item.rows
            .slice(0, 3)
            .map((row) => ({
              label: String(row?.label ?? '').trim().slice(0, 18),
              value: Math.min(1_000_000, Math.max(0, Number(row?.value) || 0)),
            }))
            .filter((row) => row.label.length > 0)
        : [];
      const mediaId = String(item?.mediaId ?? '').trim();
      return {
        id: String(item?.id ?? `sp-${index + 1}`),
        title: String(item?.title ?? '').trim().slice(0, SPATIAL_LIMITS.titleChars),
        value: String(item?.value ?? '').trim().slice(0, SPATIAL_LIMITS.valueChars) || undefined,
        note: String(item?.note ?? '').trim().slice(0, SPATIAL_LIMITS.noteChars) || undefined,
        kind,
        mediaId: mediaId || undefined,
        rows: rows.length ? rows : undefined,
        z: clampNumber(item?.z, 0, -1, 1),
        x: clampNumber(item?.x, 0, -1, 1),
        y: clampNumber(item?.y, 0, -1, 1),
        rotation: clampNumber(item?.rotation, 0, -180, 180) || undefined,
        scale: item?.scale == null ? undefined : clampNumber(item.scale, 1, 0.3, 3),
      } satisfies SpatialItem;
    })
    .filter((item) => item.title.length > 0);
  return {
    layout: raw.layout === 'stack' ? 'stack' : 'grid',
    stackGap: clampNumber(raw.stackGap, DEFAULT_SPATIAL.stackGap ?? 150, SPATIAL_LIMITS.stackGapMin, SPATIAL_LIMITS.stackGapMax),
    stackFan: clampNumber(raw.stackFan, DEFAULT_SPATIAL.stackFan ?? 0.35, 0, 1),
    centerFocus:
      typeof raw.centerFocus === 'boolean' ? raw.centerFocus : raw.layout === 'stack',
    items: normalizedItems.length
      ? normalizedItems
      : DEFAULT_SPATIAL_ITEMS.map((item) => ({ ...item })),
    spread: clampNumber(raw.spread, DEFAULT_SPATIAL.spread, SPATIAL_LIMITS.spreadMin, SPATIAL_LIMITS.spreadMax),
    depth: clampNumber(raw.depth, DEFAULT_SPATIAL.depth, 0, 1),
    tiltX: clampNumber(raw.tiltX, DEFAULT_SPATIAL.tiltX, SPATIAL_LIMITS.tiltMin, SPATIAL_LIMITS.tiltMax),
    tiltY: clampNumber(raw.tiltY, DEFAULT_SPATIAL.tiltY, SPATIAL_LIMITS.tiltMin, SPATIAL_LIMITS.tiltMax),
    zoomStart: clampNumber(
      raw.zoomStart,
      DEFAULT_SPATIAL.zoomStart,
      SPATIAL_LIMITS.zoomStartMin,
      SPATIAL_LIMITS.zoomStartMax,
    ),
    zoomEnd: clampNumber(raw.zoomEnd, DEFAULT_SPATIAL.zoomEnd, SPATIAL_LIMITS.zoomEndMin, SPATIAL_LIMITS.zoomEndMax),
    reverse: Boolean(raw.reverse),
    stagger: clampNumber(raw.stagger, DEFAULT_SPATIAL.stagger, SPATIAL_LIMITS.staggerMin, SPATIAL_LIMITS.staggerMax),
    focusDim: clampNumber(raw.focusDim, DEFAULT_SPATIAL.focusDim, SPATIAL_LIMITS.focusMin, SPATIAL_LIMITS.focusMax),
    numbers: raw.numbers !== false,
    numberStart: Math.round(clampNumber(raw.numberStart, DEFAULT_SPATIAL.numberStart, 0, 9)),
    numberPad: raw.numberPad === true,
    drift: clampNumber(raw.drift, DEFAULT_SPATIAL.drift, 0, 1),
  };
}

/* ---------------------------------------------------------------------------
 * هندسه‌ی سه‌بعدی و زمان‌بندی ورود آیتم‌ها
 * ------------------------------------------------------------------------- */

export interface SpatialWorldPoint {
  x: number;
  y: number;
  z: number;
}

export interface SpatialProjected extends SpatialWorldPoint {
  /** مقیاس نهایی کارت (۱ = اندازه‌ی پایه) */
  scale: number;
  /** ۰ دورترین، ۱ نزدیک‌ترین (برای رتبه‌بندی رسم و سایه) */
  depthRatio: number;
}

/** فاصله‌ی کانونی دوربین؛ عدد ثابت تا نتیجه در هر اندازه یکسان بماند */
export const SPATIAL_FOCAL = 1200;

/**
 * چیدمان شبکه‌ای آیتم‌ها در فضای سه‌بعدی. ستون‌ها/ردیف‌ها از تعداد آیتم‌ها
 * می‌آیند و عمق هر آیتم از یک الگوی ثابت (سینوسی) می‌آید تا هر کارت در
 * لایه‌ای متفاوت بنشیند، بدون تصادف.
 */
export function spatialPositions(items: SpatialItem[], data: SpatialData): SpatialWorldPoint[] {
  if (data.layout === 'stack') return spatialStackPositions(items, data);
  const count = Math.max(1, items.length);
  const columns = count <= 4 ? 2 : 3;
  const rows = Math.ceil(count / columns);
  return items.map((_, index) => {
    const column = index % columns;
    const row = Math.floor(index / columns);
    // ردیف آخر که کامل نیست، وسط‌چین می‌شود تا ترکیب به یک طرف نچرخد
    const inRow = Math.min(columns, count - row * columns);
    const rowOffset = ((columns - inRow) / 2) * 520 * data.spread;
    const ownDepth = (items[index]?.z ?? 0) * SPATIAL_ITEM_MOVE.z;
    // مکان دستی هر آیتم (x/y/z) روی چیدمان سوار می‌شود (از ۱٫۹۸٫۰)
    const moveX = (items[index]?.x ?? 0) * SPATIAL_ITEM_MOVE.x;
    const moveY = (items[index]?.y ?? 0) * SPATIAL_ITEM_MOVE.y;
    return {
      x: (column - (columns - 1) / 2) * 520 * data.spread + rowOffset + moveX,
      y: (row - (rows - 1) / 2) * 265 * data.spread + moveY,
      z: Math.sin(index * 1.7 + 0.4) * 260 * data.depth + ownDepth,
    };
  });
}

/**
 * چیدمان استک: همه‌ی آیتم‌ها روی یک محور، هر کدام یک لایه عقب‌تر. آیتم آخر
 * (که تازه وارد شده) جلویی‌ترین لایه است تا همان که فوکوس دارد خوانده شود؛
 * لایه‌های عقب با بادبزن کمی بیرون می‌زنند تا دیده شوند.
 */
export function spatialStackPositions(items: SpatialItem[], data: SpatialData): SpatialWorldPoint[] {
  const count = Math.max(1, items.length);
  const gap = data.stackGap ?? 150;
  const fan = data.stackFan ?? 0;
  const middle = (count - 1) / 2;
  return items.map((item, index) => {
    // آخرین آیتم جلوترین لایه (z کمتر = نزدیک‌تر به دوربین)
    const layer = count - 1 - index;
    const spreadFromCenter = index - middle;
    return {
      x: spreadFromCenter * 92 * fan + (item.x ?? 0) * SPATIAL_ITEM_MOVE.x,
      y: spreadFromCenter * -54 * fan + (item.y ?? 0) * SPATIAL_ITEM_MOVE.y,
      z: layer * gap + (item.z ?? 0) * SPATIAL_ITEM_MOVE.z,
    };
  });
}

/** چرخش نقطه حول محورهای X و Y (همان صفحات کج روزنامه‌ای) *//** چرخش نقطه حول محورهای X و Y (همان صفحات کج روزنامه‌ای) */
export function spatialRotate(
  point: SpatialWorldPoint,
  tiltX: number,
  tiltY: number,
): SpatialWorldPoint {
  const cosY = Math.cos(tiltY);
  const sinY = Math.sin(tiltY);
  const x1 = point.x * cosY + point.z * sinY;
  const z1 = -point.x * sinY + point.z * cosY;
  const cosX = Math.cos(tiltX);
  const sinX = Math.sin(tiltX);
  const y2 = point.y * cosX - z1 * sinX;
  const z2 = point.y * sinX + z1 * cosX;
  return { x: x1, y: y2, z: z2 };
}

/** تبدیل نقطه‌ی سه‌بعدی به مختصات صحنه، با زوم و چرخش آرام */
export function spatialProject(
  world: SpatialWorldPoint,
  options: {
    tiltX: number;
    tiltY: number;
    zoom: number;
    /** جابه‌جایی افقی مرکز صحنه (چرخش آرام) */
    panX?: number;
    /** جابه‌جایی عمودی مرکز صحنه */
    panY?: number;
    /** مرکز عمودی صحنه (سرصفحه در بالا می‌ماند) */
    centerY?: number;
    centerX?: number;
  },
): SpatialProjected {
  const rotated = spatialRotate(world, options.tiltX, options.tiltY);
  const scale = (SPATIAL_FOCAL / (SPATIAL_FOCAL + rotated.z)) * options.zoom;
  const centerX = (options.centerX ?? 800) + (options.panX ?? 0);
  const centerY = (options.centerY ?? 540) + (options.panY ?? 0);
  return {
    x: centerX + rotated.x * scale,
    y: centerY + rotated.y * scale,
    z: rotated.z,
    scale,
    depthRatio: Math.min(1, Math.max(0, (SPATIAL_FOCAL - rotated.z) / (SPATIAL_FOCAL * 2))),
  };
}

/** برچسب شماره‌ی آیتم با تنظیمات شماره‌گذاری (از ۱٫۷۸٫۰) */
export function spatialNumber(index: number, data: SpatialData): string {
  const value = Math.max(0, Math.round(data.numberStart)) + index;
  const digits = String(value);
  const padded = data.numberPad && value < 10 ? `0${digits}` : digits;
  return padded.replace(/\d/g, (digit) => '۰۱۲۳۴۵۶۷۸۹'[Number(digit)]);
}

export interface SpatialNumberStyle {
  start: number;
  pad: boolean;
}

export interface SpatialTiming {
  /** زمان ورود نخستین آیتم (ثانیه‌ی صحنه) */
  start: number;
  /** فاصله‌ی ورود آیتم‌ها */
  stagger: number;
  /** مدت ورود هر آیتم */
  enter: number;
  /** پایان ورود آخرین آیتم */
  end: number;
  /** زمان دستی هر آیتم از تایم‌لاین لایه‌ها (۱٫۹۹٫۰)؛ خالی = چیدمان خودکار */
  starts?: number[];
}

export function spatialTiming(
  data: SpatialData,
  sceneDuration: number,
  starts?: (number | null)[] | null,
): SpatialTiming {
  const count = Math.max(1, data.items.length);
  const enter = 0.6;
  const start = 0.35;
  // اگر آیتم‌ها در مدت صحنه جا نشوند، فاصله فشرده می‌شود (نه زمان ورود)
  const room = Math.max(0.6, sceneDuration - start - enter - 0.4);
  const stagger = count > 1 ? Math.min(data.stagger, room / (count - 1)) : data.stagger;
  const custom = starts?.some((entry) => typeof entry === 'number') ?? false;
  const list = custom
    ? data.items.map((_, index) => {
        const value = starts?.[index];
        return typeof value === 'number' && Number.isFinite(value)
          ? value
          : start + index * stagger;
      })
    : undefined;
  const end = list
    ? Math.max(...list) + enter
    : start + stagger * (count - 1) + enter;
  return { start, stagger, enter, end, starts: list };
}

/** زمان ورود آیتم i (دستی یا خودکار) */
export function itemStartTime(timing: SpatialTiming, index: number): number {
  return timing.starts?.[index] ?? timing.start + index * timing.stagger;
}

/** پیشرفت ورود آیتم i (۰ تا ۱) */
export function itemAppear(timing: SpatialTiming, index: number, local: number): number {
  const from = itemStartTime(timing, index);
  const raw = (local - from) / timing.enter;
  const p = Math.min(1, Math.max(0, raw));
  return p * p * (3 - 2 * p);
}

/**
 * شماره‌ی آیتم کی به گوشه‌اش می‌رسد (۰ تا ۱). با کمی پرش فنری برمی‌گردد تا
 * حس «پرتاب‌شدن به نقطه‌ی خودش» بدهد.
 */
export function badgeFlight(timing: SpatialTiming, index: number, local: number): number {
  const from = itemStartTime(timing, index) + 0.08;
  const span = 0.62;
  const raw = Math.min(1, Math.max(0, (local - from) / span));
  const c = 1.9;
  const t = raw - 1;
  return 1 + (c + 1) * t * t * t + c * t * t;
}

/**
 * زوم دوربین در زمان مشخص.
 * با `reverse` برعکس می‌شود: از دور شروع می‌کند و به نزدیک می‌رسد.
 */
export function spatialZoom(
  data: SpatialData,
  timing: SpatialTiming,
  local: number,
): number {
  const progress = Math.min(1, Math.max(0, (local - timing.start) / Math.max(0.6, timing.end - timing.start)));
  const eased = progress * progress * (3 - 2 * progress);
  const from = data.reverse ? data.zoomEnd : data.zoomStart;
  const to = data.reverse ? data.zoomStart : data.zoomEnd;
  return from + (to - from) * eased;
}

/** کدام آیتم فوکوس دارد (آخرین آیتمی که وارد شده) */
export function spatialFocus(timing: SpatialTiming, count: number, local: number): number {
  let focus = 0;
  for (let i = 0; i < count; i += 1) {
    if (local >= itemStartTime(timing, i) + timing.enter * 0.45) focus = i;
  }
  return focus;
}

export interface SpatialPoint2D {
  x: number;
  y: number;
}

export interface SpatialCard {
  /** مرکز کارت روی صفحه */
  center: SpatialPoint2D;
  /** چهار گوشه به ترتیب: بالا-چپ، بالا-راست، پایین-راست، پایین-چپ (در صفحه) */
  corners: [SpatialPoint2D, SpatialPoint2D, SpatialPoint2D, SpatialPoint2D];
  /** بردار یک واحد افقی صفحه روی نمایشگر (برای ترانسفورم محتوا) */
  ex: SpatialPoint2D;
  /** بردار یک واحد عمودی صفحه روی نمایشگر */
  ey: SpatialPoint2D;
  /** مبدأ ترانسفورم (گوشه‌ی بالا-چپ) */
  origin: SpatialPoint2D;
  /** مقیاس تقریبی برای اندازه‌ی متن/سایه */
  scale: number;
  z: number;
}

/**
 * کارت را روی همان صفحه‌ی کج سه‌بعدی می‌گذارد و چهار گوشه‌اش را برمی‌گرداند؛
 * این‌طور کارت با زاویه‌ی صحنه کج می‌شود و حس سه‌بعدی واقعی می‌دهد، نه فقط
 * کوچک/بزرگ شدن.
 */
export function spatialCard(
  world: SpatialWorldPoint,
  camera: { tiltX: number; tiltY: number; zoom: number; panX?: number; panY?: number; centerY?: number },
  width: number,
  height: number,
  grow = 1,
  rotation = 0,
): SpatialCard {
  const halfW = (width * grow) / 2;
  const halfH = (height * grow) / 2;
  const angle = (rotation * Math.PI) / 180;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const plane: Array<[number, number]> = [
    [-halfW, -halfH],
    [halfW, -halfH],
    [halfW, halfH],
    [-halfW, halfH],
  ];
  const projected = plane.map(([u, v]) => {
    const rotatedU = u * cos - v * sin;
    const rotatedV = u * sin + v * cos;
    return spatialProject(
      { x: world.x + rotatedU, y: world.y + rotatedV, z: world.z },
      camera,
    );
  });
  const center = spatialProject(world, camera);
  const origin = { x: projected[0].x, y: projected[0].y };
  const ex = {
    x: (projected[1].x - projected[0].x) / Math.max(1, halfW * 2),
    y: (projected[1].y - projected[0].y) / Math.max(1, halfW * 2),
  };
  const ey = {
    x: (projected[3].x - projected[0].x) / Math.max(1, halfH * 2),
    y: (projected[3].y - projected[0].y) / Math.max(1, halfH * 2),
  };
  return {
    center: { x: center.x, y: center.y },
    corners: [
      { x: projected[0].x, y: projected[0].y },
      { x: projected[1].x, y: projected[1].y },
      { x: projected[2].x, y: projected[2].y },
      { x: projected[3].x, y: projected[3].y },
    ],
    ex,
    ey,
    origin,
    scale: center.scale,
    z: center.z,
  };
}

/** اندازهٔ پایهٔ کارت spatial در واحدِ جهانِ مدل (همان ۳۳۶×۲۰۰ رندرر). */
export const SPATIAL_CARD_SIZE = { width: 336, height: 200 } as const;

export type SpatialAlignMode = 'right' | 'left' | 'centerX' | 'top' | 'bottom' | 'centerY';

interface SpatialWorldRect {
  left: number;
  right: number;
  top: number;
  bottom: number;
  cx: number;
  cy: number;
  width: number;
  height: number;
}

/**
 * جعبهٔ کارت در فضای جهانِ مدل، نه در پروجکشن دوربین. تراز/توزیع spatial با
 * همین جعبه انجام می‌شود تا با حرکتِ دوربینِ فوکوس، deltaها دوباره محاسبه
 * نشوند و یک operation چند فریم ناپایدار نشود.
 */
function spatialWorldRect(item: SpatialItem, world: SpatialWorldPoint): SpatialWorldRect {
  const scale = Math.max(0.05, item.scale ?? 1);
  // x/y آیتم یک offset روی چیدمان خودکار grid/stack است؛ برای تراز واقعی
  // باید مرکزِ همین world point را ملاک بگیریم، نه فقط offset را.
  const cx = world.x;
  const cy = world.y;
  const width = SPATIAL_CARD_SIZE.width * scale;
  const height = SPATIAL_CARD_SIZE.height * scale;
  return {
    left: cx - width / 2,
    right: cx + width / 2,
    top: cy - height / 2,
    bottom: cy + height / 2,
    cx,
    cy,
    width,
    height,
  };
}

function spatialEntries(data: SpatialData, indices: readonly number[]) {
  const worlds = spatialPositions(data.items, data);
  return indices
    .map((index) => ({
      index,
      item: data.items[index],
      rect: data.items[index] && worlds[index] ? spatialWorldRect(data.items[index], worlds[index]) : null,
    }))
    .filter((entry): entry is { index: number; item: SpatialItem; rect: SpatialWorldRect } => Boolean(entry.item && entry.rect));
}

function applySpatialDeltas(
  data: SpatialData,
  deltas: ReadonlyMap<number, { dx: number; dy: number }>,
): SpatialData {
  return {
    ...data,
    items: data.items.map((item, index) => {
      const delta = deltas.get(index);
      if (!delta) return item;
      return {
        ...item,
        // world فعلی = base grid/stack + offset فعلی؛ پس deltaِ جهان
        // مستقیماً به offset فعلی اضافه می‌شود.
        x: Math.min(1, Math.max(-1, (item.x ?? 0) + delta.dx / SPATIAL_ITEM_MOVE.x)),
        y: Math.min(1, Math.max(-1, (item.y ?? 0) + delta.dy / SPATIAL_ITEM_MOVE.y)),
      };
    }),
  };
}

/** ترازِ spatial روی همان مدل x/y؛ مستقل از زوم و پنِ دوربین در هر فریم. */
export function alignSpatialItems(
  data: SpatialData,
  indices: readonly number[],
  mode: SpatialAlignMode,
): SpatialData {
  const entries = spatialEntries(data, indices);
  if (entries.length < 2) return data;
  const horizontal = mode === 'right' || mode === 'left' || mode === 'centerX';
  const target = horizontal
    ? mode === 'right'
      ? Math.max(...entries.map((entry) => entry.rect.right))
      : mode === 'left'
        ? Math.min(...entries.map((entry) => entry.rect.left))
        : entries.reduce((sum, entry) => sum + entry.rect.cx, 0) / entries.length
    : mode === 'bottom'
      ? Math.max(...entries.map((entry) => entry.rect.bottom))
      : mode === 'top'
        ? Math.min(...entries.map((entry) => entry.rect.top))
        : entries.reduce((sum, entry) => sum + entry.rect.cy, 0) / entries.length;
  const deltas = new Map<number, { dx: number; dy: number }>();
  entries.forEach((entry) => {
    const current = horizontal
      ? mode === 'centerX'
        ? entry.rect.cx
        : mode === 'right'
          ? entry.rect.right
          : entry.rect.left
      : mode === 'centerY'
        ? entry.rect.cy
        : mode === 'bottom'
          ? entry.rect.bottom
          : entry.rect.top;
    const delta = target - current;
    deltas.set(entry.index, horizontal ? { dx: delta, dy: 0 } : { dx: 0, dy: delta });
  });
  return applySpatialDeltas(data, deltas);
}

/** فاصلهٔ برابر spatial با دو سر ثابت، روی همان مدل x/y و اندازهٔ scale هر کارت. */
export function distributeSpatialItems(
  data: SpatialData,
  indices: readonly number[],
  axis: 'x' | 'y',
): SpatialData {
  const entries = spatialEntries(data, indices).sort((a, b) =>
    axis === 'x' ? a.rect.left - b.rect.left : a.rect.top - b.rect.top,
  );
  if (entries.length < 3) return data;
  const start = (rect: SpatialWorldRect) => axis === 'x' ? rect.left : rect.top;
  const size = (rect: SpatialWorldRect) => axis === 'x' ? rect.width : rect.height;
  const center = (rect: SpatialWorldRect) => axis === 'x' ? rect.cx : rect.cy;
  const first = entries[0];
  const last = entries[entries.length - 1];
  const span = start(last.rect) + size(last.rect) - start(first.rect);
  const totalSize = entries.reduce((sum, entry) => sum + size(entry.rect), 0);
  const gap = (span - totalSize) / (entries.length - 1);
  const deltas = new Map<number, { dx: number; dy: number }>();
  if (gap < -0.5) {
    const from = center(first.rect);
    const step = (center(last.rect) - from) / (entries.length - 1);
    entries.forEach((entry, position) => {
      if (position === 0 || position === entries.length - 1) return;
      const delta = from + step * position - center(entry.rect);
      deltas.set(entry.index, axis === 'x' ? { dx: delta, dy: 0 } : { dx: 0, dy: delta });
    });
  } else {
    let cursor = start(first.rect) + size(first.rect) + gap;
    entries.forEach((entry, position) => {
      if (position === 0 || position === entries.length - 1) return;
      const delta = cursor - start(entry.rect);
      deltas.set(entry.index, axis === 'x' ? { dx: delta, dy: 0 } : { dx: 0, dy: delta });
      cursor += size(entry.rect) + gap;
    });
  }
  return applySpatialDeltas(data, deltas);
}
