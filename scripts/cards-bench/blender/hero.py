"""Concept pictures of the new look, seen by the opening camera on a phone screen.

blender -b --python hero.py -- <pack|card|neon|box> <out.png> [height px] [samples]
Needs source/shots (bench: B.saveArt(), B.saveLayers()) and source/work/pack.npz (pack.py).
"""
import math, os, sys, time
import bpy, numpy as np
from mathutils import Matrix, Vector
A = sys.argv[sys.argv.index('--')+1:]
kind, out = A[0], A[1]; RH = int(A[2]) if len(A) > 2 else 960; SPP = int(A[3]) if len(A) > 3 else 96
HERE = os.path.dirname(os.path.abspath(__file__)); SRC = os.path.abspath(HERE + '/../../../../source')
SHOTS = SRC + '/shots/'
sys.path.insert(0, HERE)
code = open(HERE + '/stage.py').read().split('# ---- camera: latitude')[0]
keep = sys.argv; sys.argv = ['stage.py', '.']; exec(compile(code, 'stage.py', 'exec')); sys.argv = keep; out = A[1]
from trace import solid, tubes

SETCOL = {'pack': (1.0, .13, .004), 'card': (1.0, .36, .03), 'neon': (1.0, .015, .05), 'box': (.01, .55, 1.0)}[kind]
def bsdf(m): return next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
for m in bpy.data.materials:                                # the LEDs take the set's colour
    if m.node_tree and any(n.type == 'BSDF_PRINCIPLED' for n in m.node_tree.nodes):
        b = bsdf(m); e = b.inputs['Emission Strength'].default_value
        if e > 0: b.inputs['Emission Color'].default_value = (*SETCOL, 1); b.inputs['Emission Strength'].default_value = e*{'pack': .16, 'card': .12, 'neon': .16, 'box': .13}[kind]

def tone(m, col=None, rough=None):
    b = bsdf(m)
    if col: b.inputs['Base Color'].default_value = (*col, 1)
    if rough is not None and not b.inputs['Roughness'].is_linked: b.inputs['Roughness'].default_value = rough
tone(FELT, tuple(.010+.022*x for x in SETCOL)); tone(DARK, (.012, .012, .014)); tone(FLOOR, (.010, .010, .012)); tone(LACQ, (.006, .006, .007))
hv.inputs['Density'].default_value = .008                    # just enough haze for the light to hang in
for l in bpy.data.lights: l.energy *= .22                    # the draft's lamps, down to a pool of light
m_ = mat('matprint', tuple(.03+.10*x for x in SETCOL), .8)
e = bpy.data.objects.new('mp', None); S.collection.objects.link(e); e.location = V(0, top+.0022, MAT[2]+.13); e.scale = (2.6, 2.6, .3)
solid('matprint', SHOTS+'ly-gold-mat.png', m_, e, 0, .0006)

# ---- the opening camera
F = (Vector(V(0, .26, -.2)) - Vector(V(*CAM))).normalized(); R_ = F.cross(Vector((0, 0, 1))).normalized(); U = R_.cross(F)
c = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', c); S.collection.objects.link(co); S.camera = co
co.matrix_world = Matrix.Translation(V(*CAM)) @ Matrix((R_, U, -F)).transposed().to_4x4()
c.sensor_fit = 'VERTICAL'; c.angle = math.radians(57.2); c.clip_start = .02
c.dof.use_dof = True; c.dof.aperture_fstop = 5.6

def hold(dist, up=0.0, right=0.0, yaw=0.0, pitch=0.0, roll=0.0):
    e = bpy.data.objects.new('hold', None); S.collection.objects.link(e)
    r = Matrix.Rotation(math.radians(yaw), 4, 'Y') @ Matrix.Rotation(math.radians(pitch), 4, 'X') @ Matrix.Rotation(math.radians(roll), 4, 'Z')
    e.matrix_world = co.matrix_world @ Matrix.Translation((right, up, -dist)) @ r
    c.dof.focus_distance = dist - .01
    return e

