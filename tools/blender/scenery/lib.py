"""Mesh builder for the scenery kit. Runs inside headless Blender (mathutils for BVH ray casts, bpy for text outlines).

Everything is authored in three.js axes: x right, y up, front = +z, meters, origin on the ground in the middle.
Every face has a painted colour (sRGB), a KIND that the scenery shader understands, a uv and two parameters. The writer
bakes ambient occlusion into the colours (as a hue shift to violet, never plain grey) and writes one quantised GLB
with one mesh per asset.
"""
import json, math, random, struct
from contextlib import contextmanager
import bmesh
import bpy
from mathutils import Matrix, Vector, noise
from mathutils.bvhtree import BVHTree

# kinds, keep in sync with race/scenery/material.ts
PAINT, TINT, ACCENT, WINDOW, LAMP, SHOP, LEAF, SIGN, FLAG, BLINK, CROWD, TINT2 = range(12)

INF = float('inf')
AO_TINT = (0.52, 0.48, 0.62)


def hexc(h):
    if isinstance(h, (tuple, list)): return tuple(h)
    h = h.lstrip('#')
    if len(h) == 3: h = ''.join(q * 2 for q in h)
    return tuple(int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))


def mix(a, b, t):
    a, b = hexc(a), hexc(b)
    return tuple(a[i] + (b[i] - a[i]) * t for i in range(3))


def shade(c, k):
    c = hexc(c)
    return tuple(max(0, min(1, v * k)) for v in c)


class Mat:
    """Colour + kind + shader params for a face."""
    __slots__ = ('c', 'k', 'r', 'p', 'q')

    def __init__(s, c, k=PAINT, r=0.0, p=0, q=0): s.c, s.k, s.r, s.p, s.q = hexc(c), k, r, p, q


def M(c, k=PAINT, r=0.0, p=0, q=0): return c if isinstance(c, Mat) else Mat(c, k, r, p, q)


class Face:
    __slots__ = ('v', 'm', 'uv', 'n', 'cols')

    def __init__(s, v, m, uv, n, cols): s.v, s.m, s.uv, s.n, s.cols = v, m, uv, n, cols


