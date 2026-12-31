import sys, math
sys.path.insert(0, '/home/claude/models')
from common import *
from hs import done, tube
reset()
SD = mat('sand', '#e6c487', .85); SD2 = mat('sand2', '#d6ae6c', .9); BL = mat('lapis', '#2f5fc8', .45); GD = mat('goldS', '#ffd76a', .3, .5, emit='#b07800', emit_s=.3); DK = mat('dkS', '#3a2a20', .6)
root = node('sphinx', (0, 0, 0))
attach(rbox('plinth', (0, .3, -.1), (2.6, .6, 5.2), .08, SD2), root)
attach(rbox('plinth2', (0, .66, -.1), (2.3, .14, 4.9), .05, SD2), root)
body = blob('body', [ell((0, 1.35, -.7), (.85, .62, 1.6)), ell((0, 1.25, -1.75), (.9, .62, .75)), ell((0, 1.7, .55), (.75, .75, .65)),
                     ell((.78, 1.15, -1.6), (.3, .42, .75)), ell((-.78, 1.15, -1.6), (.3, .42, .75)), ell((0, 2.25, .85), (.42, .5, .42))] +
           chain([(.5, 1.35, .6), (.52, .95, 1.4), (.5, .88, 2.05)], [.3, .26, .24], 6) + chain([(-.5, 1.35, .6), (-.52, .95, 1.4), (-.5, .88, 2.05)], [.3, .26, .24], 6) +
           [ell((.5, .86, 2.2), (.3, .16, .34)), ell((-.5, .86, 2.2), (.3, .16, .34))] + chain([(.7, .95, -2.4), (.95, .85, -1.6), (1.0, .82, -.6)], [.12, .1, .08], 6), SD, voxel=.05, smooth=6, decimate=.035)
attach(body, root)
for s in (1, -1):
    attach(blob('toes', [ell((s * .5 + (k - 1.5) * .12, .82, 2.5), (.065, .075, .065)) for k in range(4)], SD2, voxel=.02, smooth=3, decimate=.2), root)
H = (0, 2.95, 1.05)
headB = blob('headS', [ell(H, (.42, .5, .44)), ell((0, 2.72, 1.32), (.26, .2, .2)), ell((0, 2.88, 1.45), (.07, .14, .09))], SD, voxel=.025, smooth=6, decimate=.12)
attach(headB, root)
nemes = blob('nemes', [ell((0, 3.12, .95), (.6, .45, .55)), ell((0, 2.75, .62), (.62, .6, .38)), ell((.52, 2.55, 1.05), (.2, .55, .14)), ell((-.52, 2.55, 1.05), (.2, .55, .14)), ell((0, 2.4, .45), (.5, .45, .3))], SD, voxel=.03, smooth=6, decimate=.05)
attach(nemes, root)
attach(shell('nemesStripes', nemes, lambda g: math.sin(g[1] * 22) > .1 and g[2] < 1.2, BL, .008), root)
attach(simple('band', [ell((0, 3.18, 1.32), (.46, .07, .2))], GD), root)
attach(simple('cobra', chain([(0, 3.15, 1.45), (0, 3.4, 1.5), (0, 3.48, 1.42)], [.06, .05, .045], 5)), root) if False else None
attach(blob('uraeus', chain([(0, 3.15, 1.42), (0, 3.38, 1.5), (0, 3.46, 1.43)], [.06, .055, .05], 6), GD, voxel=.012, smooth=3), root)
attach(blob('beard', chain([(0, 2.6, 1.32), (0, 2.35, 1.35), (0, 2.15, 1.3)], [.08, .075, .07], 6), BL, voxel=.015, smooth=3), root)
for s in (1, -1):
    attach(simple('eye', [ell((s * .16, 3.0, 1.43), (.1, .045, .03))], mat('eyeW', '#fff6e0', .5)), root)
    attach(simple('pupil', [ell((s * .16, 3.0, 1.455), (.04, .04, .02))], DK), root)
    attach(tube('liner', [B(s * .06, 3.0, 1.45), B(s * .2, 3.02, 1.43), B(s * .27, 3.02, 1.4), B(s * .33, 2.97, 1.36)], .013, DK, n=6, r_end=.008), root)
    attach(simple('brow', [ell((s * .17, 3.1, 1.43), (.13, .025, .03))], SD2), root)
attach(simple('mouth', [ell((0, 2.68, 1.43), (.11, .022, .03))], mat('lip', '#b8865a', .7)), root)
attach(rbox('collar', (0, 2.1, 1.0), (.95, .18, .5), .08, GD), root)
done('sphinx')
import bpy
for o in sorted([o for o in bpy.data.objects if o.type=='MESH'], key=lambda o:-len(o.data.polygons))[:6]: print(o.name, len(o.data.polygons))
