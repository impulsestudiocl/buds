// Escena 1: la cueva. Estuche sobre la roca, palabra gigante al fondo, tapa que se abre.
import * as T from './three.module.min.js';
import { crea_pieles, nuevo_borde, estuche, entorno } from './objetos.js';
import { pista, orbita, suave, mezcla, modelo } from './linea.js';
import { palabra } from './post.js';

const lin = h => new T.Color(h);
const marco = az => { const a = az * Math.PI / 180; return { d: new T.Vector3(Math.cos(a), 0, -Math.sin(a)), f: new T.Vector3(-Math.sin(a), 0, -Math.cos(a)) }; };
const en = (az, der, arr, fondo) => { const m = marco(az); return m.d.multiplyScalar(der).addScaledVector(m.f, fondo).add(new T.Vector3(0, arr, 0)); };
export const azar = s => () => (s = (s * 16807) % 2147483647) / 2147483647;

/** Silueta negra con borde de roca: puntos en cm, con quiebres añadidos por división fractal */
export function silueta(puntos, sem, rugo = .16, cierra = []) {
  const r = azar(sem); let P = puntos.map(p => [...p]);
  for (let k = 0; k < 6; k++) { const Q = []; for (let i = 0; i < P.length - 1; i++) { const [a, b] = [P[i], P[i + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]), j = (r() - .5) * L * rugo * 2; Q.push(a, [(a[0] + b[0]) / 2 - (b[1] - a[1]) / L * j, (a[1] + b[1]) / 2 + (b[0] - a[0]) / L * j]); } Q.push(P[P.length - 1]); P = Q; }
  const s = new T.Shape(); [...P, ...cierra].forEach((p, i) => i ? s.lineTo(...p) : s.moveTo(...p)); return new T.ShapeGeometry(s);
}

