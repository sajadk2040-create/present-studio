import type { Project, Scene } from '../types';
import { autoDuration } from '../lib/timeline';

function withAutoDuration(rate: number, scenes: Scene[]): Scene[] {
  return scenes.map((scene) => ({
    ...scene,
    duration: scene.autoDuration
      ? autoDuration(scene.narration, rate)
      : scene.duration,
  }));
}

const rate = 1;

const scenes: Scene[] = [
  {
    id: 'intro',
    kind: 'title',
    kicker: 'گزارش فصلی · زمستان ۱۴۰۴',
    title: 'شبکه‌ی لجستیک ایران',
    subtitle: 'عملکرد سه‌ماهه و مسیرهای کلیدی توزیع',
    narration:
      'در این گزارش، عملکرد شبکه‌ی لجستیک را در سه ماه گذشته بررسی می‌کنیم؛ از مسیرهای اصلی توزیع تا شاخص‌های زمان تحویل و برنامه‌ی فصل بعد.',
    duration: 11,
    autoDuration: true,
  },
  {
    id: 'corridor-east',
    kind: 'map',
    title: 'کریدور شرق',
    subtitle: 'پرتکرارترین مسیر عملیاتی',
    narration:
      'مسیر تهران به مشهد، پرترددترین کریدور شرق کشور است. در سه ماه گذشته، میانگین زمان تحویل در این مسیر به کمتر از دو روز رسیده است.',
    duration: 12,
    autoDuration: true,
    map: {
      from: 'tehran',
      to: 'mashhad',
      arc: 0.12,
      mode: 'road',
      showProvinces: true,
      showFullRoute: true,
      zoomBias: 0,
      routeMode: 'real',
    },
  },
  {
    id: 'corridor-south',
    kind: 'map',
    title: 'کریدور شمال به جنوب',
    subtitle: 'اتصال مرکز کشور به خلیج فارس',
    narration:
      'کریدور شمال به جنوب، اصفهان را به بندرعباس متصل می‌کند. این مسیر ریلی، ظرفیت انتقال روزانه‌ی محموله را بیش از سی درصد افزایش داده است.',
    duration: 12,
    autoDuration: true,
    map: {
      from: 'isfahan',
      to: 'bandarabbas',
      arc: 0.18,
      mode: 'rail',
      showProvinces: true,
      showFullRoute: true,
      zoomBias: 0.1,
      routeMode: 'real',
    },
  },
  {
    id: 'kpis',
    kind: 'stats',
    title: 'شاخص‌های کلیدی',
    subtitle: 'مقایسه با فصل گذشته',
    narration:
      'در مجموع، دوازده هزار و چهارصد محموله جابه‌جا شد؛ نود و شش درصد آن‌ها در زمان مقرر تحویل داده شد و میانگین زمان تحویل به دو و سه دهم روز رسید.',
    duration: 12,
    autoDuration: true,
    stats: [
      { label: 'محموله‌ی جابه‌جاشده', value: '۱۲٬۴۰۰', hint: '۱۸٪ رشد فصلی' },
      { label: 'تحویل به‌موقع', value: '۹۶٪', hint: '۳٪ بهبود' },
      { label: 'میانگین زمان تحویل', value: '۲٫۳', hint: 'روز کاری' },
      { label: 'رضایت مشتریان', value: '۴٫۶', hint: 'از ۵' },
    ],
  },
  {
    id: 'next-steps',
    kind: 'bullets',
    title: 'برنامه‌ی فصل بعد',
    subtitle: 'سه اقدام اصلی',
    narration:
      'برای فصل بعد سه اقدام در دستور کار است: تکمیل ناوگان ریلی، راه‌اندازی مرکز توزیع در شیراز، و پایش لحظه‌ای محموله‌ها روی نقشه.',
    duration: 12,
    autoDuration: true,
    bullets: [
      'افزودن ۴۰ واگن باری به ناوگان ریلی کریدور شرق',
      'راه‌اندازی مرکز توزیع منطقه‌ای در شیراز',
      'پایش لحظه‌ای محموله‌ها و هشدار تأخیر خودکار',
    ],
  },
  {
    id: 'outro',
    kind: 'quote',
    title: 'جمع‌بندی',
    subtitle: '',
    narration:
      'مسیر بعدی، اتصال خلیج فارس به آسیای مرکزی است؛ گامی که می‌تواند سهم ترانزیت کشور را دو برابر کند.',
    duration: 9,
    autoDuration: true,
    quote: 'مسیر بعدی، اتصال خلیج فارس به آسیای مرکزی است.',
    author: 'معاونت عملیات و شبکه',
  },
];

export const DEMO_PROJECT: Project = {
  version: 2,
  title: 'گزارش عملکرد شبکه‌ی لجستیک',
  subtitle: 'سه‌ماهه چهارم ۱۴۰۴',
  brand: 'پریزنتیشن استودیو',
  accent: '#38e8c8',
  theme: 'midnight',
  showProgress: true,
  watermark: true,
  narration: {
    enabled: true,
    voiceURI: null,
    rate: 1,
    pitch: 1,
    volume: 1,
    captions: true,
  },
  scenes,
};

export function createDemoProject(): Project {
  return {
    ...DEMO_PROJECT,
    scenes: withAutoDuration(rate, scenes),
  };
}
