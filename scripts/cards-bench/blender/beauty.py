"""Properly renders card art: every design in every finish, path traced.

blender -b --python beauty.py -- test <design> <finish> <out.png> [RRGGBB]      a whole card with a number in it, to judge the look
blender -b --python beauty.py -- card <design> <finish> ...pairs                 the layers the app uses -> work/beauty/<design>-<finish>-*.npy
Geometry comes from plates.py. Units: 1000 card pixels = 1 m.
"""
import math, os, sys, time
import bpy, numpy as np
from mathutils import Vector, Matrix
ARGS = sys.argv[sys.argv.index('--')+1:]; sys.argv = [sys.argv[0], '--', 'none']
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); sys.dont_write_bytecode = True
import plates as P
SRC = os.path.abspath(HERE + '/../../../../source'); WORK = SRC + '/work/'; OUT = WORK + 'beauty/'; os.makedirs(OUT, exist_ok=True)
K = .001
def lin(h):
    h = h.lstrip('#'); return tuple((int(h[i:i+2], 16)/255)**2.2 for i in (0, 2, 4))
def mix(a, b, t): return tuple(x+(y-x)*t for x, y in zip(a, b))
WHITE, BLACK = (1, 1, 1), (0, 0, 0)

# ================================================================ materials
class N:
    """Small helper for writing node trees."""
    def __init__(s, name):
        s.m = bpy.data.materials.new(name); s.m.use_nodes = True; s.t = s.m.node_tree; s.t.nodes.clear(); s.L = s.t.links
    def n(s, kind, **k):
        x = s.t.nodes.new('ShaderNode'+kind)
        for a, b in k.items(): setattr(x, a, b)
        return x
    def put(s, sock, v):
        if hasattr(v, 'links') or hasattr(v, 'is_output'): s.L.new(v, sock)
        else: sock.default_value = (*v, 1) if isinstance(v, tuple) and len(v) == 3 and len(sock.default_value) == 4 else v
    def math(s, op, a, b=None, c=None, clamp=False):
        x = s.n('Math', operation=op, use_clamp=clamp)
        for i, v in enumerate((a, b, c)):
            if v is not None: s.put(x.inputs[i], v)
        return x.outputs[0]
    def pos(s): return s.n('NewGeometry').outputs['Position']
    def xyz(s, v): x = s.n('SeparateXYZ'); s.L.new(v, x.inputs[0]); return x.outputs
    def map(s, v, scale, loc=(0, 0, 0), rot=(0, 0, 0)): x = s.n('Mapping'); s.L.new(v, x.inputs[0]); x.inputs['Scale'].default_value = scale; x.inputs['Location'].default_value = loc; x.inputs['Rotation'].default_value = rot; return x.outputs[0]
    def noise(s, v, scale, detail=4, rough=.55, dist=0): x = s.n('TexNoise'); s.L.new(v, x.inputs['Vector']); x.inputs['Scale'].default_value = scale; x.inputs['Detail'].default_value = detail; x.inputs['Roughness'].default_value = rough; x.inputs['Distortion'].default_value = dist; return x.outputs[0]
    def ramp(s, f, stops, mode='LINEAR'):
        x = s.n('ValToRGB'); s.L.new(f, x.inputs[0]); r = x.color_ramp; r.interpolation = mode
        while len(r.elements) < len(stops): r.elements.new(.5)
        for e, (p, c) in zip(r.elements, stops): e.position = p; e.color = (*c, 1) if len(c) == 3 else c
        return x.outputs[0]
    def mixc(s, f, a, b, mode='MIX'):
        x = s.n('Mix', data_type='RGBA', blend_type=mode); s.put(x.inputs[0], f); s.put(x.inputs[6], a); s.put(x.inputs[7], b); return x.outputs[2]
    def bump(s, h, k, dist=.002, normal=None): x = s.n('Bump'); s.L.new(h, x.inputs['Height']); x.inputs['Strength'].default_value = k; x.inputs['Distance'].default_value = dist; 
    def bumpn(s, h, k, dist=.002): x = s.n('Bump'); s.L.new(h, x.inputs['Height']); x.inputs['Strength'].default_value = k; x.inputs['Distance'].default_value = dist; return x.outputs[0]
    def bsdf(s, **k):
        b = s.n('BsdfPrincipled'); names = {'col': 'Base Color', 'metal': 'Metallic', 'rough': 'Roughness', 'coat': 'Coat Weight', 'coatr': 'Coat Roughness', 'nrm': 'Normal', 'cnrm': 'Coat Normal', 'emit': 'Emission Color', 'es': 'Emission Strength', 'trans': 'Transmission Weight', 'ior': 'IOR', 'aniso': 'Anisotropic', 'film': 'Thin Film Thickness', 'filmi': 'Thin Film IOR', 'sheen': 'Sheen Weight', 'tint': 'Specular Tint', 'spec': 'Specular IOR Level'}
        for a, v in k.items(): s.put(b.inputs[names[a]], v)
        return b.outputs[0]
    def out(s, sh, vol=None):
        o = s.n('OutputMaterial'); s.L.new(sh, o.inputs[0]); 
        if vol: s.L.new(vol, o.inputs[1])
        return s.m
def metal(name, col, rough=.18, brushed=0, worn=.35):
    """Polished metal that has been handled: roughness wanders, hair scratches catch the light."""
    s = N(name); p = s.pos(); g = s.noise(p, 9, 5); fine = s.noise(s.map(p, (420, 9, 40) if brushed == 1 else (9, 420, 40)), 1, 3) if brushed else s.noise(p, 260, 2)
    r = s.math('ADD', rough, s.math('MULTIPLY', s.math('SUBTRACT', g, .5), worn*rough*2)); r = s.math('ADD', r, s.math('MULTIPLY', s.math('SUBTRACT', fine, .5), .16 if brushed else .04), clamp=True)
    c = s.mixc(s.math('MULTIPLY', g, .35), col, mix(col, BLACK, .45))
    return s.out(s.bsdf(col=c, metal=1.0, rough=r, nrm=s.bumpn(fine, .10 if brushed else .03, .0006)))
def lacquer(name, col, rough=.32, flake=0.0, coat=1.0, metalness=0.0):
    """Deep paint under clear coat; flake adds the sparkle of car paint."""
    s = N(name); p = s.pos(); k = dict(col=col, metal=metalness, rough=rough, coat=coat, coatr=.05, cnrm=s.bumpn(s.noise(p, 3.5, 2), .06, .004))
    if flake:
        v = s.n('TexVoronoi'); s.L.new(p, v.inputs['Vector']); v.inputs['Scale'].default_value = 900; w = s.n('NormalMap'); s.L.new(v.outputs['Color'], w.inputs['Color']); w.space = 'WORLD'; w.inputs['Strength'].default_value = flake
        # world-space flakes: a random lean around the surface normal
        g = s.n('NewGeometry'); vm = s.n('VectorMath', operation='MULTIPLY_ADD'); s.L.new(v.outputs['Color'], vm.inputs[0]); vm.inputs[1].default_value = (flake, flake, flake); vm.inputs[2].default_value = (-flake/2,)*3
        ad = s.n('VectorMath', operation='ADD'); s.L.new(vm.outputs[0], ad.inputs[0]); s.L.new(g.outputs['Normal'], ad.inputs[1]); nz = s.n('VectorMath', operation='NORMALIZE'); s.L.new(ad.outputs[0], nz.inputs[0]); k['nrm'] = nz.outputs[0]; k['metal'] = max(metalness, .75); k['rough'] = .30
    return s.out(s.bsdf(**k))
