"""Turns a white-on-black picture into solid shapes: outlines at the half-grey line, then an extruded, bevelled curve."""
import bpy, numpy as np

def load(path):
    i = bpy.data.images.load(path, check_existing=True); w, h = i.size
    a = np.empty(w*h*4, 'f4'); i.pixels.foreach_get(a)
    return a.reshape(h, w, 4)[::-1, :, 0]                     # row 0 = top

def outlines(a, tol=.35):
    """Marching squares with sub-pixel crossings. Returns closed loops of (x, y) in pixels, y down."""
    a = np.pad(a, 1); b = a > .5
    cells = np.argwhere((b[:-1, :-1] != b[1:, :-1]) | (b[:-1, :-1] != b[:-1, 1:]) | (b[:-1, :-1] != b[1:, 1:]))
    nxt = {}
    def cut(p, q):
        v0, v1 = a[p], a[q]; t = (.5-v0)/(v1-v0)
        return (p[1]+(q[1]-p[1])*t - .5, p[0]+(q[0]-p[0])*t - .5)
    pos = {}
    for y, x in cells:
        y = int(y); x = int(x)
        c = [(y, x), (y, x+1), (y+1, x+1), (y+1, x)]; s = [bool(b[p]) for p in c]
        ent = []; ext = []
        for k in range(4):
            p, q = c[k], c[(k+1) % 4]
            if s[k] != s[(k+1) % 4]:
                key = (p, q) if p < q else (q, p)
                if key not in pos: pos[key] = cut(*key)
                (ext if s[k] else ent).append((k, key))
        for k, key in ext:                                      # pair each exit with the entry just before it
            e = max(ent, key=lambda z: (z[0]-k) % 4)
            nxt[key] = e[1]
    loops = []
    while nxt:
        k0, k = next(iter(nxt.items())); del nxt[k0]; L = [pos[k0]]
        while k != k0: L.append(pos[k]); k = nxt.pop(k)
        P = simplify(np.array(L), tol)
        if len(P) > 2: loops.append(P)
    return loops

def simplify(P, tol):
    if len(P) < 5: return P
    m = int(np.argmax(((P-P[0])**2).sum(1))); keep = {0, m}; st = [(0, m), (m, len(P))]
    Q = np.vstack([P, P[:1]])
    while st:
        i, j = st.pop()
        if j-i < 2: continue
        d = Q[j]-Q[i]; n = np.hypot(*d) or 1; r = Q[i+1:j]-Q[i]
        e = abs(d[0]*r[:, 1]-d[1]*r[:, 0])/n; k = int(e.argmax())
        if e[k] > tol: keep.add(i+1+k); st += [(i, i+1+k), (i+1+k, j)]
    return P[sorted(keep)]

def solid(name, path, mat, parent, z, depth, bevel=0.0, res=3, rim=None, px=.0001, size=(2000, 2800)):
    """Extrudes the picture's shapes from z up by depth (metres), in card space (x right, y up, z out of the face)."""
    c = bpy.data.curves.new(name, 'CURVE'); c.dimensions = '2D'; c.fill_mode = 'BOTH'
    for P in outlines(load(path)):
        s = c.splines.new('POLY'); s.points.add(len(P)-1); s.use_cyclic_u = True
        X = (P[:, 0]-size[0]/2)*px; Y = (size[1]/2-P[:, 1])*px
        s.points.foreach_set('co', np.stack([X, Y, 0*X, 0*X+1], 1).ravel().astype('f4'))
    c.extrude = depth/2-bevel; c.bevel_depth = bevel; c.bevel_resolution = res; c.offset = -bevel*.6
    o = bpy.data.objects.new(name, c); bpy.context.scene.collection.objects.link(o); c.materials.append(mat)
    o.location = (0, 0, z+depth/2); o.parent = parent
    return o

def tubes(name, path, mat, parent, z, r, px=.0001, size=(2000, 2800), tol=1.2):
    """The picture's outlines as round glass tubes."""
    c = bpy.data.curves.new(name, 'CURVE'); c.dimensions = '3D'; c.bevel_depth = r; c.bevel_resolution = 4
    for P in outlines(load(path), tol):
        s = c.splines.new('POLY'); s.points.add(len(P)-1); s.use_cyclic_u = True
        for q, (x, y) in zip(s.points, P): q.co = ((x-size[0]/2)*px, (size[1]/2-y)*px, 0, 1)
    o = bpy.data.objects.new(name, c); bpy.context.scene.collection.objects.link(o); c.materials.append(mat); o.location = (0, 0, z); o.parent = parent
    return o
