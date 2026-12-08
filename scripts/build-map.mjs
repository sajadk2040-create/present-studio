/**
 * ساخت داده‌ی سبک نقشه‌ی ایران.
 *
 * منبع ترجیحی: Natural Earth 10m admin-1 (مالکیت عمومی / Public Domain)
 *   git clone --depth 1 --filter=blob:none --no-checkout https://github.com/nvkelso/natural-earth-vector
 *   cd natural-earth-vector && git sparse-checkout init --no-cone
 *   git sparse-checkout set geojson/ne_10m_admin_1_states_provinces.geojson && git checkout
 *
 * اجرا:
 *   NE_GEOJSON=/path/to/ne_10m_admin_1_states_provinces.geojson npm run map:build
 *
 * اگر مسیر داده‌ی Natural Earth موجود نباشد، از بسته‌ی npm «iran-geojson» استفاده می‌شود
 * (داده‌ی جایگزین، استان خراسان جنوبی را ندارد).
 *
 * خروجی: public/data/iran-provinces.json
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);

const TOLERANCE = Number(process.env.MAP_TOLERANCE ?? 0.008);
const MIN_AREA = Number(process.env.MAP_MIN_AREA ?? 0.004);

const NE_PATH =
  process.env.NE_GEOJSON ??
  process.argv[2] ??
  path.join(process.cwd(), 'data-src', 'ne_10m_admin_1_states_provinces.geojson');

const hasNE = fs.existsSync(NE_PATH);

function stripProvincePrefix(name) {
  return String(name ?? '')
    .replace(/^استان\s+/, '')
    .trim();
}

function loadSource() {
  if (hasNE) {
    const geojson = JSON.parse(fs.readFileSync(NE_PATH, 'utf8'));
    const features = geojson.features.filter(
      (feature) => feature.properties?.adm0_a3 === 'IRN',
    );
    return {
      source: 'Natural Earth 10m admin-1 states/provinces (public domain)',
      features: features.map((feature) => ({
        id: feature.properties.adm1_code,
        name: stripProvincePrefix(feature.properties.name_fa) || feature.properties.name,
        geometry: feature.geometry,
      })),
    };
  }

  const npmPath = path.join(
    path.dirname(require.resolve('iran-geojson/package.json')),
    'iran-provinces-cities.geojson',
  );
  const geojson = JSON.parse(fs.readFileSync(npmPath, 'utf8'));
  return {
    source: 'npm iran-geojson (MIT) — جایگزین',
    features: geojson.features
      .filter((feature) => feature.properties?.type === 'province')
      .map((feature) => ({
        id: feature.properties.id,
        name: feature.properties.name,
        geometry: feature.geometry,
      })),
  };
}

// فاصله‌ی عمود نقطه از پاره‌خط (در فضای طول/عرض جغرافیایی)
function perpendicularDistance(p, a, b) {
  const [x, y] = p;
  const [x1, y1] = a;
  const [x2, y2] = b;
  const dx = x2 - x1;
  const dy = y2 - y1;
  if (dx === 0 && dy === 0) return Math.hypot(x - x1, y - y1);
  const t = ((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy);
  const clamped = Math.max(0, Math.min(1, t));
  return Math.hypot(x - (x1 + clamped * dx), y - (y1 + clamped * dy));
}

function simplify(points, tolerance) {
  if (points.length <= 2) return points;
  const first = points[0];
  const last = points[points.length - 1];
  let index = -1;
  let maxDist = 0;
  for (let i = 1; i < points.length - 1; i += 1) {
    const dist = perpendicularDistance(points[i], first, last);
    if (dist > maxDist) {
      maxDist = dist;
      index = i;
    }
  }
  if (maxDist > tolerance) {
    const left = simplify(points.slice(0, index + 1), tolerance);
    const right = simplify(points.slice(index), tolerance);
    return left.slice(0, -1).concat(right);
  }
  return [first, last];
}

function ringArea(ring) {
  let sum = 0;
  for (let i = 0; i < ring.length - 1; i += 1) {
    sum += ring[i][0] * ring[i + 1][1] - ring[i + 1][0] * ring[i][1];
  }
  return Math.abs(sum / 2);
}

function ringCentroid(ring) {
  let cx = 0;
  let cy = 0;
  let area = 0;
  for (let i = 0; i < ring.length - 1; i += 1) {
    const [x0, y0] = ring[i];
    const [x1, y1] = ring[i + 1];
    const cross = x0 * y1 - x1 * y0;
    area += cross;
    cx += (x0 + x1) * cross;
    cy += (y0 + y1) * cross;
  }
  area *= 0.5;
  if (Math.abs(area) < 1e-12) {
    const [x, y] = ring[0];
    return { cx: x, cy: y, area: 0 };
  }
  return { cx: cx / (6 * area), cy: cy / (6 * area), area: Math.abs(area) };
}

function processRing(rawRing) {
  const rounded = rawRing.map((coord) => [
    Number(coord[0].toFixed(3)),
    Number(coord[1].toFixed(3)),
  ]);
  const deduped = rounded.filter((point, index) => {
    if (index === 0) return true;
    const prev = rounded[index - 1];
    return point[0] !== prev[0] || point[1] !== prev[1];
  });
  if (deduped.length < 4) return null;
  const simplified = simplify(deduped, TOLERANCE);
  if (simplified.length < 4) return null;
  if (ringArea(simplified) < MIN_AREA) return null;
  const first = simplified[0];
  const last = simplified[simplified.length - 1];
  if (first[0] !== last[0] || first[1] !== last[1]) simplified.push(first);
  return simplified;
}

const { source, features: rawFeatures } = loadSource();
const features = [];
const seen = new Set();
let bbox = [Infinity, Infinity, -Infinity, -Infinity];

for (const raw of rawFeatures) {
  if (!raw.id || seen.has(raw.id)) continue;
  seen.add(raw.id);

  const polygons =
    raw.geometry.type === 'Polygon'
      ? [raw.geometry.coordinates]
      : raw.geometry.type === 'MultiPolygon'
        ? raw.geometry.coordinates
        : [];

  const rings = [];
  let best = { cx: 0, cy: 0, area: -1 };

  for (const polygon of polygons) {
    for (let i = 0; i < polygon.length; i += 1) {
      const ring = processRing(polygon[i]);
      if (!ring) continue;
      if (i > 0) continue; // حفره‌ها را رسم نمی‌کنیم
      rings.push(ring);
      const centroid = ringCentroid(ring);
      if (centroid.area > best.area) best = centroid;
      for (const [lon, lat] of ring) {
        bbox = [
          Math.min(bbox[0], lon),
          Math.min(bbox[1], lat),
          Math.max(bbox[2], lon),
          Math.max(bbox[3], lat),
        ];
      }
    }
  }

  if (!rings.length) continue;

  features.push({
    type: 'Feature',
    properties: {
      id: raw.id,
      name: raw.name,
      cx: Number(best.cx.toFixed(3)),
      cy: Number(best.cy.toFixed(3)),
    },
    geometry: {
      type: 'MultiPolygon',
      coordinates: rings.map((ring) => [ring]),
    },
  });
}

features.sort((a, b) => a.properties.name.localeCompare(b.properties.name, 'fa'));

const output = {
  type: 'FeatureCollection',
  meta: {
    source,
    attribution: hasNE ? 'Natural Earth (public domain)' : 'iran-geojson (MIT)',
    bbox,
  },
  features,
};

const outDir = path.join(process.cwd(), 'public', 'data');
fs.mkdirSync(outDir, { recursive: true });
const outFile = path.join(outDir, 'iran-provinces.json');
fs.writeFileSync(outFile, JSON.stringify(output));

let points = 0;
for (const feature of features) {
  for (const polygon of feature.geometry.coordinates) {
    for (const ring of polygon) points += ring.length;
  }
}
const sizeKb = (fs.statSync(outFile).size / 1024).toFixed(1);
console.log(
  `✔ ${features.length} استان، ${points.toLocaleString('en-US')} نقطه، ${sizeKb} کیلوبایت → public/data/iran-provinces.json`,
);
console.log(`  منبع: ${source}`);
