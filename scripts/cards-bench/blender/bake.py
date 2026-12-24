"""Bakes the opening's art into small files for the phone.

blender -b --python bake.py -- stage <key|ring|gateA|gateB> [px per degree] [samples]   one light group -> work/bake-<group>.npy
blender -b --python bake.py -- foil                                                    the foil's wrinkles -> work/foil.npy
blender -b --python bake.py -- pack                                                    joins everything -> public/cards-art/*
The stage picture is taken all round the opening camera (longitude/latitude); the app lays it back over the same shapes.
"""
import glob, hashlib, json, math, os, struct, sys
import bpy, numpy as np
A = sys.argv[sys.argv.index('--')+1:]; job = A[0]
HERE = os.path.dirname(os.path.abspath(__file__)); SRC = os.path.abspath(HERE + '/../../../../source'); WORK = SRC + '/work/'
OUT = os.path.abspath(HERE + '/../../../public/cards-art') + '/'
sys.path.insert(0, HERE); sys.dont_write_bytecode = True
PLON, PLAT0, PLAT1 = 52, -72, 34
GROUPS = ['key', 'ring', 'gateA', 'gateB']

def gpu(spp, limit=50):
    p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'OPTIX'; p.get_devices()
    for d in p.devices: d.use = d.type == 'OPTIX'
    S = bpy.context.scene; S.render.engine = 'CYCLES'; S.cycles.device = 'GPU'; S.cycles.samples = spp; S.cycles.time_limit = limit
    S.cycles.use_denoising = True; S.cycles.denoiser = 'OPENIMAGEDENOISE'; S.cycles.caustics_reflective = False
    return S

def build_stage():
    g = globals(); code = open(HERE + '/stage.py').read().split('# ---- camera: latitude')[0]
    keep = sys.argv; sys.argv = ['stage.py', '.']; exec(compile(code, 'stage.py', 'exec'), g); sys.argv = keep
    def tone(m, col): bsdf(m).inputs['Base Color'].default_value = (*col, 1)
    tone(DARK, (.012,)*3); tone(FLOOR, (.011,)*3); tone(LACQ, (.0065,)*3); tone(FELT, (.05,)*3)
    hv.inputs['Density'].default_value = .008
    for l in bpy.data.lights: l.energy *= .22
