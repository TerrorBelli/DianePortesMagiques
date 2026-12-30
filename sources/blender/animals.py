import sys, math
sys.path.insert(0, '/home/claude/models')
from common import *
from common import _catmull
WHICH = sys.argv[1]
reset()
F = face_mats()

if WHICH == 'rabbit':
    W = mat('furR', '#fbf7ff', .8); PK = mat('pinkR', '#ffb3cf', .6); NOSE = mat('noseR', '#ff7ea8', .4); CREAM = mat('creamR', '#fff0f6', .8)
    root = node('rabbit', (0, 0, 0)); bodyN = node('body', (0, 0, 0), root)
    body = blob('bodyMesh', [ell((0, .72, -.08), (.42, .46, .52)), ell((0, .95, .2), (.3, .32, .3)), ell((0, .55, -.2), (.44, .36, .46))] +
                [ell((s * .27, .38, -.22), (.17, .25, .3)) for s in (1, -1)], W, voxel=.024, smooth=9, decimate=1)
    attach(body, bodyN)
    attach(shell('bellyR', body, lambda g: g[2] > .12 and g[1] < 1.05, CREAM, .005), bodyN)
    for s, nm in ((1, 'legR'), (-1, 'legL')):
        ln = node(nm, (s * .22, .3, .0), bodyN)
        attach(blob(nm + 'Foot', [ell((s * .22, .1, .14), (.15, .1, .22))], W, voxel=.016, smooth=6, decimate=1), ln)
        attach(simple(nm + 'Pad', [ell((s * .22, .08, .355), (.065, .05, .02))], PK), ln)
    for s, nm in ((1, 'armR'), (-1, 'armL')):
        an = node(nm, (s * .15, .7, .3), bodyN)
        attach(blob(nm + 'Mesh', chain([(s * .16, .72, .3), (s * .16, .52, .4), (s * .15, .42, .42)], [.08, .075, .075], 6), W, voxel=.016, smooth=6, decimate=1), an)
    tailN = node('tail', (0, .62, -.6), bodyN)
    puffs = [ell((0, .66, -.66), (.15, .15, .12))] + [ell((math.cos(a) * .09, .66 + math.sin(a) * .09, -.7), (.09, .09, .08)) for a in [i * 1.05 for i in range(6)]]
    attach(blob('tailMesh', puffs, W, voxel=.02, smooth=3, decimate=1), tailN)
    H = (0, 1.38, .3); R = .4
    headN = node('head', (0, 1.1, .3), bodyN)
    head = blob('headMesh', [ell(H, (R, R * .9, R * .88)), ell((0, 1.26, .55), (.25, .17, .17))] + [ell((s * .2, 1.25, .5), (.16, .13, .13)) for s in (1, -1)], W, voxel=.02, smooth=8, decimate=1)
    attach(head, headN)
    face(headN, H, R * .92, eye_yaw=.42, eye_pitch=.02, ew=.085, eh=.11, lashes=False, mouth_pitch=None, eye_col='#3a2463')
    attach(simple('noseR', [ell((0, 1.32, .69), (.055, .04, .035))], NOSE), headN)
    pts = [(0, 1.27, .7), (.03, 1.22, .69), (.07, 1.21, .67)]
    for s in (1, -1):
        attach(simple('mouthR', chain([(x * s, y, z) for x, y, z in pts], [.012] * 3, 4), F['mouth']), headN)
        attach(simple('toothR' if s > 0 else 'toothL', [ell((s * .025, 1.18, .67), (.022, .03, .012))], mat('tooth', '#ffffff', .4)), headN)
    for s, nm in ((1, 'earR'), (-1, 'earL')):
        en = node(nm, (s * .14, 1.68, .22), headN)
        o = lock('hairEar%s' % nm[-1], [(s * .14, 1.68, .22), (s * .18, 1.95, .2), (s * .24, 2.25, .14), (s * .28, 2.45, .05)], .2, W, side=(1, 0, 0), flat=.42)
        i = lock('hairEarIn%s' % nm[-1], [(s * .14, 1.72, .28), (s * .18, 1.96, .265), (s * .24, 2.24, .2), (s * .27, 2.38, .13)], .12, PK, side=(1, 0, 0), flat=.2)
        attach(o, en); attach(i, en)
    export('/home/claude/models/rabbit.glb')

