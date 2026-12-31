import sys, math, random
sys.path.insert(0, '/home/claude/models')
from hs import *
import bpy
W = sys.argv[1]
reset(); random.seed(4)
MARB = M('#fffaf3', .35); MARB2 = M('#f4ece4', .4); GOLD = M('#ffd56a', .25, .85); PINK = M('#ffd6e8', .5); LAV = M('#b48cff', .45); ROSE = M('#ff8cc6', .45)
GLOW = M('#fff6d8', .2, 0, '#ffe9a8', 3); WIN = M('#ffe9b0', .3, 0, '#ffcf6a', 1.6)
def volute(name, loc, s, m, side):
    pts = []; n = 40
    for i in range(n + 1):
        t = i / n; a = t * 2.6 * math.pi; r = s * (1 - .78 * t)
        pts.append((loc[0] + side * (r * math.cos(a)), loc[1], loc[2] + r * math.sin(a)))
    return tube(name, pts, s * .16, m, n=10, r_end=s * .07)
def column(name, H=2.8, z0=0, parent=None):
    objs = []
    objs.append(cube(name + 'plinth', (0, 0, z0 + .09), (.86, .86, .18), MARB2, bev=.02))
    objs.append(lathe(name + 'base', [(.4, z0 + .18), (.4, z0 + .22), (.36, z0 + .26), (.37, z0 + .3), (.33, z0 + .34), (.34, z0 + .38), (.3, z0 + .42)], MARB, n=40))
    objs.append(tor(name + 'goldRing', (0, 0, z0 + .3), .37, .022, GOLD, n=40, nr=8))
    bm = bmesh.new(); N = 48; rows = 24; rings = []
    for j in range(rows + 1):
        t = j / rows; z = z0 + .42 + t * (H - .84); r = .3 * (1 - .14 * t) * (1 + .05 * math.sin(math.pi * t))
        ring = []
        for i in range(N):
            a = i / N * 2 * math.pi; fl = 1 - .07 * max(0, math.cos(a * 12)) ** .5
            ring.append(bm.verts.new((math.cos(a) * r * fl, math.sin(a) * r * fl, z)))
        rings.append(ring)
    for j in range(rows):
        for i in range(N): bm.faces.new((rings[j][i], rings[j][(i + 1) % N], rings[j + 1][(i + 1) % N], rings[j + 1][i]))
    o = bpy.data.objects.new(name + 'shaft', bpy.data.meshes.new(name + 'shaft')); bm.to_mesh(o.data); bm.free(); bpy.context.scene.collection.objects.link(o); o.data.materials.append(MARB)
    for p in o.data.polygons: p.use_smooth = True
    objs.append(o)
    zt = z0 + H - .42
    objs.append(tor(name + 'neck', (0, 0, zt + .02), .27, .025, GOLD, n=40, nr=8))
    objs.append(lathe(name + 'echinus', [(.27, zt + .02), (.33, zt + .1), (.36, zt + .18), (.3, zt + .22)], MARB, n=40))
    for i in range(14): a = i / 14 * 2 * math.pi; objs.append(sph(name + 'egg%d' % i, (math.cos(a) * .325, math.sin(a) * .325, zt + .13), .035, GOLD, (1, 1, 1.4), n=8))
    objs.append(cube(name + 'cushion', (0, 0, zt + .27), (.86, .5, .12), MARB, bev=.04))
    for s in (1, -1):
        for y in (-.25, .25): objs.append(volute(name + 'vol', (s * .38, y, zt + .2), .13, GOLD, s))
    objs.append(cube(name + 'abacus', (0, 0, zt + .38), (.92, .92, .08), MARB2, bev=.015))
    objs.append(cube(name + 'abGold', (0, 0, zt + .425), (.95, .95, .015), GOLD))
    if parent: puts(objs, parent)
    return objs
if W == 'column_cloud':
    empty('column_cloud'); column('c', 2.8)
    for i in range(3): sph('vine%d' % i, (math.cos(i * 2.1) * .3, math.sin(i * 2.1) * .3, .6 + i * .55), .09, M('#8fd49a', .6), (1.2, 1, .7), n=10)
    for i in range(3): sph('rose%d' % i, (math.cos(i * 2.1 + .4) * .32, math.sin(i * 2.1 + .4) * .32, .7 + i * .55), .07, ROSE, n=10)
    done('column_cloud')
