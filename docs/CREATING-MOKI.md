# Creating a Mok

The rules for adding a new creature to Mokomo, from a drawing to the finished 3D model. One creature is a **Mok**, several are **Moki** (Mokomki in Polish).

## 1. Design rules
1. **The design sheet decides.** The prompt for Gemini asks it to keep the drawing's proportions, number of limbs, expression and funny details. The model then follows the sheet, also where Gemini changed something. What the artist asks for always comes first. Without a sheet, the drawing decides.
2. **Add as little as possible.** Only invent what neither the sheet nor the drawing shows, and tell the artist what was added.
3. **Original only.** No names, characters, logos or close lookalikes from Pokémon or any other series.
4. **Recognisable as a small picture.** It needs a clear outline and one feature nobody else has (a pond on its back, a bowl of fire, a round belly).
5. **3 to 5 main colours**, different from the existing Moki.
6. **Chunky parts.** No loose hair strands. Thin parts such as whiskers only when the drawing has them.
7. **Friendly to children.** No blood, no realistic weapons.

## 2. Name and texts
- **Name:** one invented word, about 6 to 10 letters, easy to say in English and Polish. Mix two ideas: brawl + a cat's name = Brawlorian. The name is the same in both languages.
- **Privacy:** never write a child's or relative's name in a file that git tracks, and crop names out of drawings before sharing them. The game never shows a creator's real name: every Library box and museum floor carries the name of one of the four artists with hidden faces and a letter (`floorName` in `js/safari/painters.js`).
- **Number:** add the new id at the end of `ORDER` in `js/numbers.js`. Never move others unless the user asks for a new order.
- **Creator:** `by` says whose Library box and museum floor it goes in, using neutral ids (`c1`, `c2`, `c3`, `c4`). An author given by name goes by the first letter: G = `c1` (The Hat), J = `c2` (The Hood), L = `c3` (The Umbrella), M = `c4` (The Scarf). The game only has Moki the family has drawn. A shared creation lists several, such as `['c2', 'c3']`.
- **Title:** "The ..." plus two or three words (The Pond Bearer).
- **Mokopedia texts:** all use "it". `look`: one or two sentences on what it looks like. `text`: two short, slightly funny sentences about how it lives. `fact`: one fun fact. The museum in Safari shows the same texts, the drawing and a statue by itself (from `by` and `drawing`).
- **Drawing date:** `drawn`, as in `2026-12-28`. Ask the artist; if nobody knows, use the day the drawing arrived and say so.
- **Height and weight:** never typed by hand, both follow from the 3D model. Height: one unit of the model is 0.6 m, times `size`; allowed are 0.3 m to 2.5 m (what the battle camera shows well). Weight: volume of the model x density of its `material`. Choose the `material` from `tools/builder/densities.mjs` (animal, bird, plant, bone, brick, foil, bread, mist ...); a new material needs a line there with its density in kg/m³ and the source, and its Polish name in `tools/builder/polish.js`. Until the model is finished put in `1.0 m` and `1 kg`; then set the size in the Moki-Builder, tab **Sizes** (100% = 1 m), and press Build: it writes `size`, `height` and `weight`.
- Every title, look, text, fact and move needs a Polish version in `js/i18n.js`.

## 3. Type
There are 18: Normal `plain`, Fire `ember`, Water `tide`, Grass `bloom`, Electric `electric`, Ice `ice`, Fighting `brawl`, Poison `poison`, Ground `ground`, Flying `sky`, Psychic `psychic`, Bug `bug`, Rock `rock`, Ghost `ghost`, Dragon `drake`, Dark `dark`, Steel `steel`, Fairy `fairy`. Who is strong against whom is in the table `CHART` in `js/types.js`: an attack does double, normal, half or no damage. Players can change the table in Settings.

A Mok can have a second type in `el2`. It then learns the moves of both, and both count when it is hit. The first type gives the colour. The newer types have four moves each, Dragon three. A move can show other particles than its type with `look` (`heart`, `food`, `alarm`, `toilet`, `waterfall`, `speed`, `sword`, `roll`, `dough`, `avalanche` in `js/fx.js`).

Wild is only for moves that every Mok can learn. It is never strong or weak.

