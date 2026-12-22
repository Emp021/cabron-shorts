"""SFX + mix for the Short: synthesizes every story SFX (deterministic, no library files), places each on its word
from plan.json, levels EACH cue against the voice, mixes with the voice-over and writes the premaster. Then master
with two-pass loudnorm (see the printed ffmpeg commands, or pass --master).

    python plan/sfx_mix.py plan.json vo/vo_full.wav vo/mix_pre.wav [--master vo/mix_final.wav]

Levels (audio-and-voice.md): one-shots peak ~8 dB under the voice peak (big hits ~6 dB) and their loudest 100 ms
stays >= 6 dB under the speech RMS; beds ~20 dB under the speech RMS. 48 kHz, short fades at both ends of every cue.
"""
import json
import subprocess
import sys
import wave
from pathlib import Path

import numpy as np

SR = 48000


def read_wav(p):
    w = wave.open(str(p))
    sr, n, ch, sw = w.getframerate(), w.getnframes(), w.getnchannels(), w.getsampwidth()
    a = np.frombuffer(w.readframes(n), dtype={2: np.int16, 4: np.int32}[sw]).astype(np.float64) / (2 ** (8 * sw - 1))
    if ch > 1:
        a = a.reshape(-1, ch).mean(axis=1)
    if sr != SR:  # linear resample (speech only; fine for a premaster)
        x = np.arange(int(len(a) * SR / sr)) * sr / SR
        a = np.interp(x, np.arange(len(a)), a)
    return a


def write_wav(p, a):
    """mono (n,) or stereo (2, n)"""
    a = np.clip(np.atleast_2d(a), -1, 1)
    with wave.open(str(p), "wb") as w:
        w.setnchannels(a.shape[0])
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes((a.T * 32767).astype(np.int16).tobytes())


def fade(x, a=0.004, b=0.02):
    n = len(x)
    ia, ib = min(n, int(a * SR)), min(n, int(b * SR))
    if ia:
        x[:ia] *= np.linspace(0, 1, ia)
    if ib:
        x[-ib:] *= np.linspace(1, 0, ib)
    return x


def tt(d):
    return np.arange(int(d * SR)) / SR


def lowpass(x, k):
    """one-pole low-pass, k in (0,1): smaller = darker"""
    y = np.empty_like(x)
    acc = 0.0
    for i, v in enumerate(x):
        acc += k * (v - acc)
        y[i] = acc
    return y


def noise(d, seed):
    return np.random.default_rng(seed).standard_normal(int(d * SR))


# ---- the cues (each returns a mono float array, peak-normalized to 1)
def wind_bed(d):
    n = noise(d, 1)
    t = tt(d)
    x = lowpass(n, 0.02) * (0.6 + 0.4 * np.sin(2 * np.pi * 0.23 * t) * np.sin(2 * np.pi * 0.07 * t + 1))
    x = fade(x, 0.6, 0.8)
    return x / np.abs(x).max()


def tick_at(t, t0, decay, freq):
    """a decaying sine burst starting at t0 (zero before it, computed without overflow)"""
    s = np.maximum(t - t0, 0)
    return (t >= t0) * np.exp(-s * decay) * np.sin(2 * np.pi * freq * s)


def scope_click(_):
    t = tt(0.12)
    return fade(tick_at(t, 0.0, 260, 2300) + 0.7 * tick_at(t, 0.055, 260, 2300))


def stamp_thud(_):
    t = tt(0.3)
    x = np.sin(2 * np.pi * 72 * t) * np.exp(-t * 18) + 0.25 * lowpass(noise(0.3, 3), 0.2) * np.exp(-t * 40)
    return fade(x / np.abs(x).max())


def far_crack(_):
    t = tt(0.7)
    crack = lowpass(noise(0.7, 4), 0.35) * np.exp(-t * 60)
    boom = np.sin(2 * np.pi * 48 * t) * np.exp(-t * 6) * 0.8
    x = lowpass(crack, 0.5) + boom
    return fade(x / np.abs(x).max())


def chime(_):
    t = tt(1.3)
    x = (np.sin(2 * np.pi * 1320 * t) + 0.5 * np.sin(2 * np.pi * 1980 * t) + 0.25 * np.sin(2 * np.pi * 2640 * t)) * np.exp(-t * 3.2)
    return fade(x / np.abs(x).max(), 0.002, 0.2)


def ticks(_):
    t = tt(2.5)
    x = np.zeros_like(t)
    for k in range(10):  # the hand runs to 10 s in 2.4 s: ten quick ticks
        x += tick_at(t, k * 0.24, 400, 3200)
    return fade(x / np.abs(x).max())


def whoomp(_):
    t = tt(0.45)
    f = 200 * np.exp(-t * 4.5) + 55
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 5)
    return fade(x / np.abs(x).max())


def pop(_):
    t = tt(0.09)
    f = 700 * np.exp(-t * 30) + 250
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 45)
    return fade(x / np.abs(x).max())


def gust(_):
    t = tt(1.0)
    n = noise(1.0, 9)
    x = (lowpass(n, 0.08) - lowpass(n, 0.01)) * np.sin(np.pi * t / 1.0) ** 2
    return fade(x / np.abs(x).max())


def whirr(_):
    t = tt(1.1)
    x = (0.6 * lowpass(noise(1.1, 10), 0.05) + 0.4 * np.sin(2 * np.pi * 180 * t)) * (0.5 + 0.5 * np.sin(2 * np.pi * 7 * t)) * np.sin(np.pi * t / 1.1)
    return fade(x / np.abs(x).max())


def whiff(_):
    t = tt(0.3)
    n = noise(0.3, 11)
    x = (n - lowpass(n, 0.3)) * np.sin(np.pi * t / 0.3) ** 3
    return fade(x / np.abs(x).max())


