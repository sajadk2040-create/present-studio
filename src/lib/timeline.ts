import type {
  BulletsScene,
  MapScene,
  Project,
  QuoteScene,
  Scene,
  SceneSpan,
  StatsScene,
  TitleScene,
  TravelMode,
} from '../types';
import { CITIES, CITY_MAP } from '../data/cities';
import { haversineKm } from './geo';

const FA_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

export function toFa(value: number | string): string {
  return String(value).replace(/[0-9]/g, (d) => FA_DIGITS[Number(d)]);
}

export function faNumber(value: number, digits = 0): string {
  const rounded = Number.isFinite(value) ? value : 0;
  const fixed = rounded.toFixed(digits);
  const [intPart, decimalPart] = fixed.split('.');
  const grouped = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, '٬');
  return toFa(decimalPart ? `${grouped}.${decimalPart}` : grouped);
}

export function formatClock(seconds: number): string {
  const total = Math.max(0, Math.round(seconds));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${toFa(String(m).padStart(2, '0'))}:${toFa(String(s).padStart(2, '0'))}`;
}

export function parseFaNumber(text: string): number {
  const normalized = String(text)
    .replace(/[۰-۹]/g, (d) => String(FA_DIGITS.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[٬,\s]/g, '')
    .replace(/٫/g, '.');
  const n = Number(normalized);
  return Number.isFinite(n) ? n : 0;
}

/** تقسیم متن نریشن به جمله‌های کوتاه؛ موتور گفتار مرورگر جمله‌های بلند را ناقص می‌خواند. */
export function splitSentences(text: string): string[] {
  const clean = String(text ?? '').replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  const parts = clean
    .split(/(?<=[.!؟?؛;:])\s+|\n+/)
    .map((part) => part.trim())
    .filter(Boolean);
  const out: string[] = [];
  for (const part of parts) {
    if (part.length <= 170) {
      out.push(part);
      continue;
    }
    const chunks = part.split(/(?<=،)\s+/);
    let buffer = '';
    for (const chunk of chunks) {
      if ((buffer + ' ' + chunk).trim().length > 150) {
        if (buffer.trim()) out.push(buffer.trim());
        buffer = chunk;
      } else {
        buffer = `${buffer} ${chunk}`.trim();
      }
    }
    if (buffer.trim()) out.push(buffer.trim());
  }
  return out;
}

/** تخمین مدت خواندن متن با سرعت گفتار */
export function estimateSpeechSeconds(text: string, rate = 1): number {
  const sentences = splitSentences(text);
  if (!sentences.length) return 0;
  const chars = sentences.reduce((sum, s) => sum + s.length, 0);
  const base = chars / (13.2 * Math.max(0.5, rate));
  return base + sentences.length * 0.28;
}

export function autoDuration(text: string, rate = 1): number {
  const speech = estimateSpeechSeconds(text, rate);
  if (speech <= 0) return 4;
  return Math.max(4, Math.ceil((speech + 1.6) * 2) / 2);
}

export function sceneSpans(project: Project): SceneSpan[] {
  let cursor = 0;
  return project.scenes.map((scene, index) => {
    const duration = Math.max(0.8, scene.duration || 4);
    const span: SceneSpan = {
      scene,
      index,
      start: cursor,
      end: cursor + duration,
      duration,
    };
    cursor += duration;
    return span;
  });
}

export function totalDuration(spans: SceneSpan[]): number {
  return spans.length ? spans[spans.length - 1].end : 0;
}

export function spanIndexAt(spans: SceneSpan[], time: number): number {
  if (!spans.length) return 0;
  const t = Math.max(0, time);
  for (let i = 0; i < spans.length; i += 1) {
    if (t < spans[i].end) return i;
  }
  return spans.length - 1;
}

export const TRAVEL_LABEL: Record<TravelMode, string> = {
  road: 'جاده‌ای',
  rail: 'ریلی',
  air: 'هوایی',
};

export const TRAVEL_SPEED: Record<TravelMode, number> = {
  road: 82,
  rail: 105,
  air: 720,
};

export function travelEstimate(km: number, mode: TravelMode): string {
  const hours = km / TRAVEL_SPEED[mode];
  if (mode === 'air') {
    const totalMinutes = Math.round(hours * 60 + 55); // احتساب زمان فرودگاه
    const h = Math.floor(totalMinutes / 60);
    const m = totalMinutes % 60;
    return `${h ? `${faNumber(h)} ساعت و ` : ''}${faNumber(m)} دقیقه`;
  }
  const h = Math.floor(hours);
  const m = Math.round((hours - h) * 60);
  return `${h ? `${faNumber(h)} ساعت و ` : ''}${faNumber(m)} دقیقه`;
}

export interface MapFacts {
  fromName: string;
  toName: string;
  km: number;
  time: string;
  mode: TravelMode;
}

export function mapFacts(scene: MapScene, routeKm?: number): MapFacts {
  const from = CITY_MAP[scene.map.from] ?? CITIES[0];
  const to = CITY_MAP[scene.map.to] ?? CITIES[1];
  // اگر هندسه‌ی واقعی مسیر موجود باشد، مسافت جاده ملاک است
  const km = routeKm && routeKm > 0 ? routeKm : haversineKm(from, to);
  return {
    fromName: from.name,
    toName: to.name,
    km,
    time: travelEstimate(km, scene.map.mode),
    mode: scene.map.mode,
  };
}

export function newId(prefix = 's'): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 8)}${Date.now().toString(36).slice(-3)}`;
}

