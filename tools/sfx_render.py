"""Render the per-school skill sounds for HoMa v1.1.0c.

Each T1 school gets a "body" (the physical blow, built on Kenney CC0 impact samples)
and an "accent" (the school's element, synthesised here). T2 skills play the body of
their first parent and the accent of the second, so they sound like a mix of both.

Files per school s:  s_b0, s_b1 (single-target body), s_ba (AoE body),
                     s_x (accent), s_xa (AoE accent), s_c (cast: buffs, heals, shields)
"""
import subprocess, os, sys
import numpy as np
from scipy import signal

SR = 44100
K = "/home/claude/audio_src"
IMP = K + "/kenney-impact-sounds-for-godot/addons/kenney impact sounds/"
RPG = K + "/kenney-rpg-audio-for-godot/addons/kenney rpg audio/"
OUT = sys.argv[1] if len(sys.argv) > 1 else "/home/claude/p110c/sfx"
os.makedirs(OUT, exist_ok=True)
rng = np.random.default_rng(1100)


def load(path, rate=1.0):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"],
                         capture_output=True, check=True).stdout
    x = np.frombuffer(raw, dtype=np.float32).astype(np.float64)
    if rate != 1.0:  # pitch/speed change by resampling
        n = int(len(x) / rate)
        x = np.interp(np.linspace(0, len(x) - 1, n), np.arange(len(x)), x)
    return trim(x)


def trim(x, th=0.01):
    idx = np.where(np.abs(x) > th * np.max(np.abs(x) + 1e-9))[0]
    if not len(idx):
        return x
    return x[max(0, idx[0] - 30): idx[-1] + 200]


def t(sec):
    return np.arange(int(SR * sec)) / SR


def env(sec, a=0.005, d=0.15):
    tt = t(sec)
    e = np.minimum(1, tt / max(a, 1e-4)) * np.exp(-np.maximum(0, tt - a) / d)
    return e


def noise(sec):
    return rng.standard_normal(int(SR * sec))


def bp(x, lo, hi, order=2):
    b, a = signal.butter(order, [lo / (SR / 2), hi / (SR / 2)], "band")
    return signal.lfilter(b, a, x)


def lp(x, f, order=2):
    b, a = signal.butter(order, f / (SR / 2), "low")
    return signal.lfilter(b, a, x)


def hp(x, f, order=2):
    b, a = signal.butter(order, f / (SR / 2), "high")
    return signal.lfilter(b, a, x)


def sweep(sec, f0, f1, kind="exp"):
    tt = t(sec)
    f = f0 * (f1 / f0) ** (tt / sec) if kind == "exp" else f0 + (f1 - f0) * tt / sec
    return np.sin(2 * np.pi * np.cumsum(f) / SR)


def mix(*parts):
    n = max(len(p) for p, _, _ in parts)
    y = np.zeros(n)
    for p, gain, off in parts:
        o = int(off * SR)
        p = p[: max(0, n - o)]
        y[o:o + len(p)] += gain * p
    return y


def verb(x, sec=0.6, wet=0.25):
    ir = noise(sec) * np.exp(-t(sec) / (sec / 4))
    ir = lp(ir, 5000)
    y = signal.fftconvolve(x, ir)[: len(x) + int(SR * sec)]
    y = y / (np.max(np.abs(y)) + 1e-9) * np.max(np.abs(x))
    return np.concatenate([x, np.zeros(len(y) - len(x))]) * (1 - wet) + y * wet


def fade(x, sec=0.03):
    n = min(len(x), int(SR * sec))
    x = x.copy()
    x[-n:] *= np.linspace(1, 0, n)
    return x


def save(name, x, maxlen=1.4):
    x = fade(trim(x)[: int(SR * maxlen)])
    x = x / (np.max(np.abs(x)) + 1e-9) * 10 ** (-3 / 20)
    raw = x.astype(np.float32).tobytes()
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(SR), "-ac", "1", "-i", "-",
                    "-ar", "44100", "-ac", "1", "-b:a", "64k", f"{OUT}/{name}.mp3"], input=raw, check=True)


# ---------- element accents (synthesised) ----------
def crackle(sec, density, lo, hi):
    x = np.zeros(int(SR * sec))
    for _ in range(int(density * sec)):
        i = rng.integers(0, len(x) - 400)
        ln = rng.integers(40, 300)
        x[i:i + ln] += rng.standard_normal(ln) * np.exp(-np.arange(ln) / (ln / 4)) * rng.uniform(0.3, 1)
    return bp(x, lo, hi)


