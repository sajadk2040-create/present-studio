/**
 * انتشارِ پوستهٔ پروژه روی همهٔ لایه‌هایی که رنگِ مستقل دارند.
 *
 * انتخاب پوسته فقط `theme`/`accent` را عوض نمی‌کند: overrideهای رنگِ صحنه،
 * کارت‌ها، قالب‌های کارت و پالتِ زیرنویس هم با همان پالت به‌روز می‌شوند.
 * این تابع pure است و فقط رنگ‌ها را می‌سازد؛ متن، هندسه، رسانه، ترک‌ها و
 * keyframeهای غیررنگی دست‌نخورده می‌مانند.
 */
import type { FxLayer, PartStyle, Project, Scene, ThemeId } from '../types';
import {
  cardThemePalette,
  recolorCard,
  recolorCardBuilder,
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
