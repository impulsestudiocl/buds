// Arena: una placa redonda que vibra. La arena se junta donde la placa no se mueve y dibuja la figura de cada nota (figuras de Chladni).
import * as T from './three.module.min.js';
import { color, GLSL } from './color.js';
import { pieles, luces, entorno, estuche, bud } from './objetos.js';
import { Letras } from './letras.js';
import { fondo } from './post.js';
import { pista, orbita, suave, mezcla, acota } from './linea.js';
const RADIO = 25, PISO = -1.46, NOTAS = [[2, 5], [3, 7], [1, 6], [4, 9]];

/** Lleva cada grano a la línea quieta más cercana de cada nota */
async function granos(n) {
  const az = (() => { let s = 7; return () => (s = Math.imul(s ^ s >>> 15, 0x2c1b3c6d) + 0x6d2b79f5 | 0, ((s ^ s >>> 13) >>> 0) / 4294967296); })(), X = new Float32Array(n), Z = new Float32Array(n), A = NOTAS.map(() => new Float32Array(n * 2)), R = new Float32Array(n * 3), TN = 4096, C = new Float32Array(TN + 1), S = new Float32Array(TN + 1); for (let i = 0; i <= TN; i++) { C[i] = Math.cos(i / TN * 2 * Math.PI); S[i] = Math.sin(i / TN * 2 * Math.PI); }
  const ix = v => ((v % 2 + 2) % 2 * TN / 2) | 0; // ángulo en medias vueltas
  for (let i = 0; i < n; i++) { const r = Math.sqrt(az()) * .985, a = az() * 2 * Math.PI; X[i] = r * Math.cos(a); Z[i] = r * Math.sin(a); R[i * 3] = az(); R[i * 3 + 1] = az(); R[i * 3 + 2] = az(); }
  for (const [k, [p, q]] of NOTAS.entries()) {
    const s = k % 2 ? -1 : 1, e = .0105;
    for (let i = 0; i < n; i++) {
      let x = X[i], z = Z[i]; for (let j = 0; j < 9; j++) {
        const xp = ix(p * x), xq = ix(q * x), zp = ix(p * z), zq = ix(q * z), u = C[xp] * C[zq] + s * C[xq] * C[zp], gx = -(p * S[xp] * C[zq] + s * q * S[xq] * C[zp]), gz = -(q * C[xp] * S[zq] + s * p * C[xq] * S[zp]), l = gx * gx + gz * gz + 1.2, w = -u / l * .30; x += gx * w; z += gz * w;
      }
      const r = Math.hypot(x, z), m = r > .985 ? .985 / r : 1, d = (R[i * 3] - .5) + (R[i * 3 + 1] - .5), h = R[i * 3 + 2] * 6.283; A[k][i * 2] = x * m + Math.cos(h) * d * e * 2; A[k][i * 2 + 1] = z * m + Math.sin(h) * d * e * 2;
      if ((i & 16383) === 16383) await 0;
    }
    await new Promise(r => setTimeout(r));
  }
  return { A, R };
}

