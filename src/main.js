import * as THREE from 'three';
import * as E from './engine.js';
import { scene, cam, canvas, view, R, mobile } from './engine.js';
import { ITEMS, BY, CATS, CATN, model, DESIGNERS, BRANDS } from './catalog.js';
import { BUILD, BLIST, BCOLS, bmodel } from './buildings.js';
import { instance, setLit, mat, NAMED, env } from './kit.js';
import { FLOORS, PAINTS, PATTERNS, floorTexture, wallTexture, floorCanvas, wallCanvas, rng } from './textures.js';
import { sheet, portrait, SPECIES, NPCS, kindOf, BOWS, ACCS, ACC_NAMES, FRAMES, COLS, ROWS, LINES, paint } from './chars.js';
import * as G from './state.js';
import { initAudio, sfx, setSound, nextMood } from './audio.js';

const PI = Math.PI, H = PI / 2, CH = 3.2;
const $ = (q, r = document) => r.querySelector(q), $$ = (q, r = document) => [...r.querySelectorAll(q)];
const fmt = (n) => Math.round(n).toLocaleString('en-GB'), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
let S, now = 0, here = null; // here: null = town, otherwise the building being visited
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

// ============================ WORLD ============================
const town = new THREE.Group(), room = new THREE.Group(), wallG = [0, 1, 2, 3].map(() => new THREE.Group()), roomShell = new THREE.Group(); room.add(roomShell, ...wallG); scene.add(town, room);
let ground, rt = new Map(), rb = new Map(), lampsDirty = true, navDirty = true;
const items = () => (here ? here.items : S.items), dim = () => (here ? G.roomDim(here) : [G.half() * 2, G.half() * 2]);
const shadow = () => (R.shadowMap.needsUpdate = true);
function buildGround() {
  if (ground) { town.remove(ground); ground.traverse((o) => { o.geometry?.dispose(); if (o.material?.map) o.material.map.dispose(); }); }
  ground = new THREE.Group(); const h = G.half() + 1, s = new THREE.Shape(), r = 4; s.moveTo(-h + r, -h); s.lineTo(h - r, -h); s.quadraticCurveTo(h, -h, h, -h + r); s.lineTo(h, h - r); s.quadraticCurveTo(h, h, h - r, h); s.lineTo(-h + r, h); s.quadraticCurveTo(-h, h, -h, h - r); s.lineTo(-h, -h + r); s.quadraticCurveTo(-h, -h, -h + r, -h);
  const c = document.createElement('canvas'); c.width = c.height = 1024; const x = c.getContext('2d'); x.fillStyle = '#a5d0c8'; x.fillRect(0, 0, 1024, 1024); const q = rng(4); for (let i = 0; i < 150; i++) { const a = q() * 1024, b = q() * 1024, R0 = 50 + q() * 130, g = x.createRadialGradient(a, b, 0, a, b, R0), col = ['142,198,205', '196,222,190', '160,210,196', '236,204,190'][i % 4]; g.addColorStop(0, `rgba(${col},.5)`); g.addColorStop(1, `rgba(${col},0)`); x.fillStyle = g; x.fillRect(0, 0, 1024, 1024); } for (let i = 0; i < 9000; i++) { x.fillStyle = q() < 0.5 ? 'rgba(90,150,155,.14)' : 'rgba(255,252,235,.2)'; x.fillRect(q() * 1024, q() * 1024, 2, 2); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const top = new THREE.ShapeGeometry(s, 10), uv = top.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / (2 * h) + 0.5, uv.getY(i) / (2 * h) + 0.5);
  const m = new THREE.Mesh(top, new THREE.MeshStandardMaterial({ map: t, roughness: 1 })); m.rotation.x = -H; m.receiveShadow = true; m.renderOrder = -20; const side = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 1.6, bevelEnabled: false }), new THREE.MeshStandardMaterial({ color: '#d6e6d8', roughness: 1 })); side.rotation.x = H; side.position.y = -0.03; side.renderOrder = -21; ground.add(side, m); town.add(ground);
}
function buildRoom() {
  roomShell.clear(); wallG.forEach((g) => $wall(g)); const [w, d] = dim(), T = 0.14;
  const ft = floorTexture(here.floor), rep = FLOORS[here.floor][1], fg = new THREE.PlaneGeometry(w, d); { const u = fg.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * w / rep, u.getY(i) * d / rep); }
  const f = new THREE.Mesh(fg, new THREE.MeshStandardMaterial({ map: ft, roughness: /marble|terrazzo|check|zellige/.test(here.floor) ? 0.35 : 0.8 })); f.rotation.x = -H; f.receiveShadow = true; f.renderOrder = -20;
  const slab = new THREE.Mesh(new THREE.BoxGeometry(w + T * 2, 0.3, d + T * 2), mat('matte:#f6ecd4')); slab.position.y = -0.156; slab.renderOrder = -21; roomShell.add(f, slab);
  const wt = wallTexture(PAINTS[here.paint][2], here.pat), wm = new THREE.MeshStandardMaterial({ map: wt, roughness: 0.95 });
  wallG.forEach((g, i) => { const L = i % 2 ? d : w, n = [[0, -d / 2], [-w / 2, 0], [0, d / 2], [w / 2, 0]][i]; g.position.set(n[0], 0, n[1]); g.rotation.y = [0, H, PI, -H][i]; g.userData.L = L; const pg = new THREE.PlaneGeometry(L, CH), u = pg.attributes.uv; for (let k = 0; k < u.count; k++) u.setX(k, u.getX(k) * L / CH); const p = new THREE.Mesh(pg, wm); p.position.y = CH / 2; p.receiveShadow = true; p.userData.shell = 1; const back = new THREE.Mesh(new THREE.BoxGeometry(L + T * 2, CH + 0.06, T), mat('matte:#f8efd9')); back.position.set(0, CH / 2, -T / 2 - 0.002); back.userData.shell = 1; const sk = new THREE.Mesh(new THREE.BoxGeometry(L, 0.11, 0.022), mat('matte:#fbf6e8')); sk.position.set(0, 0.055, 0.011); sk.userData.shell = 1; sk.receiveShadow = true; g.add(back, p, sk); });
}
const $wall = (g) => { for (const c of [...g.children]) if (c.userData.shell) g.remove(c); };
function pose(it) {
  const o = rt.get(it), d = BY[it.i]; if (!o) return; const g = o.g;
  if (d.place === 'wall') { const W = wallG[it.w || 0]; if (g.parent !== W) W.add(g); g.position.set(it.u, it.y, 0.002); g.rotation.y = 0; return; }
  const par = here ? room : town; if (g.parent !== par) par.add(g); g.rotation.y = it.r || 0;
  if (d.place === 'ceil') { g.position.set(it.x, CH - it.dr, it.z); if (o.cord) { o.cord.scale.y = Math.max(it.dr, 0.001); o.cord.position.y = it.dr / 2; o.can.position.y = it.dr - 0.012; } }
  else g.position.set(it.x, (it.y || 0) + (d.place === 'rug' && !it.y ? (items().indexOf(it) % 24) * 0.0011 : 0), it.z);
}
function spawn(it) {
  const d = BY[it.i], p = model(d, it.v), g = instance(p, it.on !== false); g.userData.it = it; const o = { g, p };
  if (d.place === 'ceil') { o.cord = new THREE.Mesh(CORD, mat('matte:#efe6d2')); o.can = new THREE.Mesh(CAN, mat('matte:#fbf6e8')); g.add(o.cord, o.can); }
  rt.set(it, o); pose(it); return o;
}
const CORD = new THREE.CylinderGeometry(0.004, 0.004, 1, 6), CAN = new THREE.CylinderGeometry(0.05, 0.055, 0.024, 20);
const drop = (it) => { const o = rt.get(it); if (o) { o.g.removeFromParent(); rt.delete(it); } };
function spawnB(b) { rb.get(b)?.removeFromParent(); const g = instance(bmodel(b.t, b.v)); g.userData.b = b; g.position.set(b.x, 0, b.z); g.rotation.y = b.r; rb.set(b, g); town.add(g); }
function loadPlace() {
  for (const it of [...rt.keys()]) drop(it); town.visible = !here; room.visible = !!here;
  if (here) buildRoom(); else { for (const [b, g] of rb) if (!S.b.includes(b)) { g.removeFromParent(); rb.delete(b); } S.b.forEach((b) => rb.has(b) || spawnB(b)); }
  items().forEach(spawn); const [w, d] = dim(); E.setPuffs(w / 2 + (here ? 0.2 : 1), d / 2 + (here ? 0.2 : 1), !!here);
  const s = here ? Math.max(w, d) * 0.75 : G.half() * 1.45, c = E.sun.shadow.camera; c.left = c.bottom = -s; c.right = c.top = s; c.near = 1; c.far = here ? 40 : 160; c.updateProjectionMatrix(); lampsDirty = navDirty = true; shadow();
}
function lamps() {
  lampsDirty = false; const L = [], v = V3(0, 0, 0); scene.updateMatrixWorld();
  for (const [it, o] of rt) if (it.on !== false) for (const l of o.p.lights) { o.g.localToWorld(v.set(l.x, l.y, l.z)); const c = o.p.bb.getSize(V3(0, 0, 0)); L.push({ x: v.x, y: v.y, z: v.z, i: l.i, color: l.color, halo: clamp(Math.max(c.x, 0.3) * 1.5, 0.6, 1.8), far: here ? 7 : 8 }); }
  if (!here) for (const [b, g] of rb) { for (const l of bmodel(b.t, b.v).lights) { g.localToWorld(v.set(l.x, l.y, l.z)); L.push({ x: v.x, y: v.y, z: v.z, i: l.i, color: l.color, halo: 2.2, far: 10 }); } g.localToWorld(v.set(0, 1.4, BUILD[b.t].d / 2 + 0.2)); L.push({ x: v.x, y: v.y, z: v.z, i: 0.7, color: '#ffd9a0', halo: 1.7, far: 7 }); }
  lampL = L; E.setHalos(L); E.assignLamps(L, C.x, C.z);
}
let lampL = [];

