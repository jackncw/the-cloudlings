// Canvas-painted textures: stone, cane, rugs, floors, wallpapers, prints.
import * as THREE from 'three';
import { paintCard } from './chars.js';

const TAU = Math.PI * 2;
export function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function cv(w, h = w) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function grain(x, w, h, a = 0.05, seed = 7) {
  const r = rng(seed), d = x.getImageData(0, 0, w, h), p = d.data;
  for (let i = 0; i < p.length; i += 4) { const n = (r() - 0.5) * 255 * a; p[i] += n; p[i + 1] += n; p[i + 2] += n; }
  x.putImageData(d, 0, 0);
}
function veins(x, w, h, col, n, seed) {
  const r = rng(seed); x.strokeStyle = col; x.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    let px = r() * w, py = r() * h, a = 0.6 + r() * 0.6; x.lineWidth = 0.4 + r() * 1.8; x.globalAlpha = 0.12 + r() * 0.35; x.beginPath(); x.moveTo(px, py);
    for (let k = 0; k < 26; k++) { a += (r() - 0.5) * 0.7; px += Math.cos(a) * 14; py += Math.sin(a) * 14; x.lineTo(px, py); } x.stroke();
  } x.globalAlpha = 1;
}
const fill = (x, c, w, h) => { x.fillStyle = c; x.fillRect(0, 0, w, h); };
const dot = (x, a, b, r, c) => { x.fillStyle = c; x.beginPath(); x.arc(a, b, r, 0, TAU); x.fill(); };
function starPath(x, a, b, R, k = 0.5) { x.beginPath(); for (let i = 0; i < 10; i++) { const t = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? R * k : R; x.lineTo(a + Math.cos(t) * r, b + Math.sin(t) * r); } x.closePath(); }
function cloud(x, a, b, s, c) { x.fillStyle = c; for (const [u, v, r] of [[-1, 0.2, 0.55], [-0.3, -0.25, 0.75], [0.5, -0.05, 0.65], [1.1, 0.25, 0.45], [0, 0.35, 0.6]]) { x.beginPath(); x.arc(a + u * s, b + v * s, r * s, 0, TAU); x.fill(); } }
function poppy(x, a, b, R, col, core = '#2f2a2c', seed = 1) {
  const r = rng(seed); x.fillStyle = col; x.beginPath(); const n = 40;
  for (let i = 0; i <= n; i++) { const t = i / n * TAU, q = R * (0.88 + 0.14 * Math.sin(t * 5 + r()) + 0.04 * Math.sin(t * 11)); x.lineTo(a + Math.cos(t) * q, b + Math.sin(t) * q); } x.fill();
  dot(x, a, b, R * 0.24, core); dot(x, a, b, R * 0.1, '#e9d46a');
}

