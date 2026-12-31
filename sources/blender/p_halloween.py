import sys, math, random
sys.path.insert(0, '/home/claude/models')
from hs import *
from mathutils import Vector
W = sys.argv[1]
reset(); random.seed(3)
BONE = M('#f3ecd8', .55); DARK = M('#1a1420', .4); STONE = M('#8e8a9c', .9); STONE2 = M('#77738a', .9); MOSS = M('#5a7a3e', .95); IRON = M('#1e1a26', .45, .6)

def bone(name, a, b, r):
    pts = [lerpv(a, b, t) for t in (0, .06, .18, .5, .82, .94, 1)]
    return tube(name, pts, r, BONE, n=10, radii=[r * 1.25, r * 1.55, r * 1.05, r * .85, r * 1.05, r * 1.55, r * 1.25])
if W == 'skeleton':
    root = empty('skeleton'); body = grp('body', (0, 0, 0), root)
    parts = [sph('iliumL', (.1, .01, 1.0), .12, BONE, (1, .22, .85), rot=(0, 0, math.radians(-25))), sph('iliumR', (-.1, .01, 1.0), .12, BONE, (1, .22, .85), rot=(0, 0, math.radians(25))), tor('pelvisRing', (0, 0, .93), .085, .028, BONE, rot=(math.radians(65), 0, 0), n=20), sph('sacrum', (0, .07, .97), .05, BONE, (.8, .5, 1.2))]
    for i in range(9): z = 1.02 + i * .06; parts.append(cyl('vert%d' % i, (0, .06, z), .045 - i * .001, .04, BONE, n=10, bev=.008))
    for i in range(5):
        z = 1.42 - i * .075; R = .17 - abs(i - 1.5) * .012
        parts.append(tor('rib%d' % i, (0, -.01, z), R, .02, BONE, rot=(0, 0, 0), n=28, nr=6)); parts[-1].scale = (1, .78, 1); parts[-1].rotation_euler = (math.radians(-12), 0, 0)
    parts.append(cube('sternum', (0, -.13, 1.3), (.045, .02, .22), BONE, bev=.01))
    parts.append(tor('clavL', (0, .02, 1.5), .17, .022, BONE, rot=(math.radians(90), 0, 0), n=20, arc=.5)); parts[-1].rotation_euler = (math.radians(80), 0, 0)
    puts(parts, body)
    head = grp('head', (0, 0, 1.56), body)
    hp = [sph('cranium', (0, .01, 1.8), .215, BONE, (1, 1.02, .98), n=24), sph('cheek', (0, -.07, 1.69), .15, BONE, (1.05, .9, .75), n=20)]
    for s in (1, -1): hp.append(sph('socket', (s * .075, -.165, 1.75), .062, DARK, (1, .55, 1.12), n=14))
    hp.append(extrude('nose', [(-.022, 1.66), (.022, 1.66), (0, 1.7)], .02, DARK, loc=(0, -.175, 0)))
    jaw = grp('jaw', (0, -.02, 1.66), head); hp2 = [sph('jawM', (0, -.09, 1.6), .11, BONE, (1.05, .9, .55), n=18)]
    for i in range(6): hp2.append(cube('tooth%d' % i, (-.05 + i * .02, -.185, 1.625), (.016, .012, .026), M('#ffffff', .4), bev=.003))
    for i in range(6): hp.append(cube('toothU%d' % i, (-.05 + i * .02, -.19, 1.655), (.016, .012, .024), M('#ffffff', .4), bev=.003))
    puts(hp, head); puts(hp2, jaw)
    for s, nm in ((1, 'L'), (-1, 'R')):
        sh = (s * .22, 0, 1.47); el = (s * .25, 0, 1.17); wr = (s * .26, -.02, .9)
        arm = grp('arm' + nm, sh, body); put(bone('upper' + nm, sh, el, .03), arm); put(sph('shoulder' + nm, sh, .05, BONE), arm)
        fore = grp('fore' + nm, el, arm); put(bone('radius' + nm, el, wr, .022), fore); put(bone('ulna' + nm, (el[0] + s * .02, el[1], el[2]), (wr[0] + s * .025, wr[1], wr[2]), .016), fore)
        hand = [sph('palm' + nm, (wr[0], wr[1], wr[2] - .05), .045, BONE, (1, .45, 1.1))]
        for f in range(4): x = wr[0] - s * .02 + s * f * .015; hand.append(bone('fing%d%s' % (f, nm), (x, wr[1], wr[2] - .09), (x + s * .005, wr[1] - .02, wr[2] - .17), .008))
        hand.append(bone('thumb' + nm, (wr[0] - s * .04, wr[1], wr[2] - .06), (wr[0] - s * .07, wr[1] - .03, wr[2] - .12), .009)); puts(hand, fore)
        hp_ = (s * .1, 0, .93); kn = (s * .11, 0, .5); an = (s * .11, .02, .08)
        leg = grp('leg' + nm, hp_, body); put(bone('femur' + nm, hp_, kn, .035), leg)
        shin = grp('shin' + nm, kn, leg); put(bone('tibia' + nm, kn, an, .028), shin); put(sph('knee' + nm, kn, .04, BONE), shin)
        put(cube('foot' + nm, (an[0], an[1] - .07, .04), (.08, .2, .05), BONE, bev=.02), shin)
    done('skeleton')