def stone(name, a, b, vein, rough=.5, coat=.35):
    s = N(name); p = s.pos(); n = s.noise(p, 3.2, 8, .6, .8); v = s.math('ABSOLUTE', s.math('SUBTRACT', s.noise(p, 1.7, 7, .62, 1.6), .5)); c = s.mixc(s.math('MULTIPLY', n, 1.0), a, b)
    f = s.ramp(v, [(0, WHITE), (.007, BLACK)]); c = s.mixc(f, c, vein); gr = s.noise(p, 90, 4)
    return s.out(s.bsdf(col=s.mixc(s.math('MULTIPLY', gr, .3), c, mix(a, BLACK, .5)), rough=rough, coat=coat, coatr=.12, nrm=s.bumpn(gr, .25, .002)))
def paper(name, col): s = N(name); p = s.pos(); f = s.noise(s.map(p, (180, 60, 60)), 1, 5); return s.out(s.bsdf(col=s.mixc(s.math('MULTIPLY', f, .22), col, mix(col, BLACK, .5)), rough=.85, nrm=s.bumpn(f, .35, .0012), sheen=.2))
def light(name, col, k): s = N(name); e = s.n('Emission'); s.put(e.inputs[0], col); e.inputs[1].default_value = k; return s.out(e.outputs[0])

# ---- what only some finishes have at the back of the window
def dusk(name):
    """A city sky just after sunset: warm at the roofs, violet, then deep blue with a few stars."""
    s = N(name); p = s.pos(); x, y, _ = s.xyz(p); u = s.math('ADD', s.math('MULTIPLY', y, 1.25), .42); n = s.noise(s.map(p, (1.4, 5.5, 1)), 2.2, 6, .6, .8); u = s.math('ADD', u, s.math('MULTIPLY', s.math('SUBTRACT', n, .5), .16)); c = s.ramp(u, [(0, (1.0, .34, .10)), (.22, (1.0, .16, .22)), (.42, (.46, .05, .42)), (.64, (.085, .030, .30)), (1, (.012, .012, .085))]); st = s.n('TexVoronoi'); s.L.new(p, st.inputs['Vector']); st.inputs['Scale'].default_value = 38; d = s.ramp(st.outputs['Distance'], [(0, (3, 3, 3.6)), (.05, BLACK)]); hi = s.ramp(u, [(.55, BLACK), (.8, WHITE)]); return s.out(s.bsdf(col=(.004, .003, .012), rough=.4, emit=s.mixc(1.0, c, s.mixc(1.0, d, hi, 'MULTIPLY'), 'ADD'), es=.95))
def prism(name):
    """Cut foil: a white mirror whose colour turns with the angle of every groove."""
    s = N(name); p = s.pos(); g = s.n('NewGeometry'); nx, ny, _ = s.xyz(g.outputs['Normal']); x, y, _ = s.xyz(p); r = s.math('SQRT', s.math('ADD', s.math('POWER', x, 2), s.math('POWER', s.math('SUBTRACT', y, .14), 2))); hue = s.math('FRACT', s.math('ADD', s.math('ADD', s.math('MULTIPLY', r, 1.25), s.math('MULTIPLY', nx, .9)), s.math('ADD', s.math('MULTIPLY', ny, .7), s.math('MULTIPLY', s.math('ADD', x, y), .55))))
    h = s.n('HueSaturation'); h.inputs['Color'].default_value = (1, .06, .10, 1); s.L.new(s.math('FRACT', s.math('ADD', hue, .5)), h.inputs['Hue']); c = s.mixc(.30, h.outputs[0], (.95, .96, 1)); gr = s.n('TexWave', wave_type='RINGS', rings_direction='Z'); s.L.new(s.map(p, (1, 1, 1), (0, -.14, 0)), gr.inputs['Vector']); gr.inputs['Scale'].default_value = 90
    return s.out(s.bsdf(col=c, metal=1.0, rough=.16, nrm=s.bumpn(gr.outputs[1], .22, .0012)))
def nebula(name, team):
    s = N(name); p = s.pos(); w = s.map(p, (1, 1, 1)); a = s.noise(w, 2.6, 9, .60, 1.4); b = s.noise(s.map(p, (1, 1, 1), (3, 1, 5)), 4.2, 8, .62, 2.0); c = s.noise(s.map(p, (1, 1, 1), (8, 4, 2)), 9, 6, .6, 1)
    col = s.ramp(a, [(.32, (.002, .002, .012)), (.50, (.030, .012, .14)), (.62, (.30, .03, .42)), (.74, (1.0, .22, .50)), (.88, (1.0, .80, .62))]); cy = s.ramp(b, [(.46, BLACK), (.60, (.0, .16, .34)), (.76, (.12, .85, 1.0))]); col = s.mixc(1.0, col, cy, 'ADD'); col = s.mixc(.85, col, s.ramp(c, [(.30, (.08,)*3), (.70, (1.6,)*3)]), 'MULTIPLY')
    st = s.n('TexVoronoi'); s.L.new(p, st.inputs['Vector']); st.inputs['Scale'].default_value = 58; d = s.ramp(st.outputs['Distance'], [(0, (9, 9.5, 10)), (.055, BLACK)]); pick = s.math('GREATER_THAN', s.xyz(st.outputs['Color'])[0], .62); st2 = s.n('TexVoronoi'); s.L.new(p, st2.inputs['Vector']); st2.inputs['Scale'].default_value = 150; d2 = s.ramp(st2.outputs['Distance'], [(0, (2.4, 2.6, 3)), (.09, BLACK)]); pk2 = s.math('GREATER_THAN', s.xyz(st2.outputs['Color'])[1], .70)
    e = s.mixc(1.0, col, s.mixc(pick, BLACK, d), 'ADD'); e = s.mixc(1.0, e, s.mixc(pk2, BLACK, d2), 'ADD')
    return s.out(s.bsdf(col=(.004, .004, .010), rough=.18, coat=1.0, coatr=.03, emit=e, es=1.05))
