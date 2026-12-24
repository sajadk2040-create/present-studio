import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { Scene, SceneKind, SceneSpan } from '../types';
import { toFa } from '../lib/timeline';
import { CopyIcon, FileIcon, PlusIcon, SparkIcon, TrashIcon } from './icons';
import { IconButton, KIND_LABEL, KindIcon } from './primitives';
import { SceneKindThumb } from './SceneKindThumb';

const ADD_KINDS: SceneKind[] = [
  'map',
  'highlight',
  'gallery',
  'chart',
  'title',
  'bullets',
  'stats',
  'quote',
  'social',
  'trail',
  'report',
  'table',
  'newspaper',
  'clip',
  'spatial',
  'org',
  'board',
];

interface SceneListProps {
  scenes: Scene[];
  spans: SceneSpan[];
  selectedId: string;
  onSelect: (index: number) => void;
  onOpen: (index: number) => void;
  onAdd: (kind: SceneKind) => void;
  /** ورود متن/ورد/پیست به‌جای افزودن صحنه‌ی خالی */
  onImportText?: () => void;
  /** باز کردن گالری قالب‌های آماده */
  onOpenPresets?: () => void;
  onDelete: (id: string) => void;
  onDuplicate: (id: string) => void;
  /** جابه‌جایی با درگ (۲٫۰٫۵۹) — جای دکمه‌های بالا/پایین */
  onReorder: (from: number, to: number) => void;
  /** تامبنیلِ آمادهٔ هر صحنه (اختیاری؛ نبودش = پیش‌نمایشِ شماتیک) */
  thumbs?: Record<string, string>;
}

/**
 * «نقشه» و «زومِ محله» ادغام شدند (۲٫۰٫۵۸): خواستهٔ کاربر «گزینهٔ نقشه و زومِ
 * محله را ادغام کن». یک کارت است با دو انتخابِ کوچک — هر دو نوعِ صحنه سرِ
 * جایشان می‌مانند، فقط دو کارتِ جدا اشغالِ جا نمی‌کنند.
 */
const MAP_MODES: Array<{ kind: SceneKind; label: string; hint: string }> = [
  { kind: 'map', label: 'نقشه', hint: 'مسیر بین مبدأ و مقصد با دوربینِ همراه' },
  { kind: 'focus', label: 'زوم محله', hint: 'نمای نزدیکِ یک محله با توقف‌های زمان‌بندی‌شده' },
];

