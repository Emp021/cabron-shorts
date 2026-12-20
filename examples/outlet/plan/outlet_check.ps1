# Camera-check stills of the outlet Short.   powershell -ExecutionPolicy Bypass -File plan/outlet_check.ps1 -Shots "S01:0.5,S02:0.9" [-Scale 0.5] [-NoBundle]
# each item is <setup>:<u> (fraction of the setup) or <setup>:@<seconds>; writes out/outlet_check/<id>_<u>.png
param([string]$Shots = "S01:0.5", [double]$Scale = 0.5, [switch]$NoBundle)
. .claude/skills/cabron-shorts/scripts/pipeline/inkcfg.ps1  # $py and ffmpeg on PATH, from inkbeat.config.json
if (-not $NoBundle) {
  npx.cmd tsc --noEmit -p .
  if ($LASTEXITCODE -ne 0) { exit 1 }
  npx.cmd remotion bundle src/index.ts --out-dir out/bundle --log=error 2>$null
}
New-Item -ItemType Directory -Force out\outlet_check | Out-Null
$tmp = Join-Path $env:TEMP "outlet_check_props.json"
foreach ($item in ($Shots -split ",")) {
  $id, $u = $item -split ":"
  $f = "out/outlet_check/${id}_$($u.Replace('@','at')).png"
  if (Test-Path $f) { Remove-Item $f }
  if ($u.StartsWith("@")) { $props = "{`"id`":`"$id`",`"u`":0,`"at`":$($u.Substring(1))}" } else { $props = "{`"id`":`"$id`",`"u`":$u}" }
  [IO.File]::WriteAllText($tmp, $props)
  & $py .claude/skills/cabron-shorts/scripts/gpu_lock.py -- npx.cmd remotion still out/bundle OutletCheck $f --props=$tmp --gl=angle --timeout=240000 --scale=$Scale --log=error 2>$null
  Write-Output "$f $(Test-Path $f)"
}
