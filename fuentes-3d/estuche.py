"""Estuche: superficies barridas sobre una superelipse. y=0 es la línea donde cierran base y tapa. +Z = frente."""
import numpy as np, json, os
from math import pi
import mapbox_earcut as ec
from exporta import curva, orienta, SAL
A, B, NN = 2.90, 1.72, 2.5
def borde(n=132):
    t = np.linspace(0, 2 * pi, 20001); c, s = np.cos(t), np.sin(t)
    P = np.stack([np.sign(c) * abs(c) ** (2 / NN), np.sign(s) * abs(s) ** (2 / NN)], 1)
    L = np.r_[0, np.cumsum(np.hypot(*(np.diff(P * [A, B], axis=0)).T))]
    q = np.interp(np.linspace(0, L[-1], n + 1), L, t); c, s = np.cos(q), np.sin(q)
    return np.stack([np.sign(c) * abs(c) ** (2 / NN), np.sign(s) * abs(s) ** (2 / NN)], 1)
BO = borde()

def malla_param(P):
    """P[m,n,3] cerrada en n: normales numéricas suaves."""
    m, n = P.shape[:2]
    du = np.gradient(P, axis=0); Q = np.concatenate([P[:, -2:-1], P, P[:, 1:2]], 1); dv = (Q[:, 2:] - Q[:, :-2])
    N = np.cross(du, dv); l = np.linalg.norm(N, axis=2, keepdims=True); N = N / np.maximum(l, 1e-9)
    bad = l[..., 0] < 1e-7
    for i in range(m):
        if bad[i].any(): N[i][bad[i]] = N[max(0, i - 1)][bad[i]]
    F = []
    for i in range(m - 1):
        for j in range(n - 1):
            p, q = i * n + j, (i + 1) * n + j; F += [(p, q, p + 1), (p + 1, q, q + 1)]
    return P.reshape(-1, 3), N.reshape(-1, 3), np.array(F)

def barrido(perfil, fuera=True):
    s, y = perfil.T
    P = np.stack([(A - s)[:, None] * BO[None, :, 0], np.repeat(y[:, None], len(BO), 1), np.maximum(B - s, 0)[:, None] * BO[None, :, 1]], 2)
    V, N, F = malla_param(P)
    c = V.reshape(P.shape)[:, :1]  # signo: la mitad exterior del perfil apunta hacia afuera
    return V, N, F

def arco(cx, cy, r, a0, a1, n):
    t = np.radians(np.linspace(a0, a1, n)); return np.stack([cx - r * np.cos(t), cy + r * np.sin(t)], 1)  # s crece hacia adentro

def une(*L): return np.concatenate(L)
G = .13   # grosor
# base: labio interior -> canto -> costado -> fondo
lado = np.linspace(0, 1, 9)[1:-1]
aro = une([(G + .02, -.10), (G, -.06)], arco(.075, -.055, .055, 180, 90, 6), arco(.055, -.055, .055, 90, 0, 6), [(0, -.085), (.002, -.115), (.02, -.125)])
base = une([(.03, -.118), (.004, -.128)], np.stack([-.018 * np.sin(lado * pi), -.128 - lado * 1.68], 1), arco(.74, -1.805, .74, 0, -90, 16), [(1.0, -2.545), (B, -2.545)])
# tapa: labio interior -> canto -> costado -> cúpula; y el interior
tapa = une([(G, .09)], arco(.075, .055, .05, 180, 270, 6), arco(.055, .055, .05, 270, 360, 6),
           np.stack([-.012 * np.sin(np.linspace(0, 1, 5)[1:-1] * pi), .055 + np.linspace(0, 1, 5)[1:-1] * .40], 1), arco(.98, .46, .98, 0, 80, 18),
           curva([(.98 - .98 * np.cos(np.radians(84)), .46 + .98 * np.sin(np.radians(84))), (1.15, 1.455), (1.35, 1.468), (B, 1.472)], 6))
dentro = une([(G, .09), (G, .25), (G + .0, .42)], arco(.93, .47, .80, 2, 88, 16), [(1.2, 1.272), (B, 1.272)])

def fuera(M, centro):
    """Voltea caras y normales para que miren desde 'centro' (o hacia él si signo<0)."""
    V, N, F = M; return V, N, F

def dirige(M, f):
    V, N, F = M; d = f(V); s = np.sign(np.einsum('ij,ij->i', N, d)); s[s == 0] = 1; N = N * s[:, None]; return orienta(V, N, F)

