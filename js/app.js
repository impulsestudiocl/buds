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
  const gl = render.getContext(), info = gl.getExtension('WEBGL_debug_renderer_info'), placa = info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : '', sin_placa = /swiftshader|llvmpipe|software|basic render/i.test(placa);
  const post = new Post(render), MIN = sin_placa ? .5 : .75, max = Math.min(devicePixelRatio || 1, 2); let calidad = fijo ? max : 1, techo = max, sucio = true;
  function medida(c = calidad) {
    calidad = c; v.w = lienzo.clientWidth; v.h = lienzo.clientHeight; v.aspecto = v.w / v.h; v.vertical = acota((1.25 - v.aspecto) / .7); v.vez = (v.vez ?? 0) + 1;
    render.setPixelRatio(calidad); render.setSize(v.w, v.h, false); post.medida(Math.round(v.w * calidad), Math.round(v.h * calidad)); sucio = true;
  }
  let f = 1, meta = 1, antes = 0, reloj = 0, par = 0; const ui = interfaz({ color, cuadro: () => f, salta: n => scrollTo({ top: (n - 1) / (FIN - 1) * (raiz.scrollHeight - innerHeight), behavior: quieto.matches ? 'auto' : 'smooth' }), despierta: () => sucio = true, anclas: n => E[n]?.anclas() ?? [[.5, .5], [.5, .5], [.5, .5]] });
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
  function dibuja(t, n = f) { const f = n;
    const [a, b, x] = toma(f); const A = E[a] ?? Object.values(E)[0], B = E[b];
    const usaA = x < .999 || !B, usaB = x > .001 && B;
    if (usaA) A.actualiza(f, v, t); if (usaB) B.actualiza(f, v, t);
    const w = quieto.matches ? 0 : vel(f), dir = f < 120 ? [.055, .035] : f < 200 ? [.05, -.012] : [.0, .03];
    post.dibuja(usaA ? A : B, usaA && usaB ? B : null, x, { t: fijo ? 0 : t, brillo: f > 184 && f < 294 ? .35 : 1.15, destello: suave(181.6, 184.4, f) * (1 - suave(185.4, 196, f)), vel: w > .01 ? [dir[0] * w, dir[1] * w] : [0, 0] });
  }
  // --- rendimiento ---
  const punto = new Uint8Array(4), espera = () => new Promise(r => requestAnimationFrame(r));
  const cuesta = n => { const a = performance.now(); dibuja(0, n); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, punto); return performance.now() - a; };
  /** Pasa una vez por cada escena durante la carga (así no se traba al llegar) y elige la resolución según lo que tarda este equipo */
  async function prepara() {
    medida(.25); for (const n of [60, 80, 104, 140, 182, 230, 253, 276, 295, 330, 380]) { dibuja(0, n); await espera(); }
    medida(sin_placa ? MIN : 1); cuesta(80); const ms = [cuesta(80), cuesta(80), cuesta(80)].sort((a, b) => a - b)[1];
    post.muestras(sin_placa ? 0 : ms > 13 ? 2 : 4); medida(sin_placa ? MIN : Math.min(max, Math.max(MIN, Math.sqrt(8 / ms))));
  }
  // vigila los cuadros mientras hay movimiento: baja rápido si se atrasa, sube de a poco si sobra
  const tiempos = []; let buenos = 0, fps = 0;
  function vigila(ms) {
    tiempos.push(ms); if (tiempos.length < 14) return; const m = [...tiempos].sort((a, b) => a - b)[7]; tiempos.length = 0; fps = 1000 / m;
    // hay navegadores limitados a 30 cuadros/s (ahorro de energía): ahí bajar la resolución no acelera nada, solo se ve peor
    const frenado = m > 21.5 && Math.min(cuesta(f), cuesta(f)) < 12;
    if (m > 21.5 && !frenado && calidad > MIN) { techo = calidad * .97; buenos = 0; medida(Math.max(MIN, calidad * Math.max(.7, Math.min(.92, Math.sqrt(16.7 / m))))); if (m > 30) post.muestras(Math.min(post.a.samples, 2)); }
    else if (m < 18.5 || frenado) buenos++; else buenos = 0;
  }
  const panel = location.hash === '#info' ? document.body.appendChild(Object.assign(document.createElement('output'), { className: 'panel' })) : null;
  function cuadro(ms) {
    const paso = ms - antes, dt = Math.min(.1, paso / 1000 || .016); antes = ms; reloj += dt;
    const mueve = Math.abs(meta - f) > .004;
    if (!fijo) { const k = quieto.matches ? 1 : 1 - Math.exp(-dt * 9); f = mueve ? f + (meta - f) * k : meta; }
    const pinta = color.uFrente.value < 1; if (pinta) { color.uFrente.value = quieto.matches ? 1 : Math.min(1, color.uFrente.value + dt / 1.15); if (color.uFrente.value >= 1) color.uDesde.value = color.uTono.value; }
    // cambiar la resolución borra el lienzo: va siempre antes de dibujar, nunca después
    if (!fijo && (mueve || pinta) && paso < 250) vigila(paso);
    else if (!mueve && !pinta && buenos >= 5 && calidad * 1.18 < techo) { buenos = 0; medida(calidad * 1.18); }
    // en reposo: donde los audífonos flotan va a media velocidad; donde nada se mueve, no se dibuja
    const activo = mueve || pinta || sucio || fijo, flota = f > 100 && f < 336 && !quieto.matches; par ^= 1;
    if (activo || (flota && par)) { dibuja(quieto.matches ? 0 : reloj); ui.cuadro(f, v); sucio = false; }
    if (panel && par) panel.textContent = `${fps.toFixed(0)} cuadros/s · ${Math.round(v.w * calidad)}×${Math.round(v.h * calidad)} · bordes ×${post.a.samples} · ${placa || 'gráfica desconocida'}`;
    if (!fijo) requestAnimationFrame(cuadro); else { document.title = 'ok'; }
  }
  if (!fijo) await prepara(); else medida();
  await document.fonts.ready; sucio = true;
  if (fijo) { color.uTono.value = color.uDesde.value = +(q.get('t') || 0); ui.tono(+(q.get('t') || 0)); reloj = 0; addEventListener('resize', () => dibuja(0)); window.__E = E; window.__color = color; window.__pon = (n, t) => { f = n; if (t != null) { color.uTono.value = color.uDesde.value = t; ui.tono(t); } dibuja(0); ui.cuadro(f, v); }; cuadro(0); }
  else requestAnimationFrame(ms => { antes = ms; cuadro(ms); });
  raiz.classList.add('listo');
}
inicia().catch(e => { console.error(e); raiz.classList.add('sin-3d', 'listo'); });

