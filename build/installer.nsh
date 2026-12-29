; QuickBoard NSIS customizations (loaded via nsis.include).
; 1) Language selection is the FIRST page (customWelcomePage).
; 2) After the directory page, a confirmation page appends a QuickBoard folder
;    to the chosen path and creates it before any file is installed.
; 3) The chosen language is handed to the app on first launch.
; Installer-only: the uninstaller build must not see unused page functions
; (makensis treats "function not referenced" warnings as errors).

!ifndef BUILD_UNINSTALLER

!include "nsDialogs.nsh"

Var QBLanguageDialog
Var QBFolderDialog
Var QBRadioZh
Var QBRadioEn
Var QBSelectedLanguage

; ---------------------------------------------------------------------------
; Language page — shown before the welcome/directory pages.
; ---------------------------------------------------------------------------
Function QuickBoardLanguagePage
  nsDialogs::Create 1018
  Pop $QBLanguageDialog
  ${If} $QBLanguageDialog == error
    Abort
  ${EndIf}

  ${NSD_CreateLabel} 0 0 100% 20u "QuickBoard — Choose display language / 選擇顯示語言"
  Pop $0
  ${NSD_CreateLabel} 0 16u 100% 12u "Used on first launch; can be changed later in Settings."
  Pop $0

  ${NSD_CreateRadioButton} 0 36u 100% 12u "繁體中文 (Traditional Chinese)"
  Pop $QBRadioZh
  ${NSD_CreateRadioButton} 0 54u 100% 12u "English"
  Pop $QBRadioEn

  ${If} $QBSelectedLanguage == "en"
    ${NSD_SetState} $QBRadioEn ${BST_CHECKED}
  ${Else}
    ${NSD_SetState} $QBRadioZh ${BST_CHECKED}
  ${EndIf}
  nsDialogs::Show
FunctionEnd

Function QuickBoardLanguagePageLeave
  ${NSD_GetState} $QBRadioEn $0
  ${If} $0 == ${BST_CHECKED}
    StrCpy $QBSelectedLanguage "en"
  ${Else}
    StrCpy $QBSelectedLanguage "zh-TW"
  ${EndIf}
FunctionEnd

; ---------------------------------------------------------------------------
; Folder confirmation page — shown right after the directory page.
; ---------------------------------------------------------------------------
Function QuickBoardFolderPage
  nsDialogs::Create 1018
  Pop $QBFolderDialog
  ${If} $QBFolderDialog == error
    Abort
  ${EndIf}

  ${NSD_CreateLabel} 0 0 100% 20u "QuickBoard — Installation folder / 安裝資料夾"
  Pop $0
  ${NSD_CreateLabel} 0 20u 100% 24u "A QuickBoard folder will be created inside the path you selected, and all program files will be installed there."
  Pop $0
  ${NSD_CreateLabel} 0 50u 100% 12u "選取的路徑下會自動建立 QuickBoard 資料夾，所有內容安裝於其中。"
  Pop $0
  nsDialogs::Show
FunctionEnd

Function QuickBoardFolderPageLeave
  ; Append \QuickBoard to the chosen directory unless it is already the name.
  StrCpy $2 $INSTDIR "" -10
  ${If} $2 != "QuickBoard"
    StrCpy $INSTDIR "$INSTDIR\QuickBoard"
  ${EndIf}
  CreateDirectory "$INSTDIR"
FunctionEnd

!macro customInit
  StrCpy $QBSelectedLanguage "zh-TW"
!macroend

; Language selection at the very beginning of the installer.
!macro customWelcomePage
  Page custom QuickBoardLanguagePage QuickBoardLanguagePageLeave
!macroend

; Path folder creation happens as soon as the directory choice is confirmed.
!macro customPageAfterChangeDir
  Page custom QuickBoardFolderPage QuickBoardFolderPageLeave
!macroend

!macro customInstall
  ; Visible data folders: one under the installation folder, one in userData.
  CreateDirectory "$INSTDIR\library"
  CreateDirectory "$APPDATA\QuickBoard\library"
  CreateDirectory "$APPDATA\QuickBoard\boards"

  ; Hand the selected language to the app on its first launch.
  CreateDirectory "$APPDATA\QuickBoard"
  FileOpen $1 "$APPDATA\QuickBoard\install-language.txt" w
  ${If} $1 != ""
    FileWrite $1 $QBSelectedLanguage
    FileClose $1
  ${EndIf}
!macroend

!endif
