import { toolRegistry, type ToolRegistry } from '../engine/ToolRegistry';
import { EraserTool } from './EraserTool';
import { ImageTool } from './ImageTool';
import { PenTool } from './PenTool';
import { ScreenshotTool } from './ScreenshotTool';
import { ShapeTool } from './ShapeTool';
import { TextTool } from './TextTool';

let registered = false;

/** Register all built-in tools as plugins; new tools only add a register() call here. */
export function registerBuiltinTools(registry: ToolRegistry = toolRegistry): void {
  if (registered && registry === toolRegistry) return;
  registry.register(new PenTool());
  registry.register(new ShapeTool('rectangle'));
  registry.register(new ShapeTool('ellipse'));
  registry.register(new ShapeTool('triangle'));
  registry.register(new ShapeTool('arrow'));
  registry.register(new ShapeTool('line'));
  registry.register(new TextTool());
  registry.register(new EraserTool());
  registry.register(new ImageTool());
  registry.register(new ScreenshotTool());
  if (registry === toolRegistry) registered = true;
}

// Register at module load so UI built from the registry has tools on first render.
registerBuiltinTools();