def glass(name, hues, seed):
    """Leaded stained glass with daylight behind it."""
    s = N(name); p = s.map(s.pos(), (1, 1, 0), (seed*1.7, seed*.9, 0)); v = s.n('TexVoronoi'); s.L.new(p, v.inputs['Vector']); v.inputs['Scale'].default_value = 7.2; e = s.n('TexVoronoi', feature='DISTANCE_TO_EDGE'); s.L.new(p, e.inputs['Vector']); e.inputs['Scale'].default_value = 7.2
    rnd = s.xyz(v.outputs['Color'])[0]; c = s.ramp(rnd, [(i/len(hues), h) for i, h in enumerate(hues)], 'CONSTANT'); w = s.noise(p, 26, 5, .6, 1.2); b = s.noise(p, 90, 3); x, y, _ = s.xyz(s.pos()); r2 = s.math('ADD', s.math('POWER', s.math('SUBTRACT', x, .06), 2), s.math('POWER', s.math('SUBTRACT', y, .20), 2)); day = s.math('ADD', .20, s.math('MULTIPLY', s.math('EXPONENT', s.math('MULTIPLY', r2, -7.5)), 2.3)); k = s.math('MULTIPLY', day, s.math('ADD', .45, s.math('MULTIPLY', w, 1.1)))
    gl = s.bsdf(col=s.mixc(.75, c, BLACK), rough=.06, coat=1.0, coatr=.02, emit=c, es=k, nrm=s.bumpn(s.math('ADD', w, s.math('MULTIPLY', b, .2)), .55, .006)); dome = s.ramp(e.outputs[0], [(0, (0, 0, 0)), (.022, (1, 1, 1))]); lead = s.bsdf(col=(.16, .15, .14), metal=1.0, rough=.42, nrm=s.bumpn(dome, .9, .010)); m = s.n('MixShader'); s.L.new(s.math('LESS_THAN', e.outputs[0], .020), m.inputs[0]); s.L.new(gl, m.inputs[1]); s.L.new(lead, m.inputs[2]); return s.out(m.outputs[0])
def molten(name):
    """Black crust over lava: hottest in the lowest places."""
    s = N(name); p = s.pos(); _, _, z = s.xyz(p); w = s.noise(p, 5, 6, .6, 1.2); q = s.n('VectorMath', operation='MULTIPLY_ADD'); d = s.n('TexNoise'); s.L.new(p, d.inputs['Vector']); d.inputs['Scale'].default_value = 4; s.L.new(d.outputs['Color'], q.inputs[0]); q.inputs[1].default_value = (.22,)*3; s.L.new(p, q.inputs[2]); e = s.n('TexVoronoi', feature='DISTANCE_TO_EDGE'); s.L.new(q.outputs[0], e.inputs['Vector']); e.inputs['Scale'].default_value = 7
    crack = s.ramp(e.outputs[0], [(0, WHITE), (.035, (.55,)*3), (.13, BLACK)]); low = s.ramp(s.math('MULTIPLY', z, 1000/40), [(0, WHITE), (.55, BLACK)]); heat = s.math('MULTIPLY', s.math('ADD', s.xyz(crack)[0], s.math('MULTIPLY', s.math('SUBTRACT', w, .52), 1.1)), s.math('ADD', .16, s.xyz(low)[0]), clamp=True); col = s.ramp(heat, [(0, BLACK), (.12, (.16, .004, .0)), (.38, (1.0, .09, .004)), (.70, (1.0, .42, .04)), (1.0, (1.0, .86, .42))]); rk = s.noise(p, 34, 7, .65)
    return s.out(s.bsdf(col=s.mixc(rk, (.010, .008, .008), (.055, .045, .042)), rough=s.math('ADD', .42, s.math('MULTIPLY', rk, .35)), nrm=s.bumpn(rk, .8, .010), emit=col, es=7.0))
def spiral(name):
    """Apex: gold turned on a lathe into a spiral that throws colour."""
    s = N(name); x, y, _ = s.xyz(s.pos()); y = s.math('SUBTRACT', y, .14); a = s.math('ARCTAN2', y, x); r = s.math('SQRT', s.math('ADD', s.math('POWER', x, 2), s.math('POWER', y, 2))); ph = s.math('SUBTRACT', s.math('MULTIPLY', a, 9), s.math('MULTIPLY', s.math('LOGARITHM', s.math('MAXIMUM', r, .01), 2.71828), 13)); g = s.math('ADD', .5, s.math('MULTIPLY', s.math('SINE', ph), .5)); h = s.n('HueSaturation'); h.inputs['Color'].default_value = (1, .10, .08, 1); s.L.new(s.math('FRACT', s.math('ADD', s.math('ADD', s.math('MULTIPLY', a, .31831), s.math('MULTIPLY', r, 1.4)), 3.0)), h.inputs['Hue'])
    c = s.mixc(s.math('MULTIPLY', s.math('POWER', g, 2.2), .72), (1.0, .56, .14), h.outputs[0]); fine = s.n('TexWave', wave_type='RINGS', rings_direction='Z'); s.L.new(s.map(s.pos(), (1, 1, 1), (0, -.14, 0)), fine.inputs['Vector']); fine.inputs['Scale'].default_value = 120; return s.out(s.bsdf(col=c, metal=1.0, rough=.15, nrm=s.bumpn(s.math('ADD', s.math('MULTIPLY', g, 1.0), s.math('MULTIPLY', fine.outputs[1], .08)), .55, .008)))
def kintsugi(name):
    """Black 1/1: piano lacquer, broken once and mended with gold."""
    s = N(name); p = s.pos(); q = s.n('VectorMath', operation='MULTIPLY_ADD'); d = s.n('TexNoise'); s.L.new(p, d.inputs['Vector']); d.inputs['Scale'].default_value = 3.2; d.inputs['Detail'].default_value = 6; s.L.new(d.outputs['Color'], q.inputs[0]); q.inputs[1].default_value = (.36,)*3; s.L.new(p, q.inputs[2]); e = s.n('TexVoronoi', feature='DISTANCE_TO_EDGE'); s.L.new(q.outputs[0], e.inputs['Vector']); e.inputs['Scale'].default_value = 3.1; w = s.math('ADD', .004, s.math('MULTIPLY', s.noise(p, 12, 3), .014)); on = s.math('LESS_THAN', e.outputs[0], w); dust = s.n('TexVoronoi'); s.L.new(p, dust.inputs['Vector']); dust.inputs['Scale'].default_value = 170; dk = s.math('MULTIPLY', s.math('LESS_THAN', dust.outputs['Distance'], .10), s.math('GREATER_THAN', s.xyz(dust.outputs['Color'])[0], .82)); gold = s.bsdf(col=(1.0, .60, .20), metal=1.0, rough=.20, nrm=s.bumpn(s.noise(p, 60, 4), .5, .004)); lac = s.bsdf(col=(.0025, .0025, .003), rough=.10, coat=1.0, coatr=.02); m = s.n('MixShader'); s.L.new(s.math('MAXIMUM', on, dk), m.inputs[0]); s.L.new(lac, m.inputs[1]); s.L.new(gold, m.inputs[2]); return s.out(m.outputs[0])
def gem(name, col, ior, dens, disp=False):
    s = N(name); b = s.n('BsdfGlass' if not disp else 'BsdfGlass'); b.inputs['Color'].default_value = (*mix(col, WHITE, .35), 1); b.inputs['Roughness'].default_value = 0; b.inputs['IOR'].default_value = ior; v = s.n('VolumeAbsorption'); v.inputs['Color'].default_value = (*col, 1); v.inputs['Density'].default_value = dens; return s.out(b.outputs[0], v.outputs[0])

