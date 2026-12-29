import type { BoardApi } from '../shared/types';

declare global {
  interface Window {
    boardApi: BoardApi;
  }

  /** Electron augments DOM File with the local file path. */
  interface File {
    path: string;
  }
}

export {};