if W == 'lamp_gold':
    empty('lamp_gold')
    lathe('base', [(.28, 0), (.28, .06), (.24, .1), (.26, .14), (.2, .2), (.12, .32), (.14, .4), (.09, .5), (.07, .6)], GOLD, n=32)
    cube('pedestal', (0, 0, .03), (.6, .6, .06), MARB, bev=.015)
    bm = bmesh.new(); N = 24; rows = 12; rings = []
    for j in range(rows + 1):
        t = j / rows; z = .6 + t * 1.5; r = .055 - .012 * t
        rings.append([bm.verts.new((math.cos(i / N * 2 * math.pi) * r * (1 - .1 * max(0, math.cos(i / N * 2 * math.pi * 8))), math.sin(i / N * 2 * math.pi) * r * (1 - .1 * max(0, math.cos(i / N * 2 * math.pi * 8))), z)) for i in range(N)])
    for j in range(rows):
        for i in range(N): bm.faces.new((rings[j][i], rings[j][(i + 1) % N], rings[j + 1][(i + 1) % N], rings[j + 1][i]))
    o = bpy.data.objects.new('post', bpy.data.meshes.new('post')); bm.to_mesh(o.data); bm.free(); bpy.context.scene.collection.objects.link(o); o.data.materials.append(GOLD)
    for p in o.data.polygons: p.use_smooth = True
    for z in (.9, 1.5): tor('ring%d' % int(z * 10), (0, 0, z), .07, .02, GOLD, n=24, nr=8)
    for k in range(4):
        a = k / 4 * 2 * math.pi + math.pi / 4
        pts = [(math.cos(a) * (.05 + .3 * math.sin(t * math.pi / 2)), math.sin(a) * (.05 + .3 * math.sin(t * math.pi / 2)), 2.05 + .25 * t - .15 * t * t) for t in [i / 12 for i in range(13)]]
        tube('arm%d' % k, pts, .022, GOLD, n=8)
        tx, ty = math.cos(a) * .35, math.sin(a) * .35
        lathe('cup%d' % k, [(.0, 2.12), (.07, 2.14), (.1, 2.2), (.09, 2.22)], GOLD, n=20, loc=(tx, ty, 0))
        sph('globe%d' % k, (tx, ty, 2.36), .14, GLOW, n=20)
        lathe('cap%d' % k, [(.1, 2.48), (.06, 2.54), (.015, 2.62), (0, 2.66)], GOLD, n=20, loc=(tx, ty, 0))
        volute('scroll%d' % k, (math.cos(a) * .12, math.sin(a) * .12, 1.85), .08, GOLD, 1).rotation_euler = (0, 0, a)
    sph('topGlobe', (0, 0, 2.45), .17, GLOW, n=20); lathe('topCap', [(.12, 2.58), (.07, 2.66), (.02, 2.76), (0, 2.8)], GOLD, n=20)
    for k in range(5): a = k / 5 * 2 * math.pi; cyl('crownPt%d' % k, (math.cos(a) * .07, math.sin(a) * .07, 2.86), .02, .12, GOLD, n=6, r2=0)
    sph('star', (0, 0, 2.92), .045, M('#fff2b0', .3, 0, '#ffd85a', 3), n=10)
    done('lamp_gold')
