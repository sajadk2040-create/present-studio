import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Project, Scene, SceneSpan } from '../types';
import { sceneSpans, spanIndexAt, totalDuration, withSceneOverride } from '../lib/timeline';
import type { StageRenderer } from '../lib/renderer';
import { hasSpeechOverride, narrator, sceneSpeechText } from '../lib/narration';
import { localTts } from '../lib/localTts';
import { wrapLoop, type LoopRegion } from '../lib/loop';

interface PlayerOptions {
  project: Project;
  spans: SceneSpan[];
  rendererRef: React.MutableRefObject<StageRenderer | null>;
  onSceneChange?: (index: number) => void;
  /** ناحیه‌ی تکرار A/B؛ پخش مدام همین بازه را تکرار می‌کند */
  loop?: LoopRegion | null;
  /**
   * صحنه‌ی جایگزین برای پیش‌نمایش زنده (از ۱٫۹۹٫۹): همین صحنه با نسخه‌ی
   * موقت کشیده می‌شود، ولی زمان‌بندی و نریشن دست‌نخورده می‌مانند.
   */
  preview?: Scene | null;
}

export interface PlayerApi {
  playing: boolean;
  time: number;
  total: number;
  play: () => void;
  /** پخش تا یک ثانیهٔ مشخص و ایستادن همان‌جا (پیش‌نمایشِ توقف — ۲٫۰٫۲۹) */
  playUntil: (end: number) => void;
  pause: () => void;
  toggle: () => void;
  /** یک فریمِ تازه بخواه (کاشی تازه‌رسیده در حالتِ ایستاده — ۲٫۰٫۳۶) */
  redraw: () => void;
  seek: (time: number) => void;
  seekScene: (index: number) => void;
  next: () => void;
  prev: () => void;
  restart: () => void;
}

/**
 * ساعت پخش یکتا.
 *
 * همه‌ی اجزا (نقشه، زیرنویس، نوار زمان، نریشن) از همین یک زمان خوانده می‌شوند؛
 * به همین دلیل حرکت نشانگر و دوربین هیچ‌وقت از هم جدا نمی‌شوند و «پرش» نداریم.
 */
