import type { AspectId } from './lib/aspect';
import type { NewspaperData } from './lib/newspaper';
import type { ClipData } from './lib/clip';
import type { ChoreoOrder, SceneAnim } from './lib/anim';
import type { SpatialData } from './lib/spatial';
import type { CaptionStyle } from './lib/caption';
import type { BeatSettings } from './lib/beats';
import type { MarkerStyle } from './lib/marker';

export type SceneKind =
  | 'title'
  | 'map'
  | 'focus'
  | 'highlight'
  | 'gallery'
  | 'chart'
  | 'bullets'
  | 'stats'
  | 'quote'
  | 'social'
  | 'trail'
  | 'report'
  | 'table'
  | 'newspaper'
  | 'clip'
  | 'spatial'
  | 'org'
  | 'board';

export interface GeoPoint {
  lat: number;
  lon: number;
}

export interface MediaItem {
  id: string;
  name: string;
  /** مسیر داخلی مثل /media/a.jpg یا data URL پس از بارگذاری */
  src: string;
  /**
   * نوع رسانه (از ۱٫۷۵٫۰). خالی یعنی تصویر؛ «video» یعنی کلیپ. کلیپ‌ها
   * معمولاً به‌صورت آدرس موقت مرورگر نگه داشته می‌شوند و پس از بستن صفحه
   * باید دوباره انتخاب شوند.
   */
  kind?: 'image' | 'video';
}

/* ------------------------------------------------------------------ */
/* Card Builder / Motion Editor                                      */
/* ------------------------------------------------------------------ */

/**
 * `x/y/width/height` نسبت به قاب صحنه (برای بلوک، نسبت به خودِ کارت)
 * نرمال‌اند؛ بنابراین یک قالب در ۹:۱۶، ۱:۱ و ۱۶:۹ بدون کپیِ داده‌های
 * تصویری قابل استفاده است. ابعاد منطقیِ خروجی جداگانه محاسبه می‌شوند.
 */
export type CardAspect = AspectId | 'custom';

export interface CardPoint {
  x: number;
  y: number;
}

export interface CardVec3 {
  /** x/y نسبت به عرض/ارتفاع هدف؛ z نسبت به ضلع کوچک‌تر قاب. */
  x: number;
  y: number;
  z: number;
}

export interface CardRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export type CardAxis = 'x' | 'y' | 'z' | 'custom';

/**
 * ترانسفورم سه‌بعدی یک کارت یا بلوک.
 *
 * `euler`: سه زاویهٔ مستقل X/Y/Z؛ `axis`: یک زاویه حول محور انتخابی یا
 * بردار دلخواه. `pivot.x/y` نسبت به کادر هدف و `pivot.z` نسبت به ضلع
 * کوچک‌تر قاب است. `perspective` فاصلهٔ دوربین در همان واحد است؛ صفر یعنی
 * ارتوگرافیک.
 */
export interface CardTransform3D {
  mode: 'euler' | 'axis';
  x: number;
  y: number;
  z: number;
  axis: CardAxis;
  angle: number;
  axisVector: CardVec3;
  pivot: CardVec3;
  perspective: number;
  /** جابه‌جایی در عمق، نسبت به ضلع کوچک‌تر قاب */
  depth: number;
  scale: number;
}

export type CardShapeKind = 'rect' | 'ellipse' | 'line' | 'triangle' | 'polygon';

/**
 * چهار گوشه در ترتیب nw، ne، se، sw. مقادیر normalized نسبت به ضلع
 * کوچک‌تر قاب هستند: مثبت = گردی، صفر = گوشهٔ تیز و منفی = چمفر.
 */
export type CardCornerRadii = [number, number, number, number];

export interface CardShapeSpec {
  kind: CardShapeKind;
  /** نقطه‌های normalized برای polygon و مورف؛ در شکل‌های آماده اختیاری */
  points?: CardPoint[];
  /** overrideِ اختیاریِ گردی/چمفرِ هر گوشه؛ نبودن آن یعنی radius یکنواخت. */
  cornerRadii?: CardCornerRadii;
}

/** نتیجهٔ مورفِ ناممکن: رندرر دو شکل را crossfade می‌کند. */
export interface CardShapeCrossfade {
  kind: 'crossfade';
  from: CardShapeSpec;
  to: CardShapeSpec;
  amount: number;
}

export type CardShapeValue = CardShapeSpec | CardShapeCrossfade;

export type CardBlockKind = 'icon' | 'title' | 'text' | 'image' | 'shape' | 'chart' | 'table' | 'radio' | 'toggle' | 'progress';

export type CardChartKind = 'bar' | 'line' | 'donut' | 'pie';
export type CardChartLegendPosition = 'right' | 'left' | 'top' | 'bottom' | 'none';

export interface CardChartPoint {
  /** شناسهٔ پایدار برای target کردن انیمیشن و هایلایت */
  id: string;
  label: string;
  value: number;
  color?: string;
}

export interface CardChartData {
  kind: CardChartKind;
  points: CardChartPoint[];
  unit?: string;
  /** تنظیمات مخصوص pie/donut؛ نبودن هر فیلد یعنی رفتار legacy. */
  showLegend?: boolean;
  legendPosition?: CardChartLegendPosition;
  showLabels?: boolean;
  showValues?: boolean;
  showPercentages?: boolean;
  /** زاویه‌ها در مدل ذخیره‌سازی بر حسب درجه هستند. */
  startAngle?: number;
  clockwise?: boolean;
  gapAngle?: number;
  /** نسبت حفره به شعاع بیرونی برای donut؛ ۰ یعنی pie. */
  holeRatio?: number;
  centerLabel?: string;
}

export interface CardRadioOption {
  /** شناسهٔ پایدار option برای motion و scene override */
  id: string;
  label: string;
  value: string;
  disabled?: boolean;
}

export interface CardRadioData {
  options: CardRadioOption[];
  /** انتخاب گروه؛ null یعنی هیچ optionای انتخاب نشده است. */
  selectedId?: string | null;
  /** برای radio تک‌standalone؛ در گروه selectedId ارجح است. */
  checked?: boolean;
  name?: string;
  orientation?: 'vertical' | 'horizontal';
  disabled?: boolean;
}

export interface CardToggleData {
  on: boolean;
  label?: string;
  disabled?: boolean;
  size?: 'small' | 'medium' | 'large';
}

export interface CardProgressData {
  min: number;
  max: number;
  value: number;
  step?: number;
  unit?: string;
  label?: string;
  showValue?: boolean;
  indeterminate?: boolean;
  direction?: 'ltr' | 'rtl';
}

export interface CardTableData {
  columns: string[];
  rows: string[][];
  caption?: string;
  emphasizeRow?: number | null;
  zebra?: boolean;
  /** شناسه‌های اختیاری برای target کردن انیمیشن/هایلایت. */
  rowIds?: string[];
  cellIds?: string[][];
}

export type CardCollectionItem = CardRadioOption | CardChartPoint;

export interface CardCollectionTransition {
  id: string;
  action: 'enter' | 'exit';
  item: CardCollectionItem;
  /** Position in the collection at the time of the transition. */
  index: number;
  start: number;
  duration: number;
  easing?: CardMotionEasing;
}

/**
 * یک موردِ فهرست legacy؛ متن در `bullets` می‌ماند تا پروژه‌های قدیمی بدون
 * migration بخوانده شوند، اما `id` برای انیمیشن و scrub پایدار است.
 */
export interface BulletCollectionItem {
  id: string;
  text: string;
}

/**
 * تاریخچهٔ افزودن/حذف مورد در یک صحنهٔ فهرست. `beforeIds` و `afterIds`
 * ترتیبِ کامل همان عملیات را نگه می‌دارند تا ردیف‌های باقی‌مانده هم هنگام
 * scrub نرم جابه‌جا شوند، نه اینکه فقط مورد حذف‌شده محو شود.
 */
export interface BulletCollectionTransition {
  id: string;
  /** تمام recordهای یک افزودن/حذف، همین کلید را دارند. */
  operationId: string;
  /** ترتیبِ عملیات برای عملیات‌های هم‌زمان. */
  order?: number;
  action: 'enter' | 'exit';
  item: BulletCollectionItem;
  index: number;
  start: number;
  duration: number;
  easing?: CardMotionEasing;
  beforeIds?: string[];
  afterIds?: string[];
}

/** Partial transform patch used by a reusable placement.  Unspecified nested
 * vectors inherit from the source definition instead of becoming defaults. */
export type CardTransformOverride = Partial<Omit<CardTransform3D, 'axisVector' | 'pivot'>> & {
  axisVector?: Partial<CardVec3>;
  pivot?: Partial<CardVec3>;
};

/** Local changes on one placement of a reusable card item. */
export interface CardBlockOverride {
  rect?: Partial<CardRect>;
  color?: string;
  opacity?: number;
  feather?: number;
  radius?: number;
  shape?: CardShapeValue;
  transform?: CardTransformOverride;
  text?: string;
  mediaId?: string | null;
  icon?: GlyphName;
  fontSize?: number;
  weight?: number;
  chart?: Partial<CardChartData>;
  table?: Partial<CardTableData>;
  radio?: Partial<CardRadioData>;
  toggle?: Partial<CardToggleData>;
  progress?: Partial<CardProgressData>;
  collectionTransitions?: CardCollectionTransition[];
}

export interface CardBlock {
  /** شناسهٔ پایدار؛ جابه‌جایی بلوک این مقدار را عوض نمی‌کند */
  id: string;
  /** Stable id of a project-level reusable item, when this is a placement. */
  sourceId?: string;
  /** Only fields explicitly changed on this placement; source owns the rest. */
  overrides?: CardBlockOverride;
  kind: CardBlockKind;
  /** جای و اندازه نسبت به کارت */
  rect: CardRect;
  color: string;
  opacity: number;
  /** Soft edge width as a fraction of the block's smaller side; 0 is a hard edge. */
  feather?: number;
  /** شعاع گوشه نسبت به ضلع کوچک‌تر بلوک (۰ تا ۰٫۵) */
  radius: number;
  shape: CardShapeValue;
  transform: CardTransform3D;
  text?: string;
  /** فقط ارجاع به MediaItem؛ src/data URL در بلوک ذخیره نمی‌شود */
  mediaId?: string | null;
  icon?: GlyphName;
  fontSize?: number;
  weight?: number;
  /** دادهٔ editable برای بلوک‌های data-driven؛ فقط برای kindهای مربوط. */
  chart?: CardChartData;
  table?: CardTableData;
  radio?: CardRadioData;
  toggle?: CardToggleData;
  progress?: CardProgressData;
  /** Serializable enter/exit history used to reconstruct collection scrubbing. */
  collectionTransitions?: CardCollectionTransition[];
}

