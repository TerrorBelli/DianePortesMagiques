"""Outils Blender pour objets 'durs' (coordonnées Blender : Z en haut, l'avant regarde -Y)."""
import bpy, bmesh, math, os
from mathutils import Vector, Matrix, Euler
from common import mat, reset, export
_MAT_CACHE = {}
def M(hexc, rough=.6, metal=0., emit=None, emit_s=1.):
    k = (hexc, rough, metal, emit, emit_s)
    if k not in _MAT_CACHE: _MAT_CACHE[k] = mat('m%d_%s' % (len(_MAT_CACHE), hexc.strip('#')), hexc, rough, metal, emit, emit_s)
    return _MAT_CACHE[k]
def _link(o, m, parent=None, smooth=True):
    bpy.context.scene.collection.objects.link(o)
    if m is not None:
        if isinstance(m, (list, tuple)):
            for mm in m: o.data.materials.append(mm)
        else: o.data.materials.append(m)
    if smooth and o.type == 'MESH':
        for p in o.data.polygons: p.use_smooth = True
    if parent: o.parent = parent
    return o
def _obj(name, bm):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); return bpy.data.objects.new(name, me)
def _xf(o, loc, rot, scale):
    o.location = Vector(loc); o.rotation_euler = Euler(rot); o.scale = Vector(scale if hasattr(scale, '__len__') else (scale, scale, scale))
def bevel(o, w, seg=2, angle=None):
    md = o.modifiers.new('bv', 'BEVEL'); md.width = w; md.segments = seg; md.limit_method = 'ANGLE'; md.angle_limit = math.radians(angle or 40)
    wn = o.modifiers.new('wn', 'WEIGHTED_NORMAL'); wn.keep_sharp = True
    try: o.data.use_auto_smooth = True
    except Exception: pass
    return o
def sub(o, lv=1):
    md = o.modifiers.new('sd', 'SUBSURF'); md.levels = lv; md.render_levels = lv; return o
def cube(name, loc, size, m, bev=0., rot=(0, 0, 0), parent=None, seg=2):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.)
    for v in bm.verts: v.co = Vector((v.co.x * size[0], v.co.y * size[1], v.co.z * size[2]))
    o = _obj(name, bm); _xf(o, loc, rot, 1); _link(o, m, parent, smooth=bev > 0)
    if bev: bevel(o, bev, seg)
    return o
def cyl(name, loc, r, h, m, n=16, r2=None, rot=(0, 0, 0), parent=None, bev=0., caps=True):
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=caps, cap_tris=False, segments=n, radius1=r, radius2=r if r2 is None else r2, depth=h)
    o = _obj(name, bm); _xf(o, loc, rot, 1); _link(o, m, parent)
    if bev: bevel(o, bev, 2, 50)
    return o
