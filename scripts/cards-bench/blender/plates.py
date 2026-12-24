"""Sculpts one relief per card design and writes what a phone needs to light it live.

blender -b --python plates.py -- [names...]      -> work/plate-<name>.png  (six grey tiles, top row: slope x, slope y, height; bottom row: glow, open sky, part)
Card pixels: 1000 x 1400 (a Moment is 1400 x 1000), y down, height 0 (back of the window) to 70 (front of the frame).
Parts: body 0, frame .5, trim 1. Glow marks strips that give light.
"""
import json, math, os, random, sys, time
import bpy, numpy as np
A = sys.argv[sys.argv.index('--')+1:]
WORK = os.path.abspath(os.path.dirname(os.path.abspath(__file__)) + '/../../../../source/work') + '/'
TOP = 70.0; W, H = 1000, 1400
BODY, FRAME, TRIM, GLOW = 'body', 'frame', 'trim', 'glow'
objs = []

def reset(w, h):
    global W, H, objs
    bpy.ops.wm.read_factory_settings(use_empty=True); W, H = w, h; objs = []
def P2(x, y): return (x-W/2, H/2-y)
def put(name, data, cls):
    o = bpy.data.objects.new(name, data); bpy.context.scene.collection.objects.link(o); o['cls'] = cls; data.materials.append(None); objs.append(o); return o
def poly(pts, z0, z1, cls, bevel=2.0, holes=(), res=2):
    c = bpy.data.curves.new('p', 'CURVE'); c.dimensions = '2D'; c.fill_mode = 'BOTH'
    for L in (pts, *holes):
        s = c.splines.new('POLY'); s.points.add(len(L)-1); s.use_cyclic_u = True
        for q, (x, y) in zip(s.points, L): q.co = (*P2(x, y), 0, 1)
    bevel = min(bevel, (z1-z0)/2*.98); c.extrude = (z1-z0)/2-bevel; c.bevel_depth = bevel; c.bevel_resolution = res; c.offset = -bevel
    o = put('poly', c, cls); o.location.z = (z0+z1)/2; return o
def mesh(verts, faces, cls, smooth=False):
    m = bpy.data.meshes.new('m'); m.from_pydata([(*P2(x, y), z) for x, y, z in verts], [], faces)
    if smooth: m.polygons.foreach_set('use_smooth', [True]*len(m.polygons))
    return put('mesh', m, cls)
def rr(x0, y0, x1, y1, r, seg=8):
    return [(cx+r*math.cos(math.radians(a+90*k/seg)), cy+r*math.sin(math.radians(a+90*k/seg))) for cx, cy, a in ((x1-r, y0+r, -90), (x1-r, y1-r, 0), (x0+r, y1-r, 90), (x0+r, y0+r, 180)) for k in range(seg+1)]
def cham(x0, y0, x1, y1, k): return [(x0+k, y0), (x1-k, y0), (x1, y0+k), (x1, y1-k), (x1-k, y1), (x0+k, y1), (x0, y1-k), (x0, y0+k)]
def step(x0, y0, x1, y1, s): return [(x0+2*s, y0), (x1-2*s, y0), (x1-2*s, y0+s), (x1-s, y0+s), (x1-s, y0+2*s), (x1, y0+2*s), (x1, y1-2*s), (x1-s, y1-2*s), (x1-s, y1-s), (x1-2*s, y1-s), (x1-2*s, y1), (x0+2*s, y1), (x0+2*s, y1-s), (x0+s, y1-s), (x0+s, y1-2*s), (x0, y1-2*s), (x0, y0+2*s), (x0+s, y0+2*s), (x0+s, y0+s), (x0+2*s, y0+s)]
def circ(cx, cy, r, n=96, a0=0): return [(cx+r*math.cos(a0+2*math.pi*k/n), cy+r*math.sin(a0+2*math.pi*k/n)) for k in range(n)]
def bar(x0, y0, x1, y1, w, z0, z1, cls, bevel=1.5):
    n = math.hypot(x1-x0, y1-y0) or 1; px, py = -(y1-y0)/n*w/2, (x1-x0)/n*w/2
    return poly([(x0+px, y0+py), (x1+px, y1+py), (x1-px, y1-py), (x0-px, y0-py)], z0, z1, cls, bevel)
