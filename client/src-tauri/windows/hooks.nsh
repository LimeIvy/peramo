!define PERAMO_WINDOWS_HOOK_DIR "${__FILEDIR__}"

!macro NSIS_HOOK_PREINSTALL
  Push $0
  Push $1
  InitPluginsDir
  File "/oname=$PLUGINSDIR\peramo-install-vc-runtime.ps1" "${PERAMO_WINDOWS_HOOK_DIR}\install-vc-runtime.ps1"

  ; Sysnative lets the x86 setup launch 64-bit PowerShell to inspect the x64 runtime.
  StrCpy $0 "$WINDIR\Sysnative\WindowsPowerShell\v1.0\powershell.exe"
  ${IfNot} ${FileExists} "$0"
    StrCpy $0 "$SYSDIR\WindowsPowerShell\v1.0\powershell.exe"
  ${EndIf}
  DetailPrint "Checking the Microsoft Visual C++ x64 runtime..."
  nsExec::ExecToStack '"$0" -NoProfile -NonInteractive -ExecutionPolicy Bypass -File "$PLUGINSDIR\peramo-install-vc-runtime.ps1"'
  Pop $0
  Pop $1
  DetailPrint "$1"

  ${If} $0 == "3010"
    SetRebootFlag true
  ${ElseIf} $0 != "0"
    Pop $1
    Pop $0
    SetErrorLevel 1
    Abort "The Microsoft Visual C++ x64 runtime could not be installed. Check the setup details and try again."
  ${EndIf}
  Pop $1
  Pop $0
!macroend
