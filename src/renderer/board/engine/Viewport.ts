import { MAX_SCALE, MIN_SCALE } from '../../../shared/constants';
import type { Point, ViewportState } from '../../../shared/types';

/**
 * Infinite-canvas viewport transform: screen = world * scale + offset.
 * No bounds are imposed on offset, so content can never be clipped out of the
 * coordinate space itself.
 */
export class Viewport {
  private state: ViewportState = { scale: 1, offsetX: 0, offsetY: 0 };
  private listeners = new Set<(state: ViewportState) => void>();

  get(): ViewportState {
    return { ...this.state };
  }

  subscribe(listener: (state: ViewportState) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private emit(): void {
    const snapshot = this.get();
    for (const listener of this.listeners) listener(snapshot);
  }

  set(next: ViewportState): void {
    this.state = {
      scale: clamp(next.scale, MIN_SCALE, MAX_SCALE),
      offsetX: next.offsetX,
      offsetY: next.offsetY,
    };
    this.emit();
  }

  reset(): void {
    this.set({ scale: 1, offsetX: 0, offsetY: 0 });
  }

  pan(dx: number, dy: number): void {
    this.set({ ...this.state, offsetX: this.state.offsetX + dx, offsetY: this.state.offsetY + dy });
  }

  /** Zoom around a fixed screen coordinate (e.g. cursor position). */
  zoomAt(factor: number, screenPoint: Point): void {
    const { scale, offsetX, offsetY } = this.state;
    const nextScale = clamp(scale * factor, MIN_SCALE, MAX_SCALE);
    const worldX = (screenPoint.x - offsetX) / scale;
    const worldY = (screenPoint.y - offsetY) / scale;
    this.set({
      scale: nextScale,
      offsetX: screenPoint.x - worldX * nextScale,
      offsetY: screenPoint.y - worldY * nextScale,
    });
  }

  zoomBy(factor: number, viewportWidth: number, viewportHeight: number): void {
    this.zoomAt(factor, { x: viewportWidth / 2, y: viewportHeight / 2 });
  }

  worldToScreen(point: Point): Point {
    return {
      x: point.x * this.state.scale + this.state.offsetX,
      y: point.y * this.state.scale + this.state.offsetY,
    };
  }

  screenToWorld(point: Point): Point {
    return {
      x: (point.x - this.state.offsetX) / this.state.scale,
      y: (point.y - this.state.offsetY) / this.state.scale,
    };
  }
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
