// Buds, estuche y cascos: lectura de modelos, materiales y piezas móviles. Los modelos son huecos: solo existe lo que se ve.
import * as T from './three.module.min.js';
import { modelo } from './linea.js';
import { color, GLSL } from './color.js';

/* ---------------------------------------------------------------- modelos */
async function lee(nombre) {
  const [j, b] = await modelo(nombre), G = {}, e = j.escala / 32767;
  for (const [k, m] of Object.entries(j.piezas)) {
    const g = new T.BufferGeometry(), p = new Int16Array(b, m.d, m.v * 4), P = new Float32Array(m.v * 3), S = new Float32Array(m.v);
    for (let i = 0; i < m.v; i++) { P[i * 3] = p[i * 4] * e; P[i * 3 + 1] = p[i * 4 + 1] * e; P[i * 3 + 2] = p[i * 4 + 2] * e; S[i] = p[i * 4 + 3] / 32767; }
    g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('sombra', new T.BufferAttribute(S, 1));
    g.setAttribute('normal', new T.InterleavedBufferAttribute(new T.InterleavedBuffer(new Int8Array(b, m.d + m.v * 8, m.v * 4), 4), 3, 0, true));
    g.setIndex(new T.BufferAttribute(new Uint16Array(b, m.d + m.v * 12, m.i), 1)); G[k] = g;
  }
  return { ...j, G };
}
const M = {};
/** Marca en cada vértice su altura en el objeto armado (0 abajo, 1 arriba): por ahí baja el cambio de color, y ahí sale el arcoíris */
function ubica(g, [x, y, z], [a, b]) { const p = g.attributes.position, L = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { const h = (p.getY(i) + y - a) / (b - a); L[i * 2] = h; L[i * 2 + 1] = h * .74 + (p.getZ(i) + z) / (b - a) * .30 + .02; } g.setAttribute('lugar', new T.BufferAttribute(L, 2)); }
export async function carga() {
  [M.cascos, M.lejos, M.buds] = await Promise.all(['cascos', 'cascos-lejos', 'buds'].map(lee));
  for (const m of [M.cascos, M.lejos]) for (const [k, g] of Object.entries(m.G)) ubica(g, FIJAS.includes(k) ? [0, 0, 0] : m.oreja, [-4.4, 14.4]);
  for (const [k, g] of Object.entries(M.buds.G)) ubica(g, [0, 0, 0], k.startsWith('bud_') ? [-.95, .95] : [-1.5, 1.6]);
}

