// The Moki. The Moki-Builder (tools/builder) rewrites this file, so keep it plain data without comments inside.
// el: the type, el2: a second type if it has one. by: whose Library box it is in (more than one for a shared creation). gift: free skill points on top of the 100.
// extra: one move borrowed from another type. glb: optional 3D model file that replaces the built-in body (see README).
// build: the suggested setup; p, a and u are upgrades of power, accuracy and uses.
export const MOKI = {
  "cindram": {
    "name": "Cindram",
    "by": ["claude"],
    "el": "ember",
    "title": "The Coalfleece Ram",
    "height": "1.4 m",
    "weight": "96 kg",
    "text": "Its fleece never stops smouldering. Shepherds of the old ruins kept one at each gate, both as a guard and to warm their hands.",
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
    "text": "A temple fire bowl that got tired of waiting for visitors. If its flame turns blue, it is thinking.",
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
    "text": "Carries a whole pond on its back, reeds included. It walks slowly so that the frogs can sleep.",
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
    "text": "It forgot long ago that the sea has a surface, and simply kept swimming upwards.",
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
    "text": "Counts its age in rings and loses count every winter. The mushrooms on its shoulders do the talking.",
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
    "text": "You will smell flowers first. By the time you wonder why, it is already behind you.",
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
    "text": "Sits still, round as a boulder, until somebody pokes its belly. Nobody has ever poked it twice.",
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
    "text": "Its big eyes notice everything around it. It lands only when its fluffy feet get cold.",
    "gift": {"spd":8},
    "extra": "undertow",
    "glb": null,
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
    "text": "It waves to everybody, even to trees. Its hat is so tall that it always knows first when it starts to rain.",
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
    "text": "It lifts weights before sunrise and then wakes the whole village. Nobody has ever dared to press snooze.",
    "gift": {"atk":8},
    "extra": "stokeheart",
    "glb": null,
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
    "text": "It proudly guards every bathroom in the land. Its plunger has never lost a fight.",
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
    "el": "sky",
    "title": "The Living Flag",
    "height": "1.7 m",
    "weight": "12 kg",
    "text": "It flutters proudly even when there is no wind. The smell of fresh pierogi makes it twice as brave.",
    "gift": {"spd":8},
    "extra": "haymaker",
    "glb": null,
    "build": {
      "skills": {"hp":22,"atk":24,"def":18,"spd":24,"luk":12},
      "moves": [
        {"id":"polskiesmaki","p":1,"a":0,"u":0},
        {"id":"recklessdive","p":0,"a":0,"u":0},
        {"id":"protection","p":0,"a":0,"u":0},
        {"id":"firstclaw","p":0,"a":0,"u":0}
      ]
    }
  }
};
