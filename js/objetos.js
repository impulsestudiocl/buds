// Audífonos y estuche: carga de modelos, materiales y cambio de color.
import * as T from './three.module.min.js';
import { modelo } from './linea.js';

/* ------------------------------------------------------------------ color */
// El color vive en uniformes compartidos: todas las escenas cambian a la vez.
// uFrente recorre el objeto de arriba abajo (barrido) cuando se aprieta el botón.
export const color = { uTono: { value: 0 }, uDesde: { value: 0 }, uFrente: { value: 1 } };

const PIEL = {
  //              negro: color, rugosidad, metal      blanco: color, rugosidad, metal
  carcasa: [[0x050608, .10, 0], [0xf1f2f3, .16, 0]],
  interior: [[0x040507, .16, 0], [0xe9ebed, .22, 0]],
  goma: [[0x0a0b0d, .46, 0], [0xd9dcdf, .50, 0]],
  boca: [[0x3a3f45, .45, .6], [0x8b9197, .45, .5]],
  metal: [[0xaeb9c1, .20, 1], [0xe3e6e8, .22, 1]],
  placa: [[0x7f8f99, .34, 1], [0xf0f2f3, .30, .25]],
  pozo: [[0x56636b, .24, 1], [0xe4e7e9, .22, .25]],
  hoyo: [[0x020203, .5, 0], [0x24272a, .5, 0]],
};

// Un material por escena y por piel: así cada escena maneja su propia luz de borde.
export function crea_pieles(borde, cambios = {}) {
  const M = {};
  for (const [n, [a, b]] of Object.entries({ ...PIEL, ...cambios })) {
    const m = new T.MeshStandardMaterial({ color: 0xffffff, roughness: a[1], metalness: a[2] });
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, color, borde, {
        uCA: { value: new T.Color(a[0]) }, uCB: { value: new T.Color(b[0]) },
        uRA: { value: new T.Vector2(a[1], a[2]) }, uRB: { value: new T.Vector2(b[1], b[2]) },
      });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float altura; varying float vAlt;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAlt = altura;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying float vAlt; uniform float uTono, uDesde, uFrente; uniform vec3 uCA, uCB; uniform vec2 uRA, uRB;
        uniform vec3 uBorde, uBordeDir; uniform vec3 uBordeForma; uniform float uLuz; uniform vec2 uPiso; uniform float uBlanco; uniform vec3 uRelleno;
        float gTono, gLinea;`)
        .replace('#include <color_fragment>', `
        float fr = 1.25 - uFrente * 1.5;
        gTono = mix(uDesde, uTono, smoothstep(fr - .10, fr + .10, vAlt));
        gLinea = (uFrente > 0. && uFrente < 1.) ? exp(-pow((vAlt - fr) * 14., 2.)) : 0.;
        diffuseColor.rgb = mix(uCA, uCB, gTono);`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(uRA.x, uRB.x, gTono);')
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = mix(uRA.y, uRB.y, gTono);')
        .replace('#include <opaque_fragment>', `
        float ndv = saturate(dot(normal, normalize(vViewPosition)));
        float cara = smoothstep(uBordeForma.y, uBordeForma.z, dot(normal, normalize(uBordeDir)));
        outgoingLight = (outgoingLight * mix(1., uBlanco, gTono) + gTono * diffuseColor.rgb * uRelleno * (.30 + .70 * smoothstep(-.75, .95, dot(normal, normalize(uBordeDir))))) * uLuz * smoothstep(uPiso.x, uPiso.y, vAlt) + min(uBorde * pow(1. - ndv, uBordeForma.x), vec3(2.3, 3.1, 3.4)) * cara * mix(1., .55, gTono) + vec3(.55, .85, 1.) * gLinea * 1.4;
        #include <opaque_fragment>`);
    };
    M[n] = m;
  }
  return M;
}
export const nuevo_borde = () => ({ uBorde: { value: new T.Color(0, 0, 0) }, uBordeDir: { value: new T.Vector3(0, 1, 0) }, uBordeForma: { value: new T.Vector3(3, -.2, .6) }, uLuz: { value: 1 }, uPiso: { value: new T.Vector2(-9, -8) }, uBlanco: { value: 1 }, uRelleno: { value: new T.Vector3() } });

