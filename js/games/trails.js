// Light Trails: both Moki leave a glowing wall behind them. Whoever runs into a wall loses the round.
import { World, V, rnd, THREE, solid, COLORS } from './world.js';
import { sfx } from '../audio.js';

const NX = 42, NZ = 27, C = 0.34, DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]], Y = 0.32; // cells and their size
export default class Trails extends World {
  constructor(stage, o) {
    super(stage, o); this.eye.set(0, 14, 7.5); this.aim.set(0, 0, 0.3); this.radius = 7.6; const s = this.scene, w = NX * C, d = NZ * C;
    const floor = solid(new THREE.BoxGeometry(w, 0.3, d), '#18213a', { roughness: 0.5 }); floor.position.y = Y - 0.15; s.add(floor);
    const pts = []; for (let x = 0; x <= NX; x += 3) pts.push(V(x * C - w / 2, Y + 0.01, -d / 2), V(x * C - w / 2, Y + 0.01, d / 2)); for (let z = 0; z <= NZ; z += 3) pts.push(V(-w / 2, Y + 0.01, z * C - d / 2), V(w / 2, Y + 0.01, z * C - d / 2)); s.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: '#3a5088' })));
    for (const [x, z, a, b] of [[0, d / 2 + 0.1, w + 0.4, 0.2], [0, -d / 2 - 0.1, w + 0.4, 0.2], [w / 2 + 0.1, 0, 0.2, d], [-w / 2 - 0.1, 0, 0.2, d]]) { const m = solid(new THREE.BoxGeometry(a, 0.6, b), '#ffd76a', { emissive: '#ffb02e', emissiveIntensity: 0.6 }); m.position.set(x, Y + 0.15, z); s.add(m); }
    this.walls = [0, 1].map(i => { const m = new THREE.InstancedMesh(new THREE.BoxGeometry(C, 0.5, C), new THREE.MeshStandardMaterial({ color: COLORS[i], emissive: COLORS[i], emissiveIntensity: 0.55 }), NX * NZ); m.frustumCulled = false; s.add(m); return m; }); this.m4 = new THREE.Matrix4();
  }
  at(x, z) { return V((x + 0.5) * C - NX * C / 2, Y, (z + 0.5) * C - NZ * C / 2); }
  setup() {
    this.grid = new Int8Array(NX * NZ).fill(-1); this.speed = 8.5; this.walls.forEach(m => { m.count = 0; });
    this.a.forEach((a, i) => { Object.assign(a, { x: i ? NX - 7 : 6, z: NZ >> 1, dir: i ? 2 : 0, want: i ? 2 : 0, part: 0, air: 0, rest: 0, plan: 0 }); const p = this.at(a.x, a.z); a.place(p.x, Y, p.z, i ? -Math.PI / 2 : Math.PI / 2); a.from = p.clone(); a.to = p.clone(); a.rig.root.scale.setScalar(a.scale * 0.8); });
  }
  free(x, z) { return x >= 0 && z >= 0 && x < NX && z < NZ && this.grid[z * NX + x] < 0; }
  step(dt) {
    this.speed = Math.min(15, this.speed + dt * 0.16); const dead = [];
    this.a.forEach((a, i) => {
      const inp = this.input(i, dt); a.rest -= dt; if (Math.hypot(inp.x, inp.y) > 0.4) { const d = Math.abs(inp.x) > Math.abs(inp.y) ? (inp.x > 0 ? 0 : 2) : inp.y > 0 ? 3 : 1; if (d !== (a.dir + 2) % 4) a.want = d; }
      if (inp.hit && a.rest <= 0) { a.rest = 4; a.air = 4; sfx.whoosh(); this.fx.ring(a.pos, COLORS[i], { r: 1.4, y: Y }); }
      a.part += this.speed * dt; while (a.part >= 1 && !dead.includes(i)) {
        a.part--; if (a.air <= 0 && this.free(a.x, a.z)) { this.grid[a.z * NX + a.x] = i; const m = this.walls[i], p = this.at(a.x, a.z); this.m4.makeTranslation(p.x, Y + 0.25, p.z); m.setMatrixAt(m.count++, this.m4); m.instanceMatrix.needsUpdate = true; }
        a.dir = a.want; const [dx, dz] = DIRS[a.dir], x = a.x + dx, z = a.z + dz, out = x < 0 || z < 0 || x >= NX || z >= NZ; a.air--; if (out || (a.air <= 0 && !this.free(x, z))) { dead.push(i); break; } a.from.copy(this.at(a.x, a.z)); a.x = x; a.z = z; a.to.copy(this.at(x, z)); a.face = Math.atan2(dx, dz);
      }
      a.pos.lerpVectors(a.from, a.to, Math.min(1, a.part)); const u = a.air > 0 ? (4 - a.air + a.part) / 4 : 0; a.pos.y = Y + Math.sin(Math.min(1, u) * Math.PI) * 1.5; a.moving = a.air > 0 ? 0 : 1; a.rig.pose.lift = a.air > 0 ? 1 : 0; a.ring.material.opacity = a.rest <= 0 ? 0.95 : 0.25;
    });
    const [a, b] = this.a; if (!dead.length && a.x === b.x && a.z === b.z && a.air <= 0 && b.air <= 0) dead.push(0, 1);
    if (dead.length) { dead.forEach(i => { const p = this.a[i]; this.fx.burst(p.pos.clone().setY(1), i ? 'ember' : 'tide', { n: 50, speed: 6 }); p.rig.play('faint'); sfx.cry(p.cid, 0.8); }); sfx.thud(1.6); this.kick(0.45); this.finish(dead.length > 1 ? -1 : 1 - dead[0]); }
  }
  room(x, z, max) { // how much free floor can be reached from here
    const seen = new Set(), q = [[x, z]]; while (q.length && seen.size < max) { const [a, b] = q.shift(), k = b * NX + a; if (!this.free(a, b) || seen.has(k)) continue; seen.add(k); for (const [c, d] of DIRS) q.push([a + c, b + d]); } return seen.size;
  }
  think(i, dt) {
    const a = this.a[i], [dx, dz] = DIRS[a.want], ahead = [1, 2, 3].findIndex(k => !this.free(a.x + dx * k, a.z + dz * k)); if ((a.plan -= dt) > 0 && ahead < 0) return {}; if (a.last === a.x * 100 + a.z) return {}; a.last = a.x * 100 + a.z; a.plan = rnd(0.35, 1.1);
    let best = -1, pick = a.dir; for (const d of [a.dir, (a.dir + 1) % 4, (a.dir + 3) % 4]) { const [x, z] = DIRS[d]; if (!this.free(a.x + x, a.z + z)) continue; let l = 0; while (l < 12 && this.free(a.x + x * (l + 1), a.z + z * (l + 1))) l++; const v = this.room(a.x + x, a.z + z, 160) + l * 3 + rnd(14); if (v > best) { best = v; pick = d; } }
    const [x, z] = DIRS[pick]; return { x, y: -z, hit: best < 60 && a.rest <= 0 };
  }
}
