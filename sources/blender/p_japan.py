import sys, math, random
sys.path.insert(0, '/home/claude/models')
from hs import *
import bpy
W = sys.argv[1]
reset(); random.seed(9)
VER = M('#d9381e', .55); BLK = M('#1f1b1b', .55); STONE = M('#a49e92', .9); STONE2 = M('#8a857a', .9); MOSS = M('#6f8f4a', .95); GOLD = M('#e8b84a', .3, .6); WOOD = M('#6b4530', .7); WALL = M('#fbf3e4', .8); TILE = M('#3e3d46', .6)
def roof(name, a, b, h, lift, thick=.1, n=10, rings=7, mat=TILE, z=0):
    bm = bmesh.new(); grid = []
    for j in range(rings + 1):
        t = j / rings; s = a + (b - a) * t; row = []
        for k in range(4 * n):
            side, u = divmod(k, n); u = -1 + 2 * u / n
            x, y = [(u * s, -s), (s, u * s), (-u * s, s), (-s, -u * s)][side]
            cf = (abs(x) / s * abs(y) / s) ** 3
            zz = z + h * (1 - t) ** 1.7 + lift * cf * t ** 2
            row.append(bm.verts.new((x, y, zz)))
        grid.append(row)
    for j in range(rings):
        for k in range(4 * n): bm.faces.new((grid[j][k], grid[j][(k + 1) % (4 * n)], grid[j + 1][(k + 1) % (4 * n)], grid[j + 1][k]))
    bm.faces.new(list(reversed(grid[0])))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    o = bpy.data.objects.new(name, bpy.data.meshes.new(name)); bm.to_mesh(o.data); bm.free(); bpy.context.scene.collection.objects.link(o); o.data.materials.append(mat)
    for p in o.data.polygons: p.use_smooth = True
    sd = o.modifiers.new('sd', 'SOLIDIFY'); sd.thickness = thick; sd.offset = -1
    return o
if W == 'torii':
    empty('torii'); H = 3.1; X = 1.3
    for s in (1, -1):
        p = cyl('hashira%d' % s, (s * X, 0, H / 2), .17, H, VER, n=16, r2=.15); p.rotation_euler = (0, math.radians(-s * 2.5), 0)
        cyl('kamaki%d' % s, (s * X, 0, .18), .21, .36, BLK, n=16); cyl('daiishi%d' % s, (s * X, 0, .03), .3, .06, STONE, n=12)
    cube('nuki', (0, 0, 2.3), (3.5, .16, .22), VER, bev=.02)
    for s in (1, -1): cube('kusabi%d' % s, (s * X, -.13, 2.3), (.08, .06, .24), VER)
    cube('gakuzuka', (0, 0, 2.6), (.14, .14, .45), VER); cube('gaku', (0, -.1, 2.6), (.42, .06, .55), BLK, bev=.015); cube('gakuF', (0, -.135, 2.6), (.34, .02, .45), GOLD)
    def beam(name, z0, half, th, d, up, m):
        N = 24; top = []; bot = []
        for i in range(N + 1):
            x = -half + 2 * half * i / N; e = abs(x) / half; zb = z0 + up * e ** 3.2; top.append((x, zb + th + up * .25 * e ** 4)); bot.append((x, zb))
        pts = bot + list(reversed(top))
        return extrude(name, pts, d, m, bev=.015)
    beam('shimaki', 2.82, 1.95, .2, .26, .12, VER); beam('kasagi', 3.02, 2.15, .24, .34, .26, BLK)
    done('torii')
if W == 'lantern':
    empty('lantern')
    cyl('kiso', (0, 0, .1), .34, .2, STONE2, n=6, r2=.3, bev=.02); lathe('sao', [(.11, .2), (.11, .78), (.14, .8), (.14, .84), (.11, .86), (.1, .95)], STONE, n=12)
    cyl('chudai', (0, 0, 1.0), .2, .1, STONE, n=6, r2=.3, bev=.02); cyl('chudai2', (0, 0, 1.08), .3, .06, STONE, n=6)
    cyl('hibu', (0, 0, 1.3), .2, .38, STONE, n=6, bev=.015)
    for i in range(6):
        a = i / 6 * 2 * math.pi + math.pi / 6
        if i % 2 == 0: cube('win%d' % i, (math.cos(a) * .17, math.sin(a) * .17, 1.31), (.12, .06, .2), M('#ffe3a0', .4, 0, '#ffc86a', 2.5), rot=(0, 0, a + math.pi / 2))
    k = roof('kasa', .12, .44, .25, .1, thick=.06, n=3, rings=5, mat=STONE, z=1.49); 
    sph('hoju', (0, 0, 1.82), .08, STONE, (1, 1, 1.3), n=12); cyl('ukebana', (0, 0, 1.74), .09, .06, STONE, n=12)
    for i in range(3): sph('moss%d' % i, (random.uniform(-.25, .25), random.uniform(-.25, .25), .2), .06, MOSS, (1.4, 1.2, .4), n=8)
    done('lantern')
