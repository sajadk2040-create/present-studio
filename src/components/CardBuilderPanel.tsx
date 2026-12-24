import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  BuilderCard,
  CardAspect,
  CardBlock,
  CardBlockKind,
  CardBuilderData,
  CardMotionEasing,
  CardMotionKeyframe,
  CardMotionProperty,
  CardMotionTrack,
  CardMotionValue,
  CardShapeKind,
  CardShapeValue,
  CardTemplate,
  CardTransform3D,
  MediaItem,
  Project,
  Scene,
} from '../types';
import {
  CARD_BLOCK_KINDS,
  CARD_GLYPHS,
  CARD_MOTION_EASINGS,
  CARD_MOTION_PROPERTIES,
  CARD_SHAPE_KINDS,
  adaptCardToAspect,
  addBlock,
  blockLabel,
  cardId,
  clone,
  defaultBlock,
  defaultCard,
  deleteBlock,
  duplicateBlock,
  instantiateTemplate,
  moveBlock,
  newTrack,
  normalizeCardBuilder,
  normalizeMotionValue,
  normalizeRect,
  normalizeShapeValue,
  normalizeTrack,
  normalizeTransform,
  normalizeVisualState,
  removeCard,
  saveTemplate as makeTemplate,
  tracksForCard,
  updateBlock as updateBlockModel,
  updateCard as updateCardModel,
} from '../lib/cardMotion';
import { cardFrameSize, renderCardFrame } from '../lib/cardRenderer';
import { BUILTIN_FX_KITS, readUserKits } from '../lib/fxKits';
import {
  CARD_RECIPES,
  exampleRecipe,
  recipeForMotionExample,
  tracksForCardRecipe,
  tracksFromFxKit,
  type CardRecipeId,
} from '../lib/cardRecipes';
import { MOTION_EXAMPLES } from '../lib/motionLibrary';
import { fileToMedia } from '../lib/media';
import { normalizeMotion } from '../lib/motion';
import { toFa } from '../lib/timeline';
import { Field, Segmented, Select, Slider, TextArea, TextInput } from './primitives';
import { CardTransformEditor } from './CardTransformEditor';
import {
  CopyIcon,
  CubeIcon,
  DownloadIcon,
  DownIcon,
  PauseIcon,
  PlayIcon,
  PlusIcon,
  TrashIcon,
  UpIcon,
} from './icons';

const EMPTY_DATA: CardBuilderData = { version: 1, cards: [], tracks: [] };

const PROPERTY_LABELS: Record<CardMotionProperty, string> = {
  rect: 'جای و اندازه',
  position: 'جابه‌جایی',
  color: 'رنگ',
  opacity: 'شفافیت',
  contentOpacity: 'شفافیت محتوا',
  radius: 'گردی',
  shape: 'شکل / مورف',
  transform: 'چرخش سه‌بعدی',
  scale: 'مقیاس',
  z: 'عمق',
};

const EASING_LABELS: Record<CardMotionEasing, string> = {
  linear: 'خطی',
  easeIn: 'آهسته → سریع',
  easeOut: 'سریع → آهسته',
  easeInOut: 'easeInOut',
  smooth: 'نرم',
  gentle: 'آرام',
  snappy: 'تند',
  dramatic: 'سینمایی',
};

const ASPECT_LABELS: Record<CardAspect, string> = {
  wide: '۱۶:۹ افقی',
  vertical: '۹:۱۶ عمودی',
  square: '۱:۱ مربع',
  custom: 'دلخواه',
};

function NumberControl({
  label,
  value,
  onChange,
  min = -100,
  max = 100,
  step = 1,
  percent = false,
  suffix,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  percent?: boolean;
  suffix?: string;
}) {
  const shown = percent ? value * 100 : value;
  return (
    <Field label={label}>
      <TextInput
        type="number"
        dir="ltr"
        min={percent ? min * 100 : min}
        max={percent ? max * 100 : max}
        step={percent ? step * 100 : step}
        value={Number(shown.toFixed(3))}
        onChange={(event) => {
          const next = Number(event.target.value);
          if (Number.isFinite(next)) onChange(percent ? next / 100 : next);
        }}
      />
      {suffix ? <span className="field-hint">{suffix}</span> : null}
    </Field>
  );
}

