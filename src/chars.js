// The Cloudlings, painted the way the cards are: feathered cream silhouettes with a pale halo.
// Uses canvas shadowBlur (not ctx.filter) so it also works in Safari.
import { NPCS } from './folk.js';
export { NPCS };
const TAU = Math.PI * 2;
export const CREAM = '#fbf0cf';
export const SPECIES = { bunny: '兔兔', cat: '貓貓', dog: '狗狗' };
export const kindOf = (sp) => SPECIES[sp] || NPCS[sp]?.zh || '';
export const BOWS = { pink: '#f2a7a4', blue: '#8fbccb', peach: '#f1a37f', butter: '#efc765', sage: '#a3bf9c', lilac: '#bcaed6', red: '#e2624e', none: null };
export const ACCS = ['none', 'earbow', 'flower', 'star', 'scarf', 'beret', 'bell', 'heart'];
export const ACC_NAMES = { none: '冇', earbow: '耳仔蝴蝶結', flower: '小花', star: '星星夾', scarf: '頸巾', beret: '畫家帽', bell: '鈴鐺', heart: '心心' };
export const FRAMES = ['idle', 'blink', 'walk0', 'walk1', 'walk2', 'walk3', 'back0', 'back1', 'back2', 'back3', 'sit', 'wave'];
export const COLS = 4, ROWS = 3;

const line = (x, a, b, c, d, w) => { x.lineWidth = w; x.beginPath(); x.moveTo(a, b); x.lineTo(c, d); x.stroke(); };
const ell = (x, a, b, rx, ry, r = 0) => { x.beginPath(); x.ellipse(a, b, rx, ry, r, 0, TAU); x.fill(); };

// silhouette in a 100 x 120 space, feet at y=110
function body(x, sp, pose) {
  x.lineCap = x.lineJoin = 'round';
  const p = pose.startsWith('walk') || pose.startsWith('back') ? +pose.slice(-1) : -1;
  const sw = p < 0 ? 0 : Math.sin(p / 4 * TAU), sit = pose === 'sit', wave = pose === 'wave';
  const bob = p >= 0 ? -Math.abs(Math.cos(p / 4 * TAU)) * 2 : 0;
  x.save(); x.translate(0, bob);
  // legs
  if (sit) { ell(x, 39, 102, 8.5, 7.5); ell(x, 61, 102, 8.5, 7.5); }
  else { line(x, 42, 88, 41 - sw * 1.5, 102 - Math.max(0, sw) * 5 - bob, 15.5); line(x, 58, 88, 59 - sw * 1.5, 102 - Math.max(0, -sw) * 5 - bob, 15.5); }
  // body
  ell(x, 50, 81, 17.5, 17);
  // arms
  if (sit) { line(x, 38, 74, 32, 87, 11.5); line(x, 62, 74, 68, 87, 11.5); }
  else { line(x, 37, 73, 25, 80 + sw * 4, 12); wave ? line(x, 63, 72, 77, 60, 12) : line(x, 63, 73, 75, 80 - sw * 4, 12); }
  // head
  const N = NPCS[sp];
  if (N) { N.more?.(x); N.head ? N.head(x) : ell(x, 50, 50, 20.5, 18.5); }
  else if (sp === 'bunny') {
    ell(x, 50, 50, 20.5, 18.5); line(x, 41.5, 36, 38.5, 13, 12.5); line(x, 58.5, 36, 61.5, 13, 12.5);
  } else if (sp === 'cat') {
    x.beginPath(); x.lineWidth = 9; x.moveTo(31, 28); x.lineTo(40, 35); x.lineTo(60, 35); x.lineTo(69, 28); x.lineTo(68, 58); x.quadraticCurveTo(50, 69, 32, 58); x.closePath(); x.stroke(); x.fill();
    ell(x, 50, 50, 21.5, 17.5);
  } else {
    ell(x, 50, 51, 18.5, 17); ell(x, 50, 39, 25, 12); ell(x, 26.5, 45, 7.5, 13, 0.42); ell(x, 73.5, 45, 7.5, 13, -0.42);
  }
  x.restore();
  return bob;
}

