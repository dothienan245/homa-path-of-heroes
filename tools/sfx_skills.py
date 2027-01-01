#!/usr/bin/env python3
"""v1.1.7f: one sound for each of the 36 skills, one for calling the shadow clone, and five for what happens to a body: python3 tools/sfx_skills.py <Kenney packs> <out folder> [id …]
Every martial art is a material of its own; the three skills of an art are three things that happen to it. What is heard follows the painting of the skill (assets/fx):
moments 1 and 2 are the run-up, moment 3 is the blow. It falls PEAK seconds into the file; audio.js starts the file so that it meets the strongest picture.
Nothing glares: no pure tone above 1.8 kHz, little between 2 and 5 kHz, next to nothing above 5 kHz (see master). All skills of one rank are equally loud.
Samples: Kenney Impact Sounds and RPG Audio (CC0). Everything else is made here."""
import subprocess, sys, zlib
from pathlib import Path
import numpy as np
from scipy import signal
SR = 44100
PEAK = {1: .10, 2: .10, 3: .15}                       # where the blow falls, by skill
LONG = {1: .55, 2: .8, 3: 1.2}                        # no file is longer: the picture is gone after .48, .48 and .7 seconds, only the room rings on
LOUD = {1: -19.0, 2: -18.0, 3: -15.5}                 # the loudest 50 ms, A-weighted
R = np.random.default_rng(1)
SRC = Path(".")
N = lambda s: int(SR * s)
T = lambda s: np.arange(N(s)) / SR
def n1(x): return x / (np.max(np.abs(x)) + 1e-9)
def noise(s): return R.standard_normal(N(s))
def _f(x, f, kind, o=2): return signal.sosfilt(signal.butter(o, f, kind, fs=SR, output="sos"), x)
def lp(x, f, o=2): return _f(x, f, "low", o)
def hp(x, f, o=2): return _f(x, f, "high", o)
def bp(x, a, b, o=2): return _f(x, [a, b], "band", o)
def dec(s, a=.004, d=.15): t = T(s); return np.minimum(1, t / a) * np.exp(-np.maximum(0, t - a) / d)
def hump(s, at=.5, p=2): t = T(s) / s; return np.where(t < at, np.sin(np.pi / 2 * t / at), np.cos(np.pi / 2 * (t - at) / (1 - at))) ** p      # a swell with its top at `at`
def glide(s, *f): t = np.linspace(0, 1, N(s)); return np.exp(np.interp(t, np.linspace(0, 1, len(f)), np.log(f)))
def osc(fr, ph=0.): return np.sin(2 * np.pi * np.cumsum(fr) / SR + ph)
def saw(fr, k=8): p = 2 * np.pi * np.cumsum(fr) / SR; return sum(np.sin(p * i) / i for i in range(1, k + 1))
def sweep_noise(s, lo, hi, q=.6, steps=24):           # noise whose band slides from lo to hi (lists of the same length)
    x = noise(s); c = glide(s, *lo) if hi is None else np.sqrt(glide(s, *lo) * glide(s, *hi)); out = np.zeros(len(x)); w = max(256, len(x) // steps); win = np.hanning(2 * w)
    for i in range(0, len(x), w):
        a, b = max(0, i - w), min(len(x), i + w); f = c[min(i, len(c) - 1)]; seg = bp(x[a:b], max(30, f * (1 - q / 2)), min(16000, f * (1 + q / 2))); out[a:b] += n1(seg) * win[w - (i - a): w + (b - i)]
    return out
def modal(f0, ratios, amps, decs, s): t = T(s); return sum(a * np.sin(2 * np.pi * f0 * r * t + i) * np.exp(-t / d) for i, (r, a, d) in enumerate(zip(ratios, amps, decs)))
def grains(s, rate, lo, hi, ln=(.002, .008), shape=None):   # many tiny pieces: crackle, gravel, tearing paper
    x = np.zeros(N(s)); k = int(rate * s); at = np.sort(R.random(k)) if shape is None else np.interp(R.random(k), np.cumsum(shape) / np.sum(shape), np.linspace(0, 1, len(shape)))
    for u in at:
        L = N(R.uniform(*ln)); i = int(u * (len(x) - L - 1)); x[i:i + L] += R.standard_normal(L) * np.exp(-np.arange(L) / (L / 3.5)) * R.uniform(.25, 1)
    return bp(x, lo, hi)
def drop(f, s=.09, up=1.8): return osc(glide(s, f, f * up)) * dec(s, .003, s / 3.2)                # one bubble or drop
def pluck(f, s=.5, soft=.5, d=.996):                   # a plucked string (Karplus–Strong): silk, đàn tranh
    L = max(2, int(SR / f)); b = lp(R.standard_normal(L + 200), 600 + 2600 * (1 - soft))[200:]; y = np.zeros(N(s)); y[:L] = b
    a = signal.lfilter([1], np.r_[1, np.zeros(L - 1), -d * .5, -d * .5], y); return n1(a) * np.minimum(1, T(s) / .002)
def voice(s, f, form, breath=.35, vib=5.):             # a breath with vowels in it; form = [(centre, width, level)]
    fr = f if isinstance(f, np.ndarray) else np.full(N(s), float(f)); fr = fr * (1 + .012 * np.sin(2 * np.pi * vib * T(s))); g = saw(fr, 18) + breath * 6 * noise(s); return n1(sum(l * n1(bp(g, c - w / 2, c + w / 2)) for c, w, l in form))
def smp(p, rate=1., cut=5200, ln=None):                # a Kenney sample, slowed down and softened
    q = next(SRC.rglob(p + ".ogg")); r = subprocess.run(["ffmpeg", "-v", "error", "-i", str(q), "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout; x = np.frombuffer(r, np.float32).astype(float)
    i = np.where(np.abs(x) > .01 * np.abs(x).max())[0]; x = x[max(0, i[0] - 20): i[-1] + 100]; x = np.interp(np.arange(0, len(x) - 1, rate), np.arange(len(x)), x); x = lp(x, cut)
    if ln: x = x[:N(ln)] * np.linspace(1, 0, len(x[:N(ln)])) ** .7
    return n1(x) * np.minimum(1, np.arange(len(x)) / 60)
def thump(f=70, s=.35, d=.1, f1=None): return osc(glide(s, f * 2.1, f, f1 or f * .8, (f1 or f * .8) * .95)) * dec(s, .003, d)
def mix(s, *l):                                        # (sound, gain, start)
    y = np.zeros(N(s))
    for x, g, at in l:
        i = N(max(0, at)); x = n1(x)[: max(0, len(y) - i)]; y[i:i + len(x)] += g * x
    return y
def room(x, wet, s=.7, tone=2600):
    ir = lp(noise(s), tone) * np.exp(-T(s) / (s / 5)); ir[: N(.012)] = 0; w = signal.fftconvolve(x, ir)[: len(x)]; return x + wet * n1(w) * np.max(np.abs(x))
def echo(x, at, g, tone=2400): y = x.copy(); [y.__setitem__(slice(N(a), None), y[N(a):] + k * lp(x, tone)[: len(x) - N(a)]) for a, k in zip(at, g)]; return y
def backw(x): return x[::-1]
P1, P3 = .10, .15
# ---------------------------------------------------------------- the twelve materials
def thunder(k):                                        # dry sparks, a buzzing bow of current, thunder far away
    buzz = lambda s, f: bp(saw(np.full(N(s), float(f)) * (1 + .05 * np.sign(np.sin(2 * np.pi * 31 * T(s)))), 24) * (.55 + .45 * np.sign(np.sin(2 * np.pi * 47 * T(s) + 3 * np.sin(2 * np.pi * 11 * T(s))))), 180, 2300)
    snap = lambda s=.12: mix(s, (grains(s, 260, 500, 3000, (.001, .004)) * dec(s, .001, s / 3), 1, 0), (bp(noise(s), 350, 1900) * dec(s, .001, .018), .9, 0))
    if k == 1: return mix(.55, (sweep_noise(.16, [500, 1500, 900], None, .8) * hump(.16, .7), .5, 0), (snap(.14), 1, P1), (buzz(.3, 92) * dec(.3, .004, .085), .95, P1), (thump(95, .25, .06), .7, P1), (grains(.3, 60, 500, 2600) * dec(.3, .01, .1), .35, P1 + .06))
    if k == 2: return room(mix(.9, *[(snap(.13), [.7, 1, .85, .75][i], P1 - .055 + .075 * i) for i in range(4)], *[(buzz(.12, [82, 98, 110, 131][i]) * dec(.12, .003, .05), .95, P1 - .05 + .075 * i) for i in range(4)], (lp(noise(.7), 260) * hump(.7, .25), .7, P1 + .08), (grains(.4, 45, 500, 2400) * dec(.4, .01, .14), .3, P1 + .25)), .18)
    roll = lp(noise(1.25), 230) * (.55 + .45 * np.interp(T(1.25), np.linspace(0, 1.25, 13), R.random(13))) * hump(1.25, .12, 1)
    return room(mix(1.4, (grains(.15, 120, 600, 2600) * np.linspace(0, 1, N(.15)), .35, 0), *[(snap(.2), g, P3 + a) for g, a in ((1, 0), (.6, .085), (.65, .15))], *[(thump(f, .4, .12), g, P3 + a) for f, g, a in ((66, 1, 0), (82, .5, .085), (72, .55, .15))], (buzz(.6, 73) * dec(.6, .004, .2), 1, P3), (buzz(.45, 110) * dec(.45, .004, .12), .6, P3 + .085), (roll, .7, P3 + .12)), .22, .9)
def flame(k):                                          # air that burns: a flutter of warm noise, coals that pop
    fire = lambda s, lo=140, hi=1100: bp(noise(s), lo, hi) * (.7 + .3 * lp(noise(s), 18) / .03 * .02 + .25 * np.sin(2 * np.pi * 14 * T(s) + 2 * np.sin(2 * np.pi * 5 * T(s))))
    pops = lambda s, r: grains(s, r, 420, 2400, (.002, .006))
    whoomph = lambda s=.4, f=58: mix(s, (thump(f, s, .09), 1, 0), (sweep_noise(s, [900, 420, 180], None, .9) * dec(s, .02, s / 4), .9, 0))
    if k == 1: return mix(.6, (fire(.14) * np.linspace(0, 1, N(.14)) ** 2, .5, 0), (whoomph(.35, 88), 1, P1 - .01), (fire(.45, 200, 1300) * dec(.45, .03, .13), .8, P1), (pops(.4, 30), .35, P1 + .08))
    if k == 2: return room(mix(.95, (sweep_noise(.13, [1500, 700, 300], None, .5) * np.linspace(.1, 1, N(.13)) ** 1.5, .7, 0), (smp("impact_punch_heavy_004", .7, 2600), .9, P1), (thump(46, .6, .17), 1.2, P1), (whoomph(.5, 60), .8, P1), (smp("impact_mining_003", .75, 2000), .35, P1 + .1), (fire(.7, 110, 700) * dec(.7, .05, .22), .6, P1 + .05), (pops(.6, 38), .4, P1 + .14)), .12)
    rain = [(sweep_noise(.16, [1300, 500], None, .5) * hump(.16, .75), .45 * R.uniform(.7, 1), .02 + .055 * i + R.uniform(0, .02)) for i in range(11)] + [(whoomph(.2, R.uniform(80, 120)), .35 * R.uniform(.7, 1), .12 + .055 * i) for i in range(9)]
    return room(mix(1.4, *rain, (whoomph(.6, 50), 1, P3), (fire(1.2, 120, 1000) * hump(1.2, .22, 1.4), 1, P3), (pops(1., 34), .35, P3 + .1)), .15, .8)
def void(k):                                           # paper torn across emptiness, breath drawn inwards, a tone that sinks away
    tear = lambda s, a=60, lo=380, hi=1900: grains(s, a * 9, lo, hi, (.001, .004)) * (.6 + .4 * np.sign(np.sin(2 * np.pi * np.cumsum(glide(s, a * .6, a * 1.5)) / SR)))
    sink = lambda s, f, g: osc(glide(s, f, g)) * dec(s, .01, s / 2.6)
    if k == 1: return mix(.5, (backw(bp(noise(.12), 250, 1100) * dec(.12, .002, .04)), .8, 0), (tear(.13, 95) * hump(.13, .25), .9, P1 - .02), (sink(.36, 520, 95), .8, P1), (thump(110, .16, .035), .5, P1))
    if k == 2: return room(echo(mix(.9, (backw(bp(noise(.2), 200, 900) * dec(.2, .002, .07)), .6, 0), *[(mix(.2, (tear(.16, 55, 300, 1300) * hump(.16, .3), .8, 0), (sink(.2, f, f * .62), .8, 0)), g, P1 - .02 + .13 * i) for i, (f, g) in enumerate(((330, 1), (277, .75), (233, .55)))]), (.09, .19), (.3, .16), 1500), .2)
    slabs = [(smp("impact_plank_medium_00%d" % (i % 5), .55 + .06 * i, 1700), .36 * R.uniform(.7, 1), P3 + .02 + .05 * i) for i in range(6)]
    return room(mix(1.4, (backw(bp(noise(.17), 180, 900) * dec(.17, .002, .06)), .7, 0), (tear(.5, 34, 260, 1500) * dec(.5, .005, .17), 1, P3 - .03), *slabs, (thump(52, .6, .2, 38), 1.1, P3), (sink(1.1, 330, 48), .75, P3 + .05), (backw(bp(noise(.36), 160, 800) * dec(.36, .003, .13)), .5, P3 + .2)), .22, 1.)
def iron(k):                                           # hammered plates: low, damped, many partials that do not agree
    plate = lambda f, s=.4, d=.12: modal(f, [1, 1.53, 2.31, 3.17, 4.06], [1, .75, .55, .28, .12], [d, d * .8, d * .55, d * .3, d * .2], s) * np.minimum(1, T(s) / .002)
    if k == 1: return mix(.6, (smp("cloth_2", .8, 1800, .12) * .8, .3, 0), (smp("impact_punch_heavy_000", .85, 2400), 1, P1), (plate(236, .45, .11), .75, P1), (smp("impact_plate_heavy_001", .6, 2200), .5, P1 + .01), (thump(84, .22, .06), .7, P1))
    if k == 2:   # the plates climb in rows and the wall locks
        return room(mix(.9, *[(plate(168 * 2 ** (i / 7), .2, .05), .45 + .08 * i, .0 + .045 * i) for i in range(6)], *[(smp("impact_plate_medium_00%d" % (i % 5), .72 + .05 * i, 2000, .16), .35, .02 + .045 * i) for i in range(6)], (plate(149, .6, .2), 1, .29), (smp("door_close_3", .8, 1500, .22), .6, .29), (thump(74, .3, .1), .6, .29)), .14)
    ring = [(plate(120 * 2 ** (R.integers(0, 12) / 12), .35, .09), .4 * R.uniform(.7, 1), P3 + .05 + .045 * i) for i in range(9)]
    return room(mix(1.4, (smp("cloth_3", .7, 1500, .15), .3, 0), (smp("impact_plate_heavy_003", .5, 1800), .9, P3), (thump(48, .7, .2), 1.3, P3), (plate(98, 1.2, .38), .9, P3), *ring, *[(smp("impact_metal_heavy_00%d" % (i % 5), .5, 1700, .3), .3, P3 + .3 + .08 * i) for i in range(4)]), .2, .9)
def heaven(k):                                         # a breath that sings: silk threads, a soul drawn out
    A = lambda s, f, q=1.: voice(s, f, [(430 * q, 160, 1), (820 * q, 200, .55), (1350, 260, .12)], .3)
    thread = lambda f, s=.5: osc(glide(s, f, f * 1.12, f * 1.06)) * dec(s, .02, s / 3) + .3 * osc(glide(s, 2 * f, 2.24 * f, 2.1 * f)) * dec(s, .02, s / 5)
    if k == 1: return room(mix(.62, (A(.5, glide(.5, 165, 247, 330)) * hump(.5, .28, 1.3), 1, P1 - .07), (thread(330, .4), .5, P1), (smp("impact_soft_medium_000", .9, 1500), .7, P1 - .01), (bp(noise(.4), 500, 1300) * hump(.4, .6), .25, P1)), .22)
    if k == 2:   # a coil that rolls: the voices turn round each other
        w = lambda s, r, p: .5 + .5 * np.sin(2 * np.pi * np.cumsum(glide(s, r, r * 1.9, r * .8)) / SR + p)
        return room(mix(.95, *[(A(.7, f) * hump(.7, .25, 1.2) * w(.7, 6., p), g, 0) for f, p, g in ((147, 0, 1), (156, 2.1, .8), (220, 4.2, .6))], *[(thread(f, .3), .3, .04 + .07 * i) for i, f in enumerate((294, 311, 370, 415, 440))], (lp(noise(.7), 300) * hump(.7, .25), .35, 0)), .22)
    # the sky opens (v1.1.7j, a gate and no mouth): voices climb in fifths, light comes down with the blow, and a second, wider breath draws everything up
    return room(mix(1.4, (bp(noise(.3), 300, 1000) * hump(.3, .5), .45, 0), *[(A(1.1, glide(1.1, f * .84, f, f * 1.06, f * 1.19)) * hump(1.1, .3, 1.1), g, P3 - .12) for f, g in ((110, 1), (165, .8), (220, .55), (330, .3))], (thump(55, .6, .2), 1.1, P3), (modal(196, [1, 1.5, 2, 3.01], [1, .6, .4, .15], [.5, .4, .3, .15], 1.), .55, P3), (sweep_noise(.5, [300, 600, 1300], None, .7) * hump(.5, .7), .55, P3 + .12), (thump(66, .4, .12), .7, P3 + .3), *[(thread(f, .45), .28, P3 + .3 + .05 * n) for n, f in enumerate((330, 440, 494, 660))]), .28, 1.1)
def poison(k):                                         # wet: drops, bubbles, something thick that spreads
    wet = lambda s=.2: bp(noise(s), 260, 1200) * dec(s, .006, s / 4) * (.7 + .3 * np.sin(2 * np.pi * 38 * T(s)))
    bub = lambda n, s, lo=190, hi=620, a=0.: [(drop(R.uniform(lo, hi), R.uniform(.05, .11), R.uniform(1.4, 2.1)), R.uniform(.3, .6), a + s * (i + R.random()) / n) for i in range(n)]
    if k == 1: return mix(.6, *[(drop(f, .06), .5, .03 * i) for i, f in enumerate((420, 350, 520))], (wet(.25), 1, P1), (smp("impact_soft_medium_003", .8, 1500), .9, P1), (drop(240, .13, 1.9), .8, P1 + .02), *bub(6, .38, a=P1 + .08))
    if k == 2: return mix(.95, (sweep_noise(.1, [700, 1500], None, .35) * hump(.1, .8), .6, 0), (smp("impact_wood_light_002", .85, 2300, .1), .9, P1), (thump(120, .15, .03), .6, P1), *[(osc(glide(.2, 92, 70)) * dec(.2, .02, .06), .8 * .8 ** i, P1 + .11 + .1 * i) for i in range(4)], *[(drop(R.uniform(150, 300), .1, 1.6), .45, P1 + .14 + .1 * i) for i in range(4)], (wet(.5) * hump(.5, .4), .3, P1 + .1))
    burst = [(mix(.22, (wet(.2), 1, 0), (drop(R.uniform(130, 260), .13, 2.), .9, 0), (thump(R.uniform(80, 120), .16, .04), .6, 0)), R.uniform(.5, .85), P3 + a) for a in (0, .035, .08, .12, .19, .25, .34)]
    return room(mix(1.4, *[(osc(glide(.15, 160, 320)) * hump(.15, .95), .35, 0)], *burst, (thump(58, .5, .15), 1, P3), (bp(noise(.8), 200, 850) * hump(.8, .2, 1.5) * (.75 + .25 * np.sin(2 * np.pi * 9 * T(.8))), .5, P3), *bub(14, .55, 150, 560, P3 + .15)), .12, .6)
def mountain(k):                                       # stone on stone, gravel, weight
    stone = lambda i=0, r=.6, c=1900: smp("impact_mining_00%d" % (i % 5), r, c)
    gravel = lambda s, r=130: grains(s, r, 260, 1500, (.004, .014))
    if k == 1: return mix(.62, (stone(1, .9, 1500)[: N(.1)], .25, 0), (stone(0, .55), 1, P1), (thump(66, .35, .1), 1.1, P1), (smp("impact_wood_heavy_001", .55, 1300), .6, P1), (gravel(.42) * dec(.42, .01, .13), .6, P1 + .05), (stone(3, .8, 1700), .35, P1 + .13))
    if k == 2:   # slabs grind upwards and settle
        return room(mix(.95, (bp(noise(.36), 90, 420) * (.6 + .4 * np.sign(np.sin(2 * np.pi * np.cumsum(glide(.36, 24, 46)) / SR))) * hump(.36, .7, 1), 1, 0), (gravel(.34, 200) * hump(.34, .7), .5, 0), *[(mix(.35, (stone(i, .5 - .03 * i, 1400), 1, 0), (thump(60 - 4 * i, .3, .08), 1, 0)), g, a) for i, (g, a) in enumerate(((.7, .07), (.75, .17), (1, .28)))], (gravel(.4, 60) * dec(.4, .01, .15), .3, .33)), .1)
    return room(mix(1.4, (gravel(.16, 260) * np.linspace(.1, 1, N(.16)), .6, 0), *[(stone(i, .45 + .05 * i, 1800), g, P3 + a) for i, (g, a) in enumerate(((1, 0), (.8, .07), (.7, .16), (.5, .3)))], (thump(42, .9, .27, 34), 1.5, P3), (smp("impact_wood_heavy_003", .42, 900), .8, P3 + .01), (lp(noise(1.1), 190) * dec(1.1, .01, .34), .9, P3), (gravel(1., 95) * dec(1., .03, .33), .7, P3 + .08)), .13, .7)
def star(k):                                           # small muted bells and plucked strings on a five-note scale
    bell = lambda f, s=.6, d=.16: modal(f, [1, 2.0, 3.01], [1, .22, .06], [d, d * .5, d * .25], s) * np.minimum(1, T(s) / .003)
    S5 = [392, 440, 523.25, 587.33, 698.46, 784, 880, 1046.5, 1174.7, 1396.9]
    if k == 1: return room(mix(.62, *[(bell(f, .2, .05), .4, .022 * i) for i, f in enumerate((1174.7, 1046.5, 880, 784))], (bell(587.33, .5, .16), 1, P1), (bell(880, .4, .1), .4, P1 + .012), (thump(110, .2, .05), .6, P1), (bell(1174.7, .3, .07), .22, P1 + .14)), .25)
    if k == 2: return room(mix(.95, *[(lp(pluck(S5[i], .5, .8, .99), 1500), .35 + .06 * min(i, 6), .012 + .042 * i) for i in range(10)], *[(lp(pluck(S5[i] / 2, .5, .8, .994), 1400), .3, .03 + .084 * i) for i in range(5)], (bp(noise(.75), 500, 1500) * hump(.75, .45), .16, 0), (bell(1046.5, .4, .12), .3, .44)), .28, .9)
    return room(mix(1.4, *[(bell(f, .12, .03) * 1., .25 + .05 * i, .016 * i) for i, f in enumerate(S5[2:10])], (sweep_noise(.15, [300, 1200], None, .5) * hump(.15, .97), .45, 0), *[(bell(f, 1.2, d), g, P3 + a) for f, g, d, a in ((196, .9, .5, 0), (293.66, .7, .45, .004), (392, .7, .4, .008), (587.33, .5, .3, .012), (880, .28, .2, .02))], (thump(49, .8, .24), 1.2, P3), (bp(noise(.9), 180, 1000) * dec(.9, .01, .22), .55, P3), *[(bell(S5[i], .4, .1), .2, P3 + .2 + .055 * j) for j, i in enumerate((8, 6, 7, 4, 5, 2, 3))]), .28, 1.)
def blood(k):                                          # the heart, a horn of buffalo, a drum of thick skin
    heart = lambda: mix(.32, (thump(58, .2, .055), 1, 0), (thump(50, .2, .055), .7, .13))
    def horn(s, *f): fr = glide(s, *f) * (1 + .01 * np.sin(2 * np.pi * 5.5 * T(s))); return lp(np.tanh(1.6 * saw(fr, 9)), 1100) * (1 + .12 * np.sin(2 * np.pi * 31 * T(s)))      # rough, like breath in a horn
    drum = lambda f, s=.6: mix(s, (modal(f, [1, 1.59, 2.14, 2.65, 3.6], [1, .6, .42, .26, .16], [.2, .12, .09, .07, .05], s), 1, 0), (bp(noise(.05), 250, 1300) * dec(.05, .001, .01), .3, 0))
    bite = lambda r=1.: mix(.15, (sweep_noise(.13, [1500 * r, 520 * r], None, .8) * dec(.13, .003, .04), 1, 0), (bp(noise(.05), 300, 1400 * r) * dec(.05, .001, .012), .6, 0), (thump(130 * r, .12, .035), .6, 0))      # a cut of blood qi (v1.1.7j), not teeth
    if k == 1: return mix(.6, (horn(.14, 98, 131) * hump(.14, .85), .4, 0), (bite(), 1, P1), (bite(.85), .85, P1 + .055), (drum(104, .3), .9, P1), (horn(.32, 147, 117) * dec(.32, .02, .1), .6, P1 + .03))
    if k == 2: return room(mix(.95, (horn(.7, 87, 131, 175, 131) * hump(.7, .4, 1.2), 1, 0), (horn(.7, 131, 196, 262, 175) * hump(.7, .4, 1.5), .5, 0), (lp(noise(.5), 420) * hump(.5, .55), .35, 0), (drum(70, .5), 1, .29), (drum(88, .4), .5, P1)), .16)
    return room(mix(1.4, (heart(), .7, 0), (horn(.14, 110, 165) * hump(.14, .95), .4, .01), (drum(62, .9), 1.5, P3), (bite(.6), .9, P3), (sweep_noise(.22, [1000, 350], None, .6) * dec(.22, .004, .05), .5, P3), (horn(.7, 175, 131, 87) * dec(.7, .02, .2), .8, P3 + .02), (drum(83, .5), .4, P3 + .12), (heart(), .8, P3 + .4)), .16, .8)
def chaos(k):                                          # tones that will not hold still, wound the wrong way
    warble = lambda s, f0, f1, r, dp: osc(glide(s, f0, f1) * (1 + dp * np.sin(2 * np.pi * np.cumsum(glide(s, r, r * 2.4)) / SR)))
    if k == 1: return mix(.6, (warble(.12, 160, 420, 23, .35) * hump(.12, .95), .6, 0), (warble(.4, 460, 130, 19, .4) * dec(.4, .004, .12), 1, P1), (warble(.4, 311, 205, 13, .3) * dec(.4, .004, .1), .6, P1), (bp(noise(.2), 300, 1400) * dec(.2, .002, .04), .7, P1), (thump(90, .2, .05), .6, P1))
    if k == 2:   # one spiral winds up while the other winds down
        return room(mix(.95, (warble(.7, 175, 620, 7, .3) * hump(.7, .25), .8, 0), (warble(.7, 690, 160, 8.5, .33) * hump(.7, .25), .8, 0), (sweep_noise(.8, [300, 900, 250], None, .5) * hump(.8, .3) * (.6 + .4 * np.sin(2 * np.pi * 9 * T(.8))), .6, 0), *[(backw(drop(R.uniform(220, 520), .1, .6)), .4, .06 + .08 * i) for i in range(5)], (thump(70, .3, .09), .45, P1)), .14)
    return room(mix(1.4, (warble(.15, 90, 220, 14, .2) * hump(.15, .97), .5, 0), (thump(40, .9, .28, 33), 1.3, P3), (warble(1.1, 380, 46, 5, .12) * dec(1.1, .02, .3), 1, P3), (warble(1.1, 404, 49, 6.3, .15) * dec(1.1, .02, .27), .7, P3), (sweep_noise(1., [1300, 500, 130], None, .6) * dec(1., .02, .36), .8, P3), *[(smp("impact_mining_00%d" % (i % 5), .7 - .06 * i, 1300), .3, P3 + .1 + .1 * i * .9 ** i) for i in range(6)], (thump(60, .25, .06), .8, P3 + .48)), .18, .9)
def dream(k):                                          # a music box under a pillow, wings, a veil
    box = lambda f, s=.5, d=.14: osc(np.full(N(s), float(f)) * (1 + .008 * np.sin(2 * np.pi * 6 * T(s)))) * dec(s, .006, d) + .16 * osc(np.full(N(s), f * 3.93)) * dec(s, .003, d * .2) * (f * 3.93 < 1800)
    wing = lambda s, r=21: bp(noise(s), 220, 1000) * np.maximum(0, np.sin(2 * np.pi * np.cumsum(glide(s, r, r * .7)) / SR)) ** 1.5
    if k == 1: return room(mix(.62, (bp(noise(.16), 300, 900) * hump(.16, .8), .4, 0), (wing(.45, 24) * dec(.45, .01, .15), .9, P1 - .01), (box(415.3, .45), .8, P1), (box(440, .45), .55, P1 + .02), (box(622.25, .35, .09), .3, P1 + .13), (smp("cloth_1", .7, 1400, .16), .5, P1), (thump(98, .2, .05), .5, P1)), .28)
    if k == 2:   # threads cross over and under
        A, B = (261.6, 311.1, 370, 440, 523.3), (554.4, 466.2, 392, 329.6, 277.2)
        return room(mix(.95, *[(lp(pluck(f, .5, .95, .98), 1000), .7, .02 + .075 * i) for i, f in enumerate(A)], *[(lp(pluck(f, .5, .95, .98), 1000), .55, .055 + .075 * i) for i, f in enumerate(B)], (smp("cloth_4", .55, 1200), .4, .05), (voice(.8, 196, [(330, 130, 1), (700, 160, .3)], .8) * hump(.8, .4), .4, .04)), .3, 1.)
    sh = [(smp(p, r, 2300), g, P3 + a) for p, r, g, a in (("impact_glass_heavy_001", .5, 1, 0), ("impact_glass_medium_000", .55, .6, .05), ("impact_glass_heavy_003", .45, .6, .12), ("impact_glass_light_003", .5, .4, .2), ("impact_glass_medium_002", .6, .35, .29), ("impact_glass_light_001", .55, .28, .4))]
    return room(mix(1.4, (box(415.3, .16, .1), .5, 0), (box(440, .1, .08), .5, .06), *sh, (thump(60, .5, .15), 1, P3), (wing(.9, 17) * dec(.9, .02, .28), .55, P3 + .05), *[(box(f, .6, .16), g, P3 + a) for f, g, a in ((207.7, .6, .02), (220, .5, .03), (311.1, .35, .22), (293.7, .3, .36), (207.7, .3, .52))]), .28, 1.)
def phantom(k):                                        # one blade heard three times, each fainter; a whisper behind it
    blade = lambda s=.16, a=600, b=1500: sweep_noise(s, [a, b, a * .8], None, .42) * hump(s, .45)
    steel = lambda f=523, s=.3: modal(f, [1, 1.41, 2.09], [1, .6, .3], [.07, .05, .03], s) * np.minimum(1, T(s) / .003)
    ghost = lambda s, f: voice(s, f, [(520, 150, 1), (1050, 190, .5)], 1.6, 3.5)
    if k == 1: return mix(.62, *[(mix(.32, (blade(.17, 620 * q, 1500 * q), 1, 0), (steel(494 * q), .55, .07)), g, P1 - .08 + .115 * i) for i, (q, g) in enumerate(((1, 1), (.84, .62), (.7, .38)))], (thump(130, .14, .03), .5, P1))
    if k == 2: return room(mix(.95, *[(ghost(.65, glide(.65, f, f * 1.5)) * hump(.65, .35) * (.6 + .4 * np.sin(2 * np.pi * np.cumsum(glide(.65, 4, 9)) / SR + p)), g, 0) for f, p, g in ((131, 0, 1), (139, np.pi, .8))], *[(steel(f, .25), .22, .06 + .09 * i) for i, f in enumerate((330, 392, 466, 554))], (blade(.2, 400, 1100), .5, .02)), .3, 1.)
    if k == 4: return room(mix(.95, (backw(ghost(.45, 147) * dec(.45, .01, .17)), .9, 0), (ghost(.55, glide(.55, 196, 185)) * dec(.55, .03, .2), .8, .34), (steel(392, .4), .4, .36), (smp("cloth_2", .55, 1200), .5, .3), (thump(82, .3, .08), .6, .36)), .32, 1.)     # the clone steps out
    cuts = [(mix(.3, (blade(.16, R.uniform(480, 720), R.uniform(1200, 1700)), 1, 0), (steel(R.choice([392, 440, 494, 587])), .4, .06)), .9 * .88 ** i, P3 - .02 + .055 * i) for i in range(9)]
    return room(echo(mix(1.4, (ghost(.17, 156) * hump(.17, .9) * (.5 + .5 * np.sin(2 * np.pi * 24 * T(.17))), .6, 0), *cuts, (thump(56, .6, .18), 1.2, P3), (bp(noise(.5), 180, 900) * dec(.5, .004, .12), .8, P3), (ghost(.8, glide(.8, 175, 110)) * dec(.8, .04, .26), .5, P3 + .15)), (.17, .34), (.3, .15), 1300), .22, 1.)
def body(k):                                           # not a skill: a critical hit (laid over the skill), a boss in rage, the hero is struck
    if k == 1: return mix(.3, (smp("impact_punch_heavy_002", .8, 2200), 1, .012), (modal(311, [1, 1.5, 2.2], [1, .6, .35], [.06, .045, .03], .25), .55, .012), (grains(.12, 160, 400, 1800, (.002, .005)) * dec(.12, .002, .03), .5, .012), (thump(120, .16, .035), .8, .012))
    if k == 2: g = bp(saw(glide(.7, 62, 88, 58) * (1 + .1 * lp(noise(.7), 22) * 9), 20), 120, 900) * (.6 + .4 * np.sin(2 * np.pi * 24 * T(.7))); return room(mix(.95, (g * hump(.7, .3, 1.2), 1, 0), (thump(54, .5, .16), 1, .04), (lp(noise(.6), 500) * hump(.6, .3), .5, 0)), .2, .8)
    q = {3: (.85, 0, 100), 4: (.78, 2, 92), 5: (.92, 4, 108)}[k]; return mix(.32, (smp("impact_punch_medium_00%d" % q[1], q[0], 1700), 1, .01), (smp("impact_soft_heavy_00%d" % q[1], q[0], 1300), .8, .01), (smp("cloth_%d" % (k - 2), .8, 1300, .2), .5, .015), (thump(q[2], .2, .05), .8, .01))
ART = dict(t=thunder, f=flame, v=void, i=iron, h=heaven, p=poison, m=mountain, s=star, b=blood, c=chaos, dr=dream, ps=phantom)
IDS = [a + str(k) for a in ART for k in (1, 2, 3)] + ["ps0"]
BODY = dict(crit=(1, -23.), rage=(2, -18.), hurt0=(3, -23.), hurt1=(4, -23.), hurt2=(5, -23.))
def aw(f): f2 = f * f; return 12194 ** 2 * f2 * f2 / ((f2 + 20.6 ** 2) * np.sqrt((f2 + 107.7 ** 2) * (f2 + 737.9 ** 2)) * (f2 + 12194 ** 2) + 1e-20) * 1.2589
def shape(x, gain): X = np.fft.rfft(x, 2 * len(x)); f = np.fft.rfftfreq(2 * len(x), 1 / SR); return np.fft.irfft(X * gain(f))[: len(x)]
def share(x, a, b): X = np.abs(np.fft.rfft(x)) ** 2 * aw(np.fft.rfftfreq(len(x), 1 / SR)) ** 2; f = np.fft.rfftfreq(len(x), 1 / SR); return X[(f > a) & (f < b)].sum() / X.sum()
def master(x, k, level=None):                                      # soft top, limits for what hurts, equal loudness, a clean end
    x = lp(hp(x, 38), 6200, 2)
    for _ in range(12):                                # too much between 2 and 5 kHz, where the ear is most sensitive: take it down a little and look again
        if share(x, 2000, 5000) < .15: break
        x = shape(x, lambda f: 10 ** (-1.5 / 20 * np.exp(-((np.log2(np.maximum(f, 1) / 3100)) / .8) ** 2)))
    for _ in range(8):                                 # a rumble alone is lost on the speaker of a phone
        if share(x, 250, 2000) > .55: break
        x = shape(x, lambda f: 10 ** (1.2 / 20 * np.exp(-((np.log2(np.maximum(f, 1) / 700)) / 1.1) ** 2)))
    x = x[: N(LONG[k])]; e = N(.16 if k == 3 else .1); x[-e:] *= np.cos(np.linspace(0, np.pi / 2, e)) ** 2; x[:60] *= np.linspace(0, 1, 60)
    loud = lambda y: 20 * np.log10(np.sqrt(np.convolve(shape(y, aw) ** 2, np.ones(N(.05)) / N(.05), "same")).max() + 1e-9)
    for _ in range(4): x = x * 10 ** (((level or LOUD[k]) - loud(x)) / 20); x = np.tanh(x * 1.05) / 1.05 if np.abs(x).max() > .8 else x
    return x * min(1, .89 / np.abs(x).max())
def make(i):
    global R
    if i in BODY: R = np.random.default_rng(zlib.crc32(i.encode())); return master(body(BODY[i][0]), 2, BODY[i][1])
    a, k = i.rstrip("0123"), int(i[-1]); R = np.random.default_rng(zlib.crc32(i.encode())); return master(ART[a](k or 4), k or 2)
if __name__ == "__main__":
    SRC, out = Path(sys.argv[1]), Path(sys.argv[2]); out.mkdir(parents=True, exist_ok=True)
    for i in sys.argv[3:] or [*IDS, *BODY]:
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(SR), "-ac", "1", "-i", "-", "-ar", "32000", "-ac", "1", "-b:a", "64k", str(out / f"{i}.mp3")], input=make(i).astype(np.float32).tobytes(), check=True)
    print(len(sys.argv[3:] or [*IDS, *BODY]), "sounds")
