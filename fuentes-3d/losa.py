"""Losa desenfocada de la escena 2: sale de la misma roca horneada, estirada y barrida a lo largo de la pendiente.
Canales: R luz desde la izquierda, G desde la derecha, B canto encendido, A silueta."""
import numpy as np, cv2, sys
from PIL import Image
from scipy.ndimage import gaussian_filter, gaussian_filter1d
from rocas import fbm
w, h = 1792, 768
from scipy.ndimage import map_coordinates
def ruido(sem, sx, sy, giro=0.):                       # ruido suave alargado: sx a lo largo de la pendiente, sy a lo ancho
    r = np.random.default_rng(sem).standard_normal((h // 2 + 400, w // 2 + 400)).astype('f4'); r = gaussian_filter(r, (sy / 2, sx / 2), mode='wrap')
    c, s = np.cos(giro), np.sin(giro); M = np.array([[c * .5, s * .5, 200], [-s * .5, c * .5, 200]], 'f4'); r = cv2.warpAffine(r, M, (w, h), flags=cv2.INTER_CUBIC | cv2.WARP_INVERSE_MAP, borderMode=cv2.BORDER_WRAP); return r / r.std()
def tuerce(a, dx, dy): Y, X = np.mgrid[0:h, 0:w].astype('f4'); return cv2.remap(a, X + dx, Y + dy, cv2.INTER_CUBIC, borderMode=cv2.BORDER_REFLECT)
# relieve: lomos grandes, escamas alargadas y grano, todo levemente cruzado respecto del canto
dx, dy = ruido(1, 60, 34) * 14, ruido(2, 70, 26) * 7
H = 24 * ruido(3, 120, 40, .10) + 17 * (1 - np.abs(ruido(4, 50, 19, .16)) * 1.4) + 10 * (1 - np.abs(ruido(5, 25, 10, .22)) * 1.4) + 3.2 * (1 - np.abs(ruido(6, 11, 3.8, .12)) * 1.4) + 1.3 * ruido(7, 5, 2.2)
H = tuerce(H.astype('f4'), dx.astype('f4'), dy.astype('f4'))
gy, gx = np.gradient(H); hueco = np.clip((H - gaussian_filter(H, (16, 30))) / 13 + .62, .02, 1.15)         # los pliegues quedan oscuros
lomo = np.clip(ruido(8, 200, 48, .07) * .42 + .80, .06, 1.15)
def luz(lx, ly): n = np.sqrt(1 + (gx ** 2 + gy ** 2) * .55); return np.clip((.62 + gy * ly + gx * lx) / n, 0, 9) * hueco ** 1.15 * lomo
def barre(a, x=7.5, y=1.15): return gaussian_filter1d(gaussian_filter1d(a, x, axis=1), y, axis=0)
R, G = barre(luz(.34, .62)), barre(luz(-.34, .62)); R /= np.percentile(R, 99.2); G /= np.percentile(G, 99.2)
bo = 92 + 9 * fbm(5, w, 8, 6, 2.0)[0] + 4 * fbm(6, w, 8, 26, 1.4)[0]; Y = np.arange(h)[:, None]
al = np.clip((Y - bo[None]) / 7 + .5, 0, 1); al = gaussian_filter(al, 2.5)
canto = np.clip(1 - (Y - bo[None]) / 60, 0, 1) * al        # la luz de atrás lame el canto
im = np.dstack([np.sqrt(np.clip(R, 0, 1)), np.sqrt(np.clip(G, 0, 1)), canto ** 2, al])
Image.fromarray((im * 255).astype(np.uint8), 'RGBA').save('../img/losa.webp', quality=70, method=6)
