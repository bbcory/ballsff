"""The foil pack: a sealed pouch of thin film blown up around a stack of cards (cloth simulation).

python pack.py <out dir> [columns]
Writes pack.npz: front and back panel positions on a grid (rows top to bottom), closed and opened.
Units are the app's metres (room-opening.ts PW, PH).
"""
import math, sys
import bpy, numpy as np
from mathutils import noise, Vector
out = sys.argv[1]; NX = int(sys.argv[2]) if len(sys.argv) > 2 else 90
PW, PH = .22, .352; K = 10                          # simulate ten times life size: the solver likes it
NY = int(NX*PH/PW)
CT, CB = .062, .052                                  # crimped ends, as a share of the height

def run(opened):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    S = bpy.context.scene; S.gravity = (0, 0, 0)
    v = []; f = []; W, H = PW*K, PH*K
    idx = {}
    def vid(side, i, j):
        edge = i in (0, NX) or j in (0, NY)
        key = ('e' if edge else side, i, j)
        if key not in idx:
            idx[key] = len(v); x = (i/NX-.5)*W; y = (.5-j/NY)*H
            z = 0 if edge else side*.012
            v.append((x, y, z + (0 if edge else .008*noise.noise(Vector((x*2.2, y*2.2, side*3.1))))))
        return idx[key]
    for side in (1, -1):
        for j in range(NY):
            for i in range(NX):
                q = (vid(side, i, j), vid(side, i, j+1), vid(side, i+1, j+1), vid(side, i+1, j))
                f.append(q if side > 0 else q[::-1])
    me = bpy.data.meshes.new('p'); me.from_pydata(v, [], f); me.update()
    o = bpy.data.objects.new('p', me); S.collection.objects.link(o)
    pin = o.vertex_groups.new(name='pin')
    grid = {k: n for k, n in idx.items()}
    for (side, i, j), n in grid.items():
        t = j/NY
        if t <= CT or t >= 1-CB: pin.add([n], 1.0, 'ADD')
    # the crimped ends draw in a little as the pouch fills, which is what puckers the foil next to them
    o.shape_key_add(name='b'); 
    # the cards: a stack slightly narrower than the pouch, a touch off square
    bpy.ops.mesh.primitive_cube_add(size=1); c = bpy.context.object
    c.scale = (W*.80, H*.735, .115); c.rotation_euler = (0, 0, math.radians(.7)); c.location = (0, -H*.012, 0)
    b = c.modifiers.new('b', 'BEVEL'); b.width = .02; b.segments = 2
    c.modifiers.new('col', 'COLLISION'); c.collision.thickness_outer = .012; c.collision.cloth_friction = 8
    m = o.modifiers.new('cloth', 'CLOTH'); s = m.settings
    s.quality = 8; s.mass = .25; s.air_damping = 2.5
    s.tension_stiffness = 60; s.compression_stiffness = 60; s.shear_stiffness = 25; s.bending_stiffness = .6
    s.tension_damping = 20; s.compression_damping = 20; s.shear_damping = 15
    s.vertex_group_mass = 'pin'; s.pin_stiffness = 1
    s.use_pressure = True; s.uniform_pressure_force = 5.5
    s.shrink_min = -.035
    m.collision_settings.collision_quality = 3; m.collision_settings.distance_min = .012; m.collision_settings.use_self_collision = False
    m.point_cache.frame_start = 1; m.point_cache.frame_end = 60
    for fr in range(1, 61): S.frame_set(fr)
    e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
    co = np.array([tuple(p.co) for p in e.vertices])/K
    G = np.zeros((2, NY+1, NX+1, 3), 'f4')
    for a, side in enumerate((1, -1)):
        for j in range(NY+1):
            for i in range(NX+1): G[a, j, i] = co[vid(side, i, j)]
    return G
G = run(False)
np.savez_compressed(out + '/pack.npz', closed=G)
print('z', G[0,...,2].min(), G[0,...,2].max(), 'x', G[...,0].min(), G[...,0].max(), 'y', G[...,1].min(), G[...,1].max(), np.isnan(G).any())
