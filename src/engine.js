// Renderer, dreamy post-processing, sky, day cycle, lamp pool, billboards.
import * as THREE from 'three';
import { setNight, env } from './kit.js';
import { puffTexture, haloTexture, rng } from './textures.js';

export const scene = new THREE.Scene();
export const canvas = document.getElementById('c');
export const R = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap; R.shadowMap.autoUpdate = false; R.autoClear = true;
export const cam = new THREE.PerspectiveCamera(28, 1, 0.5, 400);
export const mobile = matchMedia('(pointer:coarse)').matches;
export const view = { w: 1, h: 1, dpr: 1 };

// --- post: soft-focus bloom, grain, vignette ---
const FS = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), qs = new THREE.Scene(); quad.frustumCulled = false; qs.add(quad);
const VS = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
const sm = (u, f) => new THREE.ShaderMaterial({ uniforms: u, vertexShader: VS, fragmentShader: f, depthTest: false, depthWrite: false });
const blurM = sm({ t: { value: null }, d: { value: new THREE.Vector2() } }, 'varying vec2 v;uniform sampler2D t;uniform vec2 d;void main(){vec4 c=texture2D(t,v)*.227;c+=(texture2D(t,v+d*1.385)+texture2D(t,v-d*1.385))*.316;c+=(texture2D(t,v+d*3.231)+texture2D(t,v-d*3.231))*.0703;gl_FragColor=min(c,vec4(4.));}');
const compM = sm({ t: { value: null }, b: { value: null }, b2: { value: null }, time: { value: 0 }, haze: { value: 1 }, night: { value: 0 }, asp: { value: 1 } }, `varying vec2 v;uniform sampler2D t,b,b2;uniform float time,haze,night,asp;
float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
void main(){vec3 c=texture2D(t,v).rgb;vec3 s=texture2D(b,v).rgb;vec3 w=texture2D(b2,v).rgb;vec2 q=(v-.5)*vec2(min(asp,1.6),1.);float e=smoothstep(.28,.85,length(q));
c=mix(c,s,(.1+.42*e)*haze);
c+=max(w-vec3(.72-night*.5),0.)*(.22+night*.45)*haze;
c=mix(c,max(c,w),.07*haze);
c*=1.-e*(.05+.12*night);
c=mix(c,vec3(.7)+.3*(1.-exp(-(c-.7)/.3)),step(.7,c));
c=pow(max(c,0.),vec3(1./2.2));
c+=(h(gl_FragCoord.xy+fract(time)*61.)-.5)*.042;
gl_FragColor=vec4(c,1.);}`);
let rt, a1, b1, a2, b2;
const mk = (w, h, s = 0, d = false) => new THREE.WebGLRenderTarget(Math.max(1, w | 0), Math.max(1, h | 0), { type: THREE.HalfFloatType, samples: s, depthBuffer: d });
export function resize() {
  const w = innerWidth, h = innerHeight, dpr = Math.min(devicePixelRatio || 1, mobile ? 1.6 : 1.75); Object.assign(view, { w, h, dpr }); R.setPixelRatio(dpr); R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix();
  [rt, a1, b1, a2, b2].forEach((x) => x?.dispose()); const W = w * dpr, H = h * dpr; rt = mk(W, H, 4, true); const k = 3 * dpr; a1 = mk(W / k, H / k); b1 = mk(W / k, H / k); a2 = mk(W / k / 3, H / k / 3); b2 = mk(W / k / 3, H / k / 3); compM.uniforms.asp.value = w / h;
}
const pass = (m, to) => { quad.material = m; R.setRenderTarget(to); R.render(qs, FS); };
const blur = (src, dst, tmp, r = 1) => { blurM.uniforms.t.value = src.texture; blurM.uniforms.d.value.set(r / dst.width, 0); pass(blurM, tmp); blurM.uniforms.t.value = tmp.texture; blurM.uniforms.d.value.set(0, r / dst.height); pass(blurM, dst); };
export function draw(t) {
  const sh = R.shadowMap.needsUpdate; R.setRenderTarget(rt); R.render(scene, cam); void sh;
  blur(rt, a1, b1, 1); blur(a1, a1, b1, 1.3); blur(a1, a2, b2, 1); blur(a2, a2, b2, 1.4); blur(a2, a2, b2, 2.2);
  const u = compM.uniforms; u.t.value = rt.texture; u.b.value = a1.texture; u.b2.value = a2.texture; u.time.value = t % 10; u.night.value = env.night; pass(compM, null);
}
export const setHaze = (v) => (compM.uniforms.haze.value = v);

// --- sky backdrop: the radial glow from the greeting cards ---
const skyM = new THREE.ShaderMaterial({ uniforms: { a: { value: new THREE.Color() }, b: { value: new THREE.Color() }, s: { value: 0 }, asp: { value: 1 } }, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,1.,1.);}', depthTest: false, depthWrite: false,
  fragmentShader: `varying vec2 v;uniform vec3 a,b;uniform float s,asp;float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
void main(){vec2 q=(v-vec2(.5,.54))*vec2(min(asp,1.5),1.);float d=smoothstep(0.,.85,length(q));vec3 c=mix(a,b,d);vec2 g=v*vec2(26.*asp,26.);vec2 i=floor(g);float r=h(i);vec2 p=vec2(h(i+3.1),h(i+7.7))*.6+.2;float st=smoothstep(.09,.0,length(fract(g)-p))*step(.86,r);c+=vec3(1.,.93,.75)*st*s*d;gl_FragColor=vec4(c,1.);}` });
const sky = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), skyM); sky.frustumCulled = false; sky.renderOrder = -30; scene.add(sky);

