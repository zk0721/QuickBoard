import { create } from 'zustand';
import { DEFAULT_SETTINGS } from '../../shared/defaults';
import type {
  AppSettings,
  BoardObject,
  BoardSnapshot,
  LibraryItem,
  ToolId,
  ViewportState,
} from '../../shared/types';

const HISTORY_LIMIT = 100;

function cloneSnapshot(objects: BoardObject[], selectedId: string | null): BoardSnapshot {
  return { objects: structuredClone(objects), selectedId };
}

interface BoardState {
  settings: AppSettings;
  objects: BoardObject[];
  selectedId: string | null;
  activeToolId: ToolId;
  viewport: ViewportState;
  past: BoardSnapshot[];
  future: BoardSnapshot[];
  library: LibraryItem[];
  toast: string | null;

  hydrate: (settings: AppSettings, library: LibraryItem[]) => void;
  newBoard: () => void;
  loadBoard: (objects: BoardObject[]) => void;
  setObjectLocked: (id: string, locked: boolean) => void;
  setSettings: (settings: AppSettings) => void;
  setTool: (id: ToolId) => void;
  setViewport: (viewport: ViewportState) => void;
  select: (id: string | null) => void;
  addObject: (object: BoardObject) => void;
  updateObject: (object: BoardObject) => void;
  deleteObjects: (ids: string[]) => void;
  moveLayer: (id: string, delta: -1 | 1) => void;
  clear: () => void;
  commitHistoryIfChanged: (before: BoardSnapshot) => void;
  undo: () => void;
  redo: () => void;
  setLibrary: (items: LibraryItem[]) => void;
  showToast: (message: string | null) => void;
}

export const useBoardStore = create<BoardState>((set, get) => ({
  settings: DEFAULT_SETTINGS,
  objects: [],
  selectedId: null,
  activeToolId: 'pen',
  viewport: { scale: 1, offsetX: 0, offsetY: 0 },
  past: [],
  future: [],
  library: [],
  toast: null,

  hydrate: (settings, library) => set({ settings, library }),
  newBoard: () =>
    set({
      objects: [],
      selectedId: null,
      activeToolId: 'pen',
      past: [],
      future: [],
    }),
  loadBoard: (objects) =>
    set({
      objects: structuredClone(objects),
      selectedId: null,
      past: [],
      future: [],
    }),
  setObjectLocked: (id, locked) =>
    set((state) => ({
      objects: state.objects.map((obj) => (obj.id === id ? { ...obj, locked } : obj)),
    })),
  setSettings: (settings) => set({ settings }),
  setTool: (activeToolId) => set({ activeToolId }),
  setViewport: (viewport) => set({ viewport }),
  select: (selectedId) => set({ selectedId }),

  addObject: (object) =>
    set((state) => ({
      objects: [...state.objects, object],
      selectedId: null,
      future: [],
    })),

  updateObject: (object) =>
    set((state) => ({
      objects: state.objects.map((obj) => (obj.id === object.id ? object : obj)),
      future: [],
    })),

  deleteObjects: (ids) => {
    const idSet = new Set(ids);
    set((state) => ({
      objects: state.objects.filter((obj) => !idSet.has(obj.id)),
      selectedId: state.selectedId && idSet.has(state.selectedId) ? null : state.selectedId,
      future: [],
    }));
  },

  moveLayer: (id, delta) => {
    const state = get();
    const index = state.objects.findIndex((obj) => obj.id === id);
    const target = index + delta;
    if (index < 0 || target < 0 || target >= state.objects.length) return;
    const before = cloneSnapshot(state.objects, state.selectedId);
    const objects = [...state.objects];
    const [moved] = objects.splice(index, 1);
    objects.splice(target, 0, moved);
    set({
      objects,
      selectedId: id,
      past: [...state.past, before].slice(-HISTORY_LIMIT),
      future: [],
    });
  },

  clear: () => {
    const state = get();
    if (state.objects.length === 0) return;
    const before = cloneSnapshot(state.objects, state.selectedId);
    set({
      objects: [],
      selectedId: null,
      past: [...state.past, before].slice(-HISTORY_LIMIT),
      future: [],
    });
  },

  commitHistoryIfChanged: (before) => {
    const state = get();
    if (JSON.stringify(before.objects) === JSON.stringify(state.objects)) return;
    set({
      past: [...state.past, before].slice(-HISTORY_LIMIT),
      future: [],
    });
  },

  undo: () => {
    const state = get();
    if (state.past.length === 0) return;
    const previous = state.past[state.past.length - 1];
    const current = cloneSnapshot(state.objects, state.selectedId);
    set({
      objects: previous.objects,
      selectedId: previous.selectedId,
      past: state.past.slice(0, -1),
      future: [...state.future, current].slice(-HISTORY_LIMIT),
    });
  },

  redo: () => {
    const state = get();
    if (state.future.length === 0) return;
    const next = state.future[state.future.length - 1];
    const current = cloneSnapshot(state.objects, state.selectedId);
    set({
      objects: next.objects,
      selectedId: next.selectedId,
      past: [...state.past, current].slice(-HISTORY_LIMIT),
      future: state.future.slice(0, -1),
    });
  },

  setLibrary: (library) => set({ library }),
  showToast: (toast) => set({ toast }),
}));
