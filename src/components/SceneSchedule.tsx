import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import type { Scene } from '../types';
import { KIND_LABEL } from './primitives';
import { LayerEditor } from './SceneLayerRows';
import {
  ITEM_DURATION_MIN,
  MAP_WINDOW_MIN,
  SCENE_DURATION_MAX,
  SCENE_DURATION_MIN,
  layerCustomDuration,
  layerHasCustomTiming,
  layerStart,
  layerVisible,
  sceneLayers,
  withLayerDuration,
  withLayerStart,
  withSceneDurationValue,
  withSceneWindow,
  type SceneLayer,
} from '../lib/layers';
import { toFa } from '../lib/timeline';

/**
 * نوارِ زمانِ «همین صحنه» (۲٫۰٫۴۸).
 *
 * خواستهٔ کاربر: «نوار تایم‌لاین را برای هر صحنه مجزا کن و هر المانِ صحنه را در
 * یک ردیف بگذار، و خودم به‌صورتِ افقی بتوانم محلِ ظاهر شدنش روی صحنه را تنظیم
 * کنم». هم‌چنین دکمه‌های «پشتِ سرِ هم / همه هم‌زمان» حذف شدند: ترتیب دستِ
 * کاربر است، نه دکمه.
 *
 * محورِ افقی = زمانِ همین صحنه (۰ سمتِ راست، پایان سمتِ چپ). هر ردیف یک المان
 * است؛ نوارش را می‌کشی تا زمانِ ورودش جابه‌جا شود و لبهٔ پایانش را می‌کشی تا
 * مدتِ نمایشش عوض شود. خط‌کش با اعدادِ ثانیه، تنها جایی است که زمانِ پخش را
 * جابه‌جا می‌کند (تا اسکرول، پخش را نبرد).
 *
 * ۲٫۰٫۵۱ — چهار ایرادِ کاربر روی همین نوار:
 *  ۱) «ردیفِ نقشه قابلِ جابه‌جایی نیست»: گرفتنِ اشاره‌گر (pointer capture) و
 *     شنوندهٔ پنجره‌ای، تا کشیدن با بیرون رفتنِ نشانگر از ردیف قطع نشود؛ کلِ
 *     سرِ ردیف هم دستهٔ کشیدن است.
 *  ۲) «کلیک روی هر المان تنظیماتش را باز کند»: ویرایشگرِ همان المان مستقیم زیرِ
 *     ردیف‌ها با تیترِ نامش باز می‌شود و خودش را به دید می‌آورد.
 *  ۳) «خطِ زمان روی همهٔ ردیف‌ها»: یک خطِ سراسری روی خط‌کش + همهٔ ردیف‌ها.
 *  ۴) «کشیدن به خطِ زمان اسنپ شود»: نزدیکِ خطِ پخش/شروع/پایان، ۸ پیکسل اسنپ.
 */
export interface SceneScheduleProps {
  scene: Scene;
  sceneStart: number;
  duration: number;
  time: number;
  selectedLayers: string[];
  onSelectLayers: (ids: string[]) => void;
  onChange: (scene: Scene) => void;
  onSeek: (time: number) => void;
  /** بزرگ‌نماییِ محور (۱ = اندازهٔ کامل) — از اسلایدرِ نوارِ زمان می‌آید */
  zoom?: number;
  /** رفتن به پنلِ «تنظیماتِ صحنه» از کارتِ ردیفِ اول (۲٫۰٫۵۴) */
  onOpenSceneSettings?: () => void;
  /**
   * باز کردنِ تنظیماتِ ردیف در پنلِ کنارِ برنامه (۲٫۰٫۵۸).
   * خواستهٔ کاربر: «با کلیک روی هر ردیف، تنظیماتش در همین پنل سمت چپ ظاهر شود».
   * بنابراین ویرایشگرِ زیرِ ردیف‌ها برداشته شد و همین‌جا خبر می‌دهیم.
   */
  onOpenLayerSettings?: (layerId: string) => void;
}

/**
 * اسنپِ زمان به «خطِ زمان» (۲٫۰٫۵۱): اگر لبهٔ کشیده‌شده به اندازهٔ ۸ پیکسل به
 * خطِ پخش، شروعِ صحنه یا پایانِ صحنه نزدیک باشد، دقیقاً روی همان می‌نشیند؛
 * وگرنه گامِ یک‌دهمِ ثانیه. ۸ پیکسل با `pxPerSecond` به ثانیه تبدیل می‌شود تا
 * در هر بزرگ‌نمایی حسِ یکسانی داشته باشد.
 */
