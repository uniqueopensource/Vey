# Official portable CPU runtime. Model weights are downloaded separately.
param([Parameter(Mandatory)][string]$Target)
$ErrorActionPreference='Stop'
$ProgressPreference='SilentlyContinue'
$archive=Join-Path $Target 'backend.zip'
$expanded=Join-Path $Target 'expanded'
$runtime=Join-Path $Target 'llama'
$null=New-Item -ItemType Directory -Path $runtime
$source='https://github.com/ggml-org/llama.cpp/releases/download/b13743/llama-b13743-bin-win-cpu-x64.zip'
Invoke-WebRequest -Uri $source -OutFile $archive -MaximumRetryCount 2
if ((Get-FileHash $archive).Hash -ne 'd354478ffd7e390a97d56469e6d039cb6a3f83fee4152f612cd6c8afb0f153cb') { throw 'Wrong backend digest.' }
Expand-Archive $archive $expanded
$engine=Get-ChildItem $expanded -Recurse -File -Filter 'llama-server.exe'
if (@($engine).Count -ne 1) { throw 'Unexpected runtime archive.' }
Get-ChildItem $engine.Directory.FullName -File | Where-Object {
  $_.Name -match '^(ggml(-base|-cpu-[a-z0-9]+)?\.dll|llama(-common|-server-impl)?\.dll|llama-server\.exe|mtmd\.dll|libomp\.dll|LICENSE-LLVM-OpenMP)$'
} | Copy-Item -Destination $runtime
Copy-Item (Join-Path $PSScriptRoot 'llama-LICENSE.txt') $runtime
& (Join-Path $runtime 'llama-server.exe') --version
if ($LASTEXITCODE) { throw 'Local inference runtime unavailable.' }