/** A canonical, project-owned card item. Placements reference this by id. */
export interface CardReusableItem {
  id: string;
  name: string;
  definition: CardBlock;
  savedAt: number;
  /** Pixel size of the card on which this definition was authored. */
  sourceFrame?: { width: number; height: number };
}

export interface CardFrame extends CardRect {
  aspect: CardAspect;
}

/** حالتِ ذخیره‌شدهٔ بسته یا بازِ یک کارت */
export interface CardVisualState {
  frame: CardFrame;
  color: string;
  opacity: number;
  /** شفافیت محتوای داخل کارت؛ بدنه می‌تواند در حالت بسته دیده شود */
  contentOpacity: number;
  /** Soft edge width relative to the card's smaller side. */
  feather?: number;
  radius: number;
  shape: CardShapeValue;
  transform: CardTransform3D;
}

export interface BuilderCard {
  id: string;
  templateId?: string;
  name: string;
  initial: 'closed' | 'open';
  closed: CardVisualState;
  open: CardVisualState;
  blocks: CardBlock[];
}

export type CardMotionProperty =
  | 'rect'
  | 'position'
  | 'color'
  | 'opacity'
  | 'contentOpacity'
  | 'feather'
  | 'radius'
  | 'shape'
  | 'transform'
  | 'scale'
  | 'z'
  | 'progress';

export type CardMotionEasing =
  | 'linear'
  | 'easeIn'
  | 'easeOut'
  | 'easeInOut'
  | 'smooth'
  | 'gentle'
  | 'snappy'
  | 'dramatic';

export type CardMotionValue =
  | CardRect
  | CardPoint
  | CardVec3
  | CardTransform3D
  | CardShapeValue
  | string
  | number;

export interface CardMotionKeyframe {
  id: string;
  /** مکان نسبی روی بازهٔ track: ۰ تا ۱ */
  at: number;
  value: CardMotionValue;
  /** easingِ بازهٔ بعد از این keyframe؛ خالی = easingِ خودِ track */
  easing?: CardMotionEasing;
}

export type CardMotionLoopMode = 'once' | 'finite' | 'infinite';

/** Serializable repeat settings; absent loop means the legacy once behavior. */
export interface CardMotionLoop {
  mode: CardMotionLoopMode;
  /** Total number of passes when mode is finite; ignored otherwise. */
  count: number;
  /** Reverse alternate passes, producing grow/shrink or up/down motion. */
  yoyo: boolean;
}

export interface CardMotionTrack {
  id: string;
  target: 'card' | 'block' | 'subpart';
  /** شناسهٔ پایدار کارت، بلوک یا بلوکِ مالکِ subpart */
  targetId: string;
  /** برای target: 'subpart'؛ شناسهٔ نقطه/ردیف/سلول */
  subpartId?: string;
  property: CardMotionProperty;
  /** ثانیه از آغاز صحنه */
  start: number;
  /** ثانیه */
  duration: number;
  easing: CardMotionEasing;
  keys: CardMotionKeyframe[];
  /** Optional repeat settings. Once is the default for old project JSON. */
  loop?: CardMotionLoop;
}

export interface CardBuilderData {
  version: 1;
  cards: BuilderCard[];
  tracks: CardMotionTrack[];
  /** Canonical reusable items shared by card placements in this project. */
  reusableItems?: CardReusableItem[];
  /** اندازهٔ قابِ دلخواه؛ فقط وقتی `aspect: 'custom'` استفاده شود. */
  customAspect?: { width: number; height: number };
}

/** قالبِ قابلِ reuse؛ شامل recipeهای موشنِ همان کارت است */
export interface CardTemplate {
  id: string;
  name: string;
  savedAt: number;
  card: BuilderCard;
  tracks: CardMotionTrack[];
  /** dimensions برای قالب با aspect: 'custom'؛ در قالب‌های آماده اختیاری. */
  customAspect?: { width: number; height: number };
}

export type TravelMode = 'road' | 'rail' | 'air';

export interface MapSceneData {
  from: string;
  to: string;
  /** انحنای مسیر: ۰ خط مستقیم، ۰٫۳۵ قوس زیاد */
  arc: number;
  mode: TravelMode;
  showProvinces: boolean;
  showFullRoute: boolean;
  /** تنظیم دستی زوم: ۰ خودکار؛ مثبت = نزدیک‌تر، منفی = دورتر (واحد: سطح زوم) */
  zoomBias: number;
  /**
   * نحوه‌ی دنبال‌کردن مسیر:
   * overview = نمای کامل مسیر ثابت، route = قاب مسیر باقی‌مانده (پیش‌فرض)،
   * marker = دوربین چسبیده به نشانگر
   */
  follow?: 'overview' | 'route' | 'marker';
  /** سرعت حرکت نشانگر روی مسیر: ۱ عادی، ۲ دو برابر تندتر، ۰٫۵ آرام‌تر */
  speed?: number;
  /** «real» مسیر روی جاده‌های واقعی، «arc» قوس شماتیک (پیش‌فرض: real) */
  routeMode?: 'real' | 'arc';
  /** نقطه‌ی آزاد انتخاب‌شده روی نقشه (مسیر درون‌شهری) */
  fromPoint?: GeoPoint | null;
  toPoint?: GeoPoint | null;
  fromLabel?: string;
  toLabel?: string;
  /** نمایش زیربنای خیابانی در زوم نزدیک */
  street?: boolean;
  /**
   * جنس زیربنای خیابانی:
   *  - vector : برداری و درون‌برنامه‌ای (پیش‌فرض) — بی‌نیاز از اینترنت، هم‌رنگ تم
   *  - tiles  : کاشی‌های خیابانی (OSM/CARTO)
   */
  basemap?: 'vector' | 'tiles';
  /**
   * نمای دوربین روی مسیر:
   *  - aerial : از بالا (پیش‌فرض)
   *  - ahead  : کمی جلوتر از نشانگر، رو به مسیر
   *  - behind : از پشت خط پیشرو
   *  - side   : از کنار مسیر
   */
  shot?: 'aerial' | 'ahead' | 'behind' | 'side';
  /** شدت جابه‌جایی دوربین در نمای ahead/behind/side (۰ تا ۱) */
  shotStrength?: number;
  /** سبک خط مسیر: درخشان (پیش‌فرض)، ساده یا خط‌چین */
  routeLine?: 'glow' | 'solid' | 'dashed';
  /** ضخیم‌تر شدن خط مسیر (۰٫۶ تا ۲) */
  routeWidth?: number;
  /** پیکان جهت حرکت در نوک خط طی‌شده */
  routeArrow?: boolean;
  /** نقاط توقف و توضیح روی مسیر */
  callouts?: MapCallout[];
}

/** یک توقف روی مسیر با متن/تصویر توضیح (callout) */
export interface MapCallout {
  id: string;
  /** جای توقف روی مسیر: ۰ مبدأ، ۱ مقصد */
  at: number;
  title?: string;
  text?: string;
  /** رنگ تأکید کارت (خالی = رنگ لهجه‌ی صحنه) */
  color?: string;
  /** گردی گوشه‌ی کارت (پیکسل) */
  radius?: number;
  /** افکت ورود کارت */
  effect?: 'fade' | 'slide' | 'pop';
  /** تصویر اختیاری از کتابخانه‌ی پروژه */
  mediaId?: string | null;
  /** چند تصویر برای اسلایدشوی کارت (به ترتیب) */
  mediaIds?: string[];
  /** هر چند ثانیه یک فریم عوض شود (پیش‌فرض ۱٫۶) */
  frameSeconds?: number;
  /** افکت نمایش متن کارت */
  textEffect?: 'none' | 'typewriter';
  /** عبارتی که هم‌زمان با گزارش هایلایت می‌شود */
  highlight?: string;
  /** مدت نمایش روی صفحه (ثانیه) */
  hold?: number;
  /** آیکون گوشه‌ی کارت (اختیاری؛ جای تصویر را نمی‌گیرد) */
  icon?: GlyphName;
  /** شماره‌ی توقف روی کارت (ترتیب توقف‌ها روی مسیر) */
  showIndex?: boolean;
  /**
   * چیدمان متن کارت:
   *  - auto : متن بلند خودکار دو ستونی می‌شود (پیش‌فرض)
   *  - stack: همیشه یک‌ستونی
   *  - two  : همیشه دوستونی
   */
  layout?: 'auto' | 'stack' | 'two';
}