def zap(sec=0.32, big=False):           # Thunder: electric crackle + falling arc
    sq = signal.square(2 * np.pi * np.cumsum(rng.choice([700, 950, 1300, 1800, 2400], int(SR * sec)) * 0 +
                                             np.repeat(rng.uniform(600, 2600, int(sec * 60) + 1), SR // 60)[: int(SR * sec)]) / SR)
    gate = np.repeat(rng.random(int(sec * 300) + 1) > 0.35, SR // 300 + 1)[: int(SR * sec)]
    a = bp(sq * gate, 500, 7000) * env(sec, 0.002, sec / 3)
    arc = sweep(sec, 2600, 300) * env(sec, 0.002, sec / 4)
    parts = [(a, 0.7, 0), (arc, 0.35, 0), (crackle(sec, 80, 2000, 8000), 0.6, 0)]
    if big:   # thunder roll for AoE
        roll = lp(noise(1.1), 220) * env(1.1, 0.06, 0.35)
        parts += [(roll / (np.max(np.abs(roll)) + 1e-9), 0.9, 0.05)]
    return mix(*parts)


def fire(sec=0.45, big=False):          # Flame: rushing burst + crackles
    body = bp(noise(sec), 250, 2200) * env(sec, 0.04, sec / 3.5)
    whoosh = bp(noise(sec), 600, 1800) * np.sin(np.pi * np.clip(t(sec) / sec, 0, 1)) ** 2
    parts = [(body, 1.0, 0), (whoosh, 0.4, 0), (crackle(sec + 0.2, 45, 1800, 7000), 0.8, 0.05)]
    if big:
        roar = lp(noise(0.9), 400) * env(0.9, 0.08, 0.3)
        parts.append((roar / (np.max(np.abs(roar)) + 1e-9), 0.9, 0))
    return mix(*parts)


def warp(sec=0.35, big=False):          # Void: swelling tear that snaps shut
    tt = t(sec)
    sw = sweep(sec, 1400, 140) * np.sin(2 * np.pi * 37 * tt)
    swell = bp(noise(sec), 900, 4000) * (tt / sec) ** 2
    snap = hp(noise(0.03), 3000) * env(0.03, 0.001, 0.008)
    parts = [(sw * env(sec, 0.08, sec / 2), 0.7, 0), (swell, 0.5, 0), (snap, 0.8, sec * 0.9)]
    if big:
        rift = sweep(0.8, 90, 45) * env(0.8, 0.05, 0.3)
        parts.append((rift, 0.8, sec * 0.8))
    return mix(*parts)


def ring(f0=420, sec=0.55, big=False):  # Iron: struck metal partials
    tt = t(sec)
    y = sum(a * np.sin(2 * np.pi * f0 * r * tt) * np.exp(-tt / (sec / (1 + i)))
            for i, (r, a) in enumerate([(1, 1), (2.76, 0.6), (5.40, 0.35), (8.93, 0.2)]))
    parts = [(y, 1.0, 0)]
    if big:   # ground shake
        thump = sweep(0.6, 90, 40) * env(0.6, 0.004, 0.18)
        parts.append((thump, 1.0, 0))
    return mix(*parts)


def bell(f0=660, sec=0.9, big=False):   # Heaven: bell tone + soul pulled upwards
    tt = t(sec)
    y = sum(a * np.sin(2 * np.pi * f0 * r * tt) * np.exp(-tt / (sec / (0.8 + i * 0.7)))
            for i, (r, a) in enumerate([(1, 1), (2.0, 0.5), (2.4, 0.35), (3.0, 0.25), (4.5, 0.15)]))
    drain = np.zeros(int(SR * sec))
    nn = noise(sec)
    for k in range(8):   # band-pass that rises: a breath drawn out of the target
        seg = slice(int(k * len(nn) / 8), int((k + 1) * len(nn) / 8))
        c = 300 * (2600 / 300) ** (k / 7)
        drain[seg] = bp(nn, c * 0.8, c * 1.25)[seg]
    drain *= np.sin(np.pi * tt / sec)
    parts = [(y, 0.7, 0), (drain, 0.6, 0)]
    if big:
        parts.append((bell(f0 * 0.5, 1.2)[: int(SR * 1.2)], 0.6, 0.08))
    return mix(*parts)


def hiss(sec=0.45, big=False):          # Poison: hiss of mist + wet bubbles
    h = bp(noise(sec), 2800, 8000) * env(sec, 0.03, sec / 3)
    parts = [(h, 0.7, 0)]
    for k in range(9 if big else 5):
        f = rng.uniform(280, 900)
        b = sweep(0.05, f, f * 1.9) * env(0.05, 0.002, 0.015)
        parts.append((b, 0.55, rng.uniform(0.02, sec)))
    if big:
        cloud = bp(noise(0.9), 400, 1600) * np.sin(np.pi * t(0.9) / 0.9) ** 2
        parts.append((cloud, 0.6, 0.05))
    return mix(*parts)


def rumble(sec=0.5, big=False):         # Mountain: deep earth thud + gravel
    thud = sweep(sec, 75, 38) * env(sec, 0.003, sec / 3)
    low = lp(noise(sec), 160) * env(sec, 0.01, sec / 3)
    low /= np.max(np.abs(low)) + 1e-9
    parts = [(thud, 1.0, 0), (low, 0.7, 0), (crackle(sec, 60, 700, 2600), 0.7, 0.03)]
    if big:
        parts.append((rumble(0.9)[: int(SR * 0.9)], 0.7, 0.12))
    return mix(*parts)


def sparkle(sec=0.5, big=False):        # Star: falling-star chimes (pentatonic)
    notes = [2349, 2637, 3136, 3520, 4186]
    parts = []
    seq = notes if not big else notes + [n * 0.5 for n in notes]
    for i, f in enumerate(seq):
        p = (np.sin(2 * np.pi * f * t(0.35)) + 0.3 * np.sin(2 * np.pi * f * 2.01 * t(0.35))) * env(0.35, 0.002, 0.08)
        parts.append((p, 0.5, i * (0.035 if not big else 0.05)))
    parts.append((hp(noise(sec), 6000) * env(sec, 0.01, sec / 4), 0.25, 0))
    return mix(*parts)


ACC = {"thunder": zap, "flame": fire, "void": warp, "iron": ring, "heaven": bell,
       "poison": hiss, "mountain": rumble, "star": sparkle}

# ---------- bodies (Kenney CC0 impacts) ----------
BODY = {
    "thunder":  ([RPG + "knife_slice.ogg", RPG + "knife_slice_2.ogg"], IMP + "impact_metal_light_002.ogg", 1.0),
    "flame":    ([IMP + "impact_punch_heavy_000.ogg", IMP + "impact_punch_heavy_002.ogg"], IMP + "impact_punch_heavy_004.ogg", 0.95),
    "void":     ([RPG + "knife_slice.ogg", RPG + "knife_slice_2.ogg"], IMP + "impact_glass_light_001.ogg", 1.3),
    "iron":     ([IMP + "impact_metal_heavy_000.ogg", IMP + "impact_plate_heavy_001.ogg"], IMP + "impact_plate_heavy_003.ogg", 0.95),
    "heaven":   ([IMP + "impact_soft_medium_000.ogg", IMP + "impact_soft_medium_002.ogg"], IMP + "impact_soft_heavy_001.ogg", 1.0),
    "poison":   ([RPG + "knife_slice_2.ogg", IMP + "impact_soft_medium_003.ogg"], IMP + "impact_soft_heavy_003.ogg", 0.9),
    "mountain": ([IMP + "impact_mining_000.ogg", IMP + "impact_wood_heavy_001.ogg"], IMP + "impact_mining_003.ogg", 0.85),
    "star":     ([IMP + "impact_glass_medium_000.ogg", IMP + "impact_glass_light_003.ogg"], IMP + "impact_glass_heavy_001.ogg", 1.05),
}

if __name__ == "__main__":
    for s, (singles, aoe, rate) in BODY.items():
        for i, path in enumerate(singles):
            save(f"{s}_b{i}", load(path, rate * (1 + 0.03 * i)), 0.6)
        a = load(aoe, rate * 0.85)
        save(f"{s}_ba", verb(a, 0.5, 0.3), 1.0)
        save(f"{s}_x", ACC[s](), 0.8)
        save(f"{s}_xa", verb(ACC[s](big=True), 0.7, 0.3), 1.4)
        c = ACC[s]()
        save(f"{s}_c", verb(c, 0.8, 0.4), 1.2)
    print("ok", len(os.listdir(OUT)))