export function usePlayer({
  project,
  spans,
  rendererRef,
  onSceneChange,
  loop,
  preview,
}: PlayerOptions): PlayerApi {
  const [playing, setPlaying] = useState(false);
  const [uiTime, setUiTime] = useState(0);

  const projectRef = useRef(project);
  const spansRef = useRef(spans);
  const playingRef = useRef(false);
  const stopAtRef = useRef<number | null>(null);
  const timeRef = useRef(0);
  const dirtyRef = useRef(true);
  const restartRef = useRef(0);
  const onChangeRef = useRef(onSceneChange);
  const loopRef = useRef<LoopRegion | null>(loop ?? null);
  const previewRef = useRef<Scene | null>(preview ?? null);

  const total = useMemo(() => totalDuration(spans), [spans]);

  projectRef.current = project;
  spansRef.current = spans;
  onChangeRef.current = onSceneChange;
  loopRef.current = loop ?? null;
  previewRef.current = preview ?? null;

  useEffect(() => {
    dirtyRef.current = true;
  }, [project, spans]);

  // شروع و پایان پیش‌نمایش یک فریم تازه می‌خواهد
  useEffect(() => {
    dirtyRef.current = true;
  }, [preview]);

  const setTime = useCallback((value: number) => {
    const max = totalDuration(spansRef.current);
    const next = Math.min(Math.max(0, value), max);
    timeRef.current = next;
    setUiTime(next);
    dirtyRef.current = true;
    narrator.stop();
  }, []);

  const play = useCallback(() => {
    stopAtRef.current = null;
    const max = totalDuration(spansRef.current);
    if (timeRef.current >= max - 0.01) {
      timeRef.current = 0;
      setUiTime(0);
      restartRef.current += 1;
    }
    narrator.unlock();
    playingRef.current = true;
    setPlaying(true);
    dirtyRef.current = true;
  }, []);

  /**
   * پخش از جای فعلی تا `end` و ایستادن همان‌جا (۲٫۰٫۲۹).
   * پیش‌تر پیش‌نمایشِ توقف تا آخرِ صحنه و حتی صحنهٔ بعد می‌رفت؛ کاربر
   * می‌خواست بعد از پایانِ انیمیشن همان‌جا بماند.
   */
  const playUntil = useCallback((end: number) => {
    narrator.unlock();
    stopAtRef.current = Math.max(timeRef.current, end);
    playingRef.current = true;
    setPlaying(true);
    dirtyRef.current = true;
  }, []);

  const pause = useCallback(() => {
    stopAtRef.current = null;
    playingRef.current = false;
    setPlaying(false);
    narrator.pause();
  }, []);

  /**
   * یک فریمِ تازه بخواه (۲٫۰٫۳۶): وقتی کاشی‌های نقشه از راه می‌رسند و پخش
   * ایستاده است، بدون این فراخوانی همان فریمِ شماتیک روی بوم می‌ماند.
   */
  const redraw = useCallback(() => {
    dirtyRef.current = true;
  }, []);

  const toggle = useCallback(() => {
    if (playingRef.current) pause();
    else play();
  }, [pause, play]);

  const seek = useCallback(
    (value: number) => {
      setTime(value);
      restartRef.current += 1;
    },
    [setTime],
  );

  const seekScene = useCallback(
    (index: number) => {
      const span = spansRef.current[index];
      if (!span) return;
      setTime(span.start + 0.02);
      restartRef.current += 1;
    },
    [setTime],
  );

  const next = useCallback(() => {
    const spansNow = spansRef.current;
    const index = spanIndexAt(spansNow, timeRef.current);
    const target = spansNow[Math.min(index + 1, spansNow.length - 1)];
    if (target) seekScene(spansNow.indexOf(target));
  }, [seekScene]);

  const prev = useCallback(() => {
    const spansNow = spansRef.current;
    const index = spanIndexAt(spansNow, timeRef.current);
    /**
     * از ۱٫۹۳٫۰ «قبلی» با یک کلیک به صحنه‌ی قبل می‌رود.
     *
     * قبلاً اگر از ابتدای صحنه بیشتر از ۰٫۶ ثانیه گذشته بود، اول به ابتدای
     * همان صحنه برمی‌گشت و کاربر باید دوبار می‌زد.
     */
    seekScene(Math.max(0, index - 1));
  }, [seekScene]);

  const restart = useCallback(() => {
    timeRef.current = 0;
    setUiTime(0);
    restartRef.current += 1;
    narrator.stop();
    dirtyRef.current = true;
  }, []);

  useEffect(() => {
    let frame = 0;
    let last = performance.now();
    let lastUi = 0;
    let lastScene = -1;
    let lastRevision = -1;

    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      const dt = Math.min(0.12, Math.max(0, (now - last) / 1000));
      last = now;

      const currentProject = projectRef.current;
      const spansNow = spansRef.current;
      const max = totalDuration(spansNow);
      const renderer = rendererRef.current;
      if (renderer && renderer.getRevision() !== lastRevision) {
        lastRevision = renderer.getRevision();
        dirtyRef.current = true;
      }

      if (playingRef.current) {
        timeRef.current += dt;
        // ناحیه‌ی تکرار A/B: به شروع بازه برمی‌گردیم
        const wrapped = wrapLoop(timeRef.current, loopRef.current);
        if (wrapped !== null) {
          timeRef.current = wrapped;
          restartRef.current += 1;
          narrator.stop();
        }
        if (stopAtRef.current !== null && timeRef.current >= stopAtRef.current) {
          timeRef.current = stopAtRef.current;
          stopAtRef.current = null;
          playingRef.current = false;
          setPlaying(false);
          setUiTime(timeRef.current);
          dirtyRef.current = true;
        }
        if (timeRef.current >= max) {
          timeRef.current = max;
          playingRef.current = false;
          setPlaying(false);
          setUiTime(max);
        }
        dirtyRef.current = true;
      }

      if (dirtyRef.current && rendererRef.current) {
        // اگر صدا در جریان است، زیرنویس از جای واقعیِ خواندن جلو می‌رود
        rendererRef.current.setSpeechCursor(
          playingRef.current ? narrator.getCursor()?.ratio ?? null : null,
        );
        // پیش‌نمایش زنده‌ی الگو: فقط رسم از نسخه‌ی موقت می‌آید
        const drawProject = previewRef.current
          ? withSceneOverride(currentProject, previewRef.current)
          : currentProject;
        const drawSpans =
          drawProject === currentProject ? spansNow : sceneSpans(drawProject);
        rendererRef.current.draw(drawProject, drawSpans, timeRef.current);
        dirtyRef.current = false;
      }

      if (spansNow.length) {
        const index = spanIndexAt(spansNow, Math.min(timeRef.current, max - 0.001));
        const span = spansNow[index];
        if (index !== lastScene) {
          lastScene = index;
          onChangeRef.current?.(index);
        }
        narrator.sync({
          key: `${span.scene.id}:${index}:${currentProject.narration.engine}:${
            currentProject.narration.engine === 'server'
              ? currentProject.narration.serverVoice ?? ''
              : currentProject.narration.engine === 'local'
                ? localTts.getInfo().voiceId
                : currentProject.narration.voiceURI ?? ''
          }`,
          text: sceneSpeechText(span.scene, currentProject.narration),
          raw: hasSpeechOverride(span.scene),
          playing: playingRef.current,
          settings: currentProject.narration,
          restartToken: restartRef.current,
        });
      }

      if (now - lastUi > 80) {
        lastUi = now;
        setUiTime(timeRef.current);
      }
    };

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [rendererRef]);

  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden && playingRef.current) pause();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [pause]);

  return {
    playing,
    time: uiTime,
    total,
    play,
    playUntil,
    pause,
    toggle,
    redraw,
    seek,
    seekScene,
    next,
    prev,
    restart,
  };
}