export interface FocusSceneData {
  /** شهر مرجع برای شروع زوم */
  cityId: string;
  /** نام محله/محدوده */
  areaLabel: string;
  /** نام مکان هدف (مدرسه، فروشگاه…) */
  targetLabel: string;
  /** مختصات هدف؛ اگر خالی باشد از مرکز شهر استفاده می‌شود */
  target?: GeoPoint | null;
  /**
   * نقطهٔ پایان مسیر درون‌محله‌ای (۲٫۰٫۱۳). اگر باشد، دوربین بعد از زوم روی
   * هدف، روی مسیر تا این نقطه می‌رود و در پایان زوم اوت می‌کند تا کل مسیر
   * دیده شود — همان درخواست کاربر: «مسیر محله‌ای از مبدأ تا نقطهٔ دوم».
   */
  toPoint?: GeoPoint | null;
  /** نام نقطهٔ پایان مسیر */
  toLabel?: string;
  /**
   * ضریب سرعت حرکت روی مسیر (۲٫۰٫۱۵). ۱ = سرعت عادی (حدود ۲۵۰ متر بر ثانیه
   * در زمانِ صحنه)؛ کمتر = آهسته‌تر، بیشتر = تندتر. مدتِ پردهٔ حرکت هم با
   * طول واقعی مسیر نرمال می‌شود تا مسیر ۳۰۰ متری و ۳ کیلومتری هم‌حس باشند.
   */
  routeSpeed?: number;
  /** رنگ خط مسیر؛ خالی = رنگ تأکیدِ پروژه */
  routeColor?: string;
  /**
   * ضریب سرعت زوم (۲٫۰٫۱۷): ۱ = عادی، کمتر = آرام‌تر، بیشتر = تندتر.
   * فقط پردهٔ زوم روی مبدأ و زوم اوت پایانی را کوتاه/بلند می‌کند.
   */
  zoomSpeed?: number;
  /**
   * طول صحنه از سرعت‌ها ساخته شود (۲٫۰٫۱۸): با تغییر سرعت حرکت یا زوم،
   * زمان صحنه خودکار کوتاه/بلند می‌شود تا انیمیشن تند یا کش‌دار نشود
   * (نریشن کوتاه نمی‌شود؛ حداقل به اندازهٔ نریشن می‌ماند).
   */
  paceDuration?: boolean;
  /** هندسهٔ مسیر: جاده‌های واقعی یا قوس شماتیک (۲٫۰٫۱۶) */
  routeGeometry?: 'real' | 'arc';
  /** نمای دوربین در پردهٔ حرکت: خیابان، محله یا کل مسیر */
  routeView?: 'street' | 'neighborhood' | 'wide';
  /** ضخامت خط مسیر؛ ۰٫۶ تا ۲ (۱ = عادی) */
  routeWidth?: number;
  /** پیکانِ جهت حرکت روی خط مسیر */
  routeArrow?: boolean;
  /** مسیر رفت‌وبرگشت (به مبدأ برمی‌گردد) */
  routeRoundTrip?: boolean;
  /**
   * توقف‌های مسیر: نقطه‌ای روی مسیر (۰ تا ۱ = نسبت طول مسیر) با برچسب و
   * تصویر اختیاری. اگر `hold` داشته باشد، دوربین همان‌جا **می‌ایستد** و کارت
   * را نشان می‌دهد، بعد ادامه می‌دهد (۲٫۰٫۱۹).
   */
  routeStops?: FocusRouteStop[];
  /**
   * نقطه‌های مسیر به ترتیب (۲٫۰٫۱۹): مبدأ همان `target` است و این‌ها نقطهٔ
   * دوم، سوم، … آخر. مسیر از هر نقطه به نقطهٔ بعد می‌رود و روی هر نقطه‌ای که
   * `hold` دارد می‌ایستد و کارت/تصویر نشان می‌دهد.
   *
   * `toPoint`/`toLabel` برای سازگاری با پروژه‌های قبلی نگه داشته می‌شوند و
   * همان نقطهٔ اولِ این فهرست را آینه می‌کنند.
   */
  waypoints?: FocusWaypoint[];
  /** ۰ تا ۱: هرچه بیشتر، زوم نزدیک‌تر */
  zoom: number;
  showArea: boolean;
  street: boolean;
  /** جنس زیربنای خیابانی؛ پیش‌فرض برداری (بدون اینترنت) */
  basemap?: 'vector' | 'tiles';
}

/** یک توقف روی مسیر درون‌محله‌ای (۲٫۰٫۱۶) */
export interface FocusRouteStop {
  /** نسبت طول مسیر، ۰ (مبدأ) تا ۱ (مقصد) */
  at: number;
  label: string;
  /** شناسه‌ی تصویر از کتابخانه؛ برای کارت تصویری کنار توقف */
  mediaId?: string | null;
  /**
   * چند ثانیه روی این توقف بایستد و کارت را نشان دهد (۲٫۰٫۱۹)؛
   * ۰ یا خالی = عبور بدون توقف.
   */
  hold?: number;
  /** متن کارت/کالاوت روی توقف */
  card?: string;
  /** نوع نمایش روی توقف (۲٫۰٫۲۰): کارت، کالاوت یا تصویر بزرگ */
  mode?: StopPresentation;
  /** سمت نمایش روی بوم؛ خالی = خودکار (دور از نشانگر) */
  side?: 'auto' | 'left' | 'right';
  /** اندازهٔ نمایش (۲٫۰٫۲۳): ۰٫۶ تا ۱٫۶ برابر، خالی = ۱ */
  size?: number;
  /** انیمیشنِ ورود (۲٫۰٫۲۳)؛ خالی = پرده‌ای */
  anim?: StopAnim;
  /** جابه‌جاییِ کادر روی بوم (۲٫۰٫۲۵): کسری از عرض/ارتفاع بوم، −۰٫۴ تا ۰٫۴ */
  offsetX?: number;
  offsetY?: number;
  /** مدتِ انیمیشنِ ورود به ثانیه (۲٫۰٫۲۹)؛ خالی = ۲٫۲ */
  animIn?: number;
  /** مدتِ محوِ خروج به ثانیه (۲٫۰٫۲۹)؛ خالی = ۰٫۴۵ */
  animOut?: number;
  /** ضریب سرعتِ انیمیشن ۰٫۴ تا ۲٫۵ (۲٫۰٫۲۹)؛ خالی = ۱ */
  animSpeed?: number;
  /** حالتِ خروج (۲٫۰٫۳۱)؛ خالی = پرده‌ایِ معکوس */
  animOutMode?: StopExitAnim;
  /** ضریبِ سرعتِ خروج، جدا از ورود (۲٫۰٫۳۵)؛ خالی = ۱ */
  animOutSpeed?: number;
}

/**
 * انیمیشن ورود/خروجِ نمایش توقف (۲٫۰٫۲۳ / ۲٫۰٫۲۴).
 * - `reveal`: **ترتیبِ پرده‌ای** — اول خط از نقطه تا کادر، بعد کادر از سمتِ
 *   نقطه باز می‌شود، بعد کشویی پایین می‌آید و در پایان متن ظاهر می‌شود.
 * - `fade`: محو نرم
 * - `rise`: از پایین بالا می‌آید
 * - `pop`: با پرشِ کوچک باز می‌شود
 * - `slide`: از سمت نقطه سُر می‌خورد
 * - `zoom`: از بزرگ به اندازهٔ خود می‌آید
 */
export type StopAnim = 'reveal' | 'fade' | 'rise' | 'pop' | 'slide' | 'zoom';

/**
 * حالتِ **خروجِ** نمایشِ توقف (۲٫۰٫۳۱) — مستقل از انیمیشنِ ورود.
 *
 * پیش‌تر بسته‌شدنِ پرده‌ای فقط وقتی اجرا می‌شد که انیمیشنِ ورود هم `reveal`
 * بود؛ کاربر می‌خواست خودش انتخاب کند. اکنون هر توقف حالتِ خروجِ جدا دارد:
 * - `curtain`: **پرده‌ایِ معکوس** — اول کادر و متن از پایین به بالا، بعد عرضی
 *   به سمتِ لبهٔ نزدیک و آخر خطِ اتصال جمع می‌شود
 * - `fade`: محوِ سادهٔ کلِ نمایش، بدون تغییرِ هندسه
 * - `shrink`: کادر و متن به سمتِ نقطه جمع می‌شوند و خط کوتاه می‌شود
 * - `cut`: بدون حرکت؛ نمایش در پایانِ ایست یک‌باره برداشته می‌شود
 */
export type StopExitAnim = 'curtain' | 'fade' | 'shrink' | 'cut';

/**
 * نوع نمایشِ توقف (۲٫۰٫۲۰):
 * - `card`: کارت شیشهای با تصویر کوچک، عنوان و متن
 * - `callout`: حبابِ اشاره کنار همان نقطه (بدون تصویر، با خط راهنما)
 * - `image`: تصویر بزرگ با نوار عنوان/متن و زوم آرام (Ken Burns)
 */
export type StopPresentation = 'card' | 'callout' | 'image';

/**
 * یک نقطه از مسیر درون‌محله‌ای به ترتیب (۲٫۰٫۱۹).
 *
 * مبدأ همان `focus.target` است؛ `waypoints[0]` نقطهٔ دوم، `waypoints[1]` نقطهٔ
 * سوم و … . روی هر کدام می‌توان توقف گذاشت: دوربین همان‌جا می‌ایستد، کارت
 * (متن + تصویر) را نشان می‌دهد و بعد به نقطهٔ بعدی می‌رود.
 */
export interface FocusWaypoint {
  id: string;
  label: string;
  point: GeoPoint;
  /** ثانیه‌ی توقف روی این نقطه؛ ۰ یا خالی = عبور */
  hold?: number;
  /** متن کارت روی نقطه */
  card?: string;
  /** تصویر کارت از کتابخانه */
  mediaId?: string | null;
  /** نوع نمایش روی این نقطه (۲٫۰٫۲۰): کارت، کالاوت یا تصویر بزرگ */
  mode?: StopPresentation;
  /** سمت نمایش روی بوم؛ خالی = خودکار */
  side?: 'auto' | 'left' | 'right';
  /** اندازهٔ نمایش (۲٫۰٫۲۳): ۰٫۶ تا ۱٫۶ برابر، خالی = ۱ */
  size?: number;
  /** انیمیشنِ ورود (۲٫۰٫۲۳) */
  anim?: StopAnim;
  /** جابه‌جاییِ کادر روی بوم (۲٫۰٫۲۵): کسری از عرض/ارتفاع بوم، −۰٫۴ تا ۰٫۴ */
  offsetX?: number;
  offsetY?: number;
  /** مدتِ انیمیشنِ ورود به ثانیه (۲٫۰٫۲۹)؛ خالی = ۲٫۲ */
  animIn?: number;
  /** مدتِ محوِ خروج به ثانیه (۲٫۰٫۲۹)؛ خالی = ۰٫۴۵ */
  animOut?: number;
  /** ضریب سرعتِ انیمیشن ۰٫۴ تا ۲٫۵ (۲٫۰٫۲۹)؛ خالی = ۱ */
  animSpeed?: number;
  /** حالتِ خروج (۲٫۰٫۳۱)؛ خالی = پرده‌ایِ معکوس */
  animOutMode?: StopExitAnim;
  /** ضریبِ سرعتِ خروج، جدا از ورود (۲٫۰٫۳۵)؛ خالی = ۱ */
  animOutSpeed?: number;
}

