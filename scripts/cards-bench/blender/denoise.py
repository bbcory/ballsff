"""python denoise.py in.exr out.npz — clean every Combined_* light group with Blender's denoiser."""
import os, sys, tempfile
import bpy, numpy as np, OpenEXR
ch = {}
for p in OpenEXR.File(sys.argv[1]).parts:
    for k, v in p.channels.items(): ch[k.split('.', 1)[-1]] = v.pixels
d = tempfile.mkdtemp()
S = bpy.context.scene
def save(name, a):
    if a.ndim == 2: a = np.repeat(a[..., None], 3, -1)
    OpenEXR.File({'type': OpenEXR.scanlineimage}, {'RGB': np.ascontiguousarray(a[..., :3].astype('float32'))}).write(f'{d}/{name}.exr')
    i = bpy.data.images.load(f'{d}/{name}.exr'); i.colorspace_settings.name = 'Non-Color'; return i
nrm = np.stack([ch['Denoising Normal.' + c] for c in 'XYZ'], -1)
alb = save('alb', ch['Denoising Albedo']); nor = save('nor', nrm)
h, w = nrm.shape[:2]
S.render.resolution_x, S.render.resolution_y, S.render.resolution_percentage = w, h, 100
S.view_settings.view_transform = 'Raw' if 'Raw' in [e.name for e in S.view_settings.bl_rna.properties['view_transform'].enum_items] else S.view_settings.view_transform
out = {}
for k in [k for k in ch if k.startswith('Combined_')] or ['Combined']:
    g = bpy.data.node_groups.new('c', 'CompositorNodeTree'); g.interface.new_socket('Image', in_out='OUTPUT', socket_type='NodeSocketColor')
    S.compositing_node_group = g; N = g.nodes; L = g.links
    im = []
    for img in (save(k, ch[k]), nor, alb):
        n = N.new('CompositorNodeImage'); n.image = img; im.append(n)
    dn = N.new('CompositorNodeDenoise'); o = N.new('NodeGroupOutput')
    for n, s in zip(im, ('Image', 'Normal', 'Albedo')): L.new(n.outputs[0], dn.inputs[s])
    L.new(dn.outputs[0], o.inputs[0])
    S.render.image_settings.file_format = 'OPEN_EXR'; S.render.image_settings.color_depth = '32'; S.render.filepath = f'{d}/o_{k}.exr'
    S.render.use_compositing = True
    if not S.camera:
        c = bpy.data.objects.new('c', bpy.data.cameras.new('c')); S.collection.objects.link(c); S.camera = c
    bpy.ops.render.render(write_still=True)
    r = OpenEXR.File(f'{d}/o_{k}.exr').channels(); out[k.replace('Combined_', '')] = next(iter(r.values())).pixels[..., :3]
np.savez_compressed(sys.argv[2], **out)
