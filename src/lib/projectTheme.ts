/**
 * انتشارِ پوستهٔ پروژه روی همهٔ لایه‌هایی که رنگِ مستقل دارند.
 *
 * انتخاب پوسته فقط `theme`/`accent` را عوض نمی‌کند: overrideهای رنگِ صحنه،
 * کارت‌ها، قالب‌های کارت و پالتِ زیرنویس هم با همان پالت به‌روز می‌شوند.
 * این تابع pure است و فقط رنگ‌ها را می‌سازد؛ متن، هندسه، رسانه، ترک‌ها و
 * keyframeهای غیررنگی دست‌نخورده می‌مانند.
 */
import type {
  BuilderCard,
  CardBuilderData,
  FxLayer,
  PartStyle,
  Project,
  Scene,
  ThemeId,
} from '../types';
import {
  cardThemePalette,
  recolorCard,
  recolorCardBuilder,
  tracksForCard,
  type CardThemePalette,
} from './cardMotion';
import { themeSpec } from './themes';

function recolorScene(scene: Scene, palette: CardThemePalette, accent: string): Scene {
  const next: Scene = {
    ...scene,
    // حتی overrideِ قدیمیِ صحنه هم نباید رنگِ پوستهٔ قبلی را نگه دارد.
    accent,
    highlightColor: scene.highlightColor ? accent : scene.highlightColor,
    marker: scene.marker ? { ...scene.marker, color: palette.accent } : scene.marker,
  };

  if (scene.partStyle) {
    const partStyle: Record<string, PartStyle> = {};
    for (const [key, style] of Object.entries(scene.partStyle)) {
      partStyle[key] = style.color ? { ...style, color: palette.ink } : { ...style };
    }
    next.partStyle = Object.keys(partStyle).length ? partStyle : null;
  }

  if (scene.fx) {
    const fx: Record<string, FxLayer[]> = {};
    for (const [key, layers] of Object.entries(scene.fx)) {
      fx[key] = layers.map((layer) =>
        layer.kind === 'highlight' && layer.color
          ? { ...layer, color: palette.accent }
          : { ...layer },
      );
    }
    next.fx = Object.keys(fx).length ? fx : null;
  }

  if (scene.kind === 'map') {
    const current = next as typeof scene;
    return {
      ...current,
      map: {
        ...current.map,
        callouts: current.map.callouts?.map((callout) =>
          callout.color ? { ...callout, color: palette.accent } : { ...callout },
        ),
      },
    };
  }

  if (scene.kind === 'focus') {
    const current = next as typeof scene;
    return {
      ...current,
      focus: {
        ...current.focus,
        routeColor: current.focus.routeColor ? palette.accent : current.focus.routeColor,
      },
    };
  }

  if (scene.kind === 'highlight' && scene.highlight.regionStyle) {
    const current = next as typeof scene;
    const regionStyle = scene.highlight.regionStyle;
    return {
      ...current,
      highlight: {
        ...current.highlight,
        regionStyle: { ...regionStyle, color: palette.accent },
      },
    };
  }

  if (scene.kind === 'trail') {
    const current = next as typeof scene;
    return {
      ...current,
      trail: {
        ...current.trail,
        color: current.trail.color == null ? null : palette.accent,
      },
    };
  }

  if (scene.kind === 'stats') {
    const current = next as typeof scene;
    return {
      ...current,
      stats: current.stats.map((item) => ({
        ...item,
        tint: item.tint == null ? item.tint : palette.surface,
        titleHighlight: item.titleHighlight
          ? { ...item.titleHighlight, color: palette.accent }
          : item.titleHighlight,
      })),
    };
  }

  return next;
}

function recolorCaption(caption: Project['caption'], palette: CardThemePalette): Project['caption'] {
  if (!caption) return caption;
  const harmony = palette.harmony;
  return {
    ...caption,
    numberColor: caption.numberColor == null ? null : harmony[1] ?? palette.accent,
    quoteColor: caption.quoteColor == null ? null : harmony[2] ?? palette.accent,
    keywords: (caption.keywords ?? []).map((keyword, index) => ({
      ...keyword,
      color: harmony[(index + 3) % harmony.length] ?? palette.accent,
    })),
  };
}

