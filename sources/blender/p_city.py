import sys, math
sys.path.insert(0, '/home/claude/models')
from hs import *
W = sys.argv[1]
reset()
STEEL = M('#5a6478', .4, .6); DSTEEL = M('#3a4152', .45, .6); LIGHT = M('#fff6d8', .3, 0, '#ffe9a8', 3); WHITE = M('#f4f6fa', .5)
if W == 'lamp_city':
    empty('lamp_city'); lathe('base', [(.2, 0), (.2, .05), (.16, .08), (.14, .5), (.1, .55)], DSTEEL, n=12)
    cyl('pole', (0, 0, 2.0), .07, 2.9, STEEL, n=12, r2=.05)
    arc = [(0, 0, 3.3 + 0)] + [(math.sin(t) * .9, 0, 3.3 + (1 - math.cos(t)) * 0 + math.sin(t) * .35) for t in [i / 8 * math.pi / 2 for i in range(1, 9)]]
    tube('arm', [(0, 0, 3.2), (0, 0, 3.45), (.25, 0, 3.7), (.6, 0, 3.78), (.95, 0, 3.75)], .045, STEEL, n=8)
    cube('head', (1.05, 0, 3.72), (.62, .3, .1), DSTEEL, bev=.03); cube('lens', (1.05, 0, 3.66), (.52, .22, .03), LIGHT)
    cube('banner', (.22, 0, 2.5), (.36, .02, .7), M('#ff7eb6', .7)); cube('bannerBar', (.22, 0, 2.87), (.42, .03, .03), STEEL)
    done('lamp_city')
if W == 'hydrant':
    RED = M('#d62828', .45, .1); CAP = M('#c8ccd4', .35, .7)
    empty('hydrant')
    lathe('body', [(.2, 0), (.2, .05), (.15, .07), (.14, .1), (.13, .12), (.13, .58), (.155, .6), (.155, .66), (.12, .68), (.12, .72)], RED, n=20)
    lathe('bonnet', [(.135, .72), (.13, .76), (.11, .82), (.07, .87), (.04, .89), (0, .9)], RED, n=20)
    cyl('nut', (0, 0, .92), .035, .05, CAP, n=5)
    for i in range(6): a = i / 6 * 2 * math.pi; cyl('bolt%d' % i, (math.cos(a) * .17, math.sin(a) * .17, .055), .018, .03, CAP, n=6)
    for s in (1, -1):
        cyl('side%d' % s, (s * .17, 0, .48), .05, .1, RED, n=12, rot=(0, math.radians(90), 0)); cyl('scap%d' % s, (s * .23, 0, .48), .055, .04, CAP, n=6, rot=(0, math.radians(90), 0))
    cyl('front', (0, -.17, .4), .075, .12, RED, n=14, rot=(math.radians(90), 0, 0)); cyl('fcap', (0, -.245, .4), .08, .05, CAP, n=6, rot=(math.radians(90), 0, 0))
    tube('chain', [(.23, -.02, .44), (.2, -.12, .36), (.12, -.2, .34), (.05, -.25, .38)], .008, CAP, n=4)
    done('hydrant')
if W == 'bench':
    IRON = M('#2b3340', .45, .6); WOOD = M('#b5794a', .7)
    empty('bench')
    for s in (1, -1):
        side = [(-.28, 0), (-.22, 0), (-.18, .38), (.2, .38), (.26, 0), (.32, 0), (.26, .44), (.3, .46), (.34, .9), (.28, .92), (.22, .48), (-.2, .46), (-.24, .6), (-.3, .6)]
        extrude('side%d' % s, [(p[0] * -1, p[1]) for p in side], .05, IRON, loc=(s * .85, 0, 0), plane='XZ', rot=(0, 0, math.radians(90)), bev=.006)
        tor('scroll%d' % s, (s * .85, .1, .2), .09, .014, IRON, rot=(math.radians(90), 0, math.radians(90)), n=14, nr=5, arc=.7)
    for i in range(4): cube('seat%d' % i, (0, -.2 + i * .12, .45), (1.85, .1, .04), WOOD, bev=.012)
    for i in range(3): b = cube('back%d' % i, (0, .27 + i * .025, .58 + i * .12), (1.85, .03, .09), WOOD, bev=.012); b.rotation_euler = (math.radians(-12), 0, 0)
    done('bench')
