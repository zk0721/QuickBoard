import type { Point, TextObject } from '../../../shared/types';
import type { PointerInfo, Tool, ToolContext, ToolInteraction, ToolRenderState } from '../engine/types';
import { hitTestObjects, measureObjectText, newObjectId } from '../objects/geometry';
import { drawText } from '../objects/renderer';

export class TextTool implements Tool {
  readonly id = 'text' as const;
  readonly icon = 'text';
  readonly labelKey = 'tool.text';

  createTextObject(ctx: ToolContext, world: Point, text: string, existingId?: string): TextObject {
    const fontSize = ctx.settings.fontSize;
    return {
      id: existingId ?? newObjectId(),
      type: 'text',
      text,
      fontSize,
      color: ctx.settings.textColor,
      opacity: ctx.settings.textOpacity / 100,
      createdAt: existingId ? undefined : Date.now(),
      bounds: measureObjectText(text, fontSize, world.x, world.y),
    };
  }

  onPointerDown(ctx: ToolContext, info: PointerInfo): ToolInteraction | null {
    const draft = this.createTextObject(ctx, info.world, '');
    // Do NOT open the editor on pointerdown: the browser's click default action
    // would move focus away and immediately blur/commit an empty text box.
    return { toolId: this.id, startedAt: Date.now(), origin: info.world, draft };
  }

  onPointerMove(_ctx: ToolContext, _info: PointerInfo, _interaction: ToolInteraction | null): void {
    // Text placement is click-to-edit; dragging does nothing.
  }

  onPointerUp(ctx: ToolContext, info: PointerInfo, interaction: ToolInteraction | null): void {
    if (interaction?.draft?.type !== 'text') return;
    ctx.emitEffect({
      type: 'editText',
      object: interaction.draft,
      screenPoint: info.screen,
      world: interaction.origin ?? info.world,
    });
  }

  render(ctx2d: CanvasRenderingContext2D, state: ToolRenderState): void {
    const draft = state.interaction?.draft;
    if (draft?.type === 'text' && draft.text) drawText(ctx2d, draft, draft.opacity);
  }

  serialize(_interaction: ToolInteraction | null): TextObject | null {
    return null;
  }

  hitTest(state: ToolContext, point: Point): string | null {
    return hitTestObjects(
      state.objects.filter((obj) => obj.type === 'text'),
      point,
      4 / state.viewport.get().scale,
    );
  }
}
