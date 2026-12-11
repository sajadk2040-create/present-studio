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
  audioTrackDirty,
  audioWindow,
  normalizeClip,
  type ClipData,
} from '../lib/clip';
import { isVideoFile, videoMedia } from '../lib/media';
import {
  normalizeTranscript,
  parseSubtitle,
  sttStatus,
  transcribeWithServer,
  transcriptToClipCues,
  type TranscriptCue,
} from '../lib/transcribe';
import type { MediaItem } from '../types';
import { CloseIcon, PlusIcon } from './icons';
import { Field, Segmented, Select, Slider, TextArea, TextInput, Toggle } from './primitives';
import { stemActive } from '../lib/stem';

interface ClipEditorProps {
  data: ClipData;
  media: MediaItem[];
  duration: number;
  /** آدرس سرور محلی گفتار (برای «متن از صدا») */
  serverUrl?: string;
  onChange: (data: ClipData) => void;
  onUpdateMedia: (items: MediaItem[]) => void;
}

export function ClipEditor({ data, media, duration, serverUrl, onChange, onUpdateMedia }: ClipEditorProps) {
  const value = normalizeClip(data);
  const [bulk, setBulk] = useState('');
  const [notice, setNotice] = useState('');
  const [sttBusy, setSttBusy] = useState(false);
  const [sttMessage, setSttMessage] = useState('');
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

  const applyTranscript = (cues: TranscriptCue[], source: string) => {
    if (!cues.length) {
      setSttMessage(`${source}: متنی پیدا نشد.`);
      return;
    }
    const clipCues = transcriptToClipCues(cues, LIMITS.cues);
    patch({ cues: clipCues });
    const last = clipCues[clipCues.length - 1];
    setSttMessage(
      `${source}: ${toFa(clipCues.length)} جمله تا ${formatCueTime(last?.end ?? 0)} ساخته شد. متن را همان‌جا می‌توانید ویرایش یا هایلایت کنید.`,
    );
    window.setTimeout(() => setSttMessage(''), 6000);
  };

  const importSubtitle = async (file: File) => {
    try {
      const text = await file.text();
      applyTranscript(parseSubtitle(text), 'فایل زیرنویس');
    } catch {
      setSttMessage('خواندن فایل زیرنویس ناموفق بود.');
    }
  };

  const extractWithServer = async () => {
    const mediaItem = media.find((item) => item.id === value.mediaId);
    if (!mediaItem) {
      setSttMessage('اول یک کلیپ انتخاب کنید تا صدایش را بشنویم.');
      return;
    }
    setSttBusy(true);
    setSttMessage('در حال بررسی سرور گفتار…');
    try {
      const status = await sttStatus(serverUrl);
      if (!status.ready) {
        setSttMessage(status.message);
        return;
      }
      setSttMessage('در حال شنیدن صدای کلیپ… (بسته به طول، چند دقیقه طول می‌کشد)');
      const response = await fetch(mediaItem.src);
      const blob = await response.blob();
      const cues = await transcribeWithServer(blob, {
        baseUrl: serverUrl,
        filename: mediaItem.name || 'clip.mp4',
      });
      applyTranscript(cues, 'سرور گفتار');
    } catch (error) {
      setSttMessage(error instanceof Error ? error.message : 'تبدیل گفتار ناموفق بود.');
    } finally {
      setSttBusy(false);
    }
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

            {(() => {
        const track = value.audioTrack!;
        const window = audioWindow(value, duration);
        const dirty = audioTrackDirty(value);
        const setTrack = (partial: Partial<typeof track>) =>
          patch({ audioTrack: { ...track, ...partial } });
        return (
          <div className="audio-lane-box">
            <div className="audio-lane-head">
              <strong>لاین صدا</strong>
              <span className={`audio-lane-state${track.detached ? (dirty ? ' is-dirty' : ' is-committed') : ''}`}>
                {track.detached ? (dirty ? 'تغییرات ثبت‌نشده' : 'ثبت شده') : 'هم‌راه تصویر'}
              </span>
            </div>
            <Toggle
              label="جدا کردن صدا از تصویر"
              checked={track.detached}
              onChange={(detached) =>
                patch({
                  audioTrack: {
                    ...track,
                    detached,
                    ...(detached && !track.committed
                      ? { committed: { offset: track.offset, duration: track.duration, delay: track.delay, gain: track.gain } }
                      : {}),
                  },
                  ...(detached ? { audio: true } : {}),
                })
              }
              hint="صدا روی لاین مستقل می‌نشیند؛ در تایم‌لاین می‌شود کشید و برید"
            />
            {track.detached ? (
              <>
                <Slider
                  label="تأخیر نسبت به تصویر"
                  value={track.delay}
                  min={0}
                  max={Math.max(1, duration)}
                  step={0.05}
                  format={(v) => `${toFa(v.toFixed(2))} ثانیه`}
                  onChange={(delay) => setTrack({ delay })}
                  hint="صدا دیرتر از تصویر شروع می‌شود"
                />
                <Slider
                  label="شروع داخل فایل"
                  value={track.offset}
                  min={0}
                  max={Math.max(1, Math.min(LIMITS.offsetMax, value.offset + duration + track.offset))}
                  step={0.05}
                  format={(v) => `${toFa(v.toFixed(2))} ثانیه`}
                  onChange={(offset) => setTrack({ offset })}
                />
                <Slider
                  label="طول صدا"
                  value={window.duration}
                  min={0.2}
                  max={Math.max(0.3, duration)}
                  step={0.05}
                  format={(v) => `${toFa(v.toFixed(2))} ثانیه`}
                  onChange={(v) => setTrack({ duration: v })}
                  hint="برای برگشت به اندازه‌ی تصویر، دکمه‌ی کنار را بزنید"
                />
                <div className="audio-lane-actions">
                  <button
                    type="button"
                    className="ghost-button"
                    onClick={() => setTrack({ duration: Math.max(0.2, duration - track.delay) })}
                  >
                    هم‌اندازه‌ی تصویر
                  </button>
                  <button
                    type="button"
                    className="ghost-button"
                    disabled={!dirty}
                    onClick={() =>
                      setTrack({
                        committed: {
                          offset: track.offset,
                          duration: track.duration,
                          delay: track.delay,
                          gain: track.gain,
                        },
                      })
                    }
                  >
                    ثبت صدا
                  </button>
                  <button
                    type="button"
                    className="ghost-button"
                    disabled={!track.committed}
                    onClick={() =>
                      track.committed
                        ? setTrack({
                            offset: track.committed.offset,
                            duration: track.committed.duration,
                            delay: track.committed.delay,
                            gain: track.committed.gain,
                          })
                        : undefined
                    }
                  >
                    بازگردانی
                  </button>
                </div>
                <Slider
                  label="بلندی صدا"
                  value={track.gain}
                  min={0}
                  max={1.5}
                  step={0.05}
                  format={(v) => `${toFa(Math.round(v * 100))}٪`}
                  onChange={(gain) => setTrack({ gain })}
                />
                <p className="field-hint">
                  در پیش‌نمایش صدای خود کلیپ پخش می‌شود؛ تأخیر و برش دقیق روی ویدیوی
                  خروجی اعمال می‌شوند.
                </p>
                <p className="field-hint">
                  میکس خروجی از مقدار ثبت‌شده می‌خواند: از ثانیه‌ی{' '}
                  {toFa(window.offset.toFixed(2))} فایل، {toFa(window.duration.toFixed(2))} ثانیه،
                  با {toFa(window.start.toFixed(2))} ثانیه تأخیر.
                </p>
              </>
            ) : null}
            <div className="field">
                <span className="field-label">
                  صدای خواننده / موسیقی
                  <span className="field-hint">کارائوکه‌ی بدون مدل: حذف صدا یا موسیقی از مرکز میکس</span>
                </span>
                <Segmented
                  options={[
                    { value: 'off', label: 'خاموش' },
                    { value: 'instrumental', label: 'حذف صدا' },
                    { value: 'vocal', label: 'فقط صدا' },
                  ]}
                  value={track.stem.mode}
                  onChange={(mode) => setTrack({ stem: { ...track.stem, mode } })}
                />
              </div>
              {stemActive(track.stem) ? (
                <Slider
                  label="شدت جداسازی"
                  value={track.stem.strength}
                  min={0}
                  max={1}
                  step={0.05}
                  format={(v) => `${toFa(Math.round(v * 100))}٪`}
                  onChange={(strength) => setTrack({ stem: { ...track.stem, strength } })}
                  hint="۱۰۰٪ یعنی حذف کامل مؤلفه‌ی مرکزی؛ اگر موسیقی هم کم شد، کمی پایین بیاورید"
                />
              ) : null}
          </div>
        );
      })()}

      <div className="stt-box">
        <div className="stt-head">
          <strong>متن از صدا</strong>
          <span className="notes-field-hint">متن زمان‌دار می‌شود؛ هایلایت و ویرایش سر جای خودش می‌ماند</span>
        </div>
        <div className="stt-actions">
          <label className="soft-btn upload-btn">
            افزودن فایل زیرنویس (SRT/VTT)
            <input
              type="file"
              accept=".srt,.vtt,.txt,text/plain"
              hidden
              onChange={(event) => {
                const file = event.target.files?.[0] ?? null;
                event.target.value = '';
                if (file) void importSubtitle(file);
              }}
            />
          </label>
          <button
            type="button"
            className="soft-btn"
            disabled={sttBusy}
            onClick={() => void extractWithServer()}
            title="صدای کلیپ به سرور محلی (faster-whisper) فرستاده می‌شود"
          >
            {sttBusy ? 'در حال تبدیل…' : 'استخراج خودکار از صدای کلیپ'}
          </button>
        </div>
        {sttMessage ? <p className="stt-message">{sttMessage}</p> : null}
        <p className="stt-hint">
          استخراج خودکار به سرور محلی با مدل گفتار-به-متن نیاز دارد
          (<code>pip install faster-whisper</code>). اگر سرور ندارید، فایل زیرنویس یا
          چسباندن متن خام هم همان نتیجه را می‌دهد؛ در هر سه حالت، متن و صدا در ویدیوی
          خروجی هستند.
        </p>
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

      <div className="karaoke-box">
        <Toggle
          label="هایلایت کلمه‌به‌کلمه (هم‌گام با صدا)"
          checked={Boolean(value.karaoke)}
          onChange={(karaoke) => patch({ karaoke })}
          hint="زمان هر جمله بین کلمه‌هایش پخش می‌شود؛ کلمه‌ی در حال خواندن روشن و خط‌کشیده می‌شود"
        />
        {value.karaoke ? (
          <p className="field-hint">
            تقریبی ولی هم‌گام است: کلمه‌های کوتاه سریع‌تر و کلمه‌های بلند بیشتر وقت
            می‌گیرند. متن و زمان جمله‌ها دست نمی‌خورد.
          </p>
        ) : null}
      </div>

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
