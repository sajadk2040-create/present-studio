/**
 * ویرایشگرِ «کیتِ حرکت» (۲٫۷٫۰).
 *
 * خواستهٔ کاربر: «یک toolkit برای هر بخش… کارت با حالتِ بسته وارد شود، کشویی باز
 * شود، بعد کشویی بسته شود و با انیمیشن خارج شود؛ ترتیب هم قابلِ تعیین باشد».
 *
 * این پنل برای **هر آیتمِ صحنه** (کارتِ شاخص، ردیفِ فهرست، ستونِ نمودار، ویجتِ
 * داشبورد…) چهار مرحله را کنارِ هم می‌گذارد: ورود، بازشدن، بسته‌شدن، خروج — به‌
 * علاوهٔ جهتِ حرکت و زمان‌بندی. هر تغییر همان‌جا روی بوم اثر می‌گذارد، چون
 * رندرر از همین مدل (`lib/animKit.ts`) می‌خواند.
 */
import { useMemo, useState } from 'react';
import { Field, Select, Slider, Toggle } from './primitives';
import { sceneLayers } from '../lib/layers';
import {
  DEFAULT_KIT_CLOSE,
  DEFAULT_KIT_ENTER,
  DEFAULT_KIT_EXIT,
  DEFAULT_KIT_OPEN,
  KIT_DIRS,
  KIT_DIR_LABELS,
  KIT_ENTER_FX,
  KIT_ENTER_LABELS,
  KIT_EXIT_FX,
  KIT_EXIT_LABELS,
  KIT_LIMITS,
  KIT_REVEAL_LABELS,
  KIT_REVEAL_MODES,
  itemKitAt,
  kitSummary,
  withItemKit,
} from '../lib/animKit';
import { toFa } from '../lib/timeline';
import type { ItemKit, Scene } from '../types';

/** قالب‌های آمادهٔ کیت: یک کلیک، چهار مرحله با هم */
const KIT_PRESETS: Array<{ id: string; label: string; note: string; kit: ItemKit }> = [
  {
    id: 'drawer',
    label: 'کشویی: بسته بیاید، باز شود، بسته شود، برود',
    note: 'همان چیزی که خواستی؛ مناسبِ کارت و کال‌اوت',
    kit: {
      enter: { ...DEFAULT_KIT_ENTER, fx: 'rise', dir: 'down' },
      open: { ...DEFAULT_KIT_OPEN, mode: 'unfold' },
      close: { ...DEFAULT_KIT_CLOSE, mode: 'unfold' },
      exit: { ...DEFAULT_KIT_EXIT, fx: 'slide', dir: 'end' },
    },
  },
  {
    id: 'pop',
    label: 'پاپِ سریع',
    note: 'کوچک می‌آید و جا می‌افتد؛ بعد محو می‌شود',
    kit: {
      enter: { ...DEFAULT_KIT_ENTER, fx: 'pop', duration: 0.4 },
      exit: { fx: 'fade', dir: 'end', duration: 0.35, delay: 0 },
    },
  },
  {
    id: 'fade-rise',
    label: 'محو و برخاستن',
    note: 'آرام و رسمی؛ برای گزارش و آموزش',
    kit: {
      enter: { fx: 'fade', dir: 'down', duration: 0.6, delay: 0 },
      exit: { fx: 'fade', dir: 'down', duration: 0.5, delay: 0 },
    },
  },
  {
    id: 'flip-open',
    label: 'بازشدنِ کارتی',
    note: 'مثلِ بازکردنِ کارت (flip) و بعد بزرگ‌شدن',
    kit: {
      enter: { fx: 'flip', dir: 'down', duration: 0.5, delay: 0 },
      open: { ...DEFAULT_KIT_OPEN, mode: 'grow' },
      close: { ...DEFAULT_KIT_CLOSE, mode: 'grow' },
      exit: { fx: 'shrink', dir: 'down', duration: 0.4, delay: 0 },
    },
  },
];

