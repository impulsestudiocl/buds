// Los nueve colores y cómo cambian. Producto y fondo leen los mismos uniformes, por eso cambian juntos.
import * as T from './three.module.min.js';

// claro: el fondo es claro y las letras van oscuras. cuerpo: carcasa. cuero: almohadillas. hondo, medio y luz: el fondo, de la parte más oscura a la más clara. brillo: [rugosidad, metal] de la carcasa.
export const TONOS = [
  { id: 'rojo', nombre: 'Rojo', cuerpo: '#D90A14', cuero: '#3E0408', hondo: '#4A0110', medio: '#E0202A', luz: '#FF9A5C', brillo: [.30, 0] },
  { id: 'naranja', nombre: 'Naranja', claro: 1, cuerpo: '#FF4B00', cuero: '#571400', hondo: '#7A1300', medio: '#FF6A13', luz: '#FFD37A', brillo: [.30, 0] },
  { id: 'amarillo', nombre: 'Amarillo', claro: 1, cuerpo: '#FFC400', cuero: '#6B3B00', hondo: '#B14A00', medio: '#FFAE00', luz: '#FFF3A3', brillo: [.30, 0] },
  { id: 'verde', nombre: 'Verde', cuerpo: '#06A34A', cuero: '#03301D', hondo: '#013127', medio: '#12A65A', luz: '#D3F56B', brillo: [.30, 0] },
  { id: 'azul', nombre: 'Azul', cuerpo: '#0B3DF0', cuero: '#050F42', hondo: '#030C52', medio: '#1F5BFF', luz: '#7FE3FF', brillo: [.30, 0] },
  { id: 'morado', nombre: 'Morado', cuerpo: '#6A17E0', cuero: '#1C0542', hondo: '#26045C', medio: '#8B3DFF', luz: '#FFA3E6', brillo: [.30, 0] },
  { id: 'blanco', nombre: 'Blanco', claro: 1, cuerpo: '#F1F0EC', cuero: '#B9B4AB', hondo: '#587795', medio: '#B3CBDF', luz: '#FFFFFF', brillo: [.34, 0] },
  { id: 'negro', nombre: 'Negro', cuerpo: '#0A0B0D', cuero: '#101114', hondo: '#0B0C10', medio: '#4A4E59', luz: '#E9EDF5', brillo: [.26, 0] },
  { id: 'multicolor', nombre: 'Multicolor', cuerpo: '#FF2E63', cuero: '#20104A', hondo: '#1B0B57', medio: '#7B4DFF', luz: '#FFF0CF', brillo: [.24, 0], multi: 1 },
];
export const ESPECTRO = ['#FF1F3D', '#FF7A00', '#FFD000', '#19C15A', '#12B5FF', '#4B3BFF', '#D128E8'];
const lin = h => new T.Color(h), CAPAS = ['cuerpo', 'cuero', 'hondo', 'medio', 'luz'], juego = t => CAPAS.map(c => lin(t[c]));

/** De = el color que se va, A = el que llega, uFrente = avance del cambio (0..1) */
export const color = {
  uDe: { value: juego(TONOS[0]) }, uA: { value: juego(TONOS[0]) }, uMulti: { value: new T.Vector2(0, 0) }, uBrilloDe: { value: new T.Vector2(.3, 0) }, uBrilloA: { value: new T.Vector2(.3, 0) },
  uFrente: { value: 1 }, uCentro: { value: new T.Vector2(.5, .5) }, uPantalla: { value: new T.Vector2(1, 1) }, uEspectro: { value: ESPECTRO.map(lin) },
};
let de = 0, a = 0;
const aplica = () => { color.uDe.value = juego(TONOS[de]); color.uA.value = juego(TONOS[a]); color.uMulti.value.set(TONOS[de].multi || 0, TONOS[a].multi || 0); color.uBrilloDe.value.set(...TONOS[de].brillo); color.uBrilloA.value.set(...TONOS[a].brillo); };
export const tono = () => a;
export function pon(i) { de = a = i; color.uFrente.value = 1; aplica(); }
/** Empieza el cambio de color. Si había otro a medio camino, parte desde el que más se veía */
export function cambia(i) { if (i === a) return; if (color.uFrente.value >= .5) de = a; a = i; color.uFrente.value = 0; aplica(); }
/** Avanza el cambio. Devuelve true mientras dura */
export function avanza(dt, dura = 1.05) { const f = color.uFrente; if (f.value >= 1) return false; f.value = dura ? Math.min(1, f.value + dt / dura) : 1; if (f.value >= 1) { de = a; aplica(); } return true; }

export const GLSL = `
uniform vec3 uDe[5], uA[5], uEspectro[7]; uniform vec2 uMulti, uBrilloDe, uBrilloA, uCentro, uPantalla; uniform float uFrente;
vec3 espectro(float t){ t = fract(t) * 7.; float i = floor(t), f = t - i; f = f * f * (3. - 2. * f); return mix(uEspectro[int(i)], uEspectro[int(mod(i + 1., 7.))], f); }
// 0 = todavía el color viejo, 1 = ya el nuevo: en el fondo, un círculo que crece desde el producto
float ola(){ vec2 p = (gl_FragCoord.xy / uPantalla - uCentro) * vec2(uPantalla.x / uPantalla.y, 1.); float r = uFrente * uFrente * (max(1., uPantalla.x / uPantalla.y) + .55); return uFrente >= 1. ? 1. : 1. - smoothstep(r - .10, r, length(p)); }
float cresta(){ if (uFrente >= 1. || uFrente <= 0.) return 0.; vec2 p = (gl_FragCoord.xy / uPantalla - uCentro) * vec2(uPantalla.x / uPantalla.y, 1.); float r = uFrente * uFrente * (max(1., uPantalla.x / uPantalla.y) + .55); return exp(-pow((length(p) - r + .05) * 16., 2.)) * (1. - uFrente); }
vec3 capa(int k, float m){ return mix(uDe[k], uA[k], m); }
float multi(float m){ return mix(uMulti.x, uMulti.y, m); }
`;