def panel(p, look, w, h, power, col=(1, 1, 1), spread=180):
    """A soft light placed in camera space (right, up, towards the scene)."""
    l = bpy.data.lights.new('s', 'AREA'); l.shape = 'RECTANGLE'; l.size, l.size_y = w, h; l.energy = power; l.color = col; l.spread = math.radians(spread)
    o = bpy.data.objects.new('s', l); S.collection.objects.link(o)
    M = co.matrix_world; P = M @ Vector((p[0], p[1], -p[2])); L = M @ Vector((look[0], look[1], -look[2]))
    o.location = P; o.rotation_euler = (L-P).to_track_quat('-Z', 'Y').to_euler(); o.visible_camera = False
    return o

def tex(m, path, colorspace='sRGB'):
    n = m.node_tree.nodes.new('ShaderNodeTexImage'); n.image = bpy.data.images.load(path, check_existing=True); n.image.colorspace_settings.name = colorspace; n.extension = 'EXTEND'
    return n

# ------------------------------------------------------------------ the pack
def make_pack(parent, setno):
    G = np.load(SRC + '/work/pack.npz')['closed']; _, ny, nx, _ = G.shape
    PH = .352; me = bpy.data.meshes.new('pack'); v = []; f = []; uv = []
    for a in (0, 1):
        g = G[a].copy(); base = len(v)
        for j in range(ny):
            t = j/(ny-1); crimp = max(0, 1-t/.062, 1-(1-t)/.052)
            for i in range(nx):
                p = g[j, i]
                v.append(tuple(p)); uv.append((i/(nx-1), 1-t))
        for j in range(ny-1):
            for i in range(nx-1):
                q = (base+j*nx+i, base+(j+1)*nx+i, base+(j+1)*nx+i+1, base+j*nx+i+1); f.append(q if a == 0 else q[::-1])
    me.from_pydata(v, [], f); l = me.uv_layers.new(name='u')
    idx = np.empty(len(me.loops), 'i4'); me.loops.foreach_get('vertex_index', idx)
    l.data.foreach_set('uv', np.array(uv, 'f4')[idx].ravel())
    me.polygons.foreach_set('use_smooth', [True]*len(me.polygons))
    o = bpy.data.objects.new('pack', me); S.collection.objects.link(o); o.parent = parent
    s = o.modifiers.new('s', 'SUBSURF'); s.levels = s.render_levels = 2
    m = bpy.data.materials.new('foil'); m.use_nodes = True; N = m.node_tree.nodes; L = m.node_tree.links; b = bsdf(m)
    T = tex(m, SHOTS + f'art-pack-{setno}.png'); L.new(T.outputs[0], b.inputs['Base Color'])
    b.inputs['Metallic'].default_value = .38; b.inputs['Roughness'].default_value = .24; b.inputs['Coat Weight'].default_value = .7; b.inputs['Coat Roughness'].default_value = .06
    co_ = N.new('ShaderNodeUVMap'); sep = N.new('ShaderNodeSeparateXYZ'); L.new(co_.outputs[0], sep.inputs[0])
    # heat-sealed ridges on the two ends, creases running out of them, and fine crinkle everywhere
    def math_(op, a, b_=None):
        n = N.new('ShaderNodeMath'); n.operation = op
        for k, x in enumerate((a, b_)):
            if x is None: continue
            if isinstance(x, (int, float)): n.inputs[k].default_value = x
            else: L.new(x, n.inputs[k])
        return n.outputs[0]
    ridge = math_('SINE', math_('MULTIPLY', sep.outputs[0], 2*math.pi*62))
    end = math_('MAXIMUM', math_('GREATER_THAN', sep.outputs[1], 1-.060), math_('LESS_THAN', sep.outputs[1], .050))
    mp = N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (16, 2.6, 1); L.new(co_.outputs[0], mp.inputs[0])
    crease = N.new('ShaderNodeTexNoise'); crease.inputs['Scale'].default_value = 1; crease.inputs['Detail'].default_value = 3; crease.inputs['Distortion'].default_value = .6; L.new(mp.outputs[0], crease.inputs['Vector'])
    near = math_('POWER', math_('MULTIPLY', math_('ABSOLUTE', math_('SUBTRACT', sep.outputs[1], .5)), 2), 3)
    mp2 = N.new('ShaderNodeMapping'); mp2.inputs['Scale'].default_value = (5, 8, 1); L.new(co_.outputs[0], mp2.inputs[0])
    fine = N.new('ShaderNodeTexVoronoi'); fine.feature = 'SMOOTH_F1'; fine.inputs['Scale'].default_value = 1.6; L.new(mp2.outputs[0], fine.inputs['Vector'])
    h = math_('ADD', math_('MULTIPLY', math_('MULTIPLY', ridge, end), .32), math_('ADD', math_('MULTIPLY', math_('MULTIPLY', crease.outputs[0], near), 1.5), math_('MULTIPLY', fine.outputs[0], .28)))
    bp = N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = .8; bp.inputs['Distance'].default_value = .0022
    L.new(h, bp.inputs['Height']); L.new(bp.outputs[0], b.inputs['Normal']); L.new(bp.outputs[0], b.inputs['Coat Normal'])
    me.materials.append(m)
    return o

