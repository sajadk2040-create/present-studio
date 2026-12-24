/**
 * گالری الگوهای چیدمان (از ۱٫۹۹٫۸).
 *
 * هر الگو یک بندانگشتی واقعی دارد: همان صحنه با همان رندرر، فقط با آرایش
 * همان الگو در قاب کوچک کشیده می‌شود. پس پیش از اعمال می‌بینی کارت‌ها کجا
 * می‌نشینند. الگوها فقط برای صحنه‌های «فهرست» و «آمار» ساخته می‌شوند، یعنی
 * صحنه‌های بدون مدیا؛ پس این پیش‌نمایش نه مدیا می‌خواند و نه منتظر شبکه است.
 */
import { useEffect, useRef, useState } from 'react';
import type { LayoutPreset, Project, Scene } from '../types';
import { applyLayoutPreset, sortPresetsFor, type PresetSort } from '../lib/layoutPresets';
import { RefreshIcon } from './icons';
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
  /** تغییر نام الگو (از ۱٫۹۹٫۹) */
  onRename?: (id: string, name: string) => void;
  /** جابه‌جایی الگو در فهرست دلخواه */
  onMove?: (id: string, direction: 'up' | 'down') => void;
  /** پیش‌نمایش زنده روی بوم با هاور/فوکوس روی کارت (null = پایان) */
  onPreview?: (id: string | null) => void;
  /** برداشتن چیدمان آماده به فهرست الگوهای کاربر (۱٫۹۹٫۱۱) */
  onAdopt?: (id: string) => void;
  /** بازگشت این صحنه به چیدمان خودکار از داخل گالری */
  onResetScene?: () => void;
  /** بازگشت همه‌ی صحنه‌های هم‌نوع به چیدمان خودکار */
  onResetKind?: () => void;
  /** آیا این صحنه جابه‌جایی دستی دارد؟ (برای نمایش دکمه‌ی بازگشت) */
  canResetScene?: boolean;
  /** برون‌بری همه‌ی الگوها به فایل JSON (۱٫۹۹٫۱۲) */
  onExport?: () => void;
  /** درون‌بری الگوها از فایل */
  onImport?: () => void;
  /** پاک‌کردن همه‌ی الگوهای این نوع (۱٫۹۹٫۱۳) */
  onClearKind?: () => void;
  /** الگوی پیش‌فرض این نوع صحنه (۱٫۹۹٫۱۴) */
  defaultId?: string | null;
  onSetDefault?: (id: string) => void;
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
  onRename,
  onMove,
  onPreview,
  onAdopt,
  onResetScene,
  onResetKind,
  canResetScene,
  onExport,
  onImport,
  onClearKind,
  defaultId,
  onSetDefault,
}: LayoutPresetGalleryProps) {
  const [editing, setEditing] = useState<string>('');
  const [draft, setDraft] = useState('');
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<PresetSort>('manual');
  const [confirmClear, setConfirmClear] = useState(false);

  if (!presets.length) return null;

  const needle = query.trim();
  const sorted = sortPresetsFor(presets, sort);
  const visible = needle ? sorted.filter((preset) => preset.name.includes(needle)) : sorted;
  const ownCount = presets.filter((preset) => !preset.builtin).length;

  const commit = (id: string) => {
    onRename?.(id, draft);
    setEditing('');
  };

  return (
    <div className="preset-gallery-wrap">
      <div className="preset-gallery-head">
        <span className="preset-card-meta">{toFa(presets.length)} الگو برای این نوع صحنه</span>
        {canResetScene && onResetScene ? (
          <button
            type="button"
            className="link-btn"
            onClick={onResetScene}
            title="جابه‌جایی دستی همه‌ی آیتم‌های این صحنه پاک می‌شود"
          >
            <RefreshIcon size={12} /> جای خودکار این صحنه
          </button>
        ) : null}
        {onResetKind ? (
          <button
            type="button"
            className="link-btn"
            onClick={onResetKind}
            title="همه‌ی صحنه‌های هم‌نوع این ارائه به چیدمان خودکار برمی‌گردند"
          >
            <RefreshIcon size={12} /> جای خودکار همه‌ی هم‌نوع‌ها
          </button>
        ) : null}
        <label className="preset-sort">
          <span>ترتیب:</span>
          <select
            value={sort}
            onChange={(event) => setSort(event.target.value as PresetSort)}
            aria-label="ترتیب نمایش الگوها"
          >
            <option value="manual">دستی</option>
            <option value="name">نام</option>
            <option value="recent">تازه‌ترین</option>
          </select>
        </label>
        {presets.length >= 6 ? (
          <input
            className="preset-search"
            value={query}
            placeholder="جست‌وجوی نام الگو"
            aria-label="جست‌وجوی الگو"
            onChange={(event) => setQuery(event.target.value)}
          />
        ) : null}
        {onExport ? (
          <button
            type="button"
            className="link-btn"
            onClick={onExport}
            title="همه‌ی الگوهای پروژه در یک فایل JSON ذخیره می‌شود"
          >
            برون‌بری الگوها
          </button>
        ) : null}
        {onImport ? (
          <button
            type="button"
            className="link-btn"
            onClick={onImport}
            title="الگوهای یک فایل JSON به این پروژه اضافه می‌شود"
          >
            درون‌بری از فایل
          </button>
        ) : null}
        {onClearKind && ownCount ? (
          <button
            type="button"
            className={`link-btn${confirmClear ? ' danger is-on' : ''}`}
            onClick={() => {
              if (!confirmClear) {
                setConfirmClear(true);
                return;
              }
              onClearKind();
              setConfirmClear(false);
            }}
            title={
              confirmClear
                ? 'یک کلیک دیگر و همه‌ی الگوهای این نوع پاک می‌شوند'
                : 'همه‌ی الگوهای ساخته‌شده برای این نوع صحنه پاک می‌شوند'
            }
          >
            {confirmClear
              ? `مطمئنی؟ پاک‌کردن ${toFa(ownCount)} الگو`
              : `پاک‌کردن الگوهای این نوع`}
          </button>
        ) : null}
      </div>
      <div className="preset-gallery" role="list" aria-label="گالری الگوهای چیدمان">
      {visible.map((preset) => {
        const active = preset.id === selectedId;
        const isEditing = editing === preset.id;
        const builtin = Boolean(preset.builtin);
        const isDefault = preset.id === defaultId;
        const moved = preset.offsets.filter(
          (entry) => entry && (Math.abs(entry.x) > 0.5 || Math.abs(entry.y) > 0.5),
        ).length;
        return (
          <div
            key={preset.id}
            className={`preset-card${active ? ' is-active' : ''}${builtin ? ' is-builtin' : ''}${
              isDefault ? ' is-default' : ''
            }`}
            role="listitem"
            // پیش‌نمایش زنده: تا وقتی اشاره‌گر روی کارت است، بوم همان آرایش را می‌کشد
            onMouseEnter={() => onPreview?.(preset.id)}
            onMouseLeave={() => onPreview?.(null)}
            onFocus={() => onPreview?.(preset.id)}
            onBlur={() => onPreview?.(null)}
          >
            <button
              type="button"
              className="preset-card-pick"
              onClick={() => onSelect(preset.id)}
              title={`انتخاب الگوی «${preset.name}» — با نگه‌داشتن اشاره‌گر، روی بوم پیش‌نمایش می‌شود`}
            >
              <PresetThumb scene={scene} project={project} preset={preset} />
            </button>
            <div className="preset-card-head">
              {isEditing ? (
                <input
                  className="preset-card-rename"
                  value={draft}
                  autoFocus
                  aria-label="نام تازه‌ی الگو"
                  onChange={(event) => setDraft(event.target.value)}
                  onBlur={() => commit(preset.id)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') commit(preset.id);
                    if (event.key === 'Escape') setEditing('');
                  }}
                />
              ) : (
                <span
                  className="preset-card-name"
                  title={builtin ? 'چیدمان آماده‌ی داخلی' : 'دوبار کلیک برای تغییر نام'}
                  onDoubleClick={() => {
                    if (!onRename || builtin) return;
                    setDraft(preset.name);
                    setEditing(preset.id);
                  }}
                >
                  {preset.name}
                </span>
              )}
              {isDefault ? <span className="preset-card-badge is-default">پیش‌فرض</span> : null}
              {builtin ? <span className="preset-card-badge">آماده</span> : null}
              {onMove && !builtin && sort === 'manual' ? (
                <span className="preset-card-moves">
                  <button
                    type="button"
                    className="preset-move-btn"
                    onClick={() => onMove(preset.id, 'up')}
                    aria-label="بالا"
                    title="یک پله بالاتر"
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    className="preset-move-btn"
                    onClick={() => onMove(preset.id, 'down')}
                    aria-label="پایین"
                    title="یک پله پایین‌تر"
                  >
                    ↓
                  </button>
                </span>
              ) : null}
            </div>
            <span className="preset-card-meta">
              {toFa(preset.offsets.length)} آیتم · {toFa(moved)} جابه‌جاشده
            </span>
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
              {onSetDefault ? (
                <button
                  type="button"
                  className={`link-btn${isDefault ? ' is-on' : ''}`}
                  onClick={() => onSetDefault(preset.id)}
                  title={
                    isDefault
                      ? 'صحنه‌های تازه‌ی این نوع دیگر با این الگو ساخته نمی‌شوند'
                      : 'صحنه‌های تازه‌ی این نوع با همین آرایش ساخته می‌شوند'
                  }
                >
                  {isDefault ? 'پیش‌فرض است' : 'پیش‌فرض کن'}
                </button>
              ) : null}
              {builtin ? (
                onAdopt ? (
                  <button
                    type="button"
                    className="link-btn"
                    onClick={() => onAdopt(preset.id)}
                    title="این آرایش روی صحنه می‌نشیند و در فهرست الگوهای شما ذخیره می‌شود"
                  >
                    ذخیره در فهرست من
                  </button>
                ) : null
              ) : (
                <button
                  type="button"
                  className="link-btn danger"
                  onClick={() => onDelete(preset.id)}
                >
                  حذف
                </button>
              )}
            </div>
          </div>
        );
      })}
      {!visible.length ? (
        <p className="preset-gallery-empty">الگویی با این نام پیدا نشد.</p>
      ) : null}
      </div>
    </div>
  );
}
