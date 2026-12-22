"""The workshop around the hero car: raised bay, tool wall, lift, racks, mural wall, steel roof, dusk street behind the side door.
Everything is modelled with the workshop floor at y = 0 and lowered by STEP at the end, so the top of the bay is y = 0.
The camera may be anywhere inside x -6.6..6.6, z -7.2..6.3: nothing taller than a cable stands there."""
import math
import numpy as np
from kernel import *
import wheels as W

TAU = 2 * math.pi
# colour slots; the palette lives in web/src/race/cars/garage.ts (same names)
GC = ['floor', 'floorDark', 'joint', 'stain', 'line', 'yellow', 'red', 'cream', 'brick', 'brickA', 'brickB', 'dado', 'band', 'steel', 'steelDark', 'beam', 'crane',
      'ceiling', 'duct', 'wood', 'woodDark', 'chestRed', 'chestDark', 'chrome', 'rubber', 'rimSilver', 'rimGold', 'rimDark', 'blue', 'teal', 'green', 'white',
      'cardboard', 'black', 'door', 'doorLine', 'bay', 'bayEdge', 'pegboard', 'orange', 'leather', 'canvas', 'glass', 'asphalt', 'kerb', 'leaf', 'trunk',
      'wallA', 'wallB', 'wallC', 'skin', 'suit', 'suitDark', 'cap', 'hair', 'boot', 'shirt',
      'lampWarm', 'lampCool', 'lampWhite', 'windowLit', 'shopA', 'shopB', 'windowDusk', 'screenOn', 'sky']
G = {n: i for i, n in enumerate(GC)}
X, ZF, ZB, HT = 9.4, -9.6, 15.0, 6.3
STEP = 0.14
SIDE_DOOR = (-6.2, 1.2, 4.0)                # opening in the right wall: z0, z1, height
FRONT_DOOR = (4.0, 4.4)
BAY = [(-1.7, -4.75), (1.7, -4.75), (2.45, -4.0), (2.45, 2.85), (1.7, 3.6), (-1.7, 3.6), (-2.45, 2.85), (-2.45, -4.0)]
SLOTS = [(-0.6, 10.7, -0.26), (-3.7, 10.7, -0.26), (2.7, 10.7, -0.26), (6.0, 10.6, -0.26)]
LIFT = (-7.35, 11.2)


class Room:
    def __init__(self): self.p = {}

    def add(self, cls, P, N, T, part='static'):
        P = np.asarray(P, float)
        c = np.full(len(P), G[cls]) if isinstance(cls, str) else cls
        self.p.setdefault(part, []).append((0, P, np.asarray(N, float), c, np.asarray(T, int)))

    def box(self, cls, size, c, r=0.01, rot=None, seg=1, part='static'):
        """Box standing on c (bottom centre); a rotated box is centred on c."""
        if r <= 0.006: seg = 0
        self.add(cls, *fix_winding(*rbox(size, r, seg, (c[0], c[1] + (size[1] / 2 if rot is None else 0), c[2]), rot)), part)

    def plane(self, cls, o, u, v, n, step=0.6, part='static'):
        o, u, v = (np.array(q, float) for q in (o, u, v))
        a, b = max(1, int(np.linalg.norm(u) / step)), max(1, int(np.linalg.norm(v) / step))
        s, t = np.meshgrid(np.linspace(0, 1, a + 1), np.linspace(0, 1, b + 1), indexing='ij')
        P = (o + s[..., None] * u + t[..., None] * v).reshape(-1, 3)
        F = []
        for i in range(a):
            for j in range(b):
                q = i * (b + 1) + j
                F += [(q, q + b + 1, q + b + 2), (q, q + b + 2, q + 1)]
        self.add(cls, *fix_winding(P, np.tile(np.array(n, float), (len(P), 1)), F), part)

    def flat(self, cls, poly, y, part='floor'):
        """Filled polygon (x, z) lying on the ground."""
        from mathutils.geometry import delaunay_2d_cdt
        from mathutils import Vector
        q = np.asarray(poly, float); n = len(q)
        vo, _, fo, *_ = delaunay_2d_cdt([Vector(map(float, p)) for p in q], [(i, (i + 1) % n) for i in range(n)], [], 1, 1e-6, False)
        V = np.array([(v.x, y, v.y) for v in vo]); F = np.array([f for f in fo if len(f) == 3])
        F = F[inside(q, V[F].mean(1)[:, [0, 2]])]
        self.add(cls, *fix_winding(V, np.tile([0, 1.0, 0], (len(V), 1)), F), part)

    def turn(self, cls, prof, c, axis='y', n=16, rot=None, part='static', scale=None):
        P, N, T = lathe(prof, n, axis)
        if scale is not None: P = P * scale; N = N / scale; N /= np.linalg.norm(N, axis=1, keepdims=True)
        if rot is not None: P, N = P @ rot.T, N @ rot.T
        self.add(cls, *fix_winding(P + np.array(c, float), N, T), part)

    def tube(self, cls, path, r, n=6, closed=False, part='static'): self.add(cls, *fix_winding(*tube(path, r, n, closed)), part)

    def wheel(self, rim, c, rot, cls='rimSilver', R=0.33, w=0.22, tyre=True, n=18):
        """A wheel out of the wheel library (far version)."""
        Detail.lod = 1
        m = [*rim().p] if rim else []
        Detail.lod = 0
        rr = 0.70 * R
        for pr, P, N, C, T in m:
            col = {CI['rim']: G[cls], CI['chrome']: G['chrome']}
            cc = np.array([col.get(int(q), G['rimDark']) for q in C])
            s = np.array([w * 0.94, rr, rr])
            M = N / s; M /= np.linalg.norm(M, axis=1, keepdims=True)
            self.add(cc, (P * s) @ rot.T + c, M @ rot.T, T)
        if tyre:
            P, N, T = lathe([(-0.5 * w, 0.72 * R), (-0.46 * w, 0.95 * R), (-0.36 * w, R), (0.36 * w, R), (0.46 * w, 0.95 * R), (0.5 * w, 0.82 * R), (0.43 * w, 0.69 * R)], n, 'x')
            self.add('rubber', P @ rot.T + c, N @ rot.T, T)
            if not rim:
                P, N, T = lathe([(0.43 * w, 0.69 * R), (-0.43 * w, 0.69 * R)], n, 'x')
                self.add('black', P @ rot.T + c, N @ rot.T, T)

    def lamp(self, x, y, z, r=0.34, cls='lampWarm'):
        """Pendant lamp on a cable."""
        self.turn('steelDark', [(0.0, r), (0.14, r * 0.62), (0.26, r * 0.26), (0.34, 0.05), (0.34, 1e-3)], (x, y, z), 'y', 18)
        self.turn('cream', [(0.13, 1e-3), (0.10, r * 0.60), (0.012, r * 0.95)], (x, y, z), 'y', 18)
        self.turn(cls, [(-0.045, 1e-3), (-0.02, 0.09), (0.05, 0.115), (0.10, 0.06)][::-1], (x, y, z), 'y', 12, part='glow')
        self.tube('steelDark', [(x, y + 0.33, z), (x, HT, z)], 0.012, 5)


# ------------------------------------------------------------------------------------------------------------ building
def ground(R):
    R.plane('floor', (-X, 0, ZF), (2 * X, 0, 0), (0, 0, ZB - ZF), (0, 1, 0), 0.5, 'floor')
    y = 0.004
    q = lambda cls, x0, x1, z0, z1, yy: R.plane(cls, (x0, yy, z0), (x1 - x0, 0, 0), (0, 0, z1 - z0), (0, 1, 0), 0.9, 'floor')
    for z in (-6.4, 6.0, 8.0): q('joint', -X, X, z - 0.018, z + 0.018, y)
    for x in (-5.0, 5.0): q('joint', x - 0.018, x + 0.018, ZF, ZB, y)
    # one race stripe from the front door, under the bay, to the back wall
    for x0, x1, c in ((-1.05, 0.55, 'red'), (0.68, 0.92, 'cream')):
        q(c, x0, x1, ZF, -4.9, y * 1.5); q(c, x0, x1, 3.75, 7.6, y * 1.5)
    # walkway and parking bays
    for x in (-6.75, 6.75): q('yellow', x - 0.05, x + 0.05, -7.4, 7.0, y * 1.5)
    q('yellow', -6.75, 6.75, 7.62, 7.72, y * 1.5); q('yellow', -6.75, 6.75, -7.45, -7.35, y * 1.5)
    for x in (-5.15, -2.05, 1.05, 4.35, 7.65):
        c, s = math.cos(-0.26), math.sin(-0.26)
        f = lambda a, b: (x + a * c + b * s, 10.6 - a * s + b * c)
        R.flat('cream', [f(-0.045, -2.5), f(0.045, -2.5), f(0.045, 2.6), f(-0.045, 2.6)], y * 1.5)
    # oil stains and tyre marks
    rng = np.random.default_rng(11)
    for x, z, r in ((-4.3, -2.6, 0.55), (-3.9, -1.9, 0.22), (4.6, 2.6, 0.62), (5.3, 3.5, 0.26), (3.6, -6.2, 0.45), (-5.9, 4.9, 0.5), (-0.3, 8.6, 0.6), (-4.0, 8.9, 0.4), (3.0, 9.0, 0.5), (-7.2, 9.4, 0.7), (7.6, 4.8, 0.5)):
        a = np.linspace(0, TAU, 22, endpoint=False)
        k = 1 + 0.22 * np.sin(a * 3 + rng.random() * 6) + 0.12 * np.sin(a * 5 + rng.random() * 6)
        R.flat('stain', np.stack([x + r * 1.25 * k * np.cos(a), z + r * k * np.sin(a)], 1), y * 2.2)
    for x0 in (-0.78, 0.78):
        t = np.linspace(0, 1, 18)
        path = np.stack([x0 + 4.4 * t ** 2.2, -5.0 - 4.4 * t], 1)
        d = np.gradient(path, axis=0); d /= np.linalg.norm(d, axis=1, keepdims=True); n = np.stack([-d[:, 1], d[:, 0]], 1) * 0.10
        R.flat('stain', np.concatenate([path + n, (path - n)[::-1]]), y * 2.6)


