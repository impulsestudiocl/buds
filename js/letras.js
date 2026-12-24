// Palabras gigantes: cada letra es una barra de ecualizador que se estira por su cuenta.
import * as T from './three.module.min.js';
import { color, GLSL } from './color.js';
const FUENTE = 'Unbounded', PESO = 860, ALTO = 220;
function atlas(txt) {
  const c = document.createElement('canvas'), f = `${PESO} ${ALTO}px ${FUENTE}, sans-serif`; let x = c.getContext('2d'); x.font = f; const cap = Math.ceil(x.measureText('H').actualBoundingBoxAscent), m = 14, L = []; let X = 0;
  for (const l of txt) { const q = x.measureText(l), w = Math.ceil(q.actualBoundingBoxLeft + q.actualBoundingBoxRight); L.push({ l, x: X, w, iz: q.actualBoundingBoxLeft }); X += w + m * 2; }
  c.width = X; c.height = cap + m * 2; x = c.getContext('2d'); x.font = f; x.fillStyle = '#fff'; x.textBaseline = 'alphabetic'; for (const q of L) x.fillText(q.l, q.x + m + q.iz, m + cap);
  const t = new T.CanvasTexture(c); t.anisotropy = 4; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; t.colorSpace = T.NoColorSpace; return { t, L: L.map(q => ({ u0: (q.x + m) / X, u1: (q.x + m + q.w) / X, w: q.w / cap })), v0: m / c.height, v1: 1 - m / c.height };
}
export class Letras {
  /** ancho total en unidades de la escena; alto(i, n) se maneja con pon() */
  constructor(txt, ancho, { capa = 4, aire = .10, extra = '', uniforms = {} } = {}) {
    this.g = new T.Group(); this.ancho = ancho; this.aire = aire;
    this.m = new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...color, tex: { value: null }, uAlfa: { value: 1 }, uPie: { value: -1e9 }, uSombra: { value: 0 }, ...uniforms }, vertexShader: 'varying vec2 v; varying vec3 vP; varying float vY; void main(){ v = uv; vY = position.y; vec4 p = modelMatrix * vec4(position, 1.); vP = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
      fragmentShader: `varying vec2 v; varying vec3 vP; varying float vY; uniform sampler2D tex; uniform float uAlfa, uPie, uSombra; ${GLSL}
        void main(){ float a = texture2D(tex, v).a; float m = ola(); vec3 c = mix(capa(${capa}, m), espectro(vP.x * .012 + .5), multi(m) * .92); c *= mix(1., .35 + .65 * smoothstep(0., .9, vY), uSombra); ${extra} a *= uAlfa * smoothstep(uPie, uPie + .02, vP.y); if (a < .004) discard; gl_FragColor = vec4(c, a); }` });
    this.escribe(txt);
  }
  escribe(txt) {
    if (txt === this.txt) return; this.txt = txt; this.m.uniforms.tex.value?.dispose(); const A = atlas(txt.toUpperCase()); this.m.uniforms.tex.value = A.t; for (const o of [...this.g.children]) { o.geometry.dispose(); this.g.remove(o); }
    const tot = A.L.reduce((s, l) => s + l.w, 0) + this.aire * (A.L.length - 1), k = this.ancho / tot; let x = -this.ancho / 2; this.base = k; // k = alto natural de la letra
    this.letras = A.L.map(l => { const w = l.w * k, g = new T.PlaneGeometry(w, 1); g.translate(w / 2, .5, 0); const u = g.attributes.uv; for (let i = 0; i < 4; i++) u.setXY(i, u.getX(i) ? l.u1 : l.u0, u.getY(i) ? A.v1 : A.v0); const o = new T.Mesh(g, this.m); o.position.x = x; x += w + this.aire * k; this.g.add(o); return o; });
  }
  /** alto(i, n) -> cuántas veces su alto natural */
  pon(alto) { this.letras.forEach((o, i, L) => { o.scale.y = Math.max(.001, alto(i, L.length) * this.base); }); }
}