def bsdf(m): return next((n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None)
def power(m):
    b = bsdf(m) if m.node_tree else None
    return b.inputs['Emission Strength'].default_value if b else 0

def pixels(path):
    i = bpy.data.images.load(path); w, h = i.size; a = np.empty(w*h*i.channels, 'f4'); i.pixels.foreach_get(a)
    return a.reshape(h, w, i.channels)[::-1]

if job == 'stage':
    grp = A[1]; DPP = float(A[2]) if len(A) > 2 else 12; SAMP = int(A[3]) if len(A) > 3 else 256   # stage.py has its own ppd and spp
    build_stage()
    from trace import solid
    e = bpy.data.objects.new('mp', None); S.collection.objects.link(e); e.location = V(0, top+.0022, MAT[2]+.235); e.scale = (1.7, 1.7, .3)
    solid('matprint', SRC + '/shots/ly-gold-mat.png', mat('matprint', (.12,)*3, .8), e, 0, .0006)
    for o in S.objects:
        led_ = o.type == 'MESH' and power(o.data.materials[0]) > 0
        if led_: o.visible_camera = False                      # the app draws the strips itself, sharp and in colour
        if (led_ or o.type == 'LIGHT') and o.lightgroup != grp: o.hide_render = True
    c = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', c); S.collection.objects.link(co); S.camera = co
    co.location = V(*CAM); co.rotation_euler = (math.pi/2, 0, 0); c.type = 'PANO'; c.clip_start = .02; c.panorama_type = 'EQUIRECTANGULAR'
    c.latitude_min, c.latitude_max = math.radians(PLAT0), math.radians(PLAT1); c.longitude_min, c.longitude_max = math.radians(-PLON), math.radians(PLON)
    gpu(SAMP); S.cycles.max_bounces = 6; S.cycles.sample_clamp_indirect = 4; S.cycles.volume_bounces = 0; S.cycles.use_adaptive_sampling = True; S.cycles.adaptive_threshold = .01
    S.world = bpy.data.worlds.new('w'); S.view_settings.view_transform = 'Raw'
    S.render.resolution_x = int(2*PLON*DPP); S.render.resolution_y = int((PLAT1-PLAT0)*DPP); S.render.resolution_percentage = 100
    S.render.image_settings.file_format = 'OPEN_EXR'; S.render.image_settings.color_depth = '32'; S.render.filepath = WORK + f'bake-{grp}.exr'
    bpy.ops.render.render(write_still=True)
    a = pixels(S.render.filepath)[..., :3].mean(-1); np.save(WORK + f'bake-{grp}.npy', a)
    print('BAKED', grp, a.shape, 'p50/p99/max', *np.percentile(a, [50, 99, 100]).round(4))

elif job == 'foil':
    # the wrinkles as a height field: sealed ridges at both ends, creases running out of them, and a broad crinkle
    from mathutils import noise, Vector
    W, H = 512, 820; hgt = np.zeros((H, W), 'f4')
    for j in range(H):
        v = j/(H-1); near = abs(v-.5)*2; near = near**3
        for i in range(W):
            u = i/(W-1); q = Vector((u*15, v*2.4, 0)); q += .5*noise.noise_vector(q)
            crease = noise.fractal(q, 1, 2, 3)
            d = noise.voronoi(Vector((u*8 + .3*crease, v*12.8, 4)))[0]
            hgt[j, i] = 2.0*crease*near + .55*min(1, d[1]-d[0]) + .5*noise.noise(Vector((u*3, v*5, 9)))
    u = np.arange(W)/(W-1); v = (np.arange(H)/(H-1))[:, None]
    end = ((v < .058) | (v > .950)).astype('f4'); ridge = np.sin(u*2*math.pi*58)[None]
    hgt = hgt*(1-.75*end)*.0016 + ridge*end*.00055
    sx, sy = .22/(W-1), .352/(H-1); gx = np.gradient(hgt, axis=1)/sx; gy = -np.gradient(hgt, axis=0)/sy
    n = np.stack([-gx, -gy, np.ones_like(hgt)], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True)
    np.save(WORK + 'foil.npy', n.astype('f4')); print('FOIL slope p50/p95', *np.percentile(np.hypot(gx, gy), [50, 95]).round(3))

elif job == 'pack':
    os.makedirs(OUT, exist_ok=True); build_stage()
    from mathutils import Vector
    def save(name, a, ext, q=82):
        """a: h x w (or x 3) in 0..1, row 0 = top. Named by contents so phones can keep it for good."""
        h, w = a.shape[:2]; i = bpy.data.images.new(name, w, h, alpha=False); rgb = np.repeat(a[..., None], 3, -1) if a.ndim == 2 else a
        i.colorspace_settings.name = 'Non-Color'; i.pixels.foreach_set(np.concatenate([rgb[::-1], np.ones((h, w, 1), 'f4')], -1).astype('f4').ravel())
        i.file_format = ext.upper(); t = WORK + f'tmp-{name}.{ext}'; i.save(filepath=t, quality=q); return put(name, open(t, 'rb').read(), ext)
    def put(name, b, ext):
        for f in glob.glob(OUT + f'{name}-*.{ext}'): os.remove(f)
        f = f'{name}-{hashlib.sha256(b).hexdigest()[:8]}.{ext}'; open(OUT + f, 'wb').write(b); print('WROTE', f, round(len(b)/1024), 'KB'); return f
    files = {}; g = [np.load(WORK + f'bake-{k}.npy') for k in GROUPS]
    peak = [float(np.percentile(a, 99.9)) for a in g]
    t = [np.clip(a/p, 0, 1)**(1/2.4) for a, p in zip(g, peak)]
    files['stage'] = save('stage', np.vstack([np.hstack(t[:2]), np.hstack(t[2:])]), 'webp', 84)
    files['foil'] = save('foil', np.load(WORK + 'foil.npy')*.5+.5, 'webp', 86)
    if os.path.exists(WORK + 'smoke.npy'): files['smoke'] = save('smoke', np.load(WORK + 'smoke.npy'), 'webp', 72)
    # shapes: positions as whole numbers of 1/5000 m (stage) and 1/100000 m (pack)
    parts = {}; blob = b''
    def arr(name, a, ty):
        global blob
        a = np.asarray(a).astype(ty); blob += b'\0'*(-len(blob) % 4); parts[name] = [len(blob), int(a.size), {'<i2': 'i16', '<u2': 'u16', '|u1': 'u8', 'u1': 'u8'}[np.dtype(ty).str if ty != 'u1' else 'u1']]; blob += a.tobytes()
    P, I, K, LP, LI, LG = [], [], [], [], [], []
    gate = {}
    for o in S.objects:
        if o.type != 'MESH' or o.name.startswith(('air', 'matprint')): continue
        m = o.data.materials[0]; me = o.data; me.calc_loop_triangles()
        co = np.array([(v.co.x, v.co.z, -v.co.y) for v in me.vertices]); tri = np.array([x.vertices[:] for x in me.loop_triangles])
        e = power(m)
        if e > 0:
            n = m.name.split('.')[0]; grp = GROUPS.index(o.lightgroup)
            if n in ('gl', 'gf'): key = round(float(co[:, 2].max()) + (.3 if n == 'gl' else 0)); order = 0
            zs = float(co[:, 2].mean()); order = min(255, max(0, int((1-zs)/12*255))) if grp >= 2 else {'rl': 0, 'ul': 60, 'pl': 120}[n]
            LI.append(tri + sum(map(len, LP))); LP.append(co); LG.append(np.tile([grp, order, min(255, int(e*4)), 0], (len(co), 1)))
        else:
            I.append(tri + sum(map(len, P))); P.append(co); K.append(np.full(len(co), 1 if m == FELT else 0))
    sc = lambda a: np.round(np.vstack(a)*2000).ravel()          # half-millimetre steps, +-16 m
    arr('pos', sc(P), '<i2'); arr('idx', np.vstack(I).ravel(), '<u2'); arr('felt', np.concatenate(K), 'u1')
    arr('ledPos', sc(LP), '<i2'); arr('ledIdx', np.vstack(LI).ravel(), '<u2'); arr('led', np.vstack(LG).ravel(), 'u1')
    G = np.load(WORK + 'pack.npz')['closed'].astype('f8'); ny, nx = G.shape[1:3]; CX, CY = 45, 72
    fy = np.linspace(0, ny-1, CY+1); fx = np.linspace(0, nx-1, CX+1)
    j0 = np.minimum(fy.astype(int), ny-2); i0 = np.minimum(fx.astype(int), nx-2); a = (fy-j0)[None, :, None, None]; b = (fx-i0)[None, None, :, None]
    g2 = lambda dj, di: G[:, j0+dj][:, :, i0+di]
    R = (g2(0, 0)*(1-a)+g2(1, 0)*a)*(1-b)+(g2(0, 1)*(1-a)+g2(1, 1)*a)*b
    R[..., 2] = (R[..., 2]-G[..., 2].max()*.42)*.72
    arr('pack', np.round(R*1e5).ravel(), '<i2')
    head = json.dumps({'parts': parts, 'pack': [CX, CY], 'pano': [PLON, PLAT0, PLAT1], 'peak': [round(p, 5) for p in peak]}).encode(); head += b' '*(-len(head) % 4)
    files['shapes'] = put('shapes', struct.pack('<I', len(head)) + head + blob, 'bin')
    ts = ', '.join(f'{k}: "{v}"' for k, v in files.items())
    open(HERE + '/../../../src/components/cards/stage/art-files.ts', 'w', newline='\n').write("// Written by scripts/cards-bench/blender/bake.py (pack). Don't edit by hand.\nexport const ART_FILES: { stage: string; foil: string; shapes: string; smoke?: string } = { " + ts + ' };\n')
    print('TRIS', len(np.vstack(I)), 'LED', len(np.vstack(LI)), 'FILES', files)
