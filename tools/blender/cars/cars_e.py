"""Cheap thrills: a tiny city car, an old work pickup, a 70s outlaw and a lifted desert truck."""
from cars_a import *
from cars_d import Blown, ledge


class Cheap(Street):
    """What these four share: something to look at behind a bumper that came off, calm highlights."""

    def make_surfaces(self):
        super().make_surfaces()
        self.gh.dom_scale = (1.0, 2.5)          # triangles run along the car

    def calm(self, uv): return np.ones(len(uv), bool)       # which grid points of the skin may stay

    def body_skin(self):
        s = self.skin
        cols, rows = self.lat(s)
        self.cols_ = cols
        cuts = self.skin_cuts() + [Cut(self.arch_poly(z), hole=True, wall=0.05, wallcls='gap', roll=0.012, step=9) for z in self.za]
        rings, *rest = self.feature_pts(cols)
        pick = lambda q: q[self.calm(q)] if len(q) and not Detail.lod else q
        trim_surface(self.m, s, s.bounds(cols, rows), pick(lattice(cols[1:-1], rows[1:-1])), cuts, 'shell', extra_pts=[rings] + [pick(q) for q in rest])

    BAY_Y = 0.30                # floor of the engine bay

    def engine_bay(self):
        n = len(self.m.parts.get('cabin', []))
        super().engine_bay()
        for _, P, *_ in self.m.parts['cabin'][n:]: P[:, 1] = np.maximum(P[:, 1], self.BAY_Y)

    def behind(self, front, t, y, inset=0.10):
        """Dark bodywork and a steel beam behind the bumper: from the middle to t, up to height y."""
        if Detail.lod: return
        s, n = self.skin, 12
        S = np.linspace(0, s.S(t), n) if front else np.linspace(s.S(t), s.length, n)
        uv = np.array([[(q, v) for v in np.linspace(0.02, self.vy(s, q, y) + 0.03, 3)] for q in S])
        P = (s.P(uv.reshape(-1, 2)) - s.normal(uv.reshape(-1, 2)) * inset).reshape(n, 3, 3)
        d = (0, 0, -1.0 if front else 1.0)
        self.m.add('shell', 'under', *facing(grid_mesh(P), d), prio=1)
        M = P[:, 1]
        T = np.gradient(M, axis=0); T[:, 1] = 0; T /= np.linalg.norm(T, axis=1, keepdims=True)
        O = np.stack([T[:, 2], np.zeros(n), -T[:, 0]], 1)
        self.m.add('shell', 'disc', *facing(sweep(M, (O, np.tile([0, 1.0, 0], (n, 1))), [(0.0, -0.045), (0.030, -0.040), (0.030, 0.040), (0.0, 0.045)], sharp=(1, 2)), d), prio=1)

    def arch_band(self, w, cls='trim'):
        """The edge of the wheel openings in another colour, so the lip on it has no painted inside."""
        return [Cut(self.arch_poly(z, self.axle(z)[1] + w), cls=cls) for z in self.za]


class Pocket(RoofSpoilers, Cheap, Car):
    """Tiny city car: round eyes that stick out of the wings, a button nose, a grin with its tongue out, a cream lid with a
    fabric roof."""
    name = 'zippa-pocket'
    L, W, H, WB, R = 3.30, 1.50, 1.49, 2.20, 0.285
    TYRE = 0.165
    ARCH = 0.040
    FLARE = (0.022, 0.085)
    ROUNDEL = (-0.10, 0.60, 0.19)
    ROOF_Z = 1.05
    HOOD_END = -0.85
    WING_Z = 1.17
    WIPERS = ((-0.42, 0.04), (0.06, 0.46))
    ROOF_CLS = PILLAR = 'white'
    COLORS = dict(white='#f3ead4', seat='#8a5a38', seat2='#e4d8bf', interior='#5a4636', liner='#37343c', accent='#d8322a')

    def spec(self):
        hw = Line([(-1.65, 0.655), (-1.10, 0.712), (0.0, 0.727), (1.10, 0.722), (1.65, 0.660)], 0.4)
        yb = Line([(-1.65, 0.215), (-1.2, 0.180), (1.2, 0.180), (1.65, 0.225)], 0.2)
        yt = Line([(-1.65, 0.735), (-1.45, 0.790, 0.12), (-0.85, 0.900, 0.3), (0.5, 0.935, 0.4), (1.65, 0.955)], 0.3)
        A = Rail(-1.645, 1.645, hw, Line([(-1.65, 0.50), (1.65, 0.54)]), 0.13, 0.075, (0.25, 0.28), (0.20, 0.20))
        self.rails = [
            A.variant(0.050, 0.050, 0.050, yb),
            A.variant(0.004, 0.004, 0.004, yb.shift(0.075)),
            A.variant(0.0, 0.0, 0.0),
            A.variant(0.024, 0.010, 0.006, yt.shift(-0.100)),
            A.variant(0.070, 0.034, 0.040, yt),
            A.variant(0.150, 0.080, 0.105, yt.shift(0.012)),
        ]
        self.radii = [0, 0.045, 0.080, 0.080, 0.065, 0]
        self.ref = 2
        self.crown = [(-1.65, 0.045), (-0.8, 0.060), (1.65, 0.03)]
        self.ramp = (0.40, 0.3)
        ghw = lambda z: hw(z) - 0.082
        ry = Line([(-0.5, 1.385), (-0.10, 1.447), (0.65, 1.462), (1.4, 1.415)], 0.4)
        rw = Line([(-0.5, 0.535), (0.2, 0.572), (1.4, 0.530)], 0.3)
        base = Rail(-1.045, 1.565, ghw, 0, 0.18, 0.06, (0.18, 0.19), (0.15, 0.15))
        top = Rail(-0.44, 1.375, rw, ry, 0.11, 0.05, (0.15, 0.17), (0.15, 0.15))
        mid = Rail(-0.77, 1.515, lambda z: (ghw(z) + rw(z)) / 2 + 0.020, Line([(-0.8, 1.135), (1.6, 1.185)]), 0.145, 0.055, (0.165, 0.18), (0.15, 0.15))
        self.gh_rails = [base, mid, top, top.variant(0.085, 0.07, 0.085, ry.shift(0.026))]
        self.gh_radii = [0, 0.35, 0.065, 0]
        self.roof_crown = 0.026
        self.HOOD = dict(front=0.012, side=0.030, rear=0.06)

    seat_z, seat_x, seat_y, seat_back = 0.14, 0.31, 0.38, 0.50
    DASH = dict(z=-0.60, y=0.90)
    dash_w, cabin_end, REAR_BENCH = 1.16, 1.40, 0.92

    def hood_poly(self):
        """A narrow lid between the eyes."""
        return super().hood_poly(x_max=lambda z: 0.315 + 0.28 * smooth(-1.36, -0.95, z))

    def side_cuts(self):
        return [self.door_cuts(-0.70, 0.45, 0.295, 0.08, 0.03, 0.02),
                Cut(self.side([(-1.0, 0.0), (1.0, 0.0), (1.0, 0.272), (-1.0, 0.272)]), cls='trim'),
                self.handle_cut(0.30, 0.825, 0.15), self.fuel_flap(1.13, 0.825, 0.050)] + self.arch_band(0.012)

    def smile(self, x, y0, h, up):
        q = np.linspace(0, 1, 9)
        lo = [(-0.3, y0)] + [(x * i, y0 + up * i ** 2.6) for i in q]
        return lo + [(x * i + 0.006, y0 + h + (up - h * 0.55) * i ** 2.6) for i in q[::-1]] + [(-0.3, y0 + h)]

    def front_cuts(self):
        t = self.tz(-0.80)
        c = [self.bumper_cut(True, [(-0.5, 0.480), (1.0, 0.480), (t, 0.490), (t, 0.0), (-0.5, 0.0)])]
        c.append(Cut(self.front(self.smile(0.400, 0.305, 0.095, 0.070)), cls='grille', depth=0.055, wallcls='trim', roll=0.012))
        c.append(Cut(self.front([(-0.3, 0.05), (0.52, 0.05), (0.47, 0.262, 0.03), (-0.3, 0.262)]), cls='trim'))
        c.append(Cut(self.front(circle(self.EYE[:2], self.EYE[2], 20), raw=True), hole=True, wall=0.0))
        return c

    def rear_cuts(self):
        t = self.tz(0.80)
        c = [self.bumper_cut(False, [(t, 0.490), (4.0, 0.480), (5.5, 0.480), (5.5, 0.0), (t, 0.0)])]
        c.append(Cut(self.rear([(-0.3, 0.05), (0.50, 0.05), (0.44, 0.325, 0.04), (-0.3, 0.325)]), cls='trim'))
        return c + self.boot(0.395, 0.505, 1.45, 0.40)

    def top_cuts(self): return self.boot_top()

    def windows(self):
        ka, kb = 0.16, 1.66
        self.door_gh = self.gk([(-0.66, -0.2), (('t', 1.70), 1.77, 0.05), (0.415, 1.77, 0.03), (0.465, -0.2)])
        return [
            ('glass', self.gk([(('t', -1), 0.12), (('t', 1.42), 0.12, 0.06), (('t', 1.42), 1.66, 0.07), (('t', -1), 1.66)]), 0.016),
            ('glassdoorR', self.gk([(('t', 1.86), ka, 0.03), (('t', 1.82), kb, 0.07), (0.350, kb, 0.04), (0.395, ka, 0.04)]), 0.014),
            ('glass', self.gk([(0.530, ka, 0.04), (0.485, kb, 0.05), (0.98, kb, 0.11), (1.16, ka, 0.08)]), 0.014),
            ('glass', self.gk([(('t', 3.72), 0.18, 0.08), (('t', 3.72), 1.62, 0.08), (('t', 6), 1.62), (('t', 6), 0.18)]), 0.016),
        ]

    SUNROOF = (-0.12, 0.80, 0.385)

    def roof_cuts(self):
        a, b, x = self.SUNROOF
        return [Cut(rpoly([(-0.2, a), (x, a, 0.05), (x, b, 0.05), (-0.2, b)]), cls='liner', depth=0.004, wallcls='chrome', roll=0.003)]

    def side_details(self):
        self.handle(0.30, 0.825, cls='chrome', w=0.13, h=0.024)
        self.arch_lip('trim', 0.010, 0.030)
        a, b, x = self.SUNROOF
        if Detail.lod: return
        for z in np.linspace(a + 0.10, b - 0.17, 5):        # hoops under the fabric
            X = np.linspace(-x + 0.012, x - 0.012, 9)
            P = np.array([[q, self.roof_y(abs(q), z) - 0.006, z] for q in X])
            self.m.add('shell', 'liner', *tube(P, 0.014, 6), False, 1)
        X = np.linspace(-x + 0.01, x - 0.01, 9)
        P = np.array([[q, self.roof_y(abs(q), b - 0.05) + 0.012, b - 0.05] for q in X])
        self.m.add('shell', 'liner', *tube(P, 0.030, 9), False, 1)
        for q in (-0.22, 0.22): self.box('shell', 'seat', (0.030, 0.008, 0.10), (q, self.roof_y(abs(q), b - 0.05) + 0.042, b - 0.05), 0.003, mirror=False)
        self.aerial(-0.30, 0.22)

    EYE = (0.500, 0.690, 0.112)

    def front_details(self):
        x, y, r = self.EYE
        P, _ = self.on_front(x, 0.640)
        c, a = np.array([x, y, P[2] - 0.010]), np.array([0.16, 0.10, -1.0])
        # the pod runs back into the wing
        q = np.linspace(0, 1, 9 if not Detail.lod else 4)
        self.ring('shell', 'paint', c, a, [(-0.46 * (1 - i), max(1e-3, r * 1.20 * (1 - (1 - i) ** 2.4) ** 0.5)) for i in q], 26, prio=0)
        self.ring('shell', 'paint', c, a, [(0.0, r * 1.20), (0.012, r * 1.17), (0.010, r * 1.05)], 26, prio=0)
        self.reflector(c + [0, 0, -0.004], a, r)
        self.anchors['headlights'] += [[c[0], c[1], c[2] - 0.05], [-c[0], c[1], c[2] - 0.05]]
        # cheeks: indicators, nose: the maker's mark on a button
        P, N = self.on_front(0.560, 0.520)
        self.ring('shell', 'chrome', P, N, [(-0.01, 0.042), (0.008, 0.042), (0.011, 0.036), (0.004, 0.034)], 18)
        self.dome('shell', 'amber', P, N, 0.035, 0.018, 16, rings=3)
        P, N = self.on_front(5e-4, 0.600)
        P[0] = 0; N = np.array([0, N[1], N[2]])
        self.ring('shell', 'chrome', P, N, [(-0.01, 0.062), (0.010, 0.062), (0.016, 0.054), (0.012, 0.048)], 26, False)
        self.dome('shell', 'trim', P + N * 0.008, N, 0.050, 0.012, 22, False, rings=3)
        self.emblem(self.mark, 0, 0, 0.034, cls='white', h=0.006, PN=(P + N * 0.016, N))
        # the tongue is a tow strap
        if not Detail.lod:
            x, w = 0.150, 0.034
            z = self.on_front(x, 0.340)[0][2]
            path = np.array([(x, 0.352, z + 0.05), (x, 0.350, z + 0.01), (x, 0.338, z - 0.020), (x, 0.300, z - 0.034), (x, 0.262, z - 0.036), (x, 0.246, z - 0.030)])
            T = np.gradient(path, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True)
            X = np.tile([1.0, 0, 0], (6, 1))
            self.m.add('bumperF', 'accent', *facing(sweep(path, (X, np.cross(T, X)), [(-w, -0.004), (-w, 0.004), (w, 0.004), (w, -0.004)], sharp=(1, 2)), (0, 0, -1)), False, 1)
            self.box('bumperF', 'white', (0.012, 0.070, 0.004), (x, 0.292, z - 0.040), 0.001, mirror=False)
        self.slats((0.330, 0.352), 0, 0.30, 'bumperF', depth=0.02, h=0.004, out=0.030)
        self.behind(True, 1.95, 0.45)

    def rear_details(self):
        P, N = self.on_rear(0.520, 0.720)
        a = np.array([0.16, 0.02, 1.0])
        c = P + [0, 0, -0.012]
        self.ring('shell', 'chrome', c, a, [(-0.03, 0.098), (0.016, 0.098), (0.022, 0.090), (0.014, 0.084)], 28)
        self.ring('shell', 'tail', c, a, [(0.014, 0.085), (0.026, 0.070), (0.026, 0.050)], 24)
        self.ring('shell', 'taildark', c, a, [(0.026, 0.050), (0.022, 0.046), (0.022, 0.042)], 22)
        self.dome('shell', 'tail', c + a * 0.020, a, 0.043, 0.012, 18, rings=2)
        self.anchors['taillights'] += [[P[0], P[1], P[2]], [-P[0], P[1], P[2]]]
        for x, cl in ((0.565, 'amber'), (0.478, 'reverse')):
            P, N = self.on_rear(x, 0.570)
            self.ring('shell', 'chrome', P, N, [(-0.01, 0.038), (0.006, 0.038), (0.009, 0.033), (0.003, 0.031)], 16)
            self.dome('shell', cl, P, N, 0.032, 0.014, 14, rings=2)
        P, N = self.on_rear(1e-3, 0.735)
        self.box('shell', 'chrome', (0.30, 0.030, 0.026), P + N * 0.006, 0.010, mirror=False)
        self.tail_word('Pocket', 0.074, 0.20, 0.822, cls='trim', bold=0.02)
        self.wipers(((-0.05, 0.28),), (0.16, 0.24), rear=True)
        self.behind(False, 3.10, 0.45)

    MIRROR = dict(z=-0.56, y=1.010, size=(0.135, 0.125, 0.085), out=0.070, cls='white')
    EXH = [dict(x=0.062, y=0.262, r=0.040)]
    PLATE_AT = dict(y=0.630, panel='shell')
    KIT = dict(lip=0.040, skirt=0.022, diff=(0.40, 0.22), lipcls='trim', over=0.045, reach=0.11, canard=True)

    def cabin(self):
        super().cabin()
        if Detail.lod: return
        P, N = self.on_glass(0.0, 1.45)      # dice under the mirror
        for x, y, r in ((-0.028, -0.150, 0.4), (0.030, -0.185, -0.3)):
            c = P + np.array([x, y, 0.07])
            self.box('cabin', 'seat2', (0.044, 0.044, 0.044), c, 0.007, rotm('y', r) @ rotm('x', 0.3), mirror=False)
            self.m.add('cabin', 'accent', *tube([P + [x * 0.2, -0.05, 0.07], c + [0, 0.02, 0]], 0.0025, 4), False, 1)

    hood_bumps = {
        1: [lambda x, z: 0.045 * smooth(-0.015, 0.03, 0.17 - x) * smooth(-1.32, -1.28, z) * (1 - smooth(-1.24, -1.02, z))],
        2: [],
    }

    def hood_cuts(self, k):
        if k == 1: return [Cut(rpoly([(-0.2, -1.325), (0.155, -1.325), (0.155, -1.278), (-0.2, -1.278)]), cls='grille', only='hood1')]
        return [Cut(rpoly([(0.07, z, 0.01), (0.20, z + 0.02, 0.01), (0.20, z + 0.05, 0.01), (0.07, z + 0.03, 0.01)]), cls='gap', depth=0.012, only='hood2', wallcls='carbon') for z in (-1.34, -1.26, -1.18)]


