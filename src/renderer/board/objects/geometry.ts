import type { BoardObject, Point, Rect, ShapeObject, TextObject } from '../../../shared/types';

export function measureObjectText(text: string, fontSize: number, x: number, y: number): Rect {
  const lines = text.split('\n');
  const lineHeight = fontSize * 1.35;
  let maxWidth = fontSize;
  for (const line of lines) maxWidth = Math.max(maxWidth, line.length * fontSize * 0.62);
  return { x, y, width: Math.ceil(maxWidth) + 4, height: Math.ceil(Math.max(1, lines.length) * lineHeight) + 4 };
}

export function updateTextBounds(obj: TextObject): TextObject {
  return { ...obj, bounds: measureObjectText(obj.text, obj.fontSize, obj.bounds.x, obj.bounds.y) };
}

let idCounter = 0;
export function newObjectId(): string {
  idCounter += 1;
  return `obj-${Date.now().toString(36)}-${idCounter.toString(36)}`;
}

export function emptyBounds(x: number, y: number): Rect {
  return { x, y, width: 0, height: 0 };
}

export function normalizeRect(x1: number, y1: number, x2: number, y2: number): Rect {
  return {
    x: Math.min(x1, x2),
    y: Math.min(y1, y2),
    width: Math.abs(x2 - x1),
    height: Math.abs(y2 - y1),
  };
}

export function unionPoint(bounds: Rect, point: Point): Rect {
  const x1 = Math.min(bounds.x, point.x);
  const y1 = Math.min(bounds.y, point.y);
  const x2 = Math.max(bounds.x + bounds.width, point.x);
  const y2 = Math.max(bounds.y + bounds.height, point.y);
  return { x: x1, y: y1, width: x2 - x1, height: y2 - y1 };
}

export function expandRect(bounds: Rect, padding: number): Rect {
  return {
    x: bounds.x - padding,
    y: bounds.y - padding,
    width: bounds.width + padding * 2,
    height: bounds.height + padding * 2,
  };
}

export function computeObjectsBounds(objects: BoardObject[]): Rect | null {
  if (objects.length === 0) return null;
  const cornersOf = (b: Rect) => [b.x, b.x + b.width];
  const rowsOf = (b: Rect) => [b.y, b.y + b.height];
  let x1 = Math.min(...cornersOf(objects[0].bounds));
  let x2 = Math.max(...cornersOf(objects[0].bounds));
  let y1 = Math.min(...rowsOf(objects[0].bounds));
  let y2 = Math.max(...rowsOf(objects[0].bounds));
  for (const obj of objects.slice(1)) {
    x1 = Math.min(x1, ...cornersOf(obj.bounds));
    x2 = Math.max(x2, ...cornersOf(obj.bounds));
    y1 = Math.min(y1, ...rowsOf(obj.bounds));
    y2 = Math.max(y2, ...rowsOf(obj.bounds));
  }
  return { x: x1, y: y1, width: x2 - x1, height: y2 - y1 };
}

export function translateObject(obj: BoardObject, dx: number, dy: number): BoardObject {
  const bounds: Rect = { ...obj.bounds, x: obj.bounds.x + dx, y: obj.bounds.y + dy };
  switch (obj.type) {
    case 'stroke':
      return {
        ...obj,
        bounds,
        points: obj.points.map((p) => ({ x: p.x + dx, y: p.y + dy })),
        erasedRegions: shiftRegions(obj.erasedRegions, dx, dy),
      };
    case 'shape':
      return { ...obj, bounds, erasedRegions: shiftRegions(obj.erasedRegions, dx, dy) };
    case 'text':
      return { ...obj, bounds, erasedRegions: shiftRegions(obj.erasedRegions, dx, dy) };
    case 'image':
      return { ...obj, bounds, erasedRegions: shiftRegions(obj.erasedRegions, dx, dy) };
  }
}

function shiftRegions(regions: Rect[] | undefined, dx: number, dy: number): Rect[] | undefined {
  return regions?.map((r) => ({ ...r, x: r.x + dx, y: r.y + dy }));
}

/** Scale an object from its old bounds to new bounds (used by selection handles). */
export function scaleObject(obj: BoardObject, from: Rect, to: Rect): BoardObject {
  const sx = from.width > 0 ? to.width / from.width : 1;
  const sy = from.height > 0 ? to.height / from.height : 1;
  const mapX = (x: number) => to.x + (x - from.x) * sx;
  const mapY = (y: number) => to.y + (y - from.y) * sy;
  const bounds = normalizeRect(to.x, to.y, to.x + from.width * sx, to.y + from.height * sy);

  switch (obj.type) {
    case 'stroke':
      return {
        ...obj,
        bounds,
        width: Math.max(1, obj.width * Math.min(sx, sy)),
        points: obj.points.map((p) => ({ x: mapX(p.x), y: mapY(p.y) })),
      };
    case 'shape':
      return { ...obj, bounds, strokeWidth: Math.max(1, obj.strokeWidth * Math.min(sx, sy)) };
    case 'text':
      return {
        ...obj,
        bounds,
        fontSize: Math.max(8, Math.round(obj.fontSize * Math.min(sx, sy))),
      };
    case 'image':
      return { ...obj, bounds };
  }
}

export function isPointInRect(point: Point, rect: Rect, tolerance = 0): boolean {
  return (
    point.x >= rect.x - tolerance &&
    point.x <= rect.x + rect.width + tolerance &&
    point.y >= rect.y - tolerance &&
    point.y <= rect.y + rect.height + tolerance
  );
}