def ding_boom(_):
    t = tt(1.8)
    bell = sum(a * np.sin(2 * np.pi * 880 * r * t) * np.exp(-t * (2.2 + r)) for r, a in [(1, 1.0), (2.0, 0.5), (2.76, 0.35), (5.4, 0.15)])
    boom = np.sin(2 * np.pi * 55 * t) * np.exp(-t * 5) * 0.9 + 0.3 * lowpass(noise(1.8, 12), 0.05) * np.exp(-t * 8)
    x = bell + boom
    return fade(x / np.abs(x).max(), 0.002, 0.3)


def sweep_lp(n, k):
    """one-pole low-pass with a time-varying coefficient array k"""
    y = np.empty_like(n)
    acc = 0.0
    for i, v in enumerate(n):
        acc += k[i] * (v - acc)
        y[i] = acc
    return y


def _whoosh(d, seed, peak):
    t = tt(d)
    n = noise(d, seed)
    env = np.where(t < peak, (t / peak) ** 2, np.exp(-(t - peak) * 7))
    k = 0.03 + 0.22 * env  # brighter at the swell
    x = (sweep_lp(n, k) - lowpass(n, 0.01)) * env
    return fade(x / np.abs(x).max(), 0.01, 0.05)


def whoosh(_):
    return _whoosh(0.75, 21, 0.3)


def whoosh_long(_):
    return _whoosh(1.3, 22, 0.55)


def whizz(_):
    """a bullet passing the lens: falling doppler tone + air hiss"""
    t = tt(0.7)
    f = 1500 - 700 / (1 + np.exp(-(t - 0.25) * 25))
    env = np.exp(-((t - 0.25) / 0.12) ** 2)
    n = noise(0.7, 23)
    x = 0.5 * np.sin(2 * np.pi * np.cumsum(f) / SR) * env + (n - lowpass(n, 0.2)) * env
    return fade(x / np.abs(x).max())


def ping(_):
    t = tt(0.5)
    x = (np.sin(2 * np.pi * 1760 * t) + 0.4 * np.sin(2 * np.pi * 2640 * t)) * np.exp(-t * 9)
    return fade(x / np.abs(x).max(), 0.002, 0.08)


def blips(_):
    t = tt(0.95)
    x = np.zeros_like(t)
    for k in range(6):  # six rising dots as the aim line climbs
        x += tick_at(t, k * 0.14, 55, 700 + 160 * k) * 0.8
    return fade(x / np.abs(x).max())


def riser(_):
    """tension into the hit: rising tone + brightening air, cut dead just before the ding"""
    d = 1.66
    t = tt(d)
    u = t / d
    f = 180 + 520 * u ** 2
    n = noise(d, 24)
    x = 0.6 * np.sin(2 * np.pi * np.cumsum(f) / SR) + sweep_lp(n, 0.02 + 0.3 * u) - lowpass(n, 0.01)
    x *= u ** 1.6
    return fade(x / np.abs(x).max(), 0.01, 0.03)


# ---- the armored-car Short's cues
def street_bed(d):
    """a low city hum: distant traffic rumble with slow swells"""
    n = noise(d, 31)
    t = tt(d)
    x = lowpass(n, 0.012) * (0.7 + 0.3 * np.sin(2 * np.pi * 0.11 * t + 0.5)) + 0.4 * (lowpass(n, 0.05) - lowpass(n, 0.012))
    x = fade(x, 0.5, 0.8)
    return x / np.abs(x).max()


def _step(t, t0, seed):
    s = np.maximum(t - t0, 0)
    n = np.random.default_rng(seed).standard_normal(len(t))
    return (t >= t0) * (np.sin(2 * np.pi * 95 * s) * np.exp(-s * 45) + 0.5 * n * np.exp(-s * 90))


def steps(_):
    t = tt(1.7)
    x = sum(_step(t, k * 0.42, 40 + k) * (0.8 + 0.2 * (k % 2)) for k in range(4))
    x = lowpass(x, 0.25)
    return fade(x / np.abs(x).max())


def click(_):
    """a big plastic button: a hard tick and a duller release"""
    t = tt(0.16)
    x = tick_at(t, 0.0, 300, 1900) + 0.6 * tick_at(t, 0.0, 120, 420) + 0.45 * tick_at(t, 0.085, 260, 1500)
    return fade(x / np.abs(x).max(), 0.001, 0.02)


def zap(_):
    """a cartoon electric zap: buzzing square-ish tone with crackle, falling"""
    t = tt(0.65)
    f = 160 + 90 * np.sin(2 * np.pi * 23 * t)
    ph = np.cumsum(f) / SR
    buzz = np.tanh(4 * np.sin(2 * np.pi * ph))
    n = noise(0.65, 41)
    crack = (n - lowpass(n, 0.4)) * (np.random.default_rng(42).random(len(t)) > 0.92)
    x = (0.7 * buzz + 0.6 * crack) * np.exp(-t * 3.5)
    return fade(x / np.abs(x).max(), 0.002, 0.08)


def clank(_):
    """metal against metal: inharmonic ring"""
    t = tt(0.7)
    x = sum(a * np.sin(2 * np.pi * f * t) * np.exp(-t * dcy) for f, a, dcy in [(410, 1, 9), (1130, 0.6, 12), (2370, 0.35, 16), (3010, 0.2, 20)])
    x += 0.4 * lowpass(noise(0.7, 43), 0.3) * np.exp(-t * 60)
    return fade(x / np.abs(x).max())


