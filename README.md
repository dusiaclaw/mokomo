# Mokomo

A turn-based 3D creature battle game for two devices, in the browser. The version number is the first line of `js/changelog.js`.
The creatures (Moki) were drawn or made by hand by the four artists of Mokomo. The code was written with Claude, the pictures and music were made with Gemini, and the voices of the films are invented and computer-made (Kokoro, Chatterbox).

## Play
**Play it here: https://dusiaclaw.github.io/mokomo/**

Every push to `main` publishes that page (`.github/workflows/pages.yml`): `tools/play/site.mjs` collects the files of the game, without tools and tests.

On your own computer:

It needs a web server (opening `index.html` directly does not work):

    python -m http.server 8771

Then open http://localhost:8771. **On a phone the game is played in landscape**: held upright it asks to be turned (`js/turn.js`). One player presses **Host a game** and shares the 4-character code or link; the other joins, the host chooses the arena and the battle starts. There is also a practice battle against the computer.

## Rules
- 100 skill points per Mok over Health, Attack, Defence, Speed and Luck (50 at most in one), plus a small natural gift.
- 100 attack points buy up to 4 moves. Left-over points buy upgrades (5 points each): more power, better accuracy, more uses.
- Stronger moves miss more often and have fewer uses.
- Both players choose secretly; the faster Mok acts first. There are 18 types; an attack does double, normal, half or no damage, by the table in `js/types.js`. A Mok can have two types, and both count. Each player can change the table in Settings; online the host's table is used.

## Files
- `js/moki.js`: the Moki: names, types, Mokopedia texts, drawing dates, suggested setups. Written by the Moki-Builder.
- `js/types.js`: the types, their colours and the table of strong and weak types (`CHART`).
- `js/data.js`: skills, moves, arenas. Change balance here.
- `js/ownmoves.js`: attacks made in the Moki-Builder, each a `draft` or `final`. Written by the Moki-Builder; how to finish drafts is in `docs/CREATING-MOKI.md`.
- `js/changelog.js`: what is new in each version, in English and Polish. Every change starts with its kind (`KINDS`), as in `New Moki · ...`, shown in bold. Its first line is the version number of the game. The Moki-Builder has its own in `tools/builder/changelog.js`.
- `js/creators.local.js`: who the creators are, for the people who work on the game. Not in git, not read by the game and not served to other devices; the game shows the artist of each box instead.
- `js/rules.js`: battle rules, no graphics
- `js/models.js`: the Moki and their movements
- `img/moki/`: for every Mok its small picture (`.webp`) and its finished 3D shapes (`.bin`, compressed), so that nothing has to be built when the game opens. `js/stored.js` says which code and colours they were made from; `js/shapes.js` packs and reads them, `js/fingerprint.js` compares. **After a change in `js/models.js`, `js/parts.js` or `js/paint.js`, run** `node tools/moki-files/make.mjs` (about 15 seconds; requirements at the top of the file) and commit its files too. A Mok whose files are missing or old is built from the code: it looks right, but takes longer. The Moki-Builder makes the new picture itself.
- `js/parts.js`: the parts of every Mok that can get another colour; `js/paint.js` colours them.
- `js/arenas.js`: Ancient Ruins and the tools all arenas share. `js/stadiums.js`: Night Stadium, Floating Island, Volcano, Frozen Lake, Mushroom Forest. `js/places.js`: real places, such as Liguria and Kraków.
  To add an arena: a builder in one of these files, a line with `ready: true` and its best `side` in `ARENAS` in `data.js`, a sky picture `img/<id>.webp`, its small picture for the choice (`node tools/arena-pictures/make.mjs <id>`, also after changing how an arena looks), a song `audio/<id>.mp3` with its loop points in `TRACKS` in `js/audio.js`, and the Polish texts.