# ------------------------------------------------------------------ the card
def metal(name, col, rough, coat=0.0, brushed=False):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = bsdf(m)
    b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Metallic'].default_value = 1; b.inputs['Roughness'].default_value = rough; b.inputs['Coat Weight'].default_value = coat
    if brushed: b.inputs['Anisotropic'].default_value = .7
    return m
def plate(name, x0, y0, x1, y1, r, z0, z1, m, parent, hole=None, bevel=.0004, seg=12):
    """A rounded plate in card pixels (1000 x 1400); hole = (x0, y0, x1, y1, r)."""
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '2D'; cu.fill_mode = 'BOTH'
    for X0, Y0, X1, Y1, rr in ((x0, y0, x1, y1, r),) + ((hole,) if hole else ()):
        P = []
        for cx, cy, a0 in ((X1-rr, Y0+rr, -90), (X1-rr, Y1-rr, 0), (X0+rr, Y1-rr, 90), (X0+rr, Y0+rr, 180)):
            for k in range(seg+1): a = math.radians(a0+90*k/seg); P.append((cx+rr*math.cos(a), cy+rr*math.sin(a)))
        s = cu.splines.new('POLY'); s.points.add(len(P)-1); s.use_cyclic_u = True
        for q, (x, y) in zip(s.points, P): q.co = ((x-500)*.0002, (700-y)*.0002, 0, 1)
    cu.extrude = (z1-z0)/2-bevel; cu.bevel_depth = bevel; cu.bevel_resolution = 3; cu.offset = -bevel
    o = bpy.data.objects.new(name, cu); S.collection.objects.link(o); cu.materials.append(m); o.parent = parent; o.location = (0, 0, (z0+z1)/2)
    return o
def bar(parent, x0, y0, x1, y1, w, z, d, m):
    """A straight bar between two card-pixel points."""
    a = Vector(((x0-500)*.0002, (700-y0)*.0002)); b = Vector(((x1-500)*.0002, (700-y1)*.0002)); n = (b-a).normalized(); p = Vector((-n.y, n.x))*w*.0001
    q = [a+p, a-p, b-p, b+p]; me = bpy.data.meshes.new('bar')
    me.from_pydata([(k.x, k.y, z) for k in q]+[(k.x, k.y, z+d) for k in q], [], [(3, 2, 1, 0), (4, 5, 6, 7)]+[(i, (i+1) % 4, 4+(i+1) % 4, 4+i) for i in range(4)])
    o = bpy.data.objects.new('bar', me); S.collection.objects.link(o); me.materials.append(m); o.parent = parent; return o

