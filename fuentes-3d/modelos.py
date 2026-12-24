"""Buds, estuche y cascos genéricos, hechos con superficies paramétricas y huecos por dentro. Unidades: centímetros.
Uso: python modelos.py            -> ../modelos/buds.json, cascos.json y cascos-lejos.json
Cada vértice lleva su sombra de contacto (cuánto cielo ve), calculada con rayos."""
import numpy as np, json, os, base64, sys
from math import pi
SAL = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'modelos')
s_ = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
uni = lambda v: v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-12)

def sup(f, nu, nv, cierra=True, u=(0, 1), v=(0, 1), e=2e-4):
    """Superficie f(u, v) -> puntos. Las normales salen de la derivada; la orientación se corrige después."""
    U, V = np.meshgrid(np.linspace(*u, nu + 1), np.linspace(*v, nv + 1), indexing='ij'); U, V = U.ravel(), V.ravel()
    P = f(U, V); lim = lambda V: np.clip(V, v[0], v[1])
    du = f(U + e, V) - f(U - e, V); a, b = lim(V + e), lim(V - e); dv = f(U, a) - f(U, b); N = np.cross(du, dv); L = np.linalg.norm(N, axis=1)
    malo = L < 1e-12
    if malo.any(): a, b = lim(V + 12 * e), lim(V - 12 * e); V2 = (a + b) / 2; N2 = np.cross(f(U + e, V2) - f(U - e, V2), f(U, a) - f(U, b)); N[malo] = N2[malo]
    i, j = np.meshgrid(np.arange(nu), np.arange(nv), indexing='ij'); p = (i * (nv + 1) + j).ravel(); q = p + nv + 1
    return P, uni(N), np.concatenate([np.c_[p, q, p + 1], np.c_[p + 1, q, q + 1]])

def cara(M, hacia):
    """Deja caras y normales mirando hacia donde dice hacia(P) (vector por vértice)."""
    P, N, F = M; H = hacia(P) if callable(hacia) else np.broadcast_to(hacia, P.shape)
    if (N * H).sum() < 0: N = -N
    a, b, c = P[F[:, 0]], P[F[:, 1]], P[F[:, 2]]; w = np.einsum('ij,ij->i', np.cross(b - a, c - a), N[F[:, 0]] + N[F[:, 1]] + N[F[:, 2]]); F = F.copy(); F[w < 0] = F[w < 0][:, ::-1]
    A = np.linalg.norm(np.cross(b - a, c - a), axis=1); return P, N, F[A > 1e-9]

def junta(*Ms):
    P, N, F, k = [], [], [], 0
    for p, n, f in Ms: P.append(p); N.append(n); F.append(f + k); k += len(p)
    return np.concatenate(P), np.concatenate(N), np.concatenate(F)

def mueve(M, R=np.eye(3), t=(0, 0, 0)): P, N, F = M; R = np.asarray(R, float); return P @ R.T + np.asarray(t, float), N @ R.T, F
def rx(a): c, s = np.cos(a), np.sin(a); return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])
def ry(a): c, s = np.cos(a), np.sin(a); return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])
def rz(a): c, s = np.cos(a), np.sin(a); return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])

def perfil(P, r=.12, n=9):
    """Quiebra redondeada: une los puntos (r, x) con esquinas suaves. Devuelve una función v(0..1) -> (r, x)"""
    P = np.array(P, float); Q = [P[0]]
    for i in range(1, len(P) - 1):
        a, b, c = P[i - 1], P[i], P[i + 1]; la, lc = np.linalg.norm(a - b), np.linalg.norm(c - b); k = min(r, la * .48, lc * .48); p, q = b + (a - b) / la * k, b + (c - b) / lc * k
        for t in np.linspace(0, 1, n): Q.append((1 - t) ** 2 * p + 2 * t * (1 - t) * b + t * t * q)
    Q.append(P[-1]); Q = np.array(Q); d = np.linalg.norm(np.diff(Q, axis=0), axis=1); Q = Q[np.r_[True, d > 1e-7]]; L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(Q, axis=0), axis=1))]; L /= L[-1]
    from scipy.interpolate import PchipInterpolator
    h = PchipInterpolator(L, Q); return lambda v: h(np.clip(v, 0, 1))

