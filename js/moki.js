// The Moki. The Moki-Builder (tools/builder) rewrites this file, so keep it plain data without comments inside.
// Mokopedia: look (what it looks like), text (how it lives), fact (fun fact), drawn (day of the drawing, year-month-day), drawing (its picture, if there is one).
// el: the type, el2: a second type if it has one. by: whose Library box it is in (more than one for a shared creation). gift: free skill points on top of the 100.
// extra: one move borrowed from another type. glb: optional 3D model file that replaces the built-in body (see README).
// paint: colours that differ from the 3D model, by part (see js/parts.js).
// size: how big it is in battles and in the Mokopedia, 1 (or nothing) = as its 3D model was built. In the games for two all Moki are equally big.
// build: the suggested setup; p, a and u are upgrades of power, accuracy and uses.
export const MOKI = {
  "cindram": {
    "name": "Cindram",
    "by": ["claude"],
    "el": "ember",
    "title": "The Coalfleece Ram",
    "height": "1.4 m",
    "weight": "96 kg",
    "look": "A sturdy ram with curled horns and a coat of glowing coals. Its legs are black with soot, but it keeps its hooves white.",
    "text": "Its fleece never stops smouldering. Shepherds of the old ruins kept one at each gate, both as a guard and to warm their hands.",
    "fact": "On frosty mornings birds queue up to sit on its back.",
    "drawn": "2026-12-28",
    "gift": {"atk":8},
    "extra": "barkbreaker",
    "glb": null,
    "build": {
      "skills": {"hp":22,"atk":30,"def":18,"spd":20,"luk":10},
      "moves": [
        {"id":"coalrush","p":1,"a":0,"u":0},
        {"id":"kilnblast","p":0,"a":1,"u":0},
        {"id":"cinderspit","p":0,"a":0,"u":0},
        {"id":"warcry","p":0,"a":0,"u":1}
      ]
    }
  },
  "brazork": {
    "name": "Brazork",
    "by": ["claude"],
    "el": "ember",
    "title": "The Walking Brazier",
    "height": "1.7 m",
    "weight": "210 kg",
    "look": "A round stone bowl on two short legs, with heavy arms, orange teeth and a campfire on its head.",
    "text": "A temple fire bowl that got tired of waiting for visitors. If its flame turns blue, it is thinking.",
    "fact": "It is afraid of only one thing: a sneeze. One good sneeze and it has to look for matches.",
    "drawn": "2026-12-28",
    "gift": {"def":8},
    "extra": "undertow",
    "glb": null,
    "build": {
      "skills": {"hp":25,"atk":25,"def":30,"spd":10,"luk":10},
      "moves": [
        {"id":"kilnblast","p":1,"a":1,"u":0},
        {"id":"coalrush","p":1,"a":0,"u":0},
        {"id":"sparknip","p":0,"a":0,"u":0},
        {"id":"cinderspit","p":0,"a":0,"u":0}
      ]
    }
  },
  "tarnox": {
    "name": "Tarnox",
    "by": ["claude"],
    "el": "tide",
    "title": "The Pond Bearer",
    "height": "1.8 m",
    "weight": "340 kg",
    "look": "A huge blue-green beast with a wide snout, two small tusks and legs like tree trunks. Stones and reeds grow on its back.",
    "text": "Carries a whole pond on its back, reeds included. It walks slowly so that the frogs can sleep.",
    "fact": "Its pond has eleven frogs. Tarnox knows all of them by name.",
    "drawn": "2026-12-28",
    "gift": {"hp":8},
    "extra": "saproot",
    "glb": null,
    "build": {
      "skills": {"hp":35,"atk":20,"def":22,"spd":8,"luk":15},
      "moves": [
        {"id":"undertow","p":0,"a":0,"u":0},
        {"id":"geyserjaw","p":0,"a":0,"u":0},
        {"id":"mistmend","p":0,"a":0,"u":0},
        {"id":"dripdart","p":1,"a":0,"u":0}
      ]
    }
  },
  "quillfin": {
    "name": "Quillfin",
    "by": ["claude"],
    "el": "tide",
    "title": "The Air Swimmer",
    "height": "2.1 m",
    "weight": "31 kg",
    "look": "A slim blue swimmer with a beak and big salmon-pink fins that open like fans. It has no legs and has never missed them.",
    "text": "It forgot long ago that the sea has a surface, and simply kept swimming upwards.",
    "fact": "It sleeps in the clouds. If it rains on a sunny day, Quillfin has just turned over in bed.",
    "drawn": "2026-12-28",
    "gift": {"spd":8},
    "extra": "cinderspit",
    "glb": null,
    "build": {
      "skills": {"hp":20,"atk":25,"def":12,"spd":28,"luk":15},
      "moves": [
        {"id":"geyserjaw","p":0,"a":1,"u":0},
        {"id":"brineburst","p":0,"a":0,"u":0},
        {"id":"undertow","p":0,"a":1,"u":0},
        {"id":"firstclaw","p":1,"a":0,"u":0}
      ]
    }
  },
  "mossgnarl": {
    "name": "Mossgnarl",
    "by": ["claude"],
    "el": "bloom",
    "title": "The Stump Giant",
    "height": "2.0 m",
    "weight": "280 kg",
    "look": "A broad walking tree stump with wooden fists, mossy shoulders and one green sprout on top of its head.",
    "text": "Counts its age in rings and loses count every winter. The mushrooms on its shoulders do the talking.",
    "fact": "It waters the sprout on its head every morning and hopes to have a hairstyle by spring.",
    "drawn": "2026-12-28",
    "gift": {"hp":8},
    "extra": "mistmend",
    "glb": null,
    "build": {
      "skills": {"hp":30,"atk":28,"def":24,"spd":8,"luk":10},
      "moves": [
        {"id":"barkbreaker","p":0,"a":1,"u":0},
        {"id":"saproot","p":0,"a":0,"u":0},
        {"id":"creeperlash","p":1,"a":0,"u":0},
        {"id":"stonestance","p":0,"a":0,"u":0}
      ]
    }
  },
  "petalynx": {
    "name": "Petalynx",
    "by": ["claude"],
    "el": "bloom",
    "title": "The Thistle Prowler",
    "height": "1.1 m",
    "weight": "38 kg",
    "look": "A light-footed green cat with leafy ears, a collar of pink petals and a long tail that ends in a bud.",
    "text": "You will smell flowers first. By the time you wonder why, it is already behind you.",
    "fact": "Bees follow it everywhere. That makes hide-and-seek very difficult.",
    "drawn": "2026-12-28",
    "gift": {"luk":8},
    "extra": "coalrush",
    "glb": null,
    "build": {
      "skills": {"hp":20,"atk":27,"def":11,"spd":27,"luk":15},
      "moves": [
        {"id":"creeperlash","p":1,"a":0,"u":0},
        {"id":"barkbreaker","p":0,"a":0,"u":0},
        {"id":"thornflick","p":1,"a":0,"u":0},
        {"id":"pollenhaze","p":0,"a":0,"u":1}
      ]
    }
  },
  "brawlorian": {
    "name": "Florian",
    "by": ["c3"],
    "el": "brawl",
    "title": "The Belly Boxer",
    "height": "1.2 m",
    "weight": "88 kg",
    "look": "A big round cat with a cream coat, violet patches and a striped tail. One of its ears is larger than the other.",
    "text": "Sits still, round as a boulder, until somebody pokes its belly. Nobody has ever poked it twice.",
    "fact": "It trains every day: ten minutes of boxing, then six hours of napping.",
    "drawn": "2026-12-28",
    "drawing": "img/drawings/brawlorian.webp",
    "gift": {"def":8},
    "extra": "cinderspit",
    "glb": null,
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
    "height": "1.6 m",
    "weight": "54 kg",
    "look": "A blue dragon with wings like yellow fans, a wide orange mouth and red spikes on its back. Its feet are brown and very fluffy.",
    "text": "Its big eyes notice everything around it. It lands only when its fluffy feet get cold.",
    "fact": "It can fold one wing and use it as a fan on hot days.",
    "drawn": "2026-12-28",
    "drawing": "img/drawings/goran.webp",
    "gift": {"spd":8},
    "extra": "undertow",
    "glb": null,
    "size": 1.4,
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
    "el": "plain",
    "title": "The Long-Nosed Oddball",
    "height": "1.9 m",
    "weight": "41 kg",
    "look": "A thin, cheerful creature with a very long nose, a tall red hat and a round belly in green and violet. Its shoes are red too.",
    "text": "It waves to everybody, even to trees. Its hat is so tall that it always knows first when it starts to rain.",
    "fact": "It once waved to a windmill for a whole day, because the windmill kept waving back.",
    "drawn": "2026-12-28",
    "drawing": "img/drawings/dziwak.webp",
    "gift": {"luk":8},
    "extra": "bellybump",
    "glb": null,
    "build": {
      "skills": {"hp":22,"atk":22,"def":14,"spd":20,"luk":22},
      "moves": [
        {"id":"heartkisses","p":1,"a":0,"u":0},
        {"id":"hatwhack","p":0,"a":0,"u":0},
        {"id":"nosepoke","p":1,"a":0,"u":0},
        {"id":"secondwind","p":0,"a":0,"u":0}
      ]
    }
  },
  "kogut": {
    "name": "Kogut",
    "by": ["c1"],
    "el": "sky",
    "el2": "brawl",
    "title": "The Flexing Alarm Clock",
    "height": "1.5 m",
    "weight": "62 kg",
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
    "height": "1.3 m",
    "weight": "74 kg",
    "look": "A brown swirl with a big smile, striped arms and legs, and a plunger that it holds up like a sword.",
    "text": "It proudly guards every bathroom in the land. Its plunger has never lost a fight.",
    "fact": "It washes its hands more often than any other Mok, and always sings while doing it.",
    "drawn": "2026-12-28",
    "drawing": "img/drawings/mokakka.webp",
    "gift": {"def":8},
    "extra": "bellybump",
    "glb": null,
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
    "height": "1.7 m",
    "weight": "10 kg",
    "look": "A white and red flag with big blue eyes, thick eyebrows and thin blue arms and legs.",
    "text": "It flutters proudly even when there is no wind. The smell of fresh pierogi makes it twice as brave.",
    "fact": "On wash day it hangs on the line by itself and enjoys the view.",
    "drawn": "2026-12-28",
    "drawing": "img/drawings/polmoki.webp",
    "gift": {"spd":8},
    "extra": "haymaker",
    "glb": null,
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
    "height": "0.9 m",
    "weight": "31 kg",
    "look": "A big brown cat with a small head, a belly like an egg and a tail as thick as a sausage. One ear stands up, the other points sideways.",
    "text": "It is the only cat in the world that loves baths. Wherever it sits down for a while, a waterfall soon appears.",
    "fact": "It can sit perfectly still for three hours. After that it changes its ear.",
    "drawn": "2026-12-28",
    "drawing": "img/drawings/pucik.webp",
    "gift": {"hp":8},
    "extra": "tailsweep",
    "glb": null,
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
    "height": "0.2 m",
    "weight": "0.3 kg",
    "look": "A pink mouse with a pointed nose, round ears and thin green edges. Its curly green tail never stops waving.",
    "text": "It can shrink until it fits inside a snail shell. The snail was not asked first.",
    "fact": "When it is tiny, it uses a clover leaf as an umbrella.",
    "drawn": "2026-12-28",
    "drawing": "img/drawings/mip.webp",
    "gift": {"spd":8},
    "extra": "nosepoke",
    "glb": null,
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
    "height": "1.1 m",
    "weight": "6 kg",
    "look": "A blue head like an egg, a yellow body with five wavy stripes, and two big wings, half pink and half green like puzzle pieces.",
    "text": "Half bee, half butterfly, and as warm as a candle. It wins every game of hide-and-seek, because nobody sees it.",
    "fact": "It once hid so well that it had to look for itself.",
    "drawn": "2026-12-28",
    "drawing": "img/drawings/koko.webp",
    "gift": {"luk":8},
    "extra": "pollenhaze",
    "glb": null,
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
    "height": "1.8 m",
    "weight": "310 kg",
    "look": "A brown horse with a plum mane, a very long tail and a colourful hill on its back: green, blue and violet.",
    "text": "It runs so fast that its own shadow arrives later. The hill on its back has never lost its violet ball.",
    "fact": "It won a race against the wind. The wind wants a rematch.",
    "drawn": "2026-12-29",
    "drawing": "img/drawings/kelan.webp",
    "gift": {"spd":8},
    "extra": "featherdart",
    "glb": null,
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
    "height": "2.1 m",
    "weight": "420 kg",
    "look": "A horse with two crowned heads, wooden swords on both crowns and in the tower on its back. A blue eye on each shield sees everything.",
    "text": "One head plans the battle, the other one tells jokes. Together they know the way to every castle.",
    "fact": "Both heads want to eat first, so it always has two breakfasts.",
    "drawn": "2026-12-29",
    "drawing": "img/drawings/deneliks.webp",
    "gift": {"atk":8},
    "extra": "ironshell",
    "glb": null,
    "size": 1.4,
    "build": {
      "skills": {"hp":26,"atk":28,"def":22,"spd":14,"luk":10},
      "moves": [
        {"id":"swordattack","p":0,"a":0,"u":0},
        {"id":"ownniewidzialnycios","p":0,"a":0,"u":0},
        {"id":"ownobrona","p":2,"a":0,"u":0},
        {"id":"ownssacycios","p":0,"a":0,"u":0}
      ]
    }
  },
  "karan": {
    "name": "Karan",
    "by": ["c2"],
    "el": "rock",
    "el2": "plain",
    "title": "The Living Tower",
    "height": "6.5 m",
    "weight": "2400 kg",
    "look": "A tall, slightly crooked tower of grey bricks, light at the top and almost black at the bottom. It has big eyes and two very short arms.",
    "text": "It once stood guard at a castle, until it got bored and went for a walk. Birds love to sit on its head.",
    "fact": "It counts its bricks every evening. Sometimes there is one more than yesterday.",
    "drawn": "2026-12-29",
    "drawing": "img/drawings/karan.webp",
    "gift": {"def":8},
    "extra": "hammerswing",
    "glb": null,
    "size": 1.4,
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
    "height": "0.8 m",
    "weight": "24 kg",
    "look": "A soft lump of raw dough with big eyes, dusted with flour. You can still see where it was kneaded.",
    "text": "It rolls everywhere, because walking takes too long. One day it will be folded and baked, and become a Kotem.",
    "fact": "When it sleeps in a warm place, it is twice as big in the morning.",
    "drawn": "2026-12-29",
    "drawing": "img/drawings/komet.webp",
    "gift": {"hp":8},
    "extra": "bellybump",
    "glb": null,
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
    "height": "1.2 m",
    "weight": "38 kg",
    "look": "A golden pieróg with a big smile, yellow teeth and seventeen crunchy tips around its edge.",
    "text": "It used to be a Komet, until somebody forgot it in the oven. It never tells anyone what its filling is.",
    "fact": "Its tips grow back in three seconds. The middle one is always the crunchiest.",
    "drawn": "2026-12-29",
    "drawing": "img/drawings/kotem.webp",
    "gift": {"luk":8},
    "extra": "polskiesmaki",
    "glb": null,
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
    "height": "1.1 m",
    "weight": "46 kg",
    "look": "A big lime green steamed bun with blue wire ears, whiskers and glasses. It has green and brown patches, and red jam all over its face.",
    "text": "It knows what you are thinking, above all when you are thinking of jam. One eye watches you, the other one watches the clock.",
    "fact": "When it is Pampuch Time, everyone around it moves in slow motion. Nobody knows why.",
    "drawn": "2026-12-29",
    "drawing": "img/drawings/pampuch.webp",
    "gift": {"def":8},
    "extra": "polskiesmaki",
    "glb": null,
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
    "height": "1.0 m",
    "weight": "29 kg",
    "look": "A long red earthworm with a pink cat face, black eyes and lipstick. It walks on eleven yellow legs and has a black tuft on its tail.",
    "text": "It loves rain, because rain makes mud, and mud makes everybody else slip. It never slips itself: it has legs to spare.",
    "fact": "Putting on eleven boots takes it all morning.",
    "drawn": "2026-12-29",
    "drawing": "img/drawings/dzdzownica.webp",
    "gift": {"luk":8},
    "extra": "tailsweep",
    "glb": null,
    "build": {
      "skills": {"hp":26,"atk":24,"def":18,"spd":18,"luk":14},
      "moves": [
        {"id":"slipperymud","p":0,"a":0,"u":0},
        {"id":"glitterflick","p":0,"a":0,"u":0},
        {"id":"magicdust","p":0,"a":0,"u":0},
        {"id":"wandwhack","p":0,"a":0,"u":0}
      ]
    }
  }
};
