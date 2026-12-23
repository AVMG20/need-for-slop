"""Small CAD kernel for the car bodies.

A body is a skin over a few rails (3D curves that run from the nose around the corner, along the side and around the tail).
Every section is a polyline through the rails with rounded corners, so character lines stay crisp and everything in between
is clean. Panels, lamps and arches are trimmed out of that skin with a constrained triangulation; positions and normals are
always evaluated on the exact surface, so reflections never get lumpy.

Axes: x right, y up, z backwards (the car looks at -z). Only the right half is modelled; `Mesh` mirrors it.
"""
import math
import numpy as np
from mathutils import Vector
from mathutils.geometry import delaunay_2d_cdt

# ---------------------------------------------------------------------------------------------------------- classes
CLS = ['paint', 'trim', 'gap', 'chrome', 'rubber', 'head', 'tail', 'reverse', 'amber', 'interior', 'seat', 'seat2', 'helmet',
       'suit', 'carbon', 'grille', 'plate', 'housing', 'rim', 'rimdark', 'disc', 'caliper', 'under', 'mirror', 'paint2',
       'exhaust', 'sirenR', 'sirenB', 'white', 'cargo', 'drl', 'dash', 'taildark', 'glass', 'liner', 'accent', 'visor', 'skin',
       'hub', 'badge']
CI = {n: i for i, n in enumerate(CLS)}


def hinge(t, r):
    """Integral of a smooth 0..1 step of half width r: a straight-to-straight bend without curvature jumps."""
    q = np.clip((t + r) / (2 * r), 0, 1)
    return np.where(t >= r, t, 2 * r * (q ** 3 - q ** 4 / 2))


def smooth(a, b, x):
    q = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1)
    return q * q * (3 - 2 * q)


class Line:
    """Rounded polyline y(x): straight lines with a radius at every knot. pts = (x, y[, r])."""

    def __init__(self, pts, r=0.12):
        self.x = [p[0] for p in pts]
        self.y = [p[1] for p in pts]
        n = len(pts)
        self.m = [(self.y[i + 1] - self.y[i]) / (self.x[i + 1] - self.x[i]) for i in range(n - 1)]
        self.r = []
        for i in range(1, n - 1):
            want = pts[i][2] if len(pts[i]) > 2 else r
            lim = 0.999 * min(self.x[i] - self.x[i - 1] if i == 1 else (self.x[i] - self.x[i - 1]) / 2,
                              self.x[i + 1] - self.x[i] if i == n - 2 else (self.x[i + 1] - self.x[i]) / 2)
            self.r.append(max(1e-4, min(want, lim)))

    def __call__(self, x):
        x = np.asarray(x, float)
        y = self.y[0] + self.m[0] * (x - self.x[0])
        for i in range(1, len(self.x) - 1):
            y = y + (self.m[i] - self.m[i - 1]) * hinge(x - self.x[i], self.r[i - 1])
        return y

    def shift(self, d):
        return Shift(self, d)


class Shift:
    def __init__(self, f, d): self.f, self.d = f, d
    def __call__(self, x): return self.f(x) + self.d


def line(v, r=0.12):
    if callable(v): return v
    if isinstance(v, (int, float)): return lambda x: np.zeros_like(np.asarray(x, float)) + v
    return Line(v, r)


# ---------------------------------------------------------------------------------------------------------- rails
class Rail:
    """Half outline in plan: front face (t 0..1), front corner (1..2), side (2..3), rear corner (3..4), rear face (4..5)."""

    def __init__(self, zf, zr, hw, y, bf=0.08, br=0.06, cf=(0.25, 0.25), cr=(0.2, 0.2), pf=2.2, pr=2.2, k=0.62):
        self.zf, self.zr, self.bf, self.br, self.cf, self.cr, self.pf, self.pr, self.k = zf, zr, bf, br, cf, cr, pf, pr, k
        self.hw, self.y = line(hw), y if callable(y) and getattr(y, 'xz', False) else line(y)

    def _corner(self, q, zc, X, front, c):
        # cubic from the face at x = X - cx to the side at z = zc +- cz
        s = 1 if front else -1
        b, p, z0 = (self.bf, self.pf, self.zf) if front else (self.br, self.pr, self.zr)
        x0 = X - c[0]
        P0 = np.array([x0, z0 + s * b * (x0 / X) ** p])
        T0 = np.array([1, s * b * p * (x0 / X) ** (p - 1) / X])
        z3 = zc + s * c[1]
        x3 = float(self.hw(z3))
        d3 = float(self.hw(z3 + 1e-3) - self.hw(z3 - 1e-3)) / 2e-3
        P3 = np.array([x3, z3])
        P1 = P0 + T0 * c[0] * self.k
        P2 = P3 - np.array([d3, 1.0]) * s * c[1] * self.k
        q = q[:, None]
        r = (1 - q) ** 3 * P0 + 3 * (1 - q) ** 2 * q * P1 + 3 * (1 - q) * q ** 2 * P2 + q ** 3 * P3
        return r[:, 0], r[:, 1]

    def __call__(self, t):
        t = np.asarray(t, float)
        x, z = np.zeros_like(t), np.zeros_like(t)
        zfc, zrc = self.zf + self.bf, self.zr - self.br
        XF, XR = float(self.hw(zfc)), float(self.hw(zrc))
        m = t <= 1
        x[m] = t[m] * (XF - self.cf[0]); z[m] = self.zf + self.bf * (np.abs(x[m]) / XF) ** self.pf
        m = (t > 1) & (t < 2)
        if m.any(): x[m], z[m] = self._corner(t[m] - 1, zfc, XF, True, self.cf)
        m = (t >= 2) & (t <= 3)
        z2, z3 = zfc + self.cf[1], zrc - self.cr[1]
        z[m] = z2 + (z3 - z2) * (t[m] - 2); x[m] = self.hw(z[m])
        m = (t > 3) & (t < 4)
        if m.any(): x[m], z[m] = self._corner(4 - t[m], zrc, XR, False, self.cr)
        m = t >= 4
        x[m] = (5 - t[m]) * (XR - self.cr[0]); z[m] = self.zr - self.br * (np.abs(x[m]) / XR) ** self.pr
        y = self.y(x, z) if getattr(self.y, 'xz', False) else self.y(z)
        return np.stack([x, y, z], 1)

    def variant(self, dz_front=0.0, dz_rear=0.0, inset=0.0, y=None, **kw):
        """Copy of this rail pushed inwards / raised."""
        hw = self.hw
        r = Rail(self.zf + dz_front, self.zr - dz_rear, (lambda f, d: (lambda z: f(z) - d))(hw, inset) if not callable(inset) else (lambda f, d: (lambda z: f(z) - d(z)))(hw, inset),
                 self.y if y is None else y, self.bf, self.br, self.cf, self.cr, self.pf, self.pr, self.k)
        for a, v in kw.items(): setattr(r, a, v)
        return r


