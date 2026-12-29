import type { BoardObject, ImageObject, Point } from '../../../shared/types';
import type { PointerInfo, Tool, ToolContext, ToolInteraction, ToolRenderState } from '../engine/types';
import { hitTestObjects, newObjectId } from '../objects/geometry';
import { drawImage } from '../objects/renderer';

export class ImageTool implements Tool {
  readonly id = 'image' as const;
  readonly icon = 'image';
  readonly labelKey = 'tool.image';

  /** Factory used by library drag-and-drop to create a placed image object. */
  createImageObject(
    _ctx: ToolContext,
    world: Point,
    options: { dataUrl: string; filePath?: string; libraryId: string | null; naturalWidth: number; naturalHeight: number; name?: string },
  ): ImageObject {
    const maxEdge = 420;
    const ratio = Math.min(1, maxEdge / Math.max(1, options.naturalWidth, options.naturalHeight));
    const width = Math.max(24, Math.round(options.naturalWidth * ratio));
    const height = Math.max(24, Math.round(options.naturalHeight * ratio));
    return {
      id: newObjectId(),
      type: 'image',
      libraryId: options.libraryId,
      filePath: options.filePath ?? '',
      dataUrl: options.dataUrl,
      bounds: { x: world.x - width / 2, y: world.y - height / 2, width, height },
    };
  }

  onPointerDown(_ctx: ToolContext, _info: PointerInfo): ToolInteraction | null {
    // Images are inserted by dragging from the library or via screenshot capture.
    return null;
  }

  onPointerMove(_ctx: ToolContext, _info: PointerInfo, _interaction: ToolInteraction | null): void {
    // no-op
  }

  onPointerUp(_ctx: ToolContext, _info: PointerInfo, _interaction: ToolInteraction | null): void {
    // no-op
  }

  render(ctx2d: CanvasRenderingContext2D, state: ToolRenderState): void {
    const draft = state.interaction?.draft;
    if (draft?.type === 'image') {
      drawImage(ctx2d, draft, state.context.imageCache);
    }
  }

  serialize(interaction: ToolInteraction | null): BoardObject | BoardObject[] | null {
    return interaction?.draft ?? null;
  }

  hitTest(state: ToolContext, point: Point): string | null {
    return hitTestObjects(
      state.objects.filter((obj) => obj.type === 'image'),
      point,
      4 / state.viewport.get().scale,
    );
  }
}