function ColorControl({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <Field label={label}>
      <div className="card-color-control">
        <input type="color" value={/^#[0-9a-f]{6}$/i.test(value) ? value : '#ffffff'} onChange={(event) => onChange(event.target.value)} aria-label={label} />
        <TextInput value={value} onChange={(event) => onChange(event.target.value)} dir="ltr" />
      </div>
    </Field>
  );
}

function ShapeSelect({ value, onChange }: { value: CardShapeValue; onChange: (value: CardShapeValue) => void }) {
  const kind = value.kind === 'crossfade' ? value.to.kind : value.kind;
  return (
    <Select
      value={kind}
      onChange={(event) => onChange(normalizeShapeValue({ kind: event.target.value as CardShapeKind }))}
    >
      {CARD_SHAPE_KINDS.map((shape) => (
        <option key={shape} value={shape}>
          {shape === 'rect' ? 'مستطیل گرد' : shape === 'ellipse' ? 'بیضی' : shape === 'line' ? 'خط' : shape === 'triangle' ? 'مثلث' : 'چندضلعی'}
        </option>
      ))}
    </Select>
  );
}

function MotionValueEditor({
  property,
  value,
  onChange,
}: {
  property: CardMotionProperty;
  value: CardMotionValue;
  onChange: (value: CardMotionValue) => void;
}) {
  if (property === 'rect') {
    const rect = normalizeRect(value);
    return (
      <div className="card-builder-grid">
        <NumberControl label="X (%)" percent value={rect.x} onChange={(x) => onChange({ ...rect, x })} />
        <NumberControl label="Y (%)" percent value={rect.y} onChange={(y) => onChange({ ...rect, y })} />
        <NumberControl label="عرض (%)" percent min={0.01} max={4} value={rect.width} onChange={(width) => onChange({ ...rect, width })} />
        <NumberControl label="ارتفاع (%)" percent min={0.01} max={4} value={rect.height} onChange={(height) => onChange({ ...rect, height })} />
      </div>
    );
  }
  if (property === 'position') {
    const point = typeof value === 'object' && value && 'x' in value ? value : { x: 0, y: 0 };
    return (
      <div className="card-builder-grid">
        <NumberControl label="X (%)" percent value={point.x} onChange={(x) => onChange({ ...point, x })} />
        <NumberControl label="Y (%)" percent value={point.y} onChange={(y) => onChange({ ...point, y })} />
      </div>
    );
  }
  if (property === 'transform') {
    return <CardTransformEditor compact value={normalizeTransform(value)} onChange={onChange} />;
  }
  if (property === 'shape') {
    return <ShapeSelect value={normalizeShapeValue(value)} onChange={onChange} />;
  }
  if (property === 'color') {
    return <ColorControl label="رنگ keyframe" value={typeof value === 'string' ? value : '#ffffff'} onChange={onChange} />;
  }
  const numeric = typeof value === 'number' ? value : 0;
  const isOpacity = property === 'opacity' || property === 'contentOpacity';
  return (
    <Slider
      label={PROPERTY_LABELS[property]}
      value={numeric}
      min={property === 'scale' ? 0.05 : property === 'z' ? -20 : isOpacity ? 0 : 0}
      max={property === 'scale' ? 8 : property === 'z' ? 20 : isOpacity ? 1 : 0.5}
      step={property === 'scale' || property === 'z' ? 0.05 : 0.01}
      onChange={onChange}
      format={(next) => (isOpacity ? `${toFa(Math.round(next * 100))}٪` : next.toFixed(2))}
    />
  );
}

export function CardBuilderPanel({
  project,
  selectedScene,
  onChangeProject,
  onChangeScene,
  onUseInScene,
  onExportJson,
  onImportJson,
  onNotify,
}: {
  project: Project;
  selectedScene: Scene | null;
  onChangeProject: (patch: Partial<Project>) => void;
  onChangeScene: (scene: Scene) => void;
  onUseInScene: (cardId: string) => void;
  onExportJson: () => void;
  onImportJson: () => void;
  onNotify: (message: string) => void;
}) {
  const data = project.cardBuilder ?? EMPTY_DATA;
  const [selectedCardId, setSelectedCardId] = useState('');
  const [selectedBlockId, setSelectedBlockId] = useState('');
  const [selectedTrackId, setSelectedTrackId] = useState('');
  const [section, setSection] = useState<'design' | 'motion' | 'library'>('design');
  const [motionTarget, setMotionTarget] = useState<'card' | 'block'>('card');
  const [stateTab, setStateTab] = useState<'closed' | 'open'>('open');
  const [aspect, setAspect] = useState<CardAspect>('wide');
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [revision, setRevision] = useState(0);
  const [userKits] = useState(() => readUserKits());
  const fxKits = useMemo(() => [...BUILTIN_FX_KITS, ...userKits], [userKits]);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!data.cards.some((card) => card.id === selectedCardId)) setSelectedCardId(data.cards[0]?.id ?? '');
  }, [data.cards, selectedCardId]);
  const card = data.cards.find((entry) => entry.id === selectedCardId) ?? data.cards[0] ?? null;
  useEffect(() => {
    if (!card) return;
    setAspect(card.open.frame.aspect);
    if (!card.blocks.some((block) => block.id === selectedBlockId)) setSelectedBlockId(card.blocks[0]?.id ?? '');
  }, [card?.id]);
  const selectedBlock = card?.blocks.find((block) => block.id === selectedBlockId) ?? card?.blocks[0] ?? null;
  const selectedTracks = useMemo(() => (card ? tracksForCard(data, card.id) : []), [data, card]);
  useEffect(() => {
    if (!selectedTracks.some((track) => track.id === selectedTrackId)) setSelectedTrackId(selectedTracks[0]?.id ?? '');
  }, [selectedTracks, selectedTrackId]);
  const selectedTrack = selectedTracks.find((track) => track.id === selectedTrackId) ?? selectedTracks[0] ?? null;
  const duration = Math.max(4, selectedScene?.duration ?? 6, ...selectedTracks.map((track) => track.start + track.duration));
  useEffect(() => {
    if (time > duration) setTime(0);
  }, [duration, time]);

  const commitData = useCallback(
    (next: CardBuilderData) => onChangeProject({ cardBuilder: normalizeCardBuilder(next) }),
    [onChangeProject],
  );

  const commitCard = useCallback(
    (nextCard: BuilderCard, nextTracks?: CardMotionTrack[]) => {
      if (!card) return;
      const oldTracks = tracksForCard(data, card.id);
      const oldIds = new Set(oldTracks.map((track) => track.id));
      const blockIds = new Set(nextCard.blocks.map((block) => block.id));
      const tracks = (nextTracks ?? oldTracks).filter(
        (track) =>
          (track.target === 'card' && (!track.targetId || track.targetId === nextCard.id)) ||
          (track.target === 'block' && blockIds.has(track.targetId)),
      );
      commitData({
        ...data,
        cards: data.cards.map((entry) => (entry.id === card.id ? nextCard : entry)),
        tracks: [...data.tracks.filter((track) => !oldIds.has(track.id)), ...tracks],
      });
    },
    [card, commitData, data],
  );

  const patchCard = (patch: Partial<BuilderCard>) => {
    if (!card) return;
    commitCard(updateCardModel(card, patch), selectedTracks);
  };

  const patchBlock = (patch: Partial<CardBlock>) => {
    if (!card || !selectedBlock) return;
    commitCard(updateBlockModel(card, selectedBlock.id, patch), selectedTracks);
  };

  const addCard = () => {
    const next = defaultCard(aspect);
    commitData({ ...data, cards: [...data.cards, next] });
    setSelectedCardId(next.id);
    setSelectedBlockId(next.blocks[0]?.id ?? '');
    if (selectedScene) onChangeScene({ ...selectedScene, cardBuilderId: next.id });
    onNotify('کارت تازه ساخته شد و به صحنهٔ فعلی وصل شد.');
  };

  const duplicateCard = () => {
    if (!card) return;
    const copy = clone(card);
    copy.id = cardId('card');
    copy.name = `${card.name} · نسخه`;
    copy.templateId = undefined;
    const blockIds = new Map<string, string>();
    copy.blocks = copy.blocks.map((block) => {
      const id = cardId('block');
      blockIds.set(block.id, id);
      block.id = id;
      return block;
    });
    const tracks = selectedTracks.map((track) => ({
      ...clone(track),
      id: cardId('track'),
      targetId: track.target === 'card' ? copy.id : blockIds.get(track.targetId) ?? track.targetId,
    }));
    commitData({ ...data, cards: [...data.cards, copy], tracks: [...data.tracks, ...tracks] });
    setSelectedCardId(copy.id);
    setSelectedBlockId(copy.blocks[0]?.id ?? '');
  };

  const removeSelectedCard = () => {
    if (!card) return;
    onChangeProject({
      cardBuilder: removeCard(data, card.id),
      scenes: project.scenes.map((scene) =>
        scene.cardBuilderId === card.id ? { ...scene, cardBuilderId: undefined } : scene,
      ),
    });
    onNotify('کارت، ترک‌هایش و اتصال صحنه‌ها حذف شد.');
  };

  const applyAspect = (next: CardAspect) => {
    if (!card) return;
    setAspect(next);
    commitCard(adaptCardToAspect(card, next), selectedTracks);
  };

  const addTrack = (property: CardMotionProperty = 'rect', target?: 'card' | 'block') => {
    if (!card) return;
    const targetKind = target ?? motionTarget;
    if (targetKind === 'block' && !selectedBlock) {
      onNotify('برای ترکِ بلوکی ابتدا یک بلوک را انتخاب کنید.');
      return;
    }
    const track = newTrack(card, targetKind === 'block' ? selectedBlock ?? undefined : undefined, property);
    commitCard(card, [...selectedTracks, track]);
    setSelectedTrackId(track.id);
    setSection('motion');
  };

  const patchTrack = (patch: Partial<CardMotionTrack>) => {
    if (!card || !selectedTrack) return;
    const tracks = selectedTracks.map((track) =>
      track.id === selectedTrack.id ? normalizeTrack({ ...track, ...patch, id: track.id }, selectedTracks.indexOf(track)) : track,
    );
    commitCard(card, tracks);
  };

  const changeTrackProperty = (property: CardMotionProperty) => {
    if (!card || !selectedTrack) return;
    const block = selectedTrack.target === 'block' ? card.blocks.find((entry) => entry.id === selectedTrack.targetId) : undefined;
    const replacement = newTrack(card, block, property);
    const next = normalizeTrack({
      ...replacement,
      id: selectedTrack.id,
      start: selectedTrack.start,
      duration: selectedTrack.duration,
      easing: selectedTrack.easing,
    });
    commitCard(card, selectedTracks.map((track) => (track.id === selectedTrack.id ? next : track)));
  };

  const patchKey = (keyId: string, patch: Partial<CardMotionKeyframe>) => {
    if (!selectedTrack) return;
    patchTrack({
      keys: selectedTrack.keys.map((key) => (key.id === keyId ? { ...key, ...patch } : key)),
    });
  };

  const addKey = () => {
    if (!selectedTrack) return;
    const value = selectedTrack.keys[0]?.value ?? normalizeMotionValue(selectedTrack.property, 0);
    patchTrack({
      keys: [
        ...selectedTrack.keys,
        { id: cardId('key'), at: 0.5, value: clone(value) },
      ].sort((a, b) => a.at - b.at),
    });
  };

  const saveTemplate = () => {
    if (!card) return;
    const template = makeTemplate(card, selectedTracks, card.name, data.customAspect);
    onChangeProject({ cardTemplates: [...(project.cardTemplates ?? []), template] });
    onNotify(`قالب «${template.name}» ذخیره شد.`);
  };

  const applyTemplate = (template: CardTemplate) => {
    // نسبتِ custom حتی اگر فایل قدیمی ابعاد را نداشته باشد هم باید حفظ شود;
    // instantiateTemplate برای آن ابعاد پیش‌فرض معتبر می‌سازد.
    const targetAspect = template.card.open.frame.aspect === 'custom' ? 'custom' : aspect;
    const instance = instantiateTemplate(template, targetAspect);
    commitData({
      ...data,
      customAspect: instance.customAspect ?? data.customAspect,
      cards: [...data.cards, instance.card],
      tracks: [...data.tracks, ...instance.tracks],
    });
    setAspect(targetAspect);
    setSelectedCardId(instance.card.id);
    setSelectedBlockId(instance.card.blocks[0]?.id ?? '');
    onNotify(`قالب «${template.name}» به کارت editable تبدیل شد.`);
  };

  const useFxKit = (kitId: string) => {
    if (!card) return;
    const kit = fxKits.find((entry) => entry.id === kitId);
    if (!kit) return;
    if (motionTarget === 'block' && !selectedBlock) {
      onNotify('برای کیتِ بلوکی ابتدا یک بلوک را انتخاب کنید.');
      return;
    }
    const tracks = tracksFromFxKit(kit, card, motionTarget === 'block' ? selectedBlock ?? undefined : undefined);
    commitCard(card, [...selectedTracks, ...tracks]);
    setSection('motion');
    onNotify(`کیت «${kit.name}» به ترک‌های editable تبدیل شد.`);
  };

  const useCardRecipe = (recipeId: CardRecipeId) => {
    if (!card) return;
    const definition = CARD_RECIPES.find((entry) => entry.id === recipeId);
    if (!definition) return;
    const targetBlock = motionTarget === 'block' ? selectedBlock : undefined;
    if (motionTarget === 'block' && !targetBlock) {
      onNotify('برای recipeِ بلوکی ابتدا یک بلوک را انتخاب کنید.');
      return;
    }
    const nextCard = motionTarget === 'card'
      ? updateCardModel(card, { initial: definition.initial })
      : card;
    const tracks = tracksForCardRecipe(recipeId, nextCard, targetBlock);
    commitCard(nextCard, [...selectedTracks, ...tracks]);
    setSelectedTrackId(tracks[0]?.id ?? '');
    setSection('motion');
    onNotify(`recipe «${definition.name}» به ترک‌های editable تبدیل شد.`);
  };

  const useMotionExample = (example: (typeof MOTION_EXAMPLES)[number]) => {
    if (!card) return;
    const nextAspect = exampleRecipe(example.shape);
    const recipeId = recipeForMotionExample(example);
    const definition = CARD_RECIPES.find((entry) => entry.id === recipeId) ?? CARD_RECIPES[0];
    const nextCard = updateCardModel(adaptCardToAspect(card, nextAspect), {
      initial: definition.initial,
    });
    const recipeTracks = tracksForCardRecipe(recipeId, nextCard);
    const nextData = {
      ...data,
      cards: data.cards.map((entry) => (entry.id === card.id ? nextCard : entry)),
      tracks: [...data.tracks, ...recipeTracks],
    };
    onChangeProject({
      cardBuilder: normalizeCardBuilder(nextData),
      motion: { ...normalizeMotion(project.motion), easing: example.easing },
    });
    setAspect(nextAspect);
    setSelectedTrackId(recipeTracks[0]?.id ?? '');
    setSection('motion');
    onNotify(`recipe «${definition.name}» از سبک «${example.name}» درج شد؛ ویدیو فقط مرجع بصری است.`);
  };

  const uploadImage = async (file: File | undefined) => {
    if (!file || !selectedBlock) return;
    const item = await fileToMedia(file);
    onChangeProject({ media: [...(project.media ?? []), item] });
    patchBlock({ mediaId: item.id });
    onNotify('تصویر به کتابخانهٔ پروژه اضافه شد؛ بلوک فقط mediaId دارد.');
  };

  const onImageLoad = useCallback(() => setRevision((value) => value + 1), []);
  const logicalFrame = cardFrameSize(aspect, data.customAspect);

  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    let previous = performance.now();
    const tick = (now: number) => {
      const delta = Math.min(0.1, (now - previous) / 1000);
      previous = now;
      setTime((current) => {
        const next = current + delta;
        if (next >= duration) {
          window.setTimeout(() => setPlaying(false), 0);
          return 0;
        }
        return next;
      });
      frame = window.requestAnimationFrame(tick);
    };
    frame = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frame);
  }, [playing, duration]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !card) return;
    canvas.width = logicalFrame.width;
    canvas.height = logicalFrame.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    renderCardFrame(ctx, card, selectedTracks, project.media ?? [], time, logicalFrame, {
      accent: project.accent,
      theme: project.theme,
      selectedBlockId: selectedBlock?.id ?? null,
      guides: section === 'design',
      onImageLoad,
    });
  }, [card, selectedTracks, project.media, project.accent, project.theme, time, logicalFrame.width, logicalFrame.height, selectedBlock?.id, section, revision, onImageLoad]);

  const currentState = card ? card[stateTab] : null;
  const patchState = (patch: Partial<typeof currentState>) => {
    if (!card || !currentState) return;
    const next = normalizeVisualState({ ...currentState, ...patch }, currentState);
    patchCard(stateTab === 'closed' ? { closed: next } : { open: next });
  };

  return (
    <div className="panel-section card-builder-panel">
      <div className="panel-title"><CubeIcon size={16} /> Card Builder <span className="version-pill" dir="ltr">v1</span></div>
      <p className="field-hint">کارت و بلوک‌های editable با JSON نسخه‌دار؛ تصاویر با mediaId و بدون کپیِ داده.</p>
      <div className="card-builder-actions">
        <button type="button" className="soft-btn" onClick={addCard}><PlusIcon size={14} /> کارت تازه</button>
        <button type="button" className="soft-btn" onClick={onExportJson}><DownloadIcon size={14} /> JSON</button>
        <button type="button" className="soft-btn" onClick={onImportJson}>بارگذاری پروژه</button>
      </div>

      {!card ? (
        <div className="card-builder-empty">
          <CubeIcon size={28} />
          <strong>هنوز کارتی ساخته نشده</strong>
          <span>یک کارت تازه بساز یا از کتابخانه قالب apply کن.</span>
        </div>
      ) : (
        <>
          <div className="card-builder-card-picker">
            <Select value={card.id} onChange={(event) => { setSelectedCardId(event.target.value); setSelectedBlockId(''); setSelectedTrackId(''); }} aria-label="کارت انتخابی">
              {data.cards.map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}
            </Select>
            <button type="button" className="icon-btn" title="تکرار کارت" aria-label="تکرار کارت" onClick={duplicateCard}><CopyIcon size={15} /></button>
            <button type="button" className="icon-btn icon-btn-danger" title="حذف کارت" aria-label="حذف کارت" onClick={removeSelectedCard}><TrashIcon size={15} /></button>
          </div>
          <div className="card-builder-aspect-row">
            <Select value={aspect} onChange={(event) => applyAspect(event.target.value as CardAspect)} aria-label="نسبت قاب کارت">
              {(Object.keys(ASPECT_LABELS) as CardAspect[]).map((entry) => <option key={entry} value={entry}>{ASPECT_LABELS[entry]}</option>)}
            </Select>
            <button type="button" className="soft-btn" onClick={() => onUseInScene(card.id)} disabled={!selectedScene}>استفاده در صحنه</button>
          </div>
          {aspect === 'custom' ? (
            <div className="card-builder-grid">
              <NumberControl label="عرض قاب" min={240} max={7680} value={data.customAspect?.width ?? 1200} onChange={(width) => commitData({ ...data, customAspect: { width, height: data.customAspect?.height ?? 900 } })} />
              <NumberControl label="ارتفاع قاب" min={240} max={7680} value={data.customAspect?.height ?? 900} onChange={(height) => commitData({ ...data, customAspect: { width: data.customAspect?.width ?? 1200, height } })} />
            </div>
          ) : null}

          <div className="card-preview-wrap">
            <canvas ref={canvasRef} className="card-builder-canvas" aria-label="پیش‌نمایش کارت" />
          </div>
          <div className="card-preview-controls">
            <button type="button" className="icon-btn" title={playing ? 'توقف' : 'پخش'} aria-label={playing ? 'توقف' : 'پخش'} onClick={() => setPlaying((value) => !value)}>
              {playing ? <PauseIcon size={15} /> : <PlayIcon size={15} />}
            </button>
            <input className="range" type="range" min={0} max={duration} step={0.05} value={Math.min(time, duration)} onChange={(event) => { setPlaying(false); setTime(Number(event.target.value)); }} aria-label="زمان پیش‌نمایش" />
            <span dir="ltr">{toFa(time.toFixed(2))} / {toFa(duration.toFixed(2))}</span>
          </div>

          <div className="card-builder-section-tabs">
            {([['design', 'طراحی'], ['motion', 'تایم‌لاین و موشن'], ['library', 'کتابخانه']] as const).map(([id, label]) => (
              <button key={id} type="button" className={section === id ? 'is-active' : ''} onClick={() => setSection(id)}>{label}</button>
            ))}
          </div>

          {section === 'design' ? (
            <>
              <Field label="نام کارت"><TextInput value={card.name} onChange={(event) => patchCard({ name: event.target.value })} /></Field>
              <Field label="وضعیت شروع پخش">
                <Segmented options={[{ value: 'closed', label: 'بسته' }, { value: 'open', label: 'باز' }]} value={card.initial} onChange={(initial) => patchCard({ initial })} />
              </Field>
              <Segmented options={[{ value: 'closed', label: 'ویرایش حالت بسته' }, { value: 'open', label: 'ویرایش حالت باز' }]} value={stateTab} onChange={setStateTab} />
              {currentState ? (
                <div className="card-state-editor">
                  <div className="card-builder-grid">
                    <NumberControl label="X (%)" percent value={currentState.frame.x} onChange={(x) => patchState({ frame: { ...currentState.frame, x } })} />
                    <NumberControl label="Y (%)" percent value={currentState.frame.y} onChange={(y) => patchState({ frame: { ...currentState.frame, y } })} />
                    <NumberControl label="عرض (%)" percent min={0.01} max={4} value={currentState.frame.width} onChange={(width) => patchState({ frame: { ...currentState.frame, width } })} />
                    <NumberControl label="ارتفاع (%)" percent min={0.01} max={4} value={currentState.frame.height} onChange={(height) => patchState({ frame: { ...currentState.frame, height } })} />
                  </div>
                  <ColorControl label="رنگ بدنه" value={currentState.color} onChange={(color) => patchState({ color })} />
                  <Slider label="شفافیت کارت" value={currentState.opacity} min={0} max={1} step={0.01} onChange={(opacity) => patchState({ opacity })} format={(value) => `${toFa(Math.round(value * 100))}٪`} />
                  <Slider label="شفافیت محتوا" value={currentState.contentOpacity} min={0} max={1} step={0.01} onChange={(contentOpacity) => patchState({ contentOpacity })} format={(value) => `${toFa(Math.round(value * 100))}٪`} />
                  <Slider label="گردی بدنه" value={currentState.radius} min={0} max={0.5} step={0.01} onChange={(radius) => patchState({ radius })} format={(value) => `${toFa(Math.round(value * 100))}٪`} />
                  <Field label="شکل بدنه"><ShapeSelect value={currentState.shape} onChange={(shape) => patchState({ shape })} /></Field>
                  <CardTransformEditor value={currentState.transform} onChange={(transform) => patchState({ transform })} />
                </div>
              ) : null}

              <div className="card-builder-subhead"><strong>بلوک‌ها</strong><span>{toFa(card.blocks.length)} بلوک · شناسه پایدار</span></div>
              <div className="card-block-add">
                {CARD_BLOCK_KINDS.map((kind) => <button key={kind} type="button" className="chip-btn" onClick={() => { if (!card) return; const next = addBlock(card, kind); commitCard(next, selectedTracks); setSelectedBlockId(next.blocks[next.blocks.length - 1].id); }}><PlusIcon size={12} />{blockLabel(kind)}</button>)}
              </div>
              <div className="card-block-list">
                {card.blocks.map((block, index) => (
                  <div key={block.id} className={`card-block-row${selectedBlock?.id === block.id ? ' is-active' : ''}`}>
                    <button type="button" className="card-block-select" onClick={() => setSelectedBlockId(block.id)}>
                      <span>{toFa(index + 1)} · {blockLabel(block.kind)}</span>
                      <small dir="ltr">{block.id}</small>
                    </button>
                    <button type="button" className="icon-btn" title="بلوک بالاتر" aria-label="بلوک بالاتر" disabled={index === 0} onClick={() => commitCard(moveBlock(card, block.id, -1), selectedTracks)}><UpIcon size={13} /></button>
                    <button type="button" className="icon-btn" title="بلوک پایین‌تر" aria-label="بلوک پایین‌تر" disabled={index === card.blocks.length - 1} onClick={() => commitCard(moveBlock(card, block.id, 1), selectedTracks)}><DownIcon size={13} /></button>
                    <button type="button" className="icon-btn" title="تکرار بلوک" aria-label="تکرار بلوک" onClick={() => { const next = duplicateBlock(card, block.id); commitCard(next, selectedTracks); setSelectedBlockId(next.blocks[index + 1]?.id ?? block.id); }}><CopyIcon size={13} /></button>
                    <button type="button" className="icon-btn icon-btn-danger" title="حذف بلوک" aria-label="حذف بلوک" onClick={() => { commitCard(deleteBlock(card, block.id), selectedTracks.filter((track) => track.targetId !== block.id)); setSelectedBlockId(''); }}><TrashIcon size={13} /></button>
                  </div>
                ))}
              </div>

              {selectedBlock ? (
                <div className="card-block-editor">
                  <div className="card-builder-subhead"><strong>ویرایش {blockLabel(selectedBlock.kind)}</strong><span dir="ltr">{selectedBlock.id}</span></div>
                  <Field label="نوع بلوک">
                    <Select value={selectedBlock.kind} onChange={(event) => patchBlock({ kind: event.target.value as CardBlockKind })}>
                      {CARD_BLOCK_KINDS.map((kind) => <option key={kind} value={kind}>{blockLabel(kind)}</option>)}
                    </Select>
                  </Field>
                  <div className="card-builder-grid">
                    <NumberControl label="X (%)" percent value={selectedBlock.rect.x} onChange={(x) => patchBlock({ rect: { ...selectedBlock.rect, x } })} />
                    <NumberControl label="Y (%)" percent value={selectedBlock.rect.y} onChange={(y) => patchBlock({ rect: { ...selectedBlock.rect, y } })} />
                    <NumberControl label="عرض (%)" percent min={0.01} max={4} value={selectedBlock.rect.width} onChange={(width) => patchBlock({ rect: { ...selectedBlock.rect, width } })} />
                    <NumberControl label="ارتفاع (%)" percent min={0.01} max={4} value={selectedBlock.rect.height} onChange={(height) => patchBlock({ rect: { ...selectedBlock.rect, height } })} />
                  </div>
                  {selectedBlock.kind === 'title' || selectedBlock.kind === 'text' ? (
                    <Field label="متن"><TextArea value={selectedBlock.text ?? ''} onChange={(event) => patchBlock({ text: event.target.value })} rows={3} /></Field>
                  ) : null}
                  {selectedBlock.kind === 'icon' ? (
                    <Field label="آیکون"><Select value={selectedBlock.icon ?? 'star'} onChange={(event) => patchBlock({ icon: event.target.value as CardBlock['icon'] })}>{CARD_GLYPHS.map((icon) => <option key={icon} value={icon}>{icon}</option>)}</Select></Field>
                  ) : null}
                  {selectedBlock.kind === 'image' ? (
                    <>
                      <Field label="تصویر کتابخانه">
                        <Select value={selectedBlock.mediaId ?? ''} onChange={(event) => patchBlock({ mediaId: event.target.value || null })}>
                          <option value="">بدون تصویر</option>
                          {(project.media ?? []).filter((item) => item.kind !== 'video').map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                        </Select>
                      </Field>
                      <button type="button" className="soft-btn" onClick={() => fileRef.current?.click()}>افزودن تصویر جدید</button>
                      <input ref={fileRef} type="file" accept="image/*" hidden onChange={(event) => { void uploadImage(event.target.files?.[0]); event.target.value = ''; }} />
                    </>
                  ) : null}
                  {selectedBlock.kind === 'shape' || selectedBlock.kind === 'image' ? <Field label="شکل / ماسک"><ShapeSelect value={selectedBlock.shape} onChange={(shape) => patchBlock({ shape })} /></Field> : null}
                  <ColorControl label="رنگ بلوک" value={selectedBlock.color} onChange={(color) => patchBlock({ color })} />
                  <Slider label="شفافیت بلوک" value={selectedBlock.opacity} min={0} max={1} step={0.01} onChange={(opacity) => patchBlock({ opacity })} format={(value) => `${toFa(Math.round(value * 100))}٪`} />
                  <Slider label="گردی بلوک" value={selectedBlock.radius} min={0} max={0.5} step={0.01} onChange={(radius) => patchBlock({ radius })} format={(value) => `${toFa(Math.round(value * 100))}٪`} />
                  {selectedBlock.kind === 'title' || selectedBlock.kind === 'text' ? (
                    <div className="card-builder-grid">
                      <NumberControl label="اندازه قلم (%)" percent min={0.015} max={1} step={0.005} value={selectedBlock.fontSize ?? 0.065} onChange={(fontSize) => patchBlock({ fontSize })} />
                      <NumberControl label="وزن قلم" min={100} max={900} step={100} value={selectedBlock.weight ?? 500} onChange={(weight) => patchBlock({ weight })} />
                    </div>
                  ) : null}
                  <CardTransformEditor compact value={selectedBlock.transform} onChange={(transform) => patchBlock({ transform })} />
                  <button type="button" className="soft-btn" onClick={() => addTrack('transform', 'block')}>ساخت ترک چرخش برای این بلوک</button>
                </div>
              ) : null}
            </>
          ) : null}

          {section === 'motion' ? (
            <div className="card-motion-editor">
              <div className="card-builder-subhead"><strong>ترک‌های موشن</strong><button type="button" className="soft-btn" onClick={() => addTrack()}><PlusIcon size={13} /> ترک تازه</button></div>
              <Field label="هدف recipe و ترک تازه">
                <Segmented options={[{ value: 'card', label: 'کل کارت' }, { value: 'block', label: 'بلوک انتخابی' }]} value={motionTarget} onChange={setMotionTarget} />
              </Field>
              <p className="field-hint">start/duration relative به آغاز صحنه؛ easing صریح و keyframeهای editable. برای چرخش کارت یا هر بلوک از property «چرخش سه‌بعدی» استفاده کن.</p>
              <div className="card-motion-picker">
                <Select value={selectedTrack?.id ?? ''} onChange={(event) => setSelectedTrackId(event.target.value)} aria-label="ترک انتخابی">
                  {selectedTracks.length ? selectedTracks.map((track) => <option key={track.id} value={track.id}>{track.id} · {PROPERTY_LABELS[track.property]}</option>) : <option value="">ترکی وجود ندارد</option>}
                </Select>
                <button type="button" className="icon-btn icon-btn-danger" title="حذف ترک" aria-label="حذف ترک" disabled={!selectedTrack} onClick={() => { if (!selectedTrack) return; commitCard(card, selectedTracks.filter((track) => track.id !== selectedTrack.id)); setSelectedTrackId(''); }}><TrashIcon size={14} /></button>
              </div>
              {selectedTrack ? (
                <div className="card-track-editor">
                  <div className="card-builder-grid">
                    <Field label="هدف">
                      <Select value={`${selectedTrack.target}:${selectedTrack.targetId}`} onChange={(event) => { const value = event.target.value; const separator = value.indexOf(':'); const target = value.slice(0, separator); const targetId = value.slice(separator + 1); patchTrack({ target: target as 'card' | 'block', targetId }); }}>
                        <option value={`card:${card.id}`}>کارت · {card.name}</option>
                        {card.blocks.map((block) => <option key={block.id} value={`block:${block.id}`}>بلوک · {blockLabel(block.kind)} · {block.id}</option>)}
                      </Select>
                    </Field>
                    <Field label="خاصیت">
                      <Select value={selectedTrack.property} onChange={(event) => changeTrackProperty(event.target.value as CardMotionProperty)}>
                        {CARD_MOTION_PROPERTIES.map((property) => <option key={property} value={property}>{PROPERTY_LABELS[property]}</option>)}
                      </Select>
                    </Field>
                    <NumberControl label="شروع (ثانیه)" min={0} max={3600} step={0.05} value={selectedTrack.start} onChange={(start) => patchTrack({ start })} />
                    <NumberControl label="مدت (ثانیه)" min={0.01} max={3600} step={0.05} value={selectedTrack.duration} onChange={(durationValue) => patchTrack({ duration: durationValue })} />
                  </div>
                  <Field label="Easing"><Select value={selectedTrack.easing} onChange={(event) => patchTrack({ easing: event.target.value as CardMotionEasing })}>{CARD_MOTION_EASINGS.map((easing) => <option key={easing} value={easing}>{EASING_LABELS[easing]}</option>)}</Select></Field>
                  <div className="card-keyframes-head"><strong>Keyframes</strong><button type="button" className="soft-btn" onClick={addKey}><PlusIcon size={12} /> keyframe</button></div>
                  {selectedTrack.keys.map((key, index) => (
                    <div className="card-keyframe" key={key.id}>
                      <div className="card-keyframe-head"><span dir="ltr">{key.id}</span><button type="button" className="icon-btn icon-btn-danger" title="حذف keyframe" aria-label="حذف keyframe" disabled={selectedTrack.keys.length <= 1} onClick={() => patchTrack({ keys: selectedTrack.keys.filter((entry) => entry.id !== key.id) })}><TrashIcon size={12} /></button></div>
                      <Slider label="مکان روی بازه" value={key.at} min={0} max={1} step={0.01} onChange={(at) => patchKey(key.id, { at })} format={(value) => `${toFa(Math.round(value * 100))}٪`} />
                      <MotionValueEditor property={selectedTrack.property} value={key.value} onChange={(value) => patchKey(key.id, { value })} />
                      <Field label="Easing پس از این keyframe"><Select value={key.easing ?? ''} onChange={(event) => patchKey(key.id, { easing: event.target.value ? event.target.value as CardMotionEasing : undefined })}><option value="">همان ترک</option>{CARD_MOTION_EASINGS.map((easing) => <option key={easing} value={easing}>{EASING_LABELS[easing]}</option>)}</Select></Field>
                      {index === 0 ? <span className="field-hint">قبل از start مقدار نخست نگه داشته می‌شود.</span> : null}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="card-builder-empty"><span>برای ساخت اولین ترک، «ترک تازه» را بزن یا یکی از کیت‌های زیر را درج کن.</span></div>
              )}

              <div className="card-motion-timeline" aria-label="تایم‌لاین ترک‌ها" style={{ height: `${Math.max(70, selectedTracks.length * 30 + 24)}px` }}>
                <div className="card-motion-timeline-head"><span>۰s</span><span>{toFa(duration.toFixed(1))}s</span></div>
                {selectedTracks.map((track, index) => (
                  <button key={track.id} type="button" className={`card-motion-bar${selectedTrack?.id === track.id ? ' is-active' : ''}`} style={{ insetInlineStart: `${(track.start / duration) * 100}%`, width: `${Math.max(2, (track.duration / duration) * 100)}%`, top: `${24 + index * 30}px` }} onClick={() => { setSelectedTrackId(track.id); setTime(Math.min(duration, track.start + track.duration / 2)); }} title={track.id}>
                    {PROPERTY_LABELS[track.property]}
                  </button>
                ))}
                <span className="card-motion-playhead" style={{ insetInlineStart: `${(Math.min(time, duration) / duration) * 100}%` }} />
              </div>

              <div className="card-builder-subhead"><strong>درج recipe از کیت FX موجود</strong></div>
              <div className="card-recipe-list">
                {fxKits.map((kit) => <button key={kit.id} type="button" className="card-recipe" onClick={() => useFxKit(kit.id)}><strong>{kit.name}</strong><span>{kit.note}</span><small>تبدیل به ترک editable</small></button>)}
              </div>
              <div className="card-builder-subhead"><strong>recipeهای آماده برای موشن‌های متنوع</strong></div>
              <p className="field-hint">این recipeها نقطهٔ شروع editable هستند؛ ویدیو یا mp4 به کد تبدیل نمی‌شوند.</p>
              <div className="card-recipe-list">
                {CARD_RECIPES.map((recipe) => <button key={recipe.id} type="button" className="card-recipe" onClick={() => useCardRecipe(recipe.id)}><strong>{recipe.name}</strong><span>{recipe.note}</span><small>درج ترک‌های editable · شروع: {recipe.initial === 'closed' ? 'بسته' : 'باز'}</small></button>)}
              </div>
            </div>
          ) : null}

          {section === 'library' ? (
            <div className="card-library">
              <div className="card-builder-subhead"><strong>قالب‌های ذخیره‌شده</strong><button type="button" className="soft-btn" onClick={saveTemplate}>ذخیرهٔ کارت فعلی</button></div>
              <p className="field-hint">قالب شامل کارت، بلوک‌ها و recipeهای موشن است؛ apply کردن یک نسخهٔ تازه با شناسهٔ جدید می‌سازد.</p>
              <div className="card-template-list">
                {(project.cardTemplates ?? []).length ? (project.cardTemplates ?? []).map((template) => (
                  <div className="card-template-row" key={template.id}>
                    <div><strong>{template.name}</strong><span>{toFa(template.card.blocks.length)} بلوک · {toFa(template.tracks.length)} ترک</span></div>
                    <button type="button" className="soft-btn" onClick={() => applyTemplate(template)}>apply</button>
                    <button type="button" className="icon-btn icon-btn-danger" title="حذف قالب" aria-label="حذف قالب" onClick={() => onChangeProject({ cardTemplates: (project.cardTemplates ?? []).filter((entry) => entry.id !== template.id) })}><TrashIcon size={13} /></button>
                  </div>
                )) : <span className="field-hint">هنوز قالبی ذخیره نشده.</span>}
              </div>
              <div className="card-builder-subhead"><strong>کتابخانهٔ موشن</strong><span>فقط سبک و نسبت</span></div>
              <p className="field-hint">ویدیوها مرجع بصری می‌مانند؛ هیچ mp4-to-code خودکار انجام نمی‌شود. «درج recipe» aspect، easing و یک recipe editable پیشنهادشده را می‌آورد.</p>
              <div className="card-motion-example-list">
                {MOTION_EXAMPLES.slice(0, 12).map((example) => (
                  <div className="card-motion-example" key={example.id}>
                    <div><strong>{example.name}</strong><span>{ASPECT_LABELS[exampleRecipe(example.shape)]} · {example.look}</span>{example.video ? <small dir="ltr">reference: {example.video}</small> : null}</div>
                    <button type="button" className="soft-btn" onClick={() => useMotionExample(example)}>درج recipe</button>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