def clunks(_):
    """three heavy bolts shooting home, one after another"""
    t = tt(0.9)
    x = np.zeros_like(t)
    for k, t0 in enumerate([0.0, 0.17, 0.34]):
        s = np.maximum(t - t0, 0)
        x += (t >= t0) * (np.sin(2 * np.pi * (85 + 10 * k) * s) * np.exp(-s * 22) + 0.35 * tick_at(t, t0, 200, 900 + 120 * k))
    return fade(x / np.abs(x).max())


def rattle(_):
    """the door shaken against its bolts: a few dull knocks, hard locked"""
    t = tt(0.8)
    x = np.zeros_like(t)
    for k, t0 in enumerate([0.0, 0.12, 0.21, 0.37, 0.48]):
        s = np.maximum(t - t0, 0)
        x += (t >= t0) * np.sin(2 * np.pi * (120 + 25 * (k % 3)) * s) * np.exp(-s * 35) * (1 - 0.12 * k)
    x += 0.2 * lowpass(noise(0.8, 44), 0.2) * np.exp(-t * 6)
    return fade(x / np.abs(x).max())


def pssh(_):
    """a spray puff: bright hiss, quick swell and tail"""
    t = tt(0.6)
    n = noise(0.6, 45)
    env = np.where(t < 0.05, t / 0.05, np.exp(-(t - 0.05) * 6))
    x = (n - lowpass(n, 0.25)) * env
    return fade(x / np.abs(x).max())


def pops(_):
    """three muffled toy-gun pops (heard from inside the armour)"""
    t = tt(0.95)
    x = np.zeros_like(t)
    for t0 in (0.0, 0.32, 0.64):
        s = np.maximum(t - t0, 0)
        n = np.random.default_rng(int(t0 * 100) + 46).standard_normal(len(t))
        x += (t >= t0) * (lowpass(n, 0.15) * np.exp(-s * 40) + 0.8 * np.sin(2 * np.pi * 140 * s) * np.exp(-s * 30))
    return fade(x / np.abs(x).max())


def tinks(_):
    """bullets pinging off armour and dropping"""
    t = tt(0.8)
    x = np.zeros_like(t)
    for k, t0 in enumerate([0.0, 0.25, 0.4, 0.55]):
        x += tick_at(t, t0, 30 + 10 * k, 2900 + 400 * (k % 2)) * (1.0 if k < 2 else 0.4)
    return fade(x / np.abs(x).max())


def roll(_):
    """a heavy ball rolling on asphalt, with a drop off the curb"""
    t = tt(1.4)
    n = noise(1.4, 47)
    x = lowpass(n, 0.03) * (0.6 + 0.4 * np.sin(2 * np.pi * 9 * t)) * np.sin(np.pi * np.clip(t / 1.4, 0, 1))
    x += 0.6 * tick_at(t, 0.45, 60, 180)
    return fade(x / np.abs(x).max(), 0.05, 0.2)


def boom(_):
    """the blast under the car: a deep thump, a crackling tail"""
    t = tt(1.6)
    f = 95 * np.exp(-t * 3) + 38
    body = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 3.5)
    n = noise(1.6, 48)
    tail = lowpass(n, 0.06) * np.exp(-t * 2.5) * 0.7 + (n - lowpass(n, 0.3)) * np.exp(-t * 25) * 0.4
    x = body + tail
    return fade(x / np.abs(x).max(), 0.002, 0.3)


def debris(_):
    """small pebbles pattering down"""
    t = tt(1.2)
    x = np.zeros_like(t)
    rng = np.random.default_rng(49)
    for k in range(14):
        t0 = 0.05 + 0.9 * rng.random() ** 1.5
        x += tick_at(t, t0, 120, 900 + 1800 * rng.random()) * (0.4 + 0.6 * rng.random()) * np.exp(-t0 * 1.5)
    return fade(x / np.abs(x).max())


def _engine(d, f0, f1, seed):
    t = tt(d)
    u = np.clip(t / d, 0, 1)
    f = f0 + (f1 - f0) * (1 - np.exp(-u * 3)) / (1 - np.exp(-3))
    ph = np.cumsum(f) / SR
    x = np.tanh(2.5 * (np.sin(2 * np.pi * ph) + 0.5 * np.sin(4 * np.pi * ph) + 0.3 * np.sin(6 * np.pi * ph)))
    x = lowpass(x, 0.12) + 0.2 * lowpass(noise(d, seed), 0.05)
    x *= np.minimum(1, t / 0.08) * np.where(u > 0.75, 1 - (u - 0.75) / 0.25, 1)
    return x


def rev(_):
    """engine rev + a short tyre chirp"""
    d = 1.4
    t = tt(d)
    x = _engine(d, 55, 150, 50)
    chirp = tick_at(t, 0.05, 8, 1400) * np.exp(-t * 4) * 0.25
    x = x + chirp
    return fade(x / np.abs(x).max(), 0.01, 0.15)


def rev2(_):
    return fade(_engine(1.2, 75, 190, 51) / np.abs(_engine(1.2, 75, 190, 51)).max(), 0.01, 0.15)


def beep(_):
    t = tt(0.3)
    x = np.sin(2 * np.pi * 1320 * t) * (t < 0.11) + np.sin(2 * np.pi * 1760 * t) * (t > 0.15) * (t < 0.26)
    return fade(x, 0.002, 0.01)


def hiss(_):
    """smoke pouring: a long rushing hiss"""
    d = 1.8
    t = tt(d)
    n = noise(d, 52)
    env = np.minimum(1, t / 0.12) * np.where(t > 1.2, 1 - (t - 1.2) / 0.6, 1)
    x = (sweep_lp(n, 0.08 + 0.05 * np.sin(2 * np.pi * 1.3 * t)) - lowpass(n, 0.01)) * env
    return fade(x / np.abs(x).max(), 0.01, 0.1)