export interface HighlightSceneData {
  text: string;
  phrase: string;
  mediaId: string | null;
  motion: 'zoom-in' | 'zoom-out' | 'pan-left' | 'pan-right' | 'push' | 'orbit';
  /** زاویه‌ی دوربین/کجی تصویر: -۱ تا ۱ */
  tilt: number;
  /** شدت جلوه‌ها: ۰ تا ۱ */
  intensity: number;
  /**
   * ناحیه‌ی انتخاب‌شده روی تصویر (مستطیل نسبی ۰ تا ۱)؛ برای کادرکشی روی
   * عکس یا صفحه‌ی PDF. خالی/`null` یعنی ناحیه‌ای برجسته نمی‌شود.
   */
  region?: { x: number; y: number; w: number; h: number } | null;
  /** ظاهر ناحیه: کادر رنگی، نورافکن یا زیرخط */
  regionStyle?: {
    mode: 'box' | 'spotlight' | 'underline';
    color: string;
    opacity: number;
    radius: number;
    order: number;
  } | null;
}

/** یک قاب در چیدمان آزاد: می‌تواند چند ستون/ردیف بگیرد و عکس یا ویدیو باشد */
export interface LayoutCell {
  id: string;
  mediaId: string | null;
  /** ستون ۰ = سمت راست */
  col: number;
  row: number;
  colSpan: number;
  rowSpan: number;
  caption: string;
}

export interface LayoutState {
  cols: number;
  rows: number;
  cells: LayoutCell[];
}

/**
 * چیدمان دلخواه صحنه‌ی گالری (از ۱٫۸۰٫۰): هر تعداد قاب با هر شکل، و دو حالت
 * A/B که وسط صحنه با محوشدگی به هم تبدیل می‌شوند.
 */
export interface GalleryLayoutData {
  a: LayoutState;
  b: LayoutState | null;
  /** کجای صحنه (۰ تا ۱) به چیدمان B برویم */
  morphAt: number;
  /** فاصله‌ی ظهور قاب‌ها روی ضرب (میلی‌ثانیه نیست، ثانیه) */
  pulse: number;
  bpm: number;
  showCaptions: boolean;
  captionStyle: 'plain' | 'bar' | 'chip';
}

/** حرکت دوربین/قاب‌های آلبوم؛ سه حالت سینمایی تازه در ۱٫۹۷٫۰ اضافه شد */
export type GalleryMotion =
  | 'kenburns'
  | 'pan'
  | 'still'
  | 'parallax'
  | 'tilt'
  | 'punch';

export interface GallerySceneData {
  mediaIds: string[];
  layout: 'split' | 'grid' | 'filmstrip' | 'hero';
  motion: GalleryMotion;
  /** ثانیه‌ی هر تصویر */
  beat: number;
  /** چیدمان آزاد؛ اگر نباشد همان چهار قالب ثابت قبلی اجرا می‌شود */
  free?: GalleryLayoutData | null;
}

/** یک خانه‌ی چارت سازمانی / فلوچارت */
export interface OrgNode {
  id: string;
  title: string;
  detail: string;
  /** تصویر اختیاری از کتابخانه */
  mediaId: string | null;
  /** اتصال به خانه‌ی بالادست؛ خالی یعنی ریشه */
  parentId: string | null;
  /** جایگاه دستی روی بوم (۰ تا ۱)؛ در چیدمان خودکار نادیده گرفته می‌شود */
  x?: number | null;
  y?: number | null;
  w?: number | null;
  h?: number | null;
}

/**
 * چارت سازمانی / فلوچارت (از ۱٫۸۱٫۰): خانه‌ها با عنوان، توضیح و تصویر
 * اختیاری، جایگاه خودکار یا دستی (کشیدن با موس)، جهت عمودی/افقی و ورود
 * سطر‌به‌سطر روی ضرب.
 */
export interface OrgSceneData {
  nodes: OrgNode[];
  direction: 'vertical' | 'horizontal';
  links: boolean;
  /** ثانیه‌ی ورود هر ردیف */
  beat: number;
  /** عرض/ارتفاع پیش‌فرض کارت در چیدمان خودکار (۰ تا ۱ بوم) */
  boxW: number;
  boxH: number;
  /** چیدمان دستی؛ مختصات هر خانه استفاده می‌شود */
  manual: boolean;
  /** انیمیشن خروج در پایان صحنه */
  exit: boolean;
}

export interface ChartSceneData {
  chartType: 'bar' | 'line' | 'donut' | 'pie' | 'share' | 'people' | 'route';
  unit: string;
  items: StatItem[];
  showValues: boolean;
  /**
   * پک اینفوگرافیک ریتمیک (از ۱٫۵۹٫۰): اعداد صعودی شمرده می‌شوند و کنارشان
   * فلش روند می‌آید. خالی/`false` یعنی همان نمودار ثابت قبلی.
   */
  rhythm?: boolean | null;
}

export type GlyphName =
  | 'truck'
  | 'box'
  | 'clock'
  | 'pin'
  | 'chart'
  | 'check'
  | 'star'
  | 'globe'
  | 'bolt'
  | 'users';

/** قسمت‌های یک کارتِ شاخص (۲٫۱٫۰) — هر قسمت انیمیشن خودش را دارد */
export type StatPart = 'title' | 'icon' | 'value' | 'desc';

/**
 * انیمیشنِ یک قسمت از کارت.
 *
 * خواستهٔ کاربر: «هر کارت قسمت‌های مختلفی دارد (عنوان، آیکون، مقدار، توضیح) و
 * انیمیشن‌ها برای هر قسمت جدا قابلِ تنظیم باشد… زمان‌بندی و ترتیبِ معکوس هم
 * داشته باشد». `delay` نسبت به لحظهٔ ورودِ همان کارت است و `duration` طولِ
 * افکت؛ همه با ease-in-out پروژه اجرا می‌شوند.
 */
export interface StatPartFx {
  /** افکتِ ورود این قسمت */
  enter: OverlayAnim;
  /** تأخیر از ورودِ کارت (ثانیه) */
  delay: number;
  /** مدتِ افکت (ثانیه) */
  duration: number;
  /**
   * تاکیدِ بعد از ورود: هایلایتِ متن، شمارشِ افزایشی (از صفر تا عدد) یا
   * شمارشِ کاهشی (از بالاتر به عددِ نهایی) — ۲٫۱٫۳
   */
  emphasis: 'none' | 'highlight' | 'count' | 'countDown';
  /** ترتیبِ نمایش در زنجیرهٔ کارت (۱ = اول) — ۲٫۱٫۳ */
  order?: number;
  /** easing اختصاصیِ همین قسمت؛ خالی = easing پروژه (ease-in-out) */
  easing?: 'smooth' | 'gentle' | 'snappy' | 'dramatic' | 'linear';
}

/** ترتیبِ داخلِ کارت‌ها؛ معکوس = آخرین قسمت اول می‌آید (۲٫۱٫۰) */
export interface StatFlow {
  order: 'forward' | 'reverse';
  /** فاصلهٔ زمانی بین شروعِ قسمت‌ها هنگامِ معکوس‌کردن (ثانیه) */
  gap: number;
}

/**
 * «هایلایتِ عنوانِ کارت» (۲٫۷٫۰).
 *
 * خواستهٔ کاربر: «هایلایت‌ها هم قابلِ استفاده باشند؛ از کدام جهت، چه رنگی، گردیِ
 * گوشه‌ها چقدر». قبلاً این نوار با رنگ و گردیِ ثابت رسم می‌شد؛ حالا هر کارت
 * می‌تواند رنگ، ضخامت، گردی، جهت و زمان‌بندیِ خودش را داشته باشد.
 */
export interface TitleHighlight {
  /** رنگِ نوار؛ خالی = رنگِ لهجهٔ صحنه */
  color: string;
  /** گردیِ گوشهٔ نوار (۸ تا ۳۰) */
  radius: number;
  /** ضخامت نسبت به ارتفاعِ متن (۰٫۶ تا ۱٫۶) */
  thickness: number;
  /** جهتِ کشیده‌شدن: از پایانِ سطر، از شروعِ سطر، یا از وسط */
  dir: 'start' | 'end' | 'center';
  /** مکث از ورودِ کارت (ثانیه) */
  delay: number;
  /** مدتِ کشیده‌شدنِ نوار (ثانیه) */
  duration: number;
}

export interface StatItem {
  label: string;
  value: string;
  hint?: string;
  icon?: GlyphName;
  /** روند این عدد نسبت به دوره‌ی قبل (فلش سبز/سرخ کنار عدد) */
  trend?: 'up' | 'down' | 'flat' | null;
  /** عدد تغییر، مثلاً «۱۲٪» یا «۲٫۴ روز» */
  delta?: string;
  /**
   * انیمیشنِ قسمت‌های همین کارت (۲٫۱٫۰). نبودنش = رفتار همهٔ نسخه‌های قبل؛
   * فقط قسمتی که کاربر تنظیم کرده ذخیره می‌شود.
   */
  parts?: Partial<Record<StatPart, StatPartFx>> | null;
  /** اندازهٔ همین کارت نسبت به بقیه (۱ = هم‌اندازه) */
  scale?: number | null;
  /** رنگِ اختصاصیِ بدنهٔ همین کارت (۲٫۱٫۳) */
  tint?: string | null;
  /** نوارِ هایلایتِ عنوانِ همین کارت (۲٫۷٫۰) */
  titleHighlight?: TitleHighlight | null;
  /** گردیِ گوشهٔ همین کارت بر حسبِ واحدِ صحنه (۸ تا ۴۰) */
  radius?: number | null;
  /** سایهٔ نرم پشتِ کارت (۲٫۱٫۳) */
  shadow?: boolean | null;
  /**
   * نحوهٔ ورود، نمایش و خروجِ همین کارت (۲٫۱٫۵).
   *
   * خواستهٔ کاربر: «برای هر کارت نحوه ورود و نمایش و خروج قابل تنظیم باشه
   * مثلا کارت‌ها با حالت جمع وارد شده، سپس کارت به صورت کشویی باز شود و داخل
   * کارت به ترتیبی که بود نمایش داده شود و برای خروج نیز معکوس همین رفتار».
   * نبودنِ هر فیلد = همان رفتار پیش‌فرضِ نسخه‌های قبل.
   */
  choreo?: {
    /** `drawer` = جمع وارد می‌شود و کشویی باز می‌شود، `open` = از اول باز */
    enter?: 'open' | 'drawer';
    /** مکثِ قبل از بازشدن، ثانیه (۰ تا ۲) */
    openDelay?: number;
    /** مدتِ بازشدن، ثانیه (۰٫۲ تا ۱٫۵) */
    openDuration?: number;
    /** `reverse` = مثل ورود (بستن، بعد رفتن)، `collapse` = فقط بستن، `fade` = محو */
    exit?: 'reverse' | 'collapse' | 'fade';
    /** مدتِ خروج، ثانیه (۰٫۳ تا ۱٫۵) */
    exitDuration?: number;
  } | null;
}

