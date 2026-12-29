; QuickBoard one-click uninstaller.
; Compiled by scripts/make-uninstaller.js into QuickBoard-Uninstall.exe,
; placed next to QuickBoard-Setup.exe.
; It locates the installed QuickBoard via the Windows Uninstall registry keys
; and runs the official NSIS uninstaller quietly.

Unicode true
SilentInstall silent
Name "QuickBoard Uninstaller"
OutFile "QuickBoard-Uninstall.exe"
RequestExecutionLevel user

!define UNINST_KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall"

Function .onInit
  MessageBox MB_YESNO|MB_ICONQUESTION "Uninstall QuickBoard from this computer?" IDYES proceed
  Quit
  proceed:
FunctionEnd

Section "Remove QuickBoard"
  StrCpy $R9 ""

  StrCpy $R0 0
  cuLoop:
    EnumRegKey $R1 HKCU "${UNINST_KEY}" $R0
    StrCmp $R1 "" cuDone
    ReadRegStr $R2 HKCU "${UNINST_KEY}\$R1" "DisplayName"
    StrCpy $R4 $R2 10
    StrCmp $R4 "QuickBoard" cuFound cuNext
    cuFound:
      ReadRegStr $R3 HKCU "${UNINST_KEY}\$R1" "QuietUninstallString"
      StrCmp $R3 "" 0 cuHave
      ReadRegStr $R3 HKCU "${UNINST_KEY}\$R1" "UninstallString"
      StrCmp $R3 "" cuNext
      StrCpy $R3 '$R3 /S'
    cuHave:
      StrCpy $R9 $R3
      Goto runIt
    cuNext:
      IntOp $R0 $R0 + 1
      Goto cuLoop
  cuDone:

  StrCpy $R0 0
  lmLoop:
    EnumRegKey $R1 HKLM "${UNINST_KEY}" $R0
    StrCmp $R1 "" lmDone
    ReadRegStr $R2 HKLM "${UNINST_KEY}\$R1" "DisplayName"
    StrCpy $R4 $R2 10
    StrCmp $R4 "QuickBoard" lmFound lmNext
    lmFound:
      ReadRegStr $R3 HKLM "${UNINST_KEY}\$R1" "QuietUninstallString"
      StrCmp $R3 "" 0 lmHave
      ReadRegStr $R3 HKLM "${UNINST_KEY}\$R1" "UninstallString"
      StrCmp $R3 "" lmNext
      StrCpy $R3 '$R3 /S'
    lmHave:
      StrCpy $R9 $R3
      Goto runIt
    lmNext:
      IntOp $R0 $R0 + 1
      Goto lmLoop
  lmDone:

  runIt:
    StrCmp $R9 "" notFound
    ExecWait '$R9' $0
    MessageBox MB_OK|MB_ICONINFORMATION "QuickBoard has been uninstalled."
    Quit

  notFound:
    MessageBox MB_OK|MB_ICONEXCLAMATION "No QuickBoard installation was found on this computer."
SectionEnd