def blade(parent, xm, w, z, d, m, lean=190, win=(56, 150, 944, 1030)):
    """A slanted bar cut to the window."""
    X0, Y0, X1, Y1 = win; f = lambda y: xm - lean + 2*lean*(y-Y0)/(Y1-Y0)
    P = [(f(Y0)-w/2, Y0), (f(Y0)+w/2, Y0), (f(Y1)+w/2, Y1), (f(Y1)-w/2, Y1)]
    for ax, lim, sgn in ((0, X0, 1), (0, X1, -1)):            # clip to the two sides
        Q = []
        for i, a in enumerate(P):
            b = P[(i+1) % len(P)]; ia, ib = (a[ax]-lim)*sgn >= 0, (b[ax]-lim)*sgn >= 0
            if ia: Q.append(a)
            if ia != ib: t = (lim-a[ax])/(b[ax]-a[ax]); Q.append((lim, a[1]+(b[1]-a[1])*t))
        P = Q
        if len(P) < 3: return
    n = len(P); v = [((x-500)*.0002, (700-y)*.0002, zz) for zz in (z, z+d) for x, y in P]
    me = bpy.data.meshes.new('blade'); me.from_pydata(v, [], [tuple(range(n)), tuple(range(2*n-1, n-1, -1))]+[((i+1) % n, i, n+i, n+(i+1) % n) for i in range(n)])
    o = bpy.data.objects.new('blade', me); S.collection.objects.link(o); me.materials.append(m); o.parent = parent

def make_neon(parent, cid):
    """Circuit: black glass, neon tubes, a chrome frame."""
    ly = lambda k: SHOTS + f'ly-{cid}-{k}.png'
    CH = metal('chrome', (.80, .82, .88), .30); GUN = metal('gun', (.10, .11, .13), .3); INK = mat('ink', (.004, .005, .010), .12, 0, 1)
    def neon(n, col, e): m = mat(n, (0, 0, 0), .4, emit=e); bsdf(m).inputs['Emission Color'].default_value = (*col, 1); return m
    RED = neon('red', (1, .02, .06), 9); REDS = neon('reds', (1, .02, .06), 3.2); ICE = neon('ice', (.55, .85, 1), 3.4); HOT = neon('hot', (1, .30, .34), 12)
    D = .013; WIN = (52, 146, 948, 1034, 22)
    plate('back', 0, 0, 1000, 1400, 44, -.002, 0, INK, parent); plate('frame', 0, 0, 1000, 1400, 44, 0, D, INK, parent, WIN)
    plate('edge', 0, 0, 1000, 1400, 44, D-.0006, D+.0007, CH, parent, (13, 13, 987, 1387, 33), .0003); plate('lip', 42, 136, 958, 1044, 30, D-.0006, D+.0008, GUN, parent, WIN, .0003)
    import random; r = random.Random(3)
    for k in range(26):                                        # circuit runs with solder dots, some lit
        x, y = 80+40*r.randrange(21), 170+40*r.randrange(18); lit = REDS if r.random() < .45 else GUN
        x2 = min(930, max(70, x+40*r.randrange(-6, 7))); y2 = min(960, y+40*r.randrange(1, 6)); z = .0008+.0012*r.random()
        bar(parent, x, y, x2, y, 5, z, .0008, lit); bar(parent, x2, y, x2, y2, 5, z, .0008, lit)
        for a, b in ((x, y), (x2, y2)): plate('dot', a-9, b-9, a+9, b+9, 9, z, z+.0014, CH if lit is GUN else HOT, parent, None, .0002, 4)
    for k in range(13):                                        # the street grid under the city
        bar(parent, 500+(k-6)*30, 950, 500+(k-6)*95 if abs(k-6) < 5 else (56 if k < 6 else 944), 1030, 3, .0016, .0004, REDS)
    solid('skyb', ly('sky'), INK, parent, .0030, .0014, .0001, 1); tubes('sky', ly('sky'), REDS, parent, .0046, .00030)
    solid('numb', ly('num'), GUN, parent, .0060, .0030, .0006, 3); tubes('num', ly('num'), HOT, parent, .0100, .0012)
    solid('last', ly('last'), ICE, parent, D-.0004, .0018, .0004, 3); solid('stats', ly('stats'), ICE, parent, D-.0002, .0006, .0001, 1)
    solid('small', ly('small'), CH, parent, D-.0003, .0006, 0, 0); solid('bb', ly('bb'), CH, parent, D-.0004, .0014, .0002, 2)
    bar(parent, 84, 1110, 916, 1110, 5, D-.0001, .0005, RED)

