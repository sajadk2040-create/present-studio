import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { project } from '../lib/geo';
import { DEFAULT_TILE_SOURCE, tileCache } from '../lib/tiles';
import { CITY_MAP } from '../data/cities';
import { toFa } from '../lib/timeline';
import { CityPicker } from './CityPicker';
import { CloseIcon, MinusIcon, PlusIcon, TargetIcon } from './icons';

export interface PickedPoint {
  lat: number;
  lon: number;
  label: string;
}

interface StreetPickerProps {
  open: boolean;
  title: string;
  hint: string;
  /** مرکز شروع نقشه */
  initial: { lat: number; lon: number };
  /** حداکثر تعداد نقطه (۱ برای محدوده/مکان، ۲ برای مبدأ و مقصد) */
  maxPoints: 1 | 2;
  initialLabels: string[];
  onClose: () => void;
  onApply: (points: PickedPoint[]) => void;
}

const MIN_ZOOM = 4;
const MAX_ZOOM = 18;

function unproject(x: number, y: number): { lat: number; lon: number } {
  const lon = x * 360 - 180;
  const n = Math.PI * (1 - 2 * y);
  const lat = (Math.atan(Math.sinh(n)) * 180) / Math.PI;
  return { lat, lon };
}

/** نقشه‌ی خیابانی تعاملی برای انتخاب مبدأ/مقصد یا نقطه‌ی هدف با کلیک */
export function StreetPicker({
  open,
  title,
  hint,
  initial,
  maxPoints,
  initialLabels,
  onClose,
  onApply,
}: StreetPickerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const [size, setSize] = useState({ w: 880, h: 520 });
  const [center, setCenter] = useState(() => {
    const point = project(initial.lon, initial.lat);
    return { x: point.x, y: point.y };
  });
  const [zoom, setZoom] = useState(maxPoints === 2 ? 15 : 14);
  const [points, setPoints] = useState<PickedPoint[]>([]);
  const [labels, setLabels] = useState<string[]>(
    initialLabels.length ? initialLabels : ['مبدأ', 'مقصد'],
  );
  const [cityId, setCityId] = useState('shiraz');
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!open) return;
    const point = project(initial.lon, initial.lat);
    setCenter({ x: point.x, y: point.y });
    setPoints([]);
    setLabels((current) => (current.length ? current : initialLabels));
    setTick((value) => value + 1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initial.lat, initial.lon]);

  useEffect(() => tileCache.onLoad(() => setTick((value) => value + 1)), []);

  useEffect(() => {
    if (!open) return;
    const element = wrapRef.current;
    if (!element) return;
    const measure = () => {
      const rect = element.getBoundingClientRect();
      if (rect.width > 200) {
        setSize({ w: Math.round(rect.width), h: Math.max(320, Math.round(rect.width * 0.56)) });
      }
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [open]);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const dpr = Math.min(2, typeof window === 'undefined' ? 1 : window.devicePixelRatio || 1);
    canvas.width = Math.round(size.w * dpr);
    canvas.height = Math.round(size.h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#070b12';
    ctx.fillRect(0, 0, size.w, size.h);

    const scale = 256 * Math.pow(2, zoom);
    const tiles = Math.pow(2, zoom);
    const worldPerPx = 1 / scale;
    const left = center.x - (size.w / 2) * worldPerPx;
    const top = center.y - (size.h / 2) * worldPerPx;
    const right = center.x + (size.w / 2) * worldPerPx;
    const bottom = center.y + (size.h / 2) * worldPerPx;
    const x0 = Math.floor(left * tiles);
    const x1 = Math.floor(right * tiles);
    const y0 = Math.max(0, Math.floor(top * tiles));
    const y1 = Math.min(tiles - 1, Math.floor(bottom * tiles));

    for (let tx = x0; tx <= x1; tx += 1) {
      const wrapped = ((tx % tiles) + tiles) % tiles;
      for (let ty = y0; ty <= y1; ty += 1) {
        const image = tileCache.get(DEFAULT_TILE_SOURCE, zoom, wrapped, ty);
        const sx = (tx / scale - center.x) * scale + size.w / 2;
        const sy = (ty / scale - center.y) * scale + size.h / 2;
        if (image) ctx.drawImage(image, sx, sy, 256.5, 256.5);
        else {
          ctx.fillStyle = '#0d141d';
          ctx.fillRect(sx, sy, 256, 256);
        }
      }
    }

    const toScreen = (point: PickedPoint) => {
      const world = project(point.lon, point.lat);
      return {
        x: (world.x - center.x) * scale + size.w / 2,
        y: (world.y - center.y) * scale + size.h / 2,
      };
    };

    points.forEach((point, index) => {
      const screen = toScreen(point);
      ctx.save();
      ctx.beginPath();
      ctx.arc(screen.x, screen.y, 26, 0, Math.PI * 2);
      ctx.fillStyle = index === 0 ? 'rgba(56,232,200,0.18)' : 'rgba(255,159,67,0.18)';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(screen.x, screen.y, 8, 0, Math.PI * 2);
      ctx.fillStyle = index === 0 ? '#38e8c8' : '#ff9f43';
      ctx.fill();
      ctx.strokeStyle = '#04070c';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.font = '600 13px Vazirmatn, system-ui, sans-serif';
      ctx.direction = 'rtl';
      ctx.textAlign = 'right';
      ctx.fillStyle = '#e9f2fb';
      ctx.fillText(point.label, screen.x - 18, screen.y - 14);
      ctx.restore();
    });

    ctx.font = '500 11px Vazirmatn, system-ui, sans-serif';
    ctx.direction = 'ltr';
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(233,242,251,0.35)';
    ctx.fillText(DEFAULT_TILE_SOURCE.attribution, size.w - 12, size.h - 12);
  }, [center, points, size, zoom]);

  useEffect(() => {
    if (open) draw();
  }, [open, draw, tick]);

  // چرخ ماوس برای زوم
  useEffect(() => {
    if (!open) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      setZoom((value) =>
        Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, value + (event.deltaY > 0 ? -1 : 1))),
      );
    };
    canvas.addEventListener('wheel', onWheel, { passive: false });
    return () => canvas.removeEventListener('wheel', onWheel);
  }, [open]);

  const dragRef = useRef<{ x: number; y: number; cx: number; cy: number; moved: boolean } | null>(
    null,
  );

  const onPointerDown = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    dragRef.current = { x: event.clientX, y: event.clientY, cx: center.x, cy: center.y, moved: false };
    (event.target as HTMLCanvasElement).setPointerCapture?.(event.pointerId);
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    if (Math.abs(dx) + Math.abs(dy) > 3) drag.moved = true;
    const scale = 256 * Math.pow(2, zoom);
    setCenter({ x: drag.cx - dx / scale, y: drag.cy - dy / scale });
  };

  const onPointerUp = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const drag = dragRef.current;
    dragRef.current = null;
    if (!drag || drag.moved) return;
    const rect = (event.target as HTMLCanvasElement).getBoundingClientRect();
    const px = event.clientX - rect.left;
    const py = event.clientY - rect.top;
    const scale = 256 * Math.pow(2, zoom);
    const world = { x: center.x + (px - size.w / 2) / scale, y: center.y + (py - size.h / 2) / scale };
    const geo = unproject(world.x, world.y);
    setPoints((current) => {
      const next = [...current];
      if (next.length >= maxPoints) next.shift();
      next.push({ lat: geo.lat, lon: geo.lon, label: labels[next.length] ?? `نقطه ${next.length + 1}` });
      return next;
    });
  };

  const jumpToCity = (id: string) => {
    setCityId(id);
    const city = CITY_MAP[id];
    if (!city) return;
    const point = project(city.lon, city.lat);
    setCenter({ x: point.x, y: point.y });
    setZoom(maxPoints === 2 ? 14 : 13);
  };

  if (!open) return null;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal picker-modal"
        role="dialog"
        aria-modal="true"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="modal-head">
          <div>
            <h2>{title}</h2>
            <p>{hint}</p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="بستن">
            <CloseIcon size={18} />
          </button>
        </header>

        <div className="modal-body picker-body">
          <div className="picker-toolbar">
            <div className="picker-city">
              <TargetIcon size={15} />
              <CityPicker value={cityId} onChange={jumpToCity} placeholder="پرش به شهر" />
            </div>
            <div className="picker-zoom">
              <button
                type="button"
                className="icon-btn"
                onClick={() => setZoom((value) => Math.max(MIN_ZOOM, value - 1))}
                aria-label="کوچک‌نمایی"
              >
                <MinusIcon size={16} />
              </button>
              <span className="picker-zoom-value">z{toFa(zoom)}</span>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setZoom((value) => Math.min(MAX_ZOOM, value + 1))}
                aria-label="بزرگ‌نمایی"
              >
                <PlusIcon size={16} />
              </button>
            </div>
            <button
              type="button"
              className="chip-btn"
              onClick={() => setPoints([])}
              disabled={!points.length}
            >
              پاک‌کردن نقطه‌ها
            </button>
          </div>

          <div className="picker-canvas-wrap" ref={wrapRef}>
            <canvas
              ref={canvasRef}
              className="picker-canvas"
              style={{ width: size.w, height: size.h }}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={() => {
                dragRef.current = null;
              }}
            />
            <div className="picker-badge">
              {points.length < maxPoints
                ? `روی نقشه کلیک کنید: ${labels[points.length] ?? 'نقطه‌ی بعدی'}`
                : 'هر دو نقطه انتخاب شد'}
            </div>
          </div>

          <div className="picker-labels">
            {Array.from({ length: maxPoints }).map((_, index) => (
              <label className="mini-field" key={index}>
                <span>{index === 0 ? 'برچسب اول' : 'برچسب دوم'}</span>
                <input
                  className="input"
                  value={labels[index] ?? ''}
                  onChange={(event) => {
                    const value = event.target.value;
                    setLabels((current) => {
                      const next = [...current];
                      next[index] = value;
                      return next;
                    });
                    setPoints((current) =>
                      current.map((point, pointIndex) =>
                        pointIndex === index ? { ...point, label: value } : point,
                      ),
                    );
                  }}
                />
              </label>
            ))}
            <div className="picker-coords">
              {points.map((point, index) => (
                <span key={index} dir="ltr">
                  {point.lat.toFixed(5)}, {point.lon.toFixed(5)}
                </span>
              ))}
            </div>
          </div>
        </div>

        <footer className="modal-foot">
          <button type="button" className="soft-btn" onClick={onClose}>
            انصراف
          </button>
          <button
            type="button"
            className="primary-btn"
            disabled={points.length < maxPoints}
            onClick={() =>
              onApply(
                points.map((point, index) => ({
                  ...point,
                  label: (labels[index] ?? point.label).trim(),
                })),
              )
            }
          >
            ثبت نقطه‌ها
          </button>
        </footer>
      </div>
    </div>
  );
}
