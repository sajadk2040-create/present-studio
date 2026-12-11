/**
 * ویرایشگر صحنه‌ی کلیپ — از ۱٫۷۵٫۰.
 *
 * ویدیو از کتابخانه انتخاب یا همین‌جا افزوده می‌شود؛ متن گفتار را می‌شود
 * یک‌جا چسباند و با یک دکمه به جمله‌های زمان‌دار تقسیم کرد. زمان هر جمله
 * جدا قابل ویرایش است.
 */
import { useState } from 'react';
import { toFa } from '../lib/timeline';
import {
  LIMITS,
  clipLength,
  cueLengthHint,
  cuesFromText,
  equalSplitCues,
  formatCueTime,
  normalizeClip,
  type ClipData,
} from '../lib/clip';
import { isVideoFile, videoMedia } from '../lib/media';
import type { MediaItem } from '../types';
import { CloseIcon, PlusIcon } from './icons';
import { Field, Select, TextArea, TextInput, Toggle } from './primitives';

interface ClipEditorProps {
  data: ClipData;
  media: MediaItem[];
  duration: number;
  onChange: (data: ClipData) => void;
  onUpdateMedia: (items: MediaItem[]) => void;
}

export function ClipEditor({ data, media, duration, onChange, onUpdateMedia }: ClipEditorProps) {
  const value = normalizeClip(data);
  const [bulk, setBulk] = useState('');
  const [notice, setNotice] = useState('');
  const patch = (partial: Partial<ClipData>) => onChange(normalizeClip({ ...value, ...partial }));

  const videos = media.filter((item) => item.kind === 'video');
  const images = media.filter((item) => item.kind !== 'video');

  const addCue = () => {
    if (value.cues.length >= LIMITS.cues) return;
    const last = value.cues[value.cues.length - 1];
    const start = last ? last.end : 0;
    patch({ cues: [...value.cues, { text: 'جمله‌ی تازه', start, end: start + 3 }] });
  };

  const setCue = (index: number, partial: Partial<{ text: string; start: number; end: number }>) => {
    patch({
      cues: value.cues.map((cue, i) => (i === index ? { ...cue, ...partial } : cue)),
    });
  };

  const splitFromText = () => {
    const cues = cuesFromText(bulk, duration);
    if (!cues.length) {
      setNotice('متنی برای تقسیم نبود؛ هر جمله را در یک خط بچسبانید.');
      window.setTimeout(() => setNotice(''), 2600);
      return;
    }
    patch({ cues });
    setNotice(`${toFa(cues.length)} جمله با زمان مساوی ساخته شد.`);
    window.setTimeout(() => setNotice(''), 2600);
  };

  return (
    <div className="clip-editor">
      <div className="clip-editor-head">
        <span>کلیپ و رونویس</span>
        <span className="notes-field-hint">
          {toFa(value.cues.length)} جمله · {toFa(Math.round(clipLength(value) * 10) / 10)} ثانیه
          از {toFa(duration)}
        </span>
      </div>

      <label className="soft-btn upload-btn">
        <PlusIcon size={13} /> افزودن فایل کلیپ
        <input
          type="file"
          accept="video/*"
          hidden
          onChange={(event) => {
            const file = event.target.files?.[0] ?? null;
            event.target.value = '';
            if (!file) return;
            if (!isVideoFile(file)) {
              setNotice('این فایل ویدیو نیست.');
              return;
            }
            const item = videoMedia(file);
            if (!item) {
              setNotice('این مرورگر اجازه‌ی ساختن آدرس موقت ویدیو را نداد.');
              return;
            }
            onUpdateMedia([...media, item]);
            patch({ mediaId: item.id });
            setNotice('کلیپ اضافه شد. صدای همین کلیپ (اگر در پنل روشن باشد) در ویدیوی خروجی میکس می‌شود.');
            window.setTimeout(() => setNotice(''), 4200);
          }}
        />
      </label>

      <Field
        label="کلیپ این صحنه"
        hint={
          videos.length
            ? 'فایل‌های ویدیو کتابخانه'
            : 'هنوز کلیپی اضافه نشده؛ با دکمه‌ی بالا یک فایل mp4/webm انتخاب کنید'
        }
      >
        <Select
          value={value.mediaId ?? ''}
          onChange={(event) => patch({ mediaId: event.target.value || null })}
        >
          <option value="">بدون کلیپ</option>
          {videos.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </Select>
      </Field>

      <Field label="تصویر جانشین" hint="تا آماده‌شدن ویدیو (و برای خروجی تصویری) همین تصویر نشان داده می‌شود">
        <Select
          value={value.posterId ?? ''}
          onChange={(event) => patch({ posterId: event.target.value || null })}
        >
          <option value="">بدون تصویر</option>
          {images.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </Select>
      </Field>

      <div className="clip-row">
        <Field label="گوینده">
          <TextInput
            value={value.speaker}
            maxLength={40}
            onChange={(event) => patch({ speaker: event.target.value })}
          />
        </Field>
        <Field label="منبع">
          <TextInput
            value={value.source}
            maxLength={60}
            placeholder="منبع: خبرگزاری شهر"
            onChange={(event) => patch({ source: event.target.value })}
          />
        </Field>
      </div>

      <div className="clip-row">
        <Field label="شروع از ثانیه‌ی" hint="در کلیپ اصلی از کدام ثانیه پخش شود">
          <TextInput
            inputMode="numeric"
            value={String(value.offset)}
            onChange={(event) => {
              const next = Number(event.target.value.replace(/[^0-9.]/g, ''));
              patch({ offset: Number.isFinite(next) ? next : 0 });
            }}
          />
        </Field>
        <Toggle
          label="صدای کلیپ در پیش‌نمایش"
          checked={value.audio}
          onChange={(audio) => patch({ audio })}
        />
      </div>

      <Field label="چسباندن متن گفتار" hint="هر جمله در یک خط؛ زمان‌ها مساوی تقسیم می‌شوند و بعد قابل ویرایش‌اند">
        <TextArea
          rows={4}
          value={bulk}
          placeholder={'خط اول گفتار…\nخط دوم گفتار…'}
          onChange={(event) => setBulk(event.target.value)}
        />
      </Field>
      <div className="table-editor-tools">
        <button type="button" className="chip-btn" onClick={splitFromText}>
          ساخت جمله‌ها از متن
        </button>
        <button
          type="button"
          className="chip-btn"
          onClick={() => patch({ cues: equalSplitCues(value.cues.map((cue) => cue.text), duration) })}
          title="زمان همه‌ی جمله‌ها را برابر می‌کند"
        >
          تقسیم مساوی زمان
        </button>
      </div>
      {notice ? <p className="table-editor-notice">{notice}</p> : null}

      <div className="clip-cues">
        {value.cues.map((cue, index) => (
          <div className="clip-cue" key={`cue-${index}`}>
            <div className="clip-cue-head">
              <strong>جمله‌ی {toFa(index + 1)}</strong>
              <span>
                {formatCueTime(cue.start)} تا {formatCueTime(cue.end)}
              </span>
              <button
                type="button"
                className="icon-btn"
                title="حذف جمله"
                disabled={value.cues.length <= 1}
                onClick={() => patch({ cues: value.cues.filter((_, i) => i !== index) })}
              >
                <CloseIcon size={12} />
              </button>
            </div>
            <TextInput
              value={cue.text}
              maxLength={LIMITS.cueChars}
              onChange={(event) => setCue(index, { text: event.target.value })}
            />
            <div className="clip-cue-times">
              <TextInput
                inputMode="numeric"
                value={String(cue.start)}
                aria-label="ثانیه‌ی شروع"
                onChange={(event) => {
                  const next = Number(event.target.value.replace(/[^0-9.]/g, ''));
                  setCue(index, { start: Number.isFinite(next) ? next : 0 });
                }}
              />
              <TextInput
                inputMode="numeric"
                value={String(cue.end)}
                aria-label="ثانیه‌ی پایان"
                onChange={(event) => {
                  const next = Number(event.target.value.replace(/[^0-9.]/g, ''));
                  setCue(index, { end: Number.isFinite(next) ? next : cue.start + 1 });
                }}
              />
            </div>
            <p className="clip-cue-hint">{cueLengthHint(cue)}</p>
          </div>
        ))}
        <button
          type="button"
          className="chip-btn"
          disabled={value.cues.length >= LIMITS.cues}
          onClick={addCue}
        >
          <PlusIcon size={12} /> جمله
        </button>
      </div>
    </div>
  );
}
