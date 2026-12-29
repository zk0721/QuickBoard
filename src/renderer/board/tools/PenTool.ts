import type { Point, StrokeObject } from '../../../shared/types';
import type { PointerInfo, Tool, ToolContext as EngineToolContext, ToolInteraction, ToolRenderState } from '../engine/types';
import {
  emptyBounds,
  expandRect,
  hitTestObjects,
  newObjectId,
  unionPoint,
} from '../objects/geometry';
import { drawStroke, type StrokeStyle } from '../objects/renderer';

/** Half-extent of the configured nib, used for bounds and hit tolerance. */
export function penNibExtent(ctx: EngineToolContext): number {
  const s = ctx.settings;
  if (s.penTip === 'rect') return Math.max(s.penRectWidth, s.penRectHeight) / 2;
  return s.penTip === 'circle' ? Math.max(0.5, s.penRadius) : Math.max(0.5, s.penWidth / 2);
}

export function penStrokeStyle(stroke: StrokeObject): StrokeStyle {
  return {
    opacity: stroke.opacity,
    tip: stroke.tip,
    tipRadius: stroke.tipRadius,
    tipRectWidth: stroke.tipRectWidth,
    tipRectHeight: stroke.tipRectHeight,
  };
}

export class PenTool implements Tool {
  readonly id = 'pen' as const;
  readonly icon = 'pen';
  readonly labelKey = 'tool.pen';

  onPointerDown(ctx: EngineToolContext, info: PointerInfo): ToolInteraction | null {
    const s = ctx.settings;
    const half = penNibExtent(ctx);
    const draft: StrokeObject = {
      id: newObjectId(),
      type: 'stroke',
      points: [{ ...info.world }],
      bounds: expandRect(emptyBounds(info.world.x, info.world.y), half),
      width: Math.max(1, s.penWidth),
      color: s.penColor,
      opacity: s.penOpacity / 100,
      createdAt: Date.now(),
      tip: s.penTip,
      tipRadius: s.penTip === 'circle' ? s.penRadius : undefined,
      tipRectWidth: s.penTip === 'rect' ? s.penRectWidth : undefined,
      tipRectHeight: s.penTip === 'rect' ? s.penRectHeight : undefined,
    };
    return { toolId: this.id, startedAt: Date.now(), origin: info.world, draft };
  }

  onPointerMove(_ctx: EngineToolContext, info: PointerInfo, interaction: ToolInteraction | null): void {
    if (!interaction?.draft || interaction.draft.type !== 'stroke') return;
    const stroke = interaction.draft as StrokeObject;
    stroke.points.push({ ...info.world });
    let bounds = emptyBounds(stroke.points[0].x, stroke.points[0].y);
    for (const p of stroke.points) bounds = unionPoint(bounds, p);
    const half = stroke.tip === 'rect'
      ? Math.max(stroke.tipRectWidth ?? 1, stroke.tipRectHeight ?? 1) / 2
      : stroke.tip === 'circle'
        ? (stroke.tipRadius ?? 1)
        : stroke.width / 2;
    interaction.draft = { ...stroke, bounds: expandRect(bounds, half) };
  }

  onPointerUp(_ctx: EngineToolContext, _info: PointerInfo, _interaction: ToolInteraction | null): void {
    // Serialization is performed by the engine.
  }

  render(ctx2d: CanvasRenderingContext2D, state: ToolRenderState): void {
    const draft = state.interaction?.draft;
    if (draft?.type === 'stroke') {
      drawStroke(ctx2d, draft.points, draft.color, draft.width, penStrokeStyle(draft));
    }
  }

  serialize(interaction: ToolInteraction | null): StrokeObject | null {
    if (interaction?.draft?.type !== 'stroke') return null;
    return interaction.draft;
  }

  hitTest(state: EngineToolContext, point: Point): string | null {
    return hitTestObjects(
      state.objects.filter((obj) => obj.type === 'stroke'),
      point,
      penNibExtent(state) + 6 / state.viewport.get().scale,
    );
  }
}

