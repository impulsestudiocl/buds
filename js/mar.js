// Mar: los cascos como un arco gigante parado en el agua, con el sol adentro. Las letras son torres que se hunden.
import * as T from './three.module.min.js';
import { color, GLSL } from './color.js';
import { pieles, luces, entorno, cascos } from './objetos.js';
import { Letras } from './letras.js';
import { fondo } from './post.js';
import { pista, orbita, suave, mezcla, acota } from './linea.js';
const AGUA = -2.3, SOL = new T.Vector3(0, .105, -1).normalize();
const CIELO = `uniform vec3 uSol; uniform float uGrande, uTm;
  float ru(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); vec4 h = fract(sin(vec4(dot(i, vec2(127.1, 311.7)), dot(i + vec2(1., 0.), vec2(127.1, 311.7)), dot(i + vec2(0., 1.), vec2(127.1, 311.7)), dot(i + 1., vec2(127.1, 311.7)))) * 43758.5453); return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y); }
  vec3 cielo(vec3 d, float m, float nubes){ vec3 ho = capa(2, m), me = capa(3, m), lu = capa(4, m); float y = max(d.y, 0.), a = acos(clamp(dot(d, uSol), -1., 1.)), mu = multi(m); me = mix(me, espectro(atan(d.x, -d.z) * .24 + y * .5 + .02), mu); ho = mix(ho, espectro(atan(d.x, -d.z) * .24 + .62) * .34, mu); lu = mix(lu, espectro(atan(d.x, -d.z) * .24 + .10), mu * .55);
    vec3 c = mix(me, ho, smoothstep(.0, .46, y)); c = mix(c, mix(me, lu, .72), exp(-y * 9.) * .75); 
    float r = .105 * uGrande, z = a - r; // sol con anillos: es el mismo círculo del parlante
    c += lu * exp(-max(z, 0.) * 5.5) * .34; c = mix(c, lu * 1.18, 1. - smoothstep(-.0025, .0025, z)); c = mix(c, mix(lu, me, .45), (1. - smoothstep(.0, .9 * r + .0001, a)) * .0 + smoothstep(.12, .0, abs(fract(a / r * 4. - uTm * .22) - .5) - .36) * .34 * (1. - smoothstep(-.004, .0, z)));
    if (nubes > .5) { vec2 q = d.xz / (y + .16) * vec2(.55, 1.5); float n = ru(q * 1.3 + uTm * .02) * .55 + ru(q * 3.1 - uTm * .015) * .30 + ru(q * 7.) * .15; n = smoothstep(.50, .86, n) * smoothstep(.03, .16, y) * (1. - smoothstep(.45, .8, y)); c = mix(c, mix(lu, vec3(1.), .25) * (.65 + .5 * exp(-a * 1.6)), n * .55); }
    return c; }`;

