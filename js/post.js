// Salida final: mezcla de dos escenas, destello, resplandor, barrido, viñeta y grano.
import * as T from './three.module.min.js';
const V = 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }';
export class Post {
  constructor(render) {
    this.r = render; this.cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.q = new T.Mesh(new T.PlaneGeometry(2, 2)); this.q.frustumCulled = false; this.e = new T.Scene(); this.e.add(this.q);
    const rt = (o = {}) => new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, minFilter: T.LinearFilter, magFilter: T.LinearFilter, ...o });
    const ms = render.capabilities.isWebGL2 ? 4 : 0;
    this.a = rt({ samples: ms }); this.b = rt({ samples: ms }); this.m = [0, 1, 2].map(() => [rt({ depthBuffer: false }), rt({ depthBuffer: false })]);
    const mat = (f, u) => new T.ShaderMaterial({ vertexShader: V, fragmentShader: 'varying vec2 v;\n' + f, uniforms: Object.fromEntries(Object.entries(u).map(([k, x]) => [k, { value: x }])), depthTest: false, depthWrite: false });
    this.brillo = mat(`uniform sampler2D tA, tB; uniform float uMix; uniform vec2 px;
      vec3 l(vec2 p){ vec3 a = texture2D(tA, p).rgb; return uMix > 0. ? mix(a, texture2D(tB, p).rgb, uMix) : a; }
      void main(){ vec3 c = vec3(0.); for (int i = 0; i < 4; i++){ vec2 o = vec2(i == 0 || i == 3 ? -1. : 1., i < 2 ? -1. : 1.); vec3 s = min(l(v + o * px), vec3(6.)); float m = max(s.r, max(s.g, s.b)); c += s * smoothstep(.80, 1.5, m) / (1. + m * .25); } gl_FragColor = vec4(c * .25, 1.); }`, { tA: null, tB: null, uMix: 0, px: new T.Vector2() });
    this.borra = mat(`uniform sampler2D t; uniform vec2 d; void main(){ vec3 c = texture2D(t, v).rgb * .1964; c += (texture2D(t, v + d * 1.411).rgb + texture2D(t, v - d * 1.411).rgb) * .2969; c += (texture2D(t, v + d * 3.294).rgb + texture2D(t, v - d * 3.294).rgb) * .0945; c += (texture2D(t, v + d * 5.176).rgb + texture2D(t, v - d * 5.176).rgb) * .0104; gl_FragColor = vec4(c, 1.); }`, { t: null, d: new T.Vector2() });
    this.fin = mat(`uniform sampler2D tA, tB, g0, g1, g2; uniform float uMix, uBrillo, uVin, uGrano, uT; uniform float uDestello; uniform vec2 uVel;
      vec3 l(vec2 p){ vec3 a = texture2D(tA, p).rgb; return uMix > 0. ? mix(a, texture2D(tB, p).rgb, uMix) : a; }
      float az(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main(){ vec3 c;
        if (dot(uVel, uVel) > 1e-7) { c = vec3(0.); float j = (fract(52.9829 * fract(dot(gl_FragCoord.xy, vec2(.06711, .00584)))) - .5) * .9; for (int i = 0; i < 14; i++) c += l(v + uVel * ((float(i) + j) / 13. - .5)); c /= 14.; } else c = l(v);
        c += (texture2D(g0, v).rgb * .55 + texture2D(g1, v).rgb * .28 + texture2D(g2, v).rgb * .13) * uBrillo;
        vec2 q = v - .5; c *= 1. - uVin * smoothstep(.25, .85, length(q));
        c = c * (1. + uDestello * 3.2) + uDestello * uDestello * .035;
        vec3 h = .72 + .28 * (1. - exp(-(c - .72) / .28)); c = mix(c, h, step(.72, c));
        c = mix(c * 12.92, 1.055 * pow(max(c, 0.), vec3(1. / 2.4)) - .055, step(.0031308, c));
        c += (az(v * 517.3 + fract(uT)) - .5) * uGrano; gl_FragColor = vec4(c, 1.); }`,
      { tA: null, tB: null, g0: null, g1: null, g2: null, uMix: 0, uBrillo: 1, uVin: .0, uGrano: .012, uT: 0, uDestello: 0, uVel: new T.Vector2() });
  }
  /** Suavizado de bordes: 4 en equipos con aire, 2 en gráficas integradas, 0 sin tarjeta */
  muestras(n) { for (const t of [this.a, this.b]) if (t.samples !== n) { t.dispose(); t.samples = n; } }
  medida(w, h) { this.w = w; this.h = h; this.a.setSize(w, h); this.b.setSize(w, h); this.m.forEach(([x, y], i) => { const k = 4 << i, W = Math.max(2, w / k | 0), H = Math.max(2, h / k | 0); x.setSize(W, H); y.setSize(W, H); }); }
  pasa(m, rt) { this.q.material = m; this.r.setRenderTarget(rt); this.r.render(this.e, this.cam); }
  dibuja(A, B, mix, o = {}) {
    const r = this.r; r.setRenderTarget(this.a); r.render(A.escena, A.camara); const x = B && mix > .001 ? mix : 0;
    if (x) { r.setRenderTarget(this.b); r.render(B.escena, B.camara); }
    const u = this.brillo.uniforms; u.tA.value = this.a.texture; u.tB.value = this.b.texture; u.uMix.value = x; u.px.value.set(1 / this.w, 1 / this.h); this.pasa(this.brillo, this.m[0][0]);
    this.m.forEach(([p, q], i) => { const f = i ? this.m[i - 1][0] : p, b = this.borra.uniforms;
      b.t.value = f.texture; b.d.value.set(1 / q.width, 0); this.pasa(this.borra, q); b.t.value = q.texture; b.d.value.set(0, 1 / q.height); this.pasa(this.borra, p); });
    const f = this.fin.uniforms; f.tA.value = this.a.texture; f.tB.value = this.b.texture; f.uMix.value = x; f.g0.value = this.m[0][0].texture; f.g1.value = this.m[1][0].texture; f.g2.value = this.m[2][0].texture;
    f.uBrillo.value = o.brillo ?? 1; f.uVin.value = o.vineta ?? 0; f.uDestello.value = o.destello ?? 0; f.uVel.value.set(...(o.vel ?? [0, 0])); f.uT.value = o.t ?? 0; f.uGrano.value = o.grano ?? .012;
    this.pasa(this.fin, null);
  }
}
/** Fondo a pantalla completa dibujado detrás de todo */
export function fondo(frag, uniforms) {
  const m = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 1., 1.); }', fragmentShader: 'varying vec2 v; uniform float uAsp;\n' + frag }));
  m.renderOrder = -100; m.frustumCulled = false; return m;
}
/** Palabra gigante en una textura */
export function palabra(txt, { alto = 256, fuente = 'Anton', peso = 400, inclina = 0, aire = 0, relleno, borroso = 0, espacio = '0px' } = {}) {
  const c = document.createElement('canvas'); let x = c.getContext('2d'); const f = `${peso} ${alto}px ${fuente}`; x.font = f; x.letterSpacing = espacio; const w = x.measureText(txt).width, m = alto * .2;
  const cap = alto * (x.measureText('H').actualBoundingBoxAscent / alto); c.width = Math.ceil(w + m * 2 + Math.abs(inclina) * cap); c.height = Math.ceil(cap + m * 2); x = c.getContext('2d'); x.font = f; x.letterSpacing = espacio; x.textBaseline = 'alphabetic';
  if (borroso) x.filter = `blur(${borroso}px)`; const g = x.createLinearGradient(0, m, 0, m + cap); (relleno ?? [[0, '#fff'], [1, '#fff']]).forEach(([p, k]) => g.addColorStop(p, k)); x.fillStyle = g;
  x.setTransform(1, 0, -inclina, 1, inclina * (m + cap), 0); x.fillText(txt, m, m + cap);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter;
  return { t, razon: c.width / c.height, util: cap / c.height, ancho: (c.width - 2 * m) / cap };
}
