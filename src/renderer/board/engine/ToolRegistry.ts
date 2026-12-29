import type { ToolId } from '../../../shared/types';
import type { Tool } from './types';

/** Registry of board tools. New tools only need to call register(). */
export class ToolRegistry {
  private readonly tools = new Map<ToolId, Tool>();

  register(tool: Tool): void {
    this.tools.set(tool.id, tool);
  }

  get(id: ToolId): Tool | undefined {
    return this.tools.get(id);
  }

  require(id: ToolId): Tool {
    const tool = this.tools.get(id);
    if (!tool) throw new Error(`Tool not registered: ${id}`);
    return tool;
  }

  all(): Tool[] {
    return [...this.tools.values()];
  }
}

export const toolRegistry = new ToolRegistry();