class B:
    def __init__(s, name, seed=1):
        s.name, s.faces, s.rng, s.mx, s.meta = name, [], random.Random(seed), Matrix.Identity(4), {}

    # ---- transforms ---------------------------------------------------------------------------------------------
    @contextmanager
    def at(s, x=0, y=0, z=0, ry=0, rx=0, rz=0, sc=1):
        old = s.mx
        S = Matrix.Diagonal((sc, sc, sc, 1)) if not isinstance(sc, tuple) else Matrix.Diagonal((*sc, 1))
        s.mx = old @ Matrix.Translation((x, y, z)) @ Matrix.Rotation(math.radians(ry), 4, 'Y') @ Matrix.Rotation(math.radians(rx), 4, 'X') @ Matrix.Rotation(math.radians(rz), 4, 'Z') @ S
        yield s
        s.mx = old

    def tp(s, p): return s.mx @ Vector(p)

    # ---- raw faces ----------------------------------------------------------------------------------------------
    def poly(s, pts, m, uv=None, n=None, cols=None):
        m = M(m)
        v = [s.tp(p) for p in pts]
        if n is not None:
            r = s.mx.to_3x3()
            n = [(r @ Vector(q)).normalized() for q in n]
        s.faces.append(Face(v, m, uv, n, cols))

    def quad(s, a, b, c, d, m, uv=((0, 0), (1, 0), (1, 1), (0, 1)), n=None, cols=None): s.poly((a, b, c, d), m, uv, n, cols)
    def tri(s, a, b, c, m, uv=None, n=None): s.poly((a, b, c), m, uv, n)

    # ---- solids -------------------------------------------------------------------------------------------------
    def box(s, x0, y0, z0, x1, y1, z1, m, skip='', ch=0, top=None):
        """Box from min to max corner. skip: faces to leave out of 'lrbtfk' (left right bottom top front back). ch: chamfer."""
        if x1 < x0: x0, x1 = x1, x0
        if y1 < y0: y0, y1 = y1, y0
        if z1 < z0: z0, z1 = z1, z0
        top = m if top is None else top
        if ch:
            ch = min(ch, (x1 - x0) * .45, (y1 - y0) * .45, (z1 - z0) * .45)
            return s._chamfer(x0, y0, z0, x1, y1, z1, m, ch, skip, top)
        P = lambda a, b, c: ((x0, x1)[a], (y0, y1)[b], (z0, z1)[c])
        if 'f' not in skip: s.quad(P(0, 0, 1), P(1, 0, 1), P(1, 1, 1), P(0, 1, 1), m)
        if 'k' not in skip: s.quad(P(1, 0, 0), P(0, 0, 0), P(0, 1, 0), P(1, 1, 0), m)
        if 'r' not in skip: s.quad(P(1, 0, 1), P(1, 0, 0), P(1, 1, 0), P(1, 1, 1), m)
        if 'l' not in skip: s.quad(P(0, 0, 0), P(0, 0, 1), P(0, 1, 1), P(0, 1, 0), m)
        if 't' not in skip: s.quad(P(0, 1, 1), P(1, 1, 1), P(1, 1, 0), P(0, 1, 0), top)
        if 'b' not in skip: s.quad(P(0, 0, 0), P(1, 0, 0), P(1, 0, 1), P(0, 0, 1), m)

    def _chamfer(s, x0, y0, z0, x1, y1, z1, m, c, skip, top):
        X, Y, Z = (x0, x1), (y0, y1), (z0, z1)
        cx, cy, cz = (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2
        def v(i, j, k, ax):  # corner ijk, on the face perpendicular to ax
            p = [X[i], Y[j], Z[k]]
            d = [c if i == 0 else -c, c if j == 0 else -c, c if k == 0 else -c]
            for a in range(3):
                if a != ax: p[a] += d[a]
            return tuple(p)
        def add(pts, mm):
            a, b, d = Vector(pts[0]), Vector(pts[1]), Vector(pts[2])
            n = (b - a).cross(d - a)
            o = sum((Vector(q) for q in pts), Vector()) / len(pts) - Vector((cx, cy, cz))
            s.poly(pts if n.dot(o) > 0 else pts[::-1], mm)
        nb = 'b' in skip
        for ax in range(3):
            for sd in (0, 1):
                key = ('lr', 'bt', 'kf')[ax][sd]
                if key in skip: continue
                o = [a for a in range(3) if a != ax]
                pts = []
                for u, w in ((0, 0), (1, 0), (1, 1), (0, 1)):
                    ijk = [0, 0, 0]; ijk[ax] = sd; ijk[o[0]] = u; ijk[o[1]] = w
                    pts.append(v(*ijk, ax))
                add(pts, top if key == 't' else m)
        for ax in range(3):  # edges along ax
            o = [a for a in range(3) if a != ax]
            for u in (0, 1):
                for w in (0, 1):
                    a = [0, 0, 0]; a[o[0]] = u; a[o[1]] = w
                    if nb and a[1] == 0 and ax != 1: continue
                    e = list(a); e[ax] = 1
                    add([v(*a, o[0]), v(*e, o[0]), v(*e, o[1]), v(*a, o[1])], m)
        for i in (0, 1):
            for j in (0, 1):
                for k in (0, 1):
                    if nb and j == 0: continue
                    add([v(i, j, k, 0), v(i, j, k, 1), v(i, j, k, 2)], m)

    def cyl(s, x, z, y0, y1, r0, r1=None, n=10, m='#888888', top=True, bot=False, smooth=True, topm=None, rot=0):
        r1 = r0 if r1 is None else r1
        P = []
        for i in range(n + 1):
            a = 2 * math.pi * i / n + rot
            P.append((math.sin(a), math.cos(a)))
        sl = (r0 - r1) / max(1e-6, y1 - y0)
        for i in range(n):
            (ax, az), (bx, bz) = P[i], P[i + 1]
            nr = [(ax, sl, az), (bx, sl, bz), (bx, sl, bz), (ax, sl, az)] if smooth else None
            u0, u1 = i / n, (i + 1) / n
            if r1 > 1e-4:
                s.quad((x + ax * r0, y0, z + az * r0), (x + bx * r0, y0, z + bz * r0), (x + bx * r1, y1, z + bz * r1), (x + ax * r1, y1, z + az * r1), m, ((u0, 0), (u1, 0), (u1, 1), (u0, 1)), nr)
            else:
                s.poly([(x + ax * r0, y0, z + az * r0), (x + bx * r0, y0, z + bz * r0), (x, y1, z)], m, None, [nr[0], nr[1], ((ax + bx) / 2, sl, (az + bz) / 2)] if nr else None)
        if top and r1 > 1e-4: s.poly([(x + P[i][0] * r1, y1, z + P[i][1] * r1) for i in range(n)], topm or m)
        if bot: s.poly([(x + P[i][0] * r0, y0, z + P[i][1] * r0) for i in reversed(range(n))], m)

    def tube(s, pts, r, m, n=6, caps=False, smooth=True):
        """Pipe through points; r may be a list."""
        pts = [Vector(p) for p in pts]
        rs = r if isinstance(r, (list, tuple)) else [r] * len(pts)
        rings, up = [], None
        for i, p in enumerate(pts):
            d = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
            if up is None:
                up = Vector((0, 1, 0)) if abs(d.y) < .9 else Vector((1, 0, 0))
            u = (up - d * up.dot(d)).normalized(); up = u
            w = d.cross(u)
            rings.append([(p + (u * math.cos(a) + w * math.sin(a)) * rs[i], u * math.cos(a) + w * math.sin(a)) for a in (2 * math.pi * (k + .5) / n for k in range(n))])
        for A, Bb in zip(rings, rings[1:]):
            for k in range(n):
                j = (k + 1) % n
                s.quad(A[k][0], A[j][0], Bb[j][0], Bb[k][0], m, n=[A[k][1], A[j][1], Bb[j][1], Bb[k][1]] if smooth else None)
        if caps:
            s.poly([q[0] for q in rings[-1]], m)
            s.poly([q[0] for q in reversed(rings[0])], m)

    def beam(s, a, b, w, h, m, skip=''):
        """Rectangular bar from a to b (w sideways, h upwards)."""
        a, b = Vector(a), Vector(b)
        d = (b - a).normalized()
        up = Vector((0, 1, 0)) if abs(d.y) < .95 else Vector((0, 0, 1))
        r = d.cross(up).normalized() * (w / 2); u = r.cross(d).normalized() * (h / 2)
        A = [a - r - u, a + r - u, a + r + u, a - r + u]; C = [b - r - u, b + r - u, b + r + u, b - r + u]
        for i in range(4):
            j = (i + 1) % 4
            s.quad(A[j], A[i], C[i], C[j], m)
        if 'e' not in skip:
            s.quad(*C[::-1], m); s.quad(*A, m)

    def lathe(s, prof, n, m, x=0, z=0, smooth=True, arc=1.0, rot=0):
        """Revolve [(r, y[, mat])] around y; profile from bottom to top."""
        for q0, q1 in zip(prof, prof[1:]):
            r0, y0 = q0[0], q0[1]; r1, y1 = q1[0], q1[1]
            mm = q1[2] if len(q1) > 2 else m
            if abs(y1 - y0) < 1e-6 and abs(r1 - r0) < 1e-6: continue
            ln = math.hypot(r1 - r0, y1 - y0); ny, nr = (r0 - r1) / ln, (y1 - y0) / ln
            for i in range(n):
                a, b = 2 * math.pi * arc * i / n + rot, 2 * math.pi * arc * (i + 1) / n + rot
                A, C = (math.sin(a), math.cos(a)), (math.sin(b), math.cos(b))
                pts, ns = [], []
                for (dx, dz), r, y in ((A, r0, y0), (C, r0, y0), (C, r1, y1), (A, r1, y1)):
                    q = (x + dx * r, y, z + dz * r)
                    if pts and (Vector(q) - Vector(pts[-1])).length < 1e-5: continue
                    pts.append(q); ns.append((dx * nr, ny, dz * nr))
                if len(pts) > 2 and (Vector(pts[0]) - Vector(pts[-1])).length < 1e-5: pts.pop(); ns.pop()
                if len(pts) > 2: s.poly(pts, mm, None, ns if smooth else None)

    def prism(s, pts, y0, y1, m, top=None, bot=False, smooth=False):
        """Extrude a horizontal outline [(x, z)] (counter-clockwise seen from above with z down = clockwise in math) upwards."""
        area = sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(pts, pts[1:] + pts[:1]))
        if area > 0: pts = pts[::-1]
        for a, b in zip(pts, pts[1:] + pts[:1]):
            s.quad((a[0], y0, a[1]), (b[0], y0, b[1]), (b[0], y1, b[1]), (a[0], y1, a[1]), m)
        s.poly([(p[0], y1, p[1]) for p in pts], top or m)
        if bot: s.poly([(p[0], y0, p[1]) for p in reversed(pts)], m)

    def extrude(s, pts, z0, z1, m, caps=True, side=None):
        """Extrude an outline in the xy plane along z."""
        area = sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(pts, pts[1:] + pts[:1]))
        if area < 0: pts = pts[::-1]
        for a, b in zip(pts, pts[1:] + pts[:1]):
            s.quad((b[0], b[1], z1), (a[0], a[1], z1), (a[0], a[1], z0), (b[0], b[1], z0), side or m)
        if caps:
            s.poly([(p[0], p[1], z1) for p in pts], m)
            s.poly([(p[0], p[1], z0) for p in reversed(pts)], m)

    def strip(s, path, prof, m, closed=False):
        """Sweep a profile [(out, up)] along a horizontal path [(x, y, z)]; out = to the right of travel."""
        pts = [Vector(p) for p in path]
        rows = []
        for i, p in enumerate(pts):
            a = pts[i - 1] if (i > 0 or closed) else p
            b = pts[(i + 1) % len(pts)] if (i < len(pts) - 1 or closed) else p
            d1 = (p - a); d2 = (b - p); d1.y = d2.y = 0
            if d1.length < 1e-6: d1 = d2
            if d2.length < 1e-6: d2 = d1
            d1.normalize(); d2.normalize()
            r1 = Vector((-d1.z, 0, d1.x)); r2 = Vector((-d2.z, 0, d2.x))
            r = (r1 + r2); r = r / max(.3, r.length_squared) * 2 if r.length > 1e-6 else r1
            rows.append([p + r * o + Vector((0, u, 0)) for o, u in prof])
        rng = range(len(rows)) if closed else range(len(rows) - 1)
        for i in rng:
            A, C = rows[i], rows[(i + 1) % len(rows)]
            for k in range(len(prof) - 1): s.quad(A[k], C[k], C[k + 1], A[k + 1], m)

    def blob(s, x, y, z, rx, ry, rz, m, sub=2, amp=.12, freq=1.2, flat=False, seed=0, cut=None, cols=None, nc=None):
        """Noise-displaced icosphere. nc: centre for spherical normals (foliage)."""
        V, F = ico(sub)
        off = Vector((seed * 7.3, seed * 3.1, seed * 5.7))
        P = []
        for v in V:
            k = 1 + amp * noise.noise(v * freq + off) * 2
            q = Vector((v.x * rx * k, v.y * ry * k, v.z * rz * k))
            if cut is not None and q.y < cut: q.y = cut + (q.y - cut) * .15
            P.append(Vector((x, y, z)) + q)
        for f in F:
            pts = [P[i] for i in f]
            n = None
            if not flat:
                c = Vector(nc) if nc else Vector((x, y, z))
                n = [((p - c).normalized() if nc else Vector((V[i].x / rx, V[i].y / ry, V[i].z / rz)).normalized()) for p, i in zip(pts, f)]
            s.poly(pts, cols(sum(pts, Vector()) / 3) if cols else m, None, n)

    def text(s, txt, x, y, z, size, m, depth=.06, font=None, align='CENTER', back=True, res=2, sx=1):
        """Extruded text facing +z, baseline centre at (x, y, z)."""
        cu = bpy.data.curves.new('t', 'FONT')
        cu.body, cu.size, cu.align_x, cu.resolution_u = txt, size, align, res
        if font: cu.font = bpy.data.fonts.load(font, check_existing=True)
        ob = bpy.data.objects.new('t', cu)
        bpy.context.collection.objects.link(ob)
        me = ob.to_mesh()
        edges = {}
        vs = [v.co.copy() for v in me.vertices]
        for p in me.polygons:
            idx = list(p.vertices)
            q = [(x + vs[i].x * sx, y + vs[i].y, z + depth) for i in idx]
            a, b, c = Vector(q[0]), Vector(q[1]), Vector(q[2])
            if (b - a).cross(c - a).z < 0: q.reverse(); idx.reverse()
            s.poly(q, m)
            for i, j in zip(idx, idx[1:] + idx[:1]): edges[(i, j)] = edges.get((i, j), 0) + 1
        if depth > 0:
            for (i, j) in edges:
                if (j, i) not in edges:
                    a, b = vs[i], vs[j]
                    s.quad((x + b.x * sx, y + b.y, z + depth), (x + a.x * sx, y + a.y, z + depth), (x + a.x * sx, y + a.y, z), (x + b.x * sx, y + b.y, z), M(shade(M(m).c, .7), M(m).k, M(m).r, M(m).p))
        bpy.data.objects.remove(ob); bpy.data.curves.remove(cu)

    def merge(s, o):
        for f in o.faces:
            r = s.mx.to_3x3()
            s.faces.append(Face([s.mx @ v for v in f.v], f.m, f.uv, [(r @ n).normalized() for n in f.n] if f.n else None, f.cols))


