"""Species preset: a Doberman-type dog (dobie; see _dobe.py). Generic: no real dog."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import _dobe  # noqa: E402

_dobe.apply(dict(_dobe.ADULT), cropped=False, docked=False, pup=False)
from dog import *  # noqa: E402,F401,F403  (the sculpture and every name the builder reads, set for this preset)

NAME = "dobie"
