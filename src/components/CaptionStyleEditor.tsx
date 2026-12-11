import { useState } from 'react';
import {
  CAPTION_COLORS,
  CAPTION_COLOR_NAMES,
  MAX_KEYWORDS,
  autoEmojiFor,
  normalizeCaptionStyle,
  type CaptionStyle,
} from '../lib/caption';
import { toFa } from '../lib/timeline';
import { Toggle } from './primitives';
import { PaletteIcon, PlusIcon, TrashIcon } from './icons';

/** ردیف انتخاب رنگ برای یک دسته */
function ColorRow({
  label,
  value,
  onChange,
  allowNone = true,
}: {
  label: string;
  value: string | null;
  onChange: (color: string | null) => void;
  allowNone?: boolean;
}) {
  return (
    <div className="color-row">
      <span className="color-row-label">{label}</span>
      <div className="color-row-swatches">
        {CAPTION_COLORS.map((color) => (
          <button
            key={color}
            type="button"
            className={`swatch${value === color ? ' is-active' : ''}`}
            style={{ background: color }}
            onClick={() => onChange(color)}
            title={CAPTION_COLOR_NAMES[color] ?? color}
            aria-label={`رنگ ${CAPTION_COLOR_NAMES[color] ?? color}`}
            aria-pressed={value === color}
          />
        ))}
        {allowNone ? (
          <button
            type="button"
            className={`swatch is-none${value === null ? ' is-active' : ''}`}
            onClick={() => onChange(null)}
            title="هم‌رنگ متن"
            aria-label="هم‌رنگ متن"
            aria-pressed={value === null}
          />
        ) : null}
      </div>
    </div>
  );
}

export function CaptionStyleEditor({
  value,
  onChange,
  sample,
}: {
  value: CaptionStyle;
  onChange: (patch: Partial<CaptionStyle>) => void;
  /** جمله‌ی نمونه برای پیش‌نمایش ایموجی خودکار */
  sample?: string;
}) {
  const style = normalizeCaptionStyle(value);
  const [draft, setDraft] = useState('');

  const addKeyword = () => {
    const word = draft.replace(/\s+/g, ' ').trim();
    if (!word) return;
    if (style.keywords.length >= MAX_KEYWORDS) return;
    if (style.keywords.some((item) => item.word === word)) {
      setDraft('');
      return;
    }
    const color = CAPTION_COLORS[style.keywords.length % CAPTION_COLORS.length];
    onChange({ keywords: [...style.keywords, { word, color }] });
    setDraft('');
  };

  const cycleColor = (word: string) => {
    const keywords = style.keywords.map((item) => {
      if (item.word !== word) return item;
      const index = CAPTION_COLORS.indexOf(item.color as (typeof CAPTION_COLORS)[number]);
      return { ...item, color: CAPTION_COLORS[(index + 1) % CAPTION_COLORS.length] };
    });
    onChange({ keywords });
  };

  const removeKeyword = (word: string) => {
    onChange({ keywords: style.keywords.filter((item) => item.word !== word) });
  };

  const emojiHint = sample ? autoEmojiFor(sample) : null;

  return (
    <div className="caption-editor">
      <Toggle
        label="زیرنویس رنگی"
        checked={style.colorize}
        onChange={(colorize) => onChange({ colorize })}
        hint="اعداد و درصدها، عبارت داخل «…» و واژه‌های کلیدی خودتان رنگ می‌گیرند"
      />
      <Toggle
        label="خط زیر واژه‌ی در حال خواندن"
        checked={style.underline}
        onChange={(underline) => onChange({ underline })}
        hint="خاموش = واژه فقط رنگ می‌گیرد (پیش‌فرض)؛ روشن = خط پیشرفت زیر واژه هم کشیده می‌شود"
      />

      {style.colorize ? (
        <>
          <ColorRow
            label="اعداد و درصد"
            value={style.numberColor}
            onChange={(numberColor) => onChange({ numberColor })}
          />
          <ColorRow
            label="عبارت داخل «…»"
            value={style.quoteColor}
            onChange={(quoteColor) => onChange({ quoteColor })}
          />

          <div className="keyword-block">
            <div className="keyword-head">
              <PaletteIcon size={13} />
              <span>واژه‌های کلیدی</span>
              <span className="keyword-count">
                {toFa(style.keywords.length)} از {toFa(MAX_KEYWORDS)}
              </span>
            </div>
            <div className="keyword-input">
              <input
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    event.preventDefault();
                    addKeyword();
                  }
                }}
                placeholder="مثلاً: کریدور شرق"
                aria-label="واژه‌ی کلیدی تازه"
                disabled={style.keywords.length >= MAX_KEYWORDS}
              />
              <button
                type="button"
                className="keyword-add"
                onClick={addKeyword}
                disabled={!draft.trim() || style.keywords.length >= MAX_KEYWORDS}
                title="افزودن واژه"
              >
                <PlusIcon size={14} />
              </button>
            </div>
            {style.keywords.length ? (
              <div className="keyword-chips">
                {style.keywords.map((item) => (
                  <span key={item.word} className="keyword-chip">
                    <button
                      type="button"
                      className="keyword-dot"
                      style={{ background: item.color }}
                      onClick={() => cycleColor(item.word)}
                      title="رنگ بعدی"
                      aria-label={`تغییر رنگ ${item.word}`}
                    />
                    <span style={{ color: item.color }}>{item.word}</span>
                    <button
                      type="button"
                      className="keyword-remove"
                      onClick={() => removeKeyword(item.word)}
                      aria-label={`حذف ${item.word}`}
                    >
                      <TrashIcon size={11} />
                    </button>
                  </span>
                ))}
              </div>
            ) : (
              <p className="field-hint">
                هر واژه‌ای که بنویسید در همه‌ی زیرنویس‌ها با همان رنگ می‌آید؛ روی نقطه‌ی رنگی
                بزنید تا رنگ عوض شود.
              </p>
            )}
          </div>
        </>
      ) : null}

      <Toggle
        label="ایموجی خودکار در زیرنویس"
        checked={style.autoEmoji}
        onChange={(autoEmoji) => onChange({ autoEmoji })}
        hint={
          emojiHint
            ? `جمله‌های بی‌ایموجی، ایموجی مناسب می‌گیرند؛ نمونه: ${emojiHint}`
            : 'جمله‌های بی‌ایموجی، بر پایه‌ی واژه‌هایشان یک ایموجی می‌گیرند (نقشه 🗺️، رشد 📈، تحویل 🚚)'
        }
      />
    </div>
  );
}
