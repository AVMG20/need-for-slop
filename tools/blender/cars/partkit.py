"""What the tuning parts are built with: pieces (a mesh), assemblies (pieces and other assemblies put together) and the writer.

A piece is stored once and can be put anywhere, any number of times, in other colours: a bolt costs its triangles only once.
The client puts the assemblies together again (web/src/ui/stage/partModel.ts). Axes as everywhere: x right, y up, -z to the front."""
import json, math, os, struct
import numpy as np
from mathutils import Matrix, Vector
from mathutils.geometry import delaunay_2d_cdt
from kernel import area, circle, ellipsoid, fix_winding, grid_mesh, inside, lathe, rbox, resample, rotm, rpoly, tube
from export import Q, occlusion, octa, weld

TAU = 2 * math.pi
# order and names must match PALETTE in web/src/ui/stage/partModel.ts
PC = ['iron', 'rust', 'alu', 'billet', 'steel', 'dark', 'black', 'rubber', 'gap', 'accent', 'accent2', 'copper', 'brass', 'heat0', 'heat1', 'heat2', 'heat3',
      'carbon', 'braid', 'cream', 'print', 'red', 'redDark', 'wood', 'cloth', 'hose', 'pad', 'disc', 'ceramic', 'bottle', 'spring', 'tyre', 'tyreSide',
      'rim', 'belt', 'gold', 'amber', 'blue', 'paint', 'lead']
C = {n: i for i, n in enumerate(PC)}
HEAT = ['heat0', 'heat1', 'heat2', 'heat3']

SPORT, RACE, ELITE = 2, 3, 4                 # grades; 0 is the factory part, 1 the street part

PIECES, ASMS, MODELS = {}, {}, {}


def unit(v):
    v = np.asarray(v, float); return v / np.linalg.norm(v)


def aim(d, up=(0, 1, 0)):
    """Rotation that turns the y axis into direction d."""
    d = unit(d); up = np.asarray(up, float)
    if abs(d @ up) > 0.999: up = np.array([0, 0, 1.0]) if abs(d[2]) < 0.9 else np.array([1.0, 0, 0])
    x = unit(np.cross(d, up)); z = np.cross(x, d)
    return np.stack([x, d, z], 1)


AX = {'x': aim((1, 0, 0)), 'y': np.eye(3), 'z': aim((0, 0, 1)), '-x': aim((-1, 0, 0)), '-y': rotm('x', math.pi), '-z': aim((0, 0, -1))}

# for plates: which way the outline (a, b) lies
FLAT = np.array([[1.0, 0, 0], [0, 0, 1], [0, -1, 0]])           # a = x, b = -z, thickness up
SIDE = np.array([[0, 0, 1.0], [0, 1, 0], [-1, 0, 0]])           # a = -z, b = y, thickness along x


def bend(pts, r, seg=5):
    """A path through points with rounded corners. r: one radius or one per point."""
    p = [np.asarray(q, float) for q in pts]
    out = [p[0]]
    for i in range(1, len(p) - 1):
        a, b = p[i - 1] - p[i], p[i + 1] - p[i]
        la, lb = np.linalg.norm(a), np.linalg.norm(b)
        a, b = a / la, b / lb
        ang = math.acos(max(-1, min(1, float(a @ b))))
        if ang > math.pi - 0.02: out.append(p[i]); continue
        rr = r[i] if isinstance(r, (list, tuple)) else r
        d = min(rr / math.tan(ang / 2), la * 0.49, lb * 0.49)
        n = max(2, int(math.ceil(seg * (math.pi - ang) / 1.6)))
        s, e = p[i] + a * d, p[i] + b * d
        rr = d * math.tan(ang / 2)
        c = p[i] + unit(a + b) * (rr / math.sin(ang / 2))
        u, w = s - c, e - c
        om = math.pi - ang
        for k in range(n + 1): out.append(c + (u * math.sin((1 - k / n) * om) + w * math.sin(k / n * om)) / math.sin(om))
    out.append(p[-1])
    keep = [out[0]]
    for q in out[1:]:
        if np.linalg.norm(q - keep[-1]) > 1e-5: keep.append(q)
    return np.array(keep)


def spline(pts, n=24):
    """Smooth path through points, for hoses and wires."""
    p = np.asarray(pts, float)
    p = np.concatenate([[2 * p[0] - p[1]], p, [2 * p[-1] - p[-2]]])
    out = []
    m = len(p) - 3
    for t in np.linspace(0, m, n):
        i = min(int(t), m - 1); u = t - i
        a, b, c, d = p[i:i + 4]
        out.append(0.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u ** 3))
    return np.array(out)