if W == 'stele':
    root = empty('stele')
    pts = [(-.4, 0), (.42, 0), (.44, 1.25)] + arc_pts(0, 1.25, .44, .32, 0, math.pi, 12)[1:-1] + [(-.42, 1.3)]
    sl = extrude('slab', [(x + random.uniform(-.015, .015), z) for x, z in pts], .26, STONE, loc=(0, 0, .28), bev=.05); sl.rotation_euler = (math.radians(-3), math.radians(2), 0)
    cube('plateIn', (0, -.125, .98), (.4, .02, .95), M('#7d786e', .9), bev=.01)
    cube('baseA', (0, 0, .15), (1.1, .6, .3), STONE2, bev=.06); cube('baseB', (0, 0, .33), (.95, .45, .08), STONE, bev=.02)
    for i in range(4): sph('moss%d' % i, (random.uniform(-.5, .5), random.uniform(-.28, .28), .3), .08, MOSS, (1.5, 1.2, .4), n=8)
    cyl('incense', (.32, -.32, .42), .06, .1, M('#8a6a3a', .6), n=10)
    pl = grp('plate', (0, -.14, .98), root)
    done('stele')
if W == 'pagoda':
    root = empty('pagoda'); cube('podium', (0, 0, .25), (4.2, 4.2, .5), STONE, bev=.04); cube('podium2', (0, 0, .58), (3.6, 3.6, .16), STONE2, bev=.03)
    for i in range(4): cube('step%d' % i, (0, -2.25 - i * .18, .4 - i * .1), (1.2, .2, .1), STONE, bev=.01)
    z = .66
    for i in range(5):
        w = 2.4 - i * .32; h = 1.05 if i == 0 else .85
        cube('wall%d' % i, (0, 0, z + h / 2), (w, w, h), WALL)
        for cx in (-1, 0, 1):
            for side in range(4):
                a = side * math.pi / 2; x, y = cx * w / 2 * .98, -w / 2 - .02
                X, Y = x * math.cos(a) - y * math.sin(a), x * math.sin(a) + y * math.cos(a)
                cube('post%d%d%d' % (i, cx, side), (X, Y, z + h / 2), (.1, .1, h), VER)
        for side in range(4):
            a = side * math.pi / 2; X, Y = -math.sin(a) * (-w / 2 - .03), math.cos(a) * (-w / 2 - .03)
            cube('beam%d%d' % (i, side), (X, Y, z + h - .08), (w if side % 2 == 0 else .08, .08 if side % 2 == 0 else w, .12), VER)
            if i == 0 and side == 0: cube('door', (0, -w / 2 - .03, z + .4), (.6, .05, .8), WOOD)
            elif side == 0 or i > 0:
                for k in (-1, 1): X2, Y2 = (k * w / 4 * math.cos(a) - (-w / 2 - .04) * math.sin(a)), (k * w / 4 * math.sin(a) + (-w / 2 - .04) * math.cos(a)); cube('win%d%d%d' % (i, side, k), (X2, Y2, z + h * .5), (.32 if side % 2 == 0 else .04, .04 if side % 2 == 0 else .32, .36), M('#ffe3a0', .5, 0, '#ffc060', .8))
        if i > 0:
            for side in range(4):
                a = side * math.pi / 2; X, Y = -math.sin(a) * (-w / 2 - .25), math.cos(a) * (-w / 2 - .25)
                cube('rail%d%d' % (i, side), (X, Y, z + .22), (w + .5 if side % 2 == 0 else .05, .05 if side % 2 == 0 else w + .5, .05), VER)
        z += h
        roof('roof%d' % i, w / 2 - .05, w / 2 + .85 - i * .05, .5, .32, thick=.12, n=8, rings=7, z=z - .02)
        cube('ridge%d' % i, (0, 0, z + .5), (w * .5, w * .5, .1), TILE)
        z += .55
    cyl('sorinB', (0, 0, z + .15), .3, .3, GOLD, n=12, r2=.2)
    cyl('sorin', (0, 0, z + 1.2), .05, 2.1, GOLD, n=8)
    for k in range(7): tor('ring%d' % k, (0, 0, z + .5 + k * .2), .16 - k * .008, .03, GOLD, n=16, nr=5)
    sph('hoju', (0, 0, z + 2.3), .1, GOLD, (1, 1, 1.3), n=12)
    done('pagoda')
