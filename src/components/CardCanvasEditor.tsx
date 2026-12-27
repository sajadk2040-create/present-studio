import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import type {
  BuilderCard,
  CardAspect,
  CardBlock,
  CardBlockKind,
  CardBuilderData,
  CardChartKind,
  CardMotionEasing,
  CardMotionProperty,
  CardMotionTrack,
  CardMotionValue,
  CardRect,
  CardReusableItem,
  CardTableData,
  CardShapeKind,
  CardShapeValue,
  CardTemplate,
  CardTransform3D,
  Project,
  Scene,
  TableData,
} from '../types';
import {
  CARD_BLOCK_KINDS,
  CARD_GLYPHS,
  CARD_MOTION_EASINGS,
  CARD_MOTION_PROPERTIES,
  CARD_SHAPE_KINDS,
  addBlock,
  adaptCardToAspect,
  aliasReusableItem,
  blockLabel,
  cardId,
  cardThemePalette,
  clamp,
  clone,
  createReusableItem as makeReusableItem,
  defaultCard,
  defaultBlock,
  deleteBlock,
  detachReusableItemAlias,
  duplicateBlock,
  effectiveCardBlockOpacity,
  effectiveCardContentOpacity,
  insertReusableItem as insertReusableItemModel,
  instantiateTemplate,
  linkBlockToReusableItem,
  moveBlock,
  motionKeyPosition,
  motionKeyPositionInPass,
  motionKeyTime,
  motionPassCount,
  motionTrackDuration,
  motionTrackEnd,
  resizeMotionTrack,
  newProgressValueTrack,
  newTrack,
  normalizeCardBuilder,
  normalizeMotionValue,
  normalizeRect,
  normalizeShapeValue,
  normalizeTrack,
  normalizeTransform,
  removeCard,
  removeReusableItem as removeReusableItemModel,
  resetBlockOverrides as resetBlockOverridesModel,
  resolveCardBlock,
  reusableAliasCreatesCycle,
  reusableItemProblems,
  saveTemplate as makeTemplate,
  sampleCard,
  sampleMotion,
  tracksForCard,
  updateBlock as updateBlockModel,
  updateCard as updateCardModel,
  updateReusableItem,
  type SampledCard,
} from '../lib/cardMotion';
import {
  CARD_CORNER_HANDLES,
  alignSampledCardBlocks,
  applyDirectValue,
  applyElementDirectEdit,
  cardHandlePoint as handlePoint,
  cardTargetQuad,
  cornerHandlePoint,
  cornerRadiusAt,
  cornerRadiusFromDrag,
  directPropertyFor,
  distributeSampledCardBlocks,
  handlesForSelection,
  pickCardTarget,
  pickCardSubpartTarget,
  progressValueAtRatio,
  quadBounds,
  resizeCardRect,
  rotateCardTransform,
  rotateHandlePoint,
  subpartTargetQuad,
  valueAtTarget,
  withCornerRadius,
  type CardBlockDelta,
  type CardCornerHandle,
  type CardDirectMode,
  type CardEditTarget,
  type CardHandle,
  type CardQuadPoint,
} from '../lib/cardDirect';
import { cardFrameSize, renderCardFrame } from '../lib/cardRenderer';
import { createDirectEditController, type DirectEditCommand } from '../lib/directEdit';
import {
  normalizeChartData,
  normalizeProgressData,
  normalizeTableData,
  subpartIds,
  tableCellSubpartId,
  tableLayout,
  tableRowSubpartId,
} from '../lib/cardData';
import { CanvasTableEditor } from './CanvasTableEditor';
import { CanvasContextMenu, CanvasElementPicker, CanvasPopover, CanvasToolRail } from './CanvasUi';
import { CardBlockPreview } from './CardBlockPreview';
import { withCollectionTransitions } from '../lib/elementMotion';
import { elementPackageForBlock } from '../lib/elementPackages';
import { elementRecipeTracks } from '../lib/elementRecipes';
import { LOOP_RECIPES, tracksForLoopRecipe, type LoopRecipeId } from '../lib/loopRecipes';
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
import { remapTextRanges } from '../lib/cardText';
import { toFa } from '../lib/timeline';
import { Field, Segmented, Select, Slider, TextInput } from './primitives';
import { CardTransformEditor } from './CardTransformEditor';
import { SceneDirectorPanel } from './SceneDirectorPanel';
import { CardDataFields } from './CardDataFields';
import {
  ChartIcon,
  CopyIcon,
  CubeIcon,
  DownloadIcon,
  DownIcon,
  ImageIcon,
  PauseIcon,
  PlayIcon,
  PlusIcon,
  RedoIcon,
  UndoIcon,
  TableIcon,
  TargetIcon,
  TrashIcon,
  TypeIcon,
  UpIcon,
} from './icons';

const EMPTY_DATA: CardBuilderData = { version: 1, cards: [], tracks: [] };

const PROPERTY_LABELS: Record<CardMotionProperty, string> = {
  rect: 'جای و اندازه',
  position: 'جابه‌جایی',
  color: 'رنگ',
  opacity: 'شفافیت',
  contentOpacity: 'شفافیت محتوا',
  feather: 'نرم‌کردن لبه (feather)',
  radius: 'گردی یکنواخت',
  shape: 'شکل / گوشه‌ها',
  transform: 'چرخش سه‌بعدی',
  scale: 'مقیاس',
  z: 'عمق',
  progress: 'پیشرفت نمایش',
};

const CARD_ALIGN_MODES = [
  ['right', 'راست'],
  ['centerX', 'وسط'],
  ['left', 'چپ'],
  ['top', 'بالا'],
  ['centerY', 'میانه'],
  ['bottom', 'پایین'],
] as const;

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

const CHART_PICKER_LABELS: Record<CardChartKind, string> = {
  bar: 'نمودار میله‌ای',
  line: 'نمودار خطی',
  pie: 'نمودار پای',
  donut: 'دونات',
};

function chartBlockWithKind(block: CardBlock, kind: CardChartKind): CardBlock {
  const chart = normalizeChartData(block.chart);
  return {
    ...block,
    chart: {
      ...chart,
      kind,
      ...(kind === 'donut' ? { holeRatio: chart.holeRatio ?? 0.55 } : {}),
    },
  };
}

function NumberControl({
  label,
  value,
  onChange,
  min = -100,
  max = 100,
  step = 1,
  percent = false,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  percent?: boolean;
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
    </Field>
  );
}

