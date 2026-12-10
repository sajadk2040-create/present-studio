import { useCallback, useMemo, useRef, useState } from 'react';
import type { Project, SceneSpan } from '../types';
import { formatClock, toFa } from '../lib/timeline';
import { KIND_LABEL, KindIcon, Select, Slider, Toggle } from './primitives';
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
}: TimelineProps) {
  const [open, setOpen] = useState(false);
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
  const trackRef = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);

  const seekFromEvent = useCallback(
    (clientX: number) => {
      const element = trackRef.current;
      if (!element) return;
      const rect = element.getBoundingClientRect();
      const ratio = 1 - (clientX - rect.left) / rect.width;
      onSeek(Math.min(total, Math.max(0, ratio * total)));
    },
    [onSeek, total],
  );

  const onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    dragging.current = true;
    try {
      (event.currentTarget as HTMLDivElement).setPointerCapture(event.pointerId);
    } catch {
      /* برخی مرورگرها/محیط‌ها از pointer capture پشتیبانی نمی‌کنند */
    }
    seekFromEvent(event.clientX);
  };

  const onPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging.current) return;
    seekFromEvent(event.clientX);
  };

  const onPointerUp = (event: React.PointerEvent<HTMLDivElement>) => {
    dragging.current = false;
    try {
      (event.currentTarget as HTMLDivElement).releasePointerCapture(event.pointerId);
    } catch {
      /* بی‌اثر */
    }
  };

  const ratio = total > 0 ? Math.min(1, time / total) : 0;

  return (
    <div className="timeline">
      <div className="timeline-head">
        <span className="timeline-title">نوار زمان</span>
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
      <div
        className="timeline-track"
        ref={trackRef}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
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
        <div className="timeline-blocks">
          {spans.map((span, index) => (
            <button
              key={span.scene.id}
              type="button"
              className={`timeline-block kind-${span.scene.kind}${
                index === selectedIndex ? ' is-selected' : ''
              }${time >= span.start && time < span.end ? ' is-active' : ''}`}
              style={{ flexGrow: span.duration }}
              onPointerDown={(event) => {
                event.stopPropagation();
                onSelect(index);
                onSeek(span.start + 0.02);
              }}
              title={`${span.scene.title} — ${toFa(span.duration.toFixed(1))} ثانیه`}
            >
              <span className="timeline-block-icon">
                <KindIcon kind={span.scene.kind} size={13} />
              </span>
              <span className="timeline-block-text">
                <span className="timeline-block-title">{span.scene.title || KIND_LABEL[span.scene.kind]}</span>
                <span className="timeline-block-time">
                  {toFa(span.duration.toFixed(1))}s
                </span>
              </span>
            </button>
          ))}
        </div>
        <div className="timeline-playhead" style={{ right: `${ratio * 100}%` }}>
          <span className="timeline-playhead-handle" />
        </div>
      </div>
    </div>
  );
}