export function SceneList({
  scenes,
  spans,
  selectedId,
  onSelect,
  onOpen,
  onAdd,
  onImportText,
  onOpenPresets,
  onDelete,
  onDuplicate,
  onReorder,
  thumbs,
}: SceneListProps) {
  /**
   * «افزودن صحنه» جمع‌شونده است (۲٫۰٫۵۸): خواستهٔ کاربر «گزینهٔ افزودن صحنه
   * به‌صورتِ جمع‌شونده باشد». پیش‌فرض بسته است تا فهرستِ صحنه‌ها بالا باشد و
   * با باز شدن، هر نوع با یک پیش‌نمایشِ شماتیک می‌آید.
   */
  const [addOpen, setAddOpen] = useState(false);
  const [mapMode, setMapMode] = useState<SceneKind>('map');
  /**
   * درگ برای جابه‌جاییِ ترتیب (۲٫۰٫۵۹): خواستهٔ کاربر «لیستِ صحنه‌ها با درگ
   * ترتیبشان عوض شود و دکمه‌های بالا/پایین حذف شوند».
   */
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [drop, setDrop] = useState<{ index: number; after: boolean } | null>(null);
  /**
   * تصویرِ شناورِ همان ردیف که با نشانگر می‌آید (۲٫۰٫۶۰). خواستهٔ کاربر:
   * «با جابجایی و دراگ همان تامبنیل جابجا شود و مشخص شود در حال درگ است» —
   * پس به‌جای فقط یک خطِ نشانگر، خودِ تامبنیل زیرِ دستِ کاربر می‌رود.
   */
  const [ghost, setGhost] = useState<{
    x: number;
    y: number;
    kind: SceneKind;
    src?: string;
    slot: number;
  } | null>(null);
  const dragRef = useRef<{
    from: number;
    startY: number;
    over: number;
    after: boolean;
    moved: boolean;
  } | null>(null);
  const listRef = useRef<HTMLUListElement | null>(null);
  /** منوی راست‌کلیک: کپی و حذف */
  const [menu, setMenu] = useState<{ id: string; x: number; y: number } | null>(null);

  useEffect(() => {
    if (!menu) return;
    const close = () => setMenu(null);
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenu(null);
    };
    window.addEventListener('pointerdown', close);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointerdown', close);
      window.removeEventListener('keydown', onKey);
    };
  }, [menu]);

  /**
   * ردیفی که نشانگر روی آن است و اینکه در نیمهٔ بالایی است یا پایینی. خطِ
   * نشانگرِ دراپ همان‌جا کشیده می‌شود تا معلوم باشد «بالای این ردیف» یا
   * «پایینش» می‌افتد.
   */
  const slotAtY = (clientY: number): { over: number; after: boolean } => {
    const list = listRef.current;
    if (!list) return { over: 0, after: false };
    const rows = Array.from(list.querySelectorAll('li'));
    for (let i = 0; i < rows.length; i += 1) {
      const rect = rows[i].getBoundingClientRect();
      const middle = rect.top + rect.height / 2;
      if (clientY < middle) return { over: i, after: false };
    }
    return { over: Math.max(0, rows.length - 1), after: true };
  };

  /**
   * اندیسِ مقصد در آرایهٔ کوتاه‌شده (بعد از برداشتنِ ردیفِ کشیده‌شده) — همان
   * چیزی که `onReorder` می‌گیرد.
   */
  const targetIndex = (from: number, over: number, after: boolean): number => {
    const base = over > from ? over - 1 : over;
    return base + (after ? 1 : 0);
  };

  const beginDrag = (index: number) => (event: React.PointerEvent<HTMLElement>) => {
    if (event.button !== 0) return;
    const scene = scenes[index];
    dragRef.current = {
      from: index,
      startY: event.clientY,
      over: index,
      after: true,
      moved: false,
    };
    setDragIndex(index);
    setDrop({ index, after: true });
    const lift = (clientX: number, clientY: number) => {
      setGhost({
        x: clientX,
        y: clientY,
        kind: scene.kind,
        src: thumbs?.[scene.id],
        slot: index + 1,
      });
    };
    const onMove = (moveEvent: PointerEvent) => {
      const state = dragRef.current;
      if (!state) return;
      if (!state.moved && Math.abs(moveEvent.clientY - state.startY) < 4) return;
      if (!state.moved) {
        // اولین حرکت: تامبنیل زیرِ دست می‌آید و صفحه واردِ حالتِ درگ می‌شود
        document.body.classList.add('is-scene-dragging');
      }
      state.moved = true;
      lift(moveEvent.clientX, moveEvent.clientY);
      const slot = slotAtY(moveEvent.clientY);
      if (slot.over !== state.over || slot.after !== state.after) {
        state.over = slot.over;
        state.after = slot.after;
        setDrop({ index: slot.over, after: slot.after });
      }
      setGhost((current) =>
        current ? { ...current, slot: targetIndex(state.from, slot.over, slot.after) + 1 } : current,
      );
    };
    const finish = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', finish);
      window.removeEventListener('pointercancel', finish);
      document.body.classList.remove('is-scene-dragging');
      const state = dragRef.current;
      dragRef.current = null;
      setDragIndex(null);
      setDrop(null);
      setGhost(null);
      if (!state || !state.moved) return;
      const to = targetIndex(state.from, state.over, state.after);
      if (to !== state.from) onReorder(state.from, to);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', finish);
    window.addEventListener('pointercancel', finish);
  };

  return (
    <div className="panel-section">
      <div className={`add-row${addOpen ? ' is-open' : ''}`}>
        <button
          type="button"
          className="add-row-toggle"
          onClick={() => setAddOpen((value) => !value)}
          aria-expanded={addOpen}
        >
          <PlusIcon size={14} />
          <span className="add-row-label">افزودن صحنه</span>
          <span className="add-row-hint">
            {addOpen ? 'یک نوع را انتخاب کن' : `${toFa(ADD_KINDS.length + 1)} نوع صحنه`}
          </span>
          <span className={`add-row-caret${addOpen ? ' is-open' : ''}`} aria-hidden="true">
            ▾
          </span>
        </button>

        {addOpen ? (
          <div className="add-panel">
            <div className="add-grid">
              {/* نقشه و زومِ محله: یک کارت با دو حالت */}
              <div className="add-map-card">
                <SceneKindThumb kind={mapMode} />
                <div className="add-map-modes" role="group" aria-label="نقشه یا زومِ محله">
                  {MAP_MODES.map((mode) => (
                    <button
                      key={mode.kind}
                      type="button"
                      className={`add-mode${mapMode === mode.kind ? ' is-active' : ''}`}
                      onClick={() => setMapMode(mode.kind)}
                      aria-pressed={mapMode === mode.kind}
                      title={mode.hint}
                    >
                      {mode.label}
                    </button>
                  ))}
                </div>
                <button type="button" className="add-card-add" onClick={() => onAdd(mapMode)}>
                  افزودنِ {KIND_LABEL[mapMode]}
                </button>
              </div>

              {ADD_KINDS
                .filter((kind) => kind !== 'map')
                .map((kind) => (
                  <button
                    key={kind}
                    type="button"
                    className="add-card"
                    onClick={() => onAdd(kind)}
                    title={`افزودن صحنهٔ «${KIND_LABEL[kind]}»`}
                  >
                    <SceneKindThumb kind={kind} />
                    <span className="add-card-label">
                      <KindIcon kind={kind} size={12} />
                      {KIND_LABEL[kind]}
                    </span>
                  </button>
                ))}
            </div>

            <div className="add-secondary">
              {onOpenPresets ? (
                <button type="button" className="chip-btn preset-chip" onClick={onOpenPresets}>
                  <SparkIcon size={13} /> قالب‌های آماده
                </button>
              ) : null}
              {onImportText ? (
                <button type="button" className="chip-btn import-chip" onClick={onImportText}>
                  <FileIcon size={13} /> از متن / ورد
                </button>
              ) : null}
            </div>
          </div>
        ) : null}
      </div>

      <ul className={`scene-list${dragIndex !== null ? ' is-reordering' : ''}`} ref={listRef}>
        {scenes.map((scene, index) => {
          const span = spans[index];
          const active = scene.id === selectedId;
          const dragging = dragIndex === index;
          const dropLine =
            dragIndex !== null && dragIndex !== index && drop?.index === index
              ? drop.after
                ? ' is-drop-after'
                : ' is-drop-before'
              : '';
          const thumb = thumbs?.[scene.id];
          return (
            <li
              key={scene.id}
              className={`${dragging ? 'is-dragging' : ''}${dropLine}`}
            >
              <div
                className={`scene-row${active ? ' is-selected' : ''}`}
                onClick={() => onSelect(index)}
                onDoubleClick={() => onOpen(index)}
                onContextMenu={(event) => {
                  event.preventDefault();
                  onSelect(index);
                  setMenu({ id: scene.id, x: event.clientX, y: event.clientY });
                }}
                onPointerDown={beginDrag(index)}
                role="button"
                tabIndex={0}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    onSelect(index);
                    onOpen(index);
                  }
                }}
                title="بکش تا جایش عوض شود · راست‌کلیک: کپی و حذف"
              >
                {/*
                  تامبنیلِ همان صحنه (۲٫۰٫۵۹): اگر رندرِ کوچک آماده باشد همان
                  تصویر، وگرنه پیش‌نمایشِ شماتیکِ نوعِ صحنه.
                */}
                <span className={`scene-thumb kind-${scene.kind}`}>
                  {thumb ? (
                    <img src={thumb} alt="" draggable={false} />
                  ) : (
                    <SceneKindThumb kind={scene.kind} />
                  )}
                  <span className="scene-thumb-index">{toFa(index + 1)}</span>
                </span>
                <span className="scene-body">
                  <span className="scene-title">{scene.title || KIND_LABEL[scene.kind]}</span>
                  <span className="scene-meta">
                    {toFa((span?.duration ?? scene.duration).toFixed(1)).replace('.', '٫')} ثانیه
                  </span>
                </span>
                <span
                  className="scene-actions scene-actions-visible"
                  onPointerDown={(event) => event.stopPropagation()}
                  onClick={(event) => event.stopPropagation()}
                  onDoubleClick={(event) => event.stopPropagation()}
                  onContextMenu={(event) => event.stopPropagation()}
                  onKeyDown={(event) => event.stopPropagation()}
                >
                  <IconButton
                    label={`حذف صحنه ${scene.title || KIND_LABEL[scene.kind]}`}
                    variant="danger"
                    disabled={scenes.length <= 1}
                    onClick={() => onDelete(scene.id)}
                  >
                    <TrashIcon size={14} />
                  </IconButton>
                </span>
                <span className="scene-grip" aria-hidden="true">
                  ⠿
                </span>
              </div>
            </li>
          );
        })}
      </ul>

      {ghost
        ? createPortal(
            <div
              className="scene-drag-ghost"
              dir="rtl"
              style={{ left: `${ghost.x}px`, top: `${ghost.y}px` }}
              aria-hidden="true"
            >
              <span className={`scene-thumb kind-${ghost.kind}`}>
                {ghost.src ? (
                  <img src={ghost.src} alt="" draggable={false} />
                ) : (
                  <SceneKindThumb kind={ghost.kind} />
                )}
              </span>
              <span className="scene-drag-slot">{toFa(ghost.slot)}</span>
            </div>,
            document.body,
          )
        : null}

      {menu
        ? createPortal(
        <div
          className="scene-menu"
          style={{ top: `${menu.y}px`, left: `${menu.x}px` }}
          onPointerDown={(event) => event.stopPropagation()}
          role="menu"
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onDuplicate(menu.id);
              setMenu(null);
            }}
          >
            <CopyIcon size={13} /> کپی از صحنه
          </button>
          <button
            type="button"
            role="menuitem"
            className="is-danger"
            disabled={scenes.length <= 1}
            onClick={() => {
              onDelete(menu.id);
              setMenu(null);
            }}
          >
            <TrashIcon size={13} /> حذفِ صحنه
          </button>
        </div>,
            document.body,
          )
        : null}
    </div>
  );
}
