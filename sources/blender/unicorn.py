import sys, math
sys.path.insert(0, '/home/claude/models')
from common import *
reset()
W = mat('fur', '#fdfaff', .6)
HOOF = mat('hoof', '#c9a0ff', .4)
EYE = mat('eye', '#3a2463', .12)
SHINE = mat('shine', '#ffffff', .2, emit='#ffffff', emit_s=.6)
PINK = mat('pink', '#ffb6d0', .6)
LASH = mat('lash', '#3a2463', .5)
MOUTH = mat('mouth', '#c0607e', .5)
GOLD = mat('gold', '#ffe7a0', .3, .25, emit='#ffcf5a', emit_s=.12)
RB = ['#ff8fbf', '#ffb27a', '#ffe27a', '#8fe0aa', '#7cc8ff', '#b79bff']
RBM = [mat('mane%d' % i, c, .5) for i, c in enumerate(RB)]

root = node('unicorn', (0, 0, 0))
bodyN = node('body', (0, 0, 0), root)

# --- corps
body = blob('bodyMesh', [ell((0, .98, -.05), (.42, .4, .62)), ell((0, 1.02, .32), (.38, .38, .36)), ell((0, 1.0, -.48), (.4, .4, .38)),
                         ell((0, .86, 0), (.36, .3, .5))] + chain([(0, 1.15, .38), (0, 1.4, .55), (0, 1.6, .66)], [.27, .23, .2]), W, voxel=.032, smooth=8, decimate=1)
attach(body, bodyN)