def bay(R):
    """Raised platform with a steel edge and a ramp at both ends."""
    b = np.array(BAY)
    inner, rim = W.offset_flat(b, -0.13), W.offset_flat(b, 0.0)
    R.flat('bay', inner, STEP)
    n = len(b)
    for i in range(n):
        j = (i + 1) % n
        for cls, q in (('bayEdge', [(rim[i], STEP), (rim[j], STEP), (inner[j], STEP), (inner[i], STEP)]), ('steelDark', [(rim[i], 0.0), (rim[j], 0.0), (rim[j], STEP), (rim[i], STEP)])):
            P = np.array([(p[0], y, p[1]) for p, y in q])
            o = (rim[i] + rim[j]) / 2; o = o / np.linalg.norm(o)
            R.add(cls, *fix_winding(P, np.tile([0, 1.0, 0] if cls == 'bayEdge' else [o[0], 0, o[1]], (4, 1)), [(0, 1, 2), (0, 2, 3)]), 'floor')
    # painted frame on the bay and a row of flush lights in the edge
    a, c = W.offset_flat(b, -0.34), W.offset_flat(b, -0.41)
    for i in range(n):
        j = (i + 1) % n
        P = np.array([(p[0], STEP + 0.004, p[1]) for p in (a[i], a[j], c[j], c[i])])
        R.add('line', *fix_winding(P, np.tile([0, 1.0, 0], (4, 1)), [(0, 1, 2), (0, 2, 3)]), 'floor')
    for z0, z1 in ((-4.75, -5.45), (3.6, 4.3)):
        for x in (-0.98, 0.98):
            P = np.array([(x - 0.36, STEP, z0), (x + 0.36, STEP, z0), (x + 0.36, 0.006, z1), (x - 0.36, 0.006, z1)])
            R.add('steel', *fix_winding(P, np.tile([0, 1.0, 0], (4, 1)), [(0, 1, 2), (0, 2, 3)]), 'floor')
            for k in range(5):
                f = 0.12 + k * 0.18
                R.box('steelDark', (0.66, 0.008, 0.035), (x, STEP * (1 - f) + 0.004, z0 + (z1 - z0) * f), 0.0)
    for s in (-1, 1):
        for z in np.linspace(-3.7, 2.5, 7): R.box('lampWarm', (0.012, 0.035, 0.26), (s * 2.455, 0.055, z), 0.0, part='glow')


def bricks(R, o, u, n, y0, y1, count, seed):
    """Loose groups of bricks in another tone: enough to read as a brick wall without drawing every joint."""
    rng = np.random.default_rng(seed)
    o, u, n = (np.array(q, float) for q in (o, u, n))
    L = np.linalg.norm(u); u = u / L
    bw, bh = 0.46, 0.17
    used = set()
    for _ in range(count):
        cx, cy = rng.random() * L, y0 + rng.random() * (y1 - y0)
        for _ in range(rng.integers(2, 7)):
            j = int(cy / bh) + rng.integers(-1, 2); i = int(cx / bw) + rng.integers(-1, 2)
            if (i, j) in used: continue
            used.add((i, j))
            a = i * bw + (bw / 2 if j % 2 else 0); y = j * bh
            if a < 0.05 or a + bw > L - 0.05 or y < y0 + 0.02 or y + bh > y1 - 0.02: continue
            p = o + u * (a + 0.012) + n * 0.006
            q = o + u * (a + bw - 0.012) + n * 0.006
            P = np.array([[p[0], y + 0.012, p[2]], [q[0], y + 0.012, q[2]], [q[0], y + bh - 0.012, q[2]], [p[0], y + bh - 0.012, p[2]]])
            R.add('brickA' if rng.random() < 0.6 else 'brickB', *fix_winding(P, np.tile(n, (4, 1)), [(0, 1, 2), (0, 2, 3)]))