export async function roca(nombre) {
  const [j, b] = await modelo(nombre);
  const q = new Int16Array(b), n = j.n, m = j.m, P = new Float32Array(n * m * 3), U = new Float32Array(n * m * 2), I = new Uint32Array(Math.ceil((n - 1) / 2) * Math.ceil((m - 1) / 2) * 6);
  for (let i = 0; i < n * m; i++) { P[i * 3] = q[i * 3] * j.e; P[i * 3 + 1] = q[i * 3 + 1] * j.e; P[i * 3 + 2] = q[i * 3 + 2] * j.e; U[i * 2] = (i % n) / (n - 1); U[i * 2 + 1] = 1 - (i / n | 0) / (m - 1); }
  // un vértice de cada dos: el detalle fino ya viene en la luz horneada
  const X = [], Y = []; for (let i = 0; i < n - 1; i += 2) X.push(i); X.push(n - 1); for (let i = 0; i < m - 1; i += 2) Y.push(i); Y.push(m - 1);
  let k = 0; for (let y = 0; y < Y.length - 1; y++) for (let x = 0; x < X.length - 1; x++) { const a = Y[y] * n + X[x], b = Y[y] * n + X[x + 1], c = Y[y + 1] * n + X[x], d = Y[y + 1] * n + X[x + 1]; I[k++] = a; I[k++] = c; I[k++] = b; I[k++] = b; I[k++] = c; I[k++] = d; }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('uv', new T.BufferAttribute(U, 2)); g.setIndex(new T.BufferAttribute(I, 1));
  const t = await new T.TextureLoader().loadAsync(`img/${nombre}.webp`); t.anisotropy = 2;
  const u = { t: { value: t }, L: { value: new T.Vector3() }, luz: { value: lin('#74bccb') }, sombra: { value: lin('#10404d') }, foco: { value: new T.Vector4(0, 0, 10, 10) }, gama: { value: 1.12 } };
  const o = new T.Mesh(g, new T.ShaderMaterial({ uniforms: u, side: T.DoubleSide,
    vertexShader: 'varying vec2 u2; varying vec3 p; void main(){ u2 = uv; p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 u2; varying vec3 p; uniform sampler2D t; uniform vec3 L, luz, sombra; uniform vec4 foco; uniform float gama;
      void main(){ vec3 b = texture2D(t, u2).rgb; if (b.b < .16) discard; b *= b; float k = b.r * L.x + b.g * L.y + b.b * L.z; k = pow(max(k, 0.), gama);
        vec2 q = p.xy - foco.xy; q = vec2(q.x * .94 - q.y * .34, q.x * .34 + q.y * .94) / foco.zw; k *= smoothstep(1., .12, length(q));
        vec3 c = mix(sombra, luz, smoothstep(0., .42, k)) * k; gl_FragColor = vec4(c, 1.); }` }));
  return { o, u };
}

export async function crea(render) {
  const escena = new T.Scene(); escena.background = new T.Color(0x010204);
  const camara = new T.PerspectiveCamera(); const [A, B] = await Promise.all([roca('roca-a'), roca('roca-b')]);
  escena.environment = entorno(render, [[.004, .009, .012], [.003, .007, .009], [.0005, .001, .0015]], [
    [226, 12, 80, 36, .62, .92, 1.05, 8],        // pared encendida detrás: la refleja la placa
    [30, 80, 50, 22, 16, 20, 22, 8],           // techo: brillo de las cúpulas
    [-74, 26, 18, 80, 1.5, 2.0, 2.3, 6],
    [50, 60, 62, 30, 3.4, 4.4, 4.9, 12],         // franja izquierda: vástagos y fondo de la tapa
    [133, 14, 11, 60, 7, 9, 10, 6],               // canto derecho de la tapa y del estuche
    ], 512);
  const borde = nuevo_borde(), M = crea_pieles(borde), filo = nuevo_borde(), F = crea_pieles(filo), pie = nuevo_borde(), E = estuche({ ...M, aro: F.placa, base: crea_pieles(pie).carcasa });  for (const x of [borde, filo, pie]) x.uBlanco.value = .45; escena.add(E.g); E.g.rotation.set(.0, 0, .235); E.g.position.set(0, .35, 0);

  // pared del fondo con luz
  const W = 38, pared = new T.Mesh(new T.PlaneGeometry(190, 110), new T.ShaderMaterial({ depthWrite: false, uniforms: { f: { value: 1 } }, vertexShader: 'varying vec2 p; void main(){ p = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 p; uniform float f; void main(){ vec2 q = (p - vec2(-15., -2.)) / vec2(43., 34.); float l = exp(-dot(q, q) * 1.05); l *= smoothstep(46., 30., p.x);
      vec3 k = vec3(.30, .57, .64) * vec3(pow(l, 2.7), pow(l, 1.9), pow(l, 1.65)) + vec3(.0008, .0015, .003); gl_FragColor = vec4(k * f, 1.); }` }));
  pared.position.copy(en(W, 0, 6, 100)); pared.rotation.y = W * Math.PI / 180; pared.renderOrder = -10; escena.add(pared);
  // segunda mancha de luz, detrás del estuche
  const mancha = new T.Mesh(new T.PlaneGeometry(60, 60), new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { f: { value: 1 } }, vertexShader: 'varying vec2 p; void main(){ p = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'varying vec2 p; uniform float f; void main(){ float r = length(p * vec2(1.1, 1.)); vec3 k = mix(vec3(.26, .43, .49), vec3(.06, .17, .22), smoothstep(.25, .75, r)); gl_FragColor = vec4(k, smoothstep(1., .42, r) * f); }' }));
  mancha.position.copy(en(12, 23.5, 1.6, 96)); mancha.rotation.y = 12 * Math.PI / 180; mancha.scale.setScalar(.62); mancha.renderOrder = -9; escena.add(mancha);
  // palabra gigante
  const pal = palabra('FREEBUDS', { alto: 84, fuente: 'Anton', peso: 400, relleno: [[0, '#d3dfe9'], [.55, '#adc3d0'], [1, '#84aebd']], espacio: '1px' });
  const letras = new T.Group(), alto = 14.6 / pal.util, capas = 5;
  for (let i = capas; i >= 0; i--) { const m = new T.Mesh(new T.PlaneGeometry(alto * pal.razon, alto), new T.MeshBasicMaterial({ map: pal.t, transparent: true, depthWrite: false, color: i ? new T.Color().setRGB(.42, .60, .68) : new T.Color(1, 1, 1), opacity: i ? .5 : 1 })); m.position.set(i * .20, -i * .07, -i * .5); m.renderOrder = -8 + (capas - i) * .1; letras.add(m); }
  letras.position.copy(en(W, 0, 7.4, 95)); letras.rotation.y = W * Math.PI / 180; escena.add(letras);

  // siluetas negras
  const negro = new T.MeshBasicMaterial({ color: 0x010204, side: T.DoubleSide });
  const pon = (g, az, der, arr, fondo) => { const o = new T.Mesh(g, negro); o.position.copy(en(az, der, arr, fondo)); o.rotation.y = az * Math.PI / 180; escena.add(o); return o; };
  const pilar = pon(silueta([[1.5, 40], [.2, 22], [-.6, 12], [.4, 6], [.2, 2.4], [2.6, 1.6], [4.2, -.6], [3.4, -2.4], [6.5, -3.4], [10, -6], [14, -9]], 7, .13, [[14, -40], [-90, -40], [-90, 40]]), 30, -19.5, 5.4, 41);   // pilar de la izquierda
  pon(silueta([[-46, 9], [-30, 6.2], [-21, 4.0], [-16, 1.7], [-11.5, .6], [-7, -.7], [-3, -1.6], [1, -1.75], [5, -2.0], [11, -2.35], [17, -2.4], [20, -2.7], [22, -7]], 23, .10, [[22, -40], [-46, -40]]), 14, 0, .2, 5);  // cresta que pasa detrás del estuche
  const lomo = pon(silueta([[-14, -9], [-8, -5], [-3.5, -2.2], [1.5, -.4], [5, 1.6], [9, 1.2], [14, 2.6], [22, 2.0], [34, 4]], 41, .13, [[34, -40], [-14, -40]]), 40, 6, .8, 14);                                       // lomo derecho
  // relieves iluminados
  const pA = en(47, -6.5, 1.0, 6), pB = en(47, 12.5, -1.2, 7);
  A.o.rotation.order = B.o.rotation.order = 'YXZ'; A.o.rotation.set(0, 47 * Math.PI / 180, -.34); B.o.rotation.set(0, 47 * Math.PI / 180, -.26); escena.add(A.o, B.o);
  B.u.foco.value.set(-2, -1, 11, 8);

  const K = pista( //  azimut, elevación, distancia, x, y
    [1, [29, 1.6, 30, .66, .50]], [20, [33, 2.2, 31, .66, .50]], [40, [39, 3.6, 32, .66, .50]], [52, [44, 6, 30.5, .650, .497]], [60, [46, 9, 27, .627, .492]], [70, [47, 13, 21, .545, .505]],
    [78, [47, 16.5, 18.4, .512, .515]], [86, [47, 20.5, 19, .502, .515]], [92, [47.5, 23.5, 21.4, .499, .515]], [97, [51, 25, 24, .505, .58]], [100, [58, 25, 30, .50, .64]], [104, [72, 22, 44, .52, .70]], [110, [90, 20, 60, .55, .8]]);
  const abre = pista([1, .19], [40, .20], [50, .56], [54, 1.0], [60, 1.55], [78, 1.66], [94, 1.70]), sube = pista([57, 0], [64, .2], [70, .70], [78, 1.22], [92, 2.45], [94.5, 3.2], [98, 7], [104, 15]);
  const subeA = pista([1, -7], [40, -5.6], [60, -2.7], [70, -1.0], [78, 0], [110, 0]), foco = pista([40, [-3, 2.6, 11, 3.0]], [60, [-2.2, 3.0, 9.6, 3.3]], [78, [1.0, .5, 9.2, 6.6]], [92, [.6, -.2, 9.8, 7.8]]), subeB = pista([1, -9], [36, -7], [60, -3.2], [78, -.4], [92, 0], [110, 0]);
  return { escena, camara, actualiza(f, v) {
    const [az, el, d, sx, sy] = K(f), p = v.vertical;
    orbita(camara, { az: az + 7.5 * p * (1 - suave(1, 38, f)), el, d: d * mezcla(1, mezcla(1.5, 1.42, suave(45, 78, f)), p), x: 0, y: -.45, z: 0, sx: mezcla(sx, .5 + (sx - .5) * .35, p), sy: mezcla(sy, sy - .06, p), aspecto: v.aspecto });
    E.abre(abre(f)); E.hueco(f < 34); E.saca(1, sube(f)); E.led(suave(40, 50, f), camara);
    const a = suave(28, 60, f), g = suave(56, 80, f), s = 1 - suave(93, 106, f) * .75;
    A.o.position.copy(pA); A.o.position.y += subeA(f); B.o.position.copy(pB); B.o.position.y += subeB(f); A.o.visible = f > 28.5; B.o.visible = f > 34;       // antes de eso están a oscuras
    A.u.L.value.set(.80 * a * mezcla(1, .72, g) * s, .40 * g * s, .015 * g); A.u.foco.value.set(...foco(f)); B.u.L.value.set(.42 * a * s, .22 * suave(60, 90, f) * s, .01);
    const r = 1 - suave(44, 62, f); filo.uBorde.value.setRGB(.085 + .40 * r, .130 + .52 * r, .155 + .58 * r); filo.uBordeForma.value.set(0, -2, -1.5);
    pie.uPiso.value.set(mezcla(.30, .06, suave(80, 94, f)), mezcla(.60, .52, suave(80, 94, f)));
    pilar.position.copy(en(30, -19.5 - 16 * (1 - suave(10, 44, f)), 5.4, 41)); letras.scale.setScalar(mezcla(1, .5, p));  // al empezar, el nombre se lee entero
    lomo.position.y = .8 - 9 * (1 - suave(20, 36, f)) - .2 * suave(42, 60, f); lomo.visible = f < 74;
    mancha.material.uniforms.f.value = 1 - suave(28, 40, f); const w = 1 - suave(60, 69, f); pared.material.uniforms.f.value = w; letras.visible = pared.visible = w > .001; for (const q of letras.children) q.material.opacity = w * (q === letras.children[capas] ? 1 : .5);
  } };
}