class Truck(Cheap):
    """Pickups: a cab with its own back wall, a gap, and a bed to put things in."""
    GAP_Z = 0.50                # gap between cab and bed
    GLASS_STEP = 0.12
    STEP = False                # the bed is narrower than the cab

    def make_surfaces(self):
        super().make_surfaces()
        self.top.dom_scale = (2.4, 1.0)

    def lat(self, surf, side=0.13, face=0.12, corner=8, rc=4, straight=0.11): return super().lat(surf, *((side, face, corner, rc, straight) if Detail.lod else (0.20, 0.14, min(corner, 7), 5 if surf is self.gh else rc, 0.18)))

    def feature_pts(self, cols):
        pts = super().feature_pts(cols)
        if Detail.lod or not self.STEP: return pts
        s = self.skin
        v = s.rows(3, 0.12)
        return pts + [np.array([(self.sz(s, self.GAP_Z + d, 2.0), q) for d in (-0.07, -0.05, -0.03, 0.03, 0.05, 0.07) for q in v[1:-1]])]

    def cab_gap(self, w=0.014):
        """The slot behind the cab, on the flanks."""
        s = self.skin
        up = [(self.sz(s, self.GAP_Z - w, k), float(s.V(k))) for k in range(s.K)]
        dn = [(self.sz(s, self.GAP_Z + w, k), float(s.V(k))) for k in range(s.K)]
        e = s.height + 0.05
        return Cut(np.array([(up[0][0], -0.05)] + up + [(up[-1][0], e), (dn[-1][0], e)] + dn[::-1] + [(dn[0][0], -0.05)]), cls='gap', depth=0.05, wallcls='gap', roll=0.008, step=0.2)

    def cab_gap_top(self, w=0.014):
        a, b = self.GAP_Z - w, self.GAP_Z + w
        return Cut(np.array([(-0.2, a), (2.0, a), (2.0, b), (-0.2, b)]), cls='gap', depth=0.05, wallcls='gap', roll=0.008, step=0.2)

    def lay(self, cls, size, c, r=0.01, a=0.0, rot=None, part='shell', seg=1):
        """Something loose in the bed."""
        self.box(part, cls, size, c, r, rotm('y', a) if rot is None else rot, seg, False)

    def tub(self, zf, zr, w, *a): super().tub(zf, zr, min(w, 0.74), *a)

    def spare(self, c, r, w, axis=(0, 1, 0), lugs=20, rim='rim'):
        """Spare wheel; c is the middle of the tyre."""
        c = np.array(c, float)
        far = Detail.lod
        prof = [(-w * 0.42, r * 0.60), (-w * 0.5, r * 0.78), (-w * 0.40, r * 0.97), (-w * 0.24, r), (w * 0.24, r), (w * 0.40, r * 0.97), (w * 0.5, r * 0.78), (w * 0.42, r * 0.60)]
        self.ring('shell', 'rubber', c, axis, prof if not far else prof[1::2] + prof[-1:], 26, False)
        self.ring('shell', rim, c, axis, [(w * 0.36, r * 0.63), (w * 0.44, r * 0.60), (w * 0.28, r * 0.53), (w * 0.20, r * 0.42), (w * 0.34, r * 0.30), (w * 0.36, r * 0.16), (w * 0.36, 1e-3)], 24, False)
        if far: return
        a = np.array(axis, float); a /= np.linalg.norm(a)
        u = np.cross(a, [0, 0, 1.0] if abs(a[2]) < 0.9 else [1.0, 0, 0]); u /= np.linalg.norm(u)
        v = np.cross(a, u)
        for i in range(6):
            q = i * math.pi / 3
            self.ring('shell', 'gap', c + a * w * 0.245 + (u * math.cos(q) + v * math.sin(q)) * r * 0.45, a, [(0.0, r * 0.055), (0.004, r * 0.05), (0.004, 1e-3)], 9, False)
        for i in range(lugs):       # tread
            q = i * 2 * math.pi / lugs
            d = u * math.cos(q) + v * math.sin(q)
            M = np.stack([d, a, np.cross(d, a)], 1)
            for s in (-1, 1): self.box('shell', 'rubber', (0.022, w * 0.40, r * 0.17), c + d * (r + 0.004) + a * s * w * 0.23, 0.003, M, 0, False)


class Wings:
    """Separate wings that stand out from a narrower body.
    WINGS = (half width, reach above the opening, stretch forwards, stretch backwards) for front and rear."""
    WING_ROWS = (-0.046, -0.018, 0.010, 0.038, 0.068, 0.105, 0.160, 0.235, 0.310)      # rows of the mesh, from the edge inwards

    def wing_rho(self, i, z, y):
        d, k = z - self.za[i], self.WINGS[i]
        return np.hypot(d * np.where(d < 0, k[2], k[3]), np.maximum(y - self.R, 0))

    def arch_flare(self, P, t):
        side = smooth(0.95, 1.5, t) * (1 - smooth(3.6, 4.2, t))
        for i in (0, 1):
            x, reach = self.WINGS[i][:2]
            q = np.clip(hinge(self.ra + reach - self.wing_rho(i, P[:, 2], P[:, 1]), self.WING_FILLET) / self.WING_EDGE, 0, 1)
            P[:, 0] += np.maximum(x - 0.10 * np.maximum(P[:, 1] - self.R, 0) ** 1.5 - self.WING_CROWN * (P[:, 2] - self.za[i]) ** 2 - P[:, 0], 0) * (1 - (1 - q) ** 2.6) * side
        return P

    def wing_ring(self, i, d, n):
        """Outline of a wing, d inside its edge, in the side view."""
        a = np.linspace(0, 2 * math.pi, n, endpoint=False)
        r, k = self.ra + self.WINGS[i][1] - d, self.WINGS[i]
        c = np.cos(a)
        z = self.za[i] + r * c / np.where(c < 0, k[2], k[3])
        y = np.where(np.sin(a) > 0, self.R + r * np.sin(a), 0.02)
        s = self.skin
        return s.inv('zy', np.stack([np.clip(z, *self.WING_Z), y], 1), (s.S(1.02), s.S(3.98), 0, s.height))

    def wing_cuts(self):
        return [Cut(self.wing_ring(i, d, 20), step=9) for i in (0, 1) for d in (0.0, 0.10)] if Detail.lod else []

    def arch_pts(self):
        """Mesh rows that follow the wings, then the openings; the points of all rows line up, so highlights run clean."""
        if Detail.lod: return super().arch_pts()
        s, out = self.skin, []
        for i, z in enumerate(self.za):
            for d in self.WING_ROWS:
                q = self.wing_ring(i, d, 96)
                P = s.P(q)
                low = [q[k] + (q[m] - q[k]) * np.linspace(0, 1, 7)[1:-1, None] for k, m in ((0, 95), (48, 49))]      # straight down from the axle
                q = np.concatenate([q[(P[:, 1] > self.R + 0.004) & (np.hypot(P[:, 2] - z, P[:, 1] - self.R) > self.ra + 0.045)], *low])
                out.append(q[q[:, 1] > 0.01])
            a = np.linspace(-0.1, math.pi + 0.1, 40)
            q = s.inv('zy', np.stack([z + (self.ra + 0.028) * np.cos(a), self.R + (self.ra + 0.028) * np.sin(a)], 1), (s.S(1.02), s.S(3.98), 0, s.height))
            out.insert(0, q[q[:, 1] > 0.01])
        return np.concatenate(out)

    def calm(self, uv):
        P = self.skin.P(uv)
        t = self.skin.T(uv[:, 0])
        near = np.min([self.wing_rho(i, P[:, 2], P[:, 1]) - self.ra - self.WINGS[i][1] for i in (0, 1)], 0)
        return (near > 0.07) | (t < 1.6) | (t > 3.8) | (P[:, 2] < self.WING_Z[0] + 0.02)

    def skin_cuts(self): return self.wing_cuts() + super().skin_cuts()