def shell(R):
    def wall(o, u, n, brick=True, top=HT, seed=1):
        o, u, n = (np.array(q, float) for q in (o, u, n))
        L = np.linalg.norm(u)
        R.plane('dado', o, u, (0, 1.3, 0), n, 0.7)
        R.plane('band', o + n * 0.004 + [0, 1.3, 0], u, (0, 0.09, 0), n, 1.2)
        R.plane('brick', o + [0, 1.39, 0], u, (0, top - 1.39, 0), n, 0.7)
        if brick: bricks(R, o, u, n, 1.39, top, int(L * 2.6), seed)
        else:       # ribbed steel sheet
            e = u / L
            for a in np.arange(0.3, L - 0.1, 0.42):
                c = o + e * a + n * 0.02
                R.box('brickB', (0.05 if abs(e[0]) > 0.5 else 0.05, top - 1.42, 0.05), (c[0], 1.40, c[2]), 0.0)
    zs0, zs1, sh = SIDE_DOOR
    wall((-X, 0, ZB), (2 * X, 0, 0), (0, 0, -1), seed=3)
    wall((-X, 0, ZF), (0, 0, ZB - ZF), (1, 0, 0), seed=5)
    wall((X, 0, ZF), (0, 0, zs0 - ZF), (-1, 0, 0), False); wall((X, 0, zs1), (0, 0, ZB - zs1), (-1, 0, 0), False)
    R.plane('brick', (X, sh, zs0), (0, 0, zs1 - zs0), (0, HT - sh, 0), (-1, 0, 0), 0.7)
    dx, dh = FRONT_DOOR
    wall((-X, 0, ZF), (X - dx, 0, 0), (0, 0, 1), False); wall((dx, 0, ZF), (X - dx, 0, 0), (0, 0, 1), False)
    R.plane('brick', (-dx, dh, ZF), (2 * dx, 0, 0), (0, HT - dh, 0), (0, 0, 1), 0.7)
    for a, s in (((0, 0, ZB - 0.03), (2 * X, 0.14, 0.06)), ((-X + 0.03, 0, (ZF + ZB) / 2), (0.06, 0.14, ZB - ZF)), ((X - 0.03, 0, (zs1 + ZB) / 2), (0.06, 0.14, ZB - zs1)), ((X - 0.03, 0, (ZF + zs0) / 2), (0.06, 0.14, zs0 - ZF))): R.box('steelDark', s, a, 0.0)
    # front roller door, closed: broad slats (the name is painted on them)
    for i in range(11): R.box('door' if i % 2 else 'doorLine', (2 * dx, dh / 11 - 0.018, 0.07), (0, i * dh / 11, ZF + 0.06), 0.02, seg=1)
    R.box('steelDark', (2 * dx, 0.10, 0.12), (0, 0, ZF + 0.07), 0.01)
    for s in (-1, 1): R.box('steelDark', (0.20, dh + 0.5, 0.26), (s * (dx + 0.08), 0, ZF + 0.12), 0.01); R.box('yellow', (0.21, 0.9, 0.27), (s * (dx + 0.08), 0, ZF + 0.12), 0.006)
    R.box('steelDark', (2 * dx + 0.4, 0.62, 0.62), (0, dh, ZF + 0.32), 0.05); R.box('steel', (2 * dx + 0.2, 0.05, 0.64), (0, dh + 0.12, ZF + 0.33), 0.0)
    # side roller door, two thirds open
    m, w = (zs0 + zs1) / 2, zs1 - zs0
    for i in range(5): R.box('door' if i % 2 else 'doorLine', (0.07, 0.23, w), (X - 0.05, sh - 0.25 * (i + 1), m), 0.02)
    R.box('band', (0.10, 0.09, w), (X - 0.05, sh - 1.34, m), 0.01)
    for z in (zs0 - 0.08, zs1 + 0.08): R.box('steelDark', (0.26, sh + 0.45, 0.20), (X - 0.12, 0, z), 0.01); R.box('yellow', (0.27, 0.9, 0.21), (X - 0.12, 0, z), 0.006)
    R.box('steelDark', (0.62, 0.58, w + 0.4), (X - 0.32, sh, m), 0.05)
    # columns: steel H profiles along both long walls
    for z in (-7.0, -2.9, 1.45, 5.7, 9.95, 14.2):
        for s in (-1, 1):
            if s > 0 and zs0 - 0.4 < z < zs1 + 0.2: continue
            if s < 0 and 0 < z < 8:         # the mural is here: brackets instead of columns
                R.box('steelDark', (0.30, 0.55, 0.26), (-X + 0.15, HT - 1.45, z), 0.0)
                continue
            R.box('steelDark', (0.30, HT, 0.05), (s * (X - 0.17), 0, z), 0.0); R.box('beam', (0.05, HT, 0.26), (s * (X - 0.33), 0, z), 0.0); R.box('steelDark', (0.42, 0.05, 0.40), (s * (X - 0.20), 0, z), 0.0)
            for y in (0.12, 0.30): R.box('steel', (0.02, 0.035, 0.035), (s * (X - 0.365), y, z - 0.08), 0.0); R.box('steel', (0.02, 0.035, 0.035), (s * (X - 0.365), y, z + 0.08), 0.0)
    # roof: dark deck, purlins, trusses
    R.plane('ceiling', (-X, HT, ZF), (2 * X, 0, 0), (0, 0, ZB - ZF), (0, -1, 0), 1.0)
    for x in np.linspace(-X + 0.9, X - 0.9, 8): R.box('steelDark', (0.09, 0.16, ZB - ZF), (x, HT - 0.17, (ZF + ZB) / 2), 0.0)
    for z in (-7.0, -2.9, 1.45, 5.7, 9.95, 14.2):
        yb = HT - 0.95
        R.box('beam', (2 * X, 0.10, 0.20), (0, yb, z), 0.0); R.box('beam', (2 * X, 0.09, 0.20), (0, HT - 0.27, z), 0.0)
        k = 16
        for i in range(k):
            xa, xb = -X + i * 2 * X / k, -X + (i + 1) * 2 * X / k
            a, b = (yb + 0.08, HT - 0.24) if i % 2 else (HT - 0.24, yb + 0.08)
            R.tube('beam', [(xa, a, z), (xb, b, z)], 0.032, 4)
    # overhead crane with a hook, over the back area
    for s in (-1, 1): R.box('steelDark', (0.16, 0.22, 9.0), (s * (X - 0.60), 4.75, 10.4), 0.0)
    R.box('crane', (2 * X - 1.0, 0.36, 0.34), (0, 4.98, 8.35), 0.02); R.box('steelDark', (2 * X - 1.0, 0.04, 0.42), (0, 4.96, 8.35), 0.0)
    R.box('crane', (0.72, 0.42, 0.62), (2.0, 4.50, 8.35), 0.04); R.box('steelDark', (0.40, 0.22, 0.30), (2.5, 4.60, 8.35), 0.03)
    for dxh in (-0.06, 0.06): R.tube('steel', [(2.0 + dxh, 4.5, 8.35), (2.0 + dxh, 3.72, 8.35)], 0.010, 4)
    R.box('crane', (0.20, 0.24, 0.13), (2.0, 3.50, 8.35), 0.03)
    a = np.linspace(-0.4, 3.9, 11); R.tube('steel', [(2.0, 3.5, 8.35)] + [(2.0 + 0.085 * math.sin(q), 3.33 + 0.085 * math.cos(q), 8.35) for q in a], 0.018, 6)
    # big ventilation duct with rings and outlets, cable trays
    R.tube('duct', [(6.3, 5.05, z) for z in np.linspace(-9.4, 14.8, 8)], 0.33, 14)
    for z in np.arange(-8.4, 14.6, 1.9): R.turn('steel', [(-0.05, 0.335), (-0.05, 0.36), (0.05, 0.36), (0.05, 0.335)], (6.3, 5.05, z), 'z', 14)
    for z in (-5.2, 3.5, 11.6): R.turn('duct', [(-0.62, 0.30), (-0.45, 0.20), (0, 0.20)], (6.3, 4.86, z), 'y', 14); R.turn('black', [(-0.60, 1e-3), (-0.60, 0.28)][::-1], (6.3, 4.86, z), 'y', 14)
    R.box('steelDark', (0.42, 0.05, ZB - ZF), (-6.5, HT - 1.05, (ZF + ZB) / 2), 0.0)
    for i, c in enumerate(('black', 'red', 'black', 'yellow')): R.tube(c, [(-6.62 + i * 0.08, HT - 0.97 + 0.012 * math.sin(z * 2 + i), z) for z in np.linspace(ZF, ZB, 12)], 0.026, 5)
    # cables that hang in loops from tray to bench, wall and lift
    def drape(cls, a, b, sag, r=0.018):
        t = np.linspace(0, 1, 13)[:, None]
        P = np.array(a) * (1 - t) + np.array(b) * t; P[:, 1] -= sag * 4 * (t * (1 - t))[:, 0]
        R.tube(cls, P, r, 5)
    drape('black', (-6.5, 5.2, 4.6), (-9.2, 4.2, 5.4), 0.5); drape('black', (-6.5, 5.2, 9.0), (LIFT[0] + 1.6, 3.9, LIFT[1]), 0.4); drape('red', (-6.4, 5.2, 12.0), (-3.2, 5.3, 14.8), 0.7)
    drape('black', (-3.0, 5.35, 5.7), (1.5, 5.35, 5.7), 0.45); drape('black', (-6.5, 5.2, -5.0), (-9.2, 3.4, -6.0), 0.5)
    # high windows with dusk behind them, back wall
    for x in (-1.6, 1.0, 3.6):
        R.box('steelDark', (2.3, 1.05, 0.12), (x, 4.45, ZB - 0.05), 0.0)
        for i in range(4):
            for j in range(2): R.box('windowDusk', (0.50, 0.44, 0.02), (x - 0.81 + i * 0.54, 4.51 + j * 0.48, ZB - 0.12), 0.0, part='glow')
    # small office in the far right corner, light on
    ox, oz, ow, od = 7.35, 13.45, 4.0, 3.0
    R.box('dado', (ow, 0.95, od), (ox, 0, oz), 0.0); R.box('steelDark', (ow + 0.1, 0.12, od + 0.1), (ox, 2.75, oz), 0.0); R.box('brick', (ow, 0.5, od), (ox, 2.87, oz), 0.0)
    for x in np.linspace(ox - ow / 2 + 0.05, ox + ow / 2 - 0.05, 5): R.box('steelDark', (0.07, 1.85, 0.07), (x, 0.92, oz - od / 2 + 0.03), 0.0)
    for z in (oz - od / 2 + 0.03, oz, oz + od / 2 - 0.03): R.box('steelDark', (0.07, 1.85, 0.07), (ox - ow / 2 + 0.03, 0.92, z), 0.0)
    R.box('windowLit', (ow - 0.1, 1.80, 0.03), (ox, 0.95, oz - od / 2 + 0.10), 0.0, part='glow'); R.box('windowLit', (0.03, 1.80, od - 0.1), (ox - ow / 2 + 0.10, 0.95, oz), 0.0, part='glow')
    # blinds in two panes, a desk lamp glow, silhouettes
    for px in (ox - 1.49, ox + 0.49):
        for i in range(9): R.box('chestDark', (0.88, 0.035, 0.02), (px, 1.62 + i * 0.12, oz - od / 2 + 0.05), 0.0)
    for i in range(12): R.box('chestDark', (0.02, 0.035, 1.35), (ox - ow / 2 + 0.05, 1.32 + i * 0.12, oz - 0.70), 0.0)
    R.box('leaf', (0.42, 0.55, 0.02), (7.95, 1.55, oz - od / 2 + 0.06), 0.0); R.box('chestDark', (0.10, 0.55, 0.02), (7.95, 0.98, oz - od / 2 + 0.06), 0.0)
    for x, w_, h in ((6.0, 0.5, 0.75), (6.9, 0.36, 0.5), (8.2, 0.7, 0.95)): R.box('black', (w_, h, 0.02), (x, 0.95, oz - od / 2 + 0.06), 0.0)


def rig(R):
    """Light rig over the bay: a black frame with three long soft tubes. The paint reflects exactly these (see paint.ts)."""
    y, L = 4.35, 3.1
    for x in (-2.05, 2.05): R.box('steelDark', (0.09, 0.12, 2 * L + 0.4), (x, y, -0.45), 0.0, part='rig')
    for z in (-L - 0.6, -0.45, L - 0.3): R.box('steelDark', (4.2, 0.09, 0.09), (0, y + 0.06, z), 0.0, part='rig')
    for x in (-1.45, 0.0, 1.45):
        R.box('black', (0.36, 0.09, 2 * L), (x, y - 0.02, -0.45), 0.02, part='rig'); R.box('lampWhite', (0.26, 0.02, 2 * L - 0.12), (x, y - 0.045, -0.45), 0.0, part='glow')
    for x in (-2.05, 2.05):
        for z in (-3.3, 2.4): R.tube('steel', [(x, y + 0.1, z), (x, HT - 0.9, z)], 0.012, 4, part='rig')


def chest(R, x, z, w, rot, h=1.05, top=True, col='chestRed'):
    M = rotm('y', rot)
    def b(cls, size, p, r=0.01):
        q = M @ np.array([p[0], 0, p[2]])
        P, N, T = rbox(size, r, 1 if r > 0.006 else 0)
        R.add(cls, *fix_winding(P @ M.T + [x + q[0], p[1] + size[1] / 2, z + q[2]], N @ M.T, T))
    b(col, (w, h, 0.5), (0, 0.12, 0), 0.02)
    n = 6
    y = 0.17
    for i in range(n):
        hh = (h - 0.10) * (0.12 + 0.02 * (n - i)) / sum(0.12 + 0.02 * (n - j) for j in range(n))
        b(col, (w - 0.06, hh - 0.016, 0.02), (0, y, -0.255), 0.007); b('chrome', (w - 0.12, 0.018, 0.022), (0, y + hh - 0.042, -0.272), 0.0)
        y += hh
    b('chestDark', (w + 0.02, 0.035, 0.53), (0, 0.12 + h, 0), 0.01)
    for sx in (-1, 1):
        for sz in (-1, 1): b('rubber', (0.05, 0.12, 0.11), (sx * (w / 2 - 0.08), 0, sz * 0.18), 0.02)
    if top:
        b(col, (w * 0.96, 0.42, 0.40), (0, 0.155 + h, 0.03), 0.02)
        for i in range(3): b(col, (w * 0.90, 0.10, 0.02), (0, 0.185 + h + i * 0.115, -0.175), 0.0); b('chrome', (w * 0.82, 0.014, 0.02), (0, 0.26 + h + i * 0.115, -0.19), 0.0)