function distanceToSegment(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lengthSq = dx * dx + dy * dy;
  if (lengthSq === 0) return Math.hypot(p.x - a.x, p.y - a.y);
  let t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / lengthSq;
  t = Math.min(1, Math.max(0, t));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

function hitShape(shape: ShapeObject, point: Point, tolerance: number): boolean {
  const { x, y, width, height } = shape.bounds;
  if (shape.shape === 'line' || shape.shape === 'arrow') {
    return distanceToSegment(point, { x, y }, { x: x + width, y: y + height }) <= tolerance + shape.strokeWidth / 2;
  }
  if (shape.shape === 'triangle') {
    const a = { x: x + width / 2, y };
    const b = { x: x + width, y: y + height };
    const c = { x, y: y + height };
    const edges: [Point, Point][] = [
      [a, b],
      [b, c],
      [c, a],
    ];
    const tol = tolerance + shape.strokeWidth / 2;
    if (shape.fillColor && pointInTriangle(point, a, b, c)) return true;
    return edges.some(([p, q]) => distanceToSegment(point, p, q) <= tol);
  }
  if (shape.shape === 'ellipse') {
    const rx = width / 2;
    const ry = height / 2;
    if (rx <= 0 || ry <= 0) return false;
    const cx = x + rx;
    const cy = y + ry;
    const norm = ((point.x - cx) / (rx + tolerance)) ** 2 + ((point.y - cy) / (ry + tolerance)) ** 2;
    if (shape.fillColor) return norm <= 1;
    const inner =
      ((point.x - cx) / Math.max(1, rx - tolerance - shape.strokeWidth)) ** 2 +
      ((point.y - cy) / Math.max(1, ry - tolerance - shape.strokeWidth)) ** 2;
    return norm <= 1 && inner >= 1;
  }
  // Rectangle
  if (shape.fillColor) return isPointInRect(point, shape.bounds, tolerance);
  const outerTol = tolerance + shape.strokeWidth / 2;
  const insideOuter = isPointInRect(point, expandRect(shape.bounds, outerTol));
  const insideInner = isPointInRect(point, {
    x: x + shape.strokeWidth + tolerance,
    y: y + shape.strokeWidth + tolerance,
    width: Math.max(0, width - 2 * (shape.strokeWidth + tolerance)),
    height: Math.max(0, height - 2 * (shape.strokeWidth + tolerance)),
  });
  return insideOuter && !insideInner;
}

function pointInTriangle(p: Point, a: Point, b: Point, c: Point): boolean {
  const sign = (p1: Point, p2: Point, p3: Point) =>
    (p1.x - p3.x) * (p2.y - p3.y) - (p2.x - p3.x) * (p1.y - p3.y);
  const d1 = sign(p, a, b);
  const d2 = sign(p, b, c);
  const d3 = sign(p, c, a);
  const hasNeg = d1 < 0 || d2 < 0 || d3 < 0;
  const hasPos = d1 > 0 || d2 > 0 || d3 > 0;
  return !(hasNeg && hasPos);
}

/** Hit test from top-most object down; tolerance is expressed in world units. */
export function hitTestObjects(objects: BoardObject[], point: Point, tolerance: number): string | null {
  for (let i = objects.length - 1; i >= 0; i -= 1) {
    const obj = objects[i];
    if (isErasedAt(obj, point, tolerance)) continue;
    switch (obj.type) {
      case 'stroke': {
        const tol = tolerance + obj.width / 2;
        for (let j = 1; j < obj.points.length; j += 1) {
          if (distanceToSegment(point, obj.points[j - 1], obj.points[j]) <= tol) return obj.id;
        }
        if (obj.points.length === 1 && Math.hypot(point.x - obj.points[0].x, point.y - obj.points[0].y) <= tol) {
          return obj.id;
        }
        break;
      }
      case 'shape':
        if (hitShape(obj, point, tolerance)) return obj.id;
        break;
      case 'text':
      case 'image':
        if (isPointInRect(point, obj.bounds, tolerance)) return obj.id;
        break;
    }
  }
  return null;
}

function isErasedAt(obj: BoardObject, point: Point, tolerance: number): boolean {
  return !!obj.erasedRegions?.some((r) => isPointInRect(point, expandRect(r, tolerance)));
}

/** Returns a new object with an erased rectangle added in world coordinates. */
export function eraseRegionFromObject(obj: BoardObject, worldRect: Rect): BoardObject | null {
  const overlap = intersectRect(worldRect, obj.bounds);
  if (!overlap || overlap.width <= 0 || overlap.height <= 0) return obj;
  const relative: Rect = {
    x: overlap.x - obj.bounds.x,
    y: overlap.y - obj.bounds.y,
    width: overlap.width,
    height: overlap.height,
  };
  const erasedRegions = [...(obj.erasedRegions ?? []), relative];
  // If the erased region covers the entire object, drop it.
  if (
    relative.x <= 0 &&
    relative.y <= 0 &&
    relative.width >= obj.bounds.width - 1 &&
    relative.height >= obj.bounds.height - 1
  ) {
    return null;
  }
  return { ...obj, erasedRegions };
}

function intersectRect(a: Rect, b: Rect): Rect | null {
  const x1 = Math.max(a.x, b.x);
  const y1 = Math.max(a.y, b.y);
  const x2 = Math.min(a.x + a.width, b.x + b.width);
  const y2 = Math.min(a.y + a.height, b.y + b.height);
  if (x2 <= x1 || y2 <= y1) return null;
  return { x: x1, y: y1, width: x2 - x1, height: y2 - y1 };
}
