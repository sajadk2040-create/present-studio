/**
 * Shared text layout for Card Builder and Scene Director.
 *
 * Unlike the older phrase-based highlighter, every fragment keeps offsets into
 * the original string. The layout module has no Canvas dependency: callers
 * supply measureText, which makes preview, scrubbing and export use exactly
 * the same line breaks and range rectangles.
 */
import type { CardSceneTextRange } from '../types';

export type TextDirection = 'rtl' | 'ltr';

export interface CardTextLayoutOptions {
  text: string;
  width: number;
  height: number;
  fontSize: number;
  weight?: number;
  direction?: TextDirection;
  lineHeight?: number;
  maxLines?: number;
  singleLine?: boolean;
  ellipsis?: boolean;
  measure: (value: string) => number;
}

export interface CardTextFragment {
  text: string;
  /** Offsets in the original, unedited block text. */
  start: number;
  end: number;
  line: number;
  /** Pixel rectangle relative to the block's top-left corner. */
  x: number;
  y: number;
  width: number;
  height: number;
  direction: TextDirection;
}

export interface CardTextLine {
  text: string;
  start: number;
  end: number;
  y: number;
  height: number;
  width: number;
  direction: TextDirection;
  fragments: CardTextFragment[];
}

export interface CardTextLayout {
  /** Available block width in pixels. */
  width: number;
  lines: CardTextLine[];
  fragments: CardTextFragment[];
  /** True when the source could not fit in the requested box. */
  overflow: boolean;
  lineHeight: number;
}

export interface CardRangeFragment extends CardTextFragment {
  rangeId: string;
}

function directionOf(value: string): TextDirection {
  return /[\u0590-\u08ff\uFB1D-\uFDFF\uFE70-\uFEFF]/.test(value) ? 'rtl' : 'ltr';
}

interface Token {
  text: string;
  start: number;
  end: number;
  newline: boolean;
}

function tokens(value: string): Token[] {
  const result: Token[] = [];
  const expression = /\r?\n|[^\S\r\n]+|[^\s]+/g;
  let match: RegExpExecArray | null;
  while ((match = expression.exec(value))) {
    result.push({
      text: match[0],
      start: match.index,
      end: match.index + match[0].length,
      newline: /\r?\n/.test(match[0]),
    });
  }
  return result;
}

function trimLineStart(value: string, start: number, end: number): number {
  let cursor = start;
  while (cursor < end && /[ \t]/.test(value[cursor])) cursor += 1;
  return cursor;
}

function trimLineEnd(value: string, start: number, end: number): number {
  let cursor = end;
  while (cursor > start && /[ \t]/.test(value[cursor - 1])) cursor -= 1;
  return cursor;
}

/**
 * Lay out words without discarding their source offsets. Whitespace is kept
 * in the line's source interval, so a range can cross a line break and still
 * produce one fragment per visual line.
 */