def ovalo(u, a, b, n=2.0):
    """Superelipse. u en vueltas"""
    t = u * 2 * pi; c, s = np.cos(t), np.sin(t); r = (np.abs(c) ** n + np.abs(s) ** n) ** (-1 / n); return a * c * r, b * s * r

def disco(p, a, b, n=2.0, nu=96, nv=26):
    """Cuerpo de revolución ovalado alrededor de x: p(v) -> (radio 0..1, x)"""
    def f(u, v): q = p(v); y, z = ovalo(u, a, b, n); return np.c_[q[:, 1], y * q[:, 0], z * q[:, 0]]
    return sup(f, nu, nv)

def tubo(c, sec, nu, nv, u=(0, 1), arriba=None):
    """Barre la sección sec(v) -> (ancho, alto) por la curva c(u). arriba(u) fija el lado 'alto'"""
    def f(U, V):
        e = 1e-4; p = c(U); t = uni(c(U + e) - c(U - e)); n = arriba(U) if callable(arriba) else np.broadcast_to(np.asarray(arriba, float), p.shape); n = uni(n - t * (n * t).sum(1, keepdims=True)); b = np.cross(t, n); s = sec(U, V)
        return p + b * s[:, :1] + n * s[:, 1:]
    return sup(f, nu, nv, u=u)
def rect(w, h, r): # sección rectangular redondeada, w y h son medias medidas (pueden depender de u)
    def g(U, V):
        W, H = (w(U) if callable(w) else w), (h(U) if callable(h) else h); t = V * 2 * pi; n = 5; c, s = np.cos(t), np.sin(t); q = (np.abs(c) ** n + np.abs(s) ** n) ** (-1 / n); return np.c_[W * c * q, H * s * q]
    return g

# ---------------------------------------------------------------- cascos
AR, ALT, PIE = 7.75, 13.9, 4.9            # medio ancho y alto del arco
def arco(u):                    # u -1..1, de la oreja izquierda a la derecha
    t = np.asarray(u) * pi / 2; n = 2.35; c, s = np.cos(t), np.sin(t); r = (np.abs(c) ** n + np.abs(s) ** n) ** (-1 / n); return np.c_[AR * s * r, PIE + (ALT - PIE) * c * r, np.zeros_like(t)]
def normal_arco(u): e = 1e-4; t = arco(u + e) - arco(u - e); return uni(np.c_[-t[:, 1], t[:, 0], t[:, 2]])