/* -------------------------------------------------------------- materiales */
// de = de qué color sale: 0 cuerpo, 1 cuero, o un color fijo. mezcla: cuánto se oscurece o aclara. r y m: rugosidad y metal (null = los del tono)
const PIEL = {
  cuerpo: { de: 0 }, plato: { de: 0, r: .16, m: 0 }, aro: { de: 0, claro: .45, r: .20, m: 1 }, cuero: { de: 1, r: .58, m: 0 }, metal: { fijo: 0xD9DDE2, r: .22, m: 1 }, tela: { fijo: 0x08080A, r: .95, m: 0 },
  goma: { de: 1, claro: .10, r: .38, m: 0 }, hoyo: { fijo: 0x030304, r: .6, m: 0 }, dentro: { de: 1, r: .34, m: 0 },
};
/** Un juego de materiales por escena: cada una maneja su luz de borde. luz = { uBordeDir, uBorde (fuerza), uBajo (color que sube del piso, fuerza) } */
export function pieles(luz, { copias = false } = {}) {
  const R = {};
  for (const [n, d] of Object.entries(PIEL)) {
    const m = new T.MeshStandardMaterial({ color: 0xffffff, roughness: .3, metalness: 0 });
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, color, luz, { uFijo: { value: new T.Color(d.fijo ?? 0) }, uPiel: { value: new T.Vector4(d.fijo != null ? 2 : d.de, d.claro ?? 0, d.r ?? -1, d.m ?? -1) } });
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
        attribute float sombra; attribute vec2 lugar; varying float vSom; varying vec2 vLug; ${copias ? 'attribute vec3 tinte, tinte2; varying vec3 vT1, vT2; attribute float multiple; varying float vMu;' : ''}`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>\nvSom = sombra; vLug = lugar; ${copias ? 'vT1 = tinte; vT2 = tinte2; vMu = multiple;' : ''}`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying float vSom; varying vec2 vLug; uniform vec3 uFijo; uniform vec4 uPiel; uniform vec3 uBordeDir; uniform vec4 uBorde; uniform vec2 uCielo; float gT, gL; vec3 gLuz, gHondo, gMedio; ${GLSL}
        ${copias ? 'varying vec3 vT1, vT2; varying float vMu;' : ''}`)
        .replace('#include <color_fragment>', `
        float alt = vLug.x, fr = 1.2 - uFrente * 1.4;
        gT = uFrente >= 1. ? 1. : smoothstep(fr - .07, fr + .07, alt); gL = uFrente > 0. && uFrente < 1. ? exp(-pow((alt - fr) * 17., 2.)) : 0.;
        float esp = vLug.y;
        ${copias ? `vec3 c0 = mix(vT1, espectro(esp), vMu), c1 = vT2; gT = 1.; gL = 0.;` : `vec3 c0 = mix(capa(0, gT), espectro(esp), multi(gT)), c1 = capa(1, gT); c1 = mix(c1, espectro(esp) * .16, multi(gT));`}
        diffuseColor.rgb = uPiel.x > 1.5 ? uFijo : uPiel.x > .5 ? c1 : c0; if (uPiel.x < 1.5) diffuseColor.rgb = mix(diffuseColor.rgb, uPiel.x > .5 ? c0 : vec3(1.), uPiel.y);
        gLuz = capa(4, 1.); gHondo = capa(2, ola()); gMedio = capa(3, ola()); gLuz = capa(4, ola()); vec2 bri = mix(uBrilloDe, uBrilloA, gT);`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = uPiel.z < 0. ? bri.x : uPiel.z;')
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = uPiel.w < 0. ? bri.y : uPiel.w;')
        .replace('#include <aomap_fragment>', `float ao = vSom; reflectedLight.indirectDiffuse *= ao; reflectedLight.directDiffuse *= mix(1., ao, .55); float mate = uPiel.x > .5 && uPiel.x < 1.5 ? .42 : 1.; reflectedLight.directSpecular *= smoothstep(.10, .65, ao) * mate; reflectedLight.indirectSpecular *= mate; reflectedLight.indirectSpecular *= computeSpecularOcclusion(saturate(dot(geometryNormal, geometryViewDir)), ao, material.roughness);`)
        .replace('#include <opaque_fragment>', `
        vec3 nw = inverseTransformDirection(normal, viewMatrix); float ndv = saturate(dot(normal, normalize(vViewPosition)));
        // el fondo tiñe al producto: por debajo la parte honda, por arriba la clara
        outgoingLight += diffuseColor.rgb * (1. - metalnessFactor * .7) * mix(gHondo * 1.4 + gMedio * .25, gMedio * .6 + gLuz * .55, smoothstep(-.8, .9, nw.y)) * vSom * uCielo.x;
        outgoingLight += mix(gLuz, vec3(1.), uBorde.w) * (uPiel.x > .5 && uPiel.x < 1.5 ? .5 : 1.) * pow(1. - ndv, uBorde.y) * smoothstep(-.25, .75, dot(nw, normalize(uBordeDir))) * uBorde.x * smoothstep(.15, .7, vSom);
        outgoingLight = outgoingLight * uCielo.y + mix(gLuz, vec3(1.), .5) * gL * 1.7;
        #include <opaque_fragment>`);
    };
    m.customProgramCacheKey = () => 'piel' + copias; R[n] = m;
  }
  return R;
}
/** Luz de cada escena. borde: [fuerza, dureza, -, blanco 0..1]; cielo: [tinte del fondo, luz total] */
export const luces = (dir = [-.5, .6, -.6], borde = [1.1, 3, 0, .4], cielo = [.55, 1]) => ({ uBordeDir: { value: new T.Vector3(...dir) }, uBorde: { value: new T.Vector4(...borde) }, uCielo: { value: new T.Vector2(...cielo) } });

