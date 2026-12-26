import { useEffect, useMemo, useState } from 'react';
import type {
  CardBlock,
  CardMotionTrack,
  CardRect,
  CardSceneBeat,
  CardSceneHighlightCue,
  CardSceneInstance,
  Project,
  Scene,
} from '../types';
import { cardId, normalizeTrack, normalizeTransform, resolveCardBlock } from '../lib/cardMotion';
import { LOOP_RECIPES, tracksForLoopRecipe, type LoopRecipeId } from '../lib/loopRecipes';
import { elementRecipeTracks } from '../lib/elementRecipes';
import { buildPalette } from '../lib/themes';
import {
  cardInstanceContentTime,
  effectiveCard,
  normalizeCardBeats,
  normalizeCardInstances,
  scheduleHighlightCues,
} from '../lib/sceneDirector';
import { Field, Select, TextInput } from './primitives';
import { PlusIcon, TrashIcon } from './icons';
import { SceneDirectorPreview } from './SceneDirectorPreview';
import { subpartIds } from '../lib/cardData';
import { SceneElementFields } from './SceneElementFields';
import {
  elementConfigDiff,
  elementPackageForBlock,
  resolveElementPackagePlacement,
  type ElementConfigPatch,
} from '../lib/elementPackages';

function NumberField({
  label,
  value,
  onChange,
  min = -100,
  max = 100,
  step = 0.05,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
}) {
  return (
    <Field label={label}>
      <TextInput
        type="number"
        dir="ltr"
        min={min}
        max={max}
        step={step}
        value={Number(value.toFixed(3))}
        onChange={(event) => {
          const next = Number(event.target.value);
          if (Number.isFinite(next)) onChange(next);
        }}
      />
    </Field>
  );
}

function RectFields({ value, onChange }: { value: CardRect; onChange: (rect: CardRect) => void }) {
  return (
    <div className="card-builder-grid">
      <NumberField label="X" value={value.x} onChange={(x) => onChange({ ...value, x })} />
      <NumberField label="Y" value={value.y} onChange={(y) => onChange({ ...value, y })} />
      <NumberField label="عرض" min={0.01} max={4} value={value.width} onChange={(width) => onChange({ ...value, width })} />
      <NumberField label="ارتفاع" min={0.01} max={4} value={value.height} onChange={(height) => onChange({ ...value, height })} />
    </div>
  );
}

export interface SceneDirectorPanelProps {
  project: Project;
  scene: Scene;
  onChangeScene: (scene: Scene) => void;
  onNotify?: (message: string) => void;
  /** Scene-local playhead; converted to the selected instance content clock for inserts. */
  sceneTime?: number;
}