def ring(cx, cy, r, w, z0, z1, cls, bevel=2, n=128): return poly(circ(cx, cy, r+w/2, n), z0, z1, cls, bevel, (circ(cx, cy, r-w/2, n),))
def ridge(x0, y0, x1, y1, w0, w1, z, h, cls):
    """A roof-shaped ridge from one point to another."""
    n = math.hypot(x1-x0, y1-y0) or 1; ux, uy = -(y1-y0)/n, (x1-x0)/n
    v = [(x0+ux*w0/2, y0+uy*w0/2, z), (x0, y0, z+h*w0/max(w0, w1)), (x0-ux*w0/2, y0-uy*w0/2, z), (x1+ux*w1/2, y1+uy*w1/2, z), (x1, y1, z+h), (x1-ux*w1/2, y1-uy*w1/2, z)]
    return mesh(v, [(0, 1, 4, 3), (1, 2, 5, 4), (0, 2, 1), (3, 4, 5)], cls)
def dome(cx, cy, r, z, h, cls, n=24, m=8, sx=1.0):
    v = [(cx, cy, z+h)]; f = []
    for j in range(1, m+1):
        a = j/m*math.pi/2
        for k in range(n): t = 2*math.pi*k/n; v.append((cx+sx*r*math.sin(a)*math.cos(t), cy+r*math.sin(a)*math.sin(t), z+h*math.cos(a)))
    for k in range(n): f.append((0, 1+k, 1+(k+1) % n))
    for j in range(m-1):
        for k in range(n): a = 1+j*n; f.append((a+k, a+n+k, a+n+(k+1) % n, a+(k+1) % n))
    return mesh(v, f, cls, True)
def frame(win, outer=None, trim=13, lip=10, rule=True):
    """The card's front: a plate with a window through it, a metal edge, a metal lip and a line over the name."""
    outer = outer or rr(0, 0, W, H, 44); grow = lambda L, d: inset(L, -d)
    poly(outer, 0, TOP, FRAME, 1, (win,)); poly(outer, TOP-3, TOP+4, TRIM, 2.4, (inset(outer, trim),)); poly(grow(win, lip), TOP-3, TOP+4, TRIM, 2.4, (win,))
    if rule: bar(84, 1112, W-84, 1112, 5, TOP-1, TOP+3, TRIM, 1)
def inset(L, d):
    """Moves an outline in by d along its corner normals (enough for these simple shapes)."""
    n = len(L); s = sum(L[i][0]*L[(i+1) % n][1]-L[(i+1) % n][0]*L[i][1] for i in range(n)); sg = 1 if s > 0 else -1; R = []
    for i in range(n):
        (ax, ay), (bx, by), (cx, cy) = L[i-1], L[i], L[(i+1) % n]; u = (bx-ax, by-ay); v = (cx-bx, cy-by); lu = math.hypot(*u) or 1; lv = math.hypot(*v) or 1
        n1 = (-u[1]/lu*sg, u[0]/lu*sg); n2 = (-v[1]/lv*sg, v[0]/lv*sg); k = 1+n1[0]*n2[0]+n1[1]*n2[1]; k = max(k, .3); R.append((bx+(n1[0]+n2[0])/k*d, by+(n1[1]+n2[1])/k*d))
    return R
def back(z=0): poly([(6, 6), (W-6, 6), (W-6, H-6), (6, H-6)], z-20, z, BODY, .5)
WIN = (52, 146, 948, 1034)

# ================================================================ the sets
def genesis():
    frame(rr(*WIN, 22)); back()
    for k in range(75): bar(46+k*12.2, 130, 46+k*12.2, 1050, 7.4, 0, 6, BODY, 2)
    for x, w, c, z in ((235, 74, TRIM, 14), (150, 16, TRIM, 18), (850, 60, TRIM, 14)): bar(x-200, 110, x+200, 1070, w, 4, z, c, 3)
    for x in (300, 795): bar(x-200, 110, x+200, 1070, 10, 4, 12, GLOW, 2)
    bar(40, 1026, 960, 1026, 18, 0, 34, FRAME, 3); bar(56, 1010, 944, 1010, 5, 20, 36, GLOW, 1)
def meridian():
    w = step(60, 150, 940, 1034, 24); frame(w, lip=9); poly(inset(w, -26), TOP-3, TOP+3, TRIM, 1.5, (inset(w, -21),)); poly(inset(w, 18), 0, 44, TRIM, 4, (inset(w, 30),)); back()
    for k in range(40):
        a = 2*math.pi*k/40; r = 1000; big = k % 2 == 0
        ridge(500+60*math.cos(a), 590+60*math.sin(a), 500+r*math.cos(a), 590+r*math.sin(a), 6, 122 if big else 66, 0, 26 if big else 12, BODY)
    ring(500, 590, 372, 12, 0, 40, TRIM, 5); ring(500, 590, 346, 5, 0, 34, TRIM, 2)
    for k in range(60): a = 2*math.pi*k/60; bar(500+386*math.cos(a), 590+386*math.sin(a), 500+(410 if k % 5 else 428)*math.cos(a), 590+(410 if k % 5 else 428)*math.sin(a), 4, 0, 34, TRIM, 1.5)
    for sx in (-1, 1):
        for r in range(40, 190, 30): ring(500+sx*430, 160, r, 6, 0, 46, TRIM, 2.5, 64)
    for y in range(1000, 1040, 12): bar(60, y, 940, y, 5, 0, 38, TRIM, 2)