// ============================ NAVIGATION ============================
let navT, navR; const pass = new Set(['arch', 'swing', 'parasol', 'lampstring', 'bunting', 'hotair']);
function mkNav(room, list) {
  const cs = room ? 0.25 : 0.5, [w, d] = room ? G.roomDim(room) : [G.half() * 2, G.half() * 2], nx = Math.round(w / cs), nz = Math.round(d / cs), n = { cs, nx, nz, x0: -w / 2, z0: -d / 2, b: new Uint8Array(nx * nz) };
  const block = (x, z, r, x0, x1, z0, z1, pad) => { const c = Math.cos(r), s = Math.sin(r), R0 = Math.hypot(Math.max(-x0, x1), Math.max(-z0, z1)) + pad; for (let j = Math.max(0, Math.floor((z - R0 - n.z0) / cs)); j <= Math.min(nz - 1, (z + R0 - n.z0) / cs); j++) for (let i = Math.max(0, Math.floor((x - R0 - n.x0) / cs)); i <= Math.min(nx - 1, (x + R0 - n.x0) / cs); i++) { const dx = n.x0 + (i + 0.5) * cs - x, dz = n.z0 + (j + 0.5) * cs - z, lx = dx * c - dz * s, lz = dx * s + dz * c; if (lx > x0 - pad && lx < x1 + pad && lz > z0 - pad && lz < z1 + pad) n.b[j * nx + i] = 1; } };
  for (const it of list) { const d0 = BY[it.i]; if (d0.place !== 'floor' || (it.y || 0) > 0.3 || pass.has(it.i)) continue; const b = model(d0, it.v).bb, tree = /tree|poplar/.test(it.i) ? 0.35 : 1; block(it.x, it.z, it.r || 0, b.min.x * tree, b.max.x * tree, b.min.z * tree, b.max.z * tree, room ? 0.05 : 0.1); }
  if (!room) for (const b of S.b) { const t = BUILD[b.t]; block(b.x, b.z, b.r, -t.w * 0.42, t.w * 0.42, -t.d * 0.42, t.d * 0.36, 0.1); }
  return n;
}
const cell = (n, x, z) => [clamp(Math.floor((x - n.x0) / n.cs), 0, n.nx - 1), clamp(Math.floor((z - n.z0) / n.cs), 0, n.nz - 1)];
const solid = (n, x, z) => { const [i, j] = cell(n, x, z); return n.b[j * n.nx + i]; };
function clear(n, a, b) { const L = Math.hypot(b.x - a.x, b.z - a.z), k = Math.ceil(L / (n.cs * 0.5)); for (let i = 1; i < k; i++) if (solid(n, lerp(a.x, b.x, i / k), lerp(a.z, b.z, i / k))) return false; return true; }
function findPath(n, ax, az, bx, bz) { // BFS outward from the goal, then string-pull. Falls back to floating straight there.
  const A = { x: ax, z: az }, B = { x: bx, z: bz }; if (clear(n, A, B)) return [B]; const { nx, nz } = n, [si, sj] = cell(n, ax, az), [gi, gj] = cell(n, bx, bz), s = sj * nx + si, g = gj * nx + gi, prev = new Int32Array(nx * nz).fill(-1), q = new Int32Array(nx * nz); let h = 0, t = 0; q[t++] = g; prev[g] = g;
  while (h < t) { const c = q[h++]; if (c === s) break; const i = c % nx, j = (c / nx) | 0; for (let k = 0; k < 8; k++) { const di = [1, -1, 0, 0, 1, 1, -1, -1][k], dj = [0, 0, 1, -1, 1, -1, 1, -1][k], a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= nx || b >= nz) continue; const e = b * nx + a; if (prev[e] >= 0 || (n.b[e] && e !== s && !(n.b[c] && Math.hypot(a - gi, b - gj) * n.cs < 2.5))) continue; if (k > 3 && (n.b[j * nx + a] || n.b[b * nx + i]) && !n.b[c]) continue; prev[e] = c; q[t++] = e; } }
  if (prev[s] < 0) return [B]; const P = []; let c = s; while (c !== g) { c = prev[c]; P.push({ x: n.x0 + (c % nx + 0.5) * n.cs, z: n.z0 + (((c / nx) | 0) + 0.5) * n.cs }); } P.push(B);
  const out = []; let cur = A, i = 0; while (i < P.length) { let j = i; for (let k = Math.min(P.length - 1, i + 24); k > i; k--) if (clear(n, cur, P[k])) { j = k; break; } out.push(P[j]); cur = P[j]; i = j + 1; } return out;
}
const nav = () => { if (navDirty) { navDirty = false; navT = mkNav(null, S.items); navR = here ? mkNav(here, here.items) : null; } return here ? navR : navT; };
const freeSpot = (n) => { for (let k = 0; k < 40; k++) { const x = n.x0 + (0.06 + Math.random() * 0.88) * n.nx * n.cs, z = n.z0 + (0.06 + Math.random() * 0.88) * n.nz * n.cs; if (!solid(n, x, z)) return { x, z }; } return { x: 0, z: 0 }; };
const doorOf = (b) => { const t = BUILD[b.t], o = { cafe: -1.5, loft: 1.5, bakery: -1.05, gallery: -1.95 }[b.t] || 0, k = t.d / 2 + 0.45; return { x: b.x + Math.cos(b.r) * o + Math.sin(b.r) * k, z: b.z - Math.sin(b.r) * o + Math.cos(b.r) * k }; };
const roomDoor = () => { const [, d] = dim(); return { x: 0, z: d / 2 - 0.5 }; };