_ico = {}
def ico(sub):
    if sub in _ico: return _ico[sub]
    t = (1 + 5 ** .5) / 2
    V = [Vector(v).normalized() for v in ((-1, t, 0), (1, t, 0), (-1, -t, 0), (1, -t, 0), (0, -1, t), (0, 1, t), (0, -1, -t), (0, 1, -t), (t, 0, -1), (t, 0, 1), (-t, 0, -1), (-t, 0, 1))]
    F = [(0, 11, 5), (0, 5, 1), (0, 1, 7), (0, 7, 10), (0, 10, 11), (1, 5, 9), (5, 11, 4), (11, 10, 2), (10, 7, 6), (7, 1, 8), (3, 9, 4), (3, 4, 2), (3, 2, 6), (3, 6, 8), (3, 8, 9), (4, 9, 5), (2, 4, 11), (6, 2, 10), (8, 6, 7), (9, 8, 1)]
    for _ in range(sub):
        cache, G = {}, []
        def mid(a, b):
            k = (min(a, b), max(a, b))
            if k not in cache: V.append(((V[a] + V[b]) / 2).normalized()); cache[k] = len(V) - 1
            return cache[k]
        for a, b, c in F:
            x, y, z = mid(a, b), mid(b, c), mid(c, a)
            G += [(a, x, z), (b, y, x), (c, z, y), (x, y, z)]
        F = G
    _ico[sub] = (V, F)
    return V, F


