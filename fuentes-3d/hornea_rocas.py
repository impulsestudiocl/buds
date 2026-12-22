"""Cycles: hornea 3 luces por relieve en los canales R (rasante), G (principal) y B (cielo)."""
import bpy, numpy as np, sys, math, json, os
S, c, hilos, TAM = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4])
from mathutils import Vector
d = np.load(f'{S}/{c}.npz'); X, Y, Z = d['X'], d['Y'], d['Z']; W, H, w, h = d['d']
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.render.threads_mode = 'FIXED'; sc.render.threads = hilos
p = 2; x, y, z = X[::p, ::p], Y[::p, ::p], Z[::p, ::p]; m, n = x.shape
co = np.stack([x, y, z], 2).reshape(-1, 3); i = np.arange(m * n).reshape(m, n)
q = np.stack([i[1:, :-1], i[1:, 1:], i[:-1, 1:], i[:-1, :-1]], 2).reshape(-1, 4)
me = bpy.data.meshes.new('r'); me.vertices.add(len(co)); me.vertices.foreach_set('co', co.ravel().astype('f4'))
me.loops.add(q.size); me.loops.foreach_set('vertex_index', q.ravel().astype('i4')); me.polygons.add(len(q)); me.polygons.foreach_set('loop_start', np.arange(0, q.size, 4, dtype='i4'))
me.update(calc_edges=True); me.polygons.foreach_set('use_smooth', np.ones(len(q), bool))
uv = me.uv_layers.new(name='u'); vv, uu = np.mgrid[0:m, 0:n]; U = np.stack([uu / (n - 1), 1 - vv / (m - 1)], 2).reshape(-1, 2)[q.ravel()]; uv.data.foreach_set('uv', U.ravel().astype('f4'))
o = bpy.data.objects.new('r', me); sc.collection.objects.link(o)
mat = bpy.data.materials.new('m'); mat.use_nodes = True; nt = mat.node_tree; bs = nt.nodes.get('Principled BSDF'); bs.inputs['Base Color'].default_value = (.8, .8, .8, 1); bs.inputs['Roughness'].default_value = 1; bs.inputs['Specular IOR Level'].default_value = 0; me.materials.append(mat)
th = int(TAM * H / W); im = bpy.data.images.new('b', TAM, th, float_buffer=True); t = nt.nodes.new('ShaderNodeTexImage'); t.image = im; nt.nodes.active = t
wo = bpy.data.worlds.new('w'); sc.world = wo; wo.use_nodes = True; bg = wo.node_tree.nodes['Background']
su = bpy.data.lights.new('s', 'SUN'); su.angle = math.radians(2.5); so = bpy.data.objects.new('s', su); sc.collection.objects.link(so)
o.select_set(True); bpy.context.view_layer.objects.active = o; sc.render.bake.margin = 0
def hornea(dirl, e, cielo, spp, amb):
    su.energy = e; bg.inputs[1].default_value = cielo; sc.cycles.samples = spp
    if dirl: so.rotation_euler = Vector(dirl).to_track_quat('Z', 'Y').to_euler()
    bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT'} | ({'INDIRECT'} if amb else set()))
    a = np.empty(TAM * th * 4, 'f4'); im.pixels.foreach_get(a); return a.reshape(th, TAM, 4)[::-1, :, 0].copy()
luces = {'A': [(-.80, .55, .16), (-.62, .55, .56)], 'B': [(-.35, .93, .10), (-.70, .50, .50)]}[c]
R = hornea(luces[0], 3.0, 0, 6, False); G = hornea(luces[1], 3.0, 0, 6, True); B = hornea(None, 0, 1.0, 14, False)
np.savez(f'{S}/{c}_luz.npz', R=R, G=G, B=B); print(c, [float(np.percentile(k, 98)) for k in (R, G, B)])