/** Editor for the same serializable model consumed by StageRenderer/export. */
export function SceneDirectorPanel({ project, scene, onChangeScene, onNotify, sceneTime = 0 }: SceneDirectorPanelProps) {
  const instances = useMemo(() => normalizeCardInstances(scene.cardInstances), [scene.cardInstances]);
  const beats = useMemo(() => normalizeCardBeats(scene.cardBeats), [scene.cardBeats]);
  const [instanceId, setInstanceId] = useState(instances[0]?.id ?? '');
  const [beatId, setBeatId] = useState(beats[0]?.id ?? '');
  const [cueId, setCueId] = useState('');
  const [blockId, setBlockId] = useState('');
  const [motionTrackId, setMotionTrackId] = useState('');
  const [rangeStart, setRangeStart] = useState(0);
  const [rangeEnd, setRangeEnd] = useState(0);
  const [editorSceneTime, setEditorSceneTime] = useState(sceneTime);

  useEffect(() => {
    // A new scene starts at the external playhead; afterwards the Director
    // preview owns the edit clock while its own scrub/playback is used.
    setEditorSceneTime(sceneTime);
  }, [scene.id]);

  useEffect(() => {
    if (!instances.some((entry) => entry.id === instanceId)) setInstanceId(instances[0]?.id ?? '');
  }, [instances, instanceId]);
  useEffect(() => {
    if (!beats.some((entry) => entry.id === beatId)) setBeatId(beats[0]?.id ?? '');
  }, [beats, beatId]);

  const instance = instances.find((entry) => entry.id === instanceId) ?? instances[0] ?? null;
  const beat = beats.find((entry) => entry.id === beatId) ?? beats[0] ?? null;
  const sourceCard = (instance ? effectiveCard(project, instance)?.card : undefined)
    ?? project.cardBuilder?.cards.find((entry) => entry.id === scene.cardBuilderId)
    ?? project.cardBuilder?.cards[0]
    ?? null;
  const blocks = sourceCard?.blocks ?? [];
  const selectedBlock = blocks.find((entry) => entry.id === blockId) ?? blocks[0] ?? null;
  const allCues = [
    ...(scene.cardCues ?? []).map((cue) => ({ cue, beat: undefined as CardSceneBeat | undefined })),
    ...beats.flatMap((entry) => (entry.cues ?? []).map((cue) => ({ cue, beat: entry }))),
  ];
  const selectedCue = allCues.find((entry) => entry.cue.id === cueId) ?? allCues[0] ?? null;
  const cueInstance = instances.find((entry) => entry.id === selectedCue?.cue.instanceId);
  const cueCard = cueInstance ? effectiveCard(project, cueInstance)?.card : undefined;
  const cueBlock = cueCard?.blocks.find((entry) => entry.id === selectedCue?.cue.blockId);
  const cueSubparts = cueBlock ? subpartIds(cueBlock) : [];
  const reusableCard = instance ? project.cardBuilder?.cards.find((entry) => entry.id === instance.cardId) : undefined;
  const reusableSourceBlock = reusableCard?.blocks.find((entry) => entry.id === selectedBlock?.id);
  const reusableBlock = reusableSourceBlock
    ? resolveCardBlock(reusableSourceBlock, project.cardBuilder?.reusableItems ?? [])
    : undefined;
  const selectedPackage = selectedBlock ? elementPackageForBlock(selectedBlock) : undefined;
  const instanceTracks = instance?.motion?.tracks ?? [];
  const selectedMotionTrack = instanceTracks.find((track) => track.id === motionTrackId) ?? instanceTracks[0] ?? null;
  const elementTime = instance
    ? cardInstanceContentTime(instance, beats, editorSceneTime).localTime
    : editorSceneTime;

  const patchScene = (patch: Partial<Scene>) => onChangeScene({ ...scene, ...patch } as Scene);
  const patchInstance = (id: string, patch: Partial<CardSceneInstance>) => {
    patchScene({ cardInstances: instances.map((entry) => entry.id === id ? { ...entry, ...patch } : entry) });
  };
  const patchBeat = (id: string, patch: Partial<CardSceneBeat>) => {
    patchScene({ cardBeats: beats.map((entry) => entry.id === id ? { ...entry, ...patch } : entry) });
  };
  const patchCue = (id: string, patch: Partial<CardSceneHighlightCue>) => {
    const update = (cue: CardSceneHighlightCue) => cue.id === id ? { ...cue, ...patch } : cue;
    patchScene({
      cardCues: (scene.cardCues ?? []).map(update),
      cardBeats: beats.map((entry) => ({ ...entry, cues: entry.cues?.map(update) })),
    });
  };

  const patchSelectedElement = (patch: Partial<CardBlock>) => {
    if (!instance || !selectedBlock || !selectedPackage || !reusableBlock) return;
    const property = selectedBlock.kind === 'chart'
      ? 'chart'
      : selectedBlock.kind === 'radio'
        ? 'radio'
        : selectedBlock.kind === 'toggle'
          ? 'toggle'
          : 'progress';
    const nextConfig = patch[property];
    if (!nextConfig) return;
    const baseConfig = reusableBlock.kind === 'chart'
      ? reusableBlock.chart
      : reusableBlock.kind === 'radio'
        ? reusableBlock.radio
        : reusableBlock.kind === 'toggle'
          ? reusableBlock.toggle
          : reusableBlock.progress;
    const baseResolved = resolveElementPackagePlacement(selectedPackage.id, {
      theme: buildPalette(project.theme, project.accent) as unknown as ElementConfigPatch,
      card: baseConfig as ElementConfigPatch | undefined,
    }).config;
    const diff = elementConfigDiff(selectedPackage.id, baseResolved, nextConfig, 'scene');
    const overrides = instance.overrides ?? {};
    const blockOverrides = { ...(overrides.blocks ?? {}) };
    type BlockPatch = NonNullable<NonNullable<CardSceneInstance['overrides']>['blocks']>[string];
    const current = blockOverrides[selectedBlock.id] ?? {};
    const next: BlockPatch = { ...current };
    const writable = next as unknown as Record<string, unknown>;
    if (Object.keys(diff).length) writable[property] = diff;
    else delete writable[property];
    if (Object.prototype.hasOwnProperty.call(patch, 'collectionTransitions')) {
      const baseIds = new Set((reusableBlock.collectionTransitions ?? []).map((entry) => entry.id));
      const sceneTransitions = (patch.collectionTransitions ?? []).filter((entry) => !baseIds.has(entry.id));
      if (sceneTransitions.length) writable.collectionTransitions = sceneTransitions;
      else delete writable.collectionTransitions;
    }
    if (Object.keys(next).length) blockOverrides[selectedBlock.id] = next;
    else delete blockOverrides[selectedBlock.id];
    patchInstance(instance.id, {
      overrides: {
        ...overrides,
        ...(Object.keys(blockOverrides).length ? { blocks: blockOverrides } : {}),
      },
    });
  };

  const patchSelectedBlockVisual = (patch: Partial<CardBlock>) => {
    if (!instance || !selectedBlock) return;
    const overrides = instance.overrides ?? {};
    const blockOverrides = { ...(overrides.blocks ?? {}) };
    type BlockPatch = NonNullable<NonNullable<CardSceneInstance['overrides']>['blocks']>[string];
    const next: BlockPatch = { ...(blockOverrides[selectedBlock.id] ?? {}) };
    if (patch.rect) next.rect = { ...next.rect, ...patch.rect };
    if (patch.color !== undefined) next.color = patch.color;
    if (patch.opacity !== undefined) next.opacity = patch.opacity;
    if (patch.feather !== undefined) next.feather = Math.max(0, Math.min(0.25, patch.feather));
    if (patch.transform) next.transform = normalizeTransform(patch.transform);
    if (Object.keys(next).length) blockOverrides[selectedBlock.id] = next;
    else delete blockOverrides[selectedBlock.id];
    patchInstance(instance.id, {
      overrides: {
        ...overrides,
        ...(Object.keys(blockOverrides).length ? { blocks: blockOverrides } : {}),
      },
    });
  };

  const patchMotionTrack = (trackId: string, patch: Partial<CardMotionTrack>) => {
    if (!instance) return;
    const tracks = (instance.motion?.tracks ?? []).map((track, index) =>
      track.id === trackId ? normalizeTrack({ ...track, ...patch, id: track.id }, index) : track,
    );
    patchInstance(instance.id, { motion: { ...instance.motion, tracks } });
  };

  const addPackageRecipe = (recipeId: string) => {
    if (!instance || !sourceCard || !selectedBlock) return;
    const tracks = elementRecipeTracks(sourceCard, selectedBlock, recipeId);
    if (!tracks.length) {
      onNotify?.('این recipe برای collection خالی یا هدف نامعتبر قابل درج نیست.');
      return;
    }
    patchInstance(instance.id, {
      motion: {
        ...instance.motion,
        tracks: [...(instance.motion?.tracks ?? []), ...tracks],
      },
    });
    setMotionTrackId(tracks[0].id);
    onNotify?.(`recipe «${selectedPackage?.motion.find((entry) => entry.id === recipeId)?.label ?? recipeId}» فقط برای این instance اضافه شد.`);
  };

  const addInstanceLoop = (recipeId: LoopRecipeId) => {
    if (!instance || !sourceCard || !selectedBlock) return;
    const tracks = tracksForLoopRecipe(recipeId, sourceCard, selectedBlock);
    if (!tracks.length) {
      onNotify?.('بلوک هدف برای ساخت این loop پیدا نشد.');
      return;
    }
    const existing = instance.motion?.tracks ?? [];
    patchInstance(instance.id, {
      motion: { ...instance.motion, tracks: [...existing, ...tracks] },
    });
    setMotionTrackId(tracks[0].id);
    onNotify?.(`loop «${LOOP_RECIPES.find((entry) => entry.id === recipeId)?.name ?? recipeId}» فقط برای این instance اضافه شد.`);
  };

  const addInstance = () => {
    const card = sourceCard ?? project.cardBuilder?.cards[0];
    if (!card) {
      onNotify?.('اول یک کارت در Card Canvas بساز.');
      return;
    }
    const next: CardSceneInstance = {
      id: cardId('scene-instance'),
      cardId: card.id,
      rect: { x: 0.06 + (instances.length % 2) * 0.48, y: 0.08 + Math.floor(instances.length / 2) * 0.46, width: 0.42, height: 0.4 },
      textRanges: [],
      imageRegions: [],
    };
    const nextInstances = [...instances, next];
    const start = beats.length ? Math.max(...beats.map((entry) => entry.start + entry.enter + entry.hold + entry.leave)) : 0;
    const nextBeat: CardSceneBeat = {
      id: cardId('card-beat'), instanceId: next.id, start, enter: 0.7, hold: 2.5, leave: 0.6, zoom: 1.35, transition: 'out-in', contentClock: 'hold', cues: [],
    };
    patchScene({ cardInstances: nextInstances, cardBeats: [...beats, nextBeat], cardBuilderId: scene.cardBuilderId ?? card.id });
    setInstanceId(next.id);
    setBeatId(nextBeat.id);
  };

  const addBeat = () => {
    const targetInstanceId = instance?.id ?? beats[0]?.instanceId;
    if (!targetInstanceId) return;
    const start = beats.length ? Math.max(...beats.map((entry) => entry.start + entry.enter + entry.hold + entry.leave)) : 0;
    const next: CardSceneBeat = {
      id: cardId('card-beat'), instanceId: targetInstanceId, start, enter: 0.7, hold: 2.5, leave: 0.6, zoom: 1.35, transition: 'pan', contentClock: 'hold', cues: [],
    };
    patchScene({ cardBeats: [...beats, next] });
    setBeatId(next.id);
  };

  const addCue = (absolute = false) => {
    const targetBeat = beat ?? beats[0];
    const targetInstance = targetBeat ? instances.find((entry) => entry.id === targetBeat.instanceId) ?? instance : instance;
    const targetCard = targetInstance ? effectiveCard(project, targetInstance)?.card : undefined;
    const targetBlock = targetCard?.blocks.find((entry) => entry.id === blockId) ?? targetCard?.blocks[0];
    if (!targetBeat || !targetInstance || !targetBlock) {
      onNotify?.('ابتدا یک instance و بلوک متن/داده انتخاب کن.');
      return;
    }
    const cue: CardSceneHighlightCue = {
      id: cardId('highlight-cue'),
      instanceId: targetInstance.id,
      blockId: targetBlock.id,
      timing: absolute ? 'absolute' : 'afterPrevious',
      ...(absolute ? { at: targetBeat.start + targetBeat.enter } : {}),
      reveal: 0.25,
      hold: 0.8,
      out: 0.2,
      gap: 0.1,
      camera: 'target',
      focus: 'none',
      focusScope: 'block',
      style: { color: scene.accent, opacity: 0.42, radius: 4, thickness: 2, style: 'band' },
    };
    if (absolute) patchScene({ cardCues: [...(scene.cardCues ?? []), cue] });
    else patchBeat(targetBeat.id, { cues: [...(targetBeat.cues ?? []), cue] });
    setCueId(cue.id);
  };

  const addRange = () => {
    if (!instance || !selectedBlock || rangeEnd <= rangeStart) return;
    const ranges = instance.textRanges ?? [];
    const range = {
      id: cardId('text-range'), blockId: selectedBlock.id, start: rangeStart, end: rangeEnd,
      ...(selectedBlock.text?.slice(rangeStart, rangeEnd) ? { anchor: selectedBlock.text.slice(rangeStart, rangeEnd) } : {}),
    };
    patchInstance(instance.id, { textRanges: [...ranges, range] });
  };

  const addRegion = () => {
    if (!instance || selectedBlock?.kind !== 'image') return;
    patchInstance(instance.id, {
      imageRegions: [...(instance.imageRegions ?? []), {
        id: cardId('image-region'), blockId: selectedBlock.id,
        rect: { x: 0.25, y: 0.25, width: 0.5, height: 0.5 },
      }],
    });
  };

  const warnings = useMemo(() => {
    const result: string[] = [];
    const all = [
      ...scheduleHighlightCues(scene.cardCues ?? [], 0),
      ...beats.flatMap((entry) => scheduleHighlightCues(entry.cues ?? [], entry.start + entry.enter)),
    ];
    for (const cue of all) {
      if (cue.end > scene.duration + 0.001) result.push(`${cue.cue.id}: ${cue.end.toFixed(2)}s از ${scene.duration}s صحنه سرریز می‌کند.`);
    }
    return result;
  }, [beats, scene.cardCues, scene.duration]);

  return (
    <details className="scene-director-panel" open={instances.length > 0}>
      <summary>Scene Director · cards, camera & highlights</summary>
      <div className="scene-director-body">
        <p className="field-hint">یک مدل مشترک برای preview، scrub و export؛ کارت‌های legacy بدون migration باقی می‌مانند.</p>
        {instances.length ? (
          <SceneDirectorPreview
            key={scene.id}
            project={project}
            scene={scene}
            initialTime={sceneTime}
            onTimeChange={setEditorSceneTime}
          />
        ) : null}
        <div className="scene-director-row">
          <Select value={instance?.id ?? ''} onChange={(event) => setInstanceId(event.target.value)} aria-label="نمونه کارت صحنه">
            {instances.map((entry) => <option key={entry.id} value={entry.id}>{entry.id} · {entry.cardId}</option>)}
            {!instances.length ? <option value="">نمونه‌ای نیست</option> : null}
          </Select>
          <button type="button" className="soft-btn" onClick={addInstance}><PlusIcon size={13} /> افزودن نمونه کارت</button>
          <button type="button" className="soft-btn" disabled={!instance} onClick={() => {
            if (!instance) return;
            patchScene({
              cardInstances: instances.filter((entry) => entry.id !== instance.id),
              cardBeats: beats.filter((entry) => entry.instanceId !== instance.id),
              cardCues: (scene.cardCues ?? []).filter((cue) => cue.instanceId !== instance.id),
            });
          }}><TrashIcon size={13} /> حذف نمونه</button>
        </div>
        {instance ? (
          <section className="scene-director-section">
            <strong>Placement · {instance.id}</strong>
            <RectFields value={instance.rect} onChange={(rect) => patchInstance(instance.id, { rect })} />
            <div className="scene-director-row">
              <NumberField label="چرخش کارت (درجه)" value={instance.transform?.z ?? 0} min={-180} max={180} onChange={(z) => patchInstance(instance.id, { transform: normalizeTransform({ ...normalizeTransform({}), ...(instance.transform ?? {}), z }) })} />
              <NumberField label="مقیاس" min={0.05} max={8} value={instance.transform?.scale ?? 1} onChange={(scale) => patchInstance(instance.id, { transform: normalizeTransform({ ...normalizeTransform({}), ...(instance.transform ?? {}), scale }) })} />
              <NumberField label="z-order" min={-20} max={20} step={0.1} value={instance.z ?? 0} onChange={(z) => patchInstance(instance.id, { z })} />
            </div>
            <div className="scene-director-row">
              <Select value={selectedBlock?.id ?? ''} onChange={(event) => { setBlockId(event.target.value); setRangeStart(0); setRangeEnd(sourceCard?.blocks.find((entry) => entry.id === event.target.value)?.text?.length ?? 0); }} aria-label="بلوک هدف">
                {blocks.map((entry) => <option key={entry.id} value={entry.id}>{entry.id} · {entry.kind}</option>)}
              </Select>
              {selectedBlock && (selectedBlock.kind === 'text' || selectedBlock.kind === 'title') ? (
                <>
                  <NumberField label="شروع range" min={0} max={selectedBlock.text?.length ?? 0} value={rangeStart} onChange={setRangeStart} />
                  <NumberField label="پایان range" min={0} max={selectedBlock.text?.length ?? 0} value={rangeEnd} onChange={setRangeEnd} />
                  <button type="button" className="soft-btn" onClick={addRange}>ساختن TextRange</button>
                </>
              ) : null}
              {selectedBlock?.kind === 'image' ? <button type="button" className="soft-btn" onClick={addRegion}>افزودن ImageRegion</button> : null}
            </div>
            {selectedBlock ? (
              <section className="scene-director-section" aria-label="تغییرات مخصوص این نمونه">
                <strong>Scene variation · {selectedPackage?.name ?? 'visual'} · {selectedBlock.id}</strong>
                <p className="field-hint">این مقادیر فقط روی همین instance اعمال می‌شوند؛ کارت reusable دست‌نخورده می‌ماند.</p>
                <RectFields value={selectedBlock.rect} onChange={(rect) => patchSelectedBlockVisual({ rect })} />
                <div className="scene-director-row">
                  <Field label="رنگ بلوک"><input aria-label="رنگ بلوک در صحنه" type="color" value={/^#[0-9a-f]{6}$/i.test(selectedBlock.color) ? selectedBlock.color : '#ffffff'} onChange={(event) => patchSelectedBlockVisual({ color: event.target.value })} /></Field>
                  <NumberField label="شفافیت بلوک" min={0} max={1} step={0.05} value={selectedBlock.opacity} onChange={(opacity) => patchSelectedBlockVisual({ opacity })} />
                  <NumberField label="Feather (%)" min={0} max={25} step={0.5} value={(selectedBlock.feather ?? 0) * 100} onChange={(feather) => patchSelectedBlockVisual({ feather: feather / 100 })} />
                  <NumberField label="چرخش بلوک" min={-180} max={180} value={selectedBlock.transform?.z ?? 0} onChange={(z) => patchSelectedBlockVisual({ transform: normalizeTransform({ ...normalizeTransform({}), ...selectedBlock.transform, z }) })} />
                </div>
                <SceneElementFields block={selectedBlock} at={elementTime} onChange={patchSelectedElement} />
                {selectedPackage ? (
                  <div className="card-data-actions" aria-label="recipeهای موشن پکیج صحنه">
                    {selectedPackage.motion.map((recipe) => (
                      <button key={recipe.id} type="button" className="soft-btn" onClick={() => addPackageRecipe(recipe.id)}>
                        {recipe.label}
                      </button>
                    ))}
                  </div>
                ) : null}
              </section>
            ) : null}
            {(instance.textRanges?.length ?? 0) > 0 ? <div className="scene-director-chips">{instance.textRanges?.map((range) => <span key={range.id}>{range.id}: {range.start}–{range.end}</span>)}</div> : null}
            {instance.imageRegions?.map((region) => (
              <div className="scene-director-section" key={region.id}>
                <strong>ImageRegion · {region.id}</strong>
                <RectFields value={region.rect} onChange={(rect) => patchInstance(instance.id, { imageRegions: instance.imageRegions?.map((entry) => entry.id === region.id ? { ...entry, rect } : entry) })} />
              </div>
            ))}
          </section>
        ) : null}

        {instance ? (
          <section className="scene-director-section" aria-label="Loopهای instance کارت">
            <strong>Instance motion · loop</strong>
            <p className="field-hint">این ترک‌ها فقط برای {instance.id} هستند و کارت reusable را تغییر نمی‌دهند.</p>
            <div className="scene-director-row">
              <Select
                value={selectedMotionTrack?.id ?? ''}
                aria-label="ترک موشن instance"
                onChange={(event) => setMotionTrackId(event.target.value)}
              >
                {instanceTracks.map((track) => <option key={track.id} value={track.id}>{track.id} · {track.property} · {track.targetId}</option>)}
                {!instanceTracks.length ? <option value="">ترکی نیست</option> : null}
              </Select>
              {LOOP_RECIPES.map((recipe) => (
                <button key={recipe.id} type="button" className="soft-btn" disabled={!selectedBlock} onClick={() => addInstanceLoop(recipe.id)} title={recipe.note}>{recipe.name}</button>
              ))}
              {selectedMotionTrack ? <button type="button" className="icon-btn icon-btn-danger" aria-label="حذف ترک موشن instance" onClick={() => {
                const tracks = instanceTracks.filter((track) => track.id !== selectedMotionTrack.id);
                patchInstance(instance.id, { motion: { ...instance.motion, tracks } });
                setMotionTrackId('');
              }}><TrashIcon size={13} /></button> : null}
            </div>
            {selectedMotionTrack ? (
              <div className="scene-director-row">
                <NumberField label="start" min={0} max={3600} value={selectedMotionTrack.start} onChange={(start) => patchMotionTrack(selectedMotionTrack.id, { start })} />
                <NumberField label="duration" min={0.01} max={3600} value={selectedMotionTrack.duration} onChange={(duration) => patchMotionTrack(selectedMotionTrack.id, { duration })} />
                <Select
                  value={selectedMotionTrack.loop?.mode ?? 'once'}
                  aria-label="تکرار موشن instance"
                  onChange={(event) => {
                    const mode = event.target.value as NonNullable<CardMotionTrack['loop']>['mode'];
                    patchMotionTrack(selectedMotionTrack.id, {
                      loop: mode === 'once' ? undefined : {
                        mode,
                        count: mode === 'finite' ? Math.max(2, selectedMotionTrack.loop?.count ?? 2) : 1,
                        yoyo: selectedMotionTrack.loop?.yoyo ?? false,
                      },
                    });
                  }}
                >
                  <option value="once">یک‌بار</option>
                  <option value="finite">تعداد مشخص</option>
                  <option value="infinite">بی‌نهایت</option>
                </Select>
                {selectedMotionTrack.loop?.mode === 'finite' ? <NumberField label="تعداد اجرا" min={1} max={1000} step={1} value={selectedMotionTrack.loop.count} onChange={(count) => patchMotionTrack(selectedMotionTrack.id, { loop: { ...selectedMotionTrack.loop!, count: Math.round(count) } })} /> : null}
                {selectedMotionTrack.loop && selectedMotionTrack.loop.mode !== 'once' ? <label className="card-canvas-loop-yoyo"><input type="checkbox" checked={selectedMotionTrack.loop.yoyo} onChange={(event) => patchMotionTrack(selectedMotionTrack.id, { loop: { ...selectedMotionTrack.loop!, yoyo: event.target.checked } })} /> رفت‌وبرگشت</label> : null}
              </div>
            ) : <p className="field-hint">یک recipe انتخاب کن یا ترک instance بساز تا loop را تنظیم کنی.</p>}
          </section>
        ) : null}

        <section className="scene-director-section">
          <div className="scene-director-row">
            <Select value={beat?.id ?? ''} onChange={(event) => setBeatId(event.target.value)} aria-label="beat دوربین">
              {beats.map((entry) => <option key={entry.id} value={entry.id}>{entry.id} · {entry.instanceId}</option>)}
              {!beats.length ? <option value="">beats نیست</option> : null}
            </Select>
            <button type="button" className="soft-btn" onClick={addBeat}><PlusIcon size={13} /> beat بعدی</button>
          </div>
          {beat ? (
            <>
              <div className="card-builder-grid">
                <NumberField label="start" value={beat.start} min={0} max={3600} onChange={(start) => patchBeat(beat.id, { start })} />
                <NumberField label="enter" min={0} max={100} value={beat.enter} onChange={(enter) => patchBeat(beat.id, { enter })} />
                <NumberField label="hold" min={0} max={3600} value={beat.hold} onChange={(hold) => patchBeat(beat.id, { hold })} />
                <NumberField label="leave" min={0} max={100} value={beat.leave} onChange={(leave) => patchBeat(beat.id, { leave })} />
                <NumberField label="zoom" min={0.1} max={8} value={beat.zoom} onChange={(zoom) => patchBeat(beat.id, { zoom })} />
                <NumberField label="rotate" min={-180} max={180} value={beat.rotate ?? 0} onChange={(rotate) => patchBeat(beat.id, { rotate })} />
              </div>
              <div className="scene-director-row">
                <Select value={beat.transition ?? 'out-in'} onChange={(event) => patchBeat(beat.id, { transition: event.target.value as CardSceneBeat['transition'] })} aria-label="transition">
                  <option value="out-in">out / in</option><option value="pan">pan</option><option value="cut">cut</option>
                </Select>
                <Select value={beat.contentClock ?? 'hold'} onChange={(event) => patchBeat(beat.id, { contentClock: event.target.value as CardSceneBeat['contentClock'] })} aria-label="content clock">
                  <option value="hold">بعد از zoom</option><option value="beat">از آغاز beat</option><option value="scene">ساعت صحنه</option>
                </Select>
                <button type="button" className="soft-btn" onClick={() => addCue(false)}>هایلایت sequential</button>
                <button type="button" className="soft-btn" onClick={() => addCue(true)}>هایلایت absolute</button>
              </div>
            </>
          ) : null}
        </section>

        {selectedCue ? (
          <section className="scene-director-section">
            <div className="scene-director-row">
              <Select value={selectedCue.cue.id} onChange={(event) => setCueId(event.target.value)} aria-label="highlight cue">
                {allCues.map((entry) => <option key={entry.cue.id} value={entry.cue.id}>{entry.cue.id} · {entry.beat?.id ?? 'global'}</option>)}
              </Select>
              <button type="button" className="icon-btn icon-btn-danger" aria-label="حذف cue" onClick={() => {
                const id = selectedCue.cue.id;
                patchScene({
                  cardCues: (scene.cardCues ?? []).filter((cue) => cue.id !== id),
                  cardBeats: beats.map((entry) => ({ ...entry, cues: entry.cues?.filter((cue) => cue.id !== id) })),
                });
                setCueId('');
              }}><TrashIcon size={13} /></button>
            </div>
            <div className="card-builder-grid">
              <NumberField label="reveal" min={0} max={100} value={selectedCue.cue.reveal} onChange={(reveal) => patchCue(selectedCue.cue.id, { reveal })} />
              <NumberField label="hold" min={0} max={3600} value={selectedCue.cue.hold} onChange={(hold) => patchCue(selectedCue.cue.id, { hold })} />
              <NumberField label="out" min={0} max={100} value={selectedCue.cue.out ?? 0.2} onChange={(out) => patchCue(selectedCue.cue.id, { out })} />
              <NumberField label="gap" min={0} max={100} value={selectedCue.cue.gap ?? 0.1} onChange={(gap) => patchCue(selectedCue.cue.id, { gap })} />
              {selectedCue.cue.timing === 'absolute' ? <NumberField label="at (scene seconds)" min={0} max={3600} value={selectedCue.cue.at ?? 0} onChange={(at) => patchCue(selectedCue.cue.id, { at })} /> : null}
            </div>
            <div className="scene-director-row">
              <Select value={selectedCue.cue.blockId} onChange={(event) => patchCue(selectedCue.cue.id, { blockId: event.target.value, rangeId: undefined, regionId: undefined, subpartId: undefined })} aria-label="cue block">
                {cueCard?.blocks.map((entry) => <option key={entry.id} value={entry.id}>{entry.id} · {entry.kind}</option>)}
              </Select>
              <Select value={selectedCue.cue.camera ?? 'card'} onChange={(event) => patchCue(selectedCue.cue.id, { camera: event.target.value as CardSceneHighlightCue['camera'] })} aria-label="camera mode">
                <option value="card">camera: card</option><option value="target">camera: target</option><option value="none">camera: none</option>
              </Select>
              <Select value={selectedCue.cue.focus ?? 'none'} onChange={(event) => patchCue(selectedCue.cue.id, { focus: event.target.value as CardSceneHighlightCue['focus'] })} aria-label="focus mode">
                <option value="none">focus: none</option><option value="dim">dim</option><option value="blur">blur</option>
              </Select>
              <Select value={selectedCue.cue.focusScope ?? 'block'} onChange={(event) => patchCue(selectedCue.cue.id, { focusScope: event.target.value as CardSceneHighlightCue['focusScope'] })} aria-label="focus scope">
                <option value="block">focus: block</option><option value="card">focus: card</option><option value="scene">focus: scene</option>
              </Select>
              <Select
                value={selectedCue.cue.rangeId ? `range:${selectedCue.cue.rangeId}` : selectedCue.cue.regionId ? `region:${selectedCue.cue.regionId}` : selectedCue.cue.subpartId ? `subpart:${selectedCue.cue.subpartId}` : ''}
                onChange={(event) => {
                  const value = event.target.value;
                  const separator = value.indexOf(':');
                  const kind = separator < 0 ? '' : value.slice(0, separator);
                  const targetId = separator < 0 ? '' : value.slice(separator + 1);
                  patchCue(selectedCue.cue.id, {
                    rangeId: kind === 'range' ? targetId : undefined,
                    regionId: kind === 'region' ? targetId : undefined,
                    subpartId: kind === 'subpart' ? targetId : undefined,
                  });
                }}
                aria-label="highlight target"
              >
                <option value="">Whole block</option>
                {cueInstance?.textRanges?.filter((range) => range.blockId === selectedCue.cue.blockId).map((range) => <option key={range.id} value={`range:${range.id}`}>{range.id}</option>)}
                {cueInstance?.imageRegions?.filter((region) => region.blockId === selectedCue.cue.blockId).map((region) => <option key={region.id} value={`region:${region.id}`}>{region.id}</option>)}
                {cueSubparts.map((subpartId) => <option key={subpartId} value={`subpart:${subpartId}`}>{subpartId}</option>)}
              </Select>
            </div>
          </section>
        ) : null}
        {warnings.length ? <div className="scene-director-warning" role="alert">{warnings.map((warning) => <p key={warning}>{warning}</p>)}</div> : null}
      </div>
    </details>
  );
}