# ---------------------------------------------------------------------------------------------------------- surfaces
class Surf:
    dom_scale = (1.0, 1.0)      # how the domain is stretched while it is triangulated

    def normal(self, uv):
        e = self.eps
        uv = np.asarray(uv, float)
        du, dv = np.array([e[0], 0]), np.array([0, e[1]])
        Pu = self.P(uv + du) - self.P(uv - du)
        Pv = self.P(uv + dv) - self.P(uv - dv)
        n = np.cross(Pv, Pu)
        return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)

    def metric(self, uv):
        e = self.eps
        du, dv = np.array([e[0], 0]), np.array([0, e[1]])
        a = np.linalg.norm(self.P(uv + du) - self.P(uv - du), axis=1) / (2 * e[0])
        b = np.linalg.norm(self.P(uv + dv) - self.P(uv - dv), axis=1) / (2 * e[1])
        return np.maximum(a, 0.35), np.maximum(b, 0.35)

    def _dense(self):
        if not hasattr(self, '_G'):
            U, V = self.dense_axes()
            uu, vv = np.meshgrid(U, V, indexing='ij')
            self._Guv = np.stack([uu.ravel(), vv.ravel()], 1)
            self._G = self.P(self._Guv)
        return self._Guv, self._G

    def inv(self, view, pts, lim=None):
        """Domain coordinates of points given in a projection: 'zy' side, 'xy' front/rear, 'xz' top. lim = (u0, u1, v0, v1)."""
        ax = {'zy': (2, 1), 'xy': (0, 1), 'xz': (0, 2)}[view]
        pts = np.asarray(pts, float)
        Guv, G = self._dense()
        if lim is not None:
            m = (Guv[:, 0] >= lim[0]) & (Guv[:, 0] <= lim[1]) & (Guv[:, 1] >= lim[2]) & (Guv[:, 1] <= lim[3])
            Guv, G = Guv[m], G[m]
        g = G[:, ax]
        out = np.zeros((len(pts), 2))
        for i, p in enumerate(pts):
            out[i] = Guv[np.argmin(((g - p) ** 2).sum(1))]
        e = self.eps
        du, dv = np.array([e[0], 0]), np.array([0, e[1]])
        for _ in range(12):
            F = self.P(out)[:, ax] - pts
            Ju = (self.P(out + du) - self.P(out - du))[:, ax] / (2 * e[0])
            Jv = (self.P(out + dv) - self.P(out - dv))[:, ax] / (2 * e[1])
            det = Ju[:, 0] * Jv[:, 1] - Ju[:, 1] * Jv[:, 0]
            det = np.where(np.abs(det) < 1e-5, 1e-5, det)
            su = (F[:, 0] * Jv[:, 1] - F[:, 1] * Jv[:, 0]) / det
            sv = (Ju[:, 0] * F[:, 1] - Ju[:, 1] * F[:, 0]) / det
            lu, lv = self.step
            out[:, 0] -= np.clip(su, -lu, lu); out[:, 1] -= np.clip(sv, -lv, lv)
        return out


