// The games for two children on one screen. The game itself is in js/games/<id>.js and is loaded when it is chosen.
// arena: where it is played unless the players choose another one. best: rounds in a match (the winner needs more than half). act: what the action button does.
export const GAMES = [
  { id: 'dance', name: 'Moki Dance-Off', text: 'Hit the arrows on the beat while your Mok dances.', how: 'When an arrow reaches the bottom row, press the same arrow. The better your timing, the more points you get.', best: 1, songs: true, pad: 'arrows' },
  { id: 'sumo', name: 'Moki Sumo', text: 'Push the other Mok off the shrinking platform.', how: 'Run into the other Mok and push it over the edge. The action button makes you charge. The outer rings fall down one after the other.', best: 3, arena: 'alps', act: 'Charge' },
  { id: 'crumble', name: 'Crumbling Floor', text: 'Every tile you touch falls away. Do not fall!', how: 'Keep moving, because every tile you step on falls down. The action button makes you jump over holes. There is a second floor below, but nothing under that one.', best: 3, arena: 'island', act: 'Jump' },
  { id: 'splat', name: 'Splat Paint', text: 'Paint the floor by running over it. The most colour wins.', how: 'Your Mok paints wherever it walks. The action button makes a big splash that also washes the other Mok away. A paint can gives you a bigger brush.', best: 3, arena: 'stadium', act: 'Splash' },
];
export const LEVELS = ['Easy', 'Normal', 'Hard'];