// ============================ CLOUDLINGS ============================
const texC = new Map(), CELL = 1.95;
function charTex(l) { const k = l.sp + l.bow + l.acc; if (!texC.has(k)) { const t = new THREE.CanvasTexture(sheet(l, mobile ? 200 : 256)); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; texC.set(k, t); } return texC.get(k); }
const shT = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(70,95,110,.42)'); g.addColorStop(1, 'rgba(70,95,110,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
class Actor {
  constructor(look, me) { this.d = look; this.me = me; this.x = 0; this.z = 0; this.y = 0; this.loc = 0; this.path = []; this.state = 'idle'; this.t = Math.random() * 2; this.stay = 0; this.ph = Math.random() * 9; this.f = -1; this.face = 0; const g = new THREE.PlaneGeometry(CELL, CELL); g.translate(0, CELL * 0.436 + 0.05, 0); this.m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: charTex(look), transparent: true, depthWrite: false, fog: false })); this.m.renderOrder = 2; this.s = new THREE.Mesh(SH, SHM); this.s.renderOrder = 1; scene.add(this.m, this.s); this.frame(0); }
  look() { this.m.material.map = charTex(this.d); this.m.material.needsUpdate = true; }
  frame(i) { if (i === this.f) return; this.f = i; const u = this.m.geometry.attributes.uv, c = i % COLS, r = (i / COLS) | 0, x0 = c / COLS, x1 = (c + 1) / COLS, y1 = 1 - r / ROWS, y0 = 1 - (r + 1) / ROWS; u.setXY(0, x0, y1); u.setXY(1, x1, y1); u.setXY(2, x0, y0); u.setXY(3, x1, y0); u.needsUpdate = true; }
  go(x, z, cb) { const n = this.loc === 0 ? (nav(), navT) : nav(); this.unsit(); this.path = findPath(n, this.x, this.z, x, z); this.state = 'walk'; this.cb = cb; }
  unsit() { if (this.seat) { this.seat = null; this.y = 0; if (this.sx !== undefined) { this.x = this.sx; this.z = this.sz; } } }
  sit(it, k) { const o = rt.get(it); if (!o) return; const q = BY[it.i].seat[k], v = o.g.localToWorld(V3(q[0], q[1], q[2])); this.sx = this.x; this.sz = this.z; this.x = v.x; this.z = v.z; this.y = v.y - 0.13; this.seat = { it, k }; this.state = 'sit'; this.t = 7 + Math.random() * 12; }
  step(dt, speed) { let left = speed * dt; while (left > 0 && this.path.length) { const p = this.path[0], dx = p.x - this.x, dz = p.z - this.z, d = Math.hypot(dx, dz); if (d <= left) { this.x = p.x; this.z = p.z; left -= d; this.path.shift(); } else { this.x += dx / d * left; this.z += dz / d * left; this.dx = dx / d; this.dz = dz / d; left = 0; } } if (!this.path.length) { this.state = 'idle'; this.t = 1 + Math.random() * 3; const c = this.cb; this.cb = null; c?.(); } }
  visible() { return here ? this.loc === here.id : this.loc === 0; }
  render(t) {
    const v = this.visible(); this.m.visible = this.s.visible = v; if (!v) return; let f = 0;
    if (this.state === 'walk') { const toCam = this.dx * Math.sin(cam0.yaw) + this.dz * Math.cos(cam0.yaw); this.back = toCam < -0.25 ? 1 : toCam > 0 ? 0 : this.back; f = (this.back ? 6 : 2) + (Math.floor(t * 7 + this.ph) % 4); } else { const b = (t + this.ph) % 4.2 < 0.14; f = this.state === 'sit' ? 10 : this.wave > t ? 11 : b ? 1 : 0; this.back = 0; }
    this.frame(f); const bob = this.state === 'walk' ? 0 : Math.sin(t * 1.9 + this.ph) * 0.012; this.m.position.set(this.x, this.y + bob, this.z); this.m.rotation.y = cam0.yaw; const k = Math.min(1.5, 1 / Math.cos(cam0.pitch)); const z = NPCS[this.d.sp]?.size || 1; this.m.scale.set(z, z * k * (1 + bob * 0.8), 1); this.s.position.set(this.x, Math.max(0.028, this.y > 0 ? 0.03 : 0.028), this.z); const g = 1.06 - env.night * 0.1; this.m.material.color.setRGB(g, g, g * (1 + env.night * 0.02));
  }
  dispose() { this.m.removeFromParent(); this.s.removeFromParent(); this.m.geometry.dispose(); }
}
const SH = new THREE.PlaneGeometry(1, 0.8); SH.rotateX(-H); const SHM = new THREE.MeshBasicMaterial({ map: shT, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
let me, folk = [];
function freeSeat(p = 0.6) { if (Math.random() > p) return null; const L = []; for (const it of rt.keys()) { const s = BY[it.i].seat; if (s) s.forEach((_, k) => { if (![me, ...folk].some((a) => a.seat?.it === it && a.seat.k === k)) L.push([it, k]); }); } return L.length ? L[Math.floor(Math.random() * L.length)] : null; }
const byId = (id) => S.b.find((b) => b.id === id);
function think(a) {
  if (a.loc === 0) {
    if (a.state === 'sit') { a.unsit(); a.state = 'idle'; } const r = Math.random();
    if (r < 0.68 && S.b.length) { let w = S.b.reduce((s, b) => s + G.weight(b), 0) * Math.random(), b = S.b[0]; for (const q of S.b) { w -= G.weight(q); if (w <= 0) { b = q; break; } } const d = doorOf(b); a.go(d.x, d.z, () => { if (!byId(b.id)) return; a.loc = b.id; a.stay = 9 + Math.random() * 14; a.state = 'idle'; if (here === b) { const q = roomDoor(); a.x = q.x + Math.random() - 0.5; a.z = q.z; a.t = 0.3; } }); }
    else if (r < 0.85 && !here) { const s = freeSeat(0.95); if (s) return toSeat(a, ...s); const p = freeSpot(navT); a.go(p.x, p.z); } else { nav(); const p = freeSpot(navT); a.go(p.x, p.z); }
  } else { if (a.state === 'sit') a.unsit(); if (a.stay <= 0) { const d = roomDoor(); return a.go(d.x, d.z, () => leave(a)); } const s = freeSeat(0.65); if (s) return toSeat(a, ...s); const p = freeSpot(nav()); a.go(p.x, p.z); }
}
function toSeat(a, it, k) { const o = rt.get(it); if (!o) return; const q = BY[it.i].seat[k], f = BY[it.i].lie ? 0.2 : 0.35, v = o.g.localToWorld(V3(q[0], 0, q[2] + f)); a.go(v.x, v.z, () => { if (rt.has(it) && ![me, ...folk].some((z) => z !== a && z.seat?.it === it && z.seat.k === k)) a.sit(it, k); }); }
function leave(a) {
  const b = byId(a.loc); a.loc = 0; a.path = []; a.state = 'idle'; a.y = 0; a.seat = null; a.t = 0.5 + Math.random() * 2; if (!b) { a.x = a.z = 0; return; }
  const d = doorOf(b); a.x = d.x; a.z = d.z; const p = G.payOf(b); earn(p); a.d.visits++; b.visits++; if (!here) { float(`+${fmt(p)} ✦`, V3(d.x, 2.1, d.z)); if (Math.random() < 0.4) sfx('coin'); } else if (here === b) { float(`+${fmt(p)} ✦`, V3(0, 1.8, dim()[1] / 2 - 0.4)); sfx('coin'); }
}
function tickFolk(dt) {
  for (const a of folk) {
    const inside = a.loc !== 0; if (inside && !byId(a.loc)) { a.loc = 0; a.path = []; a.state = 'idle'; }
    if (inside) a.stay -= dt; if (inside && !a.visible()) { if (a.stay <= 0) leave(a); continue; }
    if (a.state === 'walk') a.step(dt, 1.15); else if (a.talk > now) continue; else if ((a.t -= dt) <= 0) think(a);
  }
}
const earn = (n) => { S.money += n; S.earned += n; };
function syncFolk() { S.res.forEach((r) => { if (!folk.some((a) => a.d === r)) { const a = new Actor(r); const p = freeSpot((nav(), navT)); a.x = p.x; a.z = p.z; folk.push(a); } }); }
let arrive = 14;
function tickTown(dt) {
  if ((arrive -= dt) <= 0) { arrive = 13 + Math.random() * 10; if (S.res.length < G.cap()) { const r = G.newResident(S.res.length); S.res.push(r); syncFolk(); toast(`${kindOf(r.sp)}「${r.name}」飄咗嚟小鎮住`); sfx('open'); if (tab === 'folk') renderPanel(); } }
  if (!here && (starT -= dt) <= 0) { starT = 11 + Math.random() * 9; if (stars.length < 5) addStar(); }
}
// wandering stars: walk over them for a little stardust
let stars = [], starT = 4; const starP = () => BY.beolit;
function addStar() { void starP; const p = freeSpot((nav(), navT)), m = new THREE.Sprite(new THREE.SpriteMaterial({ map: starTex(), depthWrite: false, transparent: true })); m.scale.set(1.05, 1.05, 1); m.position.set(p.x, 0.75, p.z); m.userData.star = 1; town.add(m); stars.push(m); }
let stx; function starTex() { if (stx) return stx; const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.lineJoin = 'round'; for (const [col, r, b] of [['rgba(255,214,130,.55)', 30, 22], ['#ffd98a', 26, 10], ['#fff6d6', 19, 9]]) { x.shadowColor = x.fillStyle = x.strokeStyle = col; x.shadowBlur = b; x.beginPath(); for (let i = 0; i < 10; i++) { const t = -H + i * PI / 5, q = i % 2 ? r * 0.58 : r; x.lineTo(64 + Math.cos(t) * q, 64 + Math.sin(t) * q); } x.closePath(); x.lineWidth = 7; x.stroke(); x.fill(); } stx = new THREE.CanvasTexture(c); stx.colorSpace = THREE.SRGBColorSpace; return stx; }
function tickStars(t) { for (const s of [...stars]) { s.position.y = 0.75 + Math.sin(t * 2 + s.position.x) * 0.12; s.material.rotation = Math.sin(t + s.position.z) * 0.2; if (!here && me && Math.hypot(me.x - s.position.x, me.z - s.position.z) < 0.85) { const v = Math.round(Math.max(30, G.rate() * 0.18)); earn(v); float(`+${fmt(v)} ✦`, s.position.clone().add(V3(0, 0.6, 0))); sfx('star'); town.remove(s); stars.splice(stars.indexOf(s), 1); } } }

// ============================ CAMERA ============================
const cam0 = { yaw: 0.62, pitch: 0.56, dist: 34, x: 0, z: 2, y: 0.8 }, C = { ...cam0 }, saveCam = { ...cam0 };
let edit = false, follow = true;
function tickCam(dt) {
  if (!edit && follow && me && !photo) { const k = here ? 0.35 : 1; C.x = lerp(C.x, me.x * k, 1 - Math.exp(-dt * 3)); C.z = lerp(C.z, me.z * k, 1 - Math.exp(-dt * 3)); }
  const lim = here ? Math.max(...dim()) / 2 : G.half() + 2; C.x = clamp(C.x, -lim, lim); C.z = clamp(C.z, -lim, lim); C.pitch = clamp(C.pitch, 0.06, 1.42); C.dist = clamp(C.dist, here ? 3 : 7, here ? 34 : 95);
  const k = 1 - Math.exp(-dt * 9); for (const q of ['yaw', 'pitch', 'dist', 'x', 'z', 'y']) cam0[q] = lerp(cam0[q], C[q], k);
  // keep the subject centred in the part of the screen the panel leaves free
  const off = tab && view.w > 820 ? 206 : 0; if (off) cam.setViewOffset(view.w, view.h, off, 0, view.w, view.h); else if (cam.view?.enabled) cam.clearViewOffset();
  const cp = Math.cos(cam0.pitch), fit = view.w / view.h < 0.8 ? 1.45 : 1; cam.position.set(cam0.x + Math.sin(cam0.yaw) * cp * cam0.dist * fit, cam0.y + Math.sin(cam0.pitch) * cam0.dist * fit, cam0.z + Math.cos(cam0.yaw) * cp * cam0.dist * fit); cam.lookAt(cam0.x, cam0.y, cam0.z); cam.near = Math.max(0.1, cam0.dist * 0.04); cam.far = cam0.dist * fit + 220; cam.updateProjectionMatrix();
  if (here) { const [w, d] = dim(), p = cam.position; [p.z > -d / 2 + 0.05, p.x > -w / 2 + 0.05, p.z < d / 2 - 0.05, p.x < w / 2 - 0.05].forEach((v, i) => { if (wallG[i].visible !== v) { wallG[i].visible = v; shadow(); } }); }
}
const placeSun = () => { const a = here ? 0.9 : 0.75 + (S.sky === 'auto' ? Math.sin(S.day * PI * 2) * 0.5 : 0), d = here ? 18 : 70; E.sun.target.position.set(0, 0, 0); E.sun.position.set(Math.sin(a) * d * 0.62, d * 0.78, Math.cos(a) * d * 0.62); };

// ============================ MOVING BETWEEN PLACES ============================
let busy = false;
function travel(b) {
  if (busy) return; busy = true; $('#fade').classList.add('on'); sfx('open'); hideAct();
  setTimeout(() => {
    cancelEdit(); setTab(null); if (!here) Object.assign(saveCam, C); const from = here; here = b || null; undo.length = 0; [me, ...folk].forEach((a) => { if (a.seat) { a.seat = null; a.y = 0; a.state = 'idle'; } if (a.loc && a !== me) { a.path = []; a.state = 'idle'; a.t = Math.random() * 2; } if (a.loc === 0 && a !== me && a.state === 'sit') a.state = 'idle'; }); loadPlace(); nav();
    if (here) { me.loc = here.id; const d = roomDoor(); me.x = d.x; me.z = d.z - 0.4; for (const a of folk) if (a.loc === here.id) { const p = freeSpot(navR); a.x = p.x; a.z = p.z; } const [w, dd] = dim(); Object.assign(C, { yaw: 0.62, pitch: 0.42, dist: Math.max(w, dd) * 1.95 + 2, x: 0, z: 0, y: 1.05 }); }
    else { me.loc = 0; const d = from ? doorOf(from) : { x: 0, z: 0 }; me.x = d.x; me.z = d.z + 0.4; Object.assign(C, saveCam, { x: me.x, z: me.z, y: 0.8 }); }
    me.path = []; me.state = 'idle'; Object.assign(cam0, C, { dist: C.dist * 1.25 }); placeSun(); shadow(); renderHud(); hint(); save(); busy = false; setTimeout(() => $('#fade').classList.remove('on'), 90);
  }, 430);
}

// ============================ EDITING ============================
let sel = null, ghost = null, drag = null, snap = true, frame = null, undo = []; const ray = new THREE.Raycaster(), mp = new THREE.Vector2(), plane = new THREE.Plane(V3(0, 1, 0), 0);
const aim = (x, y) => { mp.set(x / view.w * 2 - 1, 1 - y / view.h * 2); ray.setFromCamera(mp, cam); };
const onPlane = (y) => { plane.constant = -y; return ray.ray.intersectPlane(plane, V3(0, 0, 0)); };
const lineM = new THREE.LineBasicMaterial({ color: '#fffdf0', transparent: true, opacity: 0.95, depthTest: false }), badM = new THREE.LineBasicMaterial({ color: '#ff8f80', depthTest: false });
function outline() { frame?.removeFromParent(); frame?.geometry.dispose(); frame = null; const T = ghost || sel; if (!T) return; const g = T.b ? rb.get(T.b) : rt.get(T.it)?.g, bb = T.b ? bmodel(T.b.t, T.b.v).bb : rt.get(T.it)?.p.bb; if (!g) return; const s = bb.getSize(V3(0, 0, 0)), c = bb.getCenter(V3(0, 0, 0)), box = new THREE.BoxGeometry(s.x + 0.06, s.y + 0.04, s.z + 0.06); frame = new THREE.LineSegments(new THREE.EdgesGeometry(box), T.bad ? badM : lineM); box.dispose(); frame.position.copy(c); frame.renderOrder = 9; frame.raycast = () => {}; g.add(frame); }
const snapV = (v, s) => (snap ? Math.round(v / s) * s : v);
function snapshot(cost = 0) { undo.push({ here, cost, items: JSON.stringify(items()), b: here ? null : JSON.stringify(S.b) }); if (undo.length > 40) undo.shift(); }
function doUndo() {
  const u = undo.pop(); if (!u || u.here !== here) return sfx('no'); cancelEdit(); S.money += u.cost; const L = JSON.parse(u.items);
  if (here) here.items = L; else { S.items = L; const nb = JSON.parse(u.b); S.b = nb.map((n) => { const o = [...rb.keys()].find((q) => q.id === n.id); return o ? Object.assign(o, n) : n; }); for (const g of rb.values()) g.removeFromParent(); rb.clear(); } [me, ...folk].forEach((a) => a.seat && (a.unsit(), (a.state = 'idle'))); loadPlace(); sfx('pick'); renderHud(); renderPanel(); save();
}
function half2(it) { const b = model(BY[it.i], it.v).bb, c = Math.abs(Math.cos(it.r || 0)), s = Math.abs(Math.sin(it.r || 0)), x = Math.max(-b.min.x, b.max.x), z = Math.max(-b.min.z, b.max.z); return [Math.min(x * c + z * s, 9), Math.min(x * s + z * c, 9)]; }
function moveItem(it, x, y, dx = 0, dz = 0) { // dx,dz: grab offset
  const d = BY[it.i], [W, D] = dim(); aim(x, y);
  if (d.place === 'wall') { const L = wallG.filter((g) => g.visible).map((g) => g.children.find((c) => c.userData.shell && c.geometry.type === 'PlaneGeometry')).filter(Boolean), h = ray.intersectObjects(L, false)[0]; if (!h) return; const W0 = h.object.parent, p = W0.worldToLocal(h.point.clone()), b = model(d, it.v).bb, m = W0.userData.L / 2; it.w = wallG.indexOf(W0); it.u = clamp(snapV(p.x, 0.05), Math.min(0, -m - b.min.x), Math.max(0, m - b.max.x)); it.y = clamp(snapV(p.y, 0.05), -b.min.y + 0.02, Math.max(CH - b.max.y, -b.min.y + 0.02)); }
  else if (d.place === 'ceil') { const b = model(d, it.v).bb, h = onPlane(CH - it.dr + (b.min.y + b.max.y) / 2); if (!h) return; it.x = clamp(snapV(h.x, 0.1), -W / 2 + 0.1, W / 2 - 0.1); it.z = clamp(snapV(h.z, 0.1), -D / 2 + 0.1, D / 2 - 0.1); }
  else {
    let h = null, yy = 0; if (d.place === 'table') { const kids = new Set(drag?.kids?.map((k) => k.it)), L = [...rt].filter(([o]) => o !== it && !kids.has(o) && BY[o.i].place !== 'ceil' && BY[o.i].place !== 'rug').map(([, o]) => o.g), hits = ray.intersectObjects(L, true).filter((q) => q.face && q.object !== frame && q.object.visible), up = hits.find((q) => Math.abs(q.face.normal.clone().transformDirection(q.object.matrixWorld).y) > 0.75); if (up && hits[0].distance > up.distance - 0.25) { h = up.point; yy = h.y; } }
    if (!h) { h = onPlane(0); if (!h) return; h.x += dx; h.z += dz; yy = d.place === 'table' ? 0 : it.y || 0; } const [hx, hz] = half2(it), st = d.path ? 0.5 : yy > 0.05 && d.place === 'table' ? 0.02 : 0.1, px = h.x, pz = h.z; it.x = clamp(snapV(px, st), Math.min(0, -W / 2 + hx), Math.max(0, W / 2 - hx)); it.z = clamp(snapV(pz, st), Math.min(0, -D / 2 + hz), Math.max(0, D / 2 - hz)); it.y = yy;
  }
  pose(it);
}
function moveB(T, x, y, dx = 0, dz = 0) { aim(x, y); const h = onPlane(0); if (!h) return; const b = T.b, t = BUILD[b.t], m = G.half(), q = Math.abs(Math.sin(b.r)) > 0.5, w = (q ? t.d : t.w) / 2, d = (q ? t.w : t.d) / 2; b.x = clamp(Math.round((h.x + dx) * 2) / 2, -m + w, m - w); b.z = clamp(Math.round((h.z + dz) * 2) / 2, -m + d, m - d); checkB(T); }
function checkB(T) { const b = T.b, e = (o) => { const t = BUILD[o.t], q = Math.abs(Math.sin(o.r)) > 0.5; return [(q ? t.d : t.w) / 2, (q ? t.w : t.d) / 2]; }, [w, d] = e(b), bad = S.b.some((o) => { if (o === b) return false; const [W, D] = e(o); return Math.abs(o.x - b.x) < w + W - 0.6 && Math.abs(o.z - b.z) < d + D - 0.6; }); const g = rb.get(b); g.position.set(b.x, 0, b.z); g.rotation.y = b.r; if (!!T.bad !== bad) { T.bad = bad; outline(); } }
const kidsOf = (it) => { const d = BY[it.i]; if (d.place !== 'floor') return []; const b = model(d, it.v).bb, c = Math.cos(it.r || 0), s = Math.sin(it.r || 0); return items().filter((o) => o !== it && BY[o.i].place === 'table' && o.y > 0.08).map((o) => { const dx = o.x - it.x, dz = o.z - it.z; return { it: o, lx: dx * c - dz * s, lz: dx * s + dz * c, r: (o.r || 0) - (it.r || 0) }; }).filter((k) => k.lx > b.min.x && k.lx < b.max.x && k.lz > b.min.z && k.lz < b.max.z && k.it.y < b.max.y + 0.6); };
const carry = (it, kids) => { const c = Math.cos(it.r || 0), s = Math.sin(it.r || 0); for (const k of kids) { k.it.x = it.x + k.lx * c + k.lz * s; k.it.z = it.z - k.lx * s + k.lz * c; k.it.r = (it.r || 0) + k.r; pose(k.it); } };
const mark = () => { lampsDirty = navDirty = true; shadow(); };
function startPlace(id, v = 0, from) {
  const d = BY[id]; if (!here && (d.place === 'wall' || d.place === 'ceil')) { toast(d.place === 'wall' ? '呢件要掛喺牆上，入屋先擺到' : '呢件要掛喺天花，入屋先擺到'); return sfx('no'); }
  if (!S.free && S.money < d.price) { toast(`仲差 ${fmt(d.price - S.money)} ✦`); return sfx('no'); }
  initAudio(); cancelGhost(); select(null); const it = { i: id, v, x: C.x, y: 0, z: C.z, r: from?.r ?? 0 }; if (d.place === 'wall') { it.w = Math.max(0, wallG.findIndex((g) => g.visible)); it.u = 0; it.y = from?.y ?? 1.6; } if (d.place === 'ceil') it.dr = from?.dr ?? (id === 'gyrofocus' ? 0 : id === 'hangplant' ? 0.1 : id === 'garland' ? 0.15 : clamp(CH - 1.75 + model(d, v).bb.min.y, 0.1, 1.4));
  spawn(it); ghost = { it, isNew: true }; if (last.moved) moveItem(it, last.x, last.y); else { const p = [view.w * (view.w > 820 ? 0.36 : 0.5), view.h * 0.5]; moveItem(it, ...p); } document.body.classList.add('placing'); outline(); renderBar(); hint(); sfx('pick');
}
function startBuild(id) { const d = BUILD[id]; if (!S.free && S.money < d.price) { toast(`仲差 ${fmt(d.price - S.money)} ✦`); return sfx('no'); } cancelGhost(); select(null); const b = { id: G.nid(), t: id, x: Math.round(C.x), z: Math.round(C.z), r: 0, v: BLIST.indexOf(d) % BCOLS.length, lv: 0, paint: 17 + (BLIST.indexOf(d) % 6), pat: 'plain', floor: 'oak', visits: 0, items: [] }; spawnB(b); ghost = { b, isNew: true }; checkB(ghost); document.body.classList.add('placing'); outline(); renderBar(); hint(); }
function commit(again) {
  if (!ghost) return; const T = ghost; if (T.bad) { toast('同隔離建築撞咗，移開少少'); return sfx('no'); } const cost = S.free ? 0 : T.b ? BUILD[T.b.t].price : BY[T.it.i].price; if (S.money < cost) { toast(`仲差 ${fmt(cost - S.money)} ✦`); return sfx('no'); }
  snapshot(cost); S.money -= cost; if (T.b) S.b.push(T.b); else { items().push(T.it); pose(T.it); } ghost = null; mark(); sfx('place'); const p = T.b ? rb.get(T.b).position : rt.get(T.it).g.getWorldPosition(V3(0, 0, 0)); if (cost) float(`−${fmt(cost)} ✦`, p.clone().add(V3(0, 0.8, 0)));
  if (T.it && (again || BY[T.it.i].path || T.it.i === 'fence')) startPlace(T.it.i, T.it.v, T.it); else select(T); renderHud(); save(); checkWishes();
}
function cancelGhost() { if (!ghost) return; if (ghost.b) { rb.get(ghost.b)?.removeFromParent(); rb.delete(ghost.b); } else drop(ghost.it); ghost = null; frame = null; document.body.classList.remove('placing'); renderBar(); hint(); }
function select(T) { sel = T; document.body.classList.toggle('placing', !!T); outline(); renderBar(); hint(); }
function cancelEdit() { cancelGhost(); select(null); drag = null; }
function act(k, val) {
  const T = ghost || sel; if (!T) return; const nw = !!ghost, it = T.it, b = T.b;
  if (k === 'ok') return ghost ? commit() : select(null); if (k === 'x') return ghost ? cancelGhost() : select(null); if (k === 'enter') return travel(b);
  if (k === 'sell') { if (nw) return cancelGhost(); if (b) { if (S.b.length < 2) { toast('小鎮至少要留低一間屋'); return; } const v = S.free ? 0 : BUILD[b.t].price + b.items.reduce((a, i) => a + BY[i.i].price, 0) + Array.from({ length: b.lv }, (_, l) => G.roomCost({ lv: l })).reduce((a, c) => a + c, 0); snapshot(-v); S.b.splice(S.b.indexOf(b), 1); rb.get(b).removeFromParent(); rb.delete(b); S.money += v; toast(`收返 ${fmt(v)} ✦`); } else { const v = S.free ? 0 : BY[it.i].price; snapshot(-v); [me, ...folk].forEach((a) => a.seat?.it === it && (a.unsit(), (a.state = 'idle'))); items().splice(items().indexOf(it), 1); drop(it); S.money += v; if (v) toast(`收返 ${fmt(v)} ✦`); } select(null); mark(); sfx('pick'); renderHud(); save(); return; }
  if (k === 'dup') { if (it) { const c = it; select(null); startPlace(c.i, c.v, c); } return; }
  if (!nw) snapshot(0);
  if (k === 'rot') { if (b) { b.r = (b.r + val * H + PI * 4) % (PI * 2); checkB(T); if (T.bad && !nw) toast('呢個角度撞到隔離'); } else { const ks = nw ? [] : kidsOf(it); it.r = ((it.r || 0) + val * PI / 12) % (PI * 2); const [W, D] = dim(), [hx, hz] = half2(it); if (BY[it.i].place !== 'ceil') { it.x = clamp(it.x, Math.min(0, -W / 2 + hx), Math.max(0, W / 2 - hx)); it.z = clamp(it.z, Math.min(0, -D / 2 + hz), Math.max(0, D / 2 - hz)); } pose(it); carry(it, ks); } }
  if (k === 'v') { if (b) { b.v = val; spawnB(b); } else { [me, ...folk].forEach((a) => a.seat?.it === it && (a.unsit(), (a.state = 'idle'))); it.v = val; drop(it); spawn(it); } outline(); renderBar(); }
  if (k === 'up') { if (BY[it.i].place === 'ceil') { const lo = 0, hi = CH + model(BY[it.i], it.v).bb.min.y - 0.1; it.dr = clamp(it.dr - val * 0.1, lo, Math.max(lo, hi)); } else if (BY[it.i].place === 'wall') it.y = clamp(it.y + val * 0.05, 0.05, CH - 0.05); else it.y = clamp((it.y || 0) + val * 0.05, 0, here ? 2.9 : 6); pose(it); }
  if (k === 'on') { it.on = it.on === false; if (it.on) delete it.on; setLit(rt.get(it).g, it.on !== false); sfx('light'); renderBar(); }
  if (!nw) { mark(); save(); } sfx('pick');
}

// ============================ INPUT ============================
const ptr = new Map(), last = { x: 0, y: 0, moved: false }; let down = null, pinch = null;
function hitItem(x, y) { aim(x, y); const L = [...[...rt.values()].map((o) => o.g), ...(here ? [] : rb.values())]; const h = ray.intersectObjects(L, true).find((q) => { let o = q.object; while (o) { if (!o.visible) return false; o = o.parent; } return q.object !== frame; }); if (!h) return null; let o = h.object; while (o && !o.userData.it && !o.userData.b) o = o.parent; return o ? { it: o.userData.it, b: o.userData.b, p: h.point, d: h.distance } : null; }
function hitActor(x, y) { let best = null, bd = 1e9; for (const a of folk) { if (!a.visible()) continue; const p = V3(a.x, a.y + 0.7, a.z).project(cam), sx = (p.x + 1) / 2 * view.w, sy = (1 - p.y) / 2 * view.h, q = V3(a.x, a.y + 1.5, a.z).project(cam), r = Math.max(18, Math.abs((1 - q.y) / 2 * view.h - sy)), d = Math.hypot(sx - x, sy - y); if (d < r * 0.95 && p.z < bd) { bd = p.z; best = a; } } return best; }
canvas.addEventListener('pointerdown', (e) => {
  initAudio(); document.activeElement?.blur?.(); try { canvas.setPointerCapture(e.pointerId); } catch { /* synthetic pointer */ } ptr.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (ptr.size === 2) { const [a, b] = [...ptr.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), dist: C.dist, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, a: Math.atan2(b.y - a.y, b.x - a.x), yaw: C.yaw }; down = null; if (drag) endDrag(); return; }
  down = { x: e.clientX, y: e.clientY, btn: e.button, moved: false, touch: e.pointerType !== 'mouse', shift: e.shiftKey }; last.x = e.clientX; last.y = e.clientY;
  if (edit && !ghost && e.button === 0) { const h = hitItem(e.clientX, e.clientY); if (h) { down.hit = h; const same = sel && (h.it ? sel.it === h.it : sel.b === h.b); down.canDrag = !down.touch || same; } }
  if (ghost && down.touch) { down.ghost = true; }
});
canvas.addEventListener('pointermove', (e) => {
  const x = e.clientX, y = e.clientY; if (e.pointerType === 'mouse') last.moved = true;
  if (ptr.has(e.pointerId)) ptr.set(e.pointerId, { x, y }); if (pinch && ptr.size === 2) { const [a, b] = [...ptr.values()], d = Math.hypot(a.x - b.x, a.y - b.y), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2; C.dist = pinch.dist * pinch.d / Math.max(20, d); C.yaw = pinch.yaw + (Math.atan2(b.y - a.y, b.x - a.x) - pinch.a); pan(mx - pinch.x, my - pinch.y); pinch.x = mx; pinch.y = my; return; }
  const dx = x - last.x, dy = y - last.y; last.x = x; last.y = y; if (!down) { if (ghost && e.pointerType === 'mouse') { ghost.b ? moveB(ghost, x, y) : moveItem(ghost.it, x, y); } return; } if (!down.moved && Math.hypot(x - down.x, y - down.y) < 6) return; if (!down.moved) { down.moved = true; if (down.hit && down.canDrag) beginDrag(down.hit); }
  if (down.ghost) { ghost.b ? moveB(ghost, x, y - 40) : moveItem(ghost.it, x, y - 40); return; }
  if (drag) { drag.T.b ? moveB(drag.T, x, y, drag.dx, drag.dz) : (moveItem(drag.T.it, x, y, drag.dx, drag.dz), carry(drag.T.it, drag.kids)); drag.did = true; return; }
  if (down.btn === 2 || down.btn === 1 || down.shift) pan(dx, dy); else { C.yaw -= dx * 0.0062; C.pitch += dy * 0.005; }
});
const pan = (dx, dy) => { follow = false; const k = C.dist * 0.00108, s = Math.sin(C.yaw), c = Math.cos(C.yaw), f = 1 / Math.max(0.35, Math.sin(C.pitch)); C.x -= (dx * c + dy * s * f) * k; C.z -= (-dx * s + dy * c * f) * k; };
function beginDrag(h) { const T = h.it ? { it: h.it } : { b: h.b }; snapshot(0); select(T); aim(down.x, down.y); const p = onPlane(0) || V3(0, 0, 0); drag = { T, dx: 0, dz: 0, kids: h.it ? kidsOf(h.it) : [], from: h.b ? { x: h.b.x, z: h.b.z } : null }; const o = h.it || h.b; if (h.b || ['floor', 'rug'].includes(BY[o.i].place)) { drag.dx = o.x - p.x; drag.dz = o.z - p.z; } [me, ...folk].forEach((a) => a.seat?.it === h.it && h.it && (a.unsit(), (a.state = 'idle'))); }
function endDrag() { const T = drag.T; if (T.b && T.bad) { Object.assign(T.b, drag.from); checkB(T); toast('呢度擺唔落，放返原位'); sfx('no'); } else sfx('place'); if (!drag.did) undo.pop(); drag = null; mark(); save(); }
const up = (e) => {
  ptr.delete(e.pointerId); if (pinch) { if (ptr.size < 2) pinch = null; down = null; return; } const d = down; down = null; if (!d) return; if (drag) return endDrag(); if (d.moved || e.type === 'pointercancel') return;
  if (ghost) { if (d.btn === 2) return cancelGhost(); if (!d.touch) commit(e.shiftKey); else ghost.b ? moveB(ghost, e.clientX, e.clientY) : moveItem(ghost.it, e.clientX, e.clientY); return; } if (d.btn !== 0) return;
  if (edit) { const h = d.hit; select(h ? (h.it ? { it: h.it } : { b: h.b }) : null); if (h) sfx('pick'); return; } click(e.clientX, e.clientY);
};
canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up); canvas.addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener('wheel', (e) => { e.preventDefault(); const T = ghost || (sel && e.altKey && sel); if (T && (e.altKey || e.ctrlKey)) return act('rot', e.deltaY > 0 ? 1 : -1); C.dist *= Math.exp(clamp(e.deltaY, -120, 120) * 0.0011); }, { passive: false });
function click(x, y) {
  follow = true; const a = hitActor(x, y), h = hitItem(x, y); if (a) return talk(a);
  if (h?.b) { const b = h.b, d = doorOf(b); me.go(d.x, d.z, () => travel(b)); return bubbleAt(V3(b.x, 3.4, b.z), BUILD[b.t].zh, BUILD[b.t].desc); }
  if (h?.it) { const it = h.it, d = BY[it.i], p = rt.get(it).p; if (p.lights.length) { it.on = it.on === false; if (it.on) delete it.on; setLit(rt.get(it).g, it.on !== false); lampsDirty = true; sfx('light'); } if (d.music) { nextMood(); float('♪', h.p.clone().add(V3(0, 0.4, 0))); } if (d.seat) { const k = d.seat.map((_, i) => i).filter((i) => !folk.some((q) => q.seat?.it === it && q.seat.k === i)); if (k.length) toSeat(me, it, k[Math.floor(Math.random() * k.length)]); } if (!d.path && d.place !== 'rug') { bubbleAt(h.p.clone().setY(h.p.y + 0.35), d.name, d.own ? d.note || 'the cloudlings original' : `${d.designer}，${d.year}`); if (d.seat || p.lights.length || d.music || d.cat !== 'plant') return; } }
  aim(x, y); const p = onPlane(0); if (p) { const [W, D] = dim(); if (Math.abs(p.x) < W / 2 + 0.4 && Math.abs(p.z) < D / 2 + 0.4) me.go(clamp(p.x, -W / 2 + 0.3, W / 2 - 0.3), clamp(p.z, -D / 2 + 0.3, D / 2 - 0.3)); }
}
const keys = {}; addEventListener('keydown', (e) => {
  if (/INPUT|SELECT|TEXTAREA/.test(e.target.tagName) || !S || !me || $('.modal')) { if (e.key === 'Escape') { if ($('#card')) closeCard(); e.target.blur?.(); } return; } const k = e.key.toLowerCase(); keys[k] = 1;
  if ((e.ctrlKey || e.metaKey) && k === 'z') { e.preventDefault(); return doUndo(); } if (e.ctrlKey || e.metaKey) return; const T = ghost || sel;
  if (k === 'escape') { if (T) ghost ? cancelGhost() : select(null); else if (tab) setTab(null); else if (here) travel(null); }
  if (T) { if (k === 'r') act('rot', e.shiftKey ? -1 : 1); if (k === 'delete' || k === 'backspace') act('sell'); if (k === 'enter') act('ok'); if (k === 'c' && T.it) act('dup'); if (k === 'pageup' && T.it) act('up', 1); if (k === 'pagedown' && T.it) act('up', -1); if (k === 'l' && T.it && rt.get(T.it).p.lights.length) act('on'); }
  if (k === 'g' && edit) { snap = !snap; toast(snap ? '對齊格線：開' : '對齊格線：熄，任意擺'); renderBar(); } if (k === 'b' && !T) setTab(tab === 'shop' ? null : 'shop'); if (k === 'e' && !edit) $('#act')?.click();
}); addEventListener('keyup', (e) => { delete keys[e.key.toLowerCase()]; }); addEventListener('blur', () => { for (const k in keys) delete keys[k]; });
function tickKeys(dt) {
  const f = (keys.w || keys.arrowup ? 1 : 0) - (keys.s || keys.arrowdown ? 1 : 0), r = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0); if (!f && !r) { if (me.keyed) { me.keyed = false; me.state = 'idle'; me.t = 1; } return; } const s = Math.sin(C.yaw), c = Math.cos(C.yaw), L = Math.hypot(f, r), dx = (-s * f + c * r) / L, dz = (-c * f - s * r) / L;
  if (edit) { C.x += dx * dt * C.dist * 0.5; C.z += dz * dt * C.dist * 0.5; return; } follow = true; if (me.seat) me.unsit(); me.path = []; me.cb = null; me.keyed = true; me.state = 'walk'; me.dx = dx; me.dz = dz; const n = nav(), v = 2.9 * dt, [W, D] = dim(), stuck = solid(n, me.x, me.z), nx = clamp(me.x + dx * v, -W / 2 + 0.25, W / 2 - 0.25), nz = clamp(me.z + dz * v, -D / 2 + 0.25, D / 2 - 0.25); if (stuck || !solid(n, nx, me.z)) me.x = nx; if (stuck || !solid(n, me.x, nz)) me.z = nz;
}

