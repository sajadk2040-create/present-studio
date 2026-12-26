import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Scene } from '../types';
import {
  clearLayerOffsets,
  clearLayerTiming,
  hasCustomOffset,
  hasCustomTiming,
  isItemLocked,
  layerOffset,
  MOVABLE_ITEM_KINDS,
  sceneLayers,
  withItemLock,
  withLayerOffset,
} from '../lib/layers';
import { SceneLayerRows } from './SceneLayerRows';
import type { LayoutPreset, Project } from '../types';
import { LayoutPresetGallery } from './LayoutPresetGallery';
import { toFa } from '../lib/timeline';
import { RefreshIcon } from './icons';

interface SceneLayersProps {
  scene: Scene;
  /** کل پروژه؛ فقط برای پیش‌نمایش بندانگشتی الگوها */
  project?: Project;
  /** زمان شروع صحنه روی خط زمان کل پروژه */
  sceneStart: number;
  duration: number;
  /** زمان پخش کل پروژه */
  time: number;
  /** لایه‌های انتخاب‌شده (آخری، لایه‌ی فعال ویرایشگر است) */
  selectedLayers: string[];
  onSelectLayers: (ids: string[]) => void;
  onChange: (scene: Scene) => void;
  onSeek: (time: number) => void;
  /** ضرب پروژه؛ زمان‌بندی قاب‌های گالری از آن می‌آید */
  bpm?: number;
  /** هم‌ترازکردن آیتم‌های انتخاب‌شده */
  onAlign?: (mode: 'right' | 'left' | 'centerX' | 'top' | 'bottom' | 'centerY') => void;
  /** فاصله‌ی برابر بین آیتم‌های انتخاب‌شده */
  onDistribute?: (axis: 'x' | 'y') => void;
  /** الگوهای چیدمانِ همین نوع صحنه (۱٫۹۹٫۶) */
  presets?: LayoutPreset[];
  /** ذخیره‌ی چیدمان فعلی با نام؛ شناسه‌ی الگوی ذخیره‌شده را برمی‌گرداند */
  onSavePreset?: (name: string, lock: boolean, applyAll: boolean) => string | null;
  /** اعمال الگو؛ `lock` یعنی موقعیت آیتم‌ها هم بعد از اعمال قفل شود */
  onApplyPreset?: (id: string, lock?: boolean) => void;
  /** همان الگو روی همه‌ی صحنه‌های هم‌نوع پروژه (۱٫۹۹٫۷) */
  onApplyPresetToAll?: (id: string, lock?: boolean) => void;
  onDeletePreset?: (id: string) => void;
  /** تغییر نام الگو با دوبار کلیک روی نام (۱٫۹۹٫۹) */
  onRenamePreset?: (id: string, name: string) => void;
  /** جابه‌جایی الگو در فهرست دلخواه */
  onMovePreset?: (id: string, direction: 'up' | 'down') => void;
  /** پیش‌نمایش زنده روی بوم با هاور روی کارت گالری */
  onPreviewPreset?: (id: string | null) => void;
  /** برداشتن چیدمان آماده به فهرست الگوهای کاربر (۱٫۹۹٫۱۱) */
  onAdoptPreset?: (id: string, lock?: boolean) => void;
  /** بازگشت همه‌ی صحنه‌های هم‌نوع به چیدمان خودکار */
  onResetSameKind?: () => void;
  /** برون‌بری/درون‌بری الگوها به فایل (۱٫۹۹٫۱۲) */
  onExportPresets?: () => void;
  onImportPresets?: () => void;
  /** پاک‌کردن همه‌ی الگوهای این نوع صحنه (۱٫۹۹٫۱۳) */
  onClearPresets?: () => void;
  /** الگوی پیش‌فرض این نوع صحنه و تعیینش (۱٫۹۹٫۱۴) */
  defaultPresetId?: string | null;
  onSetDefaultPreset?: (id: string) => void;
  /** نام الگویی که همین حالا روی بوم پیش‌نمایش می‌شود */
  previewPresetName?: string | null;
}