/** ---------- پشتهٔ افکت (۲٫۸٫۰) ---------- */

/** انواعِ افکتی که می‌شود به هر قسمت اضافه کرد — هر تعداد و به هر ترتیب */
export type FxKind =
  | 'fade'
  | 'blur'
  | 'zoom'
  | 'slide'
  | 'rotate'
  | 'unfold'
  | 'pop'
  | 'kenburns'
  | 'highlight';

/** جهتِ حرکت/ورود برای افکت‌های جابه‌جاشونده */
export type FxMode = 'in' | 'out';
export type FxEasing = 'linear' | 'smooth' | 'snappy' | 'dramatic' | 'gentle';

export interface FxLayer {
  id: string;
  kind: FxKind;
  /** ترتیب در پشته (۰ = اول) */
  order: number;
  /** شروع نسبت به ابتدای نمایشِ همان قسمت (ثانیه) */
  start: number;
  duration: number;
  /** شدت (۰ تا ۱) */
  amount: number;
  mode: FxMode;
  dir: KitDir;
  easing: FxEasing;
  /** رنگِ هایلایت (خالی = لهجهٔ صحنه) — فقط برای `kind: 'highlight'` */
  color?: string;
  /**
   * گردیِ گوشهٔ کادرِ هایلایت (۶ تا ۳۰ پیکسل) — فقط برای `kind: 'highlight'`.
   * ۲٫۱۱٫۰: این عدد «گردیِ گوشه» است، نه ضخامت؛ ضخامت از `height` می‌آید.
   */
  radius?: number;
  /**
   * ارتفاعِ نوارِ هایلایت نسبت به ارتفاعِ متن (۲٫۱۱٫۰).
   * ۱ = دقیقاً هم‌قدِ متن؛ ۰٫۴ تا ۲.
   */
  height?: number;
  /** شفافیتِ رنگِ نوار (۲٫۱۱٫۰): ۰٫۰۵ تا ۱ — پیش‌فرض ۰٫۲۶ */
  opacity?: number;
}

/**
 * استایلِ مستقلِ یک «قسمتِ متنی» (۲٫۱۴٫۰).
 *
 * خواستهٔ کاربر: «اگر یک متن را انتخاب کردیم سایز و رنگ و انیمیشن و غیره باشد».
 * پیش از این اندازه/رنگ/وزن در خودِ رندرر ثابت بود؛ حالا هر قسمت می‌تواند
 * استایلِ خودش را داشته باشد و بقیه دست‌نخورده بمانند.
 */
/**
 * ظاهرِ تصویر/رسانهٔ صحنه (۲٫۱۶٫۰).
 *
 * خواستهٔ کاربر: «اگر تصویر انتخاب کردیم تنظیماتِ تصویر باشد». این‌جا سه چیزِ
 * سراسریِ همان صحنه است: گردیِ گوشه، محو و تیرگی — با یک عدد برای همهٔ
 * قاب‌های همان صحنه، تا روی گالری، تصویرِ شاخص و رسانه اثر بگذارد.
 */
export interface MediaStyle {
  /** گردیِ گوشهٔ قاب (۰ تا ۴۰ پیکسل) */
  radius?: number;
  /** محوِ تصویر (۰ تا ۱۲ پیکسل) */
  blur?: number;
  /** تیرگی/سایهٔ روی تصویر (۰ تا ۰٫۷) */
  dim?: number;
}

export interface PartStyle {
  /** ضریبِ اندازه نسبت به اندازهٔ پیش‌فرضِ همان قسمت (۰٫۶ تا ۱٫۸) */
  scale?: number;
  /** رنگِ متن (خالی = رنگِ پیش‌فرضِ همان قسمت) */
  color?: string;
  /** وزنِ قلم (۴۰۰ تا ۸۰۰) — خالی = وزنِ پیش‌فرض */
  weight?: number;
}

/** مرحله‌های «کیتِ حرکت» (۲٫۷٫۰) */
export type KitEnterFx = 'fade' | 'slide' | 'rise' | 'pop' | 'zoom' | 'flip';
export type KitExitFx = 'fade' | 'slide' | 'shrink' | 'drop';
/** جهت: start/end = افقی (چپ/راست بر اساسِ جهتِ نوشتار)، up/down = عمودی */
export type KitDir = 'start' | 'end' | 'up' | 'down' | 'center';
/** بازشدن: کشوییِ عمودی (unfold) یا بزرگ‌شدن از مرکز (grow) */
export type KitRevealMode = 'off' | 'unfold' | 'grow';

export interface KitEnterStep {
  fx: KitEnterFx;
  dir: KitDir;
  /** مدتِ ورود (ثانیه) */
  duration: number;
  /** مکث پیش از شروعِ ورود (ثانیه) */
  delay: number;
}

export interface KitRevealStep {
  mode: KitRevealMode;
  duration: number;
  delay: number;
}

export interface KitExitStep {
  fx: KitExitFx;
  dir: KitDir;
  duration: number;
  delay: number;
}

export interface ItemKit {
  enter?: KitEnterStep | null;
  /** از حالتِ بسته به باز (کشویی/بزرگ‌شدن) */
  open?: KitRevealStep | null;
  /** از باز به بسته، پیش از خروج */
  close?: KitRevealStep | null;
  exit?: KitExitStep | null;
}

/* ------------------------------------------------------------------ */
/* Scene Card Director: reusable cards with scene-local direction      */
/* ------------------------------------------------------------------ */

export interface CardSceneTextRange {
  id: string;
  blockId: string;
  /** بازهٔ کاراکتری نسبت به متن اصلی بلوک، نه مختصات پیکسلی. */
  start: number;
  end: number;
  /** لنگر اختیاری برای remapping هنگام ویرایش متن. */
  anchor?: string;
}

/** منطقهٔ دستی روی تصویر؛ مختصات normalized نسبت به تصویر منبع. */
export interface CardSceneImageRegion {
  id: string;
  blockId: string;
  rect: CardRect;
}

export interface CardSceneScroll {
  from?: CardPoint;
  to: CardPoint;
  start?: number;
  duration: number;
  easing?: CardMotionEasing;
}

export interface CardSceneInstance {
  id: string;
  cardId: string;
  /** جای نمونه در مختصات normalized صحنه. */
  rect: CardRect;
  z?: number;
  /** placement کارت در صحنه؛ جدا از camera و motion محلی کارت. */
  transform?: CardTransform3D;
  visibility?: { start?: number; end?: number } | null;
  overrides?: {
    cardFrames?: { open?: Partial<CardFrame>; closed?: Partial<CardFrame> };
    blocks?: Record<string, {
      text?: string;
      rect?: Partial<CardRect>;
      color?: string;
      opacity?: number;
      feather?: number;
      transform?: CardTransform3D;
      collectionTransitions?: CardCollectionTransition[];
      /** Partial patches are merged over the reusable card, not replaced wholesale. */
      chart?: Partial<CardChartData>;
      table?: CardTableData;
      radio?: Partial<CardRadioData>;
      toggle?: Partial<CardToggleData>;
      progress?: Partial<CardProgressData>;
    }>;
  };
  textRanges?: CardSceneTextRange[];
  imageRegions?: CardSceneImageRegion[];
  motion?: {
    clock?: 'scene' | 'instance' | 'beat';
    start?: number;
    tracks?: CardMotionTrack[];
    scroll?: CardSceneScroll;
  };
}

export interface CardSceneHighlightCue {
  id: string;
  instanceId: string;
  blockId: string;
  rangeId?: string;
  regionId?: string;
  subpartId?: string;
  timing: 'afterPrevious' | 'absolute';
  /** برای timing: 'absolute'، ثانیه از آغاز صحنه (نه از آغاز بیت). */
  at?: number;
  /** مدت ظاهرشدن هایلایت. */
  reveal: number;
  /** مدت مکث روی همین مورد. */
  hold: number;
  out?: number;
  gap?: number;
  style?: {
    color?: string;
    opacity?: number;
    radius?: number;
    thickness?: number;
    style?: MarkerStyle;
  };
  camera?: 'card' | 'target' | 'none';
  focus?: 'none' | 'dim' | 'blur';
  focusScope?: 'block' | 'card' | 'scene';
}

export interface CardSceneBeat {
  id: string;
  instanceId: string;
  start: number;
  enter: number;
  hold: number;
  leave: number;
  zoom: number;
  /** چرخش دوربین روزنامه‌ای بر حسب درجه. */
  rotate?: number;
  transition?: 'out-in' | 'pan' | 'cut';
  contentClock?: 'hold' | 'scene' | 'beat';
  contentDelay?: number;
  scroll?: CardSceneScroll;
  cues?: CardSceneHighlightCue[];
}

