import sys, math, random
sys.path.insert(0, '/home/claude/models')
from hs import *
import bpy
W = sys.argv[1]
reset(); random.seed(5)
WH = M('#f2f4fa', .4, .2); GR = M('#9aa3b8', .5, .5); DK = M('#2e3442', .5, .4); GOLD = M('#ffd76a', .3, .7); BLUEP = M('#2a4fa8', .2, .5)
RED = M('#ff4f6f', .4, .1); GLASS = M('#8fe0ff', .1, .3, '#6fd0ff', .6); FLAME = M('#ffd27a', .3, 0, '#ff9a2a', 3)
def rocket(name, s, legs=True):
    root = empty(name)
    prof = [(0, 0), (.42, 0), (.5, .3), (.55, 1.2), (.56, 2.0), (.52, 2.6), (.42, 3.1), (.28, 3.5), (.12, 3.8), (0, 3.95)]
    lathe('hull', [(r * s, z * s) for r, z in prof], WH, n=28)
    for z0, z1 in ((.55, .75), (2.25, 2.4)): lathe('band', [(.555 * s, z0 * s), (.565 * s, z0 * s), (.565 * s, z1 * s), (.555 * s, z1 * s)], RED, n=28)
    lathe('nose', [(.2 * s, 3.62 * s), (.12 * s, 3.8 * s), (0, 3.96 * s)], RED, n=20)
    for k in range(3):
        z = (1.5 + k * .4) * s if k < 2 else 2.7 * s; a = 0
        if k == 2: continue
        tor('port%d' % k, (0, -.56 * s, z), .14 * s, .035 * s, GR, rot=(math.radians(90), 0, 0), n=20, nr=6); sph('glass%d' % k, (0, -.54 * s, z), .13 * s, GLASS, (1, .35, 1), n=14)
    for i in range(4):
        a = i / 4 * 2 * math.pi + math.pi / 4
        fin = extrude('fin%d' % i, [(0, 0), (.55, -.25), (.62, -.05), (.3, .9), (0, 1.3)], .07 * s, RED, bev=.015)
        fin.scale = (s, s, s); fin.location = (math.cos(a) * .5 * s, math.sin(a) * .5 * s, .15 * s); fin.rotation_euler = (0, 0, a)
        if legs: tube('leg%d' % i, [(math.cos(a) * .45 * s, math.sin(a) * .45 * s, .4 * s), (math.cos(a) * .85 * s, math.sin(a) * .85 * s, 0)], .04 * s, GR, n=6); cyl('pad%d' % i, (math.cos(a) * .85 * s, math.sin(a) * .85 * s, .02 * s), .1 * s, .04 * s, GR, n=10)
    lathe('nozzle', [(.22 * s, .02 * s), (.32 * s, -.25 * s), (.36 * s, -.3 * s), (.26 * s, -.3 * s), (.15 * s, 0)], DK, n=20)
    f = grp('flame', (0, 0, -.3 * s), root); put(cyl('flameC', (0, 0, -.75 * s), .28 * s, .9 * s, FLAME, n=14, r2=.02, rot=(math.radians(180), 0, 0)), f)
    return root
if W == 'rocket':
    rocket('rocket', .55); done('rocket')