def blob(z, y, rz, ry, seed, n=17):
    """Irregular patch in the side view."""
    g = np.random.default_rng(seed)
    a = np.linspace(0, 2 * math.pi, n, endpoint=False)
    r = 1 + sum(g.uniform(0.05, 0.22) / k ** 0.4 * np.sin(k * a + g.uniform(0, 6.28)) for k in (2, 3, 5))
    return [(z + rz * q * math.cos(b), y + ry * q * math.sin(b)) for q, b in zip(r, a)]


class Hauler(Blown, Wings, Truck, Car):
    """Old work pickup: tall narrow body between four separate round wings, running boards, a bed with wooden sides full of
    stuff, sun visor, beacon, plain face with two round lamps."""
    name = 'torq-hauler'
    L, W, H, WB, R = 5.10, 1.88, 1.74, 3.10, 0.370
    TYRE = 0.225
    ARCH = 0.050
    SINK = 0.035
    WELL = 0.40
    ROUNDEL = (-0.17, 0.78, 0.22)
    ROOF_Z = 0.02
    HOOD_END = -1.05
    HANDLE = 'chrome'
    TUB_Y, WELL_Y, BAY_Y = 0.48, 0.36, 0.45
    STEP = True
    BED = (0.60, 2.44, 0.585, 0.17)     # front, rear, half width, depth
    COLORS = dict(skin='#8a4b2c', sirenB='#b9713a', liner='#8f8d88', cargo='#b88a57', white='#efe5cd', seat='#7a5236', seat2='#b48a5c', interior='#4a3d33', accent='#c8372a')

    def spec(self):
        hw = Line([(-2.50, 0.730), (-1.9, 0.775, 0.3), (-0.95, 0.815, 0.3), (0.45, 0.815, 0.04), (0.55, 0.705, 0.04), (2.55, 0.700)], 0.3)
        yb = Line([(-2.50, 0.470), (-2.1, 0.425), (2.0, 0.425), (2.55, 0.470)], 0.2)
        yt = Line([(-2.50, 1.010), (-2.32, 1.065, 0.10), (-0.95, 1.150, 0.3), (0.455, 1.160, 0.04), (0.555, 0.985, 0.04), (2.55, 0.985)], 0.3)
        self.yt = yt
        A = Rail(-2.485, 2.55, hw, 0.74, 0.085, 0.015, (0.17, 0.22), (0.05, 0.07))
        self.rails = [
            A.variant(0.050, 0.020, 0.045, yb), A.variant(0.004, 0.0, 0.005, yb.shift(0.060)), A,
            A.variant(0.012, 0.0, 0.006, yt.shift(-0.115)), A.variant(0.050, 0.004, 0.034, yt), A.variant(0.125, 0.045, 0.105, yt.shift(0.006)),
        ]
        self.radii = [0, 0.030, 0.06, (0.07, 0.05, 0.02), (0.07, 0.05, 0.02), 0]
        self.ref = 2
        self.crown = [(-2.50, 0.035), (-1.0, 0.060), (0.25, 0.02), (0.6, 0.0), (2.55, 0.0)]
        self.bumps = [lambda x, z: 0.026 * smooth(-0.036, 0.036, self.spine(z) - x) * smooth(-2.345, -2.10, z) * (1 - smooth(-1.15, -0.9, z))]
        self.feature_lines = [[(self.spine(z) + d, z) for z in (-2.32, -1.05)] for d in (-0.040, 0.0, 0.040)] + [[(0.0, z), (0.12, z)] for z in (-2.32, -2.26, -2.20, -2.14)]
        ghw = lambda z: hw(np.minimum(z, 0.38)) - 0.072
        ry = Line([(-0.55, 1.600), (-0.20, 1.672), (0.42, 1.655)], 0.3)
        base = Rail(-1.01, 0.462, ghw, 0, 0.13, 0.03, (0.17, 0.16), (0.14, 0.12))
        top = Rail(-0.575, 0.405, 0.660, ry, 0.09, 0.03, (0.15, 0.14), (0.14, 0.12))
        mid = Rail(-0.80, 0.445, 0.725, 1.405, 0.11, 0.03, (0.16, 0.15), (0.14, 0.12))
        self.gh_rails = [base, mid, top, top.variant(0.085, 0.065, 0.085, ry.shift(0.028))]
        self.gh_radii = [0, 0.3, 0.070, 0]
        self.roof_crown = 0.024
        self.HOOD = dict(front=0.020, side=0.018, rear=0.055)

    def spine(self, z): return 0.150 + 0.12 * (z + 2.4)

    WINGS = ((0.932, 0.115, 0.70, 0.74), (0.932, 0.115, 0.80, 0.78))
    WING_EDGE, WING_FILLET, WING_CROWN, WING_Z = 0.150, 0.040, 0.10, (-2.30, 2.48)


    seat_z, seat_x, seat_y, seat_back = 0.10, 0.36, 0.72, 0.48
    DASH = dict(z=-0.62, y=1.15)
    dash_w, cabin_end = 1.36, 0.40

    def rust(self, *spots):
        """Patches of rust with a lighter edge."""
        c = []
        for i, (z, y, a, b) in enumerate(spots):
            if not Detail.lod: c.append(Cut(self.side(blob(z, y, a, b, i + 3)), cls='sirenB'))
            c.append(Cut(self.side(blob(z + a * 0.04, y - b * 0.12, a * 0.80, b * 0.76, i + 3)), cls='skin'))
        return c

    def side_cuts(self):
        return self.rust((-0.72, 0.505, 0.070, 0.070), (0.16, 0.490, 0.20, 0.036), (-0.965, 0.475, 0.085, 0.085), (2.10, 0.500, 0.14, 0.070), (0.76, 0.500, 0.12, 0.090), (2.36, 0.93, 0.075, 0.045)) + [
            Cut(self.side([(z, 0.955), (z + 0.030, 0.957), (z + 0.040, 1.025), (z + 0.010, 1.023)]), cls='gap', depth=0.012, wallcls='paint') for z in np.arange(-1.62, -1.10, 0.090)] + [
            self.door_cuts(-0.80, 0.34, 0.470, 0.06, 0.02, 0.0), self.cab_gap()]

    def front_cuts(self):
        c = [self.bumper_cut(True, [(-0.5, 0.590), (1.0, 0.590), (self.tz(-2.12), 0.600), (self.tz(-2.12), 0.0), (-0.5, 0.0)])]
        # one stamped cream panel with a plain opening in it
        c.append(Cut(self.front([(-0.3, 0.625), (0.500, 0.625, 0.035), (0.470, 0.905, 0.060), (-0.3, 0.925)]), cls='white', depth=-0.006, wallcls='white', roll=0.005))
        c.append(Cut(self.front([(-0.3, 0.660), (0.455, 0.660, 0.025), (0.432, 0.870, 0.045), (-0.3, 0.888)]), cls='grille', depth=0.075, wallcls='white', roll=0.010))
        c.append(Cut(self.front(circle((0.612, 0.812), 0.092, 20), raw=True), hole=True, wall=0.0))
        return c

    def rear_cuts(self):
        c = [self.bumper_cut(False, [(self.tz(2.38), 0.600), (4.0, 0.590), (5.5, 0.590), (5.5, 0.0), (self.tz(2.38), 0.0)])]
        # tailgate with a pressed panel
        e = self.skin.length + 0.2
        c.append(Cut(self.rear([(-0.3, 0.615), (0.555, 0.615, 0.03), (0.555, 1.2), (-0.3, 1.2)]), panel='shell', gap=0.005))
        c.append(Cut(self.rear([(-0.3, 0.665), (0.495, 0.665, 0.03), (0.495, 0.905, 0.03), (-0.3, 0.905)]), depth=0.010, wallcls='paint', roll=0.008))
        return c

    def top_cuts(self):
        a, b, w, d = self.BED
        return [ledge(self), self.cab_gap_top(), Cut(rpoly([(-0.2, a), (w, a, 0.02), (w, b, 0.02), (-0.2, b)]), cls='under', depth=d, wallcls='liner', roll=0.008)]

    def windows(self):
        ka, kb = 0.16, 1.66
        self.door_gh = self.gk([(-0.78, -0.2), (('t', 1.70), 1.76, 0.06), (0.325, 1.76, 0.03), (0.34, -0.2)])
        return [
            ('glass', self.gk([(('t', -1), 0.14), (('t', 1.42), 0.14, 0.06), (('t', 1.42), 1.66, 0.07), (('t', -1), 1.66)]), 0.018),
            ('glassdoorR', self.gk([(('t', 1.86), ka, 0.03), (('t', 1.82), kb, 0.07), (0.272, kb, 0.05), (0.285, ka, 0.05)]), 0.014),
            ('glass', self.gk([(('t', 4.08), 0.26, 0.06), (('t', 4.08), 1.58, 0.06), (('t', 6), 1.58), (('t', 6), 0.26)]), 0.016),
        ]

    def lamp(self, x, y, r):
        P, _ = self.on_front(x, y)
        c, a = P + [0, 0, -0.012], np.array([0.05, 0.03, -1.0])
        self.ring('shell', 'white', c, a, [(-0.05, r * 1.42), (0.010, r * 1.38), (0.020, r * 1.26), (0.012, r * 1.10)], 24)
        self.reflector(c + [0, 0, -0.010], a, r)
        self.anchors['headlights'] += [[c[0], c[1], c[2] - 0.05], [-c[0], c[1], c[2] - 0.05]]

    def channel(self, front, y, h, d, out, x1, bend=0.10, cls='white'):
        """Bumper made of a steel channel, a little bent, with two holes in it."""
        part = 'bumperF' if front else 'bumperR'
        s = -1.0 if front else 1.0
        z0 = (self.on_front if front else self.on_rear)(5e-4, y)[0][2] + s * out
        x = np.linspace(0, x1, 9 if not Detail.lod else 4)
        z = z0 - s * bend * (x / x1) ** 3
        n = len(x)
        self.m.add(part, cls, *facing(sweep(np.stack([x, np.full(n, y), z], 1), (np.tile([0, 0, s], (n, 1)), np.tile([0, 1.0, 0], (n, 1))),
                                            [(-d, -h), (-0.008, -h), (0.0, -h + 0.008), (0.0, h - 0.008), (-0.008, h), (-d, h)], sharp=(1, 2, 3, 4)), (0, 0, s)), prio=0)
        self.box(part, cls, (0.006, h * 1.9, d * 0.9), (x1, y, z[-1] - s * d * 0.5), 0.002, seg=0)
        if not Detail.lod:
            for q in (0.30, 0.52): self.ring(part, 'gap', (q, y, float(np.interp(q, x, z)) + s * 0.001), (0.05, 0, s), [(0.001, 0.020), (0.001, 1e-3)], 12)
            self.box(part, 'under', (0.06, 0.05, out + 0.06), (0.36, y, z0 - s * (out + 0.06) / 2 - s * 0.01), 0.004, seg=0)
        return z0

    def front_details(self):
        self.lamp(0.612, 0.812, 0.092)
        P, N = self.on_front(0.612, 0.655)
        self.ring('shell', 'chrome', P, N, [(-0.01, 0.036), (0.008, 0.036), (0.011, 0.031), (0.004, 0.029)], 16)
        self.dome('shell', 'amber', P, N, 0.030, 0.016, 14, rings=2)
        for i, y in enumerate((0.692, 0.733, 0.774, 0.815, 0.856)):
            self.slats((y,), 0, 0.452 - i * 0.0045, cls='white', depth=0.030, h=0.0085, out=0.012, n=7)
        if Detail.lod:
            for y in (0.725, 0.815): self.box('shell', 'white', (0.88, 0.036, 0.02), (0, y, self.on_front(0.2, y)[0][2] + 0.03), mirror=False)
        self.front_word('TORQ', 0.078, 0.965, wide=1.35, space=1.7, cls='white', thick=0.005)
        z = self.channel(True, 0.520, 0.062, 0.050, 0.075, 0.835)
        self.behind(True, 1.95, 0.57)
        if Detail.lod: return
        for x in (0.42,):       # hooks
            self.m.add('bumperF', 'accent', *tube(rpoly3([(x, 0.545, z + 0.03), (x, 0.470, z - 0.030), (x, 0.430, z - 0.060), (x, 0.450, z - 0.105), (x, 0.495, z - 0.100)], 0.03), 0.013, 7), prio=1)
        self.emblem(self.mark, 0, 0, 0.034, cls='chrome', h=0.012, PN=(np.array([0, 0.774, self.on_front(5e-4, 0.774)[0][2] - 0.004]), np.array([0, 0, -1.0])))

    def rear_details(self):
        for y, r, cl in ((0.80, 0.052, 'tail'), (0.685, 0.036, 'amber')):
            P, N = self.on_rear(0.628, y)
            self.ring('shell', 'chrome', P, (0, 0, 1), [(-0.02, r * 1.16), (0.020, r * 1.16), (0.026, r * 1.05), (0.018, r * 0.96)], 16)
            self.dome('shell', cl, P + [0, 0, 0.016], (0, 0, 1), r * 0.97, 0.018, 14, rings=2)
            if cl == 'tail': self.anchors['taillights'] += [[P[0], P[1], P[2]], [-P[0], P[1], P[2]]]
        self.front_word('TORQ', 0.150, 0.785, False, wide=1.35, space=1.35, cls='white', thick=-0.008, sides=False)
        z = self.channel(False, 0.520, 0.055, 0.050, 0.060, 0.730, 0.02)
        self.behind(False, 3.60, 0.57)
        self.box('bumperR', 'reverse', (0.075, 0.034, 0.016), (0.60, 0.520, z - 0.015), 0.006)
        if Detail.lod: return
        self.box('bumperR', 'under', (0.055, 0.055, 0.12), (0, 0.440, z), 0.008, mirror=False)
        self.m.add('bumperR', 'chrome', *ellipsoid((0.055, 0.055, 0.055), (0, 0.505, z + 0.045), 12, 8), False, 1)
        self.box('bumperR', 'under', (0.024, 0.06, 0.024), (0, 0.475, z + 0.045), 0.004, mirror=False)
        # tailgate chains and hinges
        for x in (0.40,): self.box('shell', 'under', (0.07, 0.030, 0.030), (x, 0.612, self.on_rear(x, 0.64)[0][2] + 0.008), 0.006)
        self.box('shell', 'chrome', (0.16, 0.028, 0.030), (0, 0.945, self.on_rear(5e-4, 0.945)[0][2] + 0.012), 0.008, mirror=False)

    def side_details(self):
        far = Detail.lod
        self.handle(0.22, 1.000, w=0.14, h=0.026)
        # running boards with rubber on them
        z0, z1 = -0.86, 0.96
        zc, ln = (z0 + z1) / 2, z1 - z0
        self.box('shell', 'paint', (0.215, 0.040, ln), (0.805, 0.425, zc), 0.012, prio=0)
        if not far:
            for x in (0.75, 0.80, 0.85): self.box('shell', 'rubber', (0.022, 0.010, ln - 0.12), (x, 0.448, zc), 0.003, seg=0)
        # bed: planks, stakes and boards
        a, b, w, d = self.BED
        y0 = 0.985 - d
        n = 5 if not far else 1
        pw = 2 * w / n
        for i in range(n): self.lay('cargo', (pw - 0.012, 0.022, b - a - 0.01), (-w + pw * (i + 0.5), y0 + 0.014, (a + b) / 2), 0.003, seg=0)
        x, zs = 0.650, (a + 0.05, 1.21, 1.83, b - 0.05)
        for z in zs if not far else (): self.box('shell', 'liner', (0.034, 0.500, 0.050), (x - 0.034, 1.215, z), 0.004, seg=0)
        for i, y in enumerate((1.060, 1.215, 1.370)):
            g = 0.012 * (-1) ** i
            self.box('shell', 'cargo', (0.028, 0.128, b - a + 0.05 + g), (x, y, (a + b) / 2 + g), 0.005, seg=0)
            for z in zs if not far else (): self.ring('shell', 'chrome', (x + 0.014, y, z), (1, 0, 0), [(0.0, 0.011), (0.005, 1e-3)], 7)
        # headboard behind the cab
        z = a - 0.005
        self.m.add('shell', 'trim', *tube(rpoly3([(0.600, 0.97, z), (0.600, 1.600, z), (0.0, 1.600, z)], seg=4 if not far else 1), 0.022, 8 if not far else 4), prio=1)
        for y in (1.10, 1.22, 1.34, 1.46): self.m.add('shell', 'trim', *tube([(0.0, y, z), (0.598, y, z)], 0.012, 6 if not far else 3), prio=1)
        self.cargo(y0 + 0.026)
        # sun visor
        g = self.gh
        n = 13 if not far else 5
        S = np.linspace(0, g.S(1.72), n)
        P = g.P(np.stack([S, np.full(n, float(g.V(1.93)))], 1))
        T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True); T[0] = [1, 0, 0]
        O = np.stack([T[:, 2], 0 * S, -T[:, 0]], 1); O /= np.linalg.norm(O, axis=1, keepdims=True)
        f = np.sqrt(np.clip((1 - np.linspace(0, 1, n)) / 0.35, 0.02, 1))
        pr = np.array([[(-0.030, 0.012), (0.10 * q, 0.004), (0.175 * q, -0.030), (0.177 * q, -0.038), (0.10 * q, -0.010), (-0.020, -0.012)] for q in f])
        self.m.add('shell', 'paint', *top_up(sweep(P, (O, np.tile([0, 1.0, 0], (n, 1))), pr, sharp=(2, 3)), 3 * n), prio=0)
        # beacon
        y = self.roof_y(0.0, 0.10)
        self.ring('shell', 'trim', (0, y, 0.10), (0, 1, 0), [(-0.01, 0.072), (0.022, 0.072), (0.027, 0.060)], 18, False)
        self.dome('shell', 'amber', (0, y + 0.024, 0.10), (0, 1, 0), 0.058, 0.082, 18, False)

    def cargo(self, y):
        far = Detail.lod
        # tool chest behind the cab
        self.lay('disc', (1.13, 0.30, 0.36), (0, y + 0.15, 0.835), 0.018)
        self.lay('mirror', (1.15, 0.045, 0.39), (0, y + 0.315, 0.835), 0.012)
        if not far:
            for x in (-0.36, 0.36): self.lay('trim', (0.09, 0.055, 0.02), (x, y + 0.275, 1.020), 0.006)
        self.spare((0.13, y + 0.105, 1.440), 0.345, 0.205, lugs=14)
        # a crate, a can and a traffic cone
        self.lay('seat2', (0.42, 0.26, 0.34), (-0.33, y + 0.13, 2.165), 0.012, 0.12)
        c = np.array([0.36, y, 2.13])
        self.lay('accent', (0.30, 0.022, 0.30), c + [0, 0.012, 0], 0.006, 0.2)
        for r0, r1, h0, h1, cl in ((0.115, 0.082, 0.02, 0.17, 'accent'), (0.082, 0.060, 0.17, 0.27, 'white'), (0.060, 0.026, 0.27, 0.43, 'accent')):
            self.ring('shell', cl, c, (0, 1, 0), [(h0, r0), (h1, r1), (h1, r1 * 0.8 if h1 > 0.4 else r1)], 18, False)
        if far: return
        self.lay('gap', (0.36, 0.004, 0.28), (-0.33, y + 0.262, 2.165), 0.002, 0.12, seg=0)
        for i in range(3):
            for k in range(2): self.ring('shell', ('taildark', 'mirror')[(i + k) % 2], (-0.43 + i * 0.10, y + 0.20, 2.10 + k * 0.12), (0, 1, 0), [(0.0, 0.036), (0.10, 0.036), (0.15, 0.014), (0.19, 0.014), (0.19, 1e-3)], 10, False)
        # rope: a coil on the wall of the bed, and a shovel
        for k in range(3):
            a = np.linspace(0, 2 * math.pi, 20, endpoint=False)
            r = 0.130 + 0.012 * (k % 2)
            self.m.add('shell', 'seat2', *tube(np.stack([np.full(20, 0.690 + 0.018 * k), 1.275 - 0.03 * np.cos(a) ** 2 + r * 1.15 * np.sin(a), 1.52 + 0.02 * k + r * np.cos(a)], 1), 0.014, 5, True), False, 1)
        self.box('shell', 'under', (0.10, 0.022, 0.022), (0.70, 1.425, 1.55), 0.004, mirror=False)
        p, q = np.array([-0.52, y + 0.05, 1.10]), np.array([-0.50, 1.50, 2.30])
        self.m.add('shell', 'cargo', *tube([p, q], 0.016, 7), False, 1)
        d = (q - p) / np.linalg.norm(q - p)
        M = np.stack([np.array([1.0, 0, 0]), d, np.cross([1.0, 0, 0], d)], 1)
        self.box('shell', 'disc', (0.20, 0.27, 0.012), q + d * 0.12, 0.005, M, 1, False)

    def exhausts(self):
        super().exhausts()
        if not Detail.lod: self.m.add('shell', 'exhaust', *tube([(0.50, 0.385, 2.46), (0.50, 0.385, 2.20), (0.46, 0.44, 2.00)], 0.033, 8, caps=False), False, 1)

    MIRROR = dict(z=-0.70, y=1.300, size=(0.120, 0.210, 0.060), out=0.135, cls='chrome')
    EXH = [dict(x=0.50, y=0.385, r=0.036, both=False, z=2.60)]
    PLATE_AT = dict(y=0.640, panel='shell')
    KIT = dict(lip=0.05, skirt=None, diff=(0.46, 0.24), lipcls='trim', over=0.045, reach=0.075, canard=False)

    def hood_cuts(self, k):
        if k == 1: return [Cut(rpoly([(0.20, z, 0.01), (0.42, z + 0.02, 0.01), (0.42, z + 0.05, 0.01), (0.20, z + 0.03, 0.01)]), cls='gap', depth=0.014, only='hood1', wallcls='trim') for z in (-1.52, -1.42, -1.32)]
        return [Cut(rpoly([(-0.2, -1.90), (0.195, -1.90, 0.02), (0.195, -1.60, 0.02), (-0.2, -1.60)]), cls='gap', depth=0.03, only='hood2', wallcls='chrome', roll=0.008)]

    def body_top(self):
        super().body_top()
        self.scoop('hood1', self.deck_y, -2.10, -1.66, 0.36, 0.070)
        self.blower('hood2', self.deck_y(0, -1.75) - 0.03, -1.75, 0.95)

    def spoilers(self):
        self.tail_spoilers(((1, 0.03, 0.02), (2, 0.10, 0.07)))
        foot = lambda x, z: np.array([0.640, 1.42, min(z, 2.40)])       # they stand on the boards
        self.wing('spoiler3', 2.34, 1.60, 0.84, 0.28, 0.10, [(0.640, -0.02, 0.26, 0.20)], (0.14, 0.0), 'paint', foot=foot, post_cls='paint')
        self.wing('spoiler4', 2.32, 1.86, 0.92, 0.34, 0.14, [(0.640, -0.02, 0.24, 0.14)], (0.26, 0.03), 'carbon', foot=foot, post_cls='trim', second=True)


