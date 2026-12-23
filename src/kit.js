// Modelling kit: a tiny DSL that turns a few lines into a merged, cached 3D model.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { getTexture } from './textures.js';

const V = (a) => new THREE.Vector3(a[0], a[1], a[2]);
const PI = Math.PI;

// ---------- materials ----------
export const NAMED = {
  oak: 'wood:#dcb98d', beech: 'wood:#e8cca2', birch: 'wood:#efdcb9', walnut: 'wood:#80573e', teak: 'wood:#b98352',
  cherry: 'wood:#b8714c', ebony: 'wood:#38322f', ash: 'wood:#ead6b5', rosewood: 'wood:#6a3b2c', whitewood: 'wood:#f3ecdf',
  chrome: 'metal:#e9edf0', steel: 'metal:#c3c9cd', brass: 'metal:#e2bb6c', copper: 'metal:#dc9670', gold: 'metal:#ecc675', gun: 'metal:#5b5d63',
  black: 'matte:#2f2d32', white: 'gloss:#fbf8f1', offwhite: 'matte:#f4eee0', grey: 'matte:#a5a5a6', blackleather: 'leather:#2d2a2b',
  cognac: 'leather:#b16a3c', cream: 'fabric:#f3ead2', boucle: 'fabric:#f5efe2', glass: 'glass:#dff0f2', smoke: 'glass:#6d6a70',
  marble: 'tex:marble', marbleblack: 'tex:marbleblack', travertine: 'tex:travertine', cane: 'tex:cane', cord: 'tex:cord',
  leaf: 'matte:#8fb08a', leafdark: 'matte:#6c9474', soil: 'matte:#7b6152', terracotta: 'matte:#d99272', paper: 'glow:#fff4d8',
};
export const glowMats = new Set(), charm = {};
export const env = { night: 0 };
const cache = new Map();
export function mat(key) {
  key = NAMED[key] || key;
  if (cache.has(key)) return cache.get(key);
  const [kind, val] = key.split(':');
  const o = { side: THREE.DoubleSide };
  let m;
  const c = val && val[0] === '#' ? new THREE.Color(val) : new THREE.Color('#fff');
  const std = (r, me = 0, x = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: me, ...o, ...x });
  if (kind === 'metal') m = std(0.24, 0.92);
  else if (kind === 'gloss') m = std(0.22);
  else if (kind === 'leather') m = std(0.48);
  else if (kind === 'wood') m = std(0.62);
  else if (kind === 'glass') m = std(0.05, 0.1, { transparent: true, opacity: 0.32, depthWrite: false });
  else if (kind === 'acryl') m = std(0.08, 0.05, { transparent: true, opacity: 0.55, depthWrite: false });
  else if (kind === 'mirror') m = std(0.04, 1);
  else if (kind === 'tex') m = std(val.startsWith('marble') ? 0.25 : 0.85, 0, { map: getTexture(val) });
  else if (kind === 'fuzz') {
    m = std(1, 0, { transparent: true, depthWrite: false, side: THREE.FrontSide });
    m.onBeforeCompile = (s) => {
      s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>',
        `float nv = clamp(dot(normalize(vNormal), normalize(vViewPosition)),0.,1.); diffuseColor.a *= smoothstep(0.05,0.8,nv)*0.75;
         #include <opaque_fragment>`);
    };
  } else if (kind === 'glow') {
    m = std(0.9, 0); m.emissive = c.clone().lerp(new THREE.Color('#ffcf86'), 0.2); m.userData.glow = 1; glowMats.add(m);
  } else if (kind === 'window') { // building windows: lit only at night
    m = std(0.4); m.color.set('#bfe0ea'); m.emissive = new THREE.Color('#ffd796'); m.userData.window = 1; glowMats.add(m);
  } else m = std(kind === 'fabric' ? 1 : 0.78);
  m.userData.key = key; m.userData.kind = kind;
  cache.set(key, m);
  return m;
}
const offCache = new Map();
export function offMat(m) { // unlit twin of a glow material
  if (!offCache.has(m)) { const n = m.clone(); n.emissive.set('#000'); n.color.multiplyScalar(0.93); offCache.set(m, n); }
  return offCache.get(m);
}
export function setNight(n) {
  env.night = n;
  for (const m of glowMats) m.emissiveIntensity = m.userData.window ? n * 1.15 : 0.35 + n * 0.75;
}

