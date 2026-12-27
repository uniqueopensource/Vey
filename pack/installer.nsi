Unicode true
!include "MUI2.nsh"
!include "x64.nsh"
!ifndef STAGE
  !error "Set STAGE to the absolute path containing the UBrowser folder"
!endif
Name "U Browser"
OutFile "${STAGE}\U-Browser-Setup.exe"
RequestExecutionLevel user
InstallDir "$LOCALAPPDATA\Programs\UniqueOSS\Vey"
SetCompressor /SOLID zlib
ShowInstDetails nevershow
ShowUninstDetails nevershow
BrandingText "UniqueOSS"
VIProductVersion "0.2.0.0"
VIAddVersionKey "ProductName" "U Browser"
VIAddVersionKey "CompanyName" "UniqueOSS"
VIAddVersionKey "FileVersion" "0.2.0"
VIAddVersionKey "FileDescription" "U Browser Setup"
VIAddVersionKey "LegalCopyright" "Copyright 2026 UniqueOSS"
!define MUI_ICON "Vey.ico"
!define MUI_UNICON "Vey.ico"
!define MUI_WELCOMEPAGE_TITLE "Install U Browser"
!define MUI_WELCOMEPAGE_TEXT "U Browser has chat and direct controls for AI assistants.$\r$\n$\r$\nSetup installs U Browser for your Windows account. Your default browser stays the same.$\r$\n$\r$\nClose U Browser and its connected assistants before installing an update."
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_INSTFILES
!define MUI_FINISHPAGE_RUN "$INSTDIR\UBrowser.exe"
!define MUI_FINISHPAGE_RUN_TEXT "Open U Browser"
!insertmacro MUI_PAGE_FINISH
!define MUI_UNCONFIRMPAGE_TEXT_TOP "U Browser will be removed from this computer. Your browsing data and preferences in the browser profile will remain on this computer. To remove browsing data, use Clear browsing data in Settings before uninstalling."
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "English"

Function .onInit
  ${IfNot} ${RunningX64}
    MessageBox MB_OK|MB_ICONSTOP "U Browser requires 64-bit Windows."
    Abort
  ${EndIf}
  StrCpy $INSTDIR "$LOCALAPPDATA\Programs\UniqueOSS\Vey"
FunctionEnd

Section
  SetShellVarContext current
  SetOutPath "$INSTDIR"
  ReadRegStr $0 HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\UniqueOSS.Vey" "DisplayName"
  ${If} $0 == "Vey"
    ClearErrors
    Delete "$INSTDIR\Vey.exe"
    ${If} ${Errors}
      MessageBox MB_OK|MB_ICONSTOP "Close the old browser before upgrading." /SD IDOK
      Abort
    ${EndIf}
    Delete "$SMPROGRAMS\Vey.lnk"
    Delete "$DESKTOP\Vey.lnk"
  ${EndIf}
  File /r "${STAGE}\UBrowser\*"
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  CreateShortcut "$SMPROGRAMS\U Browser.lnk" "$INSTDIR\UBrowser.exe"
  CreateShortcut "$DESKTOP\U Browser.lnk" "$INSTDIR\UBrowser.exe"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\UniqueOSS.Vey" "DisplayName" "U Browser"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\UniqueOSS.Vey" "Publisher" "UniqueOSS"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\UniqueOSS.Vey" "DisplayVersion" "0.2.0"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\UniqueOSS.Vey" "DisplayIcon" "$INSTDIR\UBrowser.exe"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\UniqueOSS.Vey" "UninstallString" '"$INSTDIR\Uninstall.exe"'
  WriteRegDWORD HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\UniqueOSS.Vey" "NoModify" 1
  WriteRegDWORD HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\UniqueOSS.Vey" "NoRepair" 1
SectionEnd

Section "Uninstall"
  SetShellVarContext current
  IfFileExists "$INSTDIR\UBrowser.exe" 0 doneCheck
  ClearErrors
  Delete "$INSTDIR\UBrowser.exe"
  IfErrors 0 doneCheck
  MessageBox MB_OK|MB_ICONEXCLAMATION "Close U Browser before uninstalling."
  Abort
  doneCheck:
  !include "${STAGE}\uninstall-files.nsh"
  Delete "$INSTDIR\Uninstall.exe"
  Delete "$SMPROGRAMS\U Browser.lnk"
  Delete "$DESKTOP\U Browser.lnk"
  DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\UniqueOSS.Vey"
  RMDir "$INSTDIR"
SectionEnd
