import { locatePhrase } from './renderer';
import { buildPalette, contrastRatio } from './themes';
import { estimateSpeechSeconds, toFa } from './timeline';
import { captionHasKeyword, normalizeCaptionStyle } from './caption';
import { autoTempo, barSeconds, beatPhaseForStarts, effectiveBpm, normalizeBeats } from './beats';
import { formatJDate, rangeDays } from './report';
import { spatialTiming } from './spatial';
import { audioTrackDirty, audioWindow, normalizeAudioTrack } from './clip';
import type { MapScene, Project, Scene, SceneSpan } from '../types';

/**
 * بررسی کیفیت پروژه پیش از خروجی.
 *
 * کار این فایل «داوری سلیقه» نیست؛ فقط چیزهایی را می‌گوید که در فایل خروجی
 * واقعاً مشکل می‌سازند: متنِ نریشنی که در زمان صحنه جا نمی‌شود، تصویری که در
 * کتابخانه نیست، عبارت هایلایتی که در متن پیدا نمی‌شود، کارتی که با این متن
 * از کادر بیرون می‌زند و رنگ لهجه‌ای که روی زمینه خوانا نیست.
 * همه‌ی قواعد قطعی و بدون شبکه‌اند تا نتیجه پایدار و قابل آزمون باشد.
 */
export type QualityLevel = 'error' | 'warn' | 'info';

export interface QualityIssue {
  id: string;
  level: QualityLevel;
  /** شماره‌ی صحنه (۰-پایه) یا null برای مشکل سطح پروژه */
  sceneIndex: number | null;
  sceneTitle: string;
  title: string;
  detail: string;
}

export interface QualityReport {
  issues: QualityIssue[];
  errors: number;
  warnings: number;
  notes: number;
  /** نمره‌ی کلی از ۱۰۰ (خطا و هشدار نمره را کم می‌کند) */
  score: number;
  /** جمع مدت ارائه (ثانیه) */
  totalSeconds: number;
}

const LIMITS = {
  bullets: 6,
  stats: 4,
  chartItems: 8,
  callouts: 3,
  calloutChars: 240,
  subtitleChars: 140,
  longProjectSeconds: 15 * 60,
  minContrast: 2.2,
  shortSpeechRatio: 0.8,
  longSpeechRatio: 2.4,
  /** خطای مجاز تمپوی خودکار روی میزان‌ها (نسبت) */
  tempoError: 0.04,
  /** این نسبت از صحنه‌ها بیرون خط میزان = فاز شبکه جور نیست */
  offGridShare: 0.5,
  /** تلورانس «روی خط میزان» به نسبت یک میزان */
  offGridTolerance: 0.25,
  /** ضریب تخمین عرض هر حرف نسبت به اندازه‌ی قلم (برای ظرفیت زیرنویس) */
  captionCharWidth: 0.55,
  tableRows: 8,
  tableColumns: 4,
  tableCellChars: 34,
  rateMin: 0.8,
  rateMax: 1.4,
};

/** همه‌ی متن‌هایی که عبارت هایلایت می‌تواند در آن‌ها باشد */
export function sceneTexts(scene: Scene): string[] {
  const list: string[] = [scene.title, scene.subtitle];
  switch (scene.kind) {
    case 'bullets':
      list.push(...scene.bullets);
      break;
    case 'quote':
      list.push(scene.quote);
      break;
    case 'social':
      list.push(scene.social.caption, ...(scene.social.hashtags ?? []));
      break;
    case 'trail':
      list.push(...(scene.trail.labels ?? []));
      break;
    case 'report':
      list.push(...(scene.report.items ?? []).map((item) => item.text));
      break;
    case 'table':
      list.push(...scene.table.columns, ...scene.table.rows.flat());
      break;
    case 'clip':
      list.push(...scene.clip.cues.map((cue) => cue.text));
      break;
    case 'spatial':
      list.push(...scene.spatial.items.map((item) => `${item.title} ${item.value ?? ''} ${item.note ?? ''}`));
      break;
    case 'org':
      list.push(...scene.org.nodes.map((node) => `${node.title} ${node.detail}`));
      break;
    case 'newspaper':
      list.push(scene.newspaper.lead, ...scene.newspaper.chart.map((point) => point.label));
      list.push(...scene.newspaper.table.columns, ...scene.newspaper.table.rows.flat());
      break;
    case 'stats':
      list.push(...scene.stats.map((item) => item.label));
      break;
    case 'chart':
      list.push(...scene.chart.items.map((item) => item.label));
      break;
    case 'map':
      list.push(...(scene.map.callouts ?? []).flatMap((callout) => [callout.title ?? '', callout.text ?? '']));
      break;
    default:
      break;
  }
  return list.map((value) => value.trim()).filter(Boolean);
}

export function sceneDurationIssue(
  scene: Scene,
  narrationEnabled: boolean,
): 'short' | 'long' | null {
  // نریشنِ خاموشِ صحنه (۲٫۰٫۵۷) مثلِ صحنهٔ بی‌نریشن حساب می‌شود
  if (!narrationEnabled || scene.narrationOff) return null;
  const text = scene.narration.trim();
  if (!text) return null;
  const speech = estimateSpeechSeconds(text, 1);
  if (speech <= 0) return null;
  if (scene.duration < speech * LIMITS.shortSpeechRatio) return 'short';
  if (scene.duration > speech * LIMITS.longSpeechRatio) return 'long';
  return null;
}