/* ---------------------------------------------------------------- modelos */
async function lee(nombre) {
  const [j, b] = await modelo(nombre);
  const G = {}; let mi = 1e9, ma = -1e9;
  for (const [k, m] of Object.entries(j.piezas)) {
    const p = new Int16Array(b, m.p[0], m.p[1]), n = new Int16Array(b, m.n[0], m.n[1]), g = new T.BufferGeometry();
    const P = new Float32Array(p.length / 4 * 3), e = j.escala / 32767;
    for (let i = 0, q = 0; i < p.length; i += 4) { P[q++] = p[i] * e; P[q++] = p[i + 1] * e; P[q++] = p[i + 2] * e; mi = Math.min(mi, p[i + 1] * e); ma = Math.max(ma, p[i + 1] * e); }
    g.setAttribute('position', new T.BufferAttribute(P, 3));
    g.setAttribute('normal', new T.InterleavedBufferAttribute(new T.InterleavedBuffer(n, 4), 3, 0, true));
    g.setIndex(new T.BufferAttribute(new Uint16Array(b, m.i[0], m.i[1]), 1)); G[k] = g;
  }
  for (const g of Object.values(G)) { // altura 0..1 para el barrido de color
    const P = g.attributes.position, A = new Float32Array(P.count); for (let i = 0; i < P.count; i++) A[i] = (P.getY(i) - mi) / (ma - mi);
    g.setAttribute('altura', new T.BufferAttribute(A, 1));
  }
  return G;
}
let GA, GE, marca;
export async function carga() { [GA, GE] = await Promise.all([lee('audifono'), lee('estuche')]); marca = textura_marca(); }

function textura_marca() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 96; const x = c.getContext('2d');
  x.font = '700 58px "Hanken Grotesk Variable", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff';
  x.letterSpacing = '13px'; x.fillText('FREEBUDS', 262, 50);
  const t = new T.CanvasTexture(c); t.anisotropy = 8; t.colorSpace = T.SRGBColorSpace; return t;
}

const pon = (g, m, padre) => { const o = new T.Mesh(g, m); padre.add(o); return o; };

/** lado: 1 = tal cual (almohadilla a la izquierda), -1 = espejo */
export function audifono(M, lado = 1) {
  const g = new T.Group(), a = new T.Group(); g.add(a); a.scale.z = lado;
  pon(GA.cuerpo, M.carcasa, a); g.userData.tapadas = [pon(GA.costura, M.metal, a), pon(GA.goma, M.goma, a), pon(GA.boca, M.boca, a)];
  pon(GA.micro, M.hoyo, a); pon(GA.contactos, M.metal, a);
  return g;
}

