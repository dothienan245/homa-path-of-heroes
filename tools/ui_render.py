"""v1.1.0d — interface and event sounds made from real objects, gentle on headphones.

  ui_click   one bronze coin tapped              (Kenney RPG Audio coins: a single clink, pitched down)
  ui_toggle  two bronze coins
  ui_tab     a page turned                       (Kenney book_flip)
  ui_open    a book cover opened                 (Kenney book_open)
  ui_close   a book closed                       (Kenney book_close)
  ui_confirm a small chiêng, struck lightly      (Kenney impact_bell, pitched down, short)
  ui_error   a dull leather thud                 (Kenney drop_leather)
  loot       a handful of bronze coins; equip a leather strap; book page turns; save a book closed;
  wave / stage / level / rare  chiêng strokes of different sizes (they replace the electronic chimes)
Every sound gets a soft start (no click edge), a 4th-order low-pass near 3 kHz and a moderate level:
sharp edges and energy above 3 kHz are what make a sound glare in headphones.

    python3 tools/ui_render.py assets/audio/sfx
"""
import subprocess, sys
import numpy as np
from scipy import signal

SR = 44100
OUT = sys.argv[1] if len(sys.argv) > 1 else "assets/audio/sfx"
K = "/home/claude/audio_src"
RPG = K + "/kenney-rpg-audio-for-godot/addons/kenney rpg audio/"
IMP = K + "/kenney-impact-sounds-for-godot/addons/kenney impact sounds/"


def load(path, rate=1.0, start=0.0, length=None):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"],
                         capture_output=True, check=True).stdout
    x = np.frombuffer(raw, np.float32).astype(np.float64)
    x = x[int(SR * start):]
    if length:
        x = x[: int(SR * length)]
    if rate != 1.0:   # slower and lower: warmer, more "bronze"
        n = int(len(x) / rate)
        x = np.interp(np.linspace(0, len(x) - 1, n), np.arange(len(x)), x)
    return x


def lp(x, f, order=4):
    b, a = signal.butter(order, f / (SR / 2), "low")
    return signal.lfilter(b, a, x)


def hp(x, f, order=2):
    b, a = signal.butter(order, f / (SR / 2), "high")
    return signal.lfilter(b, a, x)


def trim(x, th=0.004):
    e = np.abs(x); m = e.max() + 1e-9
    idx = np.where(e > th * m)[0]
    return x[max(0, idx[0] - 10): idx[-1] + 50] if len(idx) else x


def shape(x, attack=0.004, tail=0.04, length=None):
    """soft start (no click edge), faded end, optional cut"""
    x = trim(x)
    if length:
        x = x[: int(SR * length)]
    x = x.copy(); a = min(len(x), int(SR * attack)); x[:a] *= np.linspace(0, 1, a) ** 2
    k = min(len(x), int(SR * tail)); x[-k:] *= np.linspace(1, 0, k)
    return x


def place(sec, *parts):
    y = np.zeros(int(SR * sec))
    for x, g, off in parts:
        o = int(SR * off); x = x[: max(0, len(y) - o)]; y[o:o + len(x)] += g * x
    return y


def save(name, x, peak_db, cut=3000):
    x = lp(hp(x, 90), cut)
    x = shape(x, 0.003, 0.03)
    x = x / (np.abs(x).max() + 1e-9) * 10 ** (peak_db / 20)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(SR), "-ac", "1", "-i", "-", "-b:a", "80k",
                    f"{OUT}/{name}.mp3"], input=x.astype(np.float32).tobytes(), check=True)


def coin(rate=0.62):
    # the first clink of the coin handful, slowed down: one bronze coin, not a jingle of tin
    return shape(load(RPG + "handle_coins.ogg", rate, 0.143, 0.13), 0.003, 0.06)


def chieng(rate, length):
    return shape(load(IMP + "impact_bell_heavy_002.ogg", rate), 0.006, length * 0.6, length)


if __name__ == "__main__":
    save("ui_click", coin(0.52), -7, 2300)
    save("ui_toggle", place(0.25, (coin(0.56), 1, 0), (coin(0.48), 0.8, 0.07)), -8, 2300)
    save("ui_tab", shape(load(RPG + "book_flip_3.ogg", 0.92), 0.008, 0.06), -8, 2400)
    save("ui_open", shape(load(RPG + "book_open.ogg", 0.9), 0.005, 0.05), -10, 2800)
    save("ui_close", shape(load(RPG + "book_close.ogg", 1.0), 0.004, 0.05), -10, 2800)
    save("ui_confirm", chieng(0.7, 0.7), -12, 2600)
    save("ui_error", shape(load(RPG + "drop_leather.ogg", 0.9), 0.004, 0.08, 0.3), -9, 1800)
    # event sounds of the same family
    save("loot", shape(load(RPG + "handle_coins.ogg", 0.66), 0.005, 0.1), -8, 2200)
    save("equip", shape(load(RPG + "handle_small_leather.ogg", 0.95), 0.004, 0.06), -8, 2800)
    save("book", shape(load(RPG + "book_flip_2.ogg", 0.92), 0.008, 0.08), -7, 2400)
    save("save", shape(load(RPG + "book_close.ogg", 0.95), 0.004, 0.05), -7, 2800)
    save("wave", chieng(0.8, 0.6), -10, 2600)
    save("stage", chieng(0.62, 1.3), -6, 2400)
    save("level", place(1.4, (chieng(0.7, 1.0), 1, 0), (chieng(0.93, 0.9), 0.7, 0.16)), -6, 2600)
    save("rare", place(1.0, (chieng(0.9, 0.8), 1, 0), (coin(0.7), 0.6, 0.02)), -8, 2600)
    print("ok")