/**
 * ظرفیت تقریبی نوار زیرنویس در هر قاب (حرف). اندازه‌ها همان مقادیر رسم
 * زیرنویس در رندرر هستند؛ برای هر قاب: عرض نوار ÷ (اندازه‌ی قلم × ضریب حرف)
 * × تعداد خط. با این تخمین، جمله‌ای که واقعاً بریده می‌شود گزارش می‌شود و
 * جمله‌های معمولی گزارش نمی‌شوند.
 */
const CAPTION_BOX = {
  wide: { width: 1160, size: 21, lines: 2 },
  vertical: { width: 1400, size: 40, lines: 4 },
  square: { width: 1300, size: 30, lines: 3 },
} as const;

export function captionCapacity(aspect: string | undefined): number {
  const box = CAPTION_BOX[aspect === 'vertical' ? 'vertical' : aspect === 'square' ? 'square' : 'wide'];
  return Math.round((box.width / (box.size * LIMITS.captionCharWidth)) * box.lines);
}

/** طول بلندترین جمله‌ی نریشن (همان تقسیم رندرر) */
export function longestSentence(text: string): number {
  return String(text ?? '')
    .split(/(?<=[.!؟?])\s+|\n+/)
    .map((part) => part.trim().length)
    .reduce((max, value) => Math.max(max, value), 0);
}

const hasPhrase = (texts: string[], phrase: string): boolean =>
  texts.some((text) => Boolean(locatePhrase(text, phrase)));

