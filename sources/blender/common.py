# Outils de modélisation : coordonnées "jeu" (x, y haut, z avant) -> Blender (x, -z, y)
import bpy, bmesh, math
from mathutils import Matrix, Vector, Euler

def B(x, y, z): return Vector((x, -z, y))

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)

MATS = {}
import os
LOW = os.environ.get('LOW') == '1'
DEC = .07 if LOW else .22
def mat(name, color, rough=.55, metal=0.0, emit=None, emit_s=0.0):
    if name in MATS: return MATS[name]
    m = bpy.data.materials.new(name); m.use_nodes = True
    bsdf = m.node_tree.nodes.get('Principled BSDF')
    c = tuple(int(color[i:i+2], 16) / 255 for i in (1, 3, 5))
    lin = tuple(((v + .055) / 1.055) ** 2.4 if v > .04045 else v / 12.92 for v in c)
    bsdf.inputs['Base Color'].default_value = (*lin, 1)
    bsdf.inputs['Roughness'].default_value = rough
    bsdf.inputs['Metallic'].default_value = metal
    if emit:
        e = tuple(int(emit[i:i+2], 16) / 255 for i in (1, 3, 5))
        bsdf.inputs['Emission Color'].default_value = (*e, 1)
        bsdf.inputs['Emission Strength'].default_value = emit_s
    MATS[name] = m
    return m

def ell(c, r, rot=(0, 0, 0)):
    """ellipsoïde : centre c (jeu), rayons r (jeu), rotation euler (jeu, radians)"""
    return ('e', c, r, rot)

def chain(pts, radii, steps=10):
    out = []
    for i in range(len(pts) - 1):
        a, b = Vector(pts[i]), Vector(pts[i + 1])
        for k in range(steps):
            t = k / steps
            p = a.lerp(b, t); r = radii[i] + (radii[i + 1] - radii[i]) * t
            out.append(ell(tuple(p), (r, r, r)))
    out.append(ell(pts[-1], (radii[-1],) * 3))
    return out

def _matrix(c, r, rot):
    # rotation donnée en axes jeu -> convertir : jeu x->bl x, jeu y->bl z, jeu z->bl -y
    rx, ry, rz = rot
    R = Euler((rx, -rz, ry), 'XYZ').to_matrix().to_4x4()
    S = Matrix.Diagonal((r[0], r[2], r[1], 1))
    return Matrix.Translation(B(*c)) @ R @ S

def blob(name, parts, material, voxel=.018, smooth=6, decimate=.5, prims=None):
    """Union lisse de primitives : remesh voxel + lissage = une seule forme organique"""
    me = bpy.data.meshes.new(name + '_src'); bm = bmesh.new()
    prims = list(prims or []) + [p for p in parts if p[0] == 'cone']
    for p in parts:
        if p[0] == 'cone': continue
        bmesh.ops.create_uvsphere(bm, u_segments=28, v_segments=16, radius=1.0, matrix=_matrix(p[1], p[2], p[3]))
    for pr in prims:
        if pr[0] == 'cone':  # ('cone', base_center, top_center, r_base, r_top, segs)
            _, a, b, r1, r2, seg = pr
            a, b = B(*a), B(*b); d = b - a; L = d.length
            q = d.normalized().to_track_quat('Z', 'Y').to_matrix().to_4x4()
            M = Matrix.Translation((a + b) / 2) @ q
            bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r1, radius2=r2, depth=L, matrix=M)
    bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o)
    rm = o.modifiers.new('rm', 'REMESH'); rm.mode = 'VOXEL'; rm.voxel_size = voxel
    if smooth:
        sm = o.modifiers.new('sm', 'LAPLACIANSMOOTH'); sm.iterations = smooth; sm.lambda_factor = .6; sm.use_volume_preserve = True
    dc = o.modifiers.new('dc', 'DECIMATE'); dc.ratio = decimate if decimate < 1 else DEC
    sm2 = o.modifiers.new('sm2', 'LAPLACIANSMOOTH'); sm2.iterations = 3; sm2.lambda_factor = .5; sm2.use_volume_preserve = True
    dg = bpy.context.evaluated_depsgraph_get()
    newme = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
    o.modifiers.clear(); old = o.data; o.data = newme; bpy.data.meshes.remove(old)
    for poly in o.data.polygons: poly.use_smooth = True
    o.data.materials.append(material)
    return o