def make_box():
    """The hobby box: printed board with real thickness, a lid, and a tight glossy wrap."""
    W, H, De = .46, .294, .322; e = bpy.data.objects.new('box', None); S.collection.objects.link(e)
    e.location = V(0, top+.004, MAT[2]-.02); e.rotation_euler = (0, 0, math.radians(-24))
    def face(n, a, b, c_, img, inset=0):
        m = bpy.data.materials.new(n); m.use_nodes = True; b_ = bsdf(m); T = tex(m, SHOTS+img); m.node_tree.links.new(T.outputs[0], b_.inputs['Base Color'])
        b_.inputs['Roughness'].default_value = .3; b_.inputs['Coat Weight'].default_value = 1; b_.inputs['Coat Roughness'].default_value = .05
        m.node_tree.links.new(T.outputs[0], b_.inputs['Emission Color']); b_.inputs['Emission Strength'].default_value = .5
        a, b, c_ = map(Vector, (a, b, c_)); me = bpy.data.meshes.new(n); me.from_pydata([a, b, b+c_-a, c_], [], [(0, 1, 2, 3)]); u = me.uv_layers.new()
        for k, q in enumerate(((0, 0), (1, 0), (1, 1), (0, 1))): u.data[k].uv = q
        o = bpy.data.objects.new(n, me); S.collection.objects.link(o); me.materials.append(m); o.parent = e
    x, y = W/2, De/2; g = .0008
    face('front', (-x, -y-g, 0), (x, -y-g, 0), (-x, -y-g, H), 'art-box-2-front.png'); face('side', (x+g, -y, 0), (x+g, y, 0), (x+g, -y, H), 'art-box-2-side.png'); face('sidel', (-x-g, y, 0), (-x-g, -y, 0), (-x-g, y, H), 'art-box-2-side.png')
    face('lid', (-x, -y, H+g), (x, -y, H+g), (-x, y, H+g), 'art-box-2-lid.png')
    def cube(n, sx, sy, sz, zc, m, bev):
        bpy.ops.mesh.primitive_cube_add(size=1); o = bpy.context.object; o.name = n; o.dimensions = (sx, sy, sz); bpy.ops.object.transform_apply(location=False, rotation=False)
        o.location = (0, 0, zc); o.parent = e; o.data.materials.append(m); b = o.modifiers.new('b', 'BEVEL'); b.width = bev; b.segments = 4; return o
    cube('board', W, De, H, H/2, mat('board', (.006, .02, .03), .4, 0, 1), .003)
    wr = bpy.data.materials.new('wrap'); wr.use_nodes = True; N = wr.node_tree.nodes; L = wr.node_tree.links; N.clear()     # film: clear, with reflections broken by wrinkles
    tr, gl, mx, ou, fr = (N.new('ShaderNode'+k) for k in ('BsdfTransparent', 'BsdfGlossy', 'MixShader', 'OutputMaterial', 'Fresnel'))
    gl.inputs['Roughness'].default_value = .05; fr.inputs['IOR'].default_value = 1.5
    no, mp, tc, bp = (N.new('ShaderNode'+k) for k in ('TexNoise', 'Mapping', 'TexCoord', 'Bump')); mp.inputs['Scale'].default_value = (7, 7, 30); no.inputs['Scale'].default_value = 1.3; no.inputs['Distortion'].default_value = 1.4
    L.new(tc.outputs['Object'], mp.inputs[0]); L.new(mp.outputs[0], no.inputs['Vector']); L.new(no.outputs[0], bp.inputs['Height']); bp.inputs['Strength'].default_value = .45; bp.inputs['Distance'].default_value = .006
    L.new(bp.outputs[0], gl.inputs['Normal']); L.new(bp.outputs[0], fr.inputs['Normal']); L.new(fr.outputs[0], mx.inputs[0]); L.new(tr.outputs[0], mx.inputs[1]); L.new(gl.outputs[0], mx.inputs[2]); L.new(mx.outputs[0], ou.inputs[0])
    cube('wrap', W+.007, De+.007, H+.007, H/2, wr, .004)

