// Number Labyrinth: walk through a hedge maze to a friend. Gates block the way, and each one opens when its sum is solved.
import { V, rnd, THREE, toward, solid, clamp } from './world.js';
import { Meadow, makeSign } from './meadow.js';
import { write, same, int } from './sums.js';
import { MOKI } from '../data.js';
import { sfx } from '../audio.js';
import { t } from '../i18n.js';

const C = 2.7, W = 7, H = 5, GATES = 6, THICK = 0.34, X = x => (x - (W - 1) / 2) * C, Z = z => (z - (H - 1) / 2) * C;
const id = (x, z) => z * W + x, edge = (a, b) => (a < b ? `${a}-${b}` : `${b}-${a}`), around = c => { const x = c % W, z = (c - x) / W; return [[x + 1, z], [x - 1, z], [x, z + 1], [x, z - 1]].filter(([p, q]) => p >= 0 && q >= 0 && p < W && q < H).map(([p, q]) => id(p, q)); };
/** The way from one cell to all others: { from: cell before it, far: steps }. */
function flood(open, start) { const from = { [start]: null }, far = { [start]: 0 }, todo = [start]; for (const c of todo) for (const n of around(c)) if (!(n in far) && open.has(edge(c, n))) { far[n] = far[c] + 1; from[n] = c; todo.push(n); } return { from, far }; }
const wayTo = (open, a, b) => { const { from } = flood(open, a), out = []; for (let c = b; c !== null && c !== undefined; c = from[c]) out.unshift(c); return out; };
/** A maze in which every cell can be reached in exactly one way. */
export function makeMaze() {
  for (;;) {
    const open = new Set(), start = id(0, H - 1), seen = new Set([start]), stack = [start];
    while (stack.length) { const c = stack.at(-1), next = around(c).filter(n => !seen.has(n)); if (!next.length) { stack.pop(); continue; } const n = next[int(0, next.length - 1)]; open.add(edge(c, n)); seen.add(n); stack.push(n); }
    const { far } = flood(open, start), goal = Number(Object.keys(far).reduce((a, b) => (far[b] > far[a] ? b : a))), way = wayTo(open, start, goal); if (way.length < 15 || way.length > 26) continue;
    const gates = Array.from({ length: GATES }, (_, k) => Math.round(1 + (k + 1) * (way.length - 3) / GATES)).map(i => [way[i - 1], way[i]]);
    const ends = [...Array(W * H).keys()].filter(c => c !== start && c !== goal && around(c).filter(n => open.has(edge(c, n))).length === 1).slice(0, 5); return { open, start, goal, way, gates, ends };
  }
}
export default class Maze extends Meadow {
  constructor(stage, o) {
    const trees = []; for (let k = 0; k < 40; k++) { const g = k / 40 * Math.PI * 2; trees.push([Math.sin(g) * (15 + k * 7 % 9), Math.cos(g) * -(12 + k * 5 % 8), 0.9 + (k % 4) * 0.12]); }
    super(stage, o, { trees: trees.filter(([, z]) => z < 7), wide: 60 }); this.mouse();
  }
  setup() {
    this.clean(); const m = this.maze = makeMaze(), me = this.a[0], pal = this.a[1], list = this.sums(this.o.levels[0], GATES); this.walls = []; this.berries = 0; this.route = null; this.skip = null; this.vy = 0;
    const floor = solid(new THREE.BoxGeometry(W * C, 0.1, H * C), '#ecd6a2'); floor.position.y = -0.01; floor.castShadow = false; this.stand.add(floor);
    const wall = (x0, z0, x1, z1) => this.walls.push({ x0, z0, x1, z1 }), between = (a, b) => { const [ax, bx] = [a, b].map(c => X(c % W)), [az, bz] = [a, b].map(c => Z(Math.floor(c / W))), x = (ax + bx) / 2, z = (az + bz) / 2, side = ax !== bx; return { x, z, side, x0: x - (side ? 0 : C / 2), x1: x + (side ? 0 : C / 2), z0: z - (side ? C / 2 : 0), z1: z + (side ? C / 2 : 0) }; };
    for (let c = 0; c < W * H; c++) for (const n of around(c)) if (n > c && !m.open.has(edge(c, n))) { const b = between(c, n); wall(b.x0, b.z0, b.x1, b.z1); }
    const w = W * C / 2, h = H * C / 2; for (let x = 0; x < W; x++) for (const z of [-h, h]) wall(-w + x * C, z, -w + (x + 1) * C, z); for (let z = 0; z < H; z++) for (const x of [-w, w]) wall(x, -h + z * C, x, -h + (z + 1) * C);
    const N = 5, bush = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.46, 1), new THREE.MeshStandardMaterial({ roughness: 0.95, flatShading: true }), this.walls.length * N), mat = new THREE.Matrix4(), q = new THREE.Quaternion(), col = new THREE.Color();
    this.walls.forEach((s, i) => { for (let k = 0; k < N; k++) { const u = k / (N - 1), r = rnd(0.9, 1.12); mat.compose(V(s.x0 + (s.x1 - s.x0) * u, 0.42, s.z0 + (s.z1 - s.z0) * u), q.setFromAxisAngle(V(0, 1, 0), rnd(6)), V(r, r * 1.35, r)); bush.setMatrixAt(i * N + k, mat); bush.setColorAt(i * N + k, col.set(['#3f8f45', '#4a9d49', '#37833f', '#57a84e'][int(0, 3)])); } }); bush.castShadow = bush.receiveShadow = true; bush.frustumCulled = false; this.stand.add(bush);
    this.gates = m.gates.map(([a, b], k) => {
      const g = new THREE.Group(), p = between(a, b), door = new THREE.Group(); g.position.set(p.x, 0, p.z); if (p.side) g.rotation.y = Math.PI / 2;
      for (const x of [-1.12, 1.12]) { const post = solid(new THREE.CylinderGeometry(0.17, 0.2, 1.7, 8), '#8a5a34'), top = solid(new THREE.SphereGeometry(0.24, 12, 8), '#f3b04b'); post.position.set(x, 0.85, 0); top.position.set(x, 1.8, 0); g.add(post, top); }
      for (let n = 0; n < 5; n++) { const plank = solid(new THREE.BoxGeometry(0.38, 1.25 + (n % 2) * 0.12, 0.14), n % 2 ? '#c98848' : '#b87738'); plank.position.set((n - 2) * 0.41, 0.65, 0); door.add(plank); } const bar = solid(new THREE.BoxGeometry(2, 0.16, 0.2), '#7c4f2c'); bar.position.y = 0.75; door.add(bar);
      const sign = makeSign().say(write(list[k])); sign.position.set(p.x, 2.35, p.z); g.add(door); this.stand.add(g, sign); return { ...p, door, sign, sum: list[k], open: 0 };
    });
    this.fruit = m.ends.map(c => { const f = new THREE.Group(), ball = solid(new THREE.SphereGeometry(0.3, 16, 12), '#e0352f'), leaf = solid(new THREE.ConeGeometry(0.2, 0.2, 5), '#3f9a4d'); leaf.position.y = 0.3; f.add(ball, leaf); f.position.set(X(c % W), 0.55, Z(Math.floor(c / W))); this.stand.add(f); return f; });
    const at = c => [X(c % W), 0.05, Z(Math.floor(c / W))]; me.place(...at(m.start), Math.PI); pal.place(...at(m.goal), 0); me.r = 0.5; this.o.hud.points(0, `0/${GATES}`); this.aim.set(me.pos.x, 0, me.pos.z);
  }
  found() { return `${t('You found {0}!', MOKI[this.a[1].cid].name)}${this.fruit.length ? ' ' + t('Berries: {0} of {1}', this.berries, this.fruit.length) : ''}`; }
  cell() { const p = this.a[0].pos; return id(clamp(Math.round(p.x / C + (W - 1) / 2), 0, W - 1), clamp(Math.round(p.z / C + (H - 1) / 2), 0, H - 1)); }
  go(to) { const w = wayTo(this.maze.open, this.cell(), to); this.route = w.length > 1 ? w.slice(1) : w; this.skip = null; }
  mouse() {
    const ray = new THREE.Raycaster(), at = V(), ground = new THREE.Plane(V(0, 1, 0), 0);
    this.o.box.addEventListener('pointerdown', e => { if (!this.live || this.paused || this.quiz.isOpen || e.button || e.target.closest('button, dialog, .zone, .quiz')) return; ray.setFromCamera(new THREE.Vector2(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2), this.cam); if (!ray.ray.intersectPlane(ground, at)) return; const x = Math.round(at.x / C + (W - 1) / 2), z = Math.round(at.z / C + (H - 1) / 2); if (x < 0 || z < 0 || x >= W || z >= H) return; sfx.tap(); this.fx.ring(V(X(x), 0.1, Z(z)), '#ffffff', { r: 1 }); this.go(id(x, z)); });
  }
  ask(g) {
    const a = this.a[0]; a.vel.set(0, 0, 0); a.moving = 0;
    this.quiz.open(g.sum, {
      wrong: n => { this.mistake(g.sum); if (n > 1) return; const later = this.gates.filter(q => !q.open && q !== g).slice(1).find(q => !this.missed.includes(`${write(q.sum)} = ${q.sum.is}`)); if (later && !this.gates.some(q => q !== g && same(q.sum, g.sum))) { later.sum = g.sum; later.sign.say(write(g.sum)); } }, // it comes back at a later gate
      right: () => { g.open = 0.01; g.sign.say(`${write(g.sum)} = ${g.sum.is}`, '#bfe8a8'); this.solved++; this.o.hud.points(0, `${this.solved}/${GATES}`); this.cheer(a.pos, t('Open!')); sfx.whoosh(); },
      later: () => { this.skip = g; this.route = null; },
    });
  }
  step(dt) {
    const a = this.a[0]; let inp = this.input(0, dt); this.quiz.tick(dt); if (!this.live) return;
    if (this.quiz.isOpen) { a.moving = 0; a.vel.set(0, 0, 0); return; }
    if (inp.x || inp.y) this.route = null; else if (this.route?.length) { const c = this.route[0], w = toward(a, X(c % W), Z(Math.floor(c / W)), 0.22); if (!w.x && !w.y) this.route.shift(); inp = { ...inp, ...w }; }
    a.walk(inp, dt, 4.7, 14); if (inp.hit && a.pos.y <= 0.051) { this.vy = 5.4; sfx.whoosh(); } this.vy -= 15 * dt; a.pos.y = Math.max(0.05, a.pos.y + this.vy * dt); if (a.pos.y <= 0.05) this.vy = 0;
    const near = s => { const dx = s.x1 - s.x0, dz = s.z1 - s.z0, u = clamp(((a.pos.x - s.x0) * dx + (a.pos.z - s.z0) * dz) / (dx * dx + dz * dz), 0, 1), x = a.pos.x - s.x0 - dx * u, z = a.pos.z - s.z0 - dz * u; return [x, z, Math.hypot(x, z) || 0.001]; };
    for (const s of [...this.walls, ...this.gates.filter(g => !g.open)]) { const [x, z, d] = near(s), over = a.r + THICK - d; if (over > 0) { a.pos.x += x / d * over; a.pos.z += z / d * over; } }
    for (const g of this.gates) { if (g.open) continue; const d = near(g)[2]; if (this.skip === g) { if (d > 1.5) this.skip = null; } else if (d < a.r + THICK + 0.14) return this.ask(g); }
    for (const f of this.fruit) if (f.visible && Math.hypot(f.position.x - a.pos.x, f.position.z - a.pos.z) < 0.85) { f.visible = false; this.berries++; sfx.up(); this.fx.burst(f.position.clone(), 'bloom', { n: 16, speed: 3 }); }
    const p = this.a[1]; if (Math.hypot(p.pos.x - a.pos.x, p.pos.z - a.pos.z) < 1.35) { a.moving = 0; p.rig.play('win'); sfx.cry(p.cid); this.finish(0); }
  }
  update(dt) {
    if (!this.gates) return; for (const g of this.gates) if (g.open && g.open < 1) { g.open = Math.min(1, g.open + dt * 1.6); g.door.position.y = -1.6 * g.open; if (g.open === 1) g.door.visible = false; }
    for (const g of this.gates) if (g.open === 1 && g.sign.visible && (g.seen = (g.seen || 0) + dt) > 1.5) g.sign.visible = false;
    this.fruit.forEach((f, i) => { f.rotation.y = this.t * 1.5; f.position.y = 0.6 + Math.sin(this.t * 2.4 + i) * 0.1; });
  }
  /** Wide screens show the whole labyrinth; on tall ones the picture follows the Mok. */
  views(w, h) {
    const p = this.a[0].pos, tall = w / h < 1.2, k = 0.08; this.radius = tall ? 6 : 8.6; const x = tall ? clamp(p.x, -5.5, 5.5) : 0, z = tall ? clamp(p.z, -3.5, 3.5) : 0.1; this.aim.x += (x - this.aim.x) * k; this.aim.z += (z - this.aim.z) * k; this.eye.set(this.aim.x, 14, this.aim.z + 6.5); return super.views(w, h);
  }
  think() { if (!this.quiz.isOpen && !this.route?.length) this.go(this.maze.goal); return {}; } // for the tests
}
