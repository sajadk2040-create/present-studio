import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Marker, MediaItem, Project, SceneSpan } from '../types';
import { formatClock, toFa } from '../lib/timeline';
import { KIND_LABEL, KindIcon, Select, Slider, Toggle } from './primitives';
import { CloseIcon, PlusIcon, TargetIcon } from './icons';
import {
  BEATS_PER_BAR_OPTIONS,
  MAX_BPM,
  MIN_BPM,
  autoTempo,
  beatGrid,
  beatPhaseForStarts,
  effectiveBpm,
  normalizeBeats,
  type BeatSettings,
} from '../lib/beats';
import { MetronomeIcon } from './icons';
import { audioWindow, normalizeAudioTrack, type ClipAudioTrack } from '../lib/clip';
import { normalizeLoop, type LoopRegion } from '../lib/loop';
import { Waveform } from './Waveform';
import { SceneSchedule } from './SceneSchedule';
import type { Scene } from '../types';

interface TimelineProps {
  spans: SceneSpan[];
  selectedIndex: number;
  time: number;
  total: number;
  onSelect: (index: number) => void;
  onSeek: (time: number) => void;
  /** شبکه‌ی ضرب پروژه */
  beats: BeatSettings;
  onBeatsChange: (patch: Partial<BeatSettings>) => void;
  /** گرد کردن مدت صحنه‌ها به نزدیک‌ترین میزان */
  onAlignScenes?: () => void;
  /** تغییر لاین صدای جداشده‌ی یک صحنه‌ی کلیپ (کشیدن/بریدن روی نوار) */
  onAudioChange?: (index: number, patch: Partial<ClipAudioTrack>) => void;
  /** بریدن مدت صحنه از لبه‌ی بلوک روی نوار زمان */
  onResizeScene?: (index: number, duration: number) => void;
  /** نشانگرهای نوار زمان */
  markers?: Marker[];
  onMarkersChange?: (markers: Marker[]) => void;
  /** ناحیه‌ی تکرار A/B */
  loop?: LoopRegion | null;
  onLoopChange?: (loop: LoopRegion | null) => void;
  /** کتابخانه‌ی رسانه، برای خواندن فایل صوتی و کشیدن شکل موج */
  media?: MediaItem[];
  /** ویرایش صحنه از داخل نوار زمان آیتم‌ها (۲٫۰٫۰) */
  onSceneChange?: (scene: Scene) => void;
  selectedLayers?: string[];
  onSelectLayers?: (ids: string[]) => void;
  /** ضرب پروژه برای زمان‌بندی قاب‌های گالری در تایم‌لاین آیتم‌ها */
  sceneBpm?: number;
  /** رفتن به پنلِ «تنظیماتِ صحنه» از ردیفِ اولِ نوارِ زمان (۲٫۰٫۵۴) */
  onOpenSceneSettings?: () => void;
  /** باز کردنِ تنظیماتِ ردیف در پنلِ تنظیمات (۲٫۰٫۵۸) */
  onOpenLayerSettings?: (layerId: string) => void;
}

