/**
 * گالری الگوهای چیدمان (از ۱٫۹۹٫۸).
 *
 * هر الگو یک بندانگشتی واقعی دارد: همان صحنه با همان رندرر، فقط با آرایش
 * همان الگو در قاب کوچک کشیده می‌شود. پس پیش از اعمال می‌بینی کارت‌ها کجا
 * می‌نشینند. الگوها فقط برای صحنه‌های «فهرست» و «آمار» ساخته می‌شوند، یعنی
 * صحنه‌های بدون مدیا؛ پس این پیش‌نمایش نه مدیا می‌خواند و نه منتظر شبکه است.
 */
import { useEffect, useRef } from 'react';
import type { LayoutPreset, Project, Scene } from '../types';
import { applyLayoutPreset } from '../lib/layoutPresets';
import { StageRenderer } from '../lib/renderer';
import { sceneSpans, toFa } from '../lib/timeline';

interface LayoutPresetGalleryProps {
  scene: Scene;
  project: Project;
  presets: LayoutPreset[];
  selectedId: string;
  onSelect: (id: string) => void;
  onApply: (id: string) => void;
  onApplyToAll: (id: string) => void;
  onDelete: (id: string) => void;
}

/** بندانگشتی چیدمان: صحنه‌ی فعلی با آرایش همان الگو */
function PresetThumb({
  scene,
  project,
  preset,
}: {
  scene: Scene;
  project: Project;
  preset: LayoutPreset;
}) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const renderer = useRef<StageRenderer | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const width = canvas.clientWidth || 168;
    const height = Math.round((width * 9) / 16);
    if (!renderer.current) {
      renderer.current = new StageRenderer(canvas as unknown as HTMLCanvasElement, null, {
        tileMode: 'plain',
      });
    }
    const r = renderer.current;
    if (!r) return;
    r.resize(width, height, dpr);
    const previewScene = applyLayoutPreset(scene, preset);
    const preview: Project = {
      ...project,
      scenes: [previewScene],
      narration: { ...project.narration, enabled: false, captions: false },
      beats: undefined,
      markers: [],
    };
    const spans = sceneSpans(preview);
    if (!spans.length) return;
    // نزدیک پایان صحنه می‌کشیم تا همه‌ی آیتم‌ها ظاهر شده باشند
    r.draw(preview, spans, spans[0].start + spans[0].duration * 0.94);
  });

  return <canvas ref={ref} className="preset-thumb" aria-hidden="true" />;
}

export function LayoutPresetGallery({
  scene,
  project,
  presets,
  selectedId,
  onSelect,
  onApply,
  onApplyToAll,
  onDelete,
}: LayoutPresetGalleryProps) {
  if (!presets.length) return null;
  return (
    <div className="preset-gallery" role="list" aria-label="گالری الگوهای چیدمان">
      {presets.map((preset) => {
        const active = preset.id === selectedId;
        return (
          <div key={preset.id} className={`preset-card${active ? ' is-active' : ''}`} role="listitem">
            <button
              type="button"
              className="preset-card-pick"
              onClick={() => onSelect(preset.id)}
              title={`انتخاب الگوی «${preset.name}»`}
            >
              <PresetThumb scene={scene} project={project} preset={preset} />
              <span className="preset-card-name">{preset.name}</span>
              <span className="preset-card-meta">{toFa(preset.offsets.length)} آیتم</span>
            </button>
            <div className="preset-card-actions">
              <button
                type="button"
                className="chip-btn"
                onClick={() => {
                  onSelect(preset.id);
                  onApply(preset.id);
                }}
              >
                اعمال
              </button>
              <button
                type="button"
                className="chip-btn"
                onClick={() => {
                  onSelect(preset.id);
                  onApplyToAll(preset.id);
                }}
                title="روی همه‌ی صحنه‌های هم‌نوع این ارائه اعمال می‌شود"
              >
                همه
              </button>
              <button type="button" className="link-btn danger" onClick={() => onDelete(preset.id)}>
                حذف
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
