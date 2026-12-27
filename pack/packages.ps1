$ErrorActionPreference='Stop'
node pack\distribution.cjs
if ($LASTEXITCODE) { throw 'Distribution checks failed.' }
Push-Location out\work\npm
try {
  npm.cmd pack --ignore-scripts --pack-destination ..\..
  if ($LASTEXITCODE) { throw 'npm packing failed.' }
} finally { Pop-Location }
nuget pack out\work\UniqueOSS.Vey.Mcp.nuspec -OutputDirectory out -NonInteractive -NoPackageAnalysis
if ($LASTEXITCODE) { throw 'NuGet packing failed.' }
Push-Location out
try {
  $nupkg=(Get-Item *.nupkg).FullName
  $tgz=(Get-Item *.tgz).FullName
  7z x -bso0 $nupkg -owork/nuget
  if ($LASTEXITCODE) { throw 'NuGet extraction failed.' }
  tar -xzf $tgz -C work
  if ($LASTEXITCODE) { throw 'npm extraction failed.' }
  $expected=(Get-FileHash vey-mcp.exe).Hash
  foreach ($exe in @('work\nuget\tools\vey-mcp.exe','work\package\vey-mcp.exe')) {
    if ((Get-FileHash $exe).Hash -ne $expected) { throw "Incorrect binary in $exe" }
  }
  $manifest=Get-Content -Raw u-browser.json | ConvertFrom-Json
  if ((Get-FileHash U-Browser-Portable.zip).Hash -ne $manifest.architecture.'64bit'.hash) { throw 'Wrong Scoop digest.' }
  Write-Host 'PASS npm and NuGet binaries, Scoop digest'
} finally { Pop-Location }