const T = {
  marble(x, w, h) { fill(x, '#f5f2ec', w, h); veins(x, w, h, '#8f949c', 26, 3); },
  marbleblack(x, w, h) { fill(x, '#33323a', w, h); veins(x, w, h, '#e8e2d8', 20, 8); },
  travertine(x, w, h) { fill(x, '#e6d7bd', w, h); const r = rng(4); for (let i = 0; i < 90; i++) { x.fillStyle = `rgba(${r() < .5 ? '196,172,136' : '246,236,216'},.3)`; x.fillRect(0, r() * h, w, 1 + r() * 6); } for (let i = 0; i < 160; i++) { x.fillStyle = 'rgba(160,136,104,.35)'; x.fillRect(r() * w, r() * h, 3 + r() * 14, 1.5); } },
  cane(x, w, h) { fill(x, '#e9cf9f', w, h); x.strokeStyle = '#b98f58'; x.lineWidth = 3; for (let i = -w; i < w * 2; i += 21.33) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i + w, h); x.moveTo(i + w, 0); x.lineTo(i, h); x.stroke(); } x.strokeStyle = '#f7e6c3'; x.lineWidth = 2; for (let i = 0; i < w; i += 21.33) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, h); x.moveTo(0, i); x.lineTo(w, i); x.stroke(); } },
  cord(x, w, h) { fill(x, '#ead7ae', w, h); for (let i = 0; i < w; i += 8) { x.fillStyle = 'rgba(150,115,65,.3)'; x.fillRect(i, 0, 2, h); } x.strokeStyle = 'rgba(140,105,60,.5)'; x.lineWidth = 3; x.beginPath(); x.moveTo(0, 0); x.lineTo(w, h); x.moveTo(w, 0); x.lineTo(0, h); x.stroke(); },
  quaderna(x, w, h) { fill(x, '#fbfaf6', w, h); x.strokeStyle = '#3b3a40'; x.lineWidth = 2; for (let i = 0; i <= w; i += w / 8) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, h); x.moveTo(0, i); x.lineTo(w, i); x.stroke(); } },
  memphis(x, w, h) { fill(x, '#f6f1e6', w, h); const r = rng(5); x.strokeStyle = '#2f2d33'; x.lineWidth = 4; x.lineCap = 'round'; for (let i = 0; i < 80; i++) { const a = r() * w, b = r() * h, t = r() * TAU; x.beginPath(); x.moveTo(a, b); x.quadraticCurveTo(a + 10 * Math.cos(t), b + 10 * Math.sin(t), a + 18 * Math.cos(t + .8), b + 18 * Math.sin(t + .8)); x.stroke(); } },
  // --- rugs ---
  bluemarine(x, w, h) { fill(x, '#24507c', w, h); x.fillStyle = '#f3ead6'; x.fillRect(w * .1, h * .12, w * .3, h * .14); x.fillStyle = '#9cc3d8'; x.fillRect(w * .52, h * .08, w * .1, h * .6); x.fillStyle = '#1a3a5e'; x.fillRect(w * .66, h * .3, w * .24, h * .5); x.fillStyle = '#f3ead6'; x.fillRect(w * .2, h * .62, w * .6, h * .03); x.fillRect(w * .2, h * .7, w * .6, h * .03); x.font = `300 ${w * .16}px Quicksand,sans-serif`; x.fillText('E.10', w * .1, h * .52); },
  centimetre(x, w, h) { fill(x, '#efe6d2', w, h); x.fillStyle = '#2f2d33'; x.fillRect(w * .62, 0, w * .38, h); x.fillStyle = '#efe6d2'; for (let i = 0; i < 24; i++) x.fillRect(w * .62, h * (i + .5) / 24, w * (i % 5 ? .06 : .14), 3); x.fillStyle = '#b9876a'; x.fillRect(w * .12, h * .15, w * .08, h * .7); },
  losanges(x, w, h) { const c = ['#c8564b', '#e59a78', '#7d92a8', '#38486b', '#efd9b8', '#b7677a', '#8aa79a', '#e7bd6a']; const r = rng(12), n = 5, dw = w / n, dh = h / 4; for (let j = -1; j < 10; j++) for (let i = -1; i <= n; i++) { const a = i * dw + (j % 2 ? dw / 2 : 0) + dw / 2, b = j * dh / 2; x.fillStyle = c[r() * c.length | 0]; x.beginPath(); x.moveTo(a, b - dh / 2); x.lineTo(a + dw / 2, b); x.lineTo(a, b + dh / 2); x.lineTo(a - dw / 2, b); x.fill(); } },
  geometri(x, w, h) { const n = 4, s = w / n; fill(x, '#f3c9a8', w, h); for (let j = 0; j < h / s; j++) for (let i = 0; i < n; i++) { const o = (i + j) % 2; x.fillStyle = o ? '#e9785a' : '#f7e3c6'; x.fillRect(i * s, j * s, s, s); dot(x, (i + .5) * s, (j + .5) * s, s * .42, o ? '#f7e3c6' : '#e9785a'); dot(x, (i + .5) * s, (j + .5) * s, s * .2, o ? '#c8473e' : '#f3b26b'); } },
  unikko(x, w, h, c = ['#fbf6ee', '#e2473f', '#ef8fa0']) { fill(x, c[0], w, h); [[.24, .2, .25], [.76, .3, .28], [.3, .62, .3], [.8, .74, .22], [.2, .95, .18], [.62, .97, .16], [.52, .02, .12]].forEach(([a, b, r], i) => poppy(x, a * w, b * h, r * w, c[1 + i % 2], '#2f2a2c', i)); },
  unikkoblue(x, w, h) { T.unikko(x, w, h, ['#f4efe4', '#3f8fc0', '#9ccbe0']); },
  checker(x, w, h) { const n = 6, s = w / n; for (let j = 0; j < h / s; j++) for (let i = 0; i < n; i++) { x.fillStyle = (i + j) % 2 ? '#8fc1d6' : '#f7efd9'; x.fillRect(i * s, j * s, s, s); } },
  checkerpink(x, w, h) { const n = 6, s = w / n; for (let j = 0; j < h / s; j++) for (let i = 0; i < n; i++) { x.fillStyle = (i + j) % 2 ? '#f0aba3' : '#f9efdc'; x.fillRect(i * s, j * s, s, s); } },
  stripes(x, w, h) { fill(x, '#f6eedb', w, h); const c = ['#e9a89a', '#8fbfd2', '#ecd08c', '#a9c4a4']; for (let i = 0; i < 12; i++) { x.fillStyle = c[i % 4]; x.fillRect(0, h * i / 12, w, h / 30); } },
  haze(x, w, h) { const g = x.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w * .62); g.addColorStop(0, '#fff6d6'); g.addColorStop(.4, '#bfe0d8'); g.addColorStop(1, '#3d92bf'); fill(x, g, w, h); },
  hazepink(x, w, h) { const g = x.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w * .62); g.addColorStop(0, '#fff4d8'); g.addColorStop(.45, '#fbd3bd'); g.addColorStop(1, '#ee9a94'); fill(x, g, w, h); },
  berber(x, w, h) { fill(x, '#f5edda', w, h); x.strokeStyle = '#6b5a4e'; x.lineWidth = 4; const s = w / 3; for (let i = -4; i < 8; i++) { x.beginPath(); x.moveTo(i * s, 0); x.lineTo(i * s + h * .6, h); x.moveTo(i * s + h * .6, 0); x.lineTo(i * s, h); x.stroke(); } },
  persian(x, w, h) { fill(x, '#b8594c', w, h); x.strokeStyle = '#f1dcb4'; for (const [m, l, c] of [[.04, 5, '#f1dcb4'], [.1, 16, '#39587c'], [.17, 4, '#f1dcb4']]) { x.strokeStyle = c; x.lineWidth = l; x.strokeRect(w * m, w * m, w * (1 - 2 * m), h - w * 2 * m); } for (let i = 5; i > 0; i--) { x.fillStyle = ['#39587c', '#f1dcb4', '#d98d6a', '#39587c', '#f1dcb4'][i - 1]; x.beginPath(); x.ellipse(w / 2, h / 2, w * .055 * i, h * .06 * i, 0, 0, TAU); x.fill(); } const r = rng(3); for (let i = 0; i < 60; i++) dot(x, w * (.2 + r() * .6), h * (.17 + r() * .66), 4, ['#f1dcb4', '#e7b45f', '#7ea0b8'][i % 3]); },
  // --- wall art ---
  cardstar(x, w, h) { paintCard(x, w, h, 'star'); }, cardheart(x, w, h) { paintCard(x, w, h, 'heart'); }, cardgift(x, w, h) { paintCard(x, w, h, 'gift'); },
  cardbloom(x, w, h) { paintCard(x, w, h, 'bloom'); }, cardcake(x, w, h) { paintCard(x, w, h, 'cake'); }, cardlight(x, w, h) { paintCard(x, w, h, 'light'); },
  bauhaus(x, w, h) { fill(x, '#f3ead6', w, h); dot(x, w * .4, h * .36, w * .27, '#e25b45'); x.fillStyle = '#2d5d8d'; x.fillRect(w * .42, h * .36, w * .36, h * .36); x.fillStyle = '#efc04e'; x.beginPath(); x.moveTo(w * .14, h * .84); x.lineTo(w * .5, h * .5); x.lineTo(w * .7, h * .84); x.fill(); x.fillStyle = '#2f2d33'; x.fillRect(w * .14, h * .88, w * .72, 5); },
  cutout(x, w, h) { fill(x, '#f7efdc', w, h); const c = ['#3b7fb5', '#e98b73', '#e8bf57', '#7ea98a']; const r = rng(9); for (let i = 0; i < 6; i++) { x.save(); x.translate(w * (.25 + .5 * (i % 2)), h * (.2 + .3 * (i >> 1))); x.rotate(r() * 6); x.fillStyle = c[i % 4]; for (let k = -3; k <= 3; k++) { x.beginPath(); x.ellipse(k * w * .045, 0, w * .022, w * (.17 - Math.abs(k) * .03), k * .16, 0, TAU); x.fill(); } x.fillRect(-w * .15, -w * .012, w * .3, w * .024); x.restore(); } },
  horizon(x, w, h) { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#2f7fb0'); g.addColorStop(.45, '#a7d0d3'); g.addColorStop(.52, '#fdeac0'); g.addColorStop(.58, '#f2b196'); g.addColorStop(1, '#d9796f'); fill(x, g, w, h); },
  colorfield(x, w, h) { fill(x, '#efa58f', w, h); x.shadowBlur = 26; x.shadowColor = x.fillStyle = '#f8dcae'; x.fillRect(w * .12, h * .1, w * .76, h * .36); x.shadowColor = x.fillStyle = '#d5645a'; x.fillRect(w * .12, h * .54, w * .76, h * .36); },
  photobunny(x, w, h) { fill(x, '#e9e4da', w, h); x.save(); x.translate(w * .12, h * .12); paintCard(x, w * .76, h * .6, 'light', true); x.restore(); },
  serif(x, w, h) { const g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#2d83b4'); g.addColorStop(1, '#f1b9a4'); fill(x, g, w, h); cloud(x, w * .35, h * .55, w * .14, 'rgba(255,248,225,.85)'); starPath(x, w * .72, h * .35, w * .09); x.fillStyle = '#fff1bd'; x.fill(); },
};

// room finishes ---------------------------------------------------------------
function planks(x, w, h, base, alt, rows, seed) { const r = rng(seed); const ph = h / rows; for (let j = 0; j < rows; j++) { let a = -r() * w * .5; while (a < w) { const L = w * (.35 + r() * .3); x.fillStyle = r() < .5 ? base : alt; x.fillRect(a, j * ph, L, ph); x.fillStyle = `rgba(110,70,35,${r() * .1})`; x.fillRect(a, j * ph, L, ph); x.fillStyle = 'rgba(80,50,25,.32)'; x.fillRect(a, j * ph, 1.5, ph); a += L; } x.fillStyle = 'rgba(80,50,25,.28)'; x.fillRect(0, j * ph, w, 1.5); } }
function herring(x, w, h, a, b) { fill(x, a, w, h); const L = w / 4, W = L / 4; x.save(); for (let j = -8; j < 28; j++) for (let i = -4; i < 10; i++) { const px = i * L * 1 + 0, py = j * W * 1; const r = rng(((i + 20) % 4) * 31 + ((j + 32) % 16) * 7 + 3); for (const s of [0, 1]) { x.save(); x.translate(px + (s ? L / 2 : 0), py); x.transform(1, s ? -1 : 1, 0, 1, 0, s ? L / 2 : 0); x.fillStyle = r() < .5 ? a : b; x.fillRect(0, 0, L / 2, W); x.fillStyle = `rgba(100,60,30,${r() * .13 + (s ? .05 : 0)})`; x.fillRect(0, 0, L / 2, W); x.strokeStyle = 'rgba(80,50,25,.32)'; x.lineWidth = 1.2; x.strokeRect(0, 0, L / 2, W); x.restore(); } } x.restore(); }
export const FLOORS = {
  oak: ['淺橡木地板', 2.4, (x, w, h) => planks(x, w, h, '#e5c79d', '#dcb98c', 10, 1)],
  walnut: ['胡桃木地板', 2.4, (x, w, h) => planks(x, w, h, '#93674a', '#80573d', 10, 2)],
  whitewash: ['白洗木地板', 2.4, (x, w, h) => planks(x, w, h, '#f3ead9', '#ebdfca', 10, 3)],
  chevron: ['橡木人字拼', 2.2, (x, w, h) => herring(x, w, h, '#e2c195', '#d3ac7b')],
  chevrondark: ['胡桃木人字拼', 2.2, (x, w, h) => herring(x, w, h, '#8d6248', '#77503a')],
  terrazzo: ['水磨石', 2, (x, w, h) => { fill(x, '#f4eee2', w, h); const r = rng(6), c = ['#e8a898', '#8fb9cb', '#d9b46f', '#9a9690', '#c9d6c4']; for (let i = 0; i < 420; i++) { x.save(); x.translate(r() * w, r() * h); x.rotate(r() * 6); x.fillStyle = c[r() * 5 | 0]; const s = 3 + r() * 11; x.beginPath(); x.moveTo(-s, 0); x.lineTo(-s * .2, -s * .7); x.lineTo(s * .9, -s * .2); x.lineTo(s * .3, s * .7); x.fill(); x.restore(); } }],
  marble: ['白雲石', 2.4, (x, w, h) => { T.marble(x, w, h); x.strokeStyle = 'rgba(120,120,130,.35)'; x.lineWidth = 2; x.strokeRect(0, 0, w / 2, h / 2); x.strokeRect(w / 2, h / 2, w / 2, h / 2); }],
  checkmono: ['黑白格磚', 2, (x, w, h) => { for (let i = 0; i < 16; i++) { x.fillStyle = (i + (i >> 2)) % 2 ? '#4a484f' : '#f6f1e6'; x.fillRect(i % 4 * w / 4, (i >> 2) * h / 4, w / 4, h / 4); } }],
  checkblue: ['奶油湖水藍格', 2, (x, w, h) => { for (let i = 0; i < 16; i++) { x.fillStyle = (i + (i >> 2)) % 2 ? '#a5cddb' : '#f8f0dc'; x.fillRect(i % 4 * w / 4, (i >> 2) * h / 4, w / 4, h / 4); } }],
  checkpink: ['奶油蜜桃格', 2, (x, w, h) => { for (let i = 0; i < 16; i++) { x.fillStyle = (i + (i >> 2)) % 2 ? '#f3bdae' : '#f9f0de'; x.fillRect(i % 4 * w / 4, (i >> 2) * h / 4, w / 4, h / 4); } }],
  zellige: ['Zellige 手工磚', 1.4, (x, w, h) => { const r = rng(8); for (let i = 0; i < 64; i++) { x.fillStyle = `hsl(${165 + r() * 22},${22 + r() * 14}%,${64 + r() * 14}%)`; x.fillRect(i % 8 * w / 8 + 1, (i >> 3) * h / 8 + 1, w / 8 - 2, h / 8 - 2); } }],
  tatami: ['榻榻米', 3.6, (x, w, h) => { fill(x, '#dcd9a6', w, h); for (let i = 0; i < h; i += 3) { x.fillStyle = 'rgba(150,150,90,.16)'; x.fillRect(0, i, w, 1); } x.strokeStyle = '#6d7c62'; x.lineWidth = 8; x.strokeRect(0, 0, w, h / 2); x.strokeRect(0, h / 2, w / 2, h / 2); x.strokeRect(w / 2, h / 2, w / 2, h / 2); }],
  concrete: ['微水泥', 3, (x, w, h) => { fill(x, '#cfcac1', w, h); const r = rng(5); for (let i = 0; i < 90; i++) { x.globalAlpha = .06; dot(x, r() * w, r() * h, 20 + r() * 70, r() < .5 ? '#fff' : '#8b857b'); } x.globalAlpha = 1; }],
  cork: ['水松', 1.6, (x, w, h) => { fill(x, '#d8b083', w, h); const r = rng(5); for (let i = 0; i < 1500; i++) dot(x, r() * w, r() * h, 1 + r() * 4, r() < .5 ? 'rgba(150,105,65,.35)' : 'rgba(240,212,170,.5)'); }],
  carpetcream: ['奶油地氈', 1.5, (x, w, h) => { fill(x, '#f2e8d2', w, h); grain(x, w, h, .14); }],
  carpetblue: ['霧藍地氈', 1.5, (x, w, h) => { fill(x, '#8fb9cc', w, h); grain(x, w, h, .12); }],
  carpetpink: ['蜜桃地氈', 1.5, (x, w, h) => { fill(x, '#f0b9a9', w, h); grain(x, w, h, .12); }],
  sky: ['行喺天空上', 6, (x, w, h) => { fill(x, '#7dbad4', w, h); const r = rng(14); for (let i = 0; i < 9; i++) { x.shadowBlur = 24; x.shadowColor = 'rgba(255,250,230,.9)'; cloud(x, w * (.15 + r() * .7), h * (.12 + r() * .76), 18 + r() * 24, 'rgba(255,250,232,.7)'); } x.shadowBlur = 0; }],
};
// Paint names reference Farrow & Ball colour cards; hex values are on-screen approximations.
export const PAINTS = [
  ['Strong White', 'No.2001', '#e6e3dc'], ['Wimborne White', 'No.239', '#f3efe3'], ['Skimming Stone', 'No.241', '#e4dbd0'], ["Elephant's Breath", 'No.229', '#ccc3b6'],
  ['Setting Plaster', 'No.231', '#e6c9b9'], ['Pink Ground', 'No.202', '#f0d8c9'], ['Dead Salmon', 'No.28', '#b79a8b'], ['Sulking Room Pink', 'No.295', '#a98a87'],
  ['Borrowed Light', 'No.235', '#d5e0e2'], ['Parma Gray', 'No.27', '#b3bfc7'], ['Oval Room Blue', 'No.85', '#7e9396'], ['Stiffkey Blue', 'No.281', '#4a586b'], ['Hague Blue', 'No.30', '#3b4d56'],
  ['Cromarty', 'No.285', '#c9ccc0'], ['Mizzle', 'No.266', '#bfc2b0'], ['Pigeon', 'No.25', '#a4a89a'], ['Breakfast Room Green', 'No.81', '#94a588'],
  ['Cloudling Cream', 'original', '#f8efd4'], ['Hazy Sky', 'original', '#7db9d3'], ['Quiet Glow Night', 'original', '#2c6fa3'], ['Bloom Peach', 'original', '#f1a58b'], ['Same Soft Pink', 'original', '#efaaa8'], ['Butter Star', 'original', '#f8dc96'],
];
export const PATTERNS = {
  plain: ['淨色', null],
  panel: ['護牆板', (x, w, h) => { x.fillStyle = 'rgba(255,255,255,.4)'; x.fillRect(0, h * .62, w, h * .38); x.fillStyle = 'rgba(80,70,60,.18)'; x.fillRect(0, h * .62, w, 3); for (let i = 0; i < 4; i++) { x.strokeStyle = 'rgba(80,70,60,.16)'; x.lineWidth = 3; x.strokeRect(w * (i + .14) / 4, h * .69, w * .72 / 4, h * .23); } }],
  stripe: ['直條', (x, w, h) => { x.fillStyle = 'rgba(255,255,255,.4)'; for (let i = 0; i < 8; i++) x.fillRect(i * w / 8, 0, w / 16, h); }],
  tongue: ['坑板', (x, w, h) => { for (let i = 0; i < 20; i++) { x.fillStyle = 'rgba(80,70,60,.14)'; x.fillRect(i * w / 20, 0, 3, h); x.fillStyle = 'rgba(255,255,255,.3)'; x.fillRect(i * w / 20 + 3, 0, 3, h); } }],
  cloud: ['雲朵', (x, w, h) => { for (let i = 0; i < 12; i++) cloud(x, w * ((i % 3 + .3 + (i / 3 | 0) % 2 * .4) / 3), h * ((i / 3 | 0) + .5) / 4, w * .045, 'rgba(255,252,238,.72)'); }],
  star: ['星星', (x, w, h) => { for (let i = 0; i < 24; i++) { starPath(x, w * ((i % 4 + .25 + (i >> 2) % 2 * .5) / 4), h * ((i >> 2) + .5) / 6, w * .03); x.fillStyle = 'rgba(255,240,190,.85)'; x.fill(); } }],
  gingham: ['格仔', (x, w, h) => { x.fillStyle = 'rgba(255,255,255,.34)'; const s = w / 16; for (let i = 0; i < 16; i += 2) { x.fillRect(i * s, 0, s, h); x.fillRect(0, i * s, w, s); } }],
  dot: ['波點', (x, w, h) => { for (let i = 0; i < 98; i++) dot(x, w * ((i % 7 + .25 + (i / 7 | 0) % 2 * .5) / 7), h * ((i / 7 | 0) + .5) / 14, w * .014, 'rgba(255,252,238,.8)'); }],
  mist: ['霧化漸變', (x, w, h) => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(255,248,224,0)'); g.addColorStop(1, 'rgba(255,248,224,.85)'); fill(x, g, w, h); }],
};

const texCache = new Map();
function wrap(c, rep = 1, square = true) {
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.wrapS = t.wrapT = THREE.RepeatWrapping; if (rep !== 1) t.repeat.set(rep, square ? rep : 1); return t;
}
const TALL = { bluemarine: 1, centimetre: 1, losanges: 1, unikko: 1, unikkoblue: 1, persian: 1, berber: 1, bauhaus: 1, cutout: 1, colorfield: 1, photobunny: 1, checker: 1, checkerpink: 1, stripes: 1, geometri: 1 };
const WIDE = { cardstar: 1, cardheart: 1, cardgift: 1, cardbloom: 1, cardcake: 1, cardlight: 1, serif: 1, horizon: 1 };
const NOGRAIN = { quaderna: 1, cane: 1 };
export function getTexture(name) {
  if (texCache.has(name)) return texCache.get(name);
  const w = WIDE[name] ? 640 : 448, h = TALL[name] ? 640 : 448;
  const [c, x] = cv(w, h); T[name](x, w, h); x.shadowBlur = 0; if (!NOGRAIN[name]) grain(x, w, h, 0.05);
  const t = wrap(c, name === 'cane' || name === 'cord' ? 2 : 1); texCache.set(name, t); return t;
}
export function floorCanvas(id) { const [c, x] = cv(512); FLOORS[id][2](x, 512, 512); grain(x, 512, 512, .035); return c; }
export function wallCanvas(hex, pat) { const [c, x] = cv(512); fill(x, hex, 512, 512); PATTERNS[pat]?.[1]?.(x, 512, 512); grain(x, 512, 512, .03); return c; }
export function floorTexture(id) { const k = 'f:' + id; if (!texCache.has(k)) texCache.set(k, wrap(floorCanvas(id))); return texCache.get(k); }
export function wallTexture(hex, pat) { const k = 'w:' + hex + pat; if (!texCache.has(k)) texCache.set(k, wrap(wallCanvas(hex, pat))); return texCache.get(k); }
export function puffTexture() {
  if (texCache.has('puff')) return texCache.get('puff');
  const [c, x] = cv(256); const r = rng(3);
  for (let i = 0; i < 26; i++) { const a = r() * TAU, d = r() * 58, R = 40 + r() * 30; const g = x.createRadialGradient(128 + Math.cos(a) * d, 132 + Math.sin(a) * d * .7, 0, 128 + Math.cos(a) * d, 132 + Math.sin(a) * d * .7, R); g.addColorStop(0, 'rgba(255,255,255,.34)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 256, 256); }
  const t = wrap(c); texCache.set('puff', t); return t;
}
export function haloTexture() {
  if (texCache.has('halo')) return texCache.get('halo');
  const [c, x] = cv(128); const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(.25, 'rgba(255,255,255,.42)'); g.addColorStop(.6, 'rgba(255,255,255,.1)'); g.addColorStop(1, 'rgba(255,255,255,0)'); fill(x, g, 128, 128);
  const t = wrap(c); texCache.set('halo', t); return t;
}