def make_card(parent, cid):
    ly = lambda k: SHOTS + f'ly-{cid}-{k}.png'
    GOLD = metal('gold', (1.0, .60, .20), .13); GOLDB = metal('goldb', (.95, .52, .16), .3, 0, True); DEEP = metal('deep', (.30, .13, .035), .34)
    BLACK = mat('ink', (.006, .006, .008), .22, 0, 1); INK2 = mat('ink2', (.010, .009, .010), .45, .3)
    glow = mat('glow', (0, 0, 0), .5, emit=7); bsdf(glow).inputs['Emission Color'].default_value = (1, .47, .10, 1)
    glow2 = mat('glow2', (0, 0, 0), .5, emit=2.0); bsdf(glow2).inputs['Emission Color'].default_value = (1, .40, .07, 1)
    D = .013                                                   # how deep the window is
    WIN = (52, 146, 948, 1034, 22)
    plate('back', 0, 0, 1000, 1400, 44, -.002, 0, GOLDB, parent)
    plate('frame', 0, 0, 1000, 1400, 44, 0, D, BLACK, parent, WIN)
    plate('edge', 0, 0, 1000, 1400, 44, D-.0006, D+.0007, GOLD, parent, (13, 13, 987, 1387, 33), .0003)
    plate('lip', 42, 136, 958, 1044, 30, D-.0006, D+.0008, GOLD, parent, WIN, .0003)
    plate('rule', 84, 1108, 916, 1112, 2, D-.0002, D+.0004, GOLDB, parent, None, .0001, 3)
    # inside the window: ribbed metal, the set's diagonal blades with light behind them, the city, the number
    for k in range(75): bar(parent, 46+k*12.2, 140, 46+k*12.2, 1040, 7.5, .0002, .0011, DEEP)
    for x, w, m_, z in ((235, 74, GOLDB, .0016), (300, 10, glow, .0014), (150, 16, GOLD, .0022), (850, 60, GOLDB, .0016), (795, 9, glow, .0014)): blade(parent, x, w, z, .0012, m_)
    plate('floor', 52, 1006, 948, 1034, 3, 0, D-.002, INK2, parent, None, .0002, 3)
    bar(parent, 52, 1004, 948, 1004, 5, .0030, .0004, glow)
    a = solid('skyb', ly('sky'), DEEP, parent, .0022, .0014, .00015, 1); a.scale = (.94, 1.2, 1); a.location.y += .0126
    solid('sky', ly('sky'), GOLDB, parent, .0052, .0018, .0002, 2)
    solid('num', ly('num'), GOLD, parent, .0078, .0092, .0024, 1)
    # a line of light behind the number, so it stands off the city
    solid('numglow', ly('num'), glow2, parent, .0070, .0006, 0, 0)
    solid('last', ly('last'), GOLD, parent, D-.0004, .0018, .0004, 3)
    solid('stats', ly('stats'), GOLD, parent, D-.0004, .0012, .0002, 2)
    solid('small', ly('small'), GOLDB, parent, D-.0003, .0006, 0, 0)
    solid('bb', ly('bb'), GOLD, parent, D-.0004, .0014, .0002, 2)

