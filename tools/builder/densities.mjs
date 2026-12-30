// The density table: id of the material: [name, kilograms per cubic metre, source]. The sources are listed in materials.js; e = our own estimate.
export const MATERIALS = {
  animal: ['Animal', 1000, 'e'], // almost all water
  bird: ['Bird with feathers', 750, 3],
  plant: ['Plant', 800, 'e'],
  bone: ['Bones', 1900, 1],
  brick: ['Bricks', 1750, 1],
  steel: ['Steel', 7800, 1],
  ice: ['Ice', 917, 1],
  wood: ['Wood', 600, 1], // 300 to 900
  cardboard: ['Cardboard', 690, 1],
  cloth: ['Stuffed cloth', 200, 'e'],
  foil: ['Folded foil', 190, 4],
  bread: ['Bread', 290, 2],
  biscuit: ['Biscuit', 450, 2],
  bun: ['Fluffy bun or doughnut', 350, 'e'],
  dough: ['Raw dough', 1200, 'e'],
  dumpling: ['Filled dumpling', 1100, 'e'],
  poop: ['Poop', 1060, 'e'],
  mist: ['Mist of a ghost', 1.2, 'e'], // as heavy as air
  fire: ['Fire or lightning', 0.28, 'e'], // air at 1000 degrees
};
/** The weight in the way it is written: 0.05 kg, 3.4 kg, 72 kg. */
export const kilos = v => `${v >= 10 ? Math.round(v) : v >= 1 ? Math.round(v * 10) / 10 : Math.max(0.01, Math.round(v * 100) / 100)} kg`;