export function auditProject(project: Project, spans: SceneSpan[]): QualityReport {
  const issues: QualityIssue[] = [];
  const push = (
    level: QualityLevel,
    id: string,
    sceneIndex: number | null,
    sceneTitle: string,
    title: string,
    detail: string,
  ) => issues.push({ level, id, sceneIndex, sceneTitle, title, detail });

  const narrationEnabled = Boolean(project.narration.enabled);
  // زیرنویس مستقل از نریشن رسم می‌شود؛ فقط کلید narration.captions مهم است
  const captionsOn = Boolean(project.narration.captions);
  // پروژه‌های قدیمی ممکن است کتابخانه‌ی تصویر نداشته باشند؛ بررسی نباید بترکد
  const library = new Set((project.media ?? []).map((item) => item.id));
  const totalSeconds = spans.length ? spans[spans.length - 1].end : 0;

  if (!project.scenes.length) {
    push('error', 'no-scenes', null, '', 'ارائه خالی است', 'دست‌کم یک صحنه اضافه کنید تا خروجی معنا داشته باشد.');
  }

  const titles = new Map<string, number>();

  project.scenes.forEach((scene, index) => {
    const names = scene.title.trim();
    const where = names || `صحنه‌ی ${index + 1}`;
    const texts = sceneTexts(scene);

    if (!names) {
      push('warn', `title-empty-${index}`, index, where, 'صحنه عنوان ندارد', 'در فهرست صحنه‌ها و در سرصفحه‌ی خروجی جای عنوان خالی می‌ماند.');
    } else {
      const seen = titles.get(names) ?? 0;
      titles.set(names, seen + 1);
      if (seen === 1) {
        push('info', `title-duplicate-${index}`, index, where, 'عنوان تکراری', `عنوان «${names}» در بیش از یک صحنه آمده؛ اگر عمدی نیست، متمایزش کنید.`);
      }
    }

    if (narrationEnabled && !scene.narrationOff && !scene.narration.trim()) {
      push('warn', `narration-empty-${index}`, index, where, 'نریشن ندارد', 'نریشن روشن است ولی متن این صحنه خالی است؛ در خروجی این صحنه بی‌صدا می‌ماند.');
    }

    // زیرنویس روی متن نریشن سوار است؛ اگر نریشن خاموش باشد و متن هم نباشد،
    // این صحنه در خروجی بدون زیرنویس می‌ماند.
    if (captionsOn && !scene.narration.trim() && !narrationEnabled) {
      push(
        'warn',
        `caption-empty-${index}`,
        index,
        where,
        'زیرنویس این صحنه خالی است',
        'زیرنویس روشن است ولی این صحنه متن ندارد؛ در خروجی نوار زیرنویس نمی‌آید.',
      );
    } else if (captionsOn && scene.narration.trim()) {
      const longest = longestSentence(scene.narration);
      const capacity = captionCapacity(project.aspect);
      if (longest > capacity) {
        push(
          'info',
          `caption-long-${index}`,
          index,
          where,
          'جمله‌ی زیرنویس بلند است',
          `بلندترین جمله ${toFa(longest)} حرف دارد و نوار زیرنویس این قاب حدود ${toFa(capacity)} حرف جا می‌دهد؛ آخر جمله کوتاه می‌شود. جمله را به دو جمله بشکنید.`,
        );
      }
    }

    const durationIssue = sceneDurationIssue(scene, narrationEnabled);
    if (durationIssue === 'short') {
      const speech = estimateSpeechSeconds(scene.narration.trim(), 1);
      push(
        'warn',
        `narration-short-${index}`,
        index,
        where,
        'زمان صحنه از نریشن کمتر است',
        `نریشن حدود ${toFa(Math.round(speech))} ثانیه خواندن دارد ولی صحنه ${toFa(Math.round(scene.duration))} ثانیه است؛ ممکن است جمله وسط بریده شود.`,
      );
    } else if (durationIssue === 'long') {
      const speech = estimateSpeechSeconds(scene.narration.trim(), 1);
      push(
        'info',
        `narration-long-${index}`,
        index,
        where,
        'سکوت طولانی',
        `صحنه ${toFa(Math.round(scene.duration))} ثانیه است ولی نریشن حدود ${toFa(Math.round(speech))} ثانیه؛ آخر صحنه سکوت می‌ماند.`,
      );
    }

    const phrase = (scene.highlightPhrase ?? '').trim();
    if (phrase && !hasPhrase(texts, phrase)) {
      push(
        'warn',
        `highlight-missing-${index}`,
        index,
        where,
        'عبارت هایلایت پیدا نشد',
        `«${phrase}» در متن این صحنه نیست؛ هایلایت رنگ نمی‌گیرد.`,
      );
    }

    if (scene.subtitle.trim().length > LIMITS.subtitleChars) {
      push('info', `subtitle-long-${index}`, index, where, 'زیرعنوان بلند است', 'زیرعنوان طولانی در خروجی به دو خط می‌شکند و ممکن است روی سرصفحه بیفتد.');
    }

    switch (scene.kind) {
      case 'bullets': {
        const count = scene.bullets.filter((item) => item.trim()).length;
        if (!count) {
          push('warn', `bullets-empty-${index}`, index, where, 'فهرست خالی است', 'هیچ موردی برای نمایش نیست.');
        } else if (count > LIMITS.bullets) {
          push('warn', `bullets-many-${index}`, index, where, 'فهرست شلوغ است', `${toFa(count)} مورد دارید؛ بیش از ${toFa(LIMITS.bullets)} مورد در کادر جا نمی‌شود و بریده می‌شود.`);
        }
        scene.bullets.forEach((item, itemIndex) => {
          if (item.trim().length > 120) {
            push('info', `bullet-long-${index}-${itemIndex}`, index, where, 'مورد فهرست بلند است', `مورد ${toFa(itemIndex + 1)} بیش از ${toFa(120)} حرف دارد و به دو خط می‌شکند.`);
          }
        });
        break;
      }
      case 'stats': {
        const count = scene.stats.length;
        if (!count) push('warn', `stats-empty-${index}`, index, where, 'شاخصی ندارد', 'کارت‌های شاخص خالی‌اند.');
        else if (count > LIMITS.stats) {
          push('warn', `stats-many-${index}`, index, where, 'شاخص‌ها زیادند', `${toFa(count)} شاخص دارید؛ چیدمان برای ${toFa(LIMITS.stats)} عدد بهینه است.`);
        }
        break;
      }
      case 'chart': {
        const count = scene.chart.items.length;
        if (!count) push('warn', `chart-empty-${index}`, index, where, 'نمودار داده ندارد', 'برای نمودار دست‌کم یک داده لازم است.');
        else if (count > LIMITS.chartItems) {
          push('info', `chart-many-${index}`, index, where, 'نمودار پرتر از حد', `${toFa(count)} داده در نمودار؛ برچسب‌ها در خروجی ریز و روی‌هم می‌شوند.`);
        }
        break;
      }
      case 'table': {
        const rows = scene.table.rows.length;
        const columns = scene.table.columns.length;
        if (!rows) {
          push('warn', `table-empty-${index}`, index, where, 'جدول ردیف ندارد', 'بدون ردیف، کارت جدول فقط سرستون را نشان می‌دهد.');
        } else if (rows > LIMITS.tableRows) {
          push(
            'info',
            `table-many-rows-${index}`,
            index,
            where,
            'ردیف‌های جدول زیادند',
            `${toFa(rows)} ردیف دارید؛ کارت ${toFa(LIMITS.tableRows)} ردیف نشان می‌دهد و بقیه را می‌شمرد.`,
          );
        }
        if (columns > LIMITS.tableColumns) {
          push(
            'info',
            `table-many-cols-${index}`,
            index,
            where,
            'ستون‌های جدول زیادند',
            `${toFa(columns)} ستون دارید؛ بیش از ${toFa(LIMITS.tableColumns)} ستون در قاب ۱۶:۹ تنگ می‌شود و ستون‌ها کوتاه‌تر می‌شوند.`,
          );
        }
        const longCell = scene.table.rows.some((row) =>
          row.some((cell) => cell.trim().length > LIMITS.tableCellChars),
        );
        if (longCell) {
          push(
            'info',
            `table-wide-cell-${index}`,
            index,
            where,
            'یک خانه‌ی جدول بلند است',
            `خانه‌ای بیش از ${toFa(LIMITS.tableCellChars)} حرف دارد و در ستون کوتاه می‌شود.`,
          );
        }
        if (!scene.table.columns.some((column) => column.trim())) {
          push('info', `table-header-empty-${index}`, index, where, 'سرستون خالی است', 'همه‌ی سرستون‌ها خالی‌اند؛ خواننده نمی‌داند هر ستون چیست.');
        }
        break;
      }
      case 'org': {
        const org = scene.org;
        if (!org.nodes.length) {
          push('warn', `org-empty-${index}`, index, where, 'چارتی تعریف نشده', 'هیچ خانه‌ای در چارت نیست؛ صفحه خالی می‌ماند.');
        }
        if (!org.nodes.some((node) => !node.parentId)) {
          push('error', `org-no-root-${index}`, index, where, 'ریشه‌ی چارت پیدا نشد', 'هیچ خانه‌ای والد ندارد؛ همه‌ی خانه‌ها به هم وصل‌اند.');
        }
        const blank = org.nodes.filter((node) => !node.title.trim()).length;
        if (blank) {
          push('warn', `org-blank-${index}`, index, where, 'خانه‌ی بی‌عنوان', `${toFa(blank)} خانه عنوان ندارد و در خروجی خالی دیده می‌شود.`);
        }
        const missing = org.nodes.filter((node) => node.mediaId && !library.has(node.mediaId)).length;
        if (missing) {
          push('error', `org-missing-${index}`, index, where, 'تصویر خانه پیدا نشد', `${toFa(missing)} خانه به تصویری اشاره می‌کند که در کتابخانه نیست.`);
        }
        if (org.nodes.length > 10) {
          push('info', `org-many-${index}`, index, where, 'خانه‌های چارت زیادند', `${toFa(org.nodes.length)} خانه در یک صفحه؛ برای خوانایی کمتر از ده خانه بهتر است.`);
        }
        break;
      }
      case 'spatial': {
        const data = scene.spatial;
        if (!data.items.length) {
          push('warn', `spatial-empty-${index}`, index, where, 'آیتمی وجود ندارد', 'بدون آیتم، صحنه‌ی سه‌بعدی خالی می‌ماند.');
        } else if (data.items.length > 6) {
          push(
            'info',
            `spatial-many-${index}`,
            index,
            where,
            'آیتم‌ها زیادند',
            `${toFa(data.items.length)} آیتم در یک صفحه؛ برای خوانایی، شش آیتم یا کمتر بهتر است.`,
          );
        }
        const imageWithoutMedia = data.items.find(
          (item) => (item.kind ?? 'card') === 'image' && !item.mediaId,
        );
        if (imageWithoutMedia) {
          push(
            'warn',
            `spatial-image-empty-${index}`,
            index,
            where,
            'آیتم عکس، تصویر ندارد',
            'برای آیتم «عکس» یک تصویر از کتابخانه انتخاب کنید.',
          );
        }
        const chartWithoutRows = data.items.find(
          (item) => (item.kind ?? 'card') === 'chart' && !(item.rows ?? []).length,
        );
        if (chartWithoutRows) {
          push(
            'warn',
            `spatial-chart-empty-${index}`,
            index,
            where,
            'آیتم نمودار، ردیف ندارد',
            'برای آیتم «نمودار کوچک» حداقل یک ردیف برچسب/عدد اضافه کنید.',
          );
        }
        const longTitle = data.items.find((item) => item.title.length > 30);
        if (longTitle) {
          push(
            'info',
            `spatial-long-title-${index}`,
            index,
            where,
            'عنوان یک آیتم بلند است',
            'عنوان بلندتر از ۳۰ حرف در کارت سه‌بعدی می‌شکند؛ کوتاه‌ترش کنید.',
          );
        }
        const timing = spatialTiming(data, scene.duration).end;
        if (timing > scene.duration) {
          push(
            'info',
            `spatial-timing-${index}`,
            index,
            where,
            'ورود آیتم‌ها از صحنه بلندتر است',
            `ورود آخرین آیتم تا ثانیه‌ی ${toFa(Math.round(timing))} می‌رود و صحنه ${toFa(Math.round(scene.duration))} ثانیه است.`,
          );
        }
        break;
      }
      case 'clip': {
        const data = scene.clip;
        if (data.audio && data.cues.length < 2) {
          push(
            'info',
            `clip-few-cues-${index}`,
            index,
            where,
            'صدای کلیپ بدون متن کافی',
            'صدای کلیپ پخش می‌شود ولی متن زمان‌دار ندارد؛ از «متن از صدا» (فایل زیرنویس یا سرور) متن را اضافه کنید.',
          );
        }
        const video = (project.media ?? []).find((item) => item.id === data.mediaId);
        if (!video) {
          push(
            'warn',
            `clip-media-${index}`,
            index,
            where,
            'کلیپ انتخاب نشده',
            'این صحنه ویدیویی ندارد؛ فقط کارت خالی و متن نشان داده می‌شود.',
          );
        } else if (video.kind !== 'video') {
          push(
            'warn',
            `clip-not-video-${index}`,
            index,
            where,
            'فایل این صحنه ویدیو نیست',
            'یک فایل mp4/webm به کتابخانه اضافه کنید و همین‌جا انتخابش کنید.',
          );
        }
        if (!data.cues.length) {
          push('warn', `clip-cues-${index}`, index, where, 'متن گفتار خالی است', 'بدون رونویس، پنل کنار کلیپ خالی می‌ماند.');
        }
        {
          const track = normalizeAudioTrack(data.audioTrack);
          const window = audioWindow(data, scene.duration);
          if (track.detached && !data.audio) {
            // کلید «صدای کلیپ» پیش‌نمایش را می‌بندد؛ لاین جدا در خروجی میکس می‌شود.
            push(
              'warn',
              `clip-detached-muted-${index}`,
              index,
              where,
              'صدای پیش‌نمایش خاموش است',
              'لاین جدا از تصویر در خروجی میکس می‌شود؛ کلید «صدای کلیپ» فقط پیش‌نمایش را خاموش می‌کند.',
            );
          }
          if (track.detached && window.start + window.duration > scene.duration + 0.05) {
            push(
              'info',
              `clip-audio-overflow-${index}`,
              index,
              where,
              'صدای جدا از صحنه بیرون می‌زند',
              'انتهای لاین صدا بعد از پایان صحنه است؛ میکس تا پایان صحنه بریده می‌شود.',
            );
          }
          if (track.detached && audioTrackDirty(data)) {
            push(
              'info',
              `clip-audio-dirty-${index}`,
              index,
              where,
              'لاین صدا ثبت نشده',
              'تنظیم‌های تازه‌ی صدا با مقدار ثبت‌شده فرق دارند؛ دکمه‌ی «ثبت صدا» را بزنید.',
            );
          }
        }
        const short = data.cues.filter((cue) => cue.text.length / Math.max(0.2, cue.end - cue.start) > 22);
        if (short.length) {
          push(
            'info',
            `clip-fast-cue-${index}`,
            index,
            where,
            'متن از زمانش جلوتر است',
            `${toFa(short.length)} جمله برای زمانش بلند است؛ خواندنش از پخش کلیپ عقب می‌ماند.`,
          );
        }
        const length = data.cues.reduce((max, cue) => Math.max(max, cue.end), 0);
        if (length > scene.duration + 0.5) {
          push(
            'info',
            `clip-longer-${index}`,
            index,
            where,
            'رونویس از صحنه بلندتر است',
            `آخرین جمله تا ثانیه‌ی ${toFa(Math.round(length))} می‌رود و صحنه ${toFa(Math.round(scene.duration))} ثانیه است.`,
          );
        }
        break;
      }
      case 'newspaper': {
        const data = scene.newspaper;
        if (!data.lead.trim()) {
          push('warn', `newspaper-lead-${index}`, index, where, 'لید روزنامه خالی است', 'بدون متن لید، ستون راست صفحه نیمه‌خالی می‌ماند.');
        } else if (data.lead.length > 220) {
          push('info', `newspaper-lead-long-${index}`, index, where, 'لید بلند است', 'لید بیش از ۲۲۰ حرف است؛ در صفحه فقط چهار خط جا می‌شود.');
        }
        if (data.chart.length < 2) {
          push('warn', `newspaper-chart-${index}`, index, where, 'نمودار صفحه داده ندارد', 'نمودار روزنامه دست‌کم دو میله لازم دارد.');
        }
        if (!data.stats.length) {
          push('info', `newspaper-stats-${index}`, index, where, 'شاخص صفحه خالی است', 'نواحی شاخص خالی می‌مانند؛ یک یا دو عدد اضافه کنید.');
        }
        if (data.shots.length > 4) {
          push(
            'info',
            `newspaper-shots-many-${index}`,
            index,
            where,
            'نماهای دوربین زیادند',
            `${toFa(data.shots.length)} نما برای یک صحنه‌ی کوتاه؛ هر نما فرصت خواندن را کوتاه‌تر می‌کند.`,
          );
        }
        const emptyRegion = data.shots.find((shot) => {
          if (shot.region === 'image') return !data.imageId;
          if (shot.region === 'lead') return !data.lead.trim();
          if (shot.region === 'chart') return data.chart.length < 2;
          if (shot.region === 'stats') return !data.stats.length;
          if (shot.region === 'table') return !data.table.rows.length;
          return false;
        });
        if (emptyRegion) {
          push(
            'warn',
            `newspaper-shot-empty-${index}`,
            index,
            where,
            'نمای دوربین روی ناحیه‌ی خالی',
            'یکی از نماها به ناحیه‌ای زوم می‌کند که محتوا ندارد؛ آن ناحیه را پر کنید یا نما را بردارید.',
          );
        }
        const leadShot = data.shots.find((shot) => shot.region === 'lead' && shot.highlight?.trim());
        if (leadShot && !data.lead.includes(leadShot.highlight!.trim())) {
          push(
            'info',
            `newspaper-highlight-${index}`,
            index,
            where,
            'عبارت هایلایت در لید نیست',
            'عبارت هایلایت نمای لید در متن لید پیدا نشد؛ چیزی روشن نمی‌شود.',
          );
        }
        if (data.table.columns.length > 3) {
          push('info', `newspaper-table-cols-${index}`, index, where, 'جدول صفحه پرستون است', 'جدول روزنامه سه ستون نشان می‌دهد؛ ستون‌های بیشتر کوتاه می‌شوند.');
        }
        break;
      }
      case 'quote': {
        if (!scene.quote.trim()) push('warn', `quote-empty-${index}`, index, where, 'نقل‌قول خالی است', 'متن نقل‌قول خالی است.');
        break;
      }
      case 'report': {
        const report = scene.report;
        const items = report.items ?? [];
        const done = items.filter((item) => item.done).length;
        if (!items.length) {
          push('warn', `report-empty-${index}`, index, where, 'کارها خالی‌اند', 'هیچ کاری برای نمایش ثبت نشده؛ کارت گزارش بدون ردیف می‌ماند.');
        } else if (items.length > 8) {
          push('info', `report-many-${index}`, index, where, 'کارها زیادند', `${toFa(items.length)} کار ثبت شده؛ کارت حداکثر ${toFa(6)} ردیف نشان می‌دهد و بقیه شمرده می‌شوند.`);
        }
        items.forEach((item, itemIndex) => {
          if (!item.text.trim()) {
            push('warn', `report-item-empty-${index}-${itemIndex}`, index, where, 'کار بی‌متن است', `ردیف ${toFa(itemIndex + 1)} متن ندارد.`);
          } else if (item.text.trim().length > 60) {
            push('info', `report-item-long-${index}-${itemIndex}`, index, where, 'متن کار بلند است', `ردیف ${toFa(itemIndex + 1)} بیش از ${toFa(60)} حرف دارد و در کارت کوتاه می‌شود.`);
          }
        });
        if (report.mode === 'done' && done === 0) {
          push('info', `report-none-done-${index}`, index, where, 'کاری تیک نخورده', 'کارت «انجام‌شده‌ها» خالی می‌ماند؛ دست‌کم یک کار را تیک بزنید.');
        }
        if (report.mode === 'todo' && items.length === done) {
          push('info', `report-all-done-${index}`, index, where, 'همه‌ی کارها انجام شده', 'کارت «باقی‌مانده‌ها» فقط پیام پایان را نشان می‌دهد.');
        }
        if (report.mode !== 'done' && report.mode !== 'todo') {
          const days = rangeDays(report.start, report.end);
          if (days <= 1) {
            push('info', `report-single-day-${index}`, index, where, 'بازه یک‌روزه است', 'تقویم و زمان‌بندی فقط یک روز را نشان می‌دهند؛ بازه‌ی بزرگ‌تر انتخاب کنید.');
          } else if (days > 92) {
            push('info', `report-range-long-${index}`, index, where, 'بازه بلند است', `بازه ${formatJDate(report.start)} تا ${formatJDate(report.end)} است؛ تقویم فقط ماه شروع و پایان را رسم می‌کند.`);
          }
        }
        break;
      }
      case 'trail': {
        const trail = scene.trail;
        const frames = trail.images ?? [];
        const labels = (trail.labels ?? []).map((label) => label.trim()).filter(Boolean);
        const missing = frames.filter((id) => !library.has(id));
        if (missing.length) {
          push('error', `trail-media-missing-${index}`, index, where, 'قاب مسیر در کتابخانه نیست', `${toFa(missing.length)} تصویر از کتابخانه حذف شده؛ قاب خالی در خروجی می‌آید.`);
        }
        if (frames.length === 1) {
          push('info', `trail-single-frame-${index}`, index, where, 'چیدمان چندقابی یک تصویر دارد', 'برای چیدمان چندقابی دست‌کم دو تصویر انتخاب کنید؛ با یک تصویر همان مسیر آزاد رسم می‌شود.');
        }
        if (frames.length >= 2 && labels.length) {
          push('info', `trail-labels-multi-${index}`, index, where, 'برچسب‌ها در مالتی‌اسکرین دیده نمی‌شوند', 'در حالت چندقابی جای برچسب‌ها را تصویرها می‌گیرند و برچسب‌ها رسم نمی‌شوند.');
        }
        labels.forEach((label, labelIndex) => {
          if (label.length > LIMITS.calloutChars) {
            push('info', `trail-label-long-${index}-${labelIndex}`, index, where, 'برچسب ایستگاه بلند است', `برچسب ${toFa(labelIndex + 1)} بیش از ${toFa(LIMITS.calloutChars)} حرف دارد و در چیپ بریده می‌شود.`);
          }
        });
        if ((trail.points ?? []).length < 3) {
          push('info', `trail-simple-path-${index}`, index, where, 'مسیر ساده است', 'با دو نقطه خط تقریباً مستقیم می‌شود؛ برای حرکت چشم سه نقطه یا بیشتر بگذارید.');
        }
        break;
      }
      case 'gallery': {
        const ids = scene.gallery.mediaIds ?? [];
        if (!ids.length) {
          push('error', `gallery-empty-${index}`, index, where, 'آلبوم تصویری خالی است', 'برای این صحنه تصویری انتخاب نشده؛ کادر خالی در خروجی می‌آید.');
        } else {
          const missing = ids.filter((id) => !library.has(id));
          if (missing.length) {
            push('error', `gallery-missing-${index}`, index, where, 'تصویر در کتابخانه نیست', `${toFa(missing.length)} تصویر از کتابخانه حذف شده است؛ دوباره اضافه کنید.`);
          }
        }
        {
          const free = scene.gallery.free;
          if (free) {
            const empty = [...free.a.cells, ...(free.b ? free.b.cells : [])].filter((cell) => !cell.mediaId).length;
            if (empty) {
              push('warn', `gallery-free-empty-${index}`, index, where, 'قاب بدون رسانه در چیدمان آزاد', `${toFa(empty)} قاب خالی در چیدمان آزاد مانده است؛ کادر بی‌تصویر در خروجی دیده می‌شود.`);
            }
            const known = new Set(library);
            const gone = [...free.a.cells, ...(free.b ? free.b.cells : [])].filter(
              (cell) => cell.mediaId && !known.has(cell.mediaId),
            ).length;
            if (gone) {
              push('error', `gallery-free-missing-${index}`, index, where, 'رسانه‌ی قاب‌ها حذف شده', `${toFa(gone)} قاب به رسانه‌ای اشاره می‌کند که در کتابخانه نیست.`);
            }
          }
        }
        break;
      }
      case 'focus': {
        const focus = scene.focus;
        if (!focus.areaLabel.trim() && !focus.targetLabel.trim()) {
          push('warn', `focus-empty-${index}`, index, where, 'مکان زوم مشخص نشده', 'نه نام محله و نه نام مکان پر نشده؛ کارت روی هوا می‌ماند.');
        }
        if (!focus.target) {
          push('info', `focus-no-point-${index}`, index, where, 'دوربین روی نقطه‌ی دقیق نمی‌رود', 'نقطه‌ی هدف انتخاب نشده و زوم از مرکز شهر شروع می‌شود.');
        }
        break;
      }
      case 'highlight': {
        const id = scene.highlight.mediaId;
        if (id && !library.has(id)) {
          push('error', `highlight-media-missing-${index}`, index, where, 'تصویر هایلایت در کتابخانه نیست', 'تصویر این صحنه از کتابخانه حذف شده است.');
        }
        break;
      }
      case 'map': {
        const map: MapScene['map'] = scene.map;
        const callouts = map.callouts ?? [];
        if (map.street && !(map.fromPoint && map.toPoint)) {
          push('warn', `map-no-points-${index}`, index, where, 'مسیر درون‌شهری نقطه ندارد', 'نمای خیابانی روشن است ولی مبدأ/مقصد انتخاب نشده؛ نقشه روی شهر پیش‌فرض می‌ماند.');
        }
        if (!callouts.length) {
          push('info', `map-no-callouts-${index}`, index, where, 'بدون کارت توقف', 'می‌توانید روی مسیر کارت توضیح بگذارید تا صحنه خالی نماند.');
        }
        if (callouts.length > LIMITS.callouts) {
          push('warn', `map-many-callouts-${index}`, index, where, 'کارت‌های توقف زیادند', `${toFa(callouts.length)} کارت روی یک مسیر؛ بیش از ${toFa(LIMITS.callouts)} کارت روی هم می‌افتند.`);
        }
        callouts.forEach((callout, calloutIndex) => {
          const text = `${callout.title ?? ''} ${callout.text ?? ''}`.trim();
          if (!text) {
            push('warn', `callout-empty-${index}-${calloutIndex}`, index, where, 'کارت توقف خالی است', `کارت ${toFa(calloutIndex + 1)} هیچ متنی ندارد.`);
          } else if (text.length > LIMITS.calloutChars) {
            push('warn', `callout-long-${index}-${calloutIndex}`, index, where, 'متن کارت توقف بلند است', `کارت ${toFa(calloutIndex + 1)} بیش از ${toFa(LIMITS.calloutChars)} حرف دارد و در کادر بریده می‌شود.`);
          }
          const mediaIds = [callout.mediaId, ...(callout.mediaIds ?? [])].filter(Boolean) as string[];
          const missing = mediaIds.filter((id) => !library.has(id));
          if (missing.length) {
            push('warn', `callout-missing-media-${index}-${calloutIndex}`, index, where, 'تصویر کارت توقف نیست', `تصویر کارت ${toFa(calloutIndex + 1)} در کتابخانه پیدا نشد.`);
          }
        });
        break;
      }
      default:
        break;
    }
  });

  const palette = buildPalette(project.theme, project.accent || undefined);
  const ratio = contrastRatio(palette.bgTo, project.accent || palette.accent);
  if (Number.isFinite(ratio) && ratio < LIMITS.minContrast) {
    push(
      'warn',
      'accent-contrast',
      null,
      '',
      'رنگ لهجه روی زمینه خوانا نیست',
      `نسبت کنتراست ${toFa(ratio.toFixed(1))} است (کمتر از ${toFa(LIMITS.minContrast)})؛ روی نمایشگر روشن/تلویزیون محو می‌شود.`,
    );
  }

  // شبکه‌ی ضرب: آیا صحنه‌ها عملاً روی میزان می‌نشینند؟
  const beats = normalizeBeats(project.beats);
  if (beats.enabled && spans.length) {
    const durations = spans.map((span) => span.duration);
    const starts = spans.map((span) => span.start);
    const bpm = effectiveBpm(beats, durations);
    const bar = barSeconds(bpm, beats.beatsPerBar);
    if (bar > 0) {
      // همان فازی که نوار زمان رسم می‌کند؛ وگرنه گزارش دروغ می‌شود
      const phaseShift = beats.alignToScenes ? beatPhaseForStarts(starts, beats, bpm) : 0;
      const offGrid = spans.filter((span) => {
        const position = (((span.start - phaseShift) % bar) + bar) % bar / bar;
        return Math.min(position, 1 - position) > LIMITS.offGridTolerance;
      }).length;
      if (spans.length > 1 && offGrid / spans.length >= LIMITS.offGridShare) {
        push(
          'info',
          'beats-off-grid',
          null,
          '',
          'شبکه‌ی ضرب با شروع صحنه‌ها جور نیست',
          `${toFa(offGrid)} صحنه از ${toFa(spans.length)} صحنه وسط میزان شروع می‌شوند؛ فاز شبکه را روشن کنید یا «هم‌تراز کردن صحنه‌ها» را بزنید.`,
        );
      }
    }
    if (beats.auto) {
      const tempo = autoTempo(durations, beats.beatsPerBar);
      if (tempo.error > LIMITS.tempoError) {
        push(
          'info',
          'beats-tempo-stretch',
          null,
          '',
          'تمپوی خودکار به همه‌ی صحنه‌ها نمی‌خورد',
          `تمپوی خودکار ${toFa(tempo.bpm)} ضرب شد ولی ${toFa(Math.round(tempo.error * 100))}٪ از مدت صحنه‌ها با میزان‌ها جور نیست؛ «هم‌تراز کردن صحنه‌ها» این فاصله را صفر می‌کند.`,
        );
      }
    }
  }

  // زیرنویس رنگی: واژه‌های کلیدی که هیچ‌جا در متن نریشن نیستند هرگز رنگ نمی‌گیرند
  const style = normalizeCaptionStyle(project.caption);
  const narrationText = project.scenes.map((scene) => scene.narration).join('\n').trim();
  if (style.colorize) {
    style.keywords.forEach((keyword, keywordIndex) => {
      if (captionHasKeyword(narrationText, keyword)) return;
      push(
        'warn',
        `caption-keyword-missing-${keywordIndex}`,
        null,
        '',
        'واژه‌ی رنگی در متن پیدا نشد',
        `«${keyword.word}» در نریشن هیچ صحنه‌ای نیست؛ این واژه هیچ‌وقت رنگ نمی‌گیرد. املای آن را با متن یکی کنید.`,
      );
    });
  }
  if (style.autoEmoji && !narrationText) {
    push(
      'info',
      'caption-emoji-idle',
      null,
      '',
      'ایموجی خودکار کاری نمی‌کند',
      'ایموجی خودکار روشن است ولی هیچ صحنه‌ای متن نریشن ندارد؛ واژه‌ای برای تشخیص ایموجی نیست.',
    );
  }

  // قاب عمودی/مربع: نقشه و مسیر در این قاب نواری می‌مانند (محدودیت شناخته‌شده)
  const aspect = project.aspect ?? 'wide';
  if (aspect !== 'wide') {
    const mapScenes = project.scenes.filter((scene) => scene.kind === 'map' || scene.kind === 'focus').length;
    if (mapScenes) {
      push(
        'info',
        'aspect-map-band',
        null,
        '',
        'نقشه در قاب عمودی نواری است',
        `${toFa(mapScenes)} صحنه‌ی نقشه در قاب ${aspect === 'vertical' ? '۹:۱۶' : '۱:۱'} تمام قاب را پر نمی‌کنند و نواری افقی می‌مانند؛ برای این صحنه‌ها قاب ۱۶:۹ بهتر است.`,
      );
    }
  }

  if (narrationEnabled && (project.narration.rate < LIMITS.rateMin || project.narration.rate > LIMITS.rateMax)) {
    push(
      'info',
      'narration-rate',
      null,
      '',
      'سرعت نریشن خارج از حد معمول است',
      `سرعت ${toFa(project.narration.rate.toFixed(2))} برابر است؛ بازه‌ی خوانا ${toFa(LIMITS.rateMin)} تا ${toFa(LIMITS.rateMax)} است و بیرون آن جمله‌ها تند یا کشیده شنیده می‌شوند.`,
    );
  }

  if (totalSeconds > LIMITS.longProjectSeconds) {
    push(
      'info',
      'project-long',
      null,
      '',
      'ارائه طولانی است',
      `جمع مدت به ${toFa(Math.round(totalSeconds / 60))} دقیقه می‌رسد؛ ضبط و بازبینی آن زمان‌بر می‌شود.`,
    );
  }

  const errors = issues.filter((issue) => issue.level === 'error').length;
  const warnings = issues.filter((issue) => issue.level === 'warn').length;
  const notes = issues.filter((issue) => issue.level === 'info').length;
  const score = Math.max(0, Math.min(100, 100 - errors * 25 - warnings * 6 - notes * 1));

  return { issues, errors, warnings, notes, score, totalSeconds };
}