if WHICH == 'cat':
    FUR = mat('furC', '#ffa04a', .75); ST = mat('stripeC', '#df6f1a', .75); W = mat('whiteC', '#fff4e6', .8); PK = mat('pinkC', '#ff9fc0', .5)
    root = node('cat', (0, 0, 0)); bodyN = node('body', (0, 0, 0), root)
    body = blob('bodyMesh', [ell((0, .9, 0), (.34, .34, .62)), ell((0, .92, .38), (.33, .35, .3)), ell((0, .95, -.42), (.32, .3, .28))] +
                chain([(0, 1.05, .5), (0, 1.25, .66)], [.22, .2], 4), FUR, voxel=.022, smooth=9, decimate=1)
    attach(body, bodyN)
    attach(shell('stripesBody', body, lambda g: g[1] > 1.0 and math.sin(g[2] * 15) > .35, ST, .005), bodyN)
    attach(shell('chestC', body, lambda g: g[1] < .92 and g[2] > .2, W, .005), bodyN)
    DY = .2
    for o in list(bpy.data.objects):
        if o.parent == bodyN: o.location.z -= DY
    for nm, x, z in (('legFL', -.19, .4), ('legFR', .19, .4), ('legBL', -.2, -.42), ('legBR', .2, -.42)):
        ln = node(nm, (x, .66, z), bodyN)
        attach(blob(nm + 'M', chain([(x, .7, z), (x, .4, z + .02), (x, .14, z + .03)], [.12, .1, .095], 6), FUR, voxel=.016, smooth=6, decimate=1), ln)
        attach(blob(nm + 'Paw', [ell((x, .09, z + .07), (.1, .075, .13))], W, voxel=.014, smooth=5, decimate=1), ln)
    tailN = node('tail', (0, .8, -.66), bodyN)
    attach(lock('hairTail', [(0, .8, -.66), (0, .9, -.88), (0, 1.15, -1.02), (0, 1.45, -1.0), (0, 1.66, -.86), (0, 1.72, -.72)], .19, FUR, side=(1, 0, 0), flat=.95,
                profile=lambda t: (.6 + .4 * (1 - t)) * min(1, ((1 - t) / .08) ** .5)), tailN)
    H = (0, 1.25, .78); R = .4
    headN = node('head', (0, 1.05, .7), bodyN)
    head = blob('headMesh', [ell(H, (R * 1.08, R * .9, R * .88))] + [ell((s * .27, 1.14, .9), (.15, .12, .12)) for s in (1, -1)] +
                [('cone', (s * .22, 1.48, .72), (s * .3, 1.78, .68), .15, .02, 16) for s in (1, -1)], FUR, voxel=.018, smooth=7, decimate=1)
    attach(head, headN)
    attach(shell('stripesHead', head, lambda g: g[1] > 1.48 and g[2] > .6 and abs(math.sin(g[0] * 16)) > .7, ST, .004), headN)
    attach(blob('muzzleC', [ell((s * .09, 1.13, 1.1), (.11, .085, .08)) for s in (1, -1)] + [ell((0, 1.07, 1.08), (.08, .06, .06))], W, voxel=.012, smooth=5, decimate=1), headN)
    for s in (1, -1):
        attach(simple('earIn', [('cone', (s * .23, 1.5, .78), (s * .29, 1.72, .74), .085, .01, 12)], PK), headN)
        for k, dy in enumerate((.03, -.03)):
            attach(simple('whisker', [('cone', (s * .17, 1.13 + dy, 1.13), (s * .52, 1.16 + dy * 3, 1.06), .008, .003, 5)], mat('whisk', '#ffffff', .4)), headN)
    attach(simple('noseC', [ell((0, 1.2, 1.14), (.045, .03, .03))], PK), headN)
    face(headN, H, R * .9, eye_yaw=.4, eye_pitch=.05, ew=.09, eh=.12, lashes=False, mouth_pitch=None, eye_col='#3c9a4a')
    for s in (1, -1):
        pts = [(0, 1.17, 1.15), (s * .03, 1.13, 1.15), (s * .065, 1.15, 1.14)]
        attach(simple('mouthC', chain(pts, [.011] * 3, 4), F['mouth']), headN)
    export('/home/claude/models/cat.glb')

