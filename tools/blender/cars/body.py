"""Shared car building steps on top of the kernel: skins, panels, glass, lamps, cabin, tuning parts."""
import math
import numpy as np
from kernel import *

BIG = 0.12


class XZ:
    """Rail height that follows another surface: y(x, z)."""
    xz = True
    def __init__(self, f): self.f = f
    def __call__(self, x, z): return self.f(x, z)


def pull(f, a, b, d, w=0.05):
    """Adds d to a curve between a and b (soft ends)."""
    f = line(f)
    return lambda z: f(z) + d * smooth(a - w, a + w, z) * (1 - smooth(b - w, b + w, z))


def facing(mesh, d):
    """Turns an open shell so that it looks along d."""
    P, N, T = mesh
    return fix_winding(P, N if (N @ np.array(d, float)).sum() >= 0 else -N, T)


def top_up(mesh, k):
    """Turns a swept strip over so that its first k vertices, the top side, look up."""
    P, N, T = mesh
    return fix_winding(P, N if N[:k, 1].sum() >= 0 else -N, T)


class Car:
    """Base class. Subclasses fill `spec()` and override the `parts_*` hooks."""

    # sizes
    L, W, H, WB, R = 4.0, 1.7, 1.4, 2.5, 0.31
    TYRE = 0.2                  # tyre width
    ARCH = 0.045                # gap between tyre and arch
    REAR_WHEEL = 1.0            # size of the rear wheels compared with the front ones
    FLARE = (0.012, 0.09)       # height and reach of the lip bulge around the arch
    SINK = 0.02                 # tyre face behind the arch lip
    WELL = 0.46                 # inner wall of the wheel wells as part of the half width
    RING = 0.024                # spacing of the mesh rings around the arches
    GAP = 0.0040                # half width of the shut lines
    DOORS = 2
    ROOF = True
    PLATE = True
    name = 'car'
    seat_z, seat_x, seat_y = 0.15, 0.36, 0.30
    
    SKIRT_X = 0.0
    HANDLE = 'chrome'
    INTERIOR_ACCENT = 'seat2'

    def __init__(self):
        self.m = Mesh()
        self.anchors = {'exhausts': [], 'headlights': [], 'taillights': []}
        self.extra = {}
        self.za = (-self.WB / 2, self.WB / 2)
        self.ra = self.R + self.ARCH
        self.spec()
        self.make_surfaces()

    # ------------------------------------------------------------------------------------------------ surfaces
    def spec(self): raise NotImplementedError

    def make_surfaces(self):
        self.skin = Skin(self.rails, self.radii, ref=self.ref)
        self.skin.post.append(self.arch_flare)
        self.top = Top(self.skin, self.crown, self.ramp, self.bumps)
        if self.gh_rails:
            self.gh_rails[0].y = XZ(lambda x, z: self.top.height(x, z) - 0.012)
            self.gh = Skin(self.gh_rails, self.gh_radii, ref=0)
            self.roof = Top(self.gh, self.roof_crown, (0.5, 0.4), self.roof_bumps)
        else:
            self.gh = self.roof = None

    roof_crown, roof_bumps, bumps, ramp, ref = 0.03, (), (), (0.4, 0.3), 2

    def axle(self, z):
        """Wheel radius and arch radius at depth z."""
        r = self.R * (self.REAR_WHEEL if z > 0 else 1.0)
        return r, r + self.ARCH

    def arch_flare(self, P, t):
        h, reach = self.FLARE
        side = smooth(0.8, 1.4, t) * (1 - smooth(3.6, 4.2, t))
        for z in self.za:
            R, ra = self.axle(z)
            rho = np.hypot(P[:, 2] - z, P[:, 1] - R)
            q = np.clip((ra + reach - rho) / reach, 0, 1.0)
            P[:, 0] += h * q * q * (3 - 2 * q) * side
        return P

    # ------------------------------------------------------------------------------------------------ domain helpers
    def sz(self, surf, z, k, t0=1.02, t1=3.98):
        """S for a side point at depth z on row k."""
        t = np.linspace(t0, t1, 600)
        P = surf.P(np.stack([surf.S(t), np.full(len(t), float(surf.V(k)))], 1))
        o = np.argsort(P[:, 2])
        return np.interp(z, P[o, 2], surf.S(t)[o])

    def vy(self, surf, s, y):
        """V at height y on column s."""
        v = np.linspace(-0.3 * surf._v[1], surf.height, 400)
        P = surf.P(np.stack([np.full(len(v), float(s)), v], 1))
        return float(np.interp(y, np.maximum.accumulate(P[:, 1]), v))

    def side(self, pts, seg=5):
        """Rounded polygon in side view (z, y) on the body skin."""
        s = self.skin
        return s.inv('zy', resample(rpoly(pts, seg), 0.06), (s.S(1.02), s.S(3.98), 0, s.height))

    def front(self, pts, seg=5, raw=False):
        s = self.skin
        p = pts if raw else resample(rpoly(pts, seg), 0.05)
        return s.inv('xy', p, (0, s.S(2.05), 0, s.height))

    def rear(self, pts, seg=5, raw=False):
        s = self.skin
        p = pts if raw else resample(rpoly(pts, seg), 0.05)
        return s.inv('xy', p, (s.S(2.95), s.length, 0, s.height))

    def ty(self, pts, surf=None, step=0.05):
        """Polygon in (t, y) on the skin; y below the body or above it is allowed."""
        surf = surf or self.skin
        q = []
        P = [np.array(p, float) for p in pts]
        for a, b in zip(P, P[1:] + P[:1]):
            n = max(1, int(abs(b[0] - a[0]) / 0.12))
            for i in range(n):
                t, y = a + (b - a) * i / n
                s = float(surf.S(t)) if 0 <= t <= 5 else (t * 0.6 if t < 0 else surf.length + (t - 5) * 0.6)
                q.append((s, self.vy(surf, abs(s) if s < 0 else min(s, 2 * surf.length - s), y) if y < 9 else surf.height + 0.06))
        return np.array(q)

    def tz(self, z): 
        s = self.skin
        return float(s.T(self.sz(s, z, 2.0)))

    def gk(self, pts, seg=5):
        """Rounded polygon on the greenhouse: (z or ('t', t), k[, r]) with k = row index."""
        g = self.gh
        q = []
        for p in pts:
            s = float(g.S(p[0][1])) if isinstance(p[0], tuple) else self.sz(g, p[0], p[1])
            if isinstance(p[0], tuple) and p[0][1] < 0: s = p[0][1] * 0.5
            if isinstance(p[0], tuple) and p[0][1] > 5: s = g.length + (p[0][1] - 5) * 0.5
            q.append((s, float(g.V(p[1]))) + tuple(p[2:]))
        return resample(rpoly(q, seg), 0.06)

    def gz(self, pts, seg=5):
        """Rounded polygon in side view (z, y) on the greenhouse."""
        g = self.gh
        return g.inv('zy', resample(rpoly(pts, seg), 0.05), (g.S(1.2), g.S(3.98), 0, g.height))

    # ------------------------------------------------------------------------------------------------ main assembly
    def lat(self, surf, side=0.13, face=0.12, corner=8, rc=4, straight=0.11):
        if Detail.lod: side, face, corner, rc, straight = side * 3.2, face * 3, 3, 2, 0.4
        if Detail.lod > 1: side, face, corner, straight = side * 1.6, face * 1.5, 2, 0.6
        return surf.cols(side, face, corner), surf.rows(rc, straight)

    def arch_poly(self, z, r=None, n=40):
        n = (40, 14, 10)[Detail.lod]
        R, ra = self.axle(z)
        r = r or ra
        s = self.skin
        a = np.linspace(0, 2 * math.pi, n, endpoint=False)
        p = np.stack([z + r * np.cos(a), R + r * np.sin(a)], 1)
        # below the body the circle is only needed as a closed shape
        yb = 0.02
        p[:, 1] = np.maximum(p[:, 1], yb)
        d = s.inv('zy', p, (s.S(1.02), s.S(3.98), 0, s.height))
        return d

    def arch_pts(self):
        out = []
        s = self.skin
        reach = self.FLARE[1]
        for z in self.za:
            R, ra = self.axle(z)
            nr = max(2, int(reach / self.RING))
            for q in (np.linspace(0, 1, nr + 1)[1:] if not Detail.lod else (0.6,)):
                r = ra + reach * q
                a = np.linspace(-0.1, math.pi + 0.1, (34, 7, 5)[Detail.lod])
                p = np.stack([z + r * np.cos(a), R + r * np.sin(a)], 1)
                P = s.inv('zy', p, (s.S(1.02), s.S(3.98), 0, s.height))
                out.append(P[(P[:, 1] > 0.01) & (P[:, 1] < s.height - 0.01)])
        return np.concatenate(out)

    def feature_pts(self, cols):
        if Detail.lod: return [self.arch_pts()]
        zones = []
        for z in self.za:
            r = self.axle(z)[1] + self.FLARE[1]
            zones.append((self.sz(self.skin, z - r, 2.0), self.sz(self.skin, z + r, 2.0)))
        return [crease_points(self.skin, cols, 5, zones, 0.04), self.arch_pts()]

    def build(self):
        self.dash = None
        self.body_skin(); self.body_top()
        if self.gh: self.greenhouse()
        self.wells(); self.underbody()
        self.details()
        self.mirrors()
        self.exhausts()
        self.plate()
        self.head = np.zeros(3)
        if Detail.lod < 2:
            self.cabin(); self.engine_bay(); self.spoilers(); self.kits()
        if self.TARGET: self.warp(self.TARGET)
        return self

    # another size ---------------------------------------------------------------------------------------------
    TARGET = None               # dict(L, W, H, WB, R): resize the finished car, keeping the arches round

    def warp(self, o):
        k = o['R'] / self.R
        A = self.ra + 0.05
        zf, zr = self.za
        w1 = o['WB'] / 2
        mid = (zr - zf) - 2 * A
        lo, hi = -self.L / 2, self.L / 2
        shift = o.get('shift', 0.0)
        Z = Line([(lo, -o['L'] / 2 + shift), (zf - A, -w1 - k * A), (zf + A, -w1 + k * A), (zr - A, w1 - k * A), (zr + A, w1 + k * A), (hi, o['L'] / 2 + shift)], 0.10)
        ya = self.R + self.ra + 0.02
        Y = Line([(0, 0), (ya, k * ya), (self.H, o['H'])], 0.10)
        kx = o['W'] / self.W
        f = lambda P: np.stack([P[:, 0] * kx, Y(P[:, 1]), Z(P[:, 2])], 1)
        e = 1e-3
        for n, lst in self.m.parts.items():
            for i, (pr, P, N, C, T) in enumerate(lst):
                sy = (Y(P[:, 1] + e) - Y(P[:, 1] - e)) / (2 * e)
                sz = (Z(P[:, 2] + e) - Z(P[:, 2] - e)) / (2 * e)
                M = N / np.stack([np.full(len(P), kx), sy, sz], 1)
                lst[i] = (pr, f(P), M / np.maximum(np.linalg.norm(M, axis=1, keepdims=True), 1e-9), C, T)
        pt = lambda p: [float(v) for v in f(np.array([p], float))[0]]
        for a in self.anchors: self.anchors[a] = [pt(p) for p in self.anchors[a]]
        self.head = np.array(pt(self.head))
        if 'plate' in self.extra:
            q = pt([0, *self.extra['plate'][:2]]); self.extra['plate'] = [q[1], q[2], self.extra['plate'][2]]
        if 'popups' in self.extra:
            q = pt([0, *self.extra['popups'][:2]]); self.extra['popups'] = [q[1], q[2], self.extra['popups'][2]]
        self.warped = (kx, k, Y, Z)

    # skin -----------------------------------------------------------------------------------------------------
    def side_cuts(self): return []
    def front_cuts(self): return []
    def rear_cuts(self): return []
    def skin_cuts(self): return self.side_cuts() + self.front_cuts() + self.rear_cuts()

    def body_skin(self):
        s = self.skin
        cols, rows = self.lat(s)
        self.cols_ = cols
        cuts = self.skin_cuts() + [Cut(self.arch_poly(z), hole=True, wall=0.05, wallcls='gap', roll=0.012, step=9) for z in self.za]
        trim_surface(self.m, s, s.bounds(cols, rows), lattice(cols[1:-1], rows[1:-1]), cuts, 'shell', extra_pts=self.feature_pts(cols))

    def bumper_cut(self, front, pts, panel=None, gap=0.0036, **kw):
        return Cut(self.ty(pts), panel=panel or ('bumperF' if front else 'bumperR'), gap=gap, **kw)

    def door_cuts(self, z0, z1, y0, r=0.05, rake0=0.0, rake1=0.0, panel='doorR', top=True):
        """Door shut lines on the skin. rake = how much the top of the edge leans back."""
        s = self.skin
        ytop0, ytop1 = float(self.ytop(z0)), float(self.ytop(z1))
        lo = [(z0, ytop0 - 0.1), (z0, y0, r), (z1, y0, r), (z1, ytop1 - 0.1)]
        lo = [(z0 + rake0, ytop0 - 0.09), (z0, y0 + 0.16, 0.12), (z0, y0, r), (z1 - 0.0, y0, r), (z1, y0 + 0.16, 0.12), (z1 + rake1, ytop1 - 0.09)]
        q = self.side(lo)
        # open the top: run both edges past the end of the skin
        i0 = int(np.argmin(np.abs(q[:, 0] - q[0, 0]) + np.abs(q[:, 1] - q[0, 1])))
        h = s.height + 0.05
        # polygon order starts at the front top corner and ends at the rear top corner (closing edge is replaced)
        k = int(np.argmin(np.hypot(*(s.P(q)[:, [2, 1]] - np.array([lo[-1][0], lo[-1][1]])).T)))
        q = q[:k + 1]
        a = np.array([[self.sz(s, z0 + rake0 * 1.35, s.K - 1), h]]); b = np.array([[self.sz(s, z1 + rake1 * 1.35, s.K - 1), h]])
        self._door = (z0 + rake0 * 1.35, z1 + rake1 * 1.35)
        return Cut(np.concatenate([a, q, b]), panel=panel, gap=self.GAP)

    def ytop(self, z): return self.rails[-2].y(z)

    # top ------------------------------------------------------------------------------------------------------
    HOOD = dict(front=0.03, side=0.03, rear=0.05)
    HOOD_CLS2 = 'carbon'

    def base_curve(self, grow, n=40):
        """Outline of the greenhouse base in plan, moved outwards by `grow`."""
        g = self.gh
        s = np.linspace(0, g.length, n)
        P = g.P(np.stack([s, np.zeros(n)], 1))[:, [0, 2]]
        T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True)
        N = np.stack([T[:, 1], -T[:, 0]], 1)
        return P + N * grow

    def hood_poly(self, front=None, side=None, rear=None, z_rear=None, x_max=None):
        h = dict(self.HOOD)
        for k, v in (('front', front), ('side', side), ('rear', rear)):
            if v is not None: h[k] = v
        t = self.top
        cols = np.linspace(0, self.skin.length, 260)
        E = self.skin.edge_curve(cols)[:, [0, 2]]
        T = np.gradient(E, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True)
        N = np.stack([T[:, 1], -T[:, 0]], 1)
        w = np.clip(np.abs(N[:, 0:1]), 0, 1)
        q = E - N * (h['front'] * (1 - w) + h['side'] * w)
        if x_max is not None: q[:, 0] = np.minimum(q[:, 0], x_max(q[:, 1]) if callable(x_max) else x_max)
        q = q[q[:, 0] >= 0]
        if z_rear is None:
            b = self.base_curve(h['rear'], 120)
            b = b[: int(np.argmax(b[:, 0])) + 1]
            zr = lambda x: np.interp(x, b[:, 0], b[:, 1])
        else:
            zr = (lambda x: np.full_like(np.asarray(x, float), z_rear)) if not callable(z_rear) else z_rear
        q = q[: int(np.argmax(q[:, 1]))]
        keep = q[:, 1] < zr(q[:, 0])
        q = q[: int(np.argmin(keep)) if not keep.all() else len(q)]
        xe = q[-1, 0]
        xs = np.linspace(xe, 0, 9)
        r = np.stack([xs, zr(xs)], 1)
        # corner radii at the front and rear corner
        q = resample(q, 0.05, closed=False)
        poly = np.concatenate([[[-0.2, q[0, 1]]], q[::1], r[1:], [[-0.2, r[-1, 1]]]])
        return self.soften(poly, [len(q)], 0.04)

    @staticmethod
    def soften(poly, idx, r):
        """Rounds the polygon corners at the given indices."""
        return rpoly([(p[0], p[1], r) if any(abs(i - j) == 0 for j in idx) else (p[0], p[1]) for i, p in enumerate(poly)], 4)

    def top_cuts(self): return []
    def hood_cuts(self, kind): return []
    hood_bumps = {}

    def body_top(self):
        t = self.top
        cols = self.cols_
        b = t.bounds(cols)
        st = 0.13 if not Detail.lod else 0.36
        xs = np.arange(0, t._x.max(), st); zs = np.arange(t.z0, t.z1, st)
        lat = lattice(xs, zs)
        cuts = []
        self.hoodp = self.hood_poly() if self.HOOD else None
        if self.gh:
            base = self.base_curve(-0.035, 60)
            hole = np.concatenate([[[-0.2, base[0, 1]]], base, [[-0.2, base[-1, 1]]]])
            cowl = self.base_curve(self.HOOD['rear'] * 0.95 if self.HOOD else 0.03, 60)
            i = int(np.argmax(cowl[:, 0]))
            j = int(np.argmin(np.abs(cowl[:i + 1, 0] - cowl[i, 0] * 0.93)))
            cw = np.concatenate([[[-0.2, cowl[0, 1]]], cowl[:j], [[cowl[j, 0], cowl[j, 1] + 0.3], [-0.2, cowl[j, 1] + 0.3]]])
            cuts.append(Cut(cw, cls='trim'))
        if self.HOOD: cuts.append(Cut(self.hoodp, panel='hood0', gap=self.GAP))
        cuts += self.top_cuts()
        if self.gh:
            d = getattr(self, '_door', None)
            if d: cuts.append(Cut(np.array([[0.25, d[0]], [2, d[0]], [2, d[1]], [0.25, d[1]]]), panel='doorR', gap=self.GAP))
            d = getattr(self, '_door2', None)
            if d: cuts.append(Cut(np.array([[0.25, d[0]], [2, d[0]], [2, d[1]], [0.25, d[1]]]), panel='shell', gap=self.GAP))
            cuts.append(Cut(hole, hole=True, wall=0.0))
        trim_surface(self.m, t, b, lat, cuts, 'shell', extra_pts=self.top_pts())
        # the other hoods share the shut line
        if self.HOOD and Detail.lod < 2:
            for k in (1, 2):
                old = t.bumps
                t.bumps = list(old) + list(self.hood_bumps.get(k, ()))
                tmp = Mesh()
                ex = self.top_pts()
                hc = Cut(self.hoodp, panel='hood%d' % k, gap=self.GAP, cls=self.HOOD_CLS2 if k == 2 else None)
                hc_ = self.hood_cuts(k)
                trim_surface(tmp, t, b, lat, [hc] + hc_, 'shell', extra_pts=ex)
                t.bumps = old
                self.m.parts['hood%d' % k] = tmp.parts['hood%d' % k]

    feature_lines = ()

    def top_pts(self):
        """Extra points along creases of the hood: list of polylines in (x, z)."""
        out = [np.zeros((0, 2))]
        for f in self.feature_lines: out.append(resample(np.array(f, float), 0.06 if not Detail.lod else 0.16, closed=False))
        return np.concatenate(out)

    # greenhouse -----------------------------------------------------------------------------------------------
    def windows(self):
        """-> list of (part, polygon, frame width)."""
        return []

    def gh_cuts(self): return []
    PILLAR = 'paint'
    ROOF_CLS = 'paint'
    FRAME = 0.014
    FRAME_CLS = 'trim'
    GLASS_STEP = 0.085          # longest edge along the windows

    def greenhouse(self):
        g, r = self.gh, self.roof
        cols, rows = self.lat(g, corner=6, straight=0.12)
        cuts = []
        d = getattr(self, 'door_gh', None)
        if d is not None: cuts.append(Cut(d, panel='doorR', gap=self.GAP))
        d = getattr(self, 'door2_gh', None)
        if d is not None: cuts.append(Cut(d, panel='shell', gap=self.GAP))
        cuts += self.gh_cuts()
        for part, poly, fr in self.windows():
            if fr and Detail.lod < 2: cuts.append(Cut(offset_poly(g, poly, fr), cls=self.FRAME_CLS, step=self.GLASS_STEP))
            cuts.append(Cut(poly, panel=part, cls='glass', depth=0.006, wall=0.0, step=self.GLASS_STEP))
        trim_surface(self.m, g, g.bounds(cols, rows), lattice(cols[1:-1], rows[1:-1]), cuts, 'shell', cls=self.PILLAR)
        st = 0.15 if not Detail.lod else 0.45
        xs = np.arange(0, r._x.max(), st); zs = np.arange(r.z0, r.z1, st)
        trim_surface(self.m, r, r.bounds(cols), lattice(xs, zs), self.roof_cuts(), 'shell', cls=self.ROOF_CLS, extra_pts=self.roof_pts())

    def roof_cuts(self): return []
    def roof_pts(self): return None

    # wheel wells and floor ------------------------------------------------------------------------------------
    def wells(self):
        n = (14, 7, 5)[Detail.lod]
        for z in self.za:
            s = self.skin
            R, ra = self.axle(z)
            r = ra + 0.02
            a = np.linspace(-0.35, math.pi + 0.35, n)
            q = np.stack([z + r * np.cos(a), np.maximum(R + r * np.sin(a), self.WELL_Y)], 1)
            D = s.inv('zy', q, (s.S(1.02), s.S(3.98), 0, s.height))
            xo = s.P(D)[:, 0] - 0.035
            xi = self.W * 0.5 * self.WELL
            P = np.zeros((n, 3, 3))
            for j, f in enumerate((0, 0.5, 1)):
                x = xo + (xi - xo) * f
                P[:, j] = np.stack([x, np.minimum(q[:, 1], self.top.height(np.minimum(x, 0.93 * np.interp(q[:, 0], self.top._z, self.top._x)), q[:, 0]) - 0.02), q[:, 0]], 1)
            Q, N, T = grid_mesh(P)
            c = np.array([0, R, z])
            if ((Q - c) * N)[:, 1:].sum() > 0: N, T = -N, T[:, ::-1]
            self.m.add('shell', 'under', Q, N, T, prio=1)
            # inner wall, under the bodywork like the arch above it
            V = np.concatenate([[[xi, R, z]], P[:, 2]])
            F = np.array([(0, i + 1, i + 2) for i in range(n - 1)])
            self.m.add('shell', 'under', *fix_winding(V, np.tile([1.0, 0, 0], (len(V), 1)), F), prio=1)

    def underbody(self):
        s = self.skin
        st = np.linspace(0, s.length, 40 if not Detail.lod else 16)
        E = s.P(np.stack([st, np.zeros(len(st))], 1))
        n = len(st)
        x = E[:, 0].copy()
        for z in self.za: x = np.where(np.abs(E[:, 2] - z) < self.axle(z)[1] * 0.94, np.minimum(x, self.W * 0.5 * self.WELL), x)
        P = np.stack([np.stack([x, E[:, 1] + 0.012, E[:, 2]], 1), np.stack([np.zeros(n), E[:, 1] + 0.012, E[:, 2]], 1)], 1)
        V = P.reshape(-1, 3)
        F = np.concatenate([[(2 * i, 2 * i + 1, 2 * i + 2), (2 * i + 1, 2 * i + 3, 2 * i + 2)] for i in range(n - 1)])
        self.m.add('shell', 'under', *fix_winding(V, np.tile([0, -1.0, 0], (len(V), 1)), F), prio=1)

    # small parts ----------------------------------------------------------------------------------------------
    def side_details(self): pass
    def front_details(self): pass
    def rear_details(self): pass

    def details(self):
        self.side_details(); self.front_details(); self.rear_details()

    def at(self, surf, uv):
        uv = np.array([uv], float)
        return surf.P(uv)[0], surf.normal(uv)[0]

    def on_front(self, x, y): return self.at(self.skin, self.front(np.array([[x, y]]), raw=True)[0])
    def on_rear(self, x, y): return self.at(self.skin, self.rear(np.array([[x, y]]), raw=True)[0])

    def on_side(self, z, y):
        s = self.skin
        return self.at(s, s.inv('zy', np.array([[z, y]]), (s.S(1.02), s.S(3.98), 0, s.height))[0])

    def ring(self, part, cls, c, axis, prof, n=20, mirror=True, prio=1, scale=(1, 1), roll=0.0):
        """Turned part: profile (along axis, radius), `axis` unit vector pointing outwards."""
        if Detail.lod: n = max(7, n // 2 - 2) if Detail.lod == 1 else 7
        P, N, T = lathe(prof, n, 'x')
        a = np.array(axis, float); a /= np.linalg.norm(a)
        u = np.array([0, 1.0, 0]) - a * a[1] if abs(a[1]) < 0.999 else np.array([0, 0, 1.0])
        u /= np.linalg.norm(u)
        w = np.cross(a, u)
        M = np.stack([a, u, w], 1)
        S = np.array([1, scale[1], scale[0]])
        P = P * S; N = N / S; N /= np.linalg.norm(N, axis=1, keepdims=True)
        P, N, T = fix_winding(P @ M.T + np.array(c), N @ M.T, T)
        self.m.add(part, cls, P, N, T, mirror, prio)

    def dome(self, part, cls, c, axis, r, h, n=20, mirror=True, prio=1, scale=(1, 1), rings=4):
        rings = rings if not Detail.lod else 2
        a = np.linspace(0, 1, rings + 1)
        self.ring(part, cls, c, axis, [(h * (1 - q * q), max(r * q, 1e-4)) for q in a[::-1]], n, mirror, prio, scale)

    def box(self, part, cls, size, c, r=0.01, rot=None, seg=1, mirror=True, prio=1, taper=None):
        if Detail.lod: seg = 0
        self.m.add(part, cls, *fix_winding(*rbox(size, r, seg, c, rot, taper)), mirror, prio)

    def projector(self, x, y, r, front=True, axis=None, sink=0.012, cls='head', part='shell', ring='chrome', back=0.03):
        """Round lens in a ring, standing in a lamp housing."""
        P, N = self.on_front(x, y) if front else self.on_rear(x, y)
        s = -1 if front else 1
        a = np.array(axis if axis is not None else (0.12, 0.02, s), float)
        c = P - np.array([0, 0, s]) * sink
        self.ring(part, ring, c, a, [(-back, r * 1.16), (0.002, r * 1.16), (0.006, r * 1.08), (0.0, r * 0.98)], 20)
        self.dome(part, cls, c - a / np.linalg.norm(a) * 0.002, a, r * 1.0, r * 0.3, 18, rings=3)
        return c

    def slats(self, ys, x0, x1, part='shell', cls='trim', depth=0.012, h=0.006, out=0.004, front=True, n=6, wave=None):
        """Horizontal bars that follow the nose."""
        if Detail.lod: return
        sg = -1.0 if front else 1.0
        for y in ys:
            xs = np.linspace(x0, x1, n)
            P = np.array([(self.on_front if front else self.on_rear)(max(x, 0.0005), y)[0] for x in xs])
            if x0 == 0: P[0, 0] = 0
            A = np.tile([0, 0, sg], (n, 1)); B = np.tile([0, 1.0, 0], (n, 1))
            self.m.add(part, cls, *fix_winding(*sweep(P - A * out, (A, B), [(-depth, -h), (0.0, -h * 0.8), (0.0, h * 0.8), (-depth, h)], sharp=(1, 2))), prio=1)

    # close-up detail -------------------------------------------------------------------------------------------
    def lens(self, c, axis, r, part='shell', ring='chrome', cls='head', bowl='housing', halo=None, seg=1.0):
        """Lamp you can look into: bezel, dark bowl, lens standing in it, optionally a ring of light around the lens."""
        a = np.array(axis, float); a /= np.linalg.norm(a)
        c = np.asarray(c, float)
        if Detail.lod: return self.dome(part, cls, c, a, r * 0.95, r * 0.2, 12)
        n = lambda k: max(9, round(k * seg))
        self.ring(part, ring, c, a, [(-r * 0.5, r * 1.12), (r * 0.10, r * 1.12), (r * 0.16, r * 1.05), (r * 0.06, r * 0.97)], n(18))
        self.ring(part, bowl, c, a, [(r * 0.06, r * 0.97), (-r * 0.28, r * 0.70), (-r * 0.28, r * 0.40)], n(14))
        if halo: self.ring(part, halo, c, a, [(-r * 0.10, r * 0.95), (r * 0.04, r * 0.91), (r * 0.02, r * 0.80), (-r * 0.16, r * 0.78)], n(18))
        self.ring(part, ring, c, a, [(-r * 0.28, r * 0.68), (-r * 0.06, r * 0.66), (-r * 0.06, r * 0.60)], n(14))
        self.dome(part, cls, c - a * r * 0.08, a, r * 0.61, r * 0.20, n(14), rings=2)

    def arch_lip(self, cls='paint', out=0.010, w=0.016, part='shell'):
        """Rolled edge around the wheel openings."""
        s = self.skin
        n = 30 if not Detail.lod else 10
        for z in self.za:
            R, ra = self.axle(z)
            a0 = math.asin(max(-0.95, min(0.9, (float(self.rails[0].y(z)) + 0.02 - R) / ra)))
            a = np.linspace(a0, math.pi - a0, n)
            C = np.stack([0 * a, np.sin(a), np.cos(a)], 1)
            p = np.stack([z + (ra + w * 0.5) * np.cos(a), R + (ra + w * 0.5) * np.sin(a)], 1)
            P = s.P(s.inv('zy', p, (s.S(1.02), s.S(3.98), 0, s.height)))
            X = np.tile([1.0, 0, 0], (n, 1))
            self.m.add(part, cls, *facing(sweep(P, (C, X), [(-w * 0.5, -0.03), (-w * 0.5, out * 0.6), (-w * 0.2, out), (w * 0.2, out), (w * 0.6, -0.004)], sharp=(1, 3)), (1, 0, 0)), prio=0 if cls == 'paint' else 1)

    def on_gh(self, pts):
        """Points (t, k) on the greenhouse, negative t = left side -> positions, normals."""
        g = self.gh
        uv = np.array([(math.copysign(float(g.S(abs(t))), t), float(g.V(k))) for t, k in pts])
        return g.P(uv), g.normal(uv)

    def wiper(self, a, b, part='shell'):
        """Wiper from its spindle (t, k) to the tip of the arm, resting on the glass."""
        if Detail.lod: return
        q = np.linspace(0, 1, 6)[:, None]
        P, N = self.on_gh(np.array(a, float) * (1 - q) + np.array(b, float) * q)
        self.m.add(part, 'trim', *tube(P + N * np.array([0.012, 0.020, 0.020, 0.018, 0.016, 0.014])[:, None], [0.011, 0.007, 0.006, 0.006, 0.005, 0.004], 5), False, 1)
        self.m.add(part, 'rubber', *tube(P[2:] + N[2:] * 0.007, 0.0045, 4), False, 1)

    def letters(self, text, size, place, cls='badge', part='shell', thick=0.006, wide=1.0, space=1.1, bold=0.012, sides=True):
        """Raised word. place((a, b)) -> point and normal on the body, a runs along the word from its middle."""
        if Detail.lod: return
        import bpy
        c = bpy.data.curves.new('word', 'FONT')
        c.body, c.size, c.align_x, c.align_y, c.resolution_u, c.space_character, c.offset = text, size, 'CENTER', 'CENTER', 2, space, bold * size
        o = bpy.data.objects.new('word', c)
        me = o.to_mesh(); me.calc_loop_triangles()
        V = np.array([v.co[:2] for v in me.vertices], float) * [wide, 1]
        F = np.array([t.vertices[:] for t in me.loop_triangles], int)
        PN = [place(p) for p in V]
        P, N = np.array([p for p, _ in PN]), np.array([n for _, n in PN])
        e = {}
        for f in F:
            for i in range(3): k = (f[i], f[(i + 1) % 3]); e[k] = 1
        rim = [k for k in e if (k[1], k[0]) not in e] if sides else []
        T, W, M = P + N * thick, [], []
        for a, b in rim:
            n = np.cross(P[b] - P[a], N[a]); n /= max(np.linalg.norm(n), 1e-9)
            W += [T[a], T[b], P[b], P[a]]; M += [n] * 4
        self.m.add(part, cls, *fix_winding(np.concatenate([T, np.reshape(W, (-1, 3))]), np.concatenate([N, np.reshape(M, (-1, 3))]), np.concatenate([F, np.reshape([(len(P) + i * 4 + a, len(P) + i * 4 + b, len(P) + i * 4 + c) for i in range(len(rim)) for a, b, c in ((0, 1, 2), (0, 2, 3))], (-1, 3)).astype(int)])), False, 1)
        o.to_mesh_clear()

    def side_word(self, text, size, z, y, **kw):
        """Word on both flanks."""
        part = kw.pop('part', 'shell')
        for s in (1, -1):
            def place(p):
                P, N = self.on_side(z - s * p[0], y + p[1])
                return P * [s, 1, 1], N * [s, 1, 1]
            self.letters(text, size, place, part=part.replace('R', 'L') if s < 0 else part, **kw)

    def front_word(self, text, size, y, front=True, **kw):
        """Word across the nose or the tail."""
        def place(p):
            x = -p[0] if front else p[0]
            P, N = (self.on_front if front else self.on_rear)(max(abs(x), 5e-4), y + p[1])
            q = [math.copysign(1, x), 1, 1]
            return P * q, N * q
        self.letters(text, size, place, **kw)

    def popup(self, x, z0, z1, w, angle=0.72):
        """Pop-up lamp: call in top_cuts; returns the lid cut and adds the pod under it."""
        t = self.top
        y = lambda z: self.deck_y(x, z)
        hinge = [y(z1) - 0.01, z1]
        self.extra['popups'] = [round(hinge[0], 4), round(hinge[1], 4), angle]
        c, s = math.cos(-angle), math.sin(-angle)
        # build the pod in its open pose, then fold it down
        ln = z1 - z0
        def fold(P):
            q = np.asarray(P, float).copy()
            dy, dz = q[:, 1] - hinge[0], q[:, 2] - hinge[1]
            q[:, 1] = hinge[0] + dy * c - dz * s; q[:, 2] = hinge[1] + dy * s + dz * c
            return q
        slope = math.atan2(y(z0) - y(z1), ln)
        front_z = z1 - ln * math.cos(angle + slope) + 0.012
        top_y = hinge[0] + ln * math.sin(angle + slope)
        h = 0.105
        def put(P, N, T, cls):
            Q = fold(P); M = fold(N + [0, hinge[0], hinge[1]]) - [0, hinge[0], hinge[1]]
            self.m.add('popR', cls, Q, M, T, True, 0)
        wedge = np.array([(front_z, top_y - h), (z1 - 0.05, hinge[0] - 0.05), (z1 - 0.004, hinge[0] - 0.006), (front_z, top_y - 0.006)])
        put(*extrude(wedge, w - 0.012, 0.004, lambda p: np.stack([x + p[:, 2], p[:, 1], p[:, 0]], 1)), 'trim')
        put(*fix_winding(*rbox((w - 0.045, h - 0.030, 0.02), 0.006, 0 if Detail.lod else 1, (x, top_y - h / 2 - 0.004, front_z - 0.004))), 'head')
        self.anchors['headlights'] += [[x, top_y - h / 2, front_z - 0.02], [-x, top_y - h / 2, front_z - 0.02]]
        return Cut(rpoly([(x - w / 2, z0, 0.02), (x + w / 2, z0, 0.02), (x + w / 2, z1, 0.02), (x - w / 2, z1, 0.02)]), panel='popR', gap=0.003, step=0.06)

    def rear_door(self, z0, z1, y0, r=0.05, rake0=0.0, rake1=0.0, arch=True):
        keep = self._door
        c = self.door_cuts(z0, z1, y0, r, rake0, rake1, panel='shell')
        self._door2, self._door = self._door, keep
        return c

    def handle(self, z, y, part='doorR', w=0.15, cls=None, h=0.03):
        P, N = self.on_side(z, y)
        if Detail.lod: return
        self.box(part, cls or self.HANDLE, (0.03, h, w), P + N * 0.006, 0.011, rotm('z', math.asin(max(-1, min(1, N[1])))), prio=1)

    MIRROR = dict(z=-0.5, y=0.95, size=(0.17, 0.11, 0.1), out=0.10)

    def mirrors(self):
        o = self.MIRROR
        g = self.gh
        z, y = o['z'], o['y']
        if g: x = float(np.interp(z, *self._gh_side(y)))
        else: x = o['x']
        w, h, d = o['size']
        far = Detail.lod
        c = np.array([x + o['out'] + w * 0.32, y + 0.02, z])
        def shape(p):
            q = p.copy()
            u = p[:, 0] / w + 0.5
            f = (p[:, 2] / d + 0.5)
            k = 0.62 + 0.38 * f                      # the nose of the housing tapers
            q[:, 1] = p[:, 1] * k * (1 - 0.18 * (1 - u))
            q[:, 0] = p[:, 0] * (0.8 + 0.2 * f)
            q[:, 2] = p[:, 2] + 0.18 * (p[:, 0])
            return q
        self.m.add('mirrorR', o.get('cls', 'paint'), *fix_winding(*rbox((w, h, d), 0.035, 2 if not far else 0, c, None, shape)), prio=0)
        self.box('mirrorR', 'mirror', (w * 0.82, h * 0.74, 0.008), c + [0, 0, d / 2 + 0.17 * 0 + 0.002], 0.003, rotm('y', -0.18))
        if not far:
            self.box('mirrorR', 'trim', (o['out'] + 0.1, 0.022, 0.05), [x + o['out'] * 0.5 - 0.02, y - h * 0.3 + 0.012, z], 0.008, rotm('z', 0.12))

    def _gh_side(self, y):
        """x of the cabin side at height y as (z, x) table."""
        g = self.gh
        s = np.linspace(g.S(1.3), g.S(3.5), 60)
        P = np.array([g.P(np.array([[q, self.vy(g, q, y)]]))[0] for q in s])
        return np.maximum.accumulate(P[:, 2]) + np.arange(60) * 1e-7, P[:, 0]

    EXH = [dict(x=0.45, y=0.24, r=0.035, z=None)]

    def exhausts(self):
        for e in self.EXH:
            zt = e['z'] if e.get('z') is not None else self.on_rear(e['x'], max(e['y'], float(self.rails[0].y(self.rails[0].zr)) + 0.03))[0][2] + 0.03
            r = e['r']
            both = e.get('both', True)
            sc = e.get('scale', (1, 1))
            c = np.array([e['x'], e['y'], zt])
            self.ring('shell', e.get('cls', 'chrome'), c, (0, 0, 1), [(-0.16, r * 0.92), (-0.004, r), (0.0, r * 0.97), (0.0, r * 0.84), (-0.01, r * 0.8)], 16, both, 1, sc)
            self.ring('shell', 'gap', c, (0, 0, 1), [(-0.01, r * 0.8), (-0.08, r * 0.78), (-0.081, 1e-4)], 12, both, 1, sc)
            self.anchors['exhausts'].append(list(c))
            if both and e['x'] > 0.01: self.anchors['exhausts'].append([-c[0], c[1], c[2]])

    PLATE_AT = dict(y=0.45, panel='bumperR')

    def plate(self):
        if not self.PLATE: return
        o = self.PLATE_AT
        P, N = self.on_rear(0.001, o['y'])
        rx = math.atan2(N[1], N[2])
        self.m.add(o['panel'], 'plate', *fix_winding(*rbox((0.44, 0.115, 0.012), 0.004, 0 if Detail.lod else 1, P + N * 0.008, rotm('x', -rx))), False, 1)
        self.extra['plate'] = [float(P[1]), float(P[2]), rx]

    # cabin ----------------------------------------------------------------------------------------------------
    DASH = dict(z=-0.5, y=0.82)

    def cabin(self):
        """Seats, dash, wheel, driver. Left hand drive: the driver sits at -x."""
        m = self.m
        far = Detail.lod
        sx, sz, sy = self.seat_x, self.seat_z, self.seat_y
        w = min(0.5, self.W * 0.28)
        lean = 0.30
        hs = self.seat_back
        for side in (1, -1):
            R = rotm('x', lean)
            self.box('cabin', 'seat', (w, 0.13, 0.5), (side * sx, sy, sz - 0.24), 0.05, rotm('x', -0.12), 1, False)
            self.box('cabin', 'seat', (w, hs, 0.13), (side * sx, sy + hs * 0.5, sz + 0.05 + hs * 0.5 * math.sin(lean)), 0.05, R, 1, False)
            if not far:
                self.box('cabin', self.INTERIOR_ACCENT, (w * 0.5, hs * 0.8, 0.03), (side * sx, sy + hs * 0.5 + 0.02, sz - 0.02 + hs * 0.5 * math.sin(lean)), 0.012, R, 1, False)
                for q in (-1, 1): self.box('cabin', 'seat', (0.07, hs * 0.7, 0.17), (side * sx + q * w * 0.45, sy + hs * 0.42, sz + 0.0 + hs * 0.42 * math.sin(lean)), 0.03, R, 1, False)
            self.box('cabin', 'seat', (w * 0.55, 0.16, 0.09), (side * sx, sy + hs + 0.04, sz + 0.06 + hs * math.sin(lean)), 0.035, R, 1, False)
        if self.DOORS >= 4 or self.REAR_BENCH:
            zb = self.REAR_BENCH or sz + 0.85
            self.box('cabin', 'seat', (self.W * 0.62, 0.14, 0.42), (0, sy + 0.02, zb - 0.2), 0.05, None, 1, False)
            self.box('cabin', 'seat', (self.W * 0.62, 0.46, 0.12), (0, sy + 0.26, zb + 0.08), 0.05, rotm('x', 0.3), 1, False)
        d = self.DASH
        wd = self.dash_w
        self.box('cabin', 'dash', (wd, 0.17, 0.34), (0, d['y'] - 0.07, d['z']), 0.05, rotm('x', 0.06), 1, False)
        if not far:
            self.box('cabin', 'dash', (0.36, 0.07, 0.16), (-sx, d['y'] + 0.02, d['z'] + 0.12), 0.03, None, 1, False)
            self.box('cabin', 'interior', (0.22, 0.24, 0.7), (0, sy + 0.06, d['z'] + 0.55), 0.04, None, 1, False)
        # steering wheel
        c = np.array([-sx, d['y'] - 0.03, d['z'] + 0.3])
        ax = np.array([0, math.sin(0.42), math.cos(0.42)])
        P, N, T = tube(np.stack([0.165 * np.cos(a := np.linspace(0, 2 * math.pi, 20 if not far else 9, endpoint=False)), 0.165 * np.sin(a), np.zeros(len(a))], 1), 0.016, 6 if not far else 4, True)
        M = rotm('x', -0.42)
        m.add('cabin', 'dash', P @ M.T + c, N @ M.T, T, False, 1)
        if not far:
            self.box('cabin', 'accent', (0.27, 0.035, 0.02), c, 0.008, M, 1, False)
            self.box('cabin', 'dash', (0.09, 0.08, 0.05), c, 0.02, M, 1, False)
            m.add('cabin', 'dash', *tube([c, c - ax * 0.2], 0.025, 6), False, 1)
        self.driver(-sx, sy, sz, c)
        # floor tub and rear shelf close the view through the windows
        zf, zr = d['z'] - 0.1, self.cabin_end
        wt = self.W * 0.5 - 0.14
        yb = self.TUB_Y
        self.tub(zf, zr, wt, yb, d['y'] - 0.1)

    ENGINE = True               # engine under the front hood, otherwise a luggage tub
    BAY = 0.045                 # room between its walls and the hood

    def engine_bay(self):
        """What you see when the hood is gone."""
        if not self.HOOD or Detail.lod: return
        zr = float(self.base_curve(0.0, 9)[0, 1]) - 0.12
        w = self.W * 0.29
        x = w + 0.12
        xe = lambda z: min(x, float(np.interp(z, self.top._z, self.top._x)) - 0.05)
        # start where the hood is high enough, stay under it everywhere
        roof = lambda z: min(self.deck_y(xe(z) * f, z) for f in (0, 0.25, 0.5, 0.75, 1.0)) - self.BAY
        zf = self.rails[2].zf + 0.24
        while roof(zf) < 0.58 and zf < zr - 0.6: zf += 0.04
        yb = 0.30
        zs = np.linspace(zf, zr, 9)
        tp = np.array([roof(q) for q in zs])
        top = float(tp[2:].min())
        cl = 'under' if self.ENGINE else 'liner'
        def strip(P, n): self.m.add('cabin', cl, *fix_winding(np.array(P, float), np.tile(np.array(n, float), (len(P), 1)), [t for i in range(0, len(P) - 2, 2) for t in ((i, i + 1, i + 3), (i, i + 3, i + 2))]), False, 1)
        for s in (-1, 1): strip([p for q, h in zip(zs, tp) for p in ((s * xe(q), yb, q), (s * xe(q), h, q))], (-s, 0, 0))
        strip([p for q in zs for p in ((-xe(q), yb, q), (xe(q), yb, q))], (0, 1, 0))
        x = xe(zr)
        strip([(-x, yb, zr), (x, yb, zr), (-x, tp[-1], zr), (x, tp[-1], zr)], (0, 0, -1))
        x = xe(zf)
        strip([(-x, yb, zf), (x, yb, zf), (-x, tp[0], zf), (x, tp[0], zf)], (0, 0, 1))
        if not self.ENGINE: return
        L = (zr - zf) * 0.50
        zc = (zf + zr) / 2 + 0.06
        b = lambda cls, size, c, r=0.02, rot=None: self.box('cabin', cls, size, c, r, rot, 1, False)
        b('disc', (0.34, top - yb - 0.12, L), (0, (yb + top - 0.12) / 2, zc), 0.04)
        for s in (-1, 1): b('accent', (0.13, 0.09, L * 0.92), (s * 0.13, top - 0.115, zc), 0.025, rotm('z', -s * 0.5))
        b('chrome', (0.11, 0.05, L * 0.7), (0, top - 0.06, zc), 0.02)
        b('dash', (0.17, 0.17, 0.24), (w - 0.06, top - 0.16, zr - 0.22), 0.015); b('amber', (0.15, 0.13, 0.17), (-w + 0.04, top - 0.14, zr - 0.20), 0.03)
        h = float(tp[0]) - yb - 0.10
        b('trim', (w * 1.7, h, 0.05), (0, yb + h / 2 + 0.02, zf + 0.09), 0.01)
        self.m.add('cabin', 'chrome', *tube([(-0.16, top - 0.10, zc - L * 0.4), (-0.30, top - 0.07, zc - L * 0.55), (-w + 0.10, min(top, float(tp[0])) - 0.14, zf + 0.13)], 0.032, 8), False, 1)

    seat_back = 0.52
    REAR_BENCH = 0
    dash_w = 1.25
    cabin_end = 1.0
    TUB_Y = 0.24                # floor of the cabin
    WELL_Y = 0.16               # how low the wheel wells reach

    def tub(self, zf, zr, w, yb, yt):
        V = np.array([[-w, yb, zf], [w, yb, zf], [w, yb, zr], [-w, yb, zr], [w, yt, zf], [-w, yt, zf], [w, yt, zr], [-w, yt, zr]], float)
        def quad(ids, n): self.m.add('cabin', 'interior', *fix_winding(V[ids], np.tile(np.array(n, float), (4, 1)), [(0, 1, 2), (0, 2, 3)]), False, 1)
        quad([0, 1, 2, 3], [0, 1, 0]); quad([0, 1, 4, 5], [0, 0, 1]); quad([3, 2, 6, 7], [0, 0, -1])
        quad([1, 2, 6, 4], [-1, 0, 0]); quad([0, 3, 7, 5], [1, 0, 0])

    def driver(self, x, sy, sz, wheel):
        m, far = self.m, Detail.lod
        hs = self.seat_back
        sh = np.array([x, sy + hs * 0.88, sz + 0.02])
        self.m.add('cabin', 'suit', *fix_winding(*rbox((0.38, hs * 0.85, 0.22), 0.09, 2 if not far else 1, (x, sy + hs * 0.5, sz - 0.03 + 0.1 * hs), rotm('x', 0.28))), False, 1)
        hc = np.array([x, sy + hs + 0.15, sz + 0.03])
        self.head = hc
        P, N, T = ellipsoid((0.25, 0.27, 0.29), hc, 20 if not far else 8, 13 if not far else 6)
        m.add('cabin', 'helmet', P, N, T, False, 1)
        # visor and stripe: slightly larger patches of the same shape
        def patch(cl, a0, a1, e0, e1, g, n0=9, n1=4):
            if far: n0, n1 = 4, 2
            a, e = np.meshgrid(np.linspace(a0, a1, n0), np.linspace(e0, e1, n1), indexing='ij')
            U = np.stack([np.sin(a) * np.cos(e), np.sin(e), -np.cos(a) * np.cos(e)], 2)
            Q, M, F = grid_mesh(hc + U * (np.array([0.125, 0.135, 0.145]) + g))
            if ((Q - hc) * M).sum() < 0: M = -M
            m.add('cabin', cl, *fix_winding(Q, M, F), False, 1)
        patch('visor', -1.25, 1.25, -0.28, 0.36, 0.004)
        patch('accent', -0.22, 0.22, 0.42, 2.9, 0.003, 3, 9)
        if not far:
            for q in (-1, 1):
                a = sh + [q * 0.19, -0.03, 0]
                e = np.array([x + q * 0.24, sy + hs * 0.45, sz - 0.2])
                h = wheel + [q * 0.15, 0.03, 0.01]
                m.add('cabin', 'suit', *tube([a, (a + e) / 2 + [q * 0.02, 0, 0], e, (e + h) / 2, h], [0.06, 0.055, 0.05, 0.042, 0.035], 7), False, 1)
                m.add('cabin', 'dash', *ellipsoid((0.08, 0.09, 0.08), h, 8, 6), False, 1)

    # spoilers -------------------------------------------------------------------------------------------------
    def spoilers(self): pass

    def edge_strip(self, part, surf, path, profile, cls='paint', sharp=(), ends=True, mirror=True):
        """Strip along a surface curve (domain points), profile in (across, up) where `across` points away from the car centre."""
        P, N = surf.P(path), surf.normal(path)
        T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True)
        A = np.cross(T, N); A /= np.linalg.norm(A, axis=1, keepdims=True)
        if A[0] @ np.array([0, 0, 1.0]) < 0: A = -A
        Q, M, F = sweep(P, (A, N), profile, sharp=sharp)
        self.m.add(part, cls, *fix_winding(Q, M, F), mirror, 0)

    def airfoil(self, chord, thick=0.12, n=9, camber=0.06):
        t = (1 - np.cos(np.linspace(0, math.pi, n))) / 2
        y = 5 * thick * (0.2969 * np.sqrt(t) - 0.126 * t - 0.3516 * t ** 2 + 0.2843 * t ** 3 - 0.1036 * t ** 4)
        c = -camber * 4 * t * (1 - t)
        up = np.stack([(t - 0.5) * chord, (c + y) * chord], 1)
        lo = np.stack([(t - 0.5) * chord, (c - y * 0.9) * chord], 1)
        return np.concatenate([lo[::-1], up[1:]])

    def wing(self, part, z, y, span, chord, aoa, posts, plate, cls, sweep_z=0.0, drop=0.0, foot=None, post_cls=None, second=False, thick=0.12):
        """Rear wing: aerofoil (half span mirrored), end plates and posts that stand on the bodywork."""
        far = Detail.lod
        pr = self.airfoil(chord, thick, 9 if not far else 5)
        c, s = math.cos(aoa), math.sin(aoa)
        pr = np.stack([pr[:, 0] * c + pr[:, 1] * s, -pr[:, 0] * s * -1 + pr[:, 1] * c], 1)
        n = 6 if not far else 3
        x = np.linspace(0, span, n)
        f = (x / span) ** 2
        path = np.stack([x, y - drop * f, z + sweep_z * f], 1)
        A, B = np.tile([0, 0, 1.0], (n, 1)), np.tile([0, 1.0, 0], (n, 1))
        self.m.add(part, cls, *fix_winding(*sweep(path, (A, B), pr, sharp=[len(pr) // 2])), prio=0)
        if second:
            p2 = path + [0, 0.05 + chord * 0.05, chord * 0.52]
            q2 = self.airfoil(chord * 0.32, 0.12, 6)
            a2 = aoa + 0.35
            q2 = np.stack([q2[:, 0] * math.cos(a2) + q2[:, 1] * math.sin(a2), q2[:, 0] * math.sin(a2) + q2[:, 1] * math.cos(a2)], 1)
            self.m.add(part, cls, *fix_winding(*sweep(p2, (A, B), q2, sharp=[len(q2) // 2])), prio=0)
        ze, ye = z + sweep_z, y - drop
        if plate:
            hh, ext = plate
            pl = rpoly([(ze - chord * 0.55, ye - hh * 0.5, 0.02), (ze + chord * 0.62 + ext, ye - hh * 0.62, 0.03), (ze + chord * 0.62 + ext, ye + hh * 0.42, 0.02), (ze - chord * 0.35, ye + hh * 0.3, 0.04)], 3)
            self.m.add(part, cls if far else post_cls or cls, *extrude(pl, 0.014, 0.004, lambda p: np.stack([span + p[:, 2], p[:, 1], p[:, 0]], 1)), prio=0)
        for px, pzf, w0, w1 in posts:
            P0 = foot(px, z + pzf)
            top = np.array([px, y - drop * (px / span) ** 2 - chord * 0.03, z])
            pl = [(P0[2] - w0 / 2, P0[1] - 0.03), (P0[2] + w0 / 2, P0[1] - 0.03), (top[2] + w1 / 2, top[1] + 0.0), (top[2] - w1 / 2, top[1] + 0.0)]
            self.m.add(part, post_cls or 'trim', *extrude(np.array(pl), 0.02, 0.004, lambda p: np.stack([px + p[:, 2], p[:, 1], p[:, 0]], 1)), prio=0)

    def tail_spoilers(self, kinds, t0=3.15):
        """Lip and ducktail that grow out of the rear edge of the deck: (kind, length, height)."""
        s = self.skin
        n = 24 if not Detail.lod else 9
        k = s.K - 2
        S = np.linspace(s.S(t0), s.length, n)
        P = s.P(np.stack([S, np.full(n, float(s.V(k)))], 1))
        T = np.gradient(P, axis=0); T[:, 1] = 0; T /= np.linalg.norm(T, axis=1, keepdims=True)
        T[-1] = [-1, 0, 0]
        O = np.stack([T[:, 2], 0 * S, -T[:, 0]], 1)
        f = smooth(0.0, 0.30, np.linspace(0, 1, n))
        # the strip starts on the deck, so its foot follows the real surface
        for kind, ln, h in kinds:
            pr = []
            for i in range(n):
                q = f[i]
                In = P[i] - O[i] * 0.16
                yi = self.deck_y(In[0], In[2]) - P[i, 1]
                m = P[i] - O[i] * 0.06
                ym = self.deck_y(m[0], m[2]) - P[i, 1]
                pr.append([(-0.16, yi + 0.002), (-0.06, ym + 0.004 + h * 0.28 * q), (ln * q * 0.8 + 0.004, 0.004 + h * q), (ln * q * 0.8 + 0.012, -0.004 + h * q), (ln * q * 0.7 + 0.006, -0.018 + h * q * 0.85), (0.004, -0.045), (-0.02, -0.06)])
            self.m.add('spoiler%d' % kind, 'paint', *top_up(sweep(P, (O, np.tile([0, 1.0, 0], (n, 1))), np.array(pr), sharp=(2, 3)), 3 * n), prio=0)

    def deck_y(self, x, z): return float(self.top.height(np.array([x]), np.array([z]))[0])
    def roof_y(self, x, z): return float(self.roof.height(np.array([x]), np.array([z]))[0])

    # body kits ------------------------------------------------------------------------------------------------
    KIT = dict(lip=0.05, skirt=0.03, diff=(0.42, 0.26), lipcls='trim', over=0.055, reach=0.13, canard=True)

    def bottom_path(self, t0, t1, n):
        s = self.skin
        S = np.linspace(s.S(t0), s.S(t1), n)
        P = s.P(np.stack([S, np.zeros(n)], 1))
        T = np.gradient(P, axis=0); T[:, 1] = 0; T /= np.linalg.norm(T, axis=1, keepdims=True)
        O = np.stack([T[:, 2], np.zeros(n), -T[:, 0]], 1)
        return P, O

    def blade(self, part, P, O, pr, cls, sharp=(), taper=None, prio=0):
        B = np.tile([0, 1.0, 0], (len(P), 1))
        pr = np.asarray(pr, float)
        q = np.tile(pr, (len(P), 1, 1))
        if taper is not None: q[:, :, 0] *= taper[:, None]
        self.m.add(part, cls, *fix_winding(*sweep(P, (O, B), q, sharp=sharp)), prio=prio)

    def kits(self):
        far = Detail.lod
        s = self.skin
        o = self.KIT
        zf, zr = self.za
        rr = self.axle(zr)[1]
        for k in (1, 2):
            part = 'kit%d' % k
            g = 1.0 if k == 1 else 1.55
            # front splitter: a flat blade with an upright lip
            t1 = float(s.T(self.sz(s, zf - self.ra * 0.93, 0.0, 0.2, 3.9)))
            P, O = self.bottom_path(0, t1, 22 if not far else 8)
            l = o['lip'] * g
            pr = [(-0.10, -0.016), (l - 0.006, -0.016), (l, -0.010), (l, 0.0), (l - 0.006, 0.006), (0.02, 0.012), (0.0, 0.05)]
            self.blade(part, P, O, pr, o['lipcls'], sharp=(1, 4), taper=None)
            # side skirts
            z0, z1 = zf + self.ra * 0.93, zr - rr * 0.93
            ta, tb = float(s.T(self.sz(s, z0, 0.0))), float(s.T(self.sz(s, z1, 0.0)))
            P, O = self.bottom_path(ta, tb, 12 if not far else 4)
            if o['skirt'] is not None:
                w = o['skirt'] * g + self.SKIRT_X
                pr = [(-0.08, -0.03), (w + 0.03, -0.03), (w + 0.036, -0.02), (w + 0.026, 0.012), (w * 0.6 + 0.01, 0.05), (0.018, 0.085)]
                self.blade(part, P, O, pr, 'paint' if k == 2 and o.get('skirtpaint', True) else o['lipcls'], sharp=(1, 3))
            # diffuser
            wd, dl = o['diff']
            zt = self.rails[0].zr
            yb = float(self.rails[0].y(zt))
            pts = np.array([[0, yb - 0.035, zt - dl], [0, yb + 0.01, zt + 0.035]])
            n = 3
            tilt = rotm('x', -math.atan2(0.045, dl))
            self.box(part, 'carbon' if k == 2 else 'trim', (wd * 2, 0.018, dl + 0.05), (0, yb - 0.012, zt - dl / 2 + 0.02), 0.006, tilt, 1, False, 0)
            if not far:
                for fx in (0.0, 0.33, 0.66, 0.98) if k == 2 else (0.0, 0.45, 0.9):
                    pl = np.array([(zt - dl, yb - 0.02), (zt + 0.03, yb - 0.075), (zt + 0.045, yb - 0.02), (zt + 0.03, yb + 0.035), (zt - dl, yb + 0.01)])
                    self.m.add(part, 'trim', *extrude(pl, 0.012, 0.003, lambda p, fx=fx: np.stack([fx * wd + p[:, 2], p[:, 1], p[:, 0]], 1)), mirror=fx > 0, prio=0)
            if o['canard'] and not far:
                for i in range(k):
                    y = float(self.rails[1].y(-9)) if False else yb + 0.1 + i * 0.09
                    self.canard(part, y)
        self.overfenders('kit2')

    def canard(self, part, y):
        s = self.skin
        n = 7
        t = np.linspace(1.15, 1.85, n)
        P = np.array([s.P(np.array([[float(s.S(q)), self.vy(s, float(s.S(q)), y + 0.05 * (q - 1.15))]]))[0] for q in t])
        T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True)
        O = np.stack([T[:, 2], 0 * t, -T[:, 0]], 1); O /= np.linalg.norm(O, axis=1, keepdims=True)
        w = 0.055 * np.sin(np.linspace(0.45, 2.2, n))
        pr = np.array([[(-0.01, -0.004), (q, 0.004), (q, 0.010), (-0.01, 0.006)] for q in w])
        self.m.add(part, 'carbon', *fix_winding(*sweep(P, (O, np.tile([0, 1.0, 0], (n, 1))), pr, sharp=(1, 2))), prio=0)

    def overfenders(self, part):
        """Bolt-on wide arches that sit on the bodywork."""
        far = Detail.lod
        s = self.skin
        o = self.KIT
        out, reach = o['over'], o['reach']
        for zi, z in enumerate(self.za):
            R, ra = self.axle(z)
            n = 27 if not far else 11
            yb = float(self.rails[0].y(z)) + 0.03
            a0 = math.asin(max(-0.95, min(0.9, (yb - R) / (ra + reach * 0.5))))
            a = np.linspace(a0, math.pi - a0, n)
            prof = [(1.0, 0.0), (0.97, 0.012), (0.70, 0.30), (0.40, 0.66), (0.14, 0.93), (0.05, 1.0), (0.0, 1.0), (-0.03, 0.95), (-0.03, 0.2)]
            if far: prof = [prof[i] for i in (0, 2, 4, 6, 8)]
            grid = np.zeros((n, len(prof), 3))
            # each station leaves the body where the fender starts and runs out to a plane parallel to the wheel
            ends = np.clip(np.minimum(np.arange(n), n - 1 - np.arange(n)) / (n * 0.16), 0, 1)
            wide = 0.72 + 0.28 * ends
            for j, (q, h) in enumerate(prof):
                rr = ra - 0.004 + reach * wide * max(q, 0) + min(q, 0) * 0.1
                p = np.stack([z + rr * np.cos(a), R + rr * np.sin(a)], 1)
                p[:, 1] = np.minimum(p[:, 1], self.ytop(p[:, 0]) - 0.045)
                D = s.inv('zy', p, (s.S(1.02), s.S(3.98), 0, s.height * 0.999))
                X = s.P(D)
                xb = X[:, 0]
                if j == 0: xref = xb.copy()
                grid[:, j] = np.stack([np.where(h <= 0.02, xb + (0.002 if h > 0 else -0.006), 0), p[:, 1], p[:, 0]], 1)
                if h > 0.02: grid[:, j, 0] = xb * (1 - 1) + (self._over_x(zi) - 0.004 * 0) * 0 + (xref + (self._over_x(zi) - xref) * h)
            Q, N, T = grid_mesh(grid)
            Q, N, T = fix_winding(Q, N, T)
            if (N[:, 0]).sum() < 0: N, T = -N, T[:, ::-1]
            self.m.add(part, 'paint', Q, N, T, prio=0)
            if not far:
                for ai in np.linspace(a0 + 0.35, math.pi - a0 - 0.35, 6):
                    rr = ra + reach * 0.8
                    p = np.array([[z + rr * math.cos(ai), R + rr * math.sin(ai)]])
                    p[:, 1] = np.minimum(p[:, 1], self.ytop(p[:, 0]) - 0.07)
                    P, Nn = self.at(s, s.inv('zy', p, (s.S(1.02), s.S(3.98), 0, s.height * 0.999))[0])
                    x = P[0] + (self._over_x(zi) - P[0]) * 0.2
                    self.dome(part, 'trim', (x + 0.004, P[1], P[2]), (1, 0.15, 0), 0.011, 0.007, 7, rings=2)

    def _over_x(self, i):
        """Outer face of the wide arches."""
        return self.arch_x(i) + self.KIT['over']

    def arch_x(self, i):
        """Width of the body at the shoulders of the arch; the tyres line up with it."""
        R, ra = self.axle(self.za[i])
        q = ra * 0.74
        return max(float(np.mean([self.on_side(self.za[i] + d, R + q)[0][0] for d in (-q, q)])), self.on_side(self.za[i], R + ra + 0.01)[0][0])

    # ------------------------------------------------------------------------------------------------ meta
    def meta(self):
        x = self.arch_x(0), self.arch_x(1)
        o = dict(L=self.L, W=self.W, H=self.H, WB=self.WB, R=self.R)
        kx, k, Y, Z = getattr(self, 'warped', (1, 1, lambda y: y, lambda z: z))
        if self.TARGET: o.update(self.TARGET)
        ty = self.TYRE * k
        rw = (1, self.REAR_WHEEL)
        track = [2 * (v * kx - self.SINK - ty * w / 2) for v, w in zip(x, rw)]
        wide = [2 * ((self._over_x(i)) * kx - 0.012 - ty * rw[i] * 0.5 * 1.18) for i in (0, 1)]
        if self.REAR_WHEEL != 1: self.extra['rearWheel'] = self.REAR_WHEEL
        z0 = np.linspace(-self.L / 2, self.L / 2, 200)
        z = np.linspace(-o['L'] / 2, o['L'] / 2, 33)
        sh = np.interp(z, Z(z0), Y(self.shoulder(z0)))
        rd = self.ROUNDEL
        fl = lambda v: round(float(v), 4)
        return {
            'name': self.name, 'length': o['L'], 'width': o['W'], 'height': o['H'], 'wheelbase': o['WB'], 'wheelRadius': o['R'],
            'tyre': fl(ty), 'track': [fl(v) for v in track], 'trackWide': [fl(v) for v in wide],
            'anchors': {a: [[fl(c) for c in p] for p in v] for a, v in self.anchors.items()},
            'shoulder': [fl(q) for q in sh], 'head': [fl(q) for q in self.head],
            'stockRim': self.STOCK_RIM, 'lowTyre': self.LOW, 'roundel': [fl(Z(rd[0])), fl(Y(rd[1])), fl(rd[2] * min(k, kx))],
            'roofZ': fl(Z(self.ROOF_Z)), 'hoodEnd': fl(Z(self.HOOD_END)), 'colors': self.COLORS, **self.extra,
        }

    COLORS = {}                 # class -> colour overrides for this car
    STOCK_RIM = 0               # 0 steel, 1 phone dial, 2 mag, 3 multi spoke
    LOW = False                 # low profile tyres
    ROUNDEL = (-0.1, 0.60, 0.21)
    ROOF_Z = 0.4
    HOOD_END = -0.6
    def shoulder(self, z): return self.rails[-3].y(z)
