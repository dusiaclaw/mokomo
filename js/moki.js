// The Moki. The Moki-Builder (tools/builder) rewrites this file, so keep it plain data without comments inside.
// Mokopedia: look (what it looks like), text (how it lives), fact (fun fact), drawn (day of the drawing, year-month-day), drawing (its picture, if there is one).
// el: the type, el2: a second type if it has one. by: whose Library box it is in (more than one for a shared creation). gift: free skill points on top of the 100.
// extra: one move borrowed from another type. also: a second one, for a few Moki. glb: optional 3D model file that replaces the built-in body (see README).
// paint: colours that differ from the 3D model, by part (see js/parts.js).
// size: how big it is in battles and in the Mokopedia, 1 (or nothing) = as its 3D model was built. height follows from it: one unit of the model is 0.6 m. In the games for two all Moki are equally big.
// material: what it is made of (tools/builder/densities.mjs). weight follows from it: volume of the 3D model x density. The Moki-Builder works out height and weight, please do not type them by hand.
// keep: attacks that are locked in the Moki-Builder: its buttons "Recommended" and "Balance all" never take them away.
// build: the suggested setup; p, a and u are upgrades of power, accuracy and uses.
export const MOKI = {
  "brawlorian": {
    "name": "Florian",
    "by": ["c3"],
    "el": "brawl",
    "title": "The Belly Boxer",
    "height": "1.25 m",
    "weight": "222 kg",
    "material": "animal",
    "look": "A big round cat with a cream coat, violet patches and a striped tail. One of its ears is larger than the other.",
    "text": "Sits still, round as a boulder, until somebody pokes its belly. Nobody has ever poked it twice.",
    "fact": "It trains every day: ten minutes of boxing, then six hours of napping.",
    "drawn": "2026-12-28",
    "drawing": "img/drawings/brawlorian.webp",
    "gift": {"def":8},
    "extra": "cinderspit",
    "glb": null,
    "size": 0.831,
    "build": {
      "skills": {"hp":28,"atk":27,"def":18,"spd":14,"luk":13},
      "moves": [
        {"id":"haymaker","p":0,"a":1,"u":0},
        {"id":"bellybump","p":1,"a":0,"u":0},
        {"id":"tailsweep","p":0,"a":0,"u":0},
        {"id":"pawjab","p":1,"a":0,"u":0}
      ]
    }
  },
  "goran": {
    "name": "Goran",
    "by": ["c2"],
    "el": "sky",
    "el2": "drake",
    "title": "The Fan-Winged Dragon",
    "height": "2.05 m",
    "weight": "691 kg",
    "material": "animal",
    "look": "A blue dragon with wings like yellow fans, a wide orange mouth and red spikes on its back. Its feet are brown and very fluffy.",
    "text": "Its big eyes notice everything around it. It lands only when its fluffy feet get cold.",
    "fact": "It can fold one wing and use it as a fan on hot days.",
    "drawn": "2026-12-28",
    "drawing": "img/drawings/goran.webp",
    "gift": {"spd":8},
    "extra": "undertow",
    "glb": null,
    "size": 1.392,
    "build": {
      "skills": {"hp":24,"atk":24,"def":14,"spd":22,"luk":16},
      "moves": [
        {"id":"fireattack","p":0,"a":0,"u":0},
        {"id":"wingpower","p":0,"a":0,"u":0},
        {"id":"healing","p":0,"a":0,"u":0},
        {"id":"protection","p":0,"a":0,"u":0}
      ]
    }
  },
  "dziwak": {
    "name": "Dziwak",
    "by": ["c4"],
    "el": "fairy",
    "title": "The Long-Nosed Oddball",
    "height": "1.6 m",
    "weight": "41 kg",
    "material": "animal",
    "look": "A thin, cheerful creature with a very long nose, a tall red hat and a round belly in green and violet. Its shoes are red too.",
    "text": "It waves to everybody, even to trees. Its hat is so tall that it always knows first when it starts to rain.",
    "fact": "It once waved to a windmill for a whole day, because the windmill kept waving back.",
    "drawn": "2026-12-28",
    "drawing": "img/drawings/dziwak.webp",
    "gift": {"luk":8},
    "extra": "heartkisses",
    "glb": null,
    "size": 1.073,
    "build": {
      "skills": {"hp":22,"atk":22,"def":21,"spd":20,"luk":15},
      "moves": [
        {"id":"magicdust","p":2,"a":0,"u":0},
        {"id":"heartkisses","p":0,"a":0,"u":2},
        {"id":"wandwhack","p":0,"a":0,"u":0}
      ]
    }
  },
  "kogut": {
    "name": "Kogut",
    "by": ["c1"],
    "el": "sky",
    "el2": "brawl",
    "title": "The Flexing Alarm Clock",
    "height": "1.29 m",
    "weight": "79 kg",
    "material": "bird",
    "look": "A white rooster with enormous arms, a red scarf, dark shorts and a colourful tail. It likes to show its muscles.",
    "text": "It lifts weights before sunrise and then wakes the whole village. Nobody has ever dared to press snooze.",
    "fact": "It has never been late in its life. It has also never let anybody else be late.",
    "drawn": "2026-12-28",
    "drawing": "img/drawings/kogut.webp",
    "gift": {"atk":8},
    "extra": "stokeheart",
    "glb": null,
    "paint": {"face":"#f58a1f","shirt":"#ffdd00","hem":"#ffdd00"},
    "build": {
      "skills": {"hp":20,"atk":30,"def":14,"spd":24,"luk":12},
      "moves": [
        {"id":"morningalarm","p":0,"a":0,"u":0},
        {"id":"haymaker","p":0,"a":0,"u":0},
        {"id":"wingpower","p":0,"a":0,"u":0},
        {"id":"pawjab","p":0,"a":0,"u":0}
      ]
    }
  },
  "mokakka": {
    "name": "Mokakka",
    "by": ["c1"],
    "el": "plain",
    "title": "The Plunger Knight",
    "height": "1.05 m",
    "weight": "147 kg",
    "material": "poop",
    "look": "A brown swirl with a big smile, striped arms and legs, and a plunger that it holds up like a sword.",
    "text": "It proudly guards every bathroom in the land. Its plunger has never lost a fight.",
    "fact": "It washes its hands more often than any other Mok, and always sings while doing it.",
    "drawn": "2026-12-28",
    "drawing": "img/drawings/mokakka.webp",
    "gift": {"def":8},
    "extra": "bellybump",
    "glb": null,
    "size": 0.846,
    "build": {
      "skills": {"hp":32,"atk":20,"def":28,"spd":8,"luk":12},
      "moves": [
        {"id":"cloggedtoilet","p":0,"a":0,"u":0},
        {"id":"bellybump","p":0,"a":0,"u":0},
        {"id":"secondwind","p":0,"a":0,"u":0},
        {"id":"stonestance","p":0,"a":0,"u":0}
      ]
    }
  },
  "polmoki": {
    "name": "Polmoki",
    "by": ["c1"],
    "el": "fairy",
    "title": "The Living Flag",
    "height": "0.75 m",
    "weight": "5.6 kg",
    "material": "cloth",
    "look": "A white and red flag with big blue eyes, thick eyebrows and thin blue arms and legs.",
    "text": "It flutters proudly even when there is no wind. The smell of fresh pierogi makes it twice as brave.",
    "fact": "On wash day it hangs on the line by itself and enjoys the view.",
    "drawn": "2026-12-28",
    "drawing": "img/drawings/polmoki.webp",
    "gift": {"spd":8},
    "extra": "haymaker",
    "glb": null,
    "size": 0.666,
    "build": {
      "skills": {"hp":22,"atk":24,"def":18,"spd":24,"luk":12},
      "moves": [
        {"id":"recklessdive","p":0,"a":0,"u":1},
        {"id":"firstclaw","p":0,"a":0,"u":0},
        {"id":"magicdust","p":0,"a":0,"u":1},
        {"id":"warcry","p":0,"a":0,"u":0}
      ]
    }
  },
  "pucik": {
    "name": "Pucik",
    "by": ["c3"],
    "el": "tide",
    "title": "The Waterfall Cat",
    "height": "1.4 m",
    "weight": "253 kg",
    "material": "animal",
    "look": "A big brown cat with a small head, a belly like an egg and a tail as thick as a sausage. One ear stands up, the other points sideways.",
    "text": "It is the only cat in the world that loves baths. Wherever it sits down for a while, a waterfall soon appears.",
    "fact": "It can sit perfectly still for three hours. After that it changes its ear.",
    "drawn": "2026-12-28",
    "drawing": "img/drawings/pucik.webp",
    "gift": {"hp":8},
    "extra": "tailsweep",
    "glb": null,
    "size": 1.091,
    "build": {
      "skills": {"hp":32,"atk":24,"def":20,"spd":10,"luk":14},
      "moves": [
        {"id":"waterfall","p":0,"a":0,"u":0},
        {"id":"undertow","p":0,"a":0,"u":0},
        {"id":"mistmend","p":0,"a":0,"u":0},
        {"id":"dripdart","p":1,"a":0,"u":0}
      ]
    }
  },
  "mip": {
    "name": "Mip",
    "by": ["c3"],
    "el": "bloom",
    "title": "The Pocket Mouse",
    "height": "0.4 m",
    "weight": "39 kg",
    "material": "animal",
    "look": "A pink mouse with a pointed nose, round ears and thin green edges. Its curly green tail never stops waving.",
    "text": "It can shrink until it fits inside a snail shell. The snail was not asked first.",
    "fact": "When it is tiny, it uses a clover leaf as an umbrella.",
    "drawn": "2026-12-28",
    "drawing": "img/drawings/mip.webp",
    "gift": {"spd":8},
    "extra": "nosepoke",
    "glb": null,
    "size": 0.657,
    "build": {
      "skills": {"hp":20,"atk":24,"def":10,"spd":28,"luk":18},
      "moves": [
        {"id":"minimouse","p":0,"a":0,"u":1},
        {"id":"saproot","p":0,"a":0,"u":0},
        {"id":"creeperlash","p":1,"a":0,"u":0},
        {"id":"pollenhaze","p":0,"a":0,"u":0}
      ]
    }
  },
  "koko": {
    "name": "Koko",
    "by": ["c3"],
    "el": "ember",
    "el2": "sky",
    "title": "The Unseen Flutterer",
    "height": "1.05 m",
    "weight": "66 kg",
    "material": "animal",
    "look": "A blue head like an egg, a yellow body with five wavy stripes, and two big wings, half pink and half green like puzzle pieces.",
    "text": "Half bee, half butterfly, and as warm as a candle. It wins every game of hide-and-seek, because nobody sees it.",
    "fact": "It once hid so well that it had to look for itself.",
    "drawn": "2026-12-28",
    "drawing": "img/drawings/koko.webp",
    "gift": {"luk":8},
    "extra": "pollenhaze",
    "glb": null,
    "size": 0.813,
    "build": {
      "skills": {"hp":20,"atk":28,"def":12,"spd":24,"luk":16},
      "moves": [
        {"id":"nobodysees","p":0,"a":0,"u":0},
        {"id":"kilnblast","p":0,"a":0,"u":0},
        {"id":"wingpower","p":0,"a":0,"u":0},
        {"id":"sparknip","p":1,"a":0,"u":0}
      ]
    }
  },
  "kelan": {
    "name": "Kelan",
    "by": ["c2"],
    "el": "brawl",
    "el2": "plain",
    "title": "The Fastest Hooves",
    "height": "1.15 m",
    "weight": "128 kg",
    "material": "animal",
    "look": "A brown horse with a plum mane, a very long tail and a colourful hill on its back: green, blue and violet.",
    "text": "It runs so fast that its own shadow arrives later. The hill on its back has never lost its violet ball.",
    "fact": "It won a race against the wind. The wind wants a rematch.",
    "drawn": "2026-12-29",
    "drawing": "img/drawings/kelan.webp",
    "gift": {"spd":8},
    "extra": "featherdart",
    "glb": null,
    "size": 0.94,
    "build": {
      "skills": {"hp":20,"atk":24,"def":14,"spd":32,"luk":10},
      "moves": [
        {"id":"ultraspeed","p":1,"a":0,"u":0},
        {"id":"ownssacycios","p":2,"a":0,"u":0},
        {"id":"ownszarza","p":1,"a":0,"u":0},
        {"id":"ownunik","p":0,"a":0,"u":0}
      ]
    }
  },
  "deneliks": {
    "name": "Deneliks",
    "by": ["c2"],
    "el": "brawl",
    "el2": "plain",
    "title": "The Two-Headed Knight",
    "height": "1.6 m",
    "weight": "259 kg",
    "material": "animal",
    "look": "A horse with two crowned heads, wooden swords on both crowns and in the tower on its back. A blue eye on each shield sees everything.",
    "text": "One head plans the battle, the other one tells jokes. Together they know the way to every castle.",
    "fact": "Both heads want to eat first, so it always has two breakfasts.",
    "drawn": "2026-12-29",
    "drawing": "img/drawings/deneliks.webp",
    "gift": {"atk":8},
    "extra": "ironshell",
    "glb": null,
    "size": 1.265,
    "build": {
      "skills": {"hp":24,"atk":26,"def":35,"spd":12,"luk":3},
      "moves": [
        {"id":"swordattack","p":2,"a":0,"u":1},
        {"id":"ownobrona","p":0,"a":0,"u":0},
        {"id":"ownssacycios","p":0,"a":0,"u":0},
        {"id":"warcry","p":0,"a":0,"u":0}
      ]
    }
  },
  "karan": {
    "name": "Karan",
    "by": ["c2"],
    "el": "rock",
    "el2": "plain",
    "title": "The Living Tower",
    "height": "2.5 m",
    "weight": "1115 kg",
    "material": "brick",
    "look": "A tall, slightly crooked tower of grey bricks, light at the top and almost black at the bottom. It has big eyes and two very short arms.",
    "text": "It once stood guard at a castle, until it got bored and went for a walk. Birds love to sit on its head.",
    "fact": "It counts its bricks every evening. Sometimes there is one more than yesterday.",
    "drawn": "2026-12-29",
    "drawing": "img/drawings/karan.webp",
    "gift": {"def":8},
    "extra": "hammerswing",
    "glb": null,
    "size": 2.052,
    "build": {
      "skills": {"hp":28,"atk":22,"def":36,"spd":4,"luk":10},
      "moves": [
        {"id":"stoneavalanche","p":0,"a":0,"u":0},
        {"id":"ownkamiennystrzal","p":0,"a":0,"u":0},
        {"id":"ownuzdrawianie","p":0,"a":0,"u":0},
        {"id":"ownobrona","p":0,"a":0,"u":0}
      ]
    }
  },
  "komet": {
    "name": "Komet",
    "by": ["c2"],
    "el": "plain",
    "title": "The Rolling Dough",
    "height": "0.7 m",
    "weight": "130 kg",
    "material": "dough",
    "look": "A soft lump of raw dough with big eyes, dusted with flour. You can still see where it was kneaded.",
    "text": "It rolls everywhere, because walking takes too long. One day it will be folded and baked, and become a Kotem.",
    "fact": "When it sleeps in a warm place, it is twice as big in the morning.",
    "drawn": "2026-12-29",
    "drawing": "img/drawings/komet.webp",
    "gift": {"hp":8},
    "extra": "bellybump",
    "glb": null,
    "size": 0.674,
    "build": {
      "skills": {"hp":34,"atk":20,"def":24,"spd":12,"luk":10},
      "moves": [
        {"id":"rolling","p":1,"a":0,"u":0},
        {"id":"secondwind","p":0,"a":0,"u":0},
        {"id":"shouldercrash","p":0,"a":0,"u":0},
        {"id":"ownunik","p":0,"a":0,"u":0}
      ]
    }
  },
  "kotem": {
    "name": "Kotem",
    "by": ["c2"],
    "el": "plain",
    "title": "The Crunchy Pieróg",
    "height": "1.25 m",
    "weight": "444 kg",
    "material": "dumpling",
    "look": "A golden pieróg with a big smile, yellow teeth and seventeen crunchy tips around its edge.",
    "text": "It used to be a Komet, until somebody forgot it in the oven. It never tells anyone what its filling is.",
    "fact": "Its tips grow back in three seconds. The middle one is always the crunchiest.",
    "drawn": "2026-12-29",
    "drawing": "img/drawings/kotem.webp",
    "gift": {"luk":8},
    "extra": "polskiesmaki",
    "glb": null,
    "size": 1.162,
    "build": {
      "skills": {"hp":26,"atk":26,"def":20,"spd":14,"luk":14},
      "moves": [
        {"id":"tipbarrage","p":0,"a":0,"u":0},
        {"id":"rolling","p":0,"a":0,"u":0},
        {"id":"polskiesmaki","p":0,"a":0,"u":0},
        {"id":"ownobrona","p":0,"a":0,"u":0}
      ]
    }
  },
  "pampuch": {
    "name": "Pampuch",
    "by": ["c3"],
    "el": "psychic",
    "title": "The Bun That Reads Minds",
    "height": "0.95 m",
    "weight": "157 kg",
    "material": "bun",
    "look": "A big lime green steamed bun with blue wire ears, whiskers and glasses. It has green and brown patches, and red jam all over its face.",
    "text": "It knows what you are thinking, above all when you are thinking of jam. One eye watches you, the other one watches the clock.",
    "fact": "When it is Pampuch Time, everyone around it moves in slow motion. Nobody knows why.",
    "drawn": "2026-12-29",
    "drawing": "img/drawings/pampuch.webp",
    "gift": {"def":8},
    "extra": "polskiesmaki",
    "glb": null,
    "size": 0.891,
    "build": {
      "skills": {"hp":28,"atk":24,"def":20,"spd":10,"luk":18},
      "moves": [
        {"id":"pampuchtime","p":0,"a":0,"u":0},
        {"id":"mindpush","p":0,"a":0,"u":0},
        {"id":"polskiesmaki","p":0,"a":0,"u":0}
      ]
    }
  },
  "dzdzownica": {
    "name": "Dżdżownica",
    "by": ["c3"],
    "el": "fairy",
    "title": "The Worm With Eleven Legs",
    "height": "0.8 m",
    "weight": "231 kg",
    "material": "animal",
    "look": "A long red earthworm with a pink cat face, black eyes and lipstick. It walks on eleven yellow legs and has a black tuft on its tail.",
    "text": "It loves rain, because rain makes mud, and mud makes everybody else slip. It never slips itself: it has legs to spare.",
    "fact": "Putting on eleven boots takes it all morning.",
    "drawn": "2026-12-29",
    "drawing": "img/drawings/dzdzownica.webp",
    "gift": {"luk":8},
    "extra": "tailsweep",
    "glb": null,
    "size": 0.802,
    "build": {
      "skills": {"hp":26,"atk":24,"def":18,"spd":18,"luk":14},
      "moves": [
        {"id":"slipperymud","p":0,"a":0,"u":0},
        {"id":"glitterflick","p":0,"a":0,"u":0},
        {"id":"magicdust","p":0,"a":0,"u":0},
        {"id":"wandwhack","p":0,"a":0,"u":0}
      ]
    }
  },
  "frogopig": {
    "name": "Frogopig",
    "by": ["c4"],
    "el": "bloom",
    "title": "The Croaking Piglet",
    "height": "1.24 m",
    "weight": "433 kg",
    "material": "animal",
    "look": "A round teal ball with red patches, a purple pig snout and a big smile. Its eyes sit on two green stalks with purple lashes.",
    "text": "Nobody knows if it is a frog or a pig. It says oink in the morning and croak in the evening, and at noon it says both at once.",
    "fact": "It sniffs out acorns with its snout and keeps an eye on you at the same time.",
    "drawn": "2026-12-29",
    "drawing": "img/drawings/frogopig.webp",
    "gift": {"hp":8},
    "extra": "bellybump",
    "glb": null,
    "build": {
      "skills": {"hp":30,"atk":22,"def":20,"spd":14,"luk":14},
      "moves": [
        {"id":"oinkcroak","p":0,"a":0,"u":0},
        {"id":"saproot","p":0,"a":0,"u":0},
        {"id":"bellybump","p":0,"a":0,"u":0},
        {"id":"creeperlash","p":0,"a":0,"u":0}
      ]
    }
  },
  "mrmok": {
    "name": "Mr. Mok",
    "by": ["c1"],
    "el": "psychic",
    "title": "The Boss With Stars in His Eyes",
    "height": "1.8 m",
    "weight": "127 kg",
    "material": "animal",
    "look": "A tall gentleman with a pleated red cap, glasses and star-shaped eyes. He wears a gold dollar chain, a gold belt and Japanese sandals, and has three tails.",
    "text": "He never hurries and never worries. One look through his glasses, and you forget what you wanted to say.",
    "fact": "He needs three tails: one for yes, one for no and one for maybe.",
    "drawn": "2026-12-29",
    "drawing": "img/drawings/mrmok.webp",
    "gift": {"luk":8},
    "extra": "haymaker",
    "glb": null,
    "size": 1.429,
    "build": {
      "skills": {"hp":22,"atk":26,"def":14,"spd":18,"luk":20},
      "moves": [
        {"id":"bigmoney","p":0,"a":0,"u":0},
        {"id":"dizzywaves","p":0,"a":0,"u":0},
        {"id":"haymaker","p":0,"a":0,"u":0},
        {"id":"spoonbend","p":0,"a":0,"u":0}
      ]
    }
  },
  "petarda": {
    "name": "Petarda",
    "by": ["c1"],
    "el": "ember",
    "el2": "brawl",
    "title": "The Short Fuse",
    "height": "1.8 m",
    "weight": "76 kg",
    "material": "cardboard",
    "look": "A grey firecracker with a tall flame on its head, angry eyes and very strong copper-brown arms.",
    "text": "It gets angry fast and calms down just as fast. Its friends count to three and then cover their ears.",
    "fact": "On New Year’s Eve it goes to bed early. Too much competition.",
    "drawn": "2026-12-29",
    "drawing": "img/drawings/petarda.webp",
    "gift": {"atk":8},
    "extra": "dripdart",
    "glb": null,
    "size": 1.477,
    "build": {
      "skills": {"hp":20,"atk":30,"def":14,"spd":24,"luk":12},
      "moves": [
        {"id":"bigbang","p":0,"a":0,"u":0},
        {"id":"cinderspit","p":0,"a":0,"u":0},
        {"id":"haymaker","p":0,"a":0,"u":0},
        {"id":"sparknip","p":0,"a":0,"u":0}
      ]
    }
  },
  "wilga": {
    "name": "Wilga",
    "by": ["c3"],
    "el": "bloom",
    "title": "The Flower That Is Never Alone",
    "height": "1.9 m",
    "weight": "66 kg",
    "material": "plant",
    "look": "A big blue flower with eyes on its petals and two green leaves for hands. The little red flower Mimo grows from the same root.",
    "text": "Wilga looks deep into your eyes until you feel sleepy. Meanwhile, Mimo waves at you and ties your shoelaces together.",
    "fact": "Mimo is allowed to choose the bedtime story every evening.",
    "drawn": "2026-12-29",
    "drawing": "img/drawings/wilga.webp",
    "gift": {"def":8},
    "extra": "hypnosis",
    "glb": null,
    "size": 1.536,
    "build": {
      "skills": {"hp":26,"atk":20,"def":22,"spd":14,"luk":18},
      "moves": [
        {"id":"hypnosis","p":0,"a":0,"u":0},
        {"id":"saproot","p":0,"a":0,"u":0},
        {"id":"barkbreaker","p":0,"a":0,"u":0},
        {"id":"pollenhaze","p":0,"a":0,"u":0}
      ]
    }
  },
  "set": {
    "name": "Set",
    "by": ["c3"],
    "el": "fairy",
    "title": "The Cat With Too Many Feet",
    "height": "0.75 m",
    "weight": "238 kg",
    "material": "animal",
    "look": "A long raspberry red caterpillar with a cat’s face, blue-edged ears and three hearts on each side. It has a row of little legs and two tails.",
    "text": "It kicks with all its feet, one after another. That takes a while, but nobody has ever stayed standing until the last one.",
    "fact": "It has a favourite foot, but it does not tell the others.",
    "drawn": "2026-12-29",
    "drawing": "img/drawings/set.webp",
    "gift": {"spd":8},
    "extra": "tailsweep",
    "glb": null,
    "size": 0.864,
    "build": {
      "skills": {"hp":24,"atk":28,"def":16,"spd":20,"luk":12},
      "moves": [
        {"id":"kick","p":0,"a":0,"u":0},
        {"id":"glitterflick","p":0,"a":0,"u":0},
        {"id":"magicdust","p":0,"a":0,"u":0},
        {"id":"tailsweep","p":0,"a":0,"u":0}
      ]
    }
  },
  "donatniko": {
    "name": "Donat Niko",
    "by": ["c3"],
    "el": "bloom",
    "el2": "ground",
    "title": "The Doughnut That Listens",
    "height": "0.85 m",
    "weight": "20 kg",
    "material": "bun",
    "look": "A big golden brown doughnut with colourful sugar sprinkles. It has two blue and pink ears, each with a little blue tulip inside, and a hole you can see right through.",
    "text": "It grows in the garden between the strawberries. It has no eyes and no mouth, but it hears everything, above all the word dessert.",
    "fact": "Nobody has ever found out where its hole goes when it sleeps.",
    "drawn": "2026-12-29",
    "drawing": "img/drawings/donatniko.webp",
    "gift": {"hp":8},
    "extra": "rolling",
    "glb": null,
    "size": 0.687,
    "build": {
      "skills": {"hp":26,"atk":24,"def":22,"spd":14,"luk":14},
      "moves": [
        {"id":"sweetblaster","p":0,"a":0,"u":0},
        {"id":"rolling","p":1,"a":0,"u":0},
        {"id":"dustdevil","p":0,"a":0,"u":0},
        {"id":"thornflick","p":0,"a":0,"u":0}
      ]
    }
  },
  "dusia": {
    "name": "Dusia",
    "by": ["c1"],
    "el": "steel",
    "el2": "ice",
    "title": "The Silver Stare",
    "height": "1.3 m",
    "weight": "227 kg",
    "material": "animal",
    "look": "A big silver cat with huge yellow eyes, long whiskers and a big fluffy tail.",
    "text": "She sits there and looks at you until you forget what you wanted to do. Then she gets up, walks once around you and sits down again.",
    "fact": "When she blinks very slowly, it means that she likes you.",
    "drawn": "2026-12-29",
    "drawing": "img/drawings/dusia.webp",
    "gift": {"def":8},
    "extra": "giantpaw",
    "glb": null,
    "size": 1.1,
    "build": {
      "skills": {"hp":24,"atk":24,"def":24,"spd":16,"luk":12},
      "moves": [
        {"id":"steelclaws","p":0,"a":0,"u":0},
        {"id":"icehairball","p":0,"a":0,"u":0},
        {"id":"icystare","p":0,"a":0,"u":0},
        {"id":"firstclaw","p":0,"a":0,"u":0}
      ]
    }
  },
  "kokoko": {
    "name": "Kokoko",
    "by": ["c3"],
    "el": "electric",
    "title": "The Bouncing Belly",
    "height": "1.16 m",
    "weight": "281 kg",
    "material": "animal",
    "look": "An extremely round yellow cat with a blue scarf and a long brown tail in the shape of a heart.",
    "text": "His belly is so big that his legs do not reach the ground. So he bounces, and the scarf flies behind him.",
    "fact": "Every bounce charges him up a little. After ten bounces he can light a lamp.",
    "drawn": "2026-12-29",
    "drawing": "img/drawings/kokoko.webp",
    "gift": {"hp":8},
    "extra": "bigpurr",
    "glb": null,
    "build": {
      "skills": {"hp":34,"atk":24,"def":20,"spd":12,"luk":10},
      "moves": [
        {"id":"bellyflop","p":0,"a":0,"u":0},
        {"id":"zapclaws","p":0,"a":0,"u":0},
        {"id":"purrgenerator","p":0,"a":0,"u":0},
        {"id":"staticpaw","p":0,"a":0,"u":0}
      ]
    }
  },
  "algo": {
    "name": "Algo",
    "by": ["c2"],
    "el": "bloom",
    "el2": "bug",
    "title": "The Grumpy Caterpillar",
    "height": "0.75 m",
    "weight": "39 kg",
    "material": "animal",
    "look": "A caterpillar with a huge bumpy green head, clenched teeth and a spiral in each eye. Its body is blue, green and blue, with six black legs.",
    "text": "He is always in a bad mood, because he is always hungry. He eats a whole bush for breakfast, and then everybody hears it.",
    "fact": "When Algo has eaten enough, he wraps himself up and becomes Molg.",
    "drawn": "2026-12-29",
    "drawing": "img/drawings/algo.webp",
    "gift": {"atk":8},
    "extra": "sourcloud",
    "glb": null,
    "size": 0.616,
    "build": {
      "skills": {"hp":24,"atk":26,"def":18,"spd":18,"luk":14},
      "moves": [
        {"id":"burp","p":0,"a":0,"u":0},
        {"id":"chomp","p":0,"a":0,"u":0},
        {"id":"quickpunch","p":0,"a":0,"u":0},
        {"id":"fart","p":0,"a":0,"u":0}
      ]
    }
  },
  "molg": {
    "name": "Molg",
    "by": ["c2"],
    "el": "bloom",
    "el2": "bug",
    "title": "The Shy Cocoon",
    "height": "1.3 m",
    "weight": "62 kg",
    "material": "plant",
    "look": "A dark blue cocoon, wrapped in ribbons from the pointed tip down to a foot like an anchor. He holds his hands before his mouth.",
    "text": "He is very shy and would like to stay in his cocoon for ever. When something smells strange, he holds his hands before his mouth and looks away.",
    "fact": "Molg used to be Algo. One day the ribbons come off, and Golm flies out.",
    "drawn": "2026-12-29",
    "drawing": "img/drawings/molg.webp",
    "gift": {"def":8},
    "extra": "ownunik",
    "also": "ownobrona",
    "glb": null,
    "size": 1.083,
    "build": {
      "skills": {"hp":30,"atk":18,"def":32,"spd":10,"luk":10},
      "moves": [
        {"id":"pounce","p":0,"a":0,"u":0},
        {"id":"ownunik","p":0,"a":0,"u":0},
        {"id":"ownobrona","p":0,"a":0,"u":0},
        {"id":"fart","p":0,"a":0,"u":0}
      ]
    }
  },
  "golm": {
    "name": "Golm",
    "by": ["c2"],
    "el": "sky",
    "el2": "bug",
    "title": "The Flying Needle",
    "height": "1.18 m",
    "weight": "27 kg",
    "material": "animal",
    "look": "A slender green insect with four wings like glass, a long brown beak and a dark blue stinger.",
    "text": "He was a caterpillar, then a cocoon, and now nobody can catch him. You hear a hum, then you feel a sting, and then there is that smell.",
    "fact": "Golm is what Algo and Molg become when they are grown up. He never lands, not even to sleep.",
    "drawn": "2026-12-29",
    "drawing": "img/drawings/golm.webp",
    "gift": {"spd":8},
    "extra": "ownunik",
    "also": "ownobrona",
    "glb": null,
    "build": {
      "skills": {"hp":20,"atk":26,"def":14,"spd":28,"luk":12},
      "moves": [
        {"id":"megafart","p":0,"a":0,"u":0},
        {"id":"sting","p":0,"a":0,"u":0},
        {"id":"ownunik","p":0,"a":0,"u":0},
        {"id":"ownobrona","p":0,"a":0,"u":0}
      ]
    }
  },
  "korin": {
    "name": "Korin",
    "by": ["c2"],
    "el": "rock",
    "title": "The Little Stone House",
    "height": "0.7 m",
    "weight": "104 kg",
    "material": "brick",
    "look": "A little house made of grey stone blocks, with a pointed roof, two round blue eyes and a small mouth. Two stubby stone hands stick out of its sides.",
    "text": "It sits in the rain for hours and never gets wet. Visitors may look through its round eyes, if they promise not to knock.",
    "fact": "It grows a lot once it evolves, but until then it keeps its small door shut for good.",
    "drawn": "2026-12-31",
    "drawing": "img/drawings/korin.webp",
    "gift": {"def":8},
    "extra": "mudflick",
    "glb": null,
    "size": 0.6,
    "build": {
      "skills": {"hp":30,"atk":22,"def":24,"spd":10,"luk":14},
      "moves": [
        {"id":"pebbletoss","p":0,"a":0,"u":0},
        {"id":"boulderbash","p":0,"a":0,"u":0},
        {"id":"gravelshower","p":0,"a":0,"u":0},
        {"id":"stoneavalanche","p":0,"a":0,"u":0}
      ]
    }
  },
  "miniskelekot": {
    "name": "Miniskelekot",
    "by": ["c1"],
    "el": "ghost",
    "title": "The Lollipop Bones",
    "height": "0.61 m",
    "weight": "9.4 kg",
    "material": "bone",
    "look": "A little skeleton cat with blue eyes, a grey skull, a small tail with a blue flame and a big red lollipop in one hand.",
    "text": "He wants to be as scary as his big brother, but the lollipop always spoils the effect. He shares it with anybody who asks nicely.",
    "fact": "The lollipop is the only sweet thing in the house he is allowed to eat, and only one a day.",
    "drawn": "2026-12-31",
    "drawing": "img/drawings/miniskelekot.webp",
    "gift": {"spd":8},
    "extra": "lightsout",
    "glb": null,
    "size": 0.6,
    "build": {
      "skills": {"hp":20,"atk":26,"def":14,"spd":26,"luk":14},
      "moves": [
        {"id":"boneboomerang","p":0,"a":0,"u":0},
        {"id":"ghostclaws","p":0,"a":0,"u":0},
        {"id":"blueflame","p":0,"a":0,"u":0},
        {"id":"ownlizak","p":0,"a":0,"u":0}
      ]
    }
  },
  "urmen": {
    "name": "Urmen",
    "by": ["c2"],
    "el": "ground",
    "el2": "psychic",
    "title": "The Double-Shelled Snail",
    "height": "0.94 m",
    "weight": "96 kg",
    "material": "animal",
    "look": "A long reddish-brown snail with two golden spiral shells on one body. Six eyes sit on six stalks, all of them looking up.",
    "text": "It has two houses and nobody can ever agree which one is the main one. It moves slowly, but it sees everything in every direction.",
    "fact": "Its six eyes look in six directions at once, so nobody can sneak up on it or sneak away.",
    "drawn": "2026-12-31",
    "drawing": "img/drawings/urmen.webp",
    "gift": {"def":8},
    "extra": "ownobrona",
    "glb": null,
    "size": 1.1,
    "build": {
      "skills": {"hp":26,"atk":22,"def":26,"spd":10,"luk":16},
      "moves": [
        {"id":"ownatakskrupa","p":0,"a":0,"u":0},
        {"id":"ownpsychicznycios","p":0,"a":0,"u":0},
        {"id":"ownzapadnietapodloga","p":0,"a":0,"u":0},
        {"id":"ownobrona","p":0,"a":0,"u":0}
      ]
    }
  },
  "moskelekot": {
    "name": "Moskelekot",
    "by": ["c1"],
    "el": "ghost",
    "title": "The Cat Without a Coat",
    "height": "1.1 m",
    "weight": "29 kg",
    "material": "bone",
    "look": "A cat made only of bones, with six pairs of ribs, two big fangs and a long bony tail. A blue flame burns at its tip, as blue as his eyes.",
    "text": "He rattles through the house at night and waves at everybody. He only wants to play, but nobody ever stays long enough to find out.",
    "fact": "Milk runs straight through him. He orders it anyway, because it is good for the bones.",
    "drawn": "2026-12-29",
    "drawing": "img/drawings/moskelekot.webp",
    "gift": {"spd":8},
    "extra": "lightsout",
    "glb": null,
    "size": 0.87,
    "build": {
      "skills": {"hp":20,"atk":26,"def":14,"spd":26,"luk":14},
      "moves": [
        {"id":"boneboomerang","p":0,"a":0,"u":0},
        {"id":"ghostclaws","p":0,"a":0,"u":0},
        {"id":"blueflame","p":0,"a":0,"u":0},
        {"id":"pileofbones","p":0,"a":0,"u":0}
      ]
    }
  },
  "moskelekotikon": {
    "name": "Moskelekotikon",
    "by": ["c1"],
    "el": "dark",
    "el2": "ghost",
    "title": "The Midnight Knight",
    "height": "1.9 m",
    "weight": "126 kg",
    "material": "bone",
    "look": "A skeleton cat on a skeleton horse with a red saddle. Blue fire burns on both tails, in the eyes and in the mouth of the horse, and the blade of his sword is made of it too.",
    "text": "He gallops through the night and rattles so loudly that everybody hears him three streets away. He calls it a surprise attack.",
    "fact": "He used to be Moskelekot. The horse eats only hay, and all of it falls straight out again.",
    "drawn": "2026-12-30",
    "drawing": "img/drawings/moskelekotikon.webp",
    "gift": {"atk":8},
    "extra": "kick",
    "glb": null,
    "size": 1.29,
    "build": {
      "skills": {"hp":24,"atk":28,"def":18,"spd":20,"luk":10},
      "moves": [
        {"id":"flamesword","p":0,"a":0,"u":0},
        {"id":"nightgallop","p":0,"a":0,"u":0},
        {"id":"midnightneigh","p":0,"a":0,"u":0},
        {"id":"knightsoath","p":0,"a":0,"u":0}
      ]
    }
  },
  "mim": {
    "name": "Mim",
    "by": ["c3"],
    "el": "ghost",
    "title": "The Candle Keeper",
    "height": "0.85 m",
    "weight": "0.09 kg",
    "material": "mist",
    "look": "A tall white ghost with round blue eyes and a big laughing mouth. He holds a candle in both hands, and blue flames float all around him.",
    "text": "He carries his candle through dark hallways because he is a little afraid of the dark himself. When he says boo, he is usually the first to jump.",
    "fact": "At birthday parties he is not allowed near the cake: he blows out all the candles.",
    "drawn": "2026-12-30",
    "drawing": "img/drawings/mim.webp",
    "gift": {"luk":8},
    "extra": "lightsout",
    "glb": null,
    "size": 0.68,
    "build": {
      "skills": {"hp":22,"atk":24,"def":14,"spd":22,"luk":18},
      "moves": [
        {"id":"wisps","p":0,"a":0,"u":0},
        {"id":"boo","p":0,"a":0,"u":0},
        {"id":"candlecrash","p":0,"a":0,"u":0},
        {"id":"candleout","p":0,"a":0,"u":0}
      ]
    }
  },
  "bacinka": {
    "name": "Bacinka",
    "by": ["c4"],
    "el": "steel",
    "title": "The Silver Duckling",
    "height": "0.6 m",
    "weight": "3.9 kg",
    "material": "foil",
    "look": "A tiny duck folded from plain silver foil. She has a dark blue beak, blue feet, golden-brown eyes and a long pointed tail.",
    "text": "She usually rides on the shoulders of Kadetmok and tells him which way to go. Now she wants to see the world on her own two feet.",
    "fact": "Her quack sounds like somebody crumpling a candy wrapper.",
    "drawn": "2026-12-30",
    "drawing": "img/drawings/bacinka.webp",
    "gift": {"spd":8},
    "extra": "chickenalarm",
    "glb": null,
    "size": 0.653,
    "build": {
      "skills": {"hp":24,"atk":22,"def":18,"spd":22,"luk":14},
      "moves": [
        {"id":"quackattack","p":0,"a":0,"u":0},
        {"id":"lovenote","p":0,"a":0,"u":0},
        {"id":"hazelnutshot","p":0,"a":0,"u":0},
        {"id":"chocokiss","p":0,"a":0,"u":0}
      ]
    }
  },
  "bacimok": {
    "name": "Bacimok",
    "by": ["c4"],
    "el": "steel",
    "el2": "sky",
    "title": "The Three-Second Flier",
    "height": "1.04 m",
    "weight": "24 kg",
    "material": "foil",
    "look": "A small chicken folded from brown foil with golden stars. She has a silver chest, silver wings, a red comb and a tail like a fan.",
    "text": "When Kapitanmok has a day off, Bacimok goes on adventures of her own. She can fly, but only for about three seconds.",
    "fact": "She has laid a chocolate egg only once. Kapitanmok ate it before anybody could check.",
    "drawn": "2026-12-30",
    "drawing": "img/drawings/bacimok.webp",
    "gift": {"spd":8},
    "extra": "chickenalarm",
    "also": "candycannon",
    "glb": null,
    "build": {
      "skills": {"hp":22,"atk":24,"def":18,"spd":22,"luk":14},
      "moves": [
        {"id":"chickenalarm","p":0,"a":0,"u":0},
        {"id":"surpriseegg","p":0,"a":0,"u":0},
        {"id":"candycannon","p":0,"a":0,"u":0},
        {"id":"candywrapper","p":0,"a":0,"u":0}
      ]
    }
  },
  "kadetmok": {
    "name": "Kadetmok",
    "by": ["c4"],
    "el": "steel",
    "title": "The Candy Cadet",
    "height": "1.0 m",
    "weight": "7.9 kg",
    "material": "foil",
    "look": "A small cat on four thin legs, folded from silver candy wrappers with blue stars. He has golden-brown eyes, a twisted brown mouth with a big grin and a short pointed tail. The tiny silver duck Bacinka sits on his shoulders.",
    "text": "One day he wants to be a captain like Kapitanmok, but first he has to learn how to stand on two legs. Until then his duck Bacinka tells him which way to go.",
    "fact": "There is a sweet little note hidden in every fold of his foil. He has read them all.",
    "drawn": "2026-12-30",
    "drawing": "img/drawings/kadetmok.webp",
    "gift": {"spd":8},
    "extra": "heartkisses",
    "glb": null,
    "size": 0.963,
    "build": {
      "skills": {"hp":22,"atk":24,"def":18,"spd":22,"luk":14},
      "moves": [
        {"id":"chocokiss","p":0,"a":0,"u":0},
        {"id":"lovenote","p":0,"a":0,"u":0},
        {"id":"hazelnutshot","p":0,"a":0,"u":0},
        {"id":"quackattack","p":0,"a":0,"u":0}
      ]
    }
  },
  "kapitanmok": {
    "name": "Kapitanmok",
    "by": ["c4"],
    "el": "fairy",
    "el2": "steel",
    "title": "The Candy Captain",
    "height": "1.65 m",
    "weight": "8.6 kg",
    "material": "foil",
    "look": "A metal cat folded from silver candy wrappers with blue stars. He has golden-brown eyes, a twisted brown mouth with a big grin and wide brown sleeves with golden stars. A mantle of starry foil flies behind him, and the little chicken Bacimok sits on his arm.",
    "text": "He never goes anywhere without his chicken Bacimok. He gives the orders, and Bacimok decides whether they are any good.",
    "fact": "He rustles when he sneaks up on somebody. That is why it has never worked.",
    "drawn": "2026-12-30",
    "drawing": "img/drawings/kapitanmok.webp",
    "gift": {"def":8},
    "extra": "sweetblaster",
    "glb": null,
    "size": 1.233,
    "build": {
      "skills": {"hp":24,"atk":24,"def":22,"spd":14,"luk":16},
      "moves": [
        {"id":"candycannon","p":0,"a":0,"u":0},
        {"id":"chickenalarm","p":0,"a":0,"u":0},
        {"id":"surpriseegg","p":0,"a":0,"u":0},
        {"id":"candywrapper","p":0,"a":0,"u":0}
      ]
    }
  },
  "erem": {
    "name": "Erem",
    "by": ["c2"],
    "el": "poison",
    "el2": "sky",
    "title": "The Poison Diver",
    "height": "0.83 m",
    "weight": "24 kg",
    "material": "bird",
    "look": "A slim brown bird with very long wings, a violet head like a tube, white square eyes and a beak as sharp as a pencil. Poison powder floats between his wings.",
    "text": "He circles high above the clouds and only comes down for a nosedive. Better close your windows: his wings drop powder wherever he goes.",
    "fact": "He can write with his beak. Sadly, nobody can read it.",
    "drawn": "2026-12-30",
    "drawing": "img/drawings/erem.webp",
    "gift": {"spd":8},
    "extra": "ownunik",
    "glb": null,
    "build": {
      "skills": {"hp":20,"atk":28,"def":10,"spd":28,"luk":14},
      "moves": [
        {"id":"poisonray","p":0,"a":0,"u":0},
        {"id":"nosedive","p":0,"a":0,"u":0},
        {"id":"poisonpowder","p":0,"a":0,"u":0},
        {"id":"ownunik","p":0,"a":0,"u":0}
      ]
    }
  },
  "tomoko": {
    "name": "Tomoko",
    "by": ["c2"],
    "el": "bloom",
    "el2": "ghost",
    "title": "The Doctor of the Vines",
    "height": "1.7 m",
    "weight": "53 kg",
    "material": "plant",
    "look": "A green ghost made of vines and thorns, with a collar of leaves. He wears round glasses, a moustache and a pointed black beard.",
    "text": "He is a doctor and cures everything with herbs, pills and good jokes. He and his wife Kasioko are the best grandparents in the world.",
    "fact": "His patients come back even when they are healthy. The waiting room is that cosy.",
    "drawn": "2026-12-30",
    "drawing": "img/drawings/tomoko.webp",
    "gift": {"def":8},
    "extra": "secondbreakfast",
    "glb": null,
    "size": 1.401,
    "build": {
      "skills": {"hp":30,"atk":22,"def":20,"spd":12,"luk":16},
      "moves": [
        {"id":"injection","p":0,"a":0,"u":0},
        {"id":"bitterpills","p":0,"a":0,"u":0},
        {"id":"herbaltea","p":0,"a":0,"u":0},
        {"id":"reflexhammer","p":0,"a":0,"u":0}
      ]
    }
  },
  "kasioko": {
    "name": "Kasioko",
    "by": ["c2"],
    "el": "electric",
    "el2": "ghost",
    "title": "The Heart Full of Lightning",
    "height": "1.55 m",
    "weight": "0.02 kg",
    "material": "fire",
    "look": "A ghost made of yellow lightning, with long grey hair, round glasses and a very big smile.",
    "text": "Nobody leaves her kitchen hungry or without a hug. She and her husband Tomoko are the best grandparents in the world.",
    "fact": "When she is happy, every lamp in the house lights up. That is why it is never dark there.",
    "drawn": "2026-12-30",
    "drawing": "img/drawings/kasioko.webp",
    "gift": {"hp":8},
    "extra": "polskiesmaki",
    "glb": null,
    "size": 1.317,
    "build": {
      "skills": {"hp":28,"atk":24,"def":14,"spd":18,"luk":16},
      "moves": [
        {"id":"polskiesmaki","p":0,"a":0,"u":0},
        {"id":"firstspark","p":0,"a":0,"u":0},
        {"id":"grandhug","p":0,"a":0,"u":0},
        {"id":"thunderheart","p":0,"a":0,"u":0}
      ]
    }
  },
  "lapka": {
    "name": "Łapka",
    "by": ["c3"],
    "el": "poison",
    "el2": "ember",
    "title": "The Paw Without a Cat",
    "height": "1.09 m",
    "weight": "298 kg",
    "material": "animal",
    "look": "A plump cream-coloured paw in the shape of a heart, with a brown rim and three toe pads. A blue face smiles from the big heart-shaped pad.",
    "text": "It hops around all by itself and leaves warm paw prints everywhere. So far nobody has found the cat it belongs to.",
    "fact": "It cannot give a high five, only a high three.",
    "drawn": "2026-12-30",
    "drawing": "img/drawings/lapka.webp",
    "gift": {"atk":8},
    "extra": "giantpaw",
    "glb": null,
    "build": {
      "skills": {"hp":24,"atk":28,"def":16,"spd":20,"luk":12},
      "moves": [
        {"id":"venomclaws","p":0,"a":0,"u":0},
        {"id":"highthree","p":0,"a":0,"u":0},
        {"id":"pawprints","p":0,"a":0,"u":0},
        {"id":"pawstamp","p":0,"a":0,"u":0}
      ]
    }
  },
  "emcia": {
    "name": "Emcia",
    "by": ["c2"],
    "el": "ember",
    "el2": "ghost",
    "title": "The Flame of the Costa Brava",
    "height": "1.5 m",
    "weight": "0.03 kg",
    "material": "fire",
    "look": "A fire ghost with long black hair and a sly smile. Her body is a whirl of orange-red rings, and a flame burns above each of her hands.",
    "text": "She lives on the Costa Brava and dances above the beach at night. Tourists take her for a lighthouse and wave at her.",
    "fact": "She has only once dipped her lowest ring into the sea. It hissed for an hour.",
    "drawn": "2026-12-30",
    "drawing": "img/drawings/emcia.webp",
    "gift": {"spd":8},
    "extra": "dizzywaves",
    "glb": null,
    "size": 1.27,
    "build": {
      "skills": {"hp":22,"atk":28,"def":14,"spd":22,"luk":14},
      "moves": [
        {"id":"correfoc","p":0,"a":0,"u":0},
        {"id":"tramuntana","p":0,"a":0,"u":0},
        {"id":"saintjohn","p":0,"a":0,"u":0},
        {"id":"siesta","p":0,"a":0,"u":0}
      ]
    }
  },
  "ogem": {
    "name": "Ogem",
    "by": ["c2"],
    "el": "ember",
    "el2": "dark",
    "title": "The Lord of Eight Flames",
    "height": "1.9 m",
    "weight": "96 kg",
    "material": "animal",
    "look": "A strong brown creature with a black mask and a huge crown of bones with a blue and green jewel. Eight flames burn on him: four on the crown, two on the shoulders and two on the pole at his waist.",
    "text": "His crown is so wide that he goes through every door sideways. Nobody has ever seen him without it, not even his barber.",
    "fact": "He never needs a torch, but he has burned eleven umbrellas.",
    "drawn": "2026-12-30",
    "drawing": "img/drawings/ogem.webp",
    "gift": {"atk":8},
    "extra": "chainrattle",
    "glb": null,
    "size": 1.251,
    "build": {
      "skills": {"hp":24,"atk":28,"def":20,"spd":16,"luk":12},
      "moves": [
        {"id":"flarewave","p":0,"a":0,"u":0},
        {"id":"fireshield","p":0,"a":0,"u":0},
        {"id":"firepunch","p":0,"a":0,"u":0},
        {"id":"darkray","p":0,"a":0,"u":0}
      ]
    }
  },
  "sniadanko": {
    "name": "Śniadanko",
    "by": ["c4"],
    "el": "bloom",
    "el2": "plain",
    "title": "The Most Important Meal",
    "height": "0.8 m",
    "weight": "14 kg",
    "material": "bread",
    "look": "A slice of brown bread with two halves of an egg for eyes and a slice of pickle for a mouth. He holds a fork in one hand and a knife in the other.",
    "text": "He is the first to get up in the morning and wakes everybody by banging his cutlery together. Nobody is allowed to leave the house without him.",
    "fact": "When Śniadanko is big enough for the toaster, he becomes Breakfast. He is looking forward to it already.",
    "drawn": "2026-12-30",
    "drawing": "img/drawings/sniadanko.webp",
    "gift": {"hp":8},
    "extra": "polskiesmaki",
    "glb": null,
    "size": 0.657,
    "build": {
      "skills": {"hp":30,"atk":22,"def":22,"spd":14,"luk":12},
      "moves": [
        {"id":"forkandknife","p":0,"a":0,"u":0},
        {"id":"pickleshot","p":0,"a":0,"u":0},
        {"id":"sunnysideup","p":0,"a":0,"u":0},
        {"id":"secondbreakfast","p":0,"a":0,"u":0}
      ]
    }
  },
  "breakfast": {
    "name": "Breakfast",
    "by": ["c4"],
    "el": "bloom",
    "el2": "psychic",
    "title": "The Mind of the Morning",
    "height": "1.25 m",
    "weight": "34 kg",
    "material": "bread",
    "look": "A big, dark brown slice of toast with egg eyes, a nose of mayonnaise and wild hair of smoked cheese. His mouth is a pickle cut in two, and his fork and knife have grown with him.",
    "text": "He knows what you want to eat before you know it yourself. Unfortunately, he always thinks that it is him.",
    "fact": "He used to be Śniadanko. Then he went into the toaster, and he came out crispy, grown up and with hair.",
    "drawn": "2026-12-30",
    "drawing": "img/drawings/breakfast.webp",
    "gift": {"atk":8},
    "extra": "forkandknife",
    "glb": null,
    "size": 0.849,
    "build": {
      "skills": {"hp":26,"atk":28,"def":16,"spd":18,"luk":12},
      "moves": [
        {"id":"flyingcutlery","p":0,"a":0,"u":0},
        {"id":"cheesetangle","p":0,"a":0,"u":0},
        {"id":"mayosplat","p":0,"a":0,"u":0},
        {"id":"brainfood","p":0,"a":0,"u":0}
      ]
    }
  },
  "moro": {
    "name": "Moro",
    "by": ["c2"],
    "el": "tide",
    "title": "The Little Bobber",
    "height": "0.5 m",
    "weight": "13 kg",
    "size": 0.43,
    "material": "animal",
    "look": "A round olive blob with four blue tentacles that stand straight up. Two little eyes sit one above the other in a white patch, and a tiny fin sticks out of its side.",
    "text": "It bobs about in puddles and cannot tell which of its eyes is on top. When it grows, it will find its legs and become Ormo.",
    "fact": "Even upside down in a waterfall, its hair still points up.",
    "drawn": "2026-12-31",
    "drawing": "img/drawings/moro.webp",
    "gift": {"spd":8},
    "extra": "ownobrona",
    "also": ["ultraspeed","fart"],
    "glb": null,
    "build": {
      "skills": {"hp":24,"atk":22,"def":18,"spd":26,"luk":10},
      "moves": [
        {"id":"ultraspeed","p":0,"a":0,"u":0},
        {"id":"ownwodnypromien","p":1,"a":0,"u":0},
        {"id":"ownobrona","p":0,"a":0,"u":0},
        {"id":"fart","p":0,"a":0,"u":0}
      ]
    }
  },
  "ormo": {
    "name": "Ormo",
    "by": ["c2"],
    "el": "tide",
    "title": "The Hat Tadpole",
    "height": "0.8 m",
    "weight": "17 kg",
    "size": 0.674,
    "material": "animal",
    "look": "A big green head under a wide olive hat, a round little belly and two webbed feet. A leaf stands on the hat, with blue tentacles going up and hanging down.",
    "text": "It has legs now, but no arms yet, so it cannot take its hat off. It practises jumping all day and lands in the mud every time.",
    "fact": "The leaf on its hat turns towards the next rain.",
    "drawn": "2026-12-31",
    "drawing": "img/drawings/ormo.webp",
    "gift": {"hp":8},
    "extra": "ownunik",
    "also": ["ownobrona","ultraspeed","fart"],
    "glb": null,
    "build": {
      "skills": {"hp":30,"atk":24,"def":22,"spd":14,"luk":10},
      "moves": [
        {"id":"ownarmatkawodna","p":0,"a":0,"u":0},
        {"id":"ownobrona","p":0,"a":0,"u":0},
        {"id":"fart","p":0,"a":0,"u":0},
        {"id":"ownunik","p":0,"a":0,"u":0}
      ]
    }
  },
  "romo": {
    "name": "Romo",
    "by": ["c2"],
    "el": "tide",
    "title": "The Fountain Frog",
    "height": "1.2 m",
    "weight": "45 kg",
    "size": 0.945,
    "material": "animal",
    "look": "A green frog-like creature made of three round parts, with an olive hat, two long feelers, three blue tentacles, big webbed hands and feet and slanted white eyes.",
    "text": "It looks after its pond and counts every drop. If one is missing, it pumps until the pond is full again.",
    "fact": "It can wave with all ten fingers at once, and it is very proud of that.",
    "drawn": "2026-12-31",
    "drawing": "img/drawings/romo.webp",
    "gift": {"atk":8},
    "extra": "ownuzdrawianie",
    "also": ["ownobrona","ultraspeed","fart","ownunik"],
    "glb": null,
    "build": {
      "skills": {"hp":28,"atk":28,"def":24,"spd":12,"luk":8},
      "moves": [
        {"id":"ownpompawodna","p":1,"a":0,"u":0},
        {"id":"ownobrona","p":0,"a":0,"u":0},
        {"id":"ownuzdrawianie","p":0,"a":0,"u":0},
        {"id":"ownwodnypromien","p":0,"a":0,"u":0}
      ]
    }
  }
};