def skid(_):
    """tyres skidding: a squealing band of noise, wavering"""
    d = 1.0
    t = tt(d)
    f = 900 + 120 * np.sin(2 * np.pi * 5 * t)
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * (0.6 + 0.4 * lowpass(noise(d, 53), 0.05) * 3)
    x *= np.minimum(1, t / 0.05) * np.exp(-np.maximum(t - 0.5, 0) * 4)
    return fade(x / np.abs(x).max(), 0.005, 0.1)


def hum(_):
    """the massage motor: a soft low rumble, gently pulsing"""
    d = 2.0
    t = tt(d)
    x = (np.sin(2 * np.pi * 62 * t) + 0.4 * np.sin(2 * np.pi * 124 * t)) * (0.75 + 0.25 * np.sin(2 * np.pi * 1.8 * t))
    x *= np.minimum(1, t / 0.2) * np.where(t > 1.5, 1 - (t - 1.5) / 0.5, 1)
    return fade(x / np.abs(x).max(), 0.02, 0.1)


# ---- the sinking-ship Short's cues
def sea_bed(d):
    """a low ocean swell with slow wave washes and a little wind on top"""
    n = noise(d, 61)
    t = tt(d)
    swell = lowpass(n, 0.01) * (0.55 + 0.45 * np.sin(2 * np.pi * 0.12 * t) ** 2)
    wash = (lowpass(n, 0.06) - lowpass(n, 0.012)) * np.clip(np.sin(2 * np.pi * 0.16 * t + 1.3), 0, 1) ** 3 * 0.8
    x = fade(swell + wash, 0.8, 0.8)
    return x / np.abs(x).max()


def gush(_):
    """sea water bursting through a door seam: a rushing swell"""
    d = 1.5
    t = tt(d)
    n = noise(d, 62)
    env = np.minimum(1, t / 0.08) * np.where(t > 0.9, 1 - (t - 0.9) / 0.6, 1)
    x = (sweep_lp(n, 0.06 + 0.12 * np.exp(-t * 2)) - lowpass(n, 0.008)) * env + 0.4 * lowpass(n, 0.01) * env
    return fade(x / np.abs(x).max(), 0.01, 0.1)


def horn(_):
    """a distant low ship's horn"""
    d = 2.4
    t = tt(d)
    x = sum(a * np.sin(2 * np.pi * 73 * k * t) for k, a in [(1, 1.0), (2, 0.6), (3, 0.35), (4, 0.2), (5, 0.12)])
    x = lowpass(x, 0.05) * np.minimum(1, t / 0.25) * np.where(t > 1.7, 1 - (t - 1.7) / 0.7, 1)
    return fade(x / np.abs(x).max(), 0.02, 0.1)


def crowd(_):
    """a worried crowd murmur: babble-like bands with syllable-rate wobble, no words"""
    d = 13.0
    t = tt(d)
    rng = np.random.default_rng(63)
    x = np.zeros_like(t)
    for k in range(6):
        n = noise(d, 64 + k)
        band = lowpass(n, 0.06 + 0.02 * k) - lowpass(n, 0.015 + 0.004 * k)
        rate = 3 + 2.5 * rng.random()
        x += band * (0.5 + 0.5 * np.sin(2 * np.pi * rate * t + 6 * rng.random()) ** 2)
    x *= np.minimum(1, t / 0.8) * np.where(t > d - 1.2, (d - t) / 1.2, 1)
    return fade(x / np.abs(x).max(), 0.05, 0.1)


def shove(_):
    """two body bumps"""
    t = tt(0.8)
    x = np.zeros_like(t)
    for k, t0 in enumerate([0.0, 0.38]):
        s = np.maximum(t - t0, 0)
        x += (t >= t0) * (np.sin(2 * np.pi * (90 - 12 * k) * s) * np.exp(-s * 26) + 0.4 * lowpass(noise(0.8, 70 + k), 0.2) * np.exp(-s * 50))
    return fade(x / np.abs(x).max())


def _rotor(d, seed):
    t = tt(d)
    n = noise(d, seed)
    chop = np.maximum(np.sin(2 * np.pi * 5.6 * t), 0) ** 6
    x = lowpass(n, 0.05) * (0.25 + chop) + 0.3 * np.sin(2 * np.pi * 34 * t) * (0.3 + chop)
    x *= np.minimum(1, t / 0.6) * np.where(t > d - 1.0, (d - t) / 1.0, 1)
    return fade(x / np.abs(x).max(), 0.02, 0.1)


def rotor(_):
    return _rotor(3.4, 71)


def winch(_):
    """the hoist winch: a rising motor whine"""
    d = 2.6
    t = tt(d)
    f = 260 + 180 * np.minimum(1, t / 1.2)
    ph = np.cumsum(f) / SR
    x = np.tanh(1.5 * (np.sin(2 * np.pi * ph) + 0.4 * np.sin(6 * np.pi * ph))) * (0.8 + 0.2 * np.sin(2 * np.pi * 31 * t))
    x = lowpass(x, 0.2) * np.minimum(1, t / 0.15) * np.where(t > 2.0, (d - t) / 0.6, 1)
    return fade(x / np.abs(x).max(), 0.01, 0.1)


def sting(_):
    """a short low brass-like stab (minor chord)"""
    d = 1.3
    t = tt(d)
    x = np.zeros_like(t)
    for f in (73.4, 87.3, 110.0, 146.8):
        ph = f * t
        x += 2 * (ph - np.floor(ph + 0.5))  # saw
    x = sweep_lp(x, 0.03 + 0.15 * np.exp(-t * 5)) * np.minimum(1, t / 0.02) * np.exp(-t * 2.2)
    return fade(x / np.abs(x).max(), 0.003, 0.15)


