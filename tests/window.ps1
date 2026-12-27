function Test-VeyWindow([string]$Path) {
  $log=Join-Path $env:RUNNER_TEMP 'vey-stderr.txt'
  $p=Start-Process -FilePath $Path -ArgumentList '--enable-logging=stderr' -WorkingDirectory (Split-Path $Path) -RedirectStandardError $log -PassThru
  try {
    for ($i=0; $i -lt 100; $i++) {
      Start-Sleep -Milliseconds 200
      $p.Refresh()
      if ($p.HasExited) { throw "Early exit $($p.ExitCode)." }
      if ($p.MainWindowHandle -ne 0 -and $p.MainWindowTitle -like '*Error*') {
        Add-Type -AssemblyName UIAutomationClient
        $dialog=[System.Windows.Automation.AutomationElement]::FromHandle($p.MainWindowHandle)
        $children=$dialog.FindAll([System.Windows.Automation.TreeScope]::Descendants,[System.Windows.Automation.Condition]::TrueCondition)
        foreach ($child in $children) { Write-Host ('Startup dialog ' + $child.Current.Name) }
        throw 'Unexpected Windows error dialog.'
      }
      if ($p.MainWindowHandle -ne 0 -and $p.MainWindowTitle -like 'New tab*U Browser') { break }
    }
    if ($p.MainWindowHandle -eq 0 -or $p.MainWindowTitle -notlike 'New tab*U Browser') { throw "No browser window. Title was $($p.MainWindowTitle)" }
    Write-Host "PASS window opened from $Path"
    if (!$p.CloseMainWindow() -or !$p.WaitForExit(15000) -or $p.ExitCode -ne 0) { throw 'Browser did not close cleanly.' }
  } catch { if (Test-Path $log) { Get-Content $log -Tail 25 }; throw } finally { if (!$p.HasExited) { $p.Kill($true) } }
}