def circuit():
    frame(cham(48, 146, 952, 1034, 58), cham(0, 0, 1000, 1400, 46), lip=6); back(); r = random.Random(3)
    for x in range(60, 960, 40): bar(x, 140, x, 1040, 1.6, 0, 1.6, BODY, .6)
    for y in range(150, 960, 40): bar(40, y, 960, y, 1.6, 0, 1.6, BODY, .6)
    for k in range(34):
        x, y = 80+40*r.randrange(22), 190+40*r.randrange(18); lit = GLOW if r.random() < .5 else TRIM
        x2 = min(920, max(80, x+40*r.choice((-5, -4, -3, 3, 4, 5)))); d = r.choice((-1, 1)); y2 = min(960, max(170, y+d*40*r.randrange(2, 6))); z = 6+r.random()*8; k2 = 24 if x2 > x else -24; ky = 24 if y2 > y else -24
        bar(x, y, x2-k2, y, 6, 0, z, lit); bar(x2-k2, y, x2, y+ky, 6, 0, z, lit); bar(x2, y+ky, x2, y2, 6, 0, z, lit)
        for a, b in ((x, y), (x2, y2)): poly(circ(a, b, 11, 20), 0, z+6, TRIM, 3, (circ(a, b, 5, 16),))
    for a, b, w, h in ((150, 640, 150, 110), (720, 300, 130, 90), (690, 760, 170, 120)):
        poly(rr(a, b, a+w, b+h, 8), 0, 22, FRAME, 3)
        for t in range(6): bar(a+14+t*(w-28)/5, b-14, a+14+t*(w-28)/5, b+h+14, 7, 0, 10, TRIM, 1.5)
    for sx in (-1, 1):
        for y, d in ((186, 1), (985, -1)): bar(500+sx*420, y, 500+sx*350, y, 7, 0, 40, GLOW, 2); bar(500+sx*420, y, 500+sx*420, y+d*70, 7, 0, 40, GLOW, 2)
def monolith():
    frame(cham(64, 158, 936, 1030, 14), rr(0, 0, 1000, 1400, 30), trim=8, lip=6, rule=False); back(); r = random.Random(11)
    poly(cham(34, 34, 966, 1366, 10), TOP-2, TOP+3, FRAME, 1.5, (cham(44, 44, 956, 1356, 8),))
    n = 10; V = []; F = []                                      # a rock face split into rough planes
    for j in range(n+1):
        for i in range(n+1): V.append((20+i*96+(r.uniform(-34, 34) if 0 < i < n else 0)+(j % 2)*22, 120+j*94+(r.uniform(-32, 32) if 0 < j < n else 0), r.uniform(0, 34)))
    for j in range(n):
        for i in range(n): a = j*(n+1)+i; F += [(a, a+n+1, a+1), (a+1, a+n+1, a+n+2)] if (i+j) % 2 else [(a, a+n+1, a+n+2), (a, a+n+2, a+1)]
    mesh(V, F, BODY)
    for k in range(3): bar(60, 1000+k*16, 940, 1000+k*16, 15, 0, 30+k*10, FRAME, 3)
    bar(250, 1112, 750, 1112, 5, TOP-1, TOP+3, TRIM, 1)
def halo():
    c = (500, 588); poly(rr(0, 0, 1000, 1400, 44), 0, TOP, FRAME, 1, (circ(*c, 392),)); poly(rr(0, 0, 1000, 1400, 44), TOP-3, TOP+4, TRIM, 2.4, (rr(9, 9, 991, 1391, 36),))
    ring(*c, 399, 14, TOP-6, TOP+6, TRIM, 5); ring(*c, 380, 8, 0, 56, GLOW, 3); ring(*c, 366, 12, 0, 40, TRIM, 5); back()
    for k in range(30): ring(*c, 20+k*11.4, 6, 0, 3+k*.7, BODY, 2, 96)
    for k in range(12): a = 2*math.pi*k/12; bar(c[0]+430*math.cos(a), c[1]+430*math.sin(a), c[0]+446*math.cos(a), c[1]+446*math.sin(a), 3.5, TOP-1, TOP+3, TRIM, 1)
    ring(*c, 456, 2.5, TOP-1, TOP+2, TRIM, .8); bar(400, 1246, 600, 1246, 3, TOP-1, TOP+2, TRIM, .8)