function softBow(x, cx, cy, s, col, a = 0.85) {
  x.save(); x.translate(cx, cy); x.scale(s, s); x.globalAlpha = a; x.fillStyle = x.strokeStyle = x.shadowColor = col; x.shadowBlur = 5; x.lineCap = 'round';
  for (const k of [-1, 1]) { x.beginPath(); x.moveTo(0, 0); x.bezierCurveTo(k * 4, -7, k * 13, -7, k * 11.5, 0); x.bezierCurveTo(k * 12, 6, k * 4, 5, 0, 0); x.fill(); x.lineWidth = 2.3; x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(k * 3, 6, k * 6.5, 11); x.stroke(); }
  x.globalAlpha = a * 0.6; x.fillStyle = 'rgba(120,70,80,.55)'; x.shadowBlur = 2; ell(x, 0, 0, 1.5, 1.7); x.restore();
}
function star(x, a, b, R, k = 0.52) { x.beginPath(); for (let i = 0; i < 10; i++) { const t = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? R * k : R; x.lineTo(a + Math.cos(t) * r, b + Math.sin(t) * r); } x.closePath(); }

const tmpPool = {};
function tmp(w, h, k) { const c = tmpPool[k] ||= document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }

// blurred stamp: draw `src` as a coloured, blurred shadow only
function blurStamp(x, src, dx, dy, blur, col, alpha = 1) { x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = alpha; x.shadowColor = col; x.shadowBlur = blur; x.shadowOffsetX = 4000; x.drawImage(src, dx - 4000, dy); x.restore(); }

// colour laid down as blur only, so added parts are as feathered as the body
const airbrush = (x, k) => (col, draw, blur = 3, alpha = 1) => { x.save(); const t = x.getTransform(); x.setTransform(t.a, 0, 0, t.d, t.e - 4000, t.f); x.shadowOffsetX = 4000; x.shadowBlur = blur * k; x.shadowColor = col; x.globalAlpha = alpha; x.fillStyle = x.strokeStyle = '#000'; draw(x); x.restore(); };