def motor(_):
    """an outboard motor speeding off, with a slap of spray"""
    d = 3.2
    t = tt(d)
    x = _engine(d, 38, 62, 72) + 0.5 * (noise(d, 73) - lowpass(noise(d, 73), 0.2)) * np.exp(-t * 4)
    return fade(x / np.abs(x).max(), 0.02, 0.4)


def groan(_):
    """deep metal hull groan with a creak"""
    d = 2.6
    t = tt(d)
    f = 48 + 14 * np.sin(2 * np.pi * 0.6 * t) + 6 * np.sin(2 * np.pi * 3.3 * t)
    ph = np.cumsum(f) / SR
    x = np.tanh(2 * np.sin(2 * np.pi * ph)) + 0.5 * np.sin(2 * np.pi * 3.1 * ph) + 0.3 * np.sin(2 * np.pi * 5.3 * ph)
    x = lowpass(x, 0.06) * np.minimum(1, t / 0.3) * np.where(t > 1.8, (d - t) / 0.8, 1)
    x += 0.3 * tick_at(t, 0.9, 25, 620) + 0.2 * tick_at(t, 1.25, 25, 540)
    return fade(x / np.abs(x).max(), 0.02, 0.15)


def alarm(_):
    """a slow ship alarm whoop under act 3"""
    d = 11.9
    t = tt(d)
    c = (t % 2.0) / 2.0
    f = 420 + 380 * np.clip(c / 0.6, 0, 1)
    ph = np.cumsum(f) / SR
    x = np.tanh(2 * np.sin(2 * np.pi * ph)) * np.where(c < 0.7, 1, np.maximum(0, 1 - (c - 0.7) / 0.1))
    x = lowpass(x, 0.1) * np.minimum(1, t / 0.4) * np.where(t > d - 1.0, (d - t) / 1.0, 1)
    return fade(x / np.abs(x).max(), 0.02, 0.1)


def radio(_):
    """radio squelch and crackle bursts"""
    d = 2.2
    t = tt(d)
    n = noise(d, 74)
    hp = n - lowpass(n, 0.3)
    gate = ((t < 0.12) | ((t > 0.5) & (t < 0.9)) | ((t > 1.3) & (t < 1.75))).astype(float)
    crackle = hp * (np.random.default_rng(75).random(len(t)) > 0.985) * 3
    x = hp * gate * 0.5 + crackle * gate + 0.4 * tick_at(t, 0.0, 80, 1100)
    return fade(x / np.abs(x).max(), 0.002, 0.05)


def splash(_):
    """a jump landing in a boat, then a splash"""
    d = 1.0
    t = tt(d)
    n = noise(d, 76)
    thud = np.sin(2 * np.pi * 70 * t) * np.exp(-t * 20)
    wet = (lowpass(n, 0.2) - lowpass(n, 0.02)) * np.where(t < 0.04, t / 0.04, np.exp(-(t - 0.04) * 5))
    x = 0.8 * thud + wet
    return fade(x / np.abs(x).max(), 0.002, 0.1)


def splash2(_):
    """water pouring off a body hauled out of the sea"""
    d = 1.4
    t = tt(d)
    n = noise(d, 77)
    x = (lowpass(n, 0.15) - lowpass(n, 0.02)) * np.minimum(1, t / 0.15) * np.exp(-t * 1.8)
    for k in range(8):
        x += 0.3 * tick_at(t, 0.2 + 0.13 * k, 40, 500 + 90 * k)
    return fade(x / np.abs(x).max(), 0.01, 0.15)


def gurgle(_):
    """big bubbles as the stern goes under"""
    d = 2.0
    t = tt(d)
    rng = np.random.default_rng(78)
    x = 0.6 * lowpass(noise(d, 79), 0.01)
    for k in range(22):
        t0 = 1.7 * rng.random()
        s = np.maximum(t - t0, 0)
        f = (120 + 220 * rng.random()) * (1 + 2.5 * s)
        x += (t >= t0) * np.sin(2 * np.pi * f * s) * np.exp(-s * 18)
    x *= np.where(t > 1.4, (d - t) / 0.6, 1)
    return fade(x / np.abs(x).max(), 0.01, 0.1)


# ---- the social-anxiety Short's cues (each gets the cue time t0, so runs can lock to the picture's kicks)
def cinema_bed(d):
    """a muffled film soundtrack through the wall: soft low strings swelling + the projector's hum and whirr"""
    t = tt(d)
    pad = sum(a * np.sin(2 * np.pi * f * t + k) for k, (f, a) in enumerate([(110, 1.0), (138.6, 0.6), (164.8, 0.5), (220, 0.3)]))
    pad *= 0.6 + 0.4 * np.sin(2 * np.pi * 0.11 * t) ** 2
    whirr = lowpass(noise(d, 80), 0.08) * (0.6 + 0.4 * np.maximum(np.sin(2 * np.pi * 24 * t), 0))
    x = lowpass(pad, 0.05) + 0.5 * whirr + 0.25 * np.sin(2 * np.pi * 50 * t)
    x = fade(x, 0.5, 0.6)
    return x / np.abs(x).max()


def crickets_bed(d):
    """night: cricket chirps (bursts of a 4.4 kHz trill) over a far traffic hush"""
    t = tt(d)
    x = 0.5 * lowpass(noise(d, 81), 0.01)
    for k, (f, ph, rate) in enumerate([(4400, 0.0, 1.3), (4100, 0.37, 1.1), (4700, 0.71, 0.9)]):
        gate = (((t * rate + ph) % 1.0) < 0.22).astype(float) * (0.5 + 0.5 * np.sin(2 * np.pi * 28 * t) ** 2)
        x += 0.35 * np.sin(2 * np.pi * f * t) * lowpass(gate, 0.01)
    x = fade(x, 0.4, 0.6)
    return x / np.abs(x).max()


