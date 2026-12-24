// Motor: decide qué escena se ve, cómo se pasa de una a otra y a qué resolución se dibuja.
import * as T from './three.module.min.js';
import { carga } from './objetos.js';
import { color, TONOS, pon, cambia, avanza, tono } from './color.js';
import { Post } from './post.js';
import { FIN, acota, suave, mezcla, pista } from './linea.js';
import * as portada from './portada.js';
import * as arena from './arena.js';
import * as mar from './mar.js';
import * as vitrina from './vitrina.js';
import { interfaz } from './interfaz.js';

const q = new URLSearchParams(location.search), fijo = q.get('f'); // ?f=430&t=4 deja quieto un paso, para revisar
const quieto = matchMedia('(prefers-reduced-motion: reduce)'), lienzo = document.getElementById('escena'), raiz = document.documentElement, v = { aspecto: 1, vertical: 0, w: 1, h: 1, raton: [0, 0] };
const hay_webgl = () => { try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; } };
const CRUZA = 214, ONDA = [496, 540], CIRCULO = [806, 846];

async function inicia() {
  if (q.has('sin3d') || !hay_webgl()) return plano();
  const render = new T.WebGLRenderer({ canvas: lienzo, antialias: false, powerPreference: 'high-performance', alpha: false, stencil: false }); render.toneMapping = T.NoToneMapping;
  const gl = render.getContext(), info = gl.getExtension('WEBGL_debug_renderer_info'), placa = info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : '', sin_placa = /swiftshader|llvmpipe|software|basic render/i.test(placa), chico = matchMedia('(max-width: 820px)').matches || sin_placa;
  const progreso = n => raiz.style.setProperty('--carga', n); await Promise.all([document.fonts.load('860 40px Unbounded', 'BUDSCO'), carga()]); progreso(.45);
  const E = {}; let sucio = true, f = 1;
  const ui = interfaz({ salta: n => scrollTo({ top: (n - 1) / (FIN - 1) * (raiz.scrollHeight - innerHeight), behavior: quieto.matches ? 'auto' : 'smooth' }), elige: (i, seco) => { if (seco) pon(i); else cambia(i); E.vitrina?.nombra(i); sucio = true; }, despierta: () => { sucio = true; }, paso: () => f });
  E.portada = await portada.crea(render); progreso(.6); E.arena = await arena.crea(render, { cuantos: chico ? 34000 : 72000 }); progreso(.8); E.mar = await mar.crea(render); E.vitrina = await vitrina.crea(render); E.vitrina.nombra(tono()); progreso(.9);
  const post = new Post(render), MIN = .5, max = Math.min(devicePixelRatio || 1, 2); let calidad = fijo ? max : 1, techo = max;
  function medida(c = calidad) {
    calidad = c; v.w = lienzo.clientWidth; v.h = lienzo.clientHeight; v.aspecto = v.w / v.h; v.vertical = acota((1.25 - v.aspecto) / .45); const W = Math.round(v.w * c), H = Math.round(v.h * c);
    render.setPixelRatio(c); render.setSize(v.w, v.h, false); post.medida(W, H); color.uPantalla.value.set(W, H); sucio = true;
  }
  let meta = 1, antes = 0, reloj = 0, par = 0;
  const lee = () => { meta = 1 + (FIN - 1) * acota(scrollY / Math.max(1, raiz.scrollHeight - innerHeight)); };
  addEventListener('scroll', lee, { passive: true }); addEventListener('resize', () => { medida(); lee(); }); lee(); f = fijo ? +fijo : meta;
  addEventListener('pointermove', e => { if (e.pointerType === 'mouse') v.raton = [e.clientX / v.w * 2 - 1, e.clientY / v.h * 2 - 1]; }, { passive: true });

  const zoom = pista([150, 0], [196, .10], [214, .16], [232, 0], [500, 0], [518, .07], [540, 0], [770, 0], [808, .12], [838, .05], [850, 0]); let raton = [0, 0];
  const mueve_a = (E, f, t) => { E.actualiza(f, v, t, ui.giro()); E.escena.updateMatrixWorld(); }, pinta = (E, f, t, a, o) => { mueve_a(E, f, t); E.antes?.(render, post.w, post.h); post.toma(E, a, o); };
  // en un cambio de escena se ven dos a la vez: de cada una se dibuja solo su parte
  const adentro = ([x, y, r]) => { const m = r + .10, k = m / v.aspecto; return { solo: [x - k, y - m, x + k, y + m] }; }, afuera = ([x, y, r]) => (r > .11 ? { tapa: [x, y, r - .10] } : {});
  function dibuja(t, n = f) {
    const real = v.raton; raton = raton.map((x, i) => x + (real[i] - x) * .08); v.raton = quieto.matches || fijo ? [0, 0] : raton; let onda = null;
    if (n < CRUZA) { const P = E.portada; mueve_a(P, n, t); if (P.abre(n) > 0) { pinta(E.arena, n, t, post.b, { solo: P.marco() }); P.portal.tB.value = post.b.texture; } post.toma(P, post.a); }
    else if (n < ONDA[1]) { if (n > ONDA[0]) { const x = (n - ONDA[0]) / (ONDA[1] - ONDA[0]); onda = [.5, .5, x * x * (Math.hypot(v.aspecto, 1) / 2 + .2)]; pinta(E.mar, n, t, post.b, adentro(onda)); } pinta(E.arena, n, t, post.a, onda ? afuera(onda) : {}); }
    else if (n < CIRCULO[1]) { if (n > CIRCULO[0]) { mueve_a(E.mar, n, t); const s = E.mar.sol, x = (n - CIRCULO[0]) / (CIRCULO[1] - CIRCULO[0]); onda = [s.x * .5 + .5, s.y * .5 + .5, x * x * (Math.hypot(v.aspecto, 1) * .62 + .2)]; pinta(E.vitrina, n, t, post.b, adentro(onda)); } pinta(E.mar, n, t, post.a, onda ? afuera(onda) : {}); }
    else pinta(E.vitrina, n, t, post.a);
    v.raton = real; post.sale({ onda, brillo: 1, zoom: quieto.matches ? 0 : zoom(n), t: fijo ? 0 : t });
  }
  // --- rendimiento ---
  const punto = new Uint8Array(4), espera = () => new Promise(r => requestAnimationFrame(r)), cuesta = n => { const a = performance.now(); dibuja(0, n); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, punto); return performance.now() - a; };
  /** Pasa una vez por cada escena durante la carga (así no se traba al llegar) y elige la resolución según lo que tarda este equipo */
  async function prepara() {
    medida(.25); for (const n of [20, 170, 300, 420, 518, 600, 740, 826, 960]) { dibuja(0, n); await espera(); }
    medida(sin_placa ? MIN : 1); cuesta(620); const ms = [cuesta(620), cuesta(180), cuesta(300)].sort((a, b) => a - b)[1]; post.muestras(sin_placa ? 0 : ms > 13 ? 2 : 4); medida(sin_placa ? MIN : Math.min(max, Math.max(MIN, Math.sqrt(8 / ms))));
  }
  // vigila los cuadros mientras hay movimiento: baja rápido si se atrasa, sube de a poco si sobra
  const tiempos = []; let buenos = 0, fps = 0;
  function vigila(ms) {
    tiempos.push(ms); if (tiempos.length < 14) return; const m = [...tiempos].sort((a, b) => a - b)[7]; tiempos.length = 0; fps = 1000 / m;
    // hay navegadores limitados a 30 cuadros/s (ahorro de energía): ahí bajar la resolución no acelera nada, solo se ve peor
    const frenado = m > 21.5 && Math.min(cuesta(f), cuesta(f)) < 12;
    if (m > 21.5 && !frenado && calidad > MIN) { techo = calidad * .97; buenos = 0; medida(Math.max(MIN, calidad * Math.max(.7, Math.min(.92, Math.sqrt(16.7 / m))))); if (m > 30) post.muestras(Math.min(post.a.samples, 2)); } else if (m < 18.5 || frenado) buenos++; else buenos = 0;
  }
  const panel = location.hash === '#info' ? document.body.appendChild(Object.assign(document.createElement('output'), { className: 'panel' })) : null; let perdido = false;
  lienzo.addEventListener('webglcontextlost', e => { e.preventDefault(); perdido = true; }); lienzo.addEventListener('webglcontextrestored', () => location.reload());
  function cuadro(ms) {
    const paso = ms - antes, dt = Math.min(.1, paso / 1000 || .016); antes = ms; reloj += dt; const mueve = Math.abs(meta - f) > .01; if (!fijo) { const k = quieto.matches ? 1 : 1 - Math.exp(-dt * 8); f = mueve ? f + (meta - f) * k : meta; }
    const cambiando = avanza(dt, quieto.matches ? 0 : 1.05), rueda = ui.gira(dt); par ^= 1;
    // cambiar la resolución borra el lienzo: va siempre antes de dibujar, nunca después
    if ((mueve || cambiando || rueda) && paso < 250) vigila(paso); else if (!mueve && !cambiando && buenos >= 5 && calidad * 1.18 < techo) { buenos = 0; medida(calidad * 1.18); }
    // en reposo todo sigue vibrando, pero a media velocidad
    if (!perdido && (mueve || cambiando || rueda || sucio || (par && !quieto.matches))) { dibuja(quieto.matches ? 0 : reloj); ui.cuadro(f, v); sucio = false; }
    if (panel && par) panel.textContent = `${fps.toFixed(0)} cuadros/s · ${Math.round(v.w * calidad)}×${Math.round(v.h * calidad)} · bordes ×${post.a.samples} · ${placa || 'gráfica desconocida'}`; requestAnimationFrame(cuadro);
  }
  if (fijo) { medida(); ui.fija(+(q.get('t') || 0)); window.__pon = (n, t, p = 1, d) => { f = n; if (t != null) ui.fija(t); if (d != null) { pon(d); cambia(t); color.uFrente.value = p; } dibuja(+(q.get('s') || 3)); ui.cuadro(f, v); }; window.__v = v; window.__E = E; __pon(f); addEventListener('resize', () => { medida(); __pon(f); }); document.title = 'ok'; }
  else { await prepara(); sucio = true; requestAnimationFrame(ms => { antes = ms; cuadro(ms); }); window.__estado = () => ({ f, fps, calidad, tono: tono() }); }
  progreso(1); raiz.classList.add('listo');
}
/** Sin 3D: la misma página con una foto fija por color */
function plano() { const foto = document.querySelector('.foto'), ui = interfaz({ plano: true, elige: i => { foto.src = `img/${TONOS[i].id}.webp`; foto.alt = `Buds y headphones en ${TONOS[i].nombre.toLowerCase()}`; }, salta() {}, despierta() {}, paso: () => 1 }); raiz.classList.add('sin-3d', 'listo'); let a = 0; const c = ms => { ui.gira(Math.min(.1, (ms - a) / 1000)); a = ms; requestAnimationFrame(c); }; requestAnimationFrame(c); }
inicia().catch(e => { console.error(e); plano(); });