class Bandit(Blown, Cheap, Car):
    """70s outlaw coupe: pointed nose with a mask over its eyes, T-top, shaker, louvres on the fastback, a tail that kicks up,
    gold pinstripes from the mask to the tail lamps."""
    name = 'ironside-bandit'
    L, W, H, WB, R = 4.95, 1.92, 1.25, 2.80, 0.350
    TYRE = 0.255
    ARCH = 0.042
    FLARE = (0.020, 0.095)
    STOCK_RIM = 2
    ROUNDEL = (0.0, 0.565, 0.19)
    ROOF_Z = 0.86
    HOOD_END = -0.6
    HANDLE = 'trim'
    GLASS_STEP = 0.11
    COLORS = dict(accent='#d9ab3a', badge='#e2b94e', seat='#7b4a2a', seat2='#c08a4c', interior='#33261f', paint2='#17181d')

    def spec(self):
        hw = Line([(-2.48, 0.850), (-1.40, 0.922, 0.5), (-0.30, 0.892, 0.5), (0.45, 0.898, 0.4), (1.40, 0.948, 0.5), (2.47, 0.862)], 0.45)
        yb = Line([(-2.48, 0.245), (-1.95, 0.190), (1.8, 0.190), (2.47, 0.300)], 0.3)
        yt = Line([(-2.48, 0.700), (-2.25, 0.735, 0.15), (-1.35, 0.843, 0.5), (-0.4, 0.866, 0.5), (0.45, 0.862, 0.4), (1.30, 0.930, 0.4), (2.02, 0.902, 0.2), (2.47, 0.992)], 0.3)
        self.yt = yt
        A = Rail(-2.435, 2.43, hw, Line([(-2.48, 0.480), (-1.4, 0.555, 0.5), (0.3, 0.575, 0.5), (1.4, 0.635, 0.4), (2.47, 0.625)]), 0.190, 0.070, (0.20, 0.27), (0.16, 0.20), 1.55, 2.5)
        self.rails = [
            A.variant(0.110, 0.130, 0.100, yb), A.variant(0.020, 0.030, 0.034, yb.shift(0.095)), A,
            A.variant(-0.030, -0.012, 0.016, lambda z: yt(z) - 0.080), A.variant(-0.022, -0.034, 0.050, yt), A.variant(0.050, 0.030, 0.145, yt.shift(0.006)),
        ]
        self.radii = [0, 0.07, (0.03, 0.045, 0.03), (0.022, 0.050, 0.030), (0.022, 0.034, 0.014), 0]
        self.ref = 2
        self.crown = [(-2.48, 0.018), (-0.7, 0.036), (1.7, 0.02), (2.47, 0.0)]
        self.ramp = (0.4, 0.22)
        self.bumps = [lambda x, z: 0.028 * smooth(-0.036, 0.036, self.spine(z) - x) * smooth(-2.36, -2.02, z) * (1 - smooth(-0.6, 0.0, z))]
        self.feature_lines = [[(self.spine(z) + d, z) for z in (-2.20, -0.74)] for d in (-0.042, -0.014, 0.014, 0.042)] + [[(0.0, z), (0.13, z)] for z in (-2.32, -2.24, -2.16, -2.08)]
        ghw = lambda z: hw(z) - 0.138 - 0.17 * smooth(0.7, 1.8, z)
        ry = Line([(-0.25, 1.165), (0.20, 1.222), (0.80, 1.186)], 0.35)
        rw = Line([(-0.3, 0.580), (0.25, 0.612), (0.9, 0.560)], 0.3)
        base = Rail(-0.80, 1.86, ghw, 0, 0.19, 0.09, (0.17, 0.21), (0.18, 0.24))
        mid = Rail(-0.47, 1.33, lambda z: (ghw(z) + rw(z)) / 2 + 0.014, Line([(-0.5, 1.015), (0.5, 1.040), (1.4, 1.055)], 0.3), 0.145, 0.08, (0.155, 0.19), (0.165, 0.20))
        top = Rail(-0.155, 0.80, rw, ry, 0.10, 0.055, (0.14, 0.16), (0.14, 0.17))
        self.gh_rails = [base, mid, top, top.variant(0.075, 0.07, 0.080, ry.shift(0.018))]
        self.gh_radii = [0, 0.35, 0.050, 0]
        self.roof_crown = 0.016
        self.HOOD = dict(front=0.045, side=0.040, rear=0.060)

    RING = 0.023

    def make_surfaces(self):
        super().make_surfaces()
        self.top.dom_scale = (2.4, 1.0)

    def lat(self, surf, side=0.13, face=0.12, corner=8, rc=4, straight=0.11): return super().lat(surf, *((side, face, corner, rc, straight) if Detail.lod else (0.22, 0.14, min(corner, 7), 4 if surf is self.gh else 3, 0.17)))

    def feature_pts(self, cols):
        if Detail.lod: return super().feature_pts(cols)
        s = self.skin
        reach = lambda z: self.axle(z)[1] + self.FLARE[1]
        return [self.arch_pts(), crease_points(s, cols, 4, [(self.sz(s, z - reach(z), 2.0), self.sz(s, z + reach(z), 2.0)) for z in self.za], 0.055)]

    def spine(self, z): return 0.200 + 0.105 * (z + 2.3)

    seat_z, seat_x, seat_y, seat_back = 0.36, 0.38, 0.27, 0.47
    DASH = dict(z=-0.36, y=0.85)
    dash_w, cabin_end, REAR_BENCH = 1.40, 1.72, 1.06

    # gold ---------------------------------------------------------------------------------------------------------
    def rim_line(self, poly, w=0.009):
        """The shape itself in gold, a bit larger: what is laid over it leaves a pinstripe."""
        return Cut(offset_poly(self.skin, resample(poly, 0.05), w), cls='accent')

    def flank_line(self, d0, d1, t1):
        """Stripe along the shoulder, d below it, from the mask to the tail."""
        z = np.linspace(-1.72, 2.30, 26)
        s = self.skin
        lim = (s.S(1.02), s.S(3.98), 0, s.height)
        q = lambda d: s.inv('zy', np.stack([z, self.yt(z) - d], 1), lim)
        a, b = q(d0), q(d1)
        return Cut(np.concatenate([a, [(a[-1] + b[-1]) / 2 + [0.05, 0]], b[::-1], [(a[0] + b[0]) / 2 - [t1, 0]]]), cls='accent', step=0.3)

    def side_cuts(self):
        c = [self.door_cuts(-0.62, 0.70, 0.325, 0.06, 0.02, 0.02)]
        c += [self.flank_line(0.052, 0.062, 0.30), self.flank_line(0.072, 0.077, 0.22)] if not Detail.lod else [self.flank_line(0.052, 0.074, 0.30)]
        sill = lambda y: Cut(self.ty([(self.tz(-1.08), y), (self.tz(1.08), y + 0.012), (self.tz(1.08), 0.0), (self.tz(-1.08), 0.0)]), cls='trim' if y < 0.29 else 'accent')
        c += [sill(0.292), sill(0.284)] if not Detail.lod else [sill(0.284)]
        # gills behind the front wheel
        for i in range(3):
            z = -0.985 + i * 0.066
            c.append(Cut(self.side([(z, 0.560, 0.008), (z + 0.030, 0.560, 0.008), (z + 0.058, 0.668, 0.008), (z + 0.028, 0.668, 0.008)]), cls='gap', depth=0.020, wallcls='trim', roll=0.004))
        return c + [self.handle_cut(0.54, 0.700), self.fuel_flap(1.93, 0.755, 0.048)]

    MASK = [(-0.5, 0.632), (0.0, 0.632), (0.45, 0.642), (0.90, 0.668), (1.35, 0.682), (1.75, 0.690), (2.16, 0.735), (2.00, 0.655), (1.70, 0.560), (1.35, 0.498), (0.98, 0.474), (0.70, 0.488), (0.45, 0.530), (0.20, 0.578), (0.0, 0.588), (-0.5, 0.588)]

    def front_cuts(self):
        t = self.tz(-1.18)
        c = [self.bumper_cut(True, [(-0.5, 0.445), (1.0, 0.445), (1.6, 0.462), (t, 0.500), (t, 0.0), (-0.5, 0.0)])]
        m = self.ty(self.MASK)
        c.append(self.rim_line(m, 0.010 if not Detail.lod else 0.014))
        c.append(Cut(m, cls='housing'))
        # eye sockets
        c.append(Cut(self.front([(0.415, 0.598, 0.03), (0.500, 0.520, 0.05), (0.655, 0.496, 0.05), (0.752, 0.545, 0.05), (0.748, 0.652, 0.035), (0.590, 0.646, 0.06)]), cls='grille', depth=0.080, wallcls='housing', roll=0.006))
        # mouth
        c.append(Cut(self.front([(-0.3, 0.285), (0.44, 0.285, 0.02), (0.53, 0.385, 0.035), (-0.3, 0.385)]), cls='grille', depth=0.060, wallcls='trim', roll=0.008))
        c.append(Cut(self.front([(-0.3, 0.05), (0.90, 0.05), (0.90, 0.255), (-0.3, 0.255)]), cls='trim'))
        return c

    def rear_cuts(self):
        t = self.tz(1.18)
        c = [self.bumper_cut(False, [(t, 0.560), (4.0, 0.575), (5.5, 0.575), (5.5, 0.0), (t, 0.0)])]
        m = self.rear([(-0.3, 0.622), (0.10, 0.622, 0.03), (0.20, 0.600, 0.03), (0.770, 0.600, 0.05), (0.818, 0.680, 0.03), (0.805, 0.792, 0.03), (0.20, 0.792, 0.03), (0.10, 0.772, 0.03), (-0.3, 0.772)])
        c.append(self.rim_line(m, 0.009 if not Detail.lod else 0.014))
        c.append(Cut(m, cls='housing', depth=0.034, wallcls='gap', roll=0.005))
        for y0, y1 in ((0.618, 0.654), (0.676, 0.712), (0.734, 0.772)):
            c.append(Cut(self.rear([(0.225, y0, 0.008), (0.780, y0, 0.012), (0.790, y1, 0.012), (0.225, y1, 0.008)]), cls='tail', depth=0.010, wallcls='housing', roll=0.004))
        c.append(Cut(self.rear([(-0.3, 0.12), (0.72, 0.12), (0.66, 0.375, 0.04), (-0.3, 0.375)]), cls='trim'))
        return c + self.boot(0.60, 0.815, 1.92, 0.58)

    def pin(self, a, b, w, only):
        """Straight pinstripe on the hood between two points (x, z)."""
        a, b = np.array(a, float), np.array(b, float)
        d = (b - a) / np.linalg.norm(b - a)
        n = np.array([d[1], -d[0]]) * w / 2
        return Cut(np.array([a - d * 0.09, a + n, b + n, b + d * 0.05, b - n, a - n]), cls='accent', only=only, step=0.3)

    def hood_gold(self, k):
        if Detail.lod: return []
        e = lambda z, d: (self.spine(z) + d, z)
        return [self.pin(e(-2.04, 0.050), e(-0.84, 0.050), 0.012, 'hood%d' % k), self.pin(e(-1.98, 0.072), e(-0.90, 0.072), 0.006, 'hood%d' % k)]

    def top_cuts(self): return self.boot_top() + [ledge(self)] + self.hood_gold(0)

    def hood_cuts(self, k):
        if k == 1: return self.hood_gold(1) + [Cut(rpoly([(0.07, z, 0.01), (0.215, z + 0.03, 0.01), (0.215, z + 0.065, 0.01), (0.07, z + 0.035, 0.01)]), cls='gap', depth=0.014, only='hood1', wallcls='trim') for z in (-1.98, -1.90)]
        return self.hood_gold(2) + [Cut(rpoly([(-0.2, -1.60), (0.195, -1.60, 0.02), (0.195, -1.29, 0.02), (-0.2, -1.29)]), cls='gap', depth=0.03, only='hood2', wallcls='chrome', roll=0.008)]

    def body_top(self):
        super().body_top()
        g = lambda x, z: self.deck_y(x, z)
        self.shaker('hood0', g, -1.60, -0.98, 0.375, 0.090)
        self.shaker('hood1', g, -1.66, -0.92, 0.430, 0.135)
        self.blower('hood2', self.deck_y(0, -1.45) - 0.01, -1.45, 0.95)

    def details(self):
        super().details()
        g, n = self.gh, 8 if not Detail.lod else 3
        for k in np.linspace(0.30, 1.42, 7):       # louvres over the rear window
            S = np.linspace(g.S(3.78), g.length, n)
            uv = np.stack([S, np.full(n, float(g.V(k)))], 1)
            self.m.add('shell', 'trim', *top_up(sweep(g.P(uv), (np.tile([0, 0, 1.0], (n, 1)), np.tile([0, 1.0, 0], (n, 1))), [(-0.070, 0.022), (0.020, 0.030), (0.024, 0.022), (-0.066, 0.012)], sharp=(1, 2)), 2 * n), prio=1)

    def shaker(self, part, g, z0, z1, w, h):
        """Engine cover with an open mouth that comes through a hole in the lid."""
        n = 32 if not Detail.lod else 12
        a = np.linspace(0, 2 * math.pi, n, endpoint=False)
        zc, hl = (z0 + z1) / 2, (z1 - z0) / 2 + 0.045
        r = (np.abs(np.cos(a)) ** 5 + np.abs(np.sin(a)) ** 5) ** (-1 / 5)
        ring = lambda k: np.stack([(w / 2 + k) * r * np.cos(a), [g(x, z) + 0.003 for x, z in zip((w / 2 + k) * r * np.cos(a), zc + (hl + k - 0.03) * r * np.sin(a))], zc + (hl + k - 0.03) * r * np.sin(a)], 1)
        self.m.add(part, 'gap', *facing(grid_mesh(np.stack([ring(0.0), ring(0.024)], 1), closed_u=True), (0, 1, 0)), False, 1)
        if not Detail.lod: self.m.add(part, 'accent', *facing(grid_mesh(np.stack([ring(0.024), ring(0.032)], 1), closed_u=True), (0, 1, 0)), False, 1)
        self.scoop(part, g, z0, z1, w, h, 'paint2', lip=0.014, taper=0.80, lean=-0.045, power=4.5, mouth=0.14)
        if Detail.lod: return
        y = g(0, z0)
        for x in (-w * 0.17, w * 0.17): self.box(part, 'paint2', (0.012, h * 0.9, 0.10), (x, y + h * 0.45, z0 + 0.045), 0.004, None, 0, False)

    def roof_cuts(self):
        c = []
        p = [(0.075, -0.035, 0.03), (0.475, 0.005, 0.05), (0.480, 0.420, 0.04), (0.075, 0.440, 0.03)]
        q = rpoly(p)
        if not Detail.lod: c.append(Cut(rpoly([(0.062, -0.050, 0.035), (0.488, -0.008, 0.055), (0.493, 0.433, 0.045), (0.062, 0.455, 0.035)]), cls='trim'))
        return c + [Cut(q, panel='glass', cls='glass', depth=0.003, wall=0.0)]

    def windows(self):
        ka, kb = 0.17, 1.70
        self.door_gh = self.gk([(-0.60, -0.2), (('t', 1.70), 1.78, 0.04), (0.640, 1.78, 0.02), (0.705, -0.2)])
        return [
            ('glass', self.gk([(('t', -1), 0.11), (('t', 1.42), 0.11, 0.05), (('t', 1.43), 1.70, 0.05), (('t', -1), 1.70)]), 0.016),
            ('glassdoorR', self.gk([(('t', 1.88), ka, 0.02), (('t', 1.82), kb, 0.05), (0.595, kb, 0.03), (0.645, ka, 0.03)]), 0.013),
            ('glass', self.gz([(0.775, 0.955, 0.02), (0.735, 1.120, 0.03), (0.90, 1.098, 0.06), (1.32, 0.970, 0.02), (1.32, 0.955, 0.015)]), 0.012),
            ('glass', self.gk([(('t', 3.76), 0.15, 0.06), (('t', 3.72), 1.66, 0.06), (('t', 6), 1.66), (('t', 6), 0.15)]), 0.018),
        ]

    def side_details(self):
        self.handle(0.54, 0.700, w=0.15, h=0.022)
        if Detail.lod: return
        # slats over the small side windows, in line with those on the back
        g = self.gh
        for i in range(4):
            z = 0.835 + i * 0.105
            y1 = float(np.interp(z, [0.735, 0.90, 1.32], [1.125, 1.103, 0.972]))
            q = np.stack([z + 0.045 * np.linspace(-0.6, 1, 4), np.linspace(y1, 0.958, 4)], 1)
            uv = g.inv('zy', q, (g.S(1.2), g.S(3.98), 0, g.height))
            P, N = g.P(uv), g.normal(uv)
            Z = np.tile([0, 0, 1.0], (4, 1))
            self.m.add('shell', 'trim', *facing(sweep(P, (Z, N), [(-0.034, 0.004), (0.030, 0.020), (0.034, 0.014), (-0.030, -0.002)], sharp=(1, 2)), (1, 0, 0)), prio=1)
        z = 1.72       # whip for the radio
        y = self.deck_y(0.52, z)
        self.m.add('shell', 'trim', *tube([(0.52, y - 0.004, z), (0.52, y + 0.022, z + 0.004), (0.52, y + 0.030, z + 0.008), (0.52, y + 0.42, z + 0.10)], [0.016, 0.011, 0.005, 0.0025], 6), False, 1)

    def front_details(self):
        for x, y, r in ((0.612, 0.573, 0.071),):
            P = self.on_front(x, y)[0]
            c = P + [0, 0, 0.040]
            self.reflector(c, (0.10, 0.0, -1), r)
            self.box('shell', 'housing', (0.176, 0.050, 0.030), c + [-0.018, r * 0.92, -0.016], 0.010, rotm('z', 0.27) @ rotm('y', -0.12))      # frown
            self.anchors['headlights'] += [[c[0], c[1], c[2] - 0.07], [-c[0], c[1], c[2] - 0.07]]
        for y in (0.312, 0.336, 0.360): self.slats((y,), 0, 0.44 + (y - 0.3) * 0.9, 'bumperF', depth=0.02, h=0.0045, out=0.030)
        # small amber lamps in the corners of the jaw
        P, N = self.on_front(0.665, 0.350)
        self.ring('bumperF', 'trim', P, N, [(-0.02, 0.046), (0.004, 0.046), (0.007, 0.039), (-0.004, 0.036)], 18)
        self.dome('bumperF', 'amber', P - N * 0.004, N, 0.036, 0.012, 14, rings=2)
        P, N = self.on_front(5e-4, 0.612)
        self.emblem(self.mark, 0, 0, 0.050, h=0.012, PN=(P * [0, 1, 1], np.array([0, N[1], N[2]])))
        P, O = self.bottom_path(0, 1.95, 18 if not Detail.lod else 6)
        self.blade('bumperF', P, O, [(-0.08, -0.028), (0.014, -0.034), (0.020, -0.026), (0.004, 0.030)], 'trim', sharp=(1, 2), prio=1)
        self.behind(True, 1.90, 0.42, 0.09)

    def rear_details(self):
        P = self.on_rear(0.55, 0.69)[0]
        self.anchors['taillights'] += [[P[0], P[1], P[2]], [-P[0], P[1], P[2]]]
        P, N = self.on_rear(5e-4, 0.695)
        self.emblem(self.mark, 0, 0, 0.062, h=0.014, PN=(P * [0, 1, 1] - [0, 0, 0.030], np.array([0, 0, 1.0])))
        self.front_word('BANDIT', 0.080, 0.872, False, wide=1.35, space=1.55, thick=0.003, sides=False)
        self.box('bumperR', 'reverse', (0.10, 0.036, 0.014), self.on_rear(0.40, 0.470)[0], 0.006)
        self.behind(False, 3.12, 0.54, 0.09)

    MIRROR = dict(z=-0.36, y=0.965, size=(0.150, 0.100, 0.115), out=0.070)
    EXH = [dict(x=0.440, y=0.290, r=0.036, scale=(1.35, 0.85)), dict(x=0.550, y=0.294, r=0.036, scale=(1.35, 0.85))]
    PLATE_AT = dict(y=0.480, panel='bumperR')
    KIT = dict(lip=0.05, skirt=0.03, diff=(0.44, 0.28), lipcls='trim', over=0.050, reach=0.12, canard=True)

    def spoilers(self):
        self.tail_spoilers(((1, 0.045, 0.028), (2, 0.11, 0.075)))
        foot = lambda x, z: np.array([x, self.deck_y(x, min(z, 2.36)), min(z, 2.36)])
        self.wing('spoiler3', 2.30, 1.180, 0.76, 0.25, 0.08, [(0.60, -0.04, 0.24, 0.18)], (0.14, 0.0), 'paint', foot=foot, post_cls='paint', drop=0.02)
        self.wing('spoiler4', 2.30, 1.390, 0.86, 0.32, 0.14, [(0.44, -0.10, 0.20, 0.12)], (0.24, 0.03), 'carbon', foot=foot, post_cls='trim', second=True)


