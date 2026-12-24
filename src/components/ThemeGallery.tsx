import { useState } from 'react';
import type { ThemeId } from '../types';
import {
  THEMES,
  THEME_GROUPS,
  contrastRatio,
  hexToRgba,
  themeAccents,
  themeSpec,
} from '../lib/themes';
import { CheckIcon, WarningIcon } from './icons';

/**
 * گالری پوسته: هر پوسته یک کارت کوچک با همان گرادیان، یک نوار متن و رنگ لهجه
 * دارد تا پیش از انتخاب معلوم باشد صحنه چه حال‌وهوایی می‌گیرد. پوسته‌ها بر
 * اساس سلیقه گروه‌بندی شده‌اند و رنگ‌های لهجه‌ی پیشنهادی هم از خود پوسته می‌آید.
 */
export function ThemeGallery({
  value,
  accent,
  onTheme,
  onAccent,
}: {
  value: ThemeId;
  accent: string;
  onTheme: (theme: ThemeId) => void;
  onAccent: (accent: string) => void;
}) {
  const [onlyGroup, setOnlyGroup] = useState<string>('all');
  const spec = themeSpec(value);
  const accents = themeAccents(value);
  const lowContrast = contrastRatio(spec.bg[1], accent) < 2.2;
  const groups = onlyGroup === 'all' ? THEME_GROUPS : THEME_GROUPS.filter((g) => g.id === onlyGroup);

  return (
    <div className="field">
      <span className="field-label">
        پوسته‌ی صحنه
        <span className="field-hint">{spec.label}</span>
      </span>

      <div className="theme-tabs" role="tablist" aria-label="گروه پوسته">
        <button
          type="button"
          className={`theme-tab${onlyGroup === 'all' ? ' is-active' : ''}`}
          onClick={() => setOnlyGroup('all')}
        >
          همه
        </button>
        {THEME_GROUPS.map((group) => (
          <button
            key={group.id}
            type="button"
            className={`theme-tab${onlyGroup === group.id ? ' is-active' : ''}`}
            onClick={() => setOnlyGroup(group.id)}
            title={group.hint}
          >
            {group.label.split(' ')[0]}
          </button>
        ))}
      </div>

      <div className="theme-gallery">
        {groups.map((group) => (
          <div className="theme-group" key={group.id}>
            <div className="theme-group-head">
              <span className="theme-group-title">{group.label}</span>
              <span className="theme-group-hint">{group.hint}</span>
            </div>
            <div className="theme-grid">
              {THEMES.filter((theme) => theme.group === group.id).map((theme) => {
                const active = theme.id === value;
                return (
                  <button
                    key={theme.id}
                    type="button"
                    className={`theme-card${active ? ' is-active' : ''}`}
                    aria-pressed={active}
                    onClick={() => onTheme(theme.id)}
                    title={`${theme.label} — ${theme.group === 'dark' ? 'تیره' : theme.group === 'light' ? 'روشن' : theme.group === 'pastel' ? 'پاستیلی' : 'لوکس'}`}
                  >
                    <span
                      className="theme-thumb"
                      style={{
                        background: `linear-gradient(135deg, ${theme.bg[0]} 0%, ${theme.bg[1]} 100%)`,
                        borderColor: hexToRgba(theme.ink, 0.16),
                      }}
                    >
                      <span
                        className="theme-thumb-dot"
                        style={{ background: active ? accent : theme.accent }}
                      />
                      <span
                        className="theme-thumb-line"
                        style={{ background: hexToRgba(theme.ink, 0.82), width: '58%' }}
                      />
                      <span
                        className="theme-thumb-line"
                        style={{ background: hexToRgba(theme.ink, 0.34), width: '38%' }}
                      />
                    </span>
                    <span className="theme-card-name">
                      {theme.label}
                      {active ? <CheckIcon size={11} /> : null}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      <div className="field accent-field">
        <span className="field-label">
          رنگ لهجه
          <span className="field-hint">
            خط مسیر، نوارها، کارت‌ها و المان‌ها از همین رنگ پیروی می‌کنند
          </span>
        </span>
        <p className="field-hint">
          با عوض کردن پوسته، رنگ لهجه هم به رنگ پیشنهادی همان پوسته می‌رود؛ اگر خودتان
          رنگی انتخاب کنید، همان می‌ماند.
        </p>
        <div className="swatches">
          {accents.map((color) => (
            <button
              key={color}
              type="button"
              className={`swatch${accent.toLowerCase() === color.toLowerCase() ? ' is-active' : ''}`}
              style={{ background: color }}
              aria-label={color}
              title={color}
              onClick={() => onAccent(color)}
            />
          ))}
          <label className="swatch custom">
            <input type="color" value={accent} onChange={(event) => onAccent(event.target.value)} />
          </label>
        </div>
        {lowContrast ? (
          <div className="theme-warning">
            <WarningIcon size={13} />
            <span>
              این رنگ لهجه روی زمینه‌ی «{spec.label}» کم‌رنگ می‌شود.
              <button type="button" className="link-btn" onClick={() => onAccent(spec.accent)}>
                رنگ پیشنهادی
              </button>
            </span>
          </div>
        ) : null}
      </div>
    </div>
  );
}