class Skin(Surf):
    """Skin over rails. Domain (S, V) in metres: S along the outline of the reference rail, V up the section."""

    def __init__(self, rails, radii, ref=None, tail_shift=None):
        self.rails, self.radii = rails, radii
        self.post = []
        K = len(rails)
        ref = K // 2 if ref is None else ref
        tt = np.linspace(0, 5, 2501)
        P = rails[ref](tt)
        self._t = tt
        self._s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))])
        self.length = self._s[-1]
        ts = np.linspace(0.3, 4.7, 60)
        R = [r(ts) for r in rails]
        self._v = np.concatenate([[0], np.cumsum([np.linalg.norm(R[i + 1] - R[i], axis=1).mean() for i in range(K - 1)])])
        self.height = self._v[-1]
        self.eps = (1.5e-3, 0.6e-3)
        self.step = (0.08, 0.05)
        self.K = K

    def S(self, t): return np.interp(t, self._t, self._s)
    def T(self, s): return np.interp(s, self._s, self._t)

    def V(self, k):
        k = np.asarray(k, float)
        return np.where(k < 0, k * self._v[1], np.interp(k, np.arange(self.K), self._v))

    def unV(self, v):
        v = np.asarray(v, float)
        return np.where(v < 0, v / self._v[1], np.interp(v, self._v, np.arange(self.K)))

    def dense_axes(self):
        return self.S(np.linspace(0, 5, 501)), self.V(np.linspace(0, self.K - 1, 40 * (self.K - 1) + 1))

    def radius(self, k, t):
        r = self.radii[k]
        if isinstance(r, (int, float)): return np.full(len(t), float(r))
        f, s, b = r
        w1, w2 = smooth(0.9, 2.05, t), smooth(2.95, 4.1, t)
        return f + (s - f) * w1 + (b - s) * w2

    def P(self, uv):
        s, v = uv[:, 0], uv[:, 1]
        neg, over = s < 0, s > self.length
        s = np.where(neg, -s, np.where(over, 2 * self.length - s, s))
        t = self.T(s)
        k = self.unV(v)
        K = self.K
        R = np.stack([r(t) for r in self.rails], 1)          # n, K, 3
        D = np.maximum(np.linalg.norm(np.diff(R, axis=1), axis=2), 1e-6)
        rad = [np.zeros(len(t))] + [self.radius(i, t) for i in range(1, K - 1)] + [np.zeros(len(t))]
        seg = np.clip(np.floor(k), 0, K - 2).astype(int)
        f = k - seg
        n = np.arange(len(t))
        rad = np.stack(rad, 1)
        a = np.minimum(rad[n, seg] / D[n, seg], 0.49)
        e = np.minimum(rad[n, seg + 1] / D[n, seg], 0.49)
        w = 0.3
        f0, f1 = np.where(seg > 0, w, 0.0), np.where(seg < K - 2, 1 - w, 1.0)
        A, B = R[n, seg], R[n, seg + 1]
        fr = a + (1 - e - a) * (f - f0) / (f1 - f0)
        out = A + (B - A) * fr[:, None]
        lo, hi = (f < f0), (f > f1)
        for m, c, q in ((lo, seg, 0.5 + 0.5 * f / w), (hi, seg + 1, 0.5 * (f - (1 - w)) / w)):
            if not m.any(): continue
            i, cc, qq = n[m], c[m], q[m][:, None]
            C = R[i, cc]
            pa = np.minimum(rad[i, cc] / D[i, cc - 1], 0.49)[:, None]
            pb = np.minimum(rad[i, cc] / D[i, cc], 0.49)[:, None]
            X, Y = C + (R[i, cc - 1] - C) * pa, C + (R[i, cc + 1] - C) * pb
            out[m] = (1 - qq) ** 2 * X + 2 * qq * (1 - qq) * C + qq ** 2 * Y
        for fn in self.post: out = fn(out, t)
        out[:, 0] = np.where(neg | over, -out[:, 0], out[:, 0])
        return out

    def rows(self, corner=4, straight=0.09):
        """Row heights that follow the rounded corners."""
        k = []
        for i in range(self.K - 1):
            L = self._v[i + 1] - self._v[i]
            a, b = (0.3 if i > 0 else 0.0), (0.7 if i < self.K - 2 else 1.0)
            n = max(1, int(round(L * 0.7 / straight)))
            k += list(np.linspace(a, b, n + 1) + i)
        for i in range(1, self.K - 1): k += list(i + np.linspace(-0.3, 0.3, corner + 1)[1:-1])
        return self.V(np.array(sorted(set(np.round(k, 5)))))

    def cols(self, side=0.1, face=0.1, corner=8):
        S1, S2, S3, S4, S5 = self.S(1), self.S(2), self.S(3), self.S(4), self.S(5)
        c = [np.linspace(0, S1, max(2, int(S1 / face)) + 1), self.S(np.linspace(1, 2, corner + 1)),
             np.linspace(S2, S3, max(2, int((S3 - S2) / side)) + 1), self.S(np.linspace(3, 4, corner + 1)), np.linspace(S4, S5, max(2, int((S5 - S4) / face)) + 1)]
        return np.unique(np.round(np.concatenate(c), 5))

    def bounds(self, cols, rows):
        a, h = self.length, self.height
        return np.array([(s, 0.0) for s in cols] + [(a, v) for v in rows[1:-1]] + [(s, h) for s in cols[::-1]] + [(0.0, v) for v in rows[1:-1][::-1]])

    def edge_curve(self, cols):
        return self.P(np.stack([cols, np.full(len(cols), self.height)], 1))


class Top(Surf):
    """Height field over the inner top edge of a skin (hood, deck, roof). Domain (x, z)."""

    def __init__(self, skin, crown, ramp=(0.35, 0.25), bumps=()):
        self.skin, self.crown, self.ramp, self.bumps = skin, line(crown), ramp, list(bumps)
        E = skin.edge_curve(np.linspace(0, skin.length, 3001))
        self.E = E
        i0, i1 = np.argmin(E[:, 2]), np.argmax(E[:, 2])
        self._z = np.maximum.accumulate(E[:, 2])
        self._x, self._y = E[:, 0], E[:, 1]
        o = np.argsort(E[:, 0][:1500]) if False else None
        half = np.argmax(E[:, 0])
        self._fx, self._fz = np.maximum.accumulate(E[:half + 1, 0]), E[:half + 1, 2]
        b = E[half:][::-1]
        self._bx, self._bz = np.maximum.accumulate(b[:, 0]), b[:, 2]
        self.eps = (0.8e-3, 0.8e-3)
        self.step = (0.05, 0.05)
        self.z0, self.z1 = E[0, 2], E[-1, 2]

    def height(self, x, z):
        x = np.abs(x)
        xe = np.maximum(np.interp(z, self._z + np.arange(len(self._z)) * 1e-9, self._x), 0.05)
        ye = np.interp(z, self._z + np.arange(len(self._z)) * 1e-9, self._y)
        d0 = np.maximum(z - np.interp(x, self._fx, self._fz), 0)
        d1 = np.maximum(np.interp(x, self._bx, self._bz) - z, 0)
        k = (1 - (1 - np.minimum(d0 / self.ramp[0], 1)) ** 2) * (1 - (1 - np.minimum(d1 / self.ramp[1], 1)) ** 2)
        y = ye + self.crown(z) * k * (1 - np.minimum(x / xe, 1.3) ** 2)
        for b in self.bumps: y = y + b(x, z)
        return y

    def P(self, uv):
        x, z = uv[:, 0], uv[:, 1]
        return np.stack([x, self.height(x, z), z], 1)

    def normal(self, uv):
        x, z = uv[:, 0], uv[:, 1]
        e = 1.5e-3
        n = np.stack([-(self.height(x + e, z) - self.height(x - e, z)) / (2 * e), np.ones(len(x)), -(self.height(x, z + e) - self.height(x, z - e)) / (2 * e)], 1)
        return n / np.linalg.norm(n, axis=1, keepdims=True)

    def dense_axes(self):
        return np.linspace(0, self._x.max(), 80), np.linspace(self.z0, self.z1, 200)

    def bounds(self, cols):
        E = self.skin.edge_curve(cols)
        n = max(2, int((self.z1 - self.z0) / 0.12))
        return np.concatenate([E[:, [0, 2]], np.stack([np.zeros(n - 1), np.linspace(self.z1, self.z0, n + 1)[1:-1]], 1)])