if W == 'kiosk':
    PINK = M('#ff7eb6', .6); WH = M('#fffaf2', .55); MINT = M('#7fe0c0', .5); CONE = M('#e8b06a', .7); WOODK = M('#d89a64', .6)
    empty('kiosk')
    cube('booth', (0, .1, .55), (1.7, 1.0, 1.1), MINT, bev=.04); cube('counter', (0, -.45, 1.12), (1.85, .28, .06), WH, bev=.02)
    for i in range(5): cube('stripe%d' % i, (-.68 + i * .34, -.405, .55), (.17, .02, 1.0), WH)
    for i, c in enumerate(['#ffd1e6', '#fff1a6', '#a8e6ff', '#c9a6ff', '#8a5a3a']): sph('scoop%d' % i, (-.6 + i * .3, -.42, 1.2), .09, M(c, .7), (1, 1, .7))
    for x in (-.8, .8): cyl('post', (x, -.45, 1.6), .03, 1.0, WH, n=8)
    cube('back', (0, .55, 1.7), (1.7, .06, 1.2), MINT, bev=.02)
    for i in range(8):
        x = -.84 + i * .24; a = cube('awn%d' % i, (x + .12, -.3, 2.12), (.24, 1.3, .04), PINK if i % 2 == 0 else WH); a.rotation_euler = (math.radians(20), 0, 0)
    for i in range(8): x = -.84 + i * .24 + .12; sph('scal%d' % i, (x, -.92, 1.86), .12, PINK if i % 2 == 0 else WH, (1, .3, .7), n=10)
    cone = cyl('signCone', (0, .2, 2.55), .2, .55, CONE, n=14, r2=0, rot=(math.radians(180), 0, 0)); sph('signScoop', (0, .2, 2.88), .24, M('#ffd1e6', .6), n=16); sph('signScoop2', (0, .2, 3.15), .19, M('#a8e6ff', .6), n=16); sph('cherry', (0, .2, 3.37), .06, M('#e8342e', .4), n=10)
    for s in (1, -1): cyl('wheel%d' % s, (s * .7, -.55, .14), .14, .06, M('#3a3f4a', .6), n=16, rot=(0, math.radians(90), 0))
    done('kiosk')
if W == 'ferris':
    WHEEL = M('#f2f4fa', .4, .3); BULB = M('#fff2b0', .3, 0, '#ffd85a', 3); FR = M('#7fa8e8', .45, .4)
    root = empty('ferris'); frame = grp('frame', (0, 0, 0), root)
    fr = [cube('deck', (0, 0, .12), (2.6, 2.0, .24), M('#c9ced8', .7), bev=.04)]
    for s in (1, -1):
        for f in (1, -1): fr.append(tube('leg', [(f * 1.0, s * .55, .2), (0, s * .55, 3.3)], .07, FR, n=8))
        fr.append(cube('brace', (0, s * .55, 1.5), (1.5, .06, .06), FR))
    fr.append(cyl('axle', (0, 0, 3.3), .1, 1.3, DSTEEL, n=12, rot=(math.radians(90), 0, 0))); puts(fr, frame)
    wheel = grp('wheel', (0, 0, 3.3), root); R = 2.6; wp = []
    for s in (1, -1):
        wp.append(tor('rim%d' % s, (0, s * .32, 3.3), R, .045, WHEEL, rot=(math.radians(90), 0, 0), n=64, nr=6)); wp.append(tor('rimIn%d' % s, (0, s * .32, 3.3), R * .55, .03, WHEEL, rot=(math.radians(90), 0, 0), n=40, nr=5))
        for i in range(16): a = i / 16 * 2 * math.pi; wp.append(tube('spoke', [(0, s * .32, 3.3), (math.cos(a) * R, s * .32, 3.3 + math.sin(a) * R)], .02, WHEEL, n=5))
    for i in range(32): a = i / 32 * 2 * math.pi; wp.append(sph('bulb%d' % i, (math.cos(a) * (R + .05), -.38, 3.3 + math.sin(a) * (R + .05)), .045, BULB, n=8))
    for i in range(8): a = i / 8 * 2 * math.pi; wp.append(cyl('pin%d' % i, (math.cos(a) * R, 0, 3.3 + math.sin(a) * R), .03, .7, DSTEEL, n=8, rot=(math.radians(90), 0, 0)))
    wp.append(cyl('hub', (0, 0, 3.3), .28, .75, M('#ff7eb6', .4, .2), n=16, rot=(math.radians(90), 0, 0))); puts(wp, wheel)
    done('ferris')