export interface BaseScene {
  id: string;
  kind: SceneKind;
  /**
   * کارتِ ساخته‌شده در Card Builder که روی همین صحنه نمایش داده می‌شود.
   * خالی یعنی صحنهٔ معمولی؛ شناسهٔ کارت در `project.cardBuilder` نگه داشته می‌شود.
   */
  cardBuilderId?: string;
  /** نسخه‌های چندکارتی و direction timeline؛ نبودنشان رفتار legacy را حفظ می‌کند. */
  cardInstances?: CardSceneInstance[];
  cardBeats?: CardSceneBeat[];
  /** هایلایت‌های سراسری؛ برای overlap و absolute timing روی چند بیت. */
  cardCues?: CardSceneHighlightCue[];
  /** انیمیشن آماده‌ی ورود صحنه (از ۱٫۸۶٫۰). خالی = همان رفتار قبلی. */
  enter?: SceneAnim | null;
  /** انیمیشن آماده‌ی خروج صحنه. خالی = همان رفتار قبلی. */
  exit?: SceneAnim | null;
  /** شدت انیمیشن ورود/خروج (۰ تا ۱) */
  animStrength?: number | null;
  /**
   * ترتیب ظاهر شدن اجزای صحنه (از ۱٫۹۷٫۰): عنوان، رسانه، کارت‌ها و المان‌ها.
   * خالی = رفتار همه‌ی نسخه‌های قبل (همه با هم).
   */
  choreo?: ChoreoOrder | null;
  /**
   * زمان شروع هر آیتم روی صحنه (از ۱٫۹۹٫۰): آرایه‌ای هم‌اندازه‌ی آیتم‌های
   * همان صحنه؛ عدد = ثانیه از آغاز صحنه و `null` = همان چیدمان خودکار قبلی.
   * برای ساخت لایه‌های تایم‌لاین استفاده می‌شود.
   */
  itemTiming?: (number | null)[] | null;
  /**
   * مدتِ نمایشِ هر آیتم روی صحنه (از ۲٫۰٫۴۷): آرایه‌ای هم‌اندازه‌ی آیتم‌ها؛
   * عدد = چند ثانیه از شروعِ خودش روی صفحه بماند (بعد محو می‌شود)،
   * `null`/نبودن = تا پایانِ صحنه. با `itemTiming` یک «بستهٔ زمانی» کامل
   * می‌سازد: کی می‌آید، چقدر می‌ماند.
   */
  itemDuration?: (number | null)[] | null;
  /**
   * زمان‌بندیِ دستیِ بخش‌های ثابتِ صحنه (۲٫۱٫۴): عنوان، زیرعنوان و رسانه هم
   * مثلِ آیتم‌ها در تایم‌لاین ردیف دارند و می‌توان روی نوارِ زمان کشیدشان.
   * کلید = شناسهٔ لایه (`heading`/`subtitle`/`media`)، `null` در هر فیلد =
   * همان چیدمانِ خودکارِ «ترتیب اجرا».
   */
  layerTiming?: Record<string, { start?: number | null; duration?: number | null }> | null;
  /**
   * جابه‌جایی دستی هر آیتم روی صحنه، در پیکسل صحنه‌ی ۱۶۰۰×۹۰۰ (از ۱٫۹۹٫۲).
   * آرایه‌ای هم‌اندازه‌ی آیتم‌ها؛ `null` = جای خودکار.
   */
  itemOffset?: ({ x: number; y: number } | null)[] | null;
  /**
   * آیتم‌های قفل‌شده‌ی همین صحنه (از ۱٫۹۹٫۴): شماره‌ی آیتم‌هایی که با کشیدن
   * روی بوم جابه‌جا نمی‌شوند.
   */
  itemLock?: number[] | null;
  title: string;
  subtitle: string;
  narration: string;
  /**
   * نریشنِ همین صحنه خاموش است (۲٫۰٫۵۷): خواستهٔ کاربر «در تنظیماتِ نریشن صحنه
   * دکمهٔ روشن و خاموش باشد». وقتی خاموش است، متن خوانده نمی‌شود، زیرنویس
   * نمی‌آید و تخمینِ مدت هم از این متن گرفته نمی‌شود؛ متن پاک نمی‌شود تا با
   * روشن‌کردن دوباره همان‌جا باشد.
   */
  narrationOff?: boolean;
  /**
   * یادداشت گوینده برای حالت تمرین (از ۱٫۶۹٫۰). فقط روی صفحه‌ی تمرین دیده
   * می‌شود و هیچ اثری در خروجی ویدیو ندارد؛ خالی = ذخیره نمی‌شود.
   */
  notes?: string;
  /**
   * متن نهایی و دستیِ صدا (از ۱٫۷۸٫۰). اگر پر باشد، همین متن دقیقاً خوانده
   * می‌شود و پیش‌پردازش خودکار (عدد/اعراب/مکث) دیگر رویش اعمال نمی‌شود؛
   * یعنی بعد از ویرایش دستی، هیچ تنظیمی متن را دوباره عوض نمی‌کند.
   */
  speechOverride?: string | null;
  /** ثانیه */
  duration: number;
  autoDuration: boolean;
  /**
   * شدت اسکرول سینمایی محتوا در طول صحنه (۰ تا ۱).
   * ۰ = ثابت، ۱ = بیشترین جابه‌جایی آرام به بالا و کمی بزرگ‌نمایی.
   */
  scroll?: number;
  /**
   * شدت زوم کارت‌های همین صحنه (۰ تا ۱٫۵). اگر نباشد، پیش‌فرض پروژه
   * (`project.motion.cardZoom`) استفاده می‌شود؛ ۰ یعنی بدون زوم.
   */
  cardZoom?: number;
  /**
   * چیدمان دستی (از ۱٫۶۴٫۰): جابه‌جایی سرصفحه و بدنه با درگ روی پیش‌نمایش.
   * واحد: پیکسل صحنه‌ی ۱۶۰۰×۹۰۰؛ خالی = چیدمان پیش‌فرض همان نوع صحنه.
   */
  layout?: {
    heading: { x: number; y: number };
    body: { x: number; y: number };
  } | null;
  /** پک هایلایت: نشانگر رنگی پشت عبارت هایلایت‌شده */
  marker?: {
    style: MarkerStyle;
    color: string;
    opacity: number;
    radius: number;
    thickness: number;
    order: number;
  } | null;
  /**
   * دوربین روی کارت‌ها: روی هر کارت زوم می‌کند، عقب می‌آید و سراغ کارت بعدی
   * می‌رود. خالی/`null` یعنی دوربین ثابت می‌ماند (رفتار پروژه‌های قدیمی).
   */
  cardTour?: { zoom: number; hold: number } | null;
  /**
   * فوکس (نورافکن): یک ناحیه روشن می‌ماند و بقیه‌ی صحنه محو می‌شود.
   *
   * `mode` از ۱٫۹۴٫۰: «محو» تیره‌کردن بود؛ حالا «بلور» هم هست — بقیه‌ی صحنه
   * بلور می‌شود و ناحیه‌ی فوکس کاملاً شارپ می‌ماند.
   * `follow`: ناحیه‌ی فوکس ثابت است یا دنبال عنصر فعال همان صحنه می‌رود
   * (کارت شاخص، ردیف فهرست، ویجت داشبورد).
   */
  spotlight?: {
    x: number;
    y: number;
    radius: number;
    strength: number;
    mode?: 'dim' | 'blur';
    follow?: 'fixed' | 'auto';
    /** بلور کل پس‌زمینه بدون ناحیه‌ی شارپ (زیر المان‌های رویدادی) */
    full?: boolean;
  } | null;
  accent?: string;
  /** المان‌های رویدادی روی صحنه (کالاوت، حلقه، چت، تایمر، آدمک) */
  overlays?: OverlayItem[];
  /**
   * پنجره‌ی زمانیِ «کلِ نقشه» (۲٫۰٫۴۹).
   *
   * خواستهٔ کاربر: «کل نقشه و نقاط و توقف و هرچه در نقشه انجام دادیم باید
   * بعنوان یک آیتم در نظر گرفته شود و در لاین اول بتوانم با جلو و عقب بردنش
   * زمان نمایش در صحنه را تنظیم کنم». این پنجره همان ردیفِ اولِ نوار زمان است:
   * از `start` تا `start + duration` نقشه (مسیر، نشانگر، توقف‌ها) دیده می‌شود و
   * کل انیمیشنِ دوربین داخل همین بازه می‌گذرد؛ بیرونِ آن فقط پس‌زمینهٔ صحنه
   * می‌ماند. خالی = کل صحنه (رفتار پروژه‌های قدیمی).
   */
  mapWindow?: { start: number; duration: number } | null;
  /** افکت نمایش متن صحنه (سرفصل و موردها) */
  textEffect?: 'none' | 'typewriter';
  /**
   * «زومِ روزنامهٔ» چندتوقفی (۲٫۰٫۵۶): فهرستِ توقف‌ها + زمان‌بندیِ ورود/حرکت/
   * خروج + شکلِ ناحیهٔ تیز و بلورِ اطراف. خالی = بی‌زوم.
   */
  zoomFlow?: {
    stops: Array<{ x: number; y: number; zoom: number; hold: number; rotate: number }>;
    start: number;
    enter: number;
    pan: number;
    leave: number;
    shape: 'ellipse' | 'rect' | 'circle';
    focus: { w: number; h: number };
    frame?: boolean;
    blur: number;
    veil: number;
    /** نقطهٔ بازگشتِ زوم اوت (۲٫۰٫۵۹) */
    exit?: { x: number; y: number; zoom: number };
    /** منحنیِ حرکت: نرم/خطی/… */
    ease?: 'inout' | 'linear' | 'out' | 'in';
    /** هایلایتِ زمان‌بندی‌شده در دلِ حرکتِ دوربین */
    highlight?: { phrase: string; at: number; duration: number } | null;
  } | null;
  /** «زومِ روزنامه» تک‌توقفیِ نسخه‌های قبل (۲٫۰٫۵۴) — سازگاری */
  punch?: {
    x: number;
    y: number;
    zoom: number;
    start: number;
    enter: number;
    hold: number;
    leave: number;
    veil: number;
    blur?: number;
  } | null;
  /** عبارتی که هم‌زمان با گزارش هایلایت می‌شود */
  highlightPhrase?: string;
  /** رنگ هایلایت (خالی = رنگ لهجه‌ی صحنه) */
  highlightColor?: string;
  /**
   * پک تایپوگرافی ریتمیک (از ۱٫۵۸٫۰): ورود کلمه‌به‌کلمه یا خط‌به‌خط، کشش فنر و
   * خط زیر عنوان. خالی/`null` یعنی عنوان مثل قبل یک‌جا و ثابت رسم می‌شود.
   */
  typeStyle?: {
    reveal: 'none' | 'words' | 'lines';
    spring: number;
    stagger: number;
    guide: 'none' | 'underline';
  } | null;
  /**
   * افکتِ ورود/خروجِ هر آیتم، هم‌تراز با `itemTiming`/`itemDuration`
   * (۲٫۰٫۵۳). خالی/`null` یعنی همان رفتارِ خودکارِ قبلی.
   */
  /**
   * «کیتِ حرکتِ» هر آیتم (۲٫۷٫۰).
   *
   * خواستهٔ کاربر: «یک toolkit برای هر بخش… ورود، بازشدن، بسته‌شدن، خروج و
   * ترتیب». این رکورد همان چهار مرحله را برای هر آیتمِ صحنه نگه می‌دارد؛
   * نبودنش = همان رفتارِ نسخه‌های قبل. رندرر و پنل هر دو از `lib/animKit.ts`
   * می‌خوانند تا عددِ تنظیمات و عددِ اجرا یکی باشد.
   */
  itemKit?: (ItemKit | null)[] | null;
  /**
   * پشتهٔ افکت (۲٫۸٫۰): برای هر «قسمت» هر تعداد افکت با ترتیبِ دلخواه.
   * کلیدها: `scene` (کلِ صحنه)، `item:0`، `item:1`، … (کارت/ردیف/ستون)،
   * `heading`/`subtitle` (متنِ سرصفحه)، `item:0:title` (متنِ عنوانِ همان آیتم)
   * و `overlay:<id>` (المانِ رویدادی) — بخشِ متنی از ۲٫۱۱٫۰.
   */
  fx?: Record<string, FxLayer[]> | null;
  /** استایلِ هر قسمتِ متنی؛ کلیدها همان کلیدهای `fx` هستند (۲٫۱۴٫۰) */
  partStyle?: Record<string, PartStyle> | null;
  /** ظاهرِ تصویر/رسانهٔ همین صحنه (۲٫۱۶٫۰) */
  mediaStyle?: MediaStyle | null;
  itemAnim?: (OverlayAnim | null)[] | null;
  itemExit?: (OverlayExit | null)[] | null;
  /**
   * بزرگیِ هر آیتم روی صحنه (۲٫۱٫۳): دستگیره‌های کادرِ انتخاب با کشیدن، همین
   * عدد را عوض می‌کنند. خالی/`null` = اندازهٔ عادی.
   */
  itemScale?: (number | null)[] | null;
  /** چرخش درجه‌ای هر آیتم روی بوم؛ خالی یعنی زاویهٔ صفر */
  itemRotation?: (number | null)[] | null;
  /** فاصله‌ی زمانی ظاهر شدن موردهای فهرست/شاخص‌ها (ثانیه) */
  itemStagger?: number;
  /** انتظار پیش از ظاهر شدن نخستین مورد (ثانیه) */
  itemStart?: number;
}