if WHICH == 'dragon':
    GR = mat('greenD', '#5ccf6a', .6); BL = mat('bellyD', '#eaf8b0', .7); DK = mat('darkD', '#2f9a47', .6); HORN = mat('hornD', '#fff1cf', .5)
    WG = mat('wingD', '#a8ee8a', .55); NOST = mat('nostD', '#2b6b38', .5)
    root = node('dragon', (0, 0, 0)); bodyN = node('body', (0, 0, 0), root)
    body = blob('bodyMesh', [ell((0, .9, -.05), (.48, .46, .62)), ell((0, .82, .2), (.44, .42, .4))] + chain([(0, 1.05, .32), (0, 1.35, .6), (0, 1.55, .72)], [.3, .24, .22], 6), GR, voxel=.024, smooth=9, decimate=1)
    attach(body, bodyN)
    bel = shell('bellyD', body, lambda g: g[2] > .05 and g[1] < 1.15 and abs(g[0]) < .3, BL, .006)
    attach(bel, bodyN)
    for i in range(6):
        z = .5 - i * .2; y = 1.42 - i * .05 if i > 1 else 1.55 - i * .1
        y = [1.62, 1.44, 1.37, 1.36, 1.33, 1.27][i]; z = [.52, .3, .1, -.1, -.3, -.5][i]
        attach(simple('spike%d' % i, [('cone', (0, y - .06, z), (0, y + .14, z - .06), .085, .008, 10)], DK), bodyN)
    for nm, x, z in (('legFL', -.27, .3), ('legFR', .27, .3), ('legBL', -.29, -.35), ('legBR', .29, -.35)):
        ln = node(nm, (x, .7, z), bodyN)
        attach(blob(nm + 'M', chain([(x, .72, z), (x * 1.05, .38, z + .02), (x * 1.05, .14, z + .04)], [.15, .13, .12], 6) + [ell((x * 1.05, .1, z + .1), (.14, .09, .18))], GR, voxel=.018, smooth=6, decimate=1), ln)
        for c in (-1, 0, 1):
            attach(simple('claw', [('cone', (x * 1.05 + c * .06, .07, z + .25), (x * 1.05 + c * .065, .06, z + .31), .025, .004, 6)], HORN), ln)
    K = 1.75
    for s, nm in ((1, 'wingR'), (-1, 'wingL')):
        r0 = Vector((s * .22, 1.24, -.08))
        wn = node(nm, tuple(r0), bodyN)
        P = lambda x, y, z: tuple(r0 + (Vector((s * x, y, z)) - Vector((s * .22, 1.22, -.05))) * K)
        tips = [P(.3, 1.55, -.15), P(.55, 1.74, -.25), P(.8, 1.7, -.35)]
        ends = [tips[2], P(.66, 1.38, -.35), P(.5, 1.24, -.3), tuple(r0 + Vector((0, -.05, -.02)))]
        outl = [Vector(p) for p in _catmull([tuple(r0)] + tips, 14)][3:]
        for i in range(3):
            A, Bp = Vector(ends[i]), Vector(ends[i + 1]); mid = (A + Bp) / 2; inward = (Vector(tips[1]) - mid).normalized() * .12 * K * (1 if i < 2 else .6)
            for k in range(1, 9):
                t = k / 8; outl.append(A.lerp(Bp, t) + inward * math.sin(math.pi * t))
        w = fan('wingMem' + nm[-1], tuple(r0), [tuple(p) for p in outl], .035, WG); attach(w, wn)
        for p in w.data.polygons: p.use_smooth = False
        attach(lock('wingBone' + nm[-1], [tuple(r0)] + tips, .13, DK, side=(0, 1, 0), flat=1, profile=lambda t: .75 - .6 * t), wn)
        for k, e in enumerate(ends[1:3]):
            attach(lock('wingFinger%d%s' % (k, nm[-1]), [tips[1], tuple(Vector(tips[1]).lerp(Vector(e), .5) + Vector((0, .03, 0))), e], .07, DK, side=(0, 1, 0), flat=1, profile=lambda t: .8 - .6 * t), wn)
        attach(simple('wingClaw' + nm[-1], [('cone', tips[1], tuple(Vector(tips[1]) + Vector((s * .03, .13, 0))), .04, .004, 8)], HORN), wn)
    tailN = node('tail', (0, .85, -.62), bodyN)
    attach(lock('hairTail', [(0, .85, -.6), (0, .7, -.9), (.12, .5, -1.2), (.32, .34, -1.4), (.55, .3, -1.5)], .25, GR, side=(1, 0, 0), flat=.95, profile=lambda t: (.35 + .65 * (1 - t) ** 1.3) * min(1, ((1 - t) / .06) ** .5)), tailN)
    H = (0, 1.85, .85); R = .4
    headN = node('head', (0, 1.6, .75), bodyN)
    head = blob('headMesh', [ell(H, (R, R * .92, R * .9)), ell((0, 1.72, 1.17), (.29, .22, .26))] + [ell((s * .1, 1.8, 1.36), (.06, .05, .05)) for s in (1, -1)], GR, voxel=.018, smooth=8, decimate=1)
    attach(head, headN)
    attach(shell('jawD', head, lambda g: g[1] < 1.66 and g[2] > .9, BL, .004), headN)
    for s in (1, -1):
        attach(simple('nost', [ell((s * .1, 1.79, 1.415), (.035, .025, .015))], NOST), headN)
        attach(blob('horn%d' % s, chain([(s * .17, 2.12, .78), (s * .21, 2.32, .66), (s * .23, 2.42, .52)], [.07, .045, .01], 8), HORN, voxel=.012, smooth=4, decimate=1), headN)
        attach(simple('earD', [('cone', (s * .33, 2.0, .8), (s * .52, 2.05, .7), .08, .01, 8)], GR), headN)
    face(headN, H, R, eye_yaw=.38, eye_pitch=.16, ew=.09, eh=.12, lashes=True, mouth_pitch=None, eye_col='#2d6b3c', blush=True)
    pts = [(-.18, 1.66, 1.3), (-.09, 1.62, 1.39), (0, 1.63, 1.42), (.09, 1.62, 1.39), (.18, 1.66, 1.3)]
    attach(blob('mouthD', chain(pts, [.016] * 5, 8), F['mouth'], voxel=.006, smooth=2, decimate=1), headN)
    node('mouth', (0, 1.72, 1.45), headN)
    export('/home/claude/models/dragon.glb')

