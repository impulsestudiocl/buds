# Buds y headphones

Recorrido 3D de dos audífonos genéricos, sin marca, en nueve colores. Concepto de Impulse Studio: no vende nada ni representa a ninguna marca.

## Verlo
Necesita un servidor local (los navegadores bloquean módulos con doble clic):

    python3 -m http.server 8000

y abrir http://localhost:8000. Para publicarlo se sube la carpeta tal cual (sin `fuentes-3d/`).

## El recorrido
| Pasos | Escena | Archivo |
| --- | --- | --- |
| 1 a 214 | Portada: los dos frente a un muro de ondas. La cámara entra por la almohadilla | `js/portada.js` |
| 214 a 540 | Arena: el estuche cae en una placa y la arena dibuja figuras de Chladni. La tapa se cierra y sale una onda | `js/arena.js` |
| 540 a 846 | Mar: los headphones como arco gigante, con el sol adentro. El sol crece y llena la pantalla | `js/mar.js` |
| 846 a 1000 | Vitrina: los nueve colores en abanico, movidos por la rueda | `js/vitrina.js` |

## Qué tocar
| Quiero cambiar | Archivo |
| --- | --- |
| Textos | `index.html` |
| Número y mensaje del botón de WhatsApp | enlace `.pide` en `index.html` |
| Cuándo entra y sale un texto | `data-v="entra,lista,empieza a irse,desaparece"` en `index.html` (pasos 1 a 1000) |
| Colores del producto y del fondo | `TONOS` al inicio de `js/color.js` |
| La rueda de color | `js/rueda.js` |
| Cámara y movimientos | listas `pista([paso, valor], ...)` de cada escena |
| Tamaños, letras y posiciones | `css/estilo.css` |
| Largo del recorrido | `main{height:1250vh}` en `css/estilo.css` |
| Forma de los audífonos | `fuentes-3d/modelos.py` (Python con numpy, scipy, trimesh y embreex) |

Para revisar un paso quieto: `index.html?f=640&t=4` (`f` = paso, `t` = color, 0 a 8). Con `?sin3d` se ve la versión para equipos sin WebGL.

## Rendimiento
- Los modelos son huecos: solo existe la cara que se ve. Todo pesa cerca de 3 MB sin comprimir.
- No hay sombras en vivo: van calculadas dentro de cada modelo.
- Al cargar, la página prueba cada escena y elige la resolución según el equipo; después la ajusta sola si se atrasa.
- Agrega `#info` al final de la dirección para ver cuadros por segundo y resolución.

Librería: three.js r180 (MIT). Letras: Unbounded y Onest (SIL OFL).
