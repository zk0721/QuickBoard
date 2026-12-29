import type { Point, Rect } from '../../../shared/types';
import { hitTestObjects, isPointInRect } from '../objects/geometry';
import type { Tool, ToolContext } from './types';

export type SelectionHandle = 'nw' | 'ne' | 'sw' | 'se';

/** First ask the active tool, then fall back to generic top-down object hit testing. */
export function hitTestWithTool(tool: Tool | undefined, ctx: ToolContext, point: Point): string | null {
  const fromTool = tool?.hitTest(ctx, point);
  if (fromTool) return fromTool;
  return hitTestObjects(ctx.objects, point, 6 / ctx.viewport.get().scale);
}

export function handleForScreenPoint(
  bounds: Rect,
  screenPoint: Point,
  viewport: { worldToScreen: (p: Point) => Point },
  radius = 8,
): SelectionHandle | null {
  const topLeft = viewport.worldToScreen({ x: bounds.x, y: bounds.y });
  const bottomRight = viewport.worldToScreen({
    x: bounds.x + bounds.width,
    y: bounds.y + bounds.height,
  });
  const corners: { name: SelectionHandle; point: Point }[] = [
    { name: 'nw', point: topLeft },
    { name: 'ne', point: { x: bottomRight.x, y: topLeft.y } },
    { name: 'sw', point: { x: topLeft.x, y: bottomRight.y } },
    { name: 'se', point: bottomRight },
  ];
  for (const corner of corners) {
    if (Math.hypot(screenPoint.x - corner.point.x, screenPoint.y - corner.point.y) <= radius) {
      return corner.name;
    }
  }
  return null;
}

export function isInsideSelection(
  bounds: Rect,
  worldPoint: Point,
  viewportScale: number,
): boolean {
  return isPointInRect(worldPoint, bounds, 6 / viewportScale);
}