def _thud(t, t0, f, decay, seed, k=0.35):
    s = np.maximum(t - t0, 0)
    return (t >= t0) * (np.sin(2 * np.pi * f * s) * np.exp(-s * decay) + k * lowpass(noise(len(t) / SR, seed), 0.25) * np.exp(-s * decay * 2))


def thumps(t0):
    """seat-back kicks (padded thuds) locked to the picture: hits every 0.5 s at t = 0.25 + n/2; under the bed (t0 > 20)
    the hits fall at 28.48 + n/2 and are boomier (the mattress)"""
    if t0 > 20:
        hits = [28.48 + 0.5 * n for n in range(6)]
        f, dec, d = 62, 14, 3.2
    else:
        first = 0.25 + 0.5 * np.ceil((t0 - 0.05 - 0.25) / 0.5)
        hits = [first + 0.5 * n for n in range(4 if t0 < 5 else 6)]
        f, dec, d = 88, 22, 3.2
    t = tt(d)
    x = np.zeros_like(t)
    for i, h in enumerate(hits):
        x += (0.8 + 0.2 * (i % 2)) * _thud(t, h - t0 + 0.01, f, dec, 82 + i)
    return fade(x / np.abs(x).max(), 0.002, 0.15)


def heartbeat(_):
    """a low lub-dub, ~72 bpm, for 4 s"""
    t = tt(4.2)
    x = np.zeros_like(t)
    for n in range(5):
        b = 0.1 + n * 0.83
        x += _thud(t, b, 48, 18, 90 + n, 0.1) + 0.7 * _thud(t, b + 0.18, 44, 20, 95 + n, 0.1)
    x = lowpass(x, 0.2) * np.where(t > 3.4, (4.2 - t) / 0.8, 1)
    return fade(x / np.abs(x).max(), 0.01, 0.1)


def crunch(_):
    """popcorn spilling: a scatter of tiny crisp ticks"""
    d = 0.9
    t = tt(d)
    rng = np.random.default_rng(100)
    x = np.zeros_like(t)
    for _k in range(26):
        t0 = 0.6 * rng.random() ** 1.4
        x += tick_at(t, t0, 300, 1800 + 2600 * rng.random()) * (0.4 + 0.6 * rng.random())
    x += 0.3 * (noise(d, 101) - lowpass(noise(d, 101), 0.3)) * np.exp(-t * 8)
    return fade(x / np.abs(x).max(), 0.002, 0.1)


def door(_):
    """a car door shutting: a latch click and a body thunk"""
    t = tt(0.6)
    x = 0.5 * tick_at(t, 0.0, 300, 2400) + _thud(t, 0.012, 75, 16, 102, 0.5)
    return fade(x / np.abs(x).max(), 0.002, 0.1)


def engine(_):
    """a car engine passing at a cruise, a slow swell"""
    d = 2.0
    t = tt(d)
    x = _engine(d, 70, 82, 103) * np.sin(np.pi * np.clip(t / d, 0, 1)) ** 0.7
    return fade(x / np.abs(x).max(), 0.05, 0.3)


def clicks(_):
    """light switches, one per window going dark (offsets match litAt in the Short)"""
    t = tt(1.6)
    x = np.zeros_like(t)
    for o in (0.0, 0.3, 0.75, 1.05, 1.3):
        x += tick_at(t, o, 500, 2900) + 0.6 * tick_at(t, o + 0.012, 400, 1700)
    return fade(x / np.abs(x).max())


def creak(_):
    """a floorboard creak"""
    d = 0.8
    t = tt(d)
    f = 330 + 90 * np.sin(2 * np.pi * 1.4 * t)
    ph = np.cumsum(f) / SR
    pulses = np.maximum(np.sin(2 * np.pi * 38 * t), 0) ** 8
    x = np.sin(2 * np.pi * ph) * (0.3 + pulses) * np.sin(np.pi * t / d)
    return fade(lowpass(x, 0.3) / np.abs(lowpass(x, 0.3)).max(), 0.01, 0.1)


def zip_(_):
    """a strap cinched tight: a ratchet run that speeds up, a final clack"""
    t = tt(0.5)
    x = np.zeros_like(t)
    o = 0.0
    for k in range(9):
        x += tick_at(t, o, 350, 1500 + 60 * k)
        o += 0.05 * (0.9 ** k)
    x += 1.2 * tick_at(t, o + 0.04, 250, 900)
    return fade(x / np.abs(x).max())


def tick(t0):
    """the alarm clock ticking to the end, twice a second"""
    t = tt(1.7)
    x = np.zeros_like(t)
    for n in range(4):
        x += (1.0 if n % 2 == 0 else 0.7) * tick_at(t, 0.02 + 0.5 * n, 600, 3600)
    return fade(x / np.abs(x).max())


ANX_CUES = {"thumps": thumps, "heartbeat": heartbeat, "crunch": crunch, "door": door, "engine": engine, "clicks": clicks,
            "creak": creak, "zip": zip_, "tick": tick}

SHIP_CUES = {"sea_bed": sea_bed, "gush": gush, "horn": horn, "crowd": crowd, "shove": shove, "rotor": rotor, "winch": winch,
             "sting": sting, "motor": motor, "groan": groan, "alarm": alarm, "radio": radio, "splash": splash,
             "splash2": splash2, "gurgle": gurgle}