def cascos(d=1.0):
    k = lambda n: max(8, int(round(n * d))); R = {}
    par = lambda n: k(n) // 2 * 2
    # copa derecha; el eje x apunta hacia afuera y la oreja queda en x<0
    A, B, N = 3.95, 3.35, 2.18
    concha = perfil([(.86, -.10), (.995, .06), (1.0, .9), (.955, 1.55), (.80, 1.98), (.735, 2.02), (.725, 1.86)], .34, k(9))
    R['copa'] = cara(disco(concha, A, B, N, par(112), k(46)), lambda P: np.c_[P[:, 0] - .6, P[:, 1], P[:, 2]])
    plato = perfil([(.728, 1.84), (.70, 1.93), (.62, 1.965), (.25, 2.07), (0, 2.09)], .10, k(6)); R['plato'] = cara(disco(plato, A, B, N, par(96), k(22)), (1, 0, 0))
    def anillo(U, V): y, z = ovalo(U, A * .728, B * .728, N); g = V * 2 * pi; m = 1 + .062 * np.cos(g) / 3; return np.c_[1.965 + .075 * np.sin(g), y * m, z * m]
    R['aro'] = cara(sup(anillo, par(96), k(8)), lambda P: np.c_[P[:, 0] - 1.93, np.zeros(len(P)), np.zeros(len(P))])
    # almohadilla: toro ovalado de cuero, con costura y arrugas hacia adentro
    def cojin(U, V):
        g = V * 2 * pi; y, z = ovalo(U, 1, 1, 2.05); ra, rb = 2.72, 2.12; c, s = np.cos(g), np.sin(g); n = 2.5; q = (np.abs(c) ** n + np.abs(s) ** n) ** (-1 / n); w, h = 1.10 * c * q, .86 * s * q; den = np.exp(-((V - .5) / .13) ** 2)
        fr = (np.sin(U * 2 * pi * 23 + 1.3 * np.sin(U * 2 * pi * 5)) * .5 + np.sin(U * 2 * pi * 41 + 2) * .3) * .035 * den; cos_ = -.055 * np.exp(-((((V - .135) + .5) % 1 - .5) / .011) ** 2); w, h = w * (1 + fr + cos_), h * (1 + fr + cos_)
        return np.c_[-.92 - h, y * (ra + w), z * (rb + w)]
    R['cojin'] = cara(sup(cojin, 160 if d > .6 else par(140), 34 if d > .6 else k(40)), lambda P: np.c_[P[:, 0] + .92, P[:, 1] * (1 - 2.72 / np.hypot(P[:, 1], P[:, 2] * 1.25)), P[:, 2] * (1 - 2.72 / np.hypot(P[:, 1], P[:, 2] * 1.25))])
    tela = perfil([(1, -.62), (.9, -.70), (.5, -.80), (0, -.84)], .1, 4); R['tela'] = cara(disco(tela, 2.05, 1.5, 2.05, par(56), k(8)), (-1, 0, 0))
    # horquilla: medio aro que abraza la copa, con pernos adelante y atrás
    def hor(u): t = (np.asarray(u) * 1.0) * pi; y, z = np.sin(t), -np.cos(t); m = np.abs(np.sin(t)); return np.c_[.72 + .25 * m, .05 + y * (A + .62) , z * (B + .30)]
    R['horquilla'] = cara(tubo(hor, rect(lambda u: .30 + .22 * np.sin(np.clip(u, 0, 1) * pi) ** 3, .135, 0), par(72), k(14), (0, 1), lambda u: np.c_[np.zeros_like(u), np.sin(u * pi), -np.cos(u * pi)]), lambda P: P - np.c_[.72 + .25 * np.clip(P[:, 1] / 4.6, 0, 1), P[:, 1] * 0 + .05 + (A + .62) * np.clip((P[:, 1] - .05) / np.hypot(P[:, 1] - .05, P[:, 2] * (A + .62) / (B + .3) + 1e-9), 0, 1), (B + .30) * P[:, 2] / np.hypot((P[:, 1] - .05) * (B + .3) / (A + .62), P[:, 2] + 1e-9)])
    p = perfil([(1, 0), (1, .20), (.80, .26), (0, .27)], .08, 5); pernos = []
    for s in (1, -1): M = disco(p, .40, .40, 2, par(32), 14); M = mueve(M, ry(-s * pi / 2), (.72, .05, s * (B + .40))); pernos.append(cara(M, (0, 0, s)))
    for s in (1, -1): # tapas de la horquilla donde termina
        M = disco(perfil([(1, 0), (.8, .08), (0, .10)], .05, 4), .31, .16, 4, par(24), 8); pernos.append(cara(mueve(M, np.array([[0, 0, 1.], [-1, 0, 0], [0, 1, 0]]) , (.72, .0, s * (B + .30))), (0, -1, 0)))
    R['perno'] = junta(*pernos)
    # brazo metálico que se desliza dentro de la diadema (queda en el grupo de la copa)
    bz = lambda u: np.c_[.90 - .16 * u ** 2, 4.55 + 2.4 * u, 0 * u]
    R['brazo'] = cara(tubo(bz, rect(.40, .085, 0), k(14), k(14), (0, 1), (1, 0, 0)), lambda P: np.c_[P[:, 0] - (.90 - .16 * ((P[:, 1] - 4.55) / 2.4) ** 2), P[:, 1] * 0, P[:, 2]])
    q = perfil([(1, -.30), (1, .02), (.86, .16), (0, .18)], .1, 5); M = disco(q, .72, .30, 3.4, par(36), 14); R['cuello'] = cara(mueve(M, np.array([[0, 0, 1.], [1, 0, 0], [0, 1, 0]]), (.88, 4.66, 0)), lambda P: np.c_[P[:, 0] - .88, P[:, 1] - 4.5, P[:, 2]])
    bot = []
    for y, z in ((-2.55, 1.35), (-2.95, .55)): M = disco(perfil([(1, 0), (1, .05), (.8, .09), (0, .10)], .04, 4), .16, .34, 3, par(28), 9); bot.append((M, y, z))
    bot = [cara(mueve(M, rz(-1.02) @ rx(0), (1.02, y * 1.06 - .62 + .0 * z, z)), (0, -1, 0)) for M, y, z in bot]; R['boton'] = junta(*bot)
    # diadema (centrada, no se mueve)
    ancho = lambda u: 1.55 - .55 * np.abs(np.clip(u, -1, 1)) ** 2.2; gr = lambda u: .27 + .07 * np.abs(np.clip(u, -1, 1)) ** 3
    R['diadema'] = cara(tubo(arco, rect(ancho, gr, 0), par(120), k(22), (-1, 1), normal_arco), lambda P: P - arco(np.arctan2(P[:, 0] / AR, (P[:, 1] - PIE) / (ALT - PIE)) / (pi / 2)))
    pun = []
    for s in (1, -1): M = disco(perfil([(1, 0), (.86, .10), (0, .13)], .07, 4), 1.0, .34, 5, par(40), 9); c = arco(np.array([s * 1.0]))[0]; pun.append(cara(mueve(M, np.array([[0, 0, 1.], [-1, 0, 0], [0, 1, 0]]), c), (0, -1, 0)))
    R['punta'] = junta(*pun)
    def sec(U, V): # cojín de la diadema con canales
        g = V * 2 * pi; n = 3.0; c, s = np.cos(g), np.sin(g); q = (np.abs(c) ** n + np.abs(s) ** n) ** (-1 / n); f = np.clip(1 - np.abs(U / .70) ** 7, .02, 1) ** .5; w = (np.asarray(ancho(U)) - .10) * (.45 + .55 * f); ca = np.exp(-((((U * 13.0 / 1.4 * 1.0) + .5) % 1 - .5) / .055) ** 2); h = (.46 - .17 * ca) * f; return np.c_[w * c * q, -.42 + h * s * q]
    R['acolchado'] = cara(tubo(arco, sec, par(200), k(18), (-.70, .70), normal_arco), lambda P: P - (arco(np.arctan2(P[:, 0] / (AR - .45), (P[:, 1] - PIE) / (ALT - PIE - .45)) / (pi / 2)) - .42 * normal_arco(np.arctan2(P[:, 0] / (AR - .45), (P[:, 1] - PIE) / (ALT - PIE - .45)) / (pi / 2))))
    return R