export interface TitleScene extends BaseScene {
  kind: 'title';
  kicker: string;
}

export interface MapScene extends BaseScene {
  kind: 'map';
  map: MapSceneData;
}

/** داده‌ی جدول صحنه (از ۱٫۷۱٫۰) */
export interface TableData {
  /** سرستون‌ها؛ حداقل ۲ و حداکثر ۶ */
  columns: string[];
  /** ردیف‌ها؛ هر ردیف هم‌اندازه‌ی ستون‌ها */
  rows: string[][];
  /** یادداشت زیر جدول (منبع، واحد…) */
  caption?: string;
  /** شماره‌ی ردیفی که برجسته شود (۰-پایه) */
  emphasizeRow?: number | null;
  /** ردیف‌های یک‌درمیان رنگی */
  zebra?: boolean;
}

export interface TableScene extends BaseScene {
  kind: 'table';
  table: TableData;
}

/** صحنه‌ی روزنامه با دوربین سینمایی (از ۱٫۷۳٫۰) */
export interface NewspaperScene extends BaseScene {
  kind: 'newspaper';
  newspaper: NewspaperData;
}

/** صحنه‌ی کلیپ با رونویس و هایلایت هم‌زمان (از ۱٫۷۵٫۰) */
export interface ClipScene extends BaseScene {
  kind: 'clip';
  clip: ClipData;
}

/** صحنه‌ی سه‌بعدی آیتم‌ها (از ۱٫۷۶٫۰) */
export interface SpatialScene extends BaseScene {
  kind: 'spatial';
  spatial: SpatialData;
}

/** چارت سازمانی / فلوچارت (از ۱٫۸۱٫۰) */
export interface OrgScene extends BaseScene {
  kind: 'org';
  org: OrgSceneData;
}

export interface BulletsScene extends BaseScene {
  kind: 'bullets';
  /** متنِ موردها؛ شکل legacy پروژه‌های قدیمی حفظ می‌شود. */
  bullets: string[];
  /** شناسهٔ پایدارِ هر مورد، هم‌اندازهٔ `bullets`. نبودن = IDهای deterministic fallback. */
  bulletIds?: string[];
  /** تاریخچهٔ افزودن/حذف برای ورود/خروج و scrub به عقب. */
  bulletTransitions?: BulletCollectionTransition[];
}

export interface StatsScene extends BaseScene {
  kind: 'stats';
  stats: StatItem[];
  /** ترتیبِ نمایشِ قسمت‌های کارت‌ها (۲٫۱٫۰)؛ خالی = همان رفتار قبلی */
  statFlow?: StatFlow | null;
}

export interface FocusScene extends BaseScene {
  kind: 'focus';
  focus: FocusSceneData;
}

export interface HighlightScene extends BaseScene {
  kind: 'highlight';
  highlight: HighlightSceneData;
}

export interface GalleryScene extends BaseScene {
  kind: 'gallery';
  gallery: GallerySceneData;
}

export interface ChartScene extends BaseScene {
  kind: 'chart';
  chart: ChartSceneData;
}

export interface QuoteScene extends BaseScene {
  kind: 'quote';
  quote: string;
  author: string;
}

/** لاین‌گرافی: مسیر رسم‌شده‌ای که پیش چشم بیننده کامل می‌شود (از ۱٫۶۱٫۰) */
export interface TrailScene extends BaseScene {
  kind: 'trail';
  trail: {
    mode: 'smooth' | 'elbow' | 'free' | 'arc';
    points: Array<{ x: number; y: number }>;
    width: number;
    color: string | null;
    glow: boolean;
    speed: number;
    tip: boolean;
    beats: number;
    voiceSync: boolean;
    labels: string[];
    images: string[];
  };
}

/** کارت گزارش تصویری: بازه‌ی زمانی شمسی، کارهای انجام‌شده و باقی‌مانده (از ۱٫۶۲٫۰) */
export interface ReportScene extends BaseScene {
  kind: 'report';
  report: {
    mode: 'range' | 'done' | 'todo' | 'gantt';
    start: { y: number; m: number; d: number };
    end: { y: number; m: number; d: number };
    items: Array<{ text: string; done: boolean; owner: string }>;
    showPercent: boolean;
  };
}

/** کارت شبکه‌ی اجتماعی: پست، استوری یا کارت نقل‌قول (از ۱٫۶۰٫۰) */
export interface SocialScene extends BaseScene {
  kind: 'social';
  social: {
    layout: 'post' | 'story' | 'card';
    platform: 'instagram' | 'x' | 'linkedin' | 'telegram';
    author: string;
    handle: string;
    avatarId: string | null;
    imageId: string | null;
    caption: string;
    hashtags: string[];
    likes: string;
    comments: string;
    shares: string;
    verified: boolean;
  };
}

export type Scene =
  | TitleScene
  | MapScene
  | FocusScene
  | HighlightScene
  | GalleryScene
  | ChartScene
  | BulletsScene
  | StatsScene
  | QuoteScene
  | SocialScene
  | TrailScene
  | ReportScene
  | TableScene
  | NewspaperScene
  | ClipScene
  | SpatialScene
  | OrgScene
  | BoardScene;

/** انواع ویجت داشبورد (از ۱٫۹۴٫۰) */
export type WidgetKind = 'bars' | 'progress' | 'kpi' | 'donut' | 'line' | 'gauge';

export interface WidgetPoint {
  label: string;
  value: number;
}

/**
 * یک ویجت روی تخته‌ی داشبورد: کارت کوچکی که جدای از بقیه انیمیشن دارد و
 * می‌تواند فوکس (بلور بقیه) بگیرد.
 */
export interface Widget {
  id: string;
  kind: WidgetKind;
  title: string;
  /** عدد/متن بزرگ کارت (مثلاً ۸۹٪ یا ۶۳۱ دلار) */
  value: string;
  /** درصد برای نوار/دونات/گیج (۰ تا ۱۰۰) */
  percent?: number;
  /** توضیح کوچک زیر عدد یا روند («+۲۴٪») */
  note?: string;
  /** روند: بالا/پایین (برای رنگ برچسب) */
  trend?: 'up' | 'down' | null;
  /** سری نمودار میله‌ای/خطی */
  series?: WidgetPoint[];
  /** ردیف‌های نوار پیشرفت */
  bars?: WidgetPoint[];
}

/** انواع المان رویدادی که روی هر صحنه‌ای می‌نشیند (از ۱٫۹۵٫۰) */
export type OverlayKind =
  | 'callout'
  | 'rings'
  | 'chart'
  | 'chat'
  | 'timer'
  | 'people';

export interface OverlayRow {
  label: string;
  value?: string;
  /** درصد برای ردیف حلقه/آدمک */
  percent?: number;
  /** طرف گفتگو (برای حباب‌های چت) */
  side?: 'me' | 'them';
}

/**
 * یک المان رویدادی روی صحنه: کالاوت با خط راهنما، حلقه‌های درصد، حباب‌های
 * گفتگو، تایمر/کرنومتر یا ردیف آدمک‌های آماری. روی پس‌زمینه‌ی هر صحنه‌ای
 * می‌نشیند، انیمیشن ورود خودش را دارد و پیش از فوکس (بلور) رسم نمی‌شود تا
 * همیشه تیز بماند.
 */
export interface OverlayItem {
  id: string;
  kind: OverlayKind;
  title: string;
  body?: string;
  /** برچسب کوچک/قیمت (مثلاً «۹۹ دلار») */
  value?: string;
  percent?: number;
  /** لنگر المان در صحنه (۰ تا ۱) */
  x?: number;
  y?: number;
  /** جهت جعبه نسبت به لنگر (کالاوت) */
  side?: 'start' | 'end' | 'top' | 'bottom';
  /** بزرگ‌نمایی المان */
  scale?: number;
  /** چرخش المان (درجه) — ۲٫۰٫۴۹ */
  rotate?: number;
  /** شفافیت نهایی المان (۰ تا ۱) — ۲٫۰٫۴۹ */
  opacity?: number;
  /** افکت ورود المان (خالی = همان رفتار نوعِ المان) — ۲٫۰٫۴۹ */
  anim?: OverlayAnim;
  /** افکت خروج المان از صحنه (خالی = محو) — ۲٫۰٫۵۲ */
  animOut?: OverlayExit;
  /**
   * زمانِ ورود روی محورِ همین صحنه (ثانیه) — ۲٫۰٫۴۹.
   * `null`/نبودن = همان چیدمانِ خودکارِ قبلی (تأخیرِ ترتیب اجرا + فاصله).
   */
  start?: number | null;
  /** مدتِ نمایش (ثانیه)؛ `null`/نبودن = تا پایانِ صحنه — ۲٫۰٫۴۹ */
  duration?: number | null;
  rows?: OverlayRow[];
}

