import { contextBridge, ipcRenderer } from 'electron';
import { IPC } from '../shared/ipc-channels';
import type { BoardApi, BoardObject, ExportRenderPayload, ToolbarState, ToolId } from '../shared/types';

const ALLOWED_LISTEN_CHANNELS = new Set<string>([
  IPC.SETTINGS_CHANGED,
  IPC.BOARD_BOUNDS_CHANGED,
  IPC.TOOLBAR_STATE_CHANGED,
  IPC.TOOLBAR_PANEL_RESET,
  IPC.EXPORT_RENDER,
  IPC.CMD_CLEAR_BOARD,
  IPC.CMD_EXPORT_BOARD,
  IPC.CMD_SELECT_TOOL,
  IPC.CMD_UNDO,
  IPC.CMD_REDO,
  IPC.CMD_SAVE_BOARD,
  IPC.BOARD_REQUEST_CLOSE,
  IPC.CMD_NEW_BOARD,
  IPC.CMD_LOAD_BOARD,
  IPC.BOARD_LIBRARY_CHANGED,
  IPC.LIBRARY_CHANGED,
  IPC.LIBRARY_DRAG_START,
  IPC.LIBRARY_DRAG_END,
  IPC.DROP_LIBRARY_IMAGE,
  IPC.CAPTURE_RESULT,
  IPC.EXPORT_REQUEST,
]);

