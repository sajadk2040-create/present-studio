import type { Project } from '../types';
import { formatClock, toFa } from '../lib/timeline';
import {
  CaptionsIcon,
  ExpandIcon,
  NextIcon,
  PauseIcon,
  PlayIcon,
  PrevIcon,
  RestartIcon,
  VolumeIcon,
  VolumeOffIcon,
} from './icons';
import { IconButton } from './primitives';

interface TransportProps {
  project: Project;
  sceneLabel: string;
  sceneIndex: number;
  sceneCount: number;
  playing: boolean;
  time: number;
  total: number;
  onToggle: () => void;
  onPrev: () => void;
  onNext: () => void;
  onRestart: () => void;
  onSeek: (time: number) => void;
  onNarrationToggle: (enabled: boolean) => void;
  onCaptionsToggle: (enabled: boolean) => void;
  onVolume: (volume: number) => void;
  onFullscreen: () => void;
  onPresentToggle: () => void;
  present: boolean;
}

export function Transport({
  project,
  sceneLabel,
  sceneIndex,
  sceneCount,
  playing,
  time,
  total,
  onToggle,
  onPrev,
  onNext,
  onRestart,
  onSeek,
  onNarrationToggle,
  onCaptionsToggle,
  onVolume,
  onFullscreen,
  onPresentToggle,
  present,
}: TransportProps) {
  const narrationOn = project.narration.enabled;

  return (
    <div className="transport">
      <div className="transport-main">
        <button type="button" className="play-btn" onClick={onToggle}>
          {playing ? <PauseIcon size={20} /> : <PlayIcon size={20} />}
          <span>{playing ? 'توقف' : 'پخش'}</span>
        </button>

        {/*
          چیدمان راست‌به‌چپ (از ۱٫۹۳٫۰): «بعد» سمت چپ و «قبل» سمت راست.
          فلش‌ها هم هم‌جهت با جهت حرکت در RTL‌اند: بعد ← و قبل →.
        */}
        <div className="transport-group">
          {/*
            جای دکمه‌های قبل/بعد (۲٫۰٫۴۸): خواستهٔ کاربر «دکمه‌های قبل و بعد در
            پخش را جابجا کن» — در چیدمان راست‌به‌چپ، «قبل» سمت راست (ابتدای
            ردیف) و «بعد» سمت چپ می‌نشیند تا جهتِ حرکت با جهتِ خواندن هم‌سو باشد.
          */}
          <IconButton label="صحنه‌ی قبل" onClick={onPrev}>
            <PrevIcon size={17} />
          </IconButton>
          <IconButton label="شروع دوباره" onClick={onRestart}>
            <RestartIcon size={17} />
          </IconButton>
          <IconButton label="صحنه‌ی بعد" onClick={onNext}>
            <NextIcon size={17} />
          </IconButton>
        </div>

        <div className="transport-time" dir="ltr">
          <span>{formatClock(time)}</span>
          <span className="transport-sep">/</span>
          <span className="muted">{formatClock(total)}</span>
        </div>

        <div className="transport-scene">
          <span className="transport-scene-index">
            صحنه {toFa(sceneIndex + 1)} از {toFa(sceneCount)}
          </span>
          <span className="transport-scene-name">{sceneLabel}</span>
        </div>

        <div className="transport-spacer" />

        <div className="transport-group transport-tools">
          <IconButton
            label={narrationOn ? 'خاموش‌کردن نریشن' : 'روشن‌کردن نریشن'}
            onClick={() => onNarrationToggle(!narrationOn)}
            active={narrationOn}
          >
            {narrationOn ? <VolumeIcon size={17} /> : <VolumeOffIcon size={17} />}
          </IconButton>
          <IconButton
            label={project.narration.captions ? 'پنهان‌کردن زیرنویس' : 'نمایش زیرنویس'}
            onClick={() => onCaptionsToggle(!project.narration.captions)}
            active={project.narration.captions}
          >
            <CaptionsIcon size={17} />
          </IconButton>
          <label className="transport-volume" title="صدای نریشن">
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={project.narration.volume}
              onChange={(event) => onVolume(Number(event.target.value))}
              aria-label="صدای نریشن"
            />
          </label>
          <IconButton
            label={present ? 'خروج از حالت نمایش' : 'حالت نمایش'}
            onClick={onPresentToggle}
            active={present}
          >
            <ExpandIcon size={17} />
          </IconButton>
          <button type="button" className="ghost-btn" onClick={onFullscreen}>
            <span className="transport-fullscreen-label">تمام‌صفحه</span>
            <span className="transport-fullscreen-icon" aria-hidden="true">
              ⤢
            </span>
          </button>
        </div>
      </div>

      <input
        className="transport-scrub"
        type="range"
        min={0}
        max={Math.max(0.1, total)}
        step={0.05}
        value={Math.min(time, total)}
        onChange={(event) => onSeek(Number(event.target.value))}
        aria-label="جابه‌جایی زمان"
      />
    </div>
  );
}