def stone_cut(name, col, ior, dens, hi=WHITE):
    """A cut stone: you look through the facets, colour deepens with the glass you look through, and the foil behind throws it back."""
    s = N(name); g = s.n('BsdfGlass'); g.inputs['Color'].default_value = (*mix(col, WHITE, .55), 1); g.inputs['Roughness'].default_value = .0; g.inputs['IOR'].default_value = ior; gl = s.n('BsdfGlossy'); gl.inputs['Color'].default_value = (*hi, 1); gl.inputs['Roughness'].default_value = .02; fr = s.n('Fresnel'); fr.inputs['IOR'].default_value = ior; m = s.n('MixShader'); s.L.new(s.math('MULTIPLY', fr.outputs[0], 1.15, clamp=True), m.inputs[0]); s.L.new(g.outputs[0], m.inputs[1]); s.L.new(gl.outputs[0], m.inputs[2]); v = s.n('VolumeAbsorption'); v.inputs['Color'].default_value = (*col, 1); v.inputs['Density'].default_value = dens; return s.out(m.outputs[0], v.outputs[0])
def foil_back(name, col, hue=0.0, own=.0):
    """What sits behind a stone: crumpled foil, so every facet finds something bright to show."""
    s = N(name); p = s.pos(); v = s.n('TexVoronoi'); s.L.new(p, v.inputs['Vector']); v.inputs['Scale'].default_value = 9; c = col
    if hue: h = s.n('HueSaturation'); h.inputs['Color'].default_value = (1, .25, .3, 1); s.L.new(s.xyz(v.outputs['Color'])[0], h.inputs['Hue']); c = s.mixc(1-hue, h.outputs[0], WHITE)
    g = s.n('NewGeometry'); vm = s.n('VectorMath', operation='MULTIPLY_ADD'); s.L.new(v.outputs['Color'], vm.inputs[0]); vm.inputs[1].default_value = (1.5,)*3; vm.inputs[2].default_value = (-.75,)*3; ad = s.n('VectorMath', operation='ADD'); s.L.new(vm.outputs[0], ad.inputs[0]); s.L.new(g.outputs['Normal'], ad.inputs[1]); nz = s.n('VectorMath', operation='NORMALIZE'); s.L.new(ad.outputs[0], nz.inputs[0]); sp = s.xyz(v.outputs['Color'])[1]; x, y, _ = s.xyz(p); r2 = s.math('ADD', s.math('POWER', x, 2), s.math('POWER', s.math('SUBTRACT', y, .17), 2)); k = s.math('MULTIPLY', s.math('MULTIPLY', s.math('POWER', sp, 2.0), own), s.math('EXPONENT', s.math('MULTIPLY', r2, -5.0))); return s.out(s.bsdf(col=c, metal=1.0, rough=.12, nrm=nz.outputs[0], emit=c, es=k))
def corona(name):
    s = N(name); x, y, _ = s.xyz(s.pos()); y = s.math('SUBTRACT', y, .152); r = s.math('SQRT', s.math('ADD', s.math('POWER', x, 2), s.math('POWER', y, 2))); u = s.n('CombineXYZ'); s.L.new(s.math('DIVIDE', x, r), u.inputs[0]); s.L.new(s.math('DIVIDE', y, r), u.inputs[1]); s.L.new(s.math('MULTIPLY', r, 1.1), u.inputs[2]); fl = s.noise(u.outputs[0], 3.4, 8, .62, .6); fall = s.math('EXPONENT', s.math('MULTIPLY', s.math('SUBTRACT', r, .31), -10.5)); k = s.math('MULTIPLY', fall, s.math('POWER', s.math('MULTIPLY', fl, 1.7), 4)); c = s.ramp(s.math('MULTIPLY', k, .5, clamp=True), [(0, (.012, .006, .035)), (.18, (.16, .05, .55)), (.45, (.75, .30, 1.0)), (.75, (1, .66, .42)), (1, (1, .93, .82))]); st = s.n('TexVoronoi'); s.L.new(s.pos(), st.inputs['Vector']); st.inputs['Scale'].default_value = 60; d = s.ramp(st.outputs['Distance'], [(0, (3, 3, 3.4)), (.05, BLACK)]); return s.out(s.bsdf(col=(.004, .003, .009), rough=.2, coat=1.0, coatr=.04, emit=s.mixc(1.0, c, d, 'ADD'), es=1.25))

# ================================================================ looks
GOLD, GOLDP, ROSE, STEEL, CHROME = lin('#ffbe5c'), lin('#ffd48a'), lin('#f0b49c'), lin('#c9ced8'), lin('#eef1f6')
SET_COL = {'pinstripe': None, 'rings': '#ffb84a', 'circuit': None, 'monolith': '#ffd9a0', 'halo': '#ffb347', 'wave': '#ff4a36', 'city': '#ffbf73', 'boom': '#ff5a1f', 'milestone': '#ffc56b', 'rookie': None, 'duo': '#cfe8ff', 'holiday': '#ffe2b0', 'multiplier': None, 'moment': '#ffb04a'}
TIERS = {'bronze': ('#93471f', '#3c1b0c', .27), 'silver': ('#dfe5ee', '#4c5562', .13), 'gold': ('#ffba4d', '#6b430e', .15)}
STONES = {'emerald': ('#18d884', 1.45, 5, GOLD), 'sapphire': ('#2f6bff', 1.50, 5, CHROME), 'amethyst': ('#9a45ff', 1.45, 5, ROSE)}
def tier_look(f):
    M = {}
    if f in TIERS:
        c, dk, ro = TIERS[f]; c, dk = lin(c), lin(dk); M = dict(front=lacquer('front', tuple(x*.16 for x in dk), flake=.10), trim=metal('trim', mix(c, WHITE, .10), .09), itrim=metal('itrim', c, .13), body=metal('body', c, ro), alt=metal('alt', dk, .3)); g = c
    elif f in STONES:
        c, i, de, tr = STONES[f]; c = lin(c); M = dict(front=lacquer('front', tuple(x*.045+.002 for x in c), flake=.10), trim=metal('trim', tr, .09), itrim=metal('itrim', tr, .11), body=stone_cut('body', c, i, de), alt=metal('alt', tr, .2), back=foil_back('back', mix(c, WHITE, .25), 0, 1.5)); g = c
    elif f == 'diamond': M = dict(front=lacquer('front', (.010, .012, .017), flake=.12), trim=metal('trim', CHROME, .05), itrim=metal('itrim', CHROME, .07), body=stone_cut('body', (.86, .94, 1), 2.1, 2), alt=metal('alt', CHROME, .1), back=foil_back('back', (.30, .34, .42), .50, .16)); g = (.70, .88, 1)
    else: M = dict(front=lacquer('front', (.0035, .0025, .007), flake=.09), trim=metal('trim', GOLDP, .08), itrim=metal('itrim', GOLDP, .11), body=corona('body'), alt=lacquer('alt', (.0012, .001, .002), .05)); g = (.62, .28, 1)
    M['glow'] = light('glow', g, 1.6 if f == 'diamond' else 9); M['glowcol'] = g; return M