LADO = {'copa', 'plato', 'aro', 'cojin', 'tela', 'horquilla', 'perno', 'brazo', 'cuello', 'boton'}   # se repiten en espejo a cada lado
OREJA = (AR - .92, 0, 0)

# ---------------------------------------------------------------- buds
def bud():
    R = {}; A, B = .98, .90 # eje x hacia afuera
    # cuerpo: guijarro que se afina y se dobla hacia el canal del oído
    def eje(v): return np.c_[.52 - 1.62 * v, -.20 * s_(.35, 1, v), .30 * s_(.35, 1.0, v)]
    rad = perfil([(0.0, 0), (.80, 0), (.99, .11), (1.0, .34), (.58, .72), (.385, .82), (.375, 1.0)], .30, 14)
    def f(U, V): q = rad(V); y, z = ovalo(U, A, B, 2.12); c = eje(q[:, 1]); k = 1 - .30 * s_(.45, .8, q[:, 1]); a = -.50 * s_(.40, .95, q[:, 1]); x = c[:, 0] + z * q[:, 0] * np.sin(a) * .8; return np.c_[x, c[:, 1] + y * q[:, 0], c[:, 2] + z * q[:, 0] * (1 - .12 * s_(.45, .8, q[:, 1]))]
    R['cuerpo'] = cara(sup(f, 72, 36), lambda P: P - np.array([-.05, -.03, .05]))
    R['plato'] = cara(disco(perfil([(1, .515), (.97, .555), (.55, .60), (0, .615)], .05, 6), A * .70, B * .70, 2.05, 72, 18), (1, 0, 0))
    def an(U, V): y, z = ovalo(U, A * .72, B * .72, 2.05); g = V * 2 * pi; m = 1 + .034 * np.cos(g) / .7; return np.c_[.527 + .032 * np.sin(g), y * m, z * m]
    R['aro'] = cara(sup(an, 88, 10), lambda P: np.c_[P[:, 0] - .515, P[:, 1] * 0, P[:, 2] * 0])
    # almohadilla de silicona: hongo hueco
    go = perfil([(.20, -.10), (.44, -.02), (.61, .06), (.655, .20), (.60, .44), (.44, .64), (.27, .70), (.20, .64), (.19, .40)], .13, 7); M = disco(go, 1.0, .90, 2, 56, 30)
    G = ry(.40) @ rz(.14); base = np.array([-1.02, -.185, .285]); vuelta = np.diag([-1., 1, 1])
    R['goma'] = cara(mueve(M, G @ vuelta, base), lambda P: P - (base + G @ np.array([-.30, 0, 0])))
    R['boca'] = cara(mueve(disco(perfil([(1, .42), (.6, .43), (0, .44)], .02, 3), .20, .18, 2, 32, 4), G @ vuelta, base), G @ np.array([-1., 0, 0]))
    mic = disco(perfil([(1, 0), (.8, .012), (0, .012)], .01, 3), .13, .035, 2.6, 28, 4); R['micro'] = cara(mueve(mic, rz(1.02), (.30, .805, 0)), (0, 1, 0))
    con = [cara(mueve(disco(perfil([(1, 0), (.8, .02), (0, .024)], .01, 3), .075, .075, 2, 20, 5), rz(-2.02), (-.16, -.80 + .0, z)), (0, -1, 0)) for z in (-.14, .14)]; R['contacto'] = junta(*con)
    return R