function ColorControl({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <Field label={label}>
      <div className="card-color-control">
        <input
          type="color"
          value={/^#[0-9a-f]{6}$/i.test(value) ? value : '#ffffff'}
          onChange={(event) => onChange(event.target.value)}
          aria-label={label}
        />
        <TextInput value={value} onChange={(event) => onChange(event.target.value)} dir="ltr" />
      </div>
    </Field>
  );
}

function ShapeSelect({
  value,
  onChange,
  label = 'شکل',
}: {
  value: CardShapeValue;
  onChange: (value: CardShapeValue) => void;
  label?: string;
}) {
  const kind = value.kind === 'crossfade' ? value.to.kind : value.kind;
  return (
    <Select
      value={kind}
      onChange={(event) => onChange(normalizeShapeValue({ kind: event.target.value as CardShapeKind }))}
      aria-label={label}
    >
      {CARD_SHAPE_KINDS.map((shape) => (
        <option key={shape} value={shape}>
          {shape === 'rect' ? 'مستطیل' : shape === 'ellipse' ? 'بیضی / دایره' : shape === 'line' ? 'خط' : shape === 'triangle' ? 'مثلث' : 'چندضلعی'}
        </option>
      ))}
    </Select>
  );
}

function MotionValueEditor({
  property,
  value,
  onChange,
  progressData,
}: {
  property: CardMotionProperty;
  value: CardMotionValue;
  onChange: (value: CardMotionValue) => void;
  progressData?: CardBlock['progress'];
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
  if (property === 'transform') return <CardTransformEditor compact value={normalizeTransform(value)} onChange={onChange} />;
  if (property === 'shape') return <ShapeSelect value={normalizeShapeValue(value)} onChange={onChange} />;
  if (property === 'color') return <ColorControl label="رنگ keyframe" value={typeof value === 'string' ? value : '#ffffff'} onChange={onChange} />;
  const numeric = typeof value === 'number' ? value : 0;
  const isOpacity = property === 'opacity' || property === 'contentOpacity';
  const isProgress = property === 'progress';
  const isFeather = property === 'feather';
  const dataProgress = isProgress ? progressData : undefined;
  return (
    <Slider
      label={PROPERTY_LABELS[property]}
      value={numeric}
      min={dataProgress ? dataProgress.min : property === 'scale' ? 0.05 : property === 'z' ? -20 : 0}
      max={dataProgress ? dataProgress.max : property === 'scale' ? 8 : property === 'z' ? 20 : isFeather ? 0.25 : isOpacity || isProgress ? 1 : 0.5}
      step={dataProgress?.step || (isFeather ? 0.005 : property === 'scale' || property === 'z' ? 0.05 : 0.01)}
      onChange={onChange}
      format={(next) => dataProgress
        ? `${next}${dataProgress.unit ?? ''}`
        : isOpacity || isProgress || isFeather ? `${toFa(Math.round(next * 100))}٪` : next.toFixed(2)}
    />
  );
}

interface CanvasDrag {
  mode: CardDirectMode;
  target: CardEditTarget;
  /** در move گروهی، همهٔ بلوک‌های انتخابی با همان delta جابه‌جا می‌شوند. */
  targets: CardEditTarget[];
  /** keyframe پایدار هر هدف برای اینکه چند pointermove یک key تازه نسازد. */
  keyIds: Record<string, string>;
  handle?: CardHandle;
  start: CardQuadPoint;
  startClient: CardQuadPoint;
  card: BuilderCard;
  tracks: CardMotionTrack[];
  sampled: SampledCard;
  property: CardMotionProperty;
  state: 'closed' | 'open';
  quad: CardQuadPoint[];
  keyId?: string;
  moved: boolean;
}

interface ProgressDrag {
  blockId: string;
  card: BuilderCard;
  tracks: CardMotionTrack[];
  sampled: SampledCard;
  startClient: CardQuadPoint;
  moved: boolean;
}

interface TimelineDrag {
  track: CardMotionTrack;
  card: BuilderCard;
  tracks: CardMotionTrack[];
  mode: 'move' | 'start' | 'end' | 'key';
  keyId?: string;
  startX: number;
  width: number;
  duration: number;
  /** Zero-based pass for a repeated keyframe marker. */
  pass?: number;
  moved: boolean;
}

function isRect(value: CardMotionValue | null): value is CardRect {
  return typeof value === 'object' && value !== null && 'width' in value && 'height' in value;
}

function isShape(value: CardMotionValue | null): value is CardShapeValue {
  return typeof value === 'object' && value !== null && 'kind' in value;
}

function isTransform(value: CardMotionValue | null): value is CardTransform3D {
  return typeof value === 'object' && value !== null && 'perspective' in value && 'pivot' in value;
}

function targetFromTrack(track: CardMotionTrack, card: BuilderCard): CardEditTarget {
  return track.target === 'block' || track.target === 'subpart'
    ? { kind: 'block', id: track.targetId }
    : { kind: 'card', id: track.targetId || card.id };
}

function resolveEditorCard(card: BuilderCard, items: readonly CardReusableItem[]): BuilderCard {
  return {
    ...card,
    blocks: card.blocks.map((block) => resolveCardBlock(block, items)),
  };
}

export interface CardBuilderPanelProps {
  project: Project;
  selectedScene: Scene | null;
  onChangeProject: (patch: Partial<Project>) => void;
  onChangeScene: (scene: Scene) => void;
  onUseInScene: (cardId: string) => void;
  onExportJson: () => void;
  onImportJson: () => void;
  onNotify: (message: string) => void;
  onClose?: () => void;
  /** Scene-local playhead for scene-instance collection edits. */
  sceneTime?: number;
  /** Project history transactions shared with the scene canvas. */
  onBeginHistory?: () => void;
  onEndHistory?: () => void;
  canUndo?: boolean;
  canRedo?: boolean;
  onUndo?: () => void;
  onRedo?: () => void;
}

/**
 * Canvas-first Card Builder. انتخاب، جابه‌جایی، تغییرِ اندازه، چرخش و متن
 * روی خودِ بوم انجام می‌شود؛ تایم‌لاین هم با ماوس ترک و keyframe را جابه‌جا می‌کند.
 * هیچ تبدیلِ خودکارِ mp4 به کد در این مسیر وجود ندارد.
 */
export function CardBuilderPanel({
  project,
  selectedScene,
  onChangeProject,
  onChangeScene,
  onUseInScene,
  onExportJson,
  onImportJson,
  onNotify,
  onClose,
  sceneTime = 0,
  onBeginHistory,
  onEndHistory,
  canUndo = false,
  canRedo = false,
  onUndo,
  onRedo,
}: CardBuilderPanelProps) {
  const data = project.cardBuilder ?? EMPTY_DATA;
  const palette = useMemo(
    () => cardThemePalette(project.theme, project.accent),
    [project.theme, project.accent],
  );
  const blockPreviewBlocks = useMemo(
    () => Object.fromEntries(
      CARD_BLOCK_KINDS.map((kind) => [kind, defaultBlock(kind, 0, palette)]),
    ) as Record<CardBlockKind, CardBlock>,
    [palette],
  );
  const [selectedCardId, setSelectedCardId] = useState(() => data.cards[0]?.id ?? '');
  const [selectedTarget, setSelectedTargetState] = useState<CardEditTarget>(() => ({
    kind: 'card',
    id: data.cards[0]?.id ?? '',
  }));
  const [selectedTargets, setSelectedTargets] = useState<CardEditTarget[]>(() => [{
    kind: 'card',
    id: data.cards[0]?.id ?? '',
  }]);
  /**
   * چندانتخابیِ Card Canvas فقط روی block است. Shift+click یک بلوک را به
   * انتخاب اضافه/از آن کم می‌کند؛ انتخابِ کارت یا یک کلیک ساده همیشه انتخاب را
   * به همان هدف برمی‌گرداند. اگر آخرین بلوک با Shift برداشته شود، انتخابِ کارت
   * می‌ماند تا هیچ stateای با target ناموجود نماند.
   */
  const selectTarget = useCallback((target: CardEditTarget, additive = false) => {
    if (!additive || target.kind !== 'block') {
      setSelectedTargets([target]);
      setSelectedTargetState(target);
      return;
    }
    const blocks = selectedTargets.filter((entry) => entry.kind === 'block');
    const exists = blocks.some((entry) => entry.id === target.id);
    const next = exists
      ? blocks.filter((entry) => entry.id !== target.id)
      : [...blocks, target];
    if (!next.length) {
      const cardTarget = { kind: 'card' as const, id: selectedCardId };
      setSelectedTargets([cardTarget]);
      setSelectedTargetState(cardTarget);
      return;
    }
    setSelectedTargets(next);
    setSelectedTargetState(next[next.length - 1]);
  }, [selectedTargets, selectedCardId]);
  const selectCanvasTarget = useCallback((target: CardEditTarget, additive = false) => {
    if (additive && target.kind === 'block') {
      selectTarget(target, true);
      return;
    }
    // A plain canvas click always collapses the selection to the clicked
    // target.  In particular, clicking an already-selected block must not
    // leave the previous multi-selection alive.
    selectTarget(target);
  }, [selectTarget]);
  const [selectedTrackId, setSelectedTrackId] = useState('');
  const [selectedKeyId, setSelectedKeyId] = useState('');
  const [subpartMotionId, setSubpartMotionId] = useState('');
  const [editState, setEditState] = useState<'closed' | 'open'>('open');
  const [aspect, setAspect] = useState<CardAspect>('wide');
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [revision, setRevision] = useState(0);
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [advancedHandles, setAdvancedHandles] = useState(false);
  const [cardMenu, setCardMenu] = useState<{ target: CardEditTarget; x: number; y: number } | null>(null);
  const [editingText, setEditingText] = useState<{ cardId: string; blockId: string; initial: string; value: string } | null>(null);
  const [editingTable, setEditingTable] = useState<{
    cardId: string;
    blockId: string;
    row: number;
    column: number;
    header: boolean;
  } | null>(null);
  const [textSelection, setTextSelection] = useState({ start: 0, end: 0 });
  const [userKits] = useState(() => readUserKits());
  const fxKits = useMemo(() => [...BUILTIN_FX_KITS, ...userKits], [userKits]);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const frameRef = useRef<HTMLDivElement | null>(null);
  const timelineRef = useRef<HTMLDivElement | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const pendingImageRef = useRef<{ cardId: string; blockId: string } | null>(null);
  const canvasDragRef = useRef<CanvasDrag | null>(null);
  const progressDragRef = useRef<ProgressDrag | null>(null);
  const suppressCanvasClickRef = useRef(false);
  const timelineDragRef = useRef<TimelineDrag | null>(null);
  const suppressTimelineClickRef = useRef(false);
  const [stageSize, setStageSize] = useState({ width: 960, height: 540 });

  useEffect(() => {
    if (!data.cards.some((entry) => entry.id === selectedCardId)) {
      const next = data.cards[0]?.id ?? '';
      setSelectedCardId(next);
      selectTarget({ kind: 'card', id: next });
    }
  }, [data.cards, selectedCardId]);

  const storedCard = data.cards.find((entry) => entry.id === selectedCardId) ?? data.cards[0] ?? null;
  const card = useMemo(
    () => storedCard ? resolveEditorCard(storedCard, data.reusableItems ?? []) : null,
    [storedCard, data.reusableItems],
  );
  // While playing, preview the actual playback initial state.  When paused,
  // the base-state segmented control inspects the state being edited.
  const previewState = playing && card ? card.initial : editState;

  useEffect(() => {
    if (!card) return;
    setAspect(card.open.frame.aspect);
    selectTarget({ kind: 'card', id: card.id });
    setSelectedTrackId('');
    setSelectedKeyId('');
    setEditingText(null);
    setEditingTable(null);
    // The design canvas starts in the fully readable open state.  Playback
    // still uses card.initial, including its intentional closed-state fade.
    setEditState('open');
  }, [card?.id]);

  useEffect(() => {
    if (card && selectedTarget.kind === 'block' && !card.blocks.some((block) => block.id === selectedTarget.id)) {
      selectTarget({ kind: 'card', id: card.id });
      setSelectedKeyId('');
    }
  }, [card, selectedTarget.kind, selectedTarget.id]);

  useEffect(() => {
    if (!cardMenu) return;
    const close = () => setCardMenu(null);
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close();
    };
    window.addEventListener('pointerdown', close);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointerdown', close);
      window.removeEventListener('keydown', onKey);
    };
  }, [cardMenu]);

  const selectedBlock = selectedTarget.kind === 'block'
    ? card?.blocks.find((block) => block.id === selectedTarget.id) ?? null
    : null;
  const selectedBlockTargets = useMemo(
    () => selectedTargets.filter(
      (target) => target.kind === 'block' && card?.blocks.some((block) => block.id === target.id),
    ),
    [selectedTargets, card],
  );
  const selectedElementPackage = selectedBlock ? elementPackageForBlock(selectedBlock) : undefined;
  const editingBlock = editingText && card?.id === editingText.cardId
    ? card.blocks.find((block) => block.id === editingText.blockId) ?? null
    : null;
  const editingTableBlock = editingTable && card?.id === editingTable.cardId
    ? card.blocks.find((block) => block.id === editingTable.blockId && block.kind === 'table') ?? null
    : null;
  const editingTableValue = useMemo(
    () => editingTableBlock?.kind === 'table' ? normalizeTableData(editingTableBlock.table) : null,
    [editingTableBlock],
  );
  const selectedTracks = useMemo(() => (card ? tracksForCard(data, card.id) : []), [data, card]);
  const selectedTrack = selectedTracks.find((track) => track.id === selectedTrackId) ?? null;
  const selectedKey = selectedTrack?.keys.find((key) => key.id === selectedKeyId) ?? null;
  const duration = Math.max(4, selectedScene?.duration ?? 6, ...selectedTracks.map(motionTrackEnd));
  const logicalFrame = useMemo(
    () => cardFrameSize(card?.open.frame.aspect ?? aspect, data.customAspect),
    [card?.open.frame.aspect, aspect, data.customAspect],
  );
  const sampled = useMemo(
    () => (card ? sampleCard(card, selectedTracks, Math.min(time, duration), {
      baseState: previewState,
      frame: logicalFrame,
    }) : null),
    [card, selectedTracks, time, duration, previewState, logicalFrame],
  );
  const targetQuad = sampled ? cardTargetQuad(sampled, selectedTarget, logicalFrame) : null;
  const selectedBlockQuads = useMemo(
    () => sampled
      ? selectedBlockTargets.flatMap((target) => {
          const quad = cardTargetQuad(sampled, target, logicalFrame);
          return quad?.length === 4 ? [{ target, quad }] : [];
        })
      : [],
    [sampled, selectedBlockTargets, logicalFrame],
  );
  const editingQuad = sampled && editingBlock
    ? cardTargetQuad(sampled, { kind: 'block', id: editingBlock.id }, logicalFrame)
    : null;
  const editingBounds = editingQuad ? quadBounds(editingQuad) : null;
  const editingTableQuad = sampled && editingTableBlock
    ? cardTargetQuad(sampled, { kind: 'block', id: editingTableBlock.id }, logicalFrame)
    : null;
  const editingTableBounds = editingTableQuad ? quadBounds(editingTableQuad) : null;

  useEffect(() => {
    if (time > duration) setTime(0);
  }, [duration, time]);

  useEffect(() => {
    const element = stageRef.current;
    if (!element) return;
    const measure = () => {
      const rect = element.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) setStageSize({ width: rect.width, height: rect.height });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const commitData = useCallback(
    (next: CardBuilderData) => onChangeProject({ cardBuilder: normalizeCardBuilder(next) }),
    [onChangeProject],
  );

  const commitCard = useCallback(
    (nextCard: BuilderCard, nextTracks?: CardMotionTrack[]) => {
      const oldTracks = tracksForCard(data, nextCard.id);
      const oldIds = new Set(oldTracks.map((track) => track.id));
      const blockIds = new Set(nextCard.blocks.map((block) => block.id));
      const tracks = (nextTracks ?? oldTracks).filter(
        (track) =>
          (track.target === 'card' && (!track.targetId || track.targetId === nextCard.id)) ||
          ((track.target === 'block' || track.target === 'subpart') && blockIds.has(track.targetId)),
      );
      commitData({
        ...data,
        cards: data.cards.map((entry) => (entry.id === nextCard.id ? nextCard : entry)),
        tracks: [...data.tracks.filter((track) => !oldIds.has(track.id)), ...tracks],
      });
    },
    [commitData, data],
  );

  const patchCard = (patch: Partial<BuilderCard>) => {
    if (!card) return;
    commitCard(updateCardModel(card, patch), selectedTracks);
  };

  const patchBlock = (patch: Partial<CardBlock>) => {
    if (!card || !selectedBlock) return;
    const nextCard = updateBlockModel(card, selectedBlock.id, patch);
    const nextBlock = nextCard.blocks.find((entry) => entry.id === selectedBlock.id);
    const transitioned = nextBlock ? withCollectionTransitions(selectedBlock, nextBlock, Math.min(time, duration)) : nextBlock;
    const finalCard = transitioned && transitioned !== nextBlock
      ? updateBlockModel(nextCard, selectedBlock.id, transitioned)
      : nextCard;
    commitCard(finalCard, selectedTracks);
  };

  /**
   * نوشتنِ deltaهای تراز/توزیع/نudge روی همان sampled rect. هر بلوک با
   * `applyDirectValue` در زمانِ فعلی نوشته می‌شود؛ بنابراین اگر track فعال
   * باشد همان keyframe/current value تغییر می‌کند و فقط base rect دست‌کاری
   * نمی‌شود. تمام deltaها در یک commitCard جمع می‌شوند.
   */
  const applyCardRectDeltas = (deltas: CardBlockDelta[]) => {
    if (!card || !sampled || !deltas.length) return;
    let nextCard = card;
    let nextTracks = selectedTracks;
    deltas.forEach((delta) => {
      const target: CardEditTarget = { kind: 'block', id: delta.id };
      const base = valueAtTarget(sampled, target, 'rect');
      if (!isRect(base)) return;
      const result = applyDirectValue({
        card: nextCard,
        tracks: nextTracks,
        target,
        property: 'rect',
        value: normalizeRect({
          ...base,
          x: base.x + delta.dx,
          y: base.y + delta.dy,
        }, base),
        state: previewState,
        time,
      });
      nextCard = result.card;
      nextTracks = result.tracks;
    });
    commitCard(nextCard, nextTracks);
  };

  const alignCardSelection = (mode: 'right' | 'left' | 'centerX' | 'top' | 'bottom' | 'centerY') => {
    if (!card || !sampled || selectedBlockTargets.length < 2) return;
    applyCardRectDeltas(alignSampledCardBlocks(
      sampled,
      selectedBlockTargets.map((target) => target.id),
      mode,
    ));
  };

  const distributeCardSelection = (axis: 'x' | 'y') => {
    if (!card || !sampled || selectedBlockTargets.length < 3) return;
    applyCardRectDeltas(distributeSampledCardBlocks(
      sampled,
      selectedBlockTargets.map((target) => target.id),
      axis,
    ));
  };

  const chooseCard = (id: string) => {
    const next = data.cards.find((entry) => entry.id === id);
    if (!next) return;
    setSelectedCardId(id);
    selectTarget({ kind: 'card', id });
    setSelectedTrackId('');
    setSelectedKeyId('');
    setAspect(next.open.frame.aspect);
    setEditState('open');
    setTime(0);
    setPlaying(false);
    onEndHistory?.();
    setEditingText(null);
    setEditingTable(null);
  };

  const openCardMenu = (target: CardEditTarget, x: number, y: number) => {
    selectTarget(target);
    setSelectedTrackId('');
    setSelectedKeyId('');
    setCardMenu({ target, x, y });
  };

  const railContextMenu = (event: React.MouseEvent<HTMLElement>, target: CardEditTarget) => {
    event.preventDefault();
    event.stopPropagation();
    openCardMenu(target, event.clientX, event.clientY);
  };

  const addCard = () => {
    const next = defaultCard(aspect, 'کارت تازه', palette);
    commitData({ ...data, cards: [...data.cards, next] });
    setSelectedCardId(next.id);
    selectTarget({ kind: 'card', id: next.id });
    setSelectedTrackId('');
    setSelectedKeyId('');
    setEditState('open');
    if (selectedScene?.cardInstances?.length) {
      const instance = {
        id: cardId('scene-instance'), cardId: next.id,
        rect: { x: 0.06 + (selectedScene.cardInstances.length % 2) * 0.48, y: 0.08 + Math.floor(selectedScene.cardInstances.length / 2) * 0.46, width: 0.42, height: 0.4 },
        textRanges: [], imageRegions: [],
      };
      const start = (selectedScene.cardBeats ?? []).length
        ? Math.max(...(selectedScene.cardBeats ?? []).map((beat) => beat.start + beat.enter + beat.hold + beat.leave))
        : 0;
      onChangeScene({
        ...selectedScene,
        cardInstances: [...selectedScene.cardInstances, instance],
        cardBeats: [...(selectedScene.cardBeats ?? []), { id: cardId('card-beat'), instanceId: instance.id, start, enter: 0.7, hold: 2.5, leave: 0.6, zoom: 1.35, transition: 'out-in', contentClock: 'hold', cues: [] }],
      });
    } else if (selectedScene) onChangeScene({ ...selectedScene, cardBuilderId: next.id });
    onNotify('کارت تازه روی بوم ساخته شد و به صحنهٔ فعلی وصل شد.');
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
    selectTarget({ kind: 'card', id: copy.id });
    setSelectedTrackId('');
    setSelectedKeyId('');
  };

  const removeSelectedCard = () => {
    if (!card) return;
    onChangeProject({
      cardBuilder: removeCard(data, card.id),
      scenes: project.scenes.map((scene) => {
        const instances = scene.cardInstances?.filter((instance) => instance.cardId !== card.id);
        const removedInstanceIds = new Set((scene.cardInstances ?? []).filter((instance) => instance.cardId === card.id).map((instance) => instance.id));
        return {
          ...scene,
          ...(scene.cardBuilderId === card.id ? { cardBuilderId: undefined } : {}),
          ...(scene.cardInstances ? { cardInstances: instances } : {}),
          ...(removedInstanceIds.size ? {
            cardBeats: scene.cardBeats?.filter((beat) => !removedInstanceIds.has(beat.instanceId)),
            cardCues: scene.cardCues?.filter((cue) => !removedInstanceIds.has(cue.instanceId)),
          } : {}),
        };
      }),
    });
    setSelectedCardId('');
    selectTarget({ kind: 'card', id: '' });
    onNotify('کارت، ترک‌هایش و اتصال صحنه‌ها حذف شد.');
  };

  const applyAspect = (next: CardAspect) => {
    if (!card) return;
    setAspect(next);
    commitCard(adaptCardToAspect(card, next), selectedTracks);
  };

  const addBlockToCard = (kind: CardBlockKind, chartKind?: CardChartKind): CardBlock | null => {
    if (!card) return null;
    // Adding content is an editing action.  Inspect the open base so a new
    // block is not hidden by the intentional closed-state content fade;
    // the card's playback initial state is left untouched.
    setPlaying(false);
    setEditState('open');
    let next = addBlock(card, kind, palette, logicalFrame, { preserveSize: true });
    if (kind === 'chart' && chartKind) {
      const addedId = next.blocks[next.blocks.length - 1]?.id;
      next = {
        ...next,
        blocks: next.blocks.map((block) => block.id === addedId && block.kind === 'chart'
          ? chartBlockWithKind(block, chartKind)
          : block),
      };
    }
    const added = next.blocks[next.blocks.length - 1];
    commitCard(next, selectedTracks);
    selectTarget({ kind: 'block', id: added.id });
    setSelectedTrackId('');
    setSelectedKeyId('');
    // Keep the new item selected, but leave the inspector closed.  The canvas
    // stays spacious; settings open only when the user asks for them.
    setInspectorOpen(false);
    return added;
  };

  const reusableItems = data.reusableItems ?? [];
  const reusableProblems = reusableItemProblems(data);

  const saveSelectedAsReusable = () => {
    if (!card || !selectedBlock) return;
    const sourceFrame = {
      width: Math.max(1, card.open.frame.width * logicalFrame.width),
      height: Math.max(1, card.open.frame.height * logicalFrame.height),
    };
    const item = makeReusableItem(selectedBlock, `${blockLabel(selectedBlock.kind)} مشترک`, sourceFrame);
    const linked = linkBlockToReusableItem(selectedBlock, item);
    const nextCard = {
      ...card,
      blocks: card.blocks.map((block) => block.id === selectedBlock.id ? linked : block),
    };
    commitData({
      ...data,
      cards: data.cards.map((entry) => entry.id === card.id ? nextCard : entry),
      reusableItems: [...reusableItems, item],
    });
    onNotify(`«${item.name}» به کتابخانه اضافه شد؛ بلوک فعلی هم به آن مرجع شد.`);
  };

  const insertReusable = (item: CardReusableItem) => {
    if (!card) return;
    setPlaying(false);
    setEditState('open');
    const result = insertReusableItemModel(card, item, reusableItems, logicalFrame);
    commitCard(result.card, selectedTracks);
    selectTarget({ kind: 'block', id: result.block.id });
    setSelectedTrackId('');
    setSelectedKeyId('');
    setInspectorOpen(false);
    onNotify(`مرجع «${item.name}» در کارت درج شد؛ تغییر منبع روی همهٔ نمونه‌ها اثر می‌گذارد.`);
  };

  const linkSelectedToReusable = (item: CardReusableItem) => {
    if (!card || !selectedBlock) return;
    const source = resolveCardBlock(item.definition, reusableItems);
    if (selectedBlock.kind !== source.kind) {
      onNotify('برای حفظ نوع بلوک، ابتدا یک منبع هم‌نوع بسازید یا بلوک را جدا کنید.');
      return;
    }
    const linked = linkBlockToReusableItem(selectedBlock, item, reusableItems);
    commitCard({
      ...card,
      blocks: card.blocks.map((block) => block.id === selectedBlock.id ? linked : block),
    }, selectedTracks);
    onNotify(`بلوک انتخابی به «${item.name}» مرجع شد؛ تفاوت‌های ظاهری به overrides همان نمونه منتقل شد.`);
  };

  const resetSelectedOverrides = () => {
    if (!card || !selectedBlock?.sourceId) return;
    commitCard(resetBlockOverridesModel(card, selectedBlock.id, reusableItems), selectedTracks);
    onNotify('overrideهای این نمونه پاک شد؛ حالا از تعریف منبع پیروی می‌کند.');
  };

  const patchReusableSource = (item: CardReusableItem, patch: { name?: string; definition?: Partial<CardBlock> }) => {
    commitData(updateReusableItem(data, item.id, patch));
  };

  const patchReusableAlias = (item: CardReusableItem, target: CardReusableItem) => {
    const aliased = aliasReusableItem(item, target, reusableItems);
    if (!aliased) {
      onNotify('این alias معتبر نیست؛ منبع هم‌نوع انتخاب کنید و چرخه نسازید.');
      return;
    }
    commitData({
      ...data,
      reusableItems: reusableItems.map((entry) => entry.id === item.id ? aliased : entry),
    });
    onNotify(`تعریف «${item.name}» به «${target.name}» ارجاع شد؛ ظاهر فعلی با override حفظ شد.`);
  };

  const detachReusableAlias = (item: CardReusableItem) => {
    commitData({
      ...data,
      reusableItems: reusableItems.map((entry) => entry.id === item.id
        ? detachReusableItemAlias(entry, reusableItems)
        : entry),
    });
    onNotify(`تعریف «${item.name}» مستقل شد و ظاهر فعلی نگه داشته شد.`);
  };

  const removeReusable = (item: CardReusableItem) => {
    if (!window.confirm(`منبع «${item.name}» حذف شود؟ نمونه‌های آن به نسخهٔ inline فعلی تبدیل می‌شوند.`)) return;
    commitData(removeReusableItemModel(data, item.id));
    onNotify(`منبع «${item.name}» حذف شد؛ ظاهر نمونه‌های قبلی نگه داشته شد.`);
  };

  const duplicateBlockById = (blockId: string) => {
    if (!card || !card.blocks.some((block) => block.id === blockId)) return;
    const next = duplicateBlock(card, blockId);
    const originalIds = new Set(card.blocks.map((block) => block.id));
    const added = next.blocks.find((block) => !originalIds.has(block.id));
    commitCard(next, selectedTracks);
    if (added) selectTarget({ kind: 'block', id: added.id });
  };

  const duplicateSelectedBlock = () => {
    if (selectedBlock) duplicateBlockById(selectedBlock.id);
  };

  const removeBlockById = (blockId: string) => {
    if (!card || !card.blocks.some((block) => block.id === blockId)) return;
    commitCard(deleteBlock(card, blockId), selectedTracks.filter((track) => track.targetId !== blockId));
    if (selectedTarget.kind === 'block' && selectedTarget.id === blockId) {
      selectTarget({ kind: 'card', id: card.id });
    }
    setSelectedTrackId('');
    setSelectedKeyId('');
  };

  const removeSelectedBlock = () => {
    if (selectedBlock) removeBlockById(selectedBlock.id);
  };

  const nudgeCardSelection = (dx: number, dy: number, rotation = 0) => {
    if (!card || !sampled) return;
    const targets = selectedBlockTargets.length
      ? selectedBlockTargets
      : [selectedTarget];
    if (rotation) {
      let nextCard = card;
      let nextTracks = selectedTracks;
      targets.forEach((target) => {
        const base = valueAtTarget(sampled, target, 'transform');
        if (!isTransform(base)) return;
        const result = applyDirectValue({
          card: nextCard,
          tracks: nextTracks,
          target,
          property: 'transform',
          value: rotateCardTransform(base, rotation),
          state: previewState,
          time,
        });
        nextCard = result.card;
        nextTracks = result.tracks;
      });
      commitCard(nextCard, nextTracks);
      return;
    }
    if (targets.length === 1 && targets[0].kind === 'card') {
      const target = targets[0];
      const base = valueAtTarget(sampled, target, 'rect');
      if (!isRect(base)) return;
      const result = applyDirectValue({
        card,
        tracks: selectedTracks,
        target,
        property: 'rect',
        value: normalizeRect({
          ...base,
          x: base.x + dx / logicalFrame.width,
          y: base.y + dy / logicalFrame.height,
        }, base),
        state: previewState,
        time,
      });
      commitCard(result.card, result.tracks);
      return;
    }
    const frameWidth = Math.max(1, sampled.current.frame.width * logicalFrame.width);
    const frameHeight = Math.max(1, sampled.current.frame.height * logicalFrame.height);
    applyCardRectDeltas(targets.flatMap((target) => {
      if (target.kind !== 'block') return [];
      const base = valueAtTarget(sampled, target, 'rect');
      if (!isRect(base)) return [];
      return [{
        id: target.id,
        dx: dx / frameWidth,
        dy: dy / frameHeight,
      }];
    }));
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const element = event.target as HTMLElement | null;
      if (element && typeof element.tagName === 'string') {
        const tag = element.tagName.toLowerCase();
        if (tag === 'input' || tag === 'textarea' || tag === 'select' || element.isContentEditable) return;
      }
      if (cardMenu || selectedTrack || selectedKey) return;
      if (event.key.startsWith('Arrow') && card && (selectedBlock || selectedTarget.kind === 'card')) {
        event.preventDefault();
        event.stopImmediatePropagation();
        const step = event.shiftKey ? 24 : 8;
        if (event.altKey) {
          const angle = event.key === 'ArrowLeft' ? -5 : event.key === 'ArrowRight' ? 5 : 0;
          if (angle) nudgeCardSelection(0, 0, angle);
        } else {
          const dx = event.key === 'ArrowLeft' ? -step : event.key === 'ArrowRight' ? step : 0;
          const dy = event.key === 'ArrowUp' ? -step : event.key === 'ArrowDown' ? step : 0;
          nudgeCardSelection(dx, dy);
        }
        return;
      }
      if ((event.key !== 'Delete' && event.key !== 'Backspace') || event.defaultPrevented || event.repeat) return;
      if (selectedBlock) {
        event.preventDefault();
        event.stopImmediatePropagation();
        removeSelectedBlock();
        return;
      }
      if (selectedTarget.kind === 'card' && card) {
        event.preventDefault();
        event.stopImmediatePropagation();
        removeSelectedCard();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [cardMenu, selectedBlock, selectedTrack, selectedKey, selectedTarget, card, removeSelectedBlock, removeSelectedCard, nudgeCardSelection]);

  const reorderSelectedBlock = (direction: -1 | 1) => {
    if (!card || !selectedBlock) return;
    commitCard(moveBlock(card, selectedBlock.id, direction), selectedTracks);
  };

  const addTrack = (property: CardMotionProperty = 'rect') => {
    if (!card) return;
    const target = selectedTarget.kind === 'block' && selectedBlock ? selectedBlock : undefined;
    const track = newTrack(card, target, property, selectedTrack?.target === 'subpart' ? selectedTrack.subpartId : undefined, logicalFrame);
    commitCard(card, [...selectedTracks, track]);
    setSelectedTrackId(track.id);
    setSelectedKeyId('');
    setTime(clamp(track.start + track.duration / 2, 0, duration));
    setPlaying(false);
  };

  const addSubpartTrack = (subpartId: string, property: CardMotionProperty = 'opacity') => {
    if (!card || !selectedBlock || !subpartId) return;
    const track = newTrack(card, selectedBlock, property, subpartId, logicalFrame);
    commitCard(card, [...selectedTracks, track]);
    setSelectedTrackId(track.id);
    setSelectedKeyId('');
    setSubpartMotionId(subpartId);
    setTime(clamp(track.start + track.duration / 2, 0, duration));
    setPlaying(false);
  };

  const animateProgressValue = (direction: 'increase' | 'decrease') => {
    if (!card || selectedBlock?.kind !== 'progress') return;
    const data = normalizeProgressData(selectedBlock.progress);
    if (data.max <= data.min) {
      onNotify('ابتدا حداقل و حداکثر progress را معتبر کنید.');
      return;
    }
    const from = data.value;
    const to = direction === 'increase' ? data.max : data.min;
    if (Math.abs(from - to) < 0.000001) {
      onNotify(direction === 'increase' ? 'progress قبلاً به حداکثر رسیده است.' : 'progress قبلاً به حداقل رسیده است.');
      return;
    }
    const nextBlock = { ...selectedBlock, progress: { ...data, value: to } };
    const nextCard = updateBlockModel(card, selectedBlock.id, { progress: nextBlock.progress });
    const track = newProgressValueTrack(nextBlock, from, to, 0, 1.2);
    const nextTracks = [
      ...selectedTracks.filter((entry) => !(entry.target === 'block' && entry.targetId === selectedBlock.id && entry.property === 'progress')),
      track,
    ];
    commitCard(nextCard, nextTracks);
    setSelectedTrackId(track.id);
    setSelectedKeyId('');
    setTime(0);
    setPlaying(true);
    onNotify(`تغییر مقدار progress با easeInOut درج شد (${direction === 'increase' ? 'افزایش' : 'کاهش'}).`);
  };

  const patchTrack = (patch: Partial<CardMotionTrack>) => {
    if (!card || !selectedTrack) return;
    const index = selectedTracks.findIndex((track) => track.id === selectedTrack.id);
    const next = normalizeTrack({ ...selectedTrack, ...patch, id: selectedTrack.id }, Math.max(0, index));
    commitCard(card, selectedTracks.map((track) => (track.id === selectedTrack.id ? next : track)));
  };

  const changeTrackProperty = (property: CardMotionProperty) => {
    if (!card || !selectedTrack) return;
    const block = selectedTrack.target === 'block' || selectedTrack.target === 'subpart' ? card.blocks.find((entry) => entry.id === selectedTrack.targetId) : undefined;
    const replacement = newTrack(card, block, property, selectedTrack.target === 'subpart' ? selectedTrack.subpartId : undefined, logicalFrame);
    const next = normalizeTrack(
      {
        ...replacement,
        target: selectedTrack.target,
        targetId: selectedTrack.targetId,
        subpartId: selectedTrack.target === 'subpart' ? selectedTrack.subpartId : undefined,
        id: selectedTrack.id,
        start: selectedTrack.start,
        duration: selectedTrack.duration,
        easing: selectedTrack.easing,
        loop: selectedTrack.loop,
      },
      selectedTracks.findIndex((track) => track.id === selectedTrack.id),
    );
    setSelectedKeyId('');
    commitCard(card, selectedTracks.map((track) => (track.id === selectedTrack.id ? next : track)));
  };

  const addKey = () => {
    if (!card || !selectedTrack) return;
    const at = motionKeyPosition(selectedTrack, time);
    const existing = selectedTrack.keys.find((key) => Math.abs(key.at - at) < 0.01);
    if (existing) {
      setSelectedKeyId(existing.id);
      return;
    }
    // sampleMotion expects the absolute playhead.  Reconstructing time from
    // the per-pass key position would sample the wrong value on yoyo passes.
    const value = sampleMotion(selectedTrack, time) ?? selectedTrack.keys[0]?.value ?? normalizeMotionValue(selectedTrack.property, 0);
    const key = { id: cardId('key'), at, value: clone(value) };
    patchTrack({ keys: [...selectedTrack.keys, key] });
    setSelectedKeyId(key.id);
  };

  const selectTrack = (track: CardMotionTrack, atTime?: number) => {
    if (!card) return;
    setSelectedTrackId(track.id);
    setSelectedKeyId('');
    selectTarget(targetFromTrack(track, card));
    setTime(clamp(atTime ?? track.start + track.duration / 2, 0, duration));
    setPlaying(false);
  };

  const selectKey = (track: CardMotionTrack, keyId: string, pass = 0) => {
    if (!card) return;
    const key = track.keys.find((entry) => entry.id === keyId);
    if (!key) return;
    setSelectedTrackId(track.id);
    setSelectedKeyId(keyId);
    selectTarget(targetFromTrack(track, card));
    setTime(clamp(motionKeyTime(track, key.at, pass), 0, duration));
    setPlaying(false);
  };

  const patchVisual = (property: CardMotionProperty, value: CardMotionValue) => {
    if (!card || !sampled) return;
    // An inspector edit is an editing action, not a playback action.  Stop
    // first so the base state used by applyDirectValue is the one on screen.
    setPlaying(false);
    setEditState(previewState);
    const result = applyDirectValue({
      card,
      tracks: selectedTracks,
      target: selectedTarget,
      property,
      value,
      state: previewState,
      time,
    });
    commitCard(result.card, result.tracks);
  };

  const patchSelectedKey = (value: CardMotionValue) => {
    if (!card || !selectedTrack || !selectedKey) return;
    const next = normalizeTrack(
      {
        ...selectedTrack,
        keys: selectedTrack.keys.map((key) => (key.id === selectedKey.id ? { ...key, value: normalizeMotionValue(selectedTrack.property, value) } : key)),
      },
      selectedTracks.findIndex((track) => track.id === selectedTrack.id),
    );
    commitCard(card, selectedTracks.map((track) => (track.id === selectedTrack.id ? next : track)));
  };

  const saveTemplate = () => {
    if (!card) return;
    const template = makeTemplate(card, selectedTracks, card.name, data.customAspect);
    onChangeProject({ cardTemplates: [...(project.cardTemplates ?? []), template] });
    onNotify(`قالب «${template.name}» ذخیره شد.`);
  };

  const applyTemplate = (template: CardTemplate) => {
    const targetAspect = template.card.open.frame.aspect === 'custom' ? 'custom' : aspect;
    const instance = instantiateTemplate(template, targetAspect, palette);
    commitData({
      ...data,
      customAspect: instance.customAspect ?? data.customAspect,
      cards: [...data.cards, instance.card],
      tracks: [...data.tracks, ...instance.tracks],
    });
    setAspect(targetAspect);
    setSelectedCardId(instance.card.id);
    selectTarget({ kind: 'card', id: instance.card.id });
    setSelectedTrackId('');
    setSelectedKeyId('');
    onNotify(`قالب «${template.name}» به کارت editable تبدیل شد.`);
  };

  const useFxKit = (kitId: string) => {
    if (!card) return;
    const kit = fxKits.find((entry) => entry.id === kitId);
    if (!kit) return;
    const targetBlock = selectedTarget.kind === 'block' ? selectedBlock ?? undefined : undefined;
    const tracks = tracksFromFxKit(kit, card, targetBlock);
    commitCard(card, [...selectedTracks, ...tracks]);
    setSelectedTrackId(tracks[0]?.id ?? '');
    setSelectedKeyId('');
    onNotify(`کیت «${kit.name}» به ترک‌های editable تبدیل شد.`);
  };

  const useElementRecipe = (recipeId: string) => {
    if (!card || !selectedBlock) return;
    const tracks = elementRecipeTracks(card, selectedBlock, recipeId);
    if (!tracks.length) {
      onNotify('این recipe برای collection خالی یا هدف نامعتبر قابل درج نیست.');
      return;
    }
    commitCard(card, [...selectedTracks, ...tracks]);
    setSelectedTrackId(tracks[0].id);
    setSelectedKeyId('');
    onNotify(`recipe «${selectedElementPackage?.motion.find((entry) => entry.id === recipeId)?.label ?? recipeId}» به ترک‌های editable تبدیل شد.`);
  };

  const useLoopRecipe = (recipeId: LoopRecipeId) => {
    if (!card || !selectedBlock) return;
    let nextCard = card;
    if (recipeId === 'pulse' && selectedBlock.kind === 'shape') {
      nextCard = updateBlockModel(card, selectedBlock.id, {
        shape: normalizeShapeValue({ ...selectedBlock.shape, kind: 'ellipse' }),
      });
    } else if (recipeId === 'pin-bounce' && selectedBlock.kind === 'icon') {
      nextCard = updateBlockModel(card, selectedBlock.id, { icon: 'pin' });
    }
    const nextBlock = nextCard.blocks.find((entry) => entry.id === selectedBlock.id);
    if (!nextBlock) return;
    const tracks = tracksForLoopRecipe(recipeId, nextCard, nextBlock);
    if (!tracks.length) return;
    commitCard(nextCard, [...selectedTracks, ...tracks]);
    setSelectedTrackId(tracks[0].id);
    setSelectedKeyId('');
    onNotify(`loop «${LOOP_RECIPES.find((entry) => entry.id === recipeId)?.name ?? recipeId}» به ترک editable تبدیل شد.`);
  };

  const useCardRecipe = (recipeId: CardRecipeId) => {
    if (!card) return;
    const definition = CARD_RECIPES.find((entry) => entry.id === recipeId);
    if (!definition) return;
    const targetBlock = selectedTarget.kind === 'block' ? selectedBlock ?? undefined : undefined;
    const nextCard = selectedTarget.kind === 'card' ? updateCardModel(card, { initial: definition.initial }) : card;
    const tracks = tracksForCardRecipe(recipeId, nextCard, targetBlock);
    commitCard(nextCard, [...selectedTracks, ...tracks]);
    setSelectedTrackId(tracks[0]?.id ?? '');
    setSelectedKeyId('');
    onNotify(`recipe «${definition.name}» به ترک‌های editable تبدیل شد.`);
  };

  const useMotionExample = (example: (typeof MOTION_EXAMPLES)[number]) => {
    if (!card) return;
    const nextAspect = exampleRecipe(example.shape);
    const recipeId = recipeForMotionExample(example);
    const definition = CARD_RECIPES.find((entry) => entry.id === recipeId) ?? CARD_RECIPES[0];
    const nextCard = updateCardModel(adaptCardToAspect(card, nextAspect), { initial: definition.initial });
    const recipeTracks = tracksForCardRecipe(recipeId, nextCard);
    commitData({
      ...data,
      cards: data.cards.map((entry) => (entry.id === card.id ? nextCard : entry)),
      tracks: [...data.tracks, ...recipeTracks],
    });
    onChangeProject({ motion: { ...normalizeMotion(project.motion), easing: example.easing } });
    setAspect(nextAspect);
    setSelectedTrackId(recipeTracks[0]?.id ?? '');
    setSelectedKeyId('');
    onNotify(`recipe «${definition.name}» از سبک «${example.name}» درج شد؛ ویدیو فقط مرجع بصری است.`);
  };

  const uploadImage = async (file: File | undefined) => {
    const pending = pendingImageRef.current ?? (card && selectedBlock ? { cardId: card.id, blockId: selectedBlock.id } : null);
    pendingImageRef.current = null;
    if (!file || !pending) return;
    const storedTargetCard = data.cards.find((entry) => entry.id === pending.cardId);
    const targetCard = storedTargetCard ? resolveEditorCard(storedTargetCard, data.reusableItems ?? []) : null;
    const blockId = pending.blockId;
    if (!targetCard) return;
    const targetBlock = targetCard.blocks.find((block) => block.id === blockId);
    if (!targetBlock || targetBlock.kind !== 'image') return;
    const item = await fileToMedia(file);
    // Capture the clicked card/block, not whatever happens to be selected
    // after the asynchronous file read.  A single project patch also avoids
    // losing the newly appended media item when the card commit is rendered.
    const nextCard = updateBlockModel(targetCard, blockId, { mediaId: item.id });
    const nextTracks = tracksForCard(data, targetCard.id);
    onChangeProject({
      media: [...(project.media ?? []), item],
      cardBuilder: normalizeCardBuilder({
        ...data,
        cards: data.cards.map((entry) => (entry.id === targetCard.id ? nextCard : entry)),
        tracks: nextTracks,
      }),
    });
    if (selectedCardId === targetCard.id) selectTarget({ kind: 'block', id: blockId });
    onNotify('تصویر به کتابخانهٔ پروژه اضافه شد؛ بلوک فقط mediaId دارد.');
  };

  const onImageLoad = useCallback(() => setRevision((value) => value + 1), []);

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
    renderCardFrame(ctx, card, selectedTracks, project.media ?? [], Math.min(time, duration), logicalFrame, {
      background: true,
      accent: project.accent,
      theme: project.theme,
      onImageLoad,
      baseState: previewState,
    });
  }, [card, selectedTracks, project.media, project.accent, project.theme, time, duration, logicalFrame.width, logicalFrame.height, revision, onImageLoad, previewState, data.reusableItems]);

  const makeDirectEditController = useCallback(
    (onCommand?: (command: DirectEditCommand) => void) => {
      const frame = frameRef.current;
      if (!frame) return null;
      const rect = frame.getBoundingClientRect();
      return createDirectEditController(
        {
          left: rect.left,
          top: rect.top,
          width: rect.width,
          height: rect.height,
          logicalWidth: logicalFrame.width,
          logicalHeight: logicalFrame.height,
        },
        onCommand,
      );
    },
    [logicalFrame.width, logicalFrame.height],
  );

  const pointerPoint = useCallback(
    (clientX: number, clientY: number): CardQuadPoint | null =>
      makeDirectEditController()?.point(clientX, clientY) ?? null,
    [makeDirectEditController],
  );

  const deltaScale = (sample: SampledCard): { x: number; y: number } => {
    const quad = cardTargetQuad(sample, { kind: 'card', id: sample.id }, logicalFrame);
    const bounds = quad ? quadBounds(quad) : { width: logicalFrame.width, height: logicalFrame.height };
    return {
      x: bounds.width / Math.max(1, sample.current.frame.width * logicalFrame.width) || 1,
      y: bounds.height / Math.max(1, sample.current.frame.height * logicalFrame.height) || 1,
    };
  };

  const normalizedDelta = (
    drag: CanvasDrag,
    dx: number,
    dy: number,
  ): { x: number; y: number } => {
    const scale = deltaScale(drag.sampled);
    if (drag.target.kind === 'card') {
      return { x: dx / (scale.x * logicalFrame.width), y: dy / (scale.y * logicalFrame.height) };
    }
    const cardWidth = Math.max(1, drag.sampled.current.frame.width * logicalFrame.width);
    const cardHeight = Math.max(1, drag.sampled.current.frame.height * logicalFrame.height);
    return { x: dx / (scale.x * cardWidth), y: dy / (scale.y * cardHeight) };
  };

  const beginCanvasDrag = (
    mode: CardDirectMode,
    target: CardEditTarget,
    handle: CardHandle | undefined,
    event: ReactPointerEvent<Element>,
    options: { baseState?: 'closed' | 'open' } = {},
  ) => {
    if (!card || !sampled || event.button !== 0) return;
    if (mode !== 'move') event.preventDefault();
    event.stopPropagation();
    const point = pointerPoint(event.clientX, event.clientY);
    if (!point) return;
    const dragState = options.baseState ?? previewState;
    setPlaying(false);
    setEditState(dragState);
    onEndHistory?.();
    setEditingText(null);
    setEditingTable(null);
    selectCanvasTarget(target, event.shiftKey);
    setSelectedTrackId('');
    setSelectedKeyId('');
    const baseSample = sampleCard(card, selectedTracks, Math.min(time, duration), {
      baseState: dragState,
      frame: logicalFrame,
    });
    const keyIdFor = (dragTarget: CardEditTarget, dragProperty: CardMotionProperty) => {
      const active = selectedTracks
        .filter((track) => track.target === dragTarget.kind && track.targetId === dragTarget.id && track.property === dragProperty && time >= track.start)
        .sort((a, b) => b.start - a.start)[0];
      if (!active) return undefined;
      const at = motionKeyPosition(active, time);
      const nearest = active.keys.reduce<(typeof active.keys)[number] | null>((best, key) =>
        !best || Math.abs(key.at - at) < Math.abs(best.at - at) ? key : best, null);
      return nearest && Math.abs(nearest.at - at) <= 0.08 ? nearest.id : cardId('key');
    };
    const property = directPropertyFor(target, selectedTracks, time, mode);
    const keyId = keyIdFor(target, property);
    let dragTargets: CardEditTarget[] = [target];
    if (mode === 'move' && target.kind === 'block' && !event.shiftKey) {
      const exists = selectedTargets.some((entry) => entry.kind === 'block' && entry.id === target.id);
      const blocks = selectedTargets.filter((entry) => entry.kind === 'block');
      if (exists && blocks.length > 1) dragTargets = blocks;
    }
    const keyIds: Record<string, string> = {};
    if (dragTargets.length > 1) {
      dragTargets.forEach((dragTarget) => {
        const dragProperty = directPropertyFor(dragTarget, selectedTracks, time, 'move');
        const dragKeyId = keyIdFor(dragTarget, dragProperty);
        if (dragKeyId) keyIds[dragTarget.id] = dragKeyId;
      });
    }
    const drag: CanvasDrag = {
      mode,
      target,
      targets: dragTargets,
      keyIds,
      handle,
      start: point,
      startClient: { x: event.clientX, y: event.clientY },
      card: clone(card),
      tracks: clone(selectedTracks),
      sampled: baseSample,
      property,
      state: dragState,
      quad: cardTargetQuad(baseSample, target, logicalFrame) ?? [],
      keyId,
      moved: false,
    };
    const controller = makeDirectEditController((command) => {
      if (command.type === 'edit-text') return;
      const result = applyDirectValue({
        card: drag.card,
        tracks: drag.tracks,
        target: drag.target,
        property: command.property as CardMotionProperty,
        value: command.value as CardMotionValue,
        state: drag.state,
        time,
        keyId: drag.keyId,
      });
      drag.keyId = result.keyId ?? drag.keyId;
      commitCard(result.card, result.tracks);
    });
    canvasDragRef.current = drag;
    onBeginHistory?.();
    const move = (moveEvent: PointerEvent) => {
      if (canvasDragRef.current !== drag) return;
      const current = pointerPoint(moveEvent.clientX, moveEvent.clientY);
      if (!current) return;
      if (Math.hypot(moveEvent.clientX - drag.startClient.x, moveEvent.clientY - drag.startClient.y) > 2) drag.moved = true;
      const dx = current.x - drag.start.x;
      const dy = current.y - drag.start.y;
      if (drag.mode === 'move' && drag.targets.length > 1) {
        const delta = normalizedDelta(drag, dx, dy);
        let nextCard = drag.card;
        let nextTracks = drag.tracks;
        drag.targets.forEach((dragTarget) => {
          const dragProperty = directPropertyFor(dragTarget, nextTracks, time, 'move');
          const base = valueAtTarget(drag.sampled, dragTarget, dragProperty);
          let nextValue: CardMotionValue | null = null;
          if (dragProperty === 'rect' && isRect(base)) {
            nextValue = normalizeRect({ ...base, x: base.x + delta.x, y: base.y + delta.y }, base);
          } else if (dragProperty === 'position' && typeof base === 'object' && base && 'x' in base && 'y' in base) {
            nextValue = { x: Number(base.x) + delta.x, y: Number(base.y) + delta.y };
          }
          if (!nextValue) return;
          const result = applyDirectValue({
            card: nextCard,
            tracks: nextTracks,
            target: dragTarget,
            property: dragProperty,
            value: nextValue,
            state: drag.state,
            time,
            keyId: drag.keyIds[dragTarget.id],
          });
          nextCard = result.card;
          nextTracks = result.tracks;
          if (result.keyId) drag.keyIds[dragTarget.id] = result.keyId;
        });
        drag.card = nextCard;
        drag.tracks = nextTracks;
        commitCard(nextCard, nextTracks);
        return;
      }
      let value: CardMotionValue | null = null;
      let property = drag.property;
      if (drag.mode === 'rotate') {
        const base = valueAtTarget(drag.sampled, drag.target, 'transform');
        if (!isTransform(base)) return;
        const bounds = quadBounds(drag.quad);
        const center = { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 };
        const startAngle = Math.atan2(drag.start.y - center.y, drag.start.x - center.x);
        const angle = Math.atan2(current.y - center.y, current.x - center.x);
        value = rotateCardTransform(base, ((angle - startAngle) * 180) / Math.PI);
        property = 'transform';
      } else {
        const base = valueAtTarget(drag.sampled, drag.target, property);
        if (drag.mode === 'move') {
          if (property === 'rect' && isRect(base)) {
            const delta = normalizedDelta(drag, dx, dy);
            value = normalizeRect({ ...base, x: base.x + delta.x, y: base.y + delta.y }, base);
          } else if (property === 'position' && typeof base === 'object' && base && 'x' in base && 'y' in base) {
            const delta = normalizedDelta(drag, dx, dy);
            value = { x: Number(base.x) + delta.x, y: Number(base.y) + delta.y };
          }
        } else if (drag.mode === 'resize' && drag.handle && isRect(base)) {
          const delta = normalizedDelta(drag, dx, dy);
          value = resizeCardRect(base, drag.handle, delta.x, delta.y);
          property = 'rect';
        } else if (drag.mode === 'corner' && drag.handle && isShape(base)) {
          const radius = valueAtTarget(drag.sampled, drag.target, 'radius');
          if (typeof radius === 'number') {
            const corner = drag.handle as CardCornerHandle;
            const startRadius = cornerRadiusAt(base, radius, corner);
            const nextRadius = cornerRadiusFromDrag(
              startRadius,
              drag.start,
              current,
              drag.quad,
              corner,
            );
            value = withCornerRadius(base, radius, corner, nextRadius);
            property = 'shape';
          }
        }
      }
      if (value === null || !controller) return;
      controller.dispatch({
        type: drag.mode,
        target: drag.target.id,
        property,
        value,
      });
    };
    const end = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
      if (canvasDragRef.current === drag) canvasDragRef.current = null;
      onEndHistory?.();
      if (drag.moved) suppressCanvasClickRef.current = true;
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
  };

  const beginProgressDrag = (
    block: CardBlock,
    event: ReactPointerEvent<HTMLDivElement>,
    options: { baseState?: 'closed' | 'open' } = {},
  ) => {
    if (!card || !sampled) return;
    event.preventDefault();
    event.stopPropagation();
    const startClient = pointerPoint(event.clientX, event.clientY);
    if (!startClient) return;
    const dragState = options.baseState ?? previewState;
    const drag: ProgressDrag = {
      blockId: block.id,
      card: clone(card),
      tracks: clone(selectedTracks),
      sampled: sampleCard(card, selectedTracks, Math.min(time, duration), { baseState: dragState, frame: logicalFrame }),
      startClient: { x: event.clientX, y: event.clientY },
      moved: false,
    };
    progressDragRef.current = drag;
    onBeginHistory?.();
    const move = (moveEvent: PointerEvent) => {
      if (progressDragRef.current !== drag) return;
      if (Math.hypot(moveEvent.clientX - drag.startClient.x, moveEvent.clientY - drag.startClient.y) <= 2) return;
      drag.moved = true;
      const current = pointerPoint(moveEvent.clientX, moveEvent.clientY);
      if (!current) return;
      const trackQuad = subpartTargetQuad(drag.sampled, { blockId: drag.blockId, subpartId: 'track' }, logicalFrame);
      const bounds = trackQuad ? quadBounds(trackQuad) : null;
      if (!bounds?.width) return;
      const currentBlock = drag.card.blocks.find((entry) => entry.id === drag.blockId);
      if (!currentBlock) return;
      const ratio = clamp((current.x - bounds.x) / bounds.width, 0, 1);
      const next = applyElementDirectEdit(drag.card, {
        kind: 'progress-set',
        blockId: drag.blockId,
        value: progressValueAtRatio(normalizeProgressData(currentBlock.progress), ratio),
      });
      if (next === drag.card) return;
      drag.card = next;
      commitCard(next, drag.tracks);
    };
    const end = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
      if (progressDragRef.current === drag) progressDragRef.current = null;
      onEndHistory?.();
      if (drag.moved) suppressCanvasClickRef.current = true;
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
  };

  const onCanvasPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 || !card || !sampled) return;
    if (editingTable) {
      onEndHistory?.();
      setEditingTable(null);
    }
    const point = pointerPoint(event.clientX, event.clientY);
    if (!point) return;
    const picked = pickCardTarget(sampled, logicalFrame, point);
    if (!picked) {
      selectTarget({ kind: 'card', id: card.id });
      setSelectedTrackId('');
      setSelectedKeyId('');
      return;
    }
    const pickedBlock = picked.kind === 'block'
      ? card.blocks.find((entry) => entry.id === picked.id)
      : undefined;
    const subpart = pickedBlock ? pickCardSubpartTarget(sampled, logicalFrame, point) : null;
    const isRadioOption = pickedBlock?.kind === 'radio'
      && subpart?.blockId === pickedBlock.id
      && pickedBlock.radio?.options.some((option) => option.id === subpart.subpartId);
    const isTogglePart = pickedBlock?.kind === 'toggle' && subpart?.blockId === pickedBlock.id;
    const isProgressPart = pickedBlock?.kind === 'progress'
      && subpart?.blockId === pickedBlock.id
      && ['track', 'fill', 'thumb'].includes(subpart.subpartId);
    if (pickedBlock && (isRadioOption || isTogglePart || isProgressPart)) {
      // A simple click is handled by onCanvasClick.  A drag moves the whole
      // block so widget subparts never become a trap for canvas movement.
      // Progress keeps continuous value editing on Alt+drag; a plain click
      // still sets its value through onCanvasClick.
      selectCanvasTarget(picked, event.shiftKey);
      setSelectedTrackId('');
      setSelectedKeyId('');
      setPlaying(false);
      // Widget editing is always performed on the open base, even when the
      // preview was playing from the card's intentional closed initial state.
      setEditState('open');
      if (isProgressPart && event.altKey) {
        beginProgressDrag(pickedBlock, event, { baseState: 'open' });
        return;
      }
      beginCanvasDrag('move', picked, undefined, event, { baseState: 'open' });
      return;
    }
    beginCanvasDrag('move', picked, undefined, event);
  };

  const onCanvasClick = (event: React.MouseEvent<HTMLDivElement>) => {
    if (event.button !== 0 || !card || !sampled) return;
    if (suppressCanvasClickRef.current) {
      suppressCanvasClickRef.current = false;
      return;
    }
    if (progressDragRef.current || event.detail > 1) return;
    const point = pointerPoint(event.clientX, event.clientY);
    if (!point) return;
    const picked = pickCardTarget(sampled, logicalFrame, point);
    if (!picked || picked.kind !== 'block') return;
    const block = card.blocks.find((entry) => entry.id === picked.id);
    if (!block) return;
    const subpart = pickCardSubpartTarget(sampled, logicalFrame, point);
    if (block.kind === 'radio' && subpart?.blockId === block.id && block.radio?.options.some((option) => option.id === subpart.subpartId)) {
      const next = applyElementDirectEdit(card, { kind: 'radio-select', blockId: block.id, optionId: subpart.subpartId });
      if (next !== card) {
        event.preventDefault();
        event.stopPropagation();
        commitCard(next, selectedTracks);
        onNotify(`گزینه «${block.radio.options.find((option) => option.id === subpart.subpartId)?.label}» انتخاب شد.`);
      }
      return;
    }
    if (block.kind === 'toggle' && subpart?.blockId === block.id) {
      const next = applyElementDirectEdit(card, { kind: 'toggle', blockId: block.id });
      if (next !== card) {
        event.preventDefault();
        event.stopPropagation();
        commitCard(next, selectedTracks);
        onNotify(next.blocks.find((entry) => entry.id === block.id)?.toggle?.on ? 'سوئیچ روشن شد.' : 'سوئیچ خاموش شد.');
      }
      return;
    }
    if (block.kind === 'progress' && subpart?.blockId === block.id && ['track', 'fill', 'thumb'].includes(subpart.subpartId)) {
      const trackQuad = subpartTargetQuad(sampled, { blockId: block.id, subpartId: 'track' }, logicalFrame);
      const bounds = trackQuad ? quadBounds(trackQuad) : null;
      if (!bounds?.width) return;
      const next = applyElementDirectEdit(card, {
        kind: 'progress-set',
        blockId: block.id,
        value: progressValueAtRatio(normalizeProgressData(block.progress), (point.x - bounds.x) / bounds.width),
      });
      if (next !== card) {
        event.preventDefault();
        event.stopPropagation();
        commitCard(next, selectedTracks);
        onNotify('مقدار progress روی بوم به‌روز شد.');
      }
    }
  };

  const onCanvasContextMenu = (event: React.MouseEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    if (!card || !sampled) return;
    const point = pointerPoint(event.clientX, event.clientY);
    const picked = point ? pickCardTarget(sampled, logicalFrame, point) : null;
    openCardMenu(picked ?? { kind: 'card', id: card.id }, event.clientX, event.clientY);
  };

  const pickTableEditorTarget = (block: CardBlock, point: CardQuadPoint) => {
    if (!sampled || block.kind !== 'table') return null;
    const table = normalizeTableData(block.table);
    const quad = cardTargetQuad(sampled, { kind: 'block', id: block.id }, logicalFrame);
    const bounds = quad ? quadBounds(quad) : null;
    if (!bounds?.width || !bounds?.height) return null;
    const relativeX = clamp((point.x - bounds.x) / bounds.width, 0, 0.999999);
    const relativeY = clamp((point.y - bounds.y) / bounds.height, 0, 0.999999);
    const column = Math.min(
      table.columns.length - 1,
      Math.max(0, Math.floor(relativeX * table.columns.length)),
    );
    const subpart = pickCardSubpartTarget(sampled, logicalFrame, point);
    if (subpart?.blockId === block.id) {
      for (let row = 0; row < table.rows.length; row += 1) {
        for (let col = 0; col < table.columns.length; col += 1) {
          if (tableCellSubpartId(table, row, col) === subpart.subpartId) {
            return { row, column: col, header: false };
          }
        }
        if (tableRowSubpartId(table, row) === subpart.subpartId) {
          return { row, column, header: false };
        }
      }
    }
    const metrics = tableLayout(table);
    const header = relativeY < metrics.headerHeight || !table.rows.length;
    const row = header
      ? 0
      : Math.min(
          table.rows.length - 1,
          Math.max(0, Math.floor((relativeY - metrics.headerHeight) / metrics.rowHeight)),
        );
    return { row: Math.max(0, row), column, header };
  };

  const onCanvasDoubleClick = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!card || !sampled) return;
    event.preventDefault();
    event.stopPropagation();
    const point = pointerPoint(event.clientX, event.clientY);
    if (!point) return;
    const picked = pickCardTarget(sampled, logicalFrame, point);
    if (!picked || picked.kind !== 'block') return;
    const block = card.blocks.find((entry) => entry.id === picked.id);
    if (!block) return;
    selectCanvasTarget(picked, event.shiftKey);
    setSelectedTrackId('');
    setSelectedKeyId('');
    setPlaying(false);
    setEditState('open');
    if (block.kind === 'table') {
      const target = pickTableEditorTarget(block, point) ?? { row: 0, column: 0, header: false };
      setInspectorOpen(false);
      setEditingText(null);
      onEndHistory?.();
      onBeginHistory?.();
      setEditingTable({
        cardId: card.id,
        blockId: block.id,
        row: target.row,
        column: target.column,
        header: target.header,
      });
      return;
    }
    setInspectorOpen(true);
    // Radio, toggle and progress widgets are handled by the single-click /
    // drag pointer path above.  Keeping double-click for them would apply a
    // second toggle or progress edit after the first click.
    if (block.kind === 'radio' || block.kind === 'toggle' || block.kind === 'progress') return;
    if (block.kind === 'image') {
      pendingImageRef.current = { cardId: card.id, blockId: block.id };
      fileRef.current?.click();
      return;
    }
    if (block.kind === 'title' || block.kind === 'text') {
      setEditingTable(null);
      const controller = makeDirectEditController((command) => {
        if (command.type !== 'edit-text') return;
        setEditingText({
          cardId: card.id,
          blockId: command.target,
          initial: command.value,
          value: command.value,
        });
      });
      onEndHistory?.();
      onBeginHistory?.();
      controller?.dispatch({ type: 'edit-text', target: block.id, value: block.text ?? '' });
    }
  };

  const updateEditingText = (value: string) => {
    setEditingText((current) => (current ? { ...current, value } : current));
    if (!editingText) return;
    const storedTargetCard = data.cards.find((entry) => entry.id === editingText.cardId);
    const targetCard = storedTargetCard ? resolveEditorCard(storedTargetCard, data.reusableItems ?? []) : null;
    if (!targetCard) return;
    const previousText = editingBlock?.text ?? editingText.value;
    const nextCard = updateBlockModel(targetCard, editingText.blockId, { text: value });
    commitCard(nextCard, tracksForCard(data, targetCard.id));
    if (selectedScene && selectedScene.cardInstances) {
      onChangeScene({
        ...selectedScene,
        cardInstances: selectedScene.cardInstances.map((instance) =>
          instance.cardId === editingText.cardId
            ? {
                ...instance,
                textRanges: instance.textRanges?.map((range) => range.blockId === editingText.blockId
                  ? remapTextRanges([range], previousText, value)[0]
                  : range),
              }
            : instance,
        ),
      });
    }
  };

  const updateEditingTable = (next: TableData) => {
    if (!editingTable || !card) return;
    const storedTargetCard = data.cards.find((entry) => entry.id === editingTable.cardId);
    const targetCard = storedTargetCard ? resolveEditorCard(storedTargetCard, data.reusableItems ?? []) : null;
    if (!targetCard) return;
    const nextCard = updateBlockModel(targetCard, editingTable.blockId, { table: next as CardTableData });
    commitCard(nextCard, tracksForCard(data, targetCard.id));
  };

  const closeEditingTable = (reason: 'done' | 'cancel') => {
    onEndHistory?.();
    setEditingTable(null);
    if (reason === 'done') onNotify('جدول کارت روی بوم به‌روز شد.');
  };

  const createTextRangeFromSelection = () => {
    if (!selectedScene || !editingText || !editingBlock || textSelection.end <= textSelection.start) {
      onNotify('ابتدا بخشی از متن را انتخاب کن.');
      return;
    }
    const start = Math.max(0, Math.min(editingText.value.length, textSelection.start));
    const end = Math.max(start, Math.min(editingText.value.length, textSelection.end));
    const anchor = editingText.value.slice(start, end);
    const instances = [...(selectedScene.cardInstances ?? [])];
    let instanceIndex = instances.findIndex((instance) => instance.cardId === editingText.cardId);
    if (instanceIndex < 0) {
      instances.push({
        id: cardId('scene-instance'),
        cardId: editingText.cardId,
        rect: { x: 0.06, y: 0.08, width: 0.42, height: 0.4 },
        textRanges: [],
        imageRegions: [],
      });
      instanceIndex = instances.length - 1;
    }
    const instance = instances[instanceIndex];
    const range = {
      id: cardId('text-range'),
      blockId: editingText.blockId,
      start,
      end,
      ...(anchor ? { anchor } : {}),
    };
    instances[instanceIndex] = {
      ...instance,
      textRanges: [...(instance.textRanges ?? []), range],
    };
    onChangeScene({
      ...selectedScene,
      cardBuilderId: selectedScene.cardBuilderId ?? editingText.cardId,
      cardInstances: instances,
    });
    onNotify(`TextRange «${anchor}» با offsetهای پایدار ساخته شد.`);
  };

  const cancelEditingText = () => {
    if (editingText) {
      const storedTargetCard = data.cards.find((entry) => entry.id === editingText.cardId);
      const targetCard = storedTargetCard ? resolveEditorCard(storedTargetCard, data.reusableItems ?? []) : null;
      if (targetCard) {
        const nextCard = updateBlockModel(targetCard, editingText.blockId, { text: editingText.initial });
        commitCard(nextCard, tracksForCard(data, targetCard.id));
      }
    }
    onEndHistory?.();
    setEditingText(null);
  };

  const beginTimelineDrag = (
    track: CardMotionTrack,
    mode: TimelineDrag['mode'],
    keyId: string | undefined,
    event: ReactPointerEvent<HTMLElement>,
    pass = 0,
  ) => {
    if (!card || event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    setPlaying(false);
    setSelectedTrackId(track.id);
    setSelectedKeyId(keyId ?? '');
    selectTarget(targetFromTrack(track, card));
    // Time is mapped against the whole lane, not the (possibly short) bar.
    // Using the bar here made keyframe/track dragging duration-dependent and
    // especially wrong for a one-second track on a six-second timeline.
    const lane = event.currentTarget.closest('.card-canvas-track-lane') as HTMLElement | null;
    const rect = lane?.getBoundingClientRect() ?? timelineRef.current?.getBoundingClientRect();
    if (!rect?.width) return;
    const drag: TimelineDrag = {
      track: clone(track),
      card: clone(card),
      tracks: clone(selectedTracks),
      mode,
      keyId,
      startX: event.clientX,
      width: rect.width,
      duration,
      pass,
      moved: false,
    };
    timelineDragRef.current = drag;
    onBeginHistory?.();
    if (mode === 'key' && keyId) {
      const key = track.keys.find((entry) => entry.id === keyId);
      if (key) setTime(clamp(motionKeyTime(track, key.at, pass), 0, duration));
    }
    const move = (moveEvent: PointerEvent) => {
      if (timelineDragRef.current !== drag) return;
      const seconds = ((moveEvent.clientX - drag.startX) / Math.max(1, drag.width)) * drag.duration;
      if (Math.abs(moveEvent.clientX - drag.startX) > 2) drag.moved = true;
      const index = drag.tracks.findIndex((entry) => entry.id === drag.track.id);
      if (mode === 'key' && keyId) {
        const key = drag.track.keys.find((entry) => entry.id === keyId);
        if (!key) return;
        const ordered = [...drag.track.keys].sort((a, b) => a.at - b.at);
        const keyIndex = ordered.findIndex((entry) => entry.id === keyId);
        const previous = keyIndex > 0 ? ordered[keyIndex - 1] : null;
        const nextKey = keyIndex >= 0 && keyIndex < ordered.length - 1 ? ordered[keyIndex + 1] : null;
        const minimum = previous ? previous.at + 0.001 : 0;
        const maximum = nextKey ? nextKey.at - 0.001 : 1;
        const dragPass = drag.pass ?? 0;
        const passStart = drag.track.start + dragPass * drag.track.duration;
        const requestedTime = clamp(
          motionKeyTime(drag.track, key.at, dragPass) + seconds,
          passStart,
          passStart + drag.track.duration,
        );
        // Dragging is an absolute-time operation.  A reverse yoyo pass maps
        // rightward movement to a decreasing stored key position.
        const requested = motionKeyPositionInPass(drag.track, requestedTime, dragPass);
        const at = minimum <= maximum ? clamp(requested, minimum, maximum) : key.at;
        const next = normalizeTrack(
          { ...drag.track, keys: drag.track.keys.map((entry) => (entry.id === keyId ? { ...entry, at } : entry)) },
          Math.max(0, index),
        );
        commitCard(drag.card, drag.tracks.map((entry) => (entry.id === drag.track.id ? next : entry)));
        setTime(clamp(motionKeyTime(next, at, dragPass), 0, duration));
        return;
      }
      let next = clone(drag.track);
      if (mode === 'move') {
        next.start = clamp(drag.track.start + seconds, 0, Math.max(0, drag.duration - motionTrackDuration(drag.track)));
      } else if (mode === 'start' || mode === 'end') {
        next = resizeMotionTrack(drag.track, mode, seconds, drag.duration);
      }
      next = normalizeTrack(next, Math.max(0, index));
      commitCard(drag.card, drag.tracks.map((entry) => (entry.id === drag.track.id ? next : entry)));
    };
    const end = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
      if (timelineDragRef.current === drag) timelineDragRef.current = null;
      onEndHistory?.();
      if (drag.moved) {
        // The browser emits click after pointerup.  It must not select the
        // original keyframe and move the playhead back to its pre-drag time.
        suppressTimelineClickRef.current = true;
        window.setTimeout(() => { suppressTimelineClickRef.current = false; }, 0);
      }
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
  };

  const beginScrub = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    setPlaying(false);
    const rect = event.currentTarget.getBoundingClientRect();
    const update = (clientX: number) => {
      if (!rect.width) return;
      setTime(clamp(((clientX - rect.left) / rect.width) * duration, 0, duration));
    };
    update(event.clientX);
    const move = (moveEvent: PointerEvent) => update(moveEvent.clientX);
    const end = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
  };

  // Keep the inspector as an overlay at every width.  Docking it beside the
  // canvas would shrink .card-canvas-stage and resize the card in the same
  // render that opens the inspector, which makes the image jump under the
  // pointer.  The stage keeps its full width; the inspector floats above it.
  const availableWidth = Math.max(1, stageSize.width - 32);
  const availableHeight = Math.max(1, stageSize.height - 32);
  const frameScale = Math.min(availableWidth / logicalFrame.width, availableHeight / logicalFrame.height);
  const frameStyle = {
    width: Math.max(1, logicalFrame.width * frameScale),
    height: Math.max(1, logicalFrame.height * frameScale),
  };
  const currentValue = (property: CardMotionProperty): CardMotionValue | null =>
    sampled ? valueAtTarget(sampled, selectedTarget, property) : null;
  const currentTransform = (() => {
    const value = currentValue('transform');
    return isTransform(value) ? value : normalizeTransform({});
  })();
  const currentRect = (() => {
    const value = currentValue('rect');
    return isRect(value) ? value : normalizeRect({});
  })();
  const currentColor = typeof currentValue('color') === 'string' ? currentValue('color') as string : '#ffffff';
  const currentOpacity = typeof currentValue('opacity') === 'number' ? currentValue('opacity') as number : 1;
  const currentContentOpacity = typeof currentValue('contentOpacity') === 'number' ? currentValue('contentOpacity') as number : 1;
  const sampledBlock = selectedBlock && sampled
    ? sampled.blocks.find((block) => block.id === selectedBlock.id) ?? null
    : null;
  const effectiveContentOpacity = sampled ? effectiveCardContentOpacity(sampled) : 1;
  const effectiveSelectionOpacity = sampled && sampledBlock
    ? effectiveCardBlockOpacity(sampled, sampledBlock.id) ?? effectiveContentOpacity
    : effectiveContentOpacity;
  const selectedSubpartState = selectedTrack?.target === 'subpart' && sampled
    ? sampled.subparts[selectedTrack.targetId]?.[selectedTrack.subpartId ?? '']
    : undefined;
  const effectiveSubpartOpacity = sampled && sampledBlock && selectedTrack?.target === 'subpart' && selectedTrack.subpartId
    ? effectiveCardBlockOpacity(sampled, sampledBlock.id, selectedTrack.subpartId)
    : null;
  const currentFeather = typeof currentValue('feather') === 'number' ? currentValue('feather') as number : 0;
  const currentRadius = typeof currentValue('radius') === 'number' ? currentValue('radius') as number : 0.04;
  const currentShape = (() => {
    const value = currentValue('shape');
    return typeof value === 'object' && value && 'kind' in value ? normalizeShapeValue(value) : { kind: 'rect' } as CardShapeValue;
  })();
  const handleSize = Math.max(14, logicalFrame.width * 0.012);
  const subpartTargets = card?.blocks.flatMap((block) => subpartIds(block).map((id) => ({
    blockId: block.id,
    id,
    label: block.kind === 'chart' ? block.chart?.points.find((point) => point.id === id)?.label ?? id : id,
  }))) ?? [];
  const selectedSubpartIds = selectedBlock ? subpartIds(selectedBlock) : [];
  const activeSubpartMotionId = selectedSubpartIds.includes(subpartMotionId) ? subpartMotionId : selectedSubpartIds[0] ?? '';

  return (
    <section className="card-canvas-editor" aria-label="ویرایشگر canvas کارت و موشن">
      <header className="card-canvas-toolbar">
        <button type="button" className="soft-btn card-canvas-close" onClick={onClose}>← ویرایش صحنه</button>
        <span className="card-canvas-title"><CubeIcon size={16} /> Card Canvas</span>
        <Select value={card?.id ?? ''} onChange={(event) => chooseCard(event.target.value)} aria-label="کارت انتخابی">
          {data.cards.length ? data.cards.map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>) : <option value="">هنوز کارتی نیست</option>}
        </Select>
        <button type="button" className="icon-btn" title="کارت تازه" aria-label="کارت تازه" onClick={addCard}><PlusIcon size={15} /></button>
        <button type="button" className="icon-btn" title="تکرار کارت" aria-label="تکرار کارت" disabled={!card} onClick={duplicateCard}><CopyIcon size={15} /></button>
        <button type="button" className="icon-btn icon-btn-danger" title="حذف کارت" aria-label="حذف کارت" disabled={!card} onClick={removeSelectedCard}><TrashIcon size={15} /></button>
        <button type="button" className="icon-btn" title="واگرد (Ctrl/Cmd+Z)" aria-label="واگرد کارت" disabled={!canUndo || !onUndo} onClick={onUndo}><UndoIcon size={15} /></button>
        <button type="button" className="icon-btn" title="دوباره (Ctrl/Cmd+Shift+Z)" aria-label="دوباره کارت" disabled={!canRedo || !onRedo} onClick={onRedo}><RedoIcon size={15} /></button>
        <span className="card-canvas-toolbar-spacer" />
        <button type="button" className="soft-btn" disabled={!card || !selectedScene} onClick={() => card && onUseInScene(card.id)}>استفاده در صحنه</button>
        <button type="button" className="icon-btn" title={playing ? 'توقف پیش‌نمایش' : 'پخش پیش‌نمایش'} aria-label={playing ? 'توقف پیش‌نمایش' : 'پخش پیش‌نمایش'} disabled={!card} onClick={() => { setPlaying((value) => !value); onEndHistory?.(); setEditingText(null); setEditingTable(null); }}>{playing ? <PauseIcon size={15} /> : <PlayIcon size={15} />}</button>
        <button type="button" className={`chip-btn${inspectorOpen ? ' is-active' : ''}`} onClick={() => setInspectorOpen((value) => !value)}>تنظیمات انتخاب</button>
      </header>

      <div className="card-canvas-subtoolbar">
        {selectedBlock?.kind === 'shape' ? (
          <ShapeSelect
            label="نوع شکل بلوک"
            value={currentShape}
            onChange={(shape) => patchVisual('shape', shape)}
          />
        ) : null}
        <Select value={aspect} onChange={(event) => applyAspect(event.target.value as CardAspect)} aria-label="نسبت قاب کارت">
          {(Object.keys(ASPECT_LABELS) as CardAspect[]).map((entry) => <option key={entry} value={entry}>{ASPECT_LABELS[entry]}</option>)}
        </Select>
        {aspect === 'custom' ? (
          <div className="card-canvas-custom-size">
            <NumberControl label="عرض" min={240} max={7680} value={data.customAspect?.width ?? 1200} onChange={(width) => commitData({ ...data, customAspect: { width, height: data.customAspect?.height ?? 900 } })} />
            <NumberControl label="ارتفاع" min={240} max={7680} value={data.customAspect?.height ?? 900} onChange={(height) => commitData({ ...data, customAspect: { width: data.customAspect?.width ?? 1200, height } })} />
          </div>
        ) : null}
        <Segmented options={[{ value: 'closed', label: 'پایهٔ بسته' }, { value: 'open', label: 'پایهٔ باز' }]} value={editState} onChange={setEditState} />
        {selectedBlockTargets.length >= 2 ? (
          <div className="align-bar card-canvas-align-bar" role="group" aria-label="تراز بلوک‌های انتخاب‌شده">
            <span className="align-bar-title">{toFa(selectedBlockTargets.length)} بلوک</span>
            <CanvasPopover label="تراز و توزیع">
              {(close) => (
                <div className="canvas-align-menu">
                  {CARD_ALIGN_MODES.map(([mode, label]) => (
                    <button
                      key={mode}
                      type="button"
                      className="chip-btn"
                      onClick={() => { alignCardSelection(mode); close(); }}
                      title={`همهٔ بلوک‌های انتخاب‌شده از «${label}» هم‌تراز می‌شوند`}
                    >
                      {label}
                    </button>
                  ))}
                  {selectedBlockTargets.length >= 3 ? (
                    <>
                      <button type="button" className="chip-btn" onClick={() => { distributeCardSelection('x'); close(); }} title="دو سر ثابت می‌مانند و فاصلهٔ افقی یکسان می‌شود">فاصلهٔ افقی</button>
                      <button type="button" className="chip-btn" onClick={() => { distributeCardSelection('y'); close(); }} title="دو سر ثابت می‌مانند و فاصلهٔ عمودی یکسان می‌شود">فاصلهٔ عمودی</button>
                    </>
                  ) : null}
                </div>
              )}
            </CanvasPopover>
          </div>
        ) : null}
        <button
          type="button"
          className={`soft-btn card-canvas-advanced-toggle${advancedHandles ? ' is-active' : ''}`}
          aria-pressed={advancedHandles}
          title="نمایش دستگیره‌های گردی و چرخش؛ پیش‌فرض برای شلوغ‌نشدن بوم خاموش است"
          onClick={() => setAdvancedHandles((value) => !value)}
        >
          ابزارهای پیشرفته
        </button>
        {card ? <div className="card-canvas-initial"><span>شروع پخش</span><Segmented options={[{ value: 'closed', label: 'بسته' }, { value: 'open', label: 'باز' }]} value={card.initial} onChange={(initial) => patchCard({ initial })} /></div> : null}
        <button type="button" className="soft-btn" onClick={onExportJson}><DownloadIcon size={13} /> JSON</button>
        <button type="button" className="soft-btn" onClick={onImportJson}>بارگذاری پروژه</button>
      </div>

      {card ? (
        <div className="card-canvas-block-rail" aria-label="انتخاب کارت یا بلوک">
          <span>انتخاب:</span>
          <button type="button" className={`chip-btn${selectedTarget.kind === 'card' ? ' is-active' : ''}`} onClick={() => { selectTarget({ kind: 'card', id: card.id }); setSelectedTrackId(''); setSelectedKeyId(''); }} onContextMenu={(event) => railContextMenu(event, { kind: 'card', id: card.id })}>کارت</button>
          {card.blocks.map((block, index) => <button key={block.id} type="button" className={`chip-btn${selectedBlockTargets.some((target) => target.id === block.id) ? ' is-active' : ''}`} title={block.id} onClick={(event) => { selectTarget({ kind: 'block', id: block.id }, event.shiftKey); setSelectedTrackId(''); setSelectedKeyId(''); }} onContextMenu={(event) => railContextMenu(event, { kind: 'block', id: block.id })}>{toFa(index + 1)} · {blockLabel(block.kind)}{block.sourceId ? ' · مرجع' : ''}</button>)}
          {selectedBlock ? (
            <>
              <button type="button" className="soft-btn card-canvas-edit-block" aria-label="ویرایش بلوک" title="بازکردن تنظیمات و ویرایش بلوک انتخابی" onClick={() => setInspectorOpen(true)}>
                <TypeIcon size={13} /> ویرایش
              </button>
              <button type="button" className="soft-btn card-canvas-delete-block" aria-label="حذف بلوک" title="حذف بلوک انتخابی" onClick={removeSelectedBlock}>
                <TrashIcon size={13} /> حذف بلوک
              </button>
            </>
          ) : null}
        </div>
      ) : null}

      <div className="card-canvas-workspace">
        <div className="card-canvas-stage" ref={stageRef}>
          {card ? (
            <div
              className="card-canvas-frame"
              ref={frameRef}
              style={frameStyle}
              onPointerDown={onCanvasPointerDown}
              onClick={onCanvasClick}
              onDoubleClick={onCanvasDoubleClick}
              onContextMenu={onCanvasContextMenu}
            >
              <canvas ref={canvasRef} className="card-canvas-canvas" aria-label="بوم مستقیم ویرایش کارت" />
              {!playing && targetQuad && targetQuad.length === 4 ? (
                <svg className="card-canvas-selection" viewBox={`0 0 ${logicalFrame.width} ${logicalFrame.height}`} preserveAspectRatio="none" aria-label="دستگیره‌های انتخاب">
                  <polygon className="card-canvas-selection-outline" points={targetQuad.map((point) => `${point.x},${point.y}`).join(' ')} />
                  {selectedBlockQuads
                    .filter((entry) => entry.target.id !== selectedTarget.id)
                    .map((entry) => (
                      <polygon
                        key={`multi-${entry.target.id}`}
                        className="card-canvas-selection-outline is-multi"
                        points={entry.quad.map((point) => `${point.x},${point.y}`).join(' ')}
                      />
                    ))}
                  {handlesForSelection().map((handle) => {
                    const point = handlePoint(targetQuad, handle);
                    return (
                      <rect
                        key={handle}
                        className={`card-canvas-handle is-${handle}`}
                        x={point.x - handleSize / 2}
                        y={point.y - handleSize / 2}
                        width={handleSize}
                        height={handleSize}
                        rx={handleSize / 4}
                        onPointerDown={(event) => beginCanvasDrag('resize', selectedTarget, handle, event)}
                      ><title>تغییرِ اندازه با {handle}</title></rect>
                    );
                  })}
                  {advancedHandles ? (
                    <>
                      {(currentShape.kind === 'rect' || (currentShape.kind === 'crossfade' && currentShape.to.kind === 'rect'))
                        ? CARD_CORNER_HANDLES.map((handle) => {
                            const point = cornerHandlePoint(targetQuad, handle, handleSize * 1.5);
                            return (
                              <circle
                                key={`corner-${handle}`}
                                className={`card-canvas-corner-handle is-${handle}`}
                                cx={point.x}
                                cy={point.y}
                                r={handleSize * 0.55}
                                role="button"
                                aria-label={`گوشه ${handle}: کشیدن به داخل برای گردی و به بیرون برای چمفر`}
                                onPointerDown={(event) => beginCanvasDrag('corner', selectedTarget, handle, event)}
                              ><title>گردی (داخل) یا چمفر (خارج)</title></circle>
                            );
                          })
                        : null}
                      <circle
                        className="card-canvas-rotate-handle"
                        cx={rotateHandlePoint(targetQuad).x}
                        cy={rotateHandlePoint(targetQuad).y}
                        r={handleSize * 0.65}
                        onPointerDown={(event) => beginCanvasDrag('rotate', selectedTarget, undefined, event)}
                      ><title>چرخش با ماوس</title></circle>
                    </>
                  ) : null}
                </svg>
              ) : null}
              {editingText && editingBlock ? (
                <>
                <textarea
                  className="card-canvas-inline-text"
                  dir="rtl"
                  value={editingText.value}
                  aria-label="ویرایش متن روی بوم"
                  style={editingBounds ? {
                    left: `${(editingBounds.x / logicalFrame.width) * 100}%`,
                    top: `${(editingBounds.y / logicalFrame.height) * 100}%`,
                    width: `${(editingBounds.width / logicalFrame.width) * 100}%`,
                    height: `${(editingBounds.height / logicalFrame.height) * 100}%`,
                  } : undefined}
                  onPointerDown={(event) => event.stopPropagation()}
                  onDoubleClick={(event) => event.stopPropagation()}
                  onSelect={(event) => setTextSelection({ start: event.currentTarget.selectionStart, end: event.currentTarget.selectionEnd })}
                  onKeyUp={(event) => setTextSelection({ start: event.currentTarget.selectionStart, end: event.currentTarget.selectionEnd })}
                  onClick={(event) => setTextSelection({ start: event.currentTarget.selectionStart, end: event.currentTarget.selectionEnd })}
                  onChange={(event) => updateEditingText(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Escape') {
                      event.preventDefault();
                      cancelEditingText();
                    }
                    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
                      event.preventDefault();
                      onEndHistory?.();
                      setEditingText(null);
                    }
                  }}
                  onBlur={() => { onEndHistory?.(); setEditingText(null); }}
                  autoFocus
                />
                <button
                  type="button"
                  className="soft-btn card-canvas-inline-range"
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={createTextRangeFromSelection}
                ><PlusIcon size={12} /> هایلایت انتخاب به‌عنوان TextRange</button>
                </>
              ) : null}
              {editingTable && editingTableBlock && editingTableValue && editingTableBounds ? (
                <CanvasTableEditor
                  key={`${editingTable.cardId}:${editingTable.blockId}:${editingTable.row}:${editingTable.column}:${editingTable.header}`}
                  variant="card"
                  table={editingTableValue}
                  anchor={{
                    left: (editingTableBounds.x / logicalFrame.width) * 100,
                    top: (editingTableBounds.y / logicalFrame.height) * 100,
                    width: (editingTableBounds.width / logicalFrame.width) * 100,
                    height: (editingTableBounds.height / logicalFrame.height) * 100,
                  }}
                  initialRow={editingTable.row}
                  initialColumn={editingTable.column}
                  initialHeader={editingTable.header}
                  onChange={updateEditingTable}
                  onClose={closeEditingTable}
                  onUndo={onUndo}
                  onRedo={onRedo}
                />
              ) : null}
            </div>
          ) : (
            <div className="card-canvas-empty">
              <CubeIcon size={30} />
              <strong>بومِ کارت هنوز خالی است</strong>
              <span>با «+» یک کارت بساز یا یک قالب editable انتخاب کن.</span>
              <button type="button" className="primary-btn" onClick={addCard}><PlusIcon size={14} /> ساخت کارت تازه</button>
            </div>
          )}

          {card ? (
            <CanvasToolRail
              className="card-canvas-floating-tools"
              label="ابزارهای مستقیم بوم کارت"
              tools={[
                {
                  id: 'select',
                  label: 'انتخاب و جابه‌جایی',
                  icon: <TargetIcon size={16} />,
                  active: !playing,
                  onSelect: () => { setPlaying(false); setEditState('open'); },
                },
                {
                  id: 'text',
                  label: 'افزودن متن و ویرایش روی بوم',
                  icon: <TypeIcon size={16} />,
                  onSelect: () => {
                    const added = addBlockToCard('text');
                    if (added) {
                      onBeginHistory?.();
                      setEditingText({ cardId: card.id, blockId: added.id, initial: added.text ?? '', value: added.text ?? '' });
                    }
                  },
                },
                {
                  id: 'chart',
                  label: 'افزودن نمودار',
                  icon: <ChartIcon size={16} />,
                  onSelect: () => { addBlockToCard('chart'); },
                },
                {
                  id: 'image',
                  label: 'افزودن تصویر',
                  icon: <ImageIcon size={16} />,
                  onSelect: () => {
                    const added = addBlockToCard('image');
                    if (added) {
                      pendingImageRef.current = { cardId: card.id, blockId: added.id };
                      fileRef.current?.click();
                    }
                  },
                },
                {
                  id: 'table',
                  label: 'افزودن جدول',
                  icon: <TableIcon size={16} />,
                  onSelect: () => { addBlockToCard('table'); },
                },
              ]}
            >
              <CanvasElementPicker
                className="card-canvas-add-blocks"
                label="افزودن المان با پیش‌نمایش"
                icon={<PlusIcon size={16} />}
                choices={CARD_BLOCK_KINDS.flatMap((kind) => {
                  if (kind !== 'chart') {
                    return [{
                      id: kind,
                      label: blockLabel(kind),
                      description: 'درج روی بوم',
                      preview: <CardBlockPreview block={blockPreviewBlocks[kind]} theme={project.theme} accent={project.accent} media={project.media} />,
                      onSelect: () => { addBlockToCard(kind); },
                    }];
                  }
                  const base = blockPreviewBlocks.chart;
                  return (Object.keys(CHART_PICKER_LABELS) as CardChartKind[]).map((chartKind) => {
                    const previewBlock = chartBlockWithKind(base, chartKind);
                    return {
                      id: `chart-${chartKind}`,
                      label: CHART_PICKER_LABELS[chartKind],
                      description: 'درج روی بوم',
                      preview: <CardBlockPreview block={previewBlock} theme={project.theme} accent={project.accent} media={project.media} />,
                      onSelect: () => { addBlockToCard('chart', chartKind); },
                    };
                  });
                })}
              />
            </CanvasToolRail>
          ) : null}
        </div>
        {inspectorOpen && card ? (
          <aside className="card-canvas-inspector is-overlay" aria-label="تنظیمات انتخاب روی بوم">
              <header className="card-canvas-inspector-head">
                <strong>{selectedKey && selectedTrack ? 'مقدار keyframe' : selectedTarget.kind === 'card' ? 'تنظیمات کارت' : `بلوک · ${selectedBlock ? blockLabel(selectedBlock.kind) : ''}`}</strong>
                <button type="button" className="icon-btn" aria-label="بستن تنظیمات انتخاب" onClick={() => setInspectorOpen(false)}>✕</button>
              </header>
              <div className="card-canvas-inspector-body">
                {selectedKey && selectedTrack ? (
                  <>
                    <MotionValueEditor
                      property={selectedTrack.property}
                      value={selectedKey.value}
                      progressData={selectedTrack.target === 'block' && selectedTrack.property === 'progress' ? card?.blocks.find((entry) => entry.id === selectedTrack.targetId)?.progress : undefined}
                      onChange={patchSelectedKey}
                    />
                    <Field label="Easing پس از این keyframe"><Select value={selectedKey.easing ?? ''} onChange={(event) => patchTrack({ keys: selectedTrack.keys.map((key) => key.id === selectedKey.id ? { ...key, easing: event.target.value ? event.target.value as CardMotionEasing : undefined } : key) })}><option value="">همان ترک</option>{CARD_MOTION_EASINGS.map((easing) => <option key={easing} value={easing}>{EASING_LABELS[easing]}</option>)}</Select></Field>
                    <Slider label="مکان روی بازه" value={selectedKey.at} min={0} max={1} step={0.01} onChange={(at) => patchTrack({ keys: selectedTrack.keys.map((key) => key.id === selectedKey.id ? { ...key, at } : key) })} format={(value) => `${toFa(Math.round(value * 100))}٪`} />
                    <button type="button" className="soft-btn" disabled={selectedTrack.keys.length <= 1} onClick={() => { patchTrack({ keys: selectedTrack.keys.filter((key) => key.id !== selectedKey.id) }); setSelectedKeyId(''); }}><TrashIcon size={13} /> حذف keyframe</button>
                  </>
                ) : (
                  <>
                    {selectedTarget.kind === 'card' ? <Field label="نام کارت"><TextInput value={card.name} onChange={(event) => patchCard({ name: event.target.value })} /></Field> : null}
                    {selectedBlock ? (
                      <>
                        <Field label="نوع بلوک"><Select value={selectedBlock.kind} onChange={(event) => patchBlock({ kind: event.target.value as CardBlockKind })}>{CARD_BLOCK_KINDS.map((kind) => <option key={kind} value={kind}>{blockLabel(kind)}</option>)}</Select></Field>
                        {selectedBlock.kind === 'icon' ? <Field label="آیکون"><Select value={selectedBlock.icon ?? 'star'} onChange={(event) => patchBlock({ icon: event.target.value as CardBlock['icon'] })}>{CARD_GLYPHS.map((icon) => <option key={icon} value={icon}>{icon}</option>)}</Select></Field> : null}
                        {selectedBlock.kind === 'image' ? <><Field label="تصویر کتابخانه"><Select value={selectedBlock.mediaId ?? ''} onChange={(event) => patchBlock({ mediaId: event.target.value || null })}><option value="">بدون تصویر</option>{(project.media ?? []).filter((item) => item.kind !== 'video').map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</Select></Field><button type="button" className="soft-btn" onClick={() => { pendingImageRef.current = { cardId: card.id, blockId: selectedBlock.id }; fileRef.current?.click(); }}><PlusIcon size={13} /> افزودن تصویر جدید</button></> : null}
                      </>
                    ) : null}
                    <div className="card-canvas-inspector-grid">
                      <NumberControl label="X (%)" percent value={currentRect.x} onChange={(x) => patchVisual('rect', { ...currentRect, x })} />
                      <NumberControl label="Y (%)" percent value={currentRect.y} onChange={(y) => patchVisual('rect', { ...currentRect, y })} />
                      <NumberControl label="عرض (%)" percent min={0.01} max={4} value={currentRect.width} onChange={(width) => patchVisual('rect', { ...currentRect, width })} />
                      <NumberControl label="ارتفاع (%)" percent min={0.01} max={4} value={currentRect.height} onChange={(height) => patchVisual('rect', { ...currentRect, height })} />
                    </div>
                    <p className="field-hint card-canvas-effective-opacity">
                      شفافیت مؤثر {selectedTarget.kind === 'block' ? 'بلوک' : 'محتوا'} در این فریم: {toFa(Math.round(effectiveSelectionOpacity * 100))}٪
                      {' '}({selectedTarget.kind === 'block' ? 'کارت × محتوا × بلوک' : 'کارت × محتوا'})
                    </p>
                    {selectedSubpartState && effectiveSubpartOpacity != null ? <p className="field-hint card-canvas-effective-opacity">
                      شفافیت زیربخش «{selectedTrack?.subpartId}»: {toFa(Math.round(effectiveSubpartOpacity * 100))}٪ (کارت × محتوا × بلوک × زیربخش)
                    </p> : null}
                    <p className="field-hint">مقادیر ترک‌های کارت، بلوک و زیربخش در همین فریم sample می‌شوند. در Scene Director، فوکوس/dim/blur و opacity نمونهٔ صحنه جداگانه اعمال می‌شوند؛ guideهای انتخاب بخشی از شفافیت خروجی نیستند.</p>
                    <ColorControl label="رنگ" value={currentColor} onChange={(color) => patchVisual('color', color)} />
                    <Slider label="شفافیت" value={currentOpacity} min={0} max={1} step={0.01} onChange={(opacity) => patchVisual('opacity', opacity)} format={(value) => `${toFa(Math.round(value * 100))}٪`} />
                    {selectedTarget.kind === 'card' ? <Slider label="شفافیت محتوا" value={currentContentOpacity} min={0} max={1} step={0.01} onChange={(contentOpacity) => patchVisual('contentOpacity', contentOpacity)} format={(value) => `${toFa(Math.round(value * 100))}٪`} /> : null}
                    {selectedTarget.kind === 'card' ? <p className="field-hint">شفافیت محتوا فقط محتوای داخل بدنه را کم‌رنگ می‌کند؛ بدنه را نه.</p> : null}
                    <Slider label="گردی یکنواخت" value={currentRadius} min={0} max={0.5} step={0.01} onChange={(radius) => patchVisual('radius', radius)} format={(value) => `${toFa(Math.round(value * 100))}٪`} />
                    <Slider label="نرم‌کردن لبه (feather)" value={currentFeather} min={0} max={0.25} step={0.005} onChange={(feather) => patchVisual('feather', feather)} format={(value) => `${toFa(Math.round(value * 100))}٪`} />
                    <Field label="شکل"><ShapeSelect value={currentShape} onChange={(shape) => patchVisual('shape', shape)} /></Field>
                    {selectedBlock && (selectedBlock.kind === 'title' || selectedBlock.kind === 'text') ? (
                      <>
                        <Field label="متن بلوک">
                          <TextInput value={selectedBlock.text ?? ''} onChange={(event) => patchBlock({ text: event.target.value })} />
                        </Field>
                        <div className="card-builder-grid">
                        <NumberControl label="اندازه قلم (%)" percent min={0.015} max={1} step={0.005} value={selectedBlock.fontSize ?? 0.065} onChange={(fontSize) => patchBlock({ fontSize })} />
                        <NumberControl label="وزن قلم" min={100} max={900} step={100} value={selectedBlock.weight ?? 500} onChange={(weight) => patchBlock({ weight })} />
                        </div>
                      </>
                    ) : null}
                    {selectedBlock && (selectedBlock.kind === 'chart' || selectedBlock.kind === 'table' || selectedBlock.kind === 'radio' || selectedBlock.kind === 'toggle' || selectedBlock.kind === 'progress') ? (
                      <CardDataFields block={selectedBlock} onChange={patchBlock} />
                    ) : null}
                    {selectedBlock?.kind === 'progress' ? (
                      <div className="card-data-actions" aria-label="انیمیشن مقدار progress">
                        <button type="button" className="soft-btn" onClick={() => animateProgressValue('increase')}>افزایش مقدار · easeInOut</button>
                        <button type="button" className="soft-btn" onClick={() => animateProgressValue('decrease')}>کاهش مقدار · easeInOut</button>
                      </div>
                    ) : null}
                    {selectedSubpartIds.length ? (
                      <details className="card-data-advanced">
                        <summary>انیمیشن یک زیربخش</summary>
                        <div className="scene-director-row">
                          <Select value={activeSubpartMotionId} onChange={(event) => setSubpartMotionId(event.target.value)} aria-label="زیربخش برای انیمیشن">
                            {selectedSubpartIds.map((id) => <option key={id} value={id}>{id}</option>)}
                          </Select>
                          <button type="button" className="soft-btn" disabled={!activeSubpartMotionId} onClick={() => addSubpartTrack(activeSubpartMotionId)}>درج ترک ورود/خروج</button>
                        </div>
                      </details>
                    ) : null}
                    {selectedElementPackage ? (
                      <details className="card-data-advanced">
                        <summary>Element Package v{selectedElementPackage.version} · {selectedElementPackage.name}</summary>
                        <div className="scene-director-chips" aria-label="parts و states پکیج">
                          {selectedElementPackage.parts.map((part) => <span key={`part-${part.id}`}>part: {part.label}</span>)}
                          {selectedElementPackage.states.map((state) => <span key={`state-${state.id}`}>state: {state.label}</span>)}
                        </div>
                        <div className="card-data-actions" aria-label="recipeهای موشن پکیج">
                          {selectedElementPackage.motion.map((recipe) => <button key={recipe.id} type="button" className="soft-btn" onClick={() => useElementRecipe(recipe.id)}>{recipe.label}</button>)}
                        </div>
                      </details>
                    ) : null}
                    <details className="card-canvas-transform-details">
                      <summary>چرخش و مقیاس سه‌بعدی</summary>
                      <CardTransformEditor compact value={currentTransform} onChange={(transform) => patchVisual('transform', transform)} />
                    </details>
                    <div className="card-canvas-inspector-actions">
                      {selectedBlock ? <><button type="button" className="soft-btn" onClick={saveSelectedAsReusable}>ذخیره به‌عنوان منبع</button>{selectedBlock.sourceId ? <button type="button" className="soft-btn" onClick={resetSelectedOverrides}>بازنشانی overrideهای نمونه</button> : null}<button type="button" className="soft-btn" onClick={duplicateSelectedBlock}><CopyIcon size={13} /> تکرار</button><button type="button" className="icon-btn" title="بلوک بالاتر" aria-label="بلوک بالاتر" onClick={() => reorderSelectedBlock(-1)}><UpIcon size={14} /></button><button type="button" className="icon-btn" title="بلوک پایین‌تر" aria-label="بلوک پایین‌تر" onClick={() => reorderSelectedBlock(1)}><DownIcon size={14} /></button><button type="button" className="icon-btn icon-btn-danger" title="حذف بلوک" aria-label="حذف بلوک" onClick={removeSelectedBlock}><TrashIcon size={14} /></button></> : null}
                      <button type="button" className="soft-btn" onClick={() => addTrack(selectedTarget.kind === 'block' ? 'transform' : 'rect')}><PlusIcon size={13} /> ترک برای این انتخاب</button>
                    </div>
                  </>
                )}
              </div>
          </aside>
        ) : null}
      </div>

      <div className="card-canvas-playback">
        <button type="button" className="icon-btn" aria-label={playing ? 'توقف' : 'پخش'} disabled={!card} onClick={() => setPlaying((value) => !value)}>{playing ? <PauseIcon size={15} /> : <PlayIcon size={15} />}</button>
        <input className="range" type="range" min={0} max={duration} step={0.05} value={Math.min(time, duration)} onChange={(event) => { setPlaying(false); setTime(Number(event.target.value)); }} aria-label="زمان پیش‌نمایش کارت" />
        <span dir="ltr">{toFa(time.toFixed(2))} / {toFa(duration.toFixed(2))}</span>
        <span className="card-canvas-hint">کلیک = انتخاب/تعامل · drag = جابه‌جایی · Alt+drag روی progress = تغییر مقدار · مربع‌ها = اندازه</span>
      </div>

      <details className="card-canvas-motion-drawer">
        <summary>موشن، تایم‌لاین و recipeها <span>{toFa(selectedTracks.length)} ترک</span></summary>
      <div className="card-canvas-motion" ref={timelineRef}>
        <div className="card-canvas-motion-head">
          <strong>تایم‌لاین موشن</strong>
          <span>لبهٔ ترک = تغییر مدت · الماس = keyframe · کشیدن روی رuler = scrub</span>
          <button type="button" className="soft-btn" disabled={!card} onClick={() => addTrack()}><PlusIcon size={13} /> ترک برای انتخاب فعلی</button>
        </div>
        {selectedTrack ? (
          <div className="card-canvas-track-tools">
            <Select value={selectedTrack.id} onChange={(event) => { const track = selectedTracks.find((entry) => entry.id === event.target.value); if (track) selectTrack(track); }} aria-label="ترک انتخابی">
              {selectedTracks.map((track) => <option key={track.id} value={track.id}>{track.id} · {PROPERTY_LABELS[track.property]}</option>)}
            </Select>
            <Select value={`${selectedTrack.target}:${selectedTrack.targetId}:${selectedTrack.subpartId ?? ''}`} onChange={(event) => {
              const value = event.target.value;
              const first = value.indexOf(':');
              const second = value.indexOf(':', first + 1);
              const target = value.slice(0, first) as CardMotionTrack['target'];
              patchTrack({
                target,
                targetId: value.slice(first + 1, second < 0 ? undefined : second),
                ...(target === 'subpart' ? { subpartId: value.slice(second + 1) } : { subpartId: undefined }),
              });
            }} aria-label="هدف ترک">
              <option value={`card:${card?.id ?? ''}:`}>کارت</option>
              {card?.blocks.map((block) => <option key={block.id} value={`block:${block.id}:`}>بلوک · {blockLabel(block.kind)}</option>)}
              {subpartTargets.map((target) => <option key={`${target.blockId}/${target.id}`} value={`subpart:${target.blockId}:${target.id}`}>زیربخش · {target.id}</option>)}
            </Select>
            <Select value={selectedTrack.property} onChange={(event) => changeTrackProperty(event.target.value as CardMotionProperty)} aria-label="خاصیت ترک">
              {CARD_MOTION_PROPERTIES.filter((property) => selectedTrack.target !== 'subpart' || property !== 'feather').map((property) => <option key={property} value={property}>{PROPERTY_LABELS[property]}</option>)}
            </Select>
            <NumberControl label="شروع" min={0} max={3600} step={0.05} value={selectedTrack.start} onChange={(start) => patchTrack({ start })} />
            <NumberControl label="مدت" min={0.01} max={3600} step={0.05} value={selectedTrack.duration} onChange={(nextDuration) => patchTrack({ duration: nextDuration })} />
            <Select value={selectedTrack.easing} onChange={(event) => patchTrack({ easing: event.target.value as CardMotionEasing })} aria-label="easing ترک">
              {CARD_MOTION_EASINGS.map((easing) => <option key={easing} value={easing}>{EASING_LABELS[easing]}</option>)}
            </Select>
            <Select
              value={selectedTrack.loop?.mode ?? 'once'}
              aria-label="تکرار موشن"
              onChange={(event) => {
                const mode = event.target.value as NonNullable<CardMotionTrack['loop']>['mode'];
                patchTrack({ loop: mode === 'once' ? undefined : { mode, count: mode === 'finite' ? Math.max(2, selectedTrack.loop?.count ?? 2) : 1, yoyo: selectedTrack.loop?.yoyo ?? false } });
              }}
            >
              <option value="once">یک‌بار</option>
              <option value="finite">تعداد مشخص</option>
              <option value="infinite">بی‌نهایت</option>
            </Select>
            {(selectedTrack.loop?.mode === 'finite' || selectedTrack.loop?.mode === 'infinite') ? (
              <>
                {selectedTrack.loop!.mode === 'finite' ? <NumberControl label="تعداد اجرا" min={1} max={1000} step={1} value={selectedTrack.loop!.count} onChange={(count) => patchTrack({ loop: { ...selectedTrack.loop!, count: Math.round(count) } })} /> : null}
                <label className="card-canvas-loop-yoyo"><input type="checkbox" checked={selectedTrack.loop!.yoyo} onChange={(event) => patchTrack({ loop: { ...selectedTrack.loop!, yoyo: event.target.checked } })} /> رفت‌وبرگشت</label>
              </>
            ) : null}
            <button type="button" className="soft-btn" onClick={addKey}><PlusIcon size={12} /> keyframe</button>
            <button type="button" className="icon-btn icon-btn-danger" title="حذف ترک" aria-label="حذف ترک" onClick={() => { commitCard(card!, selectedTracks.filter((track) => track.id !== selectedTrack.id)); setSelectedTrackId(''); setSelectedKeyId(''); }}><TrashIcon size={14} /></button>
          </div>
        ) : null}
        <div className="card-canvas-timeline-ruler" onPointerDown={beginScrub} aria-label="کشیدن برای scrub موشن">
          <span>۰s</span><span>{toFa((duration / 2).toFixed(1))}s</span><span>{toFa(duration.toFixed(1))}s</span>
          <i className="card-canvas-playhead" style={{ left: `${(Math.min(time, duration) / duration) * 100}%` }} />
        </div>
        <div className="card-canvas-tracks">
          {selectedTracks.length ? selectedTracks.map((track) => (
            <div className="card-canvas-track-row" key={track.id}>
              <span className="card-canvas-track-label" dir="rtl">{track.target === 'card' ? 'کارت' : track.target === 'subpart' ? `زیربخش ${track.subpartId ?? ''}` : 'بلوک'} · {PROPERTY_LABELS[track.property]}{track.loop ? ' · ↻' : ''}</span>
              <div className="card-canvas-track-lane" dir="ltr">
                <div
                  className={`card-canvas-track-bar${selectedTrack?.id === track.id ? ' is-active' : ''}`}
                  style={{ left: `${(track.start / duration) * 100}%`, width: `${Math.max(1, (motionTrackDuration(track) / duration) * 100)}%` }}
                  role="button"
                  tabIndex={0}
                  aria-label={`${PROPERTY_LABELS[track.property]}؛ برای انتخاب و جابه‌جایی کلیک کن`}
                  onPointerDown={(event) => beginTimelineDrag(track, 'move', undefined, event)}
                  onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') selectTrack(track); }}
                >
                  <span className="card-canvas-track-resize is-start" onPointerDown={(event) => beginTimelineDrag(track, 'start', undefined, event)} />
                  <span className="card-canvas-track-resize is-end" onPointerDown={(event) => beginTimelineDrag(track, 'end', undefined, event)} />
                  <span className="card-canvas-track-name">{PROPERTY_LABELS[track.property]}</span>
                  {track.keys.flatMap((key) =>
                    Array.from({ length: motionPassCount(track) }, (_, pass) => {
                      const keyTime = motionKeyTime(track, key.at, pass);
                      const passPosition = (keyTime - track.start) / Math.max(0.000001, motionTrackDuration(track));
                      return (
                        <button
                          type="button"
                          key={`${key.id}:${pass}`}
                          className={`card-canvas-keyframe${selectedKeyId === key.id ? ' is-active' : ''}`}
                          style={{ left: `${passPosition * 100}%` }}
                          aria-label={`keyframe در ${toFa(keyTime.toFixed(2))} ثانیه`}
                          title={`${toFa(keyTime.toFixed(2))}s · برای ویرایش مقدار روی بوم انتخاب کن`}
                          onPointerDown={(event) => beginTimelineDrag(track, 'key', key.id, event, pass)}
                          onClick={(event) => {
                            event.stopPropagation();
                            if (suppressTimelineClickRef.current) return;
                            selectKey(track, key.id, pass);
                          }}
                        />
                      );
                    }),
                  )}
                </div>
              </div>
            </div>
          )) : <div className="card-canvas-no-tracks">برای شروع، «ترک برای انتخاب فعلی» را بزن یا یکی از recipeهای زیر را درج کن.</div>}
        </div>
      </div>

      <CanvasPopover label="Motion" className="card-canvas-recipe-picker" disabled={!card}>
        {(close) => (
          <div className="card-canvas-recipe-rail card-canvas-recipe-popover" aria-label="recipeهای editable">
            <span>Recipeهای editable:</span>
            {CARD_RECIPES.map((recipe) => <button key={recipe.id} type="button" className="chip-btn" disabled={!card} onClick={() => { useCardRecipe(recipe.id); close(); }} title={recipe.note}>{recipe.name}</button>)}
            <span>Loop:</span>
            {LOOP_RECIPES.map((recipe) => <button key={recipe.id} type="button" className="chip-btn" disabled={!card || !selectedBlock} onClick={() => { useLoopRecipe(recipe.id); close(); }} title={recipe.note}>{recipe.name}</button>)}
            <Select value="" onChange={(event) => { if (event.target.value) { useFxKit(event.target.value); close(); } }} aria-label="درج کیت FX">
              <option value="">درج کیت FX…</option>
              {fxKits.map((kit) => <option key={kit.id} value={kit.id}>{kit.name}</option>)}
            </Select>
          </div>
        )}
      </CanvasPopover>
      </details>

      <details className="card-canvas-library">
        <summary>قالب‌ها و کتابخانهٔ موشن (ویدیو فقط مرجع بصری)</summary>
        <div className="card-canvas-library-body">
          <div className="card-canvas-library-row">
            <strong>موارد قابل استفادهٔ مجدد</strong>
            <span>تعریف یک‌بار · مرجع در چند کارت · override فقط برای همان نمونه</span>
          </div>
          <div className="card-canvas-library-row">
            <button type="button" className="soft-btn" disabled={!selectedBlock} onClick={saveSelectedAsReusable}>ذخیرهٔ بلوک انتخابی به‌عنوان منبع</button>
            <Select value="" onChange={(event) => { const item = reusableItems.find((entry) => entry.id === event.target.value); if (item) insertReusable(item); }} aria-label="درج منبع قابل استفاده مجدد" disabled={!card || !reusableItems.length}>
              <option value="">درج مرجع در کارت فعلی…</option>
              {reusableItems.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </Select>
          </div>
          {reusableProblems.length ? <div className="field-hint card-canvas-reusable-warnings" role="status">{reusableProblems.map((problem) => <div key={problem}>{problem}</div>)}</div> : null}
          {reusableItems.map((item) => {
            const source = resolveCardBlock(item.definition, reusableItems);
            return (
              <details className="card-canvas-reusable-item" key={item.id}>
                <summary><strong>{item.name}</strong><small dir="ltr">{item.id}</small></summary>
                <div className="card-canvas-reusable-item-body">
                  <Field label="نام منبع"><TextInput value={item.name} onChange={(event) => patchReusableSource(item, { name: event.target.value })} /></Field>
                  {item.definition.sourceId ? (
                    <div className="card-canvas-inspector-actions">
                      <span className="field-hint">تعریف این منبع از «{reusableItems.find((entry) => entry.id === item.definition.sourceId)?.name ?? item.definition.sourceId}» ارث می‌برد.</span>
                      <button type="button" className="soft-btn" onClick={() => detachReusableAlias(item)}>جداسازی تعریف از مرجع</button>
                    </div>
                  ) : (
                    <Field label="ارجاع سلسله‌مراتبی تعریف">
                      <Select
                        value=""
                        aria-label={`ساخت alias برای ${item.name}`}
                        onChange={(event) => {
                          const target = reusableItems.find((entry) => entry.id === event.target.value);
                          if (target) patchReusableAlias(item, target);
                        }}
                      >
                        <option value="">تبدیل تعریف به مرجع دیگر…</option>
                        {reusableItems.filter((candidate) =>
                          candidate.id !== item.id &&
                          resolveCardBlock(candidate.definition, reusableItems).kind === source.kind &&
                          !reusableAliasCreatesCycle(reusableItems, item.id, candidate.id),
                        ).map((candidate) => <option key={candidate.id} value={candidate.id}>{candidate.name}</option>)}
                      </Select>
                    </Field>
                  )}
                  {(source.kind === 'title' || source.kind === 'text') ? <Field label="متن تعریف منبع"><TextInput value={source.text ?? ''} onChange={(event) => patchReusableSource(item, { definition: { text: event.target.value } })} /></Field> : null}
                  <ColorControl label="رنگ تعریف منبع" value={source.color} onChange={(color) => patchReusableSource(item, { definition: { color } })} />
                  <Slider label="شفافیت تعریف منبع" value={source.opacity} min={0} max={1} step={0.01} onChange={(opacity) => patchReusableSource(item, { definition: { opacity } })} format={(value) => `${toFa(Math.round(value * 100))}٪`} />
                  <div className="card-canvas-inspector-grid">
                    <NumberControl label="X منبع (%)" percent value={source.rect.x} onChange={(x) => patchReusableSource(item, { definition: { rect: { ...source.rect, x } } })} />
                    <NumberControl label="Y منبع (%)" percent value={source.rect.y} onChange={(y) => patchReusableSource(item, { definition: { rect: { ...source.rect, y } } })} />
                    <NumberControl label="عرض منبع (%)" percent min={0.01} max={4} value={source.rect.width} onChange={(width) => patchReusableSource(item, { definition: { rect: { ...source.rect, width } } })} />
                    <NumberControl label="ارتفاع منبع (%)" percent min={0.01} max={4} value={source.rect.height} onChange={(height) => patchReusableSource(item, { definition: { rect: { ...source.rect, height } } })} />
                  </div>
                  {source.kind === 'chart' || source.kind === 'table' || source.kind === 'radio' || source.kind === 'toggle' || source.kind === 'progress' ? <CardDataFields block={source} onChange={(definition) => patchReusableSource(item, { definition })} /> : null}
                  <div className="card-canvas-inspector-actions">
                    <button type="button" className="soft-btn" disabled={!card} onClick={() => insertReusable(item)}>درج مرجع</button>
                    <button type="button" className="soft-btn" disabled={!selectedBlock || selectedBlock.kind !== source.kind} onClick={() => linkSelectedToReusable(item)}>تبدیل بلوک انتخابی به این مرجع</button>
                    <button type="button" className="icon-btn icon-btn-danger" aria-label={`حذف منبع ${item.name}`} onClick={() => removeReusable(item)}><TrashIcon size={13} /></button>
                  </div>
                </div>
              </details>
            );
          })}
          <div className="card-canvas-library-row">
            <Select value="" onChange={(event) => { const template = (project.cardTemplates ?? []).find((entry) => entry.id === event.target.value); if (template) applyTemplate(template); }} aria-label="اعمال قالب کارت">
              <option value="">اعمال قالب ذخیره‌شده…</option>
              {(project.cardTemplates ?? []).map((template) => <option key={template.id} value={template.id}>{template.name}</option>)}
            </Select>
            <button type="button" className="soft-btn" disabled={!card} onClick={saveTemplate}>ذخیرهٔ کارت فعلی به‌عنوان قالب</button>
          </div>
          {(project.cardTemplates ?? []).length ? <div className="card-canvas-template-list">{project.cardTemplates?.map((template) => <div key={template.id}><span>{template.name} · {toFa(template.tracks.length)} ترک</span><button type="button" className="icon-btn icon-btn-danger" aria-label={`حذف قالب ${template.name}`} onClick={() => onChangeProject({ cardTemplates: project.cardTemplates?.filter((entry) => entry.id !== template.id) })}><TrashIcon size={13} /></button></div>)}</div> : null}
          <div className="card-canvas-library-row"><strong>سبک‌های موشن</strong><span>درج recipe، نه تبدیلِ ویدیو به کد</span></div>
          <div className="card-canvas-example-list">
            {MOTION_EXAMPLES.slice(0, 12).map((example) => <div key={example.id}><span><strong>{example.name}</strong><small>{ASPECT_LABELS[exampleRecipe(example.shape)]} · {example.look}{example.video ? ` · reference: ${example.video}` : ''}</small></span><button type="button" className="soft-btn" disabled={!card} onClick={() => useMotionExample(example)}>درج recipe</button></div>)}
          </div>
        </div>
      </details>
      {selectedScene ? (
        <details className="card-canvas-director-drawer">
          <summary>ابزارهای صحنه و Scene Director</summary>
          <SceneDirectorPanel
            project={project}
            scene={selectedScene}
            onChangeScene={onChangeScene}
            onNotify={onNotify}
            sceneTime={sceneTime}
          />
        </details>
      ) : null}
      <input ref={fileRef} type="file" accept="image/*" hidden onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ''; void uploadImage(file); }} />
      {cardMenu ? (
        <CanvasContextMenu
          x={cardMenu.x}
          y={cardMenu.y}
          label="عملیات کارت"
          onClose={() => setCardMenu(null)}
          items={[
            {
              id: 'edit-selection',
              label: 'تنظیمات انتخاب',
              icon: <TypeIcon size={13} />,
              onSelect: () => setInspectorOpen(true),
            },
            ...(cardMenu.target.kind === 'block' ? [
              {
                id: 'duplicate-block',
                label: 'تکرار بلوک',
                icon: <CopyIcon size={13} />,
                onSelect: () => duplicateBlockById(cardMenu.target.id),
              },
              {
                id: 'delete-block',
                label: 'حذف بلوک',
                icon: <TrashIcon size={13} />,
                danger: true,
                onSelect: () => removeBlockById(cardMenu.target.id),
              },
            ] : [
              {
                id: 'duplicate-card',
                label: 'تکرار کارت',
                icon: <CopyIcon size={13} />,
                onSelect: () => { if (card?.id === cardMenu.target.id) duplicateCard(); },
              },
              {
                id: 'delete-card',
                label: 'حذف کارت',
                icon: <TrashIcon size={13} />,
                danger: true,
                onSelect: () => { if (card?.id === cardMenu.target.id) removeSelectedCard(); },
              },
            ]),
          ]}
        />
      ) : null}
    </section>
  );
}