function colorKey(value: string | undefined): string {
  return value?.trim().toLowerCase() ?? '';
}

/**
 * امضای کاملِ کارتِ پیش‌فرضِ نسخه‌های قبل. فقط همین کارت‌ها در بارگذاری
 * پروژه migration می‌شوند؛ رنگ‌های سفارشی کاربر دست‌نخورده می‌مانند.
 */
export function isLegacyDefaultCard(card: BuilderCard): boolean {
  // امضای exactِ defaultCard در نسخهٔ قبل Card Builder؛ هر رنگِ سفارشیِ
  // بدنه یا بلوک، کارت را از این migration خارج می‌کند.
  if (colorKey(card.open?.color) !== '#172554' || colorKey(card.closed?.color) !== '#0f172a') {
    return false;
  }
  return card.blocks.every((block) => {
    const expected =
      block.kind === 'image' || block.kind === 'shape' ? '#38e8c8' : '#ffffff';
    return colorKey(block.color) === expected;
  });
}

function recolorLegacyBuilder(data: CardBuilderData, palette: CardThemePalette): CardBuilderData {
  const legacyCards = data.cards.filter(isLegacyDefaultCard);
  if (!legacyCards.length) return data;
  const cardsById = new Map<string, BuilderCard>();
  const tracksById = new Map<string, CardBuilderData['tracks'][number]>();
  for (const card of legacyCards) {
    const tracks = tracksForCard(data, card.id);
    const recolored = recolorCard(card, tracks, palette);
    cardsById.set(card.id, recolored.card);
    for (const track of recolored.tracks) tracksById.set(track.id, track);
  }
  return {
    ...data,
    cards: data.cards.map((card) => cardsById.get(card.id) ?? card),
    tracks: data.tracks.map((track) => tracksById.get(track.id) ?? track),
  };
}

/**
 * migrationِ بارگذاری: کارت‌های پیش‌فرضِ قدیمی با پوستهٔ ذخیره‌شدهٔ پروژه
 * هماهنگ می‌شوند، اما کارت‌های custom و محتوای آن‌ها دست‌نخورده می‌مانند.
 */
export function migrateLegacyCardTheme(project: Project): Project {
  const hasLegacyCard =
    project.cardBuilder?.cards.some(isLegacyDefaultCard) ||
    project.cardTemplates?.some((template) => isLegacyDefaultCard(template.card));
  if (!hasLegacyCard) return project;
  const palette = cardThemePalette(project.theme, project.accent);
  const cardBuilder = project.cardBuilder
    ? recolorLegacyBuilder(project.cardBuilder, palette)
    : project.cardBuilder;
  const cardTemplates = project.cardTemplates?.map((template) => {
    if (!isLegacyDefaultCard(template.card)) return template;
    const recolored = recolorCard(template.card, template.tracks, palette);
    return { ...template, card: recolored.card, tracks: recolored.tracks };
  });
  return {
    ...project,
    ...(project.cardBuilder ? { cardBuilder } : {}),
    ...(project.cardTemplates ? { cardTemplates } : {}),
  };
}

/**
 * اعمالِ یک پوسته/لهجه روی کلِ پروژه. اگر accent داده نشود، همیشه پیش‌فرضِ
 * همان پوسته انتخاب می‌شود تا overrideِ لهجهٔ قبلی باقی نماند.
 */
export function applyProjectTheme(
  project: Project,
  theme: ThemeId = project.theme,
  accent?: string,
): Project {
  const nextAccent = accent ?? themeSpec(theme).accent;
  const palette = cardThemePalette(theme, nextAccent);
  return {
    ...project,
    theme,
    accent: nextAccent,
    scenes: project.scenes.map((scene) => recolorScene(scene, palette, nextAccent)),
    cardBuilder: project.cardBuilder
      ? recolorCardBuilder(project.cardBuilder, palette)
      : project.cardBuilder,
    cardTemplates: project.cardTemplates?.map((template) => {
      const recolored = recolorCard(template.card, template.tracks, palette);
      return { ...template, card: recolored.card, tracks: recolored.tracks };
    }),
    caption: recolorCaption(project.caption, palette),
  };
}