def wrench(R, x, y, z, l, cls='chrome'):
    w = l * 0.07
    pl = [(-w, -l / 2 + 0.05), (w, -l / 2 + 0.05), (w * 0.8, l / 2 - 0.05), (-w * 0.8, l / 2 - 0.05)]
    f = lambda p: np.stack([x + p[:, 0], y + p[:, 1], z - p[:, 2]], 1)
    R.add(cls, *extrude(np.array(pl), 0.012, 0.003, f, back=False))
    for s, r in ((1, 0.030), (-1, 0.024)):
        R.add(cls, *extrude(circle((0, 0), r * (0.7 + l), 9), 0.014, 0.003, lambda p, s=s: np.stack([x + p[:, 0], y + s * (l / 2 - 0.03) + p[:, 1], z - p[:, 2]], 1), back=False))


def crate(R, x, z, s, y=0.0, rot=0.0, cls='wood'):
    """Wooden box with corner battens."""
    M = rotm('y', rot)
    def b(c, size, p):
        q = M @ np.array([p[0], 0, p[2]])
        P, N, T = rbox(size, 1e-6, 0)
        R.add(c, *fix_winding(P @ M.T + [x + q[0], y + p[1] + size[1] / 2, z + q[2]], N @ M.T, T))
    w, h, d = s
    b(cls, (w, h, d), (0, 0, 0))
    t = 0.03
    for sx in (-1, 1):
        for sz in (-1, 1): b('woodDark', (0.09, h, t), (sx * (w / 2 - 0.045), 0, sz * (d / 2 + t / 2))); b('woodDark', (t, h, 0.09), (sx * (w / 2 + t / 2), 0, sz * (d / 2 - 0.045)))
    for yy in (0.0, h - 0.09):
        for sz in (-1, 1): b('woodDark', (w, 0.09, t), (0, yy, sz * (d / 2 + t / 2)))
        for sx in (-1, 1): b('woodDark', (t, 0.09, d), (sx * (w / 2 + t / 2), yy, 0))


def drum(R, x, z, c, y=0.0):
    R.turn(c, [(0.0, 0.285), (0.29, 0.285), (0.30, 0.300), (0.32, 0.285), (0.58, 0.285), (0.59, 0.300), (0.61, 0.285), (0.88, 0.285), (0.88, 0.26), (0.86, 0.255), (0.86, 0.001)], (x, y, z), 'y', 18)


