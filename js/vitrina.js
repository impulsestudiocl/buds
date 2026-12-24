// Vitrina: los nueve colores en ronda. La rueda de abajo los hace girar; el elegido queda adelante, con sus buds.
import * as T from './three.module.min.js';
import { color, GLSL, TONOS } from './color.js';
import { pieles, luces, entorno, cascos_copias, bud } from './objetos.js';
import { Letras } from './letras.js';
import { fondo } from './post.js';
import { orbita, suave, mezcla } from './linea.js';

export async function crea(render) {
  const escena = new T.Scene(), camara = new T.PerspectiveCamera(), L = luces([.45, .65, -.6], [1.5, 2.6, 0, .5], [.42, .95]), P = pieles(L, { copias: true }), Q = pieles(L), n = TONOS.length;
  escena.environment = entorno(render, [[.34, .34, .34], [.14, .14, .14], [.06, .06, .06]], [[-60, 40, 50, 70, 3.4, 3.4, 3.4, 8], [75, 15, 18, 95, 3.0, 3.0, 3.0, 5], [0, 82, 90, 40, 2.2, 2.2, 2.2, 10], [170, 20, 80, 30, 1.8, 1.8, 1.8, 10]]);
  const sol = new T.DirectionalLight(0xffffff, 1.4); sol.position.set(-6, 9, 8); escena.add(sol);
  const uf = { uT: { value: 0 }, uC: { value: new T.Vector2(.5, .6) } };
  // terrazas: discos de papel apilados que se abren desde el centro
  escena.add(fondo(`uniform float uT; uniform vec2 uC; void main(){ float m = ola(), mu = multi(m), asp = uPantalla.x / uPantalla.y; vec2 p = (v - uC) * vec2(asp, 1.); float r = length(p) * 5.2 - uT * .10, k = floor(r), f = fract(r), a = length(p); vec3 ho = capa(2, m), me = capa(3, m), lu = capa(4, m);
    float nivel = clamp(a * .95, 0., 1.); vec3 c = mix(mix(lu, me, smoothstep(.0, .42, nivel)), ho, smoothstep(.45, 1.25, nivel)); c = mix(c, espectro(k * .1428 + .05) * mix(1.02, .74, smoothstep(.2, 1.3, a)), mu);
    vec2 d = p / (a + 1e-4); float lado = dot(d, normalize(vec2(-.6, .8))); c *= 1. - (.34 - .20 * lado) * exp(-f * 5.5); c += mix(lu, vec3(1.), .3) * smoothstep(.975, .995, f) * (.18 + .30 * max(-lado, 0.)); gl_FragColor = vec4(c, 1.); }`, uf));
  const W = new Letras(TONOS[0].nombre, 60, { capa: 4, extra: '' }); W.g.position.set(0, 0, -34); escena.add(W.g);
  const lin = h => { const c = new T.Color(h); return [c.r, c.g, c.b]; }, C = cascos_copias(P, n, TONOS.map(t => ({ a: lin(t.cuerpo), b: lin(t.cuero), m: t.multi || 0 }))); escena.add(C.g);
  const B = [bud(Q, 1), bud(Q, -1)]; for (const b of B) escena.add(b.g);
  const m = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), p = new T.Vector3(), s = new T.Vector3();
  return { escena, camara, palabra: W.g, nombra: i => { W.escribe(TONOS[i].nombre); W.ancho0 = Math.min(1, 9 / TONOS[i].nombre.length); },
    actualiza(f, v, t, giro = 0) { // giro: posición de la rueda, en colores (puede ir entre dos)
      const ve = v.vertical, ll = suave(812, 880, f), D = mezcla(82, 96, ve) * Math.max(1, mezcla(1.6 / v.aspecto, .5 / v.aspecto, ve)); uf.uT.value = t; uf.uC.value.set(.5, .60);
      for (let i = 0; i < n; i++) { let d = (i - giro) % n; if (d > n / 2) d -= n; if (d < -n / 2) d += n; const a = Math.abs(d), cer = Math.max(0, 1 - a), lado = Math.sign(d), k = Math.pow(a, .86); // abanico: el elegido adelante, los demás se van hacia atrás por los lados
        p.set(lado * k * mezcla(15.5, 13.5, ve) * mezcla(1.7, 1, ll), Math.sin(t * .7 + i * 1.3) * .35 - 5.2 + a * .9 - (1 - ll) * 10 * (1 + a), -9.5 * Math.pow(a, 1.15)); e.set(.05, -.34 * cer - lado * Math.min(1, a) * .42 + Math.sin(t * .35 + i) * .04 + v.raton[0] * .12 * cer, 0); s.setScalar(mezcla(.86, 1.08, cer) * (1 - suave(3.3, 4.1, a))); C.coloca(i, m.compose(p, q.setFromEuler(e), s)); }
      const lejos = Math.min(1, Math.abs(giro - Math.round(giro)) * 2.4), so = 1.72; for (const [i, b] of B.entries()) { const k = i ? -1 : 1; b.g.scale.setScalar(so * ll * (1 - lejos * .35)); b.g.position.set(k * 2.25 - .3, -5.4 + Math.sin(t * .9 + i * 2) * .3 - k * .7 - lejos * 1.5, 2.5); b.g.rotation.set(.12, k > 0 ? -.75 : .75, k * -.08 + Math.sin(t * .6 + i) * .05); }
      orbita(camara, { aspecto: v.aspecto, fov: 24, az: v.raton[0] * 2, el: 4, d: D, x: 0, y: 0, z: -4, sx: .5, sy: mezcla(.50, .46, ve), cerca: 2, lejos: 400 });
      const nom = W.txt?.length || 4, ve2 = 2 * Math.tan(12 * Math.PI / 180) * (D + 30), anc = Math.min(.86 * ve2 * v.aspecto, nom * 13); W.g.scale.set(anc / 60, 1, 1); W.g.position.y = mezcla(4.2, 12.6, ve); W.pon(i => ll * ve2 * mezcla(.255, .125, ve) / W.base * (1 + .30 * Math.sin(t * 1.5 + i * 1.6))); color.uCentro.value.set(.5, .5);
    } };
}