// ============================ OVERLAY: floats, bubbles, prompts ============================
const ui = $('#ui'); let bubs = [];
const proj = (v) => { const p = v.clone().project(cam); return [(p.x + 1) / 2 * view.w, (1 - p.y) / 2 * view.h, p.z < 1]; };
function float(t, v) { if (document.hidden) return; const [x, y, ok] = proj(v); if (!ok) return; const e = document.createElement('div'); e.className = 'fl'; e.textContent = t; e.style.left = x + 'px'; e.style.top = y + 'px'; ui.append(e); setTimeout(() => e.remove(), 1700); }
function toast(t) { const e = document.createElement('div'); e.className = 'toast glass'; e.textContent = t; const box = $('#toasts'); if (!box) return; box.append(e); while (box.children.length > 3) box.firstChild.remove(); setTimeout(() => (e.style.opacity = 0), 2600); setTimeout(() => e.remove(), 3200); }
function bubbleAt(v, head, txt, get, life = 4.2) { bubs.forEach((b) => b.e.remove()); const e = document.createElement('div'); e.className = 'bub'; e.innerHTML = `<b>${esc(head)}</b>${esc(txt)}`; ui.append(e); bubs = [{ e, v, get, end: now + life }]; }
function tickBubs() { bubs = bubs.filter((b) => { if (now > b.end) { b.e.remove(); return false; } const [x, y, ok] = proj(b.get ? b.get() : b.v); b.e.style.left = clamp(x, 120, view.w - 120) + 'px'; b.e.style.top = Math.max(120, y) + 'px'; b.e.style.opacity = ok ? 1 : 0; return true; }); }
const SAY = ['今日嘅雲好軟，想帶一嚿返屋企。', '我喺你嘅光入面，搵到自己安靜嘅光。', '嗰盞燈一着，我就唔驚黑喇。', '你有冇試過坐低，然後乜都唔做？', '我諗住行一個圈，結果行咗三個。', '風好細聲，好似喺度講秘密。', '間舖張凳好坐到我唔記得咗走。', '天空今日整咗個願望畀你。', '我啱啱見到一粒星跌咗落嚟！', '兩個人行慢啲，條路就會長啲。', '你揀嘅顏色，好似夢入面見過。', '如果攰，就變做一嚿雲啦。'];
function talk(a) { a.wave = now + 2.4; a.talk = now + 4; if (a.state === 'walk') { a.state = 'idle'; a.t = 4; a.path = []; a.cb = null; } const w = S.wishes.find((q) => q.by === a.d.id), f = BY[a.d.fav], t = w && Math.random() < 0.6 ? G.wishText(w) + '。' : Math.random() < 0.3 && NPCS[a.d.sp] ? NPCS[a.d.sp].say : Math.random() < 0.35 ? `我最鍾意 ${f.designer} 嘅「${f.name}」。` : SAY[Math.floor(Math.random() * SAY.length)]; bubbleAt(null, a.d.name, t, () => V3(a.x, a.y + 1.75, a.z), 5); sfx('pick'); if (Math.hypot(a.x - me.x, a.z - me.z) > 1.6 && !a.seat) me.go(a.x + 0.9, a.z + 0.4); }
let actFn = null; const hideAct = () => { $('#act').classList.add('hide'); actFn = null; };
function tickAct() { if (edit || photo || busy || !me) return hideAct(); let t = null, v, f; if (here) { const d = roomDoor(); if (Math.hypot(me.x - d.x, me.z - d.z) < 1) { t = '出返街'; v = V3(d.x, 1.9, d.z); f = () => travel(null); } } else for (const b of S.b) { const d = doorOf(b); if (Math.hypot(me.x - d.x, me.z - d.z) < 1.3) { t = '入去' + BUILD[b.t].zh; v = V3(d.x, 2.3, d.z); f = () => travel(b); break; } } if (!t) return hideAct(); const e = $('#act'); e.classList.remove('hide'); if (e.dataset.t !== t) { e.dataset.t = t; e.innerHTML = (mobile ? '' : '<kbd>E</kbd>') + esc(t); } actFn = f; const [x, y] = proj(v); e.style.left = x + 'px'; e.style.top = y + 'px'; }

