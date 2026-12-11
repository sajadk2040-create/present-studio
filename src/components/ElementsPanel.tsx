import { useEffect, useRef, useState } from 'react';
import type { BoardScene, Project, Scene, Widget, WidgetKind } from '../types';
import { toFa } from '../lib/timeline';
import { StageRenderer } from '../lib/renderer';
import {
  WIDGET_KINDS,
  WIDGET_LABEL,
  WIDGET_NOTE,
  widgetDemo,
  normalizeWidgets,
} from '../lib/widgets';
import { Field, IconButton, Segmented, Slider, TextInput, Toggle } from './primitives';
import { DownIcon, PlusIcon, TrashIcon, UpIcon } from './icons';

/** همه‌ی ویجت‌ها یک‌بار ساخته می‌شوند تا پیش‌نمایش‌ها ثابت بمانند */
const DEMOS: Record<WidgetKind, Widget> = WIDGET_KINDS.reduce(
  (acc, kind) => {
    acc[kind] = widgetDemo(kind);
    return acc;
  },
  {} as Record<WidgetKind, Widget>,
);

export const WIDGET_MIME = 'application/x-present-widget';

function WidgetPreview({ kind, project, progress }: { kind: WidgetKind; project: Project; progress: number }) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const renderer = useRef<StageRenderer | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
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
    if (!r) return;
    r.resize(width, height, dpr);
    r.drawWidgetPreview(DEMOS[kind], project, progress);
  }, [kind, project, progress]);

  return <canvas ref={ref} className="element-preview" aria-hidden="true" />;
}

interface ElementsPanelProps {
  project: Project;
  scene: Scene | undefined;
  onChangeScene: (scene: Scene) => void;
  /** افزودن ویجت: به تخته‌ی انتخاب‌شده، یا ساخت صحنه‌ی داشبورد تازه */
  onAdd: (kind: WidgetKind) => void;
}

/**
 * پنل «المان‌ها» (۱٫۹۴٫۰).
 *
 * هر نمودار/کارت با پیش‌نمایش زنده، انیمیشن و تنظیمات پیش‌فرض آماده است؛ با
 * دوبار کلیک یا کشیدن روی صحنه اضافه می‌شود. کارت‌های تخته‌ی انتخاب‌شده هم
 * همین‌جا ویرایش می‌شوند (عنوان، عدد، درصد، جابه‌جایی و حذف).
 */
export function ElementsPanel({ project, scene, onChangeScene, onAdd }: ElementsPanelProps) {
  const [progress, setProgress] = useState(1);
  const [hint, setHint] = useState<WidgetKind | null>(null);
  const board = scene?.kind === 'board' ? (scene as BoardScene) : null;
  const widgets = board ? normalizeWidgets(board.elements) : [];

  // پیش‌نمایش‌ها یک‌بار از صفر تا یک حرکت می‌کنند تا حس انیمیشن بدهند
  useEffect(() => {
    let frame = 0;
    let raf = 0;
    const tick = () => {
      frame += 1;
      const t = frame / 90;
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

  return (
    <div className="elements-panel">
      <p className="elements-lead">
        نمودار و کارت را انتخاب کنید. <strong>دوبار کلیک</strong> یا{' '}
        <strong>کشیدن روی صحنه</strong> آن را اضافه می‌کند؛ هر المان انیمیشن ورود و
        تنظیمات پیش‌فرض خودش را دارد.
      </p>

      <div className="element-grid">
        {WIDGET_KINDS.map((kind) => (
          <div
            key={kind}
            className={`element-card${hint === kind ? ' is-hinted' : ''}`}
            role="button"
            tabIndex={0}
            draggable
            onDragStart={(event) => {
              event.dataTransfer.setData(WIDGET_MIME, kind);
              event.dataTransfer.setData('text/plain', kind);
              event.dataTransfer.effectAllowed = 'copy';
              setHint(kind);
            }}
            onDragEnd={() => setHint(null)}
            onDoubleClick={() => onAdd(kind)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                onAdd(kind);
              }
            }}
            onClick={() => setHint(kind)}
          >
            <WidgetPreview kind={kind} project={project} progress={progress} />
            <div className="element-meta">
              <span className="element-name">{WIDGET_LABEL[kind]}</span>
              <span className="element-note">{WIDGET_NOTE[kind]}</span>
            </div>
            <button
              type="button"
              className="chip-btn element-add"
              onClick={(event) => {
                event.stopPropagation();
                onAdd(kind);
              }}
            >
              <PlusIcon size={13} />
              افزودن
            </button>
          </div>
        ))}
      </div>

      <div className="divider" />

      {board ? (
        <>
          <div className="elements-head">
            <span>کارت‌های این صحنه</span>
            <span className="elements-count">{toFa(widgets.length)} از ۶</span>
          </div>
          {widgets.length === 0 ? (
            <p className="elements-empty">
              این تخته خالی است؛ از بالا یک المان اضافه کنید.
            </p>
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
      ) : (
        <p className="elements-empty">
          برای ویرایش کارت‌ها یک صحنه‌ی «داشبورد» بسازید؛ با افزودن اولین المان خودش
          ساخته می‌شود.
        </p>
      )}

      <div className="divider" />
      <button
        type="button"
        className="chip-btn elements-new"
        onClick={() => {
          const kind = hint ?? 'bars';
          onAdd(kind);
        }}
      >
        <PlusIcon size={14} />
        صحنه‌ی داشبورد تازه با «{WIDGET_LABEL[hint ?? 'bars']}»
      </button>
      <p className="elements-foot">
        میان‌بر: کارت را بگیرید و روی صحنه رها کنید؛ اگر صحنه‌ی داشبورد انتخاب نشده
        باشد، یک تخته‌ی تازه با همان المان ساخته می‌شود.
      </p>
    </div>
  );
}
