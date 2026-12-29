/** Channel names shared by main, preload, and renderer. */
export const IPC = {
  // Settings
  GET_SETTINGS: 'settings:get',
  SET_SETTING: 'settings:set',
  SET_SHORTCUT: 'settings:set-shortcut',
  SETTINGS_CHANGED: 'settings:changed',

  // Windows
  HIDE_BOARD: 'board:hide',
  SHOW_BOARD: 'board:show',
  CLEAR_BOARD: 'board:clear',
  TOGGLE_BOARD: 'board:toggle',
  CLOSE_BOARD: 'board:close',
  MOVE_BOARD_BY: 'board:move-by',
  OPEN_SETTINGS: 'window:open-settings',
  OPEN_LIBRARY: 'window:open-library',
  OPEN_BOARDS: 'window:open-boards',
  OPEN_TUTORIAL: 'window:open-tutorial',
  RESIZE_BOARD: 'board:resize',
  GET_BOARD_BOUNDS: 'board:get-bounds',
  GET_DISPLAY_BOUNDS: 'board:get-display-bounds',
  BOARD_BOUNDS_CHANGED: 'board:bounds-changed',

  // Standalone toolbar window
  MOVE_TOOLBAR_BY: 'toolbar:move-by',
  TOOLBAR_SET_PANEL: 'toolbar:set-panel',
  TOOLBAR_LAYOUT: 'toolbar:layout',
  TOOLBAR_MOUSE: 'toolbar:mouse',
  TOOLBAR_SAVE_BOARD: 'toolbar:save-board',
  TOOLBAR_CLOSE_BOARD: 'toolbar:close-board',
  GET_TOOLBAR_STATE: 'toolbar:get-state',
  REPORT_TOOLBAR_STATE: 'toolbar:report-state',
  TOOLBAR_STATE_CHANGED: 'toolbar:state-changed',
  TOOLBAR_PANEL_RESET: 'toolbar:panel-reset',
  SELECT_TOOL: 'toolbar:select-tool',
  TOOLBAR_UNDO: 'toolbar:undo',
  TOOLBAR_REDO: 'toolbar:redo',

  // Export window
  OPEN_EXPORT: 'export:open',
  CLOSE_EXPORT: 'export:close',
  EXPORT_RENDER: 'board:export-render',
  EXPORT_DATA: 'board:export-data',

  // Commands pushed from main to renderer
  CMD_CLEAR_BOARD: 'board:cmd-clear',
  CMD_EXPORT_BOARD: 'board:cmd-export',
  CMD_TOGGLE_BOARD: 'board:cmd-toggle',
  CMD_SELECT_TOOL: 'board:cmd-select-tool',
  CMD_UNDO: 'board:cmd-undo',
  CMD_REDO: 'board:cmd-redo',
  CMD_SAVE_BOARD: 'board:cmd-save',
  BOARD_REQUEST_CLOSE: 'board:request-close',
  CMD_NEW_BOARD: 'board:cmd-new',
  CMD_LOAD_BOARD: 'board:cmd-load',

  // Board library
  GET_BOARD_LIBRARY: 'boards:get',
  GET_BOARD_RECORD: 'boards:get-record',
  SUMMON_BOARD: 'boards:summon',
  SAVE_BOARD: 'boards:save',
  RENAME_BOARD: 'boards:rename',
  DELETE_BOARDS: 'boards:delete',
  SET_BOARD_PINNED: 'boards:pin',
  BOARD_LIBRARY_CHANGED: 'boards:changed',
  GET_BOARD_GROUPS: 'boards:groups-get',
  CREATE_BOARD_GROUP: 'boards:group-create',
  RENAME_BOARD_GROUP: 'boards:group-rename',
  DELETE_BOARD_GROUP: 'boards:group-delete',
  SET_BOARD_GROUP: 'boards:group-set',

  // Library
  GET_LIBRARY: 'library:get',
  ADD_LIBRARY_IMAGES: 'library:add',
  ADD_LIBRARY_IMAGE_DATA_URL: 'library:add-data-url',
  DELETE_LIBRARY_ITEM: 'library:delete',
  DELETE_LIBRARY_ITEMS: 'library:delete-many',
  RENAME_LIBRARY_ITEM: 'library:rename',
  GET_LIBRARY_IMAGE_DATA_URL: 'library:get-data-url',
  GET_LIBRARY_IMAGE_PATH: 'library:get-path',
  OPEN_LIBRARY_FOLDER: 'library:open-folder',
  SAVE_LIBRARY_IMAGES: 'library:save-as',
  GET_LIBRARY_GROUPS: 'library:groups-get',
  CREATE_LIBRARY_GROUP: 'library:group-create',
  RENAME_LIBRARY_GROUP: 'library:group-rename',
  DELETE_LIBRARY_GROUP: 'library:group-delete',
  SET_LIBRARY_ITEM_GROUP: 'library:group-set',
  LIBRARY_CHANGED: 'library:changed',
  LIBRARY_DRAG_START: 'library:drag-start',
  LIBRARY_DRAG_END: 'library:drag-end',
  LIBRARY_DROP_DONE: 'library:drop-done',
  DROP_LIBRARY_IMAGE: 'library:drop-on-board',

  // Capture
  CAPTURE_SCREEN: 'capture:screen',
  BEGIN_AREA_CAPTURE: 'capture:begin-area',
  CAPTURE_RESULT: 'capture:result',

  // Export
  CHOOSE_EXPORT_PATH: 'export:choose-path',
  EXPORT_BOARD: 'export:board',
  EXPORT_REQUEST: 'export:request',
} as const;

export type IpcChannel = (typeof IPC)[keyof typeof IPC];
