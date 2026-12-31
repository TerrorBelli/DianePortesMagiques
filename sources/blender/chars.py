import sys, math
sys.path.insert(0, '/home/claude/models')
from common import *
WHICH = sys.argv[1]
reset()
F = face_mats()
SKIN = mat('skin', '#ffe2cf', .65)

def arms(bodyN, sh, el, ha, skin, sleeve=None, r=(.075, .065, .058), glove=None):
    for s, nm in ((1, 'armR'), (-1, 'armL')):
        an = node(nm, (s * sh[0], sh[1], sh[2]), bodyN)
        P = [(s * sh[0], sh[1], sh[2]), (s * el[0], el[1], el[2]), (s * ha[0], ha[1], ha[2])]
        attach(blob(nm + 'Mesh', chain(P, list(r), 8), skin, voxel=.018, smooth=6, decimate=1), an)
        attach(blob(nm + 'Hand', [ell((s * ha[0], ha[1] - .03, ha[2] + .01), (.07, .085, .065))], glove or skin, voxel=.016, smooth=5, decimate=1), an)
        if sleeve: attach(sleeve(s), an)

if WHICH == 'mermaid':
    TAIL = mat('tail', '#2fc2bb', .35, .1); FIN = mat('fin', '#8ef0e4', .4); HAIR = mat('hairM', '#ff6f84', .5); HAIR2 = mat('hairM2', '#ff95a6', .5)
    SHELL = mat('shell', '#b98cf5', .35); GOLD = mat('star', '#ffd84d', .35, emit='#ffae00', emit_s=.3); BAND = mat('band', '#8ef0e4', .4)
    root = node('mermaid', (0, 0, 0)); bodyN = node('body', (0, 0, 0), root)
    body = blob('bodyMesh', [ell((0, 1.42, 0), (.23, .27, .18))] + chain([(0, 1.66, 0), (0, 1.58, 0)], [.085, .09], 4), SKIN, voxel=.02, smooth=8, decimate=1)
    attach(body, bodyN)
    tail = blob('tailMesh', [ell((0, 1.18, 0), (.25, .14, .2))] + chain([(0, 1.12, 0), (0, .85, .03), (0, .55, -.03), (0, .32, -.17), (0, .19, -.42), (0, .17, -.66)], [.25, .27, .23, .18, .12, .07], 9), TAIL, voxel=.022, smooth=8, decimate=1)
    attach(tail, bodyN)
    attach(lathe('finBand', [(.155, .33), (.175, .36), (.17, .41), (.15, .44)], BAND), bodyN)
    attach(lathe('waist', [(.22, 1.17), (.25, 1.2), (.25, 1.25), (.22, 1.28)], BAND, rmod=lambda a, t: 1 + .06 * abs(math.sin(a * 6))), bodyN)
    for s in (1, -1):
        attach(blob('shell%d' % s, [ell((s * .1, 1.53, .15), (.105, .095, .055), (0, s * .35, 0))], SHELL, voxel=.012, smooth=3, decimate=1), bodyN)
        fin = lock('hairFin%d' % s, [(0, .17, -.64), (s * .12, .2, -.78), (s * .32, .26, -.9), (s * .46, .36, -.92)], .2, FIN, side=(0, 1, 0), flat=.18)
        attach(fin, bodyN)
    arms(bodyN, (.21, 1.58, 0), (.3, 1.33, .05), (.32, 1.12, .12), SKIN)
    H = (0, 2.02, 0); R = .42
    headN = node('head', (0, 1.68, 0), bodyN)
    girl_head(headN, H, R, SKIN); hair_cap(headN, H, R, HAIR)
    face(headN, H, R, eye_yaw=.33, eye_pitch=-.1, ew=.092, eh=.125, mouth_pitch=-.42, eye_col='#2f7f9a')
    k = 0
    for yaw in [1.15, 1.45, 1.75, 2.05, 2.35, 2.65, 2.95, -2.95, -2.65, -2.35, -2.05, -1.75, -1.45, -1.15]:
        hair_lock_around('hairBack', headN, H, R, yaw, .12, 1.05 if abs(yaw) > 1.6 else .8, .19, HAIR if k % 2 else HAIR2, flare=.1, curl=.12, k=k); k += 1
    bangs(headN, H, R, [HAIR, HAIR2], n=5, low=.45)
    attach(star('starfish', sp(H, R * 1.1, .95, .55), sp((0, 0, 0), 1, .95, .55), .13, .055, .05, GOLD), headN)
    export('/home/claude/models/mermaid.glb')