/* ---------------- گزارش متنی (برای رونوشت) ---------------- */

/** «۲ دقیقه و ۱۰ ثانیه» برای نمایش طول ارائه */
export function qualityDurationLabel(seconds: number): string {
  const total = Math.max(0, Math.round(seconds));
  const minutes = Math.floor(total / 60);
  const rest = total % 60;
  if (!minutes) return `${toFa(rest)} ثانیه`;
  if (!rest) return `${toFa(minutes)} دقیقه`;
  return `${toFa(minutes)} دقیقه و ${toFa(rest)} ثانیه`;
}

const LEVEL_TEXT: Record<QualityLevel, string> = { error: 'خطا', warn: 'هشدار', info: 'یادآوری' };
const LEVEL_RANK: Record<QualityLevel, number> = { error: 0, warn: 1, info: 2 };

/** ردیف‌های گزارش به ترتیب اهمیت (خطا، هشدار، یادآوری) و شماره‌ی صحنه */
export function sortedIssues(report: QualityReport): QualityIssue[] {
  return [...report.issues].sort((a, b) => {
    const level = LEVEL_RANK[a.level] - LEVEL_RANK[b.level];
    if (level !== 0) return level;
    return (a.sceneIndex ?? -1) - (b.sceneIndex ?? -1);
  });
}