const malla = (g, mat, padre) => { const o = new T.Mesh(g, mat); padre.add(o); return o; };
const PIEZAS = { copa: 'cuerpo', plato: 'plato', aro: 'aro', cojin: 'cuero', tela: 'tela', horquilla: 'cuerpo', perno: 'metal', brazo: 'metal', cuello: 'cuerpo', boton: 'aro', diadema: 'cuerpo', punta: 'cuerpo', acolchado: 'cuero' }, FIJAS = ['diadema', 'punta', 'acolchado'];

/** Cascos. abre(grados): las copas se inclinan; gira(grados): se tuercen; estira(cm): sale el brazo metálico */
export function cascos(P, simple = false) { // simple: con menos detalle, para reflejos
  const { G, oreja } = simple ? M.lejos : M.cascos, g = new T.Group(), R = [];
  for (const k of FIJAS) malla(G[k], P[PIEZAS[k]], g);
  for (const s of [1, -1]) {
    const lado = new T.Group(), brazo = new T.Group(), giro = new T.Group(), copa = new T.Group(); lado.scale.x = s; g.add(lado); lado.add(brazo); brazo.position.set(...oreja); brazo.add(giro); giro.add(copa); const q = {};
    for (const k of ['brazo']) malla(G[k], P[PIEZAS[k]], brazo);
    for (const k of ['cuello', 'horquilla', 'perno']) malla(G[k], P[PIEZAS[k]], giro);
    for (const k of ['copa', 'plato', 'aro', 'cojin', 'tela', 'boton']) q[k] = malla(G[k], P[PIEZAS[k]], copa);
    copa.position.set(.72, .05, 0); copa.children.forEach(o => o.position.set(-.72, -.05, 0)); R.push({ brazo, giro, copa, q });
  }
  return { g, lados: R, abre(a) { for (const r of R) r.copa.rotation.z = -a * Math.PI / 180; }, gira(a) { for (const r of R) r.giro.rotation.y = a * Math.PI / 180; }, estira(v) { for (const r of R) r.brazo.position.y = oreja[1] - v; } };
}
/** La misma pieza vista en un espejo */
function espejo(g) { const m = g.clone(), p = m.attributes.position.clone(), n = m.attributes.normal, N = new Float32Array(p.count * 3), i = m.index.array.slice(); for (let k = 0; k < p.count; k++) { p.setX(k, -p.getX(k)); N[k * 3] = -n.getX(k); N[k * 3 + 1] = n.getY(k); N[k * 3 + 2] = n.getZ(k); } for (let k = 0; k < i.length; k += 3) { const a = i[k]; i[k] = i[k + 1]; i[k + 1] = a; } m.setAttribute('position', p); m.setAttribute('normal', new T.BufferAttribute(N, 3)); m.setIndex(new T.BufferAttribute(i, 1)); return m; }
/** Muchos cascos iguales de una sola vez, cada uno con su color */
export function cascos_copias(P, n, tintes) {
  const { G, oreja } = M.lejos, g = new T.Group(), L = [], der = new T.Matrix4().makeTranslation(...oreja), izq = new T.Matrix4().makeTranslation(-oreja[0], oreja[1], oreja[2]), pon = (geo, m, a) => {
    const b = geo.clone(), o = new T.InstancedMesh(b, m, n); for (const [nom, v, t] of [['tinte', tintes.flatMap(t => t.a), 3], ['tinte2', tintes.flatMap(t => t.b), 3], ['multiple', tintes.map(t => t.m), 1]]) b.setAttribute(nom, new T.InstancedBufferAttribute(new Float32Array(v), t)); o.frustumCulled = false; g.add(o); L.push([o, a]);
  };
  for (const k of Object.keys(PIEZAS)) { if (FIJAS.includes(k)) pon(G[k], P[PIEZAS[k]], new T.Matrix4()); else { pon(G[k], P[PIEZAS[k]], der); pon(espejo(G[k]), P[PIEZAS[k]], izq); } }
  const t = new T.Matrix4(); return { g, coloca(i, m) { for (const [o, a] of L) { o.setMatrixAt(i, t.multiplyMatrices(m, a)); o.instanceMatrix.needsUpdate = true; } } };
}
/** Un bud. lado 1 = derecho, -1 = izquierdo */
export function bud(P, lado = 1) {
  const { G } = M.buds, g = new T.Group(), e = new T.Group(), q = {}; e.scale.x = lado; g.add(e);
  for (const [k, p] of [['cuerpo', 'cuerpo'], ['plato', 'plato'], ['aro', 'aro'], ['goma', 'goma'], ['boca', 'hoyo'], ['micro', 'hoyo'], ['contacto', 'metal']]) q[k] = malla(G['bud_' + k], P[p], e);
  return { g, q };
}
/** Estuche. abre(0..1): levanta la tapa */
export function estuche(P) {
  const { G } = M.buds, g = new T.Group(), tapa = new T.Group(), t = new T.Group(); for (const [k, p] of [['base', 'cuerpo'], ['borde', 'dentro'], ['bandeja', 'dentro'], ['bisagra', 'aro']]) malla(G[k], P[p], g);
  const luz = new T.Mesh(G.luz, new T.MeshBasicMaterial({ color: 0xffffff })); g.add(luz); tapa.position.set(0, .42, -2.155); g.add(tapa); t.position.set(0, -.42, 2.155); tapa.add(t); malla(G.tapa, P.cuerpo, t); malla(G.bordetapa, P.dentro, t);
  return { g, luz, abre(v) { tapa.rotation.x = -v * 1.75; } };
}