class Geo:
    """Builds one piece."""

    def __init__(self): self.e = []

    def add(self, cls, P, N, T, at=(0, 0, 0), rot=None):
        P, N, T = np.asarray(P, float), np.asarray(N, float), np.asarray(T, int)
        if rot is not None: P, N = P @ rot.T, N @ rot.T
        P, N, T = fix_winding(P + np.asarray(at, float), N, T)
        c = np.array([C[q] for q in cls]) if isinstance(cls, (list, tuple)) else np.array([C[q] for q in cls(P)]) if callable(cls) else np.full(len(P), C[cls])
        self.e.append((0, P, N, c, T))

    def turn(self, cls, prof, at=(0, 0, 0), ax='y', n=24, crease=30, seg=2, phase=0.0):
        """Turned on a lathe: (along, radius[, rounding]) from one end to the other, outside on the left. ax: axis name or matrix.
        cls may be a list with a colour per given point."""
        cols = cls if isinstance(cls, (list, tuple)) else None
        if cols:
            pr, cc = np.array([p[:2] for p in prof], float), list(cols)
        else:
            pr = rpoly(prof, seg, closed=False); cc = None
        d = np.diff(pr, axis=0); keep = np.r_[True, np.linalg.norm(d, axis=1) > 1e-7]
        pr = pr[keep]
        if cc: cc = [q for q, k in zip(cc, keep) if k]
        d = np.diff(pr, axis=0); a = np.arctan2(d[:, 1], d[:, 0])
        cut = [0] + [i + 1 for i in range(len(a) - 1) if abs((a[i + 1] - a[i] + math.pi) % TAU - math.pi) > math.radians(crease)] + [len(pr) - 1]
        R = AX[ax] if isinstance(ax, str) else ax
        if phase: R = R @ rotm('y', phase)
        for i, j in zip(cut[:-1], cut[1:]):
            q = pr[i:j + 1]
            P, N, T = lathe(q, n, 'y')
            self.add([c for _ in range(n) for c in cc[i:j + 1]] if cc else cls, P, N, T, at, R)

    def box(self, cls, size, at=(0, 0, 0), r=0.004, rot=None, seg=1): self.add(cls, *rbox(size, r, seg), at, rot)

    def ball(self, cls, size, at=(0, 0, 0), rot=None, nu=16, nv=10):
        P, N, T = ellipsoid(size if hasattr(size, '__len__') else (size,) * 3, nu=nu, nv=nv); self.add(cls, P, N, T, at, rot)

    def tube(self, cls, path, r, n=10, closed=False, caps=True):
        """cls: a colour or a function of the points."""
        P, N, T = tube(path, r, n, closed, caps); self.add(cls, P, N, T)

    def plate(self, cls, poly, h, at=(0, 0, 0), rot=None, holes=(), bevel=0.003, warp=None, edge=None, back=True):
        """Flat sheet of any outline with holes, h thick, centred on z = 0. edge: another colour for the rim and the holes."""
        poly = np.asarray(poly, float)
        if area(poly) < 0: poly = poly[::-1]
        loops = [poly] + [q if area(q) < 0 else q[::-1] for q in (np.asarray(q, float) for q in holes)]
        off = lambda q, d: q - _miter(q) * d
        inner = [off(q, bevel) for q in loops]
        V, E, o = [], [], 0
        for q in inner:
            V += [Vector((float(a), float(b))) for a, b in q]; E += [(o + i, o + (i + 1) % len(q)) for i in range(len(q))]; o += len(q)
        vo, _, fo, *_ = delaunay_2d_cdt(V, E, [], 0, 1e-7, False)
        V = np.array([(v.x, v.y) for v in vo]); F = np.array([f for f in fo if len(f) == 3], int)
        ce = V[F].mean(1); ok = inside(inner[0], ce)
        for q in inner[1:]: ok &= ~inside(q, ce)
        F = F[ok]
        Ps, Ns, Ts, Cs, o = [], [], [], [], 0
        for s in (1, -1) if back else (1,):
            Ps.append(np.c_[V, np.full(len(V), s * h / 2)]); Ns.append(np.tile([0, 0, float(s)], (len(V), 1))); Ts.append(F + o); Cs += [cls] * len(V); o += len(V)
        for q, inn in zip(loops, inner):
            n = len(q); e = np.roll(q, -1, 0) - q; e /= np.maximum(np.linalg.norm(e, axis=1, keepdims=True), 1e-12)
            nr = np.stack([e[:, 1], -e[:, 0]], 1)
            for i in range(n):
                j, pv, nx = (i + 1) % n, (i - 1) % n, (i + 1) % n
                na = unit(nr[i] + nr[pv]) if nr[i] @ nr[pv] > 0.75 else nr[i]
                nb = unit(nr[i] + nr[nx]) if nr[i] @ nr[nx] > 0.75 else nr[i]
                strips = [(h / 2, h / 2 - bevel, inn, q, 0.9), (h / 2 - bevel, -h / 2 + bevel, q, q, 0.0)] + ([(-h / 2 + bevel, -h / 2, q, inn, -0.9)] if back else [])
                for za, zb, A, B, k in strips:
                    Ps.append(np.array([[*A[i], za], [*A[j], za], [*B[j], zb], [*B[i], zb]]))
                    Ns.append(np.array([unit([*v, k]) for v in (na, nb, nb, na)])); Ts.append(np.array([(0, 1, 2), (0, 2, 3)]) + o); Cs += [edge or cls] * 4; o += 4
        P, N, T = np.concatenate(Ps), np.concatenate(Ns), np.concatenate(Ts)
        if warp is not None:
            e = 1e-4
            J = np.stack([(warp(P + np.eye(3)[k] * e) - warp(P - np.eye(3)[k] * e)) / (2 * e) for k in range(3)], 2)
            N = np.einsum('nij,nj->ni', np.linalg.inv(J).transpose(0, 2, 1), N); N /= np.linalg.norm(N, axis=1, keepdims=True)
            P = warp(P)
        self.add(Cs, P, N, T, at, rot)

    def sheet(self, cls, P, h):
        """Thin curved sheet from a grid of points, closed all around."""
        P = np.asarray(P, float); nu, nv = P.shape[:2]
        Q, N, T = grid_mesh(P)
        G = N.reshape(P.shape) * h / 2
        self.add(cls, Q + N * h / 2, N, T); self.add(cls, Q - N * h / 2, -N, T)
        for line in (lambda A: A[:, 0], lambda A: A[:, -1], lambda A: A[0], lambda A: A[-1]):
            a, g = line(P), line(G)
            t = np.gradient(a, axis=0); n = np.cross(t, g); n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
            if (n * (a - P.reshape(-1, 3).mean(0))).sum() < 0: n = -n
            m = len(a)
            self.add(cls, np.concatenate([a + g, a - g]), np.concatenate([n, n]), [f for i in range(m - 1) for f in ((i, i + 1, m + i + 1), (i, m + i + 1, m + i))])

    def text(self, cls, s, size, place, h=0.0):
        """Raised letters; place(points nx2 around 0, n) -> 3D points; seen from outside when place keeps x right, y up."""
        P2, F = glyphs(s)
        P2 = P2 * size
        Q = place(P2)
        e = 1e-3
        n = np.cross(place(P2 + [e, 0]) - Q, place(P2 + [0, e]) - Q); n /= np.linalg.norm(n, axis=1, keepdims=True)
        self.add(cls, Q + n * h, n, F)

    def grid(self, cls, P, closed_u=False, closed_v=False, out=None):
        """A smooth surface through a grid; `out` is a point it faces away from."""
        Q, N, T = grid_mesh(np.asarray(P, float), closed_u, closed_v)
        if out is not None and ((Q - np.asarray(out, float)) * N).sum() < 0: N = -N
        self.add(cls, Q, N, T)

    def done(self):
        Ps, Ns, Cs, Ts, o = [], [], [], [], 0
        for _, P, N, c, t in self.e: Ps.append(P); Ns.append(N); Cs.append(c); Ts.append(t + o); o += len(P)
        P, N, c, T, _ = weld(np.concatenate(Ps), np.concatenate(Ns), np.concatenate(Cs), np.concatenate(Ts), 0)
        return P, N, c, T