class Wall:
    """Vertical wall plane: origin = lower left corner seen from outside, u = to the right, d = outwards."""
    def __init__(s, b, o, u, w): s.b, s.o, s.u, s.w = b, Vector(o), Vector(u).normalized(), w; s.n = s.u.cross(Vector((0, 1, 0)))
    def rnd(s, u, v=0):
        """Random number that only depends on the place on the wall, so the far version matches the near one."""
        c = s.o + s.u * u
        return math.sin(c.x * 12.9898 + c.z * 78.233 + (c.y + v) * 37.719) * 43758.5453 % 1
    def p(s, u, v, d=0): return s.o + s.u * u + Vector((0, v, 0)) + s.n * d
    def quad(s, u0, v0, u1, v1, m, d=0, uv=((0, 0), (1, 0), (1, 1), (0, 1))): s.b.quad(s.p(u0, v0, d), s.p(u1, v0, d), s.p(u1, v1, d), s.p(u0, v1, d), m, uv)

    def box(s, u0, v0, u1, v1, d0, d1, m, skip='k', top=None):
        """Box on the wall from depth d0 to d1. skip letters as in B.box (k = against the wall)."""
        p, q = s.p, s.b.quad
        if 'f' not in skip: q(p(u0, v0, d1), p(u1, v0, d1), p(u1, v1, d1), p(u0, v1, d1), m)
        if 'k' not in skip: q(p(u1, v0, d0), p(u0, v0, d0), p(u0, v1, d0), p(u1, v1, d0), m)
        if 'r' not in skip: q(p(u1, v0, d1), p(u1, v0, d0), p(u1, v1, d0), p(u1, v1, d1), m)
        if 'l' not in skip: q(p(u0, v0, d0), p(u0, v0, d1), p(u0, v1, d1), p(u0, v1, d0), m)
        if 't' not in skip: q(p(u0, v1, d1), p(u1, v1, d1), p(u1, v1, d0), p(u0, v1, d0), top or m)
        if 'b' not in skip: q(p(u0, v0, d0), p(u1, v0, d0), p(u1, v0, d1), p(u0, v0, d1), m)

    def ring(s, u0, v0, u1, v1, a0, b0, a1, b1, m, d=0):
        p, q = s.p, s.b.quad
        q(p(u0, v0, d), p(u1, v0, d), p(a1, b0, d), p(a0, b0, d), m)
        q(p(u1, v0, d), p(u1, v1, d), p(a1, b1, d), p(a1, b0, d), m)
        q(p(u1, v1, d), p(u0, v1, d), p(a0, b1, d), p(a1, b1, d), m)
        q(p(u0, v1, d), p(u0, v0, d), p(a0, b0, d), p(a0, b1, d), m)

    def reveal(s, a0, b0, a1, b1, dep, m, d=0, sill=None):
        p, q = s.p, s.b.quad
        e = d - dep
        q(p(a0, b0, d), p(a1, b0, d), p(a1, b0, e), p(a0, b0, e), sill or m)
        q(p(a1, b0, d), p(a1, b1, d), p(a1, b1, e), p(a1, b0, e), m)
        q(p(a1, b1, d), p(a0, b1, d), p(a0, b1, e), p(a1, b1, e), m)
        q(p(a0, b1, d), p(a0, b0, d), p(a0, b0, e), p(a0, b1, e), m)

    def window(s, u0, v0, u1, v1, a0, b0, a1, b1, wall, glass=None, dep=.22, frame=0, pat=0, rand=None, kind=WINDOW, lod=0, d=0, rv=None, sill=None, uv=((0, 0), (1, 0), (1, 1), (0, 1))):
        """Bay (u0..v1) with a recessed window (a0..b1). glass = frame colour painted by the shader, pat = frame pattern."""
        if rand is None: rand = s.rnd((a0 + a1) / 2, b0)
        s.ring(u0, v0, u1, v1, a0, b0, a1, b1, wall, d)
        g = Mat(glass or '#f2efe6', kind, rand, pat)
        if lod: s.quad(a0, b0, a1, b1, g, d, uv)
        else:
            s.reveal(a0, b0, a1, b1, dep, rv or wall, d, sill)
            s.quad(a0, b0, a1, b1, g, d - dep, uv)