- `js/fx.js`, `js/stage.js`: effects, camera
- `js/audio.js`: sound effects and music: one song for the pages, one for the Battle tab (called `lobby` in the code) and one for each arena. Battle music follows a clock shared by both devices. Games and Safari change songs (`nextSong`, `rotateMusic`): the own song first, then the one not heard for longest; each Safari region has a list (`songs` in `REGIONS`)
- `js/net/`: room codes over PeerJS, the same as in the other games
- `js/app.js`: the splash screen, the question for a newer version, and installing; `js/offline.js` downloads the whole game to the device and `sw.js` starts it from there
- `js/main.js`: the screens (the Mokopedia is a turning book, `js/book.js`; the game opens on the home page, `drawHome`, with a big button for every tab; a new player gets a random Mok as the first fighter, `takeRandomFirst`, without a choice; Mokopedia is an encyclopedia of all Moki; fighters are chosen in the Library) and online play
- `js/i18n.js`: Polish texts and the language switch
- `img/`, `audio/`: background pictures and music made with Gemini

## Games for two
The Games tab shows the big games first (Safari, Dance-Off, Moki Kart; `BIG` in list.js) then the math games, and then 18 minigames in one list, in which games that play alike stand together (`MINI`). There is also a surprise wheel and the Moki Cup (several games in a row). They are for one keyboard (WASD + Space, arrows + Enter; other keys can be chosen in Settings) or one tablet, also against the computer. All Moki play equally well there. `js/games/list.js` lists them, `world.js` has the parts they share, `party.js` runs the rounds, and each game is one file. A new game needs an entry in the list and in one of the groups of `MINI`, its file, a picture in `img/games/` and Polish texts. `choose.js` has the pages for songs and circuits.

Dance-Off: `tools/dance/beats.py` finds the beats of the songs, `steps.js` makes the arrows from them (levels, two at once, long ones), `results.js` is the window at the end. Moki Kart: `circuits.js` has one circuit for every arena, `scenery.js` builds what stands beside it, and `js/air.js` has the sky and light it shares with the battles. A new arena needs a circuit and a scene as well. `node tests/dance.test.mjs` checks all arrows and circuits.

**On two devices** (`online.js`): on the Games page one player hosts and the other joins with the code (or the link `?play=CODE`). The host's device runs the game and sends picture, sound and the words over it (WebRTC); the friend sends back the keys. Every game works, with no net code of its own. Test: `tests/games-online.mjs`.

## Math games
Four games with their own group on the Games page (`MATH` in js/games/list.js). Number Hunt (`math.js`) can also be played by two; the other three are only for one player (`one: true`): `maze.js` (Number Labyrinth), `hops.js` (Number Path) and `garden.js` (Berry Garden). They run through `party.js` like the other games, but are left out of the surprise wheel and the Moki Cup. `sums.js` makes the sums (plus and minus up to 100, times up to 30) and takes them apart into easy steps, `pictures.js` draws those steps (number line, frames of ten, tens and ones, rows), `quiz.js` asks the question, and `meadow.js` is the place they share. The pictures never show the answer until it is found or missed twice. `node tests/math.test.mjs` checks all sums and pictures.

## Clips of the games
On the Games page a game shows a short silent clip of itself while the mouse rests on it (`js/games/clips.js`). Only one clip plays at a time, and it is loaded only then. The clips are real games, played by the computer and recorded with `node tools/game-clips/make.mjs [id ...]` (requirements at the top of the file). Record a game again after changing how it looks; a new game needs a clip in `img/clips/`, too.

## Safari (js/safari/)

**Home** (`house.js`): the player's house on the village square, the name over the door. Inside: the mirror opens the wardrobe, the computer opens the Mokopedia (and "Back home" returns), the shelf shows the medals and badges. Help is inside Settings.

