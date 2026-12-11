/**
 * چیدمان چارت سازمانی / فلوچارت (از ۱٫۸۱٫۰).
 *
 * خانه‌ها یک درخت می‌سازند (`parentId`) و دو حالت جایگاه دارند:
 * - خودکار: هر نسل یک ردیف (عمودی) یا یک ستون (افقی) می‌شود و خانه‌های هر
 *   ردیف مساوی پخش می‌شوند.
 * - دستی: مختصات نرمال‌شده (۰ تا ۱) هر خانه استفاده می‌شود؛ همان چیزی که با
 *   کشیدن و تغییر اندازه با موس ساخته می‌شود.
 *
 * این فایل خالص است تا هم رندرر و هم ویرایشگر پنل از یک منبع بخوانند و
 * مختصات موس دقیقاً همان چیزی باشد که در خروجی دیده می‌شود.
 */
import type { OrgNode, OrgSceneData } from '../types';

export const ORG_LIMITS = { nodes: 14, minBox: 0.08, minHeight: 0.1 };

export interface OrgRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface OrgBox extends OrgRect {
  node: OrgNode;
  depth: number;
  order: number;
}

export function orgNodeId(seed = 0): string {
  return `org-${Date.now().toString(36)}-${seed}-${Math.floor(Math.random() * 1000)}`;
}

export function makeOrgNode(
  title: string,
  parentId: string | null = null,
  extra: Partial<OrgNode> = {},
): OrgNode {
  return {
    id: orgNodeId(),
    title,
    detail: '',
    mediaId: null,
    parentId,
    x: null,
    y: null,
    w: null,
    h: null,
    ...extra,
  };
}

const clamp = (value: number, min = 0, max = 1) => Math.min(max, Math.max(min, value));

/** نرمال‌سازی داده‌ی ذخیره‌شده؛ هر داده‌ی خراب به یک چارت سالم تبدیل می‌شود */
export function normalizeOrg(input: unknown): OrgSceneData {
  const raw = (input ?? {}) as Partial<OrgSceneData>;
  const rawNodes = Array.isArray(raw.nodes) ? raw.nodes : [];
  const seen = new Set<string>();
  const nodes: OrgNode[] = [];
  rawNodes.slice(0, ORG_LIMITS.nodes).forEach((entry, index) => {
    const node = (entry ?? {}) as Partial<OrgNode>;
    const id = String(node.id ?? `org-${index}`) || `org-${index}`;
    if (seen.has(id)) return;
    seen.add(id);
    nodes.push({
      id,
      title: String(node.title ?? '').slice(0, 80),
      detail: String(node.detail ?? '').slice(0, 160),
      mediaId: node.mediaId ? String(node.mediaId) : null,
      parentId: node.parentId ? String(node.parentId) : null,
      x: Number.isFinite(Number(node.x)) ? clamp(Number(node.x)) : null,
      y: Number.isFinite(Number(node.y)) ? clamp(Number(node.y)) : null,
      w: Number.isFinite(Number(node.w)) ? clamp(Number(node.w), ORG_LIMITS.minBox, 1) : null,
      h: Number.isFinite(Number(node.h)) ? clamp(Number(node.h), ORG_LIMITS.minHeight, 1) : null,
    });
  });
  // والد باید وجود داشته باشد و حلقه نباید بسازد
  const byId = new Map(nodes.map((node) => [node.id, node]));
  nodes.forEach((node) => {
    if (node.parentId && !byId.has(node.parentId)) node.parentId = null;
  });
  const hasLoop = (node: OrgNode): boolean => {
    let cursor = node.parentId ? byId.get(node.parentId) : null;
    let guard = 0;
    while (cursor && guard < nodes.length + 2) {
      if (cursor.id === node.id) return true;
      cursor = cursor.parentId ? byId.get(cursor.parentId) ?? null : null;
      guard += 1;
    }
    return false;
  };
  nodes.forEach((node) => {
    if (node.parentId && hasLoop(node)) node.parentId = null;
  });
  return {
    nodes,
    direction: raw.direction === 'horizontal' ? 'horizontal' : 'vertical',
    links: raw.links !== false,
    beat: Number.isFinite(Number(raw.beat)) ? Math.min(4, Math.max(0.5, Number(raw.beat))) : 1.1,
    boxW: Number.isFinite(Number(raw.boxW)) ? clamp(Number(raw.boxW), 0.12, 0.5) : 0.22,
    boxH: Number.isFinite(Number(raw.boxH)) ? clamp(Number(raw.boxH), 0.16, 0.6) : 0.26,
    manual: raw.manual === true,
    exit: raw.exit === true,
  };
}