// ============================ UI ============================
const ic = (d) => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const IC = { star: '<path d="M12 3.6l2.5 5.2 5.7.8-4.1 4 1 5.7-5.1-2.7-5.1 2.7 1-5.7-4.1-4 5.7-.8z"/>', shop: '<path d="M6 12V6.500a2.500 2.500 0 012.500-2.500h7A2.500 2.500 0 0118 6.500V12M4.500 11a2 2 0 012 2v1.500h11V13a2 2 0 114 0v4.500h-19V13a2 2 0 012-2zM6 17.500V20M18 17.500V20"/>', build: '<path d="M4 20V11l8-6.500L20 11v9zM9.500 20v-4.500a2.500 2.500 0 015 0V20M8 6.500V3.500M16 6.500V3.500"/>', paint: '<path d="M4 5.500h13v5H4zM17 8h3v5.500h-8.500V16M10 16h3v5h-3z"/>', wish: '<path d="M12 4l1.900 4.300 4.600.5-3.400 3.100.9 4.600-4-2.300-4 2.300.9-4.600-3.400-3.100 4.600-.5zM5 19.500h.01M12 21h.01M19 19.500h.01"/>', folk: '<path d="M8 10V4.800a1.500 1.500 0 013 0V9M13 9V4.800a1.500 1.500 0 013 0V10M6 14.500a6 5.500 0 0012 0 6 5.500 0 00-12 0zM10 14h.01M14 14h.01"/>', photo: '<path d="M3.500 6h17v12.500h-17zM12 15.500l-2.600-2.400a1.600 1.600 0 012.600-1.900 1.600 1.600 0 012.600 1.900z"/>', set: '<path d="M4 7h9M17 7h3M4 12h3M11 12h9M4 17h7M15 17h5"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="13" cy="17" r="2"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', back: '<path d="M14 6l-6 6 6 6"/>', heart: '<path d="M12 19.500C5 14.500 4 11 4 9a4 4 0 018-1 4 4 0 018 1c0 2-1 5.500-8 10.500z"/>', rl: '<path d="M5 5v5h5M5.500 10a7.500 7.500 0 11-1 5"/>', rr: '<path d="M19 5v5h-5M18.500 10a7.500 7.500 0 101 5"/>', up: '<path d="M12 19V5M6 11l6-6 6 6"/>', dn: '<path d="M12 5v14M6 13l6 6 6-6"/>', dup: '<path d="M8.500 8.500h11v11h-11zM15 8.500v-4H4.500V15h4"/>', sell: '<path d="M5 7h14M9.500 7V4.500h5V7M7 7l1 12.500h8L17 7"/>', ok: '<path d="M5 12.500l4.500 4.500L19 7.500"/>', on: '<path d="M9 17.500h6M10 20.500h4M8.500 14.500a5.500 5.500 0 117 0c-.6.600-.8 1.500-.8 3h-5.400c0-1.500-.2-2.400-.8-3z"/>', door: '<path d="M6 20.500V9a6 6 0 0112 0v11.500zM14.500 14h.01"/>', undo: '<path d="M8 5L4 9l4 4M4 9h10a5.500 5.500 0 010 11H9"/>', snd: '<path d="M4.500 9.500v5h3.500l4.500 4v-13l-4.500 4zM16 9a4.500 4.500 0 010 6M18.500 6.500a8 8 0 010 11"/>', mute: '<path d="M4.500 9.500v5h3.500l4.500 4v-13l-4.500 4zM16.500 9.500l5 5M21.500 9.500l-5 5"/>' };
let tab = null, photo = false;
function buildUI() {
  ui.innerHTML = `<div id="mark"><b>the cloudlings</b><span></span></div>
<div id="hud" class="glass"><div title="星塵">${ic(IC.star)}<span id="mny"></span><small id="rt"></small></div><div title="居民">${ic(IC.folk)}<span id="pop"></span></div><div title="魅力：由你擺嘅嘢累積">${ic(IC.heart)}<span id="chm"></span></div><button id="snd" aria-label="聲音"></button></div>
<button id="back" class="glass hide">${ic(IC.back)}<span></span></button><div id="hint"></div><div id="bar" class="glass hide"></div>
<nav id="dock" class="glass"></nav><section id="panel" class="glass hide"></section><button id="act" class="glass hide"></button><div id="toasts" role="status"></div><div id="fade"></div>`;
  $('#act').onclick = () => actFn?.(); $('#back').onclick = () => travel(null); $('#snd').onclick = () => { initAudio(); S.sound = !S.sound; setSound(S.sound); renderHud(); save(); };
  $('#bar').addEventListener('click', (e) => { const b = e.target.closest('[data-a]'); if (!b) return; if (b.dataset.a === 'snap') { snap = !snap; return renderBar(); } if (b.dataset.a === 'undo') return doUndo(); act(b.dataset.a, b.dataset.v === undefined ? undefined : +b.dataset.v); });
}
function renderHud() { if (!$('#mny')) return; $('#mny').textContent = S.free ? '∞' : fmt(S.money); $('#rt').textContent = `+${fmt(G.rate())}/分`; $('#pop').textContent = `${S.res.length + 1}/${G.cap() + 1}`; $('#chm').textContent = fmt(G.townCharm()); $('#snd').innerHTML = ic(S.sound ? IC.snd : IC.mute); $('#mark span').textContent = here ? BUILD[here.t].zh : ['薄霧小村', '柔光小鎮', '星塵小鎮', '雲上名城', '天空之城'][[150, 500, 1400, 3500].filter((v) => G.townCharm() >= v).length]; $('#back').classList.toggle('hide', !here); $('#back span').textContent = '返出小鎮'; const ready = S.wishes.some((w) => { const [a, b] = G.progress(w); return a >= b; }); const D = [['shop', '家具', IC.shop], here ? ['paint', '裝修', IC.paint] : ['build', '建築', IC.build], ['wish', '願望', IC.wish, ready], ['folk', '居民', IC.folk], ['photo', '明信片', IC.photo], ['set', '設定', IC.set]], sig = D.map((d) => d[0] + (d[3] ? 1 : 0)).join() + tab; const dk = $('#dock'); if (dk.dataset.s !== sig) { dk.dataset.s = sig; dk.innerHTML = D.map(([k, n, i, dot]) => `<button data-t="${k}" class="${tab === k ? 'on' : ''}">${ic(i)}${n}${dot ? '<i></i>' : ''}</button>`).join(''); $$('button', dk).forEach((b) => (b.onclick = () => { initAudio(); b.dataset.t === 'photo' ? shoot() : setTab(tab === b.dataset.t ? null : b.dataset.t); })); } }
function hint() { const h = $('#hint'); if (!h) return; let t = ''; if (ghost) t = mobile ? '' : ghost.b ? '撳一下放低，R 轉方向，Esc 取消' : '撳一下放低，Shift + 撳可以連續擺，R 轉方向，Esc 取消'; else if (edit && !sel) t = mobile ? '撳一下家具揀佢，再拖就可以搬' : '拖家具去搬佢，拖空白位轉鏡頭，右鍵拖曳平移'; else if (!edit && S.tip < 3) t = mobile ? '撳地下行路，撳屋入去，雙指縮放' : '撳地下或者用 WASD 行路，撳間屋就可以入去佈置'; h.textContent = t; h.classList.toggle('hide', !t || !!sel || (!!ghost && mobile)); }
const cssOf = (k) => { const q = NAMED[k] || k || ''; const m = String(q).match(/#[0-9a-f]{6}/i); if (m) return m[0]; return { 'tex:marble': '#f1eee8', 'tex:marbleblack': '#3a3940', 'tex:travertine': '#e2d2b6', 'tex:cane': '#dcbd87', 'tex:unikko': '#e2473f', 'tex:unikkoblue': '#3f8fc0', 'tex:haze': '#8cc6d2', 'tex:hazepink': '#f4b6a8', 'tex:checker': '#8fc1d6', 'tex:checkerpink': '#f0aba3', 'tex:horizon': '#f2b196' }[q] || '#f3ead2'; };
const swatches = (F, v) => `<div class="sw">${F.map((f, i) => { const a = cssOf(f[1]), b = f[2] ? cssOf(f[2]) : a; return `<button data-a="v" data-v="${i}" class="${i === v ? 'on' : ''}" title="${esc(f[0])}" aria-label="${esc(f[0])}" style="background:linear-gradient(135deg,${a} 55%,${b} 55%)"></button>`; }).join('')}<small>${esc(F[v][0])}</small></div>`;
function renderBar() {
  const e = $('#bar'), T = ghost || sel; if (!e) return; e.classList.toggle('hide', !T); if (!T) return; const nw = !!ghost, b = (a, i, n, v, c = '') => `<button data-a="${a}" ${v === undefined ? '' : `data-v="${v}"`} class="${c}">${ic(IC[i])}${n}</button>`;
  if (T.b) { const t = BUILD[T.b.t]; e.innerHTML = `<div class="t">${t.zh}<small>${t.en}，每次探訪 ${fmt(G.payOf(T.b))} ✦</small></div>${swatches(BCOLS, T.b.v)}<div class="a">${b('rot', 'rl', '左轉', -1)}${b('rot', 'rr', '右轉', 1)}${nw ? b('x', 'x', '取消') + b('ok', 'ok', '放低', undefined, 'ok') : b('enter', 'door', '入去') + b('sell', 'sell', '賣走') + b('ok', 'ok', '完成', undefined, 'ok')}</div>`; return; }
  const d = BY[T.it.i], L = rt.get(T.it)?.p.lights.length, wall = d.place === 'wall', seq = `${wall ? '' : b('rot', 'rl', '左轉', -1) + b('rot', 'rr', '右轉', 1)}${b('up', 'up', '升高', 1)}${b('up', 'dn', '降低', -1)}`;
  e.innerHTML = `<div class="t">${esc(d.name)}<small>${esc(d.own ? 'the cloudlings original' : d.designer + '，' + d.year)}</small></div>${d.finishes.length > 1 ? swatches(d.finishes, T.it.v) : ''}<div class="a">${seq}<button data-a="snap" style="${snap ? '' : 'opacity:.5'}">${ic('<path d="M4 9h16M4 15h16M9 4v16M15 4v16"/>')}格線</button>${nw ? b('x', 'x', '取消') + b('ok', 'ok', '放低', undefined, 'ok') : (L ? b('on', 'on', T.it.on === false ? '開燈' : '熄燈') : '') + b('dup', 'dup', '再買') + b('sell', 'sell', '賣走') + b('undo', 'undo', '還原') + b('ok', 'ok', '完成', undefined, 'ok')}</div>`;
}
function setTab(t) { if (t !== 'shop' && t !== 'build') cancelEdit(); else if (ghost) cancelGhost(); tab = t; edit = t === 'shop' || t === 'build' || t === 'paint'; document.body.classList.toggle('shift', !!t); $('#panel').classList.toggle('hide', !t); if (t) sfx('pick'); renderPanel(); renderHud(); hint(); }
// --- panels ---
const Q = { q: '', cat: 'chair', who: '', sort: 'cat' }; let cur = null, curV = {};
const thumbs = new Map(), queue = []; let io;
function wantThumb(img, key) { if (thumbs.has(key)) { img.src = thumbs.get(key); return; } queue.push([key, img]); }
function pumpThumbs() { let n = mobile ? 1 : 3; const t0 = performance.now(); while (queue.length && n-- && performance.now() - t0 < 14) { const [key, img] = queue.shift(); if (!img.isConnected) { n++; continue; } if (!thumbs.has(key)) { const [k, id, v] = key.split('|'), it = BY[id], p = k === 'b' ? bmodel(id, +v) : model(it, +v), g = instance(p, true, false); const ang = k === 'b' ? [0.6, 0.38] : it.place === 'wall' ? [0.3, 0.14] : it.place === 'ceil' ? [0.5, -0.06] : it.place === 'rug' ? [0.45, 0.85] : [0.6, 0.36]; thumbs.set(key, E.thumb(g, p.bb, ang)); } img.src = thumbs.get(key); } }
const head = (t, s = '') => `<header><h2>${t}${s ? `<small>${s}</small>` : ''}</h2><button class="x" data-x aria-label="關閉">${ic(IC.x)}</button></header>`;
function renderPanel() {
  const p = $('#panel'); if (!p || !tab) return; io?.disconnect(); queue.length = 0; const y = p.dataset.t === tab ? $('.scroll', p)?.scrollTop || 0 : 0; p.dataset.t = tab; ({ shop: pShop, build: pBuild, paint: pPaint, wish: pWish, folk: pFolk, set: pSet })[tab](p); $('[data-x]', p).onclick = () => setTab(null); const s = $('.scroll', p); if (s) s.scrollTop = y;
}
function pShop(p) {
  p.innerHTML = `${head('家具目錄', `${ITEMS.length} 件`)}<div class="tools"><input type="search" placeholder="搵名、設計師、品牌" aria-label="搜尋"><select aria-label="設計師或品牌"><option value="">所有設計師</option><option value="fav">我嘅收藏</option><option value="own">the cloudlings 原創</option><optgroup label="設計師">${DESIGNERS.map((d) => `<option value="d:${esc(d)}">${esc(d)}</option>`).join('')}</optgroup><optgroup label="品牌">${BRANDS.map((d) => `<option value="b:${esc(d)}">${esc(d)}</option>`).join('')}</optgroup></select></div><div class="chips"><button data-c="">全部</button>${CATS.map(([k, n]) => `<button data-c="${k}">${n}</button>`).join('')}</div><div class="scroll"><div class="grid"></div></div><div id="info"></div>`;
  const inp = $('input', p), se = $('select', p); inp.value = Q.q; se.value = Q.who; inp.oninput = () => { Q.q = inp.value; if (Q.q) Q.cat = ''; grid(); }; se.onchange = () => { Q.who = se.value; if (Q.who) Q.cat = ''; grid(); }; $$('.chips button', p).forEach((b) => (b.onclick = () => { Q.cat = b.dataset.c; $('.scroll', p).scrollTop = 0; grid(); }));
  $('.grid', p).onclick = (e) => { const f = e.target.closest('.fav'), t = e.target.closest('.tile'); if (!t) return; const id = t.dataset.id; if (f) { const i = S.fav.indexOf(id); i < 0 ? S.fav.push(id) : S.fav.splice(i, 1); f.classList.toggle('on', i < 0); sfx('pick'); return save(); } cur = id; $$('.tile', p).forEach((q) => q.classList.toggle('on', q === t)); info(); last.moved = last.moved && !mobile; startPlace(id, curV[id] || 0); };
  function grid() {
    const w = Q.q.trim().toLowerCase(); const L = ITEMS.filter((i) => (!Q.cat || i.cat === Q.cat) && (!w || `${i.name} ${i.designer} ${i.brand} ${CATN[i.cat]} ${i.year}`.toLowerCase().includes(w)) && (!Q.who || (Q.who === 'fav' ? S.fav.includes(i.id) : Q.who === 'own' ? i.own : Q.who[0] === 'd' ? i.designer === Q.who.slice(2) : i.brand === Q.who.slice(2)))); $$('.chips button', p).forEach((b) => b.classList.toggle('on', b.dataset.c === Q.cat)); queue.length = 0; io?.disconnect();
    $('.grid', p).innerHTML = L.map((i) => `<div class="tile ${i.id === cur ? 'on' : ''}" data-id="${i.id}" role="button" tabindex="0"><img alt="" src="data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw=="><button class="fav ${S.fav.includes(i.id) ? 'on' : ''}" aria-label="收藏">${ic(IC.heart)}</button><span>${esc(i.name)}</span><em>${fmt(i.price)} ✦</em></div>`).join('') || `<p style="grid-column:1/-1;color:var(--soft)">搵唔到。試下打設計師嘅姓，例如 Noguchi 或者 Panton。</p>`;
    io = new IntersectionObserver((es) => es.forEach((q) => { if (q.isIntersecting) { io.unobserve(q.target); const id = q.target.dataset.id; wantThumb($('img', q.target), `i|${id}|${curV[id] || 0}`); } }), { root: $('.scroll', p), rootMargin: '160px' }); $$('.tile', p).forEach((t) => { io.observe(t); t.onkeydown = (e) => { if (e.key === 'Enter' && e.target === t) t.click(); }; });
  }
  function info() { const e = $('#info', p), i = BY[cur]; if (!i) { e.innerHTML = '<p style="margin:0">揀一件，就會跟住你隻手飛出嚟。</p>'; return; } const v = curV[cur] || 0; e.innerHTML = `<h3>${esc(i.name)}</h3><p>${esc(i.own ? 'the cloudlings 原創' : `${i.designer}，${i.brand}，${i.year}`)}<br><span style="color:var(--ink);font-weight:600">${fmt(i.price)} ✦</span>，魅力 +${i.charm}</p>${i.note ? `<p class="n">${esc(i.note)}</p>` : ''}${i.finishes.length > 1 ? swatches(i.finishes, v) : ''}`; $$('.sw button', e).forEach((b) => (b.onclick = () => { curV[cur] = +b.dataset.v; info(); const t = $(`.tile[data-id="${cur}"] img`, p); if (t) wantThumb(t, `i|${cur}|${curV[cur]}`); if (ghost?.it?.i === cur) act('v', curV[cur]); else startPlace(cur, curV[cur]); })); }
  grid(); info();
}
function pBuild(p) {
  const nl = G.LAND[S.land + 1]; p.innerHTML = `${head('建築', '撳鎮上嘅屋可以搬同換色')}<div class="scroll">${nl ? `<div class="row"><div class="g"><b>擴大個島</b><small>而家 ${G.half() * 2} × ${G.half() * 2} 米，下一級 ${G.half() * 2 + 8} × ${G.half() * 2 + 8} 米</small></div><button class="btn" data-land>${fmt(nl)} ✦</button></div>` : ''}<div class="grid" style="grid-template-columns:1fr 1fr;margin-top:12px">${BLIST.map((b, i) => `<button class="tile" data-b="${b.id}"><img alt="" data-k="b|${b.id}|${i % BCOLS.length}"><span>${b.zh}</span><em style="line-height:1.45">${b.desc}<br><b style="color:var(--ink);font-weight:600">${b.price ? fmt(b.price) + ' ✦' : '免費'}</b>，每次探訪 ${b.pay}+</em></button>`).join('')}</div></div>`;
  $$('img', p).forEach((i) => wantThumb(i, i.dataset.k)); $$('[data-b]', p).forEach((b) => (b.onclick = () => startBuild(b.dataset.b))); const l = $('[data-land]', p); if (l) l.onclick = () => { if (!S.free && S.money < nl) { toast(`仲差 ${fmt(nl - S.money)} ✦`); return sfx('no'); } if (!S.free) S.money -= nl; S.land++; undo.length = 0; cancelEdit(); buildGround(); loadPlace(); sfx('open'); toast('個島變大咗'); renderHud(); renderPanel(); save(); };
}
const urls = new Map(), dataUrl = (k, f) => { if (!urls.has(k)) { const c = f(), s = document.createElement('canvas'); s.width = s.height = 128; s.getContext('2d').drawImage(c, 0, 0, 128, 128); urls.set(k, s.toDataURL('image/jpeg', 0.85)); } return urls.get(k); };
function pPaint(p) {
  const c = G.roomCost(here), [w, d] = dim(); p.innerHTML = `${head('裝修', BUILD[here.t].zh)}<div class="scroll">${c ? `<div class="row"><div class="g"><b>擴建房間</b><small>而家 ${w} × ${d} 米，擴建後 ${w + 1.5} × ${d + 1.5} 米</small></div><button class="btn" data-up>${fmt(c)} ✦</button></div>` : ''}<div class="sec">牆身油漆</div><div class="mats">${PAINTS.map((q, i) => `<button data-p="${i}" class="${here.paint === i ? 'on' : ''}"><i style="background:${q[2]}"></i>${q[0]}<br>${q[1]}</button>`).join('')}</div><div class="sec">牆身紋理</div><div class="mats">${Object.entries(PATTERNS).map(([k, q]) => `<button data-w="${k}" class="${here.pat === k ? 'on' : ''}"><i style="background-image:url(${dataUrl('w' + k + here.paint, () => wallCanvas(PAINTS[here.paint][2], k))})"></i>${q[0]}</button>`).join('')}</div><div class="sec">地板</div><div class="mats">${Object.entries(FLOORS).map(([k, q]) => `<button data-f="${k}" class="${here.floor === k ? 'on' : ''}"><i style="background-image:url(${dataUrl('f' + k, () => floorCanvas(k))})"></i>${q[0]}</button>`).join('')}</div><p style="font-size:12px;color:var(--soft);margin:16px 0 0">油漆名參考 Farrow &amp; Ball 色卡，螢幕顏色只係近似。裝修全部免費，隨便試。</p></div>`;
  const ch = (k, v) => { here[k] = v; buildRoom(); shadow(); sfx('place'); renderPanel(); save(); }; $$('[data-p]', p).forEach((b) => (b.onclick = () => ch('paint', +b.dataset.p))); $$('[data-w]', p).forEach((b) => (b.onclick = () => ch('pat', b.dataset.w))); $$('[data-f]', p).forEach((b) => (b.onclick = () => ch('floor', b.dataset.f)));
  const u = $('[data-up]', p); if (u) u.onclick = () => { if (!S.free && S.money < c) { toast(`仲差 ${fmt(c - S.money)} ✦`); return sfx('no'); } if (!S.free) S.money -= c; const [w0, d0] = dim(); here.lv++; const [w1, d1] = dim(); void w0; void d0; undo.length = 0; loadPlace(); C.dist = Math.max(w1, d1) * 1.95 + 2; sfx('open'); toast('房間變大咗'); renderHud(); renderPanel(); save(); };
}
const face = (l, s = 104) => dataUrl(`c${l.sp}${l.bow}${l.acc}`, () => portrait(l, s * 1.5));
function pWish(p) {
  p.innerHTML = `${head('居民嘅願望', `已實現 ${S.done} 個`)}<div class="scroll">${S.wishes.map((w) => { const r = S.res.find((q) => q.id === w.by) || S.res[0], [a, b] = G.progress(w); return `<div class="row"><img alt="" src="${face(r)}"><div class="g"><b>${esc(G.wishText(w))}</b><small>${esc(r.name)}，${a}/${b}，報酬 ${fmt(w.gift)} ✦</small><div class="bar"><i style="width:${a / b * 100}%"></i></div></div>${a >= b ? `<button class="btn" data-ok="${w.id}">實現</button>` : w.k === 'item' ? `<button class="btn lt" data-see="${w.i}">睇下</button>` : `<button class="x" data-skip="${w.id}" title="換一個" aria-label="換一個">${ic(IC.rr)}</button>`}</div>`; }).join('')}<p style="font-size:12.5px;color:var(--soft)">願望唔限時，慢慢嚟。擺得愈多樣、愈靚，魅力愈高，就會有愈多 Cloudling 飄嚟住。</p></div>`;
  $$('[data-ok]', p).forEach((b) => (b.onclick = () => { const w = S.wishes.find((q) => q.id === +b.dataset.ok); earn(w.gift); S.wishes.splice(S.wishes.indexOf(w), 1); S.done++; G.fillWishes(); sfx('star'); toast(`願望成真，收到 ${fmt(w.gift)} ✦`); told.delete(w.id); renderPanel(); renderHud(); save(); }));
  $$('[data-skip]', p).forEach((b) => (b.onclick = () => { S.wishes = S.wishes.filter((q) => q.id !== +b.dataset.skip); G.fillWishes(); renderPanel(); save(); })); $$('[data-see]', p).forEach((b) => (b.onclick = () => { cur = b.dataset.see; Object.assign(Q, { cat: BY[cur].cat, q: '', who: '' }); setTab('shop'); $(`.tile[data-id="${cur}"]`)?.scrollIntoView({ block: 'center' }); }));
}
function pFolk(p) { const L = S.res, w = (a) => (a.loc ? BUILD[byId(a.loc)?.t]?.zh || '散步中' : '散步中'); p.innerHTML = `${head('居民', `${L.length} 位鄰居，可以住到 ${G.cap()} 位`)}<div class="scroll"><div class="row"><img alt="" src="${face(S.me)}"><div class="g"><b>${esc(S.me.name || SPECIES[S.me.sp])}</b><small>呢位就係你</small></div><button class="btn lt" data-me>換造型</button></div>${folk.map((a, i) => `<div class="row"><img alt="" src="${face(a.d)}"><div class="g"><b>${esc(a.d.name)}</b><small>${kindOf(a.d.sp)}，${w(a)}，探訪過 ${a.d.visits} 次<br>最愛 ${esc(BY[a.d.fav]?.name || '')}</small></div>${a.loc === (here ? here.id : 0) ? `<button class="btn lt" data-go="${i}">搵佢</button>` : ''}</div>`).join('')}</div>`; $('[data-me]', p).onclick = () => setTab('set'); $$('[data-go]', p).forEach((b) => (b.onclick = () => { const a = folk[+b.dataset.go]; setTab(null); follow = false; C.x = a.x; C.z = a.z; C.dist = here ? 9 : 16; talk(a); me.path = []; me.state = 'idle'; })); }
function pSet(p) {
  const seg = (k, v, o) => `<div class="seg" data-k="${k}">${o.map(([a, n]) => `<button data-v="${a}" class="${String(v) === String(a) ? 'on' : ''}">${n}</button>`).join('')}</div>`;
  p.innerHTML = `${head('設定')}<div class="scroll"><div class="sec">你嘅 Cloudling</div><div class="row"><img alt="" style="width:92px;height:92px" src="${face(S.me)}"><div class="g"><input class="fld" style="width:100%;user-select:text;-webkit-user-select:text" maxlength="14" value="${esc(S.me.name)}" placeholder="改個名" aria-label="名"><div style="height:8px"></div>${seg('sp', S.me.sp, Object.entries(SPECIES))}</div></div><div class="sw" data-bow>${Object.entries(BOWS).filter(([k]) => k !== 'none').map(([k, c]) => `<button data-v="${k}" class="${S.me.bow === k ? 'on' : ''}" style="background:${c}" aria-label="${k} 蝴蝶結"></button>`).join('')}<small>蝴蝶結</small></div><div class="chips" style="padding:12px 0 0" data-acc>${ACCS.map((a) => `<button data-v="${a}" class="${S.me.acc === a ? 'on' : ''}">${ACC_NAMES[a]}</button>`).join('')}</div>
<div class="sec">天色</div>${seg('sky', S.sky, [['auto', '自動'], ['day', '日頭'], ['dusk', '黃昏'], ['night', '夜晚']])}<div class="sec">柔焦濃度</div>${seg('haze', S.haze, [[0.35, '清晰'], [1, '霧化'], [1.6, '好夢幻']])}<div class="sec">玩法</div>${seg('free', S.free ? 1 : 0, [[0, '經營模式'], [1, '自由創作（唔使錢）']])}
<div class="sec">存檔</div><p style="font-size:12.500px;color:var(--soft);margin:0 0 9px">遊戲會自動儲存喺呢個瀏覽器。換機或者清除瀏覽資料之前，匯出一份備份。</p><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn lt" data-ex>匯出</button><button class="btn lt" data-im>匯入</button><button class="btn lt" data-rs>重新開始</button></div>
<div class="sec">操作</div><p style="font-size:12.500px;color:var(--soft);margin:0">拖曳轉鏡頭，滾輪縮放，右鍵拖曳平移。WASD 行路，E 出入。佈置時：R 轉 15°，PageUp / PageDown 升降，G 開關格線，C 再買一件，L 開關燈，Delete 賣走，Ctrl+Z 還原。</p></div>`;
  const me2 = () => { me.d = S.me; me.look(); renderPanel(); save(); }; $('input', p).onchange = (e) => { S.me.name = e.target.value.trim(); save(); };
  $$('.seg', p).forEach((s) => $$('button', s).forEach((b) => (b.onclick = () => { const k = s.dataset.k, v = b.dataset.v; if (k === 'sp') { G.playAs(v); folk.forEach((a) => a.look()); return me2(); } if (k === 'sky') S.sky = v; if (k === 'haze') E.setHaze((S.haze = +v)); if (k === 'free') S.free = v === '1'; placeSun(); shadow(); renderPanel(); renderHud(); save(); }))); $$('[data-bow] button', p).forEach((b) => (b.onclick = () => { S.me.bow = b.dataset.v; me2(); })); $$('[data-acc] button', p).forEach((b) => (b.onclick = () => { S.me.acc = b.dataset.v; me2(); }));
  $('[data-ex]', p).onclick = () => { save(); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(S)], { type: 'application/json' })); a.download = 'the-cloudlings-save.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); };
  $('[data-im]', p).onclick = () => { const f = document.createElement('input'); f.type = 'file'; f.accept = '.json,application/json'; f.onchange = async () => { const keep = JSON.stringify(S), t = await f.files[0]?.text(); if (!t) return; if (G.load(t)) { G.save(); leaving = true; location.reload(); } else { G.load(keep); S = G.S; toast('呢個唔係 The Cloudlings 嘅存檔'); } }; f.click(); };
  let arm = false; $('[data-rs]', p).onclick = (e) => { if (!arm) { arm = true; e.target.textContent = '再撳一次，會刪除成個小鎮'; return; } leaving = true; G.wipe(); location.reload(); };
}
let leaving = false; const save = () => { if (!leaving) G.save(); }; const told = new Set();
function checkWishes() { for (const w of S.wishes) { const [a, b] = G.progress(w); if (a >= b && !told.has(w.id)) { told.add(w.id); toast('有個願望可以實現喇'); } } renderHud(); if (tab === 'wish') renderPanel(); }

