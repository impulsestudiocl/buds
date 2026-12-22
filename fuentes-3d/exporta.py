"""Genera modelos/audifono.bin + .json (posiciones int16, normales int8, índices uint16) para la web."""
import numpy as np, json, os, sys
from math import cos, sin, pi, radians
from audifono import cuerpo, grad, pega, malla
from scipy.interpolate import splprep, splev
SAL = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'modelos'); os.makedirs(SAL, exist_ok=True)

def torno(perfil, eje, centro, n=72):
    """Gira un perfil (s a lo largo del eje, r radio) y calcula normales suaves."""
    s, r = perfil.T
    ds, dr = np.gradient(s), np.gradient(r); L = np.hypot(ds, dr) + 1e-9
    ns, nr = -dr / L, ds / L                       # normal del perfil
    eje = eje / np.linalg.norm(eje); u = np.cross(eje, [0, 0, 1]); u /= np.linalg.norm(u); v = np.cross(eje, u)
    a = np.linspace(0, 2 * pi, n + 1); d = np.cos(a)[:, None] * u + np.sin(a)[:, None] * v
    V = centro + s[:, None, None] * eje + r[:, None, None] * d
    N = ns[:, None, None] * eje + nr[:, None, None] * d
    m = len(s); F = []
    for i in range(m - 1):
        for j in range(n):
            p, q = i * (n + 1) + j, (i + 1) * (n + 1) + j
            F += [(p, q, p + 1), (p + 1, q, q + 1)]
    V, N, F = V.reshape(-1, 3), N.reshape(-1, 3), np.array(F)
    return orienta(V, N, F)

def orienta(V, N, F):
    a, b, c = V[F[:, 0]], V[F[:, 1]], V[F[:, 2]]
    w = np.einsum('ij,ij->i', np.cross(b - a, c - a), N[F[:, 0]] + N[F[:, 1]] + N[F[:, 2]])
    F = F.copy(); F[w < 0] = F[w < 0][:, ::-1]
    return V, N, F

def curva(p, n, s=0):
    t, _ = splprep(np.array(p).T, s=s, k=3); return np.array(splev(np.linspace(0, 1, n), t)).T

def hasta_superficie(o, d, t0=0.05, t1=1.6):
    a, b = t0, t1
    for _ in range(40):
        m = (a + b) / 2; p = o + d * m
        if cuerpo(*p) < 0: a = m
        else: b = m
    return o + d * a

def anillo(n=160, k=10, radio=.021):
    """Costura metálica: tubo fino que sigue el corte del cuerpo con un plano."""
    nn = np.array([-cos(radians(9)), -sin(radians(9)), 0]); c = np.array([-0.10, 0.02, 0]) + nn * .60
    c = c + np.array([sin(radians(9)), -cos(radians(9)), 0]) * .06
    u = np.array([-nn[1], nn[0], 0]); v = np.array([0, 0, 1.])
    V, N = [], []
    for i in range(n + 1):
        a = 2 * pi * i / n; d = u * cos(a) + v * sin(a); p = hasta_superficie(c, d)
        g = np.array(grad(*p)); g = g - nn * g.dot(nn); g /= np.linalg.norm(g)
        for j in range(k + 1):
            b = 2 * pi * j / k; q = g * cos(b) + nn * sin(b)
            V.append(p - g * radio * .35 + q * radio * np.array([1, 1, 1])); N.append(q)
    F = []
    for i in range(n):
        for j in range(k):
            p, q = i * (k + 1) + j, (i + 1) * (k + 1) + j; F += [(p, q, p + 1), (p + 1, q, q + 1)]
    return orienta(np.array(V), np.array(N), np.array(F))

def parche(desde, hacia, arriba, a, b, alto=.004, n=40, m=5):
    """Óvalo pegado a la superficie (micrófono, contactos)."""
    d = np.array(hacia, float); d /= np.linalg.norm(d); up = np.array(arriba, float); r = np.cross(up, d); r /= np.linalg.norm(r); up = np.cross(d, r)
    V, N = [], []
    for i in range(m + 1):
        for j in range(n + 1):
            t = 2 * pi * j / n; f = i / m
            o = np.array(desde, float) + r * a * f * cos(t) + up * b * f * sin(t)
            p = hasta_superficie(o, d, 0, 1.2); g = np.array(grad(*p)); V.append(p + g * alto); N.append(g)
    F = []
    for i in range(m):
        for j in range(n):
            p, q = i * (n + 1) + j, (i + 1) * (n + 1) + j; F += [(p, q, p + 1), (p + 1, q, q + 1)]
    return orienta(np.array(V), np.array(N), np.array(F))

EJE = np.array([-cos(radians(16)), -sin(radians(16)), 0]); CT = np.array([-1.115, -0.335, 0.0])
goma = curva([(-.40, .36), (-.47, .46), (-.485, .55), (-.42, .612), (-.25, .636), (.0, .640), (.20, .622), (.36, .575), (.475, .48), (.525, .36), (.515, .275), (.46, .225), (.36, .205), (.18, .200)], 46)
boca = curva([(.18, .205), (.20, .15), (.21, .08), (.212, .0001)], 6)
piezas = {'cuerpo': malla(.05), 'costura': anillo(), 'goma': torno(goma, EJE, CT, 72), 'boca': torno(boca, EJE, CT, 36),
          'micro': parche((.45, -.28, .11), (1, .12, 0), (0, 1, 0), .075, .20)}
c0 = parche((.72, -1.9, .13), (.035, -1, 0), (0, 0, 1), .05, .085)
piezas['contactos'] = c0
if __name__ == '__main__':
    todo = np.concatenate([p[0] for p in piezas.values()]); ES = float(np.abs(todo).max() * 1.001)
    blob, meta = bytearray(), {'escala': ES, 'piezas': {}}
    for k, (V, N, F) in piezas.items():
        q = np.zeros((len(V), 4), np.int16); q[:, :3] = np.round(V / ES * 32767)
        n = np.zeros((len(V), 4), np.int16); n[:, :3] = np.round(N / np.linalg.norm(N, axis=1, keepdims=True) * 32767)
        f = F.astype(np.uint16).reshape(-1)
        m = {}
        for nom, arr in (('p', q), ('n', n), ('i', f)):
            while len(blob) % 4: blob.append(0)
            m[nom] = [len(blob), int(arr.size)]; blob += arr.tobytes()
        meta['piezas'][k] = m; print(k, len(V), len(F))
    open(SAL + '/audifono.bin', 'wb').write(blob); json.dump(meta, open(SAL + '/audifono.json', 'w'), separators=(',', ':')); print(len(blob) // 1024, 'KB')