export async function crea(render, { cuantos = 60000 } = {}) {
  const escena = new T.Scene(), camara = new T.PerspectiveCamera(), L = luces([.3, .75, -.75], [1.9, 2.3, 0, .35], [.62, .95]), P = pieles(L);
  escena.environment = entorno(render, [[.22, .22, .22], [.08, .08, .08], [.03, .03, .03]], [[-50, 45, 60, 50, 3.8, 3.8, 3.8, 8], [70, 12, 16, 90, 3.4, 3.4, 3.4, 5], [175, 28, 100, 18, 3, 3, 3, 8], [0, 85, 70, 70, 1.8, 1.8, 1.8, 10]]);
  const sol = new T.DirectionalLight(0xffffff, 1.6); sol.position.set(-5, 9, 6); escena.add(sol);
  escena.add(fondo(`void main(){ float m = ola(), y = normalize(vD).y, mu = multi(m); vec3 ho = capa(2, m), me = capa(3, m), lu = capa(4, m); vec3 d = normalize(vD); if (mu > 0.) { vec3 e = espectro(atan(d.x, -d.z) * .28 + .12); me = mix(me, e, mu); }
    vec3 c = mix(ho * .45, me, smoothstep(-.75, .06, y)); c = mix(c, ho, smoothstep(.02, .55, y) * .92); c = mix(c, lu, exp(-pow((y + .02) * 4.2, 2.)) * exp(-pow(d.x * 1.1, 2.)) * .42); gl_FragColor = vec4(c, 1.); }`));
  // palabra detrás de la placa
  const W = new Letras('BUDS', 62, { uniforms: { uPie: { value: PISO - 14 } }, extra: 'c = mix(c, mix(capa(3, m), c, .35), smoothstep(6., -10., vP.y));' }); W.g.position.set(0, -9, -44); escena.add(W.g);

  // --- placa ---
  const up = { ...color, uSom: { value: 1 }, uAbre: { value: 0 }, uLuzB: { value: 0 }, uGolpe: { value: 2 }, uOjo: { value: new T.Vector3() } };
  const placa = new T.Mesh(new T.CircleGeometry(RADIO, 128), new T.ShaderMaterial({ uniforms: up, vertexShader: 'varying vec3 p; void main(){ vec4 w = modelMatrix * vec4(position, 1.); p = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `varying vec3 p; uniform float uSom, uAbre, uLuzB, uGolpe; uniform vec3 uOjo; ${GLSL}
      void main(){ float m = ola(), r = length(p.xz); vec3 ho = capa(2, m), me = capa(3, m), lu = capa(4, m), v = normalize(uOjo - p); float mu = multi(m); me = mix(me, espectro(atan(p.x, p.z) / 6.2832 + .1), mu * .8);
        float an = pow(abs(sin(atan(p.x, p.z) - atan(v.x, v.z))), 18.), f = pow(1. - max(v.y, 0.), 4.), surco = .94 + .06 * sin(r * 26.); // aluminio torneado: brilla en abanico
        vec3 c = ho * .34 * surco + me * (.12 + .34 * an * (1. - v.y * .6)) * surco + mix(me, lu, .45) * f * .85; c += lu * exp(-pow((r - uGolpe * ${RADIO.toFixed(1)}) * .55, 2.)) * smoothstep(1.2, .2, uGolpe) * .6;
        vec2 q = p.xz / vec2(3.9, 2.9); float s = exp(-pow(max(length(q) - .62, 0.) * 2.4, 2.)); c *= 1. - .86 * s * uSom; c += lu * uLuzB * exp(-dot(p.xz, p.xz) * .012) * .16;
        gl_FragColor = vec4(c * smoothstep(${RADIO.toFixed(1)}, ${(RADIO - .5).toFixed(1)}, r) + lu * smoothstep(${(RADIO - .55).toFixed(2)}, ${(RADIO - .2).toFixed(2)}, r) * .55, 1.); }` })); placa.rotation.x = -Math.PI / 2; placa.position.y = PISO; placa.renderOrder = 50; escena.add(placa);
  const canto = new T.Mesh(new T.CylinderGeometry(RADIO, RADIO * .985, .7, 128, 1, true), P.metal.clone()); canto.material = new T.ShaderMaterial({ uniforms: { ...color }, vertexShader: 'varying vec3 n; void main(){ n = normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: `varying vec3 n; ${GLSL} void main(){ float m = ola(); gl_FragColor = vec4(mix(capa(2, m) * .5, capa(4, m), pow(max(dot(n, normalize(vec3(-.5, 0., .8))), 0.), 5.) * .7), 1.); }` }); canto.position.y = PISO - .35; escena.add(canto);

  // --- arena ---
  const { A, R } = await granos(cuantos), gg = new T.BufferGeometry(), un = { ...color, uNota: { value: 0 }, uAlto: { value: 1 }, uPx: { value: 1 }, uT: { value: 0 }, uTiembla: { value: 0 } };
  gg.setAttribute('position', new T.BufferAttribute(R, 3)); A.forEach((a, i) => gg.setAttribute('n' + i, new T.BufferAttribute(a, 2)));
  const arena = new T.Points(gg, new T.ShaderMaterial({ uniforms: un, vertexShader: `attribute vec2 n0, n1, n2, n3; uniform float uNota, uAlto, uPx, uT, uTiembla; varying float vc, vl; varying vec2 vxz;
      vec2 nota(int i){ return i == 0 ? n0 : i == 1 ? n1 : i == 2 ? n2 : n3; }
      void main(){ vec3 r = position; int k = int(min(floor(uNota), 2.)); vec2 a = nota(k), b = nota(k + 1); float t = clamp((uNota - float(k)) * 1.75 - length(a) * .55 - r.x * .20, 0., 1.), s = t * t * (3. - 2. * t), y = sin(t * 3.14159); // la onda sale del centro
        vec2 q = mix(a, b, s) + (r.yz - .5) * y * .10; vec3 p = vec3(q.x, 0., q.y) * ${RADIO.toFixed(1)}; p.y = ${(PISO + .05).toFixed(2)} + y * uAlto * (.4 + 1.6 * r.x * r.x) + r.z * .10 + uTiembla * r.y * .35 * abs(sin(uT * 31. + r.x * 40.));
        float c = length(p.xz / vec2(3.35, 2.25)); if (c < 1. && p.y < 1.) p.xz *= 1. / max(c, .2) * (1. + r.z * .12);
        vec4 m = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * m; gl_PointSize = clamp(uPx * (.085 + .075 * r.y) / -m.z, .8, 26.); vc = r.z; vl = y; vxz = q; }`,
    fragmentShader: `varying float vc, vl; varying vec2 vxz; ${GLSL} void main(){ vec2 q = gl_PointCoord * 2. - 1.; float d = dot(q, q); if (d > 1.) discard; float m = ola(), z = sqrt(1. - d), l = max(dot(vec3(q.x, -q.y, z), normalize(vec3(-.5, .75, .5))), 0.); vec3 b = mix(capa(3, m), capa(4, m), .30 + .70 * step(.35, vc)); b = mix(b, espectro(atan(vxz.x, vxz.y) / 6.2832 + .1 + (vc - .5) * .06), multi(m)); gl_FragColor = vec4(b * (.30 + .95 * l) * (1. + vl * .5), 1.); }` })); arena.frustumCulled = false; escena.add(arena);

  // --- estuche y buds ---
  const E = estuche(P), B = [bud(P, 1), bud(P, -1)]; escena.add(E.g); for (const b of B) escena.add(b.g);
  const cae = f => { const t = acota((f - 236) / 26); return t < 1 ? 34 * (1 - t * t) : 0; }, bota = f => { const t = acota((f - 262) / 16); return Math.sin(t * Math.PI) * 1.1 * (1 - t); };
  const cam = pista([150, [90, 0, 64, 0, 0]], [206, [88, 0, 60, 0, 0]], [238, [52, -14, 48, 0, .02]], [268, [20, -26, 34, 1.5, .04]], [318, [13, -12, 24, 1.7, .05]], [368, [7, 16, 19.5, 3.2, .02]], [424, [3, 24, 12.5, 9.2, 0]], [468, [13, -8, 21, 3.0, 0]], [497, [15, 0, 20, 1.2, 0]], [540, [30, 0, 30, 1, 0]]);
  const sube = f => suave(322, 392, f) * (1 - suave(436, 478, f)), cierra = f => { const t = acota((f - 478) / 18); return 1 - t * t; }, // los buds vuelven, la tapa cae de golpe y de ese golpe sale la onda
    nota = pista([200, 0], [262, 0], [306, 1], [336, 1], [388, 2], [494, 2], [548, 3], [560, 3]);
  return { escena, camara, centro: [.5, .52],
    actualiza(f, v, t) {
      const [el, az, d, y, k] = cam(f), ve = v.vertical, ab = suave(290, 334, f) * cierra(f), s = sube(f);
      orbita(camara, { aspecto: v.aspecto, fov: 34, az: az + v.raton[0] * 3 * s, el, d: d * mezcla(1, mezcla(1.0, 1.62, suave(80, 30, el)), ve) * Math.max(1, mezcla(1.5 / v.aspecto, 1, ve)) * mezcla(1, mezcla(1, 1.75, suave(40, 88, el)) * (1 + .42 * suave(384, 424, f) * (1 - suave(436, 468, f))), ve), x: 0, y, z: 0, sx: .5 + k * (1 - ve), sy: mezcla(.5, .47, ve), cerca: .3, lejos: 300 });
      un.uPx.value = color.uPantalla.value.y / (2 * Math.tan(17 * Math.PI / 180)) * 1.0; un.uNota.value = nota(f); un.uAlto.value = f < 312 ? 5.2 : f < 400 ? 3.2 : 8; un.uT.value = t; un.uTiembla.value = suave(388, 420, f) * (1 - suave(446, 452, f)) * .9 + suave(306, 312, f) * (1 - suave(330, 336, f)) * .35;
      E.g.position.y = cae(f) + bota(f); E.g.rotation.set(0, (1 - acota((f - 236) / 26)) * 1.2, bota(f) * .10); E.g.visible = f > 236; E.abre(ab * (1 + (f < 400 ? 1 : 0) * .05 * Math.sin(ab * 9) * (1 - ab))); up.uSom.value = E.g.visible ? acota(1 - E.g.position.y / 16) : 0; up.uGolpe.value = f < 400 ? (f - 262) / 34 : f > 494 ? (f - 494) / 30 : 2; up.uLuzB.value = ab; E.luz.material.color.setScalar(.4 + 1.6 * ab);
      for (const [i, b] of B.entries()) { const m = i ? -1 : 1, x = mezcla(1.42, 3.0, s); b.g.visible = f > 262 || E.g.visible; b.g.position.set(m * x, mezcla(.55 + E.g.position.y, 5.4 + 4.0 * suave(388, 424, f) + m * .55 + Math.sin(t * 1.1 + i * 2) * .10, s), .05 + s * .4); b.g.rotation.set(0, 0, 0); b.g.rotation.order = 'YXZ'; b.g.rotation.y = m * -.80 * s; b.g.rotation.z = mezcla(m * 1.45, m * .10, suave(0, .75, s)); b.g.rotation.x = Math.sin(t * .8 + i) * .05 * s; b.g.scale.setScalar(1 + .55 * s); }
      const al = suave(262, 300, f), baja = suave(405, 455, f); W.pon((i, n) => Math.max(0, al * (1 - baja) * mezcla(1, .56, ve) * (1.25 + .60 * Math.sin(f * .045 + i * 1.7) + .10 * Math.sin(t * 2.2 + i * 2.1)))); W.g.visible = al > 0 && baja < 1; W.g.rotation.y = az * Math.PI / 180 * .9; const ra = az * Math.PI / 180 * .9; W.g.position.set(-Math.sin(ra) * 44, -9, -Math.cos(ra) * 44); W.g.scale.set(mezcla(1, .40, ve), mezcla(1, .8, ve), 1); up.uOjo.value.copy(camara.position); color.uCentro.value.set(.5, .5);
    } };
}
