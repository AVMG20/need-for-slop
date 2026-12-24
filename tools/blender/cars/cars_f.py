"""Fast family wagon, super truck, carbon speedster and executive four-door."""
from cars_a import *
from cars_c import BoxArches, Roadster, facing_in
from cars_d import Blown, curve, ledge, offset_flat_poly

# maker's mark of Brio: two half moons that lean into the wind
MOONS = [(x + 0.22 * y, y) for x, y in [(-0.62, 1.0), *[(-0.42 + 0.78 * math.cos(a), 0.52 + 0.48 * math.sin(a)) for a in np.linspace(1.57, -1.35, 7)], *[(-0.42 + 1.02 * math.cos(a), -0.48 + 0.52 * math.sin(a)) for a in np.linspace(1.35, -1.57, 7)], (-0.62, -1.0)]]


class Fine:
    """Shared by the cars in this file: strips that follow the body, small boxes that lie on it."""
    MARK = None
    TUB = 0.80                  # the cabin stays inside the waist
    GLASS_STEP = 0.16

    # small shapes get by with fewer points in their corners
    def side(self, pts, seg=3): return super().side(pts, seg)
    def front(self, pts, seg=3, raw=False): return super().front(pts, seg, raw)
    def rear(self, pts, seg=3, raw=False): return super().rear(pts, seg, raw)
    def gk(self, pts, seg=4): return super().gk(pts, seg)

    def make_surfaces(self):
        super().make_surfaces()
        self.skin.dom_scale = (1.0, 2.5)        # triangles run along the car

    def tub(self, zf, zr, w, yb, yt): super().tub(zf, zr, min(w, self.TUB), yb, yt)

    @property
    def mark(self): return self.MARK or MARKS.get(self.name.split('-')[0], HEX)

    def line_side(self, y, z0, z1, h=0.008, out=0.005, cls='chrome', part='shell', n=10):
        """Bright line along the flank between two depths; y is a number or y(z)."""
        f = y if callable(y) else (lambda z: y)
        z = np.linspace(z0, z1, n if not Detail.lod else 3)
        P, N = map(np.array, zip(*[self.on_side(q, float(f(q))) for q in z]))
        self.m.add(part, cls, *fix_winding(*sweep(P, (np.tile([0, 1.0, 0], (len(z), 1)), N), [(-h, -0.004), (-h * 0.6, out), (h * 0.6, out), (h, -0.004)], sharp=(1, 2))), prio=1)

    def line_face(self, pts, h=0.008, out=0.005, cls='chrome', part='shell', front=True):
        """The same across the nose or the tail: pts in (x, y)."""
        q = [(self.on_front if front else self.on_rear)(max(x, 5e-4), y) for x, y in pts]
        P, N = np.array([p for p, _ in q]), np.array([n for _, n in q])
        if pts[0][0] == 0: P[0, 0] = 0
        T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True)
        self.m.add(part, cls, *facing(sweep(P, (np.cross(N, T), N), [(-h, -0.004), (-h * 0.6, out), (h * 0.6, out), (h, -0.004)], sharp=(1, 2)), N.mean(0)), prio=1)

    def patch(self, front, x, y, w, h, cls, part='shell', d=0.012, out=0.0, r=0.004):
        """Small box lying on the nose or the tail."""
        P, N = (self.on_front if front else self.on_rear)(max(x, 5e-4), y)
        if x == 0: P = P * [0, 1, 1]
        yaw = 0.0 if x == 0 else math.atan2(N[0], N[2]) if not front else -math.atan2(N[0], -N[2])
        self.box(part, cls, (w, h, d), P + N * out, r, rotm('y', yaw), mirror=x != 0)

    SKIN, HOUSE = (0.17, 0.13, 7, 3, 0.15), (0.28, 0.20, 5, 3, 0.26)     # mesh spacing of the body and of the cabin

    def lat(self, surf, side=0.13, face=0.12, corner=8, rc=4, straight=0.11):
        return Car.lat(self, surf, side, face, corner, rc, straight) if Detail.lod else Car.lat(self, surf, *(self.HOUSE if surf is self.gh else self.SKIN))

    # calm flanks need few points; the creases on the hood are real edges in the mesh, so their highlight stays a line
    def feature_pts(self, cols):
        if Detail.lod: return [self.arch_pts()]
        s, reach = self.skin, lambda z: self.axle(z)[1] + self.FLARE[1]
        return [crease_points(s, cols, 4, [(self.sz(s, z - reach(z), 2.0), self.sz(s, z + reach(z), 2.0)) for z in self.za], 0.075), self.arch_pts()]

    def folds(self, edge, ds, z0, z1, **kw):
        """Edges along the hood at a distance ds from the curve x = edge(z)."""
        if Detail.lod: return []
        z = np.linspace(z0, z1, 6)
        return [Cut(np.concatenate([[(edge(q) + a, q) for q in z], [(edge(q) + b, q) for q in z[::-1]]]), step=0.10, **kw) for a, b in zip(ds, ds[1:])]

    def crash_beams(self, yf, yr, wf, wr, zf=0.17, zr=0.13):
        """What shows when a bumper is gone: a beam on two struts, the cooler behind it."""
        if Detail.lod: return
        for front, y, w, d in ((True, yf, wf, zf), (False, yr, wr, zr)):
            z = (self.on_front if front else self.on_rear)(5e-4, y)[0][2]
            s = 1 if front else -1
            self.box('shell', 'disc', (w * 2, 0.10, 0.05), (0, y, z + s * (d + 0.03)), 0.015, mirror=False)
            self.box('shell', 'trim', (0.09, 0.07, 0.30), (w * 0.62, y, z + s * (d + 0.20)), 0.008, seg=0)
            low = max(y - 0.15, float(self.rails[0].y(z + d)) + 0.02)
            if front: self.box('shell', 'gap', (w * 1.5, y + 0.11 - low, 0.04), (0, (y + 0.11 + low) / 2, z + d + 0.10), 0.004, seg=0, mirror=False)