if WHICH == 'princess':
    DRESS = mat('dress', '#ff86c2', .55); DRESS2 = mat('dress2', '#ffc2e0', .55); HAIR = mat('hairP', '#ffd35e', .5); HAIR2 = mat('hairP2', '#ffe08a', .5)
    GOLD = mat('gold', '#ffd76a', .3, .4, emit='#ffae00', emit_s=.25); GEM = mat('gem', '#ff5fa2', .15, emit='#ff5fa2', emit_s=.3)
    root = node('princess', (0, 0, 0)); bodyN = node('body', (0, 0, 0), root)
    attach(blob('torso', [ell((0, 1.45, 0), (.2, .25, .16))], DRESS, voxel=.02, smooth=8, decimate=1), bodyN)
    attach(blob('neck', chain([(0, 1.62, 0), (0, 1.78, 0)], [.085, .08], 4) + [ell((0, 1.6, .05), (.17, .07, .1))], SKIN, voxel=.018, smooth=6, decimate=1), bodyN)
    skirtN = node('skirt', (0, 1.22, 0), bodyN)
    attach(lathe('skirt', [(.17, 1.25), (.22, 1.16), (.33, .95), (.5, .62), (.64, .3), (.72, .08), (.7, .03), (0, .03)], DRESS, rmod=lambda a, t: 1 + .05 * t * math.sin(a * 9)), skirtN)
    attach(lathe('overskirt', [(.18, 1.23), (.25, 1.12), (.38, .9), (.5, .68), (.53, .62), (0, .62)], DRESS2, rmod=lambda a, t: 1 + .1 * t * abs(math.sin(a * 5))), skirtN)
    attach(lathe('sash', [(.19, 1.19), (.215, 1.22), (.215, 1.27), (.19, 1.3)], GOLD), bodyN)
    def sleeve(s):
        return blob('sleeve%d' % s, [ell((s * .24, 1.58, 0), (.13, .1, .12)), ell((s * .28, 1.52, .01), (.1, .08, .1))], DRESS2, voxel=.016, smooth=6, decimate=1)
    arms(bodyN, (.24, 1.56, 0), (.33, 1.3, .07), (.34, 1.1, .16), SKIN, sleeve=sleeve)
    H = (0, 2.17, 0); R = .42
    headN = node('head', (0, 1.78, 0), bodyN)
    girl_head(headN, H, R, SKIN); hair_cap(headN, H, R, HAIR)
    face(headN, H, R, eye_yaw=.33, eye_pitch=-.1, ew=.092, eh=.125, mouth_pitch=-.42, eye_col='#5a6fd8')
    k = 0
    for yaw in [1.4, 1.7, 2.0, 2.3, 2.6, 2.9, -2.9, -2.6, -2.3, -2.0, -1.7, -1.4]:
        hair_lock_around('hairBack', headN, H, R, yaw, .08, .85, .2, HAIR if k % 2 else HAIR2, flare=.08, curl=.2, k=k); k += 1
    for s in (1, -1):
        hair_lock_around('hairSide', headN, H, R, s * 1.05, .2, .62, .14, HAIR2, flare=.08, curl=.12, k=int(s > 0))
    bangs(headN, H, R, [HAIR, HAIR2], n=5, low=.5)
    ctop = 2.66
    attach(lathe('crown', [(.17, ctop), (.18, ctop + .03), (.18, ctop + .1), (.165, ctop + .12)], GOLD), headN)
    for i in range(5):
        a = i / 5 * 2 * math.pi
        x, z = math.sin(a) * .17, math.cos(a) * .17
        attach(simple('crownPt', [('cone', (x, ctop + .1, z), (x * 1.05, ctop + .25, z * 1.05), .05, .004, 8)], GOLD), headN)
        if i == 0: attach(simple('gem', [ell((x * 1.02, ctop + .07, z * 1.06), (.04, .05, .025))], GEM), headN)
    export('/home/claude/models/princess.glb')