def base(w, d, h=.12, m=None): return cube('base', (0, 0, h / 2), (w, d, h), m or STONE2, bev=.02)
def moss(n, w):
    for i in range(n): sph('moss%d' % i, (random.uniform(-w, w), random.uniform(-.1, .1), .13), random.uniform(.05, .1), MOSS, (1.3, 1, .45), n=10)
if W == 'grave_round':
    root = empty('grave_round'); base(.95, .42); pts = [(-.34, .1), (.34, .1)] + arc_pts(0, .78, .34, .3, 0, math.pi, 14)[0:] ; pts = [(-.34, .1), (.34, .1), (.34, .78)] + arc_pts(0, .78, .34, .3, 0, math.pi, 14)[1:-1] + [(-.34, .78)]
    extrude('slab', pts, .15, STONE, bev=.025)
    cr = [(-.03, .45), (.03, .45), (.03, .62), (.1, .62), (.1, .68), (.03, .68), (.03, .86), (-.03, .86), (-.03, .68), (-.1, .68), (-.1, .62), (-.03, .62)]
    extrude('cross', cr, .02, STONE2, loc=(0, -.08, 0), bev=.005)
    extrude('plaque', [(-.2, .2), (.2, .2), (.2, .36), (-.2, .36)], .015, M('#6e6a80', .8), loc=(0, -.078, 0), bev=.004)
    moss(3, .35); done('grave_round')
if W == 'grave_cross':
    root = empty('grave_cross'); base(.7, .5, .14); cube('step', (0, 0, .2), (.45, .32, .1), STONE2, bev=.015)
    cube('post', (0, 0, .85), (.15, .12, 1.25), STONE, bev=.02); cube('bar', (0, 0, 1.15), (.62, .12, .14), STONE, bev=.02)
    tor('ring', (0, 0, 1.15), .2, .035, STONE, rot=(math.radians(90), 0, 0), n=28, nr=8); moss(2, .25); done('grave_cross')
if W == 'grave_obelisk':
    root = empty('grave_obelisk'); base(.7, .7, .14); cube('step', (0, 0, .25), (.5, .5, .2), STONE2, bev=.02)
    cyl('shaft', (0, 0, .95), .17, 1.2, STONE, n=4, r2=.11, rot=(0, 0, math.radians(45)), bev=.01); cyl('cap', (0, 0, 1.63), .12, .18, STONE, n=4, r2=0, rot=(0, 0, math.radians(45)))
    tor('wreath', (0, -.13, .75), .07, .02, MOSS, rot=(math.radians(90), 0, 0), n=16, nr=6); done('grave_obelisk')
if W == 'grave_broken':
    root = empty('grave_broken'); base(.95, .42)
    pts = [(-.33, .1), (.33, .1), (.33, .55), (.2, .62), (.12, .5), (.02, .7), (-.1, .58), (-.2, .74), (-.33, .66)]
    s_ = extrude('slab', pts, .15, STONE, bev=.02); s_.rotation_euler = (math.radians(-8), math.radians(6), 0)
    piece = extrude('piece', [(-.2, 0), (.15, 0), (.2, .12), (-.05, .2), (-.18, .14)], .14, STONE, bev=.015); piece.location = (.45, -.3, .07); piece.rotation_euler = (math.radians(90), 0, math.radians(30))
    moss(4, .4); done('grave_broken')
if W == 'lamp_gothic':
    root = empty('lamp_gothic'); GL = M('#d8ffb0', .2, 0, '#b8ff7a', 2.2)
    lathe('base', [(.22, 0), (.22, .08), (.16, .12), (.12, .3), (.07, .36), (.06, .4)], IRON, n=8)
    cyl('post', (0, 0, 1.3), .045, 1.8, IRON, n=8); [tor('ring%d' % i, (0, 0, z), .06, .018, IRON, n=12, nr=6) for i, z in enumerate((.55, 1.2, 2.15))]
    for s in (1, -1): tor('scroll%d' % s, (s * .11, 0, 1.9), .1, .015, IRON, rot=(math.radians(90), 0, 0), n=16, nr=5, arc=.75)
    cyl('lbase', (0, 0, 2.24), .13, .05, IRON, n=4, rot=(0, 0, math.radians(45))); cube('glass', (0, 0, 2.45), (.17, .17, .36), GL)
    for x in (-1, 1):
        for y in (-1, 1): cyl('bar', (x * .095, y * .095, 2.45), .012, .4, IRON, n=6)
    cyl('roof', (0, 0, 2.72), .2, .2, IRON, n=4, r2=.02, rot=(0, 0, math.radians(45))); sph('fin', (0, 0, 2.86), .035, IRON); cyl('spike', (0, 0, 2.95), .02, .14, IRON, n=6, r2=0)
    done('lamp_gothic')