if WHICH == 'astro':
    SU = mat('suit', '#f4f6fb', .55); GY = mat('greyA', '#b9bdcc', .5); OR = mat('orangeA', '#ff8a3d', .5); BLU = mat('blueA', '#5f8dff', .4)
    VIS = mat('visor', '#1c2a6e', .08, .6, emit='#24409a', emit_s=.35); GOLD = mat('rim', '#ffd76a', .3, .5)
    SKIN = mat('skinA', '#ffe2cf', .65); RED = mat('redA', '#ff4f6f', .3, emit='#ff4f6f', emit_s=.6); GRN = mat('grnA', '#4fe08a', .3, emit='#4fe08a', emit_s=.6)
    root = node('astro', (0, 0, 0)); bodyN = node('body', (0, 0, 0), root)
    torso = blob('torso', [ell((0, 1.05, 0), (.36, .4, .29)), ell((0, .78, 0), (.33, .22, .27))], SU, voxel=.02, smooth=8, decimate=1)
    attach(torso, bodyN)
    attach(lathe('belt', [(.33, .7), (.355, .73), (.355, .8), (.33, .83)], OR), bodyN)
    attach(rbox('pack', (0, 1.07, -.36), (.48, .58, .2), .07, GY), bodyN)
    attach(rbox('panel', (0, 1.1, .27), (.26, .17, .06), .025, BLU), bodyN)
    for x, M in ((-.06, RED), (.06, GRN)): attach(simple('btn', [ell((x, 1.12, .305), (.028, .028, .014))], M), bodyN)
    attach(lathe('collar', [(.27, 1.36), (.3, 1.38), (.3, 1.44), (.27, 1.46)], GY), bodyN)
    for s, nm in ((1, 'legR'), (-1, 'legL')):
        ln = node(nm, (s * .15, .66, 0), bodyN)
        attach(blob(nm + 'M', chain([(s * .15, .68, 0), (s * .16, .4, .01), (s * .16, .22, .01)], [.14, .125, .12], 6), SU, voxel=.016, smooth=6, decimate=1), ln)
        attach(lathe(nm + 'Cuff', [(.12, .26), (.135, .28), (.135, .33), (.12, .35)], OR, center=(s * .16, 0, .01)), ln)
        attach(blob(nm + 'Boot', [ell((s * .16, .12, .06), (.15, .11, .21))], GY, voxel=.016, smooth=6, decimate=1), ln)
    for s, nm in ((1, 'armR'), (-1, 'armL')):
        an = node(nm, (s * .36, 1.25, 0), bodyN)
        attach(blob(nm + 'M', chain([(s * .36, 1.27, 0), (s * .46, 1.02, .03), (s * .5, .85, .06)], [.11, .1, .095], 6), SU, voxel=.016, smooth=6, decimate=1), an)
        attach(lathe(nm + 'Cuff', [(.09, .84), (.105, .86), (.105, .9), (.09, .92)], OR, center=(s * .5, 0, .06)), an)
        attach(blob(nm + 'Glove', [ell((s * .51, .76, .07), (.1, .11, .09))], GY, voxel=.014, smooth=5, decimate=1), an)
    H = (0, 1.83, 0)
    headN = node('head', (0, 1.45, 0), bodyN)
    GL = mat('glass', '#cfe6ff', .05, .1, emit='#9fc4ff', emit_s=.08)
    GL.node_tree.nodes['Principled BSDF'].inputs['Alpha'].default_value = .22
    try: GL.surface_render_method = 'BLENDED'
    except Exception: GL.blend_method = 'BLEND'
    HAIR = mat('hairA', '#7a4a2e', .55)
    girl_head(headN, (0, 1.8, .02), .33, SKIN)
    attach(blob('hairCapA', [ell((0, 1.9, -.06), (.35, .32, .32))], HAIR, voxel=.018, smooth=6, decimate=1), headN)
    bangs(headN, (0, 1.8, .02), .33, [HAIR], n=4, low=.55, spread=.5, w=.13)
    face(headN, (0, 1.8, .02), .33, eye_yaw=.33, eye_pitch=-.1, ew=.075, eh=.1, lashes=False, mouth_pitch=-.42, mouth_w=.06, eye_col='#3a2463')
    sph = lathe('helmetSrc', [(0.01, 1.37)] + [(.46 * math.sin(a), 1.83 - .46 * math.cos(a)) for a in [i * math.pi / 32 for i in range(1, 32)]] + [(0.01, 2.29)], SU, segs=64)
    attach(shell('helmetBack', sph, lambda g: g[2] < .06 or g[1] < 1.52, SU, 0), headN)
    attach(shell('helmetRim', sph, lambda g: (abs(g[2] - .08) < .05 and g[1] > 1.48) or (1.47 < g[1] < 1.55 and g[2] > 0), GOLD, .012), headN)
    attach(shell('visorGlass', sph, lambda g: g[2] >= .06 and g[1] >= 1.52, GL, -.002), headN)
    bpy.data.objects.remove(sph)
    attach(blob('antenna', chain([(.22, 2.2, -.05), (.26, 2.42, -.08)], [.03, .025], 6), mat('antA', '#7d8396', .5), voxel=.01, smooth=2, decimate=1), headN)
    attach(simple('antTip', [ell((.265, 2.46, -.08), (.045, .045, .045))], RED), headN)
    export('/home/claude/models/astro.glb')
print('OK', WHICH, sum(len(o.data.polygons) for o in bpy.data.objects if o.type == 'MESH'))
