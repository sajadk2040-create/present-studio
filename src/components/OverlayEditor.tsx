import type { OverlayAnim, OverlayExit, OverlayItem, OverlayKind, Scene } from '../types';
import { Field, Select, Slider, TextArea, TextInput } from './primitives';
import {
  ITEM_DURATION_MIN,
  overlayDurationAt,
  overlayStart,
  withOverlayDuration,
  withOverlayPatch,
  withOverlayStart,
} from '../lib/layers';
import {
  OVERLAY_KINDS,
  OVERLAY_LABEL,
  OVERLAY_NOTE,
  normalizeOverlays,
  OVERLAY_ENTER,
  OVERLAY_EXIT,
  overlayAt,
} from '../lib/overlays';
import { toFa } from '../lib/timeline';

/**
 * تنظیماتِ کاملِ «المان‌های اضافه‌شده» (۲٫۰٫۴۹).
 *
 * ایراد کاربر: «با اضافه‌کردن یک المان به صحنه، تنظیماتی ندارد مثل اندازه، محل
 * قرارگیری، انیمیشن‌ها و سایر موارد مرتبط با آن المان». پیش‌تر المان فقط با
 * مقادیرِ نمونه ساخته می‌شد و هیچ پنلی برای ویرایشش نبود. حالا هر المان یک کارت
 * کامل دارد: متن و عدد، جای دقیق روی صحنه، اندازه، چرخش، شفافیت، افکتِ ورود و
 * زمانِ ورود/مدت — دقیقاً همان عددهایی که نوارِ زمان نشان می‌دهد.
 */
export interface OverlayFieldsProps {
  scene: Scene;
  onChange: (scene: Scene) => void;
  /** اگر عدد بدهی، فقط همان یک المان نمایش داده می‌شود (ویرایشگرِ ردیفِ نوار زمان) */
  index?: number;
  /** دکمه‌های افزودن المان بالای فهرست بیاید؟ */
  showAdd?: boolean;
  /** مدت صحنه برای سقفِ فیلدِ زمان */
  duration?: number;
  /** ثانیهٔ خطِ زمان؛ المانِ تازه از همین‌جا شروع می‌شود (۲٫۰٫۵۱) */
  atTime?: number | null;
}


export function OverlayFields({
  scene,
  onChange,
  index,
  showAdd = true,
  duration,
  atTime,
}: OverlayFieldsProps) {
  const list = normalizeOverlays(scene.overlays);
  const total = Math.max(0.3, Number(duration ?? scene.duration) || 0.3);
  const indices = typeof index === 'number' ? [index] : list.map((_, cursor) => cursor);
  /** ثانیهٔ خطِ زمان برای درجِ المانِ تازه (۲٫۰٫۵۱) */
  const insertAt = typeof atTime === 'number' && Number.isFinite(atTime) ? atTime : null;
  if (!list.length && typeof index !== 'number') {
    if (!showAdd) return null;
    return (
      <div className="overlay-editor is-empty">
        <div className="overlay-editor-head">
          <strong>المان‌های اضافه‌شده</strong>
          <span className="overlay-editor-badge">خالی</span>
        </div>
        <p className="field-hint">
          هنوز المانی روی این صحنه نیست. با یکی از دکمه‌های زیر اضافه کن — کالاوت، حلقهٔ
          درصد، حبابِ گفتگو، تایمر یا ردیفِ آدمک؛ بعد همین‌جا اندازه، جا، انیمیشن و زمانش را
          تنظیم کن.
        </p>
        <AddRow scene={scene} onChange={onChange} atTime={insertAt} />
      </div>
    );
  }

  const add = (kind: OverlayKind) => {
    const next = [...list, overlayAt(kind, insertAt)];
    const patch: Scene = { ...scene, overlays: next } as Scene;
    onChange(patch);
  };

  return (
    <div className="overlay-editor">
      {typeof index !== 'number' ? (
        <div className="overlay-editor-head">
          <strong>المان‌های اضافه‌شده</strong>
          <span className="overlay-editor-badge">
            {toFa(list.length)} المان · هر کدام زمان و ظاهرِ خودش
          </span>
        </div>
      ) : null}
      {typeof index !== 'number' && showAdd ? (
        <AddRow scene={scene} onChange={onChange} atTime={insertAt} />
      ) : null}

      {indices.map((cursor) => {
        const item = list[cursor];
        if (!item) return null;
        return (
          <OverlayCard
            key={item.id || cursor}
            scene={scene}
            item={item}
            index={cursor}
            count={list.length}
            total={total}
            onChange={onChange}
          />
        );
      })}

      {typeof index !== 'number' && showAdd ? (
        <button type="button" className="soft-btn" onClick={() => add('callout')}>
          + کالاوتِ تازه
        </button>
      ) : null}
    </div>
  );
}

