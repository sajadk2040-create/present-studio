import { useEffect, useRef, useState } from 'react';
import type { BoardScene, OverlayItem, OverlayKind, Project, Scene, Widget, WidgetKind } from '../types';
import { sceneSpans, toFa } from '../lib/timeline';
import { StageRenderer } from '../lib/renderer';
import {
  WIDGET_KINDS,
  WIDGET_LABEL,
  WIDGET_NOTE,
  widgetDemo,
  normalizeWidgets,
} from '../lib/widgets';
import {
  OVERLAY_KINDS,
  OVERLAY_LABEL,
  OVERLAY_NOTE,
  normalizeOverlays,
  overlayDemo,
} from '../lib/overlays';
import { buildSceneTemplate, SCENE_TEMPLATES, type SceneTemplateId } from '../lib/sceneTemplates';
import {
  ELEMENT_PRESETS_EVENT,
  listElementPresets,
  removeElementPreset,
  saveElementPreset,
  type ElementPreset,
} from '../lib/cardPresets';
import { widgetId } from '../lib/widgets';
import { overlayId } from '../lib/overlays';
import { Field, IconButton, Segmented, Slider, TextInput, Toggle } from './primitives';
import { ChartIcon, CubeIcon, DownIcon, FileIcon, PlusIcon, SaveIcon, TrashIcon, UpIcon } from './icons';
import { CanvasElementPicker } from './CanvasUi';

/** همه‌ی نمونه‌ها یک‌بار ساخته می‌شوند تا پیش‌نمایش‌ها ثابت بمانند */
const WIDGET_DEMOS: Record<WidgetKind, Widget> = WIDGET_KINDS.reduce(
  (acc, kind) => {
    acc[kind] = widgetDemo(kind);
    return acc;
  },
  {} as Record<WidgetKind, Widget>,
);

const PRESET_KIND_LABEL: Record<'stat' | 'widget' | 'overlay', string> = {
  stat: 'کارتِ شاخص',
  widget: 'کارتِ داشبورد',
  overlay: 'المانِ رویدادی',
};

const OVERLAY_DEMOS: Record<OverlayKind, OverlayItem> = OVERLAY_KINDS.reduce(
  (acc, kind) => {
    acc[kind] = overlayDemo(kind);
    return acc;
  },
  {} as Record<OverlayKind, OverlayItem>,
);

export const WIDGET_MIME = 'application/x-present-widget';
export const OVERLAY_MIME = 'application/x-present-overlay';
export const TEMPLATE_MIME = 'application/x-present-template';

const elementDragHandler =
  (mime: string, value: string) => (event: React.DragEvent<HTMLDivElement>) => {
    event.dataTransfer.setData(mime, value);
    event.dataTransfer.setData('text/plain', value);
    event.dataTransfer.effectAllowed = 'copy';
  };

function usePreviewCanvas() {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const renderer = useRef<StageRenderer | null>(null);
  const ensure = (): StageRenderer | null => {
    const canvas = ref.current;
    if (!canvas) return null;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const width = canvas.clientWidth || 220;
    const height = Math.round(width * 0.56);
    if (!renderer.current) {
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      renderer.current = new StageRenderer(canvas as unknown as HTMLCanvasElement, null, {
        tileMode: 'plain',
      });
    }
    const r = renderer.current;
    if (!r) return null;
    r.resize(width, height, dpr);
    return r;
  };
  return { ref, ensure };
}

function WidgetPreview({ kind, project, progress }: { kind: WidgetKind; project: Project; progress: number }) {
  const { ref, ensure } = usePreviewCanvas();
  useEffect(() => {
    ensure()?.drawWidgetPreview(WIDGET_DEMOS[kind], project, progress);
  });
  return <canvas ref={ref} className="element-preview" aria-hidden="true" />;
}

function OverlayPreview({ kind, project, progress }: { kind: OverlayKind; project: Project; progress: number }) {
  const { ref, ensure } = usePreviewCanvas();
  useEffect(() => {
    ensure()?.drawOverlayPreview(OVERLAY_DEMOS[kind], project, progress);
  });
  return <canvas ref={ref} className="element-preview" aria-hidden="true" />;
}