def far_floor(W, y, h, n, ww, v0, v1, wall, frame, pat):
    """One storey for the distance: wall bands, piers and flat windows that match Wall.window bay by bay."""
    bw = W.w / n
    W.quad(0, y, W.w, y + v0, wall); W.quad(0, y + v1, W.w, y + h, wall)
    x = 0
    for i in range(n):
        a0, a1 = i * bw + (bw - ww) / 2, i * bw + (bw + ww) / 2
        W.quad(x, y + v0, a0, y + v1, wall); W.quad(a0, y + v0, a1, y + v1, Mat(frame, WINDOW, W.rnd((a0 + a1) / 2, y + v0), pat)); x = a1
    W.quad(x, y + v0, W.w, y + v1, wall)


def walls(b, w, d, y=0, x=0, z=0):
    """The four walls of a w x d block: front, right, back, left."""
    return [Wall(b, (x - w / 2, y, z + d / 2), (1, 0, 0), w), Wall(b, (x + w / 2, y, z + d / 2), (0, 0, -1), d),
            Wall(b, (x + w / 2, y, z - d / 2), (-1, 0, 0), w), Wall(b, (x - w / 2, y, z - d / 2), (0, 0, 1), d)]


# ---- foliage and rock --------------------------------------------------------------------------------------------------
V3 = Vector