Training points: one for every 5 levels the Moki of an adventure gain (`POINT_EVERY` in rules.js). At the School (`school.js`, west of the village) the player sits down at a desk and spends a point on the power, chance to hit or uses of one attack of one Mok (`train`; kept in `caught[id].up`). When a Mok grows into another one, its points come back.
An adventure for one player, opened from the Games tab. `rules.js`: regions, levels, who grows into whom (`GROWS`: a new family needs one line there; grown Moki are never met in the wild), catching, saves (no screen code). `land.js`: the island, always the same. `world.js`: walking, camera, wild Moki, and what Low, Normal and High in the Settings change (`DETAIL`). `person.js`: the player character. `sketch.js`: drawing around a Mok. `caught.js`: a caught Mok becomes the drawn page and the player picks it up. `safari.js`: the pages and the wild battle, which extends `Fight` in js/main.js.
The goal: seven painters (`MASTERS` in rules.js) in seven temples, one medal each (`img/medals/<type>.webp`, made with Gemini, 512 px, cut out as a circle); the seventh fights only when the other six are beaten, and then the story ends. `temples.js`: the houses and the hall inside, with the real drawings of that type on the walls. `lv` is the level a team of three should have; `masterForce` makes a painter clearly stronger against a younger team. After a new Mok of one of these types, run tests/safari.test.mjs: it plays the battles and says when `force` has to change. A lost battle against a trainer or painter costs nothing and teaches nothing.
The films: before the first battle a painter tells the own story (`films.js`: scenes and words in both languages; `film.js`: the player, `READY` lists the finished films). Pictures are in `img/films/`, voices in `audio/films/<en|pl>/`; prompts and the voice kit for Colab are in `tools/films/`. A changed line needs a new voice. Painters have four chosen Moki (`team` in rules.js).
The museum (`museum.js`) in the village: a reception, a first floor for the seven painters (`painters.js`: portraits in `img/painters/`, cut from `tools/films/refs/`, televisions with the films, statues of the four hidden artists; a place opens once the film was seen or the medal won, `metPainter` in rules.js; test: `tests/museum.mjs`) and one floor for every artist (`galleriesIn` in rules.js, from the field `by` in js/moki.js). Rooms, statues, drawings, signs and elevator buttons are made from js/moki.js, so a new Mok or artist needs no change there; the lobby shows the Mok of the newest `New Moki` line in the changelog.
The World Map: `img/worldmap.webp` (4:3) with buttons placed by `onMap` in land.js. When something on the island moves, `tools/world-map/make.mjs` photographs it from exactly that angle; a painted map must keep every building where it is in that photo.
Trainers (`TRAINERS` in rules.js) love one type; their teams are put together from the Moki of that type. Levels come from experience (`xpFor`, `xpWon`): strong opponents teach much, weak ones hardly anything.
A new Mok finds its region by its types (`REGIONS` in rules.js), so nothing has to be added by hand. Adventures are kept under `mokomo-safari-1` in the browser, apart from the normal game; everything read from there or from a file goes through `clean()`.

## Creating a new Mok
Follow [docs/CREATING-MOKI.md](docs/CREATING-MOKI.md).

## Using your own 3D model
Put a `.glb` file in the project and set its path in `glb` in `js/moki.js`. It is scaled automatically and should face forward (+z). Animations named `idle`, `attack`, `cast`, `hit`, `faint` and `win` are used when present.

## Play on the home Wi-Fi
Double-click `Mokomo.bat` (or run `node tools/play/server.mjs`). It shows the address to open on each phone, tablet or PC. Only the game's own files are shared, not the project history, tools or notes. Devices need internet for the short handshake that connects two players.