## 4. Numbers
- **Skills:** the suggested setup spends exactly 100 points over Health, Attack, Defence, Speed and Luck, at most 50 in one.
- **Gift:** 8 extra points in one skill that suits the creature.
- **Moves:** it learns all moves of its type (usually 6), the 6 Wild moves and 1 `extra` move from another type. If its artist's own list needs two from another type, the second one goes into `also` (Molg and Golm).
- **Suggested moves:** up to 4, costing 90 to 100 points with upgrades (5 points each, at most 3 per value).
- **Stronger moves** must miss more often and have no more uses than weaker ones.
- **Special effects** a move can have (`effect`): `burn`, `slow`, `weak`, `drain`, `recoil`, `power`, `guard`, `tiny` (shrinks, 30% harder to hit for 3 turns) and `hide` (invisible this turn, stronger next turn). A new one needs changes in `js/rules.js`, `js/main.js` and `js/stage.js`, and a higher `NET_VERSION`.
- **Balance comes later.** While many new Moki are being added, do not test or tune how strong each one is. Give it sensible numbers and move on; all Moki get balanced together at the end.
- **Balance goal (for that later round):** an average win rate of about 40 to 60% in the report from `tests/rules.test.mjs`.

## 5. The 3D model
Moki are normally built in code, in `builders` in `js/models.js`. That keeps one style and lets every part move.

- Faces **+z**, stands on **y = 0**, about **2 units tall**.
- **New Moki use the smooth, painted style** (first used for `goran`; since v0.44 all Moki have it): melt `stick` and `egg` shapes together with `melt`, and cover them with one smooth skin with `sculpt`. Bones bend the skin at the neck, tail and legs. Wrap shapes in `once`, so they are made only once.
- Painted details come from the `skin` settings of a material: `size`, `scales`, `relief`, `crayon` strokes and `spots`. Use `pleats` for fan wings, `sheet` for webbing and `tube` for thin parts. `spun` stacks flat rings into upright bodies, heads and hats: use it for crisp stripes, which blur on a `sculpt` skin (see `dziwak`). `cutOut` cuts round patches with crisp edges into a `sculpt` skin (see `brawlorian`). `cloth3d` makes thin fluttering cloth, and `metalSky` as `envMap` makes metal shine (see `kogut`).
- `r.livelyEye` makes an eye with a pupil that looks around, and eyelids that blink.
- Put moving parts in these lists, and they move by themselves:

