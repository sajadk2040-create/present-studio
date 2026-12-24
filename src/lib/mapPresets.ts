import type { MapSceneData } from '../types';

export interface MapPreset {
  id: string;
  label: string;
  hint: string;
  /** مقادیری که با انتخاب این قالب روی صحنه می‌نشیند */
  patch: Pick<
    MapSceneData,
    'routeLine' | 'routeWidth' | 'routeArrow' | 'follow' | 'zoomBias' | 'street'
  >;
}

/**
 * قالب‌های آماده‌ی نقشه.
 *
 * هر قالب فقط ظاهر مسیر و رفتار دوربین را عوض می‌کند (نه مبدأ/مقصد، نه زیربنا
 * خاموش‌کردنی) تا کاربر با یک کلیک به «حال‌وهوای» دلخواه برسد و بعد در صورت
 * لازم تک‌تک گزینه‌ها را دست بزند.
 */
export const MAP_PRESETS: MapPreset[] = [
  {
    id: 'cinematic',
    label: 'سینمایی',
    hint: 'خط درخشان ضخیم با پیکان، دوربین دنبال مسیر',
    patch: {
      routeLine: 'glow',
      routeWidth: 1.6,
      routeArrow: true,
      follow: 'route',
      zoomBias: 0,
      street: false,
    },
  },
  {
    id: 'corridor',
    label: 'کریدور شبانه',
    hint: 'خط پرنور و نزدیک، دوربین چسبیده به نشانگر',
    patch: {
      routeLine: 'glow',
      routeWidth: 1.9,
      routeArrow: true,
      follow: 'marker',
      zoomBias: 0.45,
      street: false,
    },
  },
  {
    id: 'urban',
    label: 'شهری روشن',
    hint: 'خط ساده روی بلوک‌های خیابانی، دوربین همراه نشانگر',
    patch: {
      routeLine: 'solid',
      routeWidth: 1.2,
      routeArrow: false,
      follow: 'marker',
      zoomBias: 0.2,
      street: true,
    },
  },
  {
    id: 'minimal',
    label: 'مینیمال اداری',
    hint: 'خط نازک و آرام، دوربین روی کل مسیر',
    patch: {
      routeLine: 'solid',
      routeWidth: 0.9,
      routeArrow: false,
      follow: 'route',
      zoomBias: -0.2,
      street: false,
    },
  },
  {
    id: 'ahead',
    label: 'مسیر پیش‌رو',
    hint: 'خط‌چین با پیکان؛ مسیرِ باقی‌مانده واضح‌تر دیده می‌شود',
    patch: {
      routeLine: 'dashed',
      routeWidth: 1.4,
      routeArrow: true,
      follow: 'route',
      zoomBias: 0,
      street: false,
    },
  },
];

/**
 * پیش‌فرض‌های موتور رندر؛ مقایسه باید با همین‌ها انجام شود وگرنه صحنه‌ای که
 * هنوز هیچ فیلدی ندارد، با قالب «سینمایی» اشتباه گرفته می‌شود.
 */
const DEFAULTS = {
  routeLine: 'glow',
  routeWidth: 1,
  routeArrow: false,
  follow: 'route',
  zoomBias: 0,
  street: false,
} as const;

/** قالب فعال: صحنه دقیقاً همان مقادیر قالب را دارد */
export function activeMapPreset(map: MapSceneData): string | null {
  const found = MAP_PRESETS.find((preset) =>
    (Object.keys(preset.patch) as Array<keyof MapPreset['patch']>).every((key) => {
      const current = map[key] ?? DEFAULTS[key];
      const expected = preset.patch[key];
      if (typeof expected === 'number') {
        return Math.abs(Number(current) - expected) < 0.001;
      }
      return current === expected;
    }),
  );
  return found ? found.id : null;
}
