"""Finds the beat of every song for the Moki Dance-Off and writes js/games/songs.js.
Run: python tools/dance/beats.py     Needs ffmpeg, numpy and scipy.
For each song: the exact tempo (near the expected one), the time of a first beat of a bar, the liveliest stretch of about
75 seconds, and how strong the song is on every half beat (0-9), from which js/games/dance.js makes the arrows."""
import json, subprocess
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
import numpy as np

ROOT = Path(__file__).resolve().parents[2]
# id: (file, about how fast, arena, name of a new song)
SONGS = {
    'waddle': ('waddle.mp3', 126, 'stadium', 'Whistle Waddle'), 'playroom': ('playroom.mp3', 126, 'newyork', 'Trouble in the Playroom'), 'zabka': ('zabka.mp3', 126.8, 'jaslo', 'Skacząca Żabka'),
    'stadium': ('stadium.mp3', 130, 'stadium', None), 'ruins': ('battle.mp3', 120, 'ruins', None), 'island': ('island.mp3', 126, 'island', None),
    'volcano': ('volcano.mp3', 130, 'volcano', None), 'lake': ('lake.mp3', 120, 'lake', None), 'mushroom': ('mushroom.mp3', 120, 'mushroom', None), 'liguria': ('liguria.mp3', 122, 'liguria', None),
    'sardinia': ('sardinia.mp3', 124, 'sardinia', None), 'krakow': ('krakow.mp3', 150, 'krakow', None), 'jaslo': ('jaslo.mp3', 135, 'jaslo', None), 'alps': ('alps.mp3', 130, 'alps', None),
    'paris': ('paris.mp3', 132, 'paris', None), 'egypt': ('egypt.mp3', 124, 'egypt', None), 'kyoto': ('kyoto.mp3', 140, 'kyoto', None), 'newyork': ('newyork.mp3', 115, 'newyork', None), 'savanna': ('savanna.mp3', 124, 'savanna', None),
}
UNSTEADY = {'liguria', 'newyork', 'kyoto'} # songs whose beat moves too much to dance to
SR, HOP = 22050, 128
FPS = SR / HOP

def onsets(file):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(file), '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    x = np.frombuffer(raw, np.float32); n = 1024; w = np.hanning(n)
    frames = np.lib.stride_tricks.sliding_window_view(np.pad(x, (n // 2, n // 2)), n)[::HOP]
    mag = np.concatenate([np.abs(np.fft.rfft(frames[i:i + 4000] * w)) for i in range(0, len(frames), 4000)])
    log = np.log1p(20 * mag); diff = np.maximum(0, np.diff(log, axis=0, prepend=log[:1]))
    low = diff[:, 1:8].sum(1)
    def flat(e):
        k = int(FPS); return np.maximum(0, e - np.convolve(e, np.ones(k) / k, 'same'))
    return flat(diff.sum(1)) / 60 + flat(low) / 8, flat(low), len(x) / SR

def pull(e, bpm, step=1.0):
    """How well the onsets fall on a beat of this tempo, and where the first beat is (the angle of one frequency)."""
    t = np.arange(len(e)) / FPS; z = (e * np.exp(-2j * np.pi * t * bpm / 60 / step)).sum()
    return abs(z), (-np.angle(z) / (2 * np.pi) % 1) * 60 / bpm * step

def song(id):
    file, about, arena, name = SONGS[id]; f = ROOT / 'audio' / file
    if not f.exists(): return id, None, 'is missing'
    e, low, long = onsets(f); want = int(round(75 * about / 60 / 16)) * 16; secs = want * 60 / about + 1
    # (0.010: the finder hears an onset 10 ms early, measured with artificial clicks)
    # Some songs breathe a little, so the tempo is fitted to the stretch that is danced, not to the whole song
    def fit(t0):
        i, j = int(t0 * FPS), int((t0 + secs) * FPS); part, bass = e[i:j], low[i:j]; both = part + bass * part.std() / max(1e-9, bass.std())
        grid = np.arange(about - 3, about + 3, 0.02); v = [pull(both, b)[0] for b in grid]; bpm = float(grid[int(np.argmax(v))])
        if abs(bpm - round(bpm)) < 0.09: bpm = float(round(bpm))
        beat = 60 / bpm; first = pull(both, bpm)[1]
        hit = lambda o: np.mean([bass[max(0, int((o + k * beat) * FPS) - 3):int((o + k * beat) * FPS) + 5].max() for k in range(want - 1)])
        if hit((first + beat / 2) % beat) > hit(first % beat) * 1.15: first += beat / 2
        first %= beat; q = len(both) // 5; off = []
        for k in range(5):
            z = np.zeros_like(both); z[k * q:(k + 1) * q] = both[k * q:(k + 1) * q]; off.append(((pull(z, bpm)[1] - first + beat / 2) % beat - beat / 2) * 1000)
        steady = max(v) / both.sum(); return max(map(abs, off)), t0, bpm, first, off, part, bass, steady
    tries = [fit(t0) for t0 in np.arange(0, max(1, long - secs - 4), 8)]
    best = max(tries, key=lambda r: r[7] * r[5].mean() / (1 + max(0, r[0] - 12) / 12)); worst, t0, bpm, first, off, part, bass, _ = best; beat = 60 / bpm
    bar = max(range(4), key=lambda b: np.mean([bass[max(0, int((first + k * beat) * FPS) - 3):int((first + k * beat) * FPS) + 5].max() for k in range(b, want - 4, 4)]))
    first += bar * beat + 0.010; n = (want - 4) * 2
    power = np.array([part[max(0, int((first + i * beat / 2) * FPS) - 4):int((first + i * beat / 2) * FPS) + 6].max(initial=0) for i in range(n)])
    rank = np.clip(np.searchsorted(np.sort(power), power) / n * 10, 0, 9).astype(int)
    return id, {'file': file, 'bpm': round(bpm, 3), 'at': round(t0 + first, 3), 'arena': arena, 'pic': arena, **({'name': name} if name else {}), 'power': ''.join(map(str, rank))}, f'{bpm:8.2f} BPM  from {t0 + first:7.3f}  {n // 2} beats  beat off by {[round(o) for o in off]} ms'

def main():
    out = {}
    with ProcessPoolExecutor(5) as pool:
        for id, data, text in pool.map(song, SONGS):
            print(f'{id:9} {text}'); out[id] = data
    keep = {k: v for k, v in out.items() if v and k not in UNSTEADY}
    text = '// Written by tools/dance/beats.py: tempo, first beat (seconds in the file) and how strong every half beat is (0-9).\nexport const SONGS = {\n' + ''.join(f"  {k}: {json.dumps(v, ensure_ascii=False)},\n" for k, v in keep.items()) + '};\n'
    (ROOT / 'js/games/songs.js').write_text(text, encoding='utf-8', newline='')

if __name__ == '__main__': main()