def tide():
    frame(rr(44, 146, 956, 1034, 6), rr(0, 0, 1000, 1400, 20), trim=7, lip=7, rule=False); back()
    for i in range(40):
        for j in range(26):
            r = 8.5*(1-j/27); x, y = 58+i*23+(j % 2)*11.5, 162+j*20
            if r > 1.6 and math.hypot(x-700, y-400) > 200: poly(circ(x, y, r, 12), 0, 4, BODY, 1.4, res=1)
    poly(circ(700, 400, 186, 96), 0, 12, TRIM, 4); ring(700, 400, 206, 6, 0, 8, TRIM, 2)
    for k in range(8):
        y0 = 700+k*44; amp = 26-k*1.2; ph = k*1.9; wl = 118+k*9
        def top(x, y0=y0, amp=amp, ph=ph, wl=wl): s = math.sin(x/wl*2*math.pi/2+ph); return y0-amp*(abs(s)**1.6)*2+amp
        L = [(x, top(x)) for x in range(20, 981, 8)]+[(980, 1100), (20, 1100)]; poly(L, 0, 12+k*6.5, BODY if k % 2 else FRAME, 3)
        for x in range(20, 973, 16): bar(x, top(x)+15, x+17, top(x+17)+15, 5, 0, 14+k*6.5, TRIM, 1)
    bar(70, 1040, 930, 1040, .1, 0, 1, BODY, .01)