// ---------- builder ----------
export class Kit {
  constructor() { this.G = THREE; this.parts = new Map(); this.lights = []; this.m = new THREE.Matrix4(); }
  add(g, mt, x = 0, y = 0, z = 0, o = {}) {
    const s = o.s || 1;
    const M = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(o.rx || 0, o.ry || 0, o.rz || 0, o.ord || 'XYZ')),
      new THREE.Vector3((o.sx || 1) * s, (o.sy || 1) * s, (o.sz || 1) * s));
    M.premultiply(this.m);
    if (g.index) g = g.toNonIndexed();
    g.applyMatrix4(M);
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    g.morphAttributes = {};
    mt = NAMED[mt] || mt;
    if (!this.parts.has(mt)) this.parts.set(mt, []);
    this.parts.get(mt).push(g);
    return this;
  }
  at(x, y, z, o, fn) {
    const old = this.m.clone(), s = o.s || 1;
    this.m.multiply(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(o.rx || 0, o.ry || 0, o.rz || 0, o.ord || 'XYZ')), new THREE.Vector3(s, s, s)));
    fn(); this.m = old; return this;
  }
  // y = bottom of the box
  box(m, w, h, d, x = 0, y = 0, z = 0, o = {}) {
    const mn = Math.min(w, h, d), r = o.r ?? (mn > 0.03 ? Math.min(0.012, mn / 4) : 0);
    return this.add(r ? new RoundedBoxGeometry(w, h, d, o.seg || 2, Math.min(r, mn / 2 - 1e-4)) : new THREE.BoxGeometry(w, h, d), m, x, y + h / 2, z, o);
  }
  cush(m, w, h, d, x = 0, y = 0, z = 0, o = {}) { return this.box(m, w, h, d, x, y, z, { r: Math.min(w, h, d) * (o.k || 0.42), seg: 4, ...o }); }
  // vertical cylinder, y = bottom
  cyl(m, rt, rb, h, x = 0, y = 0, z = 0, o = {}) { return this.add(new THREE.CylinderGeometry(rt, rb, h, o.seg || 28, 1, !!o.open), m, x, y + h / 2, z, o); }
  sph(m, r, x = 0, y = 0, z = 0, o = {}) {
    return this.add(new THREE.SphereGeometry(r, o.seg || 28, o.seg ? Math.ceil(o.seg * 0.7) : 18, o.p0 || 0, o.p1 ?? PI * 2, o.t0 || 0, o.t1 ?? PI), m, x, y, z, o);
  }
  tor(m, R, r, x = 0, y = 0, z = 0, o = {}) { return this.add(new THREE.TorusGeometry(R, r, o.rs || 10, o.seg || 40, o.arc || PI * 2), m, x, y, z, o); }
  ring(m, R, r, x, y, z, o = {}) { return this.tor(m, R, r, x, y, z, { rx: PI / 2, ...o }); }
  rod(m, r, p, q, r2 = r) {
    const a = V(p), b = V(q), d = b.clone().sub(a), L = d.length();
    const g = new THREE.CylinderGeometry(r2, r, L, 10);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
    const c = a.add(b).multiplyScalar(0.5);
    return this.add(g, m, c.x, c.y, c.z);
  }
  tube(m, r, pts, o = {}) {
    const c = new THREE.CatmullRomCurve3(pts.map(V), !!o.closed, 'centripetal');
    return this.add(new THREE.TubeGeometry(c, o.n || pts.length * 10, r, o.rs || 8, !!o.closed), m);
  }
  // straight runs with rounded corners (tubular steel)
  bend(m, r, pts, rad = 0.05, closed = false) {
    const P = pts.map(V), path = new THREE.CurvePath(), n = P.length;
    const corner = (i) => {
      const p = P[i], a = P[(i - 1 + n) % n], b = P[(i + 1) % n];
      const da = a.clone().sub(p), db = b.clone().sub(p);
      const k = Math.min(rad, da.length() / 2.01, db.length() / 2.01);
      return [p.clone().add(da.normalize().multiplyScalar(k)), p, p.clone().add(db.normalize().multiplyScalar(k))];
    };
    let prev = closed ? corner(0)[2] : P[0];
    const first = prev;
    for (let i = 1; i < (closed ? n : n - 1); i++) { const c = corner(i); path.add(new THREE.LineCurve3(prev, c[0])); path.add(new THREE.QuadraticBezierCurve3(...c)); prev = c[2]; }
    if (closed) { const c = corner(0); path.add(new THREE.LineCurve3(prev, c[0])); path.add(new THREE.QuadraticBezierCurve3(c[0], c[1], first)); }
    else path.add(new THREE.LineCurve3(prev, P[n - 1]));
    return this.add(new THREE.TubeGeometry(path, n * 14, r, 8, closed), m);
  }
  lathe(m, pts, x = 0, y = 0, z = 0, o = {}) {
    let p = pts.map((a) => new THREE.Vector2(Math.max(a[0], 0.0001), a[1]));
    if (o.smooth) p = new THREE.SplineCurve(p).getPoints(pts.length * 6).map((v) => (v.x = Math.max(v.x, 0.0001), v));
    return this.add(new THREE.LatheGeometry(p, o.seg || 36, o.p0 || 0, o.p1 ?? PI * 2), m, x, y, z, o);
  }
  shape(pts, curve) {
    if (pts instanceof THREE.Shape) return pts;
    if (curve) return new THREE.Shape(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], p[1], 0)), true).getPoints(pts.length * 8).map((v) => new THREE.Vector2(v.x, v.y)));
    return new THREE.Shape(pts.map((p) => new THREE.Vector2(p[0], p[1])));
  }
  // 2D outline in XY extruded along Z (centred)
  ext(m, pts, t, x = 0, y = 0, z = 0, o = {}) {
    const b = o.bevel || 0;
    const g = new THREE.ExtrudeGeometry(this.shape(pts, o.curve), { depth: Math.max(t - 2 * b, 0.001), bevelEnabled: !!b, bevelSize: b, bevelThickness: b, bevelSegments: 3, curveSegments: 20 });
    g.translate(0, 0, -(t - 2 * b) / 2);
    return this.add(g, m, x, y, z, o);
  }
  // horizontal slab from an outline in XZ, y = bottom
  slab(m, pts, t, x = 0, y = 0, z = 0, o = {}) { return this.ext(m, pts, t, x, y + t / 2, z, { rx: PI / 2, ...o }); }
  // free parametric surface with thickness. f(u,v)->[x,y,z], u,v in 0..1
  surf(m, f, nu = 20, nv = 24, t = 0.014) {
    const A = [], P = [], idx = [], uv = [];
    const e = 1e-3;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const u = i / nu, v = j / nv, p = V(f(u, v));
      const du = V(f(Math.min(u + e, 1), v)).sub(V(f(Math.max(u - e, 0), v))), dv = V(f(u, Math.min(v + e, 1))).sub(V(f(u, Math.max(v - e, 0))));
      const n = du.cross(dv); if (n.lengthSq() < 1e-14) n.set(0, 1, 0); n.normalize();
      const q = t > 0.03 ? t * Math.sqrt(Math.max(0.02, (1 - Math.abs(2 * u - 1) ** 6) * (1 - Math.abs(2 * v - 1) ** 9))) : t; // upholstery gets rolled edges
      P.push([p.clone().addScaledVector(n, q / 2), p.clone().addScaledVector(n, -q / 2)]); A.push([u, v]);
    }
    const pos = [], W = nu + 1, N = P.length;
    for (const s of [0, 1]) for (let i = 0; i < N; i++) { pos.push(P[i][s].x, P[i][s].y, P[i][s].z); uv.push(...A[i]); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const a = j * W + i, b = a + 1, c = a + W, d = c + 1;
      idx.push(a, b, d, a, d, c, N + a, N + d, N + b, N + a, N + c, N + d);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    this.add(g, m);
    if (t > 0.004) { // rim
      const rim = []; for (let i = 0; i < nu; i++) rim.push(i); for (let j = 0; j < nv; j++) rim.push(j * W + nu);
      for (let i = nu; i > 0; i--) rim.push(nv * W + i); for (let j = nv; j > 0; j--) rim.push(j * W);
      const rp = [], ri = [], ru = [];
      rim.forEach((q) => { rp.push(...P[q][0].toArray(), ...P[q][1].toArray()); ru.push(0, 0, 0, 0); });
      for (let i = 0; i < rim.length; i++) { const a = i * 2, b = ((i + 1) % rim.length) * 2; ri.push(a, a + 1, b, b, a + 1, b + 1); }
      const h = new THREE.BufferGeometry(); h.setAttribute('position', new THREE.Float32BufferAttribute(rp, 3)); h.setAttribute('uv', new THREE.Float32BufferAttribute(ru, 2)); h.setIndex(ri); h.computeVertexNormals();
      this.add(h, m);
    }
    return this;
  }
  // moulded seat shell. rows from front lip to top: [y, z, halfWidth, sideLiftY, sidePushZ]
  seat(m, rows, o = {}) {
    const n = rows.length - 1, pw = o.pow || 2;
    const samp = (v, c) => {
      const f = v * n, i = Math.min(Math.floor(f), n - 1), t = f - i;
      const g = (k) => rows[Math.max(0, Math.min(n, k))][c] || 0;
      const a = g(i - 1), b = g(i), d = g(i + 1), e = g(i + 2);
      return 0.5 * (2 * b + (d - a) * t + (2 * a - 5 * b + 4 * d - e) * t * t + (3 * b - a - 3 * d + e) * t * t * t);
    };
    return this.surf(m, (u, v) => {
      const s = u * 2 - 1, q = Math.pow(Math.abs(s), pw);
      return [s * Math.max(samp(v, 2), 0.002), samp(v, 0) + q * samp(v, 3), samp(v, 1) + q * samp(v, 4)];
    }, o.nu || 18, o.nv || n * 7, o.t ?? 0.014);
  }
  legs(m, r1, r2, w, d, h, sp = 0, y = 0) { // r1 top, r2 bottom
    for (const a of [-1, 1]) for (const b of [-1, 1]) this.rod(m, r2, [a * (w / 2 + sp), y, b * (d / 2 + sp)], [a * w / 2, y + h, b * d / 2], r1);
    return this;
  }
  star(m, R, t, x, y, z, o = {}) { // puffy star facing +z
    const p = []; for (let i = 0; i < 10; i++) { const a = PI / 2 + i * PI / 5, r = i % 2 ? R * 0.56 : R; p.push([Math.cos(a) * r, Math.sin(a) * r]); }
    return this.ext(m, p, t, x, y, z, { curve: true, bevel: t * 0.42, ...o });
  }
  heart(m, R, t, x, y, z, o = {}) {
    const s = new THREE.Shape(); s.moveTo(0, -R); s.bezierCurveTo(-R * 1.7, R * 0.1, -R * 0.9, R * 1.3, 0, R * 0.5); s.bezierCurveTo(R * 0.9, R * 1.3, R * 1.7, R * 0.1, 0, -R);
    return this.ext(m, s, t, x, y, z, { bevel: t * 0.4, ...o });
  }
  plane(m, w, h, x = 0, y = 0, z = 0, o = {}) { return this.add(new THREE.PlaneGeometry(w, h), m, x, y, z, o); }
  mat2(m, w, d, y = 0.012, round = false) { return this.add(round ? new THREE.CircleGeometry(w / 2, 48) : new THREE.PlaneGeometry(w, d), m, 0, y, 0, { rx: -PI / 2 }); }
  // soft-edged ball: opaque core and feathered shell
  fuzz(hex, r, x, y, z, o = {}) { this.sph('fabric:' + hex, r * 0.88, x, y, z, { seg: 18, ...o }); return this.sph('fuzz:' + hex, r * 1.12, x, y, z, { seg: 18, ...o }); }
  leafs(m, n, R, len, y, o = {}) { // ring of arching leaves
    for (let i = 0; i < n; i++) {
      const a = i / n * PI * 2 + (o.ph || 0), up = o.up ?? 0.5, w = o.w || 0.06;
      this.at(0, y, 0, { ry: a }, () => this.surf(m, (u, v) => {
        const s = (u * 2 - 1) * w * Math.sin(Math.pow(v, 0.7) * PI) + 0.0001;
        return [s, Math.sin(v * PI * (o.arch || 0.62)) * len * up - Math.abs(s) * 0.4, R + v * len * (o.out ?? 0.8)];
      }, 4, 8, 0));
    }
    return this;
  }
  light(x, y, z, i = 1, color = '#ffd9a0') { const p = new THREE.Vector3(x, y, z).applyMatrix4(this.m); this.lights.push({ x: p.x, y: p.y, z: p.z, i, color }); return this; }
  finish() {
    const meshes = []; const bb = new THREE.Box3();
    for (const [key, gs] of this.parts) {
      const g = gs.length > 1 ? mergeGeometries(gs, false) : gs[0];
      g.computeBoundingBox(); g.computeBoundingSphere(); bb.union(g.boundingBox); meshes.push({ g, m: mat(key), key });
    }
    return { meshes, lights: this.lights, bb };
  }
}

const protos = new Map();
export function proto(key, fn) { if (!protos.has(key)) { const k = new Kit(); fn(k); protos.set(key, k.finish()); } return protos.get(key); }
export function instance(p, on = true, shadow = true) {
  const g = new THREE.Group();
  for (const { g: geo, m } of p.meshes) {
    const me = new THREE.Mesh(geo, m.userData.glow && !on ? offMat(m) : m);
    const k = m.userData.kind; me.castShadow = shadow && !['glass', 'fuzz', 'acryl', 'glow'].includes(k); me.receiveShadow = k !== 'glow' && k !== 'fuzz';
    me.userData.lit = m; g.add(me);
  }
  return g;
}
export function setLit(g, on) { g.traverse((o) => { if (o.isMesh && o.userData.lit?.userData.glow) o.material = on ? o.userData.lit : offMat(o.userData.lit); }); }
