// Junta toda la página en un solo .html que se abre sin servidor.
// Uso: node un_archivo.mjs <salida.html>   (necesita "esbuild" instalado)
import { build } from 'esbuild'; import { readFileSync as lee, writeFileSync, readdirSync } from 'fs'; import { resolve } from 'path';
const R = resolve(import.meta.dirname, '..'), b64 = f => lee(`${R}/${f}`).toString('base64'), A = {};
for (const f of readdirSync(`${R}/modelos`)) A['modelos/' + f] = b64('modelos/' + f);
for (const f of readdirSync(`${R}/img`)) if (!f.startsWith('fija')) A['img/' + f] = b64('img/' + f);
const entrada = `import { DefaultLoadingManager as M } from './three.module.min.js';
const A = window.__A, w = window.fetch.bind(window), trae = u => { const s = atob(A[u]), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return b; };
window.fetch = (u, ...r) => A[u] ? Promise.resolve(new Response(trae(u))) : w(u, ...r); M.setURLModifier(u => A[u] ? 'data:image/webp;base64,' + A[u] : u); import('./app.js');`;
const js = (await build({ stdin: { contents: entrada, resolveDir: `${R}/js` }, bundle: true, minify: true, format: 'iife', write: false, legalComments: 'none' })).outputFiles[0].text.replaceAll('</script', '<\\/script');
let css = lee(`${R}/css/estilo.css`, 'utf8').replace(/url\(\.\.\/([^)]+)\)/g, (_, f) => `url(data:${f.endsWith('woff2') ? 'font/woff2' : 'image/webp'};base64,${b64(f)})`);
let h = lee(`${R}/index.html`, 'utf8').replace(/<link rel="preload"[^>]+>\n/, '').replace('<link rel="stylesheet" href="css/estilo.css">', () => `<style>${css}</style>`).replace('<script type="module" src="js/app.js"></script>', () => `<script>window.__A=${JSON.stringify(A)}</script>\n<script>${js}</script>`);
writeFileSync(process.argv[2], h); console.log((h.length / 1048576).toFixed(1) + ' MB');
