"""Checks (stills, previews, collisions) queue behind each other in the order they asked, so a final render only ever waits for one of them.
python plan/low_lock.py -- CMD ARGS   (env LOW_PRI=0: goes to the front, for covers)"""
import ctypes, os, subprocess, sys, tempfile, time
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent)); from project import scripts
L = str(scripts() / "gpu_lock.py"); c = sys.argv[sys.argv.index("--") + 1:]
Q = os.path.join(tempfile.gettempdir(), "remotion-low-queue"); os.makedirs(Q, exist_ok=True)


def alive(pid):
    if os.name != "nt":
        try: os.kill(pid, 0); return True
        except ProcessLookupError: return False
        except PermissionError: return True
    k = ctypes.windll.kernel32; h = k.OpenProcess(0x1000, False, pid)
    if not h: return False
    code = ctypes.c_ulong(); k.GetExitCodeProcess(h, ctypes.byref(code)); k.CloseHandle(h); return code.value == 259


BOOT = time.time_ns() - ctypes.c_ulonglong(ctypes.WINFUNCTYPE(ctypes.c_ulonglong)(("GetTickCount64", ctypes.windll.kernel32))()).value * 1_000_000 if os.name == "nt" else 0  # tickets from before a restart are dead, their process number may be somebody else's now
me = f"{os.environ.get('LOW_PRI', '5')}_{time.time_ns()}_{os.getpid()}"; f = os.path.join(Q, me); open(f, "w").close()
try:
    while True:
        first = None
        for n in sorted(os.listdir(Q)):
            if n == me or (int(n.split("_")[1]) > BOOT and alive(int(n.rsplit("_", 1)[1]))): first = n; break
            try: os.remove(os.path.join(Q, n))
            except OSError: pass
        if first == me: break
        time.sleep(0.3)
    code = subprocess.call([sys.executable, L, "--lock", os.path.join(tempfile.gettempdir(), "remotion-low.lock"), "--poll", "0.1", "--", sys.executable, L, "--poll", "0.2", "--", *c])
finally:
    try: os.remove(f)
    except OSError: pass
sys.exit(code)