/** پیش‌نمایش قالب صحنه: همان صحنه با همان رندرر، در قاب کوچک */
function SceneTemplatePreview({
  id,
  project,
  progress,
}: {
  id: SceneTemplateId;
  project: Project;
  progress: number;
}) {
  const { ref, ensure } = usePreviewCanvas();
  const primed = useRef(false);
  useEffect(() => {
    const r = ensure();
    if (!r) return;
    const scene = buildSceneTemplate(id, project.media ?? []);
    if (!scene) return;
    const previewProject: Project = {
      ...project,
      scenes: [scene],
      narration: { ...project.narration, enabled: false, captions: false },
    };
    const spans = sceneSpans(previewProject);
    if (!spans.length) return;
    const t = spans[0].duration * Math.max(0.45, Math.min(1, progress));
    const paint = () => r.draw(previewProject, spans, t);
    if (!primed.current) {
      primed.current = true;
      void r.preloadMedia(previewProject).then(paint);
    } else {
      paint();
    }
  });
  return <canvas ref={ref} className="element-preview" aria-hidden="true" />;
}

/** The same visual galleries are available in the sidebar and on the canvas. */
export function OverlayElementPicker({
  project,
  progress,
  onAdd,
}: {
  project: Project;
  progress: number;
  onAdd: (kind: OverlayKind) => void;
}) {
  return (
    <CanvasElementPicker
      label="المان‌های رویدادی"
      icon={<ChartIcon size={16} />}
      choices={OVERLAY_KINDS.map((kind) => ({
        id: kind,
        label: OVERLAY_LABEL[kind],
        description: OVERLAY_NOTE[kind],
        preview: <OverlayPreview kind={kind} project={project} progress={progress} />,
        onSelect: () => onAdd(kind),
        onDragStart: elementDragHandler(OVERLAY_MIME, kind),
      }))}
    />
  );
}

export function WidgetElementPicker({
  project,
  progress,
  onAdd,
}: {
  project: Project;
  progress: number;
  onAdd: (kind: WidgetKind) => void;
}) {
  return (
    <CanvasElementPicker
      label="کارت‌های داشبورد"
      icon={<CubeIcon size={16} />}
      choices={WIDGET_KINDS.map((kind) => ({
        id: kind,
        label: WIDGET_LABEL[kind],
        description: WIDGET_NOTE[kind],
        preview: <WidgetPreview kind={kind} project={project} progress={progress} />,
        onSelect: () => onAdd(kind),
        onDragStart: elementDragHandler(WIDGET_MIME, kind),
      }))}
    />
  );
}

export function SceneTemplateElementPicker({
  project,
  progress,
  onAdd,
}: {
  project: Project;
  progress: number;
  onAdd: (id: SceneTemplateId) => void;
}) {
  return (
    <CanvasElementPicker
      label="قالب‌های صحنه"
      icon={<FileIcon size={16} />}
      choices={SCENE_TEMPLATES.map((template) => ({
        id: template.id,
        label: template.name,
        description: template.note,
        preview: <SceneTemplatePreview id={template.id} project={project} progress={progress} />,
        onSelect: () => onAdd(template.id),
        onDragStart: elementDragHandler(TEMPLATE_MIME, template.id),
      }))}
    />
  );
}

/** کارت قابل کشیدن پنل؛ دوبار کلیک هم همان کار افزودن را می‌کند */
function ElementCard({
  name,
  note,
  onAdd,
  onDragStart,
  active,
  children,
}: {
  name: string;
  note: string;
  onAdd: () => void;
  onDragStart: (event: React.DragEvent<HTMLDivElement>) => void;
  active: boolean;
  children: React.ReactNode;
}) {
  return (
    <div
      className={`element-card${active ? ' is-hinted' : ''}`}
      role="button"
      tabIndex={0}
      draggable
      onDragStart={onDragStart}
      onDoubleClick={onAdd}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onAdd();
        }
      }}
    >
      {children}
      <div className="element-meta">
        <span className="element-name">{name}</span>
        <span className="element-note">{note}</span>
      </div>
      <button
        type="button"
        className="chip-btn element-add"
        onClick={(event) => {
          event.stopPropagation();
          onAdd();
        }}
      >
        <PlusIcon size={13} />
        افزودن
      </button>
    </div>
  );
}

