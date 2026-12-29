import type { ReactNode } from 'react';
import { createRoot } from 'react-dom/client';

/** Mount with a visible fallback so a missing preload never shows a blank window. */
export function mount(node: ReactNode): void {
  const container = document.getElementById('root');
  if (!container) return;
  if (!window.boardApi) {
    container.innerHTML =
      '<div style="padding:24px;font:13px/1.6 \'Segoe UI\',sans-serif;color:#1f2430">' +
      'QuickBoard could not initialize its preload API. Please reinstall the app or launch it as a desktop application.' +
      '</div>';
    return;
  }
  createRoot(container).render(node);
}