def tool_wall(R):
    """Back wall behind the parked cars: long bench, pegboards, shelves, warm strips under the shelf."""
    zb = ZB
    x0, x1 = -4.6, 4.7
    R.box('wood', (x1 - x0, 0.08, 0.78), ((x0 + x1) / 2, 0.90, zb - 0.44), 0.012)
    for x in np.linspace(x0 + 0.1, x1 - 0.1, 7): R.box('steelDark', (0.07, 0.90, 0.68), (x, 0, zb - 0.44), 0.0)
    for i in range(9): R.box('chestDark' if i % 3 else 'chestRed', (0.80, 0.62, 0.05), (x0 + 0.65 + i * 1.0, 0.20, zb - 0.80), 0.01); R.box('chrome', (0.30, 0.02, 0.03), (x0 + 0.65 + i * 1.0, 0.72, zb - 0.84), 0.0)
    R.box('pegboard', (x1 - x0, 1.35, 0.04), ((x0 + x1) / 2, 1.42, zb - 0.03), 0.0)
    R.box('steelDark', (x1 - x0, 0.05, 0.42), ((x0 + x1) / 2, 2.92, zb - 0.24), 0.0)
    for x in (-3.3, 0.0, 3.3): R.box('lampWarm', (1.7, 0.03, 0.05), (x, 2.875, zb - 0.38), 0.0, part='glow')
    for i in range(11): wrench(R, x0 + 0.35 + i * 0.15, 2.36 - i * 0.022, zb - 0.07, 0.56 - i * 0.034)
    for i, c in enumerate(('red', 'red', 'yellow', 'yellow', 'teal', 'teal', 'orange')):
        x = x0 + 2.25 + i * 0.13
        R.box(c, (0.042, 0.16, 0.042), (x, 2.42, zb - 0.07), 0.012); R.box('chrome', (0.014, 0.22, 0.014), (x, 2.20, zb - 0.07), 0.0)
    for i in range(3): x = x0 + 3.45 + i * 0.32; R.box('wood', (0.04, 0.42, 0.04), (x, 2.05, zb - 0.07), 0.012); R.box('steelDark', (0.20, 0.08, 0.07), (x, 2.45, zb - 0.07), 0.012)
    for i in range(7): R.turn('chrome', [(0.0, 0.075 - i * 0.007), (0.03, 0.075 - i * 0.007), (0.03, 0.045 - i * 0.005)], (x0 + 4.65 + (i % 4) * 0.22, 2.42 - (i // 4) * 0.26, zb - 0.05), 'z', 12, rotm('y', math.pi))
    a = np.linspace(0, TAU, 20, endpoint=False)
    for k, (cx, c) in enumerate(((x0 + 6.1, 'orange'), (x0 + 6.75, 'black'))):
        for r in (0.24, 0.20): R.tube(c, np.stack([cx + r * np.cos(a), 2.12 + r * np.sin(a), np.full(20, zb - 0.09 - 0.03 * (r < 0.22))], 1), 0.024, 5, True)
    for i, c in enumerate(('teal', 'teal', 'yellow', 'red', 'red', 'teal', 'yellow', 'red')): R.box(c, (0.24, 0.15, 0.16), (x0 + 7.45 + (i % 4) * 0.27, 1.62 + (i // 4) * 0.22, zb - 0.12), 0.015)
    R.box('steelDark', (0.62, 0.20, 0.10), (x0 + 7.85, 2.30, zb - 0.09), 0.02); R.box('orange', (0.24, 0.17, 0.12), (x0 + 7.65, 2.28, zb - 0.10), 0.03)
    # things on the bench
    R.box('teal', (0.20, 0.18, 0.30), (-3.9, 0.98, zb - 0.66), 0.02); R.box('steel', (0.22, 0.08, 0.06), (-3.9, 1.16, zb - 0.78), 0.01); R.tube('chrome', [(-3.9, 1.09, zb - 1.02), (-3.9, 1.09, zb - 0.76)], 0.016, 6)
    R.box('steelDark', (0.46, 0.02, 0.30), (-2.6, 0.98, zb - 0.55), 0.0); R.box('steelDark', (0.50, 0.34, 0.03), (-2.6, 1.18, zb - 0.36), 0.0, rotm('x', 0.2)); R.box('screenOn', (0.45, 0.29, 0.01), (-2.6, 1.18, zb - 0.385), 0.0, rotm('x', 0.2), part='glow')
    for i, (c, h) in enumerate((('red', 0.24), ('cream', 0.20), ('yellow', 0.17), ('green', 0.23), ('cream', 0.26), ('orange', 0.18))): R.turn(c, [(0, 0.05), (h * 0.85, 0.05), (h * 0.93, 0.022), (h, 0.022), (h, 0.001)], (-1.6 + i * 0.16, 0.98, zb - 0.30 - 0.06 * (i % 2)), 'y', 10)
    R.box('steel', (0.62, 0.40, 0.44), (0.5, 0.98, zb - 0.46), 0.04); R.box('red', (0.50, 0.14, 0.38), (0.5, 1.38, zb - 0.46), 0.03)
    for i in range(4): R.tube('chrome', [(0.27 + i * 0.15, 1.25, zb - 0.68), (0.27 + i * 0.15, 1.18, zb - 0.84), (0.30 + i * 0.13, 1.02, zb - 0.84)], 0.024, 6)
    R.wheel(W.rim_five, np.array([1.9, 1.32, zb - 0.45]), rotm('y', 1.35), 'rimGold', 0.34, 0.22)
    for x, c, s in ((3.0, 'cardboard', (0.55, 0.36, 0.42)), (3.65, 'teal', (0.42, 0.26, 0.40)), (4.2, 'cardboard', (0.40, 0.44, 0.40))): R.box(c, s, (x, 0.98, zb - 0.44), 0.012)
    # boxes on the shelf
    rng = np.random.default_rng(6); x = x0 + 0.2; k = 0
    cols = ['cardboard', 'teal', 'cardboard', 'red', 'cream', 'cardboard', 'orange', 'chestDark']
    while x < x1 - 0.6:
        w, h = 0.26 + 0.34 * rng.random(), 0.22 + 0.30 * rng.random()
        if rng.random() < 0.82: R.box(cols[k % 8], (w, h, 0.34), (x + w / 2, 2.97, zb - 0.24), 0.012)
        k += 1; x += w + 0.05 + 0.10 * rng.random()


def left_wall(R):
    """Under and beside the mural."""
    x = -X
    # low row under the mural: chests, drums, tyres, a flight case
    chest(R, x + 0.55, -1.75, 1.05, -math.pi / 2 + math.pi, 0.86, False); chest(R, x + 0.55, -0.55, 1.05, math.pi / 2, 0.86, False, 'chestDark')
    R.box('teal', (0.34, 0.14, 0.22), (x + 0.5, 1.02, -1.55), 0.015); R.box('steelDark', (0.30, 0.20, 0.34), (x + 0.5, 1.02, -0.4), 0.03)
    for z, n in ((0.55, 4), (1.95, 3), (2.62, 5)):
        for i in range(n): R.wheel(W.rim_multi if i == n - 1 and n < 5 else None, np.array([x + 0.55 + 0.02 * (i % 2), 0.115 + i * 0.225, z + 0.012 * i]), rotm('z', math.pi / 2), 'rimSilver', 0.33, 0.225)
    drum(R, x + 0.5, 3.55, 'teal'); drum(R, x + 0.45, 4.22, 'red'); drum(R, x + 1.05, 3.95, 'yellow')
    R.turn('steelDark', [(0, 0.05), (0.18, 0.05), (0.20, 0.02)], (x + 0.5, 0.88, 3.55), 'y', 10); R.tube('chrome', [(x + 0.5, 1.06, 3.55), (x + 0.5, 1.16, 3.55), (x + 0.75, 1.16, 3.55), (x + 0.78, 1.08, 3.55)], 0.018, 6)
    crate(R, x + 0.62, 5.05, (0.95, 0.72, 0.85)); crate(R, x + 0.55, 6.6, (0.80, 0.80, 0.95)); crate(R, x + 0.58, 6.55, (0.70, 0.52, 0.70), 0.80, 0.2); R.box('cardboard', (0.5, 0.36, 0.46), (x + 0.6, 0.72, 5.0), 0.012)
    chest(R, x + 0.58, 7.75, 1.0, math.pi / 2, 1.0, True)
    # rim display and tyre rack at the front end
    for y in (0.35, 1.25):
        for dx in (0.24, 0.70): R.box('teal', (0.05, 0.05, 3.0), (x + dx, y, -5.0), 0.0)
        for i in range(12): R.wheel(None, np.array([x + 0.47, y + 0.345, -6.36 + i * 0.247]), rotm('y', math.pi / 2), R=0.335, w=0.215, n=16)
    for z in (-6.5, -3.5):
        for dx in (0.14, 0.78): R.box('teal', (0.05, 2.0, 0.05), (x + dx, 0, z), 0.0)
    for j, y in enumerate((2.72, 3.68)):
        R.box('woodDark', (0.05, 0.08, 3.6), (x + 0.04, y - 0.04, -5.0), 0.0)
        for i, (fn, c) in enumerate(((W.rim_five, 'rimGold'), (W.rim_mesh, 'rimSilver'), (W.rim_turbine, 'red'), (W.rim_dish, 'rimSilver'))[::1 if j else -1]): R.wheel(fn, np.array([x + 0.20, y, -6.32 + i * 0.88]), rotm('y', 0.0), c if j else ('teal' if i == 1 else c), 0.52, 0.20, tyre=False)
    # compressor and hose reel
    R.turn('red', [(-0.55, 0.001), (-0.52, 0.14), (-0.42, 0.24), (0.42, 0.24), (0.52, 0.14), (0.55, 0.001)], (x + 0.6, 0.46, -8.2), 'z', 16); R.box('steelDark', (0.34, 0.30, 0.46), (x + 0.6, 0.68, -8.2), 0.03); R.box('steelDark', (0.40, 0.16, 0.8), (x + 0.6, 0.05, -8.2), 0.0)
    R.turn('orange', [(-0.16, 0.30), (-0.16, 0.10), (0.16, 0.10), (0.16, 0.30)], (x + 0.45, 3.0, -8.2), 'x', 18)
    a = np.linspace(0, TAU, 18, endpoint=False)
    for i in range(4): R.tube('yellow', np.stack([np.full(18, x + 0.33 + i * 0.07), 3.0 + 0.21 * np.sin(a), -8.2 + 0.21 * np.cos(a)], 1), 0.034, 5, True)
    R.tube('yellow', [(x + 0.5, 2.8, -8.4), (x + 0.5, 1.6, -8.42), (x + 0.55, 0.9, -8.5), (x + 0.75, 0.02, -8.9), (x + 1.6, 0.03, -8.7), (x + 1.9, 0.03, -8.1)], 0.026, 6)


def lift(R):
    lx, lz = LIFT
    for s in (-1, 1):
        R.box('crane', (0.34, 3.9, 0.32), (lx + s * 1.62, 0, lz), 0.02); R.box('steelDark', (0.62, 0.04, 0.72), (lx + s * 1.62, 0, lz), 0.0); R.box('steelDark', (0.20, 0.7, 0.38), (lx + s * 1.46, 1.62, lz), 0.02)
        for y in (0.35, 0.75, 1.15): R.box('black', (0.35, 0.16, 0.33), (lx + s * 1.62, y, lz), 0.0)
        for q in (-1, 1): R.box('steelDark', (0.12, 0.10, 1.25), (lx + s * 1.05, 1.76, lz + q * 0.62), 0.0, rotm('y', s * q * -0.62)); R.turn('rubber', [(-0.05, 0.06), (0.05, 0.06), (0.05, 0.001)], (lx + s * 0.70, 1.86, lz + q * 1.08), 'y', 10)
    R.box('crane', (3.58, 0.24, 0.28), (lx, 3.8, lz), 0.02); R.box('steelDark', (0.34, 0.5, 0.24), (lx + 1.62, 2.4, lz - 0.28), 0.02)
    # work under it: drain drum, stool, trouble light
    R.turn('green', [(0, 0.22), (0.62, 0.22), (0.62, 0.001)], (lx - 0.2, 0.10, lz + 0.5), 'y', 16); R.turn('black', [(0.62, 0.05), (0.80, 0.27), (0.80, 0.25), (0.66, 0.05)], (lx - 0.2, 0.10, lz + 0.5), 'y', 16)
    R.turn('red', [(0.42, 0.17), (0.48, 0.17), (0.49, 0.001)], (lx + 0.7, 0, lz - 1.1), 'y', 14); R.tube('steel', [(lx + 0.7, 0.05, lz - 1.1), (lx + 0.7, 0.43, lz - 1.1)], 0.03, 6); R.box('steelDark', (0.36, 0.05, 0.36), (lx + 0.7, 0.02, lz - 1.1), 0.01)
    R.box('lampWarm', (0.05, 0.05, 0.34), (lx + 0.35, 1.52, lz - 0.3), 0.0, part='glow'); R.tube('orange', [(lx + 0.35, 1.55, lz - 0.1), (lx + 0.5, 1.2, lz + 0.3), (lx + 1.3, 0.8, lz + 0.35), (lx + 1.45, 1.0, lz + 0.2)], 0.012, 5)


def right_wall(R):
    x = X
    # past the side door: tyre rack two high, parts shelves
    for z0 in (2.2, ):
        for y in (0.35, 1.25, 2.15):
            for dx in (0.24, 0.70): R.box('crane', (0.05, 0.05, 3.2), (x - dx, y, z0 + 1.5), 0.0)
            for i in range(12): R.wheel(None, np.array([x - 0.47, y + 0.345, z0 + 0.12 + i * 0.25]), rotm('y', math.pi / 2), R=0.335, w=0.215, n=16)
        for z in (z0 - 0.1, z0 + 3.1):
            for dx in (0.14, 0.78): R.box('crane', (0.05, 2.95, 0.05), (x - dx, 0, z), 0.0)
    shelf(R, x - 0.36, 7.4, 3.0, 'x', 2)
    # by the front end: lounge corner
    z = -8.1
    R.box('leather', (0.80, 0.42, 2.0), (x - 0.62, 0.02, z), 0.08, seg=2); R.box('leather', (0.26, 0.60, 2.0), (x - 0.28, 0.34, z), 0.09, seg=2)
    for dz in (-1.0, 1.0): R.box('leather', (0.84, 0.62, 0.24), (x - 0.62, 0.0, z + dz), 0.08, seg=2)
    crate(R, x - 1.75, z, (0.62, 0.38, 0.95), rot=0.1); R.box('cream', (0.24, 0.02, 0.32), (x - 1.72, 0.39, z + 0.1), 0.0, None); R.turn('red', [(0, 0.04), (0.12, 0.045), (0.12, 0.036), (0.02, 0.03)], (x - 1.85, 0.38, z - 0.25), 'y', 10)


def shelf(R, x, z, w, axis, seed, levels=(0.15, 0.95, 1.75, 2.55)):
    """Steel rack with boxes; axis = direction of its depth."""
    rng = np.random.default_rng(seed)
    def b(cls, along, h, depth, a, y, d=0.0, r=0.0):
        size = (depth, h, along) if axis == 'x' else (along, h, depth)
        R.box(cls, size, (x + d, y, z + a) if axis == 'x' else (x + a, y, z + d), r)
    for a in (-w / 2, w / 2):
        for d in (-0.27, 0.27): b('steel', 0.05, levels[-1] + 0.25, 0.05, a, 0, d)
    cols = ['cardboard', 'teal', 'cardboard', 'red', 'cream', 'cardboard', 'yellow', 'green', 'cardboard', 'chestDark']
    k = int(rng.integers(0, 9))
    for y in levels:
        b('steel', w, 0.045, 0.60, 0, y)
        a = -w / 2 + 0.08
        while a < w / 2 - 0.3:
            l, h = 0.26 + 0.34 * rng.random(), 0.24 + 0.36 * rng.random()
            if a + l > w / 2 - 0.05: break
            if rng.random() < 0.88: b(cols[k % 10], l, h, 0.42 + 0.1 * rng.random(), a + l / 2, y + 0.045, r=0.012)
            k += 1; a += l + 0.05 + 0.08 * rng.random()


def front_wall(R):
    z = ZF
    # lockers and a cabinet left of the door (seen from the tail), shelf right of it
    for i in range(5):
        xx = 5.0 + i * 0.56
        R.box('teal' if i != 2 else 'orange', (0.54, 2.0, 0.5), (xx, 0.06, z + 0.30), 0.012); R.box('chrome', (0.03, 0.16, 0.03), (xx + 0.17, 1.05, z + 0.57), 0.0)
        for j in range(3): R.box('black', (0.28, 0.02, 0.01), (xx, 1.72 + j * 0.07, z + 0.555), 0.0)
    R.box('cardboard', (0.5, 0.34, 0.4), (5.3, 2.07, z + 0.3), 0.012); R.wheel(None, np.array([6.4, 2.07 + 0.11, z + 0.36]), rotm('z', math.pi / 2), R=0.30, w=0.20)
    shelf(R, -6.4, z + 0.38, 3.4, 'z', 5)
    R.turn('red', [(0, 0.08), (0.44, 0.08), (0.52, 0.03), (0.56, 0.03), (0.56, 0.001)], (4.45, 1.1, z + 0.18), 'y', 12)
    # plant next to the door
    px, pz = -4.75, z + 0.55
    R.turn('cream', [(0, 0.17), (0.40, 0.24), (0.40, 0.20), (0.34, 0.001)], (px, 0, pz), 'y', 14)
    for i in range(11):
        a = i * 2.4; l = 0.85 + 0.40 * ((i * 7) % 5) / 5
        d = np.array([math.cos(a), 0, math.sin(a)]); t = np.linspace(0, 1, 6)
        P = np.array([px, 0.34, pz]) + d * (t[:, None] * l * 0.55) + np.stack([0 * t, l * (1.35 * t - 0.75 * t ** 2.2), 0 * t], 1)
        side = np.cross(d, [0, 1, 0]); wv = 0.08 * np.sin(np.clip(t * 0.93 + 0.07, 0, 1) * math.pi) ** 0.7
        Q, N, T = grid_mesh(np.stack([P - side * wv[:, None], P + [0, 0.012, 0], P + side * wv[:, None]], 1))
        if N[:, 1].sum() < 0: N, T = -N, T[:, ::-1]
        R.add('leaf', Q, N, T); R.add('leaf', Q - N * 0.002, -N, T[:, ::-1])


def back_floor(R):
    """Loose things at the edge of the parking area."""
    # engine on a stand, near the office
    ex, ez = 8.35, 10.9
    for s in (-0.3, 0.3): R.box('steelDark', (0.08, 0.06, 0.9), (ex + s, 0.06, ez), 0.0)
    R.box('steelDark', (0.6, 0.06, 0.08), (ex, 0.06, ez + 0.4), 0.0); R.box('red', (0.08, 0.85, 0.08), (ex, 0.06, ez + 0.4), 0.0)
    R.box('steel', (0.42, 0.44, 0.58), (ex, 0.62, ez), 0.04)
    for s in (-1, 1):
        R.box('red', (0.17, 0.14, 0.55), (ex + s * 0.17, 1.12, ez), 0.03, rotm('z', -s * 0.7))
        for i in range(4): R.tube('chrome', [(ex + s * 0.20, 0.94, ez - 0.2 + i * 0.13), (ex + s * 0.33, 0.88, ez - 0.2 + i * 0.13), (ex + s * 0.34, 0.70, ez - 0.16 + i * 0.12)], 0.022, 6)
    R.turn('chrome', [(0, 0.16), (0.07, 0.16), (0.09, 0.13), (0.09, 0.001)], (ex, 1.16, ez), 'y', 16)


# ------------------------------------------------------------------------------------------------------------ parking
def cover(car_cls):
    """A cloth over a car: height field over the roof line that falls to the floor in folds."""
    from mathutils import Vector
    from mathutils.bvhtree import BVHTree
    Detail.lod = 2
    car = car_cls().build()
    Detail.lod = 0
    Ps, Ts, o = [], [], 0
    for n, l in car.m.parts.items():
        if n.startswith(('hood1', 'hood2', 'spoiler', 'kit', 'mirror')): continue
        for _, P, N, C, T in l: Ps.append(P); Ts.append(T + o); o += len(P)
    P, T = np.concatenate(Ps), np.concatenate(Ts)
    bvh = BVHTree.FromPolygons([tuple(map(float, p)) for p in P], [tuple(map(int, t)) for t in T])
    st = 0.10
    xs, zs = np.arange(-1.5, 1.5 + 1e-6, st), np.arange(-3.0, 3.0 + 1e-6, st)
    H = np.zeros((len(xs), len(zs)))
    for i, x in enumerate(xs):
        for j, z in enumerate(zs):
            h = bvh.ray_cast(Vector((x, 5, z)), Vector((0, -1, 0)))
            H[i, j] = h[0].y + 0.03 if h[0] is not None else 0
    # the cloth hangs: it cannot drop faster than its slope, folds make the slope vary along the edge
    fold = 3.4 + 1.3 * np.sin(np.add.outer(xs * 9.0, zs * 7.0))
    for _ in range(14):
        for ax in (0, 1):
            for s in (-1, 1): H = np.maximum(H, np.roll(H, s, ax) - st * fold)
    for _ in range(2): H = 0.5 * H + 0.125 * (np.roll(H, 1, 0) + np.roll(H, -1, 0) + np.roll(H, 1, 1) + np.roll(H, -1, 1))
    H = np.maximum(H, 0)
    xx, zz = np.meshgrid(xs, zs, indexing='ij')
    Q, N, T = grid_mesh(np.stack([xx, H, zz], 2))
    if N[:, 1].sum() < 0: N, T = -N, T[:, ::-1]
    T = T[(Q[T][:, :, 1] > 0.015).any(1)]
    Q[:, 1] = np.maximum(Q[:, 1], 0.012)
    return Q, N, T


def fillers(R):
    """What stands in a parking space when the player has no car for it."""
    from cars_a import Brawler, Sprint
    for i, (x, z, a) in enumerate(SLOTS):
        part = 'fill%d' % i
        M = rotm('y', a)
        def put(cls, P, N, T): R.add(cls, P @ M.T + [x, 0, z], N @ M.T, T, part)
        def b(cls, size, c, r=0.01, rot=None): put(cls, *fix_winding(*rbox(size, r, 1 if r > 0.006 else 0, (c[0], c[1] + size[1] / 2, c[2]), rot)))
        if i in (0, 3):
            Q, N, T = cover(Brawler if i == 0 else Sprint)
            Q, N, T = fix_winding(Q, N, T)
            stripe = np.abs(Q[T].mean(1)[:, 0]) < 0.30
            put('canvas', Q, N, T[~stripe]); put('band' if i == 0 else 'cream', Q, N, T[stripe])
        elif i == 1:        # pallet with tyres and crates
            for k in range(5): b('wood', (0.14, 0.03, 1.2), (-0.5 + k * 0.25, 0.12, -0.6), 0.0)
            for k in (-0.45, 0, 0.45): b('woodDark', (1.2, 0.10, 0.10), (0, 0.02, -0.6 + k), 0.0)
            for sx, sz, n in ((-0.30, -0.9, 4), (0.36, -0.86, 3), (0.02, -0.28, 5)):
                for k in range(n):
                    for prof, c in (([(-0.11, 0.24), (-0.10, 0.31), (-0.08, 0.33), (0.08, 0.33), (0.10, 0.31), (0.11, 0.24)], 'rubber'),):
                        P, N, T = lathe(prof, 16, 'y'); put(c, P + [sx, 0.265 + k * 0.225, sz], N, T)
            b('cardboard', (0.8, 0.5, 0.6), (-0.2, 0, 1.0), 0.012); b('teal', (0.5, 0.34, 0.5), (0.55, 0, 1.2), 0.015); b('cardboard', (0.5, 0.36, 0.44), (-0.15, 0.5, 1.0), 0.012)
        else:               # engine crane
            for s in (-1, 1): b('crane', (0.10, 0.10, 1.6), (s * 0.42, 0.10, 0.0), 0.0); b('rubber', (0.05, 0.14, 0.14), (s * 0.42, 0.0, -0.74), 0.02); b('rubber', (0.05, 0.14, 0.14), (s * 0.42, 0.0, 0.74), 0.02)
            b('crane', (0.94, 0.10, 0.12), (0, 0.10, 0.74), 0.0); b('crane', (0.14, 1.55, 0.14), (0, 0.15, 0.74), 0.0)
            put('crane', *fix_winding(*rbox((0.12, 0.14, 1.75), 1e-6, 0, (0, 1.80, 0.0), rotm('x', 0.12)))); P, N, T = tube([(0, 0.75, 0.70), (0, 1.62, 0.28)], 0.045, 8); put('steel', P, N, T)
            P, N, T = tube([(0, 1.86, -0.82), (0, 1.25, -0.82)], 0.012, 5); put('steel', P, N, T); b('steel', (0.42, 0.42, 0.55), (0, 0.78, -0.82), 0.04); b('red', (0.34, 0.10, 0.48), (0, 1.20, -0.82), 0.03)


# ------------------------------------------------------------------------------------------------------------ street
def outside(R):
    """Dusk street behind the side door. Runs along z."""
    P = 'out'
    x = X + 0.2
    R.plane('kerb', (x, -0.02, -16), (3.0, 0, 0), (0, 0, 30), (0, 1, 0), 3, P)
    R.plane('asphalt', (x + 3.0, -0.14, -40), (9.0, 0, 0), (0, 0, 80), (0, 1, 0), 8, P)
    R.plane('kerb', (x + 12.0, -0.02, -40), (3.5, 0, 0), (0, 0, 80), (0, 1, 0), 8, P)
    for i in range(9): R.plane('line', (x + 7.4, -0.13, -26 + i * 6), (0.16, 0, 0), (0, 0, 2.6), (0, 1, 0), 9, P)
    rng = np.random.default_rng(8); z = -40; i = 0
    while z < 34:
        w, h = 8 + 5 * rng.random(), 7 + 8 * rng.random()
        R.box(('wallA', 'wallB', 'wallC')[i % 3], (9, h, w), (x + 20, 0, z + w / 2), 0.0, part=P)
        R.box(('red', 'teal', 'orange')[i % 3], (1.3, 0.14, w * 0.8), (x + 15.0, 2.9, z + w / 2), 0.0, rotm('z', 0.3), part=P)
        # shop front: panes with frames, a door, goods in the window
        k = 5; pw = w * 0.76 / k
        for j in range(k):
            zc = z + w * 0.12 + (j + 0.5) * pw
            door = j == (i * 2 + 1) % k
            R.box(('windowLit', 'shopA', 'windowLit', 'shopB', 'shopA')[(j + i) % 5], (0.1, 2.3 if door else 1.75, pw - 0.14), (x + 15.44, 0.12 if door else 0.72, zc), 0.0, part='outglow')
            if not door:
                for q in range(int(rng.integers(1, 4))): R.box('black', (0.08, 0.25 + 0.9 * rng.random(), 0.18 + 0.4 * rng.random()), (x + 15.36, 0.72, zc + (rng.random() - 0.5) * pw * 0.6), 0.0, part=P)
            else: R.box('black', (0.10, 0.06, pw - 0.3), (x + 15.36, 1.1, zc), 0.0, part=P)
        R.box('wallB' if i % 2 else 'dado', (0.2, 0.60, w * 0.78), (x + 15.44, 0.08, z + w / 2), 0.0, part=P)
        R.box(('teal', 'red', 'yellow')[i % 3], (0.16, 0.55, w * 0.5), (x + 15.40, 3.25, z + w / 2), 0.0, part=P)
        for fy in np.arange(4.2, h - 1.4, 2.6):
            for fz in np.arange(1.1, w - 1.0, 1.9): R.box('windowLit' if rng.random() < 0.45 else 'windowDusk', (0.1, 1.4, 1.0), (x + 15.44, fy, z + fz + 0.4), 0.0, part='outglow')
        z += w; i += 1
    for pz in (-9.5, -1.4, 6.8):      # palms and street lamps
        R.tube('trunk', [(x + 13.0, 0, pz), (x + 13.05, 2.4, pz + 0.1), (x + 13.2, 5.2, pz + 0.3)], [0.17, 0.13, 0.10], 7, part=P)
        for i in range(8):
            a = i * TAU / 8; t = np.linspace(0, 1, 5); d = np.array([math.cos(a), 0, math.sin(a)])
            Q0 = np.array([x + 13.2, 5.2, pz + 0.3]) + d * (t[:, None] * 2.0) + np.stack([0 * t, 0.7 * t - 1.7 * t ** 2, 0 * t], 1)
            sd = np.cross(d, [0, 1, 0]); wv = 0.28 * np.sin((t * 0.9 + 0.1) * math.pi) ** 0.6
            Q, N, T = grid_mesh(np.stack([Q0 - sd * wv[:, None] - [0, 0.1, 0], Q0, Q0 + sd * wv[:, None] - [0, 0.1, 0]], 1))
            if N[:, 1].sum() < 0: N, T = -N, T[:, ::-1]
            R.add('leaf', Q, N, T, P); R.add('leaf', Q - N * 0.004, -N, T[:, ::-1], P)
        R.tube('steelDark', [(x + 2.6, 0, pz + 4.0), (x + 2.6, 5.4, pz + 4.0), (x + 3.4, 5.7, pz + 4.0)], 0.06, 6, part=P); R.box('lampWarm', (0.5, 0.08, 0.2), (x + 3.5, 5.6, pz + 4.0), 0.0, part='outglow')
    R.plane('sky', (x + 60, -5, -90), (0, 60, 0), (0, 0, 200), (-1, 0, 0), 30, 'outglow')


# ------------------------------------------------------------------------------------------------------------ mechanic
def mechanic():
    """Rosa, who runs the place: cap, boiler suit with rolled sleeves, tablet in one hand. Parts move as rigid pieces:
    legs, torso, head, arm with the tablet, free arm. Faces -z, 1.72 m tall."""
    M = {}
    def add(part, cls, P, N, T):
        M.setdefault('mech' + part, []).append((0, np.asarray(P, float), np.asarray(N, float), np.full(len(P), G[cls]), np.asarray(T, int)))
    def loft(part, cls, rings, n=16, cap=True):
        """Rings (centre xyz, rx, rz[, squareness]) from bottom to top."""
        a = np.linspace(0, TAU, n, endpoint=False)
        G_ = []
        for c, rx, rz, *q in rings:
            e = 2 / (q[0] if q else 2.3)
            G_.append(np.stack([c[0] + rx * np.sign(np.cos(a)) * np.abs(np.cos(a)) ** e, np.full(n, c[1]), c[2] + rz * np.sign(np.sin(a)) * np.abs(np.sin(a)) ** e], 1))
        G_ = np.array(G_).transpose(1, 0, 2)
        P, N, T = grid_mesh(G_, closed_u=True)
        mid = np.repeat(np.array([r[0] for r in rings], float)[None], n, 0).reshape(-1, 3)
        if ((P - mid) * N).sum() < 0: N, T = -N, T[:, ::-1]
        add(part, cls, *fix_winding(P, N, T))
        if cap:
            for k, s in ((0, -1), (len(rings) - 1, 1)):
                r = G_[:, k]; V = np.concatenate([r, r.mean(0)[None]])
                add(part, cls, *fix_winding(V, np.tile([0, float(s), 0], (n + 1, 1)), [(i, (i + 1) % n, n) for i in range(n)]))
    limb = lambda part, cls, path, r, n=12: add(part, cls, *fix_winding(*tube(np.array(path, float), r, n)))
    ball = lambda part, cls, size, c, rot=None, nu=16, nv=11: add(part, cls, *fix_winding(*ellipsoid(size, c, nu, nv, rot)))
    b = lambda part, cls, size, c, r=0.01, rot=None: add(part, cls, *fix_winding(*rbox(size, r, 2, c, rot)))
    # legs: weight on the right leg, left foot out
    for s, foot, knee in ((1, (0.115, 0.0, 0.02), (0.115, 0.47, -0.015)), (-1, (-0.20, 0.0, -0.10), (-0.155, 0.48, -0.075))):
        hip = (s * 0.088, 0.90, 0.0)
        limb('Legs', 'suit', [(foot[0], 0.13, foot[2] + 0.02), (foot[0], 0.22, foot[2] + 0.02), knee, ((knee[0] + hip[0]) / 2, 0.70, (knee[2] + hip[2]) / 2), hip], [0.082, 0.080, 0.078, 0.092, 0.105], 14)
        add('Legs', 'suitDark', *fix_winding(*rbox((0.115, 0.14, 0.03), 0.014, 2, (knee[0], 0.47, knee[2] - 0.068))))
        b('Legs', 'boot', (0.105, 0.105, 0.275), (foot[0], 0.058, foot[2] - 0.045), 0.045, rotm('y', -s * 0.18)); b('Legs', 'boot', (0.108, 0.13, 0.13), (foot[0], 0.12, foot[2] + 0.025), 0.045); b('Legs', 'black', (0.112, 0.03, 0.285), (foot[0], 0.015, foot[2] - 0.045), 0.012, rotm('y', -s * 0.18))
    # torso in the pelvis frame
    loft('Torso', 'suit', [((0, 0.86, 0), 0.150, 0.110), ((0, 0.93, 0), 0.170, 0.122), ((0, 1.02, 0), 0.148, 0.108), ((0, 1.10, 0), 0.146, 0.104), ((0, 1.20, 0), 0.168, 0.118), ((0, 1.30, 0), 0.186, 0.118), ((0, 1.38, 0.004), 0.180, 0.100), ((0, 1.43, 0.008), 0.118, 0.078), ((0, 1.452, 0.01), 0.068, 0.058)], 20)
    loft('Torso', 'suitDark', [((0, 1.028, 0), 0.154, 0.114), ((0, 1.075, 0), 0.151, 0.111)], 20)
    b('Torso', 'chrome', (0.055, 0.042, 0.012), (0, 1.052, -0.114), 0.005)
    b('Torso', 'cream', (0.085, 0.045, 0.008), (0.085, 1.30, -0.112), 0.004, rotm('y', -0.22)); b('Torso', 'suitDark', (0.075, 0.085, 0.012), (-0.085, 1.275, -0.113), 0.006, rotm('y', 0.22))
    b('Torso', 'suitDark', (0.012, 0.30, 0.010), (0, 1.24, -0.119), 0.004); b('Torso', 'orange', (0.13, 0.20, 0.020), (-0.135, 0.88, 0.085), 0.009, rotm('y', 0.7))
    limb('Torso', 'skin', [(0, 1.44, 0.012), (0, 1.52, 0.006)], [0.046, 0.044], 12)
    loft('Torso', 'shirt', [((0, 1.436, 0.010), 0.074, 0.064), ((0, 1.462, 0.010), 0.060, 0.056)], 14, False)
    for s in (-1, 1): ball('Torso', 'suit', (0.150, 0.150, 0.150), (s * 0.172, 1.352, 0.004))
    # head (pivot at the neck): face, ears, bob of hair, cap
    hy = 1.625
    ball('Head', 'skin', (0.168, 0.225, 0.200), (0, hy, -0.008)); ball('Head', 'skin', (0.125, 0.11, 0.125), (0, hy - 0.070, -0.030)); ball('Head', 'skin', (0.030, 0.034, 0.036), (0, hy - 0.020, -0.110), None, 10, 7)
    for s in (-1, 1):
        ball('Head', 'skin', (0.026, 0.055, 0.038), (s * 0.084, hy - 0.010, 0.008), None, 10, 7)
        ball('Head', 'white', (0.036, 0.022, 0.014), (s * 0.036, hy + 0.006, -0.0995), rotm('y', s * -0.32), 12, 7); ball('Head', 'black', (0.018, 0.021, 0.010), (s * 0.035, hy + 0.006, -0.1062), rotm('y', s * -0.32), 10, 7)
        b('Head', 'hair', (0.044, 0.009, 0.010), (s * 0.038, hy + 0.030, -0.101), 0.004, rotm('y', s * -0.32) @ rotm('z', s * 0.10))
    b('Head', 'leather', (0.042, 0.008, 0.008), (0.004, hy - 0.063, -0.0935), 0.003)
    # hair: cap of hair down to the neck, open at the face
    a, e = np.meshgrid(np.linspace(0.62, TAU - 0.62, 19), np.linspace(-0.95, 0.9, 9), indexing='ij')
    U = np.stack([np.sin(a) * np.cos(e), np.sin(e), -np.cos(a) * np.cos(e)], 2)
    flare = 1 + 0.10 * np.clip(-e, 0, 1)
    P = np.array([0, hy - 0.004, 0.004]) + U * np.array([0.099, 0.122, 0.115]) * flare[..., None]
    P[..., 1] = np.maximum(P[..., 1], hy - 0.105)
    Q, N, T = grid_mesh(P)
    if ((Q - [0, hy, 0]) * N).sum() < 0: N, T = -N, T[:, ::-1]
    add('Head', 'hair', *fix_winding(Q, N, T)); add('Head', 'hair', Q - N * 0.004, -N, fix_winding(Q, N, T)[2][:, ::-1])
    # cap with a short peak, turned a little
    a, e = np.meshgrid(np.linspace(0, TAU, 22, endpoint=False), np.linspace(0.0, math.pi / 2, 7), indexing='ij')
    P = np.array([0, hy + 0.040, 0.0]) + np.stack([np.cos(a) * np.cos(e) * 0.106, np.sin(e) ** 0.9 * 0.105, np.sin(a) * np.cos(e) * 0.122], 2)
    Q, N, T = grid_mesh(P, closed_u=True)
    if ((Q - [0, hy, 0]) * N).sum() < 0: N, T = -N, T[:, ::-1]
    add('Head', 'cap', *fix_winding(Q, N, T))
    a = np.linspace(-1.05, 1.05, 11)
    pk = np.stack([np.stack([np.sin(a) * r * 0.98, np.full(11, hy + 0.062) - 0.007 * k - 0.012 * np.abs(np.sin(a)) * k, -np.cos(a) * r * 1.12 - 0.004], 1) for k, r in enumerate((0.098, 0.122, 0.143))], 1)
    Q, N, T = grid_mesh(pk)
    if N[:, 1].sum() < 0: N, T = -N, T[:, ::-1]
    F = fix_winding(Q, N, T)[2]
    add('Head', 'cap', Q, N, F); add('Head', 'suitDark', Q - [0, 0.007, 0], -N, F[:, ::-1])
    b('Head', 'cream', (0.050, 0.040, 0.008), (0, hy + 0.088, -0.112), 0.004, rotm('x', -0.35)); ball('Head', 'cap', (0.022, 0.014, 0.022), (0, hy + 0.146, 0.0), None, 8, 5)
    # arm with the tablet: elbow bent, forearm in front of the belly (person's left = +x when facing -z ... mirrored freely)
    sh = np.array([0.185, 1.355, 0.004]); el = np.array([0.245, 1.105, 0.02]); ha = np.array([0.085, 1.125, -0.215])
    limb('ArmA', 'suit', [sh, (sh + el) / 2 + [0.012, 0, 0], el + [0, 0.03, 0], el + (ha - el) * 0.16], [0.064, 0.058, 0.054, 0.056], 12); limb('ArmA', 'suitDark', [el + (ha - el) * 0.13, el + (ha - el) * 0.24], 0.058, 12)
    limb('ArmA', 'skin', [el + (ha - el) * 0.2, el + (ha - el) * 0.55, el + (ha - el) * 0.92], [0.040, 0.038, 0.029], 10); b('ArmA', 'black', (0.075, 0.085, 0.045), ha + [-0.01, 0, -0.012], 0.02, rotm('y', 0.6))
    tr = rotm('y', 0.12) @ rotm('x', -0.62)
    b('ArmA', 'steelDark', (0.20, 0.275, 0.014), ha + [-0.055, 0.045, -0.045], 0.007, tr); b('ArmA', 'screenOn', (0.178, 0.245, 0.006), ha + [-0.055, 0.045, -0.045] + tr @ np.array([0, 0, 0.007]), 0.002, tr)
    # free arm: hand on the hip
    sh = np.array([-0.185, 1.355, 0.004]); el = np.array([-0.355, 1.150, 0.075]); ha = np.array([-0.178, 1.000, -0.010])
    limb('ArmB', 'suit', [sh, (sh + el) / 2 + [-0.008, 0.008, 0], el, el + (ha - el) * 0.15], [0.064, 0.058, 0.053, 0.055], 12); limb('ArmB', 'suitDark', [el + (ha - el) * 0.12, el + (ha - el) * 0.24], 0.057, 12)
    limb('ArmB', 'skin', [el + (ha - el) * 0.2, el + (ha - el) * 0.6, el + (ha - el) * 0.95], [0.039, 0.036, 0.028], 10); b('ArmB', 'black', (0.075, 0.080, 0.050), ha + [0.012, 0, 0], 0.02, rotm('z', 0.7))
    return M


def mask():
    """Invisible lid that lets the key light through an oval hole: the pool of light on the bay."""
    from mathutils.geometry import delaunay_2d_cdt
    from mathutils import Vector
    n = 48
    a = np.linspace(0, TAU, n, endpoint=False)
    hole = np.stack([np.cos(a) * 1.0, np.sin(a) * 1.0], 1)
    out = np.array([(-30, -30), (30, -30), (30, 30), (-30, 30)], float)
    pts = np.concatenate([hole, out])
    vo, _, fo, *_ = delaunay_2d_cdt([Vector(map(float, p)) for p in pts], [(i, (i + 1) % n) for i in range(n)] + [(n + i, n + (i + 1) % 4) for i in range(4)], [], 0, 1e-6, False)
    V = np.array([(v.x, 0, v.y) for v in vo]); F = np.array([f for f in fo if len(f) == 3])
    F = F[~inside(hole, V[F].mean(1)[:, [0, 2]])]
    return fix_winding(V, np.tile([0, 1.0, 0], (len(V), 1)), F)


def build_garage():
    from export import weld, occlusion
    Detail.lod = 0
    R = Room()
    ground(R); bay(R); shell(R); rig(R); tool_wall(R); left_wall(R); lift(R); right_wall(R); front_wall(R); back_floor(R); fillers(R); outside(R)
    for x, y, z in ((-7.9, 3.55, -5.0), (-7.9, 3.7, 0.2), (-7.9, 3.7, 4.6), (7.9, 3.55, -8.2), (7.7, 3.7, 4.0), (-3.6, 3.75, 12.3), (0.0, 3.75, 12.3), (3.6, 3.75, 12.3), (-6.4, 3.55, -8.3)): R.lamp(x, y, z)
    # everything overhead goes into its own part, which casts no shadow: the key light shines through the roof
    R.p['roof'] = [e for e in R.p['static'] if e[1][:, 1].min() > 3.7]
    R.p['static'] = [e for e in R.p['static'] if e[1][:, 1].min() <= 3.7]
    for l in R.p.values():
        for e in l: e[1][:, 1] -= STEP
    items = {}
    for n, l in R.p.items():
        m = Mesh(); m.parts['a'] = l
        items[n] = weld(*m.merged('a'))
    block = [(P, N, C, T, 0) for _, P, N, C, T in R.p['static'] + R.p['roof']]
    aos = {}
    for n, v in items.items():
        if n in ('out', 'outglow', 'glow'): aos[n] = np.ones(len(v[0]))
        else:
            extra = [(P, N, C, T, 0) for _, P, N, C, T in R.p[n]] if n.startswith('fill') else [(P, N, C, T, 0) for _, P, N, C, T in R.p['floor']] if n == 'static' else []
            aos[n] = occlusion([v], block + extra, 28, 1.4)[0]
    out = {n: (*v, aos[n]) for n, v in items.items()}
    mech = mechanic()
    mb = [(P, N, C, T, 0) for l in mech.values() for _, P, N, C, T in l]
    for n, l in mech.items():
        m = Mesh(); m.parts['a'] = l
        v = weld(*m.merged('a')); ao = occlusion([v], mb, 24, 0.5)[0]; out[n] = (*v, 0.65 + 0.35 * ao if n == 'mechHead' else ao)
    P, N, T = mask()
    out['mask'] = (P, N, np.zeros(len(P), int), T, 0, np.ones(len(P)))
    return out, {'classes': GC, 'step': STEP, 'room': [X, ZF, ZB, HT], 'slots': SLOTS, 'lift': [LIFT[0], 1.90 - STEP - 0.17, LIFT[1]]}