// ============================ POSTCARDS ============================
function shoot() {
  setTab(null); cancelEdit(); bubs.forEach((b) => b.e.remove()); bubs = []; photo = true; document.body.classList.add('photo'); tickCam(0); [me, ...folk].forEach((a) => a.render(now)); E.draw(now); const W = 1500, HH = 1060, ph = document.createElement('canvas'), M = 60, iw = W - M * 2, ih = HH - M * 2; ph.width = iw; ph.height = ih; const r = iw / ih, cw = canvas.width, ch = canvas.height, sw = Math.min(cw, ch * r), sh = sw / r; ph.getContext('2d').drawImage(canvas, (cw - sw) / 2, (ch - sh) / 2, sw, sh, 0, 0, iw, ih); document.body.classList.remove('photo'); photo = false; sfx('star');
  const mk = (cap) => { const c = document.createElement('canvas'); c.width = W; c.height = HH; const x = c.getContext('2d'); x.fillStyle = '#fdf9ec'; x.fillRect(0, 0, W, HH); x.drawImage(ph, M, M); const g = x.createLinearGradient(0, HH - M - 210, 0, HH - M); g.addColorStop(0, 'rgba(30,85,125,0)'); g.addColorStop(1, 'rgba(30,85,125,.42)'); x.fillStyle = g; x.fillRect(M, HH - M - 210, iw, 210); x.fillStyle = 'rgba(255,252,240,.96)'; x.textAlign = 'center'; x.font = '500 33px Quicksand,"PingFang HK","Microsoft JhengHei",sans-serif'; try { x.letterSpacing = '2px'; } catch { /* older browsers */ } x.fillText(cap, W / 2, HH - M - 52, iw - 80); x.font = '500 17px Quicksand,sans-serif'; x.fillStyle = '#8fa3ad'; x.fillText('@thecloudlings', W / 2, HH - 22); return c.toDataURL('image/png'); };
  const m = document.createElement('div'); m.className = 'modal'; const caps = Object.values(LINES); let cap = caps[(S.shots = (S.shots || 0) + 1) % caps.length]; m.innerHTML = `<div id="card" class="glass" role="dialog" aria-label="明信片"><img alt="你嘅明信片"><div class="caps">${caps.map((c) => `<button>${c}</button>`).join('')}</div><div class="r"><input class="fld" maxlength="80" aria-label="明信片文字"><button class="btn lt" data-c>返去</button><button class="btn" data-s>儲存圖片</button></div></div>`; ui.append(m); const im = $('img', m), inp = $('input', m), draw = () => (im.src = mk(inp.value)); inp.value = cap; document.fonts?.ready.then(draw); draw(); inp.oninput = draw; $$('.caps button', m).forEach((b) => (b.onclick = () => { inp.value = b.textContent; draw(); })); $('[data-c]', m).onclick = closeCard; $('[data-s]', m).onclick = () => { const a = document.createElement('a'); a.href = im.src; a.download = 'cloudlings-postcard.png'; a.click(); };
}
const closeCard = () => $('#card')?.parentElement.remove();