# ---------------------------------------------------------------------------------------------------------- 2D helpers
def rpoly(pts, seg=5, closed=True):
    """Polygon with rounded corners. pts = (a, b[, r])."""
    n, out = len(pts), []
    for i, p in enumerate(pts):
        r = p[2] if len(p) > 2 else 0
        P = np.array(p[:2], float)
        if r <= 0 or (not closed and i in (0, n - 1)): out.append(P); continue
        A, B = np.array(pts[i - 1][:2], float), np.array(pts[(i + 1) % n][:2], float)
        u, w = A - P, B - P
        lu, lw = np.linalg.norm(u), np.linalg.norm(w)
        u, w = u / lu, w / lw
        ang = math.acos(max(-1, min(1, float(u @ w))))
        if ang > math.pi - 0.02: out.append(P); continue
        d = min(r / math.tan(ang / 2), lu * 0.48, lw * 0.48)
        a, b = P + u * d, P + w * d
        k = (1 - (4 / 3) * math.tan((math.pi - ang) / 4) * math.tan(ang / 2)) if ang > 1e-3 else 0.45
        c1, c2 = P + u * d * k, P + w * d * k
        for q in np.linspace(0, 1, seg + 1): out.append((1 - q) ** 3 * a + 3 * (1 - q) ** 2 * q * c1 + 3 * (1 - q) * q * q * c2 + q ** 3 * b)
    return np.array(out)


def circle(c, r, n=24, ry=None, a0=0.0, a1=2 * math.pi):
    a = np.linspace(a0, a1, n, endpoint=abs(a1 - a0) < 6.28)
    return np.stack([c[0] + r * np.cos(a), c[1] + (r if ry is None else ry) * np.sin(a)], 1)


def resample(poly, step, closed=True):
    out = []
    n = len(poly)
    for i in range(n if closed else n - 1):
        a, b = poly[i], poly[(i + 1) % n]
        k = max(1, int(math.ceil(np.linalg.norm(b - a) / step - 0.2)))
        for j in range(k): out.append(a + (b - a) * j / k)
    if not closed: out.append(poly[-1])
    return np.array(out)


def simplify(poly, tol):
    """Closed polygon without the points that lie on (nearly) straight runs."""
    n = len(poly)
    if n < 6: return poly
    a = int(np.argmax(((poly - poly[0]) ** 2).sum(1)))
    keep = np.zeros(n + 1, bool); keep[[0, a, n]] = True
    q = np.concatenate([poly, poly[:1]])
    stack = [(0, a), (a, n)]
    while stack:
        i, j = stack.pop()
        if j - i < 2: continue
        d = q[j] - q[i]; L = np.linalg.norm(d)
        r = q[i + 1:j] - q[i]
        e = np.abs(r[:, 0] * d[1] - r[:, 1] * d[0]) / L if L > 1e-9 else np.linalg.norm(r, axis=1)
        k = int(np.argmax(e))
        if e[k] > tol: keep[i + 1 + k] = True; stack += [(i, i + 1 + k), (i + 1 + k, j)]
    return q[:-1][keep[:-1]]


def inside(poly, p):
    x, y = p[:, 0], p[:, 1]
    r = np.zeros(len(p), bool)
    a = poly
    b = np.roll(poly, -1, 0)
    for (x0, y0), (x1, y1) in zip(a, b):
        if y0 == y1: continue
        m = (y0 > y) != (y1 > y)
        r[m] ^= x[m] < (x1 - x0) * (y[m] - y0) / (y1 - y0) + x0
    return r


def area(poly):
    x, y = poly[:, 0], poly[:, 1]
    return 0.5 * float(np.sum(x * np.roll(y, -1) - np.roll(x, -1) * y))


def offset_poly(surf, poly, d):
    """Moves a closed domain polygon outwards by d metres measured on the surface."""
    if d == 0: return poly
    s = 1 if area(poly) > 0 else -1
    a, b = surf.metric(poly)
    e1 = poly - np.roll(poly, 1, 0)
    e2 = np.roll(poly, -1, 0) - poly
    def nrm(e):
        q = np.stack([e[:, 0] * a, e[:, 1] * b], 1)
        q /= np.maximum(np.linalg.norm(q, axis=1, keepdims=True), 1e-9)
        return np.stack([q[:, 1], -q[:, 0]], 1) * s
    n1, n2 = nrm(e1), nrm(e2)
    m = n1 + n2
    m /= np.maximum((m * n1).sum(1, keepdims=True), 0.35)
    m *= np.minimum(1, 2.0 / np.maximum(np.linalg.norm(m, axis=1, keepdims=True), 1e-9))
    return poly + np.stack([m[:, 0] / a, m[:, 1] / b], 1) * d


# ---------------------------------------------------------------------------------------------------------- mesh store
class Mesh:
    """Collects triangles per part. mirror=True adds the left side as well ('R' parts become 'L' parts)."""

    def __init__(self):
        self.parts = {}

    def add(self, part, cls, P, N, tris, mirror=True, prio=0):
        if len(tris) == 0: return
        P, N, tris = np.asarray(P, float), np.asarray(N, float), np.asarray(tris, int)
        c = np.full(len(P), CI[cls]) if isinstance(cls, str) else np.asarray(cls)
        self.parts.setdefault(part, []).append((prio, P, N, c, tris))
        if mirror:
            m = np.array([-1.0, 1, 1])
            q = part[:-1] + 'L' if part in ('doorR', 'mirrorR', 'glassdoorR', 'popR') else part
            self.parts.setdefault(q, []).append((prio, P * m, N * m, c, tris[:, ::-1]))

    def merged(self, part, extra=()):
        lst = sorted(self.parts.get(part, []) + list(extra), key=lambda e: e[0])
        Ps, Ns, Cs, Ts, o, hull = [], [], [], [], 0, 0
        for pr, P, N, c, t in lst:
            Ps.append(P); Ns.append(N); Cs.append(c); Ts.append(t + o); o += len(P)
            if pr == 0: hull += len(t)
        return np.concatenate(Ps), np.concatenate(Ns), np.concatenate(Cs), np.concatenate(Ts), hull

    def tris(self, part): return sum(len(e[4]) for e in self.parts.get(part, []))


