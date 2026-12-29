import type { BoardObject, Point } from '../../../shared/types';
import type { PointerInfo, Tool, ToolContext, ToolInteraction, ToolRenderState } from '../engine/types';
import { emptyBounds, normalizeRect } from '../objects/geometry';

/** Region capture tool: drag on the frozen desktop screenshot to save a crop to the library. */
export class ScreenshotTool implements Tool {
  readonly id = 'screenshot' as const;
  readonly icon = 'screenshot';
  readonly labelKey = 'tool.screenshot';

  onPointerDown(_ctx: ToolContext, info: PointerInfo): ToolInteraction | null {
    return {
      toolId: this.id,
      startedAt: Date.now(),
      origin: info.screen,
      current: info.screen,
      selectionRect: emptyBounds(info.screen.x, info.screen.y),
    };
  }

  onPointerMove(_ctx: ToolContext, info: PointerInfo, interaction: ToolInteraction | null): void {
    if (!interaction?.origin) return;
    interaction.current = info.screen;
    interaction.selectionRect = normalizeRect(
      interaction.origin.x,
      interaction.origin.y,
      info.screen.x,
      info.screen.y,
    );
  }

  onPointerUp(ctx: ToolContext, _info: PointerInfo, interaction: ToolInteraction | null): void {
    const crop = interaction?.selectionRect;
    if (crop && crop.width > 8 && crop.height > 8 && ctx.capture) {
      ctx.emitEffect({ type: 'saveCapture', crop, name: 'Capture' });
    } else {
      ctx.emitEffect({ type: 'exitCapture' });
    }
  }

  render(ctx2d: CanvasRenderingContext2D, state: ToolRenderState): void {
    const rect = state.interaction?.selectionRect;
    if (!rect || rect.width <= 0 || rect.height <= 0) return;
    const vp = state.context.viewport;
    const topLeft = vp.screenToWorld({ x: rect.x, y: rect.y });
    const bottomRight = vp.screenToWorld({ x: rect.x + rect.width, y: rect.y + rect.height });
    const scale = vp.get().scale;
    ctx2d.save();
    ctx2d.fillStyle = 'rgba(59, 130, 246, 0.12)';
    ctx2d.fillRect(topLeft.x, topLeft.y, bottomRight.x - topLeft.x, bottomRight.y - topLeft.y);
    ctx2d.strokeStyle = '#3b82f6';
    ctx2d.lineWidth = 1.5 / scale;
    ctx2d.setLineDash([6 / scale, 4 / scale]);
    ctx2d.strokeRect(topLeft.x, topLeft.y, bottomRight.x - topLeft.x, bottomRight.y - topLeft.y);
    ctx2d.restore();
  }

  serialize(_interaction: ToolInteraction | null): BoardObject | BoardObject[] | null {
    return null;
  }

  hitTest(_state: ToolContext, _point: Point): string | null {
    return null;
  }
}
