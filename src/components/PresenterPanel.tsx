/**
 * پنل حالت تمرین (از ۱٫۶۹٫۰).
 *
 * همین یک جزء هم داخل برنامه باز می‌شود و هم داخل پنجره‌ی دوم (صفحه‌ی دوم)؛
 * پس هیچ حالتی از خودش نگه نمی‌دارد و همه‌چیز را از App می‌گیرد.
 */
import type { Scene } from '../types';
import {
  presenterClock,
  presenterCounter,
  presenterFallbackLine,
  type PresenterState,
} from '../lib/presenter';
import { toFa } from '../lib/timeline';
import { KIND_LABEL } from './primitives';
import { CloseIcon, NextIcon, PlayIcon, PauseIcon, PrevIcon } from './icons';

export interface PresenterPanelProps {
  /** در پنجره‌ی دوم رندر می‌شود (نه داخل برنامه) */
  secondScreen?: boolean;
  projectTitle: string;
  state: PresenterState | null;
  playing: boolean;
  /** صحنه‌های بعدی برای فهرست نشانه‌ها */
  upcoming: Array<{ index: number; scene: Scene; at: number }>;
  onToggle: () => void;
  /** دو ثانیه عقب بردن پخش */
  onRewind: () => void;
  onNext: () => void;
  onGo: (index: number) => void;
  onNotesChange: (notes: string) => void;
  onClose: () => void;
  /** باز کردن صفحه‌ی دوم (از داخل برنامه) */
  onSecondScreen?: () => void;
  /** برگشتن پنل به داخل برنامه (از پنجره‌ی دوم) */
  onInline?: () => void;
}

