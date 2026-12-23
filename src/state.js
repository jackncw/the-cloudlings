// One plain JSON tree is the whole save. Runtime objects never go in here.
import { BY, ITEMS, CATN } from './catalog.js';
import { BUILD } from './buildings.js';
import { BOWS, SPECIES, NPCS } from './chars.js';
const KEY = 'cloudlings.save.v1';
export const LAND = [0, 800, 2600, 7000, 16000, 35000, 70000];
export const half = () => 13 + S.land * 4;
export const roomCost = (b) => [900, 2400, 6000, 14000][b.lv] || 0;
export const roomDim = (b) => { const t = BUILD[b.t]; return [t.rw + b.lv * 1.5, t.rd + b.lv * 1.5]; };
export let S;
let uid = 1; export const nid = () => (S ? S.uid++ : uid++);
const NAMES = '小棉 麻糬 泡芙 奶昔 雲吞 布甸 牛油 豆花 絨絨 露露 米糕 湯圓 可可 暖暖 朵朵 阿星 栗子 糖糖 微微 波波 芝芝 柚子 奶蓋 班戟 蜜瓜 抹茶 月月 梳打 梨子 豆豆 芋圓 杏仁 雪球 果凍 花卷 蛋撻'.split(' ');
export function newResident(n) { const sp = freeKind(), N = NPCS[sp], bows = Object.keys(BOWS).filter((b) => b !== 'none'), used = new Set(S.res.map((r) => r.name)); const name = N && !used.has(N.name) ? N.name : NAMES.map((_, i) => NAMES[(i + n * 5) % NAMES.length]).find((x) => !used.has(x)) || '小雲' + n; const D = ITEMS.filter((i) => !i.own && i.place !== 'rug'); return { id: nid(), sp, bow: bows[(n * 3 + (n / 3 | 0)) % bows.length], acc: pick(N?.hat === 0 ? ['none', 'none', 'none', 'scarf', 'bell'] : ['none', 'none', 'scarf', 'bell', 'flower', 'star', 'heart', 'beret']), name, fav: D[(n * 37 + 11) % D.length].id, visits: 0 }; }
const I = (i, x, z, r = 0, o = {}) => ({ i, v: 0, x, z, y: 0, r, ...o });
export function fresh(sp, name, free) {
  S = { ver: 1, uid: 1, money: 6000, earned: 0, free: !!free, land: 0, day: 0.2, sky: 'auto', sound: true, haze: 1, last: Date.now(), me: { sp, name: name || '', bow: { bunny: 'pink', cat: 'blue', dog: 'sage' }[sp], acc: 'none' }, res: [], b: [], items: [], fav: [], wishes: [], done: 0, seen: {}, tip: 0 };
  const b = (t, x, z, r, v, items) => S.b.push({ id: nid(), t, x, z, r, v, lv: 0, paint: 17, pat: 'plain', floor: 'oak', visits: 0, items });
  b('home', -5, -3.5, 0, 0, [I('hazerug', 0, 0.4, 0), I('cloudpouf', 1.3, 1.2, -0.5), I('stapelliege', -2.8, -1.7, 0), I('winsash', 0, 0, 0, { w: 0, u: -0.3, y: 1.75 }), I('print0', 0, 0, 0, { w: 1, u: 0.4, y: 1.75 }), I('cloudpendant', 0, 0.4, 0, { dr: 0.75 }), I('monstera', 2.9, -2.3, 0)]);
  b('cafe', 5, -4, 0, 2, [I('counter', -1.6, -2.4, 0), I('moka', -1.9, -2.4, 0, { y: 0.925 }), I('picnic', 1.2, 0.3, 0), I('stool60', 0.45, 0.5, 0), I('stool60', 1.9, 0.1, 0), I('e27', 1.2, 0.3, 0, { dr: 0.9 }), I('winarch', 0, 0, 0, { w: 0, u: 1.6, y: 1.7 })]);
  S.b[0].paint = 4; S.b[1].paint = 18; S.b[1].floor = 'checkblue';
  const add = (...a) => S.items.push(I(...a));
  for (let x = -5; x <= 5; x++) add('pathstone', x, 1.5, 0); for (const z of [0.4, -0.6]) { add('pathstone', -5, z); add('pathstone', 5, z); }
  add('cloudtree', -10, -7, 0); add('cloudtree', 0, -8, 1, { v: 2 }); add('smalltree', 10, -6, 2, { v: 3 }); add('smalltree', -9.5, 4, 0, { v: 2 }); add('cloudtree', 9, 6.5, 0, { v: 1 }); add('bush', -8, -1, 0, { v: 1 }); add('bush', 8.8, -1, 1, { v: 2 }); add('flowerbed', -2, -1.5); add('flowerbed', 2, -1.2, 1, { v: 1 }); add('cloudpost', 0, 2.8); add('parkbench', -2.6, 3.4, Math.PI * 0.97); add('mailbox', -7.4, 0);
  for (let n = 0; n < 2; n++) S.res.push(newResident(n));
  fillWishes(); return S;
}
// the species you play is yours alone; everyone else is a different kind for as long as there are kinds left
const KINDS = [...Object.keys(NPCS), ...Object.keys(SPECIES)];
function freeKind(not = []) { const used = new Set(S.res.map((r) => r.sp)), L = KINDS.filter((k) => k !== S.me.sp), F = L.filter((k) => !used.has(k) && !not.includes(k)); return pick(F.length ? F : L); }
function tidyFolk() { const seen = new Set([S.me.sp]); for (const r of S.res) { if (seen.has(r.sp) || !KINDS.includes(r.sp)) { r.sp = freeKind([...seen]); if (NPCS[r.sp]?.hat === 0 && !/none|scarf|bell/.test(r.acc)) r.acc = 'none'; } seen.add(r.sp); } }
export function playAs(sp) { const r = S.res.filter((q) => q.sp === sp), old = S.me.sp; S.me.sp = sp; r.forEach((q, i) => { q.sp = i ? freeKind() : old; }); }
export function load(json) { try { const d = JSON.parse(json ?? localStorage.getItem(KEY)); if (!d || d.ver !== 1 || !Array.isArray(d.b)) return null; const ok = (i) => BY[i.i]; d.items = d.items.filter(ok); d.b = d.b.filter((b) => BUILD[b.t]); d.b.forEach((b) => (b.items = b.items.filter(ok))); d.wishes = d.wishes.filter((w) => w.k !== 'item' || BY[w.i]); S = d; tidyFolk(); return S; } catch { return null; } }
export function save() { if (!S) return false; S.last = Date.now(); try { localStorage.setItem(KEY, JSON.stringify(S)); return true; } catch { return false; } }
export const wipe = () => { try { localStorage.removeItem(KEY); } catch { /* storage unavailable */ } };
// ---- economy ----
export function charmOf(items) { const n = {}; let c = 0; for (const it of items) { const k = (n[it.i] = (n[it.i] || 0) + 1); c += BY[it.i].charm * (k === 1 ? 1 : k < 5 ? 0.4 : 0.1); } return Math.round(c); }
export const payOf = (b) => Math.round(BUILD[b.t].pay * (1 + charmOf(b.items) / 70));
export const townCharm = () => charmOf(S.items) + S.b.reduce((a, b) => a + charmOf(b.items) + 12, 0);
export const cap = () => Math.min(34, 2 + S.b.length * 2 + Math.floor(townCharm() / 55));
export const weight = (b) => Math.sqrt(payOf(b));
export function rate() { let w = 0, p = 0; for (const b of S.b) { const q = weight(b); w += q; p += q * payOf(b); } return w ? Math.round(S.res.length * (p / w) * 1.25) : 0; }
export const allItems = () => [S.items, ...S.b.map((b) => b.items)].flat();
// ---- wishes ----
const pick = (a) => a[Math.floor(Math.random() * a.length)];
export function progress(w) { const A = allItems(); if (w.k === 'item') return [A.some((i) => i.i === w.i) ? 1 : 0, 1]; if (w.k === 'cat') return [Math.min(w.n, A.filter((i) => BY[i.i].cat === w.c).length), w.n]; if (w.k === 'des') return [Math.min(w.n, new Set(A.filter((i) => BY[i.i].designer === w.d).map((i) => i.i)).size), w.n]; if (w.k === 'bld') return [S.b.some((b) => b.t === w.t) ? 1 : 0, 1]; if (w.k === 'res') return [Math.min(w.n, S.res.length), w.n]; return [0, 1]; }
export function wishText(w) { if (w.k === 'item') return `想喺鎮上見到「${BY[w.i].name}」`; if (w.k === 'cat') return `想全鎮有 ${w.n} 件${CATN[w.c]}`; if (w.k === 'des') return `想睇 ${w.n} 款 ${w.d} 嘅作品`; if (w.k === 'bld') return `想有間${BUILD[w.t].zh}`; return `想小鎮有 ${w.n} 位居民`; }
export function fillWishes() {
  let g = 0; while (S.wishes.length < 3 && g++ < 40) {
    const by = pick(S.res); const A = allItems(), own = new Set(A.map((i) => i.i)), budget = Math.max(700, Math.min(S.money, 9000)); let w; const r = Math.random();
    if (r < 0.45) { const L = ITEMS.filter((i) => !own.has(i.id) && !i.path && i.price < budget && i.price > 60); if (!L.length) continue; const f = L.find((i) => i.id === by.fav), i = f && Math.random() < 0.5 ? f : pick(L); w = { k: 'item', i: i.id, gift: Math.round(i.price * 0.5 + 180) }; }
    else if (r < 0.65) { const c = pick(['chair', 'lounge', 'pendant', 'tablelamp', 'floorlamp', 'plant', 'wall', 'rug', 'decor', 'outdoor']), n = A.filter((i) => BY[i.i].cat === c).length + 2 + Math.floor(Math.random() * 2); w = { k: 'cat', c, n, gift: 360 + n * 40 }; }
    else if (r < 0.83) { const C = {}; ITEMS.filter((i) => !i.own && i.price < budget * 1.4).forEach((i) => (C[i.designer] = (C[i.designer] || 0) + 1)); const D = Object.keys(C).filter((d) => C[d] >= 2 && !/植物|傳統/.test(d)); if (!D.length) continue; w = { k: 'des', d: pick(D), n: 2, gift: 760 }; if (progress(w)[0] >= 2) continue; }
    else if (r < 0.93) { const L = Object.values(BUILD).filter((b) => b.price && b.price < budget * 2 && !S.b.some((q) => q.t === b.id)).sort((a, b) => a.price - b.price); if (!L.length) continue; w = { k: 'bld', t: L[0].id, gift: Math.round(L[0].price * 0.35) }; }
    else { const n = S.res.length + 3; if (n > 34) continue; w = { k: 'res', n, gift: 300 + n * 60 }; }
    const same = (q) => q.k === w.k && (q.i === w.i && q.c === w.c && q.d === w.d && q.t === w.t); if (S.wishes.some(same)) continue;
    w.id = nid(); w.by = by.id; S.wishes.push(w);
  }
}