export function paint(x, px, py, size, look, pose = 'idle', o = {}) { // px,py: top-left in device px; size: px per 120 units
  const w = Math.ceil(size), k = size / 120, back = pose.startsWith('back'); x.save(); x.setTransform(1, 0, 0, 1, 0, 0);
  const [sc, s] = tmp(w, w, 'sil'); const K = k * 0.88, ox = 16 * k, oy = 15.5 * k; s.setTransform(K, 0, 0, K, ox, oy); s.fillStyle = s.strokeStyle = '#fff'; const bob = body(s, look.sp, pose);
  const N = NPCS[look.sp], tint = o.col || N?.col || CREAM; if (back && !N && look.sp !== 'dog') ell(s, 50, 92, look.sp === 'bunny' ? 6 : 4, 6);
  const glow = (o.glow ?? 1) * (N?.glow || 1);
  const over = (fn) => { if (!fn) return; x.save(); x.setTransform(K, 0, 0, K, px + ox, py + oy + bob * K); fn(airbrush(x, k), back); x.restore(); };
  let gc = sc; if (glow && (N?.halo || N?.tail || N?.top)) { const [g2, y] = tmp(w, w, 'glow'); y.drawImage(sc, 0, 0); y.setTransform(K, 0, 0, K, ox, oy + bob * K); const flat = (_, draw) => { y.fillStyle = y.strokeStyle = '#fff'; draw(y); }; N.halo?.(flat, back); N.tail?.(flat, back); N.top?.(flat, back); gc = g2; }
  if (glow) { blurStamp(x, gc, px, py, 22 * k, '#fff3c4', Math.min(1, 0.62 * glow)); blurStamp(x, gc, px, py, 10 * k, '#fff6d2', Math.min(1, 0.6 * glow)); }
  over(N?.halo); if (!back) over(N?.tail);
  for (let i = 0; i < 3; i++) blurStamp(x, sc, px, py, 4.2 * k, tint, 1);
  // solid heart of the body, slightly eroded so the edge stays feathered
  const [ic, q] = tmp(w, w, 'in'); q.shadowBlur = 0; blurStamp(q, sc, 0, 0, 3 * k, tint); blurStamp(q, sc, 0, 0, 3 * k, tint);
  // airbrush warmth toward the feet and chin
  q.globalCompositeOperation = 'source-atop'; q.setTransform(K, 0, 0, K, ox, oy);
  let g = q.createLinearGradient(0, 60, 0, 112); g.addColorStop(0, 'rgba(246,214,150,0)'); g.addColorStop(1, `rgba(246,206,140,${N ? 0.2 : 0.42})`); q.fillStyle = g; q.fillRect(-10, 0, 120, 120);
  g = q.createRadialGradient(50, 70, 2, 50, 70, 17); g.addColorStop(0, 'rgba(226,186,120,.4)'); g.addColorStop(1, 'rgba(226,186,120,0)'); q.fillStyle = g; q.fillRect(-10, 40, 120, 60);
  if (N?.patch) { q.save(); q.translate(0, bob); N.patch(airbrush(q, k), back); q.restore(); }
  if (back && !N) { g = q.createRadialGradient(50, 92, 1, 50, 92, 9); g.addColorStop(0, 'rgba(255,252,236,1)'); g.addColorStop(1, 'rgba(255,252,236,0)'); q.fillStyle = g; q.fillRect(30, 78, 40, 30); }
  q.globalCompositeOperation = 'source-over'; q.setTransform(1, 0, 0, 1, 0, 0);
  x.drawImage(ic, px, py); if (back) over(N?.tail); over(N?.top);
  // features
  x.save(); x.translate(px + ox, py + oy); x.scale(K, K); x.translate(0, bob); x.lineCap = 'round';
  const col = BOWS[look.bow], ac = look.acc;
  if (!back) {
    x.shadowBlur = 1.6 * k; x.shadowColor = '#2b6c98'; x.fillStyle = '#1d5a88';
    const [ed, ey] = N?.e || [7, look.sp === 'dog' ? 52 : 50];
    if (pose === 'blink' || pose === 'wave') { x.strokeStyle = '#1d5a88'; x.lineWidth = 1.5; for (const e of [50 - ed, 50 + ed]) { x.beginPath(); x.arc(e, ey + (pose === 'wave' ? 1.4 : -1), 2.4, pose === 'wave' ? Math.PI * 1.1 : 0.3, pose === 'wave' ? Math.PI * 1.9 : Math.PI - 0.3); x.stroke(); } }
    else { ell(x, 50 - ed, ey, 2.15, 2.25); ell(x, 50 + ed, ey, 2.15, 2.25); }
    if (N?.face) { x.save(); x.shadowBlur = 1 * k; x.fillStyle = x.strokeStyle = x.shadowColor = 'rgba(111,106,98,.75)'; N.face(x); x.restore(); }
    if (N?.n !== 0) {
    x.shadowBlur = 1 * k; x.shadowColor = x.fillStyle = N?.n || (look.sp === 'cat' ? '#a89774' : '#6f6a62'); ell(x, 50, ey + 4.4, look.sp === 'dog' ? 1.5 : 1.15, look.sp === 'dog' ? 1.2 : 0.85);
    x.strokeStyle = 'rgba(111,106,98,.6)'; x.lineWidth = 0.7; x.beginPath(); x.moveTo(50, ey + 5); x.lineTo(50, ey + 6.3); x.stroke(); }
  }
  if (ac === 'scarf') { x.strokeStyle = x.shadowColor = col || BOWS.peach; x.globalAlpha = 0.9; x.shadowBlur = 3 * k; x.lineWidth = 6; x.beginPath(); x.moveTo(35, 66); x.quadraticCurveTo(50, 73, 65, 66); x.stroke(); if (!back) line(x, 60, 70, 62, 83, 6); x.globalAlpha = 1; }
  else if (col) { if (back) { x.strokeStyle = x.shadowColor = col; x.shadowBlur = 2 * k; x.globalAlpha = 0.7; x.lineWidth = 2.4; x.beginPath(); x.moveTo(37, 67); x.quadraticCurveTo(50, 71, 63, 67); x.stroke(); x.globalAlpha = 1; } else softBow(x, 50, 70, 1, col, 0.82); }
  const ex = look.sp === 'bunny' ? 60 : look.sp === 'cat' ? 66 : 64, eyy = look.sp === 'bunny' ? 31 : look.sp === 'cat' ? 30 : 32;
  x.shadowBlur = 2 * k;
  if (ac === 'earbow') softBow(x, ex, eyy, 0.62, col || BOWS.pink, 0.95);
  if (ac === 'flower') { x.fillStyle = x.shadowColor = '#f0a08d'; for (let i = 0; i < 5; i++) ell(x, ex + Math.cos(i * TAU / 5) * 3, eyy + Math.sin(i * TAU / 5) * 3, 2.4, 2.4); x.fillStyle = '#f7d774'; ell(x, ex, eyy, 1.8, 1.8); }
  if (ac === 'star') { x.fillStyle = x.shadowColor = '#f6c95c'; x.shadowBlur = 5 * k; star(x, ex, eyy, 6); x.lineJoin = 'round'; x.fill(); }
  if (ac === 'heart') { x.fillStyle = x.shadowColor = '#ea8d8b'; x.beginPath(); x.moveTo(ex, eyy + 5); x.bezierCurveTo(ex - 8, eyy - 1, ex - 4, eyy - 6, ex, eyy - 2); x.bezierCurveTo(ex + 4, eyy - 6, ex + 8, eyy - 1, ex, eyy + 5); x.fill(); }
  if (ac === 'beret') { x.fillStyle = x.shadowColor = '#c9655a'; x.shadowBlur = 3 * k; const y = look.sp === 'bunny' ? 33 : 30; ell(x, 51, y, 15, 5.5, -0.1); ell(x, 53, y - 5.5, 1.5, 2.4); }
  if (ac === 'bell' && !back) { x.fillStyle = x.shadowColor = '#eebb4d'; ell(x, 50, 73, 3.2, 3.2); x.fillStyle = '#9b6f28'; ell(x, 50, 74.4, 0.8, 0.8); }
  x.restore(); x.restore(); x.shadowBlur = 0;
}