class Cut:
    """Something trimmed into a surface: a panel (gap > 0), a hole, an inlay (depth) or just another colour."""

    def __init__(self, poly, panel=None, cls=None, depth=None, gap=0.0, hole=False, wall=0.018, wallcls='gap', roll=0.002, step=0.085, pts=None, only=None):
        self.poly, self.panel, self.cls, self.depth, self.gap, self.hole = np.asarray(poly, float), panel, cls, depth, gap, hole
        self.wall, self.wallcls, self.roll, self.step, self.pts, self.only = wall, wallcls, roll, step, pts, only


class Detail:
    """Level of detail switch: 0 near, 1 far."""
    lod = 0


def trim_surface(mesh, surf, bounds, lattice, cuts, panel, cls='paint', dmin=0.012, mirror=True, offset=0.0, extra_pts=None, prio=0, skip_bounds_wall=True):
    """Triangulates `surf` inside `bounds`, applies the cuts in order and stores the pieces in `mesh`."""
    far = Detail.lod > 0
    rings, curves = [], [bounds]
    for c in cuts:
        poly = simplify(c.poly, (0.0007, 0.004, 0.008)[Detail.lod])
        if far:
            inner = outer = resample(poly, c.step * 3.5)
        elif c.gap > 0:
            p = resample(poly, c.step)
            inner, outer = offset_poly(surf, p, -c.gap), offset_poly(surf, p, c.gap)
        else:
            inner = outer = resample(poly, c.step)
        rings.append((c, inner, outer))
        curves.append(inner)
        if outer is not inner: curves.append(outer)
    pts = [c for c in curves]
    fixed = np.concatenate(pts)
    lat = [np.asarray(q, float) for q in (extra_pts if isinstance(extra_pts, list) else [extra_pts] if extra_pts is not None else []) if len(q)] + [np.asarray(lattice, float)]
    lo, hi = bounds.min(0), bounds.max(0)
    keep = np.zeros((0, 2))
    dm = dmin * (1.6 if far else 1)
    sc = np.array(surf.dom_scale)
    # points on constraint segments count as fixed too
    dense_fixed = np.concatenate([resample(c, dm * 1.2) for c in curves])
    dense_fixed = dense_fixed[(dense_fixed > lo - 0.1).all(1) & (dense_fixed < hi + 0.1).all(1)]
    for li, L in enumerate(lat):
        L = L[inside(bounds, L)]
        ref = np.concatenate([dense_fixed, keep])
        ok = np.ones(len(L), bool)
        for i in range(0, len(L), 400):
            d = (((L[i:i + 400, None, :] - ref[None]) * sc) ** 2).sum(2)
            ok[i:i + 400] = d.min(1) > (dm if li < len(lat) - 1 else dm * 1.7) ** 2
        keep = np.concatenate([keep, L[ok]])
    verts = [Vector((float(a), float(b))) for a, b in np.concatenate([fixed, keep]) * sc]
    edges, o = [], 0
    for c in curves:
        n = len(c)
        edges += [(o + i, o + (i + 1) % n) for i in range(n)]
        o += n
    vo, eo, fo, *_ = delaunay_2d_cdt(verts, edges, [], 0, 1e-6, False)
    V = np.array([(v.x, v.y) for v in vo]) / sc
    F = np.array([f for f in fo if len(f) == 3], int)
    # orientation: domain (u, v) -> normal Pv x Pu, so clockwise in the domain is outwards
    A = (V[F[:, 1], 0] - V[F[:, 0], 0]) * (V[F[:, 2], 1] - V[F[:, 0], 1]) - (V[F[:, 2], 0] - V[F[:, 0], 0]) * (V[F[:, 1], 1] - V[F[:, 0], 1])
    F = np.where((A > 0)[:, None], F[:, ::-1], F)
    F = F[np.abs(A) > 1e-10]
    C = V[F].mean(1)
    ok = inside(bounds, C)
    F, C = F[ok], C[ok]
    regions = [(panel, cls, offset, None)]
    lab = np.zeros(len(F), int)
    neigh = np.full(len(F), 0)
    for ci, (c, inner, outer) in enumerate(rings):
        im = inside(inner, C)
        om = im if outer is inner else inside(outer, C)
        if c.only is not None: 
            sel = np.array([regions[l][0] == c.only if l >= 0 else False for l in lab])
            im, om = im & sel, om & sel
        g = om & ~im & (lab >= 0)
        for l in np.unique(lab[g]):         # shut line: a flush ink stripe that stays on the body
            old = regions[l]
            regions.append((panel, 'gap', old[2], c))
            lab[g & (lab == l)] = len(regions) - 1
        if c.hole:
            h = im & (lab >= 0)
            lab[h] = -1; neigh[h] = ci + 1
        else:
            for l in np.unique(lab[im & (lab >= 0)]):
                old = regions[l]
                regions.append((c.panel or old[0], c.cls or old[1], old[2] if c.depth is None else c.depth, c))
                lab[im & (lab == l)] = len(regions) - 1
    # edge -> triangles
    em = {}
    for fi, f in enumerate(F):
        for i in range(3):
            a, b = int(f[i]), int(f[(i + 1) % 3])
            em.setdefault((min(a, b), max(a, b)), []).append(fi)
    P0 = surf.P(V); N0 = surf.normal(V)
    out = {}
    for l, (pn, cl, dep, cut) in enumerate(regions):
        fs = F[lab == l]
        if not len(fs): continue
        used, inv = np.unique(fs, return_inverse=True)
        P = P0[used] - N0[used] * dep
        mesh.add(pn, cl, P, N0[used], inv.reshape(-1, 3), mirror, prio if cl in ('paint', 'paint2', 'trim', 'carbon', 'white') else 1)
        if far and dep == 0:
            pass
        wp, wn, wc, wt = [], [], [], []
        for fi in np.nonzero(lab == l)[0]:
            f = F[fi]
            for i in range(3):
                a, b = int(f[i]), int(f[(i + 1) % 3])
                tr = em[(min(a, b), max(a, b))]
                if len(tr) < 2: continue
                o2 = tr[0] if tr[1] == fi else tr[1]
                l2 = lab[o2]
                if l2 == l: continue
                if l2 >= 0:
                    dn, src = regions[l2][2], regions[l2][3] or cut
                else:
                    src = rings[neigh[o2] - 1][0]
                    if src.wall <= 0: continue
                    dn = dep + src.wall
                if dn <= dep + 1e-5: continue
                if far and dn - dep < 0.045: continue
                # outward direction in the surface
                pa, pb, na, nb = P0[a], P0[b], N0[a], N0[b]
                e = pb - pa
                nn = na + nb
                o_ = np.cross(e, nn)
                L = np.linalg.norm(o_)
                if L < 1e-9: continue
                o_ /= L
                r = min(src.roll if src else 0.002, (dn - dep) * 0.5)
                wcls = CI[src.wallcls if src else 'gap']
                base = len(wp)
                for q, n_ in ((pa, na), (pb, nb)):
                    q = q - n_ * dep
                    m = n_ + o_ * 0.5; m /= np.linalg.norm(m)
                    wp += [q, q + o_ * r - n_ * r, q + o_ * r - n_ * r, q + o_ * r - n_ * (dn - dep)]
                    wn += [n_, m, o_, o_]
                    wc += [CI[cl], CI[cl], wcls, wcls]
                for j in (0, 2):
                    p, q_, p2, q2 = base + j, base + 4 + j, base + j + 1, base + 5 + j
                    wt += [(p, p2, q_), (q_, p2, q2)]
        if wt:
            mesh.add(pn, np.array(wc), wp, wn, wt, mirror, prio if prio else 1)
    return V, F, lab, regions


