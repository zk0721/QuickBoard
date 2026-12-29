/** Dirty-flag requestAnimationFrame loop: redraws only when something changed. */
export class RenderLoop {
  private frameId = 0;
  private stopped = false;

  constructor(private readonly draw: () => void) {}

  request(): void {
    if (this.stopped || this.frameId !== 0) return;
    this.frameId = requestAnimationFrame(() => {
      this.frameId = 0;
      this.draw();
    });
  }

  start(): void {
    this.stopped = false;
    this.request();
  }

  stop(): void {
    this.stopped = true;
    if (this.frameId !== 0) {
      cancelAnimationFrame(this.frameId);
      this.frameId = 0;
    }
  }
}
