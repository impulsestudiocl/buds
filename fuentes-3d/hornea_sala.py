"""Sala de la escena 4: piso, tres pedestales y columnas. Hornea la luz en un solo atlas."""
import bpy, numpy as np, sys, math, json
from mathutils import Vector
SAL, hilos, TAM, spp = sys.argv[1], int(sys.argv[2]), 2048, int(sys.argv[3])
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.render.threads_mode = 'FIXED'; sc.render.threads = hilos
V, F, U, MAT = [], [], [], []
def quad(ps, uvs, mat):
    k = len(V); V.extend(ps); F.append((k, k + 1, k + 2, k + 3)); U.append(uvs); MAT.append(mat)
def rec(x, y, w, h): return lambda a, b: ((x + a * w) / TAM, 1 - (y + (1 - b) * h) / TAM)
PISO = -12.5
def piso():
    r = rec(4, 4, 1016, 1016); n = 24; X0, X1, Z0, Z1 = -85, 85, -75, 65
    for i in range(n):
        for j in range(n):
            q = [(i / n, j / n), ((i + 1) / n, j / n), ((i + 1) / n, (j + 1) / n), (i / n, (j + 1) / n)]
            quad([(X0 + (X1 - X0) * a, PISO, Z1 - (Z1 - Z0) * b) for a, b in q], [r(*p) for p in q], 0)
def cil(cx, cz, R, alto, rt, rl, n=96, bis=.28):
    # anillos: centro -> borde -> bisel (en el rectángulo de la tapa); costado en rectángulo aparte
    P = [(0, 0)] + [(R - bis, 0)] + [(R - bis + bis * math.sin(t), -bis + bis * math.cos(t)) for t in np.linspace(0, math.pi / 2, 5)[1:]]
    L = np.r_[0, np.cumsum([math.dist(P[i], P[i + 1]) for i in range(len(P) - 1)])]; L = L / L[-1] * .495
    for i in range(len(P) - 1):
        for j in range(n):
            a, b = 2 * math.pi * j / n, 2 * math.pi * (j + 1) / n; q = [(i, a), (i + 1, a), (i + 1, b), (i, b)]
            quad([(cx + P[k][0] * math.sin(t), alto + P[k][1], cz + P[k][0] * math.cos(t)) for k, t in q], [rt(.5 + L[k] * math.sin(t), .5 - L[k] * math.cos(t)) for k, t in q], 1)
    for i in range(4):
        for j in range(n):
            a, b = j / n, (j + 1) / n; y0 = alto - bis + (PISO - alto + bis) * i / 4; y1 = alto - bis + (PISO - alto + bis) * (i + 1) / 4; q = [(a, y0, i / 4), (a, y1, (i + 1) / 4), (b, y1, (i + 1) / 4), (b, y0, i / 4)]
            quad([(cx + R * math.sin(2 * math.pi * t), y, cz + R * math.cos(2 * math.pi * t)) for t, y, _ in q], [rl(t, 1 - s) for t, _, s in q], 2)
def pilar(cx, cz, giro, idx, m=3.6, alto=78, red=.9):
    # sección con esquinas redondeadas, desplegada en una tira
    S = []
    for c, (sx, sz) in enumerate([(1, 1), (1, -1), (-1, -1), (-1, 1)]):
        for t in np.linspace(0, math.pi / 2, 5): a = math.pi / 2 * c + t; S.append((sx * (m - red) + red * math.sin(a), sz * (m - red) + red * math.cos(a)))
    S = [(x, z) for x, z in S]; S.append(S[0]); L = np.r_[0, np.cumsum([math.dist(S[i], S[i + 1]) for i in range(len(S) - 1)])]; L /= L[-1]
    r = rec(1028 + idx * 112, 1540, 106, 500); cg, sg = math.cos(giro), math.sin(giro); n = 10
    for i in range(len(S) - 1):
        for j in range(n):
            q = [(i, j / n), (i + 1, j / n), (i + 1, (j + 1) / n), (i, (j + 1) / n)]
            quad([(cx + S[k][0] * cg + S[k][1] * sg, PISO + alto * h, cz - S[k][0] * sg + S[k][1] * cg) for k, h in q], [r(L[k], h) for k, h in q], 3)