# ---------------------------------------------------------------- estuche: x ancho, y alto, z frente
EA, EB, EN = 3.25, 2.15, 3.1; CORTE = .42
def manto(P, nu=104, nv=28, a=EA, b=EB, n=EN, r=.1):
    q = perfil(P, r, 9)
    def f(U, V): p = q(V); x, z = ovalo(U, 1, 1, n); return np.c_[x * (a - p[:, 0] - (a - b) * s_(.35, 1, p[:, 0] / b)), p[:, 1], z * (b - p[:, 0])]  # p = (cuánto entra, altura)
    return sup(f, nu, nv)
def estuche():
    R = {}; cen = lambda P: P
    R['base'] = cara(manto([(.045, CORTE - .02), (.0, CORTE - .06), (-.0, 0), (.10, -.75), (.42, -1.22), (1.0, -1.42), (EB, -1.45)], r=.30), lambda P: P - np.array([0, .3, 0]) * 1)
    R['tapa'] = cara(manto([(.045, CORTE + .02), (.0, CORTE + .06), (.02, .75), (.22, 1.18), (.70, 1.42), (1.25, 1.49), (EB, 1.51)], r=.30), lambda P: P - np.array([0, 0, 0]))
    R['borde'] = cara(manto([(.045, CORTE - .02), (.12, CORTE - .015), (.22, CORTE - .02), (.24, CORTE - .10), (.26, CORTE - .16)], 104, 10, r=.03), lambda P: np.c_[-P[:, 0] * .2, np.ones(len(P)), -P[:, 2] * .2])
    R['bordetapa'] = cara(manto([(.045, CORTE + .02), (.12, CORTE + .015), (.24, CORTE + .03), (.30, .80), (.55, 1.12), (1.2, 1.28), (EB, 1.30)], 80, 18, r=.16), lambda P: np.array([0, .55, 0]) - P)
    # bandeja con dos nidos ovalados
    CX = 1.42
    def ban(U, V):
        x, z = ovalo(U, 1, 1, EN); m = .255; X, Z = x * (EA - m) * V, z * (EB - m) * V; y = np.full_like(X, CORTE - .16)
        for s in (1, -1): d = np.sqrt(((X - s * CX) / 1.13) ** 2 + ((Z - .02) / 1.10) ** 2); y = y - 1.02 * np.sqrt(np.clip(1 - np.clip(d, 0, 1) ** 2.6, 0, 1)) * (1 - s_(.93, 1.0, d) * .0)
        return np.c_[X, y, Z]
    # la malla se hace en cuadrícula fina y se recorta sola porque el borde sigue el contorno
    R['bandeja'] = cara(sup(ban, 104, 44), (0, 1, 0))
    R['bisagra'] = cara(tubo(lambda u: np.c_[-1.25 + 2.5 * u, 0 * u + CORTE, 0 * u - EB - .005], lambda U, V: np.c_[.13 * np.cos(V * 2 * pi), .13 * np.sin(V * 2 * pi)], 4, 18, (0, 1), (0, 1, 0)), lambda P: np.c_[P[:, 0] * 0, P[:, 1] - CORTE, P[:, 2] + EB])
    R['luz'] = cara(mueve(disco(perfil([(1, 0), (.7, .012), (0, .014)], .01, 3), .042, .20, 3, 28, 5), ry(-pi / 2) , (0, -.22, EB + .001)), (0, 0, 1))
    return R

