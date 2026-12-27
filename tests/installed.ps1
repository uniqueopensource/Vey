# Run only on a fresh GitHub-hosted Windows runner.
$ErrorActionPreference='Stop'
if ($env:GITHUB_ACTIONS -ne 'true' -or $env:RUNNER_ENVIRONMENT -ne 'github-hosted' -or !$IsWindows) { throw 'Requires a disposable GitHub-hosted Windows VM.' }
$install=Join-Path $env:LOCALAPPDATA 'Programs\UniqueOSS\Vey'
$reg='HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\UniqueOSS.Vey'
if ((Test-Path $install) -or (Test-Path $reg) -or (Test-Path "$env:APPDATA\Vey")) { throw 'Vey already present.' }
function Start-VeyInstaller([string]$Path) {
  $p=Start-Process -FilePath $Path -ArgumentList '/S' -PassThru
  if (!$p.WaitForExit(90000)) { $p.Kill($true); throw 'Installer timeout.' }
  if ($p.ExitCode -ne 0) { throw "Installer failed $($p.ExitCode)." }
}
function Test-VeyWindow([string]$Path) {
  $p=Start-Process -FilePath $Path -WorkingDirectory (Split-Path $Path) -PassThru
  try {
    for ($i=0; $i -lt 100; $i++) {
      Start-Sleep -Milliseconds 200
      $p.Refresh()
      if ($p.HasExited) { throw "Early exit $($p.ExitCode)." }
      if ($p.MainWindowHandle -ne 0 -and $p.MainWindowTitle -like '*Vey') { break }
    }
    if ($p.MainWindowHandle -eq 0 -or $p.MainWindowTitle -notlike '*Vey') { throw "No browser window. Title was $($p.MainWindowTitle)" }
    Write-Host "PASS window opened from $Path"
    if (!$p.CloseMainWindow() -or !$p.WaitForExit(15000) -or $p.ExitCode -ne 0) { throw 'Browser did not close cleanly.' }
  } finally { if (!$p.HasExited) { $p.Kill($true) } }
}
Start-VeyInstaller "$PWD\out\Vey-Setup.exe"
if (!(Test-Path $reg) -or !(Test-Path "$install\Uninstall.exe")) { throw 'Missing registration.' }
node pack/verify.mjs $install
if ($LASTEXITCODE) { throw 'Installed app failed verification.' }
Test-VeyWindow "$install\Vey.exe"
Start-VeyInstaller "$install\Uninstall.exe"
for ($i=0;$i -lt 150 -and ((Test-Path $install) -or (Test-Path $reg));$i++) { Start-Sleep -Milliseconds 200 }
if ((Test-Path $reg) -or (Test-Path $install)) { throw 'Incomplete uninstall.' }
Write-Host 'PASS installer, startup, graceful exit and uninstall'
Push-Location out
try {
  Copy-Item Vey\vey-mcp.exe .
  7z a -tzip -mx=5 -bso0 Vey-Portable.zip Vey
  if ($LASTEXITCODE) { throw 'ZIP creation failed.' }
  7z x -bso0 Vey-Portable.zip -owork/check
  if ($LASTEXITCODE) { throw 'ZIP extraction failed.' }
  Test-VeyWindow "$PWD\work\check\Vey\Vey.exe"
} finally { Pop-Location }
if (Test-Path pack\packages.ps1) { .\pack\packages.ps1 }
Push-Location out
try {
  $hashes=Get-ChildItem -File | Where-Object { $_.Extension -in @('.zip','.exe','.json','.tgz','.nupkg','.mcpb','.vsix') } | Sort-Object Name | ForEach-Object { (Get-FileHash $_.FullName -Algorithm SHA256).Hash.ToLower()+'  '+$_.Name }
  $hashes | Set-Content -Encoding ascii SHA256SUMS.txt
  Write-Host ($hashes -join [Environment]::NewLine)
} finally { Pop-Location }
