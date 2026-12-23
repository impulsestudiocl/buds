// Escena 3: estudio claro. Palabra gigante, primer plano de un audífono y caída al estuche.
import * as T from './three.module.min.js';
import { crea_pieles, nuevo_borde, audifono, estuche, entorno } from './objetos.js';
import { pista, suave, mezcla, banda } from './linea.js';
import { fondo, palabra } from './post.js';
import { camara_fija } from './aire.js';

const TAN = 2 * Math.tan(15 * Math.PI / 180), rad = Math.PI / 180;

export async function crea(render) {
  const escena = new T.Scene(), camara = camara_fija();
  escena.environment = entorno(render, [[.20, .21, .225], [.075, .08, .087], [.03, .032, .036]], [
    [10, 60, 64, 24, 1.5, 1.55, 1.62, 15],
    [24, 14, 5, 82, 9, 9.3, 9.6, 2], [-58, 42, 8, 50, 7, 7.2, 7.5, 2.5], [20, 82, 40, 16, 7, 7.2, 7.5, 5], [112, 12, 7, 80, 8, 8.2, 8.5, 3], [-122, 12, 14, 70, .8, .82, .85, 6], [-90, -10, 24, 40, .02, .02, .02, 10]], 512);
  const uF = { uAsp: { value: 1 }, frio: { value: 0 } };
  escena.add(fondo(`uniform float frio; void main(){ vec2 q = vec2((v.x - .5) * min(uAsp, 1.9), v.y - .46); float r = length(q * vec2(.62, 1.));
    vec3 a = mix(vec3(.545, .575, .610), vec3(.600, .655, .720), frio), b = mix(vec3(.385, .420, .450), vec3(.420, .480, .545), frio);
    vec3 c = mix(a, b, smoothstep(.05, .78, r)); c *= 1. + .03 * (.5 - v.y); gl_FragColor = vec4(c, 1.); }`, uF));

  // palabra: va detrás de los audífonos
  const pal = palabra('7i', { alto: 720, fuente: 'Anton', peso: 400, relleno: [[0, '#06080a'], [.45, '#0b1013'], [.80, '#1a282e'], [1, '#33484f']], espacio: '14px' });
  const gris = palabra('7i', { alto: 720, fuente: 'Anton', peso: 400, relleno: [[0, '#5b626a'], [1, '#5b626a']], espacio: '14px' });
  const D = 60, H = TAN * D, letra = new T.Group(); letra.position.z = -D; escena.add(letra);
  const hoja = p => { const m = new T.Mesh(new T.PlaneGeometry(p.razon / p.util, 1 / p.util), new T.MeshBasicMaterial({ map: p.t, transparent: true, depthWrite: false })); m.renderOrder = -10; letra.add(m); return m; };
  const l1 = hoja(gris), l2 = hoja(pal); l2.renderOrder = -9;

  const borde = nuevo_borde(); borde.uBlanco.value = 1.28; const M = crea_pieles(borde), a = audifono(M, 1), b = audifono(M, 1); a.rotation.order = b.rotation.order = 'ZXY'; escena.add(a, b);
  const E = estuche(crea_pieles(borde, { placa: [[0x17191c, .30, 1], [0xf0f2f3, .30, .25]], pozo: [[0x4a4f54, .22, 1], [0xe4e7e9, .22, .25]] })); escena.add(E.g); E.g.rotation.order = 'ZXY'; E.d.rotation.order = E.i.rotation.order = 'YXZ';

  // x, y = centro del cuerpo en el cuadro 1280x720; e = px por cm; giros en grados
  const A = pista([182, [590, 330, 60, 0, -98, 0]], [184, [560, 322, 62, 1, -92, 0]], [188, [521, 302, 66, 1, -84, 1]], [208, [478, 282, 75, 1, -78, 2]], [224, [470, 268, 82, 1, -72, 2]], [235, [462, 258, 84, 1, -70, 2]], [241, [452, 262, 86, 1, -68, 2]], [246, [270, 470, 96, 3, -64, 2]]);
  const B = pista([182, [700, 300, 60, 0, 52, 2]], [184, [720, 300, 62, 0, 48, 2]], [188, [770, 298, 66, 0, 45, 2]], [208, [812, 282, 75, 0, 42, 2]], [224, [832, 284, 80, 0, 39, 2]], [235, [846, 292, 81, 0, 36, 2]], [241, [850, 292, 84, 0, 33, 2]], [243, [842, 276, 92, 0, 30, 2]], [245, [752, 270, 112, 0, 22, 2]], [247, [690, 250, 134, 0, 12, 1]], [249, [680, 246, 143, 0, 5, 0]], [253, [676, 246, 146, 0, 1, 0]], [262, [682, 240, 148, 0, -3, 0]], [265, [688, 225, 145, 0, -4, 0]], [267, [668, 164, 111, 1, -2, 0]], [269, [628, 280, 66, 3, 10, 6]], [270.6, [618, 320, 48, 6, 30, 14]]);
  const pal_x = pista([188, -260], [192, 190], [200, 222], [208, 250], [212, 270], [215, 390], [218, 512], [221, 588], [224, 612], [235, 648], [241, 712]);
  // estuche: centro del borde en pantalla, escala, giro z, giro y, cabeceo x, apertura
  const C = pista([266, [850, 1120, 82, -14, 214, 30, 1.72]], [268, [780, 800, 70, -10, 212, 32, 1.72]], [269.5, [716, 566, 60, -4, 210, 34, 1.74]], [272, [638, 474, 54, 2, 212, 38, 1.80]], [276, [628, 456, 52, 3, 214, 38, 1.86]], [284, [640, 452, 55, 3, 209, 40, 1.90]], [290, [650, 450, 61, 2, 194, 46, 1.95]], [292, [644, 440, 65, 1, 187, 56, 1.98]], [294, [646, 434, 72, 0, 181, 62, 2.0]], [297, [650, 430, 82, 0, 178, 65, 2.0]]);
  // audífonos sobre el estuche: altura extra (cm), vuelta propia (grados), corrimiento
  const U = pista([268, [7, 60, 0]], [271, [4.2, 20, 0]], [276, [3.1, -14, .1]], [284, [2.7, -10, .05]], [290, [1.2, 0, 0]], [293, [0, 0, 0]]);
  const V = pista([270, [6.4, 130, -.9]], [273, [4.9, 104, -.7]], [276, [4.6, 92, -.6]], [284, [4.0, 84, -.5]], [289, [1.8, 34, -.1]], [291.5, [.7, 6, 0]], [294, [0, 0, 0]]);
  const pos = new T.Vector3();
  const pone = (o, x, y, e, p, desp = 0) => { const k = mezcla(1, .66, p), d = 720 / (TAN * e * k); o.position.set(((x / 720 - 16 / 18) * mezcla(1, .46, p)) * TAN * d, (.5 - y / 720 + desp * p) * TAN * d, -d); };
  const ancla = (o, x, y, z) => { pos.set(x, y, z); o.updateWorldMatrix(true, false); o.localToWorld(pos); pos.project(camara); return [(pos.x + 1) / 2, (1 - pos.y) / 2]; };
  return { escena, camara, anclas: () => [ancla(b, -1.45, .10, .35), ancla(b, -1.60, -.40, .25), ancla(b, .93, -.10, .1)], actualiza(f, v, t) {
    const p = v.vertical; camara.aspect = v.aspecto; camara.updateProjectionMatrix(); uF.uAsp.value = v.aspecto; uF.frio.value = 1 - suave(188, 218, f);
    const flota = (o, s) => { o.position.y += Math.sin(t * .9 + s) * .035; };
    const ka = A(f), kb = B(f); a.visible = f < 246.5; b.visible = f < 270; const sale = suave(241.5, 246, f);
    pone(a, ka[0], ka[1], ka[2], p, .06); a.rotation.set(ka[5] * rad, ka[4] * rad, ka[3] * rad); a.position.x -= sale * 4.8; a.position.y -= sale * 4.2; flota(a, 0);
    pone(b, kb[0], kb[1], kb[2], p, .06); b.rotation.set(kb[5] * rad, kb[4] * rad, kb[3] * rad); flota(b, 2);
    // palabra
    const px = (pal_x(f) / 720 - 16 / 18) * mezcla(1, .30, p), al = .485 * mezcla(1, .62, p); letra.scale.set(al * H * 1.36, al * H, 1); letra.position.set(px * H, (.5 - .368 + .10 * p) * H, -D);
    const o1 = suave(189, 206, f) * .72 * (1 - suave(212, 219, f)), o2 = suave(211, 219, f) * (1 - suave(239.5, 243, f)); l1.material.opacity = o1; l2.material.opacity = o2; l1.visible = o1 > .002; l2.visible = o2 > .002;
    // estuche
    E.g.visible = f > 266; if (E.g.visible) { const c = C(f); pone(E.g, c[0], c[1], c[2], p, .15); E.g.rotation.set(c[5] * rad, c[4] * rad, c[3] * rad); E.abre(c[6]); E.led(0); E.forro.visible = false; // el forro de la tapa queda de espaldas en toda la escena
      const u = U(f), w = V(f); E.d.position.set(1.25 - u[2], .32 + u[0], .33); E.d.rotation.set(0, -Math.PI / 2 + u[1] * rad, 0); E.d.visible = f > 269.8; E.i.position.set(-1.25 - w[2], .32 + w[0], .33); E.i.rotation.set(0, -Math.PI / 2 + w[1] * rad, 0); E.i.visible = f > 270.5; }
  } };
}