MOMENTS = {'highlight': ('#2aa9dd', CHROME, (.25, .80, 1)), 'signature': ('#d08a2a', GOLD, (1, .56, .14)), 'historic': (None, GOLD, (1, .70, .30))}
def look(d, f, T, T2):
    if d in ('metal', 'gem', 'diamond', 'eclipse'): return tier_look(f)
    if d == 'moment':
        c, tr, g = MOMENTS[f]; return dict(front=lacquer('front', (.006, .0065, .009), flake=.08), trim=metal('trim', tr, .10), itrim=metal('itrim', tr, .12), body=metal('body', lin(c), .20) if c else kintsugi('body'), alt=lacquer('alt', (.004, .004, .006), .15), glow=light('glow', g, 10), glowcol=g)
    """Materials for each part. T and T2 are the team colours (or black/white while the team's share of the light is measured)."""
    M = {}; base = f == 'base'; g = SET_COL.get(d); glow = lin(g) if g else tuple(x*1.25+.10*(sum(T)+.02) for x in T)
    dark = lambda t, k=.10: tuple(x*k for x in t)
    if base:
        M['front'] = lacquer('front', dark(T, .17), flake=.12); M['trim'] = metal('trim', CHROME, .16); M['itrim'] = metal('itrim', STEEL, .24, 2)
        M['body'] = lacquer('body', dark(T, .80), .30, metalness=.65, coat=.7); M['alt'] = lacquer('alt', (.012, .012, .015), .35)
        if d == 'rings': M.update(trim=metal('trim', GOLD, .15), itrim=metal('itrim', GOLD, .2), body=metal('body', mix(dark(T, .7), (.03, .05, .16), .4), .27, 0))
        if d == 'halo': M.update(front=lacquer('front', dark(T, .10), flake=.09), trim=metal('trim', GOLD, .12), itrim=metal('itrim', GOLD, .16), body=metal('body', dark(T, .55), .26))
        if d == 'circuit': M.update(front=lacquer('front', dark(T, .07), flake=.07), body=lacquer('body', dark(T, .16), .30, metalness=.4), itrim=metal('itrim', STEEL, .28))
        if d == 'monolith': M.update(front=stone('front', (.030, .029, .031), (.060, .058, .060), (.26, .19, .10), .28, .9), body=stone('body', dark(T, .40), dark(T, .85), dark(T, 1.0), .30, .8), alt=stone('alt', (.030, .028, .028), (.075, .070, .068), (.20, .16, .11), .4, .5), trim=metal('trim', lin('#b08a52'), .3, 1), itrim=metal('itrim', lin('#b08a52'), .3))
        if d == 'wave': M.update(front=lacquer('front', dark(T, .10), flake=.08), body=lacquer('body', dark(T, .55), .38, metalness=.35, coat=.6), alt=lacquer('alt', (.50, .45, .35), .42, coat=.5), trim=metal('trim', GOLD, .16), itrim=metal('itrim', GOLD, .16))
        if d == 'city': M.update(front=lacquer('front', (.012, .010, .030), flake=.08), back=dusk('back'), body=lacquer('body', (.010, .007, .030), .35, metalness=.4, coat=.5), alt=lacquer('alt', (.008, .007, .018), .4), trim=metal('trim', lin('#ff7ad0'), .18), itrim=metal('itrim', lin('#ff7ad0'), .22))
        if d == 'boom': M.update(front=lacquer('front', (.010, .006, .010), .25), body=lacquer('body', lin('#ffc814'), .42, coat=.5), alt=lacquer('alt', (.016, .004, .012), .4), trim=lacquer('trim', lin('#ff2a14'), .3), itrim=lacquer('itrim', lin('#ff3a18'), .38, coat=.5))
        if d == 'milestone': M.update(front=stone('front', (.012, .012, .015), (.035, .034, .040), (.55, .40, .16), .16, 1.0), body=metal('body', (.030, .060, .26), .30, 1), alt=stone('alt', (.62, .59, .54), (.80, .77, .72), (.40, .30, .16), .3, .6), trim=metal('trim', GOLD, .14), itrim=metal('itrim', GOLD, .18))
        if d == 'rookie': M.update(front=lacquer('front', dark(T, .24), flake=.13), body=metal('body', mix(STEEL, T, .55), .22, 1), alt=lacquer('alt', (.012, .012, .016), .3), trim=metal('trim', GOLD, .14), itrim=metal('itrim', GOLD, .16)); glow = T
        if d == 'duo': M.update(front=lacquer('front', (.010, .010, .013), flake=.07), body=lacquer('body', dark(T, .55), .32, metalness=.6, coat=.7), alt=lacquer('alt', dark(T2, .55), .32, metalness=.6, coat=.7), trim=metal('trim', CHROME, .12), itrim=metal('itrim', CHROME, .12))
        if d == 'holiday': M.update(front=lacquer('front', (.20, .006, .012), flake=.12), body=lacquer('body', (.006, .085, .040), .36, metalness=.45, coat=.7), alt=paper('alt', (.86, .90, .97)), trim=metal('trim', GOLD, .14), itrim=metal('itrim', GOLD, .16))
        if d == 'multiplier': M.update(front=lacquer('front', (.010, .010, .013), flake=.06), body=metal('body', (.050, .052, .060), .30, 1), alt=metal('alt', (.10, .10, .115), .28), trim=metal('trim', STEEL, .18), itrim=metal('itrim', STEEL, .22)); glow = T
        if d in ('circuit',): glow = T
    else:
        blk = lacquer('front', (.0065, .0065, .008), flake=.05); M['front'] = blk; M['alt'] = lacquer('alt', (.010, .010, .013), .3)
        if f == 'chrome': M.update(front=metal('front', (.055, .058, .066), .24, 1), trim=metal('trim', CHROME, .08), itrim=metal('itrim', CHROME, .10), body=metal('body', mix(tuple(x*1.3 for x in T), CHROME, .16), .11), alt=metal('alt', mix(STEEL, T, .5), .18)); glow = mix(T, WHITE, .35)
        if f == 'prism': M.update(trim=metal('trim', CHROME, .08), itrim=metal('itrim', CHROME, .08), body=prism('body'), alt=metal('alt', (.30, .31, .35), .2)); glow = (.75, .88, 1)
        if f == 'etch': M.update(front=lacquer('front', (.006, .006, .008), flake=.12), trim=metal('trim', mix(T, WHITE, .12), .13), itrim=metal('itrim', mix(T, WHITE, .10), .14), body=metal('body', mix(T, BLACK, .10), .17), alt=metal('alt', (.03, .03, .036), .2)); glow = T
        if f == 'glass': M.update(front=lacquer('front', (.012, .009, .006), .35), trim=metal('trim', GOLD, .22), itrim=metal('itrim', (.10, .085, .065), .4), body=glass('body', [T, T2, lin('#1fa7c9'), T, lin('#ffae1a'), T2, lin('#d8322c'), T, lin('#f3e2b4'), T2], sum(map(ord, d)) % 9), alt=metal('alt', (.10, .085, .065), .4)); glow = (1, .78, .42)
        if f == 'nebula': M.update(front=lacquer('front', (.010, .007, .024), flake=.09), trim=metal('trim', lin('#cfcaff'), .10), itrim=metal('itrim', lin('#b9b2ff'), .14), body=nebula('body', T), alt=lacquer('alt', (.008, .008, .022), .2)); glow = (.62, .45, 1)
        if f == 'gold': M.update(trim=metal('trim', GOLD, .11), itrim=metal('itrim', GOLD, .15), body=metal('body', lin('#c67b22'), .24, 0), alt=metal('alt', lin('#8a5312'), .26)); glow = (1, .40, .06)
        if f == 'molten': M.update(front=stone('front', (.010, .008, .008), (.030, .024, .022), (.22, .035, .004), .45, .3), trim=metal('trim', lin('#e0782e'), .24), itrim=metal('itrim', (.12, .075, .055), .4), body=molten('body'), alt=stone('alt', (.010, .008, .008), (.032, .026, .024), (.30, .04, .004), .6, .1)); glow = (1, .22, .02)
        if f == 'apex': M.update(front=lacquer('front', (.016, .010, .004), flake=.12), trim=metal('trim', GOLDP, .07), itrim=metal('itrim', GOLDP, .09), body=spiral('body'), alt=metal('alt', lin('#c98a2c'), .18)); glow = (1, .72, .30)
        if f == 'black': M.update(front=lacquer('front', (.0018, .0018, .0022), .06), trim=metal('trim', GOLD, .10), itrim=metal('itrim', GOLD, .13), body=kintsugi('body'), alt=lacquer('alt', (.003, .003, .0035), .08)); glow = (1, .60, .20)
    M['glow'] = light('glow', glow, {'boom': 1.6, 'city': 7, 'holiday': 9}.get(d, 11) if f != 'black' else 5); M['glowcol'] = glow
    return M

