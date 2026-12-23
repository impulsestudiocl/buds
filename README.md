# FreeBuds 7i, concepto en 3D

Recorrido 3D en tiempo real: cuatro escenas atadas al scroll y un botón que cambia audífonos y estuche entre negro y blanco.
Concepto de Impulse Studio. No representa a Huawei ni vende el producto.

## Verlo
Necesita un servidor local (los navegadores bloquean módulos con doble clic):

    python3 -m http.server 8000

y abrir http://localhost:8000. Para publicarlo se sube la carpeta tal cual (sin `fuentes-3d/`).

## Qué tocar
| Quiero cambiar | Archivo |
| --- | --- |
| Textos, datos, enlaces | `index.html` |
| Cuándo entra y sale cada texto | `data-v="entra,lista,empieza a irse,desaparece"` en `index.html` (cuadros 1 a 384; `data-vm` es la versión vertical) |
| Letras, tamaños, colores de la interfaz | `css/estilo.css` |
| Color de los audífonos | `PIEL` al inicio de `js/objetos.js` (cada pieza: [negro, blanco]) |
| Cámara y poses de una escena | `js/cueva.js`, `js/aire.js`, `js/estudio.js`, `js/sala.js` (listas `pista([cuadro, valor], ...)`) |
| Duración total del recorrido | `main{height:1480vh}` en `css/estilo.css` |

Para revisar un cuadro fijo: `index.html?f=253&t=1` (`f` = cuadro, `t` = 0 negro, 1 blanco).

## Cómo está hecho
- `js/linea.js`: línea de tiempo. Todo se anima en 384 cuadros.
- `js/app.js`: motor. Elige la escena, funde entre escenas y baja la resolución si el equipo no da.
- `js/post.js`: resplandor, barrido, destello y grano.
- `js/interfaz.js`: textos, guías, menú y botón de color.
- `fuentes-3d/`: scripts de Python y Blender que generan los modelos y la luz horneada. Después de exportar se corre `junta_modelos.py`, que deja cada modelo en un solo .json. `un_archivo.mjs` junta toda la página en un .html.

No hace falta tocar `fuentes-3d/` para cambiar textos, colores o animaciones.

Librería: three.js r180 (MIT). Letras: Hanken Grotesk y Anton (SIL OFL).

## Rendimiento
Al cargar, la página pasa una vez por cada escena y elige la resolución del 3D según el equipo; después la ajusta sola si se atrasa. Los textos no cambian. Para ver qué está pasando, agrega `#info` al final de la dirección: muestra cuadros por segundo, resolución y tarjeta gráfica.

## Créditos
El recorrido recrea, como ejercicio, un diseño ajeno visto en video. HUAWEI y FreeBuds son marcas de su dueño; los datos del producto son públicos y pueden cambiar.
