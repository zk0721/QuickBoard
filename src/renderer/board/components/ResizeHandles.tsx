import type { PointerEvent as ReactPointerEvent } from 'react';
import type { Rect } from '../../../shared/types';
import styles from './ResizeHandles.module.css';

type HandleId = 'n' | 's' | 'e' | 'w' | 'nw' | 'ne' | 'sw' | 'se';

const HANDLES: HandleId[] = ['n', 's', 'e', 'w', 'nw', 'ne', 'sw', 'se'];

interface ResizeHandlesProps {
  onResize?: (bounds: Rect) => void;
}

export function ResizeHandles({ onResize }: ResizeHandlesProps) {
  const startResize = (handle: HandleId) => async (e: ReactPointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    const startX = e.clientX;
    const startY = e.clientY;
    const initial = await window.boardApi.getBoardBounds();

    const onMove = (ev: PointerEvent) => {
      const dx = ev.clientX - startX;
      const dy = ev.clientY - startY;
      let { x, y, width, height } = initial;
      if (handle.includes('e')) width = initial.width + dx;
      if (handle.includes('s')) height = initial.height + dy;
      if (handle.includes('w')) {
        x = initial.x + dx;
        width = initial.width - dx;
      }
      if (handle.includes('n')) {
        y = initial.y + dy;
        height = initial.height - dy;
      }
      void window.boardApi.resizeBoard({ x, y, width, height }).then((bounds) => {
        if (onResize) onResize(bounds);
      });
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  return (
    <div className={styles.handles}>
      {HANDLES.map((id) => (
        <button
          key={id}
          type="button"
          className={`${styles.handle} ${styles[id]}`}
          aria-label={`resize-${id}`}
          onPointerDown={startResize(id)}
        />
      ))}
    </div>
  );
}
