# Rebuild Vey for Windows x64. The output path must be new.
[CmdletBinding()]
param([string]$OutputFolder = (Join-Path $PSScriptRoot "out"), [string]$Makensis = "makensis.exe")
$ErrorActionPreference = "Stop"
$OutputFolder = [System.IO.Path]::GetFullPath($OutputFolder)
if (Test-Path -LiteralPath $OutputFolder) { throw "Please choose a new OutputFolder." }
$null = New-Item -Type Directory -Path $OutputFolder
$work = Join-Path $OutputFolder "work"
$null = New-Item -Type Directory -Path $work
$oldGoOs = $env:GOOS
$oldGoArch = $env:GOARCH
$oldMcp = $env:VEY_MCP
function Assert-VeyExit([string]$Action) {
  if ($LASTEXITCODE -ne 0) { throw "$Action failed with exit $LASTEXITCODE." }
}
Push-Location $PSScriptRoot
try {
  $archive = Join-Path $work "electron.zip"
  $runtime = Join-Path $work "runtime"
  $bridge = Join-Path $work "vey-mcp.exe"
  $target = Join-Path $OutputFolder "Vey"
  $uri = "https://github.com/electron/electron/releases/download/v45.8.2/electron-v45.8.2-win32-x64.zip"
  Invoke-WebRequest -Uri $uri -OutFile $archive
  if ((Get-FileHash $archive -Algorithm SHA256).Hash -ne "995589212d0daceb6e37e828dcc565765c343aba9bf2b7acbc4f912c8b1be3b3") { throw "The Electron download failed validation." }
  Expand-Archive -Path $archive -DestinationPath $runtime
  npm.cmd ci --prefix pack --ignore-scripts --no-audit --no-fund
  Assert-VeyExit "Package restore"
  node --test tests/logic.test.cjs
  Assert-VeyExit "Logic tests"
  $env:GOOS="windows"
  $env:GOARCH="amd64"
  Push-Location bridge
  try {
    go test -buildvcs=false ./...
    Assert-VeyExit "Bridge tests"
    go build -buildvcs=false -trimpath -ldflags="-s -w" -o $bridge .
    Assert-VeyExit "Bridge build"
  } finally { Pop-Location }
  $env:VEY_MCP=$bridge
  $testProcess=Start-Process -FilePath (Join-Path $runtime "electron.exe") -WorkingDirectory $PSScriptRoot -ArgumentList "tests/ui.cjs" -PassThru -Wait
  if ($testProcess.ExitCode -ne 0) { throw "UI tests failed." }
  node pack/build.mjs $runtime $target $bridge
  Assert-VeyExit "App build"
  node pack/verify.mjs $target
  Assert-VeyExit "App checks"
  & $Makensis "/DSTAGE=$OutputFolder" "pack/installer.nsi"
  Assert-VeyExit "Installer build"
  Get-FileHash -Algorithm SHA256 -LiteralPath (Join-Path $OutputFolder "Vey-Setup.exe")
} finally {
  $env:GOOS=$oldGoOs
  $env:GOARCH=$oldGoArch
  $env:VEY_MCP=$oldMcp
  Pop-Location
}