if W == 'rocket_big':
    root = empty('rocket_big'); cyl('pad', (0, 0, .2), 2.3, .4, GR, n=32, bev=.04); cyl('padRing', (0, 0, .42), 2.0, .06, M('#ffd23f', .5), n=32)
    for i in range(12): a = i / 12 * 2 * math.pi; sph('padLight%d' % i, (math.cos(a) * 2.15, math.sin(a) * 2.15, .44), .07, M('#9fe6ff', .3, 0, '#6fd8ff', 3), n=8)
    before = set(bpy.data.objects); r = rocket('rocketBig', 1.6)
    for o in set(bpy.data.objects) - before:
        if o is not r and o.parent is None: put(o, r)
    r.location = (0, 0, .9); put(r, root)
    gx = 1.6
    for c in ((gx, .45), (gx, -.45), (gx + .9, .45), (gx + .9, -.45)): cyl('gpost', (c[0], c[1], 3.6), .06, 6.8, M('#e8452c', .5, .3), n=6)
    for k in range(9):
        z = .7 + k * .75
        for (a_, b_) in (((gx, .45), (gx + .9, .45)), ((gx, -.45), (gx + .9, -.45)), ((gx, .45), (gx, -.45)), ((gx + .9, .45), (gx + .9, -.45))): tube('gbar', [(a_[0], a_[1], z), (b_[0], b_[1], z)], .03, M('#e8452c', .5, .3), n=5)
        tube('gdiag', [(gx, .45, z), (gx + .9, .45, z + .75)], .02, M('#e8452c', .5, .3), n=4)
    tube('garm', [(gx, 0, 4.9), (.55, 0, 4.9)], .06, GR, n=6); tube('garm2', [(gx, 0, 3.2), (.6, 0, 3.2)], .06, GR, n=6)
    sph('beacon', (gx + .45, 0, 7.15), .12, M('#ff3a4a', .3, 0, '#ff2a3a', 3), n=10)
    done('rocket_big')
if W == 'rover':
    root = empty('rover'); body = grp('body', (0, 0, 0), root)
    bp = [cube('chassis', (0, 0, .62), (1.0, 1.5, .32), WH, bev=.06), cube('deck', (0, 0, .8), (1.3, 1.6, .04), BLUEP, bev=.01)]
    for i in range(4): bp.append(cube('cellL%d' % i, (0, -.6 + i * .4, .825), (1.25, .02, .01), GR))
    bp += [cyl('mast', (.25, -.55, 1.15), .04, .7, GR, n=8), cube('camHead', (.25, -.6, 1.55), (.32, .18, .16), WH, bev=.03)]
    for s in (1, -1): bp.append(cyl('lens%d' % s, (.25 + s * .08, -.7, 1.56), .045, .04, DK, n=10, rot=(math.radians(90), 0, 0)))
    bp += [cyl('dishPost', (-.3, .5, 1.0), .03, .35, GR, n=6), lathe('dish', [(0, 0), (.3, .06), (.32, .09)], WH, n=20, loc=(-.3, .5, 1.17), rot=(math.radians(-30), 0, 0), cap=False), sph('lamp', (0, -.78, .65), .06, M('#fff2b0', .3, 0, '#ffe08a', 3), n=10)]
    for s in (1, -1):
        bp.append(tube('rocker%d' % s, [(s * .55, .55, .3), (s * .6, 0, .55), (s * .55, -.55, .3)], .04, GR, n=6))
    puts(bp, body)
    k = 0
    for s in (1, -1):
        for y in (-.6, 0, .6):
            wn = grp('wheel%d' % k, (s * .62, y, .25), root); k += 1
            put(cyl('tyre', (s * .62, y, .25), .25, .18, DK, n=18, rot=(0, math.radians(90), 0), bev=.02), wn)
            put(cyl('hubc', (s * .73, y, .25), .1, .04, GR, n=10, rot=(0, math.radians(90), 0)), wn)
            for t in range(6): a = t / 6 * 2 * math.pi; put(cube('tread', (s * .62, y + math.cos(a) * .25, .25 + math.sin(a) * .25), (.19, .05, .04), DK, rot=(-a, 0, 0)), wn)
    done('rover')