/**
 * گزارش خوانا برای رونوشت یا فرستادن به همکار. متن فارسی و با ارقام فارسی است
 * تا در چت و ایمیل هم همان‌طور که دیده می‌شود بماند.
 */
export function qualityToText(report: QualityReport): string {
  const issues = sortedIssues(report);
  const lines = [
    `بررسی کیفیت ارائه — نمره‌ی ${toFa(Math.round(report.score))} از ${toFa(100)}`,
    `${toFa(report.errors)} خطا · ${toFa(report.warnings)} هشدار · ${toFa(report.notes)} یادآوری`,
    `جمع مدت: ${qualityDurationLabel(report.totalSeconds)} · ${toFa(issues.length)} نکته`,
  ];
  if (!issues.length) {
    lines.push('', 'هیچ مشکلی پیدا نشد.');
    return lines.join('\n');
  }
  for (const issue of issues) {
    const where =
      issue.sceneIndex === null
        ? 'کل ارائه'
        : `صحنه‌ی ${toFa(issue.sceneIndex + 1)}${issue.sceneTitle ? ` — ${issue.sceneTitle}` : ''}`;
    lines.push('', `[${LEVEL_TEXT[issue.level]}] ${where}`, issue.title, issue.detail);
  }
  return lines.join('\n');
}
