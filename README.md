# Mokomo

A turn-based 3D creature battle game for two devices, in the browser. Prototype v0.1.
The creatures (Moki), moves, arena, music and artwork are original to this game.

## Play
Needs a web server (opening `index.html` directly does not work):

    python -m http.server 8771

Then open http://localhost:8771. One player presses **Host a game** and shares the 4-character code or link; the other joins and the battle starts by itself. There is also a practice battle against the computer.

## Rules
- 100 skill points per Mok over Health, Attack, Defence, Speed and Luck (50 at most in one), plus a small natural gift.
- 100 attack points buy up to 4 moves. Left-over points buy upgrades (5 points each): more power, better accuracy, more uses.
- Stronger moves miss more often and have fewer uses.
- Both players choose secretly; the faster Mok acts first. Ember beats Bloom, Bloom beats Tide, Tide beats Ember.

## Files
- `js/data.js`: names, texts, numbers, version. Change balance here.
- `js/rules.js`: battle rules, no graphics
- `js/models.js`: the Moki and their movements
- `js/arenas.js`: arenas. Add a builder here and set `ready: true` in `data.js`.
- `js/fx.js`, `js/stage.js`: effects, camera
- `js/audio.js`: music and sounds, all generated; the music follows a clock shared by both devices
- `js/net/`: room codes over PeerJS, the same as in the other games
- `js/main.js`: the four screens and online play
- `img/`: background pictures made with Gemini

## Using your own 3D model
Put a `.glb` file in the project and set its path in `glb:` in `js/data.js`. It is scaled automatically and should face forward (+z). Animations named `idle`, `attack`, `cast`, `hit`, `faint` and `win` are used when present.

## Tests
- `node tests/rules.test.mjs`: rules and a balance report
- `tests/duel.cjs`: two browsers play a full online battle (requirements at the top of the file)

## Licences
Three.js (MIT), PeerJS (MIT), Lilita One and Alegreya Sans (OFL).
