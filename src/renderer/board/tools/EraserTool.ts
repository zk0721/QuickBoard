import type { BoardObject, Rect } from '../../../shared/types';
import type { PointerInfo, Tool, ToolContext, ToolInteraction, ToolRenderState } from '../engine/types';
import { eraseRegionFromObject, hitTestObjects, normalizeRect } from '../objects/geometry';

/**
 * Supports both eraser modes:
 * - "object": removes whole objects under the cursor (default).
 * - "pixel": subtracts erased rectangles from objects' render masks.
 */
export class EraserTool implements Tool {
  readonly id = 'eraser' as const;
  readonly icon = 'eraser';
  readonly labelKey = 'tool.eraser';

  onPointerDown(ctx: ToolContext, info: PointerInfo): ToolInteraction | null {
    const interaction: ToolInteraction = {
      toolId: this.id,
      startedAt: Date.now(),
      origin: info.world,
      current: info.world,
      meta: { erasedCount: 0 },
    };
    this.applyErase(ctx, info, interaction);
    return interaction;
  }

  onPointerMove(ctx: ToolContext, info: PointerInfo, interaction: ToolInteraction | null): void {
    if (!interaction) return;
    interaction.current = info.world;
    this.applyErase(ctx, info, interaction);
  }

  onPointerUp(_ctx: ToolContext, _info: PointerInfo, _interaction: ToolInteraction | null): void {
    // no-op
  }

  private applyErase(ctx: ToolContext, info: PointerInfo, interaction: ToolInteraction): void {
    const tolerance = 6 / ctx.viewport.get().scale;
    if (ctx.settings.eraserMode === 'object') {
      const hitId = hitTestObjects(ctx.objects, info.world, tolerance);
      if (hitId) {
        ctx.emitEffect({ type: 'deleteObjects', ids: [hitId] });
        interaction.meta = { erasedCount: (Number(interaction.meta?.erasedCount ?? 0)) + 1 };
      }
      return;
    }

    // Pixel mode: erase a small square around the pointer from every intersected object.
    const radius = Math.max(tolerance, (ctx.settings.penWidth + 4) / 2);
    const erasedRect: Rect = normalizeRect(
      info.world.x - radius,
      info.world.y - radius,
      info.world.x + radius,
      info.world.y + radius,
    );
    for (const obj of [...ctx.objects]) {
      const updated = eraseRegionFromObject(obj, erasedRect);
      if (updated === null) {
        ctx.emitEffect({ type: 'deleteObjects', ids: [obj.id] });
      } else if (updated !== obj) {
        ctx.emitEffect({ type: 'updateObject', object: updated as BoardObject });
      }
    }
  }

  render(ctx2d: CanvasRenderingContext2D, state: ToolRenderState): void {
    const { interaction, context } = state;
    if (!interaction?.origin) return;
    const radius = Math.max(6 / context.viewport.get().scale, (context.settings.penWidth + 4) / 2);
    ctx2d.save();
    ctx2d.strokeStyle = '#64748b';
    ctx2d.lineWidth = 1 / context.viewport.get().scale;
    if (context.settings.eraserMode === 'pixel') {
      ctx2d.strokeRect(
        (interaction.current?.x ?? interaction.origin.x) - radius,
        (interaction.current?.y ?? interaction.origin.y) - radius,
        radius * 2,
        radius * 2,
      );
    }
    ctx2d.restore();
  }

  serialize(_interaction: ToolInteraction | null): BoardObject | BoardObject[] | null {
    return null;
  }

  hitTest(_state: ToolContext, _point: { x: number; y: number }): string | null {
    return null;
  }
}
