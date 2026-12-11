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

const ADD_KINDS: SceneKind[] = [
  'map',
  'focus',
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
  return (
    <div className="panel-section">
      <div className="add-row">
        <span className="add-row-label">
          <PlusIcon size={14} /> افزودن صحنه
        </span>
        <div className="add-buttons">
          {ADD_KINDS.map((kind) => (
            <button
              key={kind}
              type="button"
              className="chip-btn"
              onClick={() => onAdd(kind)}
            >
              <KindIcon kind={kind} size={13} />
              {KIND_LABEL[kind]}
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
