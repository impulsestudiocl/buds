"""Relieves de roca: esculpe con ruido, exporta malla liviana y hornea la luz con Cycles.
Marco de cada relieve: x = lateral, y = vertical, z = hacia la cámara (cm)."""
import numpy as np, sys, os, json
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter, map_coordinates

def fbm(sem, w, h, base, beta, asp=1.0, ang=0.0, corte=None):
    """Ruido espectral: 'base' ciclos a lo ancho, caída beta, estirado en un ángulo."""
    r = np.random.default_rng(sem); g = r.standard_normal((h, w))
    fy = np.fft.fftfreq(h)[:, None] * w; fx = np.fft.rfftfreq(w)[None] * w
    c, s = np.cos(ang), np.sin(ang); a = (fx * c + fy * s) * asp; b = (-fx * s + fy * c); f = np.hypot(a, b)
    A = 1 / (1 + (f / base) ** 2) ** (beta / 2) * (f > .4)
    if corte: A = A * np.exp(-(f / corte) ** 2)
    o = np.fft.irfft2(np.fft.rfft2(g) * A, (h, w)); return (o - o.mean()) / o.std()

def celdas(sem, w, h, n, wx=0, wy=0, asp=1.0, ang=0.0):
    r = np.random.default_rng(sem); P = r.random((n, 2)) * [w * 1.2, h * 1.2] - [w * .1, h * .1]
    c, s = np.cos(ang), np.sin(ang); rot = lambda p: np.stack([(p[:, 0] * c + p[:, 1] * s) / asp, -p[:, 0] * s + p[:, 1] * c], 1)
    Y, X = np.mgrid[0:h, 0:w]; Q = np.stack([(X + wx).ravel(), (Y + wy).ravel()], 1)
    d, i = cKDTree(rot(P)).query(rot(Q), k=2, workers=-1); tono = r.random(n)
    return (d[:, 1] - d[:, 0]).reshape(h, w), tono[i[:, 0]].reshape(h, w), d[:, 0].reshape(h, w)

def altura(sem, w, h, cm, ang=.62, veta=1.55):
    """Altura en cm. Bloques facetados + vetas diagonales + grano."""
    px = w / cm; esc = lambda c: w / (c * px)          # c = tamaño en cm -> ciclos a lo ancho
    wx, wy = fbm(sem + 1, w, h, esc(6), 2.8) * px * .55, fbm(sem + 2, w, h, esc(6), 2.8) * px * .55
    gr = fbm(sem + 3, w, h, esc(9), 3.0, 1.4, ang) * 1.15
    e1, t1, d1 = celdas(sem + 4, w, h, int(cm * cm * h / w / 5), wx, wy, veta, ang)
    e2, t2, d2 = celdas(sem + 5, w, h, int(cm * cm * h / w / .7), wx * .6, wy * .6, veta, ang)
    sua = lambda e, k: np.minimum(e / (k * px), 1)
    f1 = (t1 - .5) * 1.25 + sua(e1, .6) * .55
    f2 = (t2 - .5) * .50 + sua(e2, .25) * .26
    n = fbm(sem + 6, w, h, esc(3), 2.1, 1.7, ang); rid = 1 - np.abs(fbm(sem + 7, w, h, esc(2.2), 2.3, 2.0, ang)); rid2 = 1 - np.abs(fbm(sem + 8, w, h, esc(.7), 2.2, 1.6, ang))
    z = gr + gaussian_filter(f1, .05 * px) + gaussian_filter(f2, .025 * px) + n * .30 + rid * .22 + rid2 * .11
    z += fbm(sem + 9, w, h, esc(.22), 1.3) * .024
    # picaduras
    p = fbm(sem + 10, w, h, esc(.5), 2.6); z -= np.clip(p - .7, 0, 2) * .24
    return z

def filo(cual, X, Y, W, w):
    """Distancia al borde de silueta (positiva = fuera de la roca)."""
    if cual == 'A': bx, by = [-14, -11, -9, -5.2, -2.8, .7, 2.7, 4.3, 5.2, 8, 14], [1, 2.2, 3.6, 4.1, 4.7, 4.7, 3.6, 2.5, 1.5, -1, -5]
    else: bx, by = [-10, -8, -6.5, -3.3, .3, 4, 10], [2.0, 3.2, 3.8, 3.7, 2.2, .8, -2]
    r = np.random.default_rng(5); ond = sum(a * np.sin(X * k + r.random() * 6) for a, k in ((.35, 1.3), (.22, 2.7), (.12, 5.3)))
    return gaussian_filter(Y - np.interp(X, bx, by) - ond, w / W * .25)

def relieve(cual):
    if cual == 'A':       # izquierda: 27 x 24 cm
        W, H, w, h = 27., 24., 3072, 2730; Z = altura(11, w, h, W)
    else:                 # derecha: 20 x 18 cm
        W, H, w, h = 20., 18., 2048, 1843; Z = altura(57, w, h, W, ang=.70, veta=2.1)
    v, u = np.mgrid[0:h, 0:w]; u = u / (w - 1); v = 1 - v / (h - 1)          # v=1 arriba
    X = (u - .5) * W; Y = (v - .5) * H
    cae = .24 if cual == 'A' else .30; borde = filo(cual, X, Y, W, w)   # pasado el borde se dobla hacia atrás
    base = -np.clip(borde, 0, 99) ** 1.15 * 2.4 - cae * (Y + 2)
    if cual == 'A': base -= np.clip(X - 7, 0, 99) ** 1.5 * .5
    else: base -= np.clip(-X - 7.2, 0, 99) ** 1.4 * .9
    return X, Y, Z + base, Z, (W, H, w, h)

if __name__ == '__main__':
    import cv2; S = sys.argv[1]
    for c in 'AB':
        X, Y, Zt, Z, d = relieve(c); np.savez(f'{S}/{c}.npz', X=X.astype('f4'), Y=Y.astype('f4'), Z=Zt.astype('f4'), d=np.array(d))
        gy, gx = np.gradient(Zt, d[1] / d[3], d[0] / d[2]); N = np.dstack([-gx, gy, np.ones_like(gx)]); N /= np.linalg.norm(N, axis=2, keepdims=True)
        L = np.array([-.75, .6, .35]); L /= np.linalg.norm(L); s = np.clip(N @ L, 0, 1); cv2.imwrite(f'{S}/prev{c}.jpg', cv2.resize((s ** .8 * 255).astype(np.uint8), None, fx=.4, fy=.4, interpolation=cv2.INTER_AREA))
