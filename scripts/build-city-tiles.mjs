/**
 * ساخت «بسته‌ی محلی کاشی‌های نقشه» برای شهرها.
 *
 * چرا؟ برنامه نباید برای نقشه به سرویس بیرونی وابسته باشد. این اسکریپت
 * کاشی‌های خیابانی هر شهر را یک‌بار می‌گیرد و داخل خود مخزن ذخیره می‌کند:
 *
 *   public/tiles/<z>/<x>/<y>.png      ← کاشی‌ها (کش جهانی، مستقل از شهر)
 *   public/tiles/index.json           ← فهرست/پوشش برای بارگذاری در برنامه
 *
 * برنامه اول از همین فایل‌های محلی نقشه می‌سازد (`src/lib/tileBundle.ts`) و
 * فقط کاشی‌های بیرون بسته را از شبکه می‌گیرد. یعنی پخش نقشه در شهرهای بسته
 * کاملاً آفلاین است.
 *
 * نمونه‌ها:
 *   node scripts/build-city-tiles.mjs                      # شهرهای پیش‌فرض، زوم ۱۲ تا ۱۶
 *   node scripts/build-city-tiles.mjs --zooms 12,13,14,15,16 --radius 3
 *   node scripts/build-city-tiles.mjs --cities tehran,mashhad --zooms 15,16
 *   node scripts/build-city-tiles.mjs --city "بوشهر:28.92:50.83"
 *   node scripts/build-city-tiles.mjs --dry-run            # فقط شمارش
 *
 * نکته‌ی حقوقی: کاشی‌های OpenStreetMap تحت ODbL هستند و «© OpenStreetMap
 * contributors» باید حفظ شود؛ خود اسکریپت هم این نسبت را در index.json
 * می‌نویسد. کاربرد تجاری سنگین باید از CDN خودتان یا Esri (با کلید) استفاده کند.
 */
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const flag = (name, fallback = null) => {
  const index = args.indexOf(`--${name}`);
  return index >= 0 && args[index + 1] && !args[index + 1].startsWith('--')
    ? args[index + 1]
    : fallback;
};
const has = (name) => args.includes(`--${name}`);

const OUT_DIR = path.resolve(process.cwd(), flag('out', 'public/tiles'));
const ZOOMS = flag('zooms', '12,13,14,15,16')
  .split(',')
  .map((value) => Number(value.trim()))
  .filter((value) => Number.isFinite(value) && value >= 1 && value <= 19)
  .sort((a, b) => a - b);
const RADIUS_KM = Number(flag('radius', '3'));
const CONCURRENCY = Math.max(1, Math.min(8, Number(flag('concurrency', '3'))));
const DRY_RUN = has('dry-run');
const FRESH = has('fresh');
const TEMPLATE = flag('source', 'https://tile.openstreetmap.org/{z}/{x}/{y}.png');
const USER_AGENT =
  flag('ua', 'present-studio-tile-baker/1.0 (+https://github.com/sajadk2040-create/present-studio)');

/** شهرهای پیش‌فرض: همان شهرهایی که در پروژه استفاده می‌شوند */
const DEFAULT_CITIES = [
  { slug: 'tehran', name: 'تهران', lat: 35.6892, lon: 51.389 },
  { slug: 'mashhad', name: 'مشهد', lat: 36.2972, lon: 59.6067 },
  { slug: 'isfahan', name: 'اصفهان', lat: 32.6539, lon: 51.666 },
  { slug: 'shiraz', name: 'شیراز', lat: 29.5918, lon: 52.5837 },
  { slug: 'tabriz', name: 'تبریز', lat: 38.0962, lon: 46.2738 },
  { slug: 'bandar-abbas', name: 'بندرعباس', lat: 27.1832, lon: 56.2666 },
  { slug: 'ahvaz', name: 'اهواز', lat: 31.3183, lon: 48.6706 },
  { slug: 'rasht', name: 'رشت', lat: 37.2808, lon: 49.5832 },
];

