#!/usr/bin/env python3
"""Renders the music (tools/music/player.js) into assets/audio/music/<piece>.mp3: one time around, taken from the second round so that the tails of the end
sound into the beginning, with 0.1 s before and 0.5 s after it. The loop points are in src/audio/audio.js.   python3 tools/music_render.py  (needs playwright and ffmpeg)"""
import base64, os, struct, subprocess, sys
from playwright.sync_api import sync_playwright
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, "../assets/audio/music"); SR = 48000
BPM = {"menu": 64, "story": 80, "endless": 92, "hunt": 100, "pvp": 108}
JS = """async([piece,secs,notes])=>{const L=secs,c=new OfflineAudioContext(2,Math.ceil((2*L+1)*%d),%d);for(const k in notes)MUS.put(k,await c.decodeAudioData(Uint8Array.from(atob(notes[k]),x=>x.charCodeAt(0)).buffer));
 MUS.bake(c,c.destination,[{t:0,w:{piece}}],2*L+1);const b=await c.startRendering(),a=Math.round((L-.05)*%d),n=Math.round((L+.6)*%d),o=new Float32Array(n*2),R=Math.round(L*%d),z=Math.round((L+.1)*%d),X=Math.round(.4*%d);
 // the seam: the last 0.4 s turn into what sounded just before the beginning, and after the end comes the beginning again
 for(let ch=0;ch<2;ch++){const d=b.getChannelData(ch);for(let i=0;i<n;i++){const now=d[a+i]||0,was=d[a+i-R]||0,k=i>=z?1:i<z-X?0:(i-z+X)/X;o[i*2+ch]=now*Math.cos(k*Math.PI/2)**2+was*Math.sin(k*Math.PI/2)**2}}
 let s="";const u=new Uint8Array(o.buffer);for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode(...u.subarray(i,i+32768));return btoa(s)}""" % ((SR,) * 7)
src = open(os.path.join(HERE, "music/player.js"), encoding="utf-8").read(); N = os.path.join(HERE, "music/notes")
notes = {f[:-4]: base64.b64encode(open(os.path.join(N, f), "rb").read()).decode() for f in os.listdir(N)}
with sync_playwright() as pw:
    b = pw.chromium.launch(); p = b.new_page(); p.goto("about:blank"); p.evaluate(src + ";window.MUS=MUS")
    for piece in sys.argv[1:] or BPM:
        L = 512 * 60 / BPM[piece] / 4; raw = base64.b64decode(p.evaluate(JS, [piece, L, notes])); peak = max(abs(x[0]) for x in struct.iter_unpack("<f", raw[::1][: len(raw) // 4 * 4]))
        f = os.path.join(OUT, piece + ".mp3"); subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", "-", "-ar", "24000", "-c:a", "libmp3lame", "-b:a", "48k", "-joint_stereo", "1", "-map_metadata", "-1", "-metadata", "title=Path of Heroes: " + piece, "-metadata", "copyright=(c) 2026 Do Thien An", f], input=raw, check=True)
        print(f"{piece}: {L:.2f} s, peak {peak:.2f}, {os.path.getsize(f) // 1024} KB")