class Estate(Fine, RoofSpoilers, Street, Car):
    """Fast family wagon: long roof between two rails, shark nose with a hooked light, scoop, blistered arches. The dog rides in the
    boot, behind its own fence."""
    name = 'brio-estate'
    MARK = MOONS
    L, W, H, WB, R = 4.75, 1.82, 1.44, 2.75, 0.342
    TYRE = 0.225
    ARCH = 0.038
    FLARE = (0.034, 0.105)
    RING, TUB = 0.024, 0.78
    STOCK_RIM = 3
    LOW = True
    DOORS = 4
    HANDLE = 'paint'
    ROUNDEL = (-0.28, 0.62, 0.20)
    ROOF_Z = 0.55
    HOOD_END = -0.8
    WING_Z = 1.80
    INTERIOR_ACCENT = 'accent'
    COLORS = dict(accent='#e2542b', cargo='#c58a4b', skin='#7c4d2a', white='#f1e6d2')

    def spec(self):
        hw = Line([(-2.36, 0.795), (-1.40, 0.858, 0.5), (-0.30, 0.866, 0.5), (1.40, 0.870, 0.5), (2.39, 0.812)], 0.5)
        yb = Line([(-2.36, 0.185), (-1.7, 0.165), (1.7, 0.170), (2.39, 0.245)], 0.3)
        self.yt = yt = Line([(-2.36, 0.742), (-2.08, 0.806, 0.12), (-0.95, 0.920, 0.4), (0.6, 0.962, 0.5), (2.39, 1.005)], 0.3)
        waist = lambda z: 0.022 * smooth(-1.05, -0.60, z) * (1 - smooth(0.62, 1.05, z))
        A = Rail(-2.36, 2.39, hw, Line([(-2.36, 0.545), (-1.2, 0.585, 0.5), (2.39, 0.660)]), 0.10, 0.050, (0.17, 0.25), (0.14, 0.18), 2.4, 2.6)
        self.rails = [
            A.variant(0.060, 0.080, 0.066, yb),
            A.variant(0.004, 0.012, 0.014, yb.shift(0.058)),
            A.variant(-0.004, 0.000, lambda z: 0.004 + waist(z), Line([(-2.36, 0.350), (-1.2, 0.330), (1.2, 0.350), (2.39, 0.430)], 0.5)),
            A,
            A.variant(-0.012, 0.002, 0.007, lambda z: yt(z) - 0.098 + 0.040 * smooth(-1.6, -2.3, z)),
            A.variant(0.022, 0.024, 0.052, yt),
            A.variant(0.110, 0.080, 0.128, yt.shift(0.010)),
        ]
        self.radii = [0, 0.030, 0.070, 0.10, (0.022, 0.014, 0.020), (0.040, 0.038, 0.030), 0]
        self.ref = 3
        self.crown = [(-2.36, 0.022), (-0.9, 0.046), (2.39, 0.02)]
        self.ramp = (0.45, 0.3)
        def rise(x, z):         # two creases that run from the grille to the screen
            return 0.017 * smooth(-0.018, 0.018, self.crease(z) - x) * smooth(-2.24, -1.9, z) * (1 - smooth(-0.8, 0, z))
        self.bumps = [rise]
        ghw = lambda z: hw(z) - 0.114
        ry = Line([(-0.3, 1.336), (0.30, 1.394), (1.2, 1.398), (2.0, 1.362)], 0.4)
        rw = Line([(-0.3, 0.585), (0.4, 0.622), (2.1, 0.590)], 0.3)
        base = Rail(-1.04, 2.225, ghw, 0, 0.19, 0.055, (0.17, 0.21), (0.14, 0.15))
        mid = Rail(-0.68, 2.095, lambda z: (ghw(z) + rw(z)) / 2 + 0.014, Line([(-0.7, 1.125), (0.4, 1.165), (2.2, 1.195)]), 0.145, 0.050, (0.155, 0.19), (0.135, 0.145))
        top = Rail(-0.29, 1.890, rw, ry, 0.10, 0.045, (0.14, 0.17), (0.13, 0.14))
        self.gh_rails = [base, mid, top, top.variant(0.08, 0.06, 0.08, ry.shift(0.020))]
        self.gh_radii = [0, 0.4, 0.050, 0]
        self.roof_crown = 0.022
        self.HOOD = dict(front=0.012, side=0.030, rear=0.06)

    def crease(self, z): return 0.350 + 0.150 * (z + 2.1)

    seat_z, seat_x, seat_y, seat_back = 0.16, 0.37, 0.34, 0.52
    DASH = dict(z=-0.58, y=0.89)
    dash_w, cabin_end, REAR_BENCH = 1.38, 2.10, 1.06

    # outside ----------------------------------------------------------------------------------------------------
    def side_cuts(self):
        return [
            self.door_cuts(-0.88, 0.27, 0.300, 0.06, 0.05, 0.02),
            self.rear_door(0.27, 1.17, 0.300, 0.06, 0.02, 0.03),
            Cut(self.side([(-1.2, 0.0), (1.2, 0.0), (1.2, 0.246), (-1.2, 0.238)]), cls='trim'),
            self.handle_cut(0.115, 0.852), self.handle_cut(0.985, 0.868), self.fuel_flap(1.66, 0.850, 0.064),
        ]

    def front_cuts(self):
        inlay = lambda p, cls='grille', d=0.05, w='trim', r=0.006: Cut(self.front(p), cls=cls, depth=d, wallcls=w, roll=r)
        c = [
            self.bumper_cut(True, [(-0.5, 0.538), (0.55, 0.538), (1.10, 0.572), (self.tz(-1.2), 0.588), (self.tz(-1.2), 0.0), (-0.5, 0.0)]),
            # grille in a bright frame, wider at the top
            Cut(self.front([(-0.3, 0.556), (0.285, 0.556, 0.03), (0.382, 0.712, 0.028), (-0.3, 0.724)]), cls='chrome', depth=-0.004, wallcls='chrome', roll=0.004),
            inlay([(-0.3, 0.570), (0.276, 0.570, 0.022), (0.360, 0.700, 0.020), (-0.3, 0.710)], d=0.050, w='gap'),
            # lamps lean on the same line
            inlay([(0.372, 0.578, 0.018), (0.700, 0.594, 0.03), (0.792, 0.640, 0.035), (0.792, 0.722, 0.03), (0.70, 0.727, 0.03), (0.446, 0.700, 0.018)], 'housing', 0.034, 'gap', 0.004),
            # one wide mouth, the cooler of the turbo behind it
            inlay([(-0.3, 0.262), (0.455, 0.262, 0.03), (0.520, 0.462, 0.045), (-0.3, 0.474)], d=0.070, r=0.009),
            inlay([(0.600, 0.262, 0.03), (0.752, 0.272, 0.03), (0.757, 0.452, 0.035), (0.655, 0.446, 0.035)], d=0.055),
            Cut(self.front([(-0.3, 0.05), (0.84, 0.05), (0.84, 0.216), (-0.3, 0.216)]), cls='trim'),
        ]
        if not Detail.lod: c.append(Cut(self.front([(-0.3, 0.288), (0.410, 0.288, 0.01), (0.450, 0.440, 0.01), (-0.3, 0.448)]), cls='disc', depth=0.066, wallcls='gap'))
        return c

    def rear_cuts(self):
        put = lambda p, cls, d=0.0, w='taildark', r=0.003: Cut(self.ty(p), cls=cls, depth=d, wallcls=w, roll=r)
        c = [self.bumper_cut(False, [(self.tz(1.2), 0.632), (3.6, 0.640), (5.5, 0.640), (5.5, 0.0), (self.tz(1.2), 0.0)])]
        # tailgate, with the lamps as handles of the shut line
        if not Detail.lod: c.append(Cut(self.rear([(-0.3, 0.654), (0.500, 0.654, 0.04), (0.585, 0.90, 0.10), (0.560, 1.3), (-0.3, 1.3)]), panel='shell', gap=0.0034))
        # lamps wrap around the corner and point at each other
        c += [
            put([(3.10, 0.905), (3.34, 0.752), (4.05, 0.722), (4.55, 0.778), (4.62, 0.858), (4.05, 0.905)], 'housing', 0.012, 'gap', 0.004),
            put([(3.20, 0.892), (3.300, 0.832), (4.03, 0.824), (4.565, 0.838), (4.575, 0.852), (4.05, 0.893)], 'tail', 0.002),
            put([(3.36, 0.765), (3.64, 0.752), (3.64, 0.812), (3.32, 0.816)], 'amber', 0.002),
            put([(3.67, 0.751), (4.05, 0.735), (4.18, 0.752), (4.18, 0.810), (3.67, 0.812)], 'tail', 0.002),
            put([(4.21, 0.755), (4.50, 0.788), (4.53, 0.822), (4.21, 0.810)], 'reverse', 0.002),
        ]
        if not Detail.lod: c.append(put([(3.27, 0.857), (4.55, 0.849), (4.55, 0.853), (3.265, 0.861)], 'taildark', None))
        c.append(Cut(self.rear([(-0.3, 0.690), (0.262, 0.690, 0.02), (0.262, 0.832, 0.02), (-0.3, 0.832)]), cls='trim', depth=0.014, wallcls='paint', roll=0.006))
        c.append(Cut(self.rear([(-0.3, 0.10), (0.66, 0.10), (0.585, 0.355, 0.05), (-0.3, 0.362)]), cls='trim'))
        c.append(Cut(self.rear([(0.52, 0.440, 0.01), (0.700, 0.446, 0.01), (0.700, 0.472, 0.01), (0.52, 0.466, 0.01)]), cls='tail', depth=-0.002, wallcls='trim'))
        return c

    def windows(self):
        ka, kb = 0.16, 1.71
        self.door_gh = self.gk([(-0.82, -0.2), (('t', 1.70), 1.79, 0.04), (0.268, 1.79, 0.02), (0.290, -0.2)])
        self.door2_gh = self.gk([(0.290, -0.2), (0.268, 1.79, 0.02), (1.065, 1.79, 0.04), (1.200, -0.2)])
        return [
            ('glass', self.gk([(('t', -1), 0.11), (('t', 1.41), 0.11, 0.05), (('t', 1.42), 1.69, 0.05), (('t', -1), 1.69)]), 0.016),
            ('glassdoorR', self.gk([(('t', 1.86), ka, 0.02), (('t', 1.82), kb, 0.05), (0.225, kb, 0.02), (0.243, ka, 0.02)]), 0.013),
            ('glass', self.gk([(0.336, ka, 0.02), (0.316, kb, 0.02), (1.010, kb, 0.03), (1.135, ka, 0.04)]), 0.013),
            # the last window kicks up towards the lamps
            ('glass', self.gk([(1.240, ka, 0.03), (1.110, kb, 0.03), (1.700, kb, 0.05), (1.865, 0.92, 0.05), (1.760, 0.42, 0.10)]), 0.013),
            ('glass', self.gk([(('t', 3.72), 0.16, 0.05), (('t', 3.72), 1.66, 0.05), (('t', 6), 1.66), (('t', 6), 0.16)]), 0.018),
        ]

    def gh_cuts(self): return [Cut(self.gk([(0.235, 0.09), (0.216, 1.77), (0.326, 1.77), (0.346, 0.09)]), cls='trim')]

    def creases(self): return self.folds(self.crease, (-0.020, 0.0, 0.020), -2.14, -1.00)
    def top_cuts(self): return self.creases() + [ledge(self)]

    def side_details(self):
        self.pull_handle(0.115, 0.852)
        self.pull_handle(0.985, 0.868, 'shell')
        self.blinker(-1.02, 0.742, 0.055, 0.018)
        self.arch_lip(out=0.006, w=0.012)
        self.crash_beams(0.40, 0.46, 0.56, 0.58)
        self.wipers(((-0.34, 0.10),), (0.17, 0.25), rear=True)
        # bright waistline under the glass
        g = self.gh
        for part, z0, z1, n in (('doorR', -0.735, 0.266, 9), ('shell', 0.274, 1.182, 8), ('shell', 1.206, 1.70, 5)):
            if Detail.lod: break
            uv = np.array([(self.sz(g, z, 0.115), float(g.V(0.115))) for z in np.linspace(z0, z1, n)])
            P, N = g.P(uv), g.normal(uv)
            self.m.add(part, 'chrome', *fix_winding(*sweep(P, (np.tile([0, 1.0, 0], (n, 1)), N), [(-0.007, -0.003), (-0.004, 0.005), (0.004, 0.005), (0.007, -0.003)], sharp=(1, 2))), prio=1)
        # rails with cast feet
        z = np.array([-0.06, -0.03, 0.03, 0.10, 0.45, 0.80, 1.15, 1.45, 1.52, 1.58, 1.61]) if not Detail.lod else np.array([-0.06, 0.08, 1.47, 1.61])
        h = np.interp(z, [-0.06, 0.08, 1.47, 1.61], [0.004, 0.040, 0.040, 0.004])
        P = np.array([[0.512, self.roof_y(0.512, q) + u, q] for q, u in zip(z, h)])
        n = len(z)
        self.m.add('shell', 'chrome', *fix_winding(*sweep(P, (np.tile([1.0, 0, 0], (n, 1)), np.tile([0, 1.0, 0], (n, 1))), [(-0.012, -0.010), (-0.013, 0.006), (-0.006, 0.013), (0.006, 0.013), (0.013, 0.006), (0.012, -0.010), (-0.012, -0.010)], sharp=(1, 4, 5))), prio=1)
        if not Detail.lod:
            for q in (0.10, 0.775, 1.45): self.box('shell', 'trim', (0.026, 0.044, 0.085), (0.512, self.roof_y(0.512, q) + 0.014, q), 0.006, seg=0)

    def front_details(self):
        for i, (x, y, r) in enumerate(((0.690, 0.662, 0.046), (0.562, 0.645, 0.038))):
            c = self.projector(x, y, r, sink=-0.002)
            if i == 0: self.anchors['headlights'] += [[c[0], c[1], c[2] - 0.05], [-c[0], c[1], c[2] - 0.05]]
        # light: along the inner edge of the lamp, under both lenses and up around the corner
        self.light_line([(0.436, 0.680), (0.402, 0.604), (0.50, 0.594), (0.62, 0.600), (0.70, 0.608), (0.752, 0.636), (0.768, 0.680), (0.768, 0.706)], 0.0065, sink=0.014)
        self.slats((0.598, 0.625, 0.652, 0.679), 0, 0.305, cls='trim', depth=0.020, h=0.0045, out=0.016)
        self.slats((0.310, 0.355, 0.400, 0.440), 0, 0.470, 'bumperF', depth=0.024, h=0.0055, out=0.030)
        self.slats((0.30, 0.345, 0.39), 0.645, 0.745, 'bumperF', depth=0.02, h=0.005, out=0.022, n=4)
        self.emblem(self.mark, 0, 0, 0.044, cls='chrome', h=0.012, PN=(self.on_front(5e-4, 0.640)[0] + [0, 0, -0.004], np.array([0, 0.05, -1])))
        if Detail.lod: return
        # small red badge on the bars
        P = self.on_front(0.215, 0.595)[0]
        self.box('shell', 'accent', (0.075, 0.016, 0.006), P + [0, 0, -0.002], 0.003, mirror=False)

    def rear_details(self):
        P = self.on_rear(0.62, 0.84)[0]
        self.anchors['taillights'] += [[P[0], P[1], P[2]], [-P[0], P[1], P[2]]]
        self.line_face([(x, 0.846) for x in np.linspace(0, 0.272, 5)], 0.009, 0.010, front=False)
        self.emblem(self.mark, 0, 0.905, 0.036, front=False, cls='chrome')
        self.tail_word('BRIO', 0.046, -0.400, 0.925, 'chrome', wide=1.15, space=1.2)
        self.tail_word('ESTATE TURBO', 0.032, 0.385, 0.925, 'chrome', wide=1.05, space=1.12)
        self.fins((0.0, 0.17, 0.34), 0.235, 0.345)

    MIRROR = dict(z=-0.52, y=1.050, size=(0.175, 0.115, 0.105), out=0.080)
    EXH = [dict(x=0.455, y=0.290, r=0.046), dict(x=0.565, y=0.290, r=0.046)]
    PLATE_AT = dict(y=0.756, panel='shell')
    KIT = dict(lip=0.045, skirt=0.028, diff=(0.50, 0.28), lipcls='trim', over=0.050, reach=0.125, canard=False)

    # inside -----------------------------------------------------------------------------------------------------
    def cabin(self):
        super().cabin()
        b = lambda cls, size, c, r=0.02, rot=None, seg=1: self.box('cabin', cls, size, c, r, rot, seg, False)
        b('liner', (1.24, 0.03, 0.96), (0, 0.660, 1.67), 0.008, seg=0)
        if Detail.lod:
            for size, p in (((0.25, 0.42, 0.28), (0.05, 0.92, 1.68)), ((0.27, 0.19, 0.20), (0.05, 1.175, 1.715)), ((0.10, 0.09, 0.15), (0.09, 1.150, 1.81))):
                self.m.add('cabin', 'white' if size[0] < 0.2 else 'cargo', *ellipsoid(size, p, 7, 5), False, 1)
            return
        for x in (-0.38, 0.0, 0.38): b('seat', (0.24, 0.13, 0.08), (x, 0.97, 1.265), 0.03)
        # fence between the bench and the dog
        t = lambda p, r=0.0075, mirror=True: self.m.add('cabin', 'trim', *tube(p, r, 4, caps=False), mirror, 1)
        z = 1.335
        for y in (0.98, 1.15, 1.325): t([(0, y, z), (0.55 - 0.14 * (y - 0.98), y, z)], 0.011)
        for x in np.linspace(0.07, 0.49, 4): t([(x, 0.97, z), (x * 0.96, 1.33, z)])
        self.dog(np.array([0.05, 0.700, 1.66]))
        b('accent', (0.30, 0.20, 0.17), (-0.42, 0.775, 1.92), 0.03, rotm('y', 0.2))
        self.m.add('cabin', 'sirenB', *ellipsoid((0.13, 0.13, 0.13), (0.42, 0.745, 1.96), 12, 8), False, 1)

    def dog(self, c):
        """Sits in its basket and looks out of the back, a little to the side."""
        put = lambda cls, size, p, rot=None, nu=10, nv=7: self.m.add('cabin', cls, *ellipsoid(size, c + p, nu, nv, rot), False, 1)
        a = np.linspace(0, 2 * math.pi, 14, endpoint=False)
        self.m.add('cabin', 'accent', *tube(np.stack([c[0] + 0.30 * np.cos(a), np.full(14, c[1] + 0.035), c[2] + 0.02 + 0.23 * np.sin(a)], 1), 0.055, 6, True), False, 1)
        put('white', (0.54, 0.07, 0.42), [0, 0.0, 0.02])
        put('cargo', (0.25, 0.40, 0.27), [0, 0.20, 0.03], rotm('x', -0.22))
        put('white', (0.17, 0.30, 0.10), [0.005, 0.22, 0.145], rotm('x', -0.12))
        for s in (-1, 1):
            put('cargo', (0.12, 0.17, 0.22), [s * 0.125, 0.10, 0.03])
            self.m.add('cabin', 'cargo', *tube([c + [s * 0.07, 0.24, 0.11], c + [s * 0.07, 0.10, 0.165], c + [s * 0.07, 0.045, 0.175]], [0.038, 0.030, 0.034], 7), False, 1)
        self.m.add('cabin', 'sirenR', *tube(np.stack([c[0] + 0.082 * np.cos(a[::2]), np.full(7, c[1] + 0.375), c[2] + 0.035 + 0.082 * np.sin(a[::2])], 1), 0.014, 5, True), False, 1)
        H = rotm('y', 0.45) @ rotm('z', 0.10)       # the head tilts
        h = np.array([0.0, 0.475, 0.055])
        def head(cls, size, p, rot=None, nu=10, nv=7): put(cls, size, h + H @ np.array(p, float), H if rot is None else H @ rot, nu, nv)
        head('cargo', (0.205, 0.190, 0.200), [0, 0, 0], None, 12, 8)
        head('white', (0.105, 0.085, 0.150), [0, -0.030, 0.105])
        head('white', (0.040, 0.130, 0.060), [0, 0.035, 0.085], rotm('x', -0.35), 8, 6)
        head('gap', (0.048, 0.036, 0.034), [0, -0.002, 0.180], None, 8, 6)
        for s in (-1, 1):
            head('gap', (0.026, 0.030, 0.020), [s * 0.052, 0.026, 0.088], None, 8, 6)
            head('skin', (0.050, 0.165, 0.110), [s * 0.108, -0.020, -0.005], rotm('z', s * 0.22), 10, 7)
        head('sirenR', (0.045, 0.060, 0.016), [0.012, -0.088, 0.135], rotm('x', -0.15), 8, 6)

    # tuning -----------------------------------------------------------------------------------------------------
    def spoilers(self):
        super().spoilers()
        g = self.gh
        p = self.roof_edge(3.30)
        P = g.P(p)
        n = len(P)
        f = 0.2 + 0.8 * smooth(0, 0.30, np.linspace(0, 1, n))
        pr = np.array([[(-0.10, 0.012), (0.0, 0.017), (0.105 * q, 0.010), (0.112 * q, 0.0), (0.104 * q, -0.014), (0.0, -0.040), (-0.03, -0.06)] for q in f])
        self.m.add('spoiler0', 'paint', *top_up(sweep(P, (np.tile([0, 0, 1.0], (n, 1)), np.tile([0, 1.0, 0], (n, 1))), pr, sharp=(2, 4)), 3 * n), prio=0)
        self.box('spoiler0', 'tail', (0.30, 0.012, 0.010), P[-1] * [0, 1, 1] + [0, -0.004, 0.107], 0.003, mirror=False)

    SCOOP = (-1.50, -0.98, 0.50, 0.050)
    hood_bumps = {1: [], 2: []}

    def body_top(self):
        super().body_top()
        if Detail.lod > 1: return
        z0, z1, w, h = self.SCOOP
        self.scoop('hood0', self.deck_y, z0, z1, w, h, lean=0.05, taper=0.80)
        self.scoop('hood2', self.deck_y, z0 - 0.08, z1, w + 0.04, h + 0.030, 'carbon', lean=0.06, taper=0.78)

    def hood_cuts(self, k):
        slot = lambda x0, x1, z, h: Cut(rpoly([(x0, z, 0.012), (x1, z + 0.035, 0.012), (x1, z + 0.035 + h, 0.012), (x0, z + h, 0.012)], 2), cls='gap', depth=0.020, only='hood%d' % k, wallcls='trim', roll=0.004)
        if k == 1: return self.creases() + [slot(0.12, 0.37, z, 0.046) for z in (-1.56, -1.46, -1.36)]
        return self.creases() + [slot(0.33, 0.45, z, 0.034) for z in (-1.46, -1.39, -1.32)]


