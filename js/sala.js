// Escena 4: la sala. Los audífonos bajan a su estuche, la cámara desciende y se cierra la tapa.
import * as T from './three.module.min.js';
import { crea_pieles, nuevo_borde, estuche, entorno } from './objetos.js';
import { pista, orbita, suave, mezcla, modelo } from './linea.js';
import { palabra } from './post.js';

const TAN = 2 * Math.tan(15 * Math.PI / 180), rad = Math.PI / 180;

export async function crea(render) {
  const escena = new T.Scene(), camara = new T.PerspectiveCamera(); escena.background = new T.Color(0x030406); escena.add(camara);
  // sala horneada en Blender: posición, uv y un atlas de luz
  const [[j, b], t] = await Promise.all([modelo('sala'), new T.TextureLoader().loadAsync('img/sala.webp')]);
  const g = new T.BufferGeometry(), q = new Int16Array(b, 0, j.v * 3), P = new Float32Array(j.v * 3); for (let i = 0; i < P.length; i++) P[i] = q[i] * j.e;
  g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('uv', new T.BufferAttribute(new Uint16Array(b.slice(j.v * 6, j.v * 10)), 2, true)); g.setIndex(new T.BufferAttribute(new Uint16Array(b, j.io, j.i), 1));
  t.anisotropy = 8; const uS = { t: { value: t }, luz: { value: 1 }, tapa: { value: 1 }, resto: { value: 1 } };
  escena.add(new T.Mesh(g, new T.ShaderMaterial({ uniforms: uS, side: T.DoubleSide, vertexShader: 'varying vec2 u; varying vec3 p; void main(){ u = uv; p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 u; varying vec3 p; uniform sampler2D t; uniform float luz, tapa, resto; void main(){ float k = texture2D(t, u).r; k = k * k * 1.08; float top = step(.5, u.x) * step(.68, u.y);
      float lado = step(.5, u.x) * step(.55, u.y) * (1. - top), col = step(u.y, .3), chico = top * step(p.y, -1.);
      k *= mix(luz, tapa, top) * mix(1., .30, lado) * mix(1., resto, chico);
      float r = length(p.xz - vec2(-24., 20.)); k *= mix(mix(1., 0., smoothstep(24., 64., r)), 1., max(max(top, lado), col));          // el piso se pierde en negro
      k *= mix(1., (.25 + 1.5 * smoothstep(.0, 1., 1. - (p.y + 12.5) / 78.)) * mix(1., .28, smoothstep(24., 58., p.x)), col); vec3 c = k * mix(vec3(.90, .96, 1.03), vec3(.86, .97, 1.03), top); gl_FragColor = vec4(c + vec3(.0006, .0008, .0014), 1.); }` })));

  escena.environment = entorno(render, [[.05, .055, .062], [.016, .018, .021], [.05, .054, .058]], [
    [190, 40, 80, 40, 5.6, 6.5, 7, 7], [60, 62, 34, 40, 5, 5.5, 5.8, 6], [-62, 26, 14, 70, 2.2, 2.5, 2.7, 5], [112, 20, 12, 70, 1.6, 1.85, 2, 5]], 512);
  const borde = nuevo_borde(); borde.uBlanco.value = 1.3; const M = crea_pieles(borde), filo = nuevo_borde(), F = crea_pieles(filo), E = estuche({ ...M, aro: F.placa }); E.g.position.y = 2.545; escena.add(E.g); E.brillo.scale.setScalar(.42);

  // sombras del estuche sobre el pedestal
  const sombra = (w, h, r, op) => { const c = document.createElement('canvas'); c.width = 256; c.height = 192; const x = c.getContext('2d'), im = x.createImageData(256, 192);
    for (let j = 0; j < 192; j++) for (let i = 0; i < 256; i++) { const u = Math.abs(i / 255 - .5) * w - (w / 2 - r * 2.2), v = Math.abs(j / 191 - .5) * h - (h / 2 - r * 2.2), R = 1.2; const d = Math.hypot(Math.max(u + R, 0), Math.max(v + R, 0)) + Math.min(Math.max(u + R, v + R), 0) - R; im.data[(j * 256 + i) * 4 + 3] = 255 * op * (1 - suave(-r * .9, r * 1.6, d)); } x.putImageData(im, 0, 0);
    const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false })); m.rotation.x = -Math.PI / 2; const s = new T.Group(); s.add(m); escena.add(s); return s; };
  const s1 = sombra(9.2, 6.8, .75, .92), s2 = sombra(10, 7.6, .95, .62); s1.position.y = .02; s2.position.y = .03;

  // SIGUE SONANDO, detrás del estuche
  const pal = palabra('SIGUE SONANDO', { alto: 360, fuente: 'Anton', peso: 400, inclina: .19, relleno: [[0, '#d5e3ea'], [.5, '#b3cbd5'], [1, '#7ea3b2']], espacio: '2px' });
  const hoja = q => { const m = new T.Mesh(new T.PlaneGeometry(q.razon / q.util, 1 / q.util), new T.MeshBasicMaterial({ map: q.t, transparent: true, depthWrite: false })); m.renderOrder = 2; camara.add(m); return m; };
  const letra = hoja(pal), linea = ['SIGUE', 'SONANDO'].map(x => hoja(palabra(x, { alto: 300, fuente: 'Anton', peso: 400, inclina: .19, relleno: [[0, '#d5e3ea'], [.5, '#b3cbd5'], [1, '#7ea3b2']], espacio: '2px' })));

  const K = pista( // azimut, elevación, distancia, x, y (centro del pedestal en pantalla)
    [292, [-40, 44, 158, .496, .515]], [296, [-38, 44, 149, .496, .52]], [300, [-37, 44, 121, .498, .53]], [310, [-35, 44, 106, .50, .535]], [324, [-33.5, 43.5, 105, .50, .534]], [329, [-24, 34, 88, .50, .54]], [332, [-17, 25, 77, .501, .557]], [335, [-13, 21.5, 72.5, .50, .562]], [340, [-7, 17.8, 68.5, .499, .565]],
    [352, [1, 14, 61, .498, .568]], [355, [4, 11.4, 54, .499, .562]], [358, [7, 9.2, 45, .499, .552]], [360, [8.4, 7.9, 42, .499, .546]], [368, [9.4, 5.8, 37.6, .499, .526]], [384, [10, 5.0, 35.2, .499, .519]]);
  const giro = pista([292, 56], [325, 55], [329, 45], [332, 32], [335, 25], [340, 17], [352, 8.5], [358, 8], [360, 8.4], [368, 9.4], [384, 10]);
  const baja = pista([292, 24], [300, 21], [310, 18.6], [325, 17.6], [329, 11.5], [332, 6.2], [335, .7], [337, 0], [384, 0]);
  const tapa = pista([292, 1.72], [353, 1.70], [356, 1.46], [358, .62], [360, .22], [366, .115], [384, .075]);
  const esc = pista([354, .85], [360, .90], [368, .985], [384, 1]);
  const px = pista([354.5, .52], [357, .15], [360, .060], [368, 0], [384, 0]);
  return { escena, camara, actualiza(f, v, t) {
    const [az, el, d, sx, sy] = K(f), p = v.vertical, fin = suave(352, 362, f);
    orbita(camara, { az, el, d: d * mezcla(1, mezcla(1.28, 1.55, fin), p), x: 0, y: 0, z: 0, sx: mezcla(sx, .5, p), sy: mezcla(sy, mezcla(sy + .02, .50, fin), p), aspecto: v.aspecto, cerca: 4, lejos: 420 });
    const c = giro(f); E.g.rotation.y = c * rad; s1.rotation.y = c * rad; s2.rotation.y = c * rad; s2.position.x = -.95; s2.position.z = .75;
    const h = baja(f), n = Math.min(1, h / 6); E.saca(1, h); E.d.rotation.z = Math.sin(t * .8) * .05 * n; E.i.rotation.z = Math.sin(t * .8 + 1.4) * .05 * n; if (h > 2) { E.d.position.y += Math.sin(t * .9) * .14 * n; E.i.position.y += Math.sin(t * .9 + 1.7) * .14 * n; }
    const sep = 1.1 * Math.min(1, Math.max(0, h - 6) / 8); E.d.position.x += sep; E.i.position.x -= sep;
    E.abre(tapa(f)); E.hueco(f > 374); E.led(suave(326, 340, f), camara);
    uS.luz.value = mezcla(1.5, .95, suave(325, 350, f)) * mezcla(1, .30, suave(353, 361, f)); uS.tapa.value = mezcla(.62, 1.10, suave(322, 346, f)); uS.resto.value = mezcla(mezcla(.42, .80, suave(322, 336, f)), .10, suave(353, 360, f)) * (1 - .85 * p * suave(340, 356, f));
    borde.uBorde.value.setRGB(1.1, 1.3, 1.4).multiplyScalar(2.6 * suave(330, 352, f)); borde.uBordeDir.value.set(0, 1, .05); borde.uBordeForma.value.set(9, .15, .95);
    const r = suave(338, 356, f); filo.uBorde.value.setRGB(.06 + .55 * r, .07 + .66 * r, .075 + .72 * r); filo.uBordeForma.value.set(0, -2, -1.5);
    // palabra pegada a la cámara, a la profundidad justa detrás del estuche; en vertical se parte en dos líneas
    const o = suave(356.2, 359.2, f), D = camara.position.length() + 5, H = TAN * D, ex = camara.projectionMatrix.elements, alta = p > .4, k = esc(f);
    const pon = (m, al, x, y) => { m.visible = o > .002; m.material.opacity = o; m.scale.setScalar(al * H * k); m.position.set(x * v.aspecto * H + ex[8] * H * v.aspecto / 2, (.5 - y) * H + ex[9] * H / 2, -D); };
    letra.visible = linea[0].visible = linea[1].visible = false;
    if (alta) { const al = Math.min(.140, .106 * v.aspecto / .462); pon(linea[0], al, -px(f) * 1.4, .195); pon(linea[1], al, px(f) * 1.4, .195 + al * 1.04); } else pon(letra, .232 * Math.min(1, v.aspecto / 1.70), .0108 + px(f), .248);
  } };
}