# --- crinière : mèches effilées qui tombent le long du cou (nommées hair* pour l'animation)
A, C = Vector((0, 1.15, .38)), Vector((0, 1.6, .66)); n = Vector((0, .528, -.849))
crest = [Vector((0, 2.33 - i * .135, .58 - i * .08)) for i in range(9)]
for k, r in enumerate(crest):
    L = .78 - k * .04
    pts = [tuple(r), tuple(r + Vector((.12, .05, -.1))), tuple(r + Vector((.28, -.12 * L, -.18))), tuple(r + Vector((.36, -.55 * L, -.16))), tuple(r + Vector((.4, -.85 * L, -.06))), tuple(r + Vector((.52, -.95 * L, .02)))]
    attach(lock('hairMane%d' % k, pts, .16, RBM[(k * 6) // 9], side=(0, .3, 1), flat=.45), bodyN)
for k, r in enumerate(crest[1::2]):
    L = .55 - k * .04
    pts = [tuple(r + Vector((0, 0, -.02))), tuple(r + Vector((-.12, .03, -.12))), tuple(r + Vector((-.26, -.2 * L, -.18))), tuple(r + Vector((-.3, -.6 * L, -.12))), tuple(r + Vector((-.4, -.78 * L, -.02)))]
    attach(lock('hairManeB%d' % k, pts, .13, RBM[(k * 6) // 4 % 6], side=(0, .3, 1), flat=.45), bodyN)

# --- tête
headN = node('head', (0, 1.6, .66), bodyN)
head = blob('headMesh', [ell((0, 1.9, .78), (.46, .44, .44)), ell((0, 1.72, 1.12), (.3, .24, .27)), ell((.2, 1.78, 1.0), (.2, .18, .18)), ell((-.2, 1.78, 1.0), (.2, .18, .18))]
            + chain([(.2, 2.2, .62), (.25, 2.47, .58)], [.1, .02], 8) + chain([(-.2, 2.2, .62), (-.25, 2.47, .58)], [.1, .02], 8), W, voxel=.026, smooth=8, decimate=1)
attach(head, headN)
for s in (1, -1):
    attach(simple('eye%d' % s, [ell((s * .19, 1.95, 1.155), (.095, .125, .05), (-.08, s * .38, 0))], EYE), headN)
    attach(simple('shine%d' % s, [ell((s * .165, 2.0, 1.2), (.03, .034, .012), (0, s * .38, 0)), ell((s * .215, 1.905, 1.19), (.015, .015, .008), (0, s * .38, 0))], SHINE), headN)
    attach(simple('lash%d' % s, [('cone', (s * .27, 2.03, 1.11), (s * .34, 2.09, 1.07), .018, .003, 6), ('cone', (s * .25, 2.07, 1.12), (s * .3, 2.15, 1.1), .016, .003, 6)], LASH), headN)
    attach(simple('nostril%d' % s, [ell((s * .08, 1.73, 1.385), (.026, .018, .01))], LASH), headN)
    attach(simple('blush%d' % s, [ell((s * .3, 1.8, 1.152), (.075, .05, .03), (0, s * .6, 0))], PINK), headN)
    attach(simple('earIn%d' % s, [ell((s * .215, 2.31, .662), (.04, .085, .02), (0, 0, s * -.15))], PINK), headN)
# sourire
pts = []
for i in range(9):
    x = -.07 + .14 * i / 8; y = 1.6 + .025 * (x / .07) ** 2
    z = 1.12 + .27 * math.sqrt(max(0, 1 - (x / .3) ** 2 - ((y - 1.72) / .24) ** 2)) - .004
    pts.append((x, y, z))
attach(simple('mouth', chain(pts, [.013] * len(pts), 3), MOUTH), headN)
# mèches sur le front
for k, (pts, c) in enumerate([([(0, 2.34, .66), (.06, 2.42, .82), (.2, 2.34, .98), (.3, 2.18, 1.0), (.4, 2.12, .92)], 0),
                              ([(0, 2.32, .62), (-.08, 2.38, .78), (-.18, 2.3, .9), (-.24, 2.18, .88)], 5),
                              ([(.02, 2.33, .64), (.12, 2.4, .76), (.26, 2.3, .82), (.36, 2.12, .78)], 2)]):
    attach(lock('hairFore%d' % k, pts, .11 if k == 0 else .09, RBM[c], side=(0, 0, 1)), headN)

# corne torsadée
me = bpy.data.meshes.new('horn'); bm = bmesh.new()
base, tip = Vector((0, 2.26, .9)), Vector((0, 2.8, 1.1)); axis = (tip - base).normalized()
u = axis.cross(Vector((1, 0, 0))).normalized(); w = axis.cross(u)
rings = []
for i in range(26):
    t = i / 25; taper = .105 * (1 - t) + .008
    ring = []
    for j in range(12):
        a = j / 12 * 2 * math.pi + t * 2.6 * math.pi; rr = taper * (1 if j % 2 == 0 else .78)
        p = base + (tip - base) * t + (u * math.cos(a) + w * math.sin(a)) * rr
        ring.append(bm.verts.new(B(*p)))
    rings.append(ring)
for i in range(25):
    for j in range(12):
        bm.faces.new((rings[i][j], rings[i][(j + 1) % 12], rings[i + 1][(j + 1) % 12], rings[i + 1][j]))
bm.faces.new(list(reversed(rings[0]))); tv = bm.verts.new(B(*(tip + axis * .03)))
for j in range(12): bm.faces.new((rings[-1][j], rings[-1][(j + 1) % 12], tv))
bm.to_mesh(me); bm.free()
horn = bpy.data.objects.new('horn', me); bpy.context.scene.collection.objects.link(horn)
for poly in me.polygons: poly.use_smooth = True
me.materials.append(GOLD); attach(horn, headN)

# --- queue : faisceau de longues mèches arc-en-ciel
tailN = node('tail', (0, 1.08, -.88), bodyN)
for k in range(6):
    dx = (k - 2.5) * .06; dz = -abs(k - 2.5) * .02
    pts = [(dx * .3, 1.12, -.9), (dx, 1.3, -1.12 + dz), (dx * 1.6, 1.12, -1.42 + dz), (dx * 1.8, .78, -1.5 + dz), (dx * 1.5, .5, -1.38 + dz), (dx * 1.2 + .02 * k, .42, -1.18 + dz)]
    attach(lock('hairTail%d' % k, pts, .17, RBM[k], side=(1, 0, 0), flat=.5, rings=34), tailN)

# --- pattes
for nm, x, z in (('legFL', -.22, .36), ('legFR', .22, .36), ('legBL', -.22, -.42), ('legBR', .22, -.42)):
    ln = node(nm, (x, .8, z), bodyN)
    leg = blob(nm + 'Mesh', chain([(x, .86, z), (x, .5, z + .01), (x, .2, z)], [.17, .135, .125], 8) + [ell((x, .21, z), (.16, .065, .16))], W, voxel=.025, smooth=6, decimate=1)
    attach(leg, ln)
    attach(blob(nm + 'Hoof', [ell((x, .085, z + .01), (.145, .09, .16))], HOOF, voxel=.02, smooth=4, decimate=1), ln)

export('/home/claude/models/unicorn.glb')
tris = sum(len(o.data.polygons) for o in bpy.data.objects if o.type == 'MESH')
print('OK faces', tris)
