import seating from './cat_seating.js';
import light from './cat_light.js';
import home from './cat_home.js';
import { proto } from './kit.js';

export const CATS = [
  ['chair', '餐椅'], ['lounge', '休閒椅'], ['sofa', '沙發'], ['stool', '凳仔'], ['table', '枱'], ['storage', '收納'], ['bed', '床'],
  ['pendant', '吊燈'], ['floorlamp', '座地燈'], ['tablelamp', '枱燈'], ['walllamp', '壁燈'],
  ['rug', '地氈'], ['wall', '牆飾'], ['window', '門窗'], ['decor', '擺設'], ['tech', '影音'], ['plant', '植物'], ['kitchen', '廚浴'], ['outdoor', '戶外'], ['path', '小路'],
];
export const CATN = Object.fromEntries(CATS);
export const ITEMS = [], BY = {};
const add = (id, cat, name, designer, brand, year, price, finishes, build, o = {}) => {
  if (BY[id]) throw new Error('duplicate item ' + id);
  const it = { id, cat, name, designer, brand, year, price, finishes, build, place: o.p || 'floor', seat: o.seat, note: o.n, lie: o.lie, music: o.music, path: o.path };
  it.own = brand.includes('cloudlings'); it.charm = Math.max(1, Math.round(Math.sqrt(price) * 0.6)) + (it.own ? 1 : 2);
  ITEMS.push(it); BY[id] = it;
};
seating(add); light(add); home(add);
export const model = (it, v = 0) => proto(it.id + '|' + v, (k) => it.build(k, ...(it.finishes[v] || it.finishes[0]).slice(1)));
export const DESIGNERS = [...new Set(ITEMS.filter((i) => !i.own && !/植物|傳統/.test(i.designer)).map((i) => i.designer))].sort();
export const BRANDS = [...new Set(ITEMS.filter((i) => i.place && !/Handwoven/.test(i.brand)).map((i) => i.brand))].sort();