const api: BoardApi = {
  getSettings: () => ipcRenderer.invoke(IPC.GET_SETTINGS),
  setSetting: (key, value) => ipcRenderer.invoke(IPC.SET_SETTING, key, value),
  setShortcut: (action, accelerator) => ipcRenderer.invoke(IPC.SET_SHORTCUT, action, accelerator),
  hideBoard: () => ipcRenderer.invoke(IPC.HIDE_BOARD),
  showBoard: () => ipcRenderer.invoke(IPC.SHOW_BOARD),
  clearBoard: () => ipcRenderer.invoke(IPC.CLEAR_BOARD),
  toggleBoard: () => ipcRenderer.invoke(IPC.TOGGLE_BOARD),
  beginExport: () => ipcRenderer.invoke(IPC.OPEN_EXPORT),
  closeExport: () => ipcRenderer.invoke(IPC.CLOSE_EXPORT),
  moveToolbarBy: (dx, dy) => ipcRenderer.invoke(IPC.MOVE_TOOLBAR_BY, dx, dy),
  setToolbarPanel: (panel) => ipcRenderer.invoke(IPC.TOOLBAR_SET_PANEL, panel),
  getToolbarLayout: () => ipcRenderer.invoke(IPC.TOOLBAR_LAYOUT),
  setToolbarMousePassthrough: (ignore) => ipcRenderer.invoke(IPC.TOOLBAR_MOUSE, ignore),
  toolbarSaveBoard: () => ipcRenderer.invoke(IPC.TOOLBAR_SAVE_BOARD),
  toolbarCloseBoard: () => ipcRenderer.invoke(IPC.TOOLBAR_CLOSE_BOARD),
  getToolbarState: () => ipcRenderer.invoke(IPC.GET_TOOLBAR_STATE),
  reportToolbarState: (state: ToolbarState) => ipcRenderer.invoke(IPC.REPORT_TOOLBAR_STATE, state),
  selectTool: (id: ToolId) => ipcRenderer.invoke(IPC.SELECT_TOOL, id),
  toolbarUndo: () => ipcRenderer.invoke(IPC.TOOLBAR_UNDO),
  toolbarRedo: () => ipcRenderer.invoke(IPC.TOOLBAR_REDO),
  submitExportData: (payload: ExportRenderPayload) => ipcRenderer.invoke(IPC.EXPORT_DATA, payload),
  openSettings: () => ipcRenderer.invoke(IPC.OPEN_SETTINGS),
  openLibrary: () => ipcRenderer.invoke(IPC.OPEN_LIBRARY),
  openBoards: () => ipcRenderer.invoke(IPC.OPEN_BOARDS),
  openTutorial: () => ipcRenderer.invoke(IPC.OPEN_TUTORIAL),
  closeBoard: (objects, name) => ipcRenderer.invoke(IPC.CLOSE_BOARD, objects, name),
  moveBoardBy: (dx, dy) => ipcRenderer.invoke(IPC.MOVE_BOARD_BY, dx, dy),
  saveBoard: (objects, name) => ipcRenderer.invoke(IPC.SAVE_BOARD, objects, name),
  getBoardLibrary: () => ipcRenderer.invoke(IPC.GET_BOARD_LIBRARY),
  getBoardRecord: (id) => ipcRenderer.invoke(IPC.GET_BOARD_RECORD, id),
  summonBoard: (id) => ipcRenderer.invoke(IPC.SUMMON_BOARD, id),
  renameBoard: (id, name) => ipcRenderer.invoke(IPC.RENAME_BOARD, id, name),
  deleteBoards: (ids) => ipcRenderer.invoke(IPC.DELETE_BOARDS, ids),
  setBoardPinned: (id, pinned) => ipcRenderer.invoke(IPC.SET_BOARD_PINNED, id, pinned),
  getBoardGroups: () => ipcRenderer.invoke(IPC.GET_BOARD_GROUPS),
  createBoardGroup: (name) => ipcRenderer.invoke(IPC.CREATE_BOARD_GROUP, name),
  renameBoardGroup: (id, name) => ipcRenderer.invoke(IPC.RENAME_BOARD_GROUP, id, name),
  deleteBoardGroup: (id) => ipcRenderer.invoke(IPC.DELETE_BOARD_GROUP, id),
  setBoardGroup: (ids, groupId) => ipcRenderer.invoke(IPC.SET_BOARD_GROUP, ids, groupId),
  getLibrary: () => ipcRenderer.invoke(IPC.GET_LIBRARY),
  addLibraryImages: (filePaths) => ipcRenderer.invoke(IPC.ADD_LIBRARY_IMAGES, filePaths),
  addLibraryImageDataUrl: (dataUrl, name) =>
    ipcRenderer.invoke(IPC.ADD_LIBRARY_IMAGE_DATA_URL, dataUrl, name),
  deleteLibraryItem: (id) => ipcRenderer.invoke(IPC.DELETE_LIBRARY_ITEM, id),
  deleteLibraryItems: (ids) => ipcRenderer.invoke(IPC.DELETE_LIBRARY_ITEMS, ids),
  renameLibraryItem: (id, name) => ipcRenderer.invoke(IPC.RENAME_LIBRARY_ITEM, id, name),
  getLibraryImageDataUrl: (id) => ipcRenderer.invoke(IPC.GET_LIBRARY_IMAGE_DATA_URL, id),
  getLibraryImagePath: (id) => ipcRenderer.invoke(IPC.GET_LIBRARY_IMAGE_PATH, id),
  openLibraryFolder: () => ipcRenderer.invoke(IPC.OPEN_LIBRARY_FOLDER),
  saveLibraryImages: (ids) => ipcRenderer.invoke(IPC.SAVE_LIBRARY_IMAGES, ids),
  getLibraryGroups: () => ipcRenderer.invoke(IPC.GET_LIBRARY_GROUPS),
  createLibraryGroup: (name) => ipcRenderer.invoke(IPC.CREATE_LIBRARY_GROUP, name),
  renameLibraryGroup: (id, name) => ipcRenderer.invoke(IPC.RENAME_LIBRARY_GROUP, id, name),
  deleteLibraryGroup: (id) => ipcRenderer.invoke(IPC.DELETE_LIBRARY_GROUP, id),
  setLibraryItemGroup: (ids, groupId) => ipcRenderer.invoke(IPC.SET_LIBRARY_ITEM_GROUP, ids, groupId),
  beginLibraryDrag: (id) => ipcRenderer.invoke(IPC.LIBRARY_DRAG_START, id),
  endLibraryDrag: () => ipcRenderer.invoke(IPC.LIBRARY_DRAG_END),
  notifyLibraryDropDone: () => ipcRenderer.invoke(IPC.LIBRARY_DROP_DONE),
  resizeBoard: (bounds) => ipcRenderer.invoke(IPC.RESIZE_BOARD, bounds),
  getBoardBounds: () => ipcRenderer.invoke(IPC.GET_BOARD_BOUNDS),
  getDisplayBounds: () => ipcRenderer.invoke(IPC.GET_DISPLAY_BOUNDS),
  chooseExportPath: (defaultName) => ipcRenderer.invoke(IPC.CHOOSE_EXPORT_PATH, defaultName),
  exportBoard: (options) => ipcRenderer.invoke(IPC.EXPORT_BOARD, options),
  beginAreaCapture: () => ipcRenderer.invoke(IPC.BEGIN_AREA_CAPTURE),
  captureScreen: () => ipcRenderer.invoke(IPC.CAPTURE_SCREEN),
  onChannel: (channel, listener) => {
    if (!ALLOWED_LISTEN_CHANNELS.has(channel)) return () => undefined;
    const wrapped = (_event: unknown, ...args: unknown[]) => listener(...args);
    ipcRenderer.on(channel, wrapped);
    return () => ipcRenderer.removeListener(channel, wrapped);
  },
  platform: process.platform,
};

contextBridge.exposeInMainWorld('boardApi', api);

/** Typed helper for renderer code (no runtime dependency). */
export type PreloadApi = BoardApi;
export type DroppedImagePayload = { libraryId: string; name: string; object?: BoardObject };
