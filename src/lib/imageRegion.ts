/** Source-image-relative regions with the same cover-crop math as the renderer. */
import type { CardRect } from '../types';
import { regionToFrame, type RegionRect } from './region';

export interface CoverCrop {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
}

export function coverCrop(
  sourceWidth: number,
  sourceHeight: number,
  frameWidth: number,
  frameHeight: number,
): CoverCrop {
  const sw = Math.max(1, sourceWidth);
  const sh = Math.max(1, sourceHeight);
  const scale = Math.max(frameWidth / sw, frameHeight / sh);
  const cropWidth = frameWidth / scale;
  const cropHeight = frameHeight / scale;
  return {
    sx: (sw - cropWidth) / 2,
    sy: (sh - cropHeight) / 2,
    sw: cropWidth,
    sh: cropHeight,
  };
}

/**
 * Map a normalized source-image rectangle to a block-local pixel rectangle.
 * The source crop is centered exactly like drawImageCover in cardRenderer.
 */
export function imageRegionRect(
  region: CardRect,
  image: { width: number; height: number },
  frame: { width: number; height: number },
): CardRect {
  const source = coverCrop(image.width, image.height, frame.width, frame.height);
  const sourceRegion: RegionRect = {
    x: Math.max(0, Math.min(1, region.x)),
    y: Math.max(0, Math.min(1, region.y)),
    w: Math.max(0.001, Math.min(1 - Math.max(0, Math.min(1, region.x)), region.width)),
    h: Math.max(0.001, Math.min(1 - Math.max(0, Math.min(1, region.y)), region.height)),
  };
  const box = regionToFrame(
    sourceRegion,
    source,
    { x: 0, y: 0, w: frame.width, h: frame.height },
    image,
  );
  return { x: box.x, y: box.y, width: box.w, height: box.h };
}
