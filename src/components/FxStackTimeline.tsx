/**
 * «همهٔ انیمیشن‌های یک قسمت روی یک محور» (۲٫۲۱٫۰).
 *
 * نوارِ تک‌نواریِ ۲٫۲۰٫۰ هر انیمیشن را جدا نشان می‌داد؛ این‌جا همه روی یک محورِ
 * مشترک می‌آیند تا **هم‌پوشانی** و **ترتیب** با یک نگاه دیده شود و از همان‌جا هم
 * جابه‌جا شود. خطِ عمودی، لحظهٔ شروعِ هر نوار را به هم وصل می‌کند.
 *
 * همان `FxLayerTrack` استفاده می‌شود، پس کشیدن/گِردکردن/پیش‌نمایش یکسان است.
 */
import { FX_KIND_LABELS } from '../lib/fxStack';
import type { FxLayer } from '../types';
import { useRef, useState } from 'react';
import { fxOverlapCount, fxTimelineTicks } from '../lib/fxTrack';
import { toFa } from '../lib/timeline';
import { FxLayerTrack } from './FxLayerTrack';

export function FxStackTimeline({
  layers,
  span,
  onChange,
  onPreview,
  onScrub,
}: {
  layers: FxLayer[];
  span: number;
  onChange: (id: string, patch: { start?: number; duration?: number }) => void;
  onPreview?: (layers: FxLayer[]) => void;
  /**
   * «کِی روی بوم چه می‌بینی» (۲٫۲۲٫۰): با جابه‌جاییِ خطِ زمان روی محور، صحنه
   * همان لحظه به همان ثانیه می‌رود (نسبت به شروعِ همین قسمت). برای دیدنِ
   * فریم‌به‌فریم، بدونِ پخشِ کامل.
   */
  onScrub?: (seconds: number) => void;
}) {
  const ticks = fxTimelineTicks(span);
  const scrubRef = useRef<HTMLDivElement | null>(null);
  const [scrub, setScrub] = useState<number | null>(null);

  /** نسبتِ افقیِ موس روی محور → ثانیه؛ هم با کشیدن، هم با حرکت روی نوار */
  const scrubAt = (clientX: number) => {
    const rect = scrubRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return 0;
    const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    const seconds = Math.round(ratio * span * 100) / 100;
    setScrub(ratio);
    onScrub?.(seconds);
    return seconds;
  };

  const endScrub = () => {
    setScrub(null);
  };
  const overlaps = fxOverlapCount(layers);
  const ordered = [...layers].sort((a, b) => a.order - b.order);

  return (
    <div className="fx-stack-timeline">
      <div className="card-look-head">
        <span className="field-label">یک محور برای همه</span>
        <span className="field-hint">
          {overlaps
            ? `${toFa(overlaps)} هم‌پوشانی — دو انیمیشن هم‌زمان اجرا می‌شوند`
            : 'هیچ هم‌پوشانی‌ای نیست؛ پشتِ سرِ هم اجرا می‌شوند'}
        </span>
      </div>

      {onScrub ? (
        <div
          ref={scrubRef}
          className="fx-scrub"
          role="slider"
          tabIndex={0}
          aria-label="خطِ زمانِ نمای هم‌زمان"
          aria-valuemin={0}
          aria-valuemax={span}
          aria-valuenow={scrub === null ? 0 : Math.round(scrub * span * 100) / 100}
          title="بکش (یا روی نوار حرکت کن) تا صحنه همان لحظه دیده شود"
          onPointerDown={(event) => {
            (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
            scrubAt(event.clientX);
          }}
          onPointerMove={(event) => {
            if (event.buttons === 0) return;
            scrubAt(event.clientX);
          }}
          onPointerUp={endScrub}
          onPointerCancel={endScrub}
          onKeyDown={(event) => {
            const stepSeconds = 0.1;
            if (event.key === 'ArrowLeft') onScrub(Math.max(0, (scrub ?? 0) * span - stepSeconds));
            if (event.key === 'ArrowRight')
              onScrub(Math.min(span, (scrub ?? 0) * span + stepSeconds));
          }}
        >
          <span className="fx-scrub-hint">
            {scrub === null
              ? 'خطِ زمان: بکش تا همان لحظه روی بوم دیده شود'
              : `${toFa((scrub * span).toFixed(2).replace('.', '٫'))} ثانیه از شروعِ همین مورد`}
          </span>
          {scrub !== null ? (
            <span className="fx-scrub-head" style={{ left: `${scrub * 100}%` }} aria-hidden="true" />
          ) : null}
        </div>
      ) : null}

      <div className="fx-stack-axis" aria-hidden="true">
        {ticks.map((tick) => (
          <span key={tick} className="fx-stack-tick">
            {toFa(String(tick).replace('.', '٫'))}s
          </span>
        ))}
      </div>

      {ordered.map((layer, index) => (
        <div key={layer.id} className="fx-stack-row">
          <span className="fx-stack-row-name" title={FX_KIND_LABELS[layer.kind]}>
            {toFa(index + 1)}. {FX_KIND_LABELS[layer.kind]}
          </span>
          <FxLayerTrack
            layer={layer}
            span={span}
            label={`${toFa(index + 1)}. ${FX_KIND_LABELS[layer.kind]}`}
            onPreview={onPreview ? () => onPreview([layer]) : undefined}
            onChange={(patch) => onChange(layer.id, patch)}
          />
        </div>
      ))}
    </div>
  );
}
