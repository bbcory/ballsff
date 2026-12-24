"""The sealed pack seen straight on, as six grey tiles the store's pack is lit from -> work/plate-pack.webp
top: slope x, slope y, outline; bottom: where the print moved to (across, down), open sky. Needs work/pack.npz and work/foil.npy."""
import os, sys
import bpy, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); WORK = os.path.abspath(HERE + '/../../../../source/work') + '/'
bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene
G = np.load(WORK + 'pack.npz')['closed'][0].astype('f8'); ny, nx, _ = G.shape; G[..., 2] *= .72
v = G.reshape(-1, 3); f = [(j*nx+i, (j+1)*nx+i, (j+1)*nx+i+1, j*nx+i+1) for j in range(ny-1) for i in range(nx-1)]
me = bpy.data.meshes.new('p'); me.from_pydata(v.tolist(), [], f); me.polygons.foreach_set('use_smooth', [True]*len(me.polygons)); uv = me.uv_layers.new(name='u'); ix = np.empty(len(me.loops), 'i4'); me.loops.foreach_get('vertex_index', ix)
U = np.stack([np.tile(np.arange(nx)/(nx-1), ny), 1-np.repeat(np.arange(ny)/(ny-1), nx)], 1).astype('f4'); uv.data.foreach_set('uv', U[ix].ravel())
o = bpy.data.objects.new('p', me); S.collection.objects.link(o); m_ = o.modifiers.new('s', 'SUBSURF'); m_.levels = m_.render_levels = 2; me.materials.append(None)
n = np.load(WORK + 'foil.npy')*.5+.5; h, w = n.shape[:2]; im = bpy.data.images.new('foil', w, h, float_buffer=True); im.colorspace_settings.name = 'Non-Color'; im.pixels.foreach_set(np.concatenate([n[::-1], np.ones((h, w, 1))], -1).astype('f4').ravel())
W, H = .226, .3616
def mat(k):
    m = bpy.data.materials.new('m'); m.use_nodes = True; t = m.node_tree; N = t.nodes; N.clear(); L = t.links; e = N.new('ShaderNodeEmission'); c = N.new('ShaderNodeCombineXYZ'); L.new(c.outputs[0], e.inputs[0]); L.new(e.outputs[0], N.new('ShaderNodeOutputMaterial').inputs[0])
    def ma(op, a, b, d=None):
        x = N.new('ShaderNodeMath'); x.operation = op
        for i, y in enumerate((a, b, d)):
            if y is None: continue
            if isinstance(y, (int, float)): x.inputs[i].default_value = y
            else: L.new(y, x.inputs[i])
        return x.outputs[0]
    if k == 0:
        i = N.new('ShaderNodeTexImage'); i.image = im; nm = N.new('ShaderNodeNormalMap'); nm.uv_map = 'u'; nm.inputs['Strength'].default_value = .30; L.new(i.outputs[0], nm.inputs['Color']); s = N.new('ShaderNodeSeparateXYZ'); L.new(nm.outputs[0], s.inputs[0])
        for q in (0, 1): L.new(ma('MULTIPLY_ADD', s.outputs[q], .5, .5), c.inputs[q])
        c.inputs[2].default_value = 1
    else:
        g = N.new('ShaderNodeNewGeometry'); p = N.new('ShaderNodeSeparateXYZ'); L.new(g.outputs['Position'], p.inputs[0]); q = N.new('ShaderNodeUVMap'); q.uv_map = 'u'; z = N.new('ShaderNodeSeparateXYZ'); L.new(q.outputs[0], z.inputs[0])
        L.new(ma('MULTIPLY_ADD', ma('SUBTRACT', z.outputs[0], ma('MULTIPLY_ADD', p.outputs[0], 1/W, .5)), 5, .5), c.inputs[0]); L.new(ma('MULTIPLY_ADD', ma('SUBTRACT', z.outputs[1], ma('MULTIPLY_ADD', p.outputs[1], 1/H, .5)), 5, .5), c.inputs[1])
        a = N.new('ShaderNodeAmbientOcclusion'); a.inputs['Distance'].default_value = .03; a.samples = 24; L.new(a.outputs['AO'], c.inputs[2])
    return m
c = bpy.data.cameras.new('c'); c.type = 'ORTHO'; c.ortho_scale = H; c.clip_start = .01; co = bpy.data.objects.new('c', c); S.collection.objects.link(co); co.location.z = 1; S.camera = co
p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'OPTIX'; p.get_devices()
for d in p.devices: d.use = d.type == 'OPTIX'
S.render.engine = 'CYCLES'; S.cycles.device = 'GPU'; S.cycles.samples = 48; S.cycles.use_denoising = False; S.cycles.use_adaptive_sampling = False; S.world = bpy.data.worlds.new('w'); S.world.use_nodes = True; next(x for x in S.world.node_tree.nodes if x.type == 'BACKGROUND').inputs[1].default_value = 0
S.view_settings.view_transform = 'Raw'; S.render.resolution_x, S.render.resolution_y = 500, 800; S.render.resolution_percentage = 100; S.render.image_settings.file_format = 'OPEN_EXR'; S.render.image_settings.color_depth = '32'; R = []
for k in (0, 1):
    me.materials[0] = mat(k); S.render.filepath = WORK + f'pf{k}.exr'; bpy.ops.render.render(write_still=True); i = bpy.data.images.load(S.render.filepath); a = np.empty(500*800*i.channels, 'f4'); i.pixels.foreach_get(a); R.append(a.reshape(800, 500, i.channels)[..., :3]); os.remove(S.render.filepath)
K = R[0][..., 2:3]; q = np.clip(K, 1e-3, 1); A = np.where(K > .02, R[0]/q, .5); A[..., 2] = K[..., 0]; Bb = np.where(K > .02, R[1]/q, .5)
a = np.clip(np.vstack([np.hstack([Bb[..., k] for k in range(3)]), np.hstack([A[..., k] for k in range(3)])]), 0, 1)[..., None].repeat(3, -1); h, w = a.shape[:2]
i = bpy.data.images.new('o', w, h, alpha=False); i.colorspace_settings.name = 'Non-Color'; i.pixels.foreach_set(np.concatenate([a, np.ones((h, w, 1))], -1).astype('f4').ravel()); i.file_format = 'WEBP'; i.save(filepath=WORK + 'plate-pack.webp', quality=88); print('PACKFACE', os.path.getsize(WORK + 'plate-pack.webp')//1024, 'KB')