# ---------------------------------------------------------------- sombra de contacto y salida
def sombra(piezas, todo, rayos=128, largo=9.0, seed=3):
    """1 = ve todo el cielo, 0 = tapado. Los rayos lejanos pesan menos."""
    import trimesh; from trimesh.ray.ray_pyembree import RayMeshIntersector
    P, N, F = todo; m = trimesh.Trimesh(P, F, process=False); I = RayMeshIntersector(m); g = np.random.default_rng(seed); i = np.arange(rayos) + .5; r = np.sqrt(i / rayos); a = i * pi * (3 - 5 ** .5); S = np.c_[r * np.cos(a), r * np.sin(a), np.sqrt(1 - r * r)]
    out = {}
    for k, (p, n, f) in piezas.items():
        t = np.where(np.abs(n[:, :1]) < .7, [[1., 0, 0]], [[0, 1., 0]]); u = uni(np.cross(n, t)); w = np.cross(n, u); D = S[None, :, 0, None] * u[:, None] + S[None, :, 1, None] * w[:, None] + S[None, :, 2, None] * n[:, None]; O = np.repeat(p + n * .012, rayos, 0); D = D.reshape(-1, 3); T = np.full(len(O), 1e9)
        L, ir, _ = I.intersects_location(O, D, multiple_hits=False); T[ir] = np.linalg.norm(L - O[ir], axis=1); tapa = (np.exp(-T / largo * 2.2)).reshape(-1, rayos).mean(1); out[k] = 1 - tapa
    return out
def empaca(nombre, piezas, ao, y0=None, y1=None, extra={}):
    esc = max(np.abs(p).max() for p, _, _ in piezas.values()); b = bytearray(); J = {}; tris = 0
    for k, (p, n, f) in piezas.items():
        # quita vértices sin uso
        us = np.unique(f); re = np.zeros(len(p), int); re[us] = np.arange(len(us)); p, n, f, o = p[us], n[us], re[f], ao[k][us]; assert len(p) < 65536, (k, len(p)); tris += len(f)
        A = np.c_[np.round(p / esc * 32767), np.round(np.clip(o, 0, 1) * 32767)].astype(np.int16).tobytes(); B = np.c_[np.round(n * 127), 0 * o].astype(np.int8).tobytes(); C = f.astype(np.uint16).ravel()
        J[k] = {'v': len(p), 'i': int(len(C)), 'd': len(b)}; b += A + B + C.tobytes(); b += b'\0' * (-len(b) % 4)
    json.dump({'escala': esc, 'piezas': J, **extra, 'datos': base64.b64encode(bytes(b)).decode()}, open(os.path.join(SAL, nombre + '.json'), 'w')); print(nombre, tris, 'triángulos', os.path.getsize(os.path.join(SAL, nombre + '.json')) // 1024, 'KB')

def arma_cascos(R):
    esp = np.diag([-1., 1, 1]); T = []
    for k, M in R.items():
        if k in LADO: D = mueve(M, np.eye(3), OREJA); T += [D, (D[0] @ esp, D[1] @ esp, D[2][:, ::-1])]
        else: T.append(M)
    return junta(*T), {k: mueve(M, np.eye(3), OREJA) if k in LADO else M for k, M in R.items()}
if __name__ == '__main__':
    os.makedirs(SAL, exist_ok=True); ray = int(sys.argv[1]) if len(sys.argv) > 1 else 128
    for nom, d in (('cascos', .74), ('cascos-lejos', .42)): R = cascos(d); todo, pos = arma_cascos(R); empaca(nom, R, sombra(pos, todo, ray), extra={'oreja': OREJA})
    b = bud(); e = estuche(); ab = sombra(b, junta(*b.values()), ray, 3.0); abajo = {k: e[k] for k in ('base', 'borde', 'bandeja', 'bisagra', 'luz')}; arr = {k: e[k] for k in ('tapa', 'bordetapa')}
    ae = {**sombra(abajo, junta(*abajo.values()), ray, 4.0), **sombra(arr, junta(*arr.values()), ray, 4.0)}; empaca('buds', {**{'bud_' + k: v for k, v in b.items()}, **e}, {**{'bud_' + k: v for k, v in ab.items()}, **ae})
