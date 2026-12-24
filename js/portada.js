// Portada: buds y cascos frente a un muro que vibra. Cada uno manda sus ondas (chicas y grandes) y al medio se cruzan.
// Después la cámara se mete entre las copas y sale por el hoyo de la almohadilla: ese hoyo muestra la escena siguiente.
import * as T from './three.module.min.js';
import { color, GLSL } from './color.js';
import { pieles, luces, entorno, cascos, bud } from './objetos.js';
import { pista, suave, mezcla, acota } from './linea.js';

export async function crea(render) {
  const escena = new T.Scene(), camara = new T.PerspectiveCamera(28, 1, .05, 400), L = luces([.5, .7, -.5], [1.5, 2.6, 0, .55], [.5, .92]), P = pieles(L);
  escena.environment = entorno(render, [[.34, .34, .34], [.13, .13, .13], [.05, .05, .05]], [[-60, 40, 50, 70, 3.6, 3.6, 3.6, 8], [75, 15, 18, 95, 3.2, 3.2, 3.2, 5], [0, 82, 90, 40, 2.2, 2.2, 2.2, 10], [165, 20, 80, 30, 1.6, 1.6, 1.6, 10]]);
  const sol = new T.DirectionalLight(0xffffff, 1.5); sol.position.set(-6, 9, 8); escena.add(sol);

  // --- muro ---
  const u = { ...color, uT: { value: 0 }, uF: { value: [new T.Vector2(), new T.Vector2()] }, uR: { value: new T.Vector2(6, 10) }, uFuerza: { value: 1 } };
  const muro = new T.Mesh(new T.CylinderGeometry(64, 64, 360, 96, 1, true), new T.ShaderMaterial({ side: T.BackSide, uniforms: u, vertexShader: 'varying vec2 p; void main(){ vec4 w = modelMatrix * vec4(position, 1.); p = vec2(atan(position.x, -position.z) * 64., w.y); gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `varying vec2 p; uniform float uT, uFuerza; uniform vec2 uF[2], uR; ${GLSL}
      void main(){ vec2 a = p - uF[0], b = p - uF[1]; float ra = length(a), rb = length(b), ka = 1.55, kb = .70;
        float fa = exp(-ra * .040) * .75, fb = exp(-rb * .016), sa = sin(ra * ka - uT * 2.6), sb = sin(rb * kb - uT * 1.5), h = (sa * fa * .62 + sb * fb);
        vec2 g = (a / (ra + .01) * cos(ra * ka - uT * 2.6) * ka * fa * .40 + b / (rb + .01) * cos(rb * kb - uT * 1.5) * kb * fb * 1.05) * uFuerza;
        vec3 n = normalize(vec3(-g, 1.)); float d = dot(n, normalize(vec3(-.55, .75, .62))), m = ola();
        vec3 ho = capa(2, m), me = capa(3, m), lu = capa(4, m); float mu = multi(m); if (mu > 0.) { vec3 e = espectro(rb * .018 - uT * .03 + .1); me = mix(me, e, mu); ho = mix(ho, e * e * .22, mu); }
        vec3 c = mix(ho, me, smoothstep(-.05, .82, d)); float br = smoothstep(.70, 1., d); c = mix(c, lu, br * br * .42); c *= .80 + .20 * smoothstep(-1., .7, h);
        c *= mix(1.12, .50, smoothstep(14., 62., length(p * vec2(.8, 1.))));
        for (int i = 0; i < 2; i++) { vec2 q = (p - uF[i] - vec2(uR[i] * .28, -uR[i] * .34)) / uR[i]; c *= 1. - .62 * exp(-dot(q, q) * 1.5); }
        gl_FragColor = vec4(c, 1.); }` }));
  muro.renderOrder = 50; muro.position.z = 53; // el muro es curvo: rodea la cámara cuando gira hacia la almohadilla
  escena.add(muro);

  // --- productos ---
  const K = cascos(P), gk = new T.Group(); gk.add(K.g); escena.add(gk); K.g.position.y = -4.6;
  const B = [bud(P, 1), bud(P, -1)]; for (const b of B) escena.add(b.g);
  // hoyo: copia de la tela del casco izquierdo que deja ver la escena siguiente
  const up = { ...color, tB: { value: null }, uAbre: { value: 0 } }, tela = K.lados[1].q.tela;
  const hoyo = new T.Mesh(tela.geometry, new T.ShaderMaterial({ uniforms: up, vertexShader: 'varying vec3 l; void main(){ l = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec3 l; uniform sampler2D tB; uniform float uAbre; ${GLSL} void main(){ vec3 b = texture2D(tB, gl_FragCoord.xy / uPantalla).rgb; float r = length(l.yz / vec2(2.05, 1.5)), a = smoothstep(r * .55, r * .55 + .45, uAbre * 1.05); vec3 c = mix(vec3(.004), capa(4, 1.) * 1.3, exp(-pow((r * .55 + .22 - uAbre * 1.05) * 9., 2.)) * step(.001, uAbre)); gl_FragColor = vec4(mix(c, b, a), 1.); }` })); hoyo.position.copy(tela.position); tela.parent.add(hoyo); tela.visible = false;

  // --- movimiento ---
  const giro = pista([0, -24], [40, -20], [95, 8], [150, 0], [215, 0]), entra = pista([0, 0], [45, .10], [100, .52], [150, .80], [190, .955], [212, 1]);
  const mira = new T.Vector3(), pos = new T.Vector3(), q0 = new T.Vector3(), q1 = new T.Vector3(), q2 = new T.Vector3(), q3 = new T.Vector3(), b = new T.Vector3();
  return { escena, camara, portal: up, abre: f => suave(96, 150, f),
    /** El cuadro de la pantalla que ocupa el hoyo: [x0, y0, x1, y1] de 0 a 1 */
    marco() { let r = [1, 1, 0, 0]; for (const y of [-2.1, 2.1]) for (const z of [-1.55, 1.55]) { q3.set(-.76, y, z).applyMatrix4(hoyo.matrixWorld).applyMatrix4(camara.matrixWorldInverse); if (q3.z > -.08) return [0, 0, 1, 1]; q3.applyMatrix4(camara.projectionMatrix); const X = q3.x * .5 + .5, Y = q3.y * .5 + .5; r = [Math.min(r[0], X - .01), Math.min(r[1], Y - .01), Math.max(r[2], X + .01), Math.max(r[3], Y + .01)]; } return r; },
    actualiza(f, v, t) {
      const ve = v.vertical, e = entra(f), kx = mezcla(12.4, 0, ve), ky = mezcla(1.3, 9.4, ve), bx = mezcla(-13.2, 0, ve), by = mezcla(-.2, -5.2, ve), esc = mezcla(1.14, .98, ve);
      u.uT.value = t; u.uF.value[0].set(bx, by); u.uF.value[1].set(kx, ky); u.uR.value.set(7.5, 13 * esc);
      gk.position.set(kx, ky + Math.sin(t * .8) * .25, 0); gk.scale.setScalar(esc); gk.rotation.set(mezcla(.10, 0, suave(60, 140, f)) + Math.sin(t * .6) * .012, (giro(f) + v.raton[0] * 5 * (1 - e)) * Math.PI / 180, mezcla(-.07, 0, suave(60, 140, f))); K.abre(3); K.gira(mezcla(9, 0, suave(60, 150, f))); K.estira(.5);
      const s = mezcla(4.1, 3.0, ve), sale = suave(30, 110, f); for (const [i, k] of B.entries()) { const m = i ? -1 : 1; k.g.scale.setScalar(s); k.g.position.set(bx + m * s * .98 - sale * 6, by + m * s * .42 + Math.sin(t * .9 + i * 2.1) * .35 - sale * 9, 2 + m * 1.4 + sale * 8); k.g.rotation.set(.18 + Math.sin(t * .7 + i) * .05, (m > 0 ? -.62 : -.95) + v.raton[0] * .08 + sale * 1.4 * m, m > 0 ? -.16 : .22); }
      // cámara: de lejos, entre las copas, hacia la almohadilla izquierda
      const D = mezcla(62 * Math.max(1, 1.72 / v.aspecto), Math.max(84, 44 / v.aspecto), ve), copa = q3.set(-6.3, -4.6, 0).applyMatrix4(gk.matrixWorld.compose(gk.position, gk.quaternion, gk.scale)); hoyo.updateWorldMatrix(true, false); copa.set(-.76, 0, 0).applyMatrix4(hoyo.matrixWorld);
      q0.set(0, 0, D); q1.set(copa.x + 11 * esc, copa.y + 4, 26); q2.set(copa.x + 7.2 * esc, copa.y, 1.5); b.set(copa.x + .12, copa.y, copa.z);
      const c = acota(e / .80), i = 1 - c; if (e < .8) pos.set(0, 0, 0).addScaledVector(q0, i * i * i).addScaledVector(q1, 3 * i * i * c * .5 + 3 * i * c * c * .5).addScaledVector(q2, 3 * i * i * c * .5 + 3 * i * c * c * .5 + c * c * c); else pos.lerpVectors(q2, b, Math.pow((e - .8) / .2, 1.0));
      mira.set(0, 0, 0).lerp(copa, suave(.0, .55, e)); if (e > .5) mira.x -= 6 * suave(.5, .8, e);
      camara.fov = mezcla(28, 46, suave(.45, .95, e)); camara.aspect = v.aspecto; camara.near = e > .6 ? .05 : .5; camara.position.copy(pos); camara.lookAt(mira); camara.updateProjectionMatrix(); up.uAbre.value = suave(96, 150, f); color.uCentro.value.set(.5, .55);
    } };
}