/**
 * تایم‌لاین لایه‌های صحنه (از ۱٫۹۹٫۰).
 *
 * هر صحنه مثل یک اسلاید است: عنوان، رسانه و هر آیتمی که روی آن می‌نشیند یک
 * ردیف جدا دارد. ردیف آیتم‌ها را می‌شود مستقیم کشید تا زمان ورودش عوض شود و
 * با انتخاب هر ردیف، تنظیم‌های همان آیتم همین‌جا باز می‌شود — بدون رفتن به
 * پنل تنظیمات.
 */
export function SceneLayers({
  scene,
  project,
  sceneStart,
  duration,
  time,
  selectedLayers,
  onSelectLayers,
  onChange,
  onSeek,
  bpm,
  onAlign,
  onDistribute,
  presets,
  onSavePreset,
  onApplyPreset,
  onApplyPresetToAll,
  onDeletePreset,
  onRenamePreset,
  onMovePreset,
  onPreviewPreset,
  onAdoptPreset,
  onResetSameKind,
  onExportPresets,
  onImportPresets,
  onClearPresets,
  defaultPresetId,
  onSetDefaultPreset,
  previewPresetName,
}: SceneLayersProps) {
  const layers = useMemo(() => sceneLayers(scene, { bpm }), [scene, bpm]);
  const [open, setOpen] = useState(false);
  const [presetId, setPresetId] = useState('');
  const [saveOpen, setSaveOpen] = useState(false);
  const [presetName, setPresetName] = useState('');
  const [presetLock, setPresetLock] = useState(false);
  const [presetAll, setPresetAll] = useState(false);
  /** قفل موقعیت آیتم‌ها بعد از اعمال (۱٫۹۹٫۱۰) */
  const [lockAfterApply, setLockAfterApply] = useState(false);
  const [galleryOpen, setGalleryOpen] = useState(false);
  const selectedSet = useMemo(() => new Set(selectedLayers), [selectedLayers]);
  const pickedItems = layers.filter((layer) => layer.kind === 'item' && selectedSet.has(layer.id));
  const freeItemLayout = MOVABLE_ITEM_KINDS.has(scene.kind);
  // اگر الگوی انتخاب‌شده از فهرست حذف شد یا نوع صحنه عوض شد، انتخاب پاک شود
  const pickedPreset = presets?.find((entry) => entry.id === presetId) ?? null;
  useEffect(() => {
    if (presetId && !presets?.some((entry) => entry.id === presetId)) setPresetId('');
  }, [presetId, presets]);

  return (
    <section className={`scene-layers${open ? ' is-open' : ''}`} aria-label="لایه‌های صحنه">
      <header className="scene-layers-head">
        <button
          type="button"
          className="scene-layers-toggle"
          onClick={() => setOpen((value) => !value)}
          aria-expanded={open}
        >
          <span className={`scene-layers-caret${open ? ' is-open' : ''}`} aria-hidden="true">
            ▾
          </span>
          <span className="scene-layers-title">لایه‌های این صحنه</span>
          <span className="scene-layers-count">{toFa(layers.length)} لایه</span>
        </button>
        <div className="scene-layers-actions">
          {pickedItems.length > 1 && freeItemLayout ? (
            <>
              <span className="scene-layers-count">{toFa(pickedItems.length)} لایه انتخاب شده</span>
              <button
                type="button"
                className="link-btn"
                onClick={() => {
                  let next = scene;
                  pickedItems.forEach((layer) => {
                    next = withLayerOffset(next, layer, null);
                  });
                  onChange(next);
                }}
                title="جای دستی آیتم‌های انتخاب‌شده پاک می‌شود"
              >
                <RefreshIcon size={12} /> جای خودکار انتخاب‌شده‌ها
              </button>
              {onAlign
                ? ([
                    ['right', 'راست'],
                    ['centerX', 'وسط افقی'],
                    ['left', 'چپ'],
                    ['top', 'بالا'],
                    ['centerY', 'وسط عمودی'],
                    ['bottom', 'پایین'],
                  ] as const).map(([mode, label]) => (
                    <button
                      key={mode}
                      type="button"
                      className="chip-btn"
                      onClick={() => onAlign(mode)}
                      title={`همه‌ی آیتم‌های انتخاب‌شده هم‌تراز «${label}» می‌شوند`}
                    >
                      {label}
                    </button>
                  ))
                : null}
              {onDistribute && pickedItems.length > 2
                ? ([
                    ['x', 'فاصله‌ی افقی'],
                    ['y', 'فاصله‌ی عمودی'],
                  ] as const).map(([axis, label]) => (
                    <button
                      key={axis}
                      type="button"
                      className="chip-btn"
                      onClick={() => onDistribute(axis)}
                      title="دو سر ثابت می‌مانند و فاصله‌ی بین کارت‌ها یکسان می‌شود"
                    >
                      {label}
                    </button>
                  ))
                : null}
              <button
                type="button"
                className="link-btn"
                onClick={() => {
                  const allLocked = pickedItems.every((layer) => isItemLocked(scene, layer.index));
                  let next = scene;
                  pickedItems.forEach((layer) => {
                    next = withItemLock(next, layer.index, !allLocked);
                  });
                  onChange(next);
                }}
              >
                {pickedItems.every((layer) => isItemLocked(scene, layer.index))
                  ? 'بازکردن قفل'
                  : 'قفل‌کردن'}
              </button>
            </>
          ) : null}
          {onSavePreset && freeItemLayout ? (
            <div className="scene-presets">
              {presets && presets.length ? (
                <select
                  className="scene-presets-pick"
                  value={presetId}
                  onChange={(event) => setPresetId(event.target.value)}
                  title="الگوهای چیدمانِ همین نوع صحنه"
                  aria-label="الگوی چیدمان"
                >
                  <option value="">الگوی چیدمان…</option>
                  {presets.map((entry) => (
                    <option key={entry.id} value={entry.id}>
                      {entry.name}
                    </option>
                  ))}
                </select>
              ) : null}
              {pickedPreset && onApplyPreset ? (
                <button
                  type="button"
                  className="chip-btn"
                  onClick={() => onApplyPreset(pickedPreset.id, lockAfterApply)}
                  title="این چیدمان روی صحنه‌ی فعلی اعمال می‌شود"
                >
                  <RefreshIcon size={12} /> اعمال
                </button>
              ) : null}
              {pickedPreset && onApplyPresetToAll ? (
                <button
                  type="button"
                  className="chip-btn"
                  onClick={() => onApplyPresetToAll(pickedPreset.id, lockAfterApply)}
                  title="این چیدمان روی همه‌ی صحنه‌های هم‌نوع این ارائه اعمال می‌شود"
                >
                  روی همه‌ی هم‌نوع‌ها
                </button>
              ) : null}
              {pickedPreset && onDeletePreset && !pickedPreset.builtin ? (
                <button
                  type="button"
                  className="link-btn danger"
                  onClick={() => onDeletePreset(pickedPreset.id)}
                  title="این الگو از فهرست حذف می‌شود"
                >
                  حذف الگو
                </button>
              ) : null}
              <button
                type="button"
                className="link-btn"
                onClick={() => setSaveOpen((value) => !value)}
                title="چیدمان دستی این صحنه با یک نام ذخیره می‌شود تا روی صحنه‌ی هم‌نوع اعمال شود"
              >
                {saveOpen ? 'بستن' : 'ذخیره‌ی چیدمان'}
              </button>
              {presets && presets.length ? (
                <>
                  <button
                    type="button"
                    className={`link-btn${galleryOpen ? ' is-on' : ''}`}
                    onClick={() => setGalleryOpen((value) => !value)}
                    aria-expanded={galleryOpen}
                    title="همه‌ی الگوها با پیش‌نمایش چیدمان"
                  >
                    گالری الگوها
                  </button>
                  <label className="scene-presets-lock">
                    <input
                      type="checkbox"
                      checked={lockAfterApply}
                      onChange={(event) => setLockAfterApply(event.target.checked)}
                    />
                    <span>قفل بعد از اعمال</span>
                  </label>
                </>
              ) : null}
            </div>
          ) : null}
          {!freeItemLayout ? (
            <span className="scene-layers-hint">
              {scene.kind === 'spatial'
                ? 'جابه‌جایی مستقل با x/y/z همین آیتم انجام می‌شود؛ تراز گروهی با itemOffset فعال نیست.'
                : 'جابه‌جایی مستقل آیتم در این صحنه ثابت است؛ برای کل محتوا از چیدمانِ صحنه → بدنه استفاده کن.'}
            </span>
          ) : null}
          {freeItemLayout && hasCustomOffset(scene) ? (
            <button
              type="button"
              className="link-btn"
              onClick={() => onChange(clearLayerOffsets(scene))}
              title="همه‌ی آیتم‌های جابه‌جاشده‌ی این صحنه به جای خودکار برمی‌گردند"
            >
              <RefreshIcon size={12} /> جای خودکار همه
            </button>
          ) : null}
          {hasCustomTiming(scene) ? (
            <button
              type="button"
              className="link-btn"
              onClick={() => {
                onChange(clearLayerTiming(scene));
                onSelectLayers([]);
              }}
              title="همه‌ی زمان‌های دستی این صحنه پاک می‌شود و چیدمان خودکار برمی‌گردد"
            >
              <RefreshIcon size={12} /> زمان خودکار همه
            </button>
          ) : (
            <span className="scene-layers-hint">روی نوار هر آیتم بکش تا زمان ورودش عوض شود</span>
          )}
        </div>
        {previewPresetName ? (
          <span className="scene-presets-preview">
            پیش‌نمایش روی بوم: «{previewPresetName}» — برای ماندن، «اعمال» را بزن
          </span>
        ) : null}
        {freeItemLayout && saveOpen && onSavePreset ? (
          <div className="scene-presets-form">
            <input
              value={presetName}
              placeholder={hasCustomOffset(scene) ? 'نام الگو (خالی = شماره‌ی خودکار)' : 'اول یک آیتم را روی بوم جابه‌جا کن'}
              onChange={(event) => setPresetName(event.target.value)}
              disabled={!hasCustomOffset(scene)}
              aria-label="نام الگوی چیدمان"
              onKeyDown={(event) => {
                if (event.key !== 'Enter') return;
                const id = onSavePreset(presetName, presetLock, presetAll);
                if (id) {
                  setPresetId(id);
                  setPresetName('');
                  setSaveOpen(false);
                }
              }}
            />
            <label className="scene-presets-lock">
              <input
                type="checkbox"
                checked={presetLock}
                onChange={(event) => setPresetLock(event.target.checked)}
              />
              <span>قفل موقعیت آیتم‌ها</span>
            </label>
            <label className="scene-presets-lock">
              <input
                type="checkbox"
                checked={presetAll}
                onChange={(event) => setPresetAll(event.target.checked)}
              />
              <span>روی همه‌ی هم‌نوع‌ها هم اعمال شود</span>
            </label>
            <button
              type="button"
              className="chip-btn"
              disabled={!hasCustomOffset(scene)}
              onClick={() => {
                const id = onSavePreset(presetName, presetLock, presetAll);
                if (id) {
                  setPresetId(id);
                  setPresetName('');
                  setSaveOpen(false);
                }
              }}
            >
              ذخیره
            </button>
            <span className="scene-layers-hint">
              این الگو فقط در صحنه‌های همین نوع در فهرست می‌آید.
            </span>
          </div>
        ) : null}
      </header>

      {open ? (
        <div className="scene-layers-shell">
          {freeItemLayout && galleryOpen && project && presets && presets.length ? (
            <div className="scene-layers-gallery">
              <LayoutPresetGallery
                scene={scene}
                project={project}
                presets={presets}
                selectedId={presetId}
                onSelect={setPresetId}
                onApply={(id) => onApplyPreset?.(id, lockAfterApply)}
                onApplyToAll={(id) => onApplyPresetToAll?.(id, lockAfterApply)}
                onDelete={(id) => {
                  onDeletePreset?.(id);
                  setPresetId('');
                }}
              />
            </div>
          ) : null}
          <SceneLayerRows
            scene={scene}
            duration={duration}
            sceneStart={sceneStart}
            time={time}
            selectedLayers={selectedLayers}
            onSelectLayers={onSelectLayers}
            onChange={onChange}
            onSeek={onSeek}
            bpm={bpm}
          />
        </div>
      ) : null}
    </section>
  );
}
