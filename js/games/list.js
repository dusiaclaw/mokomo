// The games for two children on one screen. The game itself is in js/games/<id>.js and is loaded when it is chosen.
// arena: where it is played unless the players choose another one. best: rounds in a match (the winner needs more than half). act: what the action button does.
export const GAMES = [
  { id: 'dance', name: 'Moki Dance-Off', text: 'Hit the arrows on the beat while your Mok dances.', how: 'When an arrow reaches the bottom row, press the same arrow. The better your timing, the more points you get.', best: 1, songs: true, pad: 'arrows' },
];
export const LEVELS = ['Easy', 'Normal', 'Hard'];