if W == 'habitat':
    root = empty('habitat'); cyl('ring', (0, 0, .5), 1.5, 1.0, WH, n=24, bev=.04)
    for i in range(12): a = i / 12 * 2 * math.pi; cube('panel%d' % i, (math.cos(a) * 1.51, math.sin(a) * 1.51, .5), (.04, .5, .7), GR, rot=(0, 0, a))
    lathe('dome', [(1.45, 1.0)] + [(math.cos(t) * 1.45, 1.0 + math.sin(t) * 1.1) for t in [i / 10 * math.pi / 2 for i in range(1, 11)]], GLASS, n=28)
    for i in range(6): a = i / 6 * 2 * math.pi; tube('rib%d' % i, [(math.cos(a) * 1.46 * math.cos(t), math.sin(a) * 1.46 * math.cos(t), 1.0 + math.sin(t) * 1.12) for t in [j / 8 * math.pi / 2 for j in range(9)]], .035, WH, n=5)
    sph('plant', (0, 0, 1.25), .5, M('#5fbf5a', .8), (1, 1, .6), n=12)
    cyl('airlock', (0, -1.75, .55), .5, .9, WH, n=16, rot=(math.radians(90), 0, 0), bev=.03); cyl('door', (0, -2.21, .55), .38, .04, M('#ffd23f', .4), n=16, rot=(math.radians(90), 0, 0))
    for i in range(4): a = i / 4 * 2 * math.pi + math.pi / 4; tube('leg%d' % i, [(math.cos(a) * 1.3, math.sin(a) * 1.3, .2), (math.cos(a) * 1.75, math.sin(a) * 1.75, 0)], .06, GR, n=6)
    cyl('ant', (.8, .8, 2.2), .025, 1.2, GR, n=6); sph('antTip', (.8, .8, 2.82), .07, RED, n=8)
    for i in range(8): a = i / 8 * 2 * math.pi; sph('lt%d' % i, (math.cos(a) * 1.52, math.sin(a) * 1.52, .95), .05, M('#9fe6ff', .3, 0, '#6fd8ff', 3), n=8)
    done('habitat')
if W == 'ufo':
    root = empty('ufo'); MET = M('#c9d2e4', .25, .8)
    lathe('hull', [(0, -.25), (.6, -.22), (1.4, -.05), (1.6, 0), (1.4, .1), (.75, .25), (0, .28)], MET, n=40)
    lathe('glassD', [(.7, .25)] + [(math.cos(t) * .7, .25 + math.sin(t) * .62) for t in [i / 8 * math.pi / 2 for i in range(1, 9)]], M('#bfefff', .05, .2, '#8fe6ff', .25), n=28)
    sph('alienH', (0, 0, .6), .26, M('#7fe07a', .6), (1, .9, 1.05), n=16)
    for s in (1, -1): sph('alienE%d' % s, (s * .1, -.2, .65), .085, M('#111111', .2), (1, .6, 1.3), n=10)
    for i in range(14): a = i / 14 * 2 * math.pi; sph('rimL%d' % i, (math.cos(a) * 1.55, math.sin(a) * 1.55, 0), .07, M(['#ff7eb6', '#ffe08a', '#7fd3ff'][i % 3], .3, 0, ['#ff5fa8', '#ffcf3a', '#5fc8ff'][i % 3], 3), n=8)
    lathe('glowRing', [(.45, -.3), (.55, -.3), (.55, -.24), (.45, -.24)], M('#bff6ff', .3, 0, '#7fe6ff', 3), n=24)
    done('ufo')
if W.startswith('asteroid'):
    k = int(W[-1]); random.seed(k * 7 + 1); empty(W); ROCK = M(['#8a8098', '#9a8a7a', '#7a7a8c'][k], .95)
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=4, radius=1.0)
    craters = [(Vector((random.uniform(-1, 1), random.uniform(-1, 1), random.uniform(-1, 1))).normalized(), random.uniform(.2, .45)) for _ in range(6)]
    from mathutils import noise
    for v in bm.verts:
        d = v.co.normalized(); f = 1 + .25 * noise.noise(d * (1.6 + k * .3)) + .08 * noise.noise(d * 5)
        for c, r in craters:
            ang = d.angle(c)
            if ang < r * 1.3: t = ang / r; f -= .12 * (1 - t * t) if t < 1 else -.04 * (1 - (t - 1) / .3)
        v.co = d * f
    bm.verts.ensure_lookup_table(); o = bpy.data.objects.new(W, bpy.data.meshes.new(W)); bm.to_mesh(o.data); bm.free()
    o.scale = (1, .8 + k * .1, .75); bpy.context.scene.collection.objects.link(o); o.data.materials.append(ROCK)
    for p in o.data.polygons: p.use_smooth = False
    done(W)
