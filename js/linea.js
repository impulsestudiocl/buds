// Línea de tiempo. Todo se anima en "cuadros" 1..384: la misma cuenta del video de referencia.
export const FIN = 384;
export const acota = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const suave = (a, b, x) => { const t = acota((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const mezcla = (a, b, t) => a + (b - a) * t;
export const banda = (f, a, b, c, d) => suave(a, b, f) * (1 - suave(c, d, f)); // entra en a..b, sale en c..d

/** pista([cuadro, valor], ...) -> función suave que pasa por cada punto sin sobrepasarse (PCHIP) */
export function pista(...P) {
  const n = P.length, x = P.map(p => p[0]), k = Array.isArray(P[0][1]) ? P[0][1].length : 0, y = P.map(p => k ? p[1] : [p[1]]), m = [];
  for (let c = 0; c < (k || 1); c++) {
    const d = []; for (let i = 0; i < n - 1; i++) d.push((y[i + 1][c] - y[i][c]) / (x[i + 1] - x[i]));
    const s = Array(n).fill(0); for (let i = 1; i < n - 1; i++) if (d[i - 1] * d[i] > 0) { const h0 = x[i] - x[i - 1], h1 = x[i + 1] - x[i], w1 = 2 * h1 + h0, w2 = h1 + 2 * h0; s[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]); }
    m.push(s);
  }
  return f => {
    let i = 0; while (i < n - 2 && f > x[i + 1]) i++;
    const h = (x[i + 1] - x[i]) || 1, t = acota((f - x[i]) / h), t2 = t * t, t3 = t2 * t, r = [];
    for (let c = 0; c < (k || 1); c++) r.push((2 * t3 - 3 * t2 + 1) * y[i][c] + (t3 - 2 * t2 + t) * h * m[c][i] + (-2 * t3 + 3 * t2) * y[i + 1][c] + (t3 - t2) * h * m[c][i + 1]);
    return k ? r : r[0];
  };
}

/** Cámara en órbita alrededor de un blanco que aparece en (sx, sy) de la pantalla (0..1). */
export function orbita(cam, o) {
  const a = o.az * Math.PI / 180, e = o.el * Math.PI / 180, ce = Math.cos(e);
  cam.fov = o.fov ?? 30; cam.aspect = o.aspecto; cam.near = o.cerca ?? 1; cam.far = o.lejos ?? 400;
  cam.up.set(0, 1, 0);
  cam.position.set(o.x + Math.sin(a) * ce * o.d, o.y + Math.sin(e) * o.d, o.z + Math.cos(a) * ce * o.d);
  cam.lookAt(o.x, o.y, o.z); if (o.giro) cam.rotateZ(o.giro);
  cam.updateProjectionMatrix();
  cam.projectionMatrix.elements[8] = -(2 * o.sx - 1); cam.projectionMatrix.elements[9] = -(1 - 2 * o.sy);
  cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); cam.updateMatrixWorld();
}

/** Lee un modelo: la descripción y sus números, que vienen en base64 dentro del mismo .json */
export async function modelo(nombre) {
  const r = await fetch(`modelos/${nombre}.json`); if (!r.ok) throw new Error(`No cargó modelos/${nombre}.json (${r.status})`);
  const j = await r.json(), s = atob(j.datos), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); delete j.datos; return [j, b.buffer];
}