class Goliath(Fine, BoxArches, Blown, Street, Car):
    """Supercharged super truck: a grille like a gate, angry round lamps under heavy lids, power dome, square shoulders, sails from the
    cab to the bed, side steps and four pipes."""
    name = 'torq-goliath'
    L, W, H, WB, R = 5.60, 2.12, 1.90, 3.40, 0.465
    TYRE = 0.31
    ARCH = 0.052
    BOX_X, BOX_REACH, BOX_EDGE, BOX_P, BOX_LEAN = 1.052, 0.092, 0.050, 3.6, 0.13
    STOCK_RIM = 3
    LOW = False
    HANDLE = 'trim'
    ROUNDEL = (-0.34, 0.86, 0.23)
    ROOF_Z = 0.14
    HOOD_END = -1.05
    INTERIOR_ACCENT = 'seat2'
    WIPERS = None
    COLORS = dict(seat='#7a4a2c', seat2='#b9783f', interior='#33291f')
    TUB_Y, WELL_Y, WELL, TUB = 0.50, 0.40, 0.655, 0.86
    BED = (1.10, 2.655, 0.660)

    def spec(self):
        hw = Line([(-2.78, 0.905), (-1.9, 0.945, 0.5), (0.0, 0.950, 0.5), (1.9, 0.950, 0.5), (2.80, 0.930)], 0.5)
        yb = Line([(-2.78, 0.440), (-2.2, 0.400), (2.0, 0.420), (2.80, 0.500)], 0.3)
        self.yt = yt = Line([(-2.78, 1.130), (-2.52, 1.185, 0.12), (-1.0, 1.255, 0.4), (0.9, 1.275, 0.5), (2.80, 1.290)], 0.3)
        waist = lambda z: 0.040 * smooth(-1.15, -0.85, z) * (1 - smooth(0.85, 1.15, z))
        A = Rail(-2.78, 2.80, hw, Line([(-2.78, 0.880), (2.80, 0.930)]), 0.080, 0.030, (0.15, 0.19), (0.08, 0.10), 2.6, 2.8)
        self.rails = [
            A.variant(0.070, 0.055, 0.085, yb),
            A.variant(0.010, 0.006, 0.020, yb.shift(0.085)),
            A.variant(0.012, 0.000, lambda z: 0.004 + waist(z), Line([(-2.78, 0.655), (2.80, 0.715)])),
            A,
            A.variant(-0.018, 0.000, 0.000, lambda z: yt(z) - 0.125),
            A.variant(0.020, 0.004, 0.040, yt),
            A.variant(0.105, 0.045, 0.110, yt.shift(0.006)),
        ]
        self.radii = [0, 0.040, 0.060, 0.050, 0.026, (0.045, 0.030, 0.020), 0]
        self.ref = 3
        self.crown = Line([(-2.78, 0.025), (-1.1, 0.040), (0.9, 0.012), (2.80, 0.0)], 0.3)
        self.ramp = (0.45, 0.2)
        self.bumps = [lambda x, z: 0.072 * smooth(-0.030, 0.040, self.dome_w(z) - x) * smooth(-2.60, -2.30, z) * (1 - smooth(-1.1, -0.5, z)),
                      lambda x, z: -0.020 * smooth(0.03, 0.10, x - self.dome_w(z)) * smooth(-2.45, -2.2, z) * (1 - smooth(-1.3, -1.0, z)) * (1 - smooth(0.70, 0.80, x))]
        ghw = lambda z: hw(z) - 0.118
        ry = Line([(-0.5, 1.786), (0.05, 1.862), (0.85, 1.848)], 0.4)
        rw = Line([(-0.5, 0.690), (0.2, 0.722), (0.9, 0.712)], 0.3)
        base = Rail(-1.22, 1.020, ghw, 0, 0.16, 0.030, (0.17, 0.18), (0.11, 0.10))
        mid = Rail(-0.92, 0.945, lambda z: (ghw(z) + rw(z)) / 2 + 0.018, 1.530, 0.125, 0.030, (0.155, 0.16), (0.11, 0.10))
        top = Rail(-0.61, 0.840, rw, ry, 0.09, 0.030, (0.14, 0.14), (0.11, 0.10))
        self.gh_rails = [base, mid, top, top.variant(0.09, 0.06, 0.09, ry.shift(0.022))]
        self.gh_radii = [0, 0.35, 0.050, 0]
        self.roof_crown = 0.020
        self.HOOD = dict(front=0.030, side=0.034, rear=0.06)

    def dome_w(self, z): return 0.345 + 0.075 * (z + 2.5)

    seat_z, seat_x, seat_y, seat_back = 0.16, 0.42, 0.74, 0.54
    DASH = dict(z=-0.72, y=1.265)
    dash_w, cabin_end, REAR_BENCH = 1.56, 0.92, 0

    # flat sides need few points
    SKIN = (0.24, 0.16, 6, 3, 0.20)
    def feature_pts(self, cols): return [self.arch_pts()] if Detail.lod else [self.arch_pts(), crease_points(self.skin, cols, 4, [], 0.11)]

    # outside ----------------------------------------------------------------------------------------------------
    def side_cuts(self):
        return [
            self.door_cuts(-1.06, 0.42, 0.560, 0.07, 0.03, 0.0),
            Cut(self.side([(-1.4, 0.0), (1.4, 0.0), (1.4, 0.512), (-1.4, 0.505)]), cls='trim'),
            self.handle_cut(0.27, 1.095, 0.19, 0.038), self.fuel_flap(2.46, 1.050, 0.075),
        ]

    def skin_cuts(self):
        """Black facings in the square arches."""
        ro, n = self.ra + self.BOX_REACH - 0.034, (60, 26, 12)[Detail.lod]
        return super().skin_cuts() + [Cut(self.box_ring(z, ro, n), cls='trim', step=9) for z in self.za]

    GATE = [(0.500, 0.560), (0.625, 1.092)]       # half width of the grille at its foot and at its top

    def gate(self, d):
        """The grille shrunk by d."""
        (x0, y0), (x1, y1) = self.GATE
        return [(-0.3, y0 + d), (x0 - d, y0 + d, 0.035), (x1 - d * 1.2, y1 - d - 0.012, 0.030), (-0.3, y1 - d)]

    def front_cuts(self):
        inlay = lambda p, cls='grille', d=0.05, w='trim', r=0.006: Cut(self.front(p), cls=cls, depth=d, wallcls=w, roll=r)
        return [
            self.bumper_cut(True, [(-0.5, 0.546), (0.62, 0.546), (0.70, 0.565), (0.752, 0.742), (0.80, 0.765), (self.tz(-1.55), 0.775), (self.tz(-1.55), 0.0), (-0.5, 0.0)]),
            Cut(self.front(self.gate(0.0)), cls='chrome', depth=-0.014, wallcls='chrome', roll=0.008),
            inlay(self.gate(0.030), d=0.085, w='gap'),
            # lamp sockets, the brow leans on the grille
            inlay([(0.664, 0.790, 0.03), (0.868, 0.800, 0.035), (0.876, 1.052, 0.04), (0.708, 1.012, 0.025)], 'housing', 0.040, 'gap', 0.006),
            # lower lip: skid plate, light pods in the corners
            Cut(self.front([(-0.3, 0.30), (0.40, 0.30), (0.46, 0.528, 0.02), (-0.3, 0.528)]), cls='disc'),
            inlay([(0.560, 0.545, 0.03), (0.835, 0.565, 0.03), (0.850, 0.690, 0.03), (0.690, 0.680, 0.035)], d=0.050),
            Cut(self.ty([(0.50, 0.30), (self.tz(-2.0), 0.30), (self.tz(-2.0), 0.500), (0.572, 0.500)]), cls='trim'),
        ]

    def rear_cuts(self):
        put = lambda p, cls, d=0.0, w='taildark', r=0.003, **k: Cut(self.rear(p), cls=cls, depth=d, wallcls=w, roll=r, **k)
        c = [self.bumper_cut(False, [(self.tz(1.55), 0.775), (4.0, 0.765), (5.5, 0.765), (5.5, 0.0), (self.tz(1.55), 0.0)], cls='trim'),
             # tailgate with a pressed panel
             Cut(self.rear([(-0.3, 0.785), (0.722, 0.785, 0.03), (0.722, 1.5), (-0.3, 1.5)]), panel='shell', gap=0.0042),
             put([(0.750, 0.800, 0.02), (0.885, 0.800, 0.02), (0.885, 1.245, 0.03), (0.750, 1.245, 0.02)], 'housing', 0.004, 'gap', 0.004)]
        if not Detail.lod: c.append(put([(-0.3, 0.880), (0.655, 0.880, 0.03), (0.655, 1.128, 0.03), (-0.3, 1.128)], None, 0.014, 'paint', 0.008))
        for y0, y1, cl in ((0.816, 0.892, 'reverse'), (0.904, 0.980, 'amber'), (0.992, 1.106, 'tail'), (1.118, 1.230, 'tail')):
            c.append(put([(0.764, y0, 0.012), (0.872, y0, 0.012), (0.872, y1, 0.014), (0.764, y1, 0.012)], cl, -0.006, 'trim'))
        # openings for the pipes
        c.append(put([(0.365, 0.505, 0.02), (0.705, 0.505, 0.03), (0.690, 0.655, 0.04), (0.380, 0.655, 0.03)], 'gap', 0.050, 'gap', 0.006))
        return c

    def windows(self):
        ka, kb = 0.15, 1.72
        self.door_gh = self.gk([(-1.03, -0.2), (('t', 1.70), 1.80, 0.04), (0.400, 1.80, 0.02), (0.420, -0.2)])
        return [
            ('glass', self.gk([(('t', -1), 0.10), (('t', 1.41), 0.10, 0.05), (('t', 1.42), 1.71, 0.05), (('t', -1), 1.71)]), 0.018),
            ('glassdoorR', self.gk([(('t', 1.86), ka, 0.02), (('t', 1.82), kb, 0.05), (0.345, kb, 0.03), (0.362, ka, 0.03)]), 0.015),
            # behind the door: a slit that leans the other way
            ('glass', self.gk([(0.565, ka, 0.03), (0.485, 1.55, 0.03), (0.690, 1.55, 0.05), (0.765, ka, 0.05)]), 0.015),
            ('glass', self.gk([(('t', 4.02), 0.18, 0.04), (('t', 4.02), 1.62, 0.04), (('t', 6), 1.62), (('t', 6), 0.18)]), 0.018),
        ]

    def creases(self): return self.folds(self.dome_w, (-0.042, -0.014, 0.012, 0.030, 0.100), -2.54, -1.26)

    def top_cuts(self):
        a, b, w = self.BED
        c = self.creases() + [ledge(self), Cut(rpoly([(-0.2, a), (w, a, 0.03), (w, b, 0.03), (-0.2, b)]), cls='liner', depth=0.45, wallcls='liner', roll=0.012)]
        # breathers beside the dome
        for i in range(0 if Detail.lod else 3):
            z = -1.80 + i * 0.125
            c.append(Cut(rpoly([(0.485, z, 0.012), (0.660, z + 0.020, 0.012), (0.660, z + 0.088, 0.012), (0.485, z + 0.068, 0.012)], 3), cls='gap', depth=0.030, only='hood0', wallcls='trim', roll=0.005))
        return c

    def side_details(self):
        far = Detail.lod
        self.pull_handle(0.27, 1.095, w=0.19, h=0.038, cls='trim')
        self.crash_beams(0.60, 0.62, 0.62, 0.66)
        # sails from the roof to the bed
        n = 13 if not far else 6
        q = curve([(0.655, 1.815, 0.66), (0.700, 1.690, 1.02), (0.755, 1.470, 1.52), (0.795, 1.268, 2.06)], n)
        q[-1, 1] = self.deck_y(q[-1, 0], q[-1, 2]) - 0.02
        T = np.gradient(q, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True)
        X = np.array([0.985, -0.17, 0.0]) - T * (T @ np.array([0.985, -0.17, 0.0]))[:, None]
        X /= np.linalg.norm(X, axis=1, keepdims=True)
        U = np.cross(T, X); U *= np.sign(U[:, 1:2])
        w = np.interp(np.linspace(0, 1, n), [0, 0.5, 1], [0.105, 0.085, 0.12])
        ring = [(0.030, 0.42), (0.038, 0.30), (0.038, -0.50), (0.028, -0.60), (-0.028, -0.60), (-0.036, -0.50), (-0.036, 0.30), (-0.028, 0.42), (0.030, 0.42)]
        self.m.add('shell', 'paint', *fix_winding(*sweep(q, (X, U), np.array([[(a, b * w[i]) for a, b in ring[::-1]] for i in range(n)]), sharp=(1, 2, 3, 4, 5, 6, 7))), prio=0)
        # steps
        y, x0 = 0.375, 1.005
        z = np.array([-1.075, -1.03, -0.90, 0.90, 1.03, 1.075])
        self.m.add('shell', 'trim', *tube(np.stack([[x0 - 0.13, x0 - 0.04, x0, x0, x0 - 0.04, x0 - 0.13], [y + 0.07, y + 0.012, y, y, y + 0.012, y + 0.07], z], 1), 0.044, 9 if not far else 5), prio=1)
        if far: return
        for a in (-0.42, 0.42):
            self.box('shell', 'disc', (0.066, 0.012, 0.44), (x0, y + 0.042, a), 0.004)
        for a in (-0.74, 0.0, 0.74): self.box('shell', 'trim', (0.16, 0.030, 0.050), (x0 - 0.085, y + 0.030, a), 0.006, rotm('z', -0.35), 0)
        self.side_word('GOLIATH', 0.078, -0.64, 0.715, wide=1.25, space=1.25, part='doorR', cls='chrome', thick=0.004, sides=False)
        # five lamps on the edge of the roof
        for x in (0.0, 0.17, 0.52): self.box('shell', 'amber', (0.10, 0.026, 0.055), (x, self.roof_y(x, -0.36) + 0.012, -0.36), 0.010, mirror=x > 0)

    def angry_lamp(self, x, y, r):
        """Torq's round lamp with the lid of the Courier, but this one is not sleepy."""
        P, N = self.on_front(x, y)
        c, a = P + [0, 0, 0.016], np.array([0.05, 0.02, -1])
        self.ring('shell', 'chrome', c, a, [(-0.07, r * 1.12), (0.018, r * 1.12), (0.028, r * 1.05), (0.020, r * 0.97), (-0.006, r * 0.94)], 26)
        self.dome('shell', 'head', c + [0, 0, 0.004], a, r * 0.95, 0.032, 24, rings=4)
        n, m = (17, 6) if not Detail.lod else (7, 3)
        R = r * 1.05
        u = np.linspace(-1, 1, n)
        top = np.sqrt(np.maximum(R * R - (u * R) ** 2, 0))
        lid = np.maximum(np.minimum(R * (0.20 + 0.38 * u), top), -top)
        X = np.repeat(u[:, None] * R, m, 1)
        Y = lid[:, None] + (top - lid)[:, None] * np.linspace(0, 1, m)[None]
        Z = 0.018 + 0.052 * np.sqrt(np.maximum(1 - (X ** 2 + Y ** 2) / (R * R), 0))
        shell = np.stack([c[0] + X, c[1] + Y, c[2] - Z], 2)
        P, N, T = grid_mesh(shell)
        if N[:, 2].sum() > 0: N, T = -N, T[:, ::-1]
        self.m.add('shell', 'paint', *fix_winding(P, N, T), prio=0)
        back = shell[:, 0].copy(); back[:, 2] = c[2] - 0.012
        P, N, T = grid_mesh(np.stack([back, shell[:, 0]], 1))
        if N[:, 1].sum() > 0: N, T = -N, T[:, ::-1]
        self.m.add('shell', 'paint', *fix_winding(P, N, T), prio=0)
        self.anchors['headlights'] += [[c[0], c[1], c[2] - 0.06], [-c[0], c[1], c[2] - 0.06]]

    def honeycomb(self, y0, y1, r=0.056, sink=0.035):
        """Hexagon mesh between two heights of the grille."""
        if Detail.lod: return
        (xa, ya), (xb, yb) = self.GATE
        dx, dy = r * 1.5, r * math.sqrt(3)
        t = np.arange(6) * math.pi / 3
        Q, F = [], []
        for i in range(0, 12):
            for j in range(-1, 8):
                x, y = i * dx, y0 + dy * (j + 0.5 * (i % 2)) + dy * 0.30
                lim = np.interp(y, [ya, yb], [xa, xb]) - 0.026
                p = np.stack([x + r * np.cos(t), y + r * np.sin(t)], 1)
                q = np.stack([x + r * 0.80 * np.cos(t), y + r * 0.80 * np.sin(t)], 1)
                clip = lambda v: np.stack([np.clip(v[:, 0], 0, lim), np.clip(v[:, 1], y0, y1)], 1)
                p, q = clip(p), clip(q)
                if np.ptp(q[:, 0]) < 0.004 or np.ptp(q[:, 1]) < 0.004: continue
                o = len(Q) * 12
                Q.append(np.concatenate([p, q]))
                F += [f for k in range(6) for f in ((o + k, o + (k + 1) % 6, o + 6 + k), (o + (k + 1) % 6, o + 6 + (k + 1) % 6, o + 6 + k))]
        Q = np.concatenate(Q)
        xs = np.linspace(0, 0.64, 20); zs = np.array([self.on_front(max(v, 5e-4), 0.85)[0][2] for v in xs])
        P = np.stack([Q[:, 0], Q[:, 1], np.interp(Q[:, 0], xs, zs) + sink], 1)
        F = np.array(F); A = np.linalg.norm(np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]), axis=1)
        self.m.add('shell', 'trim', *fix_winding(P, np.tile([0, 0, -1.0], (len(P), 1)), F[A > 1e-7]), prio=1)

    def front_details(self):
        far = Detail.lod
        self.angry_lamp(0.772, 0.918, 0.080)
        self.light_line([(0.690, 0.812), (0.780, 0.814), (0.842, 0.822), (0.858, 0.850), (0.862, 0.900)], 0.0075, sink=0.010)
        # a beam across the gate carries the name
        self.honeycomb(0.592, 0.782); self.honeycomb(0.905, 1.060)
        xs = np.linspace(0, 0.575, 12 if not far else 5)
        P = np.array([self.on_front(max(x, 5e-4), 0.842)[0] for x in xs]); P[0, 0] = 0
        k = len(xs)
        self.m.add('shell', 'paint', *fix_winding(*sweep(P, (np.tile([0, 0, -1.0], (k, 1)), np.tile([0, 1.0, 0], (k, 1))), [(-0.07, -0.066), (-0.006, -0.062), (0.008, -0.050), (0.012, 0.0), (0.008, 0.050), (-0.006, 0.062), (-0.07, 0.066)], sharp=(1, 2, 4, 5))), prio=0)
        for x in (0.555, 0.655, 0.755):     # working lights in the corners of the bumper
            y = 0.612 + (x - 0.555) * 0.12
            if x > 0.6: self.cube_lamp(x + 0.012, y, 0.078, 0.066, sink=0.020, yaw=0.12, part='bumperF', cls='drl', bezel='trim')
        self.wiper((-0.92, 0.05), (0.30, 0.20)); self.wiper((0.36, 0.05), (1.20, 0.28))
        if far: return
        def place(p):
            z = np.interp(abs(p[0]), xs, P[:, 2])
            return np.array([-p[0], 0.842 + p[1], z - 0.012]), np.array([0, 0, -1.0])
        self.letters('TORQ', 0.128, place, 'chrome', thick=0.012, wide=1.45, space=1.42, bold=0.020)
        Q = self.on_front(5e-4, 1.112)[0]
        self.emblem(HEX, 0, 1.112, 0.030, front=True, cls='chrome', out=0.012)
        for x in (0.300,):       # shackles
            P0 = self.on_front(x, 0.470)[0]
            a = np.linspace(0, 2 * math.pi, 14, endpoint=False)
            self.m.add('bumperF', 'accent', *tube(np.stack([P0[0] + 0.038 * np.cos(a), P0[1] - 0.012 + 0.046 * np.sin(a), np.full(14, P0[2] - 0.028)], 1), 0.012, 6, True), prio=1)
            self.box('bumperF', 'trim', (0.070, 0.050, 0.050), P0 + [0, 0.030, -0.012], 0.010)

    def rear_details(self):
        P = self.on_rear(0.818, 1.11)[0]
        self.anchors['taillights'] += [[P[0], P[1], P[2]], [-P[0], P[1], P[2]]]
        self.box('bumperR', 'disc', (0.62, 0.014, 0.090), P * [0, 0, 1] + [0, 0.772, -0.020], 0.005, mirror=False)
        a, b, w = self.BED
        y = self.deck_y(0.3, 1.6) - 0.448
        self.box('shell', 'mirror', (1.27, 0.36, 0.34), (0, y + 0.20, a + 0.20), 0.020, mirror=False)
        self.box('shell', 'disc', (1.29, 0.028, 0.36), (0, y + 0.385, a + 0.20), 0.008, mirror=False)
        if Detail.lod: return
        self.front_word('GOLIATH', 0.165, 1.004, False, wide=1.12, space=1.12, cls='chrome', thick=0.008, bold=0.018)
        self.patch(False, 0, 1.205, 0.26, 0.050, 'trim', out=0.004)
        self.patch(False, 0, 1.205, 0.20, 0.022, 'gap', out=0.008)
        self.ring('bumperR', 'trim', self.on_rear(5e-4, 0.500)[0] * [0, 1, 1] + [0, 0, 0.0], (0, 0, 1), [(-0.05, 0.030), (0.055, 0.030), (0.058, 1e-3)], 12, False)
        self.dome('bumperR', 'chrome', self.on_rear(5e-4, 0.500)[0] * [0, 1, 1] + [0, 0.012, 0.055], (0, 1, 0), 0.028, 0.042, 12, False)
        # in the bed: ribs, a chest behind the cab, two bottles
        for x in np.linspace(0.09, 0.57, 4): self.box('shell', 'trim', (0.060, 0.014, b - a - 0.06), (x, y, (a + b) / 2), 0.004, seg=0)
        for x in (0.32,): self.box('shell', 'trim', (0.10, 0.060, 0.02), (x, y + 0.35, a + 0.382), 0.006, seg=0)
        for x in (0.115,):
            c = np.array([x, y + 0.125, 0.0])
            self.m.add('shell', 'sirenB', *tube([c + [0, 0, q] for q in (1.72, 1.735, 1.77, 2.26, 2.31, 2.35)], [0.02, 0.070, 0.092, 0.092, 0.072, 0.030], 14), prio=1)
            self.m.add('shell', 'chrome', *tube([c + [0, 0, 2.35], c + [0, 0, 2.41]], 0.022, 8), prio=1)
            for q in (1.86, 2.18): self.ring('shell', 'chrome', c + [0, 0, q], (0, 0, 1), [(-0.018, 0.0925), (-0.016, 0.097), (0.016, 0.097), (0.018, 0.0925)], 14)

    MIRROR = dict(z=-0.84, y=1.420, size=(0.215, 0.215, 0.115), out=0.115, cls='trim')
    EXH = [dict(x=0.455, y=0.580, r=0.062, cls='exhaust', z=2.815), dict(x=0.612, y=0.580, r=0.062, cls='exhaust', z=2.805)]
    PLATE_AT = dict(y=0.665, panel='bumperR')
    KIT = dict(lip=0.050, skirt=None, diff=(0.36, 0.24), lipcls='trim', over=0.055, reach=0.12, canard=False)

    def engine_bay(self):
        """The shared bay is made for low cars: lift its floor above the underbody."""
        n = len(self.m.parts['cabin'])
        super().engine_bay()
        for _, P, *_ in self.m.parts['cabin'][n:]: P[:, 1] = np.maximum(P[:, 1], 0.52)

    # tuning -----------------------------------------------------------------------------------------------------
    def body_top(self):
        super().body_top()
        if Detail.lod > 1: return
        self.scoop('hood0', self.deck_y, -2.18, -1.62, 0.46, 0.055, lean=0.05, taper=0.86, mouth=0.12)
        self.scoop('hood1', self.deck_y, -2.16, -1.40, 0.56, 0.115, 'paint2', lean=0.08, taper=0.80, mouth=0.14)
        self.blower('hood2', self.deck_y(0, -1.82) - 0.01, -1.82, 1.18)

    hood_bumps = {1: [], 2: []}

    def hood_cuts(self, k):
        if k == 2: return self.creases() + [Cut(rpoly([(-0.2, -2.02), (0.250, -2.02, 0.02), (0.250, -1.63, 0.02), (-0.2, -1.63)]), cls='gap', depth=0.03, only='hood2', wallcls='chrome', roll=0.008)]
        return self.creases() + [Cut(rpoly([(0.490, z, 0.012), (0.660, z + 0.02, 0.012), (0.660, z + 0.062, 0.012), (0.490, z + 0.042, 0.012)], 2), cls='gap', depth=0.025, only='hood1', wallcls='trim', roll=0.004) for z in (-1.94, -1.82, -1.70, -1.58)]

    def spoilers(self):
        self.tail_spoilers(((1, 0.040, 0.030), (2, 0.115, 0.080)))
        zb = 2.70
        foot = lambda x, z: np.array([x, self.deck_y(x, min(z, zb)), min(z, zb)])
        self.wing('spoiler3', 2.62, 1.530, 0.86, 0.29, 0.10, [(0.795, -0.03, 0.24, 0.18)], (0.14, 0.0), 'paint', foot=foot, post_cls='paint')
        self.wing('spoiler4', 2.60, 1.900, 0.98, 0.36, 0.14, [(0.795, -0.02, 0.24, 0.14)], (0.28, 0.03), 'carbon', foot=foot, post_cls='trim', second=True)