def leafm(c, sway=0): return Mat(c, LEAF, 0, sway, 1)


def two(b, pts, m, n):
    b.poly(pts, m, None, n); b.poly(pts[::-1], m, None, n[::-1])


def clump(b, c, r, tree, cols, leaves=34, sub=1, ls=.34, squash=.86, sway=90, seed=0):
    """Foliage cloud: a displaced ball covered with leaf tufts that break up the outline. Normals follow the whole crown."""
    rng = b.rng
    c = V3(c); tree = V3(tree)
    lo, hi = tree.y - r * 1.6, tree.y + r * 1.9
    def col(p, k=0):
        t = max(0, min(1, (p.y - lo) / (hi - lo) + rng.uniform(-.02, .02) + k))
        return mix(cols[0], cols[1], min(1, t * 2)) if t < .5 else mix(cols[1], cols[2], t * 2 - 1)
    def nor(p): return ((p - c).normalized() * .55 + (p - tree).normalized() * .6 + V3((0, .12, 0))).normalized()
    Vs, F = ico(sub)
    off = V3((seed * 3.1 + c.x, c.y, c.z + seed))
    P = [c + V3((v.x, v.y * squash, v.z)) * r * (.90 + .26 * noise.noise(v * 1.7 + off) + (.20 * abs(noise.noise(v * 4.2 + off)) if sub > 1 else 0)) for v in Vs]
    for f in F:
        pts = [P[i] for i in f]
        b.poly(pts, leafm(col(sum(pts, V3()) / 3), sway), None, [nor(p) for p in pts])
    for i in range(leaves):
        y = 1 - 2 * (i + .5) / leaves; a = i * 2.39996 + seed; q = math.sqrt(1 - y * y)
        d = V3((math.cos(a) * q, y * squash, math.sin(a) * q)); p = c + d * r * (.93 + .26 * noise.noise(d.normalized() * 1.7 + off) + rng.uniform(-.03, .03))
        t = d.cross(V3((rng.uniform(-1, 1), rng.uniform(-1, 1), rng.uniform(-1, 1)))).normalized(); w = d.cross(t).normalized()
        s = r * ls * rng.uniform(.75, 1.25)
        lift = d.normalized() * s * rng.uniform(0, .28)
        A, Bp, C, D = p - t * s * .55, p - w * s * .52, p + t * s * 1.05 + lift, p + w * s * .52
        two(b, [A, Bp, C, D], leafm(col(C, .06), sway), [nor(p)] * 4)


# real chiselled blocks, clipped by planes, bevelled, painted in strata
def chisel(b, size, seed, bands, planes=13, bevel=.07, sink=.12, m=TINT, y0=0, flat_top=False, x=0, z=0):
    rng = random.Random(seed)
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=2)
    for i in range(planes):
        n = V3((rng.gauss(0, 1), rng.gauss(0, .75) + .2, rng.gauss(0, 1))).normalized()
        if flat_top and n.y > .5: n.y *= .2; n.normalize()
        d = rng.uniform(.68, .95)
        g = bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=n * d, plane_no=n, clear_outer=True)
        ed = [e for e in g['geom_cut'] if isinstance(e, bmesh.types.BMEdge)]
        if len(ed) > 2: bmesh.ops.contextual_create(bm, geom=ed)
    if bevel: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, segments=1, affect='EDGES', clamp_overlap=True)
    if len(bands) > 1:
        for k in range(1, len(bands) * 2):
            y = -1 + 2 * k / (len(bands) * 2) + rng.uniform(-.05, .05)
            bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, y, 0), plane_no=V3((rng.uniform(-.06, .06), 1, rng.uniform(-.06, .06))))
    bm.normal_update()
    sx, sy, sz = size
    for f in bm.faces:
        c = f.calc_center_median()
        k = int((c.y + 1) / 2 * len(bands) * 1.999) % len(bands)
        col = mix(bands[k], '#ffffff', .22 if f.normal.y > .75 else 0)
        pts = [V3((x + v.co.x * sx, y0 + (v.co.y + 1 - sink * 2) * sy, z + v.co.z * sz)) for v in f.verts]
        n = V3()
        for i in range(len(pts)): n += (pts[i] - pts[0]).cross(pts[(i + 1) % len(pts)] - pts[0])
        fn = V3((f.normal.x / sx, f.normal.y / sy, f.normal.z / sz))
        if n.dot(fn) < 0: pts.reverse()
        if max(p.y for p in pts) < -.05: continue
        b.poly(pts, Mat(col, m))
    bm.free()