def crease_points(skin, cols, n, zones, fine):
    """Dense points on the rounded corners between the rails; `zones` = [(s0, s1)] where the surface also bends sideways."""
    s = list(cols[1:-1])
    for a, b in zones: s += list(np.arange(a, b, fine))
    s = np.unique(np.round(s, 4))
    keep = [s[0]]
    for q in s[1:]:
        if q - keep[-1] > fine * 0.6: keep.append(q)
    v = np.concatenate([skin.V(i + np.linspace(-0.3, 0.3, n)) for i in range(1, skin.K - 1)])
    return lattice(np.array(keep), np.unique(np.round(v, 5)))


def lattice(cols, rows):
    a, b = np.meshgrid(cols, rows, indexing='ij')
    # stagger-free grid; tiny jitter keeps the triangulation from flipping between equal diagonals
    return np.stack([a.ravel(), b.ravel()], 1)


# ---------------------------------------------------------------------------------------------------------- primitives
def grid_mesh(P, closed_u=False, closed_v=False, flip=False):
    """P: (nu, nv, 3) -> positions, smooth normals, triangles."""
    nu, nv = P.shape[:2]
    du = np.roll(P, -1, 0) - np.roll(P, 1, 0)
    dv = np.roll(P, -1, 1) - np.roll(P, 1, 1)
    if not closed_u: du[0], du[-1] = P[1] - P[0], P[-1] - P[-2]
    if not closed_v: dv[:, 0], dv[:, -1] = P[:, 1] - P[:, 0], P[:, -1] - P[:, -2]
    n = np.cross(dv, du)
    ln = np.linalg.norm(n, axis=2, keepdims=True)
    # collapsed poles take the normal of their neighbours
    bad = ln[:, :, 0] < 1e-9
    n = n / np.maximum(ln, 1e-12)
    if bad.any():
        for i, j in zip(*np.nonzero(bad)):
            cand = [n[(i + a) % nu, min(max(j + b, 0), nv - 1)] for a in (-1, 0, 1) for b in (-1, 1)]
            s = np.sum(cand, 0); L = np.linalg.norm(s); n[i, j] = s / L if L > 1e-9 else (0, 1, 0)
    t = []
    for i in range(nu if closed_u else nu - 1):
        for j in range(nv if closed_v else nv - 1):
            a, b, c, d = i * nv + j, ((i + 1) % nu) * nv + j, ((i + 1) % nu) * nv + (j + 1) % nv, i * nv + (j + 1) % nv
            t += [(a, d, b), (b, d, c)]
    t = np.array(t)
    Q = P.reshape(-1, 3)
    # drop degenerate
    ar = np.linalg.norm(np.cross(Q[t[:, 1]] - Q[t[:, 0]], Q[t[:, 2]] - Q[t[:, 0]]), axis=1)
    t = t[ar > 1e-12]
    n = n.reshape(-1, 3)
    if flip: n, t = -n, t[:, ::-1]
    return Q, n, t


def orient_out(P, N, T, c=None):
    """Makes a convex-ish shell face away from its centre."""
    c = P.mean(0) if c is None else c
    if ((P - c) * N).sum() < 0: return P, -N, T[:, ::-1]
    return P, N, T


def lathe(profile, n=24, axis='x', center=(0, 0, 0), sharp=False):
    """Revolves (along, radius) points around an axis. The surface faces left of the profile direction: towards +axis where the
    radius shrinks, outwards where the profile runs along +axis. sharp=True splits normals at every profile point."""
    def out(P, N, T, seg):
        d = seg[1] - seg[0]
        a = {'x': 0, 'y': 1, 'z': 2}[axis]
        c = np.array(center, float)
        k = 0.0
        ax = N[:, a]
        R = P - c; R[:, a] = 0; R /= np.maximum(np.linalg.norm(R, axis=1, keepdims=True), 1e-9)
        nv = len(P) // n
        for j in range(nv - 1):
            d = seg[j + 1] - seg[j]
            i = np.arange(n) * nv
            k += float(((N[i + j, a] + N[i + j + 1, a]) * -d[1] + ((N[i + j] + N[i + j + 1]) * R[i + j]).sum(1) * d[0]).sum())
        if k < 0: N = -N
        return fix_winding(P, N, T)
    pr = np.asarray(profile, float)
    a = np.linspace(0, 2 * math.pi, n, endpoint=False)
    def ring(q):
        x, r = q
        c, s = np.cos(a) * r, np.sin(a) * r
        o = np.full(n, x)
        return np.stack({'x': [o, c, s], 'y': [c, o, -s], 'z': [c, s, o]}[axis], 1) + np.array(center)
    if not sharp:
        P = np.stack([ring(q) for q in pr], 1)
        return out(*grid_mesh(P, closed_u=True), pr)
    Ps, Ns, Ts, o = [], [], [], 0
    for q0, q1 in zip(pr[:-1], pr[1:]):
        P, N, T = out(*grid_mesh(np.stack([ring(q0), ring(q1)], 1), closed_u=True), np.stack([q0, q1]))
        Ps.append(P); Ns.append(N); Ts.append(T + o); o += len(P)
    return np.concatenate(Ps), np.concatenate(Ns), np.concatenate(Ts)


