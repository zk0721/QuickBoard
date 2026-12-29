# QuickBoard

> A lightweight, transparent on-screen annotation board for Windows.
> 一款輕量、透明的 Windows 螢幕標註畫板。

[English](#english) | [繁體中文](#繁體中文)

---

## English

### Overview

QuickBoard is a transparent, frameless, always-on-top drawing surface that sits above your desktop so you can annotate anything on screen — a slide, a web page, a PDF, a video call — without switching windows. The toolbar lives in its own independent floating window, so it can be dragged outside the board and never shrinks when the board is small. The app starts silently in the system tray and is summoned with a click or a global shortcut.

<img width="1920" height="932" alt="image" src="https://github.com/user-attachments/assets/a211bf27-eed2-4309-9370-12e74c72f056" style="zoom:100%;" />


### Highlights

- **Transparent infinite canvas** with zoom, pan, unlimited undo/redo and object layering.
- **Independent floating toolbar** — always above the board, draggable anywhere on screen, with flyout panels that open upward or downward to stay on screen.
- **Adobe-style color picker** with hex input, alpha slider and swatch sidebar; custom opacity for pen, shapes and text.
- **Drawing tools**: pen (circle/rect nib with adjustable radius and dimensions), rectangle, ellipse, triangle, arrow, line, text, eraser (object / pixel), image and area capture. Hold `Alt` for regular shapes.
- **Image Library**: import multiple images, open the physical library folder in Explorer, save a single image (or a batch) with Save As, multi-select, and organize images into custom groups.
- **Board Library**: save board snapshots, summon/rename/pin/delete boards with multi-select, and organize them into custom groups.
- **Area Capture** crops the screen and stores the result directly in the Image Library.
- **Export** to PNG or PDF with transparent or current-screen background; the board is temporarily hidden so the export dialog is always the top layer.
- **True screen-size presets**: full / half / quarter of the display *area* (linear ratios 1 / 0.707 / 0.5), with the transparent frame inset compensated.
- **Global shortcuts**, configurable in Settings; bilingual UI (Traditional Chinese / English) chosen during installation.
- **Tray-resident** startup, desktop/Start Menu shortcuts and a one-click uninstaller next to the installer.

<img width="700" height="625" alt="image" src="https://github.com/user-attachments/assets/394f0ed0-8d65-4693-8feb-1abb2473384f" style="zoom:50%;" />
<img width="482" height="355" alt="image" src="https://github.com/user-attachments/assets/bf550a1a-f14f-4f97-8a96-86fe5b14d601" style="zoom:50%;" />



### Requirements

- Windows 10 / 11, x64 (built and verified on Windows 10 build 19045).
- No runtime dependencies; the installer bundles Electron.

### Installation

1. Download `QuickBoard-Setup.exe` from the [Releases](https://github.com/zk0721/QuickBoard/releases) page.
2. Run the installer. The **first page asks for the display language** (繁體中文 / English); the choice is applied on first launch and can be changed later in Settings.
3. Choose an installation directory. A `QuickBoard` subfolder is **created automatically** inside the selected path and all program files go there; desktop and Start Menu shortcuts are created.
4. After installation the app stays in the system tray only — no window opens automatically.
5. To uninstall, run `QuickBoard-Uninstall.exe` located in the same folder as the installer (or use Windows "Apps & features").

<img width="883" height="792" alt="image" src="https://github.com/user-attachments/assets/0eef9d11-381a-48cf-a525-b47c0286ba15" style="zoom:25%;" />


### Getting started

- Left-click the tray icon (Open Client) or choose **召喚新畫板 / Summon New Board** from the tray's right-click menu to show a fresh board.
- Hover the floating toolbar to interact; transparent areas pass mouse events through to the board underneath.
- Draw with the pen, pick a color, or expand **Shapes**, **Tool Parameters** and **More** for additional commands. Tooltips show each tool's single-key shortcut.
- `Ctrl` + left-drag on an empty area moves the frameless board; drag edges/corners to resize it.
- **Hide Temporarily** keeps the content and restores the board exactly as it was; **Close Board** asks whether to keep the drawing (a kept board is saved to the Board Library).
- Detailed explanations are available in the in-app **User Guide** (also in the tray menu).

### Tools & panels

| Area               | What it offers                                               |
| ------------------ | ------------------------------------------------------------ |
| Main toolbar       | Pen, Text, Eraser, Area Capture, Shapes flyout, Color Picker, Tool Parameters, Undo / Redo, More |
| Shapes flyout      | Rectangle, ellipse, triangle, arrow, line; `Alt` constrains to regular shapes and 45° lines |
| Adobe Color Picker | Saturation/value square, hue strip, HEX input, opacity slider, swatch sidebar |
| Tool Parameters    | Stroke width, fill, font size, pen nib (circle / rect) with size sliders and numeric inputs, opacity |
| More flyout        | Clear, Export, Image Library, Board Library, User Guide, Settings and close commands |
| Image Library      | Import, open library folder, Save As (single or batch), multi-select, delete, rename, custom groups |
| Board Library      | Multi-select, summon, rename, pin, delete, custom groups     |


<img width="938" height="766" alt="image" src="https://github.com/user-attachments/assets/5ccbe3a9-8488-48c6-9ea3-816643ad7aad" />

<img width="1059" height="767" alt="image" src="https://github.com/user-attachments/assets/28236ee8-f4f2-482b-917c-98229077b65b" />


### Keyboard shortcuts

Global shortcuts (configurable in Settings):

| Action                            | Default              |
| --------------------------------- | -------------------- |
| Hide temporarily / restore board  | `Ctrl+Shift+Alt+Z`   |
| Close board (ask to keep changes) | `Ctrl+Shift+Alt+Esc` |
| Clear board                       | `Ctrl+Shift+Alt+E`   |
| Export board                      | `Ctrl+Shift+Alt+P`   |
| Open Settings                     | `Ctrl+Shift+Alt+S`   |

Single-key tool shortcuts (when the board has focus): `P` pen, `R` rectangle, `O` ellipse, `G` triangle, `A` arrow, `L` line, `T` text, `E` eraser, `I` image, `C` area capture.

Other: `Ctrl+Z` undo, `Ctrl+Shift+Z` redo, `[` / `]` layer order, `Delete` remove selection, `U` unlock selected object, `Space` + drag to pan, `Ctrl` + wheel or `Ctrl +/-` to zoom, `Ctrl+0` reset view, `Esc` deselect.

### Tech stack

Electron 30 · TypeScript (strict) · Vite 5 · React 18 · Zustand 4 · electron-store 8 · jsPDF 2 · electron-builder 24 (NSIS, x64).

Custom `quickboard://` scheme serves renderer pages; the main process owns window/tray/shortcut/IPC services; a plugin-style tool registry drives the canvas engine.

### Project structure

```
src/
  main/          windows, IPC handlers, tray, shortcuts, services
  preload/       whitelisted contextBridge API
  renderer/      board, toolbar, library, boards, settings, export, tutorial
  shared/        types, IPC channel names, constants, defaults
build/           installer.nsh, uninstaller.nsi, icons
scripts/         copy-installer.js, make-uninstaller.js
```

### Development

```bash
npm install
npm run dev        # Vite dev server + Electron with hot reload
npm run typecheck  # renderer + main process type checks
npm run build      # typecheck, compile main, build renderer
npm run dist       # build + NSIS installer + postdist copy/uninstaller
```

`npm run dist` produces `QuickBoard-Setup.exe` and `QuickBoard-Uninstall.exe` in the project root (also `release/QuickBoard-1.0.0-x64.exe`). Binaries, `dist/`, `dist-electron/`, `release/` and `node_modules/` are git-ignored — attach the installer to a GitHub Release rather than committing it.

### Notes

- Windows-only; transparent frameless windows rely on Windows `WS_EX_TOPMOST` / layered-window behavior.
- Strokes and shapes auto-lock one second after drawing; right-click to select and press `U` to unlock (configurable in Settings).
- Exit the app from the tray menu's Quit item; closing windows does not terminate the tray-resident process.

### License

MIT

---

## 繁體中文

### 簡介

QuickBoard 是一塊透明、無邊框、永遠置頂的繪圖畫布，可直接覆蓋在桌面任何內容上標註 —— 簡報、網頁、PDF、視訊會議都不必切換視窗。工具列是獨立懸浮視窗，可拖曳到畫板範圍之外，也不會因為畫板變小而縮小。程式啟動後只駐留系統托盤，透過托盤或全域快捷鍵召喚。

<img width="1920" height="932" alt="image" src="https://github.com/user-attachments/assets/4a414ef6-8c89-438c-9fcc-cd7060ad8710" style="zoom100%;" />


### 特色

- **透明無限畫布**：縮放、平移、無限次復原／重做、圖層順序調整。
- **獨立懸浮工具列**：永遠位於畫板之上，可拖曳到螢幕任意位置；展開面板會依空間自動向上或向下開啟。
- **Adobe 風格拾色器**：彩度／明度方塊、色相帶、十六進位輸入、不透明度滑桿與常用色側欄；畫筆、圖形、文字皆可自訂透明度。
- **繪圖工具**：畫筆（圓形／矩形筆尖，可調半徑與長寬）、矩形、橢圓、三角形、箭頭、直線、文字、橡皮擦（物件／像素）、圖片與區域截圖；按住 `Alt` 可繪製正圖形。
- **圖片庫**：一次匯入多張圖片、在檔案總管開啟圖片庫資料夾、單張或批次「另存為」、多選、以及自訂分組。
- **畫板庫**：儲存畫板快照，支援多選召喚、命名、置頂、刪除，並可自訂分組。
- **區域截圖**：框選螢幕後直接存入圖片庫。
- **匯出**：PNG 或 PDF、透明或目前螢幕背景；匯出時畫板暫時隱藏，讓匯出頁面永遠在最上層。
- **真實佔屏尺寸**：全屏／半屏／四分之一屏按螢幕「面積」計算（邊長比 1 / 0.707 / 0.5），並補償透明邊框內距。
- **全域快捷鍵**可在設定中錄入修改；安裝時可選擇繁體中文／英文介面。
- **托盤常駐**啟動、桌面與開始功能表捷徑，以及與安裝包同目錄的一鍵卸載包。

<img width="700" height="625" alt="image" src="https://github.com/user-attachments/assets/394f0ed0-8d65-4693-8feb-1abb2473384f" style="zoom:50%;" />
<img width="482" height="355" alt="image" src="https://github.com/user-attachments/assets/bf550a1a-f14f-4f97-8a96-86fe5b14d601" style="zoom:50%;" />
<img width="883" height="792" alt="image" src="https://github.com/user-attachments/assets/cc65db59-9323-4842-af15-e031d6fb1fbe" style="zoom:50%;" />





### 系統需求

- Windows 10 / 11 x64（於 Windows 10 組建 19045 建置與驗證）。
- 不需另行安裝執行環境，Electron 已隨安裝包附上。

### 安裝

1. 至 [Releases](https://github.com/zk0721/QuickBoard/releases) 下載 `QuickBoard-Setup.exe`。
2. 執行安裝包，**第一頁即選擇顯示語言**（繁體中文／English），首次啟動套用，日後可在設定中更改。
3. 選擇安裝目錄後，會在所選路徑下**自動建立 `QuickBoard` 資料夾**，所有檔案安裝於其中，並建立桌面與開始功能表捷徑。
4. 安裝完成後程式僅駐留系統托盤，不會自動開啟視窗。
5. 若要解除安裝，執行與安裝包同目錄的 `QuickBoard-Uninstall.exe`（或使用 Windows「應用程式與功能」）。



### 快速上手

- 左鍵點擊托盤圖示（Open Client），或在托盤右鍵選單選擇「召喚新畫板」以顯示全新畫板。
- 滑鼠移到懸浮工具列即可操作；透明區域的滑鼠事件會穿透到下方畫板。
- 用畫筆繪製、選顏色，或展開「圖形」「工具參數」「擴展欄」使用更多指令；滑鼠停在工具上會顯示名稱與單鍵快捷鍵。
- 在畫板空白處按 `Ctrl` + 左鍵拖曳可移動無邊框視窗；拖曳邊緣與四角可改變尺寸。
- 「暫隱畫板」保留內容並原樣恢復；「關閉畫板」會詢問是否保留更改，選擇保留會存入畫板庫。
- 完整說明請見程式內「使用說明」（托盤選單亦可開啟）。

### 工具與面板

| 區域         | 內容                                                         |
| ------------ | ------------------------------------------------------------ |
| 主工具列     | 畫筆、文字、橡皮擦、區域截圖、圖形擴展欄、拾色器、工具參數、復原／重做、擴展欄 |
| 圖形擴展欄   | 矩形、橢圓、三角形、箭頭、直線；`Alt` 可畫正圖形與 45° 直線  |
| Adobe 拾色器 | 彩度／明度方塊、色相帶、十六進位輸入、不透明度、常用色側欄   |
| 工具參數     | 線寬、填滿、字級、筆尖形狀（圓形／矩形）與尺寸、透明度       |
| 擴展欄       | 清空、匯出、圖片庫、畫板庫、使用說明、設定、關閉             |
| 圖片庫       | 匯入、開啟圖片庫資料夾、單張／批次另存為、多選、刪除、命名、自訂分組 |
| 畫板庫       | 多選、召喚、命名、置頂、刪除、自訂分組                       |

<img width="938" height="766" alt="image" src="https://github.com/user-attachments/assets/3a5b8059-3288-42ff-9f55-09fbc21998a7" style="zoom:25%;" />
<img width="1059" height="767" alt="image" src="https://github.com/user-attachments/assets/543607b4-f673-496e-aa9d-7870e44b47d9" />




### 快捷鍵

全域快捷鍵（可在設定中修改）：

| 動作                 | 預設值               |
| -------------------- | -------------------- |
| 暫隱／恢復畫板       | `Ctrl+Shift+Alt+Z`   |
| 關閉畫板（詢問保留） | `Ctrl+Shift+Alt+Esc` |
| 清空畫板             | `Ctrl+Shift+Alt+E`   |
| 匯出畫板             | `Ctrl+Shift+Alt+P`   |
| 開啟設定             | `Ctrl+Shift+Alt+S`   |

畫板取得焦點時的單鍵工具快捷鍵：`P` 畫筆、`R` 矩形、`O` 橢圓、`G` 三角形、`A` 箭頭、`L` 直線、`T` 文字、`E` 橡皮擦、`I` 圖片、`C` 區域截圖。

其他：`Ctrl+Z` 復原、`Ctrl+Shift+Z` 重做、`[` / `]` 調整圖層、`Delete` 刪除選取、`U` 解鎖選取物件、空白鍵 + 拖曳平移、`Ctrl` + 滾輪或 `Ctrl +/-` 縮放、`Ctrl+0` 重設視角、`Esc` 取消選取。

### 技術棧

Electron 30 · TypeScript（strict）· Vite 5 · React 18 · Zustand 4 · electron-store 8 · jsPDF 2 · electron-builder 24（NSIS、x64）。

以自訂 `quickboard://` 協定提供渲染頁；主程序負責視窗、托盤、快捷鍵與 IPC 服務；畫布引擎由插件式工具註冊表驅動。

### 專案結構

```
src/
  main/          視窗、IPC、托盤、快捷鍵、服務
  preload/       白名單 contextBridge API
  renderer/      畫板、工具列、圖片庫、畫板庫、設定、匯出、使用說明
  shared/        型別、IPC 通道、常數、預設值
build/           installer.nsh、uninstaller.nsi、圖示
scripts/         copy-installer.js、make-uninstaller.js
```

### 開發

```bash
npm install
npm run dev        # Vite 開發伺服器 + Electron 熱重載
npm run typecheck  # 渲染層與主程序型別檢查
npm run build      # 型別檢查、編譯主程序、建置渲染層
npm run dist       # 建置 + NSIS 安裝包 + 複製安裝包／產生卸載包
```

`npm run dist` 會在專案根目錄產生 `QuickBoard-Setup.exe` 與 `QuickBoard-Uninstall.exe`（`release/` 內另有 `QuickBoard-1.0.0-x64.exe`）。執行檔、`dist/`、`dist-electron/`、`release/` 與 `node_modules/` 皆已被 git 忽略，請將安裝包上傳至 GitHub Release 而非提交至儲存庫。

### 注意事項

- 僅支援 Windows；透明無邊框視窗依賴 Windows 的 `WS_EX_TOPMOST` 與分層視窗行為。
- 筆畫與圖形在繪製完成 1 秒後自動鎖定，右鍵選取後按 `U` 可解鎖（可在設定中調整或關閉）。
- 結束程式請使用托盤選單的「結束」；關閉視窗不會終止托盤常駐程序。

### 授權

MIT