export function Timeline({
  spans,
  selectedIndex,
  time,
  total,
  onSelect,
  onSeek,
  beats,
  onBeatsChange,
  onAlignScenes,
  onAudioChange,
  onResizeScene,
  markers = [],
  onMarkersChange,
  loop = null,
  onLoopChange,
  media = [],
  onSceneChange,
  selectedLayers = [],
  onSelectLayers,
  sceneBpm,
  onOpenSceneSettings,
  onOpenLayerSettings,
}: TimelineProps) {
  /**
   * حالت نوار زمان (از ۲٫۰٫۰): «آیتم‌های این صحنه» یک ردیف برای هر چیزی که
   * روی صحنه‌ی انتخاب‌شده نشسته است، و «صحنه‌ها» همان نمای کل پروژه. پیش‌تر
   * ردیف‌های آیتم‌ها فقط داخل پنل «لایه‌ها» بود و کاربر برای هر تغییر باید
   * آن پنل را باز می‌کرد.
   */
  /**
   * پیش‌فرض «صحنه‌ها» (۲٫۰٫۴۲): کاربر تایم‌لاین را برای زمانِ صحنه‌ها می‌خواست
   * و اگر روی «آیتم‌های این صحنه» می‌ماند، ردیف‌های صحنه را نمی‌دید.
   */
  /**
   * پیش‌فرض از ۲٫۰٫۴۸ «اجزای همین صحنه» است (خواستهٔ کاربر: «نوارِ تایم‌لاین را
   * برای هر صحنه مجزا کن و هر المان را در یک ردیف بگذار»). نمای کلِ پروژه
   * به‌عنوانِ نمای دوم برای پیمایش مانده است.
   */
  const [mode, setMode] = useState<'items' | 'scenes'>('items');
  const [open, setOpen] = useState(false);
  const [marksOpen, setMarksOpen] = useState(false);
  const [zoom, setZoom] = useState(1);
  const contentRef = useRef<HTMLDivElement>(null);
  /** نقطه‌ی A که هنوز B نگرفته */
  const [pendingA, setPendingA] = useState<number | null>(null);
  const settings = normalizeBeats(beats);
  const durations = useMemo(() => spans.map((span) => span.duration), [spans]);
  const starts = useMemo(() => spans.map((span) => span.start), [spans]);
  const bpm = effectiveBpm(settings, durations);
  const phase = settings.enabled ? beatPhaseForStarts(starts, settings, bpm) : 0;
  const ticks = useMemo(
    () => (settings.enabled ? beatGrid(total, bpm, settings.beatsPerBar, phase) : []),
    [settings.enabled, total, bpm, settings.beatsPerBar, phase],
  );
  const tempo = useMemo(() => autoTempo(durations, settings.beatsPerBar), [durations, settings.beatsPerBar]);
  /**
   * اعدادِ خطِ زمانِ نمای کل (۲٫۰٫۴۸): خواستهٔ کاربر «نوار تایم‌لاین اعدادش را
   * سمتِ راست بگذار» — خط‌کش حالا اعدادِ ثانیه را از سمتِ راست (شروع) نشان
   * می‌دهد و با بزرگ‌نمایی هم همراه می‌شود.
   */
  const rulerTicks = useMemo(() => {
    if (total <= 0) return [] as number[];
    const step = total <= 12 ? 1 : total <= 30 ? 2 : total <= 60 ? 5 : total <= 180 ? 15 : 30;
    const list: number[] = [];
    for (let value = 0; value <= total + 1e-6; value += step) list.push(Math.round(value * 100) / 100);
    return list;
  }, [total]);
  const trackRef = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);
  /** کشیدن لاین صدا: جابه‌جایی یا برش از دو طرف */
  const audioDrag = useRef<{
    index: number;
    mode: 'move' | 'start' | 'end';
    startX: number;
    cellW: number;
    sceneDur: number;
    start: number;
    length: number;
  } | null>(null);

  const startAudioDrag = (
    event: React.PointerEvent<HTMLElement>,
    index: number,
    mode: 'move' | 'start' | 'end',
    sceneDur: number,
  ) => {
    if (!onAudioChange) return;
    const span = spans[index];
    if (!span || span.scene.kind !== 'clip') return;
    event.preventDefault();
    event.stopPropagation();
    const lane = (event.currentTarget as HTMLElement).closest('.timeline-lane');
    const cellW = lane ? lane.getBoundingClientRect().width : 1;
    const window = audioWindow(span.scene.clip, sceneDur);
    audioDrag.current = {
      index,
      mode,
      startX: event.clientX,
      cellW: Math.max(1, cellW),
      sceneDur,
      start: window.start,
      length: window.duration,
    };
    try {
      (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    } catch {
      /* بی‌اثر */
    }
  };

  const moveAudioDrag = (event: React.PointerEvent<HTMLDivElement>) => {
    const drag = audioDrag.current;
    if (!drag || !onAudioChange) return;
    // محور زمان راست‌به‌چپ است: کشیدن به چپ یعنی جلو رفتن در زمان
    const delta = -((event.clientX - drag.startX) / drag.cellW) * drag.sceneDur;
    if (drag.mode === 'move') {
      const start = Math.min(drag.sceneDur - drag.length, Math.max(0, drag.start + delta));
      onAudioChange(drag.index, { delay: start });
      return;
    }
    if (drag.mode === 'start') {
      const start = Math.min(
        drag.start + drag.length - 0.1,
        Math.max(0, drag.start + delta),
      );
      onAudioChange(drag.index, {
        delay: start,
        duration: Math.max(0.2, drag.start + drag.length - start),
      });
      return;
    }
    const length = Math.min(
      drag.sceneDur - drag.start,
      Math.max(0.2, drag.length + delta),
    );
    onAudioChange(drag.index, { duration: length });
  };

  const endAudioDrag = () => {
    audioDrag.current = null;
  };

  /** بریدن مدت صحنه: کشیدن لبه، با چسبیدن به ضرب */
  const trimDrag = useRef<{
    index: number;
    startX: number;
    pxPerSecond: number;
    duration: number;
    /** مدتِ صحنهٔ قبلی — برای بُرشِ دوطرفه از لبهٔ چپ (۲٫۰٫۴۴) */
    previous: number;
    edge: 'start' | 'end';
  } | null>(null);

  const startTrim = (
    event: React.PointerEvent<HTMLElement>,
    index: number,
    duration: number,
    edge: 'start' | 'end' = 'end',
    previous = 0,
  ) => {
    if (!onResizeScene) return;
    event.preventDefault();
    event.stopPropagation();
    const handle = event.currentTarget as HTMLElement;
    const row = handle.closest('.timeline-scene-row');
    const block = handle.closest('.timeline-block');
    /**
     * مقیاسِ کشیدن (۲٫۰٫۴۳): داخلِ ردیف، عرضِ کلِ ردیف = کلِ زمانِ پروژه است،
     * پس کشیدن روی محورِ زمان معنا دارد (هر پیکسل = درصدی از پروژه). پیش‌تر
     * مقیاس، عرضِ خودِ بلوکِ کوچک بود؛ روی بلوکِ ۲۰ پیکسلی، یک پیکسل لرزش
     * چند ثانیه مدت را عوض می‌کرد و کاربر می‌گفت «دستگیره‌ها کار نمی‌کنند».
     */
    const width = Math.max(1, (row ?? block)?.getBoundingClientRect().width ?? 1);
    const span = row ? Math.max(0.5, total) : Math.max(0.5, duration);
    trimDrag.current = {
      index,
      startX: event.clientX,
      pxPerSecond: Math.max(1, width) / span,
      duration,
      previous,
      edge,
    };
    onSelect(index);
    try {
      handle.setPointerCapture(event.pointerId);
    } catch {
      /* بی‌اثر */
    }
  };

  const moveTrim = (event: React.PointerEvent<HTMLDivElement>) => {
    const drag = trimDrag.current;
    if (!drag || !onResizeScene) return;
    // محور راست‌به‌چپ: کشیدن به چپ یعنی بلندتر
    const delta = -(event.clientX - drag.startX) / drag.pxPerSecond;
    /**
     * بُرشِ دوطرفه (۲٫۰٫۴۴): کاربر گفت دکمه‌های ± اضافی‌اند و باید از **دو
     * طرفِ همان صحنه** در نوارِ زمان طول را کم/زیاد کرد.
     * - دستگیرهٔ راست (پایانِ صحنه): فقط مدتِ همین صحنه عوض می‌شود.
     * - دستگیرهٔ چپ (مرزِ با صحنهٔ قبلی): مرز جابه‌جا می‌شود — به همان اندازه
     *   که این صحنه بلندتر می‌شود، صحنهٔ قبلی کوتاه‌تر می‌شود (بُرشِ سینمایی).
     * سقفِ ۶۰ ثانیه هم برداشته شد.
     */
    if (drag.edge === 'start' && drag.index > 0) {
      const min = 0.8;
      let next = drag.duration + delta;
      let prev = drag.previous - delta;
      if (prev < min) {
        next -= min - prev;
        prev = min;
      }
      next = Math.max(min, next);
      if (settings.enabled && bpm > 0) {
        const beat = 60 / bpm;
        next = Math.max(min, Math.round(next / beat) * beat);
        prev = Math.max(min, drag.previous + drag.duration - next);
      }
      onResizeScene(drag.index - 1, Math.round(prev * 100) / 100);
      onResizeScene(drag.index, Math.round(next * 100) / 100);
      return;
    }
    let next = Math.max(0.8, drag.duration + delta);
    if (settings.enabled && bpm > 0) {
      const beat = 60 / bpm;
      const snapped = Math.round(next / beat) * beat;
      if (snapped >= 0.8) next = snapped;
    }
    onResizeScene(drag.index, Math.round(next * 100) / 100);
  };

  const endTrim = () => {
    trimDrag.current = null;
  };

  /**
   * تغییر مدت صحنه از نوارِ زیرِ ردیف‌ها (۲٫۰٫۴۲): اسلایدرِ بزرگ و دکمه‌های
   * ± که با انگشت هم دقیق کار می‌کنند. پیش‌تر تنها راه، کشیدنِ دستگیره‌ی
   * بلوکِ باریک روی نوار بود که در گوشی عملاً غیرممکن بود.
   */
  const setSceneDuration = (index: number, value: number, exact = false) => {
    if (!onResizeScene) return;
    let next = Math.max(0.8, value);
    if (!exact && settings.enabled && bpm > 0) {
      const beat = 60 / bpm;
      const snapped = Math.round(next / beat) * beat;
      if (snapped >= 0.8) next = snapped;
    }
    onResizeScene(index, Math.round(next * 100) / 100);
  };

  const seekFromEvent = useCallback(
    (clientX: number) => {
      const element = contentRef.current ?? trackRef.current;
      if (!element) return;
      const rect = element.getBoundingClientRect();
      const ratio = 1 - (clientX - rect.left) / rect.width;
      onSeek(Math.min(total, Math.max(0, ratio * total)));
    },
    [onSeek, total],
  );

  /**
   * لمس در برابر ماوس (۲٫۰٫۴۲): روی گوشی، کشیدنِ عمودیِ نوار باید صفحه/ردیف‌ها
   * را اسکرول کند و پخش نپرد. پس با انگشت، «زدن» زمان را جابه‌جا می‌کند و
   * «کشیدنِ افقی» هم بعد از چند پیکسل شروع می‌شود؛ با ماوس مثل قبل، از همان
   * لحظهٔ فشار.
   */
  const press = useRef<{ x: number; moved: boolean } | null>(null);
  const onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    const element = event.currentTarget as HTMLDivElement;
    try {
      element.setPointerCapture(event.pointerId);
    } catch {
      /* برخی مرورگرها/محیط‌ها از pointer capture پشتیبانی نمی‌کنند */
    }
    if (event.pointerType === 'mouse' || event.pointerType === 'pen') {
      dragging.current = true;
      seekFromEvent(event.clientX);
      return;
    }
    press.current = { x: event.clientX, moved: false };
  };

  const onPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const pending = press.current;
    if (pending) {
      // حرکتِ افقیِ محسوس = کشیدنِ نوار؛ کمتر از آن = لمس
      if (!pending.moved && Math.abs(event.clientX - pending.x) > 6) {
        pending.moved = true;
        dragging.current = true;
      }
      if (!pending.moved) return;
    }
    if (!dragging.current) return;
    seekFromEvent(event.clientX);
  };

  const onPointerUp = (event: React.PointerEvent<HTMLDivElement>) => {
    const pending = press.current;
    press.current = null;
    // لمسِ کوتاه (بدون کشیدن) هم زمان را همان‌جا می‌گذارد
    if (pending && !pending.moved) seekFromEvent(event.clientX);
    dragging.current = false;
    try {
      (event.currentTarget as HTMLDivElement).releasePointerCapture(event.pointerId);
    } catch {
      /* بی‌اثر */
    }
  };

  const ratio = total > 0 ? Math.min(1, time / total) : 0;
  /** ردیفِ صحنهٔ در حال پخش تا همیشه در دید بماند (۲٫۰٫۴۲) */
  const rowsRef = useRef<HTMLDivElement>(null);
  const activeRow = spans.findIndex((span) => time >= span.start && time < span.end);
  useEffect(() => {
    const box = rowsRef.current;
    if (!box || activeRow < 0) return;
    const row = box.children[activeRow] as HTMLElement | undefined;
    if (!row) return;
    const top = row.offsetTop;
    const bottom = top + row.offsetHeight;
    if (top < box.scrollTop || bottom > box.scrollTop + box.clientHeight) {
      box.scrollTop = Math.max(0, top - box.clientHeight / 2 + row.offsetHeight / 2);
    }
  }, [activeRow]);

  /**
   * با انتخابِ هر صحنه، فهرست ردیف‌ها روی همان صحنه می‌رود (۲٫۰٫۴۶) تا
   * «تنظیماتِ نوار زمان متناسب با همان صحنه» باشد و کاربر دنبالش نگردد.
   */
  useEffect(() => {
    const box = rowsRef.current;
    if (!box) return;
    const row = box.children[selectedIndex] as HTMLElement | undefined;
    if (!row) return;
    const top = row.offsetTop;
    const bottom = top + row.offsetHeight;
    if (top < box.scrollTop || bottom > box.scrollTop + box.clientHeight) {
      box.scrollTop = Math.max(0, top - box.clientHeight / 2 + row.offsetHeight / 2);
    }
  }, [selectedIndex]);

  // در حالت بزرگ‌نمایی، نشانگر پخش را در دید نگه می‌داریم
  useEffect(() => {
    const track = trackRef.current;
    if (!track || zoom <= 1) return;
    const width = track.scrollWidth;
    const fromRight = ratio * width;
    const visible = -track.scrollLeft;
    if (fromRight < visible + 40 || fromRight > visible + track.clientWidth - 40) {
      track.scrollLeft = -(fromRight - track.clientWidth / 2);
    }
  }, [ratio, zoom]);
  const selectedSpan = spans[selectedIndex] ?? spans[0] ?? null;
  const audioLanes = spans.map((span) =>
    span.scene.kind === 'clip' ? normalizeAudioTrack(span.scene.clip.audioTrack) : null,
  );
  const hasAudioLane = audioLanes.some((track) => track?.detached);

  return (
    <div
      className="timeline"
      /* کشیدنِ دستگیره‌ها ممکن است از ردیف‌ها شروع شود؛ رویدادها همین‌جا
         گرفته می‌شوند تا بریدنِ صحنه بیرون از نوارِ بالا هم کار کند (۲٫۰٫۴۲). */
      onPointerMove={(event) => {
        onPointerMove(event);
        moveTrim(event);
      }}
      onPointerUp={(event) => {
        onPointerUp(event);
        endTrim();
        endAudioDrag();
      }}
      onPointerCancel={(event) => {
        onPointerUp(event);
        endTrim();
        endAudioDrag();
      }}
    >
      {/*
        سرصفحهٔ نوار جمع شد (۲٫۰٫۵۷): عنوانِ «نوار زمان» حذف شد و فقط چیپِ
        صحنه و کلیدهای کار مانده‌اند تا نوار کوتاه‌تر و بی‌توضیح باشد.
      */}
      <div className="timeline-head">
        {selectedSpan ? (
          <span className="timeline-scene-chip" title="همهٔ تنظیم‌های زیر همین صحنه را نشان می‌دهند">
            صحنهٔ {toFa(selectedIndex + 1)} ·{' '}
            {selectedSpan.scene.title || KIND_LABEL[selectedSpan.scene.kind]} ·{' '}
            {toFa(selectedSpan.duration.toFixed(1)).replace('.', '٫')} ثانیه
          </span>
        ) : null}
        <span className="timeline-mode" role="group" aria-label="نمای نوار زمان">
          <button
            type="button"
            className={mode === 'items' ? 'is-active' : ''}
            onClick={() => setMode('items')}
            title="نوارِ زمانِ همین صحنه: هر المان یک ردیف، با کشیدنِ افقی زمانِ ورودش را تعیین کن"
          >
            اجزای این صحنه
          </button>
          <button
            type="button"
            className={mode === 'scenes' ? 'is-active' : ''}
            onClick={() => setMode('scenes')}
            title="نمای کلِ پروژه: هر صحنه یک سطر روی محورِ زمانِ مشترک — طولِ صحنه با دستگیره‌های دو طرف"
          >
            همهٔ صحنه‌ها
          </button>
        </span>
        {settings.enabled ? (
          <span className="timeline-beat-meta">
            {toFa(bpm)} ضرب · {toFa(settings.beatsPerBar)}/میزان
            {settings.auto ? ' · خودکار' : ''}
          </span>
        ) : null}
        <button
          type="button"
          className={`timeline-beat-btn${settings.enabled ? ' is-on' : ''}`}
          onClick={() => setOpen((value) => !value)}
          aria-expanded={open}
          title="شبکه‌ی ضرب"
        >
          <MetronomeIcon size={14} />
          ضرب
        </button>
        {/*
          بزرگ‌نمایی (۲٫۰٫۴۸): کاربر گفت «حالتِ بزرگ‌نمایی با ضریب‌های ۱×/۲×/۴× خوب
          نیست؛ با یک نوارِ تنظیم بگذار و محدودیت نداشته باشد». حالا یک اسلایدرِ
          پیوسته از ۱× تا ۲۰× است.
        */}
        <label className="timeline-zoom-slider" title="بزرگ‌نماییِ نوار زمان">
          <span className="timeline-zoom-value">{toFa(zoom.toFixed(1)).replace('.', '٫')}×</span>
          <input
            type="range"
            min={1}
            max={20}
            step={0.5}
            value={zoom}
            onChange={(event) => setZoom(Number(event.target.value))}
            aria-label="بزرگ‌نمایی نوار زمان"
          />
        </label>
        <button
          type="button"
          className={`timeline-beat-btn${marksOpen || markers.length ? ' is-on' : ''}`}
          onClick={() => setMarksOpen((value) => !value)}
          aria-expanded={marksOpen}
          title="نشانگر و تکرار A/B"
        >
          <TargetIcon size={14} />
          نشانگر{markers.length ? ` (${toFa(markers.length)})` : ''}
        </button>
        <span className="timeline-meta" dir="ltr">
          {formatClock(time)} / {formatClock(total)}
        </span>
      </div>

      {open ? (
        <div className="beat-panel">
          <Toggle
            label="شبکه‌ی ضرب روی نوار زمان"
            checked={settings.enabled}
            onChange={(enabled) => onBeatsChange({ enabled })}
            hint="خط‌های باریک ضرب‌اند و خط‌های پررنگ شروع هر میزان"
          />
          {settings.enabled ? (
            <>
              <Toggle
                label="تمپو خودکار از مدت صحنه‌ها"
                checked={settings.auto}
                onChange={(auto) => onBeatsChange({ auto })}
                hint={`خودکار برای این پروژه: ${toFa(tempo.bpm)} ضرب در دقیقه — هر صحنه نزدیک به ${toFa(
                  Math.max(1, Math.round((durations[0] ?? 0) / (60 / tempo.bpm))) || 1,
                )} ضرب`}
              />
              <Slider
                label="ضرب در دقیقه"
                value={settings.auto ? bpm : settings.bpm}
                min={MIN_BPM}
                max={MAX_BPM}
                step={1}
                format={(value) => toFa(Math.round(value))}
                onChange={(value) => onBeatsChange({ bpm: Math.round(value), auto: false })}
              />
              <div className="beat-row">
                <label className="mini-field">
                  <span>ضرب در هر میزان</span>
                  <Select
                    value={settings.beatsPerBar}
                    onChange={(event) => onBeatsChange({ beatsPerBar: Number(event.target.value) })}
                  >
                    {BEATS_PER_BAR_OPTIONS.map((value) => (
                      <option key={value} value={value}>
                        {toFa(value)}
                      </option>
                    ))}
                  </Select>
                </label>
                <button
                  type="button"
                  className="beat-align-btn"
                  onClick={onAlignScenes}
                  title="مدت هر صحنه را به نزدیک‌ترین میزان گرد می‌کند"
                >
                  هم‌تراز کردن صحنه‌ها
                </button>
              </div>
              <Toggle
                label="فاز با شروع صحنه‌ها"
                checked={settings.alignToScenes}
                onChange={(alignToScenes) => onBeatsChange({ alignToScenes })}
                hint={`شروع شبکه ${toFa(phase.toFixed(2))} ثانیه جلوتر گرفته می‌شود تا بیشتر صحنه‌ها روی خط میزان بیفتند`}
              />
              <Toggle
                label="نشانگر ضرب روی صحنه"
                checked={settings.indicator}
                onChange={(indicator) => onBeatsChange({ indicator })}
                hint="یک ردیف نقطه در پایین صحنه که با ضرب می‌تپد؛ در خروجی هم دیده می‌شود"
              />
            </>
          ) : null}
        </div>
      ) : null}
      {marksOpen ? (
        <div className="marker-panel">
          <div className="marker-row">
            <button
              type="button"
              className="ghost-button"
              onClick={() => {
                if (!onMarkersChange) return;
                const label = `نشانه ${toFa(markers.length + 1)}`;
                onMarkersChange([
                  ...markers,
                  { id: `marker-${Date.now().toString(36)}`, time: Math.round(time * 100) / 100, label },
                ]);
              }}
            >
              <PlusIcon size={12} /> افزودن نشانگر در این لحظه
            </button>
          </div>
          {markers.length ? (
            <div className="marker-list">
              {markers.map((marker) => (
                <div key={marker.id} className="marker-item">
                  <button
                    type="button"
                    className="marker-jump"
                    onClick={() => onSeek(marker.time)}
                    title="پرش به این نشانگر"
                  >
                    {formatClock(marker.time)}
                  </button>
                  <input
                    className="marker-label"
                    value={marker.label}
                    placeholder="نام نشانگر"
                    onChange={(event) =>
                      onMarkersChange?.(
                        markers.map((entry) =>
                          entry.id === marker.id ? { ...entry, label: event.target.value } : entry,
                        ),
                      )
                    }
                  />
                  <button
                    type="button"
                    className="marker-remove"
                    onClick={() => onMarkersChange?.(markers.filter((entry) => entry.id !== marker.id))}
                    aria-label="حذف نشانگر"
                  >
                    <CloseIcon size={12} />
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <p className="field-hint">هنوز نشانگری نیست؛ در لحظه‌ی دلخواه یکی اضافه کن.</p>
          )}
          <div className="marker-row">
            <button
              type="button"
              className="ghost-button"
              onClick={() => {
                setPendingA(time);
                onLoopChange?.(
                  normalizeLoop(time, loop && loop.end > time ? loop.end : time + 2, total),
                );
              }}
            >
              شروع A = این لحظه
            </button>
            <button
              type="button"
              className="ghost-button"
              onClick={() => {
                const start = pendingA ?? loop?.start ?? 0;
                onLoopChange?.(normalizeLoop(start, time, total) ?? normalizeLoop(start, start + 2, total));
                setPendingA(null);
              }}
            >
              پایان B = این لحظه
            </button>
            <button
              type="button"
              className="ghost-button"
              onClick={() => {
                setPendingA(null);
                onLoopChange?.(null);
              }}
              disabled={!loop}
            >
              پاک‌کردن تکرار
            </button>
          </div>
          {loop ? (
            <p className="field-hint">
              تکرار بین {formatClock(loop.start)} و {formatClock(loop.end)} — هنگام پخش، همین بازه
              مدام تکرار می‌شود.
            </p>
          ) : null}
        </div>
      ) : null}

      {mode === 'items' && onSceneChange && onSelectLayers && selectedSpan ? (
        <SceneSchedule
          scene={selectedSpan.scene}
          sceneStart={selectedSpan.start}
          duration={selectedSpan.duration}
          time={time}
          selectedLayers={selectedLayers}
          onSelectLayers={onSelectLayers}
          onChange={onSceneChange}
          onSeek={onSeek}
          zoom={zoom}
          onOpenSceneSettings={onOpenSceneSettings}
          onOpenLayerSettings={onOpenLayerSettings}
        />
      ) : null}
      {mode === 'scenes' ? (
        <>
        <div
          className={`timeline-track${hasAudioLane ? ' has-lanes' : ''}${zoom > 1 ? ' is-zoomed' : ''}`}
          ref={trackRef}
        >
          <div
            className="timeline-content"
            ref={contentRef}
            style={{ width: `${zoom * 100}%` }}
          >
            {/*
              خط‌کش (۲٫۰٫۴۶): تنها جایی که کشیدن، «زمان» را جابه‌جا می‌کند.
              ایراد کاربر: «وقتی می‌خوام اسکرول کنم، به اشتباه خط زمان حرکت
              می‌کند و مانع تنظیم دقیق می‌شود». پیش‌تر کلِ نوار (ردیف‌ها و بلوک‌ها)
              نقطه‌ی جابه‌جایی زمان بود؛ حالا فقط همین نوارِ باریک و دستگیره‌ی
              خطِ پخش زمان را می‌برند و بقیه‌ی نوار آزاد است برای انتخاب/کشیدنِ
              دستگیره و اسکرول.
            */}
            <div
              className="timeline-ruler"
              role="slider"
              tabIndex={0}
              aria-label="جای خط زمان روی نوار"
              aria-valuemin={0}
              aria-valuemax={Math.round(total)}
              aria-valuenow={Math.round(time)}
              title="کشیدن روی این نوار، زمان را جابه‌جا می‌کند"
              onPointerDown={onPointerDown}
            >
              {loop ? (
                <div
                  className="timeline-loop-band"
                  aria-hidden="true"
                  style={{
                    right: `${total > 0 ? (loop.start / total) * 100 : 0}%`,
                    width: `${total > 0 ? ((loop.end - loop.start) / total) * 100 : 0}%`,
                  }}
                />
              ) : null}
              {settings.enabled ? (
                <div className="timeline-beats" aria-hidden="true">
                  {ticks.map((tick) => (
                    <span
                      key={tick.index}
                      className={`beat-tick${tick.isBarStart ? ' is-bar' : ''}`}
                      style={{ right: `${total > 0 ? (tick.time / total) * 100 : 0}%` }}
                    />
                  ))}
                </div>
              ) : null}
              {rulerTicks.map((tick) => (
                <span
                  key={`ruler-${tick}`}
                  className="timeline-ruler-tick"
                  style={{ right: `${total > 0 ? (tick / total) * 100 : 0}%` }}
                  aria-hidden="true"
                >
                  {toFa(Math.round(tick))}
                </span>
              ))}
              {markers.map((marker) => (
                <button
                  key={`flag-${marker.id}`}
                  type="button"
                  className="timeline-marker"
                  style={{ right: `${total > 0 ? (marker.time / total) * 100 : 0}%` }}
                  title={`${marker.label || 'نشانگر'} — ${formatClock(marker.time)}`}
                  onPointerDown={(event) => {
                    event.stopPropagation();
                    onSeek(marker.time);
                  }}
                >
                  <span className="timeline-marker-flag" />
                </button>
              ))}
            </div>

            {hasAudioLane ? (
              <div
                className="timeline-lanes"
                onPointerMove={moveAudioDrag}
                onPointerUp={endAudioDrag}
                onPointerCancel={endAudioDrag}
              >
                {spans.map((span, index) => {
                  const track = audioLanes[index];
                  const clip = span.scene.kind === 'clip' ? span.scene.clip : null;
                  const laneStyle = {
                    right: `${total > 0 ? (span.start / total) * 100 : 0}%`,
                    width: `${total > 0 ? (span.duration / total) * 100 : 0}%`,
                  };
                  if (!track || !clip) {
                    return <div key={span.scene.id} className="timeline-lane" style={laneStyle} />;
                  }
                  const window = audioWindow(clip, span.duration);
                  const source = clip.mediaId
                    ? media.find((item) => item.id === clip.mediaId)?.src ?? ''
                    : '';
                  const waveFrom = Math.max(0, (clip.offset ?? 0) + window.offset);
                  const leftPercent = (window.start / Math.max(0.1, span.duration)) * 100;
                  const widthPercent = (window.duration / Math.max(0.1, span.duration)) * 100;
                  return (
                    <div
                      key={span.scene.id}
                      className="timeline-lane"
                      style={laneStyle}
                      title={
                        track.detached
                          ? `لاین صدا: ${toFa(window.start.toFixed(2))}s تأخیر، ${toFa(
                              window.duration.toFixed(2),
                            )}s طول`
                          : undefined
                      }
                    >
                      {track.detached ? (
                        <div
                          className="lane-audio"
                          style={{ right: `${leftPercent}%`, width: `${widthPercent}%` }}
                          onPointerDown={(event) => startAudioDrag(event, index, 'move', span.duration)}
                        >
                          {source ? (
                            <Waveform
                              src={source}
                              from={waveFrom}
                              to={waveFrom + window.duration}
                              height={16}
                            />
                          ) : null}
                          <span
                            className="lane-handle is-start"
                            onPointerDown={(event) =>
                              startAudioDrag(event, index, 'start', span.duration)
                            }
                          />
                          <span className="lane-audio-text">صدا</span>
                          <span
                            className="lane-handle is-end"
                            onPointerDown={(event) => startAudioDrag(event, index, 'end', span.duration)}
                          />
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            ) : null}

            {/*
              ردیف‌های صحنه (۲٫۰٫۴۲/۴۶): هر صحنه یک سطرِ مستقل روی محورِ
              زمانِ مشترک. خودِ ردیف فقط «نمایش» است + دو دستگیره برای طولِ
              همان صحنه؛ لمسِ ردیف فقط صحنه را انتخاب می‌کند و زمان را
              جابه‌جا نمی‌کند (تنظیمِ دقیق با خط‌کش بالای نوار).
            */}
            <div
              className="timeline-scene-rows"
              role="list"
              aria-label="صحنه‌ها — هر صحنه یک سطر"
              ref={rowsRef}
            >
              {spans.map((span, index) => {
                const active = time >= span.start && time < span.end;
                return (
                  <div
                    key={`row-${span.scene.id}`}
                    role="listitem"
                    className={`timeline-scene-row${index === selectedIndex ? ' is-selected' : ''}${
                      active ? ' is-active' : ''
                    }`}
                    onClick={() => onSelect(index)}
                  >
                    <span
                      className="timeline-row-index"
                      aria-hidden="true"
                    >
                      {toFa(index + 1)}
                    </span>
                    <button
                      type="button"
                      className={`timeline-block in-row kind-${span.scene.kind}${
                        index === selectedIndex ? ' is-selected' : ''
                      }${active ? ' is-active' : ''}`}
                      style={{
                        right: `${total > 0 ? (span.start / total) * 100 : 0}%`,
                        width: `${total > 0 ? (span.duration / total) * 100 : 0}%`,
                      }}
                      onClick={(event) => {
                        event.stopPropagation();
                        onSelect(index);
                      }}
                      title={`${span.scene.title} — ${toFa(span.duration.toFixed(1))} ثانیه`}
                    >
                      <span className="timeline-block-icon">
                        <KindIcon kind={span.scene.kind} size={12} />
                      </span>
                      <span className="timeline-block-text">
                        <span className="timeline-block-title">
                          {span.scene.title || KIND_LABEL[span.scene.kind]}
                        </span>
                        <span className="timeline-block-time">
                          {toFa(span.duration.toFixed(1)).replace('.', '٫')} ثانیه
                        </span>
                      </span>
                      {index > 0 && onResizeScene ? (
                        <span
                          className="block-handle is-start"
                          onPointerDown={(event) =>
                            startTrim(event, index, span.duration, 'start', spans[index - 1].duration)
                          }
                          title="کشیدنِ لبهٔ چپ: طولِ همین صحنه (و مرزِ صحنهٔ قبلی) کم/زیاد می‌شود"
                          aria-hidden="true"
                        />
                      ) : null}
                      {onResizeScene ? (
                        <span
                          className="block-handle is-end"
                          onPointerDown={(event) => startTrim(event, index, span.duration, 'end')}
                          title="کشیدنِ لبهٔ راست: صحنه بلندتر/کوتاه‌تر می‌شود"
                          aria-hidden="true"
                        />
                      ) : null}
                    </button>
                  </div>
                );
              })}
            </div>

            <div className="timeline-playhead" style={{ right: `${ratio * 100}%` }}>
              <span
                className="timeline-playhead-handle"
                onPointerDown={(event) => {
                  event.preventDefault();
                  event.stopPropagation();
                  dragging.current = true;
                  press.current = null;
                  try {
                    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
                  } catch {
                    /* بی‌اثر */
                  }
                }}
                title="کشیدنِ دستگیره: جابه‌جاییِ زمان"
                aria-hidden="true"
              />
            </div>
          </div>
        </div>

          {onResizeScene && selectedSpan ? (
            <div className="timeline-duration-bar" dir="rtl">
              <span className="timeline-duration-name">
                صحنهٔ {toFa(selectedIndex + 1)} ·{' '}
                {selectedSpan.scene.title || KIND_LABEL[selectedSpan.scene.kind]}
              </span>
              <span className="timeline-duration-window" title="بازهٔ همین صحنه روی خط زمان">
                {formatClock(selectedSpan.start)} → {formatClock(selectedSpan.end)}
              </span>
              <button
                type="button"
                className="ghost-button timeline-settings-btn"
                onClick={() => {
                  onSelect(selectedIndex);
                  onSeek(selectedSpan.start + 0.02);
                }}
                title="زمان را روی شروع همین صحنه می‌گذارد"
              >
                پخش از این صحنه
              </button>
              <button
                type="button"
                className="ghost-button timeline-settings-btn"
                onClick={() => setSceneDuration(selectedIndex, selectedSpan.duration)}
                disabled={!settings.enabled || bpm <= 0}
                title="مدت همین صحنه را به نزدیک‌ترین میزان گرد می‌کند"
              >
                هم‌تراز با ضرب
              </button>
              <span className="scene-duration-value">
                {toFa(selectedSpan.duration.toFixed(1)).replace('.', '٫')} ثانیه
              </span>
              {/*
                عددِ دستی (۲٫۰٫۴۳): اسلایدر برای لمس خوب است، ولی برای رسیدن به
                عددِ دقیق (مثلاً ۴۵ ثانیه) کادرِ عدد سریع‌تر است.
              */}
              <input
                className="input scene-duration-input"
                type="number"
                inputMode="decimal"
                min={0.8}
                step={0.1}
                value={Math.round(selectedSpan.duration * 10) / 10}
                onChange={(event) => {
                  const value = Number(event.target.value);
                  if (!Number.isFinite(value) || value <= 0) return;
                  setSceneDuration(selectedIndex, value, true);
                }}
                aria-label="مدت صحنه به ثانیه (عددی)"
                title="مدت صحنه به ثانیه — مستقیم تایپ کن"
              />
              <input
                className="range scene-duration-range"
                type="range"
                min={0.8}
                /*
                 * بی‌سقف (۲٫۰٫۴۴): محورِ اسلایدر با طولِ صحنه باز می‌شود (برای
                 * عددهای بزرگ‌تر، کادرِ عددی یا دستگیره‌های دوطرفه را بکش).
                 */
                max={Math.max(60, Math.ceil(selectedSpan.duration * 1.2))}
                step={0.1}
                value={selectedSpan.duration}
                onChange={(event) => setSceneDuration(selectedIndex, Number(event.target.value), true)}
                aria-label="مدت صحنه به ثانیه"
              />
            </div>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
