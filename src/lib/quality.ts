import { locatePhrase } from './renderer';
import { buildPalette, contrastRatio } from './themes';
import { estimateSpeechSeconds } from './timeline';
import { formatJDate, rangeDays } from './report';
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
  if (!narrationEnabled) return null;
  const text = scene.narration.trim();
  if (!text) return null;
  const speech = estimateSpeechSeconds(text, 1);
  if (speech <= 0) return null;
  if (scene.duration < speech * LIMITS.shortSpeechRatio) return 'short';
  if (scene.duration > speech * LIMITS.longSpeechRatio) return 'long';
  return null;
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

    if (narrationEnabled && !scene.narration.trim()) {
      push('warn', `narration-empty-${index}`, index, where, 'نریشن ندارد', 'نریشن روشن است ولی متن این صحنه خالی است؛ در خروجی این صحنه بی‌صدا می‌ماند.');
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
        `نریشن حدود ${Math.round(speech)} ثانیه خواندن دارد ولی صحنه ${Math.round(scene.duration)} ثانیه است؛ ممکن است جمله وسط بریده شود.`,
      );
    } else if (durationIssue === 'long') {
      const speech = estimateSpeechSeconds(scene.narration.trim(), 1);
      push(
        'info',
        `narration-long-${index}`,
        index,
        where,
        'سکوت طولانی',
        `صحنه ${Math.round(scene.duration)} ثانیه است ولی نریشن حدود ${Math.round(speech)} ثانیه؛ آخر صحنه سکوت می‌ماند.`,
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
          push('warn', `bullets-many-${index}`, index, where, 'فهرست شلوغ است', `${count} مورد دارید؛ بیش از ${LIMITS.bullets} مورد در کادر جا نمی‌شود و بریده می‌شود.`);
        }
        scene.bullets.forEach((item, itemIndex) => {
          if (item.trim().length > 120) {
            push('info', `bullet-long-${index}-${itemIndex}`, index, where, 'مورد فهرست بلند است', `مورد ${itemIndex + 1} بیش از ۱۲۰ حرف دارد و به دو خط می‌شکند.`);
          }
        });
        break;
      }
      case 'stats': {
        const count = scene.stats.length;
        if (!count) push('warn', `stats-empty-${index}`, index, where, 'شاخصی ندارد', 'کارت‌های شاخص خالی‌اند.');
        else if (count > LIMITS.stats) {
          push('warn', `stats-many-${index}`, index, where, 'شاخص‌ها زیادند', `${count} شاخص دارید؛ چیدمان برای ${LIMITS.stats} عدد بهینه است.`);
        }
        break;
      }
      case 'chart': {
        const count = scene.chart.items.length;
        if (!count) push('warn', `chart-empty-${index}`, index, where, 'نمودار داده ندارد', 'برای نمودار دست‌کم یک داده لازم است.');
        else if (count > LIMITS.chartItems) {
          push('info', `chart-many-${index}`, index, where, 'نمودار پرتر از حد', `${count} داده در نمودار؛ برچسب‌ها در خروجی ریز و روی‌هم می‌شوند.`);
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
          push('info', `report-many-${index}`, index, where, 'کارها زیادند', `${items.length} کار ثبت شده؛ کارت حداکثر ۶ ردیف نشان می‌دهد و بقیه شمرده می‌شوند.`);
        }
        items.forEach((item, itemIndex) => {
          if (!item.text.trim()) {
            push('warn', `report-item-empty-${index}-${itemIndex}`, index, where, 'کار بی‌متن است', `ردیف ${itemIndex + 1} متن ندارد.`);
          } else if (item.text.trim().length > 60) {
            push('info', `report-item-long-${index}-${itemIndex}`, index, where, 'متن کار بلند است', `ردیف ${itemIndex + 1} بیش از ۶۰ حرف دارد و در کارت کوتاه می‌شود.`);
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
          push('error', `trail-media-missing-${index}`, index, where, 'قاب مسیر در کتابخانه نیست', `${missing.length} تصویر از کتابخانه حذف شده؛ قاب خالی در خروجی می‌آید.`);
        }
        if (frames.length === 1) {
          push('info', `trail-single-frame-${index}`, index, where, 'چیدمان چندقابی یک تصویر دارد', 'برای چیدمان چندقابی دست‌کم دو تصویر انتخاب کنید؛ با یک تصویر همان مسیر آزاد رسم می‌شود.');
        }
        if (frames.length >= 2 && labels.length) {
          push('info', `trail-labels-multi-${index}`, index, where, 'برچسب‌ها در مالتی‌اسکرین دیده نمی‌شوند', 'در حالت چندقابی جای برچسب‌ها را تصویرها می‌گیرند و برچسب‌ها رسم نمی‌شوند.');
        }
        labels.forEach((label, labelIndex) => {
          if (label.length > LIMITS.calloutChars) {
            push('info', `trail-label-long-${index}-${labelIndex}`, index, where, 'برچسب ایستگاه بلند است', `برچسب ${labelIndex + 1} بیش از ${LIMITS.calloutChars} حرف دارد و در چیپ بریده می‌شود.`);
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
            push('error', `gallery-missing-${index}`, index, where, 'تصویر در کتابخانه نیست', `${missing.length} تصویر از کتابخانه حذف شده است؛ دوباره اضافه کنید.`);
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
          push('warn', `map-many-callouts-${index}`, index, where, 'کارت‌های توقف زیادند', `${callouts.length} کارت روی یک مسیر؛ بیش از ${LIMITS.callouts} کارت روی هم می‌افتند.`);
        }
        callouts.forEach((callout, calloutIndex) => {
          const text = `${callout.title ?? ''} ${callout.text ?? ''}`.trim();
          if (!text) {
            push('warn', `callout-empty-${index}-${calloutIndex}`, index, where, 'کارت توقف خالی است', `کارت ${calloutIndex + 1} هیچ متنی ندارد.`);
          } else if (text.length > LIMITS.calloutChars) {
            push('warn', `callout-long-${index}-${calloutIndex}`, index, where, 'متن کارت توقف بلند است', `کارت ${calloutIndex + 1} بیش از ${LIMITS.calloutChars} حرف دارد و در کادر بریده می‌شود.`);
          }
          const mediaIds = [callout.mediaId, ...(callout.mediaIds ?? [])].filter(Boolean) as string[];
          const missing = mediaIds.filter((id) => !library.has(id));
          if (missing.length) {
            push('warn', `callout-missing-media-${index}-${calloutIndex}`, index, where, 'تصویر کارت توقف نیست', `تصویر کارت ${calloutIndex + 1} در کتابخانه پیدا نشد.`);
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
      `نسبت کنتراست ${ratio.toFixed(1)} است (کمتر از ${LIMITS.minContrast})؛ روی نمایشگر روشن/تلویزیون محو می‌شود.`,
    );
  }

  if (totalSeconds > LIMITS.longProjectSeconds) {
    push(
      'info',
      'project-long',
      null,
      '',
      'ارائه طولانی است',
      `جمع مدت به ${Math.round(totalSeconds / 60)} دقیقه می‌رسد؛ ضبط و بازبینی آن زمان‌بر می‌شود.`,
    );
  }

  const errors = issues.filter((issue) => issue.level === 'error').length;
  const warnings = issues.filter((issue) => issue.level === 'warn').length;
  const notes = issues.filter((issue) => issue.level === 'info').length;
  const score = Math.max(0, Math.min(100, 100 - errors * 25 - warnings * 6 - notes * 1));

  return { issues, errors, warnings, notes, score, totalSeconds };
}