# ============================================================= the inserts
def city():
    frame(rr(*WIN, 14)); back(); r = random.Random(5)
    poly(circ(800, 285, 66, 48), 0, 8, GLOW, 3)
    for lay, (z, y0, wd) in enumerate(((8, 560, 74), (20, 680, 96), (34, 800, 122))):
        x = 30-r.random()*50
        while x < 970:
            w = wd*(.7+.6*r.random()); y = y0+r.uniform(-110, 90); poly([(x, y), (x+w-6, y), (x+w-6, 1040), (x, 1040)], 0, z, BODY, 2, res=1)
            if r.random() < .5: poly([(x+w*.25, y-34), (x+w*.7, y-34), (x+w*.7, y+4), (x+w*.25, y+4)], 0, z-2, BODY, 2, res=1)
            nx = int(w//17)
            for i in range(nx):
                for j in range(int((1000-y)//24)):
                    if r.random() < .36 and not (lay == 2 or 215 < x+9+i*16 < 785 and 660 < y+14+j*24 < 860) or lay == 2 and r.random() < .3 and y+14+j*24 > 870: a, b = x+9+i*16, y+14+j*24; mesh([(a, b, z+.6), (a+8, b, z+.6), (a+8, b+12, z+.6), (a, b+12, z+.6)], [(0, 3, 2, 1)], GLOW)
            x += w
    poly(rr(236, 742, 764, 838, 8), 0, 42, FRAME, 3)
    for x in (300, 700): bar(x, 700, x, 860, 12, 30, 52, FRAME, 2)
    bar(240, 700, 760, 700, 16, 34, 56, TRIM, 3); bar(240, 732, 760, 732, 6, 34, 50, FRAME, 1)
    for x in range(250, 760, 40): bar(x, 700, x+20, 732, 5, 34, 48, FRAME, 1); bar(x+20, 732, x+40, 700, 5, 34, 48, FRAME, 1)
    for k in range(5): bar(40, 1008+k*7, 960, 1008+k*7, 4, 0, 40, TRIM, 1)
def boom():
    frame(rr(40, 40, 960, 1034, 10), rr(0, 0, 1000, 1400, 26), trim=10, lip=9, rule=False); back(); r = random.Random(2)
    for k in range(32): a = 2*math.pi*k/32; ridge(500, 560, 500+1000*math.cos(a), 560+1000*math.sin(a), 4, 98, 0, 16, BODY if k % 2 else TRIM)
    for i in range(34):
        for j in range(36):
            x, y = 52+i*27+(j % 2)*13.5, 52+j*27; d = math.hypot(x-500, y-560)
            if d > 430: poly(circ(x, y, min(10, (d-400)/24), 10), 0, 18, FRAME, 2, res=1)
    def star(n, r0, r1, seed, sx=1.0):
        q = random.Random(seed); return [(500+sx*(r1 if k % 2 == 0 else r0)*(1+q.uniform(-.09, .09))*math.cos(math.pi*k/n), 560+(r1 if k % 2 == 0 else r0)*(1+q.uniform(-.09, .09))*math.sin(math.pi*k/n)) for k in range(2*n)]
    poly(star(18, 330, 480, 1), 0, 30, FRAME, 5); poly(star(16, 290, 430, 4), 0, 44, GLOW, 5); poly(star(16, 270, 398, 4), 0, 54, BODY, 6)
def milestone():
    frame(rr(*WIN, 10), trim=10); back()
    for sx in (-1, 1):
        for k in range(5): bar(500+sx*(446-k*22), 210, 500+sx*(446-k*22), 960, 19, 0, 34-abs(k-2)*7, FRAME, 8)
        for y, w, z in ((176, 130, 48), (196, 118, 42), (972, 118, 42), (996, 134, 50)): bar(500+sx*402-w/2, y, 500+sx*402+w/2, y, 20, 0, z, TRIM, 4)
    poly(circ(500, 560, 306, 96), 0, 12, BODY, 5); ring(500, 560, 306, 10, 0, 22, TRIM, 4)
    for sx in (-1, 1):
        for k in range(15):
            t = math.radians(100+k*10.4); R = 266; x, y = 500+sx*R*math.cos(t)*-1, 560+R*math.sin(t)
            for side in (-1, 1):
                a = t+math.pi/2+side*.62; L = 62-k*1.4; dx, dy = -sx*math.cos(a), math.sin(a); nx, ny = -dy, dx
                v = [(x, y, 14), (x+dx*L*.5+nx*13, y+dy*L*.5+ny*13, 16), (x+dx*L, y+dy*L, 18), (x+dx*L*.5-nx*13, y+dy*L*.5-ny*13, 16), (x+dx*L*.5, y+dy*L*.5, 36)]; mesh(v, [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)], TRIM)
    bar(60, 1020, 940, 1020, 20, 0, 52, FRAME, 4)
def shield(cx, cy, s): 
    L = [(cx, cy-s), (cx+.52*s, cy-.80*s), (cx+.86*s, cy-.76*s)]
    for k in range(9): t = k/8; L.append((cx+s*.86*(1-t**2.1)+0*t, cy-s*.3+s*1.4*t))
    return L[:-1]+[(cx, cy+1.1*s)]+[(2*cx-x, y) for x, y in reversed(L[1:-1])]
def rookie():
    frame(rr(*WIN, 22)); back()
    for k in range(-14, 30): bar(40, 200+k*54, 500, 60+k*54+200, 26, 0, 8 if k % 2 else 14, BODY, 4); bar(960, 200+k*54, 500, 60+k*54+200, 26, 0, 8 if k % 2 else 14, BODY, 4)
    poly(shield(500, 575, 416), 0, 20, TRIM, 6); poly(shield(500, 575, 392), 0, 30, FRAME, 6); poly(shield(500, 575, 366), 0, 36, GLOW, 3); poly(shield(500, 575, 356), 0, 38, BODY, 5)
    for k in range(12): bar(180+k*0, 330+k*58, 820, 330+k*58, 3, 30, 41, BODY, 1)
def duo():
    frame(rr(*WIN, 18)); back()
    bolt = [(706, 120), (420, 566), (560, 580), (296, 1060)]; n = [(x+34, y) for x, y in bolt]
    for k in range(-10, 60): bar(40, k*34-260, 540, k*34+240, 17, 0, 9, BODY, 4)
    poly([(700, 110), (430, 560), (575, 575), (290, 1070), (980, 1070), (980, 110)], 0, 16, FRAME, 3)
    for k in range(44): x = 300+k*17; bar(x, 110, x, 1070, 6, 0, 20 if x > 700 else 15, FRAME, 2)
    poly([(738, 110), (470, 540), (628, 556), (330, 1070), (262, 1070), (520, 610), (366, 592), (664, 110)], 0, 40, TRIM, 6); poly([(716, 110), (440, 556), (596, 572), (306, 1070), (286, 1070), (548, 596), (398, 578), (690, 110)], 0, 46, GLOW, 3)
def holiday():
    frame(rr(*WIN, 26)); back(); r = random.Random(8)
    def flake(cx, cy, R, z, cls):
        for k in range(6):
            a = math.pi/3*k+.2; ux, uy = math.cos(a), math.sin(a); bar(cx, cy, cx+ux*R, cy+uy*R, R*.07, 0, z, cls, R*.018)
            for t, l in ((.42, .30), (.66, .24), (.86, .13)):
                for s in (-1, 1): b = a+s*math.pi/3; bar(cx+ux*R*t, cy+uy*R*t, cx+ux*R*t+math.cos(b)*R*l, cy+uy*R*t+math.sin(b)*R*l, R*.055, 0, z, cls, R*.015)
        poly(circ(cx, cy, R*.12, 6), 0, z+3, cls, 2)
    flake(500, 560, 400, 14, TRIM); flake(170, 330, 110, 12, BODY); flake(850, 860, 130, 12, BODY); flake(845, 330, 90, 12, BODY); flake(160, 800, 90, 12, BODY)
    for k in range(70): x, y = r.uniform(60, 940), r.uniform(160, 960); dome(x, y, r.uniform(3, 9), 0, 6, BODY, 10, 3)
    px = None
    for k in range(15):
        x = 74+k*61; y = 186+30*math.sin(k*1.1)+18
        if px: bar(*px, x, y-12, 5, 30, 40, FRAME, 1.5)
        px = (x, y-12); bar(x, y-10, x, y+4, 12, 30, 44, TRIM, 2); dome(x, y+18, 16, 30, 22, GLOW, 20, 6)
    for k, (y, z) in enumerate(((930, 26), (965, 38), (1000, 50))): poly([(x, y+22*math.sin(x/130+k*2)) for x in range(30, 971, 20)]+[(970, 1090), (30, 1090)], 0, z, FRAME, 8)

# ============================================= the Player Cards that level up
OCT = lambda d=0: cham(d, d, 1000-d, 1400-d, 58-d*.42)
def pframe(win):
    poly(OCT(), 0, TOP, FRAME, 1, (win,)); poly(OCT(), TOP-3, TOP+5, TRIM, 3, (OCT(15),)); poly(OCT(24), TOP-2, TOP+2, TRIM, .8, (OCT(27),)); poly(inset(win, -11), TOP-3, TOP+5, TRIM, 3, (win,))
def tier_metal():
    win = cham(60, 150, 940, 944, 150); pframe(win); back()
    for k in range(26):                                        # a turned, engine-cut rosette
        R = 40+k*22; L = [(500+(R+7*math.sin(12*t+k*.55))*math.cos(t), 548+(R+7*math.sin(12*t+k*.55))*math.sin(t)) for t in (2*math.pi*i/180 for i in range(180))]
        poly(L, 0, 10, BODY, 4, ([(500+(x-500)*(R-9)/R, 548+(y-548)*(R-9)/R) for x, y in L],), res=1)
    poly(inset(win, 26), 0, 34, TRIM, 5, (inset(win, 40),))
    for x, y in ((230, 176), (770, 176), (230, 918), (770, 918), (86, 320), (914, 320), (86, 774), (914, 774)): dome(x, y, 9, 30, 12, TRIM, 16, 5)
def facets(levels, cls=BODY):
    """A cut stone: rings of points joined by flat triangles."""
    v = []; f = []; at = []
    for n, rx, ry, z, tw in levels:
        at.append((len(v), n)); v += [(500+rx*math.cos(2*math.pi*(k+tw)/n), 548+ry*math.sin(2*math.pi*(k+tw)/n), z) for k in range(n)]
    for i, ((a, n), (b, m)) in enumerate(zip(at, at[1:])):
        for k in range(n):
            j = (k+1) % n                                       # rings are half a step apart, so each point faces the middle of the next edge
            f += [(a+k, b+k, b+j), (a+k, b+j, a+j)] if levels[i][4] else [(a+k, b+k, a+j), (a+j, b+k, b+j)]
    a, n = at[-1]; f.append(tuple(a+k for k in range(n)))
    return mesh(v, f, cls)
def tier_gem():
    win = cham(60, 150, 940, 944, 150); pframe(win); back()
    facets([(8, 640, 600, 40, .5), (8, 470, 440, 4, 0), (8, 400, 372, 30, .5), (8, 285, 262, 46, 0), (8, 190, 172, 30, .5)]); poly(inset(win, 12), 0, 44, TRIM, 4, (inset(win, 19),))
def tier_diamond():
    win = cham(60, 150, 940, 944, 150); pframe(win); back()
    facets([(16, 660, 620, 52, .5), (16, 520, 486, 10, 0), (16, 440, 410, 40, .5), (16, 350, 324, 14, 0), (16, 262, 240, 48, .5), (16, 170, 152, 26, 0), (16, 80, 70, 44, .5)]); poly(inset(win, 12), 0, 44, GLOW, 4, (inset(win, 17),))
    for k in range(8): a = math.pi/4*k+math.pi/8; dome(500+458*math.cos(a), 548+410*math.sin(a), 13, 40, 16, TRIM, 8, 3)
def tier_eclipse():
    win = cham(60, 150, 940, 944, 150); pframe(win); back(); r = random.Random(4)
    for k in range(72): a = 2*math.pi*k/72; R = 560 if k % 6 == 0 else r.uniform(360, 470); ridge(500+R*math.cos(a), 548+R*math.sin(a), 500+300*math.cos(a), 548+300*math.sin(a), 2, 20, 0, 14, TRIM if k % 6 == 0 else BODY)
    ring(500, 548, 316, 16, 0, 40, GLOW, 6); ring(500, 548, 336, 7, 0, 30, TRIM, 3); dome(500, 548, 306, 4, 34, FRAME, 96, 24)
    for x, y, s in ((170, 300, 1), (830, 300, -1), (170, 796, 1), (830, 796, -1)): ring(x, y, 34, 5, 0, 24, TRIM, 2, 48); dome(x, y, 14, 0, 26, GLOW, 20, 6)
def multiplier():
    c = (500, 590); win = cham(60, 176, 940, 960, 90); pframe(win); back()
    for k, (R, w, z, cl) in enumerate(((420, 40, 14, BODY), (366, 10, 26, TRIM), (330, 46, 18, BODY), (292, 6, 30, GLOW), (262, 34, 14, BODY), (226, 8, 24, TRIM))): ring(*c, R, w, 0, z, cl, 3)
    for k in range(48): a = 2*math.pi*k/48; bar(c[0]+400*math.cos(a), c[1]+400*math.sin(a), c[0]+438*math.cos(a), c[1]+438*math.sin(a), 9, 0, 22, TRIM if k % 4 == 0 else BODY, 2)
    for k in range(24): a = 2*math.pi*k/24; bar(c[0]+314*math.cos(a), c[1]+314*math.sin(a), c[0]+346*math.cos(a+.09), c[1]+346*math.sin(a+.09), 12, 0, 28, FRAME, 3)
    for sx in (-1, 1):
        for k in range(3): x = 500+sx*(400+k*28); poly([(x, 540), (x+sx*30, 590), (x, 640), (x+sx*16, 640), (x+sx*46, 590), (x+sx*16, 540)], 0, 40, GLOW, 3)
def moment():
    c = (1140, 420); poly(rr(0, 0, 1400, 1000, 44), 0, TOP, FRAME, 1, (rr(46, 46, 1354, 640, 22),)); poly(rr(0, 0, 1400, 1000, 44), TOP-3, TOP+5, TRIM, 3, (rr(14, 14, 1386, 986, 34),)); poly(rr(36, 36, 1364, 650, 30), TOP-3, TOP+4, TRIM, 2.5, (rr(46, 46, 1354, 640, 22),)); back(); r = random.Random(6)
    for k in range(64): a = 2*math.pi*k/64+r.uniform(-.02, .02); ridge(c[0]+170*math.cos(a), c[1]+170*math.sin(a), c[0]+1400*math.cos(a), c[1]+1400*math.sin(a), 6, 150, 0, r.uniform(8, 34), BODY)
    ring(*c, 172, 18, 0, 58, TRIM, 6); ring(*c, 150, 8, 0, 48, GLOW, 3); poly(circ(*c, 140, 96), 0, 34, FRAME, 4)
    bar(72, 752, 1328, 752, 3, TOP-1, TOP+3, TRIM, 1)
ALL = {'pinstripe': genesis, 'rings': meridian, 'circuit': circuit, 'monolith': monolith, 'halo': halo, 'wave': tide, 'city': city, 'boom': boom, 'milestone': milestone, 'rookie': rookie, 'duo': duo, 'holiday': holiday, 'metal': tier_metal, 'gem': tier_gem, 'diamond': tier_diamond, 'eclipse': tier_eclipse, 'multiplier': multiplier, 'moment': moment}

# ================================================================ pictures
def mats(second):
    out = {}
    for cls in (BODY, FRAME, TRIM, GLOW):
        m = bpy.data.materials.new(cls); m.use_nodes = True; t = m.node_tree; n = t.nodes; n.clear(); L = t.links; e = n.new('ShaderNodeEmission'); c = n.new('ShaderNodeCombineXYZ'); L.new(c.outputs[0], e.inputs[0]); L.new(e.outputs[0], n.new('ShaderNodeOutputMaterial').inputs[0])
        if second:
            c.inputs[0].default_value = 1 if cls == GLOW else 0; ao = n.new('ShaderNodeAmbientOcclusion'); ao.inputs['Distance'].default_value = 60; ao.samples = 24; L.new(ao.outputs['AO'], c.inputs[1]); c.inputs[2].default_value = {BODY: 0, FRAME: .5, TRIM: 1, GLOW: 0}[cls]
        else:
            g = n.new('ShaderNodeNewGeometry'); s = n.new('ShaderNodeSeparateXYZ'); L.new(g.outputs['Normal'], s.inputs[0]); q = n.new('ShaderNodeSeparateXYZ'); L.new(g.outputs['Position'], q.inputs[0])
            for k in (0, 1): a = n.new('ShaderNodeMath'); a.operation = 'MULTIPLY_ADD'; a.inputs[1].default_value = .5; a.inputs[2].default_value = .5; L.new(s.outputs[k], a.inputs[0]); L.new(a.outputs[0], c.inputs[k])
            d = n.new('ShaderNodeMath'); d.operation = 'DIVIDE'; d.inputs[1].default_value = TOP+6; L.new(q.outputs[2], d.inputs[0]); L.new(d.outputs[0], c.inputs[2])
        out[cls] = m
    return out
def shoot(name):
    S = bpy.context.scene; big = max(W, H); c = bpy.data.cameras.new('c'); c.type = 'ORTHO'; c.ortho_scale = big; c.clip_end = 1000; o = bpy.data.objects.new('c', c); S.collection.objects.link(o); o.location.z = 500; S.camera = o
    p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'OPTIX'; p.get_devices()
    for d in p.devices: d.use = d.type == 'OPTIX'
    S.render.engine = 'CYCLES'; S.cycles.device = 'GPU'; S.cycles.samples = 48; S.cycles.use_denoising = False; S.cycles.use_adaptive_sampling = False; S.cycles.max_bounces = 0; S.world = bpy.data.worlds.new('w'); S.view_settings.view_transform = 'Raw'; S.cycles.filter_width = 1.2
    S.render.resolution_x, S.render.resolution_y = int(W*.64), int(H*.64); S.render.resolution_percentage = 100; S.render.image_settings.file_format = 'OPEN_EXR'; S.render.image_settings.color_depth = '32'; R = []
    for k in (0, 1):
        M = mats(k)
        for q in objs: q.data.materials[0] = M[q['cls']]
        S.render.filepath = WORK + f'plate-{name}-{k}.exr'; bpy.ops.render.render(write_still=True); i = bpy.data.images.load(S.render.filepath); w, h = i.size; a = np.empty(w*h*i.channels, 'f4'); i.pixels.foreach_get(a); R.append(a.reshape(h, w, i.channels)[..., :3]); bpy.data.images.remove(i); os.remove(S.render.filepath)
    a = np.clip(np.vstack([np.hstack([R[1][..., k] for k in range(3)]), np.hstack([R[0][..., k] for k in range(3)])]), 0, 1)[..., None].repeat(3, -1)   # six grey pictures: colour compression would smear them into each other
    h, w = a.shape[:2]; i = bpy.data.images.new('o', w, h, alpha=False); i.colorspace_settings.name = 'Non-Color'; i.pixels.foreach_set(np.concatenate([a, np.ones((h, w, 1), 'f4')], -1).astype('f4').ravel()); i.file_format = 'PNG'; i.save(filepath=WORK + f'plate-{name}.png')
    i.file_format = 'WEBP'; i.save(filepath=WORK + f'plate-{name}.webp', quality=80); return os.path.getsize(WORK + f'plate-{name}.webp')//1024
def publish():
    import glob, hashlib
    out = os.path.abspath(WORK + '../../ballsff/public/cards-art') + '/'; F = {}
    for f in glob.glob(out + 'plate-*'): os.remove(f)
    for n in [*ALL, 'pack']: b = open(WORK + f'plate-{n}.webp', 'rb').read(); F[n] = f'plate-{n}-{hashlib.sha256(b).hexdigest()[:8]}.webp'; open(out + F[n], 'wb').write(b)
    open(WORK + '../../ballsff/src/lib/card4/plate-files.ts', 'w', newline='\n').write("// Written by scripts/cards-bench/blender/plates.py (publish). Don't edit by hand.\nimport type { PlateName } from \"./looks\";\nexport const PLATE_FILES: Record<PlateName, string> = " + json.dumps(F, indent=2) + ';\n')
    print('PUBLISHED', len(F), sum(os.path.getsize(out + f) for f in F.values())//1024, 'KB')
if __name__ == '__main__' and A == ['publish']: publish()
elif __name__ == '__main__':
    for name in A or ALL:
        t = time.time(); reset(1400, 1000) if name == 'moment' else reset(1000, 1400)
        try: ALL[name](); print('PLATE', name, len(objs), 'pieces', shoot(name), 'KB', round(time.time()-t, 1), 's')
        except Exception as e: import traceback; print('PLATE FAILED', name); traceback.print_exc()