## Updates and installing
- When the game opens it asks the server for `version.json`. If the version there is newer, it shows what is new and offers the update. A change without a new version number (for example from the Moki-Builder) is downloaded quietly and used at the next start.
- **Settings > Install on this device** downloads all files (`files.json`, about 66 MB) and installs the app. An update downloads only the files that changed. Only `tools/play/server.mjs` makes these two lists; with another web server the game works, but without updates and installing.
- Browsers install apps only from https or from `localhost`. So it works on the PC where Mokomo.bat runs (http://localhost:8770), but not on phones over the plain home Wi-Fi address.
- `img/splash.webp` and `img/splash-tall.webp` (for phones) show all the Moki; make them anew in Gemini when there are many new ones.

## Moki-Builder
Double-click `Moki-Builder.bat` (or run `node tools/builder/server.mjs` and open http://127.0.0.1:8773). Tab **Moki** starts with a list of all Moki, their types and win rates. Choose one, change its looks (name, material, size from 0.3 m to 2.5 m, colours), stats (types, skills) and attacks, and press **Build**. The three buttons **Recommended** look for stats, upgrades or attacks with which the Mok wins 45% to 55% of its battles (`tools/builder/advice.js`), and say what would help if that is not possible. **Balance all** on the list does this for all Moki together and builds them in one commit after you have seen the changes. A padlock on an attack (field `keep` in `js/moki.js`) stops both from taking it away. The page plays the test battles itself, in workers (`winrate.js`, `sim.js`), counted like in `tests/rules.test.mjs`; check them with `node tests/builder.test.mjs`. Tab **Sizes** (`tools/builder/sizes.js`) shows all Moki side by side in one scale, evolutions next to each other, with a slider under each for the size; 100% is 1 metre, measured on the 3D model (`METRE` in `check.mjs`: one unit is 0.6 m; `size` in `js/moki.js` is the factor that makes the model that tall). The weight is volume of the 3D model x density of the `material` (`materials.js`, table in `densities.mjs`); Build saves all new sizes in one commit. Tab **New attacks**: make attacks of your own; the price in points follows from the numbers, and each one is a draft or final. The script checks the change, writes `js/moki.js` or `js/ownmoves.js`, runs the tests and commits to the local `main` branch. If anything fails, it puts everything back. The builder speaks English and Polish (`tools/builder/polish.js`). It works on this PC only and never pushes. Undo a build with `git revert <number>`.

## Tests
- `node tests/texts.test.mjs`: every text has a Polish version
- `node tests/moki-files.test.mjs`: the stored pictures and shapes in `img/moki/` are up to date
- `node tests/rules.test.mjs`: rules and a balance report
- `node tests/games.mjs [ids]`: plays the games for two to the end, computer against computer (requirements at the top of the file)
- `node tests/math.test.mjs`: the sums of the math games and their pictures
- `node tests/pages.mjs`: Training and the Safari sketchbook show their attacks, on a PC and a phone (requirements at the top of the file)
- `node tests/safari.test.mjs`: the rules of Safari (homes of the Moki, levels, catching, saved adventures)
- `node tests/films.mjs [bloom ...]`: plays the films in the real game (requirements at the top of the file)
- `tests/duel.cjs`: two browsers play a full online battle (requirements at the top of the file)

## Privacy
No accounts, no cookies, no advertising, no counting of visitors. Saves and settings stay in the browser of the device. Playing on two devices online needs two outside services: the public PeerJS server passes on the room code, Google's STUN servers help the devices find each other, and then the devices talk directly. These services and the other player's device can see your IP address, as with any direct connection. `?peer=host:port` uses your own PeerJS server instead. The public page is on GitHub Pages, so GitHub sees the visits, as every web host does.

## Licences
- **The game**: Copyright © 2026 the makers of Mokomo. Free software under the GNU General Public License, version 3 ([LICENSE](LICENSE)), without any warranty.
- **The original drawings** (`img/drawings/`, and wherever else they are shown): not under the GPL. They belong to the artists and have [their own licence](LICENSE-DRAWINGS.md): look and share unchanged with the game, nothing else.
- **AI-generated parts**: code made with Claude, pictures and music made with Gemini; see [LICENSE-AI.md](LICENSE-AI.md).
- **Parts made by others** (`vendor/`) keep their own licences: Three.js (MIT), PeerJS (MIT), Grandstander and Alegreya Sans (OFL).