export const DEFAULT_SCENE_TEMPLATES = {
  title(): TitleScene {
    return {
      id: newId('title'),
      kind: 'title',
      title: 'عنوان صحنه',
      subtitle: 'زیرعنوان کوتاه',
      kicker: 'گزارش',
      narration: '',
      duration: 5,
      autoDuration: false,
    };
  },
  map(): MapScene {
    return {
      id: newId('map'),
      kind: 'map',
      title: 'مسیر جدید',
      subtitle: 'از مبدأ تا مقصد',
      narration: '',
      duration: 9,
      autoDuration: false,
      map: {
        from: 'tehran',
        to: 'mashhad',
        arc: 0.1,
        mode: 'air',
        showProvinces: true,
        showFullRoute: true,
        zoomBias: 0,
        routeMode: 'real',
      },
    };
  },
  bullets(): BulletsScene {
    return {
      id: newId('bullets'),
      kind: 'bullets',
      title: 'نکته‌های کلیدی',
      subtitle: '',
      narration: '',
      duration: 7,
      autoDuration: false,
      bullets: ['نکته اول', 'نکته دوم', 'نکته سوم'],
    };
  },
  stats(): StatsScene {
    return {
      id: newId('stats'),
      kind: 'stats',
      title: 'شاخص‌های عملکرد',
      subtitle: '',
      narration: '',
      duration: 7,
      autoDuration: false,
      stats: [
        { label: 'شاخص اول', value: '۹۸٪', hint: 'رشد سالانه' },
        { label: 'شاخص دوم', value: '۱۲٬۴۰۰', hint: 'محموله' },
        { label: 'شاخص سوم', value: '۲٫۴', hint: 'روز' },
      ],
    };
  },
  quote(): QuoteScene {
    return {
      id: newId('quote'),
      kind: 'quote',
      title: 'جمع‌بندی',
      subtitle: '',
      narration: '',
      duration: 6,
      autoDuration: false,
      quote: 'نقل‌قول یا جمله‌ی پایانی اینجا قرار می‌گیرد.',
      author: 'نام گوینده',
    };
  },
};

export function duplicateScene(scene: Scene): Scene {
  const copy = JSON.parse(JSON.stringify(scene)) as Scene;
  copy.id = newId(scene.kind);
  copy.title = `${scene.title} (کپی)`;
  return copy;
}