export function MotionKitEditor({
  scene,
  onPatch,
}: {
  scene: Scene;
  onPatch: (patch: Partial<Scene>) => void;
}) {
  const items = useMemo(
    () => sceneLayers(scene).filter((layer) => layer.kind === 'item'),
    [scene],
  );
  const [picked, setPicked] = useState(0);
  const index = Math.min(picked, Math.max(0, items.length - 1));
  const kit = itemKitAt(scene, index);

  if (!items.length) {
    return (
      <div className="motion-kit">
        <div className="field-label">کیتِ حرکت</div>
        <p className="field-hint">
          این صحنه آیتمِ جدا ندارد؛ برای همین صحنه از «ترتیبِ اجرا» و «حرکتِ صحنه» استفاده کن.
        </p>
      </div>
    );
  }

  const patch = (next: ItemKit | null) => {
    onPatch({ itemKit: withItemKit(scene, index, next, items.length).itemKit });
  };

  const update = (part: keyof ItemKit, value: Record<string, unknown>) => {
    const current = kit?.[part];
    const merged = {
      ...(current ?? {}),
      ...value,
    } as ItemKit[typeof part];
    patch({ ...(kit ?? {}), [part]: merged });
  };

  const togglePhase = (part: keyof ItemKit, on: boolean) => {
    if (!on) {
      patch({ ...(kit ?? {}), [part]: null });
      return;
    }
    const base =
      part === 'enter'
        ? DEFAULT_KIT_ENTER
        : part === 'open'
          ? DEFAULT_KIT_OPEN
          : part === 'close'
            ? DEFAULT_KIT_CLOSE
            : DEFAULT_KIT_EXIT;
    patch({ ...(kit ?? {}), [part]: base });
  };

  const seconds = (value: number) => `${toFa(value.toFixed(2)).replace('.', '٫')} ثانیه`;

  return (
    <div className="motion-kit">
      <div className="card-look-head">
        <span className="field-label">کیتِ حرکت</span>
        <span className="field-hint">{kitSummary(kit)}</span>
      </div>

      <Field label="کدام آیتم؟" hint="برای هر آیتم جداگانه تنظیم می‌شود">
        <Select value={index} onChange={(event) => setPicked(Number(event.target.value))}>
          {items.map((item, cursor) => (
            <option key={item.id} value={cursor}>
              {item.label}
              {itemKitAt(scene, cursor) ? ' • کیت دارد' : ''}
            </option>
          ))}
        </Select>
      </Field>

      <div className="motion-kit-presets">
        {KIT_PRESETS.map((preset) => (
          <button
            key={preset.id}
            type="button"
            className="motion-kit-preset"
            title={preset.note}
            onClick={() => patch({ ...preset.kit })}
          >
            {preset.label}
          </button>
        ))}
      </div>

      {/* ---------- ورود ---------- */}
      <Toggle
        label="ورود"
        hint="اولین مرحله: آیتم چطور بیاید"
        checked={Boolean(kit?.enter)}
        onChange={(on) => togglePhase('enter', on)}
      />
      {kit?.enter ? (
        <div className="motion-kit-grid">
          <Field label="افکت">
            <Select
              value={kit.enter.fx}
              onChange={(event) => update('enter', { fx: event.target.value })}
            >
              {KIT_ENTER_FX.map((fx) => (
                <option key={fx} value={fx}>
                  {KIT_ENTER_LABELS[fx]}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="جهت">
            <Select
              value={kit.enter.dir}
              onChange={(event) => update('enter', { dir: event.target.value })}
            >
              {KIT_DIRS.map((dir) => (
                <option key={dir} value={dir}>
                  {KIT_DIR_LABELS[dir]}
                </option>
              ))}
            </Select>
          </Field>
          <Slider
            label="مدت"
            value={Math.round(kit.enter.duration * 100)}
            min={KIT_LIMITS.duration.min * 100}
            max={KIT_LIMITS.duration.max * 100}
            step={5}
            format={(value) => seconds(value / 100)}
            onChange={(value) => update('enter', { duration: value / 100 })}
          />
          <Slider
            label="مکث"
            value={Math.round(kit.enter.delay * 100)}
            min={KIT_LIMITS.delay.min * 100}
            max={KIT_LIMITS.delay.max * 100}
            step={5}
            format={(value) => seconds(value / 100)}
            onChange={(value) => update('enter', { delay: value / 100 })}
          />
        </div>
      ) : null}

      {/* ---------- بازشدن ---------- */}
      <Toggle
        label="بازشدن"
        hint="بعد از ورود، از حالتِ بسته باز شود"
        checked={Boolean(kit?.open)}
        onChange={(on) => togglePhase('open', on)}
      />
      {kit?.open ? (
        <div className="motion-kit-grid">
          <Field label="نوعِ بازشدن">
            <Select
              value={kit.open.mode}
              onChange={(event) => update('open', { mode: event.target.value })}
            >
              {KIT_REVEAL_MODES.map((mode) => (
                <option key={mode} value={mode}>
                  {KIT_REVEAL_LABELS[mode]}
                </option>
              ))}
            </Select>
          </Field>
          <Slider
            label="مدتِ بازشدن"
            value={Math.round(kit.open.duration * 100)}
            min={KIT_LIMITS.duration.min * 100}
            max={KIT_LIMITS.duration.max * 100}
            step={5}
            format={(value) => seconds(value / 100)}
            onChange={(value) => update('open', { duration: value / 100 })}
          />
          <Slider
            label="مکث قبل از بازشدن"
            value={Math.round(kit.open.delay * 100)}
            min={KIT_LIMITS.delay.min * 100}
            max={KIT_LIMITS.delay.max * 100}
            step={5}
            format={(value) => seconds(value / 100)}
            onChange={(value) => update('open', { delay: value / 100 })}
          />
        </div>
      ) : null}

      {/* ---------- بسته‌شدن ---------- */}
      <Toggle
        label="بسته‌شدن"
        hint="قبل از خروج، دوباره جمع شود"
        checked={Boolean(kit?.close)}
        onChange={(on) => togglePhase('close', on)}
      />
      {kit?.close ? (
        <div className="motion-kit-grid">
          <Field label="نوعِ بسته‌شدن">
            <Select
              value={kit.close.mode}
              onChange={(event) => update('close', { mode: event.target.value })}
            >
              {KIT_REVEAL_MODES.map((mode) => (
                <option key={mode} value={mode}>
                  {KIT_REVEAL_LABELS[mode]}
                </option>
              ))}
            </Select>
          </Field>
          <Slider
            label="مدتِ بسته‌شدن"
            value={Math.round(kit.close.duration * 100)}
            min={KIT_LIMITS.duration.min * 100}
            max={KIT_LIMITS.duration.max * 100}
            step={5}
            format={(value) => seconds(value / 100)}
            onChange={(value) => update('close', { duration: value / 100 })}
          />
          <Slider
            label="چقدر قبل از پایان"
            value={Math.round(kit.close.delay * 100)}
            min={KIT_LIMITS.delay.min * 100}
            max={KIT_LIMITS.delay.max * 100}
            step={5}
            format={(value) => seconds(value / 100)}
            onChange={(value) => update('close', { delay: value / 100 })}
          />
        </div>
      ) : null}

      {/* ---------- خروج ---------- */}
      <Toggle
        label="خروج"
        hint="آخرین مرحله: آیتم چطور برود"
        checked={Boolean(kit?.exit)}
        onChange={(on) => togglePhase('exit', on)}
      />
      {kit?.exit ? (
        <div className="motion-kit-grid">
          <Field label="افکت">
            <Select
              value={kit.exit.fx}
              onChange={(event) => update('exit', { fx: event.target.value })}
            >
              {KIT_EXIT_FX.map((fx) => (
                <option key={fx} value={fx}>
                  {KIT_EXIT_LABELS[fx]}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="جهت">
            <Select
              value={kit.exit.dir}
              onChange={(event) => update('exit', { dir: event.target.value })}
            >
              {KIT_DIRS.map((dir) => (
                <option key={dir} value={dir}>
                  {KIT_DIR_LABELS[dir]}
                </option>
              ))}
            </Select>
          </Field>
          <Slider
            label="مدت"
            value={Math.round(kit.exit.duration * 100)}
            min={KIT_LIMITS.duration.min * 100}
            max={KIT_LIMITS.duration.max * 100}
            step={5}
            format={(value) => seconds(value / 100)}
            onChange={(value) => update('exit', { duration: value / 100 })}
          />
          <Slider
            label="مکث"
            value={Math.round(kit.exit.delay * 100)}
            min={KIT_LIMITS.delay.min * 100}
            max={KIT_LIMITS.delay.max * 100}
            step={5}
            format={(value) => seconds(value / 100)}
            onChange={(value) => update('exit', { delay: value / 100 })}
          />
        </div>
      ) : null}

      <p className="field-hint">
        ترتیب: زمانِ شروعِ هر آیتم از «ترتیبِ اجرا» و نوارِ لایه‌ها می‌آید؛ اگر دو آیتم
        هم‌زمان بیایند، مرحله‌های کیتشان هم با هم اجرا می‌شود.
      </p>
    </div>
  );
}