def rbox(size, r, seg=2, center=(0, 0, 0), rot=None, taper=None, seg2=1):
    """Rounded box. taper(p) may bend the result before placement."""
    h = np.asarray(size, float) / 2
    r = min(r, h.min() * 0.999) if seg else 1e-6
    Ps, Ns, Ts, o = [], [], [], 0
    ang = np.linspace(-1, 1, 2 * seg + 2)
    # coordinate stops along one axis: corner arc + flat
    a = np.linspace(0, math.pi / 4, seg + 1)
    for ax in range(3):
        for sg in (-1, 1):
            u, v = (ax + 1) % 3, (ax + 2) % 3
            def stops(hh):
                q = np.tan(a) / 1.0
                left = [(-(hh - r), -t) for t in q[::-1]]
                right = [((hh - r), t) for t in q]
                mid = [(-(hh - r) + 2 * (hh - r) * k / seg2, 0.0) for k in range(1, seg2)]
                return left + mid + right
            su, sv = stops(h[u]), stops(h[v])
            G = np.zeros((len(su), len(sv), 3)); M = np.zeros_like(G)
            for i, (cu, du) in enumerate(su):
                for j, (cv, dv) in enumerate(sv):
                    d = np.zeros(3); d[ax] = sg; d[u] = du; d[v] = dv
                    d /= np.linalg.norm(d)
                    c = np.zeros(3); c[ax] = sg * (h[ax] - r); c[u] = cu; c[v] = cv
                    G[i, j] = c + d * r; M[i, j] = d
            nu, nv = len(su), len(sv)
            t = []
            for i in range(nu - 1):
                for j in range(nv - 1):
                    A, B, C, D = i * nv + j, (i + 1) * nv + j, (i + 1) * nv + j + 1, i * nv + j + 1
                    t += [(A, B, C), (A, C, D)] if sg > 0 else [(A, C, B), (A, D, C)]
            Q = G.reshape(-1, 3); T = np.array(t)
            ar = np.linalg.norm(np.cross(Q[T[:, 1]] - Q[T[:, 0]], Q[T[:, 2]] - Q[T[:, 0]]), axis=1)
            Ps.append(Q); Ns.append(M.reshape(-1, 3)); Ts.append(T[ar > 1e-12] + o); o += len(Q)
    P, N, T = np.concatenate(Ps), np.concatenate(Ns), np.concatenate(Ts)
    if taper is not None:
        e = 1e-4
        J = np.stack([(taper(P + np.eye(3)[k] * e) - taper(P - np.eye(3)[k] * e)) / (2 * e) for k in range(3)], 2)  # dP'/dP
        N = np.einsum('nij,nj->ni', np.linalg.inv(J).transpose(0, 2, 1), N)
        N /= np.linalg.norm(N, axis=1, keepdims=True)
        P = taper(P)
    if rot is not None: P, N = P @ rot.T, N @ rot.T
    return P + np.array(center), N, T


def rotm(ax, a):
    c, s = math.cos(a), math.sin(a)
    return np.array({'x': [[1, 0, 0], [0, c, -s], [0, s, c]], 'y': [[c, 0, s], [0, 1, 0], [-s, 0, c]], 'z': [[c, -s, 0], [s, c, 0], [0, 0, 1]]}[ax])


def tube(path, r, n=8, closed=False, caps=True):
    """Round tube along a path; r may be a list."""
    path = np.asarray(path, float)
    m = len(path)
    rr = np.broadcast_to(r, (m,))
    T = np.gradient(path, axis=0) if not closed else np.roll(path, -1, 0) - np.roll(path, 1, 0)
    T /= np.maximum(np.linalg.norm(T, axis=1, keepdims=True), 1e-9)
    up = np.array([0, 1.0, 0]) if abs(T[0, 1]) < 0.9 else np.array([1.0, 0, 0])
    U = np.zeros_like(path)
    u = np.cross(T[0], up); u /= np.linalg.norm(u)
    for i in range(m):
        u = u - T[i] * (u @ T[i]); u /= np.linalg.norm(u); U[i] = u
    W = np.cross(T, U)
    a = np.linspace(0, 2 * math.pi, n, endpoint=False)
    P = path[:, None] + (U[:, None] * np.cos(a)[None, :, None] + W[:, None] * np.sin(a)[None, :, None]) * rr[:, None, None]
    Q, N, F = grid_mesh(P, closed_u=closed, closed_v=True)
    if ((Q - np.repeat(path, n, 0)) * N).sum() < 0: N, F = -N, F[:, ::-1]
    if caps and not closed:
        for e, s in ((0, -1), (m - 1, 1)):
            b = len(Q)
            ring = P[e]
            Q = np.concatenate([Q, ring, path[e][None]]); N = np.concatenate([N, np.tile(T[e] * s, (n + 1, 1))])
            f = [(b + i, b + (i + 1) % n, b + n) for i in range(n)]
            f = np.array(f)
            nn = np.cross(Q[f[0, 1]] - Q[f[0, 0]], Q[f[0, 2]] - Q[f[0, 0]])
            if nn @ (T[e] * s) < 0: f = f[:, ::-1]
            F = np.concatenate([F, f])
    return Q, N, F