if WHICH == 'fairy':
    DRESS = mat('dressF', '#5fd0b0', .5); DRESS2 = mat('dressF2', '#a8f0dc', .5); HAIR = mat('hairF', '#2f9f86', .5); HAIR2 = mat('hairF2', '#45b89c', .5)
    WING = mat('wing', '#bdf6ff', .2, emit='#9ff0ff', emit_s=.5); SHOE = mat('shoe', '#ff8fbf', .4)
    STAR = mat('starW', '#ffd84d', .3, emit='#ffcf3a', emit_s=.6); PETAL = mat('petal', '#ff9ec6', .45); STICK = mat('stick', '#fff4d6', .5)
    WING.node_tree.nodes['Principled BSDF'].inputs['Alpha'].default_value = .72
    try: WING.surface_render_method = 'BLENDED'
    except Exception: WING.blend_method = 'BLEND'
    root = node('fairy', (0, 0, 0)); bodyN = node('body', (0, 0, 0), root)
    attach(blob('torso', [ell((0, 1.2, 0), (.17, .21, .14))], DRESS, voxel=.018, smooth=8, decimate=1), bodyN)
    attach(blob('neck', chain([(0, 1.36, 0), (0, 1.48, 0)], [.07, .065], 4), SKIN, voxel=.016, smooth=5, decimate=1), bodyN)
    attach(lathe('skirtF', [(.15, 1.06), (.22, .98), (.36, .8), (.42, .7), (0, .7)], DRESS2, rmod=lambda a, t: 1 + .22 * t * max(0, math.cos(a * 6)) ** 2), bodyN)
    for s in (1, -1):
        attach(blob('leg%d' % s, chain([(s * .08, .85, 0), (s * .085, .5, .01), (s * .085, .22, .02)], [.065, .055, .05], 8), SKIN, voxel=.016, smooth=6, decimate=1), bodyN)
        attach(blob('shoe%d' % s, [ell((s * .085, .16, .06), (.07, .06, .11))], SHOE, voxel=.014, smooth=5, decimate=1), bodyN)
    arms(bodyN, (.18, 1.33, 0), (.26, 1.12, .06), (.28, .95, .14), SKIN, r=(.06, .052, .048))
    attach(simple('wand', [('cone', (.29, .92, .16), (.36, 1.32, .25), .018, .016, 8)], STICK), bodyN)
    attach(star('wandStar', (.37, 1.38, .26), (0, 0, 1), .11, .05, .05, STAR), bodyN)
    for s, nm in ((1, 'wingR'), (-1, 'wingL')):
        wn = node(nm, (s * .06, 1.26, -.14), bodyN)
        attach(lock('wingUp%d' % s, [(s * .06, 1.26, -.14), (s * .3, 1.5, -.22), (s * .58, 1.66, -.26), (s * .72, 1.58, -.26)], .26, WING, side=(0, 1, 0), flat=.08), wn)
        attach(lock('wingLo%d' % s, [(s * .06, 1.2, -.14), (s * .26, 1.06, -.2), (s * .44, .92, -.22), (s * .52, .84, -.22)], .17, WING, side=(0, 1, 0), flat=.08), wn)
    H = (0, 1.86, 0); R = .38
    headN = node('head', (0, 1.48, 0), bodyN)
    girl_head(headN, H, R, SKIN); hair_cap(headN, H, R, HAIR)
    face(headN, H, R, eye_yaw=.34, eye_pitch=-.1, ew=.085, eh=.115, mouth_pitch=-.42, eye_col='#2f8f6a')
    k = 0
    for yaw in [1.2, 1.55, 1.9, 2.25, 2.6, 2.95, -2.95, -2.6, -2.25, -1.9, -1.55, -1.2]:
        hair_lock_around('hairBob', headN, H, R, yaw, .15, .42, .17, HAIR if k % 2 else HAIR2, flare=.05, curl=.16, k=k); k += 1
    bangs(headN, H, R, [HAIR2, HAIR], n=4, low=.5, w=.14)
    fc = Vector(sp(H, R * 1.1, -.9, .6))
    for i in range(5):
        a = i / 5 * 2 * math.pi
        attach(blob('flower%d' % i, [ell(tuple(fc + Vector((math.cos(a) * .06, math.sin(a) * .06, 0))), (.05, .05, .025))], PETAL, voxel=.01, smooth=2, decimate=1), headN)
    attach(simple('flowerC', [ell(tuple(fc + Vector((0, 0, .02))), (.035, .035, .02))], STAR), headN)
    export('/home/claude/models/fairy.glb')

