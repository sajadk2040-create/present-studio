import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { FxLayer, NarrationSettings, Project, Scene, SceneKind } from './types';
import { createDemoProject } from './data/demo';
import {
  DEFAULT_SCENE_TEMPLATES,
  autoDuration,
  clearStoredProject,
  duplicateScene,
  loadStoredProject,
  normalizeProject,
  serializeProject,
  sceneSpans,
  spanIndexAt,
  storeProject,
} from './lib/timeline';
import { STAGE_H, STAGE_W, StageRenderer, loadProvinces, type ProvinceData } from './lib/renderer';
import { isDarkTheme } from './lib/themes';
import { APP_VERSION } from './lib/version';
import {
  TILE_SOURCES,
  activeSourceLabel,
  countReadyTiles,
  getBlockedSources,
  installBundleSource,
  preloadTiles,
  probeSources,
  setBlockedSources,
  setPreferredSource,
  tileCache,
} from './lib/tiles';
import { loadTileBundle } from './lib/tileBundle';
import { isTileStoreAvailable, storedTileStats } from './lib/tileStore';

import {
  ezafeEnabled,
  hasSpeechOverride,
  narrator,
  type NarratorInfo,
  type SpeechPiece,
} from './lib/narration';
import { routing } from './lib/routing';
import { usePlayer } from './hooks/usePlayer';
import { useWorkspaceLayout } from './hooks/useWorkspaceLayout';
import { useProjectHistory } from './hooks/useProjectHistory';
import {
  dropLegacyShared,
  learnPatterns,
  loadGlobalLexicon,
  migrateLexiconOnce,
  sanitizeLexicon,
  saveGlobalLexicon,
} from './lib/lexicon';
import { communityLexicon, refreshCommunity } from './lib/communityLexicon';
import { Stage } from './components/Stage';
import { Transport } from './components/Transport';
import { Timeline } from './components/Timeline';
import { LayerEditor } from './components/SceneLayerRows';
import { useSceneThumbs } from './components/SceneThumbs';
import { SceneLayers } from './components/SceneLayers';
import {
  alignSpatialItems,
  distributeSpatialItems,
  normalizeSpatial,
  SPATIAL_ITEM_MOVE,
} from './lib/spatial';
import {
  applyLayoutPreset,
  applyPresetToProject,
  builtinPresetsFor,
  createPresetInProject,
  adoptPresetIntoProject,
  applyDefaultPreset,
  clearPresetsForKind,
  deleteLayoutPreset,
  exportPresetsJson,
  importPresetsJson,
  isBuiltinPreset,
  itemCountOf,
  lockPresetPositions,
  moveLayoutPreset,
  presetsFor,
  readLegacyPresets,
  renameLayoutPreset,
  presetShortcutIndex,
  resetOffsetsForKind,
  withDefaultPreset,
  type LayoutPreset,
} from './lib/layoutPresets';
import {
  isItemLocked,
  itemRotationOf,
  layerOffset,
  MOVABLE_ITEM_KINDS,
  reorderSceneItems,
  sceneLayers,
  withItemLock,
  withItemOffset,
  withItemRotation,
  withItemScale,
  withLayerOffset,
  withOverlayPatch,
  type SceneLayer,
} from './lib/layers';
import { StageToolbar } from './components/StageToolbar';
import { CanvasContextMenu, CanvasToolRail } from './components/CanvasUi';
import type { StageSelectionBox } from './components/StageSelection';
import { fixedEdgeResizeOffset, sceneBoxToFramePercent, type StageDirectBox, type StageDirectHandle } from './lib/stageDirect';
import { InlineTextEditor } from './components/InlineTextEditor';
import { CanvasTableEditor } from './components/CanvasTableEditor';
import { textTargetAt, type TextField } from './lib/textFields';
import { resolveTextHit } from './lib/textPick';
import { SceneList } from './components/SceneList';
import {
  ElementsPanel,
  OverlayElementPicker,
  SceneTemplateElementPicker,
  WidgetElementPicker,
  OVERLAY_MIME,
  TEMPLATE_MIME,
  WIDGET_MIME,
} from './components/ElementsPanel';
import { widgetDemo } from './lib/widgets';
import { normalizeOverlays, overlayAt, overlayId } from './lib/overlays';
import { buildSceneTemplate, type SceneTemplateId } from './lib/sceneTemplates';
import type { BoardScene, OverlayKind, TableData, WidgetKind } from './types';
import { Inspector } from './components/Inspector';
import { NarrationPanel, ProjectPanel } from './components/SidePanels';
import { CardBuilderPanel, CardBuilderSidebar } from './components/CardBuilderPanel';
import { ExportModal } from './components/ExportModal';
import { QualityModal } from './components/QualityModal';
import { PresenterPanel } from './components/PresenterPanel';
import { CoverModal } from './components/CoverModal';
import { StylePreview } from './components/StylePreview';
import { readShellMode, shellTokens, writeShellMode, type ShellMode } from './lib/shellTheme';
import { autoScheduleProject } from './lib/fxAuto';
import { presenterState, upcomingScenes } from './lib/presenter';
import { auditProject, qualityToText } from './lib/quality';
import {
  moveBlock,
  normalizeSceneLayout,
  supportsLayout,
  toggleBlockLock,
  withHeaderOffset,
  type LayoutBlock,
  type Offset,
} from './lib/layout';
import { aspectDef, normalizeAspect, type AspectId } from './lib/aspect';
import { normalizeCaptionStyle, type CaptionStyle } from './lib/caption';
import {
  effectiveBpm,
  normalizeBeats,
  snapDurationsToBars,
  type BeatSettings,
} from './lib/beats';
import { HelpModal } from './components/HelpModal';
import { PresetGallery } from './components/PresetGallery';
import { SelectionInspector } from './components/SelectionInspector';
import { MultiSelectionInspector } from './components/MultiSelectionInspector';
import { normalizeMotion } from './lib/motion';
import { ImportTextModal } from './components/ImportTextModal';
import { StreetPicker, type PickedPoint } from './components/StreetPicker';
import { ErrorBoundary } from './components/ErrorBoundary';
import { CITIES, CITY_MAP } from './data/cities';
import { toFa } from './lib/timeline';
import { selectionContext } from './lib/selectionContext';
import { revealForLayer, targetStartTime } from './lib/layerTargets';
import { keyframeTimes, type Keyframe } from './lib/keyframes';
import { mergeByName } from './lib/kitBundle';
import { applyProjectTheme } from './lib/projectTheme';
import {
  applyProjectStyle,
  captureProjectStyle,
  readProjectStyles,
  removeProjectStyle,
  upsertProjectStyle,
  writeProjectStyles,
  type ProjectStyle,
} from './lib/projectStyle';
import {
  makeLookKit,
  readLookKits,
  removeLookKit,
  styleKeyForTarget,
  upsertLookKit,
  writeLookKits,
  type LookKit,
} from './lib/lookKits';
import { fxTrackSpan } from './lib/fxTrack';
import { fxLayersFor } from './lib/fxStack';
import { fxTargetLabel } from './lib/fxParts';
import {
  applyLook,
  applySceneLook,
  captureSceneLook,
  type SceneLook,
  captureLook,
  lookIsEmpty,
  readLookClip,
  writeLookClip,
  type LookPasteMode,
  type LookSnapshot,
} from './lib/lookClip';
import { textKeyFor } from './lib/selectionContext';
import { LOAD_STAGE_LABELS, localTts } from './lib/localTts';
import { normalizeAudioTrack, normalizeClip, type ClipAudioTrack } from './lib/clip';
import type { LoopRegion } from './lib/loop';
import type { FocusScene, MapScene, MediaItem } from './types';
import { KIND_LABEL, KindIcon } from './components/primitives';
import {
  ChartIcon,
  CloseIcon,
  CopyIcon,
  CubeIcon,
  DownloadIcon,
  HelpIcon,
  ListIcon,
  LockIcon,
  MapIcon,
  MicIcon,
  SparkIcon,
  TypeIcon,
  FileIcon,
  MinusIcon,
  PlusIcon,
  TrashIcon,
  UnlockIcon,
  WarningIcon,
  UndoIcon,
  RedoIcon,
  RestartIcon,
} from './components/icons';

/**
 * فوکس پیش‌فرض صحنه‌های داشبورد (۱٫۹۴٫۰): «محو» به‌صورت بلور و دنبال کارت
 * فعال؛ همان چیزی که در نمونه‌ها یک کارت را تیز و بقیه را تار نشان می‌داد.
 */
const DEFAULT_FOCUS_BLUR = {
  x: 0.5,
  y: 0.5,
  radius: 0.28,
  strength: 0.85,
  mode: 'blur' as const,
  follow: 'auto' as const,
};

type Tab = 'scenes' | 'elements' | 'scene' | 'cards' | 'project' | 'narration';

const TAB_ICONS: Record<Tab, typeof MapIcon> = {
  scenes: ListIcon,
  elements: ChartIcon,
  scene: TypeIcon,
  cards: CubeIcon,
  project: FileIcon,
  narration: MicIcon,
};

const TAB_LABELS: Record<Tab, string> = {
  scenes: 'صحنه‌ها',
  elements: 'المان‌ها',
  scene: 'صحنه',
  cards: 'کارت‌ها',
  project: 'پروژه',
  narration: 'نریشن',
};

/**
 * قطعه‌های نریشن پروژه (از ۱٫۷۸٫۰): صحنه‌هایی که متن دستیِ صدا دارند بدون
 * پیش‌پردازش و دقیقاً همان‌طور که کاربر نوشته خوانده می‌شوند؛ بقیه مثل قبل.
 */
/**
 * موتور مدل درون‌مرورگر انتخاب شده ولی مدلش هنوز ذخیره نشده است؟ (۱٫۹۲٫۰)
 * پیش‌پردازش خودکار نباید دانلود ۶۳ مگابایتی را بی‌اجازه شروع کند.
 */
function needsLocalModel(project: Project): boolean {
  return project.narration.engine === 'local' && !localTts.getInfo().prepared;
}

function narrationPieces(project: Project): SpeechPiece[] {
  return project.scenes.map((scene) => {
    // صحنه‌ای که نریشنش خاموش است هیچ قطعه‌ای برای ساخت صدا ندارد (۲٫۰٫۵۷)
    if (scene.narrationOff) return '';
    return hasSpeechOverride(scene)
      ? { text: (scene.speechOverride ?? '').trim(), raw: true }
      : scene.narration;
  });
}

