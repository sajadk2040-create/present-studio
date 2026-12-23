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
import { fxOverlapCount, fxTimelineTicks } from '../lib/fxTrack';
import { toFa } from '../lib/timeline';
import { FxLayerTrack } from './FxLayerTrack';

export function FxStackTimeline({
  layers,
  span,
  onChange,
  onPreview,
}: {
  layers: FxLayer[];
  span: number;
  onChange: (id: string, patch: { start?: number; duration?: number }) => void;
  onPreview?: (layers: FxLayer[]) => void;
}) {
  const ticks = fxTimelineTicks(span);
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