# ---- ambient occlusion + writer ---------------------------------------------------------------------------------------
def _dirs(n):
    out = []
    for i in range(n):
        r = math.sqrt((i + .5) / n); a = i * 2.39996323
        out.append((r * math.cos(a), r * math.sin(a), math.sqrt(max(0, 1 - r * r))))
    return out
DIRS = _dirs(28)


def bake(b, dist=2.5, strength=1.0, ground=True, shift=0.12, grad=None):
    """Returns triangles [(pos, normal, colour, uv, mat)] with occlusion in the colour. grad: (y0, y1, dark) painted gradient."""
    vs, tris = [], []
    for f in b.faces:
        i = len(vs); vs += f.v
        for k in range(1, len(f.v) - 1): tris.append((i, i + k, i + k + 1))
    if ground:
        i = len(vs); g = 500
        vs += [Vector(p) for p in ((-g, 0, -g), (-g, 0, g), (g, 0, g), (g, 0, -g))]
        tris += [(i, i + 1, i + 2), (i, i + 2, i + 3)]
    tree = BVHTree.FromPolygons(vs, tris) if tris else None
    cache, out = {}, []
    for f in b.faces:
        v = f.v
        n = Vector()
        for i in range(len(v)): n += (v[i] - v[0]).cross(v[(i + 1) % len(v)] - v[0])
        if n.length < 1e-10: continue
        n.normalize()
        c = sum(v, Vector()) / len(v)
        t = Vector((0, 1, 0)) if abs(n.y) < .9 else Vector((1, 0, 0))
        t = (t - n * t.dot(n)).normalized(); w = n.cross(t)
        cols = []
        for i, p in enumerate(v):
            col = f.cols[i] if f.cols else f.m.c
            if f.m.k in (WINDOW, LAMP, SHOP, SIGN, BLINK) or strength == 0: cols.append(col); continue
            key = (round(p.x, 2), round(p.y, 2), round(p.z, 2), round(n.x, 1), round(n.y, 1), round(n.z, 1), round(c.x - p.x > 0), round(c.y - p.y > 0), round(c.z - p.z > 0))
            ao = cache.get(key)
            if ao is None:
                dc = c - p
                o = p + dc.normalized() * min(shift, dc.length * .4) + n * .015 if dc.length > 1e-6 else p
                hit = 0
                for dx, dy, dz in DIRS:
                    h = tree.ray_cast(o, t * dx + w * dy + n * dz, dist)
                    if h[0] is not None: hit += 1 - (h[3] / dist) ** 1.5
                ao = cache[key] = 1 - hit / len(DIRS)
            k = (1 - ao) * strength
            k = min(1, k * 1.15)
            q = [col[j] * (1 + (AO_TINT[j] - 1) * k) for j in range(3)]
            if grad:
                g = max(0, min(1, (p.y - grad[0]) / (grad[1] - grad[0])))
                q = [q[j] * (grad[2] + (1 - grad[2]) * g) for j in range(3)]
            cols.append(q)
        ns = f.n or [n] * len(v)
        uv = f.uv or [(0, 0)] * len(v)
        if len(v) == 4:
            # split along the diagonal that keeps the occlusion gradient smooth
            l = [sum(q) for q in cols]
            order = ((0, 1, 2), (0, 2, 3)) if abs(l[0] - l[2]) <= abs(l[1] - l[3]) else ((1, 2, 3), (1, 3, 0))
        elif len(v) == 3: order = ((0, 1, 2),)
        else: order = earclip(v, n)
        for tr in order:
            a, bb, cc = (v[i] for i in tr)
            if (bb - a).cross(cc - a).length < 1e-9: continue
            out.append([(v[i], ns[i], cols[i], uv[i], f.m) for i in tr])
    return out


def earclip(v, n):
    idx, out = list(range(len(v))), []
    guard = 0
    while len(idx) > 3 and guard < 999:
        guard += 1
        for k in range(len(idx)):
            i, j, l = idx[k - 1], idx[k], idx[(k + 1) % len(idx)]
            a, b, c = v[i], v[j], v[l]
            if (b - a).cross(c - b).dot(n) <= 1e-9: continue
            if any((b - a).cross(v[q] - a).dot(n) >= 0 and (c - b).cross(v[q] - b).dot(n) >= 0 and (a - c).cross(v[q] - c).dot(n) >= 0 for q in idx if q not in (i, j, l)): continue
            out.append((i, j, l)); idx.pop(k); break
        else: idx.pop(0)
    out.append(tuple(idx[:3]))
    return out


