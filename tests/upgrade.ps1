# Disposable GitHub-hosted runner only. Never use a real browser profile.
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
if (!$IsWindows -or $env:GITHUB_ACTIONS -ne 'true' -or $env:RUNNER_ENVIRONMENT -ne 'github-hosted') { throw 'Fresh Windows runner required.' }
$dir = Join-Path $env:LOCALAPPDATA 'Programs\UniqueOSS\Vey'
$profileDir = Join-Path $env:APPDATA 'Vey'
$reg = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\UniqueOSS.Vey'
if ((Test-Path $dir) -or (Test-Path $profileDir) -or (Test-Path $reg)) { throw 'Unexpected previous installation.' }
. ./tests/window.ps1

function Install-BrowserBuild([string]$File,[string]$Digest) {
  if (!$Digest -or (Get-FileHash $File -Algorithm SHA256).Hash -ne $Digest) { throw 'Unexpected installer SHA256.' }
  $process = Start-Process -FilePath $File -ArgumentList '/S' -PassThru
  if (!$process.WaitForExit(90000) -or $process.ExitCode -ne 0) { throw 'Install did not complete successfully.' }
}
$old = Join-Path $env:RUNNER_TEMP 'Vey-Setup.exe'
Invoke-WebRequest 'https://github.com/uniqueopensource/Vey/releases/download/v0.1.1/Vey-Setup.exe' -OutFile $old
Install-BrowserBuild $old 'bbfb02afb71d32e64cf7c075899e4ab197d136b1d30fe9249b344c93f496e3b4'
if ((Get-ItemProperty $reg).DisplayName -ne 'Vey' -or !(Test-Path "$dir\Vey.exe")) { throw 'Missing previous version.' }
$state = Join-Path $profileDir 'state.json'
New-Item -Type Directory -Path $profileDir -Force | Out-Null
'{"bookmarks":[{"title":"Upgrade test","url":"https://example.com/"}],"settings":{"theme":"dark","connector":false}}' | Set-Content $state -Encoding utf8NoBOM
$expected = (Get-Content ./out/SHA256SUMS.txt | Where-Object { $_ -match '  U-Browser-Setup\.exe$' }) -replace '  .*',''
Install-BrowserBuild "$PWD\out\U-Browser-Setup.exe" $expected
$app = Get-ItemProperty $reg
if ($app.DisplayName -ne 'U Browser' -or $app.DisplayVersion -ne '0.2.0' -or (Test-Path "$dir\Vey.exe")) { throw 'Upgrade registration mismatch.' }
if (!(Test-Path "$dir\vey-mcp.exe")) { throw 'Connector disappeared.' }
foreach ($folder in @('Programs','Desktop')) {
  $location=[Environment]::GetFolderPath($folder)
  if (!(Test-Path "$location\U Browser.lnk") -or (Test-Path "$location\Vey.lnk")) { throw "Unexpected shortcut in $folder" }
}
Test-VeyWindow "$dir\UBrowser.exe"
$saved = Get-Content -Raw $state | ConvertFrom-Json
if ($saved.bookmarks[0].title -ne 'Upgrade test' -or $saved.settings.theme -ne 'dark' -or $saved.settings.connector) { throw 'Profile changed unexpectedly.' }
Write-Output 'PASS Vey 0.1.1 to U Browser 0.2.0 upgrade, shortcuts, connector, bookmarks, theme and clean startup'
$remove = Start-Process "$dir\Uninstall.exe" -ArgumentList '/S' -PassThru
if (!$remove.WaitForExit(45000) -or $remove.ExitCode) { throw 'Uninstall failed.' }
for ($i=0;$i -lt 125 -and ((Test-Path $dir) -or (Test-Path $reg));$i++) { Start-Sleep -Milliseconds 200 }
if ((Test-Path $reg) -or (Test-Path "$dir\UBrowser.exe") -or !(Test-Path $state)) { throw 'Uninstall left the app installed or deleted user data.' }
Write-Output 'PASS uninstall of upgraded browser preserves profile'