export async function crea(render) {
  const escena = new T.Scene(), camara = new T.PerspectiveCamera(), L = luces([0, .25, -1], [3.0, 1.9, 0, .15], [.85, .92]), P = pieles(L), us = { uSol: { value: SOL }, uGrande: { value: 1 }, uTm: { value: 0 } };
  escena.environment = entorno(render, [[.26, .26, .26], [.14, .14, .14], [.05, .05, .05]], [[180, 10, 70, 40, 3.6, 3.6, 3.6, 12], [-48, 34, 40, 60, 2.6, 2.6, 2.6, 8], [62, 14, 16, 95, 2.8, 2.8, 2.8, 5], [0, 80, 80, 50, 1.3, 1.3, 1.3, 10]]);
  const sol = new T.DirectionalLight(0xffffff, 1.1); sol.position.set(-6, 8, 7); escena.add(sol);
  const cie = fondo(`${CIELO} void main(){ gl_FragColor = vec4(cielo(normalize(vD), ola(), 1.), 1.); }`, us); escena.add(cie);
  const cosas = new T.Group(); escena.add(cosas); const K = cascos(P), Kr = cascos(P, true); cosas.add(K.g, Kr.g); Kr.g.visible = false; // Kr solo sale en el reflejo
  const W = new Letras('HEADPHONES', 158, { capa: 3, extra: 'c = mix(c, capa(4, m), .30 * smoothstep(0., 60., vP.y)) * (.55 + .45 * smoothstep(-6., 26., vP.y));', uniforms: { uPie: { value: -1e9 } } }); W.g.position.set(0, AGUA - .5, -120); cosas.add(W.g);
  // --- reflejo: las mismas cosas dadas vuelta, en chico ---
  const rt = new T.WebGLRenderTarget(8, 8, { type: T.HalfFloatType, samples: 0 }), transp = new T.Color(0, 0, 0);
  const um = { ...color, ...us, tR: { value: rt.texture }, uOjo: { value: new T.Vector3() }, uBajo: { value: 1 } };
  const mar = new T.Mesh(new T.PlaneGeometry(1400, 1400), new T.ShaderMaterial({ uniforms: um, vertexShader: 'varying vec3 p; void main(){ vec4 w = modelMatrix * vec4(position, 1.); p = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `varying vec3 p; uniform sampler2D tR; uniform vec3 uOjo; uniform float uBajo; ${GLSL} ${CIELO}
      vec2 on(vec2 q, vec2 d, float k, float w, float a){ return d * cos(dot(q, d) * k + uTm * w) * k * a; }
      void main(){ float m = ola(), z = length(uOjo - p), le = exp(-z * .012); vec2 q = p.xz, g = on(q, vec2(.8, .6), .55, 1.1, .060) + on(q, vec2(-.6, .8), .9, 1.5, .032) + on(q, vec2(.28, .96), 1.9, 2.3, .013) * le + on(q, vec2(-.95, .3), 3.3, 3.1, .0065) * le + on(q, vec2(.6, -.8), 6.1, 4.7, .0032) * le * le;
        for (int i = 0; i < 2; i++) { vec2 d = q - vec2(i == 0 ? 7.2 : -7.2, 0.); float r = length(d); g += d / (r + .1) * cos(r * 1.9 - uTm * 5.2) * exp(-r * .085) * .20 * uBajo; } // el bajo mueve el agua alrededor de cada copa
        vec3 n = normalize(vec3(-g.x, 1., -g.y)), v = normalize(uOjo - p), r = reflect(-v, n); r.y = abs(r.y); vec3 s = cielo(normalize(r), m, 0.); vec4 o = texture2D(tR, gl_FragCoord.xy / uPantalla + vec2(g.x, g.y * 1.4) * vec2(.10, .16)); s = mix(s, o.rgb, clamp(o.a, 0., 1.));
        float f = .06 + .94 * pow(1. - max(dot(n, v), 0.), 4.); vec3 ho = capa(2, m), me = capa(3, m); me = mix(me, espectro(p.x * .006 + .1), multi(m)); vec3 c = mix(mix(ho * .55, me * .55, .25 + .35 * smoothstep(-.12, .12, g.x + g.y)), s, clamp(f * 1.15 + .10, 0., 1.)); c += capa(4, m) * pow(max(dot(normalize(r), uSol), 0.), 260.) * 1.4;
        c = mix(c, cielo(normalize(vec3(-v.x, .004, -v.z)), m, 0.), 1. - exp(-z * .0045)); gl_FragColor = vec4(c, 1.); }` })); mar.rotation.x = -Math.PI / 2; mar.position.y = AGUA; mar.renderOrder = 50; escena.add(mar);

  const cam = pista([480, [9, -34, 118, 13, .5]], [560, [4.5, -14, 86, 9, .5]], [612, [2.6, 0, 58, 5.4, .5]], [664, [1.6, 30, 33, 4.4, .5]], [712, [3.2, 14, 36, 5.2, .5]], [760, [1.2, 0, 26, 4.6, .5]], [806, [.8, 0, 7, 4.2, .5]], [842, [.8, 0, 1.5, 4.2, .5]]);
  return { escena, camara, sol: new T.Vector3(),
    antes(r, ancho, alto) { const w = Math.max(4, ancho / 3 | 0), h = Math.max(4, alto / 3 | 0); if (rt.width !== w || rt.height !== h) rt.setSize(w, h); cie.visible = mar.visible = K.g.visible = false; Kr.g.visible = true; cosas.scale.y = -1; cosas.position.y = 2 * AGUA; r.getClearColor(transp); const a = r.getClearAlpha(), pu = color.uPantalla.value.clone(); color.uPantalla.value.set(w, h); r.setClearColor(0, 0); r.setRenderTarget(rt); r.render(escena, camara); r.setClearColor(transp, a); color.uPantalla.value.copy(pu); cosas.scale.y = 1; cosas.position.y = 0; cie.visible = mar.visible = K.g.visible = true; Kr.g.visible = false; },
    actualiza(f, v, t) {
      const [el, az, d, y] = cam(f), ve = v.vertical, cerca = suave(560, 640, f); us.uTm.value = t; us.uGrande.value = 1 + 1.1 * suave(745, 800, f); um.uBajo.value = suave(560, 600, f);
      orbita(camara, { aspecto: v.aspecto, fov: mezcla(34, 44, suave(752, 806, f)), az: az + v.raton[0] * 2, el, d: d * mezcla(1, mezcla(1.28, 1.55, cerca), ve * (1 - suave(752, 806, f))) * Math.max(1, mezcla(1.45 / v.aspecto, 1, ve)), x: 0, y, z: 0, sx: .5, sy: mezcla(.52, .50 + .07 * cerca * (1 - suave(720, 790, f)), ve), cerca: .3, lejos: 900 });
      for (const k of [K, Kr]) { k.g.position.y = Math.sin(t * .5) * .12; k.g.rotation.z = Math.sin(t * .37) * .006; k.estira(.6 + 1.2 * suave(600, 660, f)); k.gira(16 * suave(622, 664, f) * (1 - suave(700, 745, f))); k.abre(3 + 5 * suave(630, 664, f) * (1 - suave(700, 745, f))); }
      const al = 1 - suave(576, 628, f); W.pon((i, n) => al * 1.55 * (2.0 + .95 * Math.sin(f * .05 + i * 1.9) + .10 * Math.sin(t * 1.9 + i * 2.3))); W.g.visible = al > .002; const ra = az * Math.PI / 180 * .85; W.g.rotation.y = ra; W.g.position.set(-Math.sin(ra) * 120, AGUA - .5, -Math.cos(ra) * 120); W.g.scale.set(mezcla(1, .42 * Math.min(1, v.aspecto / .60), ve), mezcla(1, .8, ve), 1); um.uOjo.value.copy(camara.position); color.uCentro.value.set(.5, .5);
      this.sol.copy(SOL).multiplyScalar(500).add(camara.position).project(camara);
    } };
}
