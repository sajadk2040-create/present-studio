import type { Project, Scene } from '../types';
import { autoDuration } from '../lib/timeline';
import { DEFAULT_CAPTION_STYLE } from '../lib/caption';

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
    notes:
      'با یک نفس عمیق شروع کنید. اسم خودتان و شرکت را بگویید، بعد جمله‌ی «سه عدد کلیدی» را قول بدهید تا مخاطب تا آخر همراه بماند.',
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
    notes:
      'روی خط مسیر دست نزنید؛ نشانگر خودش حرکت می‌کند. روی عدد «کمتر از دو روز» مکث کنید و بعد بروید سراغ مقایسه‌ی فصل قبل.',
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
    id: 'focus-shiraz',
    kind: 'focus',
    title: 'مرکز توزیع شیراز',
    subtitle: 'زوم از محدوده به مدرسه‌ی تحت پوشش',
    narration:
      'در شیراز، مرکز توزیع منطقه‌ای محله‌ی تحویلی را پوشش می‌دهد. با نزدیک‌شدن دوربین، مدرسه‌ی نمونه در این محله مشخص می‌شود؛ مقصد روزانه‌ی بخشی از محموله‌های آموزشی.',
    duration: 11,
    autoDuration: true,
    focus: {
      cityId: 'shiraz',
      areaLabel: 'محله‌ی تحویلی',
      targetLabel: 'مدرسه‌ی نمونه',
      target: { lat: 29.6116, lon: 52.5311 },
      zoom: 0.86,
      showArea: true,
      street: true,
    },
  },
  {
    id: 'album',
    kind: 'gallery',
    title: 'آلبوم عملیات',
    subtitle: 'سه قاب از یک هفته‌ی کاری',
    narration:
      'این تصاویر، یک هفته‌ی کاری شبکه را روایت می‌کنند: جاده، بندر و انبار؛ سه حلقه‌ی به‌هم‌پیوسته‌ی زنجیره‌ی تأمین.',
    duration: 10,
    autoDuration: true,
    gallery: {
      mediaIds: ['truck', 'port', 'warehouse'],
      layout: 'hero',
      motion: 'kenburns',
      beat: 2.6,
    },
  },
  {
    id: 'highlight-delivery',
    kind: 'highlight',
    title: 'نکته‌ی کلیدی',
    subtitle: 'زمان تحویل، مهم‌ترین شاخص فصل',
    narration:
      'نکته‌ی مهم این فصل، زمان تحویل است؛ میانگین زمان تحویل در مسیرهای اصلی به کمتر از دو روز رسیده و رضایت مشتریان را بالا برده است.',
    duration: 10,
    autoDuration: true,
    highlight: {
      text: 'میانگین زمان تحویل در مسیرهای اصلی به کمتر از دو روز رسیده و رضایت مشتریان را بالا برده است.',
      phrase: 'کمتر از دو روز',
      mediaId: 'truck',
      motion: 'zoom-in',
      tilt: 0.22,
      intensity: 0.7,
    },
  },
  {
    id: 'share-chart',
    kind: 'chart',
    title: 'سهم شیوه‌های حمل',
    subtitle: 'درصد از کل محموله‌ها',
    narration:
      'سهم جاده از حمل بار پنجاه‌وهشت درصد است؛ ریل بیست‌وهفت درصد، هوا نه درصد و دریا شش درصد از محموله‌ها را جابه‌جا می‌کنند.',
    duration: 9,
    autoDuration: true,
    chart: {
      chartType: 'donut',
      unit: '٪',
      showValues: true,
      items: [
        { label: 'جاده', value: '۵۸' },
        { label: 'ریل', value: '۲۷' },
        { label: 'هوا', value: '۹' },
        { label: 'دریا', value: '۶' },
      ],
    },
  },
  {
    id: 'kpis',
    kind: 'stats',
    title: 'شاخص‌های کلیدی',
    subtitle: 'مقایسه با فصل گذشته',
    notes:
      'چهار عدد را پشت‌سرهم نخوانید؛ فقط «۹۶٪ به‌موقع» و «۲٫۳ روز» را بگویید. در پرسش‌وپاسخ، ۱۲٬۴۰۰ محموله را می‌توانید نشان دهید.',
    narration:
      'در مجموع، دوازده هزار و چهارصد محموله جابه‌جا شد؛ نود و شش درصد آن‌ها در زمان مقرر تحویل داده شد و میانگین زمان تحویل به دو و سه دهم روز رسید.',
    duration: 12,
    autoDuration: true,
    stats: [
      { label: 'محموله‌ی جابه‌جاشده', value: '۱۲٬۴۰۰', hint: '۱۸٪ رشد فصلی', icon: 'box' },
      { label: 'تحویل به‌موقع', value: '۹۶٪', hint: '۳٪ بهبود', icon: 'check' },
      { label: 'میانگین زمان تحویل', value: '۲٫۳', hint: 'روز کاری', icon: 'clock' },
      { label: 'رضایت مشتریان', value: '۴٫۶', hint: 'از ۵', icon: 'star' },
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
  // نمونه‌ی پیش‌فرض، زوم کارت‌ها را روشن نشان می‌دهد؛ پروژه‌های ذخیره‌شده‌ی
  // قبلی بدون این فیلد همان ظاهر قبل را دارند (پیش‌فرض ۰ است).
  motion: { easing: 'smooth', radius: 1, cardZoom: 0.7 },
  showProgress: true,
  // زیرنویس رنگی از ۱٫۹۲٫۰ پیش‌فرض روشن است (پروژه‌های قدیمی بدون این کلید
  // همان زیرنویس ساده‌ی قبل را می‌گیرند)
  caption: { ...DEFAULT_CAPTION_STYLE, colorize: true, autoEmoji: true },
  watermark: true,
  media: [
    { id: 'truck', name: 'جاده و ناوگان', src: '/media/truck.jpg' },
    { id: 'port', name: 'بندر و کانتینر', src: '/media/port.jpg' },
    { id: 'warehouse', name: 'انبار مرکزی', src: '/media/warehouse.jpg' },
  ],
  narration: {
    enabled: true,
    // از ۱٫۹۲٫۰: مدل درون‌مرورگر (بدون سرور) پیش‌فرض است
    engine: 'local',
    serverUrl: 'http://127.0.0.1:8765',
    serverVoice: null,
    exaggeration: 0.45,
    temperature: 0.6,
    voiceURI: null,
    rate: 1,
    pitch: 1,
    volume: 1,
    captions: true,
    diacritize: true,
    prewarm: true,
    speechPrep: true,
    tone: 'natural',
    smartPauses: true,
  },
  scenes,
};

export function createDemoProject(): Project {
  return {
    ...DEMO_PROJECT,
    scenes: withAutoDuration(rate, scenes),
  };
}