/** عمق هر خانه از ریشه (۰ برای ریشه) */
export function orgDepths(nodes: OrgNode[]): Map<string, number> {
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const depth = new Map<string, number>();
  const resolve = (node: OrgNode, guard = 0): number => {
    const cached = depth.get(node.id);
    if (cached !== undefined) return cached;
    const parent = node.parentId ? byId.get(node.parentId) : null;
    const value = !parent || guard > nodes.length ? 0 : resolve(parent, guard + 1) + 1;
    depth.set(node.id, value);
    return value;
  };
  nodes.forEach((node) => resolve(node));
  return depth;
}

/**
 * مستطیل‌های چارت در فضای نرمال (۰..۱).
 * در حالت خودکار هر ردیف ارتفاع یکسانی دارد و خانه‌های همان ردیف با فاصله‌ی
 * مساوی پخش می‌شوند؛ ترتیب راست‌به‌چپ است.
 */
export function orgBoxes(data: OrgSceneData, nodes?: OrgNode[]): OrgBox[] {
  const list = nodes ?? data.nodes;
  const depth = orgDepths(list);
  const levels = new Map<number, OrgNode[]>();
  list.forEach((node) => {
    const d = depth.get(node.id) ?? 0;
    const bucket = levels.get(d) ?? [];
    bucket.push(node);
    levels.set(d, bucket);
  });
  const maxDepth = Math.max(0, ...Array.from(levels.keys()));
  const gapX = 0.02;
  const gapY = 0.05;

  return list.map((node, order) => {
    const d = depth.get(node.id) ?? 0;
    const manualRect =
      data.manual && node.x !== null && node.x !== undefined && node.y !== null && node.y !== undefined
        ? {
            x: clamp(Number(node.x)),
            y: clamp(Number(node.y)),
            w: node.w === null || node.w === undefined ? data.boxW : clamp(Number(node.w), ORG_LIMITS.minBox, 1),
            h: node.h === null || node.h === undefined ? data.boxH : clamp(Number(node.h), ORG_LIMITS.minHeight, 1),
          }
        : null;
    if (manualRect) {
      return { ...manualRect, node, depth: d, order };
    }

    const siblings = levels.get(d) ?? [node];
    const count = Math.max(1, siblings.length);
    const index = Math.max(0, siblings.findIndex((entry) => entry.id === node.id));
    if (data.direction === 'horizontal') {
      // افقی: هر نسل یک ستون؛ خانه‌ها از بالا به پایین پخش می‌شوند
      const cols = maxDepth + 1;
      const cellW = (1 - gapX * (cols - 1)) / cols;
      const cellH = (1 - gapY * (count - 1)) / count;
      const w = Math.min(data.boxW, cellW);
      const h = Math.min(data.boxH, cellH);
      const columnX = 1 - cellW - d * (cellW + gapX);
      return {
        x: columnX + (cellW - w) / 2,
        y: gapY * 0 + index * (cellH + gapY) + (cellH - h) / 2,
        w,
        h,
        node,
        depth: d,
        order,
      };
    }
    // عمودی: هر نسل یک ردیف؛ خانه‌ها از راست به چپ پخش می‌شوند
    const rows = maxDepth + 1;
    const cellH = (1 - gapY * (rows - 1)) / rows;
    const cellW = (1 - gapX * (count - 1)) / count;
    const w = Math.min(data.boxW, cellW);
    const h = Math.min(data.boxH, cellH);
    const rowY = d * (cellH + gapY);
    return {
      x: 1 - (index + 1) * cellW - index * gapX + (cellW - w) / 2,
      y: rowY + (cellH - h) / 2,
      w,
      h,
      node,
      depth: d,
      order,
    };
  });
}

/** تبدیل مستطیل نرمال به پیکسل صحنه */
export function scaleRect(rect: OrgRect, area: OrgRect): OrgRect {
  return {
    x: area.x + rect.x * area.w,
    y: area.y + rect.y * area.h,
    w: rect.w * area.w,
    h: rect.h * area.h,
  };
}
