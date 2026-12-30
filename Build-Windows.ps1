# Rebuild U Browser for Windows x64. The output path must be new.
[CmdletBinding()]
param([string]$OutputFolder = (Join-Path $PSScriptRoot "out"), [string]$Makensis = "makensis.exe")
$ErrorActionPreference = "Stop"
$OutputFolder = [System.IO.Path]::GetFullPath($OutputFolder)
if (Test-Path -LiteralPath $OutputFolder) { throw "Please choose a new OutputFolder." }
$null = New-Item -Type Directory -Path $OutputFolder
$work = Join-Path $OutputFolder "work"
$null = New-Item -Type Directory -Path $work
$oldReport = $env:VEY_UI_REPORT
$oldSites = $env:VEY_SITES
$oldBench = $env:VEY_BENCH
$oldCodex = $env:VEY_CODEX
$oldMcp = $env:VEY_MCP
function Assert-VeyExit([string]$Action) {
  if ($LASTEXITCODE -ne 0) { throw "$Action failed with exit $LASTEXITCODE." }
}
Push-Location $PSScriptRoot
try {
  $archive = Join-Path $work "electron.zip"
  $runtime = Join-Path $work "runtime"
  $bridge = Join-Path $work "vey-mcp.exe"
  $target = Join-Path $OutputFolder "UBrowser"
  $uri = "https://github.com/electron/electron/releases/download/v45.8.2/electron-v45.8.2-win32-x64.zip"
  Invoke-WebRequest -Uri $uri -OutFile $archive
  if ((Get-FileHash $archive -Algorithm SHA256).Hash -ne "995589212d0daceb6e37e828dcc565765c343aba9bf2b7acbc4f912c8b1be3b3") { throw "The Electron download failed validation." }
  Expand-Archive -Path $archive -DestinationPath $runtime
  npm.cmd ci --prefix pack --ignore-scripts --no-audit --no-fund
  Assert-VeyExit "Package restore"
  node pack/editors.cjs
  Assert-VeyExit 'Prepare local document tools'
  node --test tests/logic.test.cjs
  Assert-VeyExit "Logic tests"
  Push-Location bridge
  try {
    cargo fmt --check
    Assert-VeyExit "Rust format"
    cargo clippy --locked --all-targets -- -D warnings
    Assert-VeyExit "Rust lint"
    cargo test --locked --release
    Assert-VeyExit "Rust command and protocol tests"
    cargo build --release --locked
    Assert-VeyExit "Rust build"
    rustup target add wasm32-unknown-unknown
    Assert-VeyExit "Rust WebAssembly target"
    cargo build --lib --target wasm32-unknown-unknown --release --locked
    Assert-VeyExit "Embedded Rust command engine"
    Copy-Item 'target\wasm32-unknown-unknown\release\vey_mcp.wasm' '..\app\commands.wasm' -Force
    Copy-Item -LiteralPath 'target\release\vey-mcp.exe' -Destination $bridge
  } finally { Pop-Location }
  $env:VEY_CODEX=$null
  if ($env:GITHUB_ACTIONS -eq 'true' -and $env:RUNNER_ENVIRONMENT -eq 'github-hosted') {
    $env:VEY_CODEX=node -e "require('./app/codex.cjs').install(process.argv[1],new AbortController().signal).then(console.log)" $work
    Assert-VeyExit 'Codex integration test runtime'
    if (!(Test-Path -LiteralPath $env:VEY_CODEX)) { throw 'Missing Codex' }
  }
  $env:VEY_MCP=$bridge
  $env:VEY_UI_REPORT=Join-Path $work 'ui.json'
  $env:VEY_BENCH=Join-Path $OutputFolder 'benchmark.json'
  foreach ($suite in @('ui','benchmark')) {
    $testProcess=Start-Process -FilePath (Join-Path $runtime 'electron.exe') -WorkingDirectory $PSScriptRoot -ArgumentList "tests/$suite.cjs" -PassThru
    if (!$testProcess.WaitForExit(220000)) { $testProcess.Kill($true); throw "$suite timed out." }
    $file=if ($suite -eq 'ui') { $env:VEY_UI_REPORT } else { $env:VEY_BENCH }
    $report=Get-Content -Raw -LiteralPath $file
    Write-Host $report
    if ($testProcess.ExitCode -ne 0) { throw "$suite failed." }
  }
  $ui=Get-Content -Raw $env:VEY_UI_REPORT | ConvertFrom-Json
  $data=Get-Content -Raw $env:VEY_BENCH | ConvertFrom-Json
  if (!$ui.complete -or $ui.passed -lt 95 -or $data.rows.Count -ne 9) { throw 'Incomplete test report.' }
  $data | Add-Member -NotePropertyName form -NotePropertyValue $ui.timings
  $data | ConvertTo-Json -Depth 8 | Set-Content -Encoding utf8NoBOM $env:VEY_BENCH
  .\pack\runtime.ps1 -Target $work
  node pack/build.mjs $runtime $target $bridge
  Assert-VeyExit "App build"
  node pack/verify.mjs $target
  Assert-VeyExit "App checks"
  if ($env:GITHUB_ACTIONS -eq 'true' -and $env:RUNNER_ENVIRONMENT -eq 'github-hosted') {
    if (Test-Path "$env:APPDATA\Vey") { throw 'Vey profile already present.' }
    $env:VEY_SITES=Join-Path $work 'sites.json'
    $smoke=Start-Process -FilePath (Join-Path $runtime 'electron.exe') -WorkingDirectory $PSScriptRoot -ArgumentList "tests/sites.cjs" -PassThru
    if (!$smoke.WaitForExit(75000)) { $smoke.Kill($true); throw 'Live site test timeout.' }
    $sites=Get-Content -Raw $env:VEY_SITES | ConvertFrom-Json
    Write-Host ($sites | ConvertTo-Json -Depth 5)
    if (!($sites | Where-Object { $_.loaded })) { throw 'No HTTPS test pages loaded.' }
    $data | Add-Member -NotePropertyName liveSites -NotePropertyValue $sites
    $data | ConvertTo-Json -Depth 8 | Set-Content -Encoding utf8NoBOM $env:VEY_BENCH
    . ./tests/window.ps1
    Test-VeyWindow (Join-Path $target 'UBrowser.exe')
  }
  & $Makensis "/DSTAGE=$OutputFolder" "pack/installer.nsi"
  Assert-VeyExit "Installer build"
  Get-FileHash -Algorithm SHA256 -LiteralPath (Join-Path $OutputFolder "U-Browser-Setup.exe")
} finally {
  $env:VEY_UI_REPORT=$oldReport
  $env:VEY_SITES=$oldSites
  $env:VEY_BENCH=$oldBench
  $env:VEY_CODEX=$oldCodex
  $env:VEY_MCP=$oldMcp
  Pop-Location
}