piso()
cil(0, 0, 11.6, 0, rec(1028, 4, 640, 640), rec(1028, 660, 1000, 120))
cil(13.4, 13.4, 9.0, -3.8, rec(1676, 4, 364, 364), rec(1028, 790, 1000, 90))
cil(-7.9, 21.6, 9.2, -5.8, rec(1676, 376, 364, 264), rec(1028, 890, 1000, 90))
for k, (x, z, g) in enumerate([(-33, -25, .35), (-42.5, -21, .35), (-52, -17, .35), (-61.5, -13, .35)]): pilar(x, z, g, k)
for k, (x, z, g) in enumerate([(21.5, -34, -.30), (31, -37, -.30), (40.5, -40, -.30), (50, -43, -.30), (59.5, -46, -.30)]): pilar(x, z, g, k + 4)
me = bpy.data.meshes.new('s'); aB = lambda p: (p[0], -p[2], p[1])            # y arriba -> z arriba
me.from_pydata([aB(p) for p in V], [], F); uv = me.uv_layers.new(name='u'); uv.data.foreach_set('uv', np.array(U, 'f4').ravel())
for nom, alb in (('piso', .42), ('tapa', .72), ('lado', .10), ('col', .46)):
    m = bpy.data.materials.new(nom); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (alb,) * 3 + (1,); b.inputs['Roughness'].default_value = 1; b.inputs['Specular IOR Level'].default_value = 0; me.materials.append(m)
me.polygons.foreach_set('material_index', np.array(MAT, 'i4')); me.update(); o = bpy.data.objects.new('s', me); sc.collection.objects.link(o)
im = bpy.data.images.new('b', TAM, TAM, float_buffer=True)
for m in me.materials: t = m.node_tree.nodes.new('ShaderNodeTexImage'); t.image = im; m.node_tree.nodes.active = t
def foco(p, a, e, ang, mez, r):
    l = bpy.data.lights.new('l', 'SPOT'); l.energy = e; l.spot_size = math.radians(ang); l.spot_blend = mez; l.shadow_soft_size = r; q = bpy.data.objects.new('l', l); q.location = aB(p); q.rotation_euler = (Vector(aB(a)) - Vector(aB(p))).to_track_quat('-Z', 'Y').to_euler(); sc.collection.objects.link(q)
foco((14, 74, -12), (-15, PISO, 14), 230000, 62, 1.0, 5)
foco((-4, 40, 26), (14, 6, -34), 26000, 80, 1.0, 6)       # roce sobre las columnas
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (1, 1, 1, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .010
o.select_set(True); bpy.context.view_layer.objects.active = o; sc.cycles.samples = spp; sc.cycles.max_bounces = 3; sc.render.bake.margin = 6
bpy.ops.object.bake(type='COMBINED', pass_filter={'DIRECT', 'INDIRECT', 'DIFFUSE'})
a = np.empty(TAM * TAM * 4, 'f4'); im.pixels.foreach_get(a); a = a.reshape(TAM, TAM, 4)[::-1, :, :3].mean(2)
import cv2
a = np.maximum(a, 0); b = cv2.bilateralFilter(np.sqrt(a), 7, .06, 3); b[1536:] = cv2.GaussianBlur(b[1536:], (5, 5), 1.1); print('max', a.max(), np.percentile(a, [50, 90, 99]))
np.save(sys.argv[4] + '/sala.npy', b)
from PIL import Image
Image.fromarray((np.clip(b / 1.0, 0, 1) * 255).astype(np.uint8)).save(SAL + '/img/sala.webp', quality=82, method=6)
# malla para la web
Vn, Un, In, mapa = [], [], [], {}
for f, u in zip(F, U):
    ix = []
    for k, q in zip(f, u):
        c = (tuple(np.round(V[k], 3)), tuple(np.round(q, 5)))
        if c not in mapa: mapa[c] = len(Vn); Vn.append(V[k]); Un.append(q)
        ix.append(mapa[c])
    In += [ix[0], ix[1], ix[2], ix[0], ix[2], ix[3]]
P = np.array(Vn, 'f4'); e = float(abs(P).max() / 32767); q = np.round(P / e).astype('<i2'); uvq = np.round(np.array(Un) * 65535).astype('<u2'); I = np.array(In, '<u2')
blob = q.tobytes() + uvq.tobytes(); blob += b'\0' * (-len(blob) % 4); json.dump({'v': len(P), 'i': len(I), 'e': e, 'io': len(blob)}, open(SAL + '/modelos/sala.json', 'w')); open(SAL + '/modelos/sala.bin', 'wb').write(blob + I.tobytes()); print(len(P), len(I))
