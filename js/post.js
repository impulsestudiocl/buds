// Salida final: une dos escenas con una onda circular, y agrega resplandor, barrido radial y grano.
import * as T from './three.module.min.js';
import { color, GLSL } from './color.js';
const V = 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }';
export class Post {
  constructor(render) {
    this.r = render; this.cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.q = new T.Mesh(new T.PlaneGeometry(2, 2)); this.q.frustumCulled = false; this.e = new T.Scene(); this.e.add(this.q);
    const rt = (o = {}) => new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, minFilter: T.LinearFilter, magFilter: T.LinearFilter, ...o });
    this.a = rt({ samples: 4 }); this.b = rt({ samples: 4 }); this.m = [0, 1, 2].map(() => [rt({ depthBuffer: false }), rt({ depthBuffer: false })]);
    const mat = (f, u) => new T.ShaderMaterial({ vertexShader: V, fragmentShader: 'varying vec2 v;\n' + f, uniforms: Object.fromEntries(Object.entries(u).map(([k, x]) => [k, x && x.value !== undefined && !x.isTexture ? x : { value: x }])), depthTest: false, depthWrite: false });
    this.ed = new T.Scene(); this.disco = new T.Mesh(new T.CircleGeometry(1, 72), new T.ShaderMaterial({ colorWrite: false, vertexShader: 'void main(){ vec4 p = modelMatrix * vec4(position, 1.); gl_Position = vec4(p.xy, -1., 1.); }', fragmentShader: 'void main(){ gl_FragColor = vec4(0.); }' })); this.disco.frustumCulled = false; this.ed.add(this.disco);
    // onda: c.xy = centro, c.z = radio, w = 1 si está activa
    const une = `uniform sampler2D tA, tB; uniform vec4 uOnda; uniform float uAsp;
      vec3 l(vec2 p){ if (uOnda.w < .5) return texture2D(tA, p).rgb; vec2 d = (p - uOnda.xy) * vec2(uAsp, 1.); float r = length(d), z = r - uOnda.z, e = exp(-pow(z * 9., 2.)); vec2 q = p - normalize(d + 1e-5) / vec2(uAsp, 1.) * e * .085 * sign(z + .0001); return mix(texture2D(tB, q).rgb, texture2D(tA, q).rgb, smoothstep(-.004, .004, z)); }`;
    this.brillo = mat(une + `uniform vec2 px; void main(){ vec3 c = vec3(0.); for (int i = 0; i < 4; i++){ vec2 o = vec2(i == 0 || i == 3 ? -1. : 1., i < 2 ? -1. : 1.); vec3 s = min(l(v + o * px), vec3(5.)); float m = max(s.r, max(s.g, s.b)); c += s * smoothstep(.95, 1.9, m) / (1. + m * .25); } gl_FragColor = vec4(c * .25, 1.); }`, { tA: null, tB: null, uOnda: new T.Vector4(), uAsp: 1, px: new T.Vector2() });
    this.borra = mat(`uniform sampler2D t; uniform vec2 d; void main(){ vec3 c = texture2D(t, v).rgb * .1964; c += (texture2D(t, v + d * 1.411).rgb + texture2D(t, v - d * 1.411).rgb) * .2969; c += (texture2D(t, v + d * 3.294).rgb + texture2D(t, v - d * 3.294).rgb) * .0945; c += (texture2D(t, v + d * 5.176).rgb + texture2D(t, v - d * 5.176).rgb) * .0104; gl_FragColor = vec4(c, 1.); }`, { t: null, d: new T.Vector2() });
    this.fin = mat(une + GLSL + `uniform sampler2D g0, g1, g2; uniform float uBrillo, uGrano, uT, uZoom;
      float az(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main(){ vec3 c;
        if (uZoom > .002) { c = vec3(0.); float j = fract(52.9829 * fract(dot(gl_FragCoord.xy, vec2(.06711, .00584)))) - .5; for (int i = 0; i < 7; i++) c += l(mix(v, vec2(.5), uZoom * (float(i) + j) / 7.)); c /= 7.; } else c = l(v);
        c += (texture2D(g0, v).rgb * .50 + texture2D(g1, v).rgb * .28 + texture2D(g2, v).rgb * .16) * uBrillo;
        if (uOnda.w > .5) { float z = length((v - uOnda.xy) * vec2(uAsp, 1.)) - uOnda.z; c += mix(capa(4, 1.), vec3(1.), .4) * (exp(-pow(z * 26., 2.)) * .9 + exp(-pow(z * 7., 2.)) * .22); }
        c += mix(capa(4, 1.), vec3(1.), .3) * cresta() * .55;
        vec3 h = .74 + .26 * (1. - exp(-(c - .74) / .26)); c = mix(c, h, step(.74, c));
        c = mix(c * 12.92, 1.055 * pow(max(c, 0.), vec3(1. / 2.4)) - .055, step(.0031308, c));
        c += (az(v * 517.3 + fract(uT)) - .5) * uGrano; gl_FragColor = vec4(c, 1.); }`, { ...color, tA: null, tB: null, g0: null, g1: null, g2: null, uOnda: new T.Vector4(), uAsp: 1, uBrillo: 1, uGrano: .014, uT: 0, uZoom: 0 });
  }
  /** Suavizado de bordes: 4 en equipos con aire, 2 en gráficas integradas, 0 sin tarjeta */
  muestras(n) { for (const t of [this.a, this.b]) if (t.samples !== n) { t.dispose(); t.samples = n; } }
  medida(w, h) { this.w = w; this.h = h; this.a.setSize(w, h); this.b.setSize(w, h); this.m.forEach(([x, y], i) => { const k = 4 << i, W = Math.max(2, w / k | 0), H = Math.max(2, h / k | 0); x.setSize(W, H); y.setSize(W, H); }); }
  pasa(m, rt) { this.q.material = m; this.r.setRenderTarget(rt); this.r.render(this.e, this.cam); }
  /** Dibuja una escena en el lienzo a o b. Lo que no se va a ver no se calcula: solo = [x0, y0, x1, y1] recorta a ese cuadro; tapa = [x, y, radio] deja fuera ese círculo */
  toma(E, t, { solo = null, tapa = null } = {}) {
    const r = this.r, W = this.w, H = this.h; if (solo) { const [x0, y0, x1, y1] = solo.map((v, i) => Math.round(Math.min(1, Math.max(0, v)) * (i % 2 ? H : W))); if (x1 <= x0 || y1 <= y0) return; t.scissor.set(x0, y0, x1 - x0, y1 - y0); }
    t.scissorTest = !!solo; r.setRenderTarget(t); if (tapa) { this.disco.position.set(tapa[0] * 2 - 1, tapa[1] * 2 - 1, 0); this.disco.scale.set(tapa[2] * 2 * H / W, tapa[2] * 2, 1); r.clear(); r.autoClear = false; r.render(this.ed, this.cam); }
    r.render(E.escena, E.camara); r.autoClear = true; t.scissorTest = false;
  }
  /** onda = [x, y, radio] une a (afuera) con b (adentro) */
  sale({ onda = null, brillo = 1, zoom = 0, t = 0 } = {}) {
    const o = onda ? [...onda, 1] : [0, 0, 0, 0], u = this.brillo.uniforms, asp = this.w / this.h; u.tA.value = this.a.texture; u.tB.value = this.b.texture; u.uOnda.value.set(...o); u.uAsp.value = asp; u.px.value.set(1 / this.w, 1 / this.h); this.pasa(this.brillo, this.m[0][0]);
    this.m.forEach(([p, q], i) => { const f = i ? this.m[i - 1][0] : p, b = this.borra.uniforms; b.t.value = f.texture; b.d.value.set(1 / q.width, 0); this.pasa(this.borra, q); b.t.value = q.texture; b.d.value.set(0, 1 / q.height); this.pasa(this.borra, p); });
    const f = this.fin.uniforms; f.tA.value = this.a.texture; f.tB.value = this.b.texture; f.uOnda.value.set(...o); f.uAsp.value = asp; f.g0.value = this.m[0][0].texture; f.g1.value = this.m[1][0].texture; f.g2.value = this.m[2][0].texture; f.uBrillo.value = brillo; f.uZoom.value = zoom; f.uT.value = t; this.pasa(this.fin, null);
  }
}
/** Fondo a pantalla completa, detrás de todo. En el código, dir es hacia dónde mira cada pixel */
export function fondo(frag, uniforms = {}) {
  const u = { ...color, ...uniforms, uInv: { value: new T.Matrix4() }, uMundo: { value: new T.Matrix4() } }, m = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ depthWrite: false, uniforms: u, vertexShader: 'varying vec2 v; varying vec3 vD; uniform mat4 uInv, uMundo; void main(){ v = uv; vec4 p = uInv * vec4(position.xy, 1., 1.); vD = (uMundo * vec4(p.xyz / p.w, 0.)).xyz; gl_Position = vec4(position.xy, 1., 1.); }', fragmentShader: `varying vec2 v; varying vec3 vD; ${GLSL}\n${frag}` }));
  m.renderOrder = 100; /* al final: solo se pinta donde no hay nada delante */ m.frustumCulled = false; m.onBeforeRender = (r, s, c) => { u.uInv.value.copy(c.projectionMatrixInverse); u.uMundo.value.copy(c.matrixWorld); }; return m;
}