function AddRow({
  scene,
  onChange,
  atTime,
}: {
  scene: Scene;
  onChange: (scene: Scene) => void;
  atTime?: number | null;
}) {
  const list = normalizeOverlays(scene.overlays);
  return (
    <div className="overlay-add-row">
      {OVERLAY_KINDS.map((kind) => (
        <button
          key={kind}
          type="button"
          className="chip-btn"
          title={OVERLAY_NOTE[kind]}
          onClick={() => {
            if (list.length >= 6) return;
            onChange({
              ...scene,
              overlays: [...list, overlayAt(kind, atTime)],
            } as Scene);
          }}
        >
          + {OVERLAY_LABEL[kind]}
        </button>
      ))}
    </div>
  );
}

function OverlayCard({
  scene,
  item,
  index,
  count,
  total,
  onChange,
}: {
  scene: Scene;
  item: OverlayItem;
  index: number;
  count: number;
  total: number;
  onChange: (scene: Scene) => void;
}) {
  const patch = (next: Partial<OverlayItem>) => onChange(withOverlayPatch(scene, index, next));
  const start = overlayStart(scene, index);
  const manualStart = typeof item.start === 'number' ? item.start : null;
  const customDuration = overlayDurationAt(scene, index);

  const remove = () => {
    const list = normalizeOverlays(scene.overlays).filter((_, cursor) => cursor !== index);
    onChange({ ...scene, overlays: list } as Scene);
  };
  const duplicate = () => {
    const list = normalizeOverlays(scene.overlays);
    const source = list[index];
    if (!source) return;
    const copy: OverlayItem = {
      ...source,
      id: `${source.id}-copy-${Date.now().toString(36)}`,
      x: Math.min(0.95, (source.x ?? 0.5) + 0.06),
      y: Math.min(0.95, (source.y ?? 0.46) + 0.06),
      start: (manualStart ?? start) + 0.4,
    };
    const next = [...list.slice(0, index + 1), copy, ...list.slice(index + 1)].slice(0, 6);
    onChange({ ...scene, overlays: next } as Scene);
  };

  return (
    <div className={`overlay-card${typeof count === 'number' && count <= 1 ? ' is-single' : ''}`}>
      <div className="overlay-card-head">
        <span className="overlay-kind-chip">{OVERLAY_LABEL[item.kind]}</span>
        <TextInput
          value={item.title}
          placeholder="عنوان المان"
          aria-label="عنوان المان"
          onChange={(event) => patch({ title: event.target.value })}
        />
        <button type="button" className="link-btn" onClick={duplicate} title="یک نسخهٔ دیگر از همین المان">
          تکرار
        </button>
        <button type="button" className="link-btn is-stop" onClick={remove} title="حذف این المان">
          حذف
        </button>
      </div>

      <TextArea
        rows={2}
        dir="rtl"
        placeholder="متن توضیح (بدنهٔ کارت)"
        value={item.body ?? ''}
        onChange={(event) => patch({ body: event.target.value })}
      />

      <div className="overlay-card-grid">
        {item.kind === 'callout' || item.kind === 'timer' ? (
          <Field label="عدد / برچسب">
            <TextInput
              value={item.value ?? ''}
              placeholder="مثلاً ۹۹ دلار"
              onChange={(event) => patch({ value: event.target.value })}
            />
          </Field>
        ) : null}
        {item.kind === 'rings' ? (
          <Field label="درصدِ اصلی">
            <TextInput
              type="number"
              min={0}
              max={100}
              value={String(item.percent ?? 72)}
              onChange={(event) => patch({ percent: Number(event.target.value) })}
            />
          </Field>
        ) : null}
        {item.kind === 'callout' ? (
          <Field label="سمتِ جعبه">
            <Select
              value={item.side ?? 'end'}
              onChange={(event) =>
                patch({ side: event.target.value as OverlayItem['side'] })
              }
            >
              <option value="end">سمتِ چپِ نقطه</option>
              <option value="start">سمتِ راستِ نقطه</option>
              <option value="top">بالای نقطه</option>
              <option value="bottom">پایینِ نقطه</option>
            </Select>
          </Field>
        ) : null}
        <Field label="انیمیشنِ ورود">
          <Select
            value={item.anim ?? 'fade'}
            onChange={(event) => patch({ anim: event.target.value as OverlayAnim })}
            title="افکتِ ورود در همان ثانیهٔ شروعِ المان پخش می‌شود"
          >
            {OVERLAY_ENTER.map((entry) => (
              <option key={entry.value} value={entry.value}>
                {entry.label} — {entry.note}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="انیمیشنِ خروج">
          <Select
            value={item.animOut ?? 'fade'}
            onChange={(event) => patch({ animOut: event.target.value as OverlayExit })}
            title="افکتِ خروج در انتهای پنجرهٔ نمایش — همان لبهٔ پایانِ ردیف روی نوارِ زمان"
          >
            {OVERLAY_EXIT.map((entry) => (
              <option key={entry.value} value={entry.value}>
                {entry.label} — {entry.note}
              </option>
            ))}
          </Select>
        </Field>
      </div>

      <Slider
        label="جای افقی"
        value={Math.round((item.x ?? 0.5) * 100)}
        min={0}
        max={100}
        step={1}
        format={(value) => `${toFa(Math.round(value))}٪`}
        onChange={(value) => patch({ x: value / 100 })}
      />
      <Slider
        label="جای عمودی"
        value={Math.round((item.y ?? 0.46) * 100)}
        min={0}
        max={100}
        step={1}
        format={(value) => `${toFa(Math.round(value))}٪`}
        onChange={(value) => patch({ y: value / 100 })}
      />
      <Slider
        label="اندازه"
        value={Math.round((item.scale ?? 1) * 100)}
        min={40}
        max={240}
        step={5}
        format={(value) => `${toFa((value / 100).toFixed(2)).replace('.', '٫')}×`}
        onChange={(value) => patch({ scale: value / 100 })}
      />
      <Slider
        label="چرخش"
        value={Math.round(item.rotate ?? 0)}
        min={-45}
        max={45}
        step={1}
        format={(value) => `${toFa(Math.round(value))}°`}
        onChange={(value) => patch({ rotate: value })}
      />
      <Slider
        label="شفافیت"
        value={Math.round((item.opacity ?? 1) * 100)}
        min={10}
        max={100}
        step={5}
        format={(value) => `${toFa(Math.round(value))}٪`}
        onChange={(value) => patch({ opacity: value / 100 })}
      />

      {/*
        زمانِ ورود و مدت: همان دو عددی که نوارِ زمان با کشیدنِ نوار عوض می‌کند؛
        این‌جا هم عددی قابل تایپ است (خالی = خودکار / تا پایانِ صحنه).
      */}
      <div className="overlay-card-grid is-time">
        <label className="layer-editor-field">
          <span>شروع (ثانیه)</span>
          <input
            type="number"
            min={0}
            max={total}
            step={0.1}
            placeholder={`خودکار (${toFa(start.toFixed(1))})`}
            value={manualStart ?? ''}
            onChange={(event) => {
              const raw = event.target.value;
              if (raw === '') {
                onChange(withOverlayStart(scene, index, null));
                return;
              }
              const value = Number(raw);
              if (!Number.isFinite(value)) return;
              onChange(withOverlayStart(scene, index, value));
            }}
          />
        </label>
        <label className="layer-editor-field">
          <span>مدتِ نمایش (ثانیه)</span>
          <input
            type="number"
            min={ITEM_DURATION_MIN}
            max={Math.max(ITEM_DURATION_MIN, total - start)}
            step={0.1}
            placeholder="تا پایان صحنه"
            value={customDuration ?? ''}
            onChange={(event) => {
              const raw = event.target.value;
              if (raw === '') {
                onChange(withOverlayDuration(scene, index, null));
                return;
              }
              const value = Number(raw);
              if (!Number.isFinite(value)) return;
              onChange(withOverlayDuration(scene, index, value));
            }}
          />
        </label>
        <button
          type="button"
          className="link-btn"
          onClick={() => onChange(withOverlayStart(scene, index, 0))}
          title="همین حالا، از آغازِ صحنه"
        >
          از ثانیهٔ ۰
        </button>
      </div>
      <span className="layer-editor-note">
        روی نوارِ زمان همین صحنه، یک ردیف برای همین المان هست؛ کشیدنِ افقیِ نوار
        زمانِ ورودش را عوض می‌کند و لبهٔ پایانش مدت را.
      </span>
    </div>
  );
}