export function sheet(look, cell = 256) {
  const c = document.createElement('canvas'); c.width = cell * COLS; c.height = cell * ROWS; const x = c.getContext('2d');
  FRAMES.forEach((f, i) => { const cx = i % COLS * cell, cy = (i / COLS | 0) * cell; x.save(); x.beginPath(); x.rect(cx, cy, cell, cell); x.clip(); paint(x, cx, cy, cell, look, f); x.restore(); });
  return c;
}
export function portrait(look, size = 96, bg = '#7dbad4', pose = 'idle') {
  const c = document.createElement('canvas'); c.width = c.height = size; const x = c.getContext('2d');
  const g = x.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size * .7); g.addColorStop(0, '#cfe6dd'); g.addColorStop(1, bg); x.fillStyle = g; x.fillRect(0, 0, size, size);
  paint(x, -size * .12, -size * .08, size * 1.24, look, pose); return c;
}

// Greeting-card scenes, repainted for in-game prints. Coordinates in device px of the target canvas.
const BUN = { sp: 'bunny', bow: 'pink', acc: 'none' }, CAT = { sp: 'cat', bow: 'blue', acc: 'none' }, DOG = { sp: 'dog', bow: 'blue', acc: 'none' };
export const LINES = { light: 'a gentle light in my hazy sky', cake: 'you are the wish the sky made today', star: 'in your warmth, i found my quiet glow', heart: 'two hearts drift through the same soft light', gift: 'not just a gift, but a moment that stays', bloom: 'may your day bloom softly, and dream a little more' };
export function paintCard(x, w, h, kind, small) {
  const pink = kind === 'heart', peach = kind === 'bloom', deep = kind === 'star' || kind === 'gift';
  const t = x.getTransform(), ox = t.e, oy = t.f; x.save(); x.beginPath(); x.rect(0, 0, w, h); x.clip();
  const g = x.createRadialGradient(w / 2, h * .48, 0, w / 2, h * .48, w * .62), C = pink ? ['#f9d3bd', '#efa3a0'] : peach ? ['#fbd5b0', '#ee9d80'] : deep ? ['#5aa9cb', '#1c62a4'] : ['#a9d6cc', '#3189b9'];
  g.addColorStop(0, C[0]); g.addColorStop(1, C[1]); x.fillStyle = g; x.fillRect(0, 0, w, h);
  const P = (look, cx, top, size, pose, o) => paint(x, ox + cx * w - size * 1.13 * w / 2, oy + (top - 0.055) * h, size * 1.13 * w, look, pose, o);
  if (kind === 'light') { P(BUN, .38, .1, .46); P(CAT, .62, .1, .46); }
  if (kind === 'heart') { x.strokeStyle = 'rgba(253,226,200,.75)'; x.shadowColor = '#fff0d0'; x.shadowBlur = w * .04; x.lineWidth = w * .035; x.beginPath(); x.moveTo(w * .5, h * .82); x.bezierCurveTo(w * .1, h * .5, w * .24, h * .02, w * .5, h * .25); x.bezierCurveTo(w * .76, h * .02, w * .9, h * .5, w * .5, h * .82); x.stroke(); x.shadowBlur = 0; P(BUN, .4, .22, .38); P(CAT, .6, .22, .38); }
  if (kind === 'cake') {
    P(BUN, .27, .06, .42); P(CAT, .5, .04, .42); P(DOG, .73, .06, .42);
    x.shadowBlur = w * .025; x.shadowColor = x.fillStyle = CREAM; ell(x, w * .5, h * .78, w * .14, h * .11); ell(x, w * .5, h * .71, w * .14, h * .07); x.shadowColor = x.fillStyle = '#dd5a5c'; x.shadowBlur = w * .008; for (const [a, b] of [[.42, .67], [.5, .72], [.58, .68]]) ell(x, w * a, h * b, w * .019, h * .034);
    x.strokeStyle = '#9d8c62'; x.lineWidth = w * .004; x.beginPath(); x.moveTo(w * .5, h * .69); x.lineTo(w * .505, h * .57); x.stroke(); x.shadowColor = x.fillStyle = '#f6b13f'; x.shadowBlur = w * .02; ell(x, w * .505, h * .535, w * .009, h * .025);
  }
  if (kind === 'gift') {
    P(BUN, .35, .06, .56); P(CAT, .65, .08, .56); x.shadowBlur = w * .012; x.shadowColor = x.fillStyle = '#f4c93c'; x.beginPath(); x.rect(w * .4, h * .56, w * .2, h * .27); x.fill(); x.fillStyle = x.shadowColor = '#e8602f'; x.fillRect(w * .48, h * .56, w * .04, h * .27); x.fillRect(w * .4, h * .67, w * .2, h * .045); ell(x, w * .455, h * .53, w * .045, h * .045, .3); ell(x, w * .545, h * .53, w * .045, h * .045, -.3);
  }
  if (kind === 'star') {
    x.lineJoin = 'round'; for (const [c, R, b] of [['#f6a95c', .2, .06], ['#ffdf9a', .175, .05], ['#fffbe9', .14, .05]]) { x.fillStyle = x.shadowColor = c; x.shadowBlur = w * b; star(x, w * .5, h * .46, w * R, .6); x.fill(); x.lineWidth = w * .03; x.strokeStyle = c; x.stroke(); }
    x.shadowBlur = w * .03; x.shadowColor = x.fillStyle = CREAM; ell(x, w * .2, h * 1.02, w * .22, h * .3, .3); ell(x, w * .8, h * 1.02, w * .22, h * .3, -.3);
  }
  if (kind === 'bloom') {
    P({ sp: 'cat', bow: 'none', acc: 'none' }, .5, -.12, .95); x.shadowBlur = w * .01; x.strokeStyle = '#a9b58e'; x.shadowColor = '#a9b58e'; x.lineWidth = w * .012; for (const d of [-.05, 0, .05]) { x.beginPath(); x.moveTo(w * (.5 + d * 1.3), h * .68); x.lineTo(w * .5, h * .98); x.stroke(); }
    for (const [a, b] of [[.42, .7], [.5, .62], [.585, .71]]) for (const [c, r] of [['#f09c86', .055], ['#e8806f', .037], ['#f4ac97', .02]]) { x.fillStyle = x.shadowColor = c; ell(x, w * a, h * b, w * r, w * r * .92); }
  }
  x.shadowBlur = 0;
  if (!small) { x.fillStyle = 'rgba(255,253,244,.8)'; x.font = `500 ${w * .021}px Quicksand,"Avenir Next",sans-serif`; x.textAlign = 'center'; try { x.letterSpacing = w * .002 + 'px'; } catch { /* older browsers */ } x.fillText(LINES[kind], w / 2, h * .93); }
  x.restore();
}