CUES = {"wind_bed": wind_bed, "scope_click": scope_click, "stamp_thud": stamp_thud, "far_crack": far_crack, "chime": chime,
        "ticks": ticks, "whoomp": whoomp, "pop": pop, "gust": gust, "whirr": whirr, "whiff": whiff, "ding_boom": ding_boom,
        "whoosh": whoosh, "whoosh_long": whoosh_long, "whizz": whizz, "ping": ping, "blips": blips, "riser": riser,
        "street_bed": street_bed, "steps": steps, "click": click, "zap": zap, "clank": clank, "clunks": clunks, "rattle": rattle,
        "pssh": pssh, "pops": pops, "tinks": tinks, "roll": roll, "boom": boom, "debris": debris, "rev": rev, "rev2": rev2,
        "beep": beep, "hiss": hiss, "skid": skid, "hum": hum, **SHIP_CUES, **ANX_CUES}
BIG = {"ding_boom", "far_crack", "boom"}  # allowed ~6 dB under the voice peak instead of ~8
SOFT = {"whoosh": 15, "whoosh_long": 15, "riser": 13, "blips": 12, "ping": 11,  # transition sweeteners: quieter (dB under voice peak)
        "steps": 12, "debris": 12, "hum": 13, "hiss": 11, "roll": 11, "beep": 12, "whirr": 12, "skid": 10,
        # ship: sustained loops sit well under the voice, one-shots near the usual level
        "crowd": 22, "alarm": 21, "rotor": 15, "motor": 14, "winch": 15, "radio": 14, "horn": 13, "gush": 10, "groan": 10,
        "gurgle": 10, "sting": 9, "ticks": 12, "chime": 10, "splash2": 11,
        # anx: the kicks land at the usual level, the rest sit under
        "heartbeat": 10, "engine": 14, "creak": 11, "tick": 13, "clicks": 10, "crunch": 11, "door": 9}
BED_END = {"cinema_bed": "A4"}  # beds that stop at another act than A3
PAN = {"whoosh": (-0.6, 0.6), "whoosh_long": (0.5, -0.5), "whizz": (-0.7, 0.7), "rev": (-0.3, 0.6), "rev2": (-0.6, 0.4), "steps": (0.4, 0.1),
       "motor": (0.0, -0.7), "rotor": (0.3, 0.3), "engine": (-0.7, 0.7)}
BEDS = {"wind_bed": wind_bed, "street_bed": street_bed, "sea_bed": sea_bed, "cinema_bed": cinema_bed, "crickets": crickets_bed}
WHOLE_BEDS = {"sea_bed", "crickets"}  # run the whole film instead of stopping at act 3


def load_music(p, n):
    """decode to 48 kHz stereo float, skip the leading silence, return the first n samples (2, n)"""
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", p, "-vn", "-ac", "2", "-ar", str(SR), "-f", "f32le", "-"],
                         capture_output=True, check=True).stdout
    m = np.frombuffer(raw, dtype=np.float32).astype(np.float64).reshape(-1, 2).T
    start = int(np.argmax(np.abs(m).max(axis=0) > 0.01))
    m = m[:, start:start + n]
    return np.pad(m, ((0, 0), (0, n - m.shape[1])))