class Mistral(Fine, Roadster, Street, Car):
    """Speedster: painted wings draped over a bare carbon tub, a spine from the chin to the cockpit, slashes for lamps, a screen you
    could step over and two long humps behind the heads."""
    name = 'valkyr-mistral'
    ENGINE = False
    L, W, H, WB, R = 4.20, 1.88, 1.10, 2.45, 0.342
    REAR_WHEEL = 1.04
    TYRE = 0.25
    ARCH = 0.036
    FLARE = (0.014, 0.10)
    RING = 0.028
    STOCK_RIM = 3
    LOW = True
    HANDLE = 'carbon'
    ROUNDEL = (-0.20, 0.520, 0.130)
    ROOF_Z = 1.55
    HOOD_END = -0.80
    INTERIOR_ACCENT = 'seat2'
    COLORS = dict(seat='#cfc3ae', seat2='#e8dfcd', accent='#e8622a', interior='#24262d')
    WIPERS = None
    SKIN = (0.15, 0.11, 11, 4, 0.10)
    COCKPIT, SILL, CORNER = 0.500, 0.058, 0.13
    SCREEN = (2.02, 1.78, 1.80)

    def spec(self):
        hw = Line([(-2.08, 0.790), (-1.225, 0.915, 0.42), (-0.30, 0.842, 0.45), (0.45, 0.872, 0.4), (1.225, 0.926, 0.45), (2.10, 0.850)], 0.45)
        yb = Line([(-2.08, 0.130), (-1.5, 0.112), (1.4, 0.118), (2.10, 0.235)], 0.3)
        self.yt = yt = Line([(-2.08, 0.425), (-1.80, 0.640, 0.24), (-1.23, 0.782, 0.30), (-0.42, 0.646, 0.40), (0.38, 0.690, 0.4), (1.24, 0.842, 0.38), (2.10, 0.790)], 0.35)
        waist = lambda z: 0.068 * smooth(-0.95, -0.40, z) * (1 - smooth(0.30, 0.90, z))
        jaw = lambda z: 0.034 * (1 - smooth(-1.80, -1.25, z))      # the bumper flares out towards the road
        A = Rail(-2.08, 2.10, hw, Line([(-2.08, 0.325), (-1.2, 0.440, 0.5), (0.2, 0.470, 0.5), (1.2, 0.580, 0.5), (2.10, 0.625)]), 0.34, 0.11, (0.25, 0.40), (0.20, 0.24), 1.8, 2.4)
        self.rails = [
            A.variant(0.070, 0.240, 0.110, yb),
            A.variant(0.000, 0.110, lambda z: 0.030 - jaw(z), yb.shift(0.040)),
            A.variant(-0.016, 0.030, lambda z: 0.012 + waist(z) - jaw(z), Line([(-2.08, 0.235), (-1.2, 0.285), (0.4, 0.290), (2.10, 0.425)])),
            A,
            A.variant(0.090, 0.000, 0.026, lambda z: yt(z) - 0.082 + 0.035 * smooth(-1.5, -2.05, z)),
            A.variant(0.165, 0.028, 0.098, yt),
            A.variant(0.300, 0.105, 0.205, lambda z: yt(z) + 0.004 - 0.030 * smooth(-1.9, -1.4, z) * (1 - smooth(-0.8, -0.1, z))),
        ]
        self.radii = [0, 0.022, 0.050, (0.040, 0.016, 0.030), (0.050, 0.055, 0.035), (0.080, 0.065, 0.036), 0]
        self.ref = 3
        self.crown = Line([(-2.08, 0.020), (-1.60, -0.045, 0.25), (-1.15, -0.075, 0.25), (-0.60, 0.030, 0.3), (0.4, 0.030), (1.2, -0.060, 0.4), (2.10, 0.004)], 0.3)
        self.ramp = (0.45, 0.28)
        # the spine stands a little proud of the nose
        self.bumps = [lambda x, z: 0.015 * smooth(-0.012, 0.014, self.spine(z) - x) * smooth(-2.0, -1.8, z) * (1 - smooth(-0.70, -0.45, z))]
        ghw = lambda z: hw(z) - 0.150
        base = Rail(-1.000, 1.00, ghw, 0, 0.30, 0.10, (0.20, 0.30), (0.17, 0.20), 2.0, 2.0)
        mid = Rail(-0.660, 0.86, lambda z: ghw(z) - 0.045, Line([(-0.7, 0.835), (0.6, 0.850)]), 0.255, 0.07, (0.185, 0.28), (0.155, 0.175), 2.0, 2.0)
        top = Rail(-0.430, 0.74, lambda z: ghw(z) - 0.100, Line([(-0.45, 0.945), (0.1, 0.925), (0.6, 0.900)], 0.3), 0.215, 0.05, (0.17, 0.26), (0.14, 0.15), 2.0, 2.0)
        self.gh_rails = [base, mid, top, top.variant(0.07, 0.06, 0.07, Line([(-0.45, 0.960), (0.6, 0.915)]))]
        self.gh_radii = [0, 0.4, 0.04, 0]
        self.HOOD = dict(front=0.05, side=0.05, rear=0.055)

    def spine(self, z): return np.interp(z, [-2.08, -1.8, -0.7], [0.060, 0.068, 0.190])

    seat_z, seat_x, seat_y, seat_back = 0.12, 0.335, 0.205, 0.42
    DASH = dict(z=-0.50, y=0.655)
    dash_w, cabin_end = 1.10, 0.50
    def windows(self): return []
    def hood_poly(self): return super().hood_poly(x_max=lambda z: 0.40 + 0.16 * smooth(-1.25, -0.80, z))

    # outside ----------------------------------------------------------------------------------------------------
    def drape(self, z): return np.interp(z, [-1.05, -0.80, -0.45, -0.05, 0.35, 0.70, 1.05], [0.500, 0.440, 0.345, 0.290, 0.305, 0.390, 0.500])

    def side_cuts(self):
        z = np.linspace(-1.05, 1.05, 17)
        t0, t1 = self.tz(-1.05), self.tz(1.05)
        return [
            # the edge of the painted shell swings over the tub
            Cut(self.ty([(self.tz(q), float(self.drape(q))) for q in z] + [(t1, 0.0), (t0, 0.0)]), cls='carbon', depth=0.012, wallcls='paint', roll=0.008),
            self.door_cuts(-0.70, 0.36, 0.215, 0.07, 0.10, 0.10),
            Cut(self.side([(0.470, 0.225, 0.03), (0.800, 0.220, 0.04), (0.815, 0.430, 0.05), (0.735, 0.560, 0.04), (0.590, 0.500, 0.05)], 4), cls='grille', depth=0.105, wallcls='carbon', roll=0.010),
            Cut(self.side([(-0.880, 0.205, 0.02), (-0.800, 0.205, 0.02), (-0.750, 0.345, 0.03), (-0.880, 0.400, 0.02)]), cls='gap', depth=0.060, wallcls='carbon', roll=0.006),
        ]

    SLASH = [(0.610, 0.352, 0.012), (0.668, 0.348, 0.016), (0.790, 0.560, 0.05), (0.800, 0.690, 0.018), (0.752, 0.690, 0.014), (0.722, 0.570, 0.05)]

    def front_cuts(self):
        inlay = lambda p, cls='grille', d=0.05, w='carbon', r=0.008: Cut(self.front(p, 4), cls=cls, depth=d, wallcls=w, roll=r)
        return [
            self.bumper_cut(True, [(-0.5, 0.325), (0.7, 0.330), (1.25, 0.342), (1.5, 0.375), (self.tz(-1.03), 0.430), (self.tz(-1.03), 0.0), (-0.5, 0.0)]),
            Cut(np.array([(-0.3, -0.1), (0.072, -0.1), (0.060, self.skin.height * 0.5), (0.068, self.skin.height + 0.05), (-0.3, self.skin.height + 0.05)]), cls='carbon'),
            # two mouths, the keel between them
            inlay([(0.110, 0.168, 0.02), (0.560, 0.162, 0.03), (0.745, 0.215, 0.04), (0.740, 0.290, 0.03), (0.480, 0.292, 0.08), (0.135, 0.272, 0.03)], d=0.100),
            inlay(self.SLASH, 'housing', 0.028, 'gap', 0.005),
        ]

    def rear_cuts(self):
        return [
            self.bumper_cut(False, [(self.tz(1.04), 0.430), (3.5, 0.425), (5.5, 0.425), (5.5, 0.0), (self.tz(1.04), 0.0)]),
            # open tail under a gull wing of light
            Cut(self.rear([(-0.3, 0.462), (0.640, 0.462, 0.06), (0.790, 0.545, 0.05), (0.790, 0.690, 0.05), (0.680, 0.700, 0.05), (0.260, 0.628, 0.10), (-0.3, 0.648)], 4), cls='grille', depth=0.075, wallcls='carbon', roll=0.008),
            Cut(self.rear([(-0.3, 0.05), (0.760, 0.05), (0.690, 0.325, 0.06), (-0.3, 0.345)]), cls='carbon'),
        ]

    def opening(self):
        """The corner beside the dash runs over into the door top without a kink."""
        E = super().opening()
        m = np.nonzero((E[:, 1] > -0.75) & (E[:, 1] < 0.30) & (np.arange(len(E)) < np.argmax(E[:, 1])))[0]
        for _ in range(12): E[m[1:-1]] = (E[m[1:-1] - 1] + 2 * E[m[1:-1]] + E[m[1:-1] + 1]) / 4
        return E

    def surround(self, d):
        """Outline of the cockpit moved outwards by d."""
        E = self.opening()
        T = np.gradient(E, axis=0); T /= np.maximum(np.linalg.norm(T, axis=1, keepdims=True), 1e-9)
        P = E + np.stack([T[:, 1], -T[:, 0]], 1) * d
        P[0, 0] = P[-1, 0] = -0.2
        return P

    def spine_cut(self, k): return Cut(np.array([(-0.2, -2.3), *[(float(self.spine(z)), z) for z in np.linspace(-2.2, -0.62, 9)], (-0.2, -0.62)]), cls='carbon', step=0.12, only='hood%d' % k)

    def top_cuts(self):
        deck = Cut(rpoly([(-0.2, 0.40), (0.300, 0.40), (0.230, 1.05, 0.2), (0.420, 1.62, 0.05), (0.360, 1.800, 0.05), (-0.2, 1.815)], 3), cls='carbon')
        c = [Cut(np.array([(-0.2, -2.3), *[(float(self.spine(z)), z) for z in np.linspace(-2.2, -0.62, 9)], (-0.2, -0.62)]), cls='carbon', step=0.12), deck, Cut(self.surround(0.024), cls='carbon')]
        if Detail.lod: return c
        for i in range(5):      # breathers between the humps
            z, w = 0.93 + i * 0.145, 0.098 + 0.010 * i
            c.append(Cut(rpoly([(-0.2, z), (w, z + 0.018, 0.012), (w, z + 0.070, 0.012), (-0.2, z + 0.052)], 2), cls='gap', depth=0.030, wallcls='trim', roll=0.005))
        for i in range(3):      # louvres on the crest of the front wings
            z = -1.38 + i * 0.10
            c.append(Cut(rpoly([(0.560, z, 0.012), (0.690, z + 0.018, 0.012), (0.690, z + 0.058, 0.012), (0.560, z + 0.040, 0.012)], 2), cls='gap', depth=0.030, wallcls='carbon', roll=0.004))
        return c

    def hump(self, x, z0, z1, w, h):
        """Streamlined headrest: open mouth in a carbon rim, long tail that sinks into the deck."""
        far = Detail.lod
        nu, nv = (17, 13) if not far else (7, 5)
        a = np.linspace(0, math.pi, nu)
        X, Hh = -np.cos(a), np.sin(a) ** 0.82
        def ring(q, inset=0.0, dz=0.0):
            z = z0 + (z1 - z0) * q
            f = float((1 - smooth(0.0, 1.0, q)) * (1 + 0.10 * math.sin(math.pi * min(q * 3, 1))))
            xs = x * (1 - 0.10 * q) + X * (w - inset) * (1 - 0.48 * q ** 1.3)
            g = self.top.height(xs, np.full(nu, z))
            y0 = self.deck_y(x, z)
            y = np.where(Hh * f < 1e-3, g - 0.035, np.maximum(g - 0.035, g + (y0 + (h - inset) * f - g) * Hh))
            return np.stack([xs, y, z + dz - 0.18 * (y - g) * (1 - q)], 1)
        def put(G, cls, up, mir=True):
            P, N, T = grid_mesh(np.stack(G, 1))
            if (N * up).sum() < 0: N, T = -N, T[:, ::-1]
            self.m.add('shell', cls, *fix_winding(P, N, T), mir, 0)
        put([ring(q) for q in np.linspace(0, 1, nv) ** 1.1], 'paint', np.array([0, 1.0, 0]))
        r0, r1, r2 = ring(0, 0.0, -0.020), ring(0, 0.022, -0.020), ring(0, 0.026, 0.055)
        put([ring(0), r0], 'carbon', np.array([0, 1.0, 0])); put([r0, r1], 'carbon', np.array([0, 0, -1.0]))
        put([r1, r2], 'gap', np.array([0, -1.0, 0]))
        # seal around its foot
        if not far:
            E = []
            for q in np.linspace(0, 1, nv)[:-1] ** 1.1:
                R = ring(q); G = self.top.height(R[:, 0], R[:, 2])
                i = int(np.argmax(R[nu // 2:, 1] < G[nu // 2:])) + nu // 2
                j = nu - 1 - int(np.argmax(R[nu // 2::-1, 1] < G[nu // 2::-1])) - nu // 2 - (nu % 2 == 0)
                for k, a, b in ((1, i - 1, i), (0, nu // 2 - int(np.argmax(R[nu // 2::-1, 1] < G[nu // 2::-1])) + 1, nu // 2 - int(np.argmax(R[nu // 2::-1, 1] < G[nu // 2::-1])))):
                    da, db = R[a, 1] - G[a], R[b, 1] - G[b]
                    E.append((k, R[a] + (R[b] - R[a]) * da / max(da - db, 1e-6)))
            for k in (0, 1): self.m.add('shell', 'trim', *tube(np.array([p + [0, 0.004, 0] for s, p in E if s == k]), np.interp(np.arange(nv - 1), [0, nv - 4, nv - 2], [0.013, 0.012, 0.002]), 6, caps=False), True, 1)
        # bulkhead with the headrest on it
        low = r2.copy(); low[:, 1] = np.minimum(r2[:, 1], self.top.height(r2[:, 0], r2[:, 2]) - 0.02)
        put([r2, low], 'carbon', np.array([0, 0, -1.0]))
        self.box('shell', 'seat2', (0.215, 0.120, 0.060), r2[nu // 2] * [1, 0, 1] + [0, self.deck_y(x, z0) + h * 0.52, -0.030], 0.028, rotm('x', 0.20))

    def side_details(self):
        far = Detail.lod
        self.hump(self.seat_x, 0.545, 1.780, 0.232, 0.300)
        self.crash_beams(0.24, 0.36, 0.42, 0.55, 0.30, 0.20)
        self.handle(0.215, 0.545, w=0.13, h=0.022)
        P, O = self.bottom_path(self.tz(-0.86), self.tz(0.84), 9 if not far else 4)
        self.blade('shell', P + [0, 0.008, 0], O, [(-0.02, -0.010), (0.062, -0.010), (0.068, -0.002), (0.060, 0.006), (0.0, 0.014)], 'carbon', sharp=(1, 3), prio=1)
        if far: return
        self.side_word('MISTRAL', 0.044, -0.20, 0.245, wide=1.4, space=1.5, part='doorR', thick=0.003, sides=False)
        for y in (0.30, 0.375, 0.45):
            Q, N = self.on_side(0.66, y)
            self.box('shell', 'carbon', (0.012, 0.010, 0.22), Q + [-0.050, 0, 0], 0.003, rotm('x', -0.25), 0)

    def front_details(self):
        for i, (x, y, r) in enumerate(((0.768, 0.632, 0.0235), (0.744, 0.552, 0.0265), (0.690, 0.462, 0.0265))):
            P, N = self.on_front(x, y)
            self.lens(P - N * 0.010, N * 0.4 + np.array([0.05, 0.1, -0.7]), r, seg=0.75)
            if i == 1: self.anchors['headlights'] += [[P[0], P[1], P[2] - 0.05], [-P[0], P[1], P[2] - 0.05]]
        # the blade of light runs along the outer edge of the slash
        self.light_line([(0.622, 0.360), (0.664, 0.362), (0.722, 0.452), (0.776, 0.552), (0.788, 0.610), (0.790, 0.680)], 0.0060, sink=0.010)
        for y in (0.205, 0.245): self.slats((y,), 0.13, 0.700, 'bumperF', cls='carbon', depth=0.05, h=0.0045, out=0.030, n=6)
        # splitter that grows out of the keel
        t1 = float(self.skin.T(self.sz(self.skin, self.za[0] - self.ra * 0.96, 0.0, 0.2, 3.9)))
        P, O = self.bottom_path(0, t1, 18 if not Detail.lod else 7)
        self.blade('bumperF', P, O, [(-0.10, -0.012), (0.034, -0.012), (0.040, -0.006), (0.034, 0.002), (0.0, 0.012)], 'carbon', sharp=(1, 3))
        P, N = self.on_front(5e-4, 0.385)
        self.emblem(WINGS, 0, 0, 0.040, PN=(P * [0, 1, 1], N), out=0.002)

    def rear_details(self):
        # one stroke per side: wing, tip and the slash down
        far = Detail.lod
        q = curve([(0.0, 0.600), (0.16, 0.588), (0.40, 0.632), (0.62, 0.690), (0.745, 0.682), (0.770, 0.600), (0.735, 0.515)], 17 if not far else 8)
        P = np.array([self.on_rear(max(x, 5e-4), y)[0] for x, y in q]) + [0, 0, -0.016]; P[0, 0] = 0
        r = np.interp(np.linspace(0, 1, len(q)), [0, 0.1, 0.55, 0.9, 1], [0.0090, 0.0090, 0.0185, 0.0150, 0.006])
        self.m.add('shell', 'tail', *tube(P, r, 7 if not far else 4), prio=1)
        k = self.on_rear(0.70, 0.64)[0]
        self.anchors['taillights'] += [[k[0], k[1], k[2]], [-k[0], k[1], k[2]]]
        self.slats((0.500, 0.540), 0.20, 0.66, cls='trim', depth=0.025, h=0.0045, out=0.050, front=False)
        self.box('shell', 'reverse', (0.12, 0.014, 0.012), self.on_rear(0.46, 0.478)[0] + [0, 0, -0.035], 0.004, seg=0)
        self.emblem(WINGS, 0, 0.735, 0.034, front=False)
        for x in (0.0, 0.20, 0.40, 0.58) if not far else ():
            z = self.rails[0].zr
            self.m.add('bumperR', 'carbon', *extrude(np.array([(z - 0.16, 0.165), (z + 0.12, 0.205), (z + 0.215, 0.270), (z + 0.19, 0.320), (z - 0.10, 0.27)]), 0.012, 0.003, lambda p, x=x: np.stack([x + p[:, 2], p[:, 1], p[:, 0] - 0.22 * x * x], 1)), mirror=x > 0, prio=1)

    MIRROR = dict(z=-0.44, y=0.790, size=(0.150, 0.070, 0.100), out=0.170, cls='carbon')
    EXH = []

    def exhausts(self):
        """Two upright pipes side by side in the middle of the open tail."""
        z = self.on_rear(0.07, 0.53)[0][2] + 0.012
        self.EXH = [dict(x=0.062, y=0.528, r=0.050, cls='exhaust', z=z, scale=(0.92, 1.15))]
        super().exhausts()

    PLATE_AT = dict(y=0.385, panel='bumperR')
    KIT = dict(lip=0.055, skirt=0.040, diff=(0.50, 0.34), lipcls='carbon', over=0.042, reach=0.10, canard=True, skirtpaint=False)

    # inside -----------------------------------------------------------------------------------------------------
    def cabin(self):
        super().cabin()
        b = lambda cls, size, c, r=0.012, rot=None, seg=1: self.box('cabin', cls, size, c, r, rot, seg, False)
        d, sx = self.DASH, self.seat_x
        # the tub: a high tunnel that splits the cockpit in two
        zc = np.array([-0.62, -0.30, 0.05, 0.30, 0.52])
        tun = np.concatenate([np.stack([zc, [0.575, 0.445, 0.415, 0.475, 0.660]], 1), [(0.52, 0.20), (-0.62, 0.20)]])
        self.m.add('cabin', 'carbon', *extrude(rpoly([(p[0], p[1], 0.12 if 0 < i < 4 else 0) for i, p in enumerate(tun)], 3 if not Detail.lod else 1), 0.150, 0.014, lambda p: np.stack([p[:, 2], p[:, 1], p[:, 0]], 1)), False, 1)
        if Detail.lod: return
        # instruments: a screen in front of the driver, three round dials, switches
        b('trim', (0.250, 0.105, 0.020), (-sx, d['y'] + 0.045, d['z'] + 0.075), 0.010, rotm('x', -0.30))
        b('mirror', (0.225, 0.082, 0.006), (-sx, d['y'] + 0.047, d['z'] + 0.087), 0.003, rotm('x', -0.30), 0)
        for i in range(3):
            c = ((i - 1) * 0.088, d['y'] - 0.020, d['z'] + 0.176)
            self.ring('cabin', 'chrome', c, (0, 0.25, 1), [(-0.02, 0.038), (0.008, 0.037), (0.006, 0.031)], 12, False)
            self.dome('cabin', 'white', c, (0, 0.25, 1), 0.032, 0.003, 12, False, rings=1)
        for i in range(4): b('chrome', (0.010, 0.026, 0.012), ((i - 1.5) * 0.028, 0.505, -0.375), 0.003, rotm('x', 0.5), 0)
        b('accent', (0.034, 0.012, 0.034), (0.0, 0.452, -0.215), 0.004, None, 0)
        # grab handle for the brave one
        self.m.add('cabin', 'accent', *tube([(sx - 0.13, d['y'] - 0.01, d['z'] + 0.16), (sx - 0.11, d['y'] + 0.005, d['z'] + 0.205), (sx + 0.11, d['y'] + 0.005, d['z'] + 0.205), (sx + 0.13, d['y'] - 0.01, d['z'] + 0.16)], 0.011, 6), False, 1)
        # belts, seat shells, floor plates
        sy, sz, hs = self.seat_y, self.seat_z, self.seat_back
        for s in (-1, 1):
            b('carbon', (0.500, hs * 0.98, 0.05), (s * sx, sy + hs * 0.52, sz + 0.105 + hs * 0.5 * math.sin(0.3)), 0.045, rotm('x', 0.30))
            b('disc', (0.34, 0.010, 0.30), (s * sx, 0.236, -0.33), 0.004, None, 0)
            for q in (-0.085, 0.085):
                front = -0.150 if s < 0 else -0.050
                b('accent', (0.045, hs * 0.72, 0.010), (s * sx + q, sy + hs * 0.60, sz + front + hs * 0.5 * math.sin(0.3)), 0.003, rotm('x', 0.30) @ rotm('z', -q * 1.3), 0)
        b('accent', (0.30, 0.045, 0.014), (sx, sy + 0.095, sz - 0.075), 0.004, rotm('x', -0.4), 0)
        self.m.add('cabin', 'sirenR', *tube([(sx + 0.03, 0.285, -0.42), (sx + 0.03, 0.285, -0.40), (sx + 0.27, 0.285, -0.40), (sx + 0.29, 0.285, -0.40)][1:], [0.040, 0.040, 0.018], 10), False, 1)

    # tuning -----------------------------------------------------------------------------------------------------
    hood_bumps = {1: [], 2: []}

    def hood_cuts(self, k):
        if k == 1: return [self.spine_cut(1), Cut(rpoly([(0.165, -1.62, 0.03), (0.330, -1.50, 0.03), (0.360, -1.30, 0.04), (0.205, -1.40, 0.03)]), cls='grille', depth=0.045, only='hood1', wallcls='carbon', roll=0.010)]
        return [Cut(rpoly([(0.150, z, 0.012), (0.350, z + 0.07, 0.012), (0.350, z + 0.110, 0.012), (0.150, z + 0.040, 0.012)], 2), cls='gap', depth=0.025, only='hood2', wallcls='trim', roll=0.004) for z in (-1.58, -1.48, -1.38, -1.28)]

    def spoilers(self):
        self.tail_spoilers(((1, 0.045, 0.026), (2, 0.105, 0.078)))
        foot = lambda x, z: np.array([x, self.deck_y(x, min(z, 1.94)), min(z, 1.94)])
        self.wing('spoiler3', 1.94, 1.020, 0.80, 0.24, 0.09, [(0.56, -0.05, 0.19, 0.14)], (0.13, 0.0), 'paint', foot=foot, post_cls='carbon', drop=0.03)
        self.wing('spoiler4', 1.96, 1.200, 0.88, 0.30, 0.13, [(0.50, -0.08, 0.19, 0.11)], (0.23, 0.03), 'carbon', foot=foot, post_cls='carbon', second=True)


class Monarch(Fine, Street, Car):
    """Executive express: a grille cut like the crown of its maker that stands proud of the nose, bonnet as long as the cabin, a waistline that sinks towards the
    tail, doors that open like a wardrobe, bright metal only where it counts."""
    name = 'sterling-monarch'
    L, W, H, WB, R = 5.05, 1.92, 1.42, 3.00, 0.366
    TYRE = 0.245
    ARCH = 0.036
    FLARE = (0.018, 0.10)
    RING = 0.026
    STOCK_RIM = 3
    LOW = True
    DOORS = 4
    ROUNDEL = (-0.22, 0.60, 0.20)
    ROOF_Z = 0.52
    HOOD_END = -0.75
    COLORS = dict(seat='#c9b893', seat2='#e2d5b8', interior='#463a30', accent='#7a4a28')
    BOOT = None

    def spec(self):
        hw = Line([(-2.49, 0.830), (-1.50, 0.890, 0.5), (0.0, 0.900, 0.6), (1.50, 0.896, 0.5), (2.54, 0.838)], 0.5)
        yb = Line([(-2.49, 0.205), (-1.9, 0.175), (1.8, 0.180), (2.54, 0.255)], 0.3)
        self.yt = yt = Line([(-2.49, 0.872), (-2.30, 0.908, 0.10), (-1.10, 0.972, 0.5), (0.50, 0.982, 0.6), (1.60, 0.950, 0.6), (2.54, 0.885)], 0.3)
        waist = lambda z: 0.024 * smooth(-1.10, -0.70, z) * (1 - smooth(0.70, 1.10, z))
        A = Rail(-2.49, 2.54, hw, Line([(-2.49, 0.600), (-1.0, 0.640, 0.6), (2.54, 0.600)]), 0.075, 0.060, (0.17, 0.22), (0.16, 0.22), 2.5, 2.6)
        self.rails = [
            A.variant(0.055, 0.080, 0.072, yb),
            A.variant(0.006, 0.014, 0.016, yb.shift(0.065)),
            A.variant(0.002, 0.000, lambda z: 0.006 + waist(z), Line([(-2.49, 0.385), (2.54, 0.400)])),
            A,
            A.variant(0.000, 0.000, 0.002, lambda z: yt(z) - 0.095),
            A.variant(0.024, 0.030, 0.046, yt),
            A.variant(0.115, 0.105, 0.130, yt.shift(0.010)),
        ]
        self.radii = [0, 0.030, 0.080, 0.110, (0.030, 0.012, 0.028), (0.045, 0.036, 0.036), 0]
        self.ref = 3
        self.crown = [(-2.49, 0.022), (-0.9, 0.046), (1.5, 0.026), (2.54, 0.018)]
        self.ramp = (0.45, 0.35)
        self.bumps = [lambda x, z: 0.022 * smooth(-0.026, 0.026, self.ridge(z) - x) * smooth(-2.34, -2.02, z) * (1 - smooth(-0.8, -0.2, z))]
        ghw = lambda z: hw(z) - 0.128 - 0.055 * smooth(1.1, 1.8, z)
        ry = Line([(-0.2, 1.322), (0.42, 1.380), (1.25, 1.342)], 0.45)
        rw = Line([(-0.2, 0.590), (0.5, 0.628), (1.3, 0.592)], 0.3)
        base = Rail(-0.940, 1.900, ghw, 0, 0.19, 0.075, (0.17, 0.21), (0.17, 0.18))
        mid = Rail(-0.590, 1.600, lambda z: (ghw(z) + rw(z)) / 2 + 0.016, Line([(-0.6, 1.140), (0.4, 1.175), (1.6, 1.170)]), 0.145, 0.060, (0.155, 0.19), (0.16, 0.165))
        top = Rail(-0.190, 1.250, rw, ry, 0.10, 0.045, (0.14, 0.17), (0.15, 0.15))
        self.gh_rails = [base, mid, top, top.variant(0.08, 0.07, 0.08, ry.shift(0.022))]
        self.gh_radii = [0, 0.4, 0.055, 0]
        self.roof_crown = 0.024
        self.HOOD = dict(front=0.012, side=0.034, rear=0.06)

    def ridge(self, z): return 0.235 + 0.120 * (z + 2.4)

    seat_z, seat_x, seat_y, seat_back = 0.28, 0.38, 0.34, 0.52
    DASH = dict(z=-0.44, y=0.92)
    dash_w, cabin_end, REAR_BENCH = 1.44, 1.72, 1.30

    # outside ----------------------------------------------------------------------------------------------------
    def side_cuts(self):
        c = [
            self.door_cuts(-0.76, 0.40, 0.300, 0.06, 0.05, 0.0),
            self.rear_door(0.40, 1.34, 0.300, 0.06, 0.0, 0.02),
            # tall gill behind the front wheel
            Cut(self.side([(-1.000, 0.455, 0.012), (-0.935, 0.455, 0.012), (-0.895, 0.790, 0.012), (-0.960, 0.790, 0.012)]), cls='chrome', depth=-0.003, wallcls='chrome'),
            Cut(self.side([(-0.989, 0.467, 0.006), (-0.944, 0.467, 0.006), (-0.908, 0.778, 0.006), (-0.951, 0.778, 0.006)]), cls='gap', depth=0.030, wallcls='trim'),
            self.fuel_flap(1.80, 0.795, 0.062),
        ]
        return c

    GATE = np.array([(-0.216, 0.352), (0.0, 0.326), (0.216, 0.352), (0.312, 0.846), (0.158, 0.808), (0.0, 0.858), (-0.158, 0.808), (-0.312, 0.846)])

    def gate(self, d):
        """The crown shrunk by d: foot, flaring sides, three points."""
        return [(*p, r) for p, r in zip(offset_flat_poly(self.GATE, -d), (0.02, 0.05, 0.022, 0.020, 0.05, 0.03, 0.05, 0.020))]

    def front_cuts(self):
        inlay = lambda p, cls='grille', d=0.05, w='trim', r=0.006: Cut(self.front(p, 4), cls=cls, depth=d, wallcls=w, roll=r)
        return [
            self.bumper_cut(True, [(-0.5, 0.318), (0.30, 0.318), (0.37, 0.330), (0.402, 0.560), (0.46, 0.584), (1.2, 0.588), (self.tz(-1.33), 0.596), (self.tz(-1.33), 0.0), (-0.5, 0.0)]),
            Cut(self.front(self.gate(0.0), 4), cls='chrome', depth=-0.022, wallcls='chrome', roll=0.007),
            inlay(self.gate(0.023), d=0.070, w='gap', r=0.004),
            # lamps: one slim opening a side that looks down on you
            Cut(self.front([(0.392, 0.626, 0.014), (0.776, 0.650, 0.022), (0.790, 0.768, 0.022), (0.404, 0.718, 0.014)]), cls='chrome', depth=-0.002, wallcls='chrome'),
            inlay([(0.402, 0.635, 0.010), (0.769, 0.658, 0.016), (0.781, 0.758, 0.016), (0.412, 0.710, 0.010)], 'housing', 0.040, 'gap', 0.003),
            # lower mouth to both sides of the grille
            inlay([(0.300, 0.235, 0.02), (0.700, 0.245, 0.025), (0.735, 0.385, 0.03), (0.330, 0.372, 0.02)], d=0.055, r=0.008),
            Cut(self.front([(-0.3, 0.05), (0.86, 0.05), (0.86, 0.218), (-0.3, 0.214)]), cls='trim'),
        ]

    def rear_cuts(self):
        put = lambda p, cls, d=0.0, w='taildark', r=0.003, s=3: Cut(self.rear(p, s), cls=cls, depth=d, wallcls=w, roll=r)
        c = [self.bumper_cut(False, [(self.tz(1.33), 0.545), (3.6, 0.540), (5.5, 0.540), (5.5, 0.0), (self.tz(1.33), 0.0)])]
        # upright lamps in bright frames
        c += [put([(0.640, 0.565, 0.022), (0.790, 0.570, 0.022), (0.790, 0.808, 0.030), (0.640, 0.812, 0.022)], 'chrome', -0.003, 'chrome'),
              put([(0.651, 0.576, 0.016), (0.779, 0.581, 0.016), (0.779, 0.797, 0.022), (0.651, 0.801, 0.016)], 'housing', 0.012, 'gap'),
              put([(0.662, 0.668, 0.010), (0.768, 0.670, 0.010), (0.768, 0.787, 0.016), (0.662, 0.790, 0.010)], 'tail', 0.004),
              put([(0.662, 0.628, 0.008), (0.768, 0.630, 0.008), (0.768, 0.660, 0.006), (0.662, 0.658, 0.006)], 'amber', 0.004),
              put([(0.662, 0.587, 0.008), (0.768, 0.591, 0.008), (0.768, 0.620, 0.006), (0.662, 0.618, 0.006)], 'reverse', 0.004)]
        if not Detail.lod: c += [put([(x - 0.003, 0.669), (x + 0.003, 0.669), (x + 0.003, 0.789), (x - 0.003, 0.789)], 'taildark', None) for x in (0.697, 0.732)]
        c.append(put([(-0.3, 0.575), (0.270, 0.575, 0.02), (0.270, 0.712, 0.02), (-0.3, 0.712)], 'trim', 0.014, 'paint', 0.006))
        c.append(Cut(self.rear([(-0.3, 0.10), (0.720, 0.10), (0.655, 0.330, 0.04), (-0.3, 0.336)]), cls='trim'))
        c.append(put([(0.500, 0.420, 0.008), (0.735, 0.424, 0.008), (0.735, 0.442, 0.008), (0.500, 0.438, 0.008)], 'tail', -0.002, 'chrome'))
        return c + self.boot(0.575, 0.556, 2.02, 0.56)

    def top_cuts(self): return self.creases() + self.boot_top() + [ledge(self)]
    def creases(self): return self.folds(self.ridge, (-0.026, -0.009, 0.009, 0.026), -2.24, -0.92)

    KA, KB = 0.15, 1.70

    def windows(self):
        ka, kb = self.KA, self.KB
        self.door_gh = self.gk([(-0.72, -0.2), (('t', 1.70), 1.80, 0.04), (0.385, 1.80, 0.02), (0.400, -0.2)])
        self.door2_gh = self.gk([(0.400, -0.2), (0.385, 1.80, 0.02), (1.090, 1.80, 0.06), (1.400, -0.2)])
        return [
            ('glass', self.gk([(('t', -1), 0.11), (('t', 1.40), 0.11, 0.05), (('t', 1.42), 1.70, 0.05), (('t', -1), 1.70)]), 0.016),
            ('glassdoorR', self.gk([(('t', 1.87), ka, 0.02), (('t', 1.83), kb, 0.05), (0.340, kb, 0.015), (0.352, ka, 0.015)]), 0),
            ('glass', self.gk([(0.446, ka, 0.015), (0.432, kb, 0.015), (1.010, kb, 0.06), (1.285, ka, 0.05)]), 0),
            ('glass', self.gk([(('t', 3.70), 0.15, 0.06), (('t', 3.68), 1.66, 0.06), (('t', 6), 1.66), (('t', 6), 0.15)]), 0.018),
        ]

    def gh_cuts(self):
        ka, kb = self.KA, self.KB
        ring = lambda d, e: self.gk([(('t', 1.87 - d * 0.55), ka - e, 0.02), (('t', 1.83 - d * 0.55), kb + e, 0.05), (1.010 + d * 0.8, kb + e, 0.07), (1.285 + d * 1.9, ka - e, 0.05)])
        return [Cut(ring(0.034, 0.062), cls='chrome', depth=-0.002, wallcls='chrome'), Cut(ring(0.016, 0.028), cls='trim')]

    def side_details(self):
        # both handles meet at the middle post: the rear doors open the other way
        for z, part in ((0.275, 'doorR'), (0.525, 'shell')): self.handle(z, 0.842, part, 0.165, 'chrome', 0.026)
        self.line_side(lambda z: 0.266 + 0.004 * z, -1.09, 1.09, 0.010, 0.008, n=16)
        self.crash_beams(0.42, 0.40, 0.58, 0.60)
        self.blinker(-2.12, 0.700, 0.09, 0.016)
        if Detail.lod: return
        for i in range(5):
            y = 0.500 + i * 0.062
            P, N = self.on_side(-0.985 + 0.040 + (y - 0.467) * 0.12, y)
            self.box('shell', 'chrome', (0.010, 0.010, 0.050), P + [-0.006, 0, 0], 0.003, None, 0)

    def front_details(self):
        far = Detail.lod
        # columns of the grille
        g = self.GATE[1:6]
        for i in range(6):
            f = i / 5.7
            top = np.interp(0.290 * f, [0.0, 0.158, 0.312], [0.858, 0.808, 0.846]) - 0.020
            yy = np.linspace(np.interp(0.2 * f, g[:2, 0], g[:2, 1]) + 0.018, top, 5 if not far else 2)
            xx = np.interp(yy, [0.352, 0.846], [0.193, 0.289]) * f
            P = np.array([self.on_front(max(x, 5e-4), y)[0] for x, y in zip(xx, yy)]) + [0, 0, 0.008]
            if i == 0: P[:, 0] = 0
            n = len(yy)
            self.m.add('shell', 'chrome', *facing(sweep(P, (np.tile([1.0, 0, 0], (n, 1)), np.tile([0, 0, -1.0], (n, 1))), [(-0.0085, -0.030), (-0.0075, -0.002), (0.0, 0.006), (0.0075, -0.002), (0.0085, -0.030)], sharp=(1, 2, 3)), (0, 0, -1)), mirror=i > 0, prio=1)
        # two square lenses a side and a level line of light under the brow
        for i, (x, y) in enumerate(((0.700, 0.704), (0.560, 0.686))):
            c = self.cube_lamp(x, y, 0.092 - i * 0.010, 0.058, sink=0.010, yaw=0.10 + 0.10 * (1 - i))
            if i == 0: self.anchors['headlights'] += [[c[0], c[1], c[2] - 0.05], [-c[0], c[1], c[2] - 0.05]]
        self.light_line([(0.424, 0.699), (0.53, 0.713), (0.65, 0.729), (0.745, 0.741), (0.764, 0.735), (0.765, 0.710), (0.760, 0.675)], 0.0055, sink=0.010)
        self.slats((0.292, 0.335), 0.325, 0.705, 'bumperF', cls='trim', depth=0.022, h=0.004, out=0.022, n=5)
        self.line_face([(0.318, 0.306), (0.45, 0.308), (0.58, 0.311), (0.708, 0.314)], 0.007, 0.006, part='bumperF')
        self.wipers()
        if far: return
        # a bright spine down the bonnet
        for k in (0, 1):
            zz = np.linspace(-2.330, -1.02, 9)
            P = np.array([[0, self.deck_y(0, q) + 0.0005, q] for q in zz])
            self.m.add('hood%d' % k, 'chrome', *top_up(sweep(P, (np.tile([1.0, 0, 0], (9, 1)), np.tile([0, 1.0, 0], (9, 1))), [(-0.0075, -0.002), (-0.004, 0.0055), (0.004, 0.0055), (0.0075, -0.002)], sharp=(1, 2)), 18), False, 1)

    def rear_details(self):
        P = self.on_rear(0.715, 0.725)[0]
        self.anchors['taillights'] += [[P[0], P[1], P[2]], [-P[0], P[1], P[2]]]
        self.line_face([(x, 0.762) for x in np.linspace(0, 0.622, 9)], 0.010, 0.010, front=False)
        if Detail.lod: return
        self.emblem(CROWN, 0, 0.822, 0.030, front=False, cls='chrome')
        self.tail_word('STERLING', 0.034, -0.445, 0.720, 'chrome', wide=1.25, space=1.35)
        self.tail_word('MONARCH', 0.034, 0.445, 0.720, 'chrome', wide=1.25, space=1.35)

    MIRROR = dict(z=-0.42, y=1.070, size=(0.175, 0.115, 0.100), out=0.080)
    EXH = [dict(x=0.565, y=0.300, r=0.040, scale=(2.1, 0.85))]
    PLATE_AT = dict(y=0.642, panel='shell')
    KIT = dict(lip=0.045, skirt=0.028, diff=(0.42, 0.28), lipcls='trim', over=0.045, reach=0.12, canard=False)

    def cabin(self):
        super().cabin()
        if Detail.lod: return
        b = lambda cls, size, c, r=0.012, rot=None, seg=1: self.box('cabin', cls, size, c, r, rot, seg, False)
        d = self.DASH
        b('accent', (1.36, 0.050, 0.014), (0, d['y'] - 0.040, d['z'] + 0.172), 0.005, rotm('x', 0.06), 0)
        b('chrome', (1.36, 0.006, 0.016), (0, d['y'] - 0.068, d['z'] + 0.172), 0.002, rotm('x', 0.06), 0)
        self.ring('cabin', 'chrome', (0, d['y'] - 0.030, d['z'] + 0.178), (0, 0.1, 1), [(-0.01, 0.034), (0.010, 0.033), (0.008, 0.028)], 14, False)
        self.dome('cabin', 'white', (0, d['y'] - 0.030, d['z'] + 0.182), (0, 0.1, 1), 0.029, 0.003, 14, False, rings=1)
        b('accent', (0.200, 0.018, 0.52), (0, self.seat_y + 0.185, d['z'] + 0.56), 0.006, None, 0)
        # rear: headrests with white covers, armrest, tables on the front seats
        zb = self.REAR_BENCH
        for x in (-0.36, 0.36):
            b('seat', (0.27, 0.16, 0.09), (x, self.seat_y + 0.55, zb + 0.20), 0.035)
            b('white', (0.225, 0.105, 0.098), (x, self.seat_y + 0.585, zb + 0.195), 0.030)
            b('accent', (0.30, 0.200, 0.016), (x, self.seat_y + 0.33, self.seat_z + 0.235), 0.006, rotm('x', 0.30), 0)
        b('seat2', (0.20, 0.10, 0.36), (0, self.seat_y + 0.17, zb - 0.16), 0.03)
        for x in (-0.36, 0.0, 0.36): b('seat2', (0.32, 0.40, 0.030), (x, self.seat_y + 0.27, zb - 0.005), 0.012, rotm('x', 0.3))

    # tuning -----------------------------------------------------------------------------------------------------
    hood_bumps = {1: [], 2: [lambda x, z: 0.022 * smooth(-0.02, 0.05, 0.20 - x) * smooth(-2.0, -1.6, z) * (1 - smooth(-1.2, -0.95, z))]}

    def hood_cuts(self, k):
        slot = lambda x0, x1, z, h: Cut(rpoly([(x0, z, 0.012), (x1, z + 0.030, 0.012), (x1, z + 0.030 + h, 0.012), (x0, z + h, 0.012)], 2), cls='gap', depth=0.022, only='hood%d' % k, wallcls='chrome' if k == 1 else 'trim', roll=0.004)
        if k == 1: return self.creases() + [slot(0.42, 0.56, z, 0.040) for z in (-1.62, -1.52, -1.42)]
        return self.creases() + [slot(0.40, 0.58, z, 0.048) for z in (-1.76, -1.66, -1.56, -1.46)]

    def spoilers(self):
        self.tail_spoilers(((1, 0.045, 0.026), (2, 0.115, 0.080)))
        foot = lambda x, z: np.array([x, self.deck_y(x, min(z, 2.40)), min(z, 2.40)])
        self.wing('spoiler3', 2.36, 1.100, 0.74, 0.25, 0.09, [(0.58, -0.05, 0.22, 0.16)], (0.14, 0.0), 'paint', foot=foot, post_cls='paint', drop=0.02)
        self.wing('spoiler4', 2.38, 1.330, 0.84, 0.32, 0.14, [(0.42, -0.08, 0.20, 0.11)], (0.24, 0.03), 'carbon', foot=foot, post_cls='trim', second=True)