# ================================================================ the scene
TOPZ = P.TOP*K
def build(d):
    P.reset(1400, 1000) if d == 'moment' else P.reset(1000, 1400)
    P.ALL[d](); S = bpy.context.scene; bpy.context.view_layer.update()
    root = bpy.data.objects.new('root', None); S.collection.objects.link(root); root.scale = (K, K, K)
    for o in P.objs:
        o.parent = root; zs = [c[2]+o.location.z for c in o.bound_box]; hi, lo = max(zs), min(zs); cls = o['cls']
        o['layer'] = 'front' if hi > P.TOP-1.5 and cls in ('frame', 'trim') else 'in'
        o['back'] = cls == 'body' and hi < 1 and lo < -10
        o['part'] = {'body': 'body', 'glow': 'glow', 'frame': 'front' if o['layer'] == 'front' else 'alt', 'trim': 'trim' if o['layer'] == 'front' else 'itrim'}[cls]
    S.world = bpy.data.worlds.new('w'); S.world.use_nodes = True; t = S.world.node_tree; bg = next(n for n in t.nodes if n.type == 'BACKGROUND'); bg.inputs[0].default_value = (.010, .012, .018, 1); bg.inputs[1].default_value = 1
    def area(loc, look, sx, sy, w, col=(1, 1, 1), spread=180):
        l = bpy.data.lights.new('a', 'AREA'); l.shape = 'RECTANGLE'; l.size, l.size_y = sx, sy; l.energy = w; l.color = col; l.spread = math.radians(spread); o = bpy.data.objects.new('a', l); S.collection.objects.link(o); o.location = loc; o.rotation_euler = (Vector(look)-Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); o.visible_camera = False; return o
    # what polished faces see when they look straight out: a graded wall that runs dark, bright, dark on the diagonal
    m = N('wall'); x, y, _ = m.xyz(m.pos()); q = m.math('ADD', m.math('MULTIPLY', x, .55), m.math('MULTIPLY', y, .84)); q = m.math('ADD', m.math('MULTIPLY', q, .26), .5)
    c = m.ramp(q, [(0, (.010,)*3), (.30, (.022, .023, .028)), (.43, (.07,)*3), (.505, (.50, .49, .47)), (.545, (.62, .61, .59)), (.60, (.12,)*3), (.70, (.045,)*3), (.80, (.34, .34, .35)), (.90, (.80, .79, .77)), (1, (.20,)*3)]); e = m.n('Emission'); m.L.new(c, e.inputs[0]); e.inputs[1].default_value = 1.15
    bpy.ops.mesh.primitive_plane_add(size=6, location=(0, 0, 4.9)); w_ = bpy.context.object; w_.data.materials.append(m.out(e.outputs[0])); w_.visible_camera = False; w_.visible_diffuse = False; w_.visible_shadow = False
    # lamps for the edges: tall and warm on the left, thin and cool on the right, a bright bar overhead, a low warm kick
    area((-1.5, .9, 1.0), (0, .05, 0), .30, 1.7, 9, (1, .94, .86)); d in ('gem', 'diamond') or area((1.5, .2, .8), (0, .05, 0), .07, 1.7, 5, (.78, .89, 1));   # in a stone it shows as a hard white square
    area((-.25, 1.9, .75), (0, .2, 0), 2.6, .42, 5.5); area((-.3, -1.8, .9), (0, -.2, 0), 2.2, .30, 1.6, (1, .80, .62))
    # the pool of light behind the number: from high in front, so it never shows as a glare
    area((-.55, 1.75, 2.5), (-.02, .19, 0), .70, .70, 9.5, (1, .97, .92), 20)
    # a dark window floor and corners do the rest
    return S
def camera(S, d):
    w, h = (1.4, 1.0) if d == 'moment' else (1.0, 1.4); c = bpy.data.cameras.new('c'); o = bpy.data.objects.new('c', c); S.collection.objects.link(o); S.camera = o; D = 4.6; o.location = (0, 0, D+TOPZ); c.sensor_fit = 'HORIZONTAL'; c.angle = 2*math.atan(w/2/D); c.clip_end = 20; return w, h
def paint(M):
    for o in P.objs: o.data.materials[0] = M.get('back', M['body']) if o['back'] else M[o['part']]