def env_follow(x, att, rel):
    """peak envelope with attack/release times (s), decimated to 1 ms and back for speed"""
    h = SR // 1000
    e = np.abs(x[: len(x) // h * h]).reshape(-1, h).max(axis=1)
    a, r = np.exp(-1 / (att * 1000)), np.exp(-1 / (rel * 1000))
    out = np.empty_like(e)
    acc = 0.0
    for i, v in enumerate(e):
        acc = a * acc + (1 - a) * v if v > acc else r * acc + (1 - r) * v
        out[i] = acc
    out = np.repeat(out, h)
    return np.pad(out, (0, len(x) - len(out)), mode="edge")


def rms100_max(x):
    w = int(0.1 * SR)
    if len(x) < w:
        return np.sqrt(np.mean(x ** 2))
    c = np.cumsum(np.concatenate([[0], x ** 2]))
    return np.sqrt(((c[w:] - c[:-w]) / w).max())


def main(plan_p, vo_p, out_p, master_p=None, music_p=None, sfx_db=0.0, sfx_duck=0.0):
    plan = json.loads(Path(plan_p).read_text(encoding="utf8"))
    vo = read_wav(vo_p)
    total = int(plan["duration_s"] * SR)
    vo = np.concatenate([vo, np.zeros(max(0, total - len(vo)))])[:total]
    # speech reference: RMS over 100 ms windows that are within 20 dB of the loudest
    w = int(0.1 * SR)
    r = np.sqrt(np.array([np.mean(vo[i:i + w] ** 2) for i in range(0, len(vo) - w, w)]) + 1e-12)
    speech_rms = np.sqrt(np.mean(r[r > r.max() * 0.1] ** 2))
    vo_peak = np.abs(vo).max()
    db = lambda x: 20 * np.log10(max(x, 1e-9))
    print(f"voice: peak {db(vo_peak):.1f} dBFS, speech RMS {db(speech_rms):.1f} dBFS")
    sfx = np.zeros((2, total))
    acts = plan.get("acts", [])
    bed_end = next((a["t"] for a in acts if a["id"] == "A3"), plan["duration_s"])
    for cue in plan["sfx"]:
        kind, t0 = cue["id"], cue["t"]
        if kind in BEDS:
            end = plan["duration_s"] if kind in WHOLE_BEDS else next((a["t"] for a in acts if a["id"] == BED_END[kind]), bed_end) if kind in BED_END else bed_end
            x = BEDS[kind](end - t0 + 0.4)
            g = speech_rms * 10 ** (-(26 if music_p else 20) / 20) / rms100_max(x)
        else:
            x = CUES[kind](t0)
            g = vo_peak * 10 ** (-SOFT.get(kind, 6 if kind in BIG else 8) / 20)  # peak target
            cap = speech_rms * 10 ** (-6 / 20) / max(rms100_max(x * g), 1e-9)
            g *= min(1.0, cap)
        x = x * g
        p0, p1 = PAN.get(kind, (0, 0))
        pan = np.linspace(p0, p1, len(x))
        st = np.stack([x * np.sqrt((1 - pan) / 2) * np.sqrt(2), x * np.sqrt((1 + pan) / 2) * np.sqrt(2)])
        a = int(max(0, t0 - 0.01) * SR)
        b = min(total, a + len(x))
        sfx[:, a:b] += st[:, : b - a]
        print(f"{t0:6.2f}s {kind:12s} peak {db(np.abs(x).max()):6.1f} dBFS, loudest 100 ms {db(rms100_max(x)):6.1f} dBFS")
    if sfx_db or sfx_duck:
        # optional: all SFX down by sfx_db, and ducked a further sfx_duck dB while the voice speaks (the SFX stay full
        # in the gaps between lines, so they still land, but never mask a word)
        ev = env_follow(vo, 0.02, 0.25)
        k = np.clip(ev / (vo_peak * 0.15), 0, 1)
        sfx *= 10 ** (-sfx_db / 20) * (1 - (1 - 10 ** (-sfx_duck / 20)) * k)
        print(f"sfx: -{sfx_db:.1f} dB overall, -{sfx_duck:.1f} dB more under the voice")
    mix = vo[None, :] + sfx
    if music_p:
        mus = load_music(music_p, total)
        mono = mus.mean(axis=0)
        w = int(0.4 * SR)
        rr = np.sqrt(np.array([np.mean(mono[i:i + w] ** 2) for i in range(0, total - w, w)]) + 1e-12)
        mus_rms = np.sqrt(np.mean(rr[rr > rr.max() * 0.1] ** 2))
        g = speech_rms * 10 ** (-12 / 20) / mus_rms  # bed ~12 dB under the speech between lines
        # -3 dB duck under the voice (fast attack, slow release)
        e = env_follow(vo, 0.03, 0.35)
        duck = 1 - (1 - 10 ** (-3 / 20)) * np.clip(e / (vo_peak * 0.15), 0, 1)
        gain = g * duck
        gain[: int(0.3 * SR)] *= np.linspace(0, 1, int(0.3 * SR))
        ding = next((c["t"] for c in plan["sfx"] if c["id"] == "ding_boom"), None)
        boomt = next((c["t"] for c in plan["sfx"] if c["id"] == "boom"), None)
        if ding is not None:
            # the payoff: the music drops out just before the DING, so the hit lands alone
            a, b = int((ding - 0.16) * SR), int((ding - 0.02) * SR)
            gain[a:b] *= np.linspace(1, 0, b - a)
            gain[b:] = 0
            note = f"out at {ding - 0.02:.2f}s"
        elif boomt is not None:
            # a mid-story hit: the music dips out under the boom and swells back over 1.4 s
            a, b, c = int((boomt - 0.14) * SR), int((boomt - 0.01) * SR), int((boomt + 1.4) * SR)
            gain[a:b] *= np.linspace(1, 0, b - a)
            gain[b:c] *= np.linspace(0, 1, c - b) ** 2
            note = f"dips under the boom at {boomt:.2f}s"
        else:
            note = "no dips"
        mix += mus * gain
        print(f"music: bed {db(mus_rms * g):.1f} dBFS RMS (speech {db(speech_rms):.1f}), {note}")
    # the end: a 0.6 s fade on the last of the picture (voice is already silent there)
    nf = int(0.6 * SR)
    mix[:, -nf:] *= np.linspace(1, 0, nf)
    write_wav(out_p, mix * 0.9 / max(1.0, np.abs(mix).max()))
    print("wrote", out_p, f"({total / SR:.2f} s)")
    if master_p:
        flt = "loudnorm=I=-14:TP=-1.5:LRA=7"  # TP target with margin: the measured true peak must stay under -1 dBTP
        r1 = subprocess.run(["ffmpeg", "-hide_banner", "-i", out_p, "-af", flt + ":print_format=json", "-f", "null", "-"], capture_output=True, text=True)
        js = r1.stderr[r1.stderr.rfind("{"): r1.stderr.rfind("}") + 1]
        m = json.loads(js)
        flt2 = (f"{flt}:measured_I={m['input_i']}:measured_TP={m['input_tp']}:measured_LRA={m['input_lra']}:"
                f"measured_thresh={m['input_thresh']}:offset={m['target_offset']}:linear=true")
        subprocess.run(["ffmpeg", "-y", "-hide_banner", "-loglevel", "error", "-i", out_p, "-af", flt2, "-ar", str(SR), master_p], check=True)
        r3 = subprocess.run(["ffmpeg", "-hide_banner", "-i", master_p, "-af", flt + ":print_format=json", "-f", "null", "-"], capture_output=True, text=True)
        m3 = json.loads(r3.stderr[r3.stderr.rfind("{"): r3.stderr.rfind("}") + 1])
        print(f"mastered {master_p}: {m3['input_i']} LUFS, {m3['input_tp']} dBTP, LRA {m3['input_lra']}")


if __name__ == "__main__":
    a = sys.argv[1:]
    master = a[a.index("--master") + 1] if "--master" in a else None
    music = a[a.index("--music") + 1] if "--music" in a else None
    sfx_db = float(a[a.index("--sfx-db") + 1]) if "--sfx-db" in a else 0.0
    sfx_duck = float(a[a.index("--sfx-duck") + 1]) if "--sfx-duck" in a else 0.0
    main(a[0], a[1], a[2], master, music, sfx_db, sfx_duck)
