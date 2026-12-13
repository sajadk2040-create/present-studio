import { useState } from 'react';
import type { Scene, SceneKind, SceneSpan } from '../types';
import { toFa } from '../lib/timeline';
import {
  CopyIcon,
  DownIcon,
  FileIcon,
  PlusIcon,
  SparkIcon,
  TrashIcon,
  UpIcon,
} from './icons';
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
  onMove: (id: string, direction: -1 | 1) => void;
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
  onMove,
}: SceneListProps) {
  /**
   * «افزودن صحنه» جمع‌شونده است (۲٫۰٫۵۸): خواستهٔ کاربر «گزینهٔ افزودن صحنه
   * به‌صورتِ جمع‌شونده باشد». پیش‌فرض بسته است تا فهرستِ صحنه‌ها بالا باشد و
   * با باز شدن، هر نوع با یک پیش‌نمایشِ شماتیک می‌آید.
   */
  const [addOpen, setAddOpen] = useState(false);
  const [mapMode, setMapMode] = useState<SceneKind>('map');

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

      <ul className="scene-list">
        {scenes.map((scene, index) => {
          const span = spans[index];
          const active = scene.id === selectedId;
          return (
            <li key={scene.id}>
              <div
                className={`scene-row${active ? ' is-selected' : ''}`}
                onClick={() => onSelect(index)}
                onDoubleClick={() => onOpen(index)}
                role="button"
                tabIndex={0}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    onSelect(index);
                    onOpen(index);
                  }
                }}
              >
                <span className={`scene-kind kind-${scene.kind}`}>
                  <KindIcon kind={scene.kind} size={14} />
                </span>
                <span className="scene-body">
                  <span className="scene-title">{scene.title || 'بدون عنوان'}</span>
                  <span className="scene-meta">
                    {KIND_LABEL[scene.kind]}
                    <span className="dot">·</span>
                    {toFa((span?.duration ?? scene.duration).toFixed(1))} ثانیه
                    {scene.autoDuration ? (
                      <>
                        <span className="dot">·</span>
                        خودکار
                      </>
                    ) : null}
                  </span>
                </span>
                <span className="scene-actions" onClick={(event) => event.stopPropagation()}>
                  <IconButton
                    label="بالا"
                    onClick={() => onMove(scene.id, -1)}
                    disabled={index === 0}
                  >
                    <UpIcon size={14} />
                  </IconButton>
                  <IconButton
                    label="پایین"
                    onClick={() => onMove(scene.id, 1)}
                    disabled={index === scenes.length - 1}
                  >
                    <DownIcon size={14} />
                  </IconButton>
                  <IconButton label="تکثیر" onClick={() => onDuplicate(scene.id)}>
                    <CopyIcon size={14} />
                  </IconButton>
                  <IconButton
                    label="حذف"
                    variant="danger"
                    onClick={() => onDelete(scene.id)}
                    disabled={scenes.length <= 1}
                  >
                    <TrashIcon size={14} />
                  </IconButton>
                </span>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