/** پنلِ کنار فقط راهنمای کوتاه و فایلِ پروژه است؛ ویرایش اصلی روی canvas است. */
export function CardBuilderSidebar({
  project,
  onExportJson,
  onImportJson,
  onClose,
}: {
  project: Project;
  onExportJson: () => void;
  onImportJson: () => void;
  onClose: () => void;
}) {
  return (
    <div className="panel-section card-canvas-sidebar">
      <div className="panel-title"><CubeIcon size={16} /> Card Canvas <span className="version-pill" dir="ltr">v2</span></div>
      <p className="field-hint">انتخاب، جابه‌جایی، resize و چرخش مستقیم روی بوم؛ تایم‌لاین موشن هم با ماوس editable است.</p>
      <p className="field-hint">{toFa(project.cardBuilder?.cards.length ?? 0)} کارت · {toFa(project.cardTemplates?.length ?? 0)} قالب ذخیره‌شده</p>
      <button type="button" className="soft-btn" onClick={onClose}>بازگشت به ویرایش صحنه</button>
      <button type="button" className="soft-btn" onClick={onExportJson}><DownloadIcon size={14} /> خروجی JSON پروژه</button>
      <button type="button" className="soft-btn" onClick={onImportJson}>بارگذاری پروژه JSON</button>
      <p className="field-hint">recipeها و قالب‌ها editable می‌مانند؛ video/mp4 فقط مرجع بصری است و به کد تبدیل نمی‌شود.</p>
    </div>
  );
}
