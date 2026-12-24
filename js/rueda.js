// La rueda de color: un solo control que se gira como la perilla del volumen. Arrastrar, tocar un color, o flechas del teclado.
import { TONOS, ESPECTRO } from './color.js';
const NS = 'http://www.w3.org/2000/svg', N = TONOS.length, PASO = 360 / N, el = (n, a, p) => { const e = document.createElementNS(NS, n); for (const [k, v] of Object.entries(a)) e.setAttribute(k, v); p?.append(e); return e; };
const punto = (r, g) => { const a = (g - 90) * Math.PI / 180; return `${(r * Math.cos(a)).toFixed(3)} ${(r * Math.sin(a)).toFixed(3)}`; };
const gajo = (a, b, r0, r1) => `M${punto(r1, a)}A${r1} ${r1} 0 0 1 ${punto(r1, b)}L${punto(r0, b)}A${r0} ${r0} 0 0 0 ${punto(r0, a)}Z`;

export function rueda(caja, { elige, inicial = 0, quieto }) {
  const svg = caja.querySelector('svg'), disco = el('g', {}, svg), nombre = caja.querySelector('.tono-nombre'), pista = caja.querySelector('.pista-rueda');
  el('circle', { r: 100, class: 'base' }, disco); for (let i = 0; i < 90; i++) el('path', { d: `M${punto(99.2, i * 4)}L${punto(95.4, i * 4)}`, class: 'muesca' }, disco);
  TONOS.forEach((t, i) => { const g = el('g', { class: 'gajo', 'data-i': i }, disco), a = (i - .5) * PASO + 1.1, b = (i + .5) * PASO - 1.1; if (t.multi) ESPECTRO.forEach((c, k) => el('path', { d: gajo(a + (b - a) * k / 7, a + (b - a) * (k + 1) / 7 + (k < 6 ? .25 : 0), 56, 91), fill: c }, g)); else el('path', { d: gajo(a, b, 56, 91), fill: t.cuerpo }, g); });
  el('circle', { r: 50, class: 'centro' }, disco);
  // pos: colores girados, sin tope (9 = una vuelta)
  let pos = inicial, meta = inicial, vel = 0, agarra = null, marcado = -1, usada = false, saluda = quieto() ? 0 : 1.9; const mod = i => ((i % N) + N) % N;
  try { usada = !!localStorage.getItem('rueda-usada'); } catch { /* sin permiso */ }
  function marca(i, seco) { if (i === marcado) return; const primera = marcado < 0; marcado = i; const t = TONOS[i]; caja.setAttribute('aria-valuenow', i + 1); caja.setAttribute('aria-valuetext', t.nombre); nombre.textContent = t.nombre; if (!primera && !seco) { caja.classList.add('dice'); clearTimeout(marca.r); marca.r = setTimeout(() => caja.classList.remove('dice'), 1800); } disco.querySelectorAll('.gajo').forEach(g => g.classList.toggle('elegido', +g.dataset.i === i)); elige(i, seco || primera); if (!primera && !seco) { try { navigator.vibrate?.(7); localStorage.setItem('tono', TONOS[i].id); } catch { /* sin permiso */ } } }
  const uso = () => { saluda = 0; if (usada) return; usada = true; caja.classList.add('usada'); try { localStorage.setItem('rueda-usada', 1); } catch { /* sin permiso */ } };
  if (usada) caja.classList.add('usada');
  const dibuja = () => disco.setAttribute('transform', `rotate(${(-pos * PASO).toFixed(3)})`);
  function arrastre(zona, cuanto) { // cuanto(evento, anterior) -> colores que avanzó
    let ant = null, x0 = 0, y0 = 0, movio = false, tAnt = 0;
    zona.addEventListener('pointerdown', e => { if (e.button) return; ant = e; x0 = e.clientX; y0 = e.clientY; movio = false; vel = 0; tAnt = e.timeStamp; agarra = zona; meta = pos; zona.setPointerCapture(e.pointerId); caja.classList.add('agarrada'); });
    zona.addEventListener('pointermove', e => { if (!ant || agarra !== zona) return; const d = cuanto(e, ant), dt = Math.max(1, e.timeStamp - tAnt); if (!movio && Math.hypot(e.clientX - x0, e.clientY - y0) > 5) { movio = true; uso(); } if (movio) { pos += d; vel = vel * .6 + d / dt * 1000 * .4; } ant = e; tAnt = e.timeStamp; });
    const suelta = e => { if (!ant) return; const quieta = e.timeStamp - tAnt > 90; ant = null; agarra = null; caja.classList.remove('agarrada'); if (movio) meta = Math.round(pos + (quieta ? 0 : Math.max(-3.2, Math.min(3.2, vel * .22)))); else if (e.type === 'pointerup') zona.toque?.(e); }; zona.addEventListener('pointerup', suelta); zona.addEventListener('pointercancel', suelta);
  }
  const eje = () => { const r = svg.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
  arrastre(caja, (e, a) => { const [cx, cy] = eje(); let d = Math.atan2(e.clientY - cy, e.clientX - cx) - Math.atan2(a.clientY - cy, a.clientX - cx); if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; return -d * 180 / Math.PI / PASO; });
  caja.toque = e => { const g = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('.gajo'); if (!g) return; let d = mod(+g.dataset.i - Math.round(meta)); if (d > N / 2) d -= N; if (d) { uso(); meta = Math.round(meta) + d; } };
  caja.addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; let m = null; if (d) m = Math.round(meta) + d; else if (e.key === 'Home') m = Math.round(meta) - mod(Math.round(meta)); else if (e.key === 'End') m = Math.round(meta) - mod(Math.round(meta)) + N - 1; if (m == null) return; e.preventDefault(); uso(); meta = m; });
  marca(mod(inicial), true); dibuja();
  return {
    pos: () => pos, zona: (z, ancho) => arrastre(z, (e, a) => -(e.clientX - a.clientX) / ancho()), fija(i) { pos = meta = i; saluda = 0; marca(i, true); dibuja(); },
    /** Avanza la rueda; devuelve true mientras se mueve */
    gira(dt) {
      let mueve = false; if (saluda > 0 && !usada) { saluda -= dt; const k = saluda < 1.1 && saluda > 0 ? Math.sin((1.1 - saluda) / 1.1 * Math.PI * 3) * saluda / 1.1 * .30 : 0; disco.setAttribute('transform', `rotate(${(-(pos + k) * PASO).toFixed(3)})`); }
      if (!agarra) { const d = meta - pos; if (Math.abs(d) > .0006) { pos = quieto() ? meta : pos + d * (1 - Math.exp(-dt * 9)); if (Math.abs(meta - pos) < .0006) pos = meta; mueve = true; } } else mueve = true;
      if (mueve) { dibuja(); marca(mod(Math.round(pos))); } return mueve;
    },
  };
}