/* ------------------------------------------------------------ iluminación */
/** Estudio hecho con cajas de luz: [azimut°, elevación°, ancho°, alto°, r, g, b, suavidad°] */
export function entorno(render, fondo, cajas, tam = 256) {
  const e = new T.Scene(), n = cajas.length, rad = Math.PI / 180, mat = new T.ShaderMaterial({ side: T.BackSide, depthWrite: false,
    uniforms: { a: { value: new T.Color(...fondo[0]) }, b: { value: new T.Color(...fondo[1]) }, c: { value: new T.Color(...fondo[2]) }, P: { value: cajas.map(p => new T.Vector4(p[0] * rad, p[1] * rad, p[2] * rad / 2, p[3] * rad / 2)) }, C: { value: cajas.map(p => new T.Vector4(p[4], p[5], p[6], (p[7] ?? 6) * rad)) } },
    vertexShader: 'varying vec3 v; void main(){ v = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec3 v; uniform vec3 a, b, c; uniform vec4 P[${n}]; uniform vec4 C[${n}];
      void main(){ vec3 d = normalize(v), s = d.y > 0. ? mix(b, a, pow(d.y, .7)) : mix(b, c, pow(-d.y, .7));
        for (int i = 0; i < ${n}; i++) { float ca = cos(P[i].x), sa = sin(P[i].x), ce = cos(P[i].y), se = sin(P[i].y); vec3 n = vec3(sa * ce, se, ca * ce), r = vec3(ca, 0., -sa), u = cross(n, r); float z = dot(d, n); if (z <= .02) continue;
          vec2 q = abs(vec2(dot(d, r), dot(d, u)) / z) - tan(P[i].zw); float ra = min(tan(P[i].z), tan(P[i].w)) * .8, k = length(max(q + ra, 0.)) + min(max(q.x + ra, q.y + ra), 0.) - ra; s += C[i].rgb * (1. - smoothstep(-C[i].w, C[i].w, k)); }
        gl_FragColor = vec4(s, 1.); }` });
  e.add(new T.Mesh(new T.SphereGeometry(10, 48, 32), mat)); const p = new T.PMREMGenerator(render), t = p.fromScene(e, 0, .1, 100, { size: tam }).texture; p.dispose(); return t;
}