def simple(name, parts, material, smooth=True):
    """Primitives non fusionnées (yeux, reflets…)"""
    me = bpy.data.meshes.new(name); bm = bmesh.new()
    for p in parts:
        if p[0] == 'e':
            bmesh.ops.create_uvsphere(bm, u_segments=12 if LOW else 24, v_segments=8 if LOW else 14, radius=1.0, matrix=_matrix(p[1], p[2], p[3]))
        elif p[0] == 'cone':
            _, a, b, r1, r2, seg = p
            a, b = B(*a), B(*b); d = b - a; L = d.length
            q = d.normalized().to_track_quat('Z', 'Y').to_matrix().to_4x4()
            bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r1, radius2=r2, depth=L, matrix=Matrix.Translation((a + b) / 2) @ q)
    bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o)
    if smooth:
        for poly in o.data.polygons: poly.use_smooth = True
    o.data.materials.append(material)
    return o

def node(name, at, parent=None):
    e = bpy.data.objects.new(name, None); bpy.context.scene.collection.objects.link(e)
    e.location = B(*at) if parent is None else B(*at) - parent.matrix_world.translation
    if parent: e.parent = parent
    bpy.context.view_layer.update()
    return e

def attach(child, parent):
    bpy.context.view_layer.update()
    mw = child.matrix_world.copy()
    child.parent = parent
    child.matrix_world = mw

def export(path):
    if LOW: path = path.replace('.glb', '_npc.glb')
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_yup=True, export_apply=True,
                              export_materials='EXPORT', export_animations=False, export_cameras=False, export_lights=False)

def _catmull(pts, n):
    P = [Vector(p) for p in pts]; P = [P[0] * 2 - P[1]] + P + [P[-1] * 2 - P[-2]]
    out = []
    segs = len(P) - 3
    for i in range(n + 1):
        u = i / n * segs; k = min(int(u), segs - 1); t = u - k
        p0, p1, p2, p3 = P[k], P[k + 1], P[k + 2], P[k + 3]
        out.append(.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t ** 3))
    return out

def lock(name, pts, width, material, side=(1, 0, 0), flat=.5, rings=28, seg=12, profile=None):
    if LOW: rings, seg = 12, 6
    """Mèche de cheveux : ruban épais effilé qui suit une courbe (coordonnées jeu). Origine = racine."""
    C = _catmull(pts, rings - 1); root = C[0]
    sv = Vector(side)
    me = bpy.data.meshes.new(name); bm = bmesh.new(); R = []
    for i, c in enumerate(C):
        t = i / (len(C) - 1)
        T = (C[min(i + 1, len(C) - 1)] - C[max(i - 1, 0)]).normalized()
        S = (sv - T * sv.dot(T)).normalized(); N = T.cross(S)
        w = width * (profile(t) if profile else (math.sin(math.pi * (.18 + .82 * t)) ** .7) * (1 - t) ** .35 + .004)
        ring = []
        for j in range(seg):
            a = j / seg * 2 * math.pi
            p = c + S * math.cos(a) * w + N * math.sin(a) * w * flat
            ring.append(bm.verts.new(B(*(p - root))))
        R.append(ring)
    for i in range(len(R) - 1):
        for j in range(seg):
            bm.faces.new((R[i][j], R[i][(j + 1) % seg], R[i + 1][(j + 1) % seg], R[i + 1][j]))
    bm.faces.new(list(reversed(R[0])))
    tip = bm.verts.new(B(*(C[-1] + (C[-1] - C[-2]).normalized() * .01 - root)))
    for j in range(seg): bm.faces.new((R[-1][j], R[-1][(j + 1) % seg], tip))
    bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o)
    o.location = B(*root)
    for poly in me.polygons: poly.use_smooth = True
    me.materials.append(material)
    return o

def sp(c, R, yaw, pitch, inset=0.0):
    c = Vector(c); r = R - inset
    return tuple(c + Vector((math.sin(yaw) * math.cos(pitch) * r, math.sin(pitch) * r, math.cos(yaw) * math.cos(pitch) * r)))

FACE = {}
def face_mats():
    if FACE: return FACE
    FACE['eye'] = mat('eye', '#3a2463', .12); FACE['shine'] = mat('shine', '#ffffff', .2, emit='#ffffff', emit_s=.6)
    FACE['lash'] = mat('lash', '#3a2463', .5); FACE['mouth'] = mat('mouth', '#c0607e', .5); FACE['blush'] = mat('blush', '#ffb0c8', .6)
    return FACE

