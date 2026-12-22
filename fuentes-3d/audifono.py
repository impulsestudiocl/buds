"""Audífono modelado con campos de distancia (SDF). Unidades: centímetros.
Marco local: vista lateral. -X = almohadilla, -Y = vástago, +Z = cara que mira a la cámara."""
import numpy as np
from numba import njit, prange
from math import sqrt

@njit(cache=True, fastmath=True)
def smin(a, b, k):
    h = max(k - abs(a - b), 0.0) / k
    return min(a, b) - h * h * h * k / 6.0

@njit(cache=True, fastmath=True)
def cono(px, py, pz, ax, ay, az, bx, by, bz, r1, r2):
    bax, bay, baz = bx - ax, by - ay, bz - az
    l2 = bax * bax + bay * bay + baz * baz
    rr = r1 - r2
    a2 = l2 - rr * rr
    il2 = 1.0 / l2
    pax, pay, paz = px - ax, py - ay, pz - az
    y = pax * bax + pay * bay + paz * baz
    z = y - l2
    qx, qy, qz = pax * l2 - bax * y, pay * l2 - bay * y, paz * l2 - baz * y
    x2 = qx * qx + qy * qy + qz * qz
    y2 = y * y * l2
    z2 = z * z * l2
    k = np.sign(rr) * rr * rr * x2
    if np.sign(z) * a2 * z2 > k:
        return sqrt(x2 + z2) * il2 - r2
    if np.sign(y) * a2 * y2 < k:
        return sqrt(x2 + y2) * il2 - r1
    return (sqrt(x2 * a2 * il2) + y * rr) * il2 - r1

@njit(cache=True, fastmath=True)
def cuerpo(x, y, z):
    zs = z - 0.13                      # el vástago va corrido, como en un oído real
    # huevo: grande hacia el vástago, angosto hacia la almohadilla (z apenas aplastado)
    zz = z * 1.04
    e = cono(x, y, zz, -0.115, 0.02, 0.0, -0.74, -0.20, 0.0, 0.855, 0.53)
    # hombro: lleva la curva del cuerpo hasta el vástago sin escalón
    c = cono(x, y, z, 0.10, 0.02, 0.02, 0.58, -0.45, 0.13, 0.60, 0.33)
    e = smin(e, c, 0.42)
    # vástago: caja redondeada, levemente inclinada
    t = (y + 1.1)
    u = max(y + 0.95, 0.0)             # arriba se curva hacia el cuerpo
    sx = x - (0.70 - 0.035 * t - 0.17 * u * u)
    w = 0.325
    d = 0.300
    r = 0.283
    qx = abs(sx) - w + r
    qz = abs(zs) - d + r
    d2 = sqrt(max(qx, 0.0) ** 2 + max(qz, 0.0) ** 2) + min(max(qx, qz), 0.0) - r
    ys = y + 1.12                      # centro del vástago en y
    h = 1.20
    re = 0.13                          # canto del extremo
    a = d2 + re
    b = abs(ys) - h + re
    s = sqrt(max(a, 0.0) ** 2 + max(b, 0.0) ** 2) + min(max(a, b), 0.0) - re
    return smin(e, s, 0.40)

@njit(cache=True, parallel=True, fastmath=True)
def rejilla(o, h, n):
    v = np.empty((n[0], n[1], n[2]), np.float32)
    for i in prange(n[0]):
        for j in range(n[1]):
            for k in range(n[2]):
                v[i, j, k] = cuerpo(o[0] + i * h, o[1] + j * h, o[2] + k * h)
    return v

@njit(cache=True, fastmath=True)
def grad(x, y, z, e=2e-3):
    gx = cuerpo(x + e, y, z) - cuerpo(x - e, y, z)
    gy = cuerpo(x, y + e, z) - cuerpo(x, y - e, z)
    gz = cuerpo(x, y, z + e) - cuerpo(x, y, z - e)
    l = sqrt(gx * gx + gy * gy + gz * gz) + 1e-12
    return gx / l, gy / l, gz / l

@njit(cache=True, parallel=True, fastmath=True)
def pega(V):
    N = np.empty_like(V)
    for i in prange(len(V)):
        x, y, z = V[i]
        for _ in range(6):
            d = cuerpo(x, y, z)
            gx, gy, gz = grad(x, y, z)
            x -= d * gx; y -= d * gy; z -= d * gz
        V[i] = (x, y, z)
        N[i] = grad(x, y, z)
    return N

def malla(h=0.04):
    from skimage.measure import marching_cubes
    o = np.array([-1.6, -2.6, -1.1]); n = np.ceil(np.array([2.9, 3.7, 2.2]) / h).astype(int)
    v = rejilla(o, h, n)
    V, F, _, _ = marching_cubes(v, 0.0)
    V = (V * h + o).astype(np.float64)
    N = pega(V)
    # orientación hacia afuera
    a, b, c = V[F[:, 0]], V[F[:, 1]], V[F[:, 2]]
    if (np.einsum('ij,ij->i', np.cross(b - a, c - a), N[F[:, 0]]) < 0).mean() > .5:
        F = F[:, ::-1]
    return V, N, F