def render(S, w, h, px, spp=160, alpha=False):
    p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'OPTIX'; p.get_devices()
    for x in p.devices: x.use = x.type == 'OPTIX'
    S.render.engine = 'CYCLES'; c = S.cycles; c.device = 'GPU'; c.samples = spp; c.use_adaptive_sampling = True; c.adaptive_threshold = .012; c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'; c.max_bounces = 10; c.glossy_bounces = 6; c.transmission_bounces = 10; c.sample_clamp_indirect = 8; c.caustics_reflective = False; c.time_limit = 60
    S.render.film_transparent = alpha; S.render.resolution_x, S.render.resolution_y = int(w*px), int(h*px); S.render.resolution_percentage = 100; S.view_settings.view_transform = 'Raw'; S.render.image_settings.file_format = 'OPEN_EXR'; S.render.image_settings.color_mode = 'RGBA'; S.render.image_settings.color_depth = '16'; S.render.use_persistent_data = True
    f = OUT + f'tmp{os.getpid()}.exr'; S.render.filepath = f; bpy.ops.render.render(write_still=True); i = bpy.data.images.load(f); a = np.empty(i.size[0]*i.size[1]*4, 'f4'); i.pixels.foreach_get(a); a = a.reshape(i.size[1], i.size[0], 4)[::-1].copy(); bpy.data.images.remove(i); os.remove(f); return a
def bloom(a, s=.012, k=.30, th=1.0):
    """A soft glow round what is brighter than white, as a lens would give."""
    b = np.maximum(a[..., :3]-th, 0); h, w = b.shape[:2]; fy = np.fft.fftfreq(h)[:, None]; fx = np.fft.rfftfreq(w)[None]; r = np.zeros_like(b)
    for q, e in ((s*w, .55), (s*w*3.5, .30), (s*w*9, .15)):
        g = np.exp(-2*(np.pi*q)**2*(fx*fx+fy*fy))
        for c in range(3): r[..., c] += e*np.fft.irfft2(np.fft.rfft2(b[..., c])*g, s=(h, w))
    return a[..., :3] + k*np.maximum(r, 0)
def tone(x): x = np.maximum(x, 0); return np.clip((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14), 0, 1)**(1/2.2)
def png(path, a):
    h, w = a.shape[:2]; i = bpy.data.images.new('o', w, h, alpha=a.shape[2] == 4); i.colorspace_settings.name = 'Non-Color'
    if a.shape[2] == 3: a = np.concatenate([a, np.ones((h, w, 1), a.dtype)], -1)
    i.pixels.foreach_set(a[::-1].astype('f4').ravel()); i.file_format = 'PNG'; i.save(filepath=path); bpy.data.images.remove(i)

# ================================================================ what the app gets
PX, LO, HI = 800, .095, .765                                       # pixels across a card; the strip of its height a window can fill
DEP1 = {'chrome', 'etch', 'glass'}; NOTEAM = {'city', 'boom', 'milestone', 'holiday'}
def layers(S, d, f, w, h):
    """The whole card and the window on its own, split into light that never changes and light the team colours add."""
    base = f == 'base'; one = (base and d not in NOTEAM) or f in DEP1; two = f == 'glass' or (base and d == 'duo'); px = PX; H = int(h*px)
    y0, y1 = (int(.03*H), int(.67*H)) if d == 'moment' else (int(LO*H), int(HI*H)); fronts = [o for o in P.objs if o['layer'] == 'front']
    def pair(T, T2):
        paint(look(d, f, T, T2)); R = []
        for hide in (False, True):
            for o in fronts: o.visible_camera = not hide
            R.append(render(S, w, h, px, 200)[..., :3])
        return R
    K = pair(BLACK, BLACK) if (one or two) else pair(WHITE, WHITE); out = [K]
    if one or two:
        out.append([np.maximum(a-b, 0) for a, b in zip(pair(WHITE, BLACK), K)] if one else [np.zeros_like(a) for a in K])
        if two: out.append([np.maximum(a-b, 0) for a, b in zip(pair(BLACK, WHITE), K)])
    out = [[bloom(a) for a in L] for L in out]; at = lambda L: np.vstack([L[0], L[1][y0:y1]])
    np.save(OUT + f'{d}-{f}-k.npy', at(out[0]).astype('f2'))
    if len(out) > 1: np.save(OUT + f'{d}-{f}-t.npy', np.stack([at(L) @ np.array([.30, .55, .15]) for L in out[1:]], -1).astype('f2'))
def geometry(S, d, w, h):
    """Which way every part faces, and where the front covers the window."""
    R = []
    for k in range(3):
        m = bpy.data.materials.new('g'); m.use_nodes = True; t = m.node_tree; n = t.nodes; n.clear(); e = n.new('ShaderNodeEmission'); t.links.new(e.outputs[0], n.new('ShaderNodeOutputMaterial').inputs[0]); blk = None
        if k < 2: g = n.new('ShaderNodeNewGeometry'); q = n.new('ShaderNodeSeparateXYZ'); a = n.new('ShaderNodeMath'); a.operation = 'MULTIPLY_ADD'; a.inputs[1].default_value = a.inputs[2].default_value = .5; t.links.new(g.outputs['Normal'], q.inputs[0]); t.links.new(q.outputs[k], a.inputs[0]); t.links.new(a.outputs[0], e.inputs[0])
        else: blk = light('blk', BLACK, 0)
        for o in P.objs: o.visible_camera = True; o.data.materials[0] = blk if blk and o['layer'] != 'front' else m
        S.cycles.use_denoising = False; S.cycles.max_bounces = 0; R.append(render(S, w, h, PX, 64)[..., 0])
    np.save(OUT + f'{d}-g.npy', np.stack(R, -1).astype('f2'))