if W == 'ferris_cab':
    empty('ferris_cab'); CB = M('#ffffff', .5)
    cyl('hanger', (0, 0, -.22), .02, .44, DSTEEL, n=6); cube('cab', (0, 0, -.72), (.6, .5, .5), CB, bev=.1, seg=3); cube('win', (0, 0, -.66), (.62, .4, .2), M('#9fd8ff', .15, .2))
    cyl('roof', (0, 0, -.42), .38, .14, CB, n=16, r2=.2); cube('floor', (0, 0, -.98), (.56, .46, .05), DSTEEL)
    done('ferris_cab')
if W == 'tower':
    ST = M('#e8e2f2', .55); ST2 = M('#cfc6e2', .55); GL = M('#6f9ad0', .15, .4, '#ffe2a0', .35); GD = M('#ffd76a', .3, .6, '#b07800', .4); RED = M('#ff3a4a', .3, 0, '#ff2a3a', 3)
    root = empty('tower'); z = 0
    tiers = [(3.2, 3.2, 3.2), (2.6, 2.6, 3.4), (2.1, 2.1, 3.0), (1.6, 1.6, 2.6), (1.1, 1.1, 1.8)]
    for i, (w, d, h) in enumerate(tiers):
        cube('t%d' % i, (0, 0, z + h / 2), (w, d, h), ST if i % 2 == 0 else ST2, bev=.05)
        nwin = max(2, int(w / .45))
        for side in range(4):
            ang = side * math.pi / 2
            for k in range(nwin):
                u = -w / 2 + (k + .5) * w / nwin
                x, y = (u, -d / 2 - .01) if side == 0 else (d / 2 + .01, u) if side == 1 else (-u, d / 2 + .01) if side == 2 else (-d / 2 - .01, -u)
                cube('w%d_%d_%d' % (i, side, k), (x, y, z + h / 2), (.18 if side % 2 == 0 else .03, .03 if side % 2 == 0 else .18, h * .78), GL)
                if k < nwin - 1:
                    u2 = -w / 2 + (k + 1) * w / nwin; x2, y2 = (u2, -d / 2 - .04) if side == 0 else (d / 2 + .04, u2) if side == 1 else (-u2, d / 2 + .04) if side == 2 else (-d / 2 - .04, -u2)
                    cube('rib', (x2, y2, z + h / 2), (.07 if side % 2 == 0 else .06, .06 if side % 2 == 0 else .07, h * .95), ST2)
        cube('ledge%d' % i, (0, 0, z + h), (w + .25, d + .25, .14), GD if i == len(tiers) - 1 else ST2, bev=.03); z += h
    for i in range(4):
        a = i * math.pi / 2; x, y = math.cos(a) * .42, math.sin(a) * .42
        extrude('arch%d' % i, [(-.3, 0), (.3, 0), (.3, .6)] + arc_pts(0, .6, .3, .4, 0, math.pi, 8)[1:-1] + [(-.3, .6)], .06, GD, loc=(x, y, z), rot=(0, 0, a + math.pi / 2))
    cyl('crown', (0, 0, z + .9), .5, 1.0, GL, n=8, r2=.25); cyl('spire', (0, 0, z + 2.6), .12, 2.5, GD, n=8, r2=.01)
    b = grp('beacon', (0, 0, z + 3.95), root); put(sph('beaconL', (0, 0, z + 3.95), .14, RED, n=12), b)
    cube('door', (0, -1.62, .7), (.9, .06, 1.3), GD, bev=.02); cube('canopy', (0, -1.85, 1.45), (1.4, .6, .08), ST2, bev=.02)
    done('tower')
