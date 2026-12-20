# Renders ShortSub in chunks (fresh browser per chunk, retries, skips finished chunks), then joins them.
#   powershell -File plan/render_chunks.ps1          (add -Gentle: low CPU priority, at most 2 tabs; the PC stays usable)
param([int]$Total = 4532, [int]$Size = 300, [int]$Conc = 3, [string]$Comp = "ShortSub", [string]$Dir = "out/chunks", [string]$Out = "out/short_sub.mp4", [int]$MaxMin = 6, [switch]$Gentle)
. (Join-Path $PSScriptRoot "inkcfg.ps1")  # $py and ffmpeg on PATH, from inkbeat.config.json
New-Item -ItemType Directory -Force $Dir | Out-Null
$list = @()
for ($s = 0; $s -lt $Total; $s += $Size) {
  $e = [Math]::Min($s + $Size, $Total) - 1
  $f = "$Dir/c{0:D5}.mp4" -f $s
  $list += "file '" + (Split-Path $f -Leaf) + "'"
  if (Test-Path $f) { Write-Output "skip $f"; continue }
  for ($try = 1; $try -le 3; $try++) {
    $t0 = Get-Date
    # watchdog: a sleeping PC or a lost GL context can hang headless Chrome forever without an error, so a chunk that
    # runs past $MaxMin minutes is killed (whole process tree) and retried
    $lockArgs = @(".claude/skills/cabron-shorts/scripts/gpu_lock.py"); if ($Gentle) { $lockArgs += "--gentle" }
    $rargs = $lockArgs + @("--", "npx.cmd", "remotion", "render", "out/bundle", $Comp, "$f.part.mp4", "--frames=$s-$e", "--gl=angle", "--timeout=240000", "--concurrency=$Conc", "--codec=h264", "--crf=14", "--pixel-format=yuv420p", "--muted", "--log=error")
    $proc = Start-Process -FilePath $py -ArgumentList $rargs -NoNewWindow -PassThru
    $null = $proc.Handle  # cache the handle, or ExitCode comes back empty on PowerShell 5.1
    if (-not $proc.WaitForExit($MaxMin * 60000)) {
      Write-Output "chunk $s hung > $MaxMin min, killing (try $try)"
      taskkill /PID $proc.Id /T /F | Out-Null
      Remove-Item "$f.part.mp4" -ErrorAction SilentlyContinue
      continue
    }
    if ($proc.ExitCode -eq 0 -and (Test-Path "$f.part.mp4")) { Move-Item "$f.part.mp4" $f -Force; break }
    Write-Output "chunk $s failed (try $try)"
  }
  if (-not (Test-Path $f)) { Write-Output "GIVING UP at chunk $s"; exit 1 }
  Write-Output ("done {0} ({1}-{2}) in {3:N1} min" -f $f, $s, $e, ((Get-Date) - $t0).TotalMinutes)
}
$list | Set-Content -Encoding ascii "$Dir/list.txt"
ffmpeg -y -hide_banner -loglevel error -f concat -safe 0 -i "$Dir/list.txt" -c copy $Out
Write-Output "joined $Out"