// ============================ BOOT ============================
function intro() {
  const m = document.createElement('div'); m.className = 'modal'; m.id = 'intro'; m.innerHTML = `<div class="in"><h1>the cloudlings</h1><p>揀一位 Cloudling，喺霧濛濛嘅天空上面起一個小鎮。</p><div class="pick">${Object.entries(SPECIES).map(([k, n], i) => `<button data-s="${k}" class="${i ? '' : 'on'}"><canvas width="340" height="340"></canvas>${n}</button>`).join('')}</div><div class="start"><input maxlength="14" placeholder="改個名" aria-label="名"><button class="btn" data-g="0">開始經營</button><button class="btn lt" data-g="1">自由創作</button></div><p style="font-size:13px;margin-top:14px">自由創作唔使用錢，所有家具隨便擺。之後可以喺設定轉返。</p></div>`; ui.append(m); let sp = 'bunny';
  $$('.pick button', m).forEach((b) => { const k = b.dataset.s; paint($('canvas', b).getContext('2d'), 0, 0, 340, { sp: k, bow: { bunny: 'pink', cat: 'blue', dog: 'sage' }[k], acc: 'none' }); b.onclick = () => { sp = k; $$('.pick button', m).forEach((q) => q.classList.toggle('on', q === b)); }; }); $$('[data-g]', m).forEach((b) => (b.onclick = () => { S = G.fresh(sp, $('input', m).value.trim(), b.dataset.g === '1'); m.remove(); initAudio(); start(); save(); }));
}
function start() {
  S = G.S; E.setHaze(S.haze); buildGround(); loadPlace(); me = new Actor(S.me, true); me.x = 0; me.z = 0.9; syncFolk(); folk.forEach((a) => { a.t = Math.random() * 3; }); C.x = cam0.x = 0; C.z = cam0.z = 0; C.dist = 32; cam0.dist = 46; placeSun(); setSound(S.sound); renderHud(); hint();
  away();
}
function away() { // a little stardust collects while the page is closed or in the background
  const gone = (Date.now() - S.last) / 6e4; if (gone > 3 && !S.free) { const v = Math.round(G.rate() * Math.min(gone, 480) * 0.25); if (v > 0) { earn(v); setTimeout(() => toast(`你唔喺度嗰陣，小鎮儲咗 ${fmt(v)} ✦`), 900); } }
}
let prev = performance.now(), acc = 0, slow = 0, sec = 0; const STEP = 1 / 30;
function loop(t) {
  requestAnimationFrame(loop); let dt = Math.min((t - prev) / 1000, 0.25); prev = t; now += dt; if (!S || !me) { E.applyTime(0.2, 'day', false); cam.position.set(0, 6, 30); cam.lookAt(0, 0, 0); E.draw(now); return; }
  acc += dt; let n = 0; while (acc >= STEP && n++ < 8) { acc -= STEP; tickFolk(STEP); tickTown(STEP); } if (n >= 8) acc = 0;
  tickKeys(dt); if (me.state === 'walk' && !me.keyed) me.step(dt, 2.9); if (S.sky === 'auto') S.day = (S.day + dt / 540) % 1; if ((slow -= dt) <= 0) { slow = 4; if (S.sky === 'auto') { placeSun(); shadow(); } }
  if ((sec -= dt) <= 0) { sec = 1; renderHud(); if (lampL.length > 8) E.assignLamps(lampL, C.x, C.z); if ((S.tick = (S.tick || 0) + 1) % 10 === 0) save(); if (S.tip < 3 && me.state === 'walk') { S.tip++; if (S.tip === 3) hint(); } }
  E.applyTime(S.day, S.sky, !!here); tickCam(dt); if (lampsDirty) lamps(); E.tickPuffs(now); tickStars(now); for (const a of folk) a.render(now); me.render(now); if (ghost) shadow(); else if (drag) shadow();
  pumpThumbs(); E.draw(now); tickBubs(); tickAct();
}
addEventListener('resize', E.resize); addEventListener('visibilitychange', () => { if (!S || !me) return; if (document.hidden) save(); else { away(); save(); } }); addEventListener('pagehide', () => S && save());
E.resize(); buildUI(); if (G.load()) start(); else { ui.querySelectorAll('#hud,#dock,#mark').forEach((e) => e.classList.add('hide')); const s0 = start; void s0; intro(); const ob = new MutationObserver(() => { if (!$('#intro')) { ui.querySelectorAll('#hud,#dock,#mark').forEach((e) => e.classList.remove('hide')); ob.disconnect(); } }); ob.observe(ui, { childList: true }); }
requestAnimationFrame(loop);
if (location.hash === '#test') window.__t = { G, E, get S() { return S; }, get me() { return me; }, get folk() { return folk; }, get here() { return here; }, get rt() { return rt; }, get rb() { return rb; }, get sel() { return sel; }, get ghost() { return ghost; }, C, cam0, travel, setTab, startPlace, startBuild, commit, select, act, moveItem, doUndo, ITEMS, BY, BLIST, proj, V3, shoot, loadPlace, tickFolk, tickTown, R, items };