def _miter(q):
    e1, e2 = q - np.roll(q, 1, 0), np.roll(q, -1, 0) - q
    f = lambda e: np.stack([e[:, 1], -e[:, 0]], 1) / np.maximum(np.linalg.norm(e, axis=1, keepdims=True), 1e-9)
    n1, n2 = f(e1), f(e2)
    m = n1 + n2
    return m / np.maximum((m * n1).sum(1, keepdims=True), 0.4)


_glyphs = {}


def glyphs(s):
    """Flat triangles of a word in a bold face, 1 high, centred."""
    if s in _glyphs: return _glyphs[s]
    import bpy
    font = bpy.data.fonts.load(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../web/node_modules/@fontsource-variable/archivo/files/archivo-latin-wght-normal.woff2'), check_existing=True)
    cu = bpy.data.curves.new('t', 'FONT'); cu.font = font; cu.body = s; cu.align_x, cu.align_y = 'CENTER', 'CENTER'; cu.resolution_u = 2; cu.offset = 0.022
    ob = bpy.data.objects.new('t', cu); bpy.context.collection.objects.link(ob)
    me = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); me.calc_loop_triangles()
    P = np.array([v.co[:2] for v in me.vertices]); F = np.array([t.vertices for t in me.loop_triangles], int)
    bpy.data.objects.remove(ob)
    P = P - (P.min(0) + P.max(0)) / 2; P /= np.ptp(P[:, 1])
    _glyphs[s] = P, F
    return P, F


