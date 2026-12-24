"""A puff of smoke bursting up out of the pack's mouth: Blender's fluid solver, 36 frames, one brightness sheet -> work/smoke.npy
blender -b --python smoke.py -- [grid cells]"""
import os, shutil, sys, tempfile, time
import bpy, numpy as np
A = sys.argv[sys.argv.index('--')+1:]; RES = int(A[0]) if A else 72
HERE = os.path.dirname(os.path.abspath(__file__)); WORK = os.path.abspath(HERE + '/../../../../source/work') + '/'
N, CELL = 36, 160
bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene; S.frame_start, S.frame_end = 1, N+2; S.render.fps = 24
bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, 1.25)); d = bpy.context.object; d.dimensions = (2.5, 1.5, 2.5); bpy.ops.object.transform_apply(location=False)
m = d.modifiers.new('f', 'FLUID'); m.fluid_type = 'DOMAIN'; s = m.domain_settings
cache = tempfile.mkdtemp(prefix='bbsmoke'); s.cache_directory = cache; s.cache_type = 'ALL'; s.cache_frame_start, s.cache_frame_end = 1, N+2
s.domain_type = 'GAS'; s.resolution_max = RES; s.vorticity = .5; s.alpha = .25; s.beta = .9; s.use_dissolve_smoke = True; s.dissolve_speed = 20; s.use_adaptive_domain = False
s.use_noise = True; s.noise_scale = 2; s.noise_strength = 1.5
bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, .16)); e = bpy.context.object; e.dimensions = (.86, .09, .10); bpy.ops.object.transform_apply(location=False)
q = e.modifiers.new('f', 'FLUID'); q.fluid_type = 'FLOW'; f = q.flow_settings; f.flow_type = 'SMOKE'; f.flow_behavior = 'INFLOW'; f.density = .9; f.temperature = 1.0
f.use_initial_velocity = True; f.velocity_coord = (0, 0, 3.4); f.velocity_random = 1.1
tx = bpy.data.textures.new('n', 'CLOUDS'); tx.noise_scale = .30; tx.contrast = 2.5; f.use_texture = True; f.noise_texture = tx; f.texture_size = 1
for fr, on in ((1, True), (5, True), (6, False)): f.use_inflow = on; f.keyframe_insert('use_inflow', frame=fr)
t = time.time(); bpy.context.view_layer.objects.active = d; d.select_set(True); bpy.ops.fluid.bake_all(); print('SIM', round(time.time()-t), 's')
e.hide_render = True
v = bpy.data.materials.new('v'); v.use_nodes = True; n = v.node_tree.nodes; n.clear(); p = n.new('ShaderNodeVolumePrincipled'); p.inputs['Density'].default_value = 7; p.inputs['Color'].default_value = (.9, .9, .9, 1); p.inputs['Anisotropy'].default_value = .3
v.node_tree.links.new(p.outputs[0], n.new('ShaderNodeOutputMaterial').inputs['Volume']); d.data.materials.append(v)
from mathutils import Vector
def area(loc, size, w):
    l = bpy.data.lights.new('a', 'AREA'); l.energy = w; l.size = size; o = bpy.data.objects.new('a', l); S.collection.objects.link(o); o.location = loc; o.rotation_euler = (Vector((0, 0, 1))-Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
area((-2.4, -1.6, 2.6), 1.2, 120); area((2.4, -.6, 2.2), 1.2, 70); area((0, .2, -1.2), 1, 90)
c = bpy.data.cameras.new('c'); c.type = 'ORTHO'; c.ortho_scale = 2.5; o = bpy.data.objects.new('c', c); S.collection.objects.link(o); o.location = (0, -5, 1.25); o.rotation_euler = (1.5708, 0, 0); S.camera = o
pr = bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type = 'OPTIX'; pr.get_devices()
for x in pr.devices: x.use = x.type == 'OPTIX'
S.render.engine = 'CYCLES'; S.cycles.device = 'GPU'; S.cycles.samples = 48; S.cycles.use_denoising = True; S.cycles.volume_bounces = 1; S.world = bpy.data.worlds.new('w'); S.world.use_nodes = True; next(x for x in S.world.node_tree.nodes if x.type == 'BACKGROUND').inputs[1].default_value = 0
S.render.resolution_x = S.render.resolution_y = CELL; S.render.resolution_percentage = 100; S.view_settings.view_transform = 'Raw'; S.render.use_persistent_data = True
S.render.image_settings.file_format = 'OPEN_EXR'; F = []
for k in range(N):
    S.frame_set(k+2); S.render.filepath = cache + f'/r{k}.exr'; bpy.ops.render.render(write_still=True)
    i = bpy.data.images.load(S.render.filepath); a = np.empty(CELL*CELL*i.channels, 'f4'); i.pixels.foreach_get(a); F.append(a.reshape(CELL, CELL, i.channels)[::-1, :, :3].mean(-1))
F = np.stack(F); F = np.clip(F/np.percentile(F, 99.7), 0, 1)**.8
g = np.minimum(np.arange(CELL), np.arange(CELL)[::-1])/(CELL*.06); g = np.clip(g, 0, 1); F *= g[None, None]*np.clip(np.arange(CELL)/(CELL*.06), 0, 1)[None, :, None]
np.save(WORK + 'smoke.npy', np.vstack([np.hstack(list(F[r*6:r*6+6])) for r in range(6)]).astype('f4'))
i = bpy.data.images.new('o', 6*CELL, 6*CELL); i.colorspace_settings.name = 'Non-Color'; z = np.load(WORK+'smoke.npy')[::-1, :, None]; i.pixels.foreach_set(np.concatenate([z, z, z, 0*z+1], -1).ravel()); i.file_format = 'PNG'; i.save(filepath=WORK+'smoke.png')
shutil.rmtree(cache, ignore_errors=True); print('SMOKE', round(time.time()-t), 's', F.mean((1, 2)).round(3)[::6])