export default function App() {
  // الگوهای چیدمانِ ۱٫۹۹٫۶ که در مرورگر مانده‌اند، یک‌بار به فایل پروژه می‌آیند
  const [initial] = useState(() => {
    const loaded = loadStoredProject(createDemoProject());
    if (loaded.project.layoutPresets?.length) return loaded;
    const legacy = readLegacyPresets();
    if (!legacy.length) return loaded;
    return { ...loaded, project: { ...loaded.project, layoutPresets: legacy } };
  });
  const {
    project,
    setProject,
    beginTransaction: beginProjectTransaction,
    endTransaction: endProjectTransaction,
    undo: undoProject,
    redo: redoProject,
    canUndo: canUndoProject,
    canRedo: canRedoProject,
  } = useProjectHistory(initial.project);
  const [restored] = useState(initial.restored);
  const [selectedId, setSelectedId] = useState(
    initial.project.scenes[0]?.id ?? '',
  );
  const [tab, setTab] = useState<Tab>('scenes');
  /** کشیدن یک المان روی صحنه (۱٫۹۴٫۰) */
  const [widgetDrop, setWidgetDrop] = useState(false);
  const [present, setPresent] = useState(false);
  /** Layout is deliberately independent from selection and inline editing. */
  const {
    panelOpen,
    panelFloating,
    panelFloatingSide,
    panelWidth,
    isResizing,
    workspaceStyle,
    setPanelOpen,
    setPanelFloating,
    setPanelFloatingSide,
    beginPanelResize,
    resizePanelBy,
    resetPanelWidth,
  } = useWorkspaceLayout();
  /**
   * وقتی انتخاب، پنلِ جمع‌شده را باز می‌کند، پنل روی لبه شناور می‌شود.
   * اگر پنل در جریانِ grid قرار می‌گرفت، عرضِ بوم و قابِ نمایش تغییر می‌کرد و
   * دوبار کلیک قبل از کامل‌شدن، زیرِ اشاره‌گر جابه‌جا می‌شد.
   */
  const panelOpenRef = useRef(panelOpen);
  panelOpenRef.current = panelOpen;
  /** نقطهٔ کلیکِ بوم برای اینکه پنلِ شناور روی همان نقطه نبشیند. */
  const stageSelectionClientX = useRef<number | null>(null);
  const [exportOpen, setExportOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [qualityOpen, setQualityOpen] = useState(false);
  const [coverOpen, setCoverOpen] = useState(false);
  /** سبکی که پیش‌نمایش می‌شود (۲٫۳۳٫۰)؛ پروژه تا «اعمال» دست نمی‌خورد */
  const [stylePreview, setStylePreview] = useState<ProjectStyle | null>(null);
  /** پوستهٔ قابِ برنامه (۲٫۳۶٫۰): خودکار با پوستهٔ پروژه، یا دستِ کاربر */
  const [shellMode, setShellMode] = useState<ShellMode>(() => readShellMode());
  /** حالت تمرین: خاموش، داخل برنامه، یا در پنجره‌ی دوم */
  const [presenter, setPresenter] = useState<'off' | 'inline' | 'window'>('off');
  const [presenterWin, setPresenterWin] = useState<Window | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [presetsOpen, setPresetsOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [provinces, setProvinces] = useState<ProvinceData | null>(null);
  const [mapError, setMapError] = useState<string | null>(null);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [info, setInfo] = useState<NarratorInfo>(narrator.getInfo());
  /** وضعیتِ مدلِ گفتارِ درون‌مرورگر (۲٫۱٫۸): آماده‌سازی خودکار از همان آغاز */
  const [localModel, setLocalModel] = useState(() => localTts.getInfo());
  const modelWarmRef = useRef(false);
  /** یک‌بار در هر نشست توضیح می‌دهیم که چرا صدا رباتیک است (۲٫۱٫۱۱) */
  const robotHintRef = useRef(false);
  const [picking, setPicking] = useState<null | { mode: 'map' | 'focus'; sceneId: string }>(null);
  /**
   * دستگیره‌های چیدمان روی پیش‌نمایش همیشه حاضرند (۲٫۰٫۵۶)؛ این فقط برای
   * پنهان‌کردنِ موقتِ آن‌هاست وقتی کاربر می‌خواهد صحنه را تمیز ببیند.
   */
  /**
   * دستگیره‌های «عنوان» و «محتوا» روی بوم (۲٫۰٫۶۱). خواستهٔ کاربر: «پس از
   * انتخابِ ردیف در تایم‌لاین دکمهٔ محتوا و عنوان ظاهر می‌شود که این هم جالب
   * نیست». پس پیش‌فرض پنهان‌اند و فقط با کلیدِ «نمایشِ دستگیره‌ها» در نوارِ
   * بالای بوم می‌آیند؛ خودِ جابه‌جاییِ مستقل هم از همان کلید انجام می‌شود.
   */
  const [layoutHandlesHidden, setLayoutHandlesHidden] = useState(true);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rendererRef = useRef<StageRenderer | null>(null);
  /** Stage می‌تواند بین تبِ کارت و صحنه از DOM جدا شود؛ رندرر باید با همان canvas تازه متصل بماند. */
  const rendererCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageColumnRef = useRef<HTMLDivElement | null>(null);
  const importRef = useRef<HTMLInputElement | null>(null);
  const presetFileRef = useRef<HTMLInputElement | null>(null);
  const toastTimer = useRef<number | null>(null);
  const learnSigRef = useRef('');

  const spans = useMemo(() => sceneSpans(project), [project]);
  /** لایه‌ی انتخاب‌شده در تایم‌لاین همان صحنه (۱٫۹۹٫۰) */
  const [selectedLayers, setSelectedLayers] = useState<string[]>([]);
  const [stageMenu, setStageMenu] = useState<{ x: number; y: number; hit: string | null } | null>(null);
  /** ویرایش محتوای آیتم روی خود بوم (۲٫۰٫۰) */
  /**
   * ویرایشِ مستقیمِ بوم همیشه روشن است (۲٫۰٫۵۸). خواستهٔ کاربر: «برای جابه‌جاییِ
   * المان‌های صحنه دکمه اضافه نشه و همان المان را جابه‌جا کنیم مثل محیط canvas».
   * پس کلیدِ «ویرایش روی بوم» برداشته شد و درگ/انتخابِ آیتم‌ها بی‌شرط کار می‌کند.
   */
  /** کشیدن مستقیم یک آیتم سه‌بعدی روی بوم (۱٫۹۹٫۱) */
  const itemDrag = useRef<{
    id: string;
    mode: 'spatial' | 'offset';
    moved: boolean;
    frame: number;
    /** مختصات پایه‌ی همه‌ی آیتم‌های انتخاب‌شده، برای جابه‌جایی گروهی */
    group: Array<{ index: number; base: { x: number; y: number } }>;
  } | null>(null);
  /** کشیدنِ المان رویدادی؛ مختصات x/y خودِ overlay در واحد ۰ تا ۱ ذخیره می‌شود. */
  const overlayDrag = useRef<{
    id: string;
    index: number;
    start: { x: number; y: number };
    base: { x: number; y: number };
    moved: boolean;
    frame: number;
  } | null>(null);
  const justDragged = useRef(false);
  /** نقطهٔ آغازِ کشیدنِ المان روی بوم؛ برای تشخیص «انداختن روی کارتِ دیگر» (۲٫۱٫۴) */
  const itemDragStart = useRef<{ x: number; y: number } | null>(null);
  const stagePointerShift = useRef(false);
  /**
   * کشیدنِ عنوان/زیرعنوان روی بوم (۲٫۱٫۶). خواستهٔ کاربر: «عناوین و زیر عناوین
   * روی صفحه قابل انتخاب و جابجایی نیستند» — حالا هر کدام بلوکِ خودشان را
   * دارند: مبدأ = نقطهٔ شروعِ کشیدن، مقصد = همان نقطه به‌علاوهٔ جابه‌جاییِ
   * فعلی، با همان بازه‌های مجازِ چیدمان.
   */
  const headerDrag = useRef<{
    block: 'heading' | 'subtitle';
    start: { x: number; y: number };
    base: { x: number; y: number };
    moved: boolean;
  } | null>(null);
  /**
   * ویرایشِ درجای متن با دوبار کلیک روی بوم (۲٫۱٫۷). خواستهٔ کاربر: «با دوبار
   * کلیک روی هر قسمت بتونیم متنش را تغییر بدیم». `id` همان شناسهٔ ناحیهٔ رندرر
   * است (`heading`، `subtitle`، `item-N`) یا `scene` برای متن‌های بدنه.
   */
  const [textEdit, setTextEdit] = useState<{
    id: string;
    focusKey: string;
    box: { x: number; y: number; w: number; h: number };
    sceneId: string;
  } | null>(null);
  const [tableEdit, setTableEdit] = useState<{
    sceneId: string;
    row: number;
    column: number;
    header: boolean;
    box: StageDirectBox;
  } | null>(null);
  const focusDragHint = useRef(false);
  const selectedIdRef = useRef(selectedId);
  selectedIdRef.current = selectedId;
  const quality = useMemo(() => auditProject(project, spans), [project, spans]);
  const selectedIndex = Math.max(
    0,
    project.scenes.findIndex((scene) => scene.id === selectedId),
  );
  const selectedScene = project.scenes[selectedIndex] ?? project.scenes[0];

  /**
   * انتخاب روی بوم، پنلِ همان انتخاب را باز می‌کند؛ اما تغییرِ تب به‌تنهایی
   * نباید انتخابِ قبلی را دوباره به «صحنه» برگرداند. کلیدِ انتخاب فقط وقتی
   * عوض شود این اثر اجرا می‌شود.
   */
  const selectionPanelKey = selectedLayers.join('|');
  const lastSelectionPanelKey = useRef(selectionPanelKey);
  /** پنلِ خودکار را روی لبه‌ای باز کن که نقطهٔ دوبار کلیک را نپوشاند. */
  const openFloatingPanel = useCallback(() => {
    const clientX = stageSelectionClientX.current;
    const viewportWidth = document.documentElement.clientWidth;
    setPanelFloatingSide(
      clientX !== null && clientX >= viewportWidth - panelWidth ? 'left' : 'right',
    );
    setPanelFloating(true);
    setPanelOpen(true);
    setTab('scene');
  }, [panelWidth, setPanelFloatingSide, setPanelFloating, setPanelOpen]);
  useEffect(() => {
    if (lastSelectionPanelKey.current === selectionPanelKey) return;
    lastSelectionPanelKey.current = selectionPanelKey;
    if (present || tab === 'cards' || !selectedLayers.length) return;
    if (!panelOpen) {
      // همهٔ انتخاب‌ها (بوم، تایم‌لاین و درگ ردیف) باید بدون تغییر دادن
      // عرضِ grid، پنل را شناور باز کنند. مختصاتِ بوم فقط جهتِ پنل را تعیین
      // می‌کند و نباید تعیین کند که آیا بوم بزرگ/کوچک شود.
      openFloatingPanel();
    } else if (tab !== 'scene') {
      setTab('scene');
    }
  }, [selectionPanelKey, selectedLayers.length, present, tab, panelOpen, openFloatingPanel]);

  // با عوض شدن صحنه، انتخاب لایه هم پاک می‌شود (هر صحنه لایه‌های خودش را دارد)
  useEffect(() => {
    setSelectedLayers([]);
    setTableEdit(null);
  }, [selectedScene?.id]);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2800);
  }, []);

  /** عضویت در وضعیتِ مدلِ گفتار تا نوارِ پیشرفت روی بوم دیده شود */
  useEffect(() => localTts.subscribe(setLocalModel), []);

  /**
   * آماده‌سازیِ مدل گفتار در همان آغازِ کار (۲٫۱٫۸).
   *
   * خواستهٔ کاربر: «تا وارد تب نریشن نشویم و دکمهٔ آماده‌سازی را نزنیم کار
   * نمی‌کند؛ این فرایند را در ابتدا انجام بده». اگر مدل قبلاً دانلود شده
   * باشد، فقط از مرورگر خوانده می‌شود و هیچ بایتی از شبکه نمی‌آید.
   */
  useEffect(() => {
    if (modelWarmRef.current) return;
    if (project.narration.engine !== 'local') return;
    if (!localModel.supported) return;
    modelWarmRef.current = true;
    void localTts.ensureReady();
  }, [project.narration.engine, localModel.supported]);

  /**
   * متن‌های همان بخشی که دوبار کلیک شده است (۲٫۱٫۷). اگر صحنه عوض شود،
   * کارت ویرایش هم بسته می‌شود تا متنِ صحنهٔ دیگر ویرایش نشود.
   */
  const textEditTarget = useMemo(() => {
    if (!textEdit || textEdit.sceneId !== selectedScene?.id) return null;
    return textTargetAt(selectedScene, textEdit.id === 'scene' ? null : textEdit.id);
  }, [textEdit, selectedScene]);

  const tableEditScene = tableEdit && tableEdit.sceneId === selectedScene?.id && selectedScene.kind === 'table'
    ? selectedScene
    : null;

  const closeTableEditor = useCallback((reason: 'done' | 'cancel') => {
    endProjectTransaction();
    setTableEdit(null);
    if (reason === 'done') showToast('جدول به‌روز شد.');
  }, [endProjectTransaction, showToast]);

  const changeTableEdit = useCallback((next: TableData) => {
    const sceneId = tableEdit?.sceneId;
    if (!sceneId) return;
    setProject((current) => ({
      ...current,
      scenes: current.scenes.map((scene) =>
        scene.id === sceneId && scene.kind === 'table'
          ? { ...scene, table: next }
          : scene,
      ),
    }));
  }, [tableEdit?.sceneId, setProject]);

  /** Open the canvas table editor instead of the generic row text card. */
  const openTableEditorAt = useCallback((clientX: number, clientY: number): boolean => {
    const renderer = rendererRef.current;
    if (!renderer || selectedScene?.kind !== 'table') return false;
    const cell = renderer.tableCellAt(clientX, clientY);
    const rawPick = renderer.pickAt(clientX, clientY, 'media');
    const itemMatch = /^item-([0-9]+)$/.exec(rawPick?.id ?? '');
    const row = cell?.row ?? (itemMatch ? Number(itemMatch[1]) : null);
    if (row === null) return false;
    const box = renderer.tableEditorBox() ?? cell ?? rawPick;
    if (!box) return false;
    beginProjectTransaction();
    setTextEdit(null);
    setTableEdit({
      sceneId: selectedScene.id,
      row,
      column: cell?.column ?? 0,
      header: cell?.header ?? false,
      box: { x: box.x, y: box.y, w: box.w, h: box.h },
    });
    setSelectedLayers(cell?.header ? [] : [`item-${row}`]);
    return true;
  }, [selectedScene, beginProjectTransaction]);

  const closeTextEditor = useCallback(
    (reason: 'done' | 'cancel') => {
      endProjectTransaction();
      setTextEdit(null);
      if (reason === 'done') showToast('متن به‌روز شد.');
    },
    [showToast, endProjectTransaction],
  );

  /** یک فیلدِ کارتِ ویرایش را روی همان صحنه می‌نویسد (اثرِ فوری در رندر) */
  const applyTextField = useCallback((field: TextField, value: string) => {
    setProject((current) => ({
      ...current,
      scenes: current.scenes.map((scene) =>
        scene.id === selectedIdRef.current ? field.apply(scene, value) : scene,
      ),
    }));
  }, []);

  /**
   * دوبار کلیک روی بوم: بخشِ زیرِ اشاره‌گر پیدا می‌شود و کارتِ ویرایشِ متنِ
   * همان بخش باز می‌شود. اگر آن بخش متنی برای ویرایش نداشت، پیام می‌دهد.
   */
  const openTextEditorAt = useCallback(
    (clientX: number, clientY: number) => {
      const renderer = rendererRef.current;
      if (!renderer || !selectedScene) return;
      stageSelectionClientX.current = clientX;
      // Table cells and headings have their own grid editor.  Keep the old
      // inline text card for titles and other scene items.
      if (selectedScene.kind === 'table' && openTableEditorAt(clientX, clientY)) return;
      /** برای متن، ناحیهٔ کلیکِ «تصویر» کنار می‌رود تا کارت/متن زیرش بیاید */
      const rawPick = renderer.pickAt(clientX, clientY, 'media');
      /**
       * فقط ناحیهٔ کلیک تصمیم می‌گیرد (۲٫۳۲٫۰): دیگر از انتخابِ قبلی یا ارتفاعِ
       * کلیک حدس زده نمی‌شود، چون همان حدس باعث می‌شد کلیک روی یک عنصر، متنِ
       * عنصرِ دیگری را باز کند.
       */
      const pointHint = renderer.pointerToScene(clientX, clientY);
      const pick = resolveTextHit(
        selectedScene,
        rawPick,
        pointHint ? pointHint.y : null,
        selectedLayers,
      );
      const target = textTargetAt(selectedScene, pick?.id ?? null, pick?.ratio ?? 0.5);
      if (!target && !rawPick) {
        showToast('این بخش متنی برای ویرایش ندارد — روی عنوان، زیرعنوان یا یک کارت دوبار کلیک کن.');
        return;
      }
      if (!present && tab !== 'cards') {
        if (!panelOpenRef.current) openFloatingPanel();
        else if (tab !== 'scene') setTab('scene');
      }
      if (!target) {
        showToast('این بخش متنی برای ویرایش ندارد — روی عنوان، زیرعنوان یا یک کارت دوبار کلیک کن.');
        return;
      }
      const point = renderer.pointerToScene(clientX, clientY);
      const boxSrc = rawPick ?? null;
      const box =
        boxSrc && boxSrc.w > 0 && boxSrc.h > 0
          ? { x: boxSrc.x, y: boxSrc.y, w: boxSrc.w, h: boxSrc.h }
          : { x: point?.x ?? 0, y: point?.y ?? 0, w: 1, h: 1 };
      beginProjectTransaction();
      setTextEdit({
        id: target.id,
        focusKey: target.focusKey,
        box,
        sceneId: selectedScene.id,
      });
      if (target.id !== 'scene') setSelectedLayers([target.id]);
    },
    [selectedScene, selectedLayers, showToast, present, tab, openFloatingPanel, beginProjectTransaction, openTableEditorAt],
  );

  /** ابزارِ شناور، همان متنِ انتخاب‌شده را بدون حدس زدن باز می‌کند. */
  const editSelectedText = useCallback(() => {
    const id = selectedLayers[selectedLayers.length - 1];
    if (!id) return;
    const renderer = rendererRef.current;
    const center = renderer?.hitCenter(id);
    if (!renderer || !center) return;
    const client = renderer.sceneToClient(center);
    if (client) openTextEditorAt(client.x, client.y);
  }, [selectedLayers, openTextEditorAt]);

  const handleSceneChange = useCallback(
    (index: number) => {
      const scene = project.scenes[index];
      if (scene) setSelectedId(scene.id);
    },
    [project.scenes],
  );

  const [loop, setLoop] = useState<LoopRegion | null>(null);

  /** پیش‌نمایش زنده‌ی الگو: آرایش موقت روی بوم، بدون تغییر پروژه (۱٫۹۹٫۹) */
  const [previewPresetId, setPreviewPresetId] = useState<string | null>(null);
  const previewPreset = useMemo(() => {
    if (!previewPresetId) return null;
    return (
      project.layoutPresets?.find((preset) => preset.id === previewPresetId) ??
      builtinPresetsFor(selectedScene.kind, itemCountOf(selectedScene)).find(
        (preset) => preset.id === previewPresetId,
      ) ??
      null
    );
  }, [previewPresetId, project.layoutPresets, selectedScene.kind]);
  const previewScene = useMemo(() => {
    if (!previewPreset) return null;
    const candidate = applyLayoutPreset(selectedScene, previewPreset);
    return candidate === selectedScene ? null : candidate;
  }, [previewPreset, selectedScene]);

  const player = usePlayer({
    project,
    spans,
    rendererRef,
    onSceneChange: handleSceneChange,
    loop,
    preview: previewScene,
  });

  /** کارتِ ویرایشِ متن با شروعِ پخش یا حالتِ ارائه بسته می‌شود (۲٫۱٫۷) */
  useEffect(() => {
    endProjectTransaction();
    setTextEdit((current) => (current ? null : current));
  }, [player.playing, present, endProjectTransaction]);

  /** دسترسی پایدار به API پخش برای افکت‌های وابسته به پروژه (۲٫۰۱۶) */
  const previewApiRef = useRef<any>(null);
  previewApiRef.current = player;

  /**
   * ثانیهٔ «خطِ زمان» داخلِ صحنهٔ انتخاب‌شده (۲٫۰٫۵۱): هر المانِ تازه از همین
   * ثانیه درج می‌شود، همان‌جا که کاربر نشانگر را گذاشته است. در `ref` نگه داشته
   * می‌شود تا افزودنِ المان با هر فریمِ پخش تابعِ تازه نسازد.
   */
  const playheadRef = useRef(0);
  playheadRef.current = Math.max(
    0,
    Math.min(
      spans[selectedIndex]?.duration ?? selectedScene.duration,
      player.time - (spans[selectedIndex]?.start ?? 0),
    ),
  );

  /** نشانگرهای نوار زمان در خود پروژه ذخیره می‌شوند */
  const changeMarkers = useCallback((markers: Project['markers']) => {
    setProject((current) => ({ ...current, markers }));
  }, []);

  /**
   * پیش‌پردازش نقشه: به‌محض آماده‌شدن «بسته‌ی محلی کاشی‌ها» (فایل‌هایی که خودمان
   * در مخزن گذاشته‌ایم)، کاشی‌های صحنه‌ی اول از همان فایل‌های محلی در کش گرم
   * می‌شوند؛ پخش نقشه دیگر منتظر شبکه نمی‌ماند.
   */
  useEffect(() => {
    let alive = true;
    void (async () => {
      const manifest = await loadTileBundle();
      if (!alive || !manifest) return;
      installBundleSource();
      /**
       * نمونه‌برداری در طول صحنه (۵ نقطه) تا سطوحِ میانیِ زوم هم پیش‌بارگذاری
       * شوند؛ با ۳ نمونه، صحنه‌ی «زوم روی محله» وسطِ زوم کاشی نداشت و بافتِ
       * شماتیک دیده می‌شد (۲٫۰٫۸).
       */
      const requests =
        rendererRef.current?.mapTileRequests(project, spans, 5, isDarkTheme(project.theme)) ?? [];
      if (!requests.length) return;
      void preloadTiles(requests.slice(0, 240), {
        dark: isDarkTheme(project.theme),
        mode: 'plain',
      }).catch(() => undefined);
    })();
    return () => {
      alive = false;
    };
  }, [project, spans]);

  /* ---------- نقشه ---------- */
  useEffect(() => {
    let alive = true;
    loadProvinces()
      .then((data) => {
        if (!alive) return;
        setProvinces(data);
      })
      .catch(() => {
        if (alive) setMapError('داده‌ی نقشه بارگذاری نشد. صفحه را دوباره باز کنید.');
      });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      rendererCanvasRef.current = null;
      return;
    }
    if (!rendererRef.current) {
      rendererRef.current = new StageRenderer(canvas, provinces, { tileMode: 'plain' });
      rendererCanvasRef.current = canvas;
    } else if (rendererCanvasRef.current !== canvas) {
      // با بازگشت از Card Canvas، React یک canvas تازه می‌سازد. رندرر قدیمی
      // به canvas جدا‌شده اشاره دارد؛ بدون اتصال مجدد، بوم تازه ۳۰۰×۱۵۰ می‌ماند.
      rendererRef.current.attachCanvas(canvas);
      rendererCanvasRef.current = canvas;
    } else if (provinces) {
      rendererRef.current.setProvinces(provinces);
    }
    // نسبت تصویر پروژه باید روی رندرر هم بنشیند (پیش‌فرض رندرر ۱۶:۹ است)
    rendererRef.current.setAspect(normalizeAspect(project.aspect));
  }, [provinces, project.aspect, tab, present]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const apply = () => {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      rendererRef.current?.resize(rect.width, rect.height, dpr);
    };
    // اولین اندازه‌گیری پس از چیده‌شدن DOM
    const initial = window.requestAnimationFrame(apply);
    const observer = new ResizeObserver(apply);
    observer.observe(canvas);
    window.addEventListener('resize', apply);
    return () => {
      window.cancelAnimationFrame(initial);
      observer.disconnect();
      window.removeEventListener('resize', apply);
    };
  }, [tab, present]);

  /* ---------- مسیرهای واقعی ---------- */
  const [routingRev, setRoutingRev] = useState(0);
  useEffect(() => {
    const bump = () => setRoutingRev((value) => value + 1);
    window.addEventListener('present-studio:routing', bump);
    return () => window.removeEventListener('present-studio:routing', bump);
  }, []);

  useEffect(() => {
    for (const scene of project.scenes) {
      /**
       * مسیر چند‌قطعه‌ای صحنهٔ محله (۲٫۰٫۱۹): هر قطعه پیش از پخش گرفته
       * می‌شود؛ وگرنه در حالت ارائه (بدون پنل) خط مستقیم می‌آمد.
       */
      if (scene.kind === 'focus') {
        const start = scene.focus.target;
        if (!start) continue;
        const list = scene.focus.waypoints?.length
          ? scene.focus.waypoints.map((item) => item.point)
          : scene.focus.toPoint
            ? [scene.focus.toPoint]
            : [];
        let cursor = start;
        for (const point of list) {
          routing.ensurePoints(cursor, point, 'road');
          cursor = point;
        }
        continue;
      }
      if (scene.kind !== 'map') continue;
      if (scene.map.fromPoint && scene.map.toPoint) {
        // مسیر درون‌شهری بین دو نقطه‌ی انتخابی؛ بدون این فراخوانی هیچ‌وقت
        // هندسه‌ی واقعی خیابان‌ها گرفته نمی‌شد
        routing.ensurePoints(scene.map.fromPoint, scene.map.toPoint, scene.map.mode);
      } else {
        routing.ensure(scene.map.from, scene.map.to, scene.map.mode);
      }
    }
  }, [project.scenes, routingRev]);

  useEffect(() => {
    // با رسیدن هندسه‌ی یک مسیر، تصویر دوباره کشیده می‌شود
    const unsubscribe = routing.subscribe(() => {
      rendererRef.current?.invalidate();
    });
    return unsubscribe;
  }, []);

  /**
   * زمانِ توقف‌های صحنهٔ در حال ویرایش (۲٫۰٫۲۱٫۱).
   *
   * از خودِ رندرر گرفته می‌شود (`focusStopMoment`)، پس همان ثانیه‌ای است که
   * پخش می‌ایستد. پنل با این عدد نشان می‌دهد «ایست در ۸٫۳ ثانیه» تا معلوم
   * باشد توقف واقعاً زمان‌بندی شده است یا نه.
   */
  const [stopSchedule, setStopSchedule] = useState<{
    waypoint: Array<number | null>;
    stop: Array<number | null>;
    duration: number;
  } | null>(null);

  useEffect(() => {
    const renderer = rendererRef.current;
    const scene = project.scenes.find((item) => item.id === selectedId);
    if (!renderer || !scene || scene.kind !== 'focus') {
      setStopSchedule(null);
      return;
    }
    const focusScene = scene;
    const waypoint = (focusScene.focus.waypoints ?? []).map((_, index) =>
      renderer.focusStopMoment(focusScene, 'waypoint', index),
    );
    const stop = (focusScene.focus.routeStops ?? []).map((_, index) =>
      renderer.focusStopMoment(focusScene, 'stop', index),
    );
    setStopSchedule({ waypoint, stop, duration: focusScene.duration });
  }, [project, selectedId]);

  /**
   * پیش‌نمایش، دنبالِ صحنه‌ای که ویرایش می‌شود (۲٫۰٫۱۶).
   *
   * ایراد کاربر: «رنگ و سرعت را عوض می‌کنم، در عمل اتفاقی نمی‌افتد.» یکی از
   * علت‌ها این بود که نشانگر پخش روی صحنه‌ی دیگری می‌ماند و بوم همان را
   * می‌کشید. حالا اگر در حالت توقف، تنظیماتِ صحنه‌ای عوض شود که زیرِ نشانگر
   * نیست، نشانگر به همان صحنه می‌رود (برای صحنه‌ی مسیر، وسطِ پرده‌ی حرکت) تا
   * اثرِ تغییر همان لحظه دیده شود.
   */
  useEffect(() => {
    const api = previewApiRef.current;
    if (!api || api.playing) return;
    const index = spans.findIndex((span) => span.scene.id === selectedIdRef.current);
    const span = spans[index];
    if (!span) return;
    const inside =
      api.time >= span.start - 0.001 && api.time < span.start + span.duration;
    /**
     * اگر صحنهٔ محله توقف دارد، حتی وقتی نشانگر داخل صحنه است هم روی اولین
     * توقف می‌نشیند (۲٫۰٫۲۱٫۱): کاربر تنظیمات توقف را عوض می‌کند و بی‌درنگ
     * کارت/کالاوت/تصویر را روی بوم می‌بیند — نه وسطِ حرکت.
     */
    if (span.scene.kind === 'focus' && rendererRef.current) {
      const focusScene = span.scene;
      const firstWaypoint = (focusScene.focus.waypoints ?? []).findIndex(
        (item) => Number(item?.hold ?? 0) > 0.02 || Boolean((item?.card ?? '').trim() || item?.mediaId),
      );
      const relative = (focusScene.focus.routeStops ?? []).findIndex(
        (item) => Math.max(0, Number(item?.hold ?? 2)) > 0.02,
      );
      const moment =
        firstWaypoint >= 0
          ? rendererRef.current.focusStopMoment(focusScene, 'waypoint', firstWaypoint)
          : relative >= 0
            ? rendererRef.current.focusStopMoment(focusScene, 'stop', relative)
            : null;
      if (moment !== null && Math.abs(api.time - (span.start + moment)) > 0.15) {
        api.seek(span.start + Math.max(0, moment));
        return;
      }
    }
    if (inside) return;
    const action = span.scene.kind === 'focus' && span.scene.focus.toPoint ? 0.5 : 0.02;
    api.seek(span.start + span.duration * action);
  }, [project, selectedId, spans]);

  /**
   * هر تغییر در پروژه، یک فریم تازه می‌خواهد (۲٫۰٫۱۶). پیش‌تر تغییر تنظیماتی
   * مثل رنگ/سرعت مسیر در حالت «توقف» تا کلیک بعدی روی بوم دیده نمی‌شد؛ حالا
   * رندرر همان لحظه باطل می‌شود.
   */
  useEffect(() => {
    rendererRef.current?.invalidate();
  }, [project]);

  /**
   * قابِ برنامه هم‌رنگِ پوستهٔ پروژه می‌شود (۲٫۳۶٫۰): تیره‌ها → قابِ تیره،
   * روشن/پاستیلی‌ها → قابِ روشن، و لهجهٔ رابط از لهجهٔ پروژه با تضادِ کنترل‌شده.
   */
  useEffect(() => {
    const tokens = shellTokens(project.theme, project.accent, shellMode);
    const root = document.documentElement;
    for (const [name, value] of Object.entries(tokens.vars)) {
      root.style.setProperty(name, value);
    }
    root.dataset.shell = tokens.dark ? 'dark' : 'light';
    writeShellMode(shellMode);
    /**
     * پنجرهٔ «صفحهٔ دوم» (حالتِ تمرین) استایل‌ها را کپی می‌کند ولی متغیرهای
     * درون‌خطی را نه؛ نتیجه: آن پنجره تیره می‌ماند. حالا همان توکن‌ها به آن
     * هم می‌روند (۲٫۳۹٫۰).
     */
    try {
      if (presenterWin && !presenterWin.closed) {
        const doc = presenterWin.document;
        doc.documentElement.style.cssText = root.style.cssText;
        doc.documentElement.dataset.shell = root.dataset.shell ?? 'dark';
      }
    } catch {
      /* پنجرهٔ بسته‌شده نباید چیزی را بشکند */
    }
  }, [project.theme, project.accent, shellMode, presenterWin]);


  /* ---------- ذخیره‌ی خودکار ---------- */
  useEffect(() => {
    const timer = window.setTimeout(() => {
      storeProject(project);
      setSavedAt(
        new Date().toLocaleTimeString('fa-IR', {
          hour: '2-digit',
          minute: '2-digit',
        }),
      );
    }, 600);
    return () => window.clearTimeout(timer);
  }, [project]);

  useEffect(() => {
    const unsubscribe = narrator.subscribe(setInfo);
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (restored) showToast('پروژه‌ی ذخیره‌شده بازیابی شد.');
    // فقط یک بار در شروع
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ---------- ویرایش پروژه ---------- */
  const updateProject = useCallback((patch: Partial<Project>) => {
    setProject((current) => {
      const next = { ...current, ...patch };
      if (patch.narration) {
        // با تغییر سرعت صدا، مدت صحنه‌های «خودکار» هم به‌روز می‌شود
        next.scenes = next.scenes.map((scene) =>
          scene.autoDuration
            ? { ...scene, duration: autoDuration(scene.narration, next.narration.rate) }
            : scene,
        );
      }
      const themeChanged = patch.theme !== undefined && patch.theme !== current.theme;
      const accentChanged = patch.accent !== undefined && patch.accent !== current.accent;
      if (themeChanged || accentChanged) {
        return applyProjectTheme(next, next.theme, patch.accent);
      }
      return next;
    });
  }, []);

  /** جابه‌جایی مستقیم آیتم سه‌بعدی: x/y همان آیتم، بدون دست‌زدن به بقیه */
  const moveSpatialItem = useCallback((index: number, patch: { x: number; y: number }) => {
    setProject((current) => ({
      ...current,
      scenes: current.scenes.map((scene) => {
        if (scene.id !== selectedIdRef.current || scene.kind !== 'spatial') return scene;
        const data = normalizeSpatial(scene.spatial);
        if (isItemLocked(scene, index) || !data.items[index]) return scene;
        const items = data.items.map((item, cursor) =>
          cursor === index ? { ...item, ...patch } : item,
        );
        return { ...scene, spatial: { ...data, items } };
      }),
    }));
  }, []);

  /** جابه‌جایی گروهیِ آیتم‌های spatial؛ همین delta روی همهٔ انتخاب اعمال می‌شود. */
  const moveSpatialItems = useCallback((patches: Array<{ index: number; x: number; y: number }>) => {
    setProject((current) => ({
      ...current,
      scenes: current.scenes.map((scene) => {
        if (scene.id !== selectedIdRef.current || scene.kind !== 'spatial') return scene;
        const data = normalizeSpatial(scene.spatial);
        const byIndex = new Map(patches.map((patch) => [patch.index, patch]));
        const items = data.items.map((item, index) => {
          const patch = byIndex.get(index);
          if (!patch || isItemLocked(scene, index)) return item;
          return {
            ...item,
            x: Math.min(1, Math.max(-1, patch.x)),
            y: Math.min(1, Math.max(-1, patch.y)),
          };
        });
        return { ...scene, spatial: { ...data, items } };
      }),
    }));
  }, []);

  /** جابه‌جایی دستی یک آیتم روی صحنه (سطر فهرست، کارت آمار، ردیف جدول) */
  const moveItemOffset = useCallback((index: number, x: number, y: number) => {
    setProject((current) => ({
      ...current,
      scenes: current.scenes.map((scene) => {
        if (scene.id !== selectedIdRef.current) return scene;
        const layer: SceneLayer = { id: `item-${index}`, kind: 'item', index, label: '', start: 0, editable: true };
        return withLayerOffset(scene, layer, { x, y });
      }),
    }));
  }, []);

  /** اعمال جابه‌جایی روی چند آیتم (کشیدن گروهی) */
  const moveItemOffsets = useCallback(
    (patches: Array<{ index: number; x: number; y: number }>) => {
      setProject((current) => ({
        ...current,
        scenes: current.scenes.map((scene) => {
          if (scene.id !== selectedIdRef.current) return scene;
          let next = scene;
          patches.forEach((patch) => {
            const layer: SceneLayer = {
              id: `item-${patch.index}`,
              kind: 'item',
              index: patch.index,
              label: '',
              start: 0,
              editable: true,
            };
            next = withLayerOffset(next, layer, { x: patch.x, y: patch.y });
          });
          return next;
        }),
      }));
    },
    [],
  );

  /** جابه‌جایی/چرخش با کیبورد روی همان انتخابِ بوم. */
  const nudgeSelectedItems = useCallback(
    (dx: number, dy: number, rotation = 0) => {
      const indices = Array.from(new Set(
        selectedLayers
          .map((id) => Number(id.replace('item-', '')))
          .filter((value) => Number.isInteger(value) && value >= 0),
      ));
      if (!indices.length) return;
      setProject((current) => ({
        ...current,
        scenes: current.scenes.map((scene) => {
          if (scene.id !== selectedIdRef.current) return scene;
          if (scene.kind === 'spatial') {
            const data = normalizeSpatial(scene.spatial);
            return {
              ...scene,
              spatial: {
                ...data,
                items: data.items.map((item, index) => {
                  if (!indices.includes(index) || isItemLocked(scene, index)) return item;
                  const rotationValue = Math.min(180, Math.max(-180, (item.rotation ?? 0) + rotation));
                  return {
                    ...item,
                    x: Math.min(1, Math.max(-1, (item.x ?? 0) + dx / SPATIAL_ITEM_MOVE.x)),
                    y: Math.min(1, Math.max(-1, (item.y ?? 0) + dy / SPATIAL_ITEM_MOVE.y)),
                    rotation: Math.abs(rotationValue) < 0.001 ? undefined : rotationValue,
                  };
                }),
              },
            };
          }
          let next: Scene = scene;
          indices.forEach((index) => {
            if (isItemLocked(next, index)) return;
            const base = layerOffset(next, index);
            const layer: SceneLayer = {
              id: `item-${index}`,
              kind: 'item',
              index,
              label: '',
              start: 0,
              editable: true,
            };
            next = withLayerOffset(next, layer, { x: base.x + dx, y: base.y + dy });
            if (rotation) next = withItemRotation(next, index, itemRotationOf(next, index) + rotation);
          });
          return next;
        }),
      }));
    },
    [selectedLayers],
  );

  /** هم‌ترازکردن آیتم‌های انتخاب‌شده (۱٫۹۹٫۴) */
  const alignItems = useCallback(
    (mode: 'right' | 'left' | 'centerX' | 'top' | 'bottom' | 'centerY') => {
      const renderer = rendererRef.current;
      if (!renderer || !selectedScene) return;
      const indices = Array.from(new Set(selectedLayers
        .map((id) => Number(id.replace('item-', '')))
        .filter((value) => Number.isInteger(value) && value >= 0)));
      if (indices.length < 2) return;
      const spatial = selectedScene.kind === 'spatial';
      const deltas = spatial ? [] : renderer.alignDeltas(indices, mode);
      if (!spatial && !deltas.length) return;
      setProject((current) => ({
        ...current,
        scenes: current.scenes.map((scene) => {
          if (scene.id !== selectedIdRef.current) return scene;
          if (scene.kind === 'spatial') {
            const data = normalizeSpatial(scene.spatial);
            const aligned = alignSpatialItems(data, indices, mode);
            return {
              ...scene,
              spatial: {
                ...aligned,
                items: aligned.items.map((item, index) => isItemLocked(scene, index) ? data.items[index] ?? item : item),
              },
            };
          }
          let next: Scene = scene;
          deltas.forEach((delta) => {
            if (isItemLocked(next, delta.index)) return;
            const base = layerOffset(next, delta.index);
            next = withLayerOffset(
              next,
              {
                id: `item-${delta.index}`,
                kind: 'item',
                index: delta.index,
                label: '',
                start: 0,
                editable: true,
              },
              { x: base.x + delta.dx, y: base.y + delta.dy },
            );
          });
          return next;
        }),
      }));
    },
    [selectedLayers, selectedScene],
  );

  /** فاصله‌ی برابر بین آیتم‌های انتخاب‌شده (۱٫۹۹٫۵) */
  const distributeItems = useCallback(
    (axis: 'x' | 'y') => {
      const renderer = rendererRef.current;
      if (!renderer || !selectedScene) return;
      const indices = Array.from(new Set(selectedLayers
        .map((id) => Number(id.replace('item-', '')))
        .filter((value) => Number.isInteger(value) && value >= 0)));
      if (indices.length < 3) return;
      const spatial = selectedScene.kind === 'spatial';
      const deltas = spatial ? [] : renderer.distributeDeltas(indices, axis);
      if (!spatial && !deltas.length) return;
      setProject((current) => ({
        ...current,
        scenes: current.scenes.map((scene) => {
          if (scene.id !== selectedIdRef.current) return scene;
          if (scene.kind === 'spatial') {
            const data = normalizeSpatial(scene.spatial);
            const distributed = distributeSpatialItems(data, indices, axis);
            return {
              ...scene,
              spatial: {
                ...distributed,
                items: distributed.items.map((item, index) => isItemLocked(scene, index) ? data.items[index] ?? item : item),
              },
            };
          }
          let next: Scene = scene;
          deltas.forEach((delta) => {
            if (isItemLocked(next, delta.index)) return;
            const base = layerOffset(next, delta.index);
            next = withLayerOffset(
              next,
              {
                id: `item-${delta.index}`,
                kind: 'item',
                index: delta.index,
                label: '',
                start: 0,
                editable: true,
              },
              { x: base.x + delta.dx, y: base.y + delta.dy },
            );
          });
          return next;
        }),
      }));
    },
    [selectedLayers, selectedScene],
  );

  const updateScene = useCallback((scene: Scene) => {
    setProject((current) => {
      const normalized =
        scene.autoDuration
          ? {
              ...scene,
              duration: autoDuration(scene.narration, current.narration.rate),
            }
          : scene;
      return {
        ...current,
        scenes: current.scenes.map((item) =>
          item.id === normalized.id ? normalized : item,
        ),
      };
    });
  }, []);

  /** کارتِ Builder را روی صحنهٔ انتخابی می‌نشاند و نشانگر را به آغاز همان صحنه می‌برد. */
  const useCardInScene = useCallback(
    (cardId: string) => {
      const sceneId = selectedIdRef.current;
      const span = spans.find((entry) => entry.scene.id === sceneId);
      if (!span) return;
      player.pause();
      setProject((current) => ({
        ...current,
        scenes: current.scenes.map((scene) =>
          scene.id === sceneId ? { ...scene, cardBuilderId: cardId } : scene,
        ),
      }));
      player.seek(span.start);
      setPanelOpen(true);
      showToast('کارت روی صحنهٔ فعلی نمایش داده شد؛ برای دیدن نتیجه «ویرایش صحنه» را بزن.');
    },
    [player, showToast, spans],
  );

  /**
   * الگوهای چیدمان (۱٫۹۹٫۶ / ۱٫۹۹٫۷): فهرست نام‌دار برای هر نوع صحنه که حالا
   * بخشی از خود پروژه است، پس با فایل پروژه جابه‌جا و پشتیبان‌گیری می‌شود.
   */
  const scenePresets = useMemo(
    () => [
      ...presetsFor(project.layoutPresets, selectedScene.kind),
      ...builtinPresetsFor(selectedScene.kind, itemCountOf(selectedScene)),
    ],
    [project.layoutPresets, selectedScene.kind],
  );
  const findPreset = useCallback(
    (id: string) => scenePresets.find((preset) => preset.id === id) ?? null,
    [scenePresets],
  );

  const storeLayoutPreset = useCallback(
    (name: string, lock: boolean, applyAll = false): string | null => {
      // ذخیره + اعمال فوری روی هم‌نوع‌ها + قفل، همه در یک به‌روزرسانی پروژه
      const result = createPresetInProject(project, selectedScene, name, { lock, applyAll });
      if (!result) {
        showToast('این صحنه چیدمان دستی ندارد؛ اول یک آیتم را جابه‌جا کن.');
        return null;
      }
      setProject(result.project);
      const parts = [`الگوی «${result.preset.name}» در پروژه ذخیره شد`];
      if (result.applied) parts.push(`روی ${toFa(result.applied)} صحنه‌ی هم‌نوع اعمال شد`);
      if (result.locked) parts.push('موقعیت آیتم‌های جابه‌جاشده قفل شد');
      showToast(`${parts.join('؛ ')}.`);
      return result.preset.id;
    },
    [project, selectedScene, showToast],
  );

  const applyStoredPreset = useCallback(
    (id: string, lock = false) => {
      const preset = findPreset(id);
      if (!preset) return;
      if (preset.kind !== selectedScene.kind) {
        showToast('این الگو برای نوع دیگری از صحنه است.');
        return;
      }
      const applied = applyLayoutPreset(selectedScene, preset);
      updateScene(lock ? lockPresetPositions(applied) : applied);
      showToast(
        lock
          ? `الگوی «${preset.name}» اعمال و موقعیت آیتم‌ها قفل شد.`
          : `الگوی «${preset.name}» روی این صحنه اعمال شد.`,
      );
    },
    [findPreset, selectedScene, showToast, updateScene],
  );

  /** همان الگو روی همه‌ی صحنه‌های هم‌نوع این پروژه (۱٫۹۹٫۷) */
  const applyStoredPresetToAll = useCallback(
    (id: string, lock = false) => {
      const preset = findPreset(id);
      if (!preset) return;
      const result = applyPresetToProject(project, preset, { lock });
      if (!result.applied) {
        showToast('در این پروژه صحنه‌ی هم‌نوعی برای این الگو نیست.');
        return;
      }
      setProject(result.project);
      showToast(
        `الگوی «${preset.name}» روی ${toFa(result.applied)} صحنه‌ی هم‌نوع اعمال شد` +
          (result.locked ? ` و موقعیت ${toFa(result.locked)} صحنه قفل شد.` : '.'),
      );
    },
    [findPreset, project, showToast],
  );

  /**
   * میان‌بر صفحه‌کلید الگوها (از ۱٫۹۹٫۱۴): `Alt+1..9` الگوی n اُم فهرست را
   * روی صحنه می‌نشاند و `Alt+Shift+1..9` روی همه‌ی صحنه‌های هم‌نوع. ترتیب
   * همان ترتیب فهرست است (الگوهای خودت، بعد چیدمان‌های آماده). وقتی فوکوس
   * داخل فیلد متنی است یا مودال باز است، کاری نمی‌کند.
   */
  const presetShortcutRef = useRef<{
    presets: LayoutPreset[];
    apply: (id: string) => void;
    applyAll: (id: string) => void;
  }>({ presets: [], apply: () => {}, applyAll: () => {} });
  presetShortcutRef.current = {
    presets: scenePresets,
    apply: applyStoredPreset,
    applyAll: applyStoredPresetToAll,
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!event.altKey || event.ctrlKey || event.metaKey) return;
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))
      ) {
        return;
      }
      const index = presetShortcutIndex(event.code);
      if (index === null) return;
      const preset = presetShortcutRef.current.presets[index];
      if (!preset) return;
      event.preventDefault();
      if (event.shiftKey) presetShortcutRef.current.applyAll(preset.id);
      else presetShortcutRef.current.apply(preset.id);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const deleteStoredPreset = useCallback(
    (id: string) => {
      if (isBuiltinPreset(id)) return;
      const preset = project.layoutPresets?.find((entry) => entry.id === id);
      setProject((current) => ({
        ...current,
        layoutPresets: deleteLayoutPreset(current.layoutPresets, id),
      }));
      showToast(preset ? `الگوی «${preset.name}» از پروژه حذف شد.` : 'الگو حذف شد.');
    },
    [project.layoutPresets, showToast],
  );

  /** برون‌بری الگوها به فایل (۱٫۹۹٫۱۲) */
  const exportPresets = useCallback(() => {
    const list = project.layoutPresets ?? [];
    if (!list.length) {
      showToast('هنوز الگویی ذخیره نکرده‌ای؛ اول چیدمان یک صحنه را ذخیره کن.');
      return;
    }
    const blob = new Blob([exportPresetsJson(list)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'present-studio-layout-presets.json';
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 3000);
    showToast(`${toFa(list.length)} الگو در فایل ذخیره شد.`);
  }, [project.layoutPresets, showToast]);

  /** درون‌بری الگوها از فایل (۱٫۹۹٫۱۲) */
  const importPresetFile = useCallback(
    async (event: React.ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      event.target.value = '';
      if (!file) return;
      try {
        const text = await file.text();
        const result = importPresetsJson(project.layoutPresets, text);
        if (!result) {
          showToast('این فایل، فایل الگوهای چیدمان نیست.');
          return;
        }
        setProject((current) => ({ ...current, layoutPresets: result.presets }));
        showToast(
          `${toFa(result.added)} الگو افزوده و ${toFa(result.updated)} الگو به‌روز شد.`,
        );
      } catch {
        showToast('خواندن فایل نشد؛ دوباره تلاش کن.');
      }
    },
    [project.layoutPresets, showToast],
  );

  /** پاک‌کردن همه‌ی الگوهای همین نوع صحنه (۱٫۹۹٫۱۳) */
  const clearPresetsForSceneKind = useCallback(() => {
    const result = clearPresetsForKind(project.layoutPresets, selectedScene.kind);
    if (!result.cleared) {
      showToast('برای این نوع صحنه الگویی ذخیره نکرده‌ای.');
      return;
    }
    setProject((current) => ({ ...current, layoutPresets: result.presets }));
    if (previewPresetId && !result.presets?.some((preset) => preset.id === previewPresetId)) {
      setPreviewPresetId(null);
    }
    showToast(`${toFa(result.cleared)} الگوی این نوع صحنه پاک شد.`);
  }, [previewPresetId, project.layoutPresets, selectedScene.kind, showToast]);

  /** تعیین/برداشتن الگوی پیش‌فرض این نوع صحنه (۱٫۹۹٫۱۴) */
  const toggleDefaultPreset = useCallback(
    (id: string) => {
      const kind = selectedScene.kind;
      const preset = findPreset(id);
      if (!preset) return;
      const isDefault = project.layoutDefaults?.[kind] === id;
      setProject((current) => withDefaultPreset(current, kind, isDefault ? null : id));
      showToast(
        isDefault
          ? `الگوی «${preset.name}» دیگر پیش‌فرض صحنه‌های تازه نیست.`
          : `صحنه‌های تازه‌ی این نوع با «${preset.name}» ساخته می‌شوند.`,
      );
    },
    [findPreset, project.layoutDefaults, selectedScene.kind, showToast],
  );

  /** برداشتن چیدمان آماده به فهرست الگوهای خود کاربر (۱٫۹۹٫۱۱) */
  const adoptPreset = useCallback(
    (id: string, lock = false) => {
      const preset = findPreset(id);
      if (!preset) return;
      const result = adoptPresetIntoProject(project, selectedScene, preset, { lock });
      if (!result) {
        showToast('این چیدمان برای این صحنه نیست یا جابه‌جایی ندارد.');
        return;
      }
      setProject(result.project);
      showToast(
        `«${result.preset.name}» روی صحنه نشست و در فهرست الگوهای شما ذخیره شد` +
          (result.locked ? ' (موقعیت قفل شد).' : '.'),
      );
    },
    [findPreset, project, selectedScene, showToast],
  );

  /** بازگشت همه‌ی صحنه‌های هم‌نوع به چیدمان خودکار (۱٫۹۹٫۱۱) */
  const resetSameKind = useCallback(() => {
    const result = resetOffsetsForKind(project, selectedScene.kind);
    if (!result.cleared) {
      showToast('این صحنه‌ها چیدمان دستی ندارند.');
      return;
    }
    setProject(result.project);
    showToast(`${toFa(result.cleared)} صحنه‌ی هم‌نوع به چیدمان خودکار برگشت.`);
  }, [project, selectedScene.kind, showToast]);

  /** تغییر نام الگو با دوبار کلیک روی نامش (۱٫۹۹٫۹) */
  const renameStoredPreset = useCallback(
    (id: string, name: string) => {
      setProject((current) => ({
        ...current,
        layoutPresets: renameLayoutPreset(current.layoutPresets, id, name),
      }));
    },
    [],
  );

  /** جابه‌جایی الگو در فهرست دلخواه؛ فقط با هم‌نوع‌های خودش عوض می‌شود */
  const moveStoredPreset = useCallback((id: string, direction: 'up' | 'down') => {
    setProject((current) => ({
      ...current,
      layoutPresets: moveLayoutPreset(current.layoutPresets, id, direction),
    }));
  }, []);


  /** لاین صدای جداشده: کشیدن/بریدن روی نوار زمان */
  const changeClipAudio = useCallback((index: number, patch: Partial<ClipAudioTrack>) => {
    setProject((current) => {
      const scene = current.scenes[index];
      if (!scene || scene.kind !== 'clip') return current;
      const clip = normalizeClip({
        ...scene.clip,
        audioTrack: { ...normalizeAudioTrack(scene.clip.audioTrack), ...patch },
      });
      return {
        ...current,
        scenes: current.scenes.map((item, position) =>
          position === index ? { ...scene, clip } : item,
        ),
      };
    });
  }, []);

  /** بریدن مدت صحنه از روی نوار زمان (دستی می‌شود تا خودکار بازنویسی نکند) */
  const resizeSceneDuration = useCallback((index: number, duration: number) => {
    setProject((current) => ({
      ...current,
      scenes: current.scenes.map((scene, position) =>
        position === index
          ? {
              ...scene,
              /* بی‌سقف (۲٫۰٫۴۴): کاربر گفت محدودیتِ ۶۰ ثانیه برای طولِ صحنه لازم نیست */
              duration: Number.isFinite(duration) ? Math.max(0.8, duration) : scene.duration,
              autoDuration: false,
            }
          : scene,
      ),
    }));
  }, []);

  /* ---------- شبکه‌ی ضرب ---------- */
  const beats = useMemo(() => normalizeBeats(project.beats), [project.beats]);

  const changeBeats = useCallback((patch: Partial<BeatSettings>) => {
    setProject((current) => ({
      ...current,
      beats: normalizeBeats({ ...normalizeBeats(current.beats), ...patch }),
    }));
  }, []);

  /** مدت هر صحنه را به نزدیک‌ترین میزان گرد می‌کند (پس از آن صحنه دستی است) */
  const alignScenesToBars = useCallback(() => {
    const spansNow = sceneSpans(project);
    const durations = spansNow.map((span) => span.duration);
    const bpm = effectiveBpm(beats, durations);
    const snapped = snapDurationsToBars(durations, bpm, beats.beatsPerBar);
    const changed = snapped.filter((value, index) => Math.abs(value - durations[index]) > 0.01).length;
    if (!changed) {
      showToast('همه‌ی صحنه‌ها از قبل روی میزان‌ها هستند.');
      return;
    }
    setProject((current) => ({
      ...current,
      scenes: current.scenes.map((scene) => {
        const index = spansNow.findIndex((span) => span.scene.id === scene.id);
        if (index < 0) return scene;
        return { ...scene, duration: snapped[index], autoDuration: false };
      }),
    }));
    showToast(`${toFa(changed)} صحنه روی ضرب میزان‌ها نشست.`);
  }, [beats, project, showToast]);

  /* ---------- حالت تمرین (پرزنتر) ---------- */
  const presenterInfo = useMemo(
    () => (presenter === 'off' ? null : presenterState(project, spans, player.time)),
    [presenter, project, spans, player.time],
  );
  const presenterUpcoming = useMemo(
    () => (presenter === 'off' ? [] : upcomingScenes(spans, player.time, 3)),
    [presenter, spans, player.time],
  );

  const closePresenter = useCallback(() => {
    setPresenter('off');
    setPresenterWin(null);
  }, []);

  const openPresenter = useCallback(() => {
    player.pause();
    setPresenter('inline');
  }, [player]);

  /** پنجره‌ی دوم: همین پنل را با همان استایل‌ها در پنجره‌ی جدا باز می‌کند */
  const openSecondScreen = useCallback(() => {
    let win: Window | null = null;
    try {
      win = window.open('', 'present-studio-presenter', 'width=560,height=860');
    } catch {
      win = null;
    }
    if (!win) {
      showToast('مرورگر پنجره‌ی دوم را باز نکرد؛ پنل همین‌جا می‌ماند.');
      return;
    }
    win.document.title = `${project.title || 'ارائه'} — حالت تمرین`;
    win.document.documentElement.lang = 'fa';
    win.document.documentElement.dir = 'rtl';
    // استایل‌های همین برنامه (فایل یا استایل درون‌خطی dev) کپی می‌شوند
    for (const node of Array.from(document.querySelectorAll('link[rel="stylesheet"], style'))) {
      win.document.head.appendChild(node.cloneNode(true));
    }
    /** متغیرهای قاب به پنجرهٔ دوم هم می‌روند، نه فقط فایلِ استایل */
    try {
      win.document.documentElement.style.cssText = document.documentElement.style.cssText;
      win.document.documentElement.dataset.shell =
        document.documentElement.dataset.shell ?? 'dark';
    } catch {
      /* دسترسی به پنجره ممکن نیست؛ همان پیش‌فرضِ تیره می‌ماند */
    }
    win.document.body.className = 'presenter-window';
    win.addEventListener('beforeunload', () => {
      setPresenter((mode) => (mode === 'window' ? 'inline' : mode));
      setPresenterWin(null);
    });
    setPresenterWin(win);
    setPresenter('window');
  }, [project.title, showToast]);

  const savePresenterNotes = useCallback(
    (notes: string) => {
      const state = presenterState(project, spans, player.time);
      if (!state) return;
      updateScene({ ...state.scene, notes });
    },
    [player.time, project, spans, updateScene],
  );

  /* ---------- زیرنویس رنگی و ایموجی ---------- */
  const changeCaption = useCallback((patch: Partial<CaptionStyle>) => {
    setProject((current) => ({
      ...current,
      caption: normalizeCaptionStyle({ ...normalizeCaptionStyle(current.caption), ...patch }),
    }));
  }, []);

  /* ---------- نسبت تصویر ---------- */
  const aspect = normalizeAspect(project.aspect);

  const changeAspect = useCallback(
    (next: AspectId) => {
      const id = normalizeAspect(next);
      setProject((current) => ({ ...current, aspect: id }));
      showToast(`نسبت تصویر: ${aspectDef(id).label}`);
    },
    [showToast],
  );

  /* ---------- جابه‌جایی چیدمان روی پیش‌نمایش ---------- */
  const canEditLayout = !!selectedScene && supportsLayout(selectedScene.kind);
  const sceneLayout = useMemo(
    () => normalizeSceneLayout(selectedScene?.layout, selectedScene?.kind ?? 'title'),
    [selectedScene?.layout, selectedScene?.kind],
  );

  /** لایه‌های همین صحنه؛ هم نوار زمان و هم ویرایشگر روی بوم از همین می‌خوانند */
  const selectedSceneLayers = useMemo(
    () => (selectedScene ? sceneLayers(selectedScene, { bpm: project.beats?.bpm }) : []),
    [selectedScene, project.beats?.bpm],
  );

  /**
   * «تنظیماتِ همین انتخاب» (۲٫۱۳٫۰): هر چیزی روی بوم که انتخاب شود، پنل به
   * کارتِ همان چیز تبدیل می‌شود؛ با نبودِ انتخاب، پنلِ کاملِ صحنه برمی‌گردد.
   */
  const selectionCtx = useMemo(
    () => (selectedScene ? selectionContext(selectedScene, selectedLayers) : null),
    [selectedScene, selectedLayers],
  );

  /**
   * «کپی/چسباندنِ ظاهر» (۲٫۱۸٫۰): یک بار کپی، هر تعداد چسباندن. در
   * `localStorage` هم می‌ماند تا با بازکردنِ دوبارهٔ برنامه از دست نرود.
   */
  const [lookClip, setLookClip] = useState<LookSnapshot | null>(() => readLookClip());
  const storeLook = useCallback((look: LookSnapshot | null) => {
    setLookClip(look);
    writeLookClip(look);
  }, []);

  const copySelectionLook = useCallback(() => {
    if (!selectedScene || !selectionCtx || selectionCtx.kind === 'multi') return;
    const styleKey = textKeyFor(selectionCtx, selectedScene);
    const look = captureLook(
      selectedScene,
      selectionCtx.key,
      selectionCtx.kind === 'text' ? selectionCtx.key : styleKey,
      selectionCtx.label,
    );
    if (lookIsEmpty(look)) {
      showToast('این مورد ظاهرِ جدا ندارد (همان پیش‌فرض است)؛ چیزی برای کپی نیست.');
      return;
    }
    storeLook(look);
    showToast(`ظاهرِ «${selectionCtx.label}» کپی شد — هر جا خواستی بچسبانش.`);
  }, [selectedScene, selectionCtx, storeLook, showToast]);

  /**
   * پیش‌نمایشِ انیمیشن (۲٫۱۹٫۰): همان لایه‌ها با همان زمان‌بندی روی بوم پخش
   * می‌شوند. رندرر فقط برای همان هدف پشتهٔ پیش‌نمایش را می‌خواند، پس بقیهٔ
   * انیمیشن‌ها مزاحمِ دیدنِ این یکی نیستند.
   */
  const fxPreviewTimer = useRef<number | null>(null);
  const previewFx = useCallback(
    (target: string, layers: FxLayer[]) => {
      const renderer = rendererRef.current;
      if (!renderer) return;
      if (!layers.length) {
        showToast('این مورد هنوز انیمیشنی ندارد؛ از «+ انیمیشن» یکی اضافه کن.');
        return;
      }
      if (fxPreviewTimer.current) window.clearTimeout(fxPreviewTimer.current);
      if (player.playing) player.pause();
      const first = Math.min(...layers.map((layer) => layer.start));
      const from = Math.max(0, first - 0.2);
      const lastEnd = Math.max(...layers.map((layer) => layer.start + layer.duration));
      const sceneStart = spans[selectedIndex]?.start ?? 0;
      /** زمانِ شروعِ خودِ قسمت هم حساب می‌شود (کارتِ سوم دیرتر می‌آید) */
      const itemStart = selectedScene ? targetStartTime(selectedScene, target) : 0;
      renderer.setFxPreview({ target, layers });
      player.seek(Math.min(player.total, sceneStart + itemStart + from));
      player.play();
      const ms = Math.min(6000, Math.max(1100, (lastEnd - from + 0.45) * 1000));
      fxPreviewTimer.current = window.setTimeout(() => {
        renderer.setFxPreview(null);
        player.pause();
        fxPreviewTimer.current = null;
      }, ms);
    },
    [player, spans, selectedIndex, selectedScene, showToast],
  );

  /**
   * «کِی روی بوم چه می‌بینی» (۲٫۲۲٫۰): ثانیه‌ای از شروعِ همین قسمت → همان لحظه
   * روی بوم. پخش متوقف می‌شود و لایه‌های افکت هم به حالتِ واقعی برمی‌گردند تا
   * آنچه دیده می‌شود همان چیزی باشد که در ویدیو هست.
   */
  const scrubFx = useCallback(
    (target: string, seconds: number) => {
      const renderer = rendererRef.current;
      if (!renderer || !selectedScene) return;
      if (fxPreviewTimer.current) {
        window.clearTimeout(fxPreviewTimer.current);
        fxPreviewTimer.current = null;
      }
      renderer.setFxPreview(null);
      if (player.playing) player.pause();
      const sceneStart = spans[selectedIndex]?.start ?? 0;
      const at = sceneStart + targetStartTime(selectedScene, target) + Math.max(0, seconds);
      player.seek(Math.min(player.total, at));
    },
    [player, spans, selectedIndex, selectedScene],
  );

  /**
   * «فریم‌های کلیدی» (۲٫۲۳٫۰): سه لحظهٔ محور (شروع/میانه/انتها) از همان قسمت،
   * هر کدام با عکسِ همان فریم. عکس از همان رندرِ واقعی گرفته می‌شود، بعد بوم به
   * لحظهٔ فعلی برمی‌گردد تا کاربر چیزی از دست ندهد.
   */
  const [keyframes, setKeyframes] = useState<Record<string, Keyframe[]>>({});
  /** «قبل» برای مقایسه (۲٫۲۴٫۰) */
  const [keyframeBaseline, setKeyframeBaseline] = useState<Record<string, Keyframe[]>>({});
  /**
   * عکسِ فوریِ همان لحظهٔ عکس‌برداری (۲٫۲۵٫۰): برای هر هدف و هر طرف. «این را
   * نگه دار» همین را برمی‌گرداند، پس تصمیم واقعاً اعمال می‌شود — نه فقط دیده.
   */
  const [frameLooks, setFrameLooks] = useState<Record<string, SceneLook>>({});
  const [chosenSide, setChosenSide] = useState<Record<string, 'before' | 'after'>>({});
  const captureKeyframes = useCallback(
    (target: string, slot: 'before' | 'after' = 'after') => {
      const renderer = rendererRef.current;
      if (!renderer || !selectedScene) return;
      const span = fxTrackSpan(fxLayersFor(selectedScene, target), selectedScene.duration);
      const times = keyframeTimes(span);
      const base = (spans[selectedIndex]?.start ?? 0) + targetStartTime(selectedScene, target);
      const frames = times
        .map((time) => ({ time, image: renderer.capture(project, spans, base + time) ?? '' }))
        .filter((frame) => Boolean(frame.image));
      /** بوم به همان لحظه‌ای برگردد که کاربر داشته است */
      renderer.draw(project, spans, playheadRef.current);
      if (!frames.length) {
        showToast('عکسِ فریم گرفته نشد؛ دوباره امتحان کن.');
        return;
      }
      setFrameLooks((current) => ({
        ...current,
        [`${target}:${slot}`]: captureSceneLook(selectedScene),
      }));
      setChosenSide((current) => {
        if (!(target in current)) return current;
        const next = { ...current };
        delete next[target];
        return next;
      });

      if (slot === 'before') {
        setKeyframeBaseline((current) => ({ ...current, [target]: frames }));
        showToast(
          `${toFa(frames.length)} فریمِ «قبل» ثبت شد — حالا یک چیز را عوض کن و «بعد» را بگیر.`,
        );
      } else {
        setKeyframes((current) => ({ ...current, [target]: frames }));
        showToast(`${toFa(frames.length)} فریمِ کلیدی ساخته شد.`);
      }
    },
    [selectedScene, spans, selectedIndex, project, showToast],
  );

  /**
   * «کیتِ ظاهر» (۲٫۲۶٫۰): حالتِ فعلیِ همین قسمت با یک نام در کتابخانه ذخیره
   * می‌شود و بعداً روی هر قسمتی با یک کلیک می‌نشیند.
   */
  const [lookKits, setLookKits] = useState<LookKit[]>(() => readLookKits());
  const commitLookKits = useCallback((next: LookKit[]) => {
    setLookKits(next);
    writeLookKits(next);
  }, []);

  const saveLookKit = useCallback(
    (target: string, name: string) => {
      if (!selectedScene) return;
      const styleKey = styleKeyForTarget(selectedScene, target);
      const look = captureLook(selectedScene, target, styleKey, fxTargetLabel(target));
      const kit = makeLookKit(name, look);
      if (!kit) {
        showToast('این قسمت ظاهرِ جدا ندارد؛ چیزی برای ذخیره نیست.');
        return;
      }
      commitLookKits(upsertLookKit(lookKits, kit));
      showToast(`«${kit.name}» در کیت‌های ظاهر ذخیره شد.`);
    },
    [selectedScene, lookKits, commitLookKits, showToast],
  );

  const applyLookKit = useCallback(
    (target: string, kit: LookKit) => {
      if (!selectedScene) return;
      const styleKey = styleKeyForTarget(selectedScene, target);
      updateScene(
        applyLook(
          selectedScene,
          { keys: [target], styleKeys: styleKey ? [styleKey] : [], media: target === 'media' },
          kit.look,
          'replace',
        ),
      );
      showToast(`«${kit.name}» روی ${fxTargetLabel(target)} نشست.`);
    },
    [selectedScene, updateScene, showToast],
  );

  const deleteLookKit = useCallback(
    (id: string) => {
      commitLookKits(removeLookKit(lookKits, id));
      showToast('کیت از کتابخانه حذف شد.');
    },
    [lookKits, commitLookKits, showToast],
  );

  /**
   * «سبک‌های پروژه» (۲٫۲۸٫۰): پوسته، رنگ لهجه، کادر، زیرنویس و حسِ حرکت در یک
   * بستهٔ نام‌دار؛ با یک کلیک روی کلِ پروژه می‌نشیند (بدونِ دست‌زدن به محتوا).
   */
  const [projectStyles, setProjectStyles] = useState<ProjectStyle[]>(() => readProjectStyles());
  const commitProjectStyles = useCallback((next: ProjectStyle[]) => {
    setProjectStyles(next);
    writeProjectStyles(next);
  }, []);

  const saveProjectStyle = useCallback(
    (name: string, kitIds?: string[]) => {
      /** فقط کیت‌هایی که کاربر تیک زده؛ بی‌تیک = سبکِ بدونِ کیت (۲٫۳۰٫۰) */
      const picked = kitIds ? lookKits.filter((kit) => kitIds.includes(kit.id)) : lookKits;
      const style = captureProjectStyle(project, name, Date.now(), picked);
      if (!style) {
        showToast('یک نام برای سبک بنویس تا ذخیره شود.');
        return;
      }
      commitProjectStyles(upsertProjectStyle(projectStyles, style));
      showToast(
        style.lookKits?.length
          ? `سبکِ «${style.name}» با ${toFa(style.lookKits.length)} کیتِ ظاهر ذخیره شد.`
          : `سبکِ «${style.name}» ذخیره شد (بدونِ کیتِ ظاهر).`,
      );
    },
    [project, projectStyles, lookKits, commitProjectStyles, showToast],
  );

  /** چیدمانِ خودکارِ همهٔ صحنه‌ها با یک کلیک (۲٫۳۸٫۰) */
  const scheduleAllScenes = useCallback(
    (mode: 'even' | 'beat') => {
      const result = autoScheduleProject(project, {
        mode,
        bpm: project.beats?.bpm ?? null,
      });
      if (!result.scenes) {
        showToast('هیچ صحنه‌ای انیمیشن ندارد؛ اول از پنلِ انیمیشن یکی اضافه کن.');
        return;
      }
      setProject(result.project);
      showToast(
        `${toFa(result.scenes)} صحنه · ${toFa(result.layers)} انیمیشن، ${
          result.mode === 'beat' ? 'روی ضرب' : 'هموار'
        } چیده شد.`,
      );
    },
    [project, showToast],
  );

  const useProjectStyle = useCallback(
    (style: ProjectStyle) => {
      setProject((current) => applyProjectStyle(current, style));
      /**
       * سبکِ کامل (۲٫۲۹٫۰): کیت‌های ظاهرِ همراهش هم وارد کتابخانه می‌شوند
       * (هم‌نام‌ها رد می‌شوند تا نسخهٔ فعلی حفظ شود).
       */
      if (style.lookKits?.length) {
        const merge = mergeByName(lookKits, style.lookKits);
        if (merge.added) commitLookKits(merge.items.slice(0, 40));
        showToast(
          `سبکِ «${style.name}» اعمال شد${merge.added ? ` · ${toFa(merge.added)} کیت هم اضافه شد` : ''}.`,
        );
        return;
      }
      showToast(`سبکِ «${style.name}» روی کلِ پروژه نشست.`);
    },
    [lookKits, commitLookKits, showToast],
  );

  /**
   * «این را نگه دار» (۲٫۲۵٫۰): حالتِ همان طرف برمی‌گردد — پشتهٔ افکت، استایلِ
   * متن‌ها و قابِ تصویر — و بوم همان لحظه بازکشیده می‌شود.
   */
  const keepFrameSide = useCallback(
    (target: string, side: 'before' | 'after') => {
      const look = frameLooks[`${target}:${side}`];
      if (!look || !selectedScene) {
        showToast('برای این طرف هنوز عکسی ثبت نشده است.');
        return;
      }
      updateScene(applySceneLook(selectedScene, look));
      setChosenSide((current) => ({ ...current, [target]: side }));
      showToast(
        side === 'before'
          ? 'حالتِ «قبل» برگشت — همان چیزی که مقایسه نشان می‌داد.'
          : 'حالتِ «بعد» نگه داشته شد.',
      );
    },
    [frameLooks, selectedScene, updateScene, showToast],
  );

  /** پیش‌نمایش نباید بعد از بستنِ برنامه/عوض‌شدنِ صحنه آویزان بماند */
  useEffect(
    () => () => {
      if (fxPreviewTimer.current) window.clearTimeout(fxPreviewTimer.current);
      rendererRef.current?.setFxPreview(null);
    },
    [],
  );

  const pasteSelectionLook = useCallback(
    (mode: LookPasteMode) => {
      if (!selectedScene || !selectionCtx || !lookClip) return;
      const keys =
        selectionCtx.kind === 'multi' ? selectionCtx.keys ?? [] : [selectionCtx.key];
      if (!keys.length) return;
      const styleKeys =
        selectionCtx.kind === 'multi'
          ? selectionCtx.styleKeys ?? []
          : (() => {
              const key = textKeyFor(selectionCtx, selectedScene);
              return key ? [key] : [];
            })();
      updateScene(
        applyLook(
          selectedScene,
          { keys, styleKeys, media: keys.includes('media') },
          lookClip,
          mode,
        ),
      );
      showToast(
        mode === 'replace'
          ? `ظاهرِ «${lookClip.sourceLabel}» روی ${toFa(keys.length)} مورد نشست.`
          : `ظاهرِ «${lookClip.sourceLabel}» به افکت‌های ${toFa(keys.length)} مورد اضافه شد.`,
      );
    },
    [selectedScene, selectionCtx, lookClip, updateScene, showToast],
  );

  /**
   * انتخابِ لایه از تایم‌لاین (۲٫۱۵٫۰): خواستهٔ کاربر «با انتخابِ لایه از
   * تایم‌لاین، خطِ زمان به ابتدای محتوای آن لایه پرش کند، تنظیماتش بیاید و
   * همان چیز روی صحنه انتخاب شود». پس سه کار با هم: انتخاب، پرشِ زمان به
   * شروعِ همان لایه (+ کمی جلوتر تا ورودش تمام شود) و باز شدن پنل.
   */
  const focusLayers = useCallback(
    (ids: string[]) => {
      stageSelectionClientX.current = null;
      setSelectedLayers(ids);
      if (!ids.length || !selectedScene) return;
      /**
       * در انتخابِ چندگانه به «اولین» موردِ انتخاب‌شده می‌رویم تا همه با هم در
       * دید باشند؛ در انتخابِ تکی همان مورد.
       */
      const reveals = ids
        .map((id) => revealForLayer(selectedScene, id))
        .filter((entry): entry is NonNullable<typeof entry> => entry !== null);
      if (!reveals.length) return;
      const reveal = reveals.reduce((first, entry) => (entry.time < first.time ? entry : first));
      if (player.playing) player.pause();
      const sceneStart = spans[selectedIndex]?.start ?? 0;
      player.seek(Math.min(player.total, sceneStart + reveal.time));
    },
    [selectedScene, player, spans, selectedIndex],
  );

  /**
   * کادرِ انتخابِ المان‌ها روی بوم (۲٫۰٫۶۰).
   *
   * خواستهٔ کاربر: «در جابجاییِ المان‌های صحنه یک ویجت روی صفحه ظاهر می‌شود؛
   * منظورم این نبود. با انتخابِ المان دستگیره‌های اطرافش ظاهر شود و راحت با موس
   * جابجا گردد؛ چیزی به صفحه اضافه نکن». پس کارتِ ویرایشگرِ روی بوم حذف شد و
   * فقط کادرِ دستگیره‌دار می‌ماند که از کادرِ واقعیِ همان المان در آخرین فریم
   * می‌آید و هر تغییرِ جای المان را هم‌گام می‌گیرد.
   */
  const selectedItemIds = useMemo(() => {
    if (player.playing || present) return [] as string[];
    return selectedSceneLayers
      .filter(
        (layer) =>
          selectedLayers.includes(layer.id) &&
          /* عنوان و زیرعنوان هم کادرِ انتخاب می‌گیرند، ولی بدونِ دستگیره (۲٫۱٫۶) */
          (layer.kind === 'item' ||
            layer.kind === 'heading' ||
            layer.kind === 'subtitle' ||
            layer.kind === 'caption' ||
            layer.kind === 'media' ||
            layer.kind === 'overlay'),
      )
      .map((layer) => layer.id);
  }, [player.playing, present, selectedLayers, selectedSceneLayers]);

  /** نامِ المانِ انتخاب‌شده برای نوارِ بالای بوم (جای برچسبِ کارتِ حذف‌شده) */
  const selectedLayerLabel = useMemo(() => {
    const id = selectedLayers[selectedLayers.length - 1];
    if (!id) return null;
    return selectedSceneLayers.find((layer) => layer.id === id)?.label ?? null;
  }, [selectedLayers, selectedSceneLayers]);

  const selectedItemCount = MOVABLE_ITEM_KINDS.has(selectedScene.kind) || selectedScene.kind === 'spatial'
    ? selectedLayers.filter((id) => /^item-[0-9]+$/.test(id)).length
    : 0;
  const selectionCanDrag = selectedLayers.some((id) => {
    if (id.startsWith('overlay-')) return true;
    if (id === 'heading' || id === 'subtitle') return supportsLayout(selectedScene.kind);
    const itemMatch = /^item-([0-9]+)$/.exec(id);
    if (itemMatch) {
      const index = Number(itemMatch[1]);
      return (
        (MOVABLE_ITEM_KINDS.has(selectedScene.kind) || selectedScene.kind === 'spatial') &&
        !isItemLocked(selectedScene, index)
      );
    }
    return false;
  });

  const [selectionBoxes, setSelectionBoxes] = useState<StageSelectionBox[]>([]);
  /** پایهٔ بزرگی پیش از شروعِ کشیدنِ دستگیره (۲٫۱٫۳) */
  const resizeRef = useRef<{
    index: number;
    base: number;
    offset: { x: number; y: number };
    box: StageDirectBox;
    handle: StageDirectHandle;
    historyStarted?: boolean;
  } | null>(null);
  const rotateRef = useRef<{
    id: string;
    base: number;
    historyStarted?: boolean;
  } | null>(null);
  const selectionKey = selectedItemIds.join('|');

  useEffect(() => {
    if (!selectionKey) {
      setSelectionBoxes((current) => (current.length === 0 ? current : []));
      return;
    }
    const ids = selectionKey.split('|');
    let alive = true;
    let frame = 0;
    let last = '';
    const tick = () => {
      if (!alive) return;
      const hits = rendererRef.current?.hitBoxes() ?? [];
      const boxes: StageSelectionBox[] = [];
      ids.forEach((id) => {
        const hit = hits.find((entry) => entry.id === id);
        if (!hit) return;
        const itemIndex = /^item-([0-9]+)$/.exec(id)?.[1];
        const index = itemIndex === undefined ? null : Number(itemIndex);
        const locked = index !== null && isItemLocked(selectedScene, index);
        const canTransform = index !== null && !locked &&
          (MOVABLE_ITEM_KINDS.has(selectedScene.kind) || selectedScene.kind === 'spatial');
        const storedRotation = index !== null && selectedScene.kind === 'spatial'
          ? normalizeSpatial(selectedScene.spatial).items[index]?.rotation ?? 0
          : index !== null
            ? itemRotationOf(selectedScene, index)
            : 0;
        boxes.push({
          id,
          x: Math.round(hit.x),
          y: Math.round(hit.y),
          w: Math.round(hit.w),
          h: Math.round(hit.h),
          /** قفل، دستگیرهٔ resize و rotate را هم از روی بوم برمی‌دارد. */
          resizable: canTransform,
          rotatable: canTransform,
          rotation: index !== null ? hit.rotation ?? storedRotation : undefined,
        });
      });
      const key = boxes.map((box) =>
        `${box.id}:${box.x},${box.y},${box.w},${box.h}:${box.rotation ?? 0}:${box.resizable ? 1 : 0}:${box.rotatable ? 1 : 0}`,
      ).join(';');
      if (key !== last) {
        last = key;
        setSelectionBoxes(boxes);
      }
      frame = window.requestAnimationFrame(tick);
    };
    frame = window.requestAnimationFrame(tick);
    return () => {
      alive = false;
      window.cancelAnimationFrame(frame);
    };
  }, [selectionKey, selectedScene]);

  const moveLayoutBlock = useCallback(
    (block: LayoutBlock, offset: Offset) => {
      const scene = selectedScene;
      if (!scene || !supportsLayout(scene.kind)) return;
      const base = normalizeSceneLayout(scene.layout, scene.kind);
      updateScene({ ...scene, layout: moveBlock(base, block, offset, scene.kind) });
    },
    [selectedScene, updateScene],
  );

  const toggleLayerLock = useCallback(
    (block: LayoutBlock) => {
      const scene = selectedScene;
      if (!scene || !supportsLayout(scene.kind)) return;
      const base = normalizeSceneLayout(scene.layout, scene.kind);
      updateScene({ ...scene, layout: toggleBlockLock(base, block, scene.kind) });
    },
    [selectedScene, updateScene],
  );

  /** تامبنیلِ زندهٔ صحنه‌ها برای فهرست (۲٫۰٫۵۹) */
  const sceneThumbs = useSceneThumbs(project, spans, provinces);

  /**
   * ردیفِ انتخاب‌شده روی نوارِ زمان (۲٫۰٫۵۸): تنظیماتِ همان ردیف در تبِ «صحنه»
   * و بالای پنلِ تنظیمات باز می‌شود — خواستهٔ کاربر: «با کلیک روی هر ردیف
   * تنظیماتش در همین پنل سمت چپ ظاهر شود».
   */
  const panelLayer = useMemo(() => {
    if (!selectedScene || selectedLayers.length !== 1) return null;
    const layers = sceneLayers(selectedScene, { bpm: project.beats?.bpm });
    return layers.find((layer) => layer.id === selectedLayers[0]) ?? null;
  }, [selectedScene, selectedLayers, project.beats?.bpm]);

  const resetLayout = useCallback(() => {
    const scene = selectedScene;
    if (!scene) return;
    updateScene({ ...scene, layout: null });
  }, [selectedScene, updateScene]);

  /**
   * بندِ ۹ درخواستِ کاربر: «جابه‌جایی با کلیک و جابهجا کردن روی صحنه». پس حالتِ
   * جدا لازم نیست؛ دستگیره‌ها هر وقت پخش نباشد روی خودِ پیش‌نمایش هستند و همین
   * کلید فقط پنهان/نمایانشان می‌کند.
   */
  const toggleLayoutEdit = useCallback(() => {
    setLayoutHandlesHidden((hidden) => !hidden);
    player.pause();
  }, [player]);

  useEffect(() => {
    if (present) setLayoutHandlesHidden(false);
  }, [present]);

  /* ---------- انتخاب نقطه روی نقشه ---------- */
  const pickingScene = picking
    ? project.scenes.find((scene) => scene.id === picking.sceneId)
    : undefined;

  const pickerInitial = (() => {
    if (pickingScene && pickingScene.kind === 'map') {
      const point = pickingScene.map.fromPoint;
      // ویرایشِ مسیر موجود: دوربین وسطِ مبدأ و مقصد باز شود تا هر دو در کادر
      // باشند (۲٫۰٫۱۱)
      const end = pickingScene.map.toPoint;
      if (point && end) {
        return { lat: (point.lat + end.lat) / 2, lon: (point.lon + end.lon) / 2 };
      }
      if (point) return { lat: point.lat, lon: point.lon };
      const city = CITY_MAP[pickingScene.map.from] ?? CITIES[0];
      return { lat: city.lat, lon: city.lon };
    }
    if (pickingScene && pickingScene.kind === 'focus') {
      /** وسطِ همهٔ نقطه‌های مسیر، تا هنگام ویرایش همه در کادر باشند (۲٫۰٫۱۹) */
      const all: Array<{ lat: number; lon: number }> = [];
      if (pickingScene.focus.target) all.push(pickingScene.focus.target);
      (pickingScene.focus.waypoints ?? []).forEach((item) => {
        if (item.point) all.push(item.point);
      });
      if (all.length) {
        return {
          lat: all.reduce((sum, point) => sum + point.lat, 0) / all.length,
          lon: all.reduce((sum, point) => sum + point.lon, 0) / all.length,
        };
      }
      const city = CITY_MAP[pickingScene.focus.cityId] ?? CITIES[0];
      return { lat: city.lat, lon: city.lon };
    }
    return { lat: 29.5918, lon: 52.5837 };
  })();

  /**
   * نقطه‌های فعلیِ صحنه (۲٫۰٫۱۱) تا پنجره‌ی نقشه از قبل پر باز شود و کاربر
   * بتواند فقط مقصد را عوض کند، نه اینکه هر دو نقطه را از نو بزند.
   */
  const pickerInitialPoints = (() => {
    if (pickingScene && pickingScene.kind === 'map') {
      const list: PickedPoint[] = [];
      if (pickingScene.map.fromPoint) {
        list.push({
          lat: pickingScene.map.fromPoint.lat,
          lon: pickingScene.map.fromPoint.lon,
          label: pickingScene.map.fromLabel || 'مبدأ',
        });
      }
      if (pickingScene.map.toPoint) {
        list.push({
          lat: pickingScene.map.toPoint.lat,
          lon: pickingScene.map.toPoint.lon,
          label: pickingScene.map.toLabel || 'مقصد',
        });
      }
      return list;
    }
    if (pickingScene && pickingScene.kind === 'focus') {
      const list: PickedPoint[] = [];
      if (pickingScene.focus.target) {
        list.push({
          lat: pickingScene.focus.target.lat,
          lon: pickingScene.focus.target.lon,
          label: pickingScene.focus.targetLabel || 'مکان هدف',
        });
      }
      // نقطهٔ دوم تا آخر (۲٫۰٫۱۹)؛ اگر نبود، همان toPoint قدیمی
      const waypoints = pickingScene.focus.waypoints ?? [];
      if (waypoints.length) {
        waypoints.forEach((item, index) => {
          if (!item.point) return;
          list.push({
            lat: item.point.lat,
            lon: item.point.lon,
            label: item.label || `نقطهٔ ${toFa(index + 2)}`,
          });
        });
      } else if (pickingScene.focus.toPoint) {
        list.push({
          lat: pickingScene.focus.toPoint.lat,
          lon: pickingScene.focus.toPoint.lon,
          label: pickingScene.focus.toLabel || 'نقطهٔ پایان',
        });
      }
      return list;
    }
    return [];
  })();

  const pickerLabels = (() => {
    if (pickingScene && pickingScene.kind === 'map') {
      return [pickingScene.map.fromLabel || 'مبدأ', pickingScene.map.toLabel || 'مقصد'];
    }
    if (pickingScene && pickingScene.kind === 'focus') {
      const count = 8;
      const list = [pickingScene.focus.targetLabel || 'مکان هدف'];
      (pickingScene.focus.waypoints ?? []).forEach((item, index) => {
        list.push(item.label || `نقطهٔ ${toFa(index + 2)}`);
      });
      while (list.length < count) list.push(`نقطهٔ ${toFa(list.length + 1)}`);
      return list;
    }
    return ['مبدأ', 'مقصد'];
  })();

  const applyPicked = useCallback(
    (points: PickedPoint[], mode: 'cities' | 'points' = 'points') => {
      if (!picking) return;
      const scene = project.scenes.find((item) => item.id === picking.sceneId);
      if (scene && scene.kind === 'map' && points.length >= 2 && mode === 'cities') {
        // مسیر بین دو شهر: شناسه‌ی شهرها ذخیره می‌شود، نه نقطه‌ی آزاد
        const cityOf = (point: PickedPoint) => {
          if (point.cityId && CITY_MAP[point.cityId]) return CITY_MAP[point.cityId];
          let best = CITIES[0];
          let bestDistance = Infinity;
          CITIES.forEach((city) => {
            const distance = Math.hypot(city.lat - point.lat, city.lon - point.lon);
            if (distance < bestDistance) {
              bestDistance = distance;
              best = city;
            }
          });
          return best;
        };
        const from = cityOf(points[0]);
        const to = cityOf(points[1]);
        const next: MapScene = {
          ...scene,
          map: {
            ...scene.map,
            from: from.id,
            to: to.id,
            fromPoint: null,
            toPoint: null,
            fromLabel: '',
            toLabel: '',
            street: false,
            follow: scene.map.follow ?? 'route',
          },
        };
        updateScene(next);
        showToast(`مسیر ${from.name} تا ${to.name} تنظیم شد.`);
        setPicking(null);
        return;
      }
      if (scene && scene.kind === 'map' && points.length >= 2) {
        const next: MapScene = {
          ...scene,
          map: {
            ...scene.map,
            fromPoint: { lat: points[0].lat, lon: points[0].lon },
            toPoint: { lat: points[1].lat, lon: points[1].lon },
            fromLabel: points[0].label,
            toLabel: points[1].label,
            street: true,
            // مسیر درون‌شهری: دوربین نشانگر را وسط نگه می‌دارد تا حرکت دیده شود
            follow: 'marker',
          },
        };
        updateScene(next);
        setWarmNonce((value) => value + 1);
        showToast('مسیر درون‌شهری تنظیم شد.');
      } else if (scene && scene.kind === 'focus' && points.length >= 1) {
        /**
         * نقطهٔ دوم تا آخر به ترتیب ذخیره می‌شوند (۲٫۰٫۱۹)؛ `toPoint` آینهٔ
         * نقطهٔ اول می‌ماند تا پروژه‌های قدیمی و بقیهٔ کد همچنان کار کند.
         */
        /**
         * اگر نقطه‌ای از قبل در همان حدود بوده، توقف/کارت/تصویرش حفظ می‌شود؛
         * وگرنه انتخاب دوبارهٔ نقطه‌ها همهٔ تنظیمات توقف را پاک می‌کرد.
         */
        const previous = scene.focus.waypoints ?? [];
        const waypoints = points.slice(1).map((point, index) => {
          const match = previous.find(
            (item) =>
              item.point &&
              Math.hypot(
                (item.point.lat - point.lat) * 111_320,
                (item.point.lon - point.lon) *
                  111_320 *
                  Math.cos((point.lat * Math.PI) / 180),
              ) < 40,
          );
          return {
            id: match?.id ?? `wp-${index}-${Math.round(point.lat * 1e5)}`,
            label: match?.label || point.label || `نقطهٔ ${toFa(index + 2)}`,
            point: { lat: point.lat, lon: point.lon },
            hold: match?.hold ?? 2,
            card: match?.card ?? '',
            mediaId: match?.mediaId ?? null,
            mode: match?.mode ?? ('card' as const),
            side: match?.side ?? ('auto' as const),
            size: match?.size ?? 1,
            anim: match?.anim ?? ('reveal' as const),
          };
        });
        const first = waypoints[0];
        const next: FocusScene = {
          ...scene,
          focus: {
            ...scene.focus,
            target: { lat: points[0].lat, lon: points[0].lon },
            targetLabel: points[0].label || scene.focus.targetLabel,
            waypoints,
            toPoint: first ? { ...first.point } : null,
            toLabel: first ? first.label : '',
          },
        };
        updateScene(next);
        setWarmNonce((value) => value + 1);
        showToast(
          waypoints.length
            ? `مسیر با ${toFa(waypoints.length)} نقطه تنظیم شد (مبدأ + ${toFa(waypoints.length)}).`
            : 'مکان هدف ثبت شد.',
        );
      }
      setPicking(null);
    },
    [picking, project.scenes, showToast, updateScene],
  );

  const addScene = useCallback(
    (kind: SceneKind) => {
      const template = DEFAULT_SCENE_TEMPLATES[kind]();
      setProject((current) => {
        const index = current.scenes.findIndex((scene) => scene.id === selectedId);
        // الگوی پیش‌فرض همین نوع، اگر تعیین شده باشد (۱٫۹۹٫۱۴)
        const scene = applyDefaultPreset(current, template);
        const scenes = [...current.scenes];
        scenes.splice(index + 1, 0, scene);
        return { ...current, scenes };
      });
      setSelectedId(template.id);
      setTab('scene');
      showToast(`صحنه‌ی «${KIND_LABEL[kind]}» افزوده شد.`);
    },
    [selectedId, showToast],
  );

  /**
   * افزودن المان (۱٫۹۴٫۰): اگر صحنه‌ی داشبورد انتخاب شده باشد ویجت به همان
   * تخته می‌رود؛ وگرنه یک صحنه‌ی داشبورد تازه با همین المان ساخته می‌شود —
   * با «محو = بلور» و فوکسِ دنبال‌کننده‌ی کارت فعال، آماده‌ی پخش.
   */
  const addWidget = useCallback(
    (kind: WidgetKind) => {
      const widget = widgetDemo(kind);
      const current = project.scenes.find((scene) => scene.id === selectedId);
      if (current && current.kind === 'board') {
        const board = current as BoardScene;
        if (board.elements.length >= 6) {
          showToast('این تخته پر است؛ حداکثر ۶ کارت جا می‌شود.');
          return;
        }
        updateScene({ ...board, elements: [...board.elements, widget] });
        setTab('elements');
        showToast('به تخته‌ی داشبورد اضافه شد.');
        return;
      }
      const template = DEFAULT_SCENE_TEMPLATES.board();
      const scene: BoardScene = {
        ...template,
        elements: [widget],
        title: template.title,
        spotlight: { ...DEFAULT_FOCUS_BLUR },
      };
      setProject((currentProject) => {
        const index = currentProject.scenes.findIndex((item) => item.id === selectedId);
        const scenes = [...currentProject.scenes];
        scenes.splice(index + 1, 0, scene);
        return { ...currentProject, scenes };
      });
      setSelectedId(scene.id);
      setTab('elements');
      showToast('صحنه‌ی داشبورد با المان تازه ساخته شد.');
    },
    [project.scenes, selectedId, showToast, updateScene],
  );

  /**
   * افزودن المان رویدادی (۱٫۹۵٫۰): روی صحنه‌ی انتخاب‌شده می‌نشیند — کالاوت،
   * حلقه، چت، تایمر یا آدمک — با انیمیشن و پیش‌فرض آماده. حداکثر شش المان.
   */
  const addOverlay = useCallback(
    (kind: OverlayKind) => {
      const current = project.scenes.find((scene) => scene.id === selectedId);
      if (!current) return;
      const list = normalizeOverlays(current.overlays);
      if (list.length >= 6) {
        showToast('این صحنه پر است؛ حداکثر ۶ المان رویدادی جا می‌شود.');
        return;
      }
      /**
       * ثانیهٔ درج = محلِ خطِ زمان (۲٫۰٫۵۱). از `playheadRef` می‌خوانیم تا این
       * تابع با هر فریمِ پخش دوباره ساخته نشود.
       */
      const at = playheadRef.current;
      updateScene({ ...current, overlays: [...list, overlayAt(kind, at)] });
      setTab('elements');
      showToast(
        at > 0.05
          ? `المان روی صحنه اضافه شد؛ از ثانیهٔ ${toFa(at.toFixed(1)).replace('.', '٫')} شروع می‌شود.`
          : 'المان روی صحنه اضافه شد.',
      );
    },
    [project.scenes, selectedId, showToast, updateScene],
  );

  /**
   * افزودن قالب صحنه (۱٫۹۶٫۰): کلاژ عکس یا دوربین سه‌بعدی. صحنه‌ی کامل بعد از
   * صحنه‌ی انتخاب‌شده درج می‌شود و از رسانه‌های خود پروژه پر می‌شود.
   */
  const addSceneTemplate = useCallback(
    (id: SceneTemplateId) => {
      const scene = buildSceneTemplate(id, project.media ?? []);
      if (!scene) return;
      setProject((current) => {
        const index = current.scenes.findIndex((item) => item.id === selectedId);
        const scenes = [...current.scenes];
        scenes.splice(index + 1, 0, scene);
        return { ...current, scenes };
      });
      setSelectedId(scene.id);
      showToast('قالب صحنه افزوده شد.');
    },
    [project.media, selectedId, showToast],
  );

  /** صحنه‌های آماده از متن/ورد: بعد از صحنه‌ی انتخاب‌شده اضافه می‌شوند */
  const importScenes = useCallback(
    (scenes: Scene[], media: MediaItem[] = []) => {
      if (!scenes.length) return;
      setProject((current) => {
        const index = current.scenes.findIndex((scene) => scene.id === selectedId);
        const list = [...current.scenes];
        list.splice(index + 1, 0, ...scenes);
        const library = media.length ? [...current.media, ...media] : current.media;
        return normalizeProject({ ...current, scenes: list, media: library }, current);
      });
      setSelectedId(scenes[0].id);
      setTab('scenes');
      showToast(`${toFa(scenes.length)} صحنه از متن افزوده شد.`);
    },
    [selectedId, showToast],
  );

  const deleteScene = useCallback(
    (id: string) => {
      const deletedIndex = project.scenes.findIndex((scene) => scene.id === id);
      if (deletedIndex < 0 || project.scenes.length <= 1) return;
      const remaining = project.scenes.filter((scene) => scene.id !== id);
      setProject((current) => {
        if (current.scenes.length <= 1) return current;
        const scenes = current.scenes.filter((scene) => scene.id !== id);
        return { ...current, scenes };
      });
      if (selectedId === id) {
        const nextIndex = Math.min(deletedIndex, remaining.length - 1);
        const next = remaining[nextIndex];
        if (next) {
          const nextSpan = sceneSpans({ ...project, scenes: remaining })[nextIndex];
          setSelectedId(next.id);
          if (nextSpan) {
            // spanهای پروژهٔ جدید را حساب می‌کنیم تا بعد از حذف، نشانگر دقیقاً
            // روی شروعِ صحنهٔ انتخاب‌شده بماند؛ نه روی زمانِ قدیمیِ آن.
            player.seek(nextSpan.start + 0.02);
          }
        }
      }
      showToast('صحنه حذف شد.');
    },
    [project.scenes, selectedId, showToast, player.seek],
  );

  const duplicateSceneById = useCallback(
    (id: string) => {
      const source = project.scenes.find((scene) => scene.id === id);
      if (!source) return;
      const copy = duplicateScene(source);
      setProject((current) => {
        const index = current.scenes.findIndex((scene) => scene.id === id);
        if (index < 0) return current;
        const scenes = [...current.scenes];
        scenes.splice(index + 1, 0, copy);
        return { ...current, scenes };
      });
      setSelectedId(copy.id);
      showToast('صحنه تکثیر شد.');
    },
    [project.scenes, showToast],
  );

  /**
   * جابه‌جاییِ صحنه با درگ در فهرست (۲٫۰٫۵۹). خواستهٔ کاربر: «لیستِ صحنه‌ها با
   * درگ ترتیبشان عوض شود و دکمه‌های بالا/پایین حذف شوند».
   */
  const reorderScene = useCallback((from: number, to: number) => {
    setProject((current) => {
      if (from === to) return current;
      const scenes = current.scenes.slice();
      if (from < 0 || from >= scenes.length) return current;
      const [moved] = scenes.splice(from, 1);
      const target = Math.max(0, Math.min(scenes.length, to));
      scenes.splice(target, 0, moved);
      return { ...current, scenes };
    });
  }, []);

  const moveScene = useCallback((id: string, direction: -1 | 1) => {
    setProject((current) => {
      const index = current.scenes.findIndex((scene) => scene.id === id);
      const target = index + direction;
      if (index < 0 || target < 0 || target >= current.scenes.length) return current;
      const scenes = [...current.scenes];
      [scenes[index], scenes[target]] = [scenes[target], scenes[index]];
      return { ...current, scenes };
    });
  }, []);

  const selectScene = useCallback(
    (index: number) => {
      const scene = project.scenes[index];
      if (!scene) return;
      setSelectedId(scene.id);
      player.seekScene(index);
    },
    [player, project.scenes],
  );

  const openSceneSettings = useCallback(
    (index: number) => {
      selectScene(index);
      setTab('scene');
    },
    [selectScene],
  );

  const selectSceneKeepTab = useCallback(
    (index: number) => {
      const scene = project.scenes[index];
      if (!scene) return;
      setSelectedId(scene.id);
      /**
       * پیش‌نمایش باید همان صحنه‌ای باشد که ویرایش می‌شود (۲٫۰٫۱۶).
       *
       * ایراد کاربر: «تنظیمات رنگ و سرعت مسیر را عوض می‌کنم ولی در عمل اتفاقی
       * نمی‌افتد.» علت: انتخاب صحنه از نوار زمان، تنها انتخاب را عوض می‌کرد و
       * نشانگر پخش جای دیگری می‌ماند؛ پس بوم همان صحنه‌ی قبلی را می‌کشید و
       * تغییرِ تنظیمات دیده نمی‌شد. حالا در حالت توقف، نشانگر روی همان صحنه
       * می‌رود.
       */
      if (!player.playing) player.seekScene(index);
    },
    [player, project.scenes],
  );

  /* ---------- نریشن ---------- */
  // پخش با ژست کاربر شروع می‌شود تا مرورگر اجازه‌ی صدا بدهد
  /** پیش‌بارگذاری کاشی‌های نقشه پیش از پخش (اینترنت کند) */
  const [preloadState, setPreloadState] = useState<{ running: boolean; done: number; total: number }>(
    { running: false, done: 0, total: 0 },
  );

  /** کاشی‌های ذخیره‌شده در مرورگر (نقشه‌ی آفلاین دائمی) */
  const [storedTiles, setStoredTiles] = useState<{ count: number; bytes: number }>({
    count: 0,
    bytes: 0,
  });
  const refreshStored = useCallback(async () => {
    try {
      setStoredTiles(await storedTileStats());
    } catch {
      setStoredTiles({ count: 0, bytes: 0 });
    }
  }, []);

  useEffect(() => {
    void refreshStored();
  }, [refreshStored]);

  /**
   * وضعیت زنده‌ی کاشی‌ها: اگر صفر بماند یعنی منبع فعلی در دسترس نیست و نقشه با
   * لایه‌ی داخلی رسم می‌شود. همین عدد به کاربر می‌گوید مشکل شبکه است یا ظاهر نقشه.
   */
  const [tileStat, setTileStat] = useState({ loaded: 0, failed: 0 });
  useEffect(() => {
    const sync = () => {
      const next = tileCache.stats('plain');
      setTileStat((prev) =>
        prev.loaded === next.loaded && prev.failed === next.failed
          ? prev
          : { loaded: next.loaded, failed: next.failed },
      );
    };
    sync();
    const unsubscribe = tileCache.onLoad(() => {
      sync();
      /** کاشی تازه رسیده؛ فریمِ ایستاده باید دوباره کشیده شود (۲٫۰٫۳۶) */
      player.redraw();
    });
    return unsubscribe;
  }, [player.redraw]);

  /** «برش و ذخیره»: کاشی‌های همه‌ی صحنه‌های نقشه دانلود و دائمی ذخیره می‌شوند */
  const saveOffline = useCallback(async () => {
    const renderer = rendererRef.current;
    if (!renderer) {
      showToast('صحنه هنوز آماده نیست؛ یک لحظه بعد دوباره بزنید.');
      return;
    }
    if (preloadState.running) {
      showToast('ذخیره‌سازی نقشه در جریان است؛ تا تمام‌شدن صبر کنید.');
      return;
    }
    if (!isTileStoreAvailable()) {
      showToast('مرورگر انبار آفلاین را نمی‌دهد (حالت ناشناس یا حافظه‌ی بسته).');
      return;
    }
    const requests = renderer.mapTileRequests(project, spans, 7, isDarkTheme(project.theme));
    if (!requests.length) {
      showToast(
        'این صحنه کاشی لازم ندارد: نمای کلی از نقشه‌ی داخلی کشیده می‌شود. برای ذخیره، صحنه را با نقطه‌گذاری دو نقطه یا حالت خیابانی درآورید.',
      );
      return;
    }
    const dark = isDarkTheme(project.theme);
    setPreloadState({ running: true, done: 0, total: requests.length });
    const result = await preloadTiles(requests, {
      dark,
      mode: 'plain',
      onProgress: (done, total) => setPreloadState({ running: true, done, total }),
    });
    // کاشی‌هایی که از قبل در حافظه بودند هم باید در انبار دائمی نوشته شوند
    // (۲٫۰٫۱) — وگرنه دکمه پیام موفقیت می‌داد ولی انبار خالی می‌ماند.
    const persisted = await tileCache.persistCached(requests, dark, 'plain');
    setPreloadState({ running: false, done: result.done, total: result.total });
    const stats = await storedTileStats();
    setStoredTiles(stats);
    if (stats.count > 0) {
      showToast(
        `نقشه ذخیره شد: ${toFa(stats.count)} کاشی (${toFa(Math.max(1, Math.round(stats.bytes / 1024)))} کیلوبایت). از این پس نقشه بدون اینترنت هم می‌آید.`,
      );
      return;
    }
    showToast(
      persisted.missing
        ? 'کاشی‌ای ذخیره نشد؛ شبکه یا فیلتر سرورهای نقشه را بسته است. نقشه با لایه‌ی داخلی نمایش داده می‌شود.'
        : 'کاشی‌ای ذخیره نشد؛ انبار مرورگر در دسترس نیست.',
    );
  }, [preloadState.running, project, spans, showToast]);

  const runPreload = useCallback(async () => {
    const renderer = rendererRef.current;
    if (!renderer) {
      showToast('صحنه هنوز آماده نیست؛ یک لحظه بعد دوباره بزنید.');
      return;
    }
    if (preloadState.running) {
      showToast('پیش‌بارگذاری در جریان است؛ تا تمام‌شدن صبر کنید.');
      return;
    }
    const requests = renderer.mapTileRequests(project, spans, 7, isDarkTheme(project.theme));
    if (!requests.length) {
      showToast(
        'این صحنه نمای کلی است و کاشی لازم ندارد. برای پیش‌بارگذاری، صحنه را با نقطه‌گذاری دو نقطه یا حالت خیابانی درآورید.',
      );
      return;
    }
    setPreloadState({ running: true, done: 0, total: requests.length });
    const result = await preloadTiles(requests, {
      dark: isDarkTheme(project.theme),
      mode: 'plain',
      onProgress: (done, total) => setPreloadState({ running: true, done, total }),
    });
    setPreloadState({ running: false, done: result.done, total: result.total });
    showToast(
      `پیش‌بارگذاری نقشه: ${toFa(result.loaded)} از ${toFa(result.total)} کاشی آماده شد` +
        (result.failed ? ` (${toFa(result.failed)} کاشی نرسید)` : ''),
    );
  }, [preloadState.running, project, spans, showToast]);

  /**
   * دروازهٔ آماده‌سازی نقشه پیش از پخش (۲٫۰٫۳۶).
   *
   * ایراد کاربر: «نقشهٔ کاشی در ابتدا لود نمی‌شود و اول نقشهٔ شماتیک دیده
   * می‌شود». پیش‌تر پخش بی‌درنگ شروع می‌شد و کاشی‌ها وسطِ نمایش می‌رسیدند.
   * حالا پیش از شروع، فهرستِ کاشی‌های همهٔ دوربین‌های پروژه حساب و کامل
   * گرفته می‌شود و تا آماده‌شدنشان نوارِ پیشرفت روی بوم نشان داده می‌شود.
   */
  const [mapPrep, setMapPrep] = useState<{ done: number; total: number } | null>(null);
  const mapPrepRef = useRef(false);
  /** هر بار زدنِ پخش، شمارنده را بالا می‌برد تا درخواستِ قبلی باطل شود */
  const playTokenRef = useRef(0);

  const ensureMapTiles = useCallback(async () => {
    const renderer = rendererRef.current;
    if (!renderer) return;
    /**
     * کلیدِ کش باید دقیقاً همان منبعی باشد که رسم استفاده می‌کند؛ بستهٔ محلی
     * پیش از شمارش نصب می‌شود تا کاشی‌ها زیرِ کلیدِ دیگری نروند.
     */
    const manifest = await loadTileBundle().catch(() => null);
    if (manifest) installBundleSource();
    const dark = isDarkTheme(project.theme);
    /**
     * ۱۲ نمونه به‌جای ۷: سطوحِ میانیِ زوم هم پوشش داده می‌شوند؛ با نمونه‌برداریِ
     * کم، وسطِ زوم کاشیِ آن سطح در کش نبود و همان‌جا بافتِ شماتیک می‌آمد.
     */
    const requests = renderer.mapTileRequests(project, spans, 12, dark);
    if (!requests.length) return;
    const ready = countReadyTiles(requests, { dark, mode: 'plain' });
    if (ready >= requests.length) return;
    /** اگر آماده‌سازیِ دیگری در جریان است، منتظرِ همان می‌مانیم */
    if (mapPrepRef.current) {
      await new Promise<void>((resolve) => {
        const id = window.setInterval(() => {
          if (!mapPrepRef.current) {
            window.clearInterval(id);
            resolve();
          }
        }, 120);
      });
      return;
    }
    mapPrepRef.current = true;
    warmedRef.current = true;
    setMapPrep({ done: ready, total: requests.length });
    setPreloadState({ running: true, done: ready, total: requests.length });
    try {
      const run = (onTop: number) =>
        preloadTiles(requests, {
          dark,
          mode: 'plain',
          /** سقفِ انتظار برای هر کاشی؛ اگر شبکه بسته باشد پخش بی‌پایان معطل نماند */
          timeoutMs: 15000,
          onProgress: (done, total) => {
            const shown = Math.max(ready, onTop, done);
            setMapPrep({ done: shown, total });
            setPreloadState({ running: true, done: shown, total });
          },
        });
      let result = await run(0);
      /**
       * خودتَرمیمیِ منبع (۲٫۰٫۳۹): اگر هیچ کاشی‌ای نیامد، یعنی منبعِ فعلی در
       * این شبکه جواب نمی‌دهد. منابع آزمایش می‌شوند و اولین منبعِ سالمِ
       * **روشن** انتخاب می‌شود، بعد همان فهرست یک‌بار دیگر گرفته می‌شود.
       */
      if (result.loaded < result.total * 0.5) {
        const probes = await probeSources();
        const working = probes.filter(
          (item) => item.ok && !item.requiresKey && !TILE_SOURCES[item.index]?.darkBase,
        );
        const chosen = working[0] ?? probes.find((item) => item.ok && !item.requiresKey);
        if (chosen) {
          // هر «مسدودِ موقتِ» قبلی برداشته می‌شود تا منبعِ تازه واقعاً امتحان شود
          setBlockedSources([]);
          setPreferredSource(chosen.name);
          tileCache.resetFailed();
          result = await run(result.loaded);
          if (result.loaded) {
            showToast(`منبعِ کاشی عوض شد: «${chosen.label}» جواب داد و نقشه از همین منبع می‌آید.`);
          }
        }
      }
      setPreloadState({ running: false, done: result.done, total: result.total });
      /**
       * یک خطِ عیب‌یابی در کنسول: منبعِ فعال، شمارشِ واقعی و فهرستِ
       * مسدودهای موقت. برای گزارشِ کاربر همین سه عدد کافی است.
       */
      console.info('[map-gate]', {
        source: activeSourceLabel(dark),
        requested: requests.length,
        loaded: result.loaded,
        failed: result.failed,
        blocked: getBlockedSources(),
      });
      if (result.failed) {
        showToast(
          `آماده‌سازی نقشه: ${toFa(result.loaded)} از ${toFa(result.total)} کاشی رسید؛ ` +
            'بقیه در دسترس نبود و همان بخش با بافتِ داخلی نمایش داده می‌شود.',
        );
      }
    } catch {
      setPreloadState({ running: false, done: 0, total: requests.length });
    } finally {
      mapPrepRef.current = false;
      setMapPrep(null);
    }
  }, [project, spans, showToast]);

  /**
   * در بازشدنِ برنامه یک بار، بی‌درنگ، دروازهٔ آماده‌سازی اجرا می‌شود تا
   * اولین چیزی که کاربر می‌بیند نوارِ پیشرفتِ نقشه باشد، نه فریمِ شماتیک.
   */
  const autoPrepRef = useRef(false);
  useEffect(() => {
    if (autoPrepRef.current) return;
    const id = window.setTimeout(() => {
      autoPrepRef.current = true;
      void ensureMapTiles();
    }, 400);
    return () => window.clearTimeout(id);
  }, [ensureMapTiles]);

  /** یک بار پیش از نمایش، کاشی‌های نقشه آماده می‌شوند (اینترنت کند) */
  const warmedRef = useRef(false);
  /**
   * اثر انگشت صحنه‌های نقشه (از ۱٫۹۹٫۱۵). پیش‌تر «پیش‌بارگذاری» فقط یک‌بار در
   * عمر صفحه انجام می‌شد؛ اگر کاربر بعد از پخش، مبدأ/مقصد را روی نقشه انتخاب
   * می‌کرد، کاشی‌های مسیر تازه هرگز پیش‌بارگذاری نمی‌شد و در پخش لود نمی‌شد.
   * حالا هر تغییر مبدأ/مقصد/نقطه/زوم، پیش‌بارگذاری را باطل می‌کند و بعد از
   * انتخاب نقطه هم خودکار برای همان صحنه انجام می‌شود.
   */
  const mapWarmKey = useMemo(
    () =>
      project.scenes
        .filter((scene) => scene.kind === 'map')
        .map((scene) => {
          const map = scene.map;
          return [
            scene.id,
            map.from,
            map.to,
            map.fromPoint?.lat ?? '',
            map.fromPoint?.lon ?? '',
            map.toPoint?.lat ?? '',
            map.toPoint?.lon ?? '',
            map.street ? 1 : 0,
            map.follow ?? '',
            map.speed ?? '',
            map.zoomBias ?? '',
          ].join(',');
        })
        .join('|'),
    [project.scenes],
  );

  useEffect(() => {
    warmedRef.current = false;
  }, [mapWarmKey]);

  /** درخواست گرم‌کردن کاشی‌های صحنه‌ی نقشه، بلافاصله بعد از انتخاب نقطه */
  const [warmNonce, setWarmNonce] = useState(0);

  useEffect(() => {
    if (!warmNonce) return;
    const renderer = rendererRef.current;
    if (!renderer) return;
    const requests = renderer.mapTileRequests(project, spans, 7, isDarkTheme(project.theme));
    if (!requests.length) return;
    let cancelled = false;
    setPreloadState({ running: true, done: 0, total: requests.length });
    void preloadTiles(requests, {
      dark: isDarkTheme(project.theme),
      mode: 'plain',
      onProgress: (done, total) => {
        if (!cancelled) setPreloadState({ running: true, done, total });
      },
    }).then((result) => {
      if (cancelled) return;
      setPreloadState({ running: false, done: result.done, total: result.total });
      warmedRef.current = true;
      showToast(
        result.loaded
          ? `نقشه‌ی این صحنه برای پخش آماده شد (${toFa(result.loaded)} کاشی).`
          : 'کاشی‌های نقشه نرسید؛ در پنجره‌ی انتخاب نقطه «آزمایش دسترسی» یا «ذخیره‌ی آفلاین» را بزنید.',
      );
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [warmNonce]);

  /**
   * ثانیهٔ «ابتدای ایست» اگر نشانگر وسطِ یک توقف ایستاده باشد (۲٫۰٫۲۶)؛
   * برای اینکه با زدن پخش، انیمیشنِ ورود از مرحلهٔ اول دیده شود.
   */
  const stopEntranceTime = useCallback((): number | null => {
    const renderer = rendererRef.current;
    const time = player.time;
    const span = spans.find(
      (item) => time >= item.start - 0.001 && time < item.start + item.duration,
    );
    if (!renderer || !span || span.scene.kind !== 'focus') return null;
    const scene = span.scene;
    const localTime = time - span.start;
    const kinds: Array<'waypoint' | 'stop'> = ['waypoint', 'stop'];
    for (const kind of kinds) {
      const count =
        kind === 'waypoint'
          ? (scene.focus.waypoints ?? []).length
          : (scene.focus.routeStops ?? []).length;
      for (let index = 0; index < count; index += 1) {
        const window = renderer.focusStopWindow(scene, kind, index);
        if (!window) continue;
        const progress = (localTime - window.start) / Math.max(0.2, window.end - window.start);
        if (progress > 0.04 && progress < 0.98) {
          return span.start + Math.max(0, window.start);
        }
      }
    }
    return null;
  }, [player, spans]);

  /**
   * پخش در صحنه‌ای که نقشه ندارد، پشتِ دروازهٔ کاشی‌ها نمی‌ماند (۲٫۰٫۶۳):
   * کاشی‌ها در پس‌زمینه گرم می‌شوند و فقط صحنهٔ نقشه منتظرشان می‌ماند.
   */
  const liveIsMapRef = useRef(false);
  const togglePlayback = useCallback(() => {
    narrator.unlock();
    /** توقف فوری؛ هیچ دروازه‌ای بینِ «توقف» و کاربر نیست */
    if (player.playing) {
      /** درخواستِ پخشی که هنوز در دروازه است هم باطل می‌شود */
      playTokenRef.current += 1;
      player.toggle();
      return;
    }
    /** هر بار زدنِ پخش، درخواستِ قبلی را باطل می‌کند */
    const token = playTokenRef.current + 1;
    playTokenRef.current = token;
    const stillWanted = () => playTokenRef.current === token;
    void (async () => {
      /**
       * **دروازهٔ آماده‌سازی نقشه (۲٫۰٫۳۶)**: پیش از شروعِ پخش، همهٔ کاشی‌های
       * مسیرِ دوربین‌های پروژه گرفته می‌شوند و نوارِ پیشرفت نشان داده
       * می‌شود؛ تا کامل نشدن، پخش شروع نمی‌شود. پیش‌تر پخش بلافاصله شروع
       * می‌شد و چند ثانیهٔ اول نقشهٔ شماتیک دیده می‌شد.
       */
      if (liveIsMapRef.current) {
        await ensureMapTiles();
        if (!stillWanted()) return;
      } else {
        void ensureMapTiles();
      }
      /**
       * پیش‌پردازش صدا (از ۱٫۹۲٫۰): اگر «پیش‌پردازش خودکار» روشن باشد و صدا
       * هنوز آماده نباشد، اول ساخته می‌شود و بعد پخش شروع می‌شود؛ همین کار
       * توقف‌های پیاپی و ناهم‌گامی تصویر و صدا را از بین می‌برد.
       */
      if (narrationNeedsPrep(project) && project.narration.prewarm !== false) {
        const texts = narrationPieces(project);
        const info = narrator.getInfo();
        if (!info.preparing && !narrator.isPrepared(texts, project.narration)) {
          /**
           * مدل درون‌مرورگر (۲٫۱٫۱۱): پیش از پخش منتظرش می‌مانیم و درصدش هم
           * در چیپِ بالای بوم دیده می‌شود؛ قبلاً پخش بی‌درنگ شروع می‌شد و
           * صدا با موتورِ رباتیکِ مرورگر خوانده می‌شد.
           */
          if (needsLocalModel(project)) {
            showToast('مدل گفتار در حال آماده‌سازی است؛ پخش بعد از دانلود شروع می‌شود.');
            const ready = await localTts.ensureReady();
            if (!stillWanted()) return;
            if (!ready) {
              showToast('مدل گفتار آماده نشد؛ «تلاش دوباره» را در چیپِ بالای بوم بزن.');
              return;
            }
          }
          await narrator.prepare(texts, project.narration);
          if (!stillWanted()) return;
        }
      }
      if (narrator.getInfo().voiceCount === 0) {
        window.setTimeout(() => {
          if (narrator.getInfo().voiceCount === 0) {
            showToast(
              'مرورگر هنوز هیچ صدای گفتاری برنگردانده؛ در تب «نریشن» دکمه‌ی «آزمایش صدا» را بزنید.',
            );
          }
        }, 1200);
      }
      /**
       * شفافیتِ موتور صدا (۲٫۱٫۱۱): اگر موتورِ نریشن «مرورگر» است، صدا
       * رباتیک است؛ یک‌بار توضیح می‌دهیم تا کاربر بداند مدل درون‌مرورگر
       * انتخاب نشده است.
       */
      if (
        project.narration.enabled &&
        project.narration.engine === 'browser' &&
        !robotHintRef.current
      ) {
        robotHintRef.current = true;
        showToast('صدا با موتور مرورگر خوانده می‌شود؛ در تب «نریشن» موتور «مدل درون‌مرورگر» را انتخاب کن.');
      }

      /**
       * اگر نشانگر داخلِ یک توقف باشد (وسطِ ایست)، پخش از **ابتدای همان ایست**
       * شروع می‌شود (۲٫۰٫۲۶).
       */
      const rewind = stopEntranceTime();
      if (rewind !== null) player.seek(rewind);
      player.toggle();
    })();
    // narrationNeedsPrep پایین‌تر تعریف شده و پایدار است (useCallback با [])
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [player, showToast, project, narrator, ensureMapTiles, stopEntranceTime]);

  /**
   * آیا این پروژه صدا را باید پیش از پخش بسازد؟ فقط موتورهای درون‌مرورگر و
   * سرور می‌توانند صدا را از پیش بسازند؛ گفتار مرورگر (Web Speech) نمونه‌ی
   * صوتی نمی‌دهد.
   */
  const narrationNeedsPrep = useCallback(
    (target: Project) =>
      target.narration.enabled &&
      /** «local» همیشه: اول مدل، بعد پیش‌ساخت — پخش بی‌صدا/رباتیک نمی‌خواهیم */
      (target.narration.engine === 'server' || target.narration.engine === 'local') &&
      narrationPieces(target).length > 0,
    [],
  );

  /**
   * هم‌گام‌سازی مدت صحنه‌ها با صدای واقعی (از ۱٫۹۲٫۰).
   *
   * حالت «خودکار» فقط صحنه‌هایی را تغییر می‌دهد که «مدت خودکار» دارند (همان
   * صحنه‌هایی که مدتشان از روی متن تخمین زده شده بود). حالت «دستی» همان کار
   * را برای همه‌ی صحنه‌های دارای نریشن انجام می‌دهد و از پنل نریشن زده می‌شود.
   */
  const syncSceneDurations = useCallback(
    async (mode: 'auto' | 'manual') => {
      const narration = project.narration;
      if (narration.engine === 'browser') return 0;
      const pieces = project.scenes.map((scene) => ({
        id: scene.id,
        text: hasSpeechOverride(scene)
          ? (scene.speechOverride ?? '').trim()
          : scene.narration ?? '',
        raw: hasSpeechOverride(scene),
        auto: Boolean(scene.autoDuration),
        hasNarration: (scene.narration ?? '').trim().length > 0 || hasSpeechOverride(scene),
      }));
      const measured = await narrator.measureScenes(
        pieces.filter((piece) => piece.hasNarration),
        narration,
      );
      if (!measured.size) return 0;
      let changed = 0;
      const next = project.scenes.map((scene) => {
        const seconds = measured.get(scene.id);
        if (!seconds) return scene;
        const piece = pieces.find((item) => item.id === scene.id);
        if (!piece) return scene;
        if (mode === 'auto' && !piece.auto) return scene;
        // ۰٫۳ ثانیه حاشیه: جمله‌ی آخر نباید روی برش صحنه بیفتد
        const duration = Math.max(2, Math.round((seconds + 0.3) * 10) / 10);
        if (Math.abs(duration - scene.duration) < 0.2) return scene;
        changed += 1;
        return { ...scene, duration };
      });
      if (!changed) return 0;
      const byId = new Map(next.map((scene) => [scene.id, scene]));
      setProject((current) => ({
        ...current,
        scenes: current.scenes.map((scene) => byId.get(scene.id) ?? scene),
      }));
      return changed;
    },
    [project, narrator],
  );

  /**
   * پیش‌گرم خودکار: پس از هر تغییر (با کمی تأخیر) صداهای همه‌ی صحنه‌ها در
   * پس‌زمینه ساخته می‌شوند تا وقتی دکمه‌ی پخش زده می‌شود، چیزی نمانده باشد.
   */
  useEffect(() => {
    if (project.narration.prewarm === false) return;
    // وسط پخش پیش‌گرم شروع نمی‌شود؛ هم CPU را می‌گیرد هم صف صدا را به هم می‌زند.
    if (player.playing) return;
    if (!narrationNeedsPrep(project)) return;
    const timer = window.setTimeout(() => {
      const texts = narrationPieces(project);
      const info = narrator.getInfo();
      if (info.preparing || info.paused) return;
      if (!narrator.isPrepared(texts, project.narration)) {
        void narrator.prepare(texts, project.narration).then(() => {
          if (project.narration.autoSync !== false) void syncSceneDurations('auto');
        });
        return;
      }
      if (project.narration.autoSync !== false) void syncSceneDurations('auto');
    }, 1400);
    return () => window.clearTimeout(timer);
  }, [project, player.playing, narrationNeedsPrep, syncSceneDurations]);

  /** پیش‌ساخت صدا برای همه‌ی صحنه‌ها (پخش بدون معطلی) */
  const prepareNarration = useCallback(() => {
    void narrator.prepare(narrationPieces(project), project.narration);
  }, [project]);

  const cancelPrepare = useCallback(() => narrator.cancelPrepare(), []);

  /**
   * الگوهای تلفظ: هر واژه‌ای که در متن صحنه‌ها حرکت (اعراب) دارد — چه اصلاح
   * دستی خودتان و چه نتیجه‌ی اعراب‌گذاری خودکار — به‌عنوان الگو ذخیره می‌شود
   * تا در همه‌ی صحنه‌ها و پروژه‌های بعدی استفاده شود. دیگر لازم نیست یک واژه
   * را دوباره اعراب‌گذاری کنید.
   */
  /** یک بار در هر نشست، پیامِ پاک‌شدنِ الگوهای کهنه نشان داده شود */
  const legacyToastShown = useRef(false);

  const patternOptions = useMemo(
    () => ({
      ezafe: ezafeEnabled(project.narration),
      sukun: project.narration.sukun !== false,
      /** شکل‌های فرهنگ مشترک هم «خودکار» حساب می‌شوند، نه اصلاحِ کاربر */
      shared: communityLexicon(),
    }),
    [project.narration.ezafe, project.narration.ezafeMode, project.narration.engine, project.narration.sukun],
  );

  /**
   * فرهنگ مشترکِ تلفظ (۲٫۱٫۱۹): در آغاز کار پروندهٔ زندهٔ سایت خوانده می‌شود،
   * تا اصلاح‌های همگانی بدون هیچ کاری به این مرورگر هم برسد.
   */
  useEffect(() => {
    let alive = true;
    void refreshCommunity().then((result) => {
      if (!alive || !result.ok || result.added === 0) return;
      showToast(`${result.added} تلفظِ همگانی تازه به فرهنگ مشترک اضافه شد.`);
    });
    return () => {
      alive = false;
    };
  }, [showToast]);

  useEffect(() => {
    /**
     * پاک‌سازیِ الگوهای «خودکارِ» قدیمی (۲٫۱٫۱۸): نسخه‌های قبل، خروجیِ دکمهٔ
     * اعراب‌گذاری خودکار را هم الگو می‌کردند و همان اشتباه را تثبیت می‌کردند.
     */
    migrateLexiconOnce(patternOptions);
    /**
     * الگوهای ذخیره‌شده نباید کسره/سکونِ پایانِ واژه داشته باشند؛ همان باعث
     * می‌شد «تردد» به‌شکل «ترددِ» خوانده شود (۲٫۱٫۲۱).
     */
    const cleaned = sanitizeLexicon(project.narration.diacriticLexicon ?? {});
    const legacy = dropLegacyShared(cleaned.lexicon);
    if (cleaned.changed > 0 || legacy.removed > 0) {
      saveGlobalLexicon({ ...loadGlobalLexicon(), ...legacy.lexicon });
      setProject((current) => ({
        ...current,
        narration: { ...current.narration, diacriticLexicon: legacy.lexicon },
      }));
      /**
       * ۲٫۱٫۲۳: کاربر باید بداند چرا الگو از فهرست کم شد. پیش‌تر شکلِ کهنه در
       * فهرست می‌ماند و فقط صدا غلط بود؛ حالا هم فهرست تمیز می‌شود، هم یک بار
       * توضیح داده می‌شود.
       */
      if (legacy.removed > 0 && !legacyToastShown.current) {
        legacyToastShown.current = true;
        showToast(
          `${toFa(legacy.removed)} الگوی کهنهٔ برنامه کنار رفت؛ شکلِ درستِ فرهنگِ مشترک جایش را گرفت.`,
        );
      }
    }
    const texts = project.scenes.map((scene) => scene.narration ?? '');
    const signature = texts.join('\u0001');
    if (signature === learnSigRef.current) return;
    learnSigRef.current = signature;
    const { lexicon, added } = learnPatterns(
      texts,
      project.narration.diacriticLexicon ?? {},
      patternOptions,
    );
    if (added <= 0) return;
    setProject((current) => ({
      ...current,
      narration: { ...current.narration, diacriticLexicon: lexicon },
    }));
  }, [project.scenes, project.narration.diacriticLexicon, patternOptions]);

  const previewNarration = useCallback(
    (text: string, raw = false) => {
      const value = text.trim();
      if (!value) {
        showToast('برای این صحنه متنی نوشته نشده است.');
        return;
      }
      // پخش پروژه متوقف شود تا فقط متن همین صحنه شنیده شود
      if (player.playing) player.pause();
      // raw: همان متنی که در کادر آزمایش نوشته شده، بدون هیچ آماده‌سازی
      narrator.preview(value, raw ? { ...project.narration, speechPrep: false } : project.narration);
      showToast(raw ? 'خواندن متن، بدون آماده‌سازی…' : 'خواندن نمونه…');
    },
    [player, project.narration, showToast],
  );

  const changeNarration = useCallback(
    (patch: Partial<NarrationSettings>) => {
      // اگر کاربر خودش اعراب/اضافه را تنظیم کند، پیش‌فرض موتور دیگر جایگزین نمی‌شود
      const touched =
        'diacritize' in patch || 'ezafe' in patch ? { diacriticsTouched: true } : {};
      updateProject({ narration: { ...project.narration, ...touched, ...patch } });
    },
    [project.narration, updateProject],
  );

  /**
   * کلیدِ «قطعِ صدا / نریشن» (۲٫۰٫۵۷).
   *
   * ایرادِ کاربر: «در پخش نیز دکمهٔ قطعِ صدای نریشن را خاموش نمی‌کرد». تغییرِ
   * `narration.enabled` فقط تنظیم را عوض می‌کرد و صدایی که همین حالا در حالِ
   * خواندن بود (پیش‌نمایش یا وسطِ پخش) ادامه می‌داد. حالا با خاموش‌کردن، همان
   * لحظه خواننده متوقف می‌شود و متنِ خوانده‌نشده هم پاک می‌شود.
   */
  const toggleNarrationAudio = useCallback(
    (enabled: boolean) => {
      changeNarration({ enabled });
      if (!enabled) narrator.stop();
    },
    [changeNarration],
  );


  /* ---------- تمام‌صفحه ---------- */
  const toggleFullscreen = useCallback(async () => {
    const frame = document.getElementById('stage-frame');
    if (!frame) return;
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await frame.requestFullscreen();
    } catch {
      showToast('تمام‌صفحه در این مرورگر ممکن نشد.');
    }
  }, [showToast]);

  const togglePresent = useCallback(() => {
    setPresent((value) => !value);
  }, []);

  /* ---------- میان‌بر‌ها ---------- */
  useEffect(() => {
    const isTyping = (target: EventTarget | null) => {
      const element = target as HTMLElement | null;
      if (!element || typeof element.tagName !== 'string') return false;
      const tag = element.tagName.toLowerCase();
      return (
        tag === 'input' ||
        tag === 'textarea' ||
        tag === 'select' ||
        element.isContentEditable
      );
    };

    const onKey = (event: KeyboardEvent) => {
      if (isTyping(event.target)) return;
      const command = event.ctrlKey || event.metaKey;
      if (command && (event.key === 'z' || event.key === 'Z' || event.key === 'y' || event.key === 'Y')) {
        event.preventDefault();
        event.stopImmediatePropagation();
        if (event.key === 'y' || event.key === 'Y' || event.shiftKey) redoProject();
        else undoProject();
        return;
      }
      const hasCanvasItem = selectedLayers.some((id) => /^item-[0-9]+$/.test(id));
      if (hasCanvasItem && !present && tab !== 'cards' && event.key.startsWith('Arrow')) {
        event.preventDefault();
        event.stopImmediatePropagation();
        const step = event.shiftKey ? 24 : 8;
        if (event.altKey) {
          const angle = event.key === 'ArrowLeft' ? -5 : event.key === 'ArrowRight' ? 5 : 0;
          if (angle) nudgeSelectedItems(0, 0, angle);
        } else {
          const dx = event.key === 'ArrowLeft' ? -step : event.key === 'ArrowRight' ? step : 0;
          const dy = event.key === 'ArrowUp' ? -step : event.key === 'ArrowDown' ? step : 0;
          nudgeSelectedItems(dx, dy);
        }
        return;
      }
      switch (event.key) {
        case ' ':
          event.preventDefault();
          togglePlayback();
          break;
        case 'ArrowRight':
          event.preventDefault();
          player.seek(player.time - (event.shiftKey ? 5 : 2));
          break;
        case 'ArrowLeft':
          event.preventDefault();
          player.seek(player.time + (event.shiftKey ? 5 : 2));
          break;
        case 'Home':
          event.preventDefault();
          player.restart();
          break;
        case 'End':
          event.preventDefault();
          player.seek(player.total);
          break;
        case 'Delete':
        case 'Backspace':
          // در Card Canvas حذف صحنه انجام نمی‌شود؛ Delete/Backspace روی
          // هدف انتخابی کارت توسط همان ویرایشگر مدیریت می‌شود.
          if (event.defaultPrevented || event.repeat || tab === 'cards' || present) break;
          event.preventDefault();
          deleteScene(selectedId);
          break;
        case 'f':
        case 'F':
          event.preventDefault();
          void toggleFullscreen();
          break;
        case 'n':
        case 'N':
          event.preventDefault();
          toggleNarrationAudio(!project.narration.enabled);
          break;
        case 'Escape':
          setExportOpen(false);
          setHelpOpen(false);
          setPresenter('off');
          setPresenterWin(null);
          break;
        case 'p':
        case 'P':
          event.preventDefault();
          setPresenter((mode) => (mode === 'off' ? 'inline' : 'off'));
          break;
        default:
          break;
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [player, project.narration.enabled, toggleFullscreen, toggleNarrationAudio, deleteScene, selectedId, tab, present, selectedLayers, nudgeSelectedItems, undoProject, redoProject]);

  /* ---------- فایل ---------- */
  const exportJson = useCallback(() => {
    const blob = new Blob([serializeProject(project, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${project.title || 'presentation'}.json`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 3000);
    showToast('فایل پروژه ذخیره شد.');
  }, [project, showToast]);

  const importJson = useCallback(() => importRef.current?.click(), []);

  const onImportFile = useCallback(
    async (event: React.ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      event.target.value = '';
      if (!file) return;
      try {
        const text = await file.text();
        const parsed = JSON.parse(text);
        const next = normalizeProject(parsed, createDemoProject());
        player.pause();
        setProject(next);
        setSelectedId(next.scenes[0]?.id ?? '');
        showToast('پروژه بارگذاری شد.');
      } catch {
        showToast('فایل پروژه معتبر نیست.');
      }
    },
    [player, showToast],
  );

  const loadDemo = useCallback(() => {
    if (!window.confirm('پروژه‌ی فعلی با نمونه‌ی نمایشی جایگزین شود؟')) return;
    player.pause();
    const demo = createDemoProject();
    setProject(demo);
    setSelectedId(demo.scenes[0]?.id ?? '');
    player.restart();
    showToast('نمونه‌ی نمایشی بارگذاری شد.');
  }, [player, showToast]);

  /**
   * بارگذاری «تور ۱۷ صحنه‌ای» از گالری قالب‌ها (از ۱٫۹۲٫۰). فایل تور در
   * `public/tour-17.json` است تا باندل سنگین نشود؛ محتوایش همان
   * `docs/demo-panel-tour.json` است.
   */
  const [tourLoading, setTourLoading] = useState(false);
  const loadTour = useCallback(() => {
    if (!window.confirm('پروژه‌ی فعلی با تور ۱۷ صحنه‌ای جایگزین شود؟')) return;
    setTourLoading(true);
    player.pause();
    void fetch('tour-17.json')
      .then((response) => {
        if (!response.ok) throw new Error(String(response.status));
        return response.json() as Promise<unknown>;
      })
      .then((parsed) => {
        const next = normalizeProject(parsed, createDemoProject());
        setProject(next);
        setSelectedId(next.scenes[0]?.id ?? '');
        player.restart();
        setPresetsOpen(false);
        showToast(`تور ${toFa(next.scenes.length)} صحنه‌ای بارگذاری شد.`);
      })
      .catch(() => {
        showToast('بارگذاری تور ناموفق بود؛ اتصال یا فایل public/tour-17.json را بررسی کنید.');
      })
      .finally(() => setTourLoading(false));
  }, [player, showToast]);

  const resetStorage = useCallback(() => {
    if (!window.confirm('ذخیره‌ی محلی پاک شود و نمونه‌ی اولیه بازگردد؟')) return;
    clearStoredProject();
    const demo = createDemoProject();
    setProject(demo);
    setSelectedId(demo.scenes[0]?.id ?? '');
    player.restart();
    showToast('ذخیره‌ی محلی پاک شد.');
  }, [player, showToast]);

  const sceneIndexAtTime = spanIndexAt(spans, player.time);
  /**
   * نوعِ صحنهٔ زیرِ نوارِ پخش. «لودینگِ نقشه» و نوارِ آماده‌سازیِ کاشی‌ها فقط
   * برای صحنهٔ نقشه/زومِ محله معنا دارد (۲٫۰٫۶۳)؛ پیش‌تر روی هر صحنه‌ای نشان
   * داده می‌شد، حتی وقتی پروژه یا آن صحنه اصلاً نقشه نداشت.
   */
  const liveSceneKind = spans[sceneIndexAtTime]?.scene.kind ?? null;
  const liveNeedsMap = liveSceneKind === 'map' || liveSceneKind === 'focus';
  /** برای دروازهٔ پخش (ref است تا کلوزرِ togglePlayback کهنه نشود) */
  useEffect(() => {
    liveIsMapRef.current = liveNeedsMap;
  }, [liveNeedsMap]);

  /**
   * صحنه‌ی نقشه‌ی فعال برای کنترل سریع: اول صحنه‌ی زیر نوار پخش و اگر آن نقشه
   * نبود، صحنه‌ی انتخاب‌شده در فهرست. (کاربر معمولاً صحنه را انتخاب می‌کند،
   * نه اینکه playhead را روی آن ببرد؛ قبلاً نوار در آن حالت دیده نمی‌شد.)
   */
  const liveMapScene = (() => {
    const span = spans[sceneIndexAtTime];
    if (span && span.scene.kind === 'map') return span.scene;
    if (selectedScene && selectedScene.kind === 'map') return selectedScene as MapScene;
    return null;
  })();

  /**
   * تغییر سریع تنظیمات نقشه‌ی در حال پخش (زوم/دنبال‌کردن). با به‌روزرسانی
   * تابعی نوشته شده تا چند کلیک پشت‌سرهم گم نشود.
   */
  const patchLiveMap = useCallback(
    (apply: (map: MapScene['map']) => Partial<MapScene['map']>) => {
      setProject((current) => {
        const currentSpans = sceneSpans(current);
        const index = spanIndexAt(currentSpans, player.time);
        const span = currentSpans[index];
        // اگر صحنه‌ی زیر نوار پخش نقشه نیست، همان صحنه‌ی انتخاب‌شده هدف است
        const scene =
          span && span.scene.kind === 'map'
            ? span.scene
            : current.scenes.find((item) => item.id === selectedId && item.kind === 'map');
        if (!scene || scene.kind !== 'map') return current;
        return {
          ...current,
          scenes: current.scenes.map((item) =>
            item.id === scene.id
              ? ({ ...scene, map: { ...scene.map, ...apply(scene.map) } } as MapScene)
              : item,
          ),
        };
      });
    },
    [player.time, selectedId],
  );


  const stageMenuHit = stageMenu?.hit ?? null;
  const stageMenuItemMatch = stageMenuHit ? /^item-(\d+)$/.exec(stageMenuHit) : null;
  const stageMenuItemIndex = stageMenuItemMatch ? Number(stageMenuItemMatch[1]) : -1;
  const stageMenuOverlayId = stageMenuHit?.startsWith('overlay-')
    ? stageMenuHit.slice('overlay-'.length)
    : null;
  const stageMenuOverlay = stageMenuOverlayId && selectedScene
    ? selectedScene.overlays?.find((entry) => entry.id === stageMenuOverlayId)
    : undefined;
  const stageMenuCanLock = Boolean(
    selectedScene && (
      stageMenuItemIndex >= 0 ||
      stageMenuHit === 'heading'
    ),
  );

  return (
    <div className={`app${present ? ' is-present' : ''}`} dir="rtl">
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark">
            <MapIcon size={19} />
          </span>
          <div className="brand-text">
            <strong>پریزنتیشن استودیو</strong>
            <span>ساخت گزارش ویدیویی فارسی</span>
          </div>
          {/* نسخه‌ی برنامه، بالای صفحه و همیشه دیده می‌شود */}
          <span className="version-pill" dir="ltr" title="نسخه‌ی برنامه">
            v{APP_VERSION}
          </span>
        </div>

        <div className="topbar-project">
          <input
            className="project-title"
            value={project.title}
            onChange={(event) => updateProject({ title: event.target.value })}
            aria-label="عنوان پروژه"
          />
          <span className="save-state">
            <span className="save-dot" />
            {savedAt ? `ذخیره شد ${savedAt}` : 'ذخیره‌ی خودکار'}
          </span>
        </div>

        <div className="topbar-actions">
          <button
            type="button"
            className={`icon-text-btn${storedTiles.count ? ' is-active' : ''}`}
            onClick={() => void saveOffline()}
            disabled={preloadState.running}
            title="کاشی‌های نقشه را دانلود و برای همیشه در مرورگر ذخیره می‌کند (بدون اینترنت هم نقشه می‌آید)"
          >
            <DownloadIcon size={16} />
            <span>
              {preloadState.running
                ? `ذخیره‌ی نقشه ${preloadState.total ? Math.round((preloadState.done / preloadState.total) * 100) : 0}٪`
                : storedTiles.count
                  ? `نقشه ذخیره شد (${toFa(storedTiles.count)})`
                  : 'ذخیره‌ی نقشه'}
            </span>
          </button>
          <button
            type="button"
            className={`icon-text-btn${quality.errors || quality.warnings ? ' is-warn' : ''}`}
            onClick={() => {
              player.pause();
              setQualityOpen(true);
            }}
            title="متن‌های ناقص، عبارت هایلایت ناموجود، کارت‌های شلوغ و رنگ کم‌کنتراست را پیش از خروجی نشان می‌دهد"
          >
            <WarningIcon size={16} />
            <span>
              کیفیت
              {quality.errors || quality.warnings
                ? ` (${toFa(quality.errors + quality.warnings)})`
                : ''}
            </span>
          </button>
          <button
            type="button"
            className={`icon-text-btn${presenter !== 'off' ? ' is-active' : ''}`}
            onClick={() => (presenter === 'off' ? openPresenter() : closePresenter())}
            title="شمارنده‌ی صحنه، زمان باقی‌مانده و یادداشت گوینده — روی همین صفحه یا صفحه‌ی دوم"
          >
            <MicIcon size={16} />
            <span>تمرین</span>
          </button>
          <button type="button" className="icon-text-btn" onClick={() => setHelpOpen(true)}>
            <HelpIcon size={16} />
            <span>راهنما</span>
          </button>
          <button
            type="button"
            className={`icon-text-btn${present ? ' is-active' : ''}`}
            onClick={() => setPresent((value) => !value)}
          >
            <SparkIcon size={16} />
            <span>{present ? 'خروج از نمایش' : 'حالت نمایش'}</span>
          </button>
          <button
            type="button"
            className="primary-btn"
            onClick={() => {
              player.pause();
              setExportOpen(true);
            }}
            title="خروجی ویدیو/تصویر/زیرنویس — انتخابِ قاب (نسبت تصویر) هم همین‌جاست"
          >
            <DownloadIcon size={16} />
            خروجی
          </button>
        </div>
      </header>

      <div
        className={`workspace${panelOpen ? '' : ' is-panel-hidden'}${panelOpen && panelFloating && !present && tab !== 'cards' ? ` is-panel-floating${panelFloatingSide === 'left' ? ' is-panel-floating-left' : ''}` : ''}${tab === 'cards' && !present ? ' is-card-canvas-mode' : ''}${isResizing ? ' is-panel-resizing' : ''}`}
        style={workspaceStyle}
      >
        <main
          className={`stage-column${widgetDrop ? ' is-widget-drop' : ''}${tab === 'cards' && !present ? ' is-card-canvas' : ''}`}
          ref={stageColumnRef}
          onDragOver={(event) => {
            if (
              !event.dataTransfer.types.includes(WIDGET_MIME) &&
              !event.dataTransfer.types.includes(OVERLAY_MIME) &&
              !event.dataTransfer.types.includes(TEMPLATE_MIME)
            ) {
              return;
            }
            event.preventDefault();
            event.dataTransfer.dropEffect = 'copy';
            setWidgetDrop(true);
          }}
          onDragLeave={(event) => {
            if (event.currentTarget.contains(event.relatedTarget as Node | null)) return;
            setWidgetDrop(false);
          }}
          onDrop={(event) => {
            const overlay = event.dataTransfer.getData(OVERLAY_MIME) as OverlayKind;
            const widget = event.dataTransfer.getData(WIDGET_MIME) as WidgetKind;
            const template = event.dataTransfer.getData(TEMPLATE_MIME) as SceneTemplateId;
            setWidgetDrop(false);
            if (!overlay && !widget && !template) return;
            event.preventDefault();
            if (template) addSceneTemplate(template);
            else if (overlay) addOverlay(overlay);
            else addWidget(widget);
          }}
        >
          {!present && tab !== 'cards' ? (
            <StageToolbar
              selectedLabel={selectedLayerLabel}
              selectionCount={selectedItemCount}
              selectionCanDrag={selectionCanDrag}
              onAlign={MOVABLE_ITEM_KINDS.has(selectedScene.kind) || selectedScene.kind === 'spatial' ? alignItems : undefined}
              onDistribute={MOVABLE_ITEM_KINDS.has(selectedScene.kind) || selectedScene.kind === 'spatial' ? distributeItems : undefined}
              aspect={aspect}
              onAspectChange={changeAspect}
              canUndo={canUndoProject}
              canRedo={canRedoProject}
              onUndo={undoProject}
              onRedo={redoProject}
            />
          ) : null}
          {/*
            آماده‌سازیِ خودکارِ مدل گفتار (۲٫۱٫۸): کاربر باید ببیند مدل در حال
            آمدن است، نه اینکه فکر کند برنامه گیر کرده؛ و اگر خطا بود، راهِ
            تلاشِ دوباره دمِ دست باشد.
          */}
          {!present && tab !== 'cards' ? (
            <div className="model-warm-slot">
              {(localModel.busy || localModel.loading || localModel.error || localModel.readFailed) ? (
                <div className={`model-warm-chip${localModel.error ? ' is-error' : ''}`} role="status">
              {localModel.busy ? (
                <>
                  <span className="model-warm-label">
                    {localModel.percent >= 100
                      ? 'گام ۱ · مدل آمد؛ در حال ثبت در مرورگر'
                      : `گام ۱ · دانلود مدل گفتار${localModel.percent > 0 ? ` · ${toFa(localModel.percent)}٪` : '…'}`}
                  </span>
                  <span className="model-warm-bar" aria-hidden="true">
                    <span style={{ width: `${Math.max(2, localModel.percent)}%` }} />
                  </span>
                  <span className="model-warm-note">
                    {localModel.totalBytes > 0
                      ? `${toFa((localModel.loadedBytes / 1048576).toFixed(1))} از ${toFa(
                          Math.round(localModel.totalBytes / 1048576),
                        )} مگابایت — یک‌بار دانلود می‌شود و در مرورگر می‌ماند`
                      : 'در حال اتصال به مخزن مدل…'}
                  </span>
                </>
              ) : localModel.loading ? (
                <>
                  <span className="model-warm-label">
                    گام ۲ · بارگذاری موتور گفتار
                    {localModel.loadStage ? ` — ${LOAD_STAGE_LABELS[localModel.loadStage]}` : ''} ·{' '}
                    {toFa(Math.round(localModel.loadPercent))}٪
                    {localModel.loadSeconds >= 3
                      ? ` · ${toFa(localModel.loadSeconds)} ثانیه`
                      : ''}
                  </span>
                  <span className="model-warm-bar" aria-hidden="true">
                    <span style={{ width: `${Math.max(3, localModel.loadPercent)}%` }} />
                  </span>
                  <span className="model-warm-note">
                    {localModel.loadStage === 'assets'
                      ? 'فایل‌های موتور (هستهٔ ONNX و فونمایزر) از دامنهٔ خودِ برنامه گرفته می‌شوند.'
                      : 'مدل ذخیره است؛ هستهٔ ONNX و فونمایزر یک‌بار بالا می‌آیند. تا پایانِ این گام، ساختِ صدا شروع نمی‌شود.'}
                  </span>
                </>
              ) : localModel.readFailed ? (
                <>
                  <span className="model-warm-label">
                    مدل هست، ولی موتور گفتار بالا نمی‌آید
                  </span>
                  {localModel.message ? (
                    <span className="model-warm-note">{localModel.message}</span>
                  ) : null}
                  {/**
                    * «تلاشِ دوباره» پیش از پاک‌کردن (۲٫۱٫۳۵): اگر فایل‌های موتور
                    * نیامده باشند، پاک‌کردنِ مدل کاری را درست نمی‌کند.
                    */}
                  <button
                    type="button"
                    className="soft-btn"
                    onClick={() => {
                      void localTts.retryLoad();
                    }}
                  >
                    تلاشِ دوبارهٔ بارگذاری
                  </button>
                  <button
                    type="button"
                    className="soft-btn"
                    onClick={() => {
                      void localTts.clearModel().then(() => localTts.prepare());
                    }}
                  >
                    پاک‌کردن مدل و آماده‌سازی از نو
                  </button>
                </>
              ) : (
                <>
                  <span className="model-warm-label">مدل گفتار آماده نشد</span>
                  {/**
                    * دلیلِ واقعی (۲٫۱٫۳۱): پیش‌تر فقط «آماده نشد» دیده می‌شد و
                    * کاربر نمی‌دانست شبکه است یا فضای ذخیره‌سازی.
                    */}
                  {localModel.error ? (
                    <span className="model-warm-note">{localModel.error}</span>
                  ) : null}
                  <button
                    type="button"
                    className="soft-btn"
                    onClick={() => void localTts.prepare()}
                  >
                    تلاش دوباره
                  </button>
                </>
              )}
                </div>
              ) : null}
            </div>
          ) : null}
          {tab === 'cards' && !present ? (
            <CardBuilderPanel
              project={project}
              selectedScene={selectedScene}
              onChangeProject={updateProject}
              onChangeScene={updateScene}
              onUseInScene={useCardInScene}
              onExportJson={exportJson}
              onImportJson={importJson}
              onNotify={showToast}
              onClose={() => setTab('scene')}
              sceneTime={playheadRef.current}
              onBeginHistory={beginProjectTransaction}
              onEndHistory={endProjectTransaction}
              canUndo={canUndoProject}
              canRedo={canRedoProject}
              onUndo={undoProject}
              onRedo={redoProject}
            />
          ) : null}
          {tab !== 'cards' || present ? (
            <>
          <Stage
            canvasRef={canvasRef}
            loading={liveNeedsMap && !provinces && !mapError}
            error={mapError}
            preparing={liveNeedsMap ? mapPrep : null}
            playing={player.playing}
            atStart={player.time < 0.05}
            onToggle={togglePlayback}
            present={present}
            aspect={aspect}
            canEditLayout={canEditLayout}
            editingLayout={!player.playing && !present && !layoutHandlesHidden}
            layout={sceneLayout}
            onToggleLayoutEdit={toggleLayoutEdit}
            onMoveLayoutBlock={moveLayoutBlock}
            onResetLayout={resetLayout}
            onToggleLayerLock={toggleLayerLock}
            mapGestures={spans[sceneIndexAtTime]?.scene.kind === 'map'}
            onMapZoomAt={(clientX, clientY, deltaZoom) => {
              const renderer = rendererRef.current;
              if (!renderer) return;
              const point = renderer.pointerToScene(clientX, clientY);
              if (!point) return;
              renderer.mapZoomAt(point.x, point.y, deltaZoom);
            }}
            onMapPanBy={(dxPx, dyPx) => {
              const renderer = rendererRef.current;
              if (!renderer) return;
              const from = renderer.pointerToScene(0, 0);
              const to = renderer.pointerToScene(dxPx, dyPx);
              if (!from || !to) return;
              renderer.mapPanBy(to.x - from.x, to.y - from.y);
            }}
            onMapResetView={() => {
              const renderer = rendererRef.current;
              if (!renderer) return;
              renderer.resetMapView();
              showToast('زوم نقشه به حالت خودکار صحنه برگشت.');
            }}
            selection={selectionBoxes}
            onResizeItem={(id, factor, done, handle = 'se', box) => {
              /** فاکتور نسبت به شروعِ کشیدن است؛ پایه و لبهٔ مقابل همان لحظه قفل می‌شوند. */
              const spatial = selectedScene.kind === 'spatial';
              if (!MOVABLE_ITEM_KINDS.has(selectedScene.kind) && !spatial) return;
              const index = Number(id.replace('item-', ''));
              if (!Number.isInteger(index) || index < 0) return;
              if (done) {
                if (resizeRef.current?.historyStarted) endProjectTransaction();
                resizeRef.current = null;
                return;
              }
              if (isItemLocked(selectedScene, index)) return;
              const initialBox = box ?? selectionBoxes.find((entry) => entry.id === id);
              if (!initialBox) return;
              if (!resizeRef.current || resizeRef.current.index !== index) {
                const rawBase = spatial
                  ? normalizeSpatial(selectedScene.spatial).items[index]?.scale ?? 1
                  : selectedScene.itemScale?.[index];
                resizeRef.current = {
                  index,
                  base: Number.isFinite(Number(rawBase)) && Number(rawBase) > 0 ? Number(rawBase) : 1,
                  offset: layerOffset(selectedScene, index),
                  box: { x: initialBox.x, y: initialBox.y, w: initialBox.w, h: initialBox.h },
                  handle,
                  historyStarted: false,
                };
              }
              const drag = resizeRef.current;
              if (!drag.historyStarted) {
                beginProjectTransaction();
                drag.historyStarted = true;
              }
              const next = Math.min(3, Math.max(0.3, drag.base * factor));
              const ratio = next / drag.base;
              const compensation = fixedEdgeResizeOffset(drag.box, drag.handle, ratio);
              const offset = {
                x: drag.offset.x + compensation.x,
                y: drag.offset.y + compensation.y,
              };
              const hasOffset = Math.abs(drag.offset.x) > 0.001 || Math.abs(drag.offset.y) > 0.001 ||
                Math.abs(compensation.x) > 0.001 || Math.abs(compensation.y) > 0.001;
              setProject((current) => ({
                ...current,
                scenes: current.scenes.map((scene) => {
                  if (scene.id !== selectedIdRef.current) return scene;
                  if (scene.kind === 'spatial') {
                    const data = normalizeSpatial(scene.spatial);
                    if (isItemLocked(scene, index) || !data.items[index]) return scene;
                    return {
                      ...scene,
                      spatial: {
                        ...data,
                        items: data.items.map((item, cursor) =>
                          cursor === index ? { ...item, scale: next } : item,
                        ),
                      },
                    };
                  }
                  if (isItemLocked(scene, index)) return scene;
                  let nextScene = withItemScale(scene, index, next);
                  if (MOVABLE_ITEM_KINDS.has(scene.kind)) {
                    nextScene = withItemOffset(nextScene, index, hasOffset ? offset : null);
                  }
                  return nextScene;
                }),
              }));
            }}
            onRotateItem={(id, angle, done) => {
              const index = Number(id.replace('item-', ''));
              if (!Number.isInteger(index) || index < 0) return;
              const spatial = selectedScene.kind === 'spatial';
              if (done) {
                if (rotateRef.current?.historyStarted) endProjectTransaction();
                rotateRef.current = null;
                return;
              }
              if (isItemLocked(selectedScene, index)) return;
              if (!spatial && !MOVABLE_ITEM_KINDS.has(selectedScene.kind)) return;
              if (!rotateRef.current || rotateRef.current.id !== id) {
                const base = spatial
                  ? normalizeSpatial(selectedScene.spatial).items[index]?.rotation ?? 0
                  : itemRotationOf(selectedScene, index);
                rotateRef.current = { id, base, historyStarted: false };
              }
              const drag = rotateRef.current;
              if (!drag.historyStarted) {
                beginProjectTransaction();
                drag.historyStarted = true;
              }
              const next = Math.min(180, Math.max(-180, drag.base + angle));
              setProject((current) => ({
                ...current,
                scenes: current.scenes.map((scene) => {
                  if (scene.id !== selectedIdRef.current) return scene;
                  if (scene.kind === 'spatial') {
                    const data = normalizeSpatial(scene.spatial);
                    if (isItemLocked(scene, index) || !data.items[index]) return scene;
                    return {
                      ...scene,
                      spatial: {
                        ...data,
                        items: data.items.map((item, cursor) =>
                          cursor === index
                            ? { ...item, rotation: Math.abs(next) < 0.001 ? undefined : next }
                            : item,
                        ),
                      },
                    };
                  }
                  if (isItemLocked(scene, index)) return scene;
                  return withItemRotation(scene, index, next);
                }),
              }));
            }}
            onMarqueeReady={(clientX, clientY) => {
              /**
               * انتخابِ گروهی با کشیدنِ کادر (۲٫۱٫۱): فقط وقتی شروع می‌شود که
               * اشاره‌گر روی فضای خالی باشد تا کشیدنِ خودِ المان قاطی نشود.
               */
              if (player.playing || present) return false;
              if (!MOVABLE_ITEM_KINDS.has(selectedScene.kind)) return false;
              const renderer = rendererRef.current;
              if (!renderer) return false;
              return !renderer.hitTest(clientX, clientY);
            }}
            onMarquee={(rect, additive) => {
              const renderer = rendererRef.current;
              if (!renderer) return;
              const a = renderer.pointerToScene(rect.x0, rect.y0);
              const b = renderer.pointerToScene(rect.x1, rect.y1);
              if (!a || !b) return;
              const left = Math.min(a.x, b.x);
              const right = Math.max(a.x, b.x);
              const top = Math.min(a.y, b.y);
              const bottom = Math.max(a.y, b.y);
              const picked = renderer
                .hitBoxes()
                .filter(
                  (hit) =>
                    hit.x < right &&
                    hit.x + hit.w > left &&
                    hit.y < bottom &&
                    hit.y + hit.h > top,
                )
                .map((hit) => hit.id);
              if (!picked.length) {
                if (!additive) setSelectedLayers([]);
                return;
              }
              setSelectedLayers((current) =>
                additive ? Array.from(new Set([...current, ...picked])) : picked,
              );
            }}
            onEditText={openTextEditorAt}
            onPointerDownStage={(clientX, clientY, shiftKey) => {
              stagePointerShift.current = shiftKey;
              stageSelectionClientX.current = clientX;
              /** کلیک روی جای دیگرِ بوم، کارتِ ویرایشِ درجای متن/جدول را می‌بندد. */
              if (tableEdit) closeTableEditor('done');
              else {
                endProjectTransaction();
                setTextEdit((current) => (current ? null : current));
              }
              itemDragStart.current = { x: clientX, y: clientY };
              /**
               * اگر روی یک کارت سه‌بعدی کلیک شده باشد، کشیدن شروع می‌شود و
               * دوربین قفل می‌ماند تا کارت دقیقاً زیر اشاره‌گر بیاید.
               */
              const renderer = rendererRef.current;
              if (!renderer) return;
              const point = renderer.pointerToScene(clientX, clientY);
              if (!point) return;
              const hit = renderer.hitTest(clientX, clientY);
              if (!hit) return;
              beginProjectTransaction();
              /**
               * عنوان و زیرعنوان (۲٫۱٫۶): با کلیک انتخاب و با کشیدن جابه‌جا
               * می‌شوند — همان چیزی که کاربر روی بوم انتظار دارد.
               */
              if (hit === 'heading' || hit === 'subtitle') {
                // Shift-click is completed by onPickItem after pointer-up.
                // Replacing the selection here would make its toggle remove
                // the item before the click handler runs.
                if (!shiftKey) setSelectedLayers((current) => (current.includes(hit) ? current : [hit]));
                if (!supportsLayout(selectedScene.kind)) {
                  showToast('در صحنه‌های نقشه‌ای، جای عنوان با دوربین تعیین می‌شود.');
                  return;
                }
                const layout = normalizeSceneLayout(selectedScene.layout, selectedScene.kind);
                const base =
                  hit === 'heading'
                    ? layout.heading
                    : (layout.subtitle ?? { x: 0, y: 0 });
                headerDrag.current = {
                  block: hit,
                  start: { x: point.x, y: point.y },
                  base: { x: base.x, y: base.y },
                  moved: false,
                };
                return;
              }
              const overlayMatch = /^overlay-(.+)$/.exec(hit);
              if (overlayMatch) {
                const overlays = selectedScene.overlays ?? [];
                const index = overlays.findIndex((entry) => entry.id === overlayMatch[1]);
                const overlay = overlays[index];
                if (!overlay) return;
                if (!shiftKey && !selectedLayers.includes(hit)) setSelectedLayers([hit]);
                overlayDrag.current = {
                  id: hit,
                  index,
                  start: { x: point.x, y: point.y },
                  base: { x: overlay.x ?? 0.5, y: overlay.y ?? 0.46 },
                  moved: false,
                  frame: 0,
                };
                return;
              }
              const index = Number(hit.replace('item-', ''));
              // آیتم قفل‌شده با کشیدن جابه‌جا نمی‌شود
              if (isItemLocked(selectedScene, index)) {
                if (!shiftKey) setSelectedLayers((current) =>
                  current.includes(hit) ? current : [hit],
                );
                showToast('این آیتم قفل است؛ اول از ویرایشگر لایه بازش کن.');
                return;
              }
              // سطر فهرست و کارت آمار: جابه‌جایی روی صحنه
              if (selectedScene.kind !== 'spatial' && MOVABLE_ITEM_KINDS.has(selectedScene.kind)) {
                const offset = layerOffset(selectedScene, index);
                if (renderer.beginOffsetDrag(hit, point, offset)) {
                  /**
                   * اگر آیتم کشیده‌شده بین انتخاب‌شده‌ها باشد، همه‌ی آن‌ها
                   * با هم جابه‌جا می‌شوند (کشیدن گروهی).
                   */
                  const picked = selectedLayers.includes(hit)
                    ? selectedLayers
                        .map((id) => Number(id.replace('item-', '')))
                        .filter((value) => Number.isInteger(value) && !isItemLocked(selectedScene, value))
                    : [index];
                  const group = picked.map((value) => ({
                    index: value,
                    base: layerOffset(selectedScene, value),
                  }));
                  itemDrag.current = { id: hit, mode: 'offset', moved: false, frame: 0, group };
                  if (!shiftKey && !selectedLayers.includes(hit)) setSelectedLayers([hit]);
                }
                return;
              }
              if (selectedScene.kind !== 'spatial') return;
              const item = normalizeSpatial(selectedScene.spatial).items[index];
              if (!item) return;
              if (renderer.beginSpatialDrag(hit, point, item.x ?? 0, item.y ?? 0)) {
                const items = normalizeSpatial(selectedScene.spatial).items;
                const picked = selectedLayers.includes(hit)
                  ? selectedLayers
                      .map((id) => Number(id.replace('item-', '')))
                      .filter((value) => Number.isInteger(value) && Boolean(items[value]) && !isItemLocked(selectedScene, value))
                  : [index];
                const group = (picked.length ? picked : [index]).map((value) => ({
                  index: value,
                  base: { x: items[value]?.x ?? 0, y: items[value]?.y ?? 0 },
                }));
                itemDrag.current = { id: hit, mode: 'spatial', moved: false, frame: 0, group };
                if (!shiftKey && !selectedLayers.includes(hit)) setSelectedLayers([hit]);
                /**
                 * کارت فعال را دوربین همیشه وسط قاب نگه می‌دارد؛ یک‌بار
                 * توضیح می‌دهیم تا کاربر فکر نکند کشیدن کار نمی‌کند.
                 */
                if (renderer.dragTargetsFocus() && !focusDragHint.current) {
                  focusDragHint.current = true;
                  showToast(
                    'کارت فعال را دوربین وسط قاب نگه می‌دارد؛ جابه‌جایی ثبت می‌شود. برای جابه‌جایی آزاد، «مرکز کردن آیتم فعال» را خاموش کن.',
                  );
                }
              }
            }}
            onPointerUpStage={(clientX, clientY) => {
              try {
              const shiftPointer = stagePointerShift.current;
              stagePointerShift.current = false;
              const overlay = overlayDrag.current;
              if (overlay) {
                overlayDrag.current = null;
                if (overlay.frame) window.cancelAnimationFrame(overlay.frame);
                justDragged.current = overlay.moved;
                itemDragStart.current = null;
                if (overlay.moved) {
                  if (shiftPointer) {
                    setSelectedLayers((current) => current.includes(overlay.id)
                      ? current
                      : [...current, overlay.id]);
                  }
                  showToast('جای المان ذخیره شد.');
                }
                return;
              }
              if (headerDrag.current) {
                const header = headerDrag.current;
                const moved = header.moved;
                headerDrag.current = null;
                justDragged.current = moved;
                itemDragStart.current = null;
                if (moved) {
                  if (shiftPointer) {
                    setSelectedLayers((current) => current.includes(header.block)
                      ? current
                      : [...current, header.block]);
                  }
                  showToast('جای عنوان ذخیره شد.');
                }
                return;
              }
              /**
               * ترتیبِ نمایش با درگ (۲٫۱٫۴): اگر یک کارت را کشیدی و روی کارتِ
               * دیگری رهایش کردی، همان‌جا ترتیب عوض می‌شود — مثل جابه‌جاییِ
               * اسلاید در پاورپوینت. برای کلیکِ ساده (بدونِ حرکتِ واقعی) هیچ
               * کاری نمی‌کنیم تا انتخاب دست‌نخورده بماند.
               */
              const drag = itemDrag.current;
              const start = itemDragStart.current;
              itemDragStart.current = null;
              rendererRef.current?.endSpatialDrag();
              rendererRef.current?.endOffsetDrag();
              justDragged.current = Boolean(drag?.moved);
              itemDrag.current = null;
              if (drag?.moved && shiftPointer && drag.id) {
                // A shift-drag has no click toggle after it; keep the dragged
                // layer in the additive selection instead of dropping it.
                setSelectedLayers((current) => current.includes(drag.id)
                  ? current
                  : [...current, drag.id]);
              }
              if (!drag?.moved || drag.mode !== 'offset' || drag.group.length !== 1) return;
              if (!start) return;
              const travelled = Math.hypot(clientX - start.x, clientY - start.y);
              if (travelled < 8) return;
              const from = Number(drag.id.replace('item-', ''));
              if (!Number.isInteger(from) || from < 0) return;
              const target = rendererRef.current?.hitBoxAt(clientX, clientY, drag.id) ?? null;
              if (!target || !target.startsWith('item-')) return;
              const to = Number(target.replace('item-', ''));
              if (!Number.isInteger(to) || to < 0 || to === from) return;
              setProject((current) => ({
                ...current,
                scenes: current.scenes.map((scene) => {
                  if (scene.id !== selectedIdRef.current) return scene;
                  return reorderSceneItems(scene, from, to);
                }),
              }));
              setSelectedLayers((current) => {
                const target = `item-${to}`;
                if (!shiftPointer) return [target];
                return current.includes(target) ? current : [...current, target];
              });
              showToast(
                `کارت به جای ${toFa(to + 1)} رفت — ترتیبِ نمایشِ کارت‌ها عوض شد.`,
              );
              } finally {
                // pointer-leave also calls this callback while a selection
                // handle gesture is still active.  Its window pointerup/cancel
                // listener owns the transaction end; ending it here would
                // split one handle drag into several undo entries.
                if (!resizeRef.current && !rotateRef.current) {
                  endProjectTransaction();
                }
              }
            }}
            onContextMenu={(clientX, clientY) => {
              // منوی راست‌کلیک هم همان نقطه را برای جهتِ پنل شناور نگه می‌دارد.
              stageSelectionClientX.current = clientX;
              const hit = rendererRef.current?.hitTest(clientX, clientY) ?? null;
              if (hit) setSelectedLayers([hit]);
              setStageMenu({ x: clientX, y: clientY, hit });
            }}
            onPickItem={(clientX, clientY, shiftKey) => {
              if (justDragged.current) {
                justDragged.current = false;
                return true;
              }
              /**
               * کلیک روی یک آیتم = انتخاب همان لایه (مثل پاورپوینت). کلیک دوم
               * روی همان آیتم دیگر انتخاب نمی‌کند تا کلیک روی صحنه همچنان
               * پخش/توقف باشد.
               */
              const renderer = rendererRef.current;
              // A table is edited as a grid, not as a movable row.  Clicking
              // a cell still selects its row for the layer inspector, while a
              // header click clears the row selection without starting playback.
              if (!present && selectedScene.kind === 'table') {
                const cell = renderer?.tableCellAt(clientX, clientY) ?? null;
                if (cell) {
                  setSelectedLayers(cell.header ? [] : [`item-${cell.row}`]);
                  return true;
                }
              }
              const hit = renderer?.hitTest(clientX, clientY) ?? null;
              const active = selectedLayers[selectedLayers.length - 1] ?? null;
              /**
               * کلیک روی فضای خالیِ بوم وقتی آیتمی انتخاب شده است، انتخاب را
               * برمی‌دارد (حس «بوم ویرایشگر»، ۲٫۰٫۰) نه اینکه پخش را عوض کند.
               */
              if (!hit) {
                stageSelectionClientX.current = null;
                if (!player.playing && selectedLayers.length && !shiftKey) {
                  setSelectedLayers([]);
                }
                /**
                 * کلیکِ فضای خالی فقط انتخاب را برمی‌دارد و هیچ‌وقت به پخش
                 * نمی‌افتد (۲٫۰٫۶۴)؛ `true` یعنی «رسیدگی شد» تا لایه‌های
                 * پایین‌تر (پخش) اجرا نشوند.
                 */
                return true;
              }
              /*
               * کلیک روی هر المان همیشه «انتخاب» است و هیچ‌وقت پخش را عوض
               * نمی‌کند (۲٫۰٫۶۳). ایرادِ کاربر: «با کلیک روی هر آیتم روی صفحه،
               * لودینگِ نقشه باز می‌شود و پلی می‌شود» — چون کلیکِ دوم روی
               * همان المان به پخش می‌افتاد و پخش، آماده‌سازیِ نقشهٔ پروژه را
               * شروع می‌کرد.
               */
              setSelectedLayers((current) => {
                if (shiftKey) {
                  return current.includes(hit)
                    ? current.filter((id) => id !== hit)
                    : [...current, hit];
                }
                return [hit];
              });
              return true;
            }}
            onPointerStage={(clientX, clientY, inside) => {
              // هاور روی بوم: ردیف جدول / کارت / تصویر زیر موس روشن می‌شود
              const renderer = rendererRef.current;
              if (!renderer) return;
              const overlay = overlayDrag.current;
              if (overlay) {
                const point = renderer.pointerToScene(clientX, clientY);
                if (point) {
                  if (Math.abs(point.x - overlay.start.x) > 1 || Math.abs(point.y - overlay.start.y) > 1) {
                    overlay.moved = true;
                  }
                  const x = Math.round(Math.min(1, Math.max(0, overlay.base.x + (point.x - overlay.start.x) / STAGE_W)) * 10000) / 10000;
                  const y = Math.round(Math.min(1, Math.max(0, overlay.base.y + (point.y - overlay.start.y) / STAGE_H)) * 10000) / 10000;
                  if (overlay.frame) window.cancelAnimationFrame(overlay.frame);
                  overlay.frame = window.requestAnimationFrame(() => {
                    setProject((current) => ({
                      ...current,
                      scenes: current.scenes.map((scene) => scene.id === selectedIdRef.current
                        ? withOverlayPatch(scene, overlay.index, { x, y })
                        : scene),
                    }));
                  });
                }
                renderer.setHover(renderer.pointerToItem(clientX, clientY));
                return;
              }
              if (itemDrag.current) {
                const point = renderer.pointerToScene(clientX, clientY);
                const drag = itemDrag.current;
                if (point) {
                  const next =
                    drag.mode === 'spatial' ? renderer.dragSpatialTo(point) : renderer.dragOffsetTo(point);
                  if (next) {
                    drag.moved = true;
                    const index = next.index;
                    const mode = drag.mode;
                    // سه‌بعدی در واحد فضا (۰٬۰۱) و روی صحنه در پیکسل (۱)
                    const x = mode === 'spatial' ? Math.round(next.x * 10000) / 10000 : Math.round(next.x);
                    const y = mode === 'spatial' ? Math.round(next.y * 10000) / 10000 : Math.round(next.y);
                    // اختلاف نسبت به جای پایه‌ی همان آیتم، برای همه‌ی گروه
                    const anchor = drag.group.find((entry) => entry.index === index);
                    const gx = anchor ? x - anchor.base.x : 0;
                    const gy = anchor ? y - anchor.base.y : 0;
                    const group = drag.group.map((entry) => ({
                      index: entry.index,
                      x: entry.base.x + gx,
                      y: entry.base.y + gy,
                    }));
                    if (drag.frame) window.cancelAnimationFrame(drag.frame);
                    drag.frame = window.requestAnimationFrame(() => {
                      if (mode === 'spatial') {
                        if (group.length > 1) moveSpatialItems(group);
                        else moveSpatialItem(index, { x, y });
                      } else if (group.length > 1) moveItemOffsets(group);
                      else moveItemOffset(index, x, y);
                    });
                  }
                }
                renderer.setHover(renderer.pointerToItem(clientX, clientY));
                return;
              }
              const header = headerDrag.current;
              if (header) {
                const point = renderer.pointerToScene(clientX, clientY);
                if (point) {
                  const dx = point.x - header.start.x;
                  const dy = point.y - header.start.y;
                  if (Math.abs(dx) > 1 || Math.abs(dy) > 1) header.moved = true;
                  setProject((current) => ({
                    ...current,
                    scenes: current.scenes.map((scene) => {
                      if (scene.id !== selectedIdRef.current) return scene;
                      return {
                        ...scene,
                        layout: withHeaderOffset(
                          scene.layout,
                          header.block,
                          { x: header.base.x + dx, y: header.base.y + dy },
                          scene.kind,
                        ),
                      };
                    }),
                  }));
                }
                return;
              }
              renderer.setHover(inside ? renderer.pointerToItem(clientX, clientY) : null);
            }}
          >
            {!present ? (
              <CanvasToolRail
                className="stage-floating-tools"
                label="ابزارهای مستقیم صحنه"
                tools={[
                  {
                    id: 'stage-select-all',
                    label: 'انتخاب همهٔ المان‌ها',
                    icon: <ListIcon size={16} />,
                    onSelect: () => setSelectedLayers(selectedSceneLayers
                      .filter((layer) => layer.kind === 'item' || layer.kind === 'heading' || layer.kind === 'subtitle' || layer.kind === 'media')
                      .map((layer) => layer.id)),
                  },
                  {
                    id: 'stage-clear',
                    label: 'لغو انتخاب',
                    icon: <CloseIcon size={16} />,
                    onSelect: () => setSelectedLayers([]),
                  },
                  {
                    id: 'stage-undo',
                    label: 'واگرد',
                    icon: <UndoIcon size={16} />,
                    onSelect: undoProject,
                    disabled: !canUndoProject,
                  },
                  {
                    id: 'stage-redo',
                    label: 'دوباره',
                    icon: <RedoIcon size={16} />,
                    onSelect: redoProject,
                    disabled: !canRedoProject,
                  },
                  {
                    id: 'stage-rotate',
                    label: 'چرخش ۱۵ درجهٔ انتخاب',
                    icon: <RestartIcon size={16} />,
                    onSelect: () => nudgeSelectedItems(0, 0, 15),
                    disabled: !selectedLayers.some((id) => /^item-[0-9]+$/.test(id)),
                  },
                  {
                    id: 'stage-edit-text',
                    label: 'ویرایش متن انتخاب‌شده',
                    icon: <TypeIcon size={16} />,
                    onSelect: editSelectedText,
                    disabled: !selectedLayers.length,
                  },
                ]}
              >
                <OverlayElementPicker project={project} progress={1} onAdd={addOverlay} />
                <WidgetElementPicker project={project} progress={1} onAdd={addWidget} />
                <SceneTemplateElementPicker project={project} progress={1} onAdd={addSceneTemplate} />
              </CanvasToolRail>
            ) : null}
            {textEditTarget && textEdit ? (
              <InlineTextEditor
                key={`${textEdit.sceneId}:${textEdit.id}:${Math.round(textEdit.box.x)}:${Math.round(textEdit.box.y)}`}
                target={textEditTarget}
                focusKey={textEdit.focusKey}
                anchor={sceneBoxToFramePercent(textEdit.box, aspect)}
                onChange={applyTextField}
                onClose={closeTextEditor}
              />
            ) : null}
            {tableEditScene && tableEdit ? (
              <CanvasTableEditor
                key={`${tableEdit.sceneId}:${tableEdit.row}:${tableEdit.column}:${tableEdit.header}`}
                table={tableEditScene.table}
                anchor={sceneBoxToFramePercent(tableEdit.box, aspect)}
                initialRow={tableEdit.row}
                initialColumn={tableEdit.column}
                initialHeader={tableEdit.header}
                onChange={changeTableEdit}
                onClose={closeTableEditor}
                onUndo={undoProject}
                onRedo={redoProject}
              />
            ) : null}
          </Stage>
          {info.preparing ? (
            <div className="prep-chip" role="status">
              <span className="prep-chip-dot" />
              <span className="prep-chip-text">
                {info.prepareMessage ?? 'آماده‌سازی صدا…'}
                {info.prepareTotal
                  ? ` — ${toFa(info.prepareDone)} از ${toFa(info.prepareTotal)}`
                  : ''}
              </span>
              {/**
                * نوارِ پیشرفتِ گامِ سوم (۲٫۱٫۳۴): کاربر برای هر مرحله نوار خواست.
                */}
              {info.prepareTotal > 0 ? (
                <span className="prep-chip-bar" aria-hidden="true">
                  <span
                    style={{
                      width: `${Math.max(3, Math.round((info.prepareDone * 100) / info.prepareTotal))}%`,
                    }}
                  />
                </span>
              ) : null}
              <button
                type="button"
                className="prep-chip-btn"
                onClick={() => {
                  narrator.cancelPrepare();
                  showToast('آماده‌سازی صدا متوقف شد؛ پخش با ساخت تدریجی صدا ادامه می‌یابد.');
                }}
              >
                توقف
              </button>
            </div>
          ) : null}
          <Transport
            project={project}
            sceneLabel={selectedScene?.title ?? ''}
            sceneIndex={sceneIndexAtTime}
            sceneCount={spans.length}
            playing={player.playing}
            time={player.time}
            total={player.total}
            onToggle={togglePlayback}
            onPrev={player.prev}
            onNext={player.next}
            onRestart={player.restart}
            onSeek={player.seek}
            onNarrationToggle={toggleNarrationAudio}
            onCaptionsToggle={(captions) => changeNarration({ captions })}
            onVolume={(volume) => changeNarration({ volume })}
            onFullscreen={toggleFullscreen}
            onPresentToggle={togglePresent}
            present={present}
          />
          {liveMapScene ? (
            <div className="map-quick" dir="rtl">
              <span className="map-quick-label">زوم نقشه</span>
              <button
                type="button"
                className="icon-btn"
                aria-label="دورتر"
                onClick={() =>
                  patchLiveMap((map) => ({
                    zoomBias: Math.max(-1.5, Number((map.zoomBias - 0.25).toFixed(2))),
                  }))
                }
              >
                <MinusIcon size={14} />
              </button>
              <span className="map-quick-value">
                {liveMapScene.map.zoomBias === 0
                  ? 'خودکار'
                  : `${liveMapScene.map.zoomBias > 0 ? '+' : ''}${liveMapScene.map.zoomBias.toFixed(2)}`}
              </span>
              <button
                type="button"
                className="icon-btn"
                aria-label="نزدیک‌تر"
                onClick={() =>
                  patchLiveMap((map) => ({
                    zoomBias: Math.min(3, Number((map.zoomBias + 0.25).toFixed(2))),
                  }))
                }
              >
                <PlusIcon size={14} />
              </button>
              <span className="map-quick-sep" />
              <span className="map-quick-label">سرعت حرکت</span>
              <button
                type="button"
                className="icon-btn"
                aria-label="آرام‌تر"
                onClick={() =>
                  patchLiveMap((map) => ({
                    speed: Math.max(0.25, Number(((map.speed ?? 1) - 0.25).toFixed(2))),
                  }))
                }
              >
                <MinusIcon size={14} />
              </button>
              <span className="map-quick-value">{(liveMapScene.map.speed ?? 1).toFixed(2)}×</span>
              <button
                type="button"
                className="icon-btn"
                aria-label="تندتر"
                onClick={() =>
                  patchLiveMap((map) => ({
                    speed: Math.min(4, Number(((map.speed ?? 1) + 0.25).toFixed(2))),
                  }))
                }
              >
                <PlusIcon size={14} />
              </button>
              <span className="map-quick-sep" />
              <button
                type="button"
                className="chip-btn map-quick-chip"
                onClick={() => void runPreload()}
                disabled={preloadState.running}
                title="کاشی‌های نقشه را پیش از پخش آماده می‌کند"
              >
                {preloadState.running
                  ? `آماده‌سازی نقشه… ${preloadState.total ? Math.round((preloadState.done / preloadState.total) * 100) : 0}٪`
                  : 'پیش‌بارگذاری نقشه'}
              </button>
              <button
                type="button"
                className="chip-btn map-quick-chip"
                onClick={() => void saveOffline()}
                disabled={preloadState.running}
                title="کاشی‌های نقشه را دانلود و برای همیشه در مرورگر ذخیره می‌کند (بدون اینترنت هم کار می‌کند)"
              >
                ذخیره‌ی نقشه برای آفلاین
              </button>
              <span className="map-quick-note" title="تعداد کاشی‌های ذخیره‌شده در مرورگر">
                {storedTiles.count ? `${toFa(storedTiles.count)} کاشی ذخیره‌شده` : 'آفلاین: خالی'}
              </span>
              <span className="map-quick-note" title="منبع کاشی نقشه (همان منبعی که در پنجره‌ی نقشه انتخاب شده)">
                منبع: {activeSourceLabel()}
                {tileStat.loaded > 0
                  ? ` · ${toFa(tileStat.loaded)} کاشی رسید`
                  : ' · کاشی نرسید'}
              </span>
              <span className="map-quick-sep" />
              <span className="map-quick-label">دنبال‌کردن</span>
              {([
                ['overview', 'کل مسیر'],
                ['route', 'مسیر'],
                ['marker', 'نشانگر'],
              ] as const).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  className={`chip-btn map-quick-chip${
                    (liveMapScene.map.follow ?? 'route') === value ? ' is-active' : ''
                  }`}
                  onClick={() => patchLiveMap(() => ({ follow: value }))}
                >
                  {label}
                </button>
              ))}
            </div>
          ) : null}
          {/*
            «لایه‌های این صحنه» از زیرِ دکمه‌های پخش برداشته شد (۲٫۰٫۵۸) —
            خواستهٔ کاربر: «زیرِ دکمه‌های پخش که نوشته لایه‌های این صحنه به‌نظرم
            حذف کنیم». همان بخش (با الگوهای چیدمان و قفل/تراز) به تبِ «المان‌ها»
            در پنلِ تنظیمات منتقل شد تا جایش شلوغِ صحنه نباشد.
          */}
          <Timeline
            spans={spans}
            selectedIndex={selectedIndex}
            time={player.time}
            total={player.total}
            onSelect={selectSceneKeepTab}
            onSeek={(time) => player.seek(time)}
            beats={beats}
            onBeatsChange={changeBeats}
            onAlignScenes={alignScenesToBars}
            onAudioChange={changeClipAudio}
            onResizeScene={resizeSceneDuration}
            media={project.media ?? []}
            markers={project.markers ?? []}
            onMarkersChange={changeMarkers}
            loop={loop}
            onLoopChange={setLoop}
            onSceneChange={updateScene}
            selectedLayers={selectedLayers}
            onSelectLayers={focusLayers}
            sceneBpm={project.beats?.bpm}
            onOpenSceneSettings={() => setTab('scene')}
            onOpenLayerSettings={(layerId) => {
              /**
               * کلیک روی هر ردیف ⇒ تنظیماتِ همان ردیف (۲٫۰٫۵۸) + پرشِ زمان به
               * شروعِ محتوایش (۲٫۱۵٫۰)؛ وگرنه لایه‌ای که در این لحظه پخش
               * نمی‌شود، انتخاب می‌شد ولی چیزی روی بوم دیده نمی‌شد.
               */
              focusLayers([layerId]);
              if (!panelOpenRef.current) {
                // ردیفِ تایم‌لاین هم مانند انتخابِ بوم، پنل را روی لبه باز
                // می‌کند؛ بازگشت به ستونِ grid بوم و canvas را جابه‌جا می‌کند.
                openFloatingPanel();
              } else {
                setPanelOpen(true);
                setTab('scene');
              }
            }}
          />
            </>
          ) : null}
        </main>

        {/*
          فلشِ باز/بسته‌کردنِ پنل (۲٫۰٫۶۱). خواستهٔ کاربر: «این دکمه در بالای صحنه
          جالب نیست؛ باید یک فلش چسبیده به پنل باشد و با زدنِ آن باز و جمع شود».
          پس دکمهٔ سرصفحه حذف شد و این دستگیره دقیقاً روی لبهٔ پنل می‌نشیند و
          فقط همان ستونِ راست را جمع می‌کند (بقیهٔ صفحه دست نمی‌خورد).
        */}
        <button
          type="button"
          className={`panel-handle${panelOpen ? '' : ' is-collapsed'}`}
          onClick={() => {
            // بازکردنِ دستی، پنل را دوباره به ستونِ کناری برمی‌گرداند.
            setPanelFloating(false);
            setPanelOpen((open) => !open);
          }}
          aria-expanded={panelOpen}
          aria-controls="settings-panel"
          title={panelOpen ? 'جمع‌کردنِ پنلِ تنظیمات' : 'بازکردنِ پنلِ تنظیمات'}
        >
          <span className="panel-handle-arrow" aria-hidden="true" />
        </button>

        <div
          className="panel-resize-handle"
          role="separator"
          aria-label="تغییر اندازهٔ دستی پنل"
          aria-orientation="vertical"
          aria-controls="settings-panel"
          aria-valuenow={Math.round(panelWidth)}
          aria-valuetext={`${panelWidth} پیکسل`}
          tabIndex={panelOpen ? 0 : -1}
          title="برای تغییر عرض بکشید؛ Home برای عرض پیش‌فرض"
          onPointerDown={beginPanelResize}
          onDoubleClick={resetPanelWidth}
          onKeyDown={(event) => {
            if (event.key === 'Home') {
              event.preventDefault();
              resetPanelWidth();
              return;
            }
            const direction = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0;
            if (!direction) return;
            event.preventDefault();
            resizePanelBy(direction * 24);
          }}
        />

        <aside className="sidebar" id="settings-panel" aria-hidden={!panelOpen}>
          <nav className="tabs">
            {(Object.keys(TAB_LABELS) as Tab[]).map((key) => {
              const Icon = TAB_ICONS[key];
              return (
                <button
                  key={key}
                  type="button"
                  className={`tab${tab === key ? ' is-active' : ''}`}
                  onClick={() => setTab(key)}
                >
                  <Icon size={15} />
                  {TAB_LABELS[key]}
                </button>
              );
            })}
          </nav>

          <div className="sidebar-body">
            {tab === 'scenes' ? (
              <SceneList
                scenes={project.scenes}
                spans={spans}
                selectedId={selectedId}
                onSelect={selectScene}
                onOpen={openSceneSettings}
                onAdd={addScene}
                onImportText={() => setImportOpen(true)}
                onOpenPresets={() => setPresetsOpen(true)}
                onDelete={deleteScene}
                onDuplicate={duplicateSceneById}
                onReorder={reorderScene}
                thumbs={sceneThumbs}
              />
            ) : null}

            {tab === 'elements' ? (
              <>
                <ElementsPanel
                  project={project}
                  scene={selectedScene}
                  onChangeScene={updateScene}
                  onAddWidget={addWidget}
                  onAddOverlay={addOverlay}
                  onAddSceneTemplate={addSceneTemplate}
                />
              <SceneLayers
                scene={selectedScene}
                project={project}
                sceneStart={spans[selectedIndex]?.start ?? 0}
                duration={spans[selectedIndex]?.duration ?? selectedScene.duration}
                time={player.time}
                selectedLayers={selectedLayers}
                onSelectLayers={focusLayers}
                onAlign={alignItems}
                onDistribute={distributeItems}
                presets={scenePresets}
                onSavePreset={storeLayoutPreset}
                onApplyPreset={applyStoredPreset}
                onApplyPresetToAll={applyStoredPresetToAll}
                onDeletePreset={deleteStoredPreset}
                onRenamePreset={renameStoredPreset}
                onMovePreset={moveStoredPreset}
                onPreviewPreset={setPreviewPresetId}
                onAdoptPreset={adoptPreset}
                onResetSameKind={resetSameKind}
                onExportPresets={exportPresets}
                onImportPresets={() => presetFileRef.current?.click()}
                onClearPresets={clearPresetsForSceneKind}
                defaultPresetId={project.layoutDefaults?.[selectedScene.kind] ?? null}
                onSetDefaultPreset={toggleDefaultPreset}
                previewPresetName={previewScene ? previewPreset?.name ?? null : null}
                onChange={updateScene}
                onSeek={(value) => player.seek(value)}
                bpm={project.beats?.bpm}
              />
              </>
            ) : null}

            {tab === 'scene' && selectedScene && panelLayer && !selectionCtx ? (
              <section className="panel-layer-card" aria-label="تنظیماتِ ردیفِ نوارِ زمان">
                <header className="panel-layer-card-head">
                  <strong>تنظیماتِ «{panelLayer.label}»</strong>
                  <button
                    type="button"
                    className="link-btn"
                    onClick={() => setSelectedLayers([])}
                    title="بستنِ این کارت (انتخابِ ردیف برداشته می‌شود)"
                  >
                    بستن
                  </button>
                </header>
                <LayerEditor
                  scene={selectedScene}
                  layer={panelLayer}
                  duration={spans[selectedIndex]?.duration ?? selectedScene.duration}
                  onChange={updateScene}
                  onOpenSceneSettings={() => setTab('scene')}
                />
              </section>
            ) : null}

            {tab === 'scene' && selectedScene ? (
              selectionCtx ? (
                selectionCtx.kind === 'multi' ? (
                  <MultiSelectionInspector
                    scene={selectedScene}
                    context={selectionCtx}
                    onChange={updateScene}
                    onShowAll={() => setSelectedLayers([])}
                    look={lookClip}
                    onCopyLook={copySelectionLook}
                    onPasteLook={pasteSelectionLook}
                  />
                ) : (
                  <SelectionInspector
                    bpm={project.beats?.bpm ?? null}
                    scene={selectedScene}
                    context={selectionCtx}
                    onChange={updateScene}
                    onShowAll={() => setSelectedLayers([])}
                    look={lookClip}
                    onCopyLook={copySelectionLook}
                    onPasteLook={pasteSelectionLook}
                    onPreviewFx={(layers, target) => previewFx(target, layers)}
                    onScrubFx={(target, seconds) => scrubFx(target, seconds)}
                    keyframes={keyframes}
                    keyframeBaseline={keyframeBaseline}
                    onCaptureFrames={captureKeyframes}
                    chosenFrameSide={chosenSide}
                    onKeepFrames={keepFrameSide}
                    lookKits={lookKits}
                    onSaveLookKit={saveLookKit}
                    onApplyLookKit={applyLookKit}
                    onDeleteLookKit={deleteLookKit}
                    onImportLookKits={(kits) => commitLookKits(kits)}
                    projectStyles={projectStyles}
                    onImportProjectStyles={(styles) =>
                      commitProjectStyles(mergeByName(projectStyles, styles).items.slice(0, 24))
                    }
                    onNotify={showToast}
                  />
                )
              ) : (
              <Inspector
                scene={selectedScene}
                stageSelection={selectedLayers}
                project={project}
                sceneTime={playheadRef.current}
                onChange={updateScene}
                onPreviewNarration={previewNarration}
                narration={{ speaking: info.speaking, paused: info.paused }}
                onStopNarration={() => narrator.stop()}
                onSavePronunciation={(word, form) => {
                  const next = {
                    ...(project.narration.diacriticLexicon ?? {}),
                    [word]: form,
                  };
                  changeNarration({ diacriticLexicon: next });
                  saveGlobalLexicon(next);
                  showToast(`تلفظ «${word}» ذخیره شد.`);
                }}
                onPreviewStop={(kind, index, enter) => {
                  /**
                   * پیش‌نمایش توقف (۲٫۰٫۲۱ / ۲٫۰٫۲۵): زمان را خودِ رندرر
                   * می‌دهد. `center` = فریمِ کاملِ نمایش؛ `enter` = از کمی
                   * قبلِ ایستادن **پخش** می‌شود تا انیمیشنِ ease-in-out دیده
                   * شود (پیش‌تر نشانگر وسطِ توقف می‌نشست و فقط فریمِ کامل
                   * دیده می‌شد).
                   */
                  const span = spans[selectedIndex];
                  if (!span) return;
                  const window = rendererRef.current?.focusStopWindow(
                    selectedScene as FocusScene,
                    kind,
                    index,
                  );
                  if (!window) {
                    showToast('این نقطه توقفِ زمان‌بندی‌شده ندارد؛ اول توقف را روشن کن.');
                    return;
                  }
                  const half = (window.end - window.start) / 2;
                  if (enter === 'exit') {
                    /**
                     * پخشِ خروج (۲٫۰٫۳۱): از کمی قبل از پنجرهٔ بسته‌شدن تا
                     * پایانِ همان ایست، تا حالتِ خروجِ انتخابی (پرده‌ایِ معکوس،
                     * محو، جمع‌شدن یا قطع) دیده شود. مدتِ خروج را خودِ رندرر
                     * می‌دهد (`window.exit`) تا پیش‌نمایش و خروجی یکی باشند، و
                     * بعد از پایانِ ایست پخش می‌ایستد (نه صحنهٔ بعد).
                     */
                    const from = Math.max(0, window.end - window.exit - 0.15);
                    player.seek(span.start + from);
                    player.playUntil(span.start + Math.max(0, window.end));
                    showToast(
                      `پخشِ خروجِ نمایش: ثانیهٔ ${toFa(from.toFixed(1))} تا ${toFa(
                        Math.max(0, window.end).toFixed(1),
                      )} — بعد از آن می‌ایستد.`,
                    );
                    return;
                  }
                  if (enter === 'enter') {
                    /**
                     * از **خودِ شروعِ ایست** پخش می‌شود (۲٫۰٫۲۶) تا خط از
                     * صفر کشیده شود؛ پیش‌تر ۰٫۳۵ ثانیه عقب‌تر می‌رفت و
                     * مرحلهٔ خط نیمه‌کاره شروع می‌شد.
                     */
                    /**
                     * پخش فقط تا پایانِ همین ایست (۲٫۰٫۲۹): پیش‌تر پخش ادامه
                     * می‌داد و بعد از انیمیشن به صحنهٔ بعد می‌رفت؛ کاربر
                     * می‌خواست بعد از پایانِ نمایش روی همان صحنه بماند.
                     */
                    player.seek(span.start + Math.max(0, window.start));
                    player.playUntil(span.start + Math.max(0, window.end));
                    showToast(
                      `پخشِ ورودِ نمایش: ثانیهٔ ${toFa(
                        Math.max(0, window.start).toFixed(1),
                      )} تا ${toFa(Math.max(0, window.end).toFixed(1))} — بعد از آن می‌ایستد.`,
                    );
                    return;
                  }
                  player.seek(span.start + window.start + half);
                  showToast(
                    `نمایش روی توقف رفت: ثانیهٔ ${toFa((window.start + half).toFixed(1))} صحنه.`,
                  );
                }}
                stopMoments={stopSchedule}
                onUpdateMedia={(media: MediaItem[]) => updateProject({ media })}
                onPick={(mode) => {
                  setPicking({ mode, sceneId: selectedScene.id });
                  showToast(
                    mode === 'focus'
                      ? 'روی نقشه کلیک کنید تا مکان دقیق ثبت شود.'
                      : 'دو کلیک روی نقشه: اول مبدأ، بعد مقصد.',
                  );
                }}
              />
              )
            ) : null}

            {tab === 'cards' ? (
              <CardBuilderSidebar
                project={project}
                onExportJson={exportJson}
                onImportJson={importJson}
                onClose={() => setTab('scene')}
              />
            ) : null}

            {tab === 'project' ? (
              <ProjectPanel
                project={project}
                onChange={updateProject}
                onExportJson={exportJson}
                onImportJson={importJson}
                onLoadDemo={loadDemo}
                onResetStorage={resetStorage}
                savedAt={savedAt}
                styles={projectStyles}
                lookKits={lookKits}
                onSaveStyle={saveProjectStyle}
                onApplyStyle={useProjectStyle}
                onPreviewStyle={setStylePreview}
                onDeleteStyle={(id) => commitProjectStyles(removeProjectStyle(projectStyles, id))}
                shellMode={shellMode}
                onShellMode={setShellMode}
                onAutoSchedule={scheduleAllScenes}
              />
            ) : null}

            {tab === 'narration' ? (
              <NarrationPanel
                project={project}
                info={info}
                onChange={changeNarration}
                onPreview={() => previewNarration(selectedScene?.narration ?? '')}
                onPreviewText={previewNarration}
                onStop={() => narrator.stop()}
                currentNarration={selectedScene?.narration ?? ''}
                onTest={() => narrator.test(project.narration)}
                onPrepare={prepareNarration}
                onSyncDurations={() => {
                  void syncSceneDurations('manual').then((changed) => {
                    showToast(
                      changed
                        ? `مدت ${toFa(changed)} صحنه با صدای واقعی هم‌گام شد.`
                        : 'مدت صحنه‌ها از قبل با صدا هم‌گام بود.',
                    );
                  });
                }}
                onCancelPrepare={cancelPrepare}
                onCaptionChange={changeCaption}
              />
            ) : null}
          </div>

          <div className="sidebar-foot">
            <KindIcon kind={selectedScene?.kind ?? 'title'} size={14} />
            <span>
              {spans.length} صحنه · {Math.round(player.total)} ثانیه
            </span>
            {/* شناسه‌ی ساخت: برای تشخیص اینکه نسخه‌ی تازه اجرا شده است یا نه */}
            <span className="build-badge" dir="ltr" title="نسخه‌ی برنامه؛ با هر به‌روزرسانی عوض می‌شود">
              نسخه {APP_VERSION}
            </span>
          </div>
        </aside>
      </div>

      {stageMenu && !present ? (
        <CanvasContextMenu
          x={stageMenu.x}
          y={stageMenu.y}
          label="عملیات المان روی بوم"
          onClose={() => setStageMenu(null)}
          items={[
            {
              id: 'stage-selection-settings',
              label: stageMenuHit ? 'تنظیمات همین انتخاب' : 'تنظیمات صحنه',
              icon: <TypeIcon size={13} />,
              onSelect: () => {
                if (stageMenuHit) setSelectedLayers([stageMenuHit]);
                if (!panelOpenRef.current) openFloatingPanel();
                else {
                  setPanelOpen(true);
                  setTab('scene');
                }
              },
            },
            {
              id: 'stage-edit-text',
              label: 'ویرایش متن روی بوم',
              icon: <TypeIcon size={13} />,
              disabled: !stageMenuHit,
              onSelect: () => openTextEditorAt(stageMenu.x, stageMenu.y),
            },
            {
              id: 'stage-toggle-lock',
              label: stageMenuItemIndex >= 0 && selectedScene && isItemLocked(selectedScene, stageMenuItemIndex)
                ? 'بازکردن قفل المان'
                : 'قفل/بازکردن جای المان',
              icon: stageMenuItemIndex >= 0 && selectedScene && isItemLocked(selectedScene, stageMenuItemIndex)
                ? <UnlockIcon size={13} />
                : <LockIcon size={13} />,
              disabled: !stageMenuCanLock,
              onSelect: () => {
                if (!selectedScene) return;
                if (stageMenuItemIndex >= 0) {
                  updateScene(withItemLock(selectedScene, stageMenuItemIndex, !isItemLocked(selectedScene, stageMenuItemIndex)));
                  return;
                }
                if (stageMenuHit === 'heading') toggleLayerLock('heading');
              },
            },
            ...(stageMenuOverlay && selectedScene ? [
              { id: 'stage-menu-separator', label: '', separator: true, onSelect: () => undefined },
              {
                id: 'stage-duplicate-overlay',
                label: 'تکرار المان',
                icon: <CopyIcon size={13} />,
                onSelect: () => {
                  const copy = { ...stageMenuOverlay, id: overlayId('ov') };
                  updateScene({ ...selectedScene, overlays: normalizeOverlays([...(selectedScene.overlays ?? []), copy]) });
                  setSelectedLayers([`overlay-${copy.id}`]);
                },
              },
              {
                id: 'stage-delete-overlay',
                label: 'حذف المان',
                icon: <TrashIcon size={13} />,
                danger: true,
                onSelect: () => {
                  updateScene({ ...selectedScene, overlays: normalizeOverlays((selectedScene.overlays ?? []).filter((entry) => entry.id !== stageMenuOverlay.id)) });
                  setSelectedLayers([]);
                },
              },
            ] : []),
            { id: 'stage-menu-separator-2', label: '', separator: true, onSelect: () => undefined },
            {
              id: 'stage-select-all',
              label: 'انتخاب همهٔ المان‌ها',
              icon: <ListIcon size={13} />,
              onSelect: () => {
                setSelectedLayers(selectedSceneLayers
                  .filter((layer) => layer.kind === 'item' || layer.kind === 'heading' || layer.kind === 'subtitle' || layer.kind === 'media')
                  .map((layer) => layer.id));
              },
            },
            {
              id: 'stage-open-elements',
              label: 'کتابخانهٔ المان‌ها',
              icon: <ChartIcon size={13} />,
              onSelect: () => {
                setSelectedLayers([]);
                setPanelOpen(true);
                setTab('elements');
              },
            },
            {
              id: 'stage-clear-selection',
              label: 'لغو انتخاب',
              icon: <CloseIcon size={13} />,
              disabled: !selectedLayers.length,
              onSelect: () => setSelectedLayers([]),
            },
          ]}
        />
      ) : null}

      <input
        ref={importRef}
        type="file"
        accept="application/json,.json"
        hidden
        onChange={onImportFile}
      />

      <input
        ref={presetFileRef}
        type="file"
        accept="application/json,.json"
        hidden
        onChange={importPresetFile}
      />

      {toast ? (
        <div className="toast" role="status">
          <ChartIcon size={15} />
          {toast}
        </div>
      ) : null}

      {stylePreview ? (
        <StylePreview
          style={stylePreview}
          project={project}
          startTime={spans[selectedIndex]?.start ?? 0}
          onClose={() => setStylePreview(null)}
          onApply={() => {
            useProjectStyle(stylePreview);
            setStylePreview(null);
          }}
        />
      ) : null}

      <CoverModal
        open={coverOpen}
        onClose={() => setCoverOpen(false)}
        project={project}
        spans={spans}
        provinces={provinces}
        time={player.time}
        onToast={showToast}
      />
      <ExportModal
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        project={project}
        spans={spans}
        provinces={provinces}
        time={player.time}
        onToast={showToast}
        onAspectChange={changeAspect}
        onOpenCover={() => setCoverOpen(true)}
        onUseLocalVoice={() =>
          setProject((current) => ({
            ...current,
            narration: { ...current.narration, enabled: true, engine: 'local' },
          }))
        }
      />
      {presenter === 'inline' ? (
        <PresenterPanel
          projectTitle={project.title || 'ارائه‌ی بدون عنوان'}
          state={presenterInfo}
          playing={player.playing}
          upcoming={presenterUpcoming}
          onToggle={togglePlayback}
          onRewind={() => player.seek(player.time - 2)}
          onNext={() => player.next()}
          onGo={(index) => player.seekScene(index)}
          onNotesChange={savePresenterNotes}
          onClose={closePresenter}
          onSecondScreen={openSecondScreen}
        />
      ) : null}
      {presenter === 'window' && presenterWin
        ? createPortal(
            <PresenterPanel
              secondScreen
              projectTitle={project.title || 'ارائه‌ی بدون عنوان'}
              state={presenterInfo}
              playing={player.playing}
              upcoming={presenterUpcoming}
              onToggle={togglePlayback}
              onRewind={() => player.seek(player.time - 2)}
              onNext={() => player.next()}
              onGo={(index) => player.seekScene(index)}
              onNotesChange={savePresenterNotes}
              onClose={closePresenter}
              onInline={() => {
                presenterWin.close();
                setPresenterWin(null);
                setPresenter('inline');
              }}
            />,
            presenterWin.document.body,
          )
        : null}

      <QualityModal
        open={qualityOpen}
        onClose={() => setQualityOpen(false)}
        report={quality}
        onJump={(index) => {
          player.seekScene(index);
          setQualityOpen(false);
        }}
        onCopy={() => {
          void navigator.clipboard?.writeText(qualityToText(quality)).then(
            () => showToast('گزارش کیفیت در حافظه رونوشت شد.'),
            () => showToast('رونوشت ممکن نشد؛ مرورگر اجازه‌ی دسترسی به حافظه را نداد.'),
          );
        }}
      />
      <HelpModal open={helpOpen} onClose={() => setHelpOpen(false)} />
      <PresetGallery
        project={project}
        open={presetsOpen}
        onClose={() => setPresetsOpen(false)}
        onApply={(scenes, preset) => {
          importScenes(scenes);
          /**
           * نمونه‌های موشن‌گرافیک (۲٫۲٫۰) مقصدِ پخششان را با خودشان می‌آورند:
           * ریلز/استوری ۹:۱۶، پست مربع و تیم‌ریویل افقی. نسبتِ تصویر و حسِ
           * حرکت همان‌جا ست می‌شود تا کاربر لازم نباشد دو جای دیگر را بگردد.
           */
          if (preset.aspect || preset.easing || preset.theme || preset.accent) {
            setProject((prev) => {
              const next: Project = {
                ...prev,
                ...(preset.aspect ? { aspect: preset.aspect } : {}),
                ...(preset.easing
                  ? { motion: { ...normalizeMotion(prev.motion ?? null), easing: preset.easing } }
                  : {}),
                /**
                 * سبکِ نمونه هم مثل انتخابِ پوسته، رنگ‌های وابسته به پوسته را
                 * روی صحنه‌ها و کارت‌های پروژه به‌روز می‌کند.
                 */
                ...(preset.theme ? { theme: preset.theme } : {}),
                ...(preset.accent ? { accent: preset.accent } : {}),
              };
              return preset.theme || preset.accent
                ? applyProjectTheme(next, next.theme, preset.accent)
                : next;
            });
          }
          if (scenes.length === 1) setTab('scene');
          setPresetsOpen(false);
          const notes: string[] = [];
          if (preset.aspect) {
            notes.push(`نسبتِ تصویر روی ${preset.aspect === 'vertical' ? '۹:۱۶' : preset.aspect === 'square' ? '۱:۱' : '۱۶:۹'} رفت`);
          }
          if (preset.easing) notes.push('حسِ حرکت ست شد');
          if (preset.theme && preset.styleName) notes.push(`سبکِ «${preset.styleName}» نشست`);
          showToast(
            notes.length
              ? `قالب «${preset.name}» درج شد و ${notes.join(' و ')}.`
              : `قالب «${preset.name}» درج شد.`,
          );
        }}
        onLoadTour={loadTour}
        tourLoading={tourLoading}
      />
      <ImportTextModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        onImport={importScenes}
      />
      <ErrorBoundary
        title="نقشه‌ی انتخاب نقطه باز نشد"
        onReset={() => setPicking(null)}
      >
        <StreetPicker
        open={Boolean(picking)}
        title={picking?.mode === 'focus' ? 'انتخاب مکان روی نقشه' : 'انتخاب مبدأ و مقصد روی نقشه'}
        hint={
          picking?.mode === 'focus'
            ? 'کلیک اول: مکان هدف. کلیک‌های بعدی: نقطهٔ دوم، سوم و … مسیر (تا ۸ نقطه). مسیر به ترتیب از این نقطه‌ها می‌گذرد؛ روی هر نقطه‌ای که «توقف» داشته باشد می‌ایستد و کارت/تصویر نشان می‌دهد.'
            : 'با کلیک اول مبدأ و با کلیک دوم مقصد را انتخاب کنید؛ مسیر خیابانی بین آن‌ها رسم می‌شود.'
        }
        initial={pickerInitial}
        /** صحنهٔ محله چند نقطه می‌پذیرد؛ مسیر شهر همان دو نقطه (۲٫۰٫۱۹) */
        maxPoints={picking?.mode === 'focus' ? 8 : 2}
        minPoints={picking?.mode === 'focus' ? 1 : 2}
        allowCityMode={picking?.mode !== 'focus'}
        initialMode={
          pickingScene?.kind === 'map' &&
          !pickingScene.map.fromPoint &&
          !pickingScene.map.toPoint &&
          pickingScene.map.from !== pickingScene.map.to
            ? 'cities'
            : 'points'
        }
        initialLabels={pickerLabels}
        initialPoints={pickerInitialPoints}
        onClose={() => setPicking(null)}
        onApply={applyPicked}
        onSaveOffline={() => void saveOffline()}
        theme={project.theme}
        accent={project.accent}
        basemap={
          pickingScene?.kind === 'map'
            ? pickingScene.map.basemap ?? 'tiles'
            : pickingScene?.kind === 'focus'
              ? pickingScene.focus.basemap ?? 'tiles'
              : 'tiles'
        }
        onBasemapChange={(mode) => {
          if (pickingScene?.kind === 'map') {
            updateScene({ ...pickingScene, map: { ...pickingScene.map, basemap: mode } });
          } else if (pickingScene?.kind === 'focus') {
            updateScene({ ...pickingScene, focus: { ...pickingScene.focus, basemap: mode } });
          }
        }}
        />
      </ErrorBoundary>
    </div>
  );
}