function snapSeconds(value: number, pxPerSecond: number, anchors: number[]): number {
  const tolerance = 8 / Math.max(1, pxPerSecond);
  let best = value;
  let bestDelta = tolerance;
  for (const anchor of anchors) {
    const delta = Math.abs(anchor - value);
    if (delta <= bestDelta) {
      bestDelta = delta;
      best = anchor;
    }
  }
  return Math.round(best * 10) / 10;
}

/** گامِ مناسب برای اعدادِ خط‌کش، بر اساسِ مدتِ صحنه */
function rulerStep(duration: number): number {
  if (duration <= 4) return 0.5;
  if (duration <= 10) return 1;
  if (duration <= 24) return 2;
  if (duration <= 60) return 5;
  if (duration <= 180) return 15;
  return 30;
}

export function SceneSchedule({
  scene,
  sceneStart,
  duration,
  time,
  selectedLayers,
  onSelectLayers,
  onChange,
  onSeek,
  zoom = 1,
  onOpenSceneSettings,
  onOpenLayerSettings,
}: SceneScheduleProps) {
  /**
   * فقط المان‌های قابلِ جابه‌جایی و زمان‌بندی (۲٫۰٫۶۱).
   *
   * خواستهٔ کاربر: «در تایم‌لاین ردیفِ کل صحنه و همچنین تخته‌ی داشبورد که
   * مقابلش نوشته ثابت، موارد این‌چنینی در تایم‌لاین نباشد؛ تنها المان‌های
   * قابلِ جابه‌جایی و زمان‌بندی». پس ردیفِ «کل صحنه» (`scope === 'scene'`) و
   * ردیف‌های غیرقابلِ‌ویرایش (عنوان/رسانه/آیتم‌های خودکار) حذف می‌شوند. ردیفِ
   * «کلِ نقشه» می‌ماند، چون پنجرهٔ نمایشِ نقشه واقعاً جابه‌جا/زمان‌بندی می‌شود.
   */
  const layers = useMemo(
    () => sceneLayers(scene).filter((layer) => layer.editable && layer.scope !== 'scene'),
    [scene],
  );
  const local = Math.max(0, Math.min(duration, time - sceneStart));
  const activeId = selectedLayers[selectedLayers.length - 1] ?? null;
  /**
   * ردیفِ فعال فقط برای نشانه‌گذاریِ ردیف استفاده می‌شود؛ تنظیماتش در پنلِ
   * کنارِ برنامه باز می‌شود (۲٫۰٫۵۸) و ویرایشگرِ داخلی برداشته شد.
   */
  /**
   * وضعیتِ کشیدنِ نوار (۲٫۰٫۵۱). عددهای شروع/مدت همان لحظهٔ گرفتنِ نوار نگه
   * داشته می‌شوند تا هر `pointermove` نسبت به مبدأ حساب شود، نه نسبت به
   * فریمِ قبل (وگرنه کشیدن می‌لرزد یا مضاعف می‌شود).
   */
  const drag = useRef<{
    layer: SceneLayer;
    mode: 'move' | 'end';
    x: number;
    pxPerSecond: number;
    start: number;
    visible: number;
    /** پنجرهٔ نقشه به پایانِ صحنه چسبیده بود؟ (برای کشیدنِ درست) */
    endAnchored: boolean;
  } | null>(null);
  const seekDrag = useRef<{ x: number; moved: boolean } | null>(null);
  const rulerRef = useRef<HTMLDivElement>(null);
  /** کشیدن جاری؛ با تغییرش شنونده‌های پنجره وصل/قطع می‌شوند */
  const [dragId, setDragId] = useState<string | null>(null);
  /**
   * آخرین مقادیرِ رندر برای شنونده‌های پنجره‌ای: تابعِ ساختِ شنونده نباید با هر
   * فریم دوباره ساخته شود ولی باید صحنهٔ تازه را ببیند.
   */
  const latest = useRef({ scene, duration, local, onChange });
  latest.current = { scene, duration, local, onChange };

  /** لایه‌هایی که زمانشان با کشیدنِ نوار عوض می‌شود (نقشه، المان‌ها و آیتم‌ها) */

  const startOf = (layer: SceneLayer) => layerStart(scene, layer, duration);

  const visibleOf = (layer: SceneLayer) => layerVisible(scene, layer, duration);

  /**
   * یک قدم از کشیدن، بر اساسِ موقعیتِ افقیِ اشاره‌گر (۲٫۰٫۵۱).
   *
   * محور راست‌به‌چپ است: کشیدن به چپ = جلوتر در زمان. مقدار هم به خطِ زمان
   * (خطِ پخش، شروع و پایانِ صحنه) اسنپ می‌شود.
   */
  const applyDrag = (clientX: number) => {
    const state = drag.current;
    if (!state) return;
    const live = latest.current;
    const delta = -(clientX - state.x) / state.pxPerSecond;
    const anchors = [0, live.duration, live.local];
    /**
     * ردیفِ «کل صحنه» (۲٫۰٫۵۴): کشیدنِ افقی، زمانِ صحنه را کم/زیاد می‌کند.
     * کشیدن به چپ = زمانِ بیشتر (محور راست‌به‌چپ است)؛ لبه و بدنهٔ نوار هر دو
     * همین کار را می‌کنند تا گرفتنش آسان باشد.
     */
    if (state.layer.scope === 'scene') {
      const next = snapSeconds(state.visible + delta, state.pxPerSecond, [live.duration, live.local]);
      const duration = Math.min(
        SCENE_DURATION_MAX,
        Math.max(SCENE_DURATION_MIN, Math.round(next * 10) / 10),
      );
      live.onChange(withSceneDurationValue(live.scene, duration));
      return;
    }
    if (state.mode === 'move') {
      const next = snapSeconds(state.start + delta, state.pxPerSecond, anchors);
      /**
       * نقشه (۲٫۰٫۵۲): خواستهٔ کاربر «زمانِ شروع شدنش با کشیدن جابه‌جا شود» —
       * پس طولِ پنجره حفظ می‌شود و فقط اگر از پایانِ صحنه بزند کوتاه می‌شود؛
       * با برگشتن به عقب هم دوباره به همان طولِ اول برمی‌گردد (قبلاً هر بار
       * ذره‌ای کوتاه‌تر می‌ماند).
       */
      if (state.layer.kind === 'map') {
        const start = Math.min(live.duration - MAP_WINDOW_MIN, Math.max(0, next));
        /**
         * دو حالتِ طبیعی (۲٫۰٫۵۲):
         *  • پنجره به پایانِ صحنه چسبیده بود (حالتِ پیش‌فرض) ⇒ چسبیده می‌ماند:
         *    کشیدن به عقب دوباره کلِ صحنه را می‌دهد و کشیدن به جلو فقط از سمتِ
         *    پایان کوتاه می‌شود.
         *  • پنجره وسطِ صحنه بود ⇒ با همان طول جابه‌جا می‌شود.
         */
        const duration = state.endAnchored
          ? Math.max(MAP_WINDOW_MIN, live.duration - start)
          : Math.max(MAP_WINDOW_MIN, Math.min(state.visible, live.duration - start));
        live.onChange(withSceneWindow(live.scene, { start, duration }, live.duration));
        return;
      }
      const start = Math.min(live.duration, Math.max(0, next));
      live.onChange(withLayerStart(live.scene, state.layer, start, live.duration));
      return;
    }
    const end = snapSeconds(state.start + state.visible + delta, state.pxPerSecond, anchors);
    const visible = Math.max(ITEM_DURATION_MIN, end - state.start);
    live.onChange(withLayerDuration(live.scene, state.layer, visible, live.duration));
  };
  const applyRef = useRef(applyDrag);
  applyRef.current = applyDrag;

  const beginDrag = (
    event: React.PointerEvent<HTMLElement>,
    layer: SceneLayer,
    mode: 'move' | 'end',
  ) => {
    if (!layer.editable) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    /**
     * پهنای محور از خودِ ردیف خوانده می‌شود، نه از دستهٔ گرفته‌شده: دستهٔ کشیدن
     * هم نوار است و هم سرِ ردیف (۲٫۰٫۵۱) و سرِ ردیف داخلِ `.schedule-bar-area`
     * نیست.
     */
    const host = (event.currentTarget as HTMLElement).closest('.schedule-row') as HTMLElement | null;
    const area = host?.querySelector('.schedule-bar-area') as HTMLElement | null;
    const width = area?.getBoundingClientRect().width || 1;
    drag.current = {
      layer,
      mode,
      x: event.clientX,
      pxPerSecond: Math.max(1, width) / Math.max(0.5, duration),
      start: startOf(layer),
      visible: visibleOf(layer),
      endAnchored: startOf(layer) + visibleOf(layer) >= duration - 0.05,
    };
    /**
     * گرفتنِ اشاره‌گر روی همان دسته: بدونِ این، به‌محضِ اینکه نشانگر از نوارِ
     * باریک بیرون بزند (کشیدنِ کمی کج) رویدادها به عنصرِ دیگر می‌روند و نوار
     * «تکان نمی‌خورد» — همان ایرادِ کاربر.
     */
    try {
      (event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId);
    } catch {
      /* بعضی مرورگرها بدونِ لمسِ واقعی خطا می‌دهند؛ شنوندهٔ پنجره کافی است */
    }
    setDragId(layer.id);
    if (activeId !== layer.id) onSelectLayers([layer.id]);
  };

  /** کشیدن تا وقتی ادامه دارد، حتی اگر نشانگر از نوار بیرون برود */
  useEffect(() => {
    if (!dragId) return;
    const onMove = (event: PointerEvent) => {
      event.preventDefault();
      applyRef.current(event.clientX);
    };
    const onEnd = () => {
      drag.current = null;
      setDragId(null);
    };
    window.addEventListener('pointermove', onMove, { passive: false });
    window.addEventListener('pointerup', onEnd);
    window.addEventListener('pointercancel', onEnd);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onEnd);
      window.removeEventListener('pointercancel', onEnd);
    };
  }, [dragId]);

  /** اسکرولِ افقیِ محور را در حینِ کشیدن قفل می‌کنیم تا نوار از زیرِ انگشت نپرد */
  const moveDrag = (event: React.PointerEvent<HTMLElement>) => {
    const seek = seekDrag.current;
    if (!seek) return;
    if (Math.abs(event.clientX - seek.x) > 2) seek.moved = true;
    if (seek.moved) seekTo(event.clientX);
  };

  const endDrag = () => {
    seekDrag.current = null;
  };

  /** جابه‌جاییِ زمانِ پخش از روی خط‌کش (تنها راهِ seek در این نوار) */
  const seekTo = (clientX: number) => {
    const ruler = rulerRef.current;
    if (!ruler || duration <= 0) return;
    const rect = ruler.getBoundingClientRect();
    const ratio = 1 - (clientX - rect.left) / Math.max(1, rect.width);
    onSeek(sceneStart + Math.min(duration, Math.max(0, ratio * duration)));
  };

  const ticks = useMemo(() => {
    const step = rulerStep(duration);
    const list: number[] = [];
    for (let value = 0; value <= duration + 1e-6; value += step) {
      list.push(Math.round(value * 100) / 100);
    }
    return list;
  }, [duration]);

  const ratio = duration > 0 ? local / duration : 0;

  return (
    <div
      className={`scene-schedule${dragId ? ' is-dragging' : ''}`}
      dir="rtl"
      onPointerMove={moveDrag}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
    >
      {/*
        سرصفحهٔ نوار جمع شد (۲٫۰٫۵۷). خواستهٔ کاربر: «نوارِ تایم‌لاین را جمع و
        جور کنیم، بالای نوار توضیحات را حذف کنیم، هر ردیف عنوانش داخلِ خودش
        باشد و دکمهٔ بازنشانی لازم نیست». پس عنوان/زیرعنوان/توضیحِ بلند و دکمهٔ
        بازنشانی رفتند و نامِ هر ردیف داخلِ نوارِ همان ردیف نوشته می‌شود.
      */}
      <div className={`schedule-scroll${zoom > 1 ? ' is-zoomed' : ''}`}>
        <div className="schedule-canvas" style={{ width: `${Math.max(1, zoom) * 100}%` }}>
          {/* خط‌کش + ردیف‌ها در یک بستر، تا خطِ زمان روی همه‌شان کشیده شود */}
          <div className="schedule-tracks">
            {/* خط‌کش: اعداد سمتِ راست (شروعِ صحنه) و تنها جای جابه‌جاییِ پخش */}
            <div
              className="schedule-ruler"
              ref={rulerRef}
              role="slider"
              tabIndex={0}
              aria-label="جای زمانِ پخش در این صحنه"
              aria-valuemin={0}
              aria-valuemax={Math.round(duration)}
              aria-valuenow={Math.round(local)}
              title="کشیدن روی اعداد، زمانِ پخش را جابه‌جا می‌کند"
              onPointerDown={(event) => {
                event.preventDefault();
                seekDrag.current = { x: event.clientX, moved: false };
                seekTo(event.clientX);
              }}
            >
              {ticks.map((tick) => (
                <span
                  key={`tick-${tick}`}
                  className="schedule-tick"
                  style={{ right: `${duration > 0 ? (tick / duration) * 100 : 0}%` }}
                >
                  {toFa(tick % 1 === 0 ? String(Math.round(tick)) : tick.toFixed(1)).replace('.', '٫')}
                </span>
              ))}
            </div>

            <div className="schedule-rows" role="list">
              {layers.length === 0 ? (
                <p className="schedule-empty">
                  این صحنه المانِ قابلِ جابه‌جایی یا زمان‌بندی ندارد؛ ردیفی برای کشیدن نیست.
                </p>
              ) : null}
              {layers.map((layer) => {
                const start = startOf(layer);
                const visible = visibleOf(layer);
                const right = duration > 0 ? Math.min(100, (start / duration) * 100) : 0;
                const width =
                  duration > 0 ? Math.max(1.5, Math.min(100 - right, (visible / duration) * 100)) : 0;
                const custom = layerHasCustomTiming(scene, layer);
                const active = activeId === layer.id;
                const fixed = !layer.editable;
                /**
                 * عنوان و زیرعنوان (۲٫۱٫۵): ویرایشگرِ درجا مستقیم زیرِ همان ردیف
                 * می‌آید. ایرادِ کاربر: «عنوان و زیر عنوان در تایم لاین اومدن اما
                 * قابل تغییر نیستند» — پیش‌تر فقط کارتِ پنلِ کنار باز می‌شد و اگر
                 * پنل جمع بود، هیچ راهی برای تغییر نبود.
                 */
                const inlineEditable = layer.kind === 'heading' || layer.kind === 'subtitle';
                return (
                  <Fragment key={layer.id}>
                  <div
                    role="listitem"
                    className={`schedule-row kind-${layer.kind}${active ? ' is-selected' : ''}${
                      fixed ? ' is-fixed' : ''
                    }`}
                    /* انتخاب فقط با «زدن» (click)، نه با شروعِ لمس — تا اسکرولِ
                       انگشتی یک ردیف را انتخاب نکند (۲٫۰٫۴۸) */
                    onClick={() => {
                      onSelectLayers([layer.id]);
                      onOpenLayerSettings?.(layer.id);
                    }}
                  >
                    <div className="schedule-bar-area">
                      {/*
                        نامِ ردیف داخلِ خودِ ردیف (۲٫۰٫۵۷): اگر نوار از ابتدا
                        شروع نشده، فضای خالیِ سمتِ راست عنوان را نشان می‌دهد؛
                        وگرنه همان برچسبِ داخلِ نوار دیده می‌شود.
                      */}
                      {right > 12 ? (
                        <span
                          className="schedule-row-tag"
                          style={{ right: '4px', maxWidth: `calc(${Math.min(90, right)}% - 8px)` }}
                        >
                          {layer.label}
                        </span>
                      ) : null}
                      <div
                        className={`schedule-bar kind-${layer.kind}${fixed ? ' is-fixed' : ''}${
                          dragId === layer.id ? ' is-dragging' : ''
                        }`}
                        style={{ right: `${right}%`, width: `${width}%` }}
                        onPointerDown={(event) => beginDrag(event, layer, 'move')}
                        title={
                          layer.editable
                            ? `از ثانیهٔ ${toFa(start.toFixed(1))} تا ${toFa(
                                (start + visible).toFixed(1),
                              )} — برای جابه‌جایی بکش (نزدیکِ خطِ زمان اسنپ می‌شود)`
                            : 'این المان زمانِ خودکار دارد و فقط نمایش داده می‌شود'
                        }
                      >
                        <span className="schedule-bar-label">
                          <span className="schedule-bar-name">{layer.label}</span>
                          {width > 24 ? (
                            <span className="schedule-bar-meta">
                              {toFa(start.toFixed(1)).replace('.', '٫')}s ·{' '}
                              {toFa(visible.toFixed(1)).replace('.', '٫')}s ·{' '}
                              {fixed ? 'ثابت' : custom ? 'دستی' : 'خودکار'}
                            </span>
                          ) : null}
                        </span>
                        {layer.editable ? (
                          <span
                            className="schedule-bar-handle is-end"
                            onPointerDown={(event) => beginDrag(event, layer, 'end')}
                            title="کشیدنِ لبه: مدتِ نمایش"
                            aria-hidden="true"
                          />
                        ) : null}
                      </div>
                    </div>
                  </div>
                  {active && inlineEditable ? (
                    <div className="schedule-inline-editor">
                      <div className="schedule-inline-head">
                        <strong>{layer.kind === 'heading' ? 'عنوانِ صحنه' : 'زیرعنوان'}</strong>
                        <button
                          type="button"
                          className="link-btn"
                          onClick={() => onChange(withLayerStart(scene, layer, null, duration))}
                          title="زمان به ترتیبِ اجرای صحنه برمی‌گردد"
                        >
                          زمان خودکار
                        </button>
                      </div>
                      <label className="schedule-inline-field is-wide">
                        <span>{layer.kind === 'heading' ? 'متنِ عنوان' : 'متنِ زیرعنوان'}</span>
                        <input
                          value={
                            layer.kind === 'heading' ? (scene.title ?? '') : (scene.subtitle ?? '')
                          }
                          placeholder={layer.kind === 'heading' ? 'عنوان این صحنه' : 'زیرعنوان'}
                          onChange={(event) =>
                            onChange(
                              (layer.kind === 'heading'
                                ? { ...scene, title: event.target.value }
                                : { ...scene, subtitle: event.target.value }) as Scene,
                            )
                          }
                        />
                      </label>
                      <label className="schedule-inline-field">
                        <span>شروع (ثانیه)</span>
                        <input
                          type="number"
                          min={0}
                          max={duration}
                          step={0.1}
                          value={Number(start.toFixed(1))}
                          onChange={(event) => {
                            const value = Number(event.target.value);
                            if (!Number.isFinite(value)) return;
                            onChange(
                              withLayerStart(
                                scene,
                                layer,
                                Math.round(Math.max(0, Math.min(duration, value)) * 10) / 10,
                                duration,
                              ),
                            );
                          }}
                        />
                      </label>
                      <label className="schedule-inline-field">
                        <span>مدتِ نمایش (ثانیه)</span>
                        <input
                          type="number"
                          min={ITEM_DURATION_MIN}
                          max={Math.max(ITEM_DURATION_MIN, duration - start)}
                          step={0.1}
                          placeholder="تا پایان صحنه"
                          value={layerCustomDuration(scene, layer) ?? ''}
                          onChange={(event) => {
                            const raw = event.target.value;
                            if (raw === '') {
                              onChange(withLayerDuration(scene, layer, null, duration));
                              return;
                            }
                            const value = Number(raw);
                            if (!Number.isFinite(value)) return;
                            onChange(
                              withLayerDuration(
                                scene,
                                layer,
                                Math.max(ITEM_DURATION_MIN, Math.round(value * 10) / 10),
                                duration,
                              ),
                            );
                          }}
                        />
                      </label>
                    </div>
                  ) : null}
                  </Fragment>
                );
              })}
            </div>

            {/* خطِ زمانِ سراسری: از بالای خط‌کش تا پایینِ آخرین ردیف (۲٫۰٫۵۱) */}
            <span
              className="schedule-playhead is-global"
              style={{ right: `${ratio * 100}%` }}
              aria-hidden="true"
            />
          </div>
        </div>
      </div>

      {/*
        ویرایشگرِ داخلِ نوار برداشته شد (۲٫۰٫۵۸): با کلیک روی هر ردیف، تنظیماتِ
        همان ردیف در پنلِ تنظیمات (سمتِ راست) باز می‌شود، نه زیرِ ردیف‌ها.
      */}
    </div>
  );
}
