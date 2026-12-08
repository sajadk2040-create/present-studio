export type SceneKind = 'title' | 'map' | 'bullets' | 'stats' | 'quote';

export type TravelMode = 'road' | 'rail' | 'air';

export interface MapSceneData {
  from: string;
  to: string;
  /** انحنای مسیر: ۰ خط مستقیم، ۰٫۳۵ قوس زیاد */
  arc: number;
  mode: TravelMode;
  showProvinces: boolean;
  showFullRoute: boolean;
  /** تنظیم دستی زوم: ۰ خودکار */
  zoomBias: number;
  /** «real» مسیر روی جاده‌های واقعی، «arc» قوس شماتیک (پیش‌فرض: real) */
  routeMode?: 'real' | 'arc';
}

export interface StatItem {
  label: string;
  value: string;
  hint?: string;
}

export interface BaseScene {
  id: string;
  kind: SceneKind;
  title: string;
  subtitle: string;
  narration: string;
  /** ثانیه */
  duration: number;
  autoDuration: boolean;
  accent?: string;
}

export interface TitleScene extends BaseScene {
  kind: 'title';
  kicker: string;
}

export interface MapScene extends BaseScene {
  kind: 'map';
  map: MapSceneData;
}

export interface BulletsScene extends BaseScene {
  kind: 'bullets';
  bullets: string[];
}

export interface StatsScene extends BaseScene {
  kind: 'stats';
  stats: StatItem[];
}

export interface QuoteScene extends BaseScene {
  kind: 'quote';
  quote: string;
  author: string;
}

export type Scene = TitleScene | MapScene | BulletsScene | StatsScene | QuoteScene;

export interface NarrationSettings {
  enabled: boolean;
  voiceURI: string | null;
  rate: number;
  pitch: number;
  volume: number;
  captions: boolean;
}

export interface Project {
  version: 2;
  title: string;
  subtitle: string;
  brand: string;
  accent: string;
  theme: 'midnight' | 'graphite' | 'sand';
  showProgress: boolean;
  watermark: boolean;
  scenes: Scene[];
  narration: NarrationSettings;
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
