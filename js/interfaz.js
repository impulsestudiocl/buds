// Textos, navegación, guías y cambio de color. No toca el 3D: solo lee el cuadro actual.
import { banda, suave } from './linea.js';

const RASGOS = document.querySelector('.rasgos'), TRAMOS = [104, 183.8, 295], raiz = document.documentElement, $ = (s, d = document) => [...d.querySelectorAll(s)];

export function interfaz({ color, cuadro, salta, despierta, anclas, sin3d }) {
  const bloques = $('[data-v]').map(o => ({ o, v: o.dataset.v.split(',').map(Number), vm: (o.dataset.vm ?? o.dataset.v).split(',').map(Number), antes: -1 }));
  const svg = document.querySelector('.guias'), NS = 'http://www.w3.org/2000/svg', aviso = document.querySelector('.aviso'), menu = $('.menu a');
  const guias = bloques.filter(b => b.o.dataset.guia).map(b => {
    const [escena, n, x, y, xm, ym] = b.o.dataset.guia.split(','), linea = document.createElementNS(NS, 'path'), punto = document.createElementNS(NS, 'circle'); punto.setAttribute('r', 3.2); svg.append(linea, punto);
    return { b, escena, n: +n, l: [+x, +y], m: [+xm, +ym], linea, punto };
  });

  // --- color ---
  let tono = 0; const botones = $('[data-tono]');
  function marca(t) { tono = t; botones.forEach(b => b.setAttribute('aria-pressed', +b.dataset.tono === t)); raiz.classList.toggle('blanco', !!t); }
  function cambia(t) {
    if (t === tono) return; marca(t); aviso.textContent = t ? 'Audífonos en blanco' : 'Audífonos en negro';
    if (color) { color.uDesde.value = color.uFrente.value < 1 && color.uFrente.value > .5 ? color.uTono.value : color.uFrente.value < 1 ? color.uDesde.value : 1 - t; color.uTono.value = t; color.uFrente.value = 0; despierta?.(); }
    try { localStorage.setItem('tono', t); } catch { /* sin almacenamiento */ }
  }
  botones.forEach(b => b.addEventListener('click', () => cambia(+b.dataset.tono)));
  if (!new URLSearchParams(location.search).has('f')) try { const g = +localStorage.getItem('tono'); if (g === 1) { marca(1); if (color) color.uTono.value = color.uDesde.value = 1; } } catch { /* sin almacenamiento */ }

  // --- saltos ---
  if (!sin3d) {
    $('a[data-ir]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); salta(+a.dataset.ir); }));
    document.querySelector('.salto').addEventListener('click', e => { e.preventDefault(); salta(384); document.querySelector('.cierre .lleno').focus({ preventScroll: true }); });
    // con teclado: si el foco entra a un bloque oculto, la página va hasta él
    document.querySelector('.cierre').addEventListener('focusin', e => { if (cuadro() < 361 && e.target.matches(':focus-visible')) salta(384); });
  }
  const ficha = document.getElementById('ficha'); document.querySelector('.ficha').addEventListener('click', () => ficha.showModal());
  ficha.addEventListener('click', e => { if (e.target === ficha || e.target.closest('.cierra button')) ficha.close(); });

  let dia = null, tramo = -1;
  return {
    tono: marca,
    cuadro(f, v) {
      const m = v.vertical > .4;
      for (const b of bloques) { const a = banda(f, ...(m ? b.vm : b.v)); if (Math.abs(a - b.antes) < .002 && a !== 0 && a !== 1 || a === b.antes) continue; b.antes = a; b.o.style.opacity = a; b.o.style.visibility = a > .001 || b.o.matches('.cierre') ? 'visible' : 'hidden'; if (b.o.matches('.cierre')) b.o.style.pointerEvents = a > .3 ? '' : 'none'; }
      RASGOS.style.setProperty('--baja', m ? 0 : suave(37, 47, f).toFixed(3));
      const d = f > 183.6 && f < 295; if (d !== dia) { dia = d; raiz.classList.toggle('dia', d); }
      const t = TRAMOS.filter(x => f >= x).length; if (t !== tramo) { tramo = t; menu.forEach((a, i) => i === t ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')); }
      // guías: salen de la etiqueta, quiebran y llegan al audífono
      const listas = {};
      for (const g of guias) {
        const a = g.b.antes; g.linea.style.opacity = g.punto.style.opacity = a; g.linea.style.visibility = g.punto.style.visibility = a > .001 ? 'visible' : 'hidden'; if (a <= .001) continue;
        const p = m ? g.m : g.l, o = g.b.o; if (g.vez !== v.vez) { g.vez = v.vez; o.style.left = p[0] * 100 + '%'; o.style.top = p[1] * 100 + '%'; g.w = o.offsetWidth; g.h = o.offsetHeight; } // se mide solo al cambiar el tamaño
        const [ax, ay] = (listas[g.escena] ??= anclas(g.escena))[g.n], X = ax * v.w, Y = ay * v.h, y = p[1] * v.h, w = g.w, x0 = p[0] * v.w, izq = X < x0 + w / 2, x = izq ? x0 : x0 + w, k = (izq ? -1 : 1) * Math.min(26, Math.abs(X - x) * .3);
        if (m) { const s = Math.min(x0 + w - 24, Math.max(x0 + 24, X)), h = g.h / 2 * (Y > y ? 1 : -1); g.linea.setAttribute('d', `M${s} ${y + h}V${y + h * 1.7}L${X} ${Y}`); }
        else g.linea.setAttribute('d', `M${x} ${y}H${x + k}L${X} ${Y}`); g.punto.setAttribute('cx', X); g.punto.setAttribute('cy', Y);
      }
    }
  };
}