def ellipsoid(size, center=(0, 0, 0), nu=14, nv=9, rot=None):
    s = np.asarray(size, float) / 2
    th = np.linspace(0, math.pi, nv); ph = np.linspace(0, 2 * math.pi, nu, endpoint=False)
    P = np.stack([np.sin(th)[None] * np.cos(ph)[:, None], np.cos(th)[None] * np.ones((nu, 1)), np.sin(th)[None] * np.sin(ph)[:, None]], 2)
    N = (P / s).reshape(-1, 3); N /= np.linalg.norm(N, axis=1, keepdims=True)
    Q, _, T = grid_mesh(P * s, closed_u=True)
    Q, N, T = Q, N, T
    f = T[len(T) // 2]
    if np.cross(Q[f[1]] - Q[f[0]], Q[f[2]] - Q[f[0]]) @ N[f[0]] < 0: T = T[:, ::-1]
    if rot is not None: Q, N = Q @ rot.T, N @ rot.T
    return Q + np.array(center), N, T


def sweep(path, frames, profile, cls=None, closed=False, sharp=()):
    """Sweeps a 2D profile [(a, b)] along a path; frames = (A, B) unit vectors per path point. Flat normals at `sharp` points."""
    path = np.asarray(path, float)
    A, B = frames
    pr = np.asarray(profile, float)
    if pr.ndim == 2: pr = np.broadcast_to(pr, (len(path),) + pr.shape)
    strips, start = [], 0
    idx = [0] + sorted(sharp) + [pr.shape[1] - 1]
    Ps, Ns, Ts, o = [], [], [], 0
    for i0, i1 in zip(idx[:-1], idx[1:]):
        if i1 <= i0: continue
        q = pr[:, i0:i1 + 1]
        P = path[:, None] + A[:, None] * q[:, :, 0:1] + B[:, None] * q[:, :, 1:2]
        Q, N, T = grid_mesh(P, closed_u=closed)
        Ps.append(Q); Ns.append(N); Ts.append(T + o); o += len(Q)
    return np.concatenate(Ps), np.concatenate(Ns), np.concatenate(Ts)


def extrude(poly, h, bevel=0.004, to3d=None, back=True):
    """Bevelled plate: polygon (a, b) CCW, thickness h along the third axis; to3d(points nx3 in (a, b, c)) places it."""
    poly = np.asarray(poly, float)
    if area(poly) < 0: poly = poly[::-1]
    n = len(poly)
    e1, e2 = poly - np.roll(poly, 1, 0), np.roll(poly, -1, 0) - poly
    f = lambda e: np.stack([e[:, 1], -e[:, 0]], 1) / np.maximum(np.linalg.norm(e, axis=1, keepdims=True), 1e-9)
    n1, n2 = f(e1), f(e2)
    m = n1 + n2; m /= np.maximum((m * n1).sum(1, keepdims=True), 0.4)
    inner = poly - m * bevel
    Ps, Ns, Ts, o = [], [], [], 0
    vo, _, fo, *_ = delaunay_2d_cdt([Vector(map(float, p)) for p in inner], [(i, (i + 1) % n) for i in range(n)], [], 1, 1e-7, False)
    V = np.array([(v.x, v.y) for v in vo]); F = np.array([q for q in fo if len(q) == 3], int)
    C = V[F].mean(1); F = F[inside(inner, C)]
    A = (V[F[:, 1], 0] - V[F[:, 0], 0]) * (V[F[:, 2], 1] - V[F[:, 0], 1]) - (V[F[:, 2], 0] - V[F[:, 0], 0]) * (V[F[:, 1], 1] - V[F[:, 0], 1])
    F = np.where((A < 0)[:, None], F[:, ::-1], F)
    for s in (1, -1) if back else (1,):
        Ps.append(np.concatenate([V, np.full((len(V), 1), s * h / 2)], 1)); Ns.append(np.tile([0, 0, float(s)], (len(V), 1)))
        Ts.append((F if s > 0 else F[:, ::-1]) + o); o += len(V)
    # rim: smooth where the outline bends gently, split at corners
    for i in range(n):
        j = (i + 1) % n
        na = n1[i] + n2[i] if (n1[i] @ n2[i]) > 0.7 else n2[i]
        nb = n1[j] + n2[j] if (n1[j] @ n2[j]) > 0.7 else n1[j]
        na, nb = na / np.linalg.norm(na), nb / np.linalg.norm(nb)
        z = [h / 2, h / 2 - bevel, -h / 2 + bevel, -h / 2]
        for (za, zb, ia, ib, k) in ((z[0], z[1], True, False, 0.75), (z[1], z[2], False, False, 0.0), (z[2], z[3], False, True, -0.75))[:3 if back else 2]:
            q = [np.append(inner[i] if ia else poly[i], za), np.append(inner[j] if ia else poly[j], za), np.append(inner[j] if ib else poly[j], zb), np.append(inner[i] if ib else poly[i], zb)]
            nr = [np.append(na, k), np.append(nb, k), np.append(nb, k), np.append(na, k)]
            Ps.append(np.array(q)); Ns.append(np.array([v / np.linalg.norm(v) for v in nr]))
            Ts.append(np.array([(0, 2, 1), (0, 3, 2)]) + o); o += 4
    P, N, T = np.concatenate(Ps), np.concatenate(Ns), np.concatenate(Ts)
    if to3d is not None:
        e = 1e-4
        J = np.stack([(to3d(P + np.eye(3)[k] * e) - to3d(P - np.eye(3)[k] * e)) / (2 * e) for k in range(3)], 2)
        det = np.linalg.det(J).mean()
        N = np.einsum('nij,nj->ni', np.linalg.inv(J).transpose(0, 2, 1), N)
        N /= np.linalg.norm(N, axis=1, keepdims=True)
        P = to3d(P)
        if det < 0: T = T[:, ::-1]
    # make sure the winding agrees with the normals
    g = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]])
    bad = (g * N[T].sum(1)).sum(1) < 0
    T = np.where(bad[:, None], T[:, ::-1], T)
    return P, N, T


def fix_winding(P, N, T):
    P, N, T = np.asarray(P), np.asarray(N), np.asarray(T)
    g = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]])
    bad = (g * N[T].sum(1)).sum(1) < 0
    return P, N, np.where(bad[:, None], T[:, ::-1], T)
