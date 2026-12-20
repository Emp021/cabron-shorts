# Checks every tool the cabron-shorts workflow needs. Run from the skill folder:
#   powershell -ExecutionPolicy Bypass -File scripts\setup_check.ps1 [-Python <path to python.exe>] [-Earshot <venv folder>]
#   (run it from the project root to use that project's inkbeat.config.json)
param(
  [string]$Python = "",
  [string]$Earshot = ""
)
$bad = 0
# defaults come from inkbeat.config.json when there is one (search upward from the current folder)
. (Join-Path $PSScriptRoot "pipeline\inkcfg.ps1")
if (-not $Python) { $Python = $py }
if (-not $Earshot) { $Earshot = Split-Path (Split-Path $earshotPy -Parent) -Parent }
function Report($name, $ok, $detail) {
  if ($ok) { Write-Host ("OK       {0,-22} {1}" -f $name, $detail) -ForegroundColor Green }
  else { Write-Host ("MISSING  {0,-22} {1}" -f $name, $detail) -ForegroundColor Red; $script:bad++ }
}
function Ver($exe, $arg) {
  try { $o = & $exe $arg 2>$null | Select-Object -First 1; if ($LASTEXITCODE -eq 0 -or $o) { return "$o" } } catch {}
  return $null
}

$n = Ver "node" "--version"
Report "Node.js (20+)" ($n -and [int]($n.TrimStart('v').Split('.')[0]) -ge 20) $(if ($n) { $n } else { "install the LTS from nodejs.org" })
$f = Ver "ffmpeg" "-version"
Report "ffmpeg" ([bool]$f) $(if ($f) { ($f -split ' ')[2] } else { "add ffmpeg\bin to PATH" })
$fp = Ver "ffprobe" "-version"
Report "ffprobe" ([bool]$fp) $(if ($fp) { "found" } else { "comes with ffmpeg" })
$p = Ver $Python "--version"
Report "Python 3.11" ($p -match "Python 3\.(1[1-9])") $(if ($p) { $p } else { "install Python 3.11, or pass -Python <path>" })
if ($p) {
  foreach ($m in @("numpy", "PIL", "pydub", "faster_whisper", "yt_dlp", "shazamio")) {
    & $Python -c "import $m" 2>$null
    Report "  python: $m" ($LASTEXITCODE -eq 0) $(if ($LASTEXITCODE -eq 0) { "importable" } else { "python -m pip install -r requirements.txt" })
  }
}
$ep = Join-Path $Earshot "Scripts\python.exe"
if (Test-Path $ep) {
  & $ep -c "import earshot" 2>$null
  Report "Earshot venv" ($LASTEXITCODE -eq 0) $Earshot
} else { Report "Earshot venv" $false "not found at $Earshot (SETUP.md step 2)" }
$g = Ver "git" "--version"
if ($g) { Write-Host ("OK       {0,-22} {1}" -f "git (optional)", $g) -ForegroundColor Green } else { Write-Host ("note     {0,-22} {1}" -f "git (optional)", "not needed") }

if ($bad -eq 0) { Write-Host "`nAll set." -ForegroundColor Green } else { Write-Host "`n$bad item(s) missing: see SETUP.md." -ForegroundColor Yellow; exit 1 }
