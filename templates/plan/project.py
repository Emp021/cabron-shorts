"""What the tools need to know about this computer and this project, in one place.
cfg()      inkbeat.config.json in the project folder (scripts/inkcfg.py init writes it). Beside the tool paths it may hold:
             channel_id, channel_name   the YouTube channel whose numbers plan/studio_numbers.py reads and plan/studio_upload.py uploads to
             publish_time               when Shorts usually go public, e.g. "05:00 +05:00"
             narrator                   the name of the narrator voice (only for the notes)
             copy_from                  the Short a new one copies its layout from (default: first)
scripts()  the skill's scripts/ folder (gpu_lock.py, sfx_files.py): INK_SKILL or CABRON_SKILL, or found beside the project or in the user folder"""
import json, os, sys
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent
def cfg():
    p = ROOT / "inkbeat.config.json"; c = json.loads(p.read_text(encoding="utf-8-sig")) if p.is_file() else {}
    return {k: os.path.expandvars(os.path.expanduser(v)) if isinstance(v, str) else v for k, v in c.items()}
def scripts():
    own = os.environ.get("INK_SKILL") or os.environ.get("CABRON_SKILL", ""); homes = [ROOT / d for d in (".claude/skills", ".agents/skills", ".opencode/skills")] + [Path.home() / d for d in (".claude/skills", ".agents/skills", ".gemini/config/skills", ".config/opencode/skills")]
    for p in ([Path(own)] if own else []) + [h / n for h in homes for n in ("inkbeat-shorts", "cabron-shorts")]:
        if (p / "scripts/gpu_lock.py").is_file(): return p / "scripts"
    sys.exit("the skill's scripts were not found: set INK_SKILL (or CABRON_SKILL) to the skill's folder")
def tools():
    """ffmpeg on PATH"""
    d = cfg().get("ffmpeg_dir") or (os.path.expandvars(r"%LOCALAPPDATA%\Programs\ffmpeg\bin") if sys.platform == "win32" else "")
    if d and os.path.isdir(d) and d not in os.environ["PATH"]: os.environ["PATH"] = d + os.pathsep + os.environ["PATH"]