if kind == 'pack':
    h = hold(.66, .012, 0, -14, 6, -3); make_pack(h, 0)
    panel((-.55, .35, .30), (0, 0, .66), .10, .9, 4.6); panel((.60, .1, .45), (0, 0, .66), .05, .9, 3.0, (1, .93, .85))
    panel((0, .60, .35), (0, 0, .66), .7, .12, 2.4); panel((0, .05, -.25), (0, 0, .66), 1.1, 1.1, 5.5); panel((-.35, -.1, 1.1), (0, 0, .66), .1, .7, 4, SETCOL); panel((.35, -.1, 1.1), (0, 0, .66), .1, .7, 4, SETCOL)
elif kind == 'box':
    make_box(); c.dof.focus_distance = 1.75; c.dof.aperture_fstop = 11
    panel((-.9, .7, .9), (0, -.1, 1.8), .16, 1.2, 9); panel((.9, .5, 1.0), (0, -.1, 1.8), .10, 1.2, 6, (.8, .93, 1)); panel((0, 1.0, 1.5), (0, -.1, 1.8), 1.0, .2, 7)
else:
    h = hold(.50, .008, 0, 15, -5, -2); (make_card(h, 'gold') if kind == 'card' else make_neon(h, 'neon'))
    k = 1 if kind == 'card' else .8
    # big soft panels in front of the card are what polished metal shows
    panel((-.30, .34, .02), (0, 0, .5), .22, .5, 1.9*k); panel((.40, .02, .22), (0, 0, .5), .05, .6, 1.2*k, (1, .9, .78))
    panel((.10, -.30, .10), (0, 0, .5), .5, .10, .5*k); panel((0, .42, .25), (0, 0, .5), .5, .06, 1.0*k)
    panel((-.25, 0, .8), (0, 0, .5), .08, .5, 2.5, SETCOL); panel((.25, 0, .8), (0, 0, .5), .08, .5, 2.5, SETCOL)

p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'OPTIX'; p.get_devices()
for d in p.devices: d.use = d.type == 'OPTIX'
S.render.engine = 'CYCLES'; S.cycles.device = 'GPU'; S.cycles.samples = SPP; S.cycles.use_adaptive_sampling = True; S.cycles.adaptive_threshold = .02
S.cycles.use_denoising = True; S.cycles.denoiser = 'OPENIMAGEDENOISE'; S.cycles.max_bounces = 8; S.cycles.volume_bounces = 0
S.cycles.sample_clamp_indirect = 6; S.cycles.caustics_reflective = False; S.cycles.caustics_refractive = False; S.cycles.time_limit = 45
S.world = bpy.data.worlds.new('w'); S.world.use_nodes = True
def bloom():
    """A soft glow round the lights, done after the render like the app does it."""
    g = bpy.data.node_groups.new('post', 'CompositorNodeTree'); g.interface.new_socket('Image', in_out='OUTPUT', socket_type='NodeSocketColor'); S.compositing_node_group = g
    N = g.nodes; r = N.new('CompositorNodeRLayers'); gl = N.new('CompositorNodeGlare'); o = N.new('NodeGroupOutput')
    for k, v in (('Type', 'Bloom'), ('Threshold', 1.2), ('Strength', .35), ('Size', .55), ('Saturation', 1.0)):
        if k in gl.inputs: gl.inputs[k].default_value = v
    g.links.new(r.outputs[0], gl.inputs[0]); g.links.new(gl.outputs[0], o.inputs[0]); S.render.use_compositing = True
bloom()
S.view_settings.view_transform = 'AgX'; S.view_settings.look = 'AgX - High Contrast'; S.view_settings.exposure = .45
S.render.resolution_x = int(RH*390/844)//2*2; S.render.resolution_y = RH; S.render.resolution_percentage = 100
S.render.image_settings.file_format = 'PNG'; S.render.filepath = out
t = time.time(); bpy.ops.render.render(write_still=True); print('RENDERED', kind, round(time.time()-t, 1), 's')
