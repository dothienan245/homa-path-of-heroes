"""v1.1.0e — soft interface sounds for HoMa, and a gentler top end for the bright effect files.

Interface sounds are rebuilt as wood and bamboo ticks and soft đàn tranh plucks (nothing above ~3.5 kHz).
Bright effect files (coins, latches, page flips, swishes) are low-passed so they stop cutting through.

    python3 tools/ui_render.py assets/audio/sfx
"""
import subprocess, sys, os
import numpy as np
from scipy import signal

SR = 44100
OUT = sys.argv[1] if len(sys.argv) > 1 else "assets/audio/sfx"
rng = np.random.default_rng(42)


def t(sec):
    return np.arange(int(SR * sec)) / SR


def reson(x, f, q):
    b, a = signal.iirpeak(f / (SR / 2), q)
    return signal.lfilter(b, a, x)


def lp(x, f, order=4):
    b, a = signal.butter(order, f / (SR / 2), "low")
    return signal.lfilter(b, a, x)


def wood(f, dec=0.045, ratio=2.6, sec=0.18):
    """A struck piece of wood or bamboo: a click through two body resonances."""
    ex = np.zeros(int(SR * sec)); n = int(SR * 0.002)
    ex[:n] = rng.standard_normal(n) * np.hanning(n)
    y = reson(ex, f, 18) + 0.35 * reson(ex, f * ratio, 22)
    y *= np.exp(-t(sec) / dec)
    return lp(y, 3200)


def pluck(f, sec=0.6, bright=2):
    """Karplus-Strong string, plucked with a finger (soft)."""
    N = int(round(SR / f)); w = rng.uniform(-1, 1, N)
    for _ in range(bright + 2):
        w = (w + np.roll(w, 1)) * 0.5
    out = np.zeros(int(SR * sec)); buf = w.copy(); p = 0
    for i in range(len(out)):
        q = (p + 1) % N; v = buf[p]; out[i] = v; buf[p] = (v * 0.55 + buf[q] * 0.45) * 0.998; p = q
    out *= np.exp(-t(sec) / (sec / 2.5))
    return lp(out, 3000)


def place(n, *parts):
    y = np.zeros(int(SR * n))
    for x, g, off in parts:
        o = int(SR * off); x = x[: len(y) - o]; y[o:o + len(x)] += g * x
    return y


def save(name, x, peak_db):
    x = x / (np.abs(x).max() + 1e-9) * 10 ** (peak_db / 20)
    k = min(len(x), int(SR * 0.01)); x[-k:] *= np.linspace(1, 0, k)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(SR), "-ac", "1", "-i", "-", "-b:a", "64k",
                    f"{OUT}/{name}.mp3"], input=x.astype(np.float32).tobytes(), check=True)


def soften(name, cutoff):
    path = f"{OUT}/{name}.mp3"
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"],
                         capture_output=True, check=True).stdout
    x = np.frombuffer(raw, np.float32).astype(np.float64)
    pk = np.abs(x).max()
    y = lp(lp(x, cutoff), cutoff * 1.4)
    save(name, y, 20 * np.log10(pk + 1e-9))


if __name__ == "__main__":
    D5, A4, D4 = 587.3, 440.0, 293.7
    save("ui_click", wood(1150, 0.03, sec=0.1), -4)                                   # small wooden tick
    save("ui_tab", wood(820, 0.04, 2.4, 0.12), -4)                                    # lower, rounder tick
    save("ui_toggle", place(0.2, (wood(1250, 0.025, sec=0.1), 1, 0), (wood(950, 0.03, sec=0.1), 0.8, 0.055)), -5)   # phách: two taps
    save("ui_open", place(0.5, (pluck(A4, 0.45), 0.8, 0), (pluck(D5, 0.45), 1, 0.06)), -8)     # đàn tranh: up a fourth
    save("ui_close", place(0.5, (pluck(D5, 0.45), 0.8, 0), (pluck(A4, 0.45), 1, 0.06)), -9)    # and back down
    save("ui_error", place(0.25, (wood(330, 0.05, 2.1, 0.15), 1, 0), (wood(300, 0.05, 2.1, 0.15), 0.8, 0.09)), -7)  # dull double knock
    # bright effect files: keep their character, take off the glare
    for name, cut in [("loot", 2500), ("equip", 3500), ("book", 3500), ("wave", 3500), ("save", 4000), ("kill", 4000),
                      ("fuse", 4000), ("skill0", 3000), ("skill1", 3500), ("skill2", 4000)]:
        soften(name, cut)
    print("ok")