interface ElementsPanelProps {
  project: Project;
  scene: Scene | undefined;
  onChangeScene: (scene: Scene) => void;
  /** افزودن ویجت داشبورد: به تخته‌ی انتخاب‌شده، یا ساخت صحنه‌ی داشبورد تازه */
  onAddWidget: (kind: WidgetKind) => void;
  /** افزودن المان رویدادی روی صحنه‌ی انتخاب‌شده */
  onAddOverlay: (kind: OverlayKind) => void;
  /** افزودن یک قالب صحنه‌ی کامل (کلاژ عکس یا دوربین سه‌بعدی) */
  onAddSceneTemplate: (id: SceneTemplateId) => void;
}

/**
 * پنل «المان‌ها» (۱٫۹۴٫۰ و ۱٫۹۵٫۰).
 *
 * دو خانواده دارد: **المان‌های رویدادی** (کالاوت، حلقه‌های درصد، حباب گفتگو،
 * تایمر و ردیف آدمک) که روی پس‌زمینه‌ی هر صحنه‌ای می‌نشینند، و **کارت‌های
 * داشبورد** که تخته‌ی چندکارتی می‌سازند. همه با پیش‌نمایش زنده، انیمیشن و
 * تنظیمات پیش‌فرض؛ افزودن با دوبار کلیک یا کشیدن روی صحنه.
 */