def face(parent, c, R, eye_yaw=.36, eye_pitch=-.02, ew=.1, eh=.13, lashes=True, mouth_pitch=-.34, mouth_w=.07, blush=True, eye_col=None, sx=(1.0, 1.0, 1.0)):
    """Visage mignon posé sur une sphère de centre c et rayon R (coordonnées jeu)."""
    F = face_mats(); E = mat('eye_' + eye_col, eye_col, .12) if eye_col else F['eye']
    for s in (1, -1):
        y = s * eye_yaw
        attach(simple('eye', [ell(sp(c, R, y, eye_pitch, .035), (ew, eh, .05), (-eye_pitch, y, 0))], E), parent)
        attach(simple('shine', [ell(sp(c, R, y - s * .06, eye_pitch + .1, -.012), (ew * .32, eh * .27, .012), (-eye_pitch, y, 0)),
                                ell(sp(c, R, y + s * .07, eye_pitch - .1, -.012), (ew * .15, ew * .15, .008), (0, y, 0))], F['shine']), parent)
        if lashes:
            a = Vector(sp(c, R, y + s * .2, eye_pitch + .14, -.005)); o = (a - Vector(c)).normalized()
            for k, (dy, L) in enumerate(((.0, .08), (.07, .07))):
                base = a + Vector((0, dy * R / .45, 0)) * .6
                attach(simple('lash', [('cone', tuple(base), tuple(base + (o + Vector((s * .6, .7 + k * .3, 0))).normalized() * L), .016, .003, 6)], F['lash']), parent)
        if blush:
            attach(simple('blush', [ell(sp(c, R, y + s * .28, eye_pitch - .26, -.008), (.075, .05, .02), (0, y + s * .28, 0))], F['blush']), parent)
    if mouth_pitch is not None:
        pts = []
        for i in range(9):
            u = -1 + 2 * i / 8
            pts.append(sp(c, R, u * mouth_w / R, mouth_pitch + .05 * u * u, .004))
        attach(simple('mouth', chain(pts, [.013] * 9, 3), F['mouth']), parent)

def lathe(name, prof, material, center=(0, 0, 0), segs=56, rmod=None):
    """Volume de révolution autour de l'axe vertical : prof = [(rayon, y), ...]"""
    cx, _, cz = center
    me = bpy.data.meshes.new(name); bm = bmesh.new(); rows = []
    for i, (r, y) in enumerate(prof):
        row = []
        for j in range(segs):
            a = j / segs * 2 * math.pi; rr = r * (rmod(a, i / (len(prof) - 1)) if rmod else 1)
            row.append(bm.verts.new(B(cx + math.sin(a) * rr, y, cz + math.cos(a) * rr)))
        rows.append(row)
    for i in range(len(rows) - 1):
        for j in range(segs):
            bm.faces.new((rows[i][j], rows[i][(j + 1) % segs], rows[i + 1][(j + 1) % segs], rows[i + 1][j]))
    bm.faces.new(rows[0]); bm.faces.new(list(reversed(rows[-1])))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o)
    for p in me.polygons: p.use_smooth = True
    me.materials.append(material); return o

def star(name, c, normal, ro, ri, th, material, up=(0, 1, 0)):
    n = Vector(normal).normalized(); u = (Vector(up) - n * Vector(up).dot(n)).normalized(); w = n.cross(u)
    me = bpy.data.meshes.new(name); bm = bmesh.new(); C = Vector(c)
    front, back = [], []
    for i in range(10):
        a = i / 10 * 2 * math.pi; r = ro if i % 2 == 0 else ri
        p = C + u * math.cos(a) * r + w * math.sin(a) * r
        front.append(bm.verts.new(B(*(p + n * th / 2)))); back.append(bm.verts.new(B(*(p - n * th / 2))))
    cf = bm.verts.new(B(*(C + n * th))); cb = bm.verts.new(B(*(C - n * th)))
    for i in range(10):
        j = (i + 1) % 10
        bm.faces.new((front[i], front[j], cf)); bm.faces.new((back[j], back[i], cb)); bm.faces.new((front[j], front[i], back[i], back[j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); me.materials.append(material); return o

def shell(name, src, keep, material, off=.006):
    """Copie une zone de la surface d'un objet (rayures, ventre…) légèrement décollée"""
    bpy.context.view_layer.update()
    me = src.data.copy(); bm = bmesh.new(); bm.from_mesh(me)
    mw = src.matrix_world
    kill = []
    for f in bm.faces:
        wc = mw @ f.calc_center_median(); g = (wc.x, wc.z, -wc.y)
        if not keep(g): kill.append(f)
    bmesh.ops.delete(bm, geom=kill, context='FACES')
    bm.normal_update()
    for v in bm.verts: v.co += v.normal * off
    bm.to_mesh(me); bm.free(); me.materials.clear(); me.materials.append(material)
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o)
    o.matrix_world = mw.copy(); return o

def join(name, objs):
    """Fusionne plusieurs objets (matériaux conservés) ; origine du premier"""
    bpy.context.view_layer.update()
    base = objs[0]; inv = base.matrix_world.inverted()
    me = bpy.data.meshes.new(name); bm = bmesh.new(); mats = []
    for o in objs:
        tmp = o.data.copy(); tmp.transform(inv @ o.matrix_world)
        off = len(mats)
        for m in o.data.materials: mats.append(m)
        n0 = len(bm.faces)
        bm.from_mesh(tmp); bm.faces.ensure_lookup_table()
        for f in bm.faces[n0:]: f.material_index += off
        bpy.data.meshes.remove(tmp)
    bm.to_mesh(me); bm.free()
    for m in mats: me.materials.append(m)
    nobj = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(nobj)
    nobj.matrix_world = base.matrix_world.copy()
    for o in objs: bpy.data.objects.remove(o)
    return nobj

def rbox(name, c, size, rad, material, segs=3):
    me = bpy.data.meshes.new(name); bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts: v.co = Vector((v.co.x * size[0], -v.co.z * size[2] if False else v.co.y * size[2], v.co.z * size[1]))
    bmesh.ops.bevel(bm, geom=list(bm.verts) + list(bm.edges), offset=rad, segments=segs, affect='EDGES', profile=.5)
    for v in bm.verts: v.co += B(*c)
    bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o)
    for p in me.polygons: p.use_smooth = True
    me.materials.append(material); return o

