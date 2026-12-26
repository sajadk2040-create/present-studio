import { useEffect, useRef } from 'react';
import type { CardBlock, MediaItem } from '../types';
import { cardThemePalette, defaultCard } from '../lib/cardMotion';
import { renderCardFrame } from '../lib/cardRenderer';

const EMPTY_MEDIA: readonly MediaItem[] = [];

/**
 * Render a real block through the production card renderer, not a generic
 * icon.  The picker therefore shows the same colors, typography and data that
 * will be inserted into the canvas.
 */
export function CardBlockPreview({
  block,
  theme,
  accent,
  media = EMPTY_MEDIA,
}: {
  block: CardBlock;
  theme?: string;
  accent?: string;
  media?: readonly MediaItem[];
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const width = 320;
    const height = 180;
    canvas.width = width;
    canvas.height = height;
    ctx.clearRect(0, 0, width, height);

    const palette = cardThemePalette(theme, accent);
    const card = defaultCard('wide', 'block preview', palette);
    // A thumbnail is a close-up of the block, not a miniature of a whole card.
    card.open.frame = { ...card.open.frame, x: 0, y: 0, width: 1, height: 1 };
    card.closed.frame = { ...card.closed.frame, x: 0, y: 0, width: 1, height: 1 };
    card.open.color = palette.surface;
    card.closed.color = palette.closedSurface;
    card.blocks = [{
      ...block,
      id: 'preview-block',
      rect: { x: 0.1, y: 0.14, width: 0.8, height: 0.72 },
    }];
    renderCardFrame(ctx, card, [], media, 0, { width, height }, {
      background: false,
      theme,
      accent,
      baseState: 'open',
    });
  }, [block, theme, accent, media]);

  return <canvas ref={canvasRef} className="card-block-preview-canvas" aria-hidden="true" />;
}