export function ElementsPanel({
  project,
  scene,
  onChangeScene,
  onAddWidget,
  onAddOverlay,
  onAddSceneTemplate,
}: ElementsPanelProps) {
  const [progress, setProgress] = useState(1);
  /**
   * الگوهای ذخیره‌شده (۲٫۱٫۱): کارتی که کاربر در پنلِ صحنه «ذخیره به‌عنوان
   * الگو» کرده، همین‌جا می‌آید تا در هر صحنهٔ شاخصی چندبار استفاده شود.
   */
  const [presets, setPresets] = useState<ElementPreset[]>(() => listElementPresets());
  useEffect(() => {
    const refresh = () => setPresets(listElementPresets());
    refresh();
    window.addEventListener(ELEMENT_PRESETS_EVENT, refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener(ELEMENT_PRESETS_EVENT, refresh);
      window.removeEventListener('storage', refresh);
    };
  }, []);
  const board = scene?.kind === 'board' ? (scene as BoardScene) : null;
  const widgets = board ? normalizeWidgets(board.elements) : [];
  const overlays = scene ? normalizeOverlays(scene.overlays) : [];

  // پیش‌نمایش‌ها یک‌بار از صفر تا یک حرکت می‌کنند تا حس انیمیشن بدهند
  useEffect(() => {
    let frame = 0;
    let raf = 0;
    const tick = () => {
      frame += 1;
      const t = frame / 70;
      setProgress(t >= 1 ? 1 : Math.max(0.05, t));
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [project.theme, project.accent]);

  const patchWidgets = (next: Widget[]) => {
    if (!board) return;
    onChangeScene({ ...board, elements: normalizeWidgets(next) });
  };

  const patchWidget = (index: number, patch: Partial<Widget>) => {
    patchWidgets(widgets.map((item, i) => (i === index ? { ...item, ...patch } : item)));
  };

  const moveWidget = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= widgets.length) return;
    const next = [...widgets];
    [next[index], next[target]] = [next[target], next[index]];
    patchWidgets(next);
  };

  const patchOverlays = (next: OverlayItem[]) => {
    if (!scene) return;
    onChangeScene({ ...scene, overlays: normalizeOverlays(next) });
  };

  const patchOverlay = (index: number, patch: Partial<OverlayItem>) => {
    patchOverlays(overlays.map((item, i) => (i === index ? { ...item, ...patch } : item)));
  };

  const moveOverlay = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= overlays.length) return;
    const next = [...overlays];
    [next[index], next[target]] = [next[target], next[index]];
    patchOverlays(next);
  };

  return (
    <div className="elements-panel">
      <p className="elements-lead">
        از بازشوی هر گروه، المان را با پیش‌نمایش انتخاب کنید یا آن را{' '}
        <strong>روی صحنه بکشید</strong>. هر المان انیمیشن ورود و تنظیمات پیش‌فرض
        خودش را دارد.
      </p>

      <OverlayElementPicker project={project} progress={progress} onAdd={onAddOverlay} />

      <div className="divider" />

      <div className="elements-head">
        <span>الگوهای المان</span>
        <span className="elements-count">{toFa(presets.length)} الگو</span>
      </div>
      {presets.length === 0 ? (
        <p className="elements-empty">
          هنوز الگویی ذخیره نکرده‌ای. پایینِ هر کارتِ «شاخص‌ها» (تبِ «صحنه») و
          کنارِ هر کارتِ داشبورد یا المانِ رویدادی، دکمهٔ «ذخیره به‌عنوان الگو»
          هست؛ همان المان با انیمیشن و اندازه‌اش این‌جا می‌آید و چندبار قابلِ
          استفاده است.
        </p>
      ) : (
        <div className="board-list">
          {presets.map((preset) => {
            const body = preset.body as { title?: string; label?: string; value?: string; parts?: unknown };
            const canAdd =
              preset.kind === 'stat'
                ? scene?.kind === 'stats'
                : preset.kind === 'widget'
                  ? scene?.kind === 'board'
                  : Boolean(scene);
            return (
              <div className="board-row" key={preset.id}>
                <div className="board-row-head">
                  <span className="board-row-name">{preset.name}</span>
                  <div className="board-row-actions">
                    <button
                      type="button"
                      className="soft-btn preset-add"
                      disabled={!canAdd}
                      onClick={() => {
                        if (!scene) return;
                        if (preset.kind === 'stat' && scene.kind === 'stats') {
                          onChangeScene({
                            ...scene,
                            stats: [
                              ...scene.stats,
                              { ...(preset.body as unknown as Record<string, unknown>) } as never,
                            ],
                          });
                          return;
                        }
                        if (preset.kind === 'widget' && scene.kind === 'board') {
                          onChangeScene({
                            ...scene,
                            elements: normalizeWidgets([
                              ...widgets,
                              { ...(preset.body as unknown as Widget), id: widgetId('w') },
                            ]),
                          });
                          return;
                        }
                        if (preset.kind === 'overlay') {
                          onChangeScene({
                            ...scene,
                            overlays: normalizeOverlays([
                              ...overlays,
                              { ...(preset.body as OverlayItem), id: overlayId('ov') },
                            ]),
                          });
                        }
                      }}
                      title={
                        canAdd
                          ? 'یک نسخه از این الگو به صحنه اضافه کن'
                          : preset.kind === 'stat'
                            ? 'الگوی کارت فقط به صحنهٔ «شاخص‌ها» اضافه می‌شود'
                            : preset.kind === 'widget'
                              ? 'الگوی کارتِ داشبورد فقط به تخته اضافه می‌شود'
                              : 'اول یک صحنه انتخاب کن'
                      }
                    >
                      <PlusIcon size={14} /> افزودن
                    </button>
                    <IconButton label="حذف" onClick={() => removeElementPreset(preset.id)}>
                      <TrashIcon size={14} />
                    </IconButton>
                  </div>
                </div>
                <span className="field-hint">
                  {PRESET_KIND_LABEL[preset.kind]} · {body.value ?? ''} {body.label ?? body.title ?? ''}
                  {body.parts ? ' · با انیمیشنِ قسمت‌ها' : ''}
                </span>
              </div>
            );
          })}
        </div>
      )}

      <div className="divider" />

      {scene ? (
        <>
          <div className="elements-head">
            <span>المان‌های این صحنه</span>
            <span className="elements-count">{toFa(overlays.length)} از ۶</span>
          </div>
          {overlays.length === 0 ? (
            <p className="elements-empty">
              این صحنه هنوز المان رویدادی ندارد؛ از بالا یکی اضافه کنید. المان‌ها همیشه
              تیز می‌مانند، حتی وقتی پس‌زمینه بلور است.
            </p>
          ) : null}
          <div className="board-list">
            {overlays.map((overlay, index) => (
              <div className="board-row" key={overlay.id}>
                <div className="board-row-head">
                  <span className="board-row-name">
                    {toFa(index + 1)}. {OVERLAY_LABEL[overlay.kind]}
                  </span>
                  <div className="board-row-actions">
                    <IconButton label="بالا" onClick={() => moveOverlay(index, -1)} disabled={index === 0}>
                      <UpIcon size={14} />
                    </IconButton>
                    <IconButton
                      label="پایین"
                      onClick={() => moveOverlay(index, 1)}
                      disabled={index === overlays.length - 1}
                    >
                      <DownIcon size={14} />
                    </IconButton>
                    <IconButton
                      label="ذخیره به‌عنوان الگو"
                      onClick={() => saveElementPreset('overlay', overlay)}
                    >
                      <SaveIcon size={14} />
                    </IconButton>
                    <IconButton
                      label="حذف"
                      onClick={() => patchOverlays(overlays.filter((_, i) => i !== index))}
                    >
                      <TrashIcon size={14} />
                    </IconButton>
                  </div>
                </div>
                <div className="board-row-fields">
                  <TextInput
                    value={overlay.title}
                    placeholder="عنوان"
                    onChange={(event) => patchOverlay(index, { title: event.target.value })}
                  />
                  <TextInput
                    value={overlay.value ?? ''}
                    placeholder="برچسب/قیمت"
                    onChange={(event) => patchOverlay(index, { value: event.target.value })}
                  />
                </div>
                {overlay.kind === 'callout' || overlay.kind === 'timer' ? (
                  <TextInput
                    value={overlay.body ?? ''}
                    placeholder="متن توضیح"
                    onChange={(event) => patchOverlay(index, { body: event.target.value })}
                  />
                ) : null}
                <Slider
                  label="جای افقی"
                  value={Math.round((overlay.x ?? 0.5) * 100)}
                  min={0}
                  max={100}
                  step={1}
                  format={(value) => `${toFa(Math.round(value))}٪`}
                  onChange={(value) => patchOverlay(index, { x: value / 100 })}
                />
                <Slider
                  label="جای عمودی"
                  value={Math.round((overlay.y ?? 0.46) * 100)}
                  min={0}
                  max={100}
                  step={1}
                  format={(value) => `${toFa(Math.round(value))}٪`}
                  onChange={(value) => patchOverlay(index, { y: value / 100 })}
                />
                <Slider
                  label="اندازه"
                  value={Math.round((overlay.scale ?? 1) * 100)}
                  min={50}
                  max={160}
                  step={2}
                  format={(value) => `${toFa(Math.round(value))}٪`}
                  onChange={(value) => patchOverlay(index, { scale: value / 100 })}
                />
                {overlay.kind === 'callout' ? (
                  <Field label="جهت جعبه">
                    <Segmented
                      value={overlay.side ?? 'end'}
                      options={[
                        { value: 'end' as const, label: 'راست' },
                        { value: 'start' as const, label: 'چپ' },
                        { value: 'top' as const, label: 'بالا' },
                        { value: 'bottom' as const, label: 'پایین' },
                      ]}
                      onChange={(value) => patchOverlay(index, { side: value })}
                    />
                  </Field>
                ) : null}
              </div>
            ))}
          </div>
          <div className="divider" />
          <Toggle
            label="بلور پس‌زمینه زیر المان‌ها"
            hint="پس‌زمینه‌ی صحنه تار می‌شود و المان‌ها تیز می‌مانند"
            checked={
              scene.spotlight?.mode === 'blur' &&
              scene.spotlight?.strength > 0 &&
              Boolean(scene.spotlight?.full)
            }
            onChange={(on) =>
              onChangeScene({
                ...scene,
                spotlight: on
                  ? { x: 0.5, y: 0.5, radius: 0.12, strength: 0.9, mode: 'blur', follow: 'fixed', full: true }
                  : null,
              })
            }
          />
        </>
      ) : null}

      <div className="divider" />

      <WidgetElementPicker project={project} progress={progress} onAdd={onAddWidget} />

      <div className="divider" />

      {board ? (
        <>
          <div className="elements-head">
            <span>کارت‌های این تخته</span>
            <span className="elements-count">{toFa(widgets.length)} از ۶</span>
          </div>
          {widgets.length === 0 ? (
            <p className="elements-empty">این تخته خالی است؛ از بالا یک کارت اضافه کنید.</p>
          ) : null}
          <div className="board-list">
            {widgets.map((widget, index) => (
              <div className="board-row" key={widget.id}>
                <div className="board-row-head">
                  <span className="board-row-name">
                    {toFa(index + 1)}. {WIDGET_LABEL[widget.kind]}
                  </span>
                  <div className="board-row-actions">
                    <IconButton
                      label="بالا"
                      onClick={() => moveWidget(index, -1)}
                      disabled={index === 0}
                    >
                      <UpIcon size={14} />
                    </IconButton>
                    <IconButton
                      label="پایین"
                      onClick={() => moveWidget(index, 1)}
                      disabled={index === widgets.length - 1}
                    >
                      <DownIcon size={14} />
                    </IconButton>
                    <IconButton
                      label="ذخیره به‌عنوان الگو"
                      onClick={() => saveElementPreset('widget', widget)}
                    >
                      <SaveIcon size={14} />
                    </IconButton>
                    <IconButton
                      label="حذف"
                      onClick={() => patchWidgets(widgets.filter((_, i) => i !== index))}
                    >
                      <TrashIcon size={14} />
                    </IconButton>
                  </div>
                </div>
                <div className="board-row-fields">
                  <TextInput
                    value={widget.title}
                    placeholder="عنوان کارت"
                    onChange={(event) => patchWidget(index, { title: event.target.value })}
                  />
                  <TextInput
                    value={widget.value}
                    placeholder="عدد یا متن بزرگ"
                    onChange={(event) => patchWidget(index, { value: event.target.value })}
                  />
                </div>
                {(widget.kind === 'progress' ||
                  widget.kind === 'donut' ||
                  widget.kind === 'gauge') && (
                  <Slider
                    label="درصد"
                    value={Math.round(widget.percent ?? 0)}
                    min={0}
                    max={100}
                    step={1}
                    format={(value) => `${toFa(Math.round(value))}٪`}
                    onChange={(value) => patchWidget(index, { percent: value })}
                  />
                )}
                {widget.kind === 'kpi' || widget.kind === 'gauge' ? (
                  <div className="board-row-fields">
                    <TextInput
                      value={widget.note ?? ''}
                      placeholder="برچسب روند مثلاً ۱۲٪+"
                      onChange={(event) => patchWidget(index, { note: event.target.value })}
                    />
                    <Segmented
                      value={widget.trend === 'down' ? 'down' : 'up'}
                      options={[
                        { value: 'up' as const, label: 'رشد' },
                        { value: 'down' as const, label: 'افت' },
                      ]}
                      onChange={(value) => patchWidget(index, { trend: value })}
                    />
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        </>
      ) : (
        <p className="elements-empty">
          برای ویرایش کارت‌های داشبورد یک تخته بسازید؛ با افزودن اولین کارت خودش ساخته
          می‌شود.
        </p>
      )}

      {board ? (
        <>
          <div className="divider" />
          <Field label="نوع محو این تخته" hint="بلور: فقط کارت فعال تیز می‌ماند">
            <Segmented
              value={board.spotlight?.mode === 'dim' ? 'dim' : 'blur'}
              options={[
                { value: 'dim' as const, label: 'تیره' },
                { value: 'blur' as const, label: 'بلور' },
              ]}
              onChange={(value) =>
                onChangeScene({
                  ...board,
                  spotlight: {
                    ...(board.spotlight ?? { x: 0.5, y: 0.5, radius: 0.3, strength: 0.85 }),
                    mode: value,
                    follow: 'auto',
                  },
                })
              }
            />
          </Field>
          <Toggle
            label="فوکس دنبال کارت فعال"
            checked={board.spotlight?.follow === 'auto'}
            onChange={(on) =>
              onChangeScene({
                ...board,
                spotlight: {
                  ...(board.spotlight ?? { x: 0.5, y: 0.5, radius: 0.3, strength: 0.85, mode: 'blur' }),
                  follow: on ? 'auto' : 'fixed',
                },
              })
            }
          />
        </>
      ) : null}

      <div className="divider" />

      <SceneTemplateElementPicker project={project} progress={progress} onAdd={onAddSceneTemplate} />

      <p className="elements-foot">
        میان‌بر: کارت را بگیرید و روی صحنه رها کنید. المان رویدادی روی همان صحنه
        می‌نشیند؛ کارت داشبورد اگر تخته انتخاب نشده باشد یک تخته‌ی تازه می‌سازد.
      </p>
    </div>
  );
}
