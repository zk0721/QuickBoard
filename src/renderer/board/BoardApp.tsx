import { useEffect, useRef, useState, type DragEvent } from 'react';
import { IPC } from '../../shared/ipc-channels';
import type {
  AppSettings,
  BoardRecord,
  ExportChoice,
  ExportRenderPayload,
  Point,
  Rect,
  ScreenCaptureInfo,
  TextObject,
  ToolId,
} from '../../shared/types';
import { createTranslator, type Translator } from '../i18n';
import { BoardController } from './engine/BoardController';
import { registerBuiltinTools } from './tools';
import styles from './Board.module.css';
import { ResizeHandles } from './components/ResizeHandles';
import { useBoardStore } from './store';

interface TextEditorState {
  replaceId: string | null;
  x: number;
  y: number;
  world: Point;
  fontSize: number;
  color: string;
  value: string;
  opacity: number;
}

interface LibraryDropPayload {
  libraryId: string;
  name: string;
  screenPoint: { x: number; y: number };
}

const MIME = 'application/x-quickboard-image';

export function BoardApp() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const controllerRef = useRef<BoardController | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const tRef = useRef<Translator>(createTranslator('zh-TW'));
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const editorFocusedRef = useRef(false);
  const editorOpenedAtRef = useRef(0);
  const committedEditorRef = useRef<TextEditorState | null>(null);

  const settings = useBoardStore((s) => s.settings);
  const viewport = useBoardStore((s) => s.viewport);
  const t = createTranslator(settings.language);
  tRef.current = t;

  const [capture, setCapture] = useState<ScreenCaptureInfo | null>(null);
  const [captureBoardBounds, setCaptureBoardBounds] = useState<Rect | null>(null);
  const [textEditor, setTextEditor] = useState<TextEditorState | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (message: string) => {
    setToast(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2200);
  };

  // Focus the text box after the click's default focus handling has finished.
  const editorOpen = !!textEditor;
  useEffect(() => {
    if (!editorOpen) {
      editorFocusedRef.current = false;
      committedEditorRef.current = null;
      return;
    }
    editorFocusedRef.current = false;
    committedEditorRef.current = null;
    editorOpenedAtRef.current = Date.now();
    const timer = window.setTimeout(() => textareaRef.current?.focus(), 40);
    return () => window.clearTimeout(timer);
  }, [editorOpen]);

  // Mirror toolbar state (active tool + undo/redo availability) to the main
  // process, which forwards it to the standalone toolbar window.
  useEffect(() => {
    // Subscribe to every store change (drawing mutates objects constantly),
    // but only cross IPC when the data the toolbar renders actually changes.
    let lastKey = '';
    const report = () => {
      const state = useBoardStore.getState();
      const next = {
        activeToolId: state.activeToolId,
        canUndo: state.past.length > 0,
        canRedo: state.future.length > 0,
      };
      const key = `${next.activeToolId}|${next.canUndo ? 1 : 0}|${next.canRedo ? 1 : 0}`;
      if (key === lastKey) return;
      lastKey = key;
      void window.boardApi.reportToolbarState(next);
    };
    report();
    return useBoardStore.subscribe(report);
  }, []);

  useEffect(() => {
    registerBuiltinTools();
    const store = useBoardStore.getState();

    const controller = new BoardController({
      onEditText: (object, screenPoint, world) => {
        const exists = useBoardStore.getState().objects.some((item) => item.id === object.id);
        editorOpenedAtRef.current = Date.now();
        committedEditorRef.current = null;
        setTextEditor({
          replaceId: exists ? object.id : null,
          x: screenPoint.x,
          y: screenPoint.y,
          world,
          fontSize: object.fontSize,
          color: object.color,
          opacity: object.opacity ?? 1,
          value: object.text,
        });
      },
      onExportRequest: () => void window.boardApi.beginExport(),
      onCaptureStart: (info, bounds) => {
        setCapture(info);
        setCaptureBoardBounds(bounds);
      },
      onCaptureEnd: () => {
        setCapture(null);
        setCaptureBoardBounds(null);
      },
      onToast: (key) => showToast(tRef.current(key as Parameters<Translator>[0])),
    });
    controllerRef.current = controller;
    if (canvasRef.current) controller.attach(canvasRef.current);
    controller.viewport.subscribe((v) => store.setViewport(v));

    void Promise.all([window.boardApi.getSettings(), window.boardApi.getLibrary()]).then(
      ([loadedSettings, library]) => {
        useBoardStore.getState().hydrate(loadedSettings, library);
      },
    );

    const requestClose = () => {
      void window.boardApi.closeBoard(useBoardStore.getState().objects);
    };
    const saveCurrent = () => {
      void window.boardApi.saveBoard(useBoardStore.getState().objects).then((saved) => {
        showToast(tRef.current(saved ? 'toast.saved' : 'toast.saveEmpty'));
      });
    };

    const unsubs = [
      window.boardApi.onChannel(IPC.SETTINGS_CHANGED, (payload) => {
        useBoardStore.getState().setSettings(payload as AppSettings);
      }),
      window.boardApi.onChannel(IPC.LIBRARY_CHANGED, (payload) => {
        useBoardStore.getState().setLibrary(payload as typeof store.library);
      }),
      window.boardApi.onChannel(IPC.CMD_CLEAR_BOARD, () => {
        controller.clearBoard();
        showToast(tRef.current('toast.cleared'));
      }),
      window.boardApi.onChannel(IPC.CMD_EXPORT_BOARD, () => void window.boardApi.beginExport()),
      window.boardApi.onChannel(IPC.CMD_SELECT_TOOL, (payload) => {
        controller.setTool(payload as ToolId);
      }),
      window.boardApi.onChannel(IPC.CMD_UNDO, () => useBoardStore.getState().undo()),
      window.boardApi.onChannel(IPC.CMD_REDO, () => useBoardStore.getState().redo()),
      window.boardApi.onChannel(IPC.CMD_SAVE_BOARD, saveCurrent),
      window.boardApi.onChannel(IPC.EXPORT_RENDER, (payload) => {
        void controller.exportBoardData(payload as ExportChoice).then((data: ExportRenderPayload) => {
          void window.boardApi.submitExportData(data);
        });
      }),
      window.boardApi.onChannel(IPC.BOARD_REQUEST_CLOSE, requestClose),
      window.boardApi.onChannel(IPC.CMD_NEW_BOARD, () => controller.newBoard()),
      window.boardApi.onChannel(IPC.CMD_LOAD_BOARD, (payload) => {
        controller.loadBoard(payload as BoardRecord);
      }),
      window.boardApi.onChannel(IPC.CAPTURE_RESULT, () => void controller.beginCapture()),
      window.boardApi.onChannel(IPC.DROP_LIBRARY_IMAGE, (payload) => {
        const drop = payload as LibraryDropPayload;
        void controller.dropLibraryImage(drop);
      }),
    ];

    const onResize = () => controller.resizeToWindow();
    const onKeyDown = (e: KeyboardEvent) => controller.onKeyDown(e);
    const onKeyUp = (e: KeyboardEvent) => controller.onKeyUp(e);
    window.addEventListener('resize', onResize);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    const canvas = canvasRef.current;
    const onWheel = (e: WheelEvent) => controller.onWheel(e);
    const onContextMenu = (e: MouseEvent) => e.preventDefault();
    canvas?.addEventListener('wheel', onWheel, { passive: false });
    canvas?.addEventListener('contextmenu', onContextMenu);

    return () => {
      unsubs.forEach((off) => off());
      window.removeEventListener('resize', onResize);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      canvas?.removeEventListener('wheel', onWheel);
      canvas?.removeEventListener('contextmenu', onContextMenu);
      controller.detach();
    };
  }, []);

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const canvasRect = canvasRef.current?.getBoundingClientRect();
    const screenPoint = {
      x: e.clientX - (canvasRect?.left ?? 0),
      y: e.clientY - (canvasRect?.top ?? 0),
    };
    const raw = e.dataTransfer.getData(MIME);
    if (!raw) return; // Main process delivers the image via cursor-based fallback on drag end.
    try {
      const item = JSON.parse(raw) as { libraryId: string; name: string };
      void controllerRef.current?.dropLibraryImage({ ...item, screenPoint });
      void window.boardApi.notifyLibraryDropDone();
    } catch {
      // Ignore malformed drag payload; fallback path will still handle placement.
    }
  };

  const commitText = () => {
    // Blur and a canvas pointerdown can arrive in the same interaction.
    // De-duplicate by editor instance so a new editor can always commit.
    if (!textEditor || committedEditorRef.current === textEditor) return;
    committedEditorRef.current = textEditor;
    const placeholder: TextObject = {
      id: textEditor.replaceId ?? 'pending-text',
      type: 'text',
      text: textEditor.value,
      fontSize: textEditor.fontSize,
      color: textEditor.color,
      opacity: textEditor.opacity,
      bounds: { x: textEditor.world.x, y: textEditor.world.y, width: 0, height: 0 },
    };
    controllerRef.current?.commitTextEdit(
      placeholder,
      textEditor.value,
      textEditor.world,
      textEditor.replaceId ?? undefined,
    );
    setTextEditor(null);
  };

  return (
    <div
      className={styles.root}
      onDragOver={(e) => e.preventDefault()}
      onDrop={handleDrop}
    >
      <div className={styles.frame}>
        <canvas
          ref={canvasRef}
          className={styles.canvas}
          onPointerDown={(e) => {
            // Committing on a real canvas click makes text editing independent
            // of focus/blur event quirks.
            if (textEditor) commitText();
            controllerRef.current?.onPointerDown(e.nativeEvent);
          }}
          onPointerMove={(e) => controllerRef.current?.onPointerMove(e.nativeEvent)}
          onPointerUp={(e) => controllerRef.current?.onPointerUp(e.nativeEvent)}
          onDoubleClick={(e) => controllerRef.current?.onDoubleClick(e.nativeEvent)}
        />

        {capture && captureBoardBounds && (
          <div className={styles.captureOverlay}>
            <img
              className={styles.captureImage}
              src={capture.dataUrl}
              alt=""
              style={{
                left: -(captureBoardBounds.x + 8 - capture.bounds.x),
                top: -(captureBoardBounds.y + 8 - capture.bounds.y),
                width: capture.bounds.width,
                height: capture.bounds.height,
              }}
            />
          </div>
        )}
        {capture && <div className={styles.captureHint}>{t('capture.hint')}</div>}

        <ResizeHandles />

        <div className={styles.zoomBar}>
          <span>{t('zoom.label')}</span>
          <span className={styles.zoomValue}>{Math.round(viewport.scale * 100)}%</span>
          <button
            type="button"
            className={styles.zoomReset}
            title={t('zoom.reset')}
            onClick={() => controllerRef.current?.viewport.reset()}
          >
            {t('zoom.reset')}
          </button>
        </div>

        {textEditor && (
          <textarea
            ref={textareaRef}
            className={styles.textEditor}
            autoFocus
            value={textEditor.value}
            style={{
              left: textEditor.x,
              top: textEditor.y,
              fontSize: textEditor.fontSize,
              color: textEditor.color,
              opacity: Math.max(0.25, textEditor.opacity),
            }}
            onPointerDown={(e) => e.stopPropagation()}
            onFocus={() => { editorFocusedRef.current = true; }}
            onChange={(e) => setTextEditor({ ...textEditor, value: e.target.value })}
            onBlur={() => {
              // A premature blur before the editor ever received focus is the
              // click's default action; re-focus, but only within a short window
              // so a window hide/show can never leave the editor stuck.
              if (!editorFocusedRef.current && Date.now() - editorOpenedAtRef.current < 300) {
                window.setTimeout(() => textareaRef.current?.focus(), 0);
                return;
              }
              commitText();
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.preventDefault();
                setTextEditor(null);
              } else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                e.preventDefault();
                commitText();
              }
              e.stopPropagation();
            }}
          />
        )}

        {toast && <div className={styles.toast}>{toast}</div>}
      </div>
    </div>
  );
}
