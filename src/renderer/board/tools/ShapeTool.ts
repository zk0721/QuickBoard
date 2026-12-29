import type { Point, Rect, ShapeObject } from '../../../shared/types';
import type { PointerInfo, Tool, ToolContext, ToolInteraction, ToolRenderState } from '../engine/types';
import { emptyBounds, hitTestObjects, newObjectId, normalizeRect } from '../objects/geometry';
import { drawShape } from '../objects/renderer';

export type ShapeKind = ShapeObject['shape'];

/** Constrain a drag to a regular shape when Alt is held. */
function regularEnd(origin: Point, end: Point, shape: ShapeKind): Point {
  const dx = end.x - origin.x;
  const dy = end.y - origin.y;
  const signX = dx < 0 ? -1 : 1;
  const signY = dy < 0 ? -1 : 1;
  const side = Math.max(Math.abs(dx), Math.abs(dy));
  if (shape === 'triangle') {
    // Equilateral triangle inscribed in width = side, height = side * sqrt(3)/2.
    const s = Math.max(Math.abs(dx), (Math.abs(dy) * 2) / Math.sqrt(3));
    return { x: origin.x + signX * s, y: origin.y + signY * (s * Math.sqrt(3)) / 2 };
  }
  if (shape === 'line' || shape === 'arrow') {
    return { x: origin.x + signX * side, y: origin.y + signY * side };
  }
  // Square / circle: equal width and height.
  return { x: origin.x + signX * side, y: origin.y + signY * side };
}

export class ShapeTool implements Tool {
  readonly id: ShapeKind;
  readonly icon: ShapeKind;
  readonly labelKey: string;

  constructor(readonly shape: ShapeKind) {
    this.id = shape;
    this.icon = shape;
    this.labelKey = `tool.${shape}`;
  }

  private makeDraft(ctx: ToolContext, origin: Point): ShapeObject {
    return {
      id: newObjectId(),
      type: 'shape',
      shape: this.shape,
      bounds: emptyBounds(origin.x, origin.y),
      strokeWidth: ctx.settings.shapeWidth,
      strokeColor: ctx.settings.shapeColor,
      fillColor: ctx.settings.shapeFilled && this.shape !== 'line' && this.shape !== 'arrow'
        ? ctx.settings.shapeColor
        : null,
      opacity: ctx.settings.shapeOpacity / 100,
      createdAt: Date.now(),
    };
  }

  onPointerDown(ctx: ToolContext, info: PointerInfo): ToolInteraction | null {
    return {
      toolId: this.id,
      startedAt: Date.now(),
      origin: info.world,
      draft: this.makeDraft(ctx, info.world),
    };
  }

  onPointerMove(_ctx: ToolContext, info: PointerInfo, interaction: ToolInteraction | null): void {
    if (!interaction?.draft || interaction.draft.type !== 'shape' || !interaction.origin) return;
    const draft = interaction.draft as ShapeObject;
    const { origin } = interaction;
    const target = info.altKey ? regularEnd(origin, info.world, this.shape) : info.world;
    const directional = this.shape === 'line' || this.shape === 'arrow';
    const bounds: Rect = directional
      ? { x: origin.x, y: origin.y, width: target.x - origin.x, height: target.y - origin.y }
      : normalizeRect(origin.x, origin.y, target.x, target.y);
    interaction.draft = { ...draft, bounds };
  }

  onPointerUp(_ctx: ToolContext, _info: PointerInfo, _interaction: ToolInteraction | null): void {
    // no-op
  }

  render(ctx2d: CanvasRenderingContext2D, state: ToolRenderState): void {
    const draft = state.interaction?.draft;
    if (draft?.type === 'shape') drawShape(ctx2d, draft);
  }

  serialize(interaction: ToolInteraction | null): ShapeObject | null {
    if (interaction?.draft?.type !== 'shape') return null;
    const draft = interaction.draft as ShapeObject;
    if (Math.abs(draft.bounds.width) < 2 && Math.abs(draft.bounds.height) < 2) return null;
    return draft;
  }

  hitTest(state: ToolContext, point: Point): string | null {
    return hitTestObjects(
      state.objects.filter((obj) => obj.type === 'shape' && obj.shape === this.shape),
      point,
      6 / state.viewport.get().scale,
    );
  }
}
