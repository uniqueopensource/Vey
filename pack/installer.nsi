Unicode true
!include "MUI2.nsh"
!include "x64.nsh"
!ifndef STAGE
  !error "Set STAGE to the absolute path containing the Vey folder"
!endif
Name "Vey"
OutFile "${STAGE}\Vey-Setup.exe"
RequestExecutionLevel user
InstallDir "$LOCALAPPDATA\Programs\UniqueOSS\Vey"
SetCompressor /SOLID zlib
ShowInstDetails nevershow
ShowUninstDetails nevershow
BrandingText "UniqueOSS"
VIProductVersion "0.1.1.0"
VIAddVersionKey "ProductName" "Vey"
VIAddVersionKey "CompanyName" "UniqueOSS"
VIAddVersionKey "FileVersion" "0.1.1"
VIAddVersionKey "FileDescription" "Vey Browser Setup"
VIAddVersionKey "LegalCopyright" "Copyright 2026 UniqueOSS"
!define MUI_ICON "Vey.ico"
!define MUI_UNICON "Vey.ico"
!define MUI_WELCOMEPAGE_TITLE "Install Vey"
!define MUI_WELCOMEPAGE_TEXT "Vey is a browser with a separate workspace for AI assistants.$\r$\n$\r$\nSetup installs Vey for your Windows account. Your default browser stays the same.$\r$\n$\r$\nClose Vey and its connected assistants before installing an update."
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_INSTFILES
!define MUI_FINISHPAGE_RUN "$INSTDIR\Vey.exe"
!define MUI_FINISHPAGE_RUN_TEXT "Open Vey"
!insertmacro MUI_PAGE_FINISH
!define MUI_UNCONFIRMPAGE_TEXT_TOP "Vey will be removed from this computer. Your browsing data and preferences in the Vey profile will remain on this computer. To remove browsing data, use Clear browsing data in Settings before uninstalling."
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "English"

Function .onInit
  ${IfNot} ${RunningX64}
    MessageBox MB_OK|MB_ICONSTOP "Vey requires 64-bit Windows."
    Abort
  ${EndIf}
  StrCpy $INSTDIR "$LOCALAPPDATA\Programs\UniqueOSS\Vey"
FunctionEnd

Section
  SetShellVarContext current
  SetOutPath "$INSTDIR"
  File /r "${STAGE}\Vey\*"
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  CreateShortcut "$SMPROGRAMS\Vey.lnk" "$INSTDIR\Vey.exe"
  CreateShortcut "$DESKTOP\Vey.lnk" "$INSTDIR\Vey.exe"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\UniqueOSS.Vey" "DisplayName" "Vey"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\UniqueOSS.Vey" "Publisher" "UniqueOSS"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\UniqueOSS.Vey" "DisplayVersion" "0.1.1"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\UniqueOSS.Vey" "DisplayIcon" "$INSTDIR\Vey.exe"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\UniqueOSS.Vey" "UninstallString" '"$INSTDIR\Uninstall.exe"'
  WriteRegDWORD HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\UniqueOSS.Vey" "NoModify" 1
  WriteRegDWORD HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\UniqueOSS.Vey" "NoRepair" 1
SectionEnd

Section "Uninstall"
  SetShellVarContext current
  IfFileExists "$INSTDIR\Vey.exe" 0 doneCheck
  ClearErrors
  Delete "$INSTDIR\Vey.exe"
  IfErrors 0 doneCheck
  MessageBox MB_OK|MB_ICONEXCLAMATION "Close Vey before uninstalling."
  Abort
  doneCheck:
  !include "${STAGE}\uninstall-files.nsh"
  Delete "$INSTDIR\Uninstall.exe"
  Delete "$SMPROGRAMS\Vey.lnk"
  Delete "$DESKTOP\Vey.lnk"
  DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\UniqueOSS.Vey"
  RMDir "$INSTDIR"
SectionEnd