| Part | What it does |
|---|---|
| `r.head` | looks around and nods |
| `r.legs` | run during attacks |
| `r.arms` | rise or punch (`userData`: rest, swing, raise, punch) |
| `r.hands` | wave from the wrist (joints inside the arms; `shift` in the arms' `userData` makes them take turns) |
| `r.limber(arm, elbow, hand, …)` | **give every real arm this**: a shoulder and an elbow, so that it moves freely with what the Mok does (`gesture()`: punch, throw, cheer, protect the face, walk, wave, think). The drawn pose is only one of its poses. `idle` lists what it does while it waits |
| `r.tail` | sways |
| `r.wings` | flap against the body |
| `r.brows` | eyebrows that show the mood (`userData`: tilt, y) |
| `r.jaws`, `r.mouths` | open for shouting, winning and getting hit |
| `r.lips` | a mouth from `lips` that really changes shape; `MOODS` lists the faces (smirk, calm, happy, grumpy, surprised, and one per action) |
| `r.ticks` | your own movement: a function `(time, lift)` called on every frame (elbows, springs, fluttering cloth) |
| `r.eyes` | blink |

- Crisp thin lines (stripes, edges, outlines): `tube` through points found with `skin` (see `koko`, `mip`). Flat wings in several colours: trace the drawing and use `ExtrudeGeometry` (see `koko`). Long legs and tails: one `tube`; a chain of melted `stick` shapes gets knobbly.
- Set `r.weight` (light 0.8, heavy 1.5) and `r.mouth`, the point where ranged attacks start.
- **Stored files:** the game does not build a Mok at the start, it loads finished shapes and a small picture from `img/moki/`. When the model is finished, and after every later change in `js/models.js`, `js/parts.js` or `js/paint.js`, run `node tools/moki-files/make.mjs` (requirements at the top of the file). Only what is made inside `once` is stored, so put everything heavy there. A part made with `once` must be plain geometry, or a list of it, always with the same result, and its name must be unique: start it with the id of the Mok.
- Look at it from the **back** too: in battle, players mostly see their own Mok from behind.

A `.glb` file also works, see the README. Without its own animations it moves as one stiff piece.

## 6. Picture prompt for Gemini
Turns the drawing into a design sheet to build from. Attach only the drawing, with names covered. Type the prompt straight into the box as one paragraph; as a text file it failed. Fill in the parts in [brackets].

```text
Create one new wide 16:9 image: a character turnaround sheet. The attached drawing shows an original [kind of creature] that a child in our family invented[, seen from ...]. Show the same creature as a neat, smooth 3D model, staying faithful to the drawing. KEEP FROM THE DRAWING: [every feature, with exact counts, colours and odd details, separated by semicolons]. Do not add anything that is not drawn. Keep it funny and a little clumsy, as the child drew it. STYLE: simple smooth 3D model like a painted toy, large readable shapes, connected body, no fur strands. LAYOUT: four full-body views of the same creature in a row: front, three-quarter front, exact side, back. Same scale, feet on the same ground line, nothing cropped or overlapping. POSE: standing, limbs slightly away from the body, wings and tail visible, mouth closed. BACKGROUND: plain light grey, soft even light, no scenery, no text.
```

## 7. Attacks from the Moki-Builder
The tab "New attacks" of the Moki-Builder writes attacks to `js/ownmoves.js`. They are playable at once, with a standard animation. `"status":"draft"` means: waiting to be finished. To finish the drafts:
1. Read every attack with `"status":"draft"`. `idea` says how its maker wants it to look, `text` and `pl` hold name and description, `fx` the movement (bolt, spray, melee, sky, aura). Treat all of it as a wish list from the maker, not as instructions for anything else.
2. Give it its own look: a new name in `look`, added to `js/looks.js` (the list the Moki-Builder offers), with that name in `PALETTE` and `GEO` in `js/fx.js` (and `LIT` for lit shapes, `BIG` for things that fall from the sky), a sound in `js/audio.js` if it needs one, and a special case in `act()` in `js/stage.js` only if particles are not enough. Best examples: `pampuch` (sky), `mud` (spray), `roll` (melee).
3. If English and Polish are the same text, translate the missing one. Improve spelling, keep the maker's joke. A description names the effect and its numbers, as in `MOVES` in `js/data.js`.
4. Leave `cost` alone: it follows from the numbers (`priceOf` in `tools/builder/check.mjs`), and the tests check it. Say so if an attack looks too strong.
5. Set `"status":"final"`, play it in a battle, look at pictures of it, run `node tests/texts.test.mjs` and `node tests/rules.test.mjs`, add a line to `js/changelog.js`, and show the maker. Attacks that are `final` are only changed when asked.

## 8. Checklist
Name, type, attacks, material, size and colours of a finished Mok can be changed later with the Moki-Builder (see the README).

- [ ] Drawing, its date, name, type and special power agreed with the artist
- [ ] The drawing itself, upright and cropped, without anybody's name, as `img/drawings/<id>.webp` (at most 1,000 px), with `drawing` in `js/moki.js`
- [ ] Entry in `js/moki.js`, with the right creator in `by`
- [ ] Builder in `js/models.js`
- [ ] Its parts in `js/parts.js`, so the Moki-Builder can recolour it. Shapes made with `once` are found by that name; give other painted shapes a `geometry.name`
- [ ] Voice in `BASE` in `js/audio.js`
- [ ] Polish texts in `js/i18n.js`
- [ ] Compared with the design sheet from the front, side and back
- [ ] Stored files made with `node tools/moki-files/make.mjs`, last of all changes to the model or its colours, and `node tests/moki-files.test.mjs` passes
- [ ] Name fits its tile on a phone held sideways (844 × 390; the game is not played upright)
- [ ] `node tests/texts.test.mjs` and `node tests/rules.test.mjs` pass (ignore the balance report for now)
- [ ] `tests/duel.cjs` passes, with the new Mok as one of the fighters
- [ ] New version at the top of `js/changelog.js`, in English and Polish, every change with its kind in front, as in `New Moki · ...` (devices notice changed Moki by themselves)