export function estuche(M) {
  const g = new T.Group(); pon(GE.base, M.base ?? M.carcasa, g); pon(GE.aro, M.aro ?? M.placa, g); pon(GE.placa, M.aro ?? M.placa, g); const pozos = pon(GE.pozos, M.pozo, g);
  const luz = pon(GE.luz, new T.MeshBasicMaterial({ color: new T.Color(1, 1, 1) }), g);
  const bis = new T.Group(); bis.position.set(0, .03, -1.67); g.add(bis);
  const tapa = new T.Group(); tapa.position.set(0, -.02, 1.67); bis.add(tapa);
  const M2 = M.carcasa; pon(GE.tapa, M2, tapa); const forro = pon(GE.dentro, M.interior, tapa);
  const mm = new T.MeshBasicMaterial({ map: marca, transparent: true, color: 0xaebcc4, depthWrite: false });
  const letra = new T.Mesh(new T.PlaneGeometry(1.9, .356), mm); letra.rotation.x = Math.PI / 2; letra.position.set(0, 1.262, -.05); tapa.add(letra);
  const brillo = new T.Sprite(new T.SpriteMaterial({ map: halo(), blending: T.AdditiveBlending, depthWrite: false, depthTest: false, transparent: true, color: 0xdff4ff })); brillo.position.set(0, -.62, 1.80); brillo.scale.setScalar(.62); g.add(brillo);
  // audífonos guardados: vástago adelante, almohadilla hacia la bisagra
  const d = audifono(M, 1), i = audifono(M, -1);
  for (const [b, s] of [[d, 1], [i, -1]]) { b.rotation.y = -Math.PI / 2; b.position.set(1.25 * s, .32, .33); g.add(b); }
  return {
    g, d, i, luz, brillo, letra: mm, pozos, forro,
    /** Estuche hueco: con la tapa cerrada no se dibuja lo que queda escondido adentro */
    hueco(si) { for (const m of [pozos, ...d.userData.tapadas, ...i.userData.tapadas]) m.visible = !si; },
    abre(a) { bis.rotation.x = -a; },
    led(v, camara) { luz.material.color.setRGB(v * 1.6, v * 1.75, v * 1.9); let k = 1;
      if (camara) { g.updateWorldMatrix(true, false); _n.set(0, 0, 1).transformDirection(g.matrixWorld); _p.set(0, -.62, 1.74).applyMatrix4(g.matrixWorld); k = Math.max(0, _n.dot(_q.copy(camara.position).sub(_p).normalize())); k = Math.min(1, k * 2.2); }
      brillo.material.opacity = Math.min(1, v) * k; brillo.visible = k * v > .01; },
    // sube 0..1: los audífonos salen del estuche
    saca(v, alto = 3.2) { for (const [b, s] of [[d, 1], [i, -1]]) b.position.set(1.25 * s, .32 + v * alto, .33); },
  };
}
let _h; const _n = new T.Vector3(), _p = new T.Vector3(), _q = new T.Vector3();
export function halo() {
  if (_h) return _h; const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [p, a] of [[0, 1], [.07, .62], [.14, .2], [.26, .06], [.45, .018], [.7, .004], [1, 0]]) g.addColorStop(p, `rgba(255,255,255,${a})`);
  x.fillStyle = g; x.fillRect(0, 0, 128, 128); return _h = new T.CanvasTexture(c);
}

/* ------------------------------------------------------------ iluminación */
/** Entorno hecho con paneles de luz: [tipo, azimut°, elevación°, ancho°, alto°, r, g, b, suavidad] */
export function entorno(render, fondo, paneles, tam = 256) {
  const e = new T.Scene();
  const mat = new T.ShaderMaterial({ side: T.BackSide, depthWrite: false,
    uniforms: { a: { value: new T.Color(...fondo[0]) }, b: { value: new T.Color(...fondo[1]) }, c: { value: new T.Color(...fondo[2]) },
      P: { value: paneles.map(p => new T.Vector4(p[0] * Math.PI / 180, p[1] * Math.PI / 180, p[2] * Math.PI / 360, p[3] * Math.PI / 360)) },
      C: { value: paneles.map(p => new T.Vector4(p[4], p[5], p[6], (p[7] ?? 6) * Math.PI / 180)) } },
    vertexShader: 'varying vec3 v; void main(){ v = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec3 v; uniform vec3 a, b, c; uniform vec4 P[${paneles.length}]; uniform vec4 C[${paneles.length}];
      void main(){ vec3 d = normalize(v); vec3 s = d.y > 0. ? mix(b, a, pow(d.y, .7)) : mix(b, c, pow(-d.y, .7));
        for (int i = 0; i < ${paneles.length}; i++) { // caja de luz redondeada, orientada hacia el centro
          float ca = cos(P[i].x), sa = sin(P[i].x), ce = cos(P[i].y), se = sin(P[i].y);
          vec3 n = vec3(sa * ce, se, ca * ce), r = vec3(ca, 0., -sa), u = cross(n, r); float z = dot(d, n); if (z <= .02) continue;
          vec2 q = abs(vec2(dot(d, r), dot(d, u)) / z) - tan(P[i].zw); float ra = min(tan(P[i].z), tan(P[i].w)) * .8;
          float k = length(max(q + ra, 0.)) + min(max(q.x + ra, q.y + ra), 0.) - ra;
          s += C[i].rgb * (1. - smoothstep(-C[i].w, C[i].w, k)); }
        gl_FragColor = vec4(s, 1.); }` });
  e.add(new T.Mesh(new T.SphereGeometry(10, 48, 32), mat));
  const p = new T.PMREMGenerator(render), t = p.fromScene(e, 0, .1, 100, { size: tam }).texture; p.dispose(); return t;
}
