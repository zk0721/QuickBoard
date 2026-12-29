import type { BoardObject, ImageObject, PenTip, Rect, ShapeObject } from '../../../shared/types';

export type ImageCache = Map<string, HTMLImageElement>;

export interface StrokeStyle {
  opacity?: number;
  tip?: PenTip;
  tipRadius?: number;
  tipRectWidth?: number;
  tipRectHeight?: number;
}

function alpha(ctx: CanvasRenderingContext2D, opacity?: number): void {
  ctx.globalAlpha = Math.min(1, Math.max(0, opacity ?? 1));
}

export function renderObject(
  ctx: CanvasRenderingContext2D,
  obj: BoardObject,
  imageCache: ImageCache,
  scale = 1,
  onImageLoad?: () => void,
): void {
  if (obj.erasedRegions?.length) {
    renderWithErasedRegions(ctx, obj, imageCache, scale, onImageLoad);
    return;
  }
  drawObject(ctx, obj, imageCache, onImageLoad);
}

function renderWithErasedRegions(
  ctx: CanvasRenderingContext2D,
  obj: BoardObject,
  imageCache: ImageCache,
  scale: number,
  onImageLoad?: () => void,
): void {
  const pad = Math.max(12, (obj.type === 'stroke' ? obj.width : 0) + 4);
  const originX = obj.bounds.x - pad;
  const originY = obj.bounds.y - pad;
  const width = obj.bounds.width + pad * 2;
  const height = obj.bounds.height + pad * 2;
  if (width <= 0 || height <= 0) return;

  const off = document.createElement('canvas');
  off.width = Math.max(1, Math.ceil(width * scale));
  off.height = Math.max(1, Math.ceil(height * scale));
  const offCtx = off.getContext('2d');
  if (!offCtx) return;

  offCtx.scale(scale, scale);
  offCtx.translate(-originX, -originY);
  drawObject(offCtx, obj, imageCache, onImageLoad);

  offCtx.setTransform(1, 0, 0, 1, 0, 0);
  offCtx.globalCompositeOperation = 'destination-out';
  offCtx.fillStyle = '#000000';
  for (const region of obj.erasedRegions ?? []) {
    offCtx.fillRect(
      (region.x - originX) * scale,
      (region.y - originY) * scale,
      region.width * scale,
      region.height * scale,
    );
  }
  ctx.drawImage(off, originX, originY, width, height);
}

function drawObject(
  ctx: CanvasRenderingContext2D,
  obj: BoardObject,
  imageCache: ImageCache,
  onImageLoad?: () => void,
): void {
  switch (obj.type) {
    case 'stroke':
      drawStroke(ctx, obj.points, obj.color, obj.width, {
        opacity: obj.opacity,
        tip: obj.tip,
        tipRadius: obj.tipRadius,
        tipRectWidth: obj.tipRectWidth,
        tipRectHeight: obj.tipRectHeight,
      });
      break;
    case 'shape':
      drawShape(ctx, obj);
      break;
    case 'text':
      drawText(ctx, obj, obj.opacity);
      break;
    case 'image':
      drawImage(ctx, obj, imageCache, onImageLoad, obj.opacity);
      break;
  }
}

