/**
 * قالب‌های صحنه‌ی آماده در پنل «المان‌ها» (از ۱٫۹۶٫۰).
 *
 * دو الگویی که در نمونه‌ها پشت سر هم تکرار می‌شدند: **کلاژ عکس** (یک قاب پهن
 * بالا و دو قاب پایین، یا دو قاب پهن و سه قاب) و **دوربین سه‌بعدی** (آیتم‌ها روی
 * هم، لایه‌ی عقب مثل کارت بسته و دوربین که عقب می‌رود). هر قالب یک صحنه‌ی
 * کامل می‌سازد و از رسانه‌های خود پروژه پر می‌شود.
 */

import type { GalleryScene, MediaItem, Scene, SpatialScene } from '../types';
import { DEFAULT_SCENE_TEMPLATES } from './timeline';
import { DEFAULT_SPATIAL, normalizeSpatial } from './spatial';
import { makeCell } from './layoutGrid';

export type SceneTemplateId = 'collage-3' | 'collage-5' | 'camera-3d';

export interface SceneTemplate {
  id: SceneTemplateId;
  name: string;
  note: string;
  /** چند رسانه لازم دارد */
  mediaCount: number;
  build: (media: MediaItem[]) => Scene;
}

const images = (media: MediaItem[]): MediaItem[] =>
  media.filter((item) => (item.kind ?? 'image') === 'image');

/** کلاژ ۱+۲: یک قاب پهن بالا و دو نیم‌قاب پایین */
function collage3(media: MediaItem[]): GalleryScene {
  const base = DEFAULT_SCENE_TEMPLATES.gallery();
  const picks = images(media).slice(0, 3);
  const ids = picks.map((item) => item.id);
  return {
    ...base,
    title: 'کلاژ عکس',
    subtitle: 'یک قاب پهن و دو قاب هم‌اندازه',
    duration: 8,
    gallery: {
      ...base.gallery,
      mediaIds: ids,
      layout: 'hero',
      free: {
        a: {
          cols: 2,
          rows: 2,
          cells: [
            { ...makeCell([[0, 0, 2, 1]], 0, ids[0] ?? null) },
            { ...makeCell([[1, 1, 1, 1]], 1, ids[1] ?? null) },
            { ...makeCell([[0, 1, 1, 1]], 2, ids[2] ?? null) },
          ],
        },
        b: null,
        morphAt: 0.5,
        pulse: 0.3,
        bpm: 100,
        showCaptions: false,
        captionStyle: 'plain',
      },
    },
  };
}

/** کلاژ ۳+۲: سه قاب بالا (یکی پهن) و دو قاب پهن پایین */
function collage5(media: MediaItem[]): GalleryScene {
  const base = DEFAULT_SCENE_TEMPLATES.gallery();
  const picks = images(media).slice(0, 5);
  const ids = picks.map((item) => item.id);
  return {
    ...base,
    title: 'کلاژ پنج‌قابی',
    subtitle: 'سه قاب بالا، دو قاب پهن پایین',
    duration: 9,
    gallery: {
      ...base.gallery,
      mediaIds: ids,
      layout: 'grid',
      free: {
        a: {
          // شبکه سقف ۴ ستون دارد؛ ردیف بالا ۲+۱+۱ و ردیف پایین ۲+۲ می‌شود تا
          // هیچ سلولی از لبه بیرون نزند و کلاژ ۳+۲ سالم بماند.
          cols: 4,
          rows: 2,
          cells: [
            { ...makeCell([[0, 0, 2, 1]], 0, ids[0] ?? null) },
            { ...makeCell([[2, 0, 1, 1]], 1, ids[1] ?? null) },
            { ...makeCell([[3, 0, 1, 1]], 2, ids[2] ?? null) },
            { ...makeCell([[0, 1, 2, 1]], 3, ids[3] ?? null) },
            { ...makeCell([[2, 1, 2, 1]], 4, ids[4] ?? null) },
          ],
        },
        b: null,
        morphAt: 0.5,
        pulse: 0.28,
        bpm: 100,
        showCaptions: false,
        captionStyle: 'plain',
      },
    },
  };
}

/** دوربین سه‌بعدی: لایه‌های روی‌هم که دوربین از نزدیک به دور می‌رود */
function camera3d(media: MediaItem[]): SpatialScene {
  const base = DEFAULT_SCENE_TEMPLATES.spatial();
  const picks = images(media).slice(0, 4);
  const labels = ['لایه‌ی اول', 'لایه‌ی دوم', 'لایه‌ی سوم', 'لایه‌ی چهارم'];
  // اگر پروژه عکس دارد، همان عکس‌ها لایه می‌شوند؛ وگرنه کارت‌های عددی
  const items = picks.length
    ? picks.map((item, index) => ({
        id: `c${index + 1}`,
        title: labels[index] ?? `لایه‌ی ${index + 1}`,
        kind: 'image' as const,
        mediaId: item.id,
      }))
    : labels.map((label, index) => ({
        id: `c${index + 1}`,
        title: label,
        value: ['۱', '۲', '۳', '۴'][index],
        note: 'یک پله عقب‌تر از لایه‌ی قبل',
      }));
  return {
    ...base,
    title: 'دوربین سه‌بعدی',
    subtitle: 'لایه‌ها روی هم؛ دوربین عقب می‌رود و لایه‌ی فعال وسط می‌ماند',
    duration: 12,
    spatial: normalizeSpatial({
      ...DEFAULT_SPATIAL,
      layout: 'stack',
      // فاصله و بادبزن لایه‌ها باید به‌قدری باشد که عمق دیده شود، نه یک کارت تنها
      stackGap: 175,
      stackFan: 0.8,
      spread: 1,
      depth: 0.25,
      tiltX: 0.16,
      tiltY: -0.12,
      zoomStart: 2.2,
      zoomEnd: 1.2,
      stagger: 0.6,
      focusDim: 0.5,
      drift: 0.35,
      centerFocus: true,
      items,
    }),
  };
}

export const SCENE_TEMPLATES: SceneTemplate[] = [
  {
    id: 'collage-3',
    name: 'کلاژ عکس ۱+۲',
    note: 'یک قاب پهن بالا، دو قاب مربع پایین',
    mediaCount: 3,
    build: collage3,
  },
  {
    id: 'collage-5',
    name: 'کلاژ عکس ۳+۲',
    note: 'سه قاب بالا، دو قاب پهن پایین',
    mediaCount: 5,
    build: collage5,
  },
  {
    id: 'camera-3d',
    name: 'دوربین سه‌بعدی',
    note: 'لایه‌های روی‌هم با عقب‌رفتن دوربین',
    mediaCount: 4,
    build: camera3d,
  },
];

export function buildSceneTemplate(id: SceneTemplateId, media: MediaItem[]): Scene | null {
  const template = SCENE_TEMPLATES.find((item) => item.id === id);
  if (!template) return null;
  return template.build(media);
}