def piece(name, fn):
    """The piece `name`, built by fn(Geo) the first time."""
    if name not in PIECES:
        g = Geo(); fn(g); PIECES[name] = g.done()
    return name


class Asm:
    """Things put together: [(piece name or Asm, position, rotation, scale, recolour, group)]."""

    def __init__(self, name=None): self.items, self.groups, self.name = [], [], name

    def put(self, what, at=(0, 0, 0), rot=None, s=1.0, col=None, group=None):
        if isinstance(rot, str): rot = AX[rot]
        self.items.append((what, np.asarray(at, float), np.eye(3) if rot is None else rot, np.broadcast_to(np.asarray(s, float), (3,)), col, group))
        return self

    def geo(self, name, fn, **kw): return self.put(piece(name, fn), **kw)

    def spin(self, at, axis, speed, kind='rev'):
        """A group that turns: put things in it with group=... kind: 'idle' also turns by itself, 'rev' only with the engine."""
        self.groups.append((np.asarray(at, float), unit(axis), speed, kind)); return len(self.groups) - 1

    def ring(self, what, n, r, at=(0, 0, 0), ax='y', phase=0.0, **kw):
        """n times around an axis, each standing along it."""
        R = AX[ax] if isinstance(ax, str) else ax
        for i in range(n):
            a = phase + TAU * i / n
            self.put(what, np.asarray(at, float) + R @ np.array([r * math.cos(a), 0, r * math.sin(a)]), R @ rotm('y', -a), **kw)
        return self


def asm(name, fn):
    if name not in ASMS:
        a = Asm(name); fn(a); ASMS[name] = a
    return ASMS[name]


def model(name, fn, yaw=0.0, **meta):
    a = Asm(name); fn(a); MODELS[name] = (a, {'yaw': yaw, **meta}); return a


def flatten(a, M=np.eye(4), out=None):
    """[(piece, 4x4 placement)]"""
    if out is None: out = []
    for what, at, rot, s, _, _ in a.items:
        L = np.eye(4); L[:3, :3] = rot * s; L[:3, 3] = at
        if isinstance(what, str): out.append((what, M @ L))
        else: flatten(what, M @ L, out)
    return out


def placed(p, M):
    P, N, c, T = PIECES[p]
    A = M[:3, :3]
    n = N @ np.linalg.inv(A); n /= np.linalg.norm(n, axis=1, keepdims=True)
    return P @ A.T + M[:3, 3], n, c, T, 0