/** افکت ورود المان‌های رویدادی (۲٫۰٫۵۲: سه افکت تازه اضافه شد) */
export type OverlayAnim = 'fade' | 'slide' | 'rise' | 'pop' | 'zoom' | 'flip';

/** افکت خروج المان از صحنه — ۲٫۰٫۵۲ */
export type OverlayExit = 'fade' | 'slide' | 'shrink' | 'drop';

export interface BoardScene extends BaseScene {
  kind: 'board';
  /** ویجت‌های داشبورد به ترتیب نمایش (راست به چپ) */
  elements: Widget[];
}

export type TtsEngine = 'browser' | 'local' | 'server';

export interface NarrationSettings {
  enabled: boolean;
  /** منبع صدا: گفتار مرورگر، مدل عصبی درون مرورگر، یا سرور محلی Chatterbox */
  engine: TtsEngine;
  /** آدرس سرور محلی گفتار (پیش‌فرض http://127.0.0.1:8765) */
  serverUrl: string;
  /** شناسه‌ی نمونه‌صدای سرور (نام فایل WAV) */
  serverVoice: string | null;
  /** شدت احساس کلام (Chatterbox) */
  exaggeration: number;
  /** خلاقیت/دمای مدل (Chatterbox) */
  temperature: number;
  voiceURI: string | null;
  rate: number;
  pitch: number;
  volume: number;
  captions: boolean;
  /** هایلایت کلمه‌ی در حال خوانده‌شدن داخل زیرنویس (پیش‌فرض روشن) */
  captionHighlight?: boolean;
  /** اعراب‌گذاری خودکار متن پیش از ساخت صدا (پیش‌فرض روشن) */
  diacritize?: boolean;
  /**
   * پیش‌پردازش خودکار صدا پیش از پخش (از ۱٫۹۲٫۰): صداهای همه‌ی صحنه‌ها در
   * پس‌زمینه ساخته می‌شوند تا پخش بدون توقف و هم‌گام شروع شود.
   */
  prewarm?: boolean;
  /**
   * هم‌گام‌سازی مدت صحنه‌ها با صدای واقعی (از ۱٫۹۲٫۰): صحنه‌هایی که «مدت
   * خودکار» دارند روی طول صدای ساخته‌شده تنظیم می‌شوند تا جمله بریده نشود.
   */
  autoSync?: boolean;
  /** واژگان سفارشی: نگاشت واژه → شکل اعراب‌دار (برای اصلاح تلفظ) */
  diacriticLexicon?: Record<string, string>;
  /** آماده‌سازی کامل گفتار (اعداد/تاریخ/واحد + لحن + مکث) — پیش‌فرض روشن */
  speechPrep?: boolean;
  /** لحن خواندن: طبیعی / گفتاری / رسمی */
  tone?: 'natural' | 'spoken' | 'formal';
  /** مکث‌گذاری هوشمند در جمله‌های بلند */
  smartPauses?: boolean;
  /**
   * سکونِ صریح روی واژه‌های بی‌اضافه (۲٫۱٫۱۳): جلوی واکهٔ میانجیِ موتورِ
   * گفتار را می‌گیرد («تحویل است» ← «تحویلْ اَست»). پیش‌فرض روشن.
   */
  sukun?: boolean;
  /**
   * روانیِ صدا (۲٫۱٫۲۷).
   *
   * کاربر گفت: «مدل درون‌مرورگر آماده است ولی صدا رباتیک است». مدلِ کوچکِ
   * درون‌مرورگر با اعرابِ کامل و مکث‌های پیاپی، «هجاشده» و رباتیک شنیده
   * می‌شود. حالتِ «روان» اعرابِ خودکار، سکون و مکث‌های اضافه را کنار
   * می‌گذارد (اصلاح‌های تأییدشدهٔ واژگان سرِ جایشان می‌مانند) تا جمله طبیعی
   * جریان پیدا کند.
   *
   *   'precise' — پیش‌فرض: اعراب کامل، سکون، مکثِ هوشمند.
   *   'smooth'  — روان: بدونِ اعرابِ خودکار، بدونِ سکون، بدونِ مکثِ اضافه.
   */
  prosody?: 'precise' | 'smooth';
  /** کسره‌ی اضافه (اِ) پیش از واژه‌ی بعد — اگر صداگذار «ه» می‌خوانَد خاموش کنید */
  ezafe?: boolean;
  /** شیوه‌ی کسره‌ی اضافه: هوشمند / فقط طبق واژگان / غیرفعال */
  ezafeMode?: 'smart' | 'lexicon' | 'off';
  /** حالت خواندن (لحن، سرعت، مکث) */
  readingMode?: 'anchor' | 'conversation' | 'audiobook' | 'navigation' | 'teaching';
  /** کاربر لحن را دستی انتخاب کرده؟ (وگرنه لحن از حالت خواندن می‌آید) */
  toneTouched?: boolean;
  /** سبک تأکید */
  emphasis?: 'normal' | 'strong' | 'soft';
  /** کاربر خودش اعراب/اضافه را تنظیم کرده؟ (برای پیش‌فرض‌های وابسته به موتور) */
  diacriticsTouched?: boolean;
}

/**
 * شناسه‌ی پوسته‌های رنگی. فهرست کامل و رنگ‌ها در `src/lib/themes.ts` است؛
 * این‌جا فقط نام‌ها آمده تا لایه‌ی داده به موتور رندر وابسته نشود.
 */
export type ThemeId =
  | 'midnight'
  | 'graphite'
  | 'abyss'
  | 'plum'
  | 'forest'
  | 'wine'
  | 'sand'
  | 'office'
  | 'paper'
  | 'mist'
  | 'mint'
  | 'lilac'
  | 'peach'
  | 'sky'
  | 'rose'
  | 'navy'
  | 'champagne'
  | 'emerald'
  | 'nebula'
  | 'carbon'
  | 'linen'
  | 'arctic'
  | 'seafoam'
  | 'copper';

/** نشانگر روی نوار زمان (از ۱٫۸۴٫۰) */
export interface Marker {
  id: string;
  /** ثانیه روی خط زمان کل */
  time: number;
  label: string;
}

/**
 * یک الگوی چیدمان (از ۱٫۹۹٫۵، نام‌دار از ۱٫۹۹٫۶، داخل فایل پروژه از ۱٫۹۹٫۷).
 *
 * `offsets` همان `Scene.itemOffset` است: برای هر آیتم صحنه یک جابه‌جایی دستی
 * یا `null`. الگو فقط روی صحنه‌ی هم‌نوع اعمال می‌شود و به تعداد آیتم‌های همان
 * صحنه بریده می‌شود.
 */
export interface LayoutPreset {
  id: string;
  /** نامی که کاربر داده (خالی = «الگو ۱»، «الگو ۲»، …) */
  name: string;
  kind: SceneKind;
  offsets: ({ x: number; y: number } | null)[];
  savedAt: number;
  /**
   * چیدمان آماده‌ی داخلی (از ۱٫۹۹٫۱۰): در فایل پروژه ذخیره نمی‌شود و فقط
   * برای انتخاب/پیش‌نمایش نشان داده می‌شود.
   */
  builtin?: boolean;
}

export interface Project {
  version: 2;
  title: string;
  subtitle: string;
  brand: string;
  accent: string;
  theme: ThemeId;
  showProgress: boolean;
  watermark: boolean;
  scenes: Scene[];
  narration: NarrationSettings;
  /**
   * شبکه‌ی ضرب و هم‌ترازی صحنه‌ها با موسیقی. خالی = خاموش (رفتار قبلی).
   */
  beats?: BeatSettings;
  /**
   * نشانگرهای نوار زمان (از ۱٫۸۴٫۰). خالی = بدون نشانگر.
   */
  markers?: Marker[];
  /**
   * زیرنویس رنگی و ایموجی. خالی = زیرنویس ساده‌ی همه‌ی نسخه‌های قبل.
   */
  caption?: CaptionStyle;
  /**
   * الگوهای چیدمان (از ۱٫۹۹٫۷). با پروژه ذخیره می‌شوند تا با فایل آن جابه‌جا
   * شوند؛ خالی = همان رفتار قبل (بدون الگو).
   */
  layoutPresets?: LayoutPreset[];
  /**
   * الگوی پیش‌فرض هر نوع صحنه (از ۱٫۹۹٫۱۴): شناسه‌ی الگویی که صحنه‌های تازه
   * همان نوع خودکار با آن آرایش ساخته می‌شوند. خالی = بدون پیش‌فرض.
   */
  layoutDefaults?: Partial<Record<SceneKind, string>>;
  /** کتابخانه‌ی تصاویر پروژه (آلبوم و هایلایت) */
  media: MediaItem[];
  /**
   * نسبت تصویر خروجی. خالی = ۱۶:۹ (رفتار همه‌ی نسخه‌های قبلی).
   * در پیش‌نمایش هم همان قاب نشان داده می‌شود.
   */
  aspect?: AspectId;
  /** کارت‌ها، بلوک‌ها و ترک‌های قابلِ reuse در Card Builder. */
  cardBuilder?: CardBuilderData;
  /** قالب‌های ذخیره‌شده؛ شامل recipeهای موشنِ همان کارت. */
  cardTemplates?: CardTemplate[];
  /**
   * حس حرکت و گوشه‌های گرد کل ارائه.
   * خالی = پیش‌فرض («نرم» و گوشه‌های معمول)؛ پروژه‌های قدیمی هم بدون آن کار می‌کنند.
   */
  motion?: {
    easing: 'smooth' | 'gentle' | 'snappy' | 'dramatic' | 'linear';
    /** ضریب گوشه‌ها: ۰ تیز، ۱ پیش‌فرض، ۲ خیلی گرد */
    radius: number;
    /** شدت زوم کارت‌ها: ۰ خاموش (پیش‌فرض)، ۱٫۵ بیشترین */
    cardZoom?: number;
  };
}

export interface City {
  id: string;
  name: string;
  province: string;
  lat: number;
  lon: number;
  /** ۱ = شهر بزرگ (برچسب در زوم کم‌تر) */
  tier?: 1 | 2;
}

export interface SceneSpan {
  scene: Scene;
  index: number;
  start: number;
  end: number;
  duration: number;
}