if W == 'haunted':
    root = empty('haunted'); WALL = M('#86739e', .9); WALL2 = M('#6f5f88', .9); TRIM = M('#3e3350', .7); ROOF = M('#3d2f58', .8); WIN = M('#ffb347', .4, 0, '#ff8a1f', 2.5); WING = M('#b8ff9a', .4, 0, '#7fff6a', 2.2); WOOD = M('#4a3528', .9)
    cube('found', (0, 0, .2), (5.2, 3.4, .4), STONE2, bev=.05)
    b1 = cube('body1', (0, 0, 1.6), (4.4, 2.8, 2.4), WALL, bev=.04); b2 = cube('body2', (.15, .05, 3.9), (4.0, 2.6, 2.2), WALL2, bev=.04); b2.rotation_euler = (0, math.radians(2.5), math.radians(2))
    cube('belt', (0, 0, 2.85), (4.6, 3.0, .14), TRIM, bev=.02)
    rf = extrude('roof', [(-2.6, 0), (2.6, 0), (0, 1.8)], 3.3, ROOF, loc=(.1, .05, 4.95), bev=.03); rf.rotation_euler = (0, math.radians(-3), math.radians(2))
    extrude('gableTrim', [(-2.2, 0), (2.2, 0), (0, 1.5)], 2.75, WALL2, loc=(.1, .05, 5.0))
    for i, (x, z, lit) in enumerate([(-1.4, 1.5, WIN), (1.4, 1.5, WING), (-1.2, 3.8, WIN), (1.3, 3.9, WIN), (0, 5.6, WING)]):
        cube('wf%d' % i, (x, -1.41, z), (.7, .04, .9), TRIM, bev=.01); cube('win%d' % i, (x, -1.45, z), (.55, .04, .75), lit)
        cube('wbar%d' % i, (x, -1.48, z), (.05, .03, .78), TRIM); cube('wbarh%d' % i, (x, -1.48, z), (.58, .03, .05), TRIM)
        sh = cube('shut%d' % i, (x - .45, -1.49, z - .05), (.2, .04, .8), WOOD, bev=.01); sh.rotation_euler = (0, math.radians(random.uniform(-14, 14)), 0)
    for k in (-1, 1): pl = cube('plank', (1.3, -1.52, 3.9), (.75, .04, .1), WOOD); pl.rotation_euler = (0, math.radians(25 * k), 0)
    door = extrude('door', [(-.45, 0)] + [(.45, 0)] + arc_pts(0, 1.1, .45, .35, 0, math.pi, 10)[:-1], .1, WOOD, loc=(0, -1.42, .4)); cube('doorglow', (0, -1.47, .85), (.12, .04, .12), WIN)
    cube('porchRoof', (0, -1.9, 2.15), (2.2, 1.1, .12), ROOF, bev=.03); [cyl('porchCol%d' % i, (x, -2.3, 1.25), .07, 1.75, TRIM, n=8) for i, x in enumerate((-.95, .95))]
    for i in range(3): cube('step%d' % i, (0, -1.95 - i * .22, .32 - i * .1), (1.4, .3, .1), STONE2, bev=.02)
    cyl('towB', (-2.5, .2, 2.9), .95, 5.8, WALL2, n=8, bev=.03); t = cyl('towR', (-2.5, .2, 7.0), 1.25, 2.6, ROOF, n=8, r2=.02); t.rotation_euler = (math.radians(3), math.radians(-4), 0)
    for i, z in enumerate((2.2, 4.4)): cube('twf%d' % i, (-2.5, -.72, z), (.52, .05, .72), TRIM); cube('tw%d' % i, (-2.5, -.79, z), (.4, .05, .6), WING if i else WIN)
    cube('tow2', (2.45, .5, 3.5), (1.3, 1.3, 2.6), WALL, bev=.03); p = cyl('tow2R', (2.45, .5, 5.5), 1.05, 1.5, ROOF, n=4, r2=.02, rot=(0, 0, math.radians(45))); p.rotation_euler = (0, math.radians(5), math.radians(45))
    cube('tw2win', (2.45, -.19, 3.7), (.45, .04, .6), WIN); cyl('chim', (1.1, .8, 5.9), .25, 1.6, STONE2, n=6); cyl('chimT', (1.1, .8, 6.75), .32, .15, TRIM, n=6)
    for x in (-2.5, 2.45): cyl('spire', (x, .2 if x < 0 else .5, 8.4 if x < 0 else 6.4), .03, .7, IRON, n=6, r2=0)
    done('haunted')
