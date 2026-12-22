// Escena 2: dos audífonos flotando a contraluz, losa de roca desenfocada y luz que cruza de izquierda a derecha.
import * as T from './three.module.min.js';
import { crea_pieles, nuevo_borde, audifono, entorno } from './objetos.js';
import { pista, suave, mezcla } from './linea.js';
import { fondo } from './post.js';

const FOV = 30, TAN = 2 * Math.tan(FOV * Math.PI / 360);
/** Lleva un punto del cuadro de referencia (1280x720) a coordenadas de cámara a distancia d */
export const punto = (x, y, d) => new T.Vector3((x / 720 - 16 / 18) * TAN * d, (.5 - y / 720) * TAN * d, -d);

export function camara_fija() { const c = new T.PerspectiveCamera(FOV, 1, .5, 300); return c; }

export async function crea(render) {
  const escena = new T.Scene(), camara = camara_fija();
  escena.environment = entorno(render, [[.03, .06, .075], [.008, .016, .02], [.003, .006, .008]], [
    [180, 30, 52, 60, 1.0, 1.5, 1.7, 8], [165, 70, 34, 18, 3, 4, 4.4, 6], [-128, 10, 10, 70, .9, 1.3, 1.45, 6], [128, 18, 10, 70, 1.1, 1.5, 1.7, 6]], 256);
  const uF = { uAsp: { value: 1 }, c1: { value: new T.Vector4() }, c2: { value: new T.Vector4() } };
  escena.add(fondo(`uniform vec4 c1, c2;
    vec3 rampa(float k){ return vec3(.300, .555, .640) * vec3(pow(k, 2.7), pow(k, 2.05), pow(k, 1.85)) + vec3(.0010, .0014, .0030); }
    float mancha(vec4 c){ vec2 q = vec2((v.x - c.x) * uAsp, (1. - v.y) - c.y) / c.z; q.y *= .82; return c.w * exp(-dot(q, q) * .72); }
    void main(){ float k = max(mancha(c1), mancha(c2)); gl_FragColor = vec4(rampa(clamp(k, 0., 1.)), 1.); }`, uF));

  // capas en coordenadas de pantalla: 1 = alto del cuadro
  const capas = new T.Group(); camara.add(capas); escena.add(camara); const D = 90; capas.position.z = -D; capas.scale.setScalar(TAN * D);
  const tx = await new T.TextureLoader().loadAsync('img/losa.webp'); tx.wrapS = T.MirroredRepeatWrapping; tx.anisotropy = 4;
  const uL = { t: { value: tx }, corre: { value: 0 }, izq: { value: 1 }, der: { value: 0 }, op: { value: 1 } };
  const losa = new T.Mesh(new T.PlaneGeometry(2.6, 1.114).translate(0, -.557 + .134, 0), new T.ShaderMaterial({ uniforms: uL, transparent: true, depthWrite: false, depthTest: false,
    vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 u; uniform sampler2D t; uniform float corre, izq, der, op; void main(){ vec4 c = texture2D(t, vec2(u.x + corre, u.y)); vec3 q = c.rgb * c.rgb;
      float k = q.r * izq + q.g * der; k *= mix(.35, 1., smoothstep(.0, .75, u.y)); k = pow(k, 1.12); vec3 a = mix(vec3(.05, .13, .16), vec3(.215, .375, .420), smoothstep(0., .8, k)) * (.03 + k) + vec3(.04, .09, .11) * q.b * (izq + der) * .5; gl_FragColor = vec4(a, c.a * op); }` })); losa.renderOrder = -20; capas.add(losa);
  const forma = (P, op = 1) => { const s = new T.Shape(); s.moveTo(...P[0]); s.splineThru(P.slice(1).map(p => new T.Vector2(...p))); return s; };
  const negro = new T.MeshBasicMaterial({ color: 0x010204, depthTest: false, depthWrite: false, side: T.DoubleSide });
  const alero = forma([[-.32, .62], [-.24, .47], [-.09, .40], [.10, .31], [.27, .245], [.40, .235], [.53, .185], [.66, .165], [.80, .18], [1.1, .15], [1.7, .10]]); alero.lineTo(1.7, 1.6); alero.lineTo(-.32, 1.6);
  const techo = new T.Mesh(new T.ShapeGeometry(alero, 24), negro); techo.renderOrder = -21; capas.add(techo);
  const sierra = forma([[-2.2, -.10], [-1.5, .02], [-1.1, .12], [-.8, .06], [-.5, .16], [-.15, .03], [.2, .08], [.6, -.02], [1.1, .05], [1.9, -.06], [2.6, .02], [3.6, -.04]]); sierra.lineTo(3.6, -1.5); sierra.lineTo(-2.2, -1.5);
  const monte = new T.Mesh(new T.ShapeGeometry(sierra, 24), negro); monte.renderOrder = -22; capas.add(monte);

  const borde = nuevo_borde(), M = crea_pieles(borde), a = audifono(M, 1), b = audifono(M, -1); a.rotation.order = b.rotation.order = 'ZXY'; escena.add(a, b);
  //            x, y, distancia, giro z°, vuelta y°, cabeceo x°
  const A = pista([103, [330, 330, 34, -58, -100, 10]], [106, [380, 215, 31, -42, -92, 8]], [109, [398, 170, 29, -36, -84, 6]], [112, [394, 158, 28.4, -35, -78, 4]], [140, [398, 162, 26.6, -34, -68, 3]], [165, [430, 172, 24.6, -29, -50, 3]], [174, [432, 200, 23.6, -26, -38, 3]], [184, [420, 230, 22.4, -20, -20, 3]]);
  const B = pista([103, [350, 560, 34, -60, 20, 10]], [106, [500, 460, 31, -46, 30, 8]], [109, [620, 392, 29, -36, 40, 6]], [112, [645, 376, 28.4, -33, 46, 4]], [140, [710, 388, 26.6, -33, 50, 3]], [165, [792, 408, 24.6, -31, 60, 2]], [174, [846, 430, 23.2, -28, 66, 2]], [184, [990, 470, 20.5, -18, 74, 2]]);
  const Av = pista([103, [.2, .3]], [112, [.36, .20]], [140, [.35, .20]], [165, [.38, .20]], [184, [.36, .24]]), Bv = pista([103, [.3, .7]], [112, [.62, .43]], [140, [.64, .43]], [165, [.68, .44]], [184, [.8, .48]]);
  const c1 = pista([103, [.16, .02, .16, .3]], [107, [.24, .10, .30, .62]], [109, [.30, .22, .42, .86]], [113, [.37, .36, .50, 1.0]], [118, [.38, .37, .52, 1.0]], [140, [.61, .47, .70, .84]], [165, [.88, .46, .72, .75]], [174, [1.05, .42, .52, .66]], [180, [1.25, .40, .45, .5]]);
  const c2 = pista([174, [-.12, -.05, .4, 0]], [177, [.0, .0, .42, .6]], [180, [.22, .10, .62, .92]], [182, [.42, .12, .80, 1.05]], [186, [.6, .2, 1.1, 1.3]]);
  const L = pista([100, [-.95, .60, -58, 0]], [105, [-.62, .36, -46, .12]], [109, [-.52, .15, -36, .20]], [112, [-.46, .075, -32.5, .235]], [140, [-.45, -.055, -28.5, .285]], [165, [-.47, -.095, -24.5, .335]], [174, [-.48, -.125, -22, .355]], [184, [-.5, -.16, -13, .42]]);
  const rad = Math.PI / 180, pos = new T.Vector3();
  const pone = (o, k, kv, p, t, s) => { const [x, y, d, z, gy, gx] = k, dd = d * mezcla(1, 1.12, p), n = mezcla(x / 720 - 16 / 18, (kv[0] - .5) * camara.aspect, p), m = mezcla(.5 - y / 720, .5 - kv[1], p);
    o.position.set(n * TAN * dd, m * TAN * dd + Math.sin(t * .9 + s) * .09, -dd); o.rotation.set(gx * rad + Math.sin(t * .7 + s) * .02, gy * rad + Math.sin(t * .5 + s * 2) * .05, z * rad); };
  const ancla = (o, x, y, z) => { pos.set(x, y, z); o.updateWorldMatrix(true, false); o.localToWorld(pos); pos.project(camara); return [(pos.x + 1) / 2, (1 - pos.y) / 2]; };
  return { escena, camara, anclas: () => [ancla(a, .15, .35, .0), ancla(b, -.55, -.15, -.35)], actualiza(f, v, t) {
    const p = v.vertical; camara.aspect = v.aspecto; camara.updateProjectionMatrix(); uF.uAsp.value = v.aspecto;
    pone(a, A(f), Av(f), p, t, 0); pone(b, B(f), Bv(f), p, t, 2.1);
    const k1 = c1(f), k2 = c2(f); uF.c1.value.set(k1[0], k1[1], k1[2] * mezcla(1, .8, p), k1[3]); uF.c2.value.set(...k2);
    const [lx, ly, lr, lc] = L(f); losa.position.set(lx * mezcla(1, .42, p), ly - .11 * p, 0); losa.rotation.z = lr * rad * mezcla(1, .95, p); uL.corre.value = lc; const d = suave(118, 172, f); uL.izq.value = mezcla(1.0, .35, d); uL.der.value = mezcla(.15, 1.2, d); uL.op.value = suave(99, 104, f);
    techo.position.set(mezcla(.17, .31, (f - 112) / 60) - .52 * p, mezcla(-.045, .06, (f - 112) / 60) + .10 * p + (1 - suave(105, 111, f)) * .3, 0); monte.position.set(mezcla(-1.6, 0, suave(174, 184, f)), -.02, 0); monte.visible = f > 173;
    borde.uRelleno.value.set(.42, .60, .66); const g = suave(125, 168, f); borde.uBorde.value.setRGB(1.05, 1.55, 1.72).multiplyScalar(80); borde.uBordeDir.value.set(mezcla(-.15, .55, g), .85, -.1); borde.uBordeForma.value.set(15, -.9, .55);
  } };
}
