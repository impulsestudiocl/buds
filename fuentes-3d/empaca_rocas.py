"""Junta las 3 luces horneadas en un webp y reduce la malla."""
import numpy as np, cv2, json, sys
from PIL import Image
from scipy.ndimage import gaussian_filter
from rocas import filo, fbm
S = sys.argv[1]
for c, nom, n, tam in (('A', 'roca-a', 200, 2304), ('B', 'roca-b', 150, 1600)):
    L = np.load(f'{S}/{c}_luz.npz'); T = np.dstack([L[k] / np.percentile(L[k], 99.3) for k in 'RGB']); T = np.sqrt(np.clip(T, 0, 1))
    h = int(tam * T.shape[0] / T.shape[1]); T = cv2.resize(T, (tam, h), interpolation=cv2.INTER_AREA)
    q = tam; hh_ = h; Wc, Hc = np.load(f'{S}/{c}.npz')['d'][:2]; v, u = np.mgrid[0:h, 0:tam]; X = (u / (tam - 1) - .5) * Wc; Y = (.5 - v / (h - 1)) * Hc
    fuera = filo(c, X, Y, Wc, tam) + .05 * fbm(77, tam, h, Wc / .9, 1.9); T *= np.clip((.35 - fuera) / .08, 0, 1)[..., None]      # recorta la silueta
    Image.fromarray((T * 255).astype(np.uint8)).save(f'../img/{nom}.webp', quality=74, method=6)
    d = np.load(f'{S}/{c}.npz'); W, H, w, hh = d['d']; m = int(n * H / W); k = d['X'].shape[1] / n / 2
    P = [cv2.resize(gaussian_filter(d[q], k * .6), (n, m), interpolation=cv2.INTER_LINEAR) if q == 'Z' else cv2.resize(d[q], (n, m), interpolation=cv2.INTER_LINEAR) for q in 'XYZ']
    P = np.dstack(P); e = float(np.abs(P).max() / 32767); np.round(P / e).astype('<i2').tofile(f'../modelos/{nom}.bin'); json.dump({'n': n, 'm': m, 'e': e}, open(f'../modelos/{nom}.json', 'w'))
    if c == 'A': cv2.imwrite(f'{S}/luzA.jpg', cv2.resize((np.hstack([T[..., i] for i in range(3)]) * 255).astype(np.uint8), None, fx=.28, fy=.28, interpolation=cv2.INTER_AREA))
