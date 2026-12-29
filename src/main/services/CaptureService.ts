import { desktopCapturer, screen } from 'electron';
import type { Rect } from '../../shared/types';

export interface ScreenCapture {
  dataUrl: string;
  /** Native display bounds in screen coordinates. */
  bounds: Rect;
  /** Thumbnail pixel size (used to map selection coordinates). */
  width: number;
  height: number;
}

export class CaptureService {
  /** Capture the display currently under the mouse cursor. */
  async captureCursorDisplay(): Promise<ScreenCapture | null> {
    const cursor = screen.getCursorScreenPoint();
    const display = screen.getDisplayMatching({ x: cursor.x, y: cursor.y, width: 1, height: 1 });
    const bounds: Rect = {
      x: display.bounds.x,
      y: display.bounds.y,
      width: display.bounds.width,
      height: display.bounds.height,
    };

    const sources = await desktopCapturer.getSources({
      types: ['screen'],
      thumbnailSize: { width: bounds.width, height: bounds.height },
      fetchWindowIcons: false,
    });

    const matched =
      sources.find((s) => s.display_id === String(display.id)) ??
      sources.find((s) => s.display_id !== '') ??
      sources[0];
    if (!matched || matched.thumbnail.isEmpty()) return null;

    const size = matched.thumbnail.getSize();
    if (size.width === 0 || size.height === 0) return null;

    return {
      dataUrl: matched.thumbnail.toDataURL(),
      bounds,
      width: size.width,
      height: size.height,
    };
  }
}

export const captureService = new CaptureService();