function parseCities() {
  const explicit = flag('cities', null);
  const extra = [];
  for (let index = 0; index < args.length; index += 1) {
    if (args[index] === '--city' && args[index + 1]) {
      const [name, lat, lon] = args[index + 1].split(':');
      if (name && Number(lat) && Number(lon)) {
        extra.push({
          slug: name.trim().replace(/\s+/g, '-'),
          name: name.trim(),
          lat: Number(lat),
          lon: Number(lon),
        });
      }
    }
  }
  let base = DEFAULT_CITIES;
  if (explicit) {
    const wanted = explicit.split(',').map((value) => value.trim().toLowerCase());
    base = DEFAULT_CITIES.filter((city) => wanted.includes(city.slug));
    if (!base.length) base = DEFAULT_CITIES;
  }
  return [...base, ...extra];
}

const longitudeToX = (lon, z) => Math.floor(((lon + 180) / 360) * 2 ** z);
const latitudeToY = (lat, z) => {
  const rad = (lat * Math.PI) / 180;
  return Math.floor(
    ((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * 2 ** z,
  );
};

/** پوشش کاشی‌های هر شهر در هر زوم (مستطیل) */
function cityRects(city) {
  const rects = [];
  for (const z of ZOOMS) {
    const latDelta = RADIUS_KM / 111;
    const lonDelta = RADIUS_KM / (111 * Math.max(0.2, Math.cos((city.lat * Math.PI) / 180)));
    const minX = longitudeToX(city.lon - lonDelta, z);
    const maxX = longitudeToX(city.lon + lonDelta, z);
    const minY = latitudeToY(city.lat + latDelta, z);
    const maxY = latitudeToY(city.lat - latDelta, z);
    rects.push({ city: city.slug, z, minX, minY, maxX, maxY });
  }
  return rects;
}

function tileUrl(z, x, y) {
  return TEMPLATE.replace('{z}', String(z)).replace('{x}', String(x)).replace('{y}', String(y));
}

const tilePath = (z, x, y) => path.join(OUT_DIR, String(z), String(x), `${y}.png`);

async function downloadTile(z, x, y, attempt = 0) {
  const target = tilePath(z, x, y);
  if (!FRESH && fs.existsSync(target) && fs.statSync(target).size > 512) return 'skip';
  const response = await fetch(tileUrl(z, x, y), {
    headers: { 'User-Agent': USER_AGENT, Accept: 'image/png,image/*' },
    redirect: 'follow',
  });
  if (!response.ok) {
    if (attempt < 3) {
      await new Promise((resolve) => setTimeout(resolve, 800 * (attempt + 1)));
      return downloadTile(z, x, y, attempt + 1);
    }
    throw new Error(`HTTP ${response.status} برای ${z}/${x}/${y}`);
  }
  const buffer = Buffer.from(await response.arrayBuffer());
  if (buffer.length < 100) throw new Error(`پاسخ خالی برای ${z}/${x}/${y}`);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, buffer);
  return 'ok';
}

async function run() {
  const cities = parseCities();
  const coverage = cities.flatMap(cityRects);
  const tiles = new Map();
  for (const rect of coverage) {
    for (let x = rect.minX; x <= rect.maxX; x += 1) {
      for (let y = rect.minY; y <= rect.maxY; y += 1) {
        tiles.set(`${rect.z}/${x}/${y}`, { z: rect.z, x, y });
      }
    }
  }

  console.log(
    `شهرها: ${cities.length} · زوم‌ها: ${ZOOMS.join(',')} · شعاع: ${RADIUS_KM}km · کاشی‌ها: ${tiles.size}`,
  );
  if (DRY_RUN) {
    console.log('dry-run: چیزی دانلود نشد.');
    return;
  }

  const list = [...tiles.values()];
  let done = 0;
  let saved = 0;
  let skipped = 0;
  const failures = [];

  const worker = async () => {
    for (;;) {
      const item = list.shift();
      if (!item) return;
      try {
        const result = await downloadTile(item.z, item.x, item.y);
        if (result === 'ok') saved += 1;
        else skipped += 1;
      } catch (error) {
        failures.push(`${item.z}/${item.x}/${item.y}: ${error.message}`);
      }
      done += 1;
      if (done % 25 === 0 || done === tiles.size) {
        console.log(`  ${done}/${tiles.size} (تازه: ${saved}، از قبل: ${skipped})`);
      }
    }
  };

  await Promise.all(Array.from({ length: CONCURRENCY }, worker));

  // اندازه‌ی بسته — از روی دیسک و برای همه‌ی زوم‌های موجود، نه فقط زوم‌های این اجرا
  let bytes = 0;
  let count = 0;
  const zoomDirs = fs.existsSync(OUT_DIR)
    ? fs
        .readdirSync(OUT_DIR)
        .map((entry) => Number(entry))
        .filter((value) => Number.isInteger(value) && value >= 1 && value <= 19)
    : [];
  for (const z of zoomDirs) {
    const dir = path.join(OUT_DIR, String(z));
    for (const xEntry of fs.readdirSync(dir)) {
      const xDir = path.join(dir, xEntry);
      if (!fs.statSync(xDir).isDirectory()) continue;
      for (const file of fs.readdirSync(xDir)) {
        if (!file.endsWith('.png')) continue;
        bytes += fs.statSync(path.join(xDir, file)).size;
        count += 1;
      }
    }
  }

  /**
   * فهرست، «افزایشی» ساخته می‌شود (از ۲٫۰٫۵).
   * پیش‌تر اجرای محدود (مثلاً فقط شیراز) فهرست را از نو می‌نوشت و بقیه‌ی
   * شهرها پوشش‌شان را از دست می‌دادند، در حالی که کاشی‌هایشان روی دیسک بود.
   * حالا شهرها و مستطیل‌های پوشش با فهرست قبلی ادغام می‌شوند و برای هر
   * شهر/زوم، بزرگ‌ترین مستطیل نگه داشته می‌شود.
   */
  const indexPath = path.join(OUT_DIR, 'index.json');
  let previous = null;
  try {
    previous = JSON.parse(fs.readFileSync(indexPath, 'utf8'));
  } catch {
    previous = null;
  }
  const mergedCities = Array.isArray(previous?.cities) ? [...previous.cities] : [];
  for (const city of cities) {
    const entry = { slug: city.slug, name: city.name, lat: city.lat, lon: city.lon };
    const at = mergedCities.findIndex((item) => item.slug === city.slug);
    if (at >= 0) mergedCities[at] = entry;
    else mergedCities.push(entry);
  }
  const coverageKey = (rect) => `${rect.city}|${rect.z}`;
  const coverageMap = new Map();
  for (const rect of Array.isArray(previous?.coverage) ? previous.coverage : []) {
    coverageMap.set(coverageKey(rect), rect);
  }
  for (const rect of coverage) {
    const before = coverageMap.get(coverageKey(rect));
    coverageMap.set(
      coverageKey(rect),
      before
        ? {
            city: rect.city,
            z: rect.z,
            minX: Math.min(before.minX, rect.minX),
            minY: Math.min(before.minY, rect.minY),
            maxX: Math.max(before.maxX, rect.maxX),
            maxY: Math.max(before.maxY, rect.maxY),
          }
        : rect,
    );
  }
  const mergedCoverage = [...coverageMap.values()].sort(
    (a, b) => a.city.localeCompare(b.city) || a.z - b.z,
  );

  const manifest = {
    version: 1,
    generatedAt: new Date().toISOString(),
    source: TEMPLATE,
    attribution: '© OpenStreetMap contributors',
    minZoom: zoomDirs.length ? Math.min(...zoomDirs) : Math.min(...ZOOMS),
    maxZoom: zoomDirs.length ? Math.max(...zoomDirs) : Math.max(...ZOOMS),
    tileCount: count,
    sizeBytes: bytes,
    cities: mergedCities,
    coverage: mergedCoverage,
  };
  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.writeFileSync(indexPath, `${JSON.stringify(manifest, null, 2)}\n`);

  console.log(
    `تمام شد: ${count} کاشی، ${(bytes / (1024 * 1024)).toFixed(1)} مگابایت، ${failures.length} خطا`,
  );
  if (failures.length) console.log(failures.slice(0, 10).join('\n'));
  console.log('فهرست: ' + path.relative(process.cwd(), path.join(OUT_DIR, 'index.json')));
}

run().catch((error) => {
  console.error('خطا:', error.message);
  process.exit(1);
});
