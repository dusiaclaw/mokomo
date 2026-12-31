# The voices of the films, spoken on a free Colab T4 by Chatterbox Multilingual (MIT licence, English and Polish). Invented voices: refs/<speaker>.wav were made with Kokoro, not recorded from anybody.
#   Install (2026-12-31, T4, Python 3.13), one call each, because plain pip takes too long and breaks torch:
#     uv pip install --system --no-deps chatterbox-tts==0.1.7
#     uv pip install --system transformers==5.2.0 conformer==0.3.2 s3tokenizer resemble-perth spacy-pkuseg pyloudnorm omegaconf faster-whisper
#     uv pip install --system --reinstall-package torch --reinstall-package torchaudio --reinstall-package torchvision torch==2.6.0 torchaudio==2.6.0 torchvision==0.21.0
#   Then: put this file, jobs-<el>.json and the <speaker>.wav files in /content/films; then
#   exec(open('/content/films/colab.py').read()); trial()  or  work('jobs-bloom.json', 140)  again and again until it says "all done" (each call stays below the three minutes of the connector).
import os, json, time, re, difflib, glob, zipfile, torch, torchaudio
D = '/content/films'; OUT = D + '/out'; os.makedirs(OUT, exist_ok=True)
from chatterbox.mtl_tts import ChatterboxMultilingualTTS
from faster_whisper import WhisperModel
TTS = globals().get('TTS') or ChatterboxMultilingualTTS.from_pretrained(device='cuda'); EAR = globals().get('EAR') or WhisperModel('large-v3-turbo', device='cuda', compute_type='int8_float16')
SCORES = D + '/scores.json'; scores = json.load(open(SCORES)) if os.path.exists(SCORES) else {}
STYLE = {'narrator': dict(exaggeration=.5, temperature=.7), 'bloom': dict(exaggeration=.7, temperature=.8),
    'brawl': dict(exaggeration=.6, temperature=.75), 'fairy': dict(exaggeration=.7, temperature=.8), 'sky': dict(exaggeration=.7, temperature=.8), 'psychic': dict(exaggeration=.5, temperature=.7), 'ghost': dict(exaggeration=.55, temperature=.75), 'ember': dict(exaggeration=.6, temperature=.75)}
plain = lambda s: re.sub(r'[^\w ]', '', s.lower().replace('-', ' ')).split()
def hear(path, lang, text):
    w, sr = torchaudio.load(path); w = torchaudio.functional.resample(w.mean(0), sr, 16000).numpy()  # decoded here: Colab's newer PyAV breaks faster-whisper's own reader
    said = ' '.join(s.text for s in EAR.transcribe(w, language=lang, beam_size=5)[0]); return difflib.SequenceMatcher(None, ''.join(plain(text)), ''.join(plain(said))).ratio(), said.strip()
def say(who, lang, text, path, seed, cfg=.5, ref=True):
    torch.manual_seed(seed); a = dict(STYLE.get(who, {})); a['cfg_weight'] = cfg
    if ref: a['audio_prompt_path'] = f'{D}/{who}.wav'
    w = TTS.generate(text, language_id=lang, **a); torchaudio.save(path, w.cpu(), TTS.sr); return w.shape[-1] / TTS.sr
def trial():
    """The same two Polish lines with the reference voice and three strengths: how much accent is left?"""
    jobs = [j for j in json.load(open(D + '/jobs-bloom.json')) if j[2] == 'pl'][:2]
    for f, who, lang, text in jobs:
        for cfg in (0., .3, .5):
            p = f'{OUT}/trial-{who}-cfg{cfg}.wav'; secs = say(who, lang, text, p, 1, cfg); print(who, cfg, round(secs, 1), 's', *hear(p, lang, text), flush=True)
def work(name, secs, cfg={'en': .5, 'pl': .3}, takes=5, good=.95):
    t0 = time.time(); jobs = json.load(open(f'{D}/{name}'))
    for f, who, lang, text in jobs:
        for n in range(1, takes + 1):
            k = f'{f}-t{n}'
            if any(scores.get(f'{f}-t{m}', [0])[0] >= good for m in range(1, takes + 1)): break
            if k in scores: continue
            if time.time() - t0 > secs: print('not finished,', len(scores), 'takes so far'); return
            p = f'{OUT}/{k.replace("/", "_")}.wav'; long = say(who, lang, text, p, n, cfg[lang]); r, said = hear(p, lang, text); pace = len(text) / long
            if not 8 < pace < 24: r -= .3  # far too slow or too fast: silence, babble or a swallowed end
            scores[k] = [round(r, 3), said, round(long, 2)]; json.dump(scores, open(SCORES, 'w'), ensure_ascii=False); print(k, *scores[k], flush=True)
    best = {f: max((f'{f}-t{n}' for n in range(1, takes + 1) if f'{f}-t{n}' in scores), key=lambda k: scores[k][0]) for f, *_ in jobs}
    for f, k in best.items():
        q = f'{OUT}/best/{f}.mp3'; os.makedirs(os.path.dirname(q), exist_ok=True)
        os.system(f'ffmpeg -y -v error -i {OUT}/{k.replace("/", "_")}.wav -af "silenceremove=start_periods=1:start_threshold=-50dB,areverse,silenceremove=start_periods=1:start_threshold=-50dB,areverse,loudnorm=I=-17:TP=-1.5,apad=pad_dur=0.1" -ar 44100 -ac 1 -b:a 96k {q}')
    z = zipfile.ZipFile(f'{D}/{name[5:-5]}-voices.zip', 'w'); [z.write(p, os.path.relpath(p, OUT + '/best')) for p in glob.glob(OUT + '/best/**/*.mp3', recursive=True)]; z.close()
    print('all done; weak lines:', {k: scores[k][:2] for k in best.values() if scores[k][0] < .9})