export function layoutCardText(options: CardTextLayoutOptions): CardTextLayout {
  const value = options.text ?? '';
  const direction = options.direction ?? directionOf(value);
  const fontSize = Math.max(1, options.fontSize);
  const lineHeight = Math.max(fontSize * 1.1, options.lineHeight ?? fontSize * 1.45);
  const width = Math.max(1, options.width);
  const height = Math.max(0, options.height);
  const maxLines = Math.max(1, options.maxLines ?? (options.singleLine ? 1 : Math.floor(height / lineHeight) || 1));
  const measure = options.measure;
  const sourceTokens = tokens(value);
  const rawLines: Array<{ start: number; end: number; text: string }> = [];
  let lineStart = 0;
  let lineEnd = 0;
  let lineText = '';
  let overflow = false;

  const pushLine = (end: number): void => {
    const start = trimLineStart(value, lineStart, end);
    const cleanEnd = trimLineEnd(value, start, end);
    if (cleanEnd >= start && value.slice(start, cleanEnd).trim()) {
      rawLines.push({ start, end: cleanEnd, text: value.slice(start, cleanEnd) });
    }
    lineStart = end;
  };

  for (const token of sourceTokens) {
    if (token.newline) {
      pushLine(token.start);
      lineStart = token.end;
      lineEnd = token.end;
      lineText = '';
      continue;
    }
    if (token.text.trim() === '') {
      if (lineText) {
        lineEnd = token.end;
        lineText += token.text;
      }
      continue;
    }
    const candidateStart = lineText ? lineStart : token.start;
    const candidateEnd = token.end;
    const candidate = value.slice(candidateStart, candidateEnd);
    if (lineText && measure(candidate) > width) {
      pushLine(lineEnd);
      lineStart = token.start;
      lineEnd = token.end;
      lineText = token.text;
    } else {
      if (!lineText) lineStart = token.start;
      lineEnd = token.end;
      lineText = value.slice(lineStart, lineEnd);
    }
  }
  if (lineText || lineEnd > lineStart) pushLine(lineEnd);
  if (!rawLines.length && value.trim()) {
    rawLines.push({ start: 0, end: value.length, text: value.trim() });
    overflow = true;
  }

  const visible = rawLines.slice(0, maxLines);
  if (rawLines.length > maxLines) overflow = true;
  const lines: CardTextLine[] = visible.map((line, lineIndex) => {
    const y = lineIndex * lineHeight;
    const lineDirection = direction === 'rtl' ? 'rtl' : directionOf(line.text);
    const measuredWidth = measure(line.text);
    const whole: CardTextFragment = {
      text: line.text,
      start: line.start,
      end: line.end,
      line: lineIndex,
      x: lineDirection === 'rtl' ? width - measuredWidth : 0,
      y,
      width: measuredWidth,
      height: lineHeight,
      direction: lineDirection,
    };
    return {
      text: line.text,
      start: line.start,
      end: line.end,
      y,
      height: lineHeight,
      width: measuredWidth,
      direction: lineDirection,
      fragments: [whole],
    };
  });

  if (options.ellipsis && overflow && lines.length) {
    const last = lines[lines.length - 1];
    let end = last.end;
    while (end > last.start && measure(`${value.slice(last.start, end)}…`) > width) end -= 1;
    last.text = `${value.slice(last.start, end)}…`;
    last.end = end;
    last.width = measure(last.text);
    const whole = last.fragments[0];
    whole.text = last.text;
    whole.end = last.end;
    whole.width = last.width;
    whole.x = last.direction === 'rtl' ? width - last.width : 0;
  }
  return { width, lines, fragments: lines.flatMap((line) => line.fragments), overflow, lineHeight };
}

/**
 * Return stable range intersections using an already-computed layout.
 * `measure` must be the same callback used for layoutCardText.
 */
export function rangeFragments(
  layout: CardTextLayout,
  source: string,
  ranges: readonly CardSceneTextRange[],
  measure: (value: string) => number,
): CardRangeFragment[] {
  const result: CardRangeFragment[] = [];
  for (const range of ranges) {
    const start = Math.max(0, Math.min(source.length, Math.round(range.start)));
    const end = Math.max(start, Math.min(source.length, Math.round(range.end)));
    if (end <= start) continue;
    for (const line of layout.lines) {
      const from = Math.max(start, line.start);
      const to = Math.min(end, line.end);
      if (to <= from) continue;
      const before = source.slice(line.start, from);
      const selected = source.slice(from, to);
      const selectedWidth = Math.max(0, measure(selected));
      const beforeWidth = Math.max(0, measure(before));
      const x = line.direction === 'rtl' ? layout.width - beforeWidth - selectedWidth : beforeWidth;
      result.push({
        text: selected,
        start: from,
        end: to,
        line: Math.round(line.y / Math.max(0.0001, layout.lineHeight)),
        x,
        y: line.y,
        width: selectedWidth,
        height: line.height,
        direction: line.direction,
        rangeId: range.id,
      });
    }
  }
  return result;
}

/** Remap ranges after an inline text edit using anchors or common affixes. */
export function remapTextRanges(
  ranges: readonly CardSceneTextRange[],
  oldText: string,
  newText: string,
): CardSceneTextRange[] {
  let prefix = 0;
  while (prefix < oldText.length && prefix < newText.length && oldText[prefix] === newText[prefix]) prefix += 1;
  let suffix = 0;
  while (
    suffix < oldText.length - prefix &&
    suffix < newText.length - prefix &&
    oldText[oldText.length - 1 - suffix] === newText[newText.length - 1 - suffix]
  ) suffix += 1;
  return ranges.map((range) => {
    const anchor = range.anchor ? newText.indexOf(range.anchor) : -1;
    if (anchor >= 0) {
      const length = Math.max(0, range.end - range.start);
      return { ...range, start: anchor, end: Math.min(newText.length, anchor + length) };
    }
    const oldLength = oldText.length;
    const delta = newText.length - oldLength;
    const start = range.start <= prefix ? range.start : range.end >= oldLength - suffix ? range.end + delta : prefix;
    const end = range.end <= prefix ? range.end : range.end >= oldLength - suffix ? range.end + delta : prefix;
    return {
      ...range,
      start: Math.max(0, Math.min(newText.length, start)),
      end: Math.max(0, Math.min(newText.length, end)),
    };
  });
}