if WHICH == 'fairy_kimono':
    KIM = mat('kimono', '#e8456a', .6); KIM2 = mat('kimono2', '#ffd1dc', .6); OBI = mat('obi', '#ffd76a', .45, .2); COL = mat('collar', '#ffffff', .6)
    HAIR = mat('hairK', '#1d1a24', .45); HAIR2 = mat('hairK2', '#2c2834', .45); WING = mat('wing', '#bdf6ff', .2, emit='#9ff0ff', emit_s=.5)
    GETA = mat('geta', '#8a5a35', .6); PIN = mat('pin', '#ffd76a', .3, .5); FLW = mat('kflower', '#ff9ec6', .45); FLC = mat('kflowerC', '#ffd84d', .3)
    WING.node_tree.nodes['Principled BSDF'].inputs['Alpha'].default_value = .72
    try: WING.surface_render_method = 'BLENDED'
    except Exception: WING.blend_method = 'BLEND'
    root = node('fairy_kimono', (0, 0, 0)); bodyN = node('body', (0, 0, 0), root)
    attach(lathe('robe', [(.03, .16), (.25, .16), (.25, .2), (.215, .55), (.19, .95), (.17, 1.12), (.19, 1.3), (.2, 1.36), (.12, 1.42), (.06, 1.45)], KIM, segs=40, rmod=lambda a, t: 1 + .08 * (1 - t) * max(0, -math.cos(a))), bodyN)
    attach(lathe('hemBand', [(.255, .16), (.262, .16), (.262, .26), (.255, .26)], KIM2, segs=40), bodyN)
    attach(lathe('obiBand', [(.205, 1.0), (.215, 1.02), (.215, 1.2), (.2, 1.22)], OBI, segs=36), bodyN)
    attach(lathe('obiJime', [(.219, 1.09), (.224, 1.09), (.224, 1.12), (.219, 1.12)], KIM2, segs=36), bodyN)
    attach(blob('bow', [ell((.14, 1.13, -.24), (.13, .1, .05)), ell((-.14, 1.13, -.24), (.13, .1, .05)), ell((0, 1.12, -.23), (.07, .08, .06)), ell((0, .98, -.24), (.09, .14, .04))], OBI, voxel=.014, smooth=4, decimate=1), bodyN)
    for s in (1, -1):
        attach(blob('collar%d' % s, chain([(s * .07, 1.44, .06), (s * .02, 1.32, .15), (-s * .05, 1.2, .17)], [.025, .025, .022], 6), COL, voxel=.01, smooth=3, decimate=1), bodyN)
        attach(blob('collarK%d' % s, chain([(s * .1, 1.43, .04), (s * .05, 1.3, .17), (-s * .03, 1.2, .19)], [.02, .02, .018], 6), KIM2, voxel=.01, smooth=3, decimate=1), bodyN)
        attach(rbox('geta%d' % s, (s * .08, .06, .06), (.1, .05, .2), .015, GETA), bodyN)
        attach(blob('sock%d' % s, [ell((s * .08, .12, .06), (.055, .05, .09))], COL, voxel=.012, smooth=3, decimate=1), bodyN)
    for s, nm in ((1, 'armR'), (-1, 'armL')):
        an = node(nm, (s * .2, 1.36, 0), bodyN)
        attach(blob(nm + 'Sleeve', chain([(s * .2, 1.36, 0), (s * .3, 1.16, .07)], [.085, .1], 6) + [ell((s * .32, 1.0, .05), (.1, .22, .055))], KIM, voxel=.016, smooth=5, decimate=1), an)
        attach(simple(nm + 'Lining', [ell((s * .33, .82, .06), (.09, .04, .05))], KIM2), an)
        attach(blob(nm + 'Hand', [ell((s * .3, 1.08, .17), (.055, .06, .05))], SKIN, voxel=.012, smooth=4, decimate=1), an)
    attach(blob('neckK', chain([(0, 1.38, 0), (0, 1.5, 0)], [.06, .055], 4), SKIN, voxel=.014, smooth=4, decimate=1), bodyN)
    for s, nm in ((1, 'wingR'), (-1, 'wingL')):
        wn = node(nm, (s * .06, 1.26, -.16), bodyN)
        attach(lock('wingUp%d' % s, [(s * .06, 1.26, -.2), (s * .3, 1.5, -.28), (s * .58, 1.66, -.32), (s * .72, 1.58, -.32)], .26, WING, side=(0, 1, 0), flat=.08), wn)
        attach(lock('wingLo%d' % s, [(s * .06, 1.2, -.2), (s * .26, 1.06, -.26), (s * .44, .92, -.28), (s * .52, .84, -.28)], .17, WING, side=(0, 1, 0), flat=.08), wn)
    H = (0, 1.88, 0); R = .38
    headN = node('head', (0, 1.5, 0), bodyN)
    girl_head(headN, H, R, SKIN); hair_cap(headN, H, R, HAIR)
    face(headN, H, R, eye_yaw=.34, eye_pitch=-.1, ew=.082, eh=.105, mouth_pitch=-.42, eye_col='#3a2463')
    attach(blob('bun', [ell((0, 2.38, -.12), (.3, .2, .22)), ell((0, 2.3, -.32), (.2, .16, .14)), ell((.24, 2.28, -.05), (.11, .14, .14)), ell((-.24, 2.28, -.05), (.11, .14, .14))], HAIR, voxel=.016, smooth=5, decimate=1), headN)
    for s in (1, -1): hair_lock_around('hairSide', headN, H, R, s * 1.2, .15, .32, .12, HAIR2, flare=.02, curl=.06, k=int(s > 0))
    bangs(headN, H, R, [HAIR, HAIR2], n=5, low=.55, w=.14)
    for s in (1, -1):
        attach(simple('kanzashi%d' % s, chain([(s * .15, 2.42, .02), (s * .32, 2.5, .12)], [.012, .012], 3), PIN), headN)
        fc = Vector((s * .3, 2.42, .08))
        for i in range(5):
            a = i / 5 * 2 * math.pi
            attach(blob('kflower%d_%d' % (s, i), [ell(tuple(fc + Vector((math.cos(a) * .045, math.sin(a) * .045, 0))), (.04, .04, .02))], FLW, voxel=.01, smooth=2, decimate=1), headN)
        attach(simple('kflowerC%d' % s, [ell(tuple(fc + Vector((0, 0, .015))), (.025, .025, .015))], FLC), headN)
        attach(simple('dangle%d' % s, chain([(s * .32, 2.36, .1), (s * .33, 2.18, .1)], [.008, .008], 3) + [ell((s * .33, 2.16, .1), (.02, .03, .02))], PIN), headN)
    export('/home/claude/models/fairy_kimono.glb')
print('OK', WHICH, sum(len(o.data.polygons) for o in bpy.data.objects if o.type == 'MESH'))