def bake(rays=26, dist=0.34):
    """Occlusion of every piece, seen where it is used first (averaged over a few places)."""
    ao = {}
    for a, _ in MODELS.values():
        items = flatten(a)
        new = {}
        for p, M in items:
            if p not in ao: new.setdefault(p, []).append(M)
        if not new: continue
        block = [placed(p, M) for p, M in items]
        for p, Ms in new.items():
            pick = Ms if len(Ms) <= 3 else [Ms[0], Ms[len(Ms) // 3], Ms[2 * len(Ms) // 3]]
            ao[p] = np.mean(occlusion([placed(p, M) for M in pick], block, rays, dist), axis=0)
    return ao


def quat(R):
    q = Matrix([list(map(float, r)) for r in R]).to_quaternion(); return [q.x, q.y, q.z, q.w]


def pack(only=None):
    """Meta for the client: assemblies as lists of [thing, recolour, group, x, y, z, qx, qy, qz, qw, s...] and the models on top."""
    names, defs, cols, index = [], [], [], {}
    num = lambda v: [int(q) if q == int(q) else q for q in (round(float(x), 4) + 0.0 for x in v)]
    def thing(w):
        if isinstance(w, str):
            if w not in names: names.append(w)
            return names.index(w)
        if id(w) not in index:
            d = assembly(w)
            if d not in defs: defs.append(d)
            index[id(w)] = defs.index(d)
        return -1 - index[id(w)]
    def assembly(a):
        rows = []
        for what, at, rot, s, col, group in a.items:
            r = -1
            if col:
                key = [v for k, q in col.items() for v in (C[k], C[q])]
                if key not in cols: cols.append(key)
                r = cols.index(key)
            row = [thing(what), r, -1 if group is None else group, *num(at)]
            plain, one = np.allclose(rot, np.eye(3)), np.allclose(s, 1)
            if not (plain and one): row += num(quat(rot))
            if not one: row += num(s[:1] if np.allclose(s, s[0]) else s)
            rows.append(row)
        return {'i': rows, **({'g': [[*num(at), *num(ax), num([sp])[0], k] for at, ax, sp, k in a.groups]} if a.groups else {})}
    models = {}
    for n, (a, meta) in MODELS.items():
        P = np.concatenate([placed(p, M)[0] for p, M in flatten(a)])
        models[n] = {**meta, 'a': thing(a), 'lo': num(P.min(0)), 'hi': num(P.max(0))}
    return names, {'asm': defs, 'cols': cols, 'models': models, 'classes': PC}


# ---------------------------------------------------------------------------------------------------------------- hardware
def hexbolt(g):
    """Bolt head with a washer, radius of the washer = 1."""
    g.turn('steel', [(0, 1.0), (0.22, 1.0), (0.3, 0.92), (0.3, 0.7)], n=10)
    g.turn('steel', [(0.3, 0.74), (0.86, 0.74), (1.0, 0.6), (1.0, 0.0)], n=6, crease=20)


def capbolt(g):
    """Round machined bolt head with a hex socket."""
    g.turn('billet', [(0, 1.0), (0.16, 1.0), (0.16, 0.72), (0.95, 0.72), (1.1, 0.6), (1.1, 0.42)], n=12, crease=25)
    g.turn('gap', [(1.1, 0.42), (0.7, 0.4), (0.7, 0.0)], n=6)


HEX, CAP = lambda: piece('hexbolt', hexbolt), lambda: piece('capbolt', capbolt)


def bolt(grade): return CAP() if grade >= RACE else HEX()


def fitting(g):
    """Hose end: hex nut, collar, 1 = radius of the nut. Stands on the surface, hose leaves at y = 3."""
    g.turn('accent', [(0, 0.72), (0.5, 0.72), (0.5, 1.0), (1.5, 1.0), (1.65, 0.85)], n=6, crease=20)
    g.turn('accent2', [(1.6, 0.86), (2.7, 0.8, 0.1), (3.0, 0.62), (3.0, 0.4)], n=10)


FIT = lambda: piece('fitting', fitting)


def line(a, name, pts, r=0.009, cls='braid', ends=(True, True), dirs=(None, None), n=26, col=None):
    """A hose along a smooth path with fittings at the ends."""
    p = spline(pts, n)
    a.geo(name, lambda g: g.tube(cls, p, r, 8), col=col)
    for on, q, d, dr in ((ends[0], p[0], p[1] - p[0], dirs[0]), (ends[1], p[-1], p[-2] - p[-1], dirs[1])):
        if on: d = unit(d if dr is None else dr); a.put(FIT(), q - d * r * 2.2, aim(d), r * 1.35)


def vband(name, r, w=0.017):
    """V-band clamp around the y axis with its bolt at +x."""
    def f(a):
        def ring(g):
            g.turn('steel', [(-w, r - 0.004), (-w, r + 0.004), (-w * 0.55, r + 0.013), (w * 0.55, r + 0.013), (w, r + 0.004), (w, r - 0.004)], n=40)
            for s in (-1, 1): g.box('steel', (0.03, 0.016, 0.006), (r + 0.022, 0, s * 0.013), 0.002)
            g.turn('billet', [(-0.03, 0), (-0.03, 0.0042), (0.034, 0.0042), (0.034, 0)], (r + 0.025, 0, 0), 'z', 8)
            g.turn('steel', [(0.016, 0.0), (0.016, 0.008), (0.026, 0.008), (0.026, 0.0)], (r + 0.025, 0, 0), 'z', 6)
        a.geo(name + 'g', ring)
    return asm(name, f)


def hose_end(g, cls, r, L, bore=0.80, n=24, at=(0, 0, 0), ax='y'):
    """Pipe end with a bead, open: starts at 0, ends at L."""
    g.turn(cls, [(0, r), (L - 0.022, r), (L - 0.016, r + 0.006), (L - 0.008, r + 0.006), (L - 0.002, r), (L, r - 0.002), (L, r * bore)], at, ax, n, 50)
    g.turn('gap', [(L, r * bore), (L * 0.3, r * bore * 0.98), (L * 0.3, 0)], at, ax, n)


def flange(g, cls, size, h, hole, br=0.008, n=4, at=(0, 0, 0), rot=None):
    """Square exhaust flange (x, z) on y with a hole."""
    w, d = size[0] / 2, size[1] / 2
    b = min(w, d) * 0.4
    poly = rpoly([(-w, -d, b), (w, -d, b), (w, d, b), (-w, d, b)], 4)
    g.plate(cls, poly, h, at, (np.eye(3) if rot is None else rot) @ FLAT, [circle((0, 0), hole, 20)])


def heat(lo, hi, axis=1, cold='iron', cols=('heat1', 'heat2', 'heat3')):
    """Colours of hot metal between two heights: cold metal, straw, purple, blue."""
    ramp = [cold, *cols]
    return lambda P: [ramp[int(q)] for q in np.clip((P[:, axis] - lo) / (hi - lo) * (len(ramp) - 1) + 0.5, 0, len(ramp) - 1)]


# ------------------------------------------------------------------------------------------------------------------ writer
def write(path, names, ao, meta):
    """GLB with one mesh per piece: positions in 0.2 mm with class and occlusion in the spare bytes, octahedral normals. Returns the size."""
    buf = bytearray(); views, acc, meshes, nodes = [], [], [], []
    def view(b, target, stride=None):
        while len(buf) % 4: buf.append(0)
        views.append({'buffer': 0, 'byteOffset': len(buf), 'byteLength': len(b), 'target': target, **({'byteStride': stride} if stride else {})}); buf.extend(b); return len(views) - 1
    for name in names:
        P, N, c, T = PIECES[name]
        n = len(P)
        q = Q if np.abs(P).max() < 6.5 else float(np.abs(P).max() / 32000)
        p = np.zeros((n, 4), np.int16); p[:, :3] = np.round(P / q)
        p[:, 3] = (c.astype(int) + (np.clip(ao[name] * 255, 0, 255).astype(int) << 8)).astype(np.uint16).view(np.int16)
        a, v = len(acc), view(p.tobytes(), 34962, 8)
        acc.extend([{'bufferView': v, 'componentType': 5122, 'count': n, 'type': 'VEC3', 'min': p[:, :3].min(0).tolist(), 'max': p[:, :3].max(0).tolist()},
                    {'bufferView': v, 'byteOffset': 6, 'componentType': 5121, 'count': n, 'type': 'VEC2'},
                    {'bufferView': view(octa(N).tobytes(), 34962, 4), 'componentType': 5122, 'normalized': True, 'count': n, 'type': 'VEC2'},
                    {'bufferView': view(T.astype(np.uint16).tobytes(), 34963), 'componentType': 5123, 'count': int(T.size), 'type': 'SCALAR'}])
        meshes.append({'primitives': [{'attributes': {'POSITION': a, '_CLS': a + 1, '_OCT': a + 2}, 'indices': a + 3}]})
        nodes.append({'mesh': len(meshes) - 1, 'scale': [q, q, q]})
    while len(buf) % 4: buf.append(0)
    js = {'asset': {'version': '2.0', 'generator': 'need for slop part kit'}, 'extensionsUsed': ['KHR_mesh_quantization'], 'extensionsRequired': ['KHR_mesh_quantization'],
          'scene': 0, 'scenes': [{'nodes': list(range(len(nodes))), 'extras': meta}], 'nodes': nodes, 'meshes': meshes, 'accessors': acc, 'bufferViews': views, 'buffers': [{'byteLength': len(buf)}]}
    j = json.dumps(js, separators=(',', ':')).encode()
    while len(j) % 4: j += b' '
    with open(path, 'wb') as f:
        f.write(struct.pack('<III', 0x46546C67, 2, 28 + len(j) + len(buf)) + struct.pack('<II', len(j), 0x4E4F534A) + j + struct.pack('<II', len(buf), 0x004E4942) + bytes(buf))
    return 28 + len(j) + len(buf)