/** Stamps the configured nib (circle / rect) or a smooth round stroke. */
export function drawStroke(
  ctx: CanvasRenderingContext2D,
  points: { x: number; y: number }[],
  color: string,
  width: number,
  style: StrokeStyle = {},
): void {
  if (points.length === 0) return;
  ctx.save();
  alpha(ctx, style.opacity);
  ctx.fillStyle = color;
  ctx.strokeStyle = color;

  const tip = style.tip ?? 'circle';
  if (tip === 'rect') {
    const w = Math.max(1, style.tipRectWidth ?? width);
    const h = Math.max(1, style.tipRectHeight ?? width);
    const step = Math.max(0.8, Math.min(w, h) * 0.3);
    stampAlong(points, step, (p) => ctx.fillRect(p.x - w / 2, p.y - h / 2, w, h));
    ctx.restore();
    return;
  }

  const radius = Math.max(0.5, style.tipRadius ?? width / 2);
  if (style.tipRadius !== undefined) {
    const step = Math.max(0.8, radius * 0.35);
    stampAlong(points, step, (p) => {
      ctx.beginPath();
      ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();
    return;
  }

  // Default: smooth quadratic stroke with round caps.
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  if (points.length === 1) {
    ctx.arc(points[0].x, points[0].y, width / 2, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length - 1; i += 1) {
      const midX = (points[i].x + points[i + 1].x) / 2;
      const midY = (points[i].y + points[i + 1].y) / 2;
      ctx.quadraticCurveTo(points[i].x, points[i].y, midX, midY);
    }
    const last = points[points.length - 1];
    ctx.lineTo(last.x, last.y);
    ctx.stroke();
  }
  ctx.restore();
}

function stampAlong(
  points: { x: number; y: number }[],
  step: number,
  draw: (p: { x: number; y: number }) => void,
): void {
  if (points.length === 1) {
    draw(points[0]);
    return;
  }
  for (let i = 1; i < points.length; i += 1) {
    const a = points[i - 1];
    const b = points[i];
    const distance = Math.hypot(b.x - a.x, b.y - a.y);
    const count = Math.max(1, Math.ceil(distance / step));
    for (let s = 0; s <= count; s += 1) {
      const t = s / count;
      draw({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
    }
  }
}

export function drawShape(ctx: CanvasRenderingContext2D, shape: ShapeObject): void {
  const { x, y, width, height } = shape.bounds;
  ctx.save();
  alpha(ctx, shape.opacity);
  ctx.strokeStyle = shape.strokeColor;
  ctx.lineWidth = shape.strokeWidth;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (shape.shape === 'rectangle') {
    ctx.beginPath();
    ctx.rect(x, y, width, height);
    paint(ctx, shape);
  } else if (shape.shape === 'ellipse') {
    const rx = width / 2;
    const ry = height / 2;
    ctx.beginPath();
    ctx.ellipse(x + rx, y + ry, Math.max(0, rx), Math.max(0, ry), 0, 0, Math.PI * 2);
    paint(ctx, shape);
  } else if (shape.shape === 'triangle') {
    ctx.beginPath();
    ctx.moveTo(x + width / 2, y);
    ctx.lineTo(x + width, y + height);
    ctx.lineTo(x, y + height);
    ctx.closePath();
    paint(ctx, shape);
  } else {
    const start = { x, y };
    const end = { x: x + width, y: y + height };
    ctx.beginPath();
    ctx.moveTo(start.x, start.y);
    ctx.lineTo(end.x, end.y);
    ctx.stroke();

    if (shape.shape === 'arrow') {
      const angle = Math.atan2(height, width);
      const head = Math.max(10, shape.strokeWidth * 4, Math.min(24, Math.hypot(width, height) * 0.3));
      ctx.beginPath();
      ctx.moveTo(end.x, end.y);
      ctx.lineTo(end.x - head * Math.cos(angle - Math.PI / 6), end.y - head * Math.sin(angle - Math.PI / 6));
      ctx.moveTo(end.x, end.y);
      ctx.lineTo(end.x - head * Math.cos(angle + Math.PI / 6), end.y - head * Math.sin(angle + Math.PI / 6));
      ctx.stroke();
    }
  }
  ctx.restore();
}

function paint(ctx: CanvasRenderingContext2D, shape: ShapeObject): void {
  if (shape.fillColor) {
    ctx.fillStyle = shape.fillColor;
    ctx.fill();
  }
  if (shape.strokeWidth > 0) ctx.stroke();
}

export function measureTextObject(
  text: string,
  fontSize: number,
  x: number,
  y: number,
): Rect {
  const lines = text.split('\n');
  const lineHeight = fontSize * 1.35;
  let maxWidth = fontSize;
  for (const line of lines) {
    // Approximate width without requiring a canvas context; renderer snaps on commit.
    maxWidth = Math.max(maxWidth, line.length * fontSize * 0.62);
  }
  return {
    x,
    y,
    width: Math.ceil(maxWidth) + 4,
    height: Math.ceil(lines.length * lineHeight) + 4,
  };
}

export function drawText(
  ctx: CanvasRenderingContext2D,
  obj: { text: string; fontSize: number; color: string; bounds: Rect },
  opacity?: number,
): void {
  ctx.save();
  alpha(ctx, opacity);
  ctx.font = `${obj.fontSize}px Inter, "Segoe UI", "PingFang TC", "Microsoft JhengHei", sans-serif`;
  ctx.fillStyle = obj.color;
  ctx.textBaseline = 'top';
  const lineHeight = obj.fontSize * 1.35;
  const lines = obj.text.split('\n');
  lines.forEach((line, index) => {
    ctx.fillText(line, obj.bounds.x, obj.bounds.y + index * lineHeight);
  });
  ctx.restore();
}

export function drawImage(
  ctx: CanvasRenderingContext2D,
  obj: ImageObject,
  imageCache: ImageCache,
  onImageLoad?: () => void,
  opacity?: number,
): void {
  const key = obj.dataUrl ?? obj.filePath;
  let img = imageCache.get(key);
  if (!img) {
    img = new Image();
    imageCache.set(key, img);
    img.onload = () => onImageLoad?.();
    img.src = key;
  }
  if (img.complete && img.naturalWidth > 0) {
    ctx.save();
    alpha(ctx, opacity);
    ctx.drawImage(img, obj.bounds.x, obj.bounds.y, obj.bounds.width, obj.bounds.height);
    ctx.restore();
  } else {
    ctx.save();
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.strokeRect(obj.bounds.x, obj.bounds.y, obj.bounds.width, obj.bounds.height);
    ctx.restore();
  }
}

/** Preload an image data URL so export can render synchronously. */
export async function ensureImageLoaded(
  src: string,
  imageCache: ImageCache,
): Promise<HTMLImageElement | null> {
  const cached = imageCache.get(src);
  if (cached?.complete && cached.naturalWidth > 0) return cached;
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      imageCache.set(src, img);
      resolve(img);
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });
}