class Kit:
    def __init__(s, path): s.path, s.items = path, []

    def add(s, b, slim=0, **bk):
        """slim: also write a version for the distance without triangles smaller than this (square metres)."""
        tris = bake(b, **bk)
        s.items.append((b, tris))
        if slim:
            f = B(b.name + '_far'); f.meta = b.meta
            s.items.append((f, [t for t in tris if (t[1][0] - t[0][0]).cross(t[2][0] - t[0][0]).length / 2 > slim]))
        print(f'  {b.name:28s} {len(tris):6d} tris')

    def write(s):
        buf, views, acc, meshes, nodes = bytearray(), [], [], [], []
        def view(data, target, stride=None):
            while len(buf) % 4: buf.append(0)
            v = {'buffer': 0, 'byteOffset': len(buf), 'byteLength': len(data), 'target': target}
            if stride: v['byteStride'] = stride
            buf.extend(data); views.append(v); return len(views) - 1
        total = 0
        for b, tris in s.items:
            if not tris: continue
            lo = [min(c[0][i] for t in tris for c in t) for i in range(3)]; hi = [max(c[0][i] for t in tris for c in t) for i in range(3)]
            mid = [(a + c) / 2 for a, c in zip(lo, hi)]; ext = max(1e-3, max((c - a) / 2 for a, c in zip(lo, hi)))
            verts, index, pos, nor, col, uv, fx = {}, [], bytearray(), bytearray(), bytearray(), bytearray(), bytearray()
            for t in tris:
                for p, n, c, q, m in t:
                    P = tuple(round((p[i] - mid[i]) / ext * 32767) for i in range(3))
                    N = tuple(max(-127, min(127, round(n[i] * 127))) for i in range(3))
                    C = tuple(max(0, min(255, round(v * 255))) for v in c)
                    U = tuple(max(0, min(65535, round(v * 65535))) for v in q)
                    X = (m.k, max(0, min(255, int(m.r * 255.99))), int(m.p), int(m.q))
                    key = (P, N, C, U, X)
                    i = verts.get(key)
                    if i is None:
                        i = verts[key] = len(verts)
                        pos += struct.pack('<4h', *P, 0); nor += struct.pack('<4b', *N, 0); col += struct.pack('<4B', *C, 255); uv += struct.pack('<2H', *U); fx += struct.pack('<4B', *X)
                    index.append(i)
            nv = len(verts); total += len(index) // 3
            def accessor(data, ct, tp, stride, norm, **kw):
                acc.append({'bufferView': view(data, 34962, stride), 'componentType': ct, 'count': nv, 'type': tp, **({'normalized': True} if norm else {}), **kw}); return len(acc) - 1
            pmin = [round((lo[i] - mid[i]) / ext * 32767) for i in range(3)]; pmax = [round((hi[i] - mid[i]) / ext * 32767) for i in range(3)]
            at = {'POSITION': accessor(pos, 5122, 'VEC3', 8, True, min=pmin, max=pmax), 'NORMAL': accessor(nor, 5120, 'VEC3', 4, True),
                  'COLOR_0': accessor(col, 5121, 'VEC4', 4, True), 'TEXCOORD_0': accessor(uv, 5123, 'VEC2', 4, True), '_FX': accessor(fx, 5121, 'VEC4', 4, False)}
            big = nv > 65535
            iv = view(struct.pack(f'<{len(index)}{"I" if big else "H"}', *index), 34963)
            acc.append({'bufferView': iv, 'componentType': 5125 if big else 5123, 'count': len(index), 'type': 'SCALAR'})
            meshes.append({'name': b.name, 'primitives': [{'attributes': at, 'indices': len(acc) - 1}]})
            nodes.append({'name': b.name, 'mesh': len(meshes) - 1, 'translation': mid, 'scale': [ext] * 3, 'extras': b.meta})
        js = json.dumps({'asset': {'version': '2.0', 'generator': 'nitro-rush scenery kit'}, 'extensionsUsed': ['KHR_mesh_quantization'], 'extensionsRequired': ['KHR_mesh_quantization'],
                         'scene': 0, 'scenes': [{'nodes': list(range(len(nodes)))}], 'nodes': nodes, 'meshes': meshes, 'accessors': acc, 'bufferViews': views, 'buffers': [{'byteLength': len(buf)}]}, separators=(',', ':')).encode()
        js += b' ' * (-len(js) % 4)
        while len(buf) % 4: buf.append(0)
        with open(s.path, 'wb') as f:
            f.write(struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(buf)))
            f.write(struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(buf), 0x004E4942) + bytes(buf))
        print(f'{s.path}: {len(nodes)} assets, {total} tris, {(28 + len(js) + len(buf)) / 1024:.0f} KB')