def fan(name, root, outline, th, material):
    """Membrane plate (aile) : éventail depuis root vers les points du contour (coordonnées jeu)"""
    R0 = Vector(root); P = [Vector(p) for p in outline]
    n = (P[0] - R0).cross(P[-1] - R0).normalized()
    me = bpy.data.meshes.new(name); bm = bmesh.new()
    rf = bm.verts.new(B(*(n * th / 2))); rb = bm.verts.new(B(*(-n * th / 2)))
    F = [bm.verts.new(B(*(p - R0 + n * th / 2))) for p in P]; K = [bm.verts.new(B(*(p - R0 - n * th / 2))) for p in P]
    for i in range(len(P) - 1):
        bm.faces.new((rf, F[i], F[i + 1])); bm.faces.new((rb, K[i + 1], K[i])); bm.faces.new((F[i + 1], F[i], K[i], K[i + 1]))
    bm.faces.new((rf, rb, K[0], F[0])); bm.faces.new((rf, F[-1], K[-1], rb))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); o.location = B(*root)
    me.materials.append(material); return o

def girl_head(headN, H, R, skin):
    H = Vector(H)
    head = blob('headMesh', [ell(tuple(H), (R, R * .95, R * .95)), ell(tuple(H + Vector((0, -.13, .05))), (R * .74, R * .64, R * .72)),
                             ell(tuple(H + Vector((R * .93, -.04, 0))), (.06, .09, .07)), ell(tuple(H + Vector((-R * .93, -.04, 0))), (.06, .09, .07))], skin, voxel=.022, smooth=8, decimate=1)
    attach(head, headN)

def hair_cap(headN, H, R, M):
    H = Vector(H)
    cap = blob('hairCapMesh', [ell(tuple(H + Vector((0, .07, -.09))), (R * 1.08, R * 1.04, R * 1.02))], M, voxel=.022, smooth=6, decimate=1)
    attach(cap, headN)

def hair_lock_around(prefix, parent, H, R, yaw, pitch, length, width, M, flare=.25, curl=.12, k=0):
    """Mèche qui part du crâne (yaw, pitch) et descend en s'écartant"""
    H = Vector(H); root = Vector(sp(H + Vector((0, .07, -.09)), R * 1.0, yaw, pitch))
    out = Vector((math.sin(yaw), 0, math.cos(yaw)))
    pts = [tuple(root), tuple(root + out * .1 + Vector((0, -.05, 0))), tuple(root + out * (.14 + flare * .4) + Vector((0, -length * .4, 0))),
           tuple(root + out * (.12 + flare * .7) + Vector((0, -length * .8, 0))), tuple(root + out * (.15 + flare * .8 + curl * .3) + Vector((0, -length * .97 + curl * .3, 0)))]
    side = (math.cos(yaw), 0, -math.sin(yaw))
    attach(lock('%s%d' % (prefix, k), pts, width, M, side=side, flat=.42), parent)

def bangs(headN, H, R, mats, n=4, low=.5, spread=.62, w=.15):
    H = Vector(H)
    for i in range(n):
        u = -1 + 2 * i / (n - 1) if n > 1 else 0
        y0 = u * .25; y1 = u * spread
        pts = [sp(H, R * 1.07, y0 + (y1 - y0) * t, 1.3 - (1.3 - low) * t) for t in (0, .33, .66, 1)]
        attach(lock('hairBang%d' % i, pts, w, mats[i % len(mats)], side=(1, 0, 0), flat=.35), headN)
