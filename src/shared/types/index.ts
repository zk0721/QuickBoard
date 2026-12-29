/** Shared domain types used by both the Electron main process and the renderer. */

export type Language = 'zh-TW' | 'en';

export type BoardSizePreset = 'full' | 'half' | 'quarter';

export type ToolId =
  | 'pen'
  | 'rectangle'
  | 'ellipse'
  | 'triangle'
  | 'arrow'
  | 'line'
  | 'text'
  | 'eraser'
  | 'image'
  | 'screenshot';

/** Shape of the pen nib stamped along a stroke path. */
export type PenTip = 'circle' | 'rect';

export type EraserMode = 'object' | 'pixel';

export type ExportFormat = 'png' | 'pdf';

export type ExportBackground = 'transparent' | 'screen';

export interface Point {
  x: number;
  y: number;
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ShortcutSettings {
  /** Temporarily hide / restore the board without changing its content. */
  toggleBoard: string;
  /** Close the board (asks to keep changes, then starts a fresh board next time). */
  closeBoard: string;
  clearBoard: string;
  exportBoard: string;
  settings: string;
}

/** Live toolbar state mirrored from the board renderer through the main process. */
export interface ToolbarState {
  activeToolId: ToolId;
  canUndo: boolean;
  canRedo: boolean;
}

/** Rendered export payload produced by the board renderer on demand. */
export interface ExportRenderPayload {
  pngDataUrl: string;
  width: number;
  height: number;
}

export type ShortcutAction = keyof ShortcutSettings;

export interface ToolbarPosition {
  x: number;
  y: number;
}

export interface ViewportState {
  scale: number;
  offsetX: number;
  offsetY: number;
}

/** Persisted settings — kept in sync with the electron-store JSON schema. */
export interface AppSettings {
  language: Language;
  boardSize: BoardSizePreset;
  shortcuts: ShortcutSettings;
  skipTaskbar: boolean;
  toolbarPosition: ToolbarPosition | null;
  boardBounds: Rect | null;
  penWidth: number;
  shapeWidth: number;
  fontSize: number;
  penColor: string;
  shapeColor: string;
  textColor: string;
  shapeFilled: boolean;
  eraserMode: EraserMode;
  captureRect: Rect | null;
  /** Pen nib shape and its parameters. */
  penTip: PenTip;
  penRadius: number;
  penRectWidth: number;
  penRectHeight: number;
  /** Opacity in percent (0-100) for newly created objects. */
  penOpacity: number;
  shapeOpacity: number;
  textOpacity: number;
  /** Seconds after which a freshly drawn stroke/shape becomes non-movable. */
  lockAfterSeconds: number;
  /** Leave objects movable after drawing when zero. */
  lockAfterDraw: boolean;
}

/* -------------------------------------------------------------------------- */
/* Board object model                                                          */
/* -------------------------------------------------------------------------- */

export type BoardObjectType = 'stroke' | 'shape' | 'text' | 'image';

export interface BaseObject {
  id: string;
  type: BoardObjectType;
  /** Bounding box in world coordinates. */
  bounds: Rect;
  /** Opacity from 0 (transparent) to 1 (opaque). */
  opacity?: number;
  /** Epoch ms when the object was committed (used for the auto-lock window). */
  createdAt?: number;
  /** Auto-locked objects cannot be dragged; right-click selection still works. */
  locked?: boolean;
  /** Optional pixel erasure mask (world coordinates, relative to bounds origin). */
  erasedRegions?: Rect[];
}

export interface StrokeObject extends BaseObject {
  type: 'stroke';
  points: Point[];
  width: number;
  color: string;
  tip?: PenTip;
  tipRadius?: number;
  tipRectWidth?: number;
  tipRectHeight?: number;
}

export interface ShapeObject extends BaseObject {
  type: 'shape';
  shape: 'rectangle' | 'ellipse' | 'triangle' | 'arrow' | 'line';
  strokeWidth: number;
  strokeColor: string;
  fillColor: string | null;
}

export interface TextObject extends BaseObject {
  type: 'text';
  text: string;
  fontSize: number;
  color: string;
}

export interface ImageObject extends BaseObject {
  type: 'image';
  libraryId: string | null;
  /** Absolute file path on disk; preview is loaded via IPC. */
  filePath: string;
  /** Data URL cache used for rendering/export when a file path is unavailable. */
  dataUrl?: string;
}

export type BoardObject = StrokeObject | ShapeObject | TextObject | ImageObject;

export interface BoardSnapshot {
  objects: BoardObject[];
  selectedId: string | null;
}

/** A user-defined group shared by the image library and the board library. */
export interface LibraryGroup {
  id: string;
  name: string;
  createdAt: number;
}

/** A saved board in the board library. */
export interface BoardRecord {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
  pinned: boolean;
  /** null = ungrouped. */
  groupId: string | null;
  objects: BoardObject[];
  viewport?: ViewportState;
}

export interface BoardLibraryItem {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
  pinned: boolean;
  groupId: string | null;
  objectCount: number;
}

/* -------------------------------------------------------------------------- */
/* Library                                                                     */
/* -------------------------------------------------------------------------- */

export interface LibraryItem {
  id: string;
  name: string;
  fileName: string;
  createdAt: number;
  width: number;
  height: number;
  /** null = ungrouped. */
  groupId: string | null;
}

/* -------------------------------------------------------------------------- */
/* Export                                                                      */
/* -------------------------------------------------------------------------- */

export interface ExportOptions {
  format: ExportFormat;
  background: ExportBackground;
  filePath: string;
  /** PNG data URL of the final composed image (screen background baked in when requested). */
  pngDataUrl: string;
  /** Width/height of the exported content in CSS pixels. */
  width: number;
  height: number;
}

/** User selection from the standalone export window. */
export interface ExportChoice {
  format: ExportFormat;
  background: ExportBackground;
  filePath: string;
}

/* -------------------------------------------------------------------------- */
/* Preload API contract                                                        */
/* -------------------------------------------------------------------------- */

export interface ScreenCaptureInfo {
  dataUrl: string;
  width: number;
  height: number;
  bounds: Rect;
}

export interface CloseBoardResult {
  kept: boolean;
  cancelled?: boolean;
}

export interface BoardApi {
  getSettings(): Promise<AppSettings>;
  setSetting<K extends keyof AppSettings>(key: K, value: AppSettings[K]): Promise<AppSettings>;
  setShortcut(action: ShortcutAction, accelerator: string): Promise<{ ok: boolean; reason?: string }>;
  hideBoard(): Promise<void>;
  showBoard(): Promise<void>;
  clearBoard(): Promise<void>;
  /** Toggle temporary hide/restore (Ctrl+Shift+Alt+Z by default). */
  toggleBoard(): Promise<void>;
  /** Open the top-most standalone export dialog; hides the board while exporting. */
  beginExport(): Promise<void>;
  closeExport(): Promise<void>;
  /** Toolbar window API (toolbar lives outside the board window). */
  moveToolbarBy(dx: number, dy: number): Promise<Rect>;
  setToolbarPanel(panel: string | null): Promise<void>;
  /** Whether flyout panels should open upward from this toolbar position. */
  getToolbarLayout(): Promise<{ dropUp: boolean }>;
  setToolbarMousePassthrough(ignore: boolean): Promise<void>;
  toolbarSaveBoard(): Promise<void>;
  toolbarCloseBoard(): Promise<void>;
  getToolbarState(): Promise<ToolbarState>;
  reportToolbarState(state: ToolbarState): Promise<void>;
  selectTool(id: ToolId): Promise<void>;
  toolbarUndo(): Promise<void>;
  toolbarRedo(): Promise<void>;
  openSettings(): Promise<void>;
  openLibrary(): Promise<void>;
  openBoards(): Promise<void>;
  openTutorial(): Promise<void>;
  /** Close the board; asks the user whether to keep changes, then hides + resets. */
  closeBoard(objects: BoardObject[], name?: string): Promise<CloseBoardResult>;
  /** Move the whole frameless board window by a screen delta (Ctrl-drag). */
  moveBoardBy(dx: number, dy: number): Promise<Rect>;
  /** Persist/save the current board without closing it. */
  saveBoard(objects: BoardObject[], name?: string): Promise<BoardLibraryItem | null>;
  getBoardLibrary(): Promise<BoardLibraryItem[]>;
  getBoardRecord(id: string): Promise<BoardRecord | null>;
  summonBoard(id: string): Promise<void>;
  renameBoard(id: string, name: string): Promise<void>;
  deleteBoards(ids: string[]): Promise<void>;
  setBoardPinned(id: string, pinned: boolean): Promise<void>;
  getBoardGroups(): Promise<LibraryGroup[]>;
  createBoardGroup(name: string): Promise<LibraryGroup[]>;
  renameBoardGroup(id: string, name: string): Promise<void>;
  deleteBoardGroup(id: string): Promise<void>;
  setBoardGroup(ids: string[], groupId: string | null): Promise<void>;
  getLibrary(): Promise<LibraryItem[]>;
  addLibraryImages(filePaths: string[]): Promise<LibraryItem[]>;
  addLibraryImageDataUrl(dataUrl: string, name?: string): Promise<LibraryItem | null>;
  deleteLibraryItem(id: string): Promise<void>;
  deleteLibraryItems(ids: string[]): Promise<void>;
  renameLibraryItem(id: string, name: string): Promise<void>;
  getLibraryImageDataUrl(id: string): Promise<string | null>;
  getLibraryImagePath(id: string): Promise<string | null>;
  /** Open the folder that stores the image library files in Explorer. */
  openLibraryFolder(): Promise<void>;
  /** Save one image to a chosen file, or many images into a chosen folder. */
  saveLibraryImages(ids: string[]): Promise<number>;
  getLibraryGroups(): Promise<LibraryGroup[]>;
  createLibraryGroup(name: string): Promise<LibraryGroup[]>;
  renameLibraryGroup(id: string, name: string): Promise<void>;
  deleteLibraryGroup(id: string): Promise<void>;
  setLibraryItemGroup(ids: string[], groupId: string | null): Promise<void>;
  beginLibraryDrag(id: string): Promise<void>;
  endLibraryDrag(): Promise<void>;
  notifyLibraryDropDone(): Promise<void>;
  resizeBoard(bounds: Rect): Promise<Rect>;
  getBoardBounds(): Promise<Rect>;
  getDisplayBounds(): Promise<Rect>;
  chooseExportPath(defaultName: string): Promise<string | null>;
  exportBoard(choice: ExportChoice): Promise<{ ok: boolean; filePath?: string; error?: string }>;
  /** Called by the board renderer in response to EXPORT_RENDER. */
  submitExportData(payload: ExportRenderPayload): Promise<void>;
  beginAreaCapture(): Promise<void>;
  captureScreen(): Promise<ScreenCaptureInfo | null>;
  onChannel(channel: string, listener: (...args: unknown[]) => void): () => void;
  platform: string;
}