BALLS = ['enamel', 'chrome', 'gold', 'paleg', 'rose', 'steel', 'iron', 'violet', 'copper', 'silver', 'black', 'jewel']
def balls():
    """One polished ball of every material the lettering uses, photographed in the same studio."""
    S = build('pinstripe'); 
    for o in list(P.objs): o.hide_render = True
    for o in list(S.objects):
        if o.type == 'LIGHT' or (o.type == 'MESH' and o.name.startswith('Plane')): bpy.data.objects.remove(o)
    # a studio made for lettering: bright sky, a crisp dark horizon, a warm floor, so a flat face runs light to dark to light
    t = S.world.node_tree; bg = next(n for n in t.nodes if n.type == 'BACKGROUND'); tc = t.nodes.new('ShaderNodeTexCoord'); q = t.nodes.new('ShaderNodeSeparateXYZ'); t.links.new(tc.outputs['Generated'], q.inputs[0]); m = t.nodes.new('ShaderNodeMath'); m.operation = 'MULTIPLY_ADD'; t.links.new(q.outputs[0], m.inputs[0]); m.inputs[1].default_value = -.16; t.links.new(q.outputs[1], m.inputs[2]); m2 = t.nodes.new('ShaderNodeMath'); m2.operation = 'MULTIPLY_ADD'; t.links.new(m.outputs[0], m2.inputs[0]); m2.inputs[1].default_value = .5; m2.inputs[2].default_value = .5; r = t.nodes.new('ShaderNodeValToRGB'); t.links.new(m2.outputs[0], r.inputs[0]); e = r.color_ramp
    stops = [(0, (.30, .27, .24)), (.22, (.46, .42, .38)), (.37, (.16, .15, .15)), (.455, (.030, .030, .036)), (.485, (.045, .047, .055)), (.505, (.95, .96, 1)), (.60, (.62, .65, .70)), (.76, (.34, .36, .40)), (.90, (.80, .81, .84)), (1, (.55, .56, .60))]
    while len(e.elements) < len(stops): e.elements.new(.5)
    for x, (k, c) in zip(e.elements, stops): x.position = k; x.color = (*c, 1)
    t.links.new(r.outputs[0], bg.inputs[0]); bg.inputs[1].default_value = 1.25
    def lamp(loc, sx, sy, w): l = bpy.data.lights.new('b', 'AREA'); l.shape = 'RECTANGLE'; l.size, l.size_y = sx, sy; l.energy = w; o = bpy.data.objects.new('b', l); S.collection.objects.link(o); o.location = loc; o.rotation_euler = (Vector((0, .15, 0))-Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    lamp((-2.2, 1.6, 1.6), .5, 2.2, 90); lamp((2.4, .6, 1.2), .16, 2.2, 45)
    mk = dict(enamel=lacquer('m', (.74, .73, .71), .18), chrome=metal('m', CHROME, .04), gold=metal('m', GOLD, .07), paleg=metal('m', GOLDP, .05), rose=metal('m', ROSE, .07), steel=metal('m', STEEL, .16), iron=metal('m', (.10, .06, .045), .30), violet=metal('m', lin('#ddd6ff'), .06), copper=metal('m', lin('#e08a4e'), .08), silver=metal('m', lin('#e8edf4'), .06), black=lacquer('m', (.004, .004, .006), .1), jewel=metal('m', lin('#ffe0a6'), .03)); R = []
    bpy.ops.mesh.primitive_uv_sphere_add(segments=128, ring_count=64, radius=.5, location=(0, .15, .1)); b = bpy.context.object; bpy.ops.object.shade_smooth(); b.data.materials.append(None); c = bpy.data.cameras.new('c'); c.type = 'ORTHO'; c.ortho_scale = 1; o = bpy.data.objects.new('c', c); S.collection.objects.link(o); o.location = (0, .15, 4.5); S.camera = o
    for n in BALLS: b.data.materials[0] = mk[n]; R.append(render(S, 1, 1, 256, 256)[..., :3])
    np.save(OUT + 'balls.npy', np.vstack([np.hstack(R[i:i+4]) for i in (0, 4, 8)]).astype('f2'))

if __name__ == '__main__' and ARGS[0] == 'card':
    todo = list(zip(ARGS[1::2], ARGS[2::2])); last = None
    for d, f in todo:
        t0 = time.time()
        if f == 'geometry': S = build(d); w, h = camera(S, d); geometry(S, d, w, h); last = None
        else:
            if d != last: S = build(d); w, h = camera(S, d); last = d
            layers(S, d, f, w, h)
        print('CARD', d, f, round(time.time()-t0, 1), 's', flush=True)
if __name__ == '__main__' and ARGS[0] == 'balls': balls(); print('BALLS')
if __name__ == '__main__' and ARGS[0] == 'test':
    d, f, out = ARGS[1:4]; T = lin(ARGS[4] if len(ARGS) > 4 else '4f2683'); T2 = lin('d8a018'); t0 = time.time(); S = build(d); M = look(d, f, T, T2); paint(M); w, h = camera(S, d)
    from trace import solid
    edge = metal('num', *{'base': (CHROME, .10), 'chrome': (CHROME, .05), 'prism': (CHROME, .05), 'etch': (CHROME, .06), 'nebula': (lin('#e4deff'), .07)}.get(f, (GOLD, .08))); face = lacquer('face', (.60, .59, .57), .20) if f == 'base' else edge
    if f == 'base' and d in ('rings', 'halo', 'milestone', 'wave'): edge = face = metal('num', GOLD, .08)
    if f == 'molten': edge = metal('num', (.10, .06, .045), .32)
    sk = lacquer('sky', (.006, .006, .009), .3)
    for n, m, z, dep, bev in (('num', edge, .026, .034, .0075), ('sky', sk, .012, .018, .0012)):
        o = solid(n, SRC + f'/shots/ly-gold-{n}.png', m, None, 0, dep, bev, 5, px=.0005); o.location.z = z+dep/2
    if face is not edge:
        o = solid('face', SRC + '/shots/ly-gold-num.png', face, None, 0, .010, .003, 4, px=.0005); o.data.offset = -.0125; o.location.z = .061
    a = render(S, w, h, 780, 200); png(out, tone(bloom(a)*1.0)); print('TEST', d, f, round(time.time()-t0, 1), 's')

def enc(x): x = np.maximum(x, 0); return np.sqrt(x/(1+x))
def publish():
    """work/beauty/*.npy -> public/cards-art/{art,geo,balls}-*.webp and the list the app reads."""
    import glob, hashlib, json
    out = os.path.abspath(HERE + '/../../../public/cards-art') + '/'; F = {}; tmp = WORK + 'pub.webp'
    def put(name, a, q):
        h, w = a.shape[:2]; i = bpy.data.images.new('o', w, h, alpha=False); i.colorspace_settings.name = 'Non-Color'; i.pixels.foreach_set(np.concatenate([a[::-1], np.ones((h, w, 1), 'f4')], -1).astype('f4').ravel()); i.file_format = 'WEBP'; i.save(filepath=tmp, quality=q); bpy.data.images.remove(i); b = open(tmp, 'rb').read(); f = f'{name}-{hashlib.sha256(b).hexdigest()[:8]}.webp'; F[name] = f
        if not os.path.exists(out + f): open(out + f, 'wb').write(b)
    g3 = lambda x: x[..., None].repeat(3, -1)
    put('balls', enc(np.load(OUT + 'balls.npy').astype('f4')), 90)
    for f in sorted(glob.glob(OUT + '*-g.npy')): a = np.load(f).astype('f4'); put('geo-' + os.path.basename(f)[:-6], g3(np.clip(np.hstack([a[..., k] for k in range(3)]), 0, 1)), 80)
    for f in sorted(glob.glob(OUT + '*-k.npy')):
        a = [enc(np.load(f).astype('f4'))]; t = f.replace('-k.npy', '-t.npy')
        if os.path.exists(t): b = enc(np.load(t).astype('f4')); a += [g3(b[..., k]) for k in range(b.shape[-1])]
        put('art-' + os.path.basename(f)[:-6], np.hstack(a), 80)
    for f in glob.glob(out + 'art-*') + glob.glob(out + 'geo-*') + glob.glob(out + 'balls-*'):
        if os.path.basename(f) not in F.values(): os.remove(f)
    open(os.path.abspath(HERE + '/../../../src/lib/card4/art-files.ts'), 'w', newline='\n').write("// Written by scripts/cards-bench/blender/beauty.py (publish). Don't edit by hand.\nexport const ART_FILES: Record<string, string> = " + json.dumps(F, indent=2) + ';\n'); os.remove(tmp)
    z = [os.path.getsize(out + f)//1024 for f in F.values()]; print('PUBLISHED', len(F), sum(z), 'KB, biggest', max(z))
if __name__ == '__main__' and ARGS[0] == 'publish': publish()