def pozo(sx):
    """Lofting de anillos: labio elíptico -> cuenco -> hueco del vástago."""
    n = 72; t = np.linspace(0, 2 * pi, n + 1)
    #        y      cx    cz    ax    az
    K = np.array([(-.035, 1.25, .02, .93, 1.16), (-.045, 1.25, .02, .895, 1.125), (-.09, 1.25, .02, .86, 1.09), (-.30, 1.25, .02, .83, 1.05),
                  (-.60, 1.25, .05, .75, .94), (-.88, 1.25, .16, .60, .74), (-1.05, 1.25, .36, .47, .53), (-1.13, 1.25, .54, .37, .40), (-1.25, 1.25, .60, .33, .35), (-1.7, 1.25, .60, .32, .34), (-2.3, 1.25, .60, .31, .33)])
    from scipy.interpolate import PchipInterpolator
    u = np.r_[0, np.cumsum(np.hypot(np.hypot(np.diff(K[:, 0]), np.diff(K[:, 3])), np.diff(K[:, 4])))]
    q = np.concatenate([np.linspace(u[i], u[i + 1], 5 if i < 7 else 3)[:-1] for i in range(len(u) - 1)] + [[u[-1]]]); R = PchipInterpolator(u, K)(q)
    P = np.stack([sx * (R[:, 1, None] + R[:, 3, None] * np.cos(t)), np.repeat(R[:, :1], n + 1, 1), R[:, 2, None] + R[:, 4, None] * np.sin(t)], 2)
    c = np.stack([sx * R[:, 1], R[:, 0] + .8, R[:, 2]], 1).repeat(n + 1, 0)
    return dirige(malla_param(P), lambda V: c - V)

def placa():
    y = -.035; ext = np.stack([(A - G) * BO[:-1, 0], (B - G) * BO[:-1, 1]], 1)
    t = np.linspace(0, 2 * pi, 73)[:-1]; hs = [np.stack([s * (1.25 + .93 * np.cos(t)), .02 + 1.16 * np.sin(t)], 1) for s in (1, -1)]
    P = np.concatenate([ext] + hs); fin = np.cumsum([len(ext), 72, 72]).astype(np.uint32)
    F = ec.triangulate_float64(P, fin).reshape(-1, 3)
    V = np.stack([P[:, 0], np.full(len(P), y), P[:, 1]], 1); N = np.tile([0, 1., 0], (len(P), 1)); return orienta(V, N, F.astype(int))

def junta(*Ms):
    V, N, F, k = [], [], [], 0
    for v, n, f in Ms: V.append(v); N.append(n); F.append(f + k); k += len(v)
    return np.concatenate(V), np.concatenate(N), np.concatenate(F)
haciaafuera = lambda c: (lambda V: V - c)
def shell(perfil, cy):
    M = barrido(perfil); V = M[0]
    # referencia: centro del grosor en el labio, eje vertical en el resto
    return M
def orient_perfil(M, perfil, signo):
    """La normal correcta es la izquierda (o derecha) del recorrido del perfil."""
    V, N, F = M; m, n = len(perfil), len(BO); d = np.gradient(perfil, axis=0)      # (ds, dy)
    ny = -d[:, 0] * signo; nr = -d[:, 1] * signo                                   # radial hacia afuera = -s
    D = np.stack([nr[:, None] * BO[None, :, 0], np.repeat(ny[:, None], n, 1), nr[:, None] * BO[None, :, 1]], 2).reshape(-1, 3)
    s = np.sign(np.einsum('ij,ij->i', N, D)); s[s == 0] = 1; return orienta(V, N * s[:, None], F)
def disco(p, r, n=24):
    t = np.linspace(0, 2 * pi, n + 1)[:-1]; V = np.concatenate([[p], np.stack([p[0] + r * np.cos(t), p[1] + r * np.sin(t), np.full(n, p[2])], 1)])
    F = np.array([(0, i + 1, (i + 1) % n + 1) for i in range(n)]); return orienta(V, np.tile([0, 0, 1.], (n + 1, 1)), F)
piezas = {'aro': orient_perfil(barrido(aro), aro, 1), 'base': orient_perfil(barrido(base), base, 1), 'tapa': orient_perfil(barrido(tapa), tapa, -1), 'dentro': orient_perfil(barrido(dentro), dentro, 1),
          'placa': placa(), 'pozos': junta(pozo(1), pozo(-1)), 'luz': disco((0, -.62, B + .022), .045)}
if __name__ == '__main__':
    ES = 3.05; blob, meta = bytearray(), {'escala': ES, 'piezas': {}}
    for k, (V, N, F) in piezas.items():
        q = np.zeros((len(V), 4), np.int16); q[:, :3] = np.round(V / ES * 32767)
        n = np.zeros((len(V), 4), np.int16); n[:, :3] = np.round(N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9) * 32767)
        f = F.astype(np.uint16).reshape(-1); m = {}
        for nom, arr in (('p', q), ('n', n), ('i', f)):
            while len(blob) % 4: blob.append(0)
            m[nom] = [len(blob), int(arr.size)]; blob += arr.tobytes()
        meta['piezas'][k] = m; print(k, len(V), len(F), V.min(0).round(2), V.max(0).round(2), 'N medio', N.mean(0).round(2))
    open(SAL + '/estuche.bin', 'wb').write(blob); json.dump(meta, open(SAL + '/estuche.json', 'w'), separators=(',', ':')); print(len(blob) // 1024, 'KB')
