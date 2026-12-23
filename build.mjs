// Bundles src/ into one self-contained index.html (no network needed at runtime).
import { build } from 'esbuild';
import fs from 'node:fs';
const entry = process.argv[2] || 'src/main.js', out = process.argv[3] || 'index.html';
const r = await build({ entryPoints: [entry], bundle: true, minify: true, format: 'iife', target: 'es2021', write: false, legalComments: 'none' });
const font = fs.readFileSync('node_modules/@fontsource-variable/quicksand/files/quicksand-latin-wght-normal.woff2').toString('base64');
const js = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const html = fs.readFileSync('src/index.src.html', 'utf8').replace('/*CSS*/', () => fs.readFileSync('src/ui.css', 'utf8')).replace('__FONT__', () => font).replace('/*JS*/', () => js);
fs.writeFileSync(out, html); console.log(out, (html.length / 1024).toFixed(0) + ' KB');
