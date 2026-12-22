import * as T from './three.module.min.js';
import { carga, color } from './objetos.js';
import { Post } from './post.js';
import { FIN, acota, suave, mezcla, pista } from './linea.js';
import * as cueva from './cueva.js';
import * as aire from './aire.js';
import * as estudio from './estudio.js';
import * as sala from './sala.js';
import { interfaz } from './interfaz.js';

const q = new URLSearchParams(location.search), fijo = q.get('f'), solo = q.get('solo');
const quieto = matchMedia('(prefers-reduced-motion: reduce)');
const lienzo = document.getElementById('escena'), raiz = document.documentElement;
const v = { aspecto: 1, vertical: 0, w: 1, h: 1, raton: [0, 0] };

function hay_webgl() { try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; } }

async function inicia() {
  if (!hay_webgl()) { raiz.classList.add('sin-3d', 'listo'); interfaz({ sin3d: true }); return; }
  const render = new T.WebGLRenderer({ canvas: lienzo, antialias: false, powerPreference: 'high-performance', alpha: false, stencil: false });
  render.toneMapping = T.NoToneMapping; render.autoClear = true;
  await Promise.all(['400 40px Anton', '700 40px "Hanken Grotesk Variable"'].map(f => document.fonts.load(f, 'FREEBUDS 7i')));
  await carga();
  const E = {}; for (const [n, m] of Object.entries({ cueva, aire, estudio, sala })) if (!solo || solo.split(',').includes(n)) E[n] = await m.crea(render);
  const post = new Post(render); let calidad = Math.min(devicePixelRatio || 1, matchMedia('(pointer: coarse)').matches ? 1.6 : 2);
  function medida() {
    v.w = lienzo.clientWidth; v.h = lienzo.clientHeight; v.aspecto = v.w / v.h; v.vertical = acota((1.25 - v.aspecto) / .7);
    render.setPixelRatio(calidad); render.setSize(v.w, v.h, false); post.medida(Math.round(v.w * calidad), Math.round(v.h * calidad)); sucio = true;
  }
  let sucio = true, f = 1, meta = 1, antes = 0, reloj = 0, lentos = 0; const ui = interfaz({ color, cuadro: () => f, salta: n => scrollTo({ top: (n - 1) / (FIN - 1) * (raiz.scrollHeight - innerHeight), behavior: quieto.matches ? 'auto' : 'smooth' }), despierta: () => sucio = true, anclas: n => E[n]?.anclas() ?? [[.5, .5], [.5, .5], [.5, .5]] });
  const lee = () => { meta = 1 + (FIN - 1) * acota(scrollY / Math.max(1, raiz.scrollHeight - innerHeight)); };
  addEventListener('scroll', lee, { passive: true }); addEventListener('resize', () => { medida(); lee(); }); lee(); f = fijo ? +fijo : meta;
  addEventListener('pointermove', e => { if (e.pointerType === 'mouse') v.raton = [e.clientX / v.w * 2 - 1, e.clientY / v.h * 2 - 1]; }, { passive: true });

  // qué escena se ve en cada cuadro y cómo se funden
  function toma(f) {
    if (f < 108) return ['cueva', 'aire', suave(100, 107, f)];
    if (f < 188) return ['aire', 'estudio', suave(181.6, 184.2, f)];
    return ['estudio', 'sala', suave(293.6, 296.4, f)];
  }
  const vel = pista([95, 0], [98, .34], [101, .85], [105, .75], [109, 0], [174, 0], [179, .22], [182, .34], [185, 0], [290, 0], [294.5, .35], [298, 0]);
  function dibuja(t) {
    const [a, b, x] = toma(f); const A = E[a] ?? Object.values(E)[0], B = E[b];
    const usaA = x < .999 || !B, usaB = x > .001 && B;
    if (usaA) A.actualiza(f, v, t); if (usaB) B.actualiza(f, v, t);
    const w = quieto.matches ? 0 : vel(f), dir = f < 120 ? [.055, .035] : f < 200 ? [.05, -.012] : [.0, .03];
    post.dibuja(usaA ? A : B, usaA && usaB ? B : null, x, { t: fijo ? 0 : t, brillo: f > 184 && f < 294 ? .35 : 1.15, destello: suave(181.6, 184.4, f) * (1 - suave(185.4, 196, f)), vel: w > .01 ? [dir[0] * w, dir[1] * w] : [0, 0] });
  }
  function cuadro(ms) {
    const s = ms / 1000, dt = Math.min(.1, s - antes || .016); antes = s; reloj += dt;
    if (!fijo) { const k = quieto.matches ? 1 : 1 - Math.exp(-dt * 5.2); f += (meta - f) * k; if (Math.abs(meta - f) < .004) f = meta; }
    if (color.uFrente.value < 1) { color.uFrente.value = quieto.matches ? 1 : Math.min(1, color.uFrente.value + dt / 1.15); if (color.uFrente.value >= 1) color.uDesde.value = color.uTono.value; }
    dibuja(reloj); ui.cuadro(f, v);
    // si el equipo no da, baja la resolución antes que la fluidez
    if (!fijo && !document.hidden) { lentos = dt > .034 ? lentos + 1 : Math.max(0, lentos - .5); if (lentos > 40 && calidad > .8) { calidad = Math.max(.8, calidad * .8); lentos = 0; medida(); } }
    if (!fijo) requestAnimationFrame(cuadro); else { document.title = 'ok'; }
  }
  medida(); await document.fonts.ready;
  if (fijo) { color.uTono.value = color.uDesde.value = +(q.get('t') || 0); ui.tono(+(q.get('t') || 0)); reloj = 0; addEventListener('resize', () => dibuja(0)); window.__E = E; window.__color = color; window.__pon = (n, t) => { f = n; if (t != null) { color.uTono.value = color.uDesde.value = t; ui.tono(t); } dibuja(0); ui.cuadro(f, v); }; cuadro(0); }
  else requestAnimationFrame(cuadro);
  raiz.classList.add('listo');
}
inicia().catch(e => { console.error(e); raiz.classList.add('sin-3d', 'listo'); });