// --- lights ---
export const hemi = new THREE.HemisphereLight('#fff', '#d8c8b0', 1); scene.add(hemi);
export const sun = new THREE.DirectionalLight('#fff', 1); sun.castShadow = true; sun.shadow.mapSize.set(mobile ? 1024 : 2048, mobile ? 1024 : 2048); sun.shadow.radius = 5; sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; scene.add(sun, sun.target);
{ const es = new THREE.Scene(); const g = new THREE.Mesh(new THREE.SphereGeometry(10, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 p;void main(){float y=p.y;vec3 c=mix(vec3(.95,.72,.55),vec3(.62,.82,.9),smoothstep(-.25,.45,y));c+=vec3(1.7,1.5,1.2)*smoothstep(.8,.95,dot(p,normalize(vec3(.5,.7,.4))));c*=.55+.45*smoothstep(-1.,.1,y);gl_FragColor=vec4(c,1.);}' })); es.add(g); const pm = new THREE.PMREMGenerator(R); scene.environment = pm.fromScene(es, 0.02).texture; pm.dispose(); }
const POOL = mobile ? 5 : 9, pool = Array.from({ length: POOL }, () => { const l = new THREE.PointLight('#ffd9a0', 0, 7, 1.7); scene.add(l); return l; });
export function assignLamps(list, cx, cz) { // nearest lamps get the real lights, the rest keep their halo
  const L = list.slice().sort((a, b) => ((a.x - cx) ** 2 + (a.z - cz) ** 2) / a.i - ((b.x - cx) ** 2 + (b.z - cz) ** 2) / b.i);
  pool.forEach((p, i) => { const l = L[i]; p.userData.i = l ? l.i : 0; if (l) { p.position.set(l.x, l.y, l.z); p.color.set(l.color); p.distance = l.far || 7; } });
}

// --- day cycle keyed to the three card palettes ---
const C = (h) => new THREE.Color(h);
const K = { day: { a: C('#d3ebdc'), b: C('#4a9cc4'), hs: C('#eaf6f4'), hg: C('#e8d3b4'), hi: 1.42, sc: C('#fff1d6'), si: 1.6, n: 0 }, dusk: { a: C('#ffe0b8'), b: C('#ea9388'), hs: C('#ffe0d2'), hg: C('#e8b49c'), hi: 1.25, sc: C('#ffcf9c'), si: 1.35, n: 0.45 }, night: { a: C('#7dbdd2'), b: C('#17518d'), hs: C('#8db8dc'), hg: C('#5c6f98'), hi: 0.85, sc: C('#a9cdf0'), si: 0.5, n: 1 } };
const KEYS = [[0, 'dusk'], [0.08, 'day'], [0.46, 'day'], [0.56, 'dusk'], [0.66, 'night'], [0.94, 'night'], [1, 'dusk']];
const cur = { a: C('#fff'), b: C('#fff'), hs: C('#fff'), hg: C('#fff'), sc: C('#fff'), hi: 1, si: 1, n: 0 };
export function applyTime(t, mode, indoor) {
  let A, B, f = 0; if (mode !== 'auto') A = B = K[mode]; else { let i = 0; while (i < KEYS.length - 2 && t >= KEYS[i + 1][0]) i++; A = K[KEYS[i][1]]; B = K[KEYS[i + 1][1]]; f = (t - KEYS[i][0]) / (KEYS[i + 1][0] - KEYS[i][0]); f = f * f * (3 - 2 * f); }
  for (const k of ['a', 'b', 'hs', 'hg', 'sc']) cur[k].copy(A[k]).lerp(B[k], f); for (const k of ['hi', 'si', 'n']) cur[k] = A[k] + (B[k] - A[k]) * f;
  skyM.uniforms.a.value.copy(cur.a); skyM.uniforms.b.value.copy(cur.b); skyM.uniforms.s.value = Math.max(0, cur.n - 0.3) * 0.9; skyM.uniforms.asp.value = view.w / view.h;
  hemi.color.copy(cur.hs); hemi.groundColor.copy(cur.hg); hemi.intensity = cur.hi * (indoor ? 0.92 : 1); sun.color.copy(cur.sc); sun.intensity = cur.si * (indoor ? 0.85 : 1); scene.environmentIntensity = 0.42 - cur.n * 0.2;
  setNight(cur.n); for (const p of pool) p.intensity = (p.userData.i || 0) * (indoor ? 1 + cur.n * 4.6 : 0.6 + cur.n * 4);
  puffTint.value.copy(cur.a).lerp(C1, 0.6 - cur.n * 0.3); haloK.value = 0.1 + cur.n * 0.42; return cur;
}
const C1 = C('#fff8e6'), puffTint = { value: C('#fff') }, haloK = { value: 0.2 };

// --- instanced camera-facing quads (clouds under the island, lamp halos) ---
function billboards(tex, max, additive, tint, k) {
  const m = new THREE.ShaderMaterial({ uniforms: { t: { value: tex }, tint, k }, transparent: true, depthTest: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    vertexShader: 'varying vec2 v;varying vec3 c;void main(){v=uv;c=instanceColor;vec4 p=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);p.xy+=position.xy*length(instanceMatrix[0].xyz);' + (additive ? 'p.z+=.25;' : '') + 'gl_Position=projectionMatrix*p;}', fragmentShader: 'varying vec2 v;varying vec3 c;uniform sampler2D t;uniform vec3 tint;uniform float k;void main(){float a=texture2D(t,v).a;gl_FragColor=vec4(c*tint,a*k);}' });
  const q = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), m, max); q.frustumCulled = false; q.count = 0; q.setColorAt(0, C('#fff')); return q;
}
export const puffs = billboards(puffTexture(), 260, false, puffTint, { value: 0.9 }); puffs.renderOrder = -10; scene.add(puffs);
export const halos = billboards(haloTexture(), 400, true, { value: C('#fff') }, haloK); halos.renderOrder = 5; scene.add(halos);
const M = new THREE.Matrix4(), col = new THREE.Color();
let puffL = [];
export function setPuffs(hx, hz, room) {
  const r = rng(room ? 5 : 9); puffL = []; const n = room ? 60 : 190, s0 = room ? 2.4 : 5;
  for (let i = 0; i < n; i++) { const t = i / n * 4, s = Math.floor(t), f = (t - s) * 2 - 1, j = (r() - 0.2) * s0 * 0.5; const p = [[f * hx, hz + j], [hx + j, -f * hz], [-f * hx, -hz - j], [-hx - j, f * hz]][s]; puffL.push([p[0], (room ? -1.25 : -1.5) - r() * s0 * 0.16, p[1], s0 * (0.7 + r() * 0.8), r() * 6]); }
  if (!room) for (let i = 0; i < 26; i++) { const a = r() * 6.28, d = hx * 1.5 + r() * hx * 1.6; puffL.push([Math.cos(a) * d, -9 - r() * 12, Math.sin(a) * d, 9 + r() * 12, r() * 6]); }
  puffs.count = puffL.length;
}
export function tickPuffs(t) { puffL.forEach((p, i) => { M.makeScale(p[3], p[3], p[3]).setPosition(p[0] + Math.sin(t * 0.13 + p[4]) * p[3] * 0.09, p[1] + Math.sin(t * 0.2 + p[4] * 2) * 0.16, p[2]); puffs.setMatrixAt(i, M); puffs.setColorAt(i, C1); }); puffs.instanceMatrix.needsUpdate = true; puffs.instanceColor.needsUpdate = true; }
export function setHalos(L) { L.slice(0, 400).forEach((l, i) => { const s = (l.halo || 1) * (0.9 + l.i * 0.9); M.makeScale(s, s, s).setPosition(l.x, l.hy ?? l.y, l.z); halos.setMatrixAt(i, M); halos.setColorAt(i, col.set(l.color)); }); halos.count = Math.min(L.length, 400); halos.instanceMatrix.needsUpdate = true; if (halos.instanceColor) halos.instanceColor.needsUpdate = true; }

// --- catalogue thumbnails, drawn on the live canvas just before the real frame ---
const ts = new THREE.Scene(), tc = new THREE.PerspectiveCamera(24, 1, 0.01, 200), tl = new THREE.DirectionalLight('#fff3dd', 1.7); tl.position.set(2, 4, 3); ts.add(new THREE.HemisphereLight('#fff', '#e6d3b8', 1.35), tl); ts.background = C('#e9f0e6');
export function thumb(obj, bb, ang, size = 220) {
  ts.environment = scene.environment; ts.environmentIntensity = 0.4; ts.add(obj); const c = bb.getCenter(new THREE.Vector3()), r = bb.getSize(new THREE.Vector3()).length() / 2, d = r * 4.95; const [y, p] = ang;
  tc.position.set(c.x + Math.sin(y) * Math.cos(p) * d, c.y + Math.sin(p) * d, c.z + Math.cos(y) * Math.cos(p) * d); tc.near = d * 0.1; tc.far = d * 3; tc.updateProjectionMatrix(); tc.lookAt(c);
  const px = size / view.dpr; R.setRenderTarget(null); R.setScissorTest(true); R.setViewport(0, 0, px, px); R.setScissor(0, 0, px, px); const n = R.shadowMap.needsUpdate; R.shadowMap.needsUpdate = false; R.render(ts, tc); R.shadowMap.needsUpdate = n; R.setScissorTest(false); R.setViewport(0, 0, view.w, view.h); ts.remove(obj);
  const o = document.createElement('canvas'); o.width = o.height = size; o.getContext('2d').drawImage(canvas, 0, canvas.height - size, size, size, 0, 0, size, size); return o.toDataURL('image/jpeg', 0.86);
}