export function PresenterPanel({
  secondScreen = false,
  projectTitle,
  state,
  playing,
  upcoming,
  onToggle,
  onRewind,
  onNext,
  onGo,
  onNotesChange,
  onClose,
  onSecondScreen,
  onInline,
}: PresenterPanelProps) {
  if (!state) {
    return (
      <div className={`presenter${secondScreen ? ' is-window' : ''}`} role="dialog" aria-label="حالت تمرین">
        <div className="presenter-empty">
          <p>برای حالت تمرین دست‌کم یک صحنه لازم است.</p>
          <button type="button" className="presenter-btn" onClick={onClose}>
            بستن
          </button>
        </div>
      </div>
    );
  }

  const { scene, next, notes } = state;
  const remainingShare = state.total > 0 ? Math.round((state.remaining / state.total) * 100) : 0;

  return (
    <div className={`presenter${secondScreen ? ' is-window' : ''}`} role="dialog" aria-label="حالت تمرین">
      <header className="presenter-head">
        <div className="presenter-head-text">
          <span className="presenter-eyebrow">حالت تمرین{secondScreen ? ' — صفحه‌ی دوم' : ''}</span>
          <h2>{projectTitle}</h2>
        </div>
        <div className="presenter-head-actions">
          {secondScreen ? (
            <button type="button" className="presenter-btn" onClick={onInline}>
              آوردن به برنامه
            </button>
          ) : onSecondScreen ? (
            <button
              type="button"
              className="presenter-btn"
              onClick={onSecondScreen}
              title="پنل را در پنجره‌ی جدا باز می‌کند تا روی نمایشگر دوم ببرید"
            >
              صفحه‌ی دوم
            </button>
          ) : null}
          <button type="button" className="icon-btn" onClick={onClose} aria-label="بستن">
            <CloseIcon size={18} />
          </button>
        </div>
      </header>

      <div className="presenter-body">
        <section className="presenter-main">
          <div className="presenter-counter">
            <strong>{presenterCounter(state.index, state.count)}</strong>
            <span>{KIND_LABEL[scene.kind]}</span>
          </div>
          <h1 className="presenter-scene-title">{scene.title || 'بدون عنوان'}</h1>
          {scene.subtitle ? <p className="presenter-scene-sub">{scene.subtitle}</p> : null}

          <div className="presenter-clocks">
            <div className="presenter-clock">
              <span>مانده‌ی صحنه</span>
              <strong>{presenterClock(state.sceneRemaining)}</strong>
            </div>
            <div className="presenter-clock">
              <span>مانده‌ی کل</span>
              <strong>{presenterClock(state.remaining)}</strong>
            </div>
            <div className="presenter-clock">
              <span>سپری‌شده</span>
              <strong>{presenterClock(state.elapsed)}</strong>
            </div>
          </div>

          <div className="presenter-bars">
            <div className="presenter-bar" aria-hidden="true">
              <span style={{ width: `${Math.round(state.sceneProgress * 100)}%` }} />
            </div>
            <div className="presenter-bar is-total" aria-hidden="true">
              <span style={{ width: `${Math.round(state.progress * 100)}%` }} />
            </div>
            <p className="presenter-bar-caption">
              {toFa(Math.round(state.sceneProgress * 100))}٪ این صحنه · {toFa(remainingShare)}٪ از ارائه مانده
            </p>
          </div>

          <div className="presenter-controls">
            <button type="button" className="presenter-btn" onClick={() => onGo(Math.max(0, state.index - 1))} disabled={state.index === 0}>
              <PrevIcon size={15} /> قبلی
            </button>
            <button type="button" className="presenter-btn is-primary" onClick={onToggle}>
              {playing ? <PauseIcon size={15} /> : <PlayIcon size={15} />}
              {playing ? 'توقف' : 'پخش'}
            </button>
            <button type="button" className="presenter-btn" onClick={onNext} disabled={!next}>
              بعدی <NextIcon size={15} />
            </button>
            <button type="button" className="presenter-btn" onClick={onRewind}>
              کمی عقب
            </button>
          </div>

          <p className="presenter-keys">
            Space پخش/توقف · ← → صحنه · Esc بستن — میان‌برها در پنجره‌ی برنامه کار می‌کنند
          </p>
        </section>

        <section className="presenter-notes">
          <label htmlFor="presenter-notes-input">یادداشت گوینده</label>
          <textarea
            id="presenter-notes-input"
            className="presenter-notes-input"
            dir="rtl"
            value={notes}
            placeholder="نکته‌هایی که فقط خودتان می‌بینید؛ در خروجی ویدیو نمی‌آید."
            onChange={(event) => onNotesChange(event.target.value)}
          />
          {!notes ? (
            <p className="presenter-notes-fallback">خلاصه‌ی صحنه: {presenterFallbackLine(scene)}</p>
          ) : null}
          <p className="presenter-notes-hint">این متن در فایل پروژه ذخیره می‌شود و فقط در حالت تمرین دیده می‌شود.</p>
        </section>

        <aside className="presenter-side">
          <h3>صحنه‌ی بعد</h3>
          {next ? (
            <button type="button" className="presenter-next" onClick={() => onGo(state.index + 1)}>
              <span className="presenter-next-kind">{KIND_LABEL[next.kind]}</span>
              <strong>{next.title || 'بدون عنوان'}</strong>
              <span className="presenter-next-time">از {presenterClock(state.end)}</span>
            </button>
          ) : (
            <p className="presenter-end">آخرین صحنه‌اید؛ بعد از این ارائه تمام می‌شود.</p>
          )}
          {state.nextNotes ? <p className="presenter-next-notes">{state.nextNotes}</p> : null}

          <h3>پیش‌رو</h3>
          {upcoming.length ? (
            <ol className="presenter-upcoming">
              {upcoming.map((item) => (
                <li key={`${item.index}-${item.scene.id}`}>
                  <button type="button" onClick={() => onGo(item.index)}>
                    <span className="presenter-upcoming-index">{toFa(item.index + 1)}</span>
                    <span className="presenter-upcoming-title">{item.scene.title || 'بدون عنوان'}</span>
                    <span className="presenter-upcoming-time">{presenterClock(item.at)}</span>
                  </button>
                </li>
              ))}
            </ol>
          ) : (
            <p className="presenter-end">صحنه‌ی دیگری در پیش نیست.</p>
          )}
        </aside>
      </div>
    </div>
  );
}
