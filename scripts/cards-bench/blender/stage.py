"""The opening stage, path traced in Blender (Cycles) from the opening camera.

python stage.py <out dir> [px per degree] [samples]
Writes stage.npz: one brightness picture per light group, on a latitude/longitude grid around
OPEN_POS (room-opening.ts), so the phone can light each group in any colour. pack_stage.py turns it into webp.
Coordinates below are the app's (x right, y up, z towards you); V() converts to Blender's.
"""
import math, sys
import bpy, numpy as np

out, ppd, spp = sys.argv[1], float(sys.argv[2]) if len(sys.argv) > 2 else 6, int(sys.argv[3]) if len(sys.argv) > 3 else 32
LON, LAT0, LAT1 = 50, -75, 35            # degrees; keep in step with stage-set.ts
CAM = (0, 1.85, 3.05)
MAT = (0, 0.783, 1.54)
V = lambda x, y, z: (x, -z, y)
bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene

def mat(name, col=(.02, .02, .022), rough=.3, metal=0.0, coat=0.0, bump=None, emit=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    n = m.node_tree.nodes; b = next(x for x in n if x.type == 'BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal; b.inputs['Coat Weight'].default_value = coat; b.inputs['Coat Roughness'].default_value = .04
    if emit: b.inputs['Emission Color'].default_value = (1, 1, 1, 1); b.inputs['Emission Strength'].default_value = emit
    if bump:
        scale, stretch, amt, rvar = bump
        L = m.node_tree.links
        co = n.new('ShaderNodeTexCoord'); mp = n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = stretch
        t = n.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = scale; t.inputs['Detail'].default_value = 6
        L.new(co.outputs['Object'], mp.inputs['Vector']); L.new(mp.outputs['Vector'], t.inputs['Vector'])
        bp = n.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = amt; bp.inputs['Distance'].default_value = .002
        L.new(t.outputs['Fac'], bp.inputs['Height']); L.new(bp.outputs['Normal'], b.inputs['Normal'])
        r = n.new('ShaderNodeMapRange'); r.inputs['To Min'].default_value = max(0.02, rough - rvar); r.inputs['To Max'].default_value = rough + rvar
        L.new(t.outputs['Fac'], r.inputs['Value']); L.new(r.outputs['Result'], b.inputs['Roughness'])
    return m

LACQ = mat('lacquer', (.018, .018, .021), .2, 0, 1, (3, (1, 1, 1), .02, .08))
FLOOR = mat('floor', (.03, .03, .034), .13, 0, .6, (1.6, (1, 1, 1), .05, .1))
METAL = mat('metal', (.42, .42, .44), .28, 1, 0, (60, (1, 40, 1), .15, .1))
DARK = mat('dark', (.03, .03, .034), .38, .7, 0, (8, (1, 1, 1), .04, .08))
FELT = mat('felt', (.35, .35, .35), .95, 0, 0, (900, (1, 1, 1), .6, .02))
def led(name, s): return mat(name, (0, 0, 0), .5, emit=s)

def rounded(w, d, r, seg=14):
    pts = []
    for cx, cz, a0 in ((w/2-r, d/2-r, 0), (-w/2+r, d/2-r, 90), (-w/2+r, -d/2+r, 180), (w/2-r, -d/2+r, 270)):
        for i in range(seg+1):
            a = math.radians(a0 + 90*i/seg); pts.append((cx + r*math.cos(a), cz + r*math.sin(a)))
    return pts

def add(name, verts, faces, m, bevel=0.0, group=''):
    me = bpy.data.meshes.new(name); me.from_pydata(verts, [], faces); me.update()
    o = bpy.data.objects.new(name, me); S.collection.objects.link(o); me.materials.append(m)
    if bevel:
        b = o.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = 3; b.limit_method = 'ANGLE'
    if group: o.lightgroup = group
    return o

def slab(name, w, d, r, y0, y1, cz, m, bevel=0.0, group='', hole=None):
    """A rounded slab lying flat; hole = (w, d, r) cuts a rounded opening through it."""
    P = rounded(w, d, r); n = len(P)
    if hole:
        Q = rounded(*hole)
        v = [V(x, y1, z+cz) for x, z in P] + [V(x, y1, z+cz) for x, z in Q] + [V(x, y0, z+cz) for x, z in P] + [V(x, y0, z+cz) for x, z in Q]
        f = []
        for i in range(n):
            j = (i+1) % n
            f += [(i, j, n+j, n+i), (2*n+j, 2*n+i, 3*n+i, 3*n+j), (j, i, 2*n+i, 2*n+j), (n+i, n+j, 3*n+j, 3*n+i)]
    else:
        v = [V(x, y1, z+cz) for x, z in P] + [V(x, y0, z+cz) for x, z in P]
        f = [tuple(range(n)), tuple(range(2*n-1, n-1, -1))] + [((i+1) % n, i, n+i, n+(i+1) % n) for i in range(n)]
    o = add(name, v, f, m, bevel, group)
    bpy.context.view_layer.objects.active = o
    import bmesh
    b = bmesh.new(); b.from_mesh(o.data); bmesh.ops.recalc_face_normals(b, faces=b.faces); b.to_mesh(o.data); b.free()
    return o

def box(name, c, s, m, rot=0.0, group='', bevel=0.0):
    v = []; ca, sa = math.cos(rot), math.sin(rot)
    for dx in (-.5, .5):
        for dy in (-.5, .5):
            for dz in (-.5, .5):
                x, z = dx*s[0], dz*s[2]; v.append(V(c[0]+x*ca+z*sa, c[1]+dy*s[1], c[2]-x*sa+z*ca))
    return add(name, v, [(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)], m, bevel, group)

for g in ('key', 'ring', 'gateA', 'gateB'): S.view_layers[0].lightgroups.add(name=g)

# ---- the table: lacquer slab, brushed rim, recessed mat, light channel
top = MAT[1] - .003
TW, TD, TZ = 2.5, 1.36, 1.45
slab('table', TW, TD, .13, top-.05, top, TZ, LACQ, .006)
slab('rim', TW+.02, TD+.02, .14, top-.064, top-.05, TZ, METAL, .003)
slab('under', TW-.1, TD-.1, .1, top-.16, top-.064, TZ, DARK, .01)
slab('underled', TW-.07, TD-.07, .1, top-.078, top-.07, TZ, led('ul', 16), group='ring')
MW, MD = 1.14, .72
slab('tray', MW+.05, MD+.05, .05, top, top+.004, MAT[2], METAL, .0015, hole=(MW, MD, .035))
slab('mat', MW, MD, .035, top, top+.0015, MAT[2], FELT)
slab('chan', MW+.166, MD+.166, .1, top, top+.0045, MAT[2], DARK, .0015, hole=(MW+.112, MD+.112, .075))
slab('ringled', MW+.15, MD+.15, .093, top, top+.006, MAT[2], led('rl', 45), .002, 'ring', hole=(MW+.128, MD+.128, .083))
slab('inlay', MW+.40, MD+.36, .15, top-.001, top+.0006, MAT[2], METAL, hole=(MW+.392, MD+.352, .146))
for sx in (-1, 1):                       # engraved ticks beside the mat, like a scoreboard scale
    for k in range(9):
        box('tick', (sx*(MW/2+.30), top+.0005, MAT[2]+(k-4)*.07), (.05 if k % 4 == 0 else .028, .001, .003), METAL)
box('leg', (0, .3, TZ), (1.1, .64, .55), DARK, bevel=.03)
slab('plinth', 3.2, 2.0, .3, 0, .06, TZ, LACQ, .01)
slab('plinthled', 3.24, 2.04, .32, .004, .016, TZ, led('pl', 14), group='ring')

# ---- floor and the tunnel of diamond gates
add('floor', [V(-14, 0, 6), V(14, 0, 6), V(14, 0, -16), V(-14, 0, -16)], [(0, 1, 2, 3)], FLOOR)
def gate(z, el, rdeg, w, depth, group, power):
    d = CAM[2] - z; cy = CAM[1] + d*math.tan(math.radians(el)); R = d*math.tan(math.radians(rdeg))
    def ring(r0, r1, z0, z1, m, g='', bev=0.0):
        v = []; f = []
        for r, zz in ((r1, z1), (r0, z1), (r1, z0), (r0, z0)):
            for k in range(4):
                a = math.pi/2*k; v.append(V(r*math.cos(a), cy + r*math.sin(a), zz))
        for i in range(4):
            j = (i+1) % 4
            f += [(i, j, 4+j, 4+i), (8+j, 8+i, 12+i, 12+j), (j, i, 8+i, 8+j), (4+i, 4+j, 12+j, 12+i)]
        add('gate', v, f, m, bev, g)
    ring(R, R+w, z-depth, z, DARK, bev=.012)
    ring(R-.012, R+.004, z-depth*.62, z-depth*.42, led('gl', power), group)     # strip inside the frame
    ring(R+w*.44, R+w*.52, z, z+.004, led('gf', power*.7), group)               # hairline on its face
GATES = [(-1.0, 19.5), (-2.0, 14), (-3.3, 10), (-5.0, 7), (-7.4, 4.6)]
for i, (z, r) in enumerate(GATES): gate(z, -9.5, r, .17+.03*i, .30, 'gateA' if i % 2 == 0 else 'gateB', 30 + 8*i)
d = CAM[2]+10.5; cy = CAM[1]+d*math.tan(math.radians(-9.5)); R = d*math.tan(math.radians(3))
add('end', [V(R, cy, -10.5), V(0, cy+R, -10.5), V(-R, cy, -10.5), V(0, cy-R, -10.5)], [(0, 1, 2, 3)], led('end', 14), group='gateB')

# ---- blades at the sides: what a wide screen sees
for sx in (-1, 1):
    for k in range(9):
        a = math.radians(24 + k*6.5); rr = 6.4 - k*.22
        x, z = sx*rr*math.sin(a), 3.05 - rr*math.cos(a)
        h = 2.5 + .5*math.sin(k*1.7)
        box('blade', (x, h/2, z), (.06, h, .5), DARK, -sx*a, bevel=.01)
        box('bled', (x - sx*.036*math.cos(a), h/2, z + .036*math.sin(a) + .2), (.012, h*.94, .012), led('bl', 13), -sx*a, 'gateA' if k % 2 else 'gateB')

# ---- a curved, ribbed wall far behind, and haze so the light hangs in the air
for k in range(64):
    a = math.radians(-64 + k*2.03); rr = 9.2
    if abs(math.degrees(a)) < 13: continue
    box('rib', (rr*math.sin(a), 1.9, 3.05 - rr*math.cos(a)), (.2, 3.8, .12 + .08*(k % 2)), DARK, -a, bevel=.02)
hz = bpy.data.materials.new('haze'); hz.use_nodes = True; hn = hz.node_tree.nodes; hn.clear()
hv = hn.new('ShaderNodeVolumeScatter'); hv.inputs['Density'].default_value = .035; hv.inputs['Anisotropy'].default_value = .35
hz.node_tree.links.new(hv.outputs[0], hn.new('ShaderNodeOutputMaterial').inputs['Volume'])
box('air', (0, 2.3, -3.3), (20, 4.55, 14), hz)

# ---- the lamp over the table, and soft edges from the sides
def area(p, look, size, power, group, sy=None):
    from mathutils import Vector
    l = bpy.data.lights.new('a', 'AREA'); l.energy = power; l.size = size
    if sy: l.shape = 'RECTANGLE'; l.size_y = sy
    o = bpy.data.objects.new('a', l); S.collection.objects.link(o); o.location = V(*p)
    o.rotation_euler = (Vector(V(*look)) - Vector(V(*p))).to_track_quat('-Z', 'Y').to_euler(); o.lightgroup = group
    if group == 'key': l.spread = math.radians(110)
area((0, 2.7, 1.25), (0, .78, 1.5), .5, 15, 'key', .3)
area((-3.2, 2.6, .2), (0, .8, 1.2), .9, 9, 'key', 1.6)
area((3.2, 2.6, .2), (0, .8, 1.2), .9, 9, 'key', 1.6)
area((0, 3.6, -5), (0, 0, -3), 2.5, 40, 'key')

# ---- camera: latitude/longitude picture around the opening camera
c = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', c); S.collection.objects.link(co); S.camera = co
co.location = V(*CAM); co.rotation_euler = (math.pi/2, 0, 0)
c.type = 'PANO'; c.clip_start = .02
c.panorama_type = 'EQUIRECTANGULAR'
c.latitude_min, c.latitude_max = math.radians(LAT0), math.radians(LAT1)
c.longitude_min, c.longitude_max = math.radians(-LON), math.radians(LON)
S.render.engine = 'CYCLES'; S.cycles.samples = spp; S.cycles.device = 'CPU'
S.cycles.volume_bounces = 0; S.cycles.max_bounces = 6; S.cycles.diffuse_bounces = 3; S.cycles.glossy_bounces = 5
S.cycles.sample_clamp_indirect = 4; S.cycles.caustics_reflective = False; S.cycles.blur_glossy = .5
S.cycles.use_denoising = False; S.cycles.use_adaptive_sampling = False
S.render.resolution_x = int(2*LON*ppd); S.render.resolution_y = int((LAT1-LAT0)*ppd); S.render.resolution_percentage = 100
vl = S.view_layers[0]; vl.cycles.denoising_store_passes = True
S.render.image_settings.media_type = 'MULTI_LAYER_IMAGE' if hasattr(S.render.image_settings, 'media_type') else S.render.image_settings.media_type
S.render.image_settings.file_format = 'OPEN_EXR_MULTILAYER'; S.render.image_settings.color_depth = '32'
S.render.filepath = out + '/stage.exr'
bpy.ops.render.render(write_still=True)
print('done')
