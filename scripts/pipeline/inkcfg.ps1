# Loads inkbeat.config.json (searched upward from the current folder) into the calling script or shell.
# Dot-source it:   . <skill>/scripts/pipeline/inkcfg.ps1   (<skill> = this skill's folder, wherever your agent keeps it)
# Also sets $skill = the skill folder itself, so later commands can use (Join-Path $skill "scripts/...").
# Sets $py (python.exe), $earshotPy (the Earshot venv's python.exe), $refsDir (private reference downloads) and puts
# ffmpeg_dir first on $env:PATH for this session. Without a config file it falls back to python/ffmpeg on PATH and the
# default Earshot and refs folders, and says so. Create the file with: python scripts/inkcfg.py init (project root).
$skill = Split-Path (Split-Path $PSScriptRoot -Parent) -Parent
$__cfg = $null
$__d = (Get-Location).Path
while ($__d) {
  $__p = Join-Path $__d "inkbeat.config.json"
  if (Test-Path -LiteralPath $__p -PathType Leaf) { $__cfg = Get-Content -LiteralPath $__p -Raw | ConvertFrom-Json; break }
  $__up = Split-Path $__d -Parent
  if (-not $__up -or $__up -eq $__d) { break }
  $__d = $__up
}
function __Expand([string]$v) {
  if (-not $v) { return "" }
  if ($v.StartsWith("~")) { $v = $HOME + $v.Substring(1) }
  return [Environment]::ExpandEnvironmentVariables($v)
}
if (-not $__cfg) { Write-Host "[inkcfg] no inkbeat.config.json found: using PATH and default folders" -ForegroundColor Yellow }
$py = __Expand $(if ($__cfg -and $__cfg.python) { $__cfg.python } else { "" })
if (-not $py) { $c = Get-Command python -ErrorAction SilentlyContinue; $py = $(if ($c) { $c.Source } else { "python" }) }
$earshotPy = __Expand $(if ($__cfg -and $__cfg.earshot_python) { $__cfg.earshot_python } else { "~\tools\earshot\venv\Scripts\python.exe" })
$refsDir = __Expand $(if ($__cfg -and $__cfg.refs_dir) { $__cfg.refs_dir } else { "~\refs" })
$__ff = __Expand $(if ($__cfg -and $__cfg.ffmpeg_dir) { $__cfg.ffmpeg_dir } else { "" })
if ($__ff -and -not (($env:PATH -split ";") -contains $__ff)) { $env:PATH = "$__ff;$env:PATH" }
Remove-Variable __cfg, __d, __p, __up, __ff -ErrorAction SilentlyContinue
