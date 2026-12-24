// Textos, navegación y rueda. No toca el 3D: solo lee en qué paso va el recorrido.
import { banda } from './linea.js';
import { TONOS } from './color.js';
import { rueda } from './rueda.js';
const raiz = document.documentElement, $ = (s, d = document) => [...d.querySelectorAll(s)], quieto = matchMedia('(prefers-reduced-motion: reduce)');

export function interfaz({ salta, elige, despierta, paso, plano }) {
  const bloques = $('[data-v]').map(o => ({ o, v: o.dataset.v.split(',').map(Number), antes: -1 })), enlaces = $('[data-ir]'), fin = document.querySelector('.final');
  let guardado = 0; try { guardado = Math.max(0, TONOS.findIndex(t => t.id === localStorage.getItem('tono'))); } catch { /* sin permiso */ }
  const R = rueda(document.getElementById('rueda'), { inicial: guardado, quieto: () => quieto.matches, elige: (i, seco) => { raiz.dataset.tono = TONOS[i].id; elige(i, seco); } });
  R.zona(document.querySelector('.agarre'), () => Math.max(150, innerWidth * .22));
  enlaces.forEach(a => a.addEventListener('click', e => { if (plano) return; e.preventDefault(); salta(+a.dataset.ir); if (a.classList.contains('salto')) document.getElementById('rueda').focus({ preventScroll: true }); }));
  let tramo = '';
  return {
    giro: R.pos, gira: R.gira, fija: R.fija,
    cuadro(f, v) {
      // letra oscura sobre los fondos claros. La placa de arena es oscura en todos los colores
      const claro = TONOS[((Math.round(R.pos()) % 9) + 9) % 9].claro, placa = f > 170 && f < 505, cielo = f > 262; raiz.classList.toggle('oscura', !!claro && (!placa || cielo)); raiz.classList.toggle('frase-oscura', !!claro && (!placa || (cielo && v.vertical > .4)));
      for (const b of bloques) { const a = banda(f, ...b.v); if (a === b.antes || (Math.abs(a - b.antes) < .002 && a !== 0 && a !== 1)) continue; b.antes = a; b.o.style.opacity = a; b.o.style.visibility = a > .001 ? 'visible' : 'hidden'; b.o.style.pointerEvents = a > .5 ? '' : 'none'; }
      const t = f < 150 ? 'portada' : f < 518 ? 'arena' : f < 830 ? 'mar' : 'vitrina'; if (t !== tramo) { tramo = t; raiz.dataset.tramo = t; enlaces.forEach(a => a.toggleAttribute('aria-current', a.dataset.tramo === t)); }
    },
  };
}