def sph(name, loc, r, m, sc=(1, 1, 1), n=16, parent=None, rot=(0, 0, 0)):
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=n, v_segments=max(6, n // 2), radius=r)
    for v in bm.verts: v.co = Vector((v.co.x * sc[0], v.co.y * sc[1], v.co.z * sc[2]))
    o = _obj(name, bm); _xf(o, loc, rot, 1); return _link(o, m, parent)
def tor(name, loc, R, r, m, rot=(0, 0, 0), n=32, nr=8, parent=None, arc=1.):
    bm = bmesh.new(); rings = []
    N = n if arc >= 1 else n + 1
    for i in range(N):
        a = i / n * 2 * math.pi * arc; c = Vector((math.cos(a) * R, math.sin(a) * R, 0)); out = Vector((math.cos(a), math.sin(a), 0))
        rings.append([bm.verts.new(c + out * math.cos(b / nr * 2 * math.pi) * r + Vector((0, 0, math.sin(b / nr * 2 * math.pi) * r))) for b in range(nr)])
    for i in range(N if arc >= 1 else N - 1):
        A, Bn = rings[i], rings[(i + 1) % N]
        for j in range(nr): bm.faces.new((A[j], A[(j + 1) % nr], Bn[(j + 1) % nr], Bn[j]))
    o = _obj(name, bm); _xf(o, loc, rot, 1); return _link(o, m, parent)
def lathe(name, prof, m, n=24, loc=(0, 0, 0), parent=None, rot=(0, 0, 0), cap=True):
    """prof : [(rayon, z)] de bas en haut"""
    bm = bmesh.new(); rings = []
    for (r, z) in prof:
        rings.append([bm.verts.new((math.cos(i / n * 2 * math.pi) * r, math.sin(i / n * 2 * math.pi) * r, z)) for i in range(n)])
    for k in range(len(rings) - 1):
        A, Bn = rings[k], rings[k + 1]
        for i in range(n): bm.faces.new((A[i], A[(i + 1) % n], Bn[(i + 1) % n], Bn[i]))
    if cap:
        if prof[0][0] > 1e-4: bm.faces.new(list(reversed(rings[0])))
        if prof[-1][0] > 1e-4: bm.faces.new(rings[-1])
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    o = _obj(name, bm); _xf(o, loc, rot, 1); return _link(o, m, parent)
def extrude(name, pts, depth, m, loc=(0, 0, 0), rot=(0, 0, 0), parent=None, bev=0., plane='XZ'):
    """profil 2D [(u, v)] dans le plan XZ (ou XY), épaisseur 'depth' centrée"""
    bm = bmesh.new()
    def P(u, v, w): return (u, w, v) if plane == 'XZ' else (u, v, w)
    f = [bm.verts.new(P(u, v, -depth / 2)) for (u, v) in pts]; b = [bm.verts.new(P(u, v, depth / 2)) for (u, v) in pts]
    bm.faces.new(f); bm.faces.new(list(reversed(b)))
    n = len(pts)
    for i in range(n): bm.faces.new((f[i], f[(i + 1) % n], b[(i + 1) % n], b[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    o = _obj(name, bm); _xf(o, loc, rot, 1); _link(o, m, parent, smooth=bev > 0)
    if bev: bevel(o, bev, 2)
    return o
def tube(name, pts, r, m, n=8, parent=None, r_end=None, caps=True, radii=None):
    """tube le long de points 3D, rayon effilé de r à r_end (ou liste radii)"""
    bm = bmesh.new(); rings = []; P = [Vector(p) for p in pts]; prev = None
    for i, p in enumerate(P):
        t = i / (len(P) - 1); d = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized()
        a = prev if prev is not None else (Vector((0, 0, 1)) if abs(d.z) < .9 else Vector((1, 0, 0))).cross(d).normalized()
        a = (a - d * a.dot(d)).normalized(); prev = a; b2 = d.cross(a)
        rr_ = radii[i] if radii else r + ((r if r_end is None else r_end) - r) * t
        rings.append([bm.verts.new(p + (a * math.cos(k / n * 2 * math.pi) + b2 * math.sin(k / n * 2 * math.pi)) * rr_) for k in range(n)])
    for k in range(len(rings) - 1):
        A, Bn = rings[k], rings[k + 1]
        for i in range(n): bm.faces.new((A[i], A[(i + 1) % n], Bn[(i + 1) % n], Bn[i]))
    if caps: bm.faces.new(list(reversed(rings[0]))); bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    o = _obj(name, bm); return _link(o, m, parent)
def empty(name, loc=(0, 0, 0), parent=None):
    o = bpy.data.objects.new(name, None); bpy.context.scene.collection.objects.link(o); o.location = Vector(loc)
    if parent: o.parent = parent
    return o
def arc_pts(cx, cz, rx, rz, a0, a1, n):
    return [(cx + math.cos(a0 + (a1 - a0) * i / n) * rx, cz + math.sin(a0 + (a1 - a0) * i / n) * rz) for i in range(n + 1)]
def done(name):
    os.makedirs('/home/claude/models/props', exist_ok=True)
    export('/home/claude/models/props/%s.glb' % name)
    tri = 0
    for o in bpy.data.objects:
        if o.type == 'MESH':
            dg = bpy.context.evaluated_depsgraph_get(); ev = o.evaluated_get(dg); me = ev.to_mesh(); me.calc_loop_triangles(); tri += len(me.loop_triangles); ev.to_mesh_clear()
    print('OK', name, tri)

def grp(name, loc, parent=None):
    o = empty(name, (0, 0, 0)); bpy.context.view_layer.update()
    if parent: o.parent = parent; o.matrix_parent_inverse = parent.matrix_world.inverted()
    o.location = Vector(loc) if not parent else parent.matrix_world.inverted() @ Vector(loc) if False else Vector(loc)
    bpy.context.view_layer.update(); return o
def put(o, parent):
    bpy.context.view_layer.update(); mw = o.matrix_world.copy(); o.parent = parent; o.matrix_parent_inverse = parent.matrix_world.inverted(); bpy.context.view_layer.update(); return o
def puts(objs, parent):
    for o in objs: put(o, parent)
def lerpv(a, b, t): return tuple(a[i] + (b[i] - a[i]) * t for i in range(3))