if W == 'castle_cloud':
    root = empty('castle_cloud')
    def tower(name, x, y, r, h, roofH, roofM, z0=0, win=True):
        lathe(name + 'body', [(r * 1.08, z0), (r * 1.08, z0 + .25), (r, z0 + .35), (r, z0 + h)], PINK, n=32)
        lathe(name + 'corbel', [(r, z0 + h), (r * 1.18, z0 + h + .18), (r * 1.18, z0 + h + .3), (r * 1.05, z0 + h + .3)], MARB, n=32, loc=(x, y, 0)) if False else None
        o = bpy.data.objects[name + 'body']; o.location = (x, y, 0)
        lathe(name + 'corbel', [(r, z0 + h), (r * 1.18, z0 + h + .18), (r * 1.18, z0 + h + .32), (r * 1.1, z0 + h + .32)], MARB, n=32, loc=(x, y, 0))
        nm = 12
        for i in range(nm):
            a = i / nm * 2 * math.pi
            if i % 2 == 0: cube(name + 'merlon%d' % i, (x + math.cos(a) * r * 1.12, y + math.sin(a) * r * 1.12, z0 + h + .45), (.18, r * .38, .26), MARB, rot=(0, 0, a), bev=.02)
        tor(name + 'gold', (x, y, z0 + h - .15), r * 1.01, .03, GOLD, n=40, nr=6)
        lathe(name + 'roof', [(r * 1.05, z0 + h + .4)] + [(r * 1.05 * (1 - t) ** 1.25 + .01, z0 + h + .4 + roofH * t) for t in [i / 12 for i in range(1, 13)]], roofM, n=32, loc=(x, y, 0))
        for i in range(8):
            a = i / 8 * 2 * math.pi; top = (x, y, z0 + h + .4 + roofH * .97); bot = (x + math.cos(a) * r * 1.04, y + math.sin(a) * r * 1.04, z0 + h + .42)
            tube(name + 'band%d' % i, [bot, ((bot[0] * 2 + top[0]) / 3 + math.cos(a) * .04, (bot[1] * 2 + top[1]) / 3 + math.sin(a) * .04, bot[2] + roofH * .28), top], .022, GOLD, n=5)
        cyl(name + 'spire', (x, y, z0 + h + .4 + roofH + .25), .03, .6, GOLD, n=8, r2=.005); sph(name + 'ball', (x, y, z0 + h + .4 + roofH + .05), .07, GOLD, n=12)
        flag = extrude(name + 'flag', [(0, 0), (.5, -.08), (0, -.25)], .02, ROSE, loc=(x + .03, y, z0 + h + .4 + roofH + .5)); 
        if win:
            for i, a in enumerate((-math.pi / 2 - .5, -math.pi / 2 + .5)):
                for zz in (z0 + h * .45, z0 + h * .75):
                    wx, wy = x + math.cos(a) * r * 1.0, y + math.sin(a) * r * 1.0
                    w = extrude(name + 'win%d%d' % (i, int(zz * 10)), [(-.12, 0), (.12, 0), (.12, .3)] + arc_pts(0, .3, .12, .12, 0, math.pi, 8)[1:-1] + [(-.12, .3)], .06, WIN, loc=(wx, wy, zz), rot=(0, 0, a + math.pi / 2))
                    tor(name + 'wf%d%d' % (i, int(zz * 10)), (wx, wy, zz + .3), .13, .02, GOLD, rot=(math.radians(90), 0, a + math.pi / 2), n=16, nr=5, arc=.5)
    tower('keep', 0, .3, 1.25, 4.2, 2.6, LAV)
    for k, (x, y) in enumerate(((-2.6, -.6), (2.6, -.6), (-2.2, 2.0), (2.2, 2.0))): tower('t%d' % k, x, y, .62, 3.0 + (k > 1) * .6, 1.6, ROSE if k < 2 else LAV)
    tower('mini', 1.1, 1.6, .38, 5.2, 1.0, ROSE, win=False)
    cube('wallF', (0, -.75, .9), (4.6, .55, 1.8), PINK, bev=.03); cube('wallFtop', (0, -.75, 1.85), (4.8, .7, .1), MARB, bev=.02)
    for i in range(10): x = -2.1 + i * .47; cube('mf%d' % i, (x, -.75, 2.05), (.24, .6, .3), MARB, bev=.02)
    for s in (1, -1): cube('wallS%d' % s, (s * 2.45, .7, .9), (.5, 2.6, 1.8), PINK, bev=.03)
    gate = [(-.55, 0), (.55, 0), (.55, .9)] + arc_pts(0, .9, .55, .55, 0, math.pi, 14)[1:-1] + [(-.55, .9)]
    extrude('gateFrame', [(x * 1.25, z * 1.12) for x, z in gate], .1, GOLD, loc=(0, -1.06, 0)); extrude('gateDoor', gate, .1, M('#8a5ad0', .5), loc=(0, -1.1, 0))
    for i in range(5): cube('port%d' % i, (-.4 + i * .2, -1.17, .7), (.04, .04, 1.3), GOLD)
    for i in range(3): cube('portH%d' % i, (0, -1.17, .3 + i * .4), (.95, .04, .04), GOLD)
    for i in range(3): cube('stair%d' % i, (0, -1.35 - i * .2, .1 - i * .06), (1.6, .25, .1), MARB, bev=.02)
    for s in (1, -1):
        cube('balc%d' % s, (s * 1.3, -.4, 3.1), (.9, .35, .08), MARB, bev=.02)
        for i in range(5): cyl('bal%d%d' % (s, i), (s * 1.3 - .36 + i * .18, -.56, 3.28), .025, .3, GOLD, n=6)
    for i in range(6): a = i / 6 * 2 * math.pi; sph('heart%d' % i, (math.cos(a) * 1.3, .3 + math.sin(a) * 1.3, 4.0), .08, ROSE, (1, 1, .8), n=10)
    done('castle_cloud')