/** پر کردن مقادیر پیش‌فرض برای پروژه‌های قدیمی یا ناقص */
export function normalizeProject(raw: unknown, fallback: Project): Project {
  if (!raw || typeof raw !== 'object') return fallback;
  const input = raw as Partial<Project>;
  const scenes = Array.isArray(input.scenes) ? input.scenes : [];
  const normalizedScenes = scenes
    .filter((scene): scene is Scene => Boolean(scene && typeof scene === 'object'))
    .map((scene) => {
      const base = {
        id: scene.id || newId(scene.kind || 's'),
        kind: scene.kind || 'title',
        title: scene.title ?? '',
        subtitle: scene.subtitle ?? '',
        narration: scene.narration ?? '',
        duration: Number(scene.duration) > 0 ? Number(scene.duration) : 5,
        autoDuration: Boolean(scene.autoDuration),
        accent: scene.accent,
      };
      switch (scene.kind) {
        case 'map': {
          const map = (scene as MapScene).map ?? DEFAULT_SCENE_TEMPLATES.map().map;
          const fromId = CITY_MAP[map.from] ? map.from : 'tehran';
          const toId =
            CITY_MAP[map.to] && map.to !== fromId
              ? map.to
              : fromId === 'mashhad'
                ? 'tehran'
                : 'mashhad';
          return {
            ...base,
            kind: 'map',
            map: {
              from: fromId,
              to: toId,
              arc: Number.isFinite(map.arc) ? map.arc : 0.1,
              mode: map.mode || 'air',
              showProvinces: map.showProvinces !== false,
              showFullRoute: map.showFullRoute !== false,
              zoomBias: Number.isFinite(map.zoomBias) ? map.zoomBias : 0,
              routeMode: map.routeMode === 'arc' ? 'arc' : 'real',
            },
          } as MapScene;
        }
        case 'bullets':
          return {
            ...base,
            kind: 'bullets',
            bullets: Array.isArray((scene as BulletsScene).bullets)
              ? (scene as BulletsScene).bullets
              : [],
          } as BulletsScene;
        case 'stats':
          return {
            ...base,
            kind: 'stats',
            stats: Array.isArray((scene as StatsScene).stats)
              ? (scene as StatsScene).stats
              : [],
          } as StatsScene;
        case 'quote':
          return {
            ...base,
            kind: 'quote',
            quote: (scene as QuoteScene).quote ?? '',
            author: (scene as QuoteScene).author ?? '',
          } as QuoteScene;
        case 'title':
        default:
          return {
            ...base,
            kind: 'title',
            kicker: (scene as TitleScene).kicker ?? '',
          } as TitleScene;
      }
    });

  return {
    version: 2,
    title: input.title ?? fallback.title,
    subtitle: input.subtitle ?? fallback.subtitle,
    brand: input.brand ?? fallback.brand,
    accent: input.accent ?? fallback.accent,
    theme: input.theme ?? fallback.theme,
    showProgress: input.showProgress ?? fallback.showProgress,
    watermark: input.watermark ?? fallback.watermark,
    narration: { ...fallback.narration, ...(input.narration ?? {}) },
    scenes: normalizedScenes.length ? normalizedScenes : fallback.scenes,
  };
}

const STORAGE_KEY = 'present-studio:project:v2';

export function loadStoredProject(fallback: Project): { project: Project; restored: boolean } {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { project: fallback, restored: false };
    const parsed = JSON.parse(raw);
    return { project: normalizeProject(parsed, fallback), restored: true };
  } catch {
    return { project: fallback, restored: false };
  }
}

export function storeProject(project: Project): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(project));
  } catch {
    /* حافظه پر است یا دسترسی نداریم */
  }
}

export function clearStoredProject(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* بی‌اثر */
  }
}