class Rattler(Wings, Truck, Car):
    """Lifted desert truck with a snake in it: high short nose with slit eyes and fangs on a tube bumper, open wheels with the
    whole suspension on show, shocks that stand up through the bed into a cage, spare, cans, lamps on the roof."""
    name = 'dune-rattler'
    L, W, H, WB, R = 5.20, 2.06, 1.92, 3.20, 0.430
    TYRE = 0.310
    ARCH = 0.120
    SINK = 0.012
    WELL = 0.42
    STOCK_RIM = 1
    ROUNDEL = (0.775, 1.075, 0.19)
    ROOF_Z = 0.12
    HOOD_END = -1.0
    HANDLE = 'trim'
    TUB_Y, WELL_Y, BAY_Y = 0.76, 0.62, 0.74
    BED = (0.62, 2.28, 0.690, 0.235)
    WINGS = ((1.005, 0.085, 1.04, 0.98), (1.018, 0.085, 0.98, 1.0))
    WING_ROWS = (-0.030, 0.044, 0.078)
    WING_EDGE, WING_FILLET, WING_CROWN, WING_Z = 0.075, 0.012, 0.03, (-2.25, 2.27)
    COLORS = dict(accent='#e5482a', cargo='#7a4a2c', white='#f3e8cf', liner='#4c4a48', seat='#3a3532', seat2='#b9834c', head='#fff2c4', sirenB='#66713f', interior='#37302b')

    def spec(self):
        hw = Line([(-2.42, 0.800), (-1.6, 0.852, 0.4), (-0.9, 0.872, 0.4), (2.38, 0.862)], 0.4)
        yb = Line([(-2.42, 1.000), (-2.10, 0.950, 0.1), (-1.15, 0.700, 0.2), (1.15, 0.700, 0.2), (1.95, 0.860, 0.2), (2.38, 0.900)], 0.2)
        yt = Line([(-2.42, 1.215), (-2.22, 1.262, 0.10), (-0.95, 1.345, 0.3), (0.5, 1.352, 0.3), (2.38, 1.360)], 0.3)
        self.yt = yt
        A = Rail(-2.400, 2.38, hw, Line([(-2.42, 1.100), (-1.2, 1.060, 0.3), (2.38, 1.090)]), 0.120, 0.015, (0.17, 0.24), (0.06, 0.08), 2.0, 2.2)
        self.rails = [
            A.variant(0.090, 0.030, 0.050, yb), A.variant(0.020, 0.004, 0.012, yb.shift(0.055)), A,
            A.variant(-0.012, 0.0, 0.010, yt.shift(-0.085)), A.variant(0.012, 0.004, 0.036, yt), A.variant(0.090, 0.045, 0.110, yt.shift(0.006)),
        ]
        self.radii = [0, 0.025, 0.035, 0.030, 0.030, 0]
        self.ref = 2
        self.crown = [(-2.42, 0.03), (-1.0, 0.045), (0.3, 0.02), (0.6, 0.0), (2.38, 0.0)]
        self.bumps = [lambda x, z: 0.034 * smooth(-0.036, 0.036, self.spine(z) - x) * (1 - smooth(-1.1, -0.85, z)) * smooth(-2.300, -2.10, z)]
        self.feature_lines = [[(self.spine(z) + d, z) for z in (-2.26, -1.05)] for d in (-0.040, 0.0, 0.040)] + [[(0.0, z), (0.14, z)] for z in (-2.27, -2.21, -2.15, -2.09)]
        ghw = lambda z: hw(np.minimum(z, 0.38)) - 0.095
        ry = Line([(-0.45, 1.752), (-0.08, 1.800), (0.45, 1.782)], 0.3)
        base = Rail(-1.12, 0.462, ghw, 0, 0.13, 0.02, (0.16, 0.16), (0.10, 0.10))
        top = Rail(-0.470, 0.400, 0.655, ry, 0.08, 0.02, (0.12, 0.13), (0.10, 0.10))
        mid = Rail(-0.80, 0.445, 0.730, 1.575, 0.105, 0.02, (0.14, 0.145), (0.10, 0.10))
        self.gh_rails = [base, mid, top, top.variant(0.080, 0.06, 0.080, ry.shift(0.022))]
        self.gh_radii = [0, 0.3, 0.045, 0]
        self.roof_crown = 0.018
        self.HOOD = dict(front=0.020, side=0.020, rear=0.055)

    def spine(self, z): return 0.190 + 0.16 * (z + 2.4)

    seat_z, seat_x, seat_y, seat_back = 0.10, 0.38, 0.92, 0.46
    DASH = dict(z=-0.66, y=1.33)
    dash_w, cabin_end = 1.44, 0.38

    def wing_cuts(self):
        """Black arches with a crisp edge."""
        n = (72, 24)[min(Detail.lod, 1)]
        return [Cut(self.wing_ring(i, -0.004, n), cls='trim', step=9) for i in (0, 1)] + ([] if Detail.lod else [Cut(self.wing_ring(i, 0.020, n), step=9) for i in (0, 1)])

    def diamonds(self):
        """The pattern on the back of the snake."""
        c = []
        for i, z in enumerate((-0.990, -0.690, -0.455, -0.220, 0.015)):
            k = 0.098 + 0.004 * i if i else 0.092
            for q, cl in ((1.0, 'white'), (0.80, 'cargo'), (0.34, 'white')) if not Detail.lod else ((0.95, 'cargo'),):
                c.append(Cut(self.side([(z + a * k * 1.05 * q, 0.985 + b * k * q) for a, b in ((0, -1), (1, 0), (0, 1), (-1, 0))]), cls=cl, step=0.4))
        return c

    def side_cuts(self):
        return [Cut(self.side([(-1.2, 0.3), (1.2, 0.3), (1.2, 0.790), (-1.2, 0.790)]), cls='trim')] + self.diamonds() + [self.door_cuts(-0.86, 0.34, 0.810, 0.06, 0.03, 0.0), self.handle_cut(0.20, 1.180), self.cab_gap()]

    def front_cuts(self):
        c = []
        # slanted eyes in black, a thin grille between them
        c.append(Cut(self.front([(-0.3, 1.065), (0.36, 1.065, 0.02), (0.44, 1.035, 0.02), (0.730, 1.050, 0.04), (0.745, 1.165, 0.03), (0.420, 1.110, 0.03), (0.34, 1.120, 0.02), (-0.3, 1.120)]), cls='grille', depth=0.055, wallcls='trim', roll=0.006))
        for x in (0.085,): c.append(Cut(self.front([(x - 0.036, 1.146, 0.008), (x + 0.040, 1.160, 0.010), (x + 0.044, 1.178, 0.010), (x - 0.026, 1.166, 0.008)]), cls='gap', depth=0.030, wallcls='paint', roll=0.006))
        return c

    def rear_cuts(self):
        c = [Cut(self.rear([(-0.3, 0.945), (0.600, 0.945, 0.03), (0.600, 1.6), (-0.3, 1.6)]), panel='shell', gap=0.005)]
        c.append(Cut(self.rear([(-0.3, 0.990), (0.545, 0.990, 0.03), (0.545, 1.270, 0.03), (-0.3, 1.270)]), depth=0.012, wallcls='paint', roll=0.008))
        return c

    def top_cuts(self):
        a, b, w, d = self.BED
        return [ledge(self), self.cab_gap_top(), Cut(rpoly([(-0.2, a), (w, a, 0.03), (w, b, 0.03), (-0.2, b)]), cls='liner', depth=d, wallcls='liner', roll=0.010)]

    def windows(self):
        ka, kb = 0.16, 1.70
        self.door_gh = self.gk([(-0.84, -0.2), (('t', 1.70), 1.78, 0.04), (0.325, 1.78, 0.03), (0.34, -0.2)])
        return [
            ('glass', self.gk([(('t', -1), 0.12), (('t', 1.42), 0.12, 0.04), (('t', 1.42), 1.70, 0.05), (('t', -1), 1.70)]), 0.018),
            ('glassdoorR', self.gk([(('t', 1.86), ka, 0.03), (('t', 1.82), kb, 0.05), (0.272, kb, 0.04), (0.285, ka, 0.04)]), 0.014),
            ('glass', self.gk([(('t', 4.08), 0.24, 0.05), (('t', 4.08), 1.60, 0.05), (('t', 6), 1.60), (('t', 6), 0.24)]), 0.016),
        ]

    # the works ----------------------------------------------------------------------------------------------------
    def bar(self, part, pts, r=0.024, cls='trim', bend=0.07, mirror=True, n=7):
        far = Detail.lod
        if far and r < 0.022: return
        self.m.add(part, cls, *tube(rpoly3(pts, bend, 2 if not far else 1) if len(pts) > 2 else np.array(pts, float), r, n if not far else 4), mirror, 1)

    def coilover(self, a, b, r=0.052, turns=7):
        """Shock absorber with its spring, from the arm (a) to the body (b)."""
        a, b = np.array(a, float), np.array(b, float)
        d = b - a; ln = np.linalg.norm(d); d /= ln
        self.bar('shell', [a, a + d * ln * 0.55], r * 0.42, 'chrome')
        self.bar('shell', [a + d * ln * 0.45, b], r * 0.62, 'disc')
        if Detail.lod: return self.bar('shell', [a + d * ln * 0.12, a + d * ln * 0.74], r, 'accent')
        u = np.cross(d, [1.0, 0, 0]); u /= np.linalg.norm(u); v = np.cross(d, u)
        n = turns * 8
        q = np.linspace(0, 1, n + 1)[:, None]
        t = q * turns * 2 * math.pi
        self.m.add('shell', 'accent', *tube(a + d * ln * (0.10 + 0.62 * q) + (u * np.cos(t) + v * np.sin(t)) * r, 0.0105, 4), True, 1)
        for f in (0.085, 0.735): self.ring('shell', 'mirror', a + d * ln * f, d, [(-0.008, r * 1.22), (0.008, r * 1.22), (0.010, r * 0.5)], 14)
        c = a + d * ln * 0.80 + u * r * 1.45       # reservoir
        self.ring('shell', 'mirror', c, d, [(-0.10, 1e-3), (-0.10, r * 0.44), (0.09, r * 0.44), (0.10, r * 0.36), (0.10, 1e-3)], 12)

    def suspension(self):
        far = Detail.lod
        zf, zr = self.za
        R = self.R
        # front: two arms a side
        for y0, y1, w in ((0.560, 0.360, 0.26), (0.800, 0.640, 0.19)):
            for s in (-1, 1): self.bar('shell', [(0.300, y0, zf + s * w), (0.690, y1, zf + s * 0.045)], 0.026, 'accent')
        self.bar('shell', [(0.300, 0.560, zf - 0.30), (0.300, 0.560, zf + 0.30)], 0.030, 'under')
        self.box('shell', 'under', (0.09, 0.34, 0.13), (0.700, 0.500, zf), 0.02)
        self.coilover((0.560, 0.430, zf - 0.105), (0.470, 0.985, zf - 0.075))
        self.bar('shell', [(0.565, 0.430, zf + 0.120), (0.500, 0.985, zf + 0.105)], 0.034, 'mirror')
        self.box('shell', 'under', (0.62, 0.13, 0.50), (0, 0.620, zf), 0.02, mirror=False)
        # rear: live axle, trailing arms, shocks up into the cage
        self.bar('shell', [(-0.720, R, zr), (0.720, R, zr)], 0.052, 'under', mirror=False)
        self.m.add('shell', 'disc', *ellipsoid((0.30, 0.30, 0.34), (0, R, zr), 14 if not far else 7, 9 if not far else 5), False, 1)
        self.bar('shell', [(0.520, R - 0.02, zr), (0.480, 0.640, 0.62)], 0.038, 'accent')
        self.coilover((0.545, R + 0.03, zr - 0.16), (0.470, 1.600, 1.235), 0.058, 10)
        self.bar('shell', [(0.0, 0.640, 0.20), (0.0, R + 0.02, zr - 0.12)], 0.034, 'mirror', mirror=False)
        for x in (0.400,):          # frame
            self.box('shell', 'under', (0.085, 0.110, 4.40), (x, 0.735, 0.00), 0.008, seg=0)

    def front_details(self):
        # eyes: a tall pupil in a yellow lamp
        P, _ = self.on_front(0.590, 1.095)
        c, a = P + [0, 0, 0.012], np.array([0.12, 0.0, -1.0])
        self.ring('shell', 'chrome', c, a, [(-0.03, 0.058), (0.010, 0.058), (0.014, 0.050), (0.006, 0.047)], 22, scale=(1.62, 0.86))
        self.dome('shell', 'head', c, a, 0.048, 0.026, 22, scale=(1.62, 0.86), rings=3)
        if not Detail.lod: self.m.add('shell', 'gap', *ellipsoid((0.020, 0.074, 0.014), c + [0.004, 0, -0.026], 10, 7), True, 1)
        self.anchors['headlights'] += [[c[0], c[1], c[2] - 0.05], [-c[0], c[1], c[2] - 0.05]]
        self.slats((1.080, 1.0925, 1.105), 0, 0.345, cls='trim', depth=0.02, h=0.0030, out=0.014)
        P, N = self.on_front(0.700, 1.018)
        self.box('shell', 'amber', (0.110, 0.022, 0.018), P + N * 0.002, 0.006, rotm('y', -math.atan2(N[0], -N[2])))
        self.front_word('DUNE', 0.052, 1.034, wide=1.3, space=1.5, cls='trim', thick=0.003, sides=False)
        # tube bumper with a skid plate, lamps and fangs
        z = -2.555
        b = lambda pts, r=0.027, **kw: self.bar('bumperF', pts, r, **kw)
        b([(0.400, 0.770, -2.18), (0.420, 0.800, z + 0.03), (0.420, 1.000, z - 0.02), (0.330, 1.070, z + 0.01), (0.0, 1.070, z)])
        b([(0.0, 0.800, z), (0.480, 0.800, z + 0.02), (0.700, 0.860, z + 0.24)], 0.030)
        b([(0.0, 0.935, z - 0.012), (0.420, 0.935, z)], 0.020)
        q = np.array([(0.44, 0.812, z - 0.022), (0.36, 0.590, z + 0.29), (0.32, 0.560, z + 0.62)])
        n = 5 if not Detail.lod else 2
        G = np.array([[[x * u, y, zz] for u in np.linspace(-1, 1, n)] for x, y, zz in q])
        self.m.add('bumperF', 'disc', *facing(grid_mesh(G), (0, -1, -1)), False, 1)
        self.m.add('bumperF', 'disc', *facing(grid_mesh(G + [0, 0.012, 0.012]), (0, 1, 1)), False, 1)
        if not Detail.lod:
            sl = (q[1] - q[0]) / np.linalg.norm(q[1] - q[0]) * [0, 1, 1]
            nn = np.cross([1.0, 0, 0], sl); nn = nn / np.linalg.norm(nn); nn = nn if nn[1] < 0 else -nn
            for k, y in enumerate((0.35, 0.66)):
                for x in (0.08, 0.24):
                    m = q[0] * [0, 1, 1] + (q[1] - q[0]) * [0, 1, 1] * y + [x, 0, 0] + nn * 0.002
                    self.ring('bumperF', 'gap', m, nn, [(0.0, 0.034), (0.001, 1e-3)], 12)
        for x in (0.225,): self.pod_lamp('bumperF', (x, 0.990 + 0.012, z - 0.050), 0.082, False)
        for r0, r1, k in ((0.028, 0.024, 0), (0.024, 0.016, 1), (0.016, 0.004, 2)):       # fangs
            f = [(0.330, 0.800, z - 0.030), (0.335, 0.735, z - 0.075), (0.335, 0.668, z - 0.085), (0.332, 0.610, z - 0.055)]
            self.m.add('bumperF', 'white', *tube(np.array([f[k], f[k + 1]]), [r0, r1], 9 if not Detail.lod else 5), True, 1)
        # what is left when the bumper is gone
        self.box('shell', 'under', (0.90, 0.25, 0.05), (0, 0.895, -2.16), 0.01, mirror=False)
        self.box('shell', 'disc', (0.08, 0.10, 0.20), (0.400, 0.770, -2.18), 0.01)

    def rear_details(self):
        # lamps like a rattle: four links that get smaller towards the top
        y = 0.985
        for h, w, cl in ((0.074, 0.100, 'tail'), (0.066, 0.088, 'tail'), (0.056, 0.076, 'amber'), (0.046, 0.062, 'reverse')):
            P = self.on_rear(0.718, y + h / 2)[0]
            self.box('shell', 'trim', (w + 0.022, h - 0.004, 0.030), P + [0, 0, 0.004], 0.014, seg=0)
            self.box('shell', cl, (w, h - 0.018, 0.030), P + [0, 0, 0.018], 0.014)
            if y < 1.0: self.anchors['taillights'] += [[P[0], P[1] + 0.03, P[2]], [-P[0], P[1] + 0.03, P[2]]]
            y += h + 0.004
        self.front_word('RATTLER', 0.120, 1.130, False, wide=1.15, space=1.25, cls='cargo', thick=-0.010, sides=False)
        z = 2.500
        b = lambda pts, r=0.027, **kw: self.bar('bumperR', pts, r, **kw)
        b([(0.0, 0.800, z), (0.560, 0.800, z), (0.760, 0.860, z - 0.20)], 0.032)
        b([(0.0, 0.910, z - 0.01), (0.430, 0.910, z - 0.01), (0.500, 0.800, z)], 0.022)
        b([(0.400, 0.780, z), (0.400, 0.740, 2.20)], 0.026)
        self.box('shell', 'under', (0.96, 0.12, 0.05), (0, 0.840, 2.26), 0.01, mirror=False)
        for x in (0.430,): self.box('bumperR', 'accent', (0.024, 0.075, 0.075), (x, 0.755, z + 0.03), 0.014)

    def plate(self):
        c = np.array([0.0, 0.855, 2.538])
        self.m.add('bumperR', 'plate', *fix_winding(*rbox((0.44, 0.115, 0.012), 0.004, 0 if Detail.lod else 1, c)), False, 1)
        self.box('bumperR', 'trim', (0.46, 0.130, 0.012), c - [0, 0, 0.010], 0.004, mirror=False)
        self.extra['plate'] = [float(c[1]), float(c[2]), 0.0]

    def side_details(self):
        far = Detail.lod
        self.pull_handle(0.20, 1.180, cls='trim')
        self.suspension()
        if not far:         # bolts in the arches
            for i in (0, 1):
                for a in np.linspace(0.30, math.pi - 0.30, 7):
                    r = self.ra + 0.040
                    P, N = self.on_side(self.za[i] + r * math.cos(a), self.R + r * math.sin(a))
                    self.dome('shell', 'mirror', P, N, 0.012, 0.007, 6, rings=1)
        # rock sliders
        self.bar('shell', [(0.780, 0.740, -0.92), (0.905, 0.715, -0.80), (0.905, 0.715, 0.80), (0.780, 0.740, 0.92)], 0.032)
        for z in (-0.35, 0.35): self.bar('shell', [(0.42, 0.735, z), (0.900, 0.715, z)], 0.022)
        # cage
        a, b, w, d = self.BED
        y0 = 1.350
        zh, yh = 0.665, 1.765
        self.bar('shell', [(0.720, y0 - 0.02, zh), (0.700, yh - 0.10, zh), (0.620, yh, zh), (0.0, yh, zh)], 0.028)
        self.bar('shell', [(0.655, yh - 0.03, zh), (0.700, y0 - 0.02, 2.16)], 0.026)
        self.bar('shell', [(0.0, 1.605, 1.215), (0.665, 1.605, 1.215)], 0.024)
        self.bar('shell', [(0.60, yh - 0.02, zh + 0.01), (0.0, 1.400, zh + 0.01)], 0.018)
        yb = y0 - d
        # spare, tilted against the cross bar
        self.spare((0, 1.500, 1.640), 0.418, 0.27, (0, 0.80, 0.60), 13, 'rimdark')
        self.lay('under', (0.30, 0.05, 0.62), (0, 1.335, 1.76), 0.01, rot=rotm('x', 0.64), seg=0)
        # cans
        for x, cl in ((0.520, 'accent'), (-0.520, 'sirenB')): self.can((x, yb, 2.110), cl)
        self.lay('white', (0.50, 0.24, 0.32), (0, yb + 0.12, 0.850), 0.02); self.lay('sirenB', (0.52, 0.06, 0.34), (0, yb + 0.27, 0.850), 0.016)
        # flag
        self.m.add('shell', 'white', *tube([(-0.775, y0, 2.18), (-0.790, 1.95, 2.24), (-0.800, 2.42, 2.34)], [0.007, 0.005, 0.004], 5), False, 1)
        f = np.array([(-0.798, 2.40, 2.336), (-0.796, 2.22, 2.300), (-0.770, 2.285, 2.60)])
        self.m.add('shell', 'accent', *fix_winding(np.concatenate([f + [0.003, 0, 0], f - [0.003, 0, 0]]), np.array([[1.0, 0, 0.05]] * 3 + [[-1.0, 0, -0.05]] * 3), [(0, 1, 2), (3, 4, 5)]), False, 1)
        # lamps on the roof
        y, z = self.roof_y(0.4, -0.30), -0.335
        self.box('shell', 'trim', (1.22, 0.085, 0.075), (0, y + 0.080, z), 0.016, mirror=False)
        n = 6 if not far else 1
        for i in range(n): self.box('shell', 'head', (1.16 / n - 0.014, 0.056, 0.012), (-0.58 + 1.16 / n * (i + 0.5), y + 0.080, z - 0.038), 0.006, mirror=False)
        self.box('shell', 'trim', (0.045, 0.085, 0.060), (0.520, y + 0.015, z + 0.02), 0.008)

    def can(self, c, cls):
        """Jerrycan with the pressed cross and three handles."""
        x, y, z = c
        self.lay(cls, (0.17, 0.44, 0.33), (x, y + 0.22, z), 0.030)
        if Detail.lod: return
        for s in (-1, 1):
            for a in (-0.62, 0.62): self.lay(cls, (0.012, 0.36, 0.022), (x + s * 0.086, y + 0.21, z), 0.004, rot=rotm('x', a), seg=0)
        for q in (-0.05, 0.0, 0.05): self.bar('shell', [(x + q, y + 0.435, z - 0.09), (x + q, y + 0.485, z - 0.06), (x + q, y + 0.485, z + 0.05), (x + q, y + 0.435, z + 0.08)], 0.009, cls, 0.02, False, 6)
        self.lay('under', (0.035, 0.06, 0.06), (x, y + 0.46, z + 0.125), 0.01)
        self.lay('trim', (0.19, 0.030, 0.345), (x, y + 0.13, z), 0.004, seg=0)

    MIRROR = dict(z=-0.80, y=1.470, size=(0.150, 0.180, 0.080), out=0.105, cls='trim')
    EXH = [dict(x=0.600, y=0.800, r=0.042, both=False, z=2.47, cls='exhaust')]
    KIT = dict(lip=0.045, skirt=None, diff=(0.40, 0.24), lipcls='trim', over=0.040, reach=0.075, canard=False)

    def exhausts(self):
        super().exhausts()
        if not Detail.lod: self.bar('shell', [(0.600, 0.800, 2.33), (0.600, 0.800, 2.05), (0.480, 0.760, 1.90)], 0.038, 'exhaust', 0.05, False)

    def hood_cuts(self, k):
        if k == 1: return []
        return [Cut(rpoly([(0.08, z), (0.30, z + 0.02), (0.30, z + 0.055), (0.08, z + 0.035)]), cls='gap', depth=0.014, only='hood2', wallcls='trim') for z in (-1.90, -1.78)]

    def body_top(self):
        super().body_top()
        self.scoop('hood1', self.deck_y, -2.02, -1.40, 0.46, 0.080)

    def spoilers(self):
        self.tail_spoilers(((1, 0.03, 0.02), (2, 0.10, 0.07)))
        foot = lambda x, z: np.array([x, self.deck_y(x, min(z, 2.30)), min(z, 2.30)])
        self.wing('spoiler3', 2.300, 1.780, 0.84, 0.28, 0.10, [(0.755, -0.02, 0.20, 0.18)], (0.14, 0.0), 'paint', foot=foot, post_cls='paint')
        self.wing('spoiler4', 2.300, 1.980, 0.94, 0.34, 0.14, [(0.755, -0.02, 0.20, 0.13)], (0.26, 0.03), 'carbon', foot=foot, post_cls='trim', second=True)
