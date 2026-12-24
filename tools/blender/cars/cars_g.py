"""The cars worth saving for: grand tourer, hybrid samurai, V12 wedge, two thousand horsepower."""
from cars_d import *
from street import *


class Best(Lean, Street):
    """What these four share. Mix in before Car."""
    LOW = True
    STOCK_RIM = 3
    TUB = 0.80

    STRETCH = 2.5               # how much longer than wide the triangles on the skin are; tight edges want more

    def feature_pts(self, cols): return Lean.feature_pts(self, cols)[::-1]

    def make_surfaces(self):
        super().make_surfaces()
        self.skin.dom_scale = (1.0, self.STRETCH)

    def folds(self):
        """Edges along the folds of the bonnet, so that no triangle runs across them and the light on them stays straight."""
        if Detail.lod: return []
        L = [np.array(f, float) for f in self.feature_lines]
        return [Cut(np.concatenate([a, b[::-1]]), step=0.12) for a, b in zip(L, L[1:]) if abs(a[0, 0] - b[0, 0]) < 0.1 and a[0, 1] == b[0, 1]]

    def top_pts(self): return super().top_pts() if Detail.lod else np.zeros((0, 2))

    def canard(self, part, y):
        """The kit counts from the bottom of the tail, which hangs higher than the nose on these cars."""
        lo = self.rails[0]
        super().canard(part, y - float(lo.y(lo.zr)) + float(lo.y(lo.zf)))

    def bulkhead(self, front, y0, y1, w, depth):
        """Dark plate behind a bumper: what you see when it is gone."""
        z = self.rails[2].zf + depth if front else self.rails[2].zr - depth
        self.box('shell', 'under', (w * 2, y1 - y0, 0.02), (0, (y0 + y1) / 2, z), 0.002, None, 0, False)

    def rim(self, pts, cls='chrome', w=0.010, out=0.008, front=True, part='shell', back=0.02, step=0.05, seg=4):
        """Frame that stands on the nose or the tail around an opening. pts = (x, y[, r]); a path that starts at x = 0 is one half."""
        if Detail.lod: step, seg = step * 2.2, 2
        half = pts[0][0] == 0
        q = resample(rpoly(pts, seg, not half), step, not half)
        on = self.on_front if front else self.on_rear
        P = np.array([on(max(x, 5e-4), y)[0] for x, y in q])
        if half: P[0, 0] = P[-1, 0] = 0
        T = np.gradient(q, axis=0) if half else np.roll(q, -1, 0) - np.roll(q, 1, 0)
        T /= np.linalg.norm(T, axis=1, keepdims=True)
        s = -1.0 if front else 1.0
        n = len(q)
        A = np.stack([T[:, 1], -T[:, 0], 0 * q[:, 0]], 1)
        B = np.tile([0, 0, s], (n, 1))
        self.m.add(part, cls, *facing(sweep(P, (A, B), [(-w, -back), (-w, out * 0.6), (-w * 0.5, out), (w * 0.5, out), (w, out * 0.6), (w, -0.006)], closed=not half, sharp=(1, 4)), (0, 0, s)), prio=1)

    def light_line(self, pts, r=0.006, cls='drl', sink=0.010, front=True, part='shell', n=5):
        """Long stretches get points in between, so the light stays on the curve of the body."""
        q = resample(np.array(pts, float), 0.045 if not Detail.lod else 0.12, closed=False)
        if np.ndim(r):
            d = lambda v: np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(v, axis=0), axis=1))])
            r = np.interp(d(q), d(np.array(pts, float)), r)
        super().light_line([tuple(v) for v in q], r, cls, sink, front, part, n)

    def plate_on(self, part, cls, poly, h, to3d, mirror=True, prio=0): self.m.add(part, cls, *extrude(np.asarray(poly, float), h, 0.003, to3d), mirror=mirror, prio=prio)

    def upright(self, part, cls, zy, x, h=0.012, mirror=True, prio=0, lean=0.0):
        """Plate in the side view (z, y) at width x."""
        y0 = min(p[1] for p in zy)
        self.plate_on(part, cls, zy, h, lambda p: np.stack([x + p[:, 2] + (p[:, 1] - y0) * lean, p[:, 1], p[:, 0]], 1), mirror, prio)


class Regent(Best, Car):
    """Grand tourer: the bonnet is half the car, a flying wing line falls through the door and climbs over the hip, upright grille
    with vanes, chrome strake behind the front wheel, glass that runs down to a drawn-in tail."""
    name = 'sterling-regent'
    L, W, H, WB, R = 4.92, 1.98, 1.27, 2.95, 0.365
    TYRE = 0.265
    ARCH = 0.038
    FLARE = (0.012, 0.12)
    RING = 0.028
    ROUNDEL = (0.20, 0.60, 0.20)
    ROOF_Z = 0.62
    HOOD_END = -0.45
    HANDLE = 'chrome'
    FRAME_CLS = 'chrome'
    COLORS = dict(seat='#7a4a2c', seat2='#a9713f', interior='#33241d', dash='#2a1d18', caliper='#c9a15a', accent='#c9a15a')

    def spec(self):
        hw = Line([(-2.36, 0.840), (-1.475, 0.950, 0.5), (-0.30, 0.900, 0.6), (0.45, 0.905, 0.5), (1.475, 0.990, 0.5), (2.54, 0.830)], 0.45)
        yb = Line([(-2.36, 0.215), (-1.9, 0.170), (1.8, 0.170), (2.54, 0.255)], 0.3)
        yt = Line([(-2.36, 0.745), (-2.05, 0.815, 0.22), (-1.40, 0.888, 0.45), (0.00, 0.850, 0.6), (0.65, 0.872, 0.4), (1.42, 0.965, 0.45), (2.05, 0.925, 0.35), (2.54, 0.815)], 0.35)
        self.yt = yt
        wing = Line([(-2.36, 0.600), (-1.475, 0.745, 0.5), (0.25, 0.625, 0.5), (0.60, 0.660, 0.3), (1.475, 0.800, 0.45), (2.54, 0.690)], 0.4)
        self.wing_line = wing
        waist = lambda z: 0.052 * smooth(-1.15, -0.55, z) * (1 - smooth(0.60, 1.15, z))
        A = Rail(-2.36, 2.54, hw, wing, 0.17, 0.20, (0.24, 0.34), (0.30, 0.38), 2.1, 2.2)
        self.rails = [
            A.variant(0.090, 0.230, 0.110, yb),
            A.variant(0.018, 0.080, 0.028, yb.shift(0.080)),
            A.variant(0.004, 0.018, lambda z: 0.012 + waist(z), lambda z: wing(z) - 0.170),
            A,
            A.variant(0.012, 0.004, 0.028, lambda z: yt(z) - 0.066),
            A.variant(0.080, 0.060, 0.086, yt),
            A.variant(0.190, 0.170, 0.200, yt.shift(0.012)),
        ]
        self.radii = [0, 0.040, (0.10, 0.060, 0.08), (0.06, 0.016, 0.05), (0.06, 0.050, 0.05), (0.08, 0.070, 0.05), 0]
        self.ref = 3
        self.crown = Line([(-2.36, 0.035), (-1.5, 0.050, 0.4), (-0.4, 0.040, 0.4), (0.8, 0.02), (2.54, 0.015)], 0.4)
        self.ramp = (0.45, 0.4)
        # the bonnet lies between the wings, with a spine
        self.bumps = [lambda x, z: -0.030 * np.exp(-((np.abs(x) - self.valley(z)) / 0.085) ** 2) * smooth(-2.12, -1.75, z) * (1 - smooth(-0.75, -0.15, z)),
                      lambda x, z: 0.018 * np.clip(1 - np.sqrt(x * x + 0.0004) / 0.20, 0, 1) * smooth(-2.12, -1.75, z) * (1 - smooth(-0.9, -0.3, z))]
        self.feature_lines = [[(self.valley(z) + d, z) for z in (-2.1, -1.4, -0.6)] for d in (-0.07, 0.0, 0.07)] + [[(d, -2.2), (d, -0.6)] for d in (0.0, 0.03)]
        ghw = lambda z: hw(z) - 0.150 - 0.24 * smooth(0.9, 2.2, z)
        ry = Line([(0.10, 1.196), (0.52, 1.250), (1.20, 1.205)], 0.4)
        rw = Line([(0.05, 0.565), (0.5, 0.590), (1.3, 0.500)], 0.35)
        base = Rail(-0.52, 2.18, ghw, 0, 0.21, 0.16, (0.18, 0.24), (0.17, 0.30))
        mid = Rail(-0.21, 1.66, lambda z: (ghw(z) + rw(z)) / 2 + 0.018, Line([(-0.3, 1.035), (0.5, 1.055), (1.7, 1.090)], 0.3), 0.165, 0.12, (0.16, 0.21), (0.16, 0.24))
        top = Rail(0.10, 1.10, rw, ry, 0.12, 0.08, (0.14, 0.17), (0.14, 0.18))
        inn = top.variant(0.09, 0.09, 0.09, ry.shift(0.016))
        self.gh_rails = [base, mid, top, inn]
        self.gh_radii = [0, 0.45, 0.065, 0]
        self.roof_crown = 0.014
        self.HOOD = dict(front=0.035, side=0.030, rear=0.055)

    def valley(self, z): return 0.430 + 0.055 * (z + 2.1)

    seat_z, seat_x, seat_y, seat_back = 0.62, 0.36, 0.25, 0.49
    DASH = dict(z=-0.10, y=0.88)
    dash_w, cabin_end = 1.40, 1.85
    WELL = 0.52
    GRILLE = [(0, 0.292), (0.128, 0.292, 0.035), (0.186, 0.680, 0.030), (0, 0.704)]

    def side_cuts(self):
        return [
            self.door_cuts(-0.40, 0.94, 0.300, 0.07, 0.05, 0.06),
            # the front wheel breathes out behind a chrome strake
            Cut(self.side([(-0.985, 0.500, 0.02), (-0.600, 0.480, 0.02), (-0.560, 0.555, 0.02), (-0.940, 0.640, 0.03)]), cls='grille', depth=0.045, wallcls='gap', roll=0.008),
            self.fuel_flap(1.66, 0.850, 0.058),
        ]

    def front_cuts(self):
        x = lambda k: [(-0.3, 0.292 - k)] + [(p[0] + k, p[1] + (k if p[1] > 0.5 else -k)) + tuple(p[2:]) for p in self.GRILLE[1:3]] + [(-0.3, 0.704 + k)]
        return [
            self.bumper_cut(True, [(-0.5, 0.470), (1.0, 0.470), (1.6, 0.480), (self.tz(-1.2), 0.545), (self.tz(-1.2), 0.0), (-0.5, 0.0)]),
            Cut(self.front(x(0.016)), panel='shell', cls='chrome'),
            Cut(self.front(x(0.0)), panel='shell', cls='grille', depth=0.075, wallcls='chrome', roll=0.004),
            # lamps in the wings
            Cut(self.front(circle(self.LAMP, 0.106, 30, 0.112), raw=True), cls='housing', depth=0.050, wallcls='gap', roll=0.004),
            Cut(self.front([(0.250, 0.250, 0.02), (0.700, 0.262, 0.03), (0.690, 0.352, 0.035), (0.262, 0.330, 0.02)]), cls='grille', depth=0.060, wallcls='trim', roll=0.008),
        ]

    LAMP = (0.655, 0.592)

    def rear_cuts(self):
        c = [self.bumper_cut(False, [(self.tz(1.2), 0.560), (3.5, 0.530), (5.5, 0.530), (5.5, 0.0), (self.tz(1.2), 0.0)])]
        lamp = [(0.400, 0.640, 0.020), (0.700, 0.632, 0.035), (0.760, 0.690, 0.035), (0.735, 0.735, 0.030), (0.400, 0.712, 0.020)]
        c.append(Cut(self.rear(lamp), cls='housing', depth=0.016, wallcls='gap', roll=0.004))
        c.append(Cut(self.rear([(-0.3, 0.12), (0.72, 0.12), (0.670, 0.350, 0.05), (-0.3, 0.360)]), cls='trim'))
        return c + self.boot(0.36, 0.560, 2.18, 0.30)

    def top_cuts(self): return self.folds() + self.boot_top() + [ledge(self)] + self.hood_vents('hood0')

    def hood_vents(self, only):
        """Two long vents in the valleys."""
        return [Cut(rpoly([(self.valley(-1.10) - 0.035, -1.10, 0.012), (self.valley(-1.10) + 0.035, -1.10, 0.012), (self.valley(-0.74) + 0.028, -0.74, 0.012), (self.valley(-0.74) - 0.028, -0.74, 0.012)]), cls='grille', depth=0.030, wallcls='chrome', roll=0.004, only=only)]

    def windows(self):
        ka, kb = 0.18, 1.70
        self.door_gh = self.gk([(-0.36, -0.2), (('t', 1.70), 1.78, 0.04), (0.93, 1.78, 0.02), (0.99, -0.2)])
        return [
            ('glass', self.gk([(('t', -1), 0.10), (('t', 1.42), 0.10, 0.05), (('t', 1.43), 1.70, 0.05), (('t', -1), 1.70)]), 0.014),
            ('glassdoorR', self.gk([(('t', 1.88), ka, 0.02), (('t', 1.82), kb, 0.05), (0.895, kb, 0.02), (0.935, ka, 0.02)]), 0.011),
            ('glass', self.gk([(1.020, ka, 0.015), (0.965, kb, 0.02), (1.060, kb, 0.06), (1.300, 1.02, 0.10), (1.500, ka, 0.025)]), 0.011),
            ('glass', self.gk([(('t', 3.74), 0.14, 0.07), (('t', 3.68), 1.66, 0.06), (('t', 6), 1.66), (('t', 6), 0.14)]), 0.016),
        ]

    def side_details(self):
        self.handle(0.78, 0.755, w=0.16, h=0.020)
        far = Detail.lod
        # strake, and the line it draws through the door
        z = np.linspace(-0.990, -0.545, 7 if not far else 3)
        P = np.array([self.on_side(q, 0.575 - 0.055 * (q + 0.99) / 0.445)[0] for q in z])
        n = len(z)
        self.m.add('shell', 'chrome', *facing(sweep(P, (np.tile([0, 1.0, 0], (n, 1)), np.tile([1.0, 0, 0], (n, 1))), [(-0.013, -0.02), (-0.013, 0.004), (-0.006, 0.010), (0.006, 0.010), (0.013, 0.004), (0.013, -0.02)], sharp=(1, 4)), (1, 0, 0)), prio=1)
        P, O = self.bottom_path(self.tz(-1.02), self.tz(1.02), 10 if not far else 3)
        self.blade('shell', P + [0, 0.030, 0], O, [(0.0, -0.030), (0.040, -0.026), (0.046, -0.014), (0.034, 0.004), (0.0, 0.012)], 'chrome', sharp=(1, 3), prio=1)
        self.arch_lip(out=0.004, w=0.012)
        if far: return
        self.side_word('REGENT', 0.040, -0.76, 0.690, wide=1.25, space=1.4, cls='chrome', thick=0.003, sides=False)

    def front_details(self):
        far = Detail.lod
        self.rim([(0, 0.276)] + [(p[0] + 0.012, p[1] + (0.014 if p[1] > 0.5 else -0.014), 0.035) for p in self.GRILLE[1:3]] + [(0, 0.718)], w=0.015, out=0.024, back=0.012)
        n = 5 if not far else 2
        for i in range(0, 6, 1 if not far else 2):
            u = 0.014 + i * 0.028
            x0, x1 = u * 0.92, u * 1.12
            P = np.array([self.on_front(x0 + (x1 - x0) * f, 0.300 + 0.392 * f)[0] for f in np.linspace(0, 1, n)]) + [0, 0, 0.006]
            self.m.add('shell', 'chrome', *facing(sweep(P, (np.tile([1.0, 0, 0], (n, 1)), np.tile([0, 0, -1.0], (n, 1))), [(-0.0045, -0.04), (-0.0045, 0.0), (0.0045, 0.0), (0.0045, -0.04)], sharp=(1, 2)), (0, 0, -1)), prio=1)
        self.bulkhead(True, 0.25, 0.46, 0.56, 0.26)
        self.emblem(CROWN, 0, 0.752, 0.030, cls='badge', out=0.002, h=0.010)
        x, y = self.LAMP
        P, N = self.on_front(x, y)
        a = np.array([0.34, 0.06, -1.0])
        c = P + [0, 0, 0.004]
        self.lens(c, a, 0.092, halo='drl')
        self.anchors['headlights'] += [[c[0], c[1], c[2] - 0.05], [-c[0], c[1], c[2] - 0.05]]
        self.slats((0.292,), 0.285, 0.680, 'bumperF', cls='chrome', depth=0.02, h=0.0045, out=0.016)
        # bright spine on the bonnet
        z = np.linspace(-2.175, -0.70, 10 if not far else 4)
        n = len(z)
        for k in range(3 if not far else 1):
            P = np.array([[0, self.deck_y(0, q) + 0.001, q] for q in z])
            self.m.add('hood%d' % k, 'chrome', *facing(sweep(P, (np.tile([1.0, 0, 0], (n, 1)), np.tile([0, 1.0, 0], (n, 1))), [(-0.007, -0.004), (-0.004, 0.004), (0.004, 0.004), (0.007, -0.004)], sharp=(1, 2)), (0, 1, 0)), False, 1)

    def rear_details(self):
        self.badge(0.768, 0.030, False)
        self.bulkhead(False, 0.28, 0.53, 0.56, 0.24)
        for y, x0 in ((0.664, 0.418), (0.694, 0.418)):
            q = [(x0 + (0.728 - x0) * f, y + 0.012 * f ** 3) for f in np.linspace(0, 1, 7)]
            self.light_line(q, 0.0095, 'tail', 0.008, False, n=6)
        self.rim([(0.394, 0.633, 0.022), (0.704, 0.625, 0.037), (0.768, 0.688, 0.037), (0.741, 0.743, 0.032), (0.394, 0.719, 0.022)], w=0.006, out=0.006, front=False)
        P = self.on_rear(0.60, 0.68)[0]
        self.anchors['taillights'] += [[P[0], P[1], P[2]], [-P[0], P[1], P[2]]]
        self.tail_word('STERLING', 0.040, 0.0, 0.668, wide=1.3, space=1.6, cls='chrome')
        self.fins((0.12, 0.27), 0.235, 0.335)

    MIRROR = dict(z=-0.02, y=0.985, size=(0.165, 0.095, 0.095), out=0.085)
    EXH = [dict(x=0.500, y=0.292, r=0.040, scale=(1.55, 0.9))]
    PLATE_AT = dict(y=0.430, panel='bumperR')
    KIT = dict(lip=0.045, skirt=0.028, diff=(0.42, 0.28), lipcls='trim', over=0.045, reach=0.11, canard=False)
    WIPERS = ((-0.52, 0.00), (0.02, 0.54))

    def spoilers(self):
        self.tail_spoilers(((1, 0.045, 0.026), (2, 0.11, 0.075)))
        foot = lambda x, z: np.array([x, self.deck_y(x, min(z, 2.32)), min(z, 2.32)])
        self.wing('spoiler3', 2.28, 1.10, 0.74, 0.26, 0.08, [(0.50, -0.05, 0.22, 0.16)], (0.12, 0.0), 'paint', foot=foot, post_cls='paint', drop=0.03)
        self.wing('spoiler4', 2.32, 1.31, 0.86, 0.32, 0.14, [(0.42, -0.10, 0.22, 0.12)], (0.24, 0.03), 'carbon', foot=foot, post_cls='trim', second=True)

    hood_bumps = {1: [], 2: []}

    def hood_cuts(self, k):
        if k == 1: return self.folds() + self.hood_vents('hood1') + [Cut(rpoly([(0.09, z, 0.012), (0.30, z + 0.045, 0.012), (0.30, z + 0.078, 0.012), (0.09, z + 0.033, 0.012)]), cls='gap', depth=0.022, only='hood1', wallcls='trim', roll=0.004) for z in (-1.62, -1.54, -1.46, -1.38)]
        return self.folds() + self.hood_vents('hood2')


class Oni(Best, Car):
    """Hybrid samurai: a mask with slit eyes, a beak and two tusks of light, armour plates over the intakes, stepped plates on the
    engine, rear pillars that float from the roof to the hips and a wing that rises out of the tail."""
    name = 'kitsune-oni'
    ENGINE = False
    STRETCH = 5
    L, W, H, WB, R = 4.50, 1.97, 1.13, 2.65, 0.345
    REAR_WHEEL = 1.04
    TYRE = 0.27
    ARCH = 0.036
    FLARE = (0.012, 0.085)
    RING = 0.040
    ROUNDEL = (-0.24, 0.565, 0.100)
    ROOF_Z = 0.02
    HOOD_END = -1.15
    ROOF_CLS = PILLAR = 'paint2'
    HANDLE = 'trim'
    COLORS = dict(seat='#232228', seat2='#b3202a', accent='#b3202a')
    TUB, BAY, WELL = 0.72, 0.11, 0.62

    def spec(self):
        hw = Line([(-2.24, 0.865), (-1.325, 0.982, 0.35), (-0.40, 0.872, 0.40), (0.35, 0.890, 0.35), (1.325, 1.002, 0.40), (2.26, 0.940)], 0.4)
        yb = Line([(-2.24, 0.128), (-1.5, 0.112), (1.5, 0.118), (2.26, 0.250)], 0.3)
        yt = Line([(-2.24, 0.440), (-1.86, 0.655, 0.16), (-1.32, 0.812, 0.22), (-0.45, 0.672, 0.35), (0.35, 0.735, 0.30), (1.20, 0.905, 0.28), (2.26, 0.880)], 0.3)
        self.yt = yt
        fold = Line([(-2.24, 0.375), (-1.30, 0.560, 0.35), (-0.20, 0.440, 0.45), (1.10, 0.640, 0.35), (2.26, 0.690)], 0.35)
        self.fold = fold
        waist = lambda z: 0.074 * smooth(-1.02, -0.50, z) * (1 - smooth(0.35, 0.95, z))
        A = Rail(-2.24, 2.26, hw, fold, 0.40, 0.10, (0.24, 0.42), (0.16, 0.18), 1.55, 2.4)
        self.rails = [
            A.variant(0.060, 0.280, lambda z: 0.100 + 0.4 * waist(z), yb),
            A.variant(-0.012, 0.110, lambda z: 0.040 + 0.5 * waist(z), yb.shift(0.040)),
            A.variant(0.012, 0.030, lambda z: 0.016 + waist(z), lambda z: fold(z) - 0.120 - 0.02 * smooth(-1.4, -2.2, z)),
            A,
            A.variant(0.115, 0.004, 0.032, lambda z: yt(z) - 0.075 + 0.030 * smooth(-1.6, -2.2, z)),
            A.variant(0.195, 0.035, 0.100, yt),
            A.variant(0.350, 0.110, 0.225, lambda z: yt(z) + 0.004 - 0.030 * smooth(-2.0, -1.5, z) * (1 - smooth(-0.9, 0.0, z)) - 0.030 * smooth(0.6, 1.2, z)),
        ]
        self.radii = [0, 0.020, 0.034, (0.014, 0.010, 0.012), (0.024, 0.014, 0.014), (0.050, 0.024, 0.020), 0]
        self.ref = 3
        self.crown = Line([(-2.24, 0.01), (-1.75, -0.055, 0.3), (-1.30, -0.090, 0.2), (-0.9, 0.0, 0.3), (0.4, 0.01), (1.2, -0.075, 0.3), (2.26, -0.02)], 0.3)
        self.ramp = (0.45, 0.3)
        # two folds run from the beak to the foot of the windscreen
        self.bumps = [lambda x, z: 0.026 * smooth(-0.030, 0.030, self.keel(z) - np.abs(x)) * smooth(-1.86, -1.60, z) * (1 - smooth(-1.35, -0.95, z))]
        self.feature_lines = [[(self.keel(z) + d, z) for z in (-1.82, -1.1)] for d in (-0.030, -0.011, 0.011, 0.030)]
        ghw = Line([(-1.4, 0.610), (-0.45, 0.640, 0.4), (0.35, 0.545, 0.4), (1.6, 0.330)], 0.4)
        ry = Line([(-0.50, 1.020), (-0.05, 1.085), (0.50, 1.045)], 0.3)
        rw = Line([(-0.55, 0.440), (-0.05, 0.455), (0.6, 0.375)], 0.3)
        base = Rail(-1.34, 1.62, ghw, 0, 0.36, 0.06, (0.18, 0.30), (0.12, 0.20), 1.8, 2.0)
        mid = Rail(-0.90, 1.12, Line([(-0.95, 0.545), (-0.25, 0.562), (0.5, 0.480), (1.2, 0.355)], 0.4), Line([(-0.9, 0.850), (0.2, 0.885), (1.2, 0.935)]), 0.25, 0.05, (0.16, 0.24), (0.11, 0.16), 1.8, 2.0)
        top = Rail(-0.48, 0.48, rw, ry, 0.14, 0.04, (0.13, 0.17), (0.10, 0.12), 1.8, 2.0)
        inn = top.variant(0.07, 0.06, 0.07, ry.shift(0.016))
        self.gh_rails = [base, mid, top, inn]
        self.gh_radii = [0, 0.30, 0.050, 0]
        self.roof_crown = 0.012
        # double bubble
        self.roof_bumps = [lambda x, z: -0.016 * np.exp(-(x / 0.07) ** 2) * smooth(-0.46, -0.25, z)]
        self.HOOD = dict(front=0.035, side=0.05, rear=0.045)

    def keel(self, z): return 0.115 + 0.30 * (z + 1.86)

    seat_z, seat_x, seat_y, seat_back = 0.06, 0.30, 0.17, 0.45
    DASH = dict(z=-0.72, y=0.67)
    dash_w, cabin_end = 1.12, 0.50

    def side_cuts(self):
        return [
            self.door_cuts(-0.84, 0.30, 0.235, 0.06, 0.08, 0.14),
            Cut(self.ty([(self.tz(-1.05), 0.195), (self.tz(1.05), 0.205), (self.tz(1.05), 0.0), (self.tz(-1.05), 0.0)]), cls='carbon'),
            # the plates hang in this opening
            Cut(self.side([(0.400, 0.255, 0.02), (0.862, 0.245, 0.03), (0.900, 0.470, 0.04), (0.935, 0.690, 0.02), (0.520, 0.660, 0.02), (0.455, 0.440, 0.05)]), cls='gap', depth=0.090, wallcls='carbon', roll=0.008),
            Cut(self.side([(-0.905, 0.250, 0.012), (-0.845, 0.250, 0.012), (-0.800, 0.430, 0.012), (-0.890, 0.545, 0.012)]), cls='gap', depth=0.050, wallcls='carbon'),
        ]

    EYE = [(0.430, 0.437, 0.006), (0.660, 0.478, 0.02), (0.872, 0.560, 0.012), (0.862, 0.632, 0.02), (0.700, 0.566, 0.04), (0.455, 0.462, 0.006)]

    def front_cuts(self):
        return [
            self.bumper_cut(True, [(-0.5, 0.372), (0.6, 0.400), (1.4, 0.462), (self.tz(-1.10), 0.500), (self.tz(-1.10), 0.0), (-0.5, 0.0)]),
            # the mouth, split by the beak
            Cut(self.front([(0.045, 0.165, 0.010), (0.760, 0.172, 0.030), (0.880, 0.250, 0.030), (0.872, 0.415, 0.030), (0.640, 0.372, 0.050), (0.150, 0.300, 0.020)]), cls='grille', depth=0.090, wallcls='carbon', roll=0.006),
            Cut(self.front(self.EYE), cls='housing', depth=0.030, wallcls='gap', roll=0.003),
        ]

    def rear_cuts(self):
        return [
            self.bumper_cut(False, [(self.tz(1.12), 0.470), (3.5, 0.485), (5.5, 0.485), (5.5, 0.0), (self.tz(1.12), 0.0)]),
            Cut(self.rear([(-0.3, 0.530), (0.560, 0.530, 0.03), (0.870, 0.590, 0.04), (0.888, 0.775, 0.030), (0.640, 0.745, 0.05), (-0.3, 0.725)]), cls='grille', depth=0.060, wallcls='gap', roll=0.006),
            Cut(self.rear([(-0.3, 0.05), (0.80, 0.05), (0.735, 0.375, 0.04), (-0.3, 0.395)]), cls='carbon'),
            Cut(self.rear([(0.310, 0.405, 0.03), (0.475, 0.405, 0.03), (0.475, 0.468, 0.03), (0.310, 0.468, 0.03)]), cls='gap', depth=0.060, wallcls='gap', roll=0.004),
        ]

    def top_cuts(self):
        slit = lambda z, a, b, h=0.030, s=0.05: Cut(rpoly([(a, z, 0.008), (b, z + s, 0.008), (b, z + s + h, 0.008), (a, z + h, 0.008)]), cls='gap', depth=0.030, wallcls='carbon', roll=0.003)
        c = self.folds() if Detail.lod else self.folds() + [slit(-1.56 + i * 0.075, 0.560, 0.690) for i in range(3)]
        # the deck around the engine is bare carbon between two folds
        c.append(Cut(rpoly([(-0.2, 0.52), (0.585, 0.52, 0.04), (0.640, 1.30, 0.10), (0.560, 2.00, 0.05), (-0.2, 2.03)]), cls='carbon'))
        return c + [ledge(self)]

    def windows(self):
        ka, kb = 0.16, 1.64
        self.door_gh = self.gk([(-0.82, -0.2), (('t', 1.62), 1.76, 0.04), (0.235, 1.76, 0.02), (0.440, -0.2)])
        return [
            ('glass', self.gk([(('t', -1), 0.06), (('t', 1.44), 0.06, 0.05), (('t', 1.44), 1.68, 0.04), (('t', -1), 1.68)]), 0.0),
            ('glassdoorR', self.gk([(('t', 1.82), ka, 0.02), (('t', 1.77), kb, 0.05), (0.175, kb, 0.03), (0.365, ka, 0.04)]), 0.0),
            ('glass', self.gk([(('t', 3.9), 0.50, 0.03), (('t', 3.85), 1.62, 0.03), (('t', 6), 1.62), (('t', 6), 0.50)]), 0.0),
        ]

    def scale(self, y, h, z0, z1, out, slant=0.0):
        """One row of armour on the flank: tucked in at the top, standing off the body at the bottom."""
        n = 9 if not Detail.lod else 3
        z = np.linspace(z0, z1, n)
        X = np.array([[self.on_side(a, y + h * q)[0][0] for q in (0, 0.55, 1)] for a in z])
        X = np.stack([np.polyval(np.polyfit(z, v, 2), z) for v in X.T], 1)      # calm, whatever the hip does behind it
        o = out * smooth(-0.10, 0.45, np.linspace(0, 1, n)) * (1 - 0.45 * smooth(0.6, 1.0, np.linspace(0, 1, n)))
        pr = np.stack([np.stack([x, np.full(n, b)], 1) for x, b in ((X[:, 2] - 0.040, h), (X[:, 1] + o * 0.45, h * 0.55), (X[:, 0] + o, 0.0), (X[:, 0] + o - 0.006, -0.008), (X[:, 0] + o - 0.050, 0.004))], 1)
        path = np.stack([0 * z, y + slant * (z - z0), z], 1)
        P, N, T = sweep(path, (np.tile([1.0, 0, 0], (n, 1)), np.tile([0, 1.0, 0], (n, 1))), pr, sharp=(2, 3))
        if N[:3 * n, 0].sum() < 0: N = -N
        self.m.add('shell', 'paint', *fix_winding(P, N, T), prio=0)

    def side_details(self):
        far = Detail.lod
        for i, (z0, z1) in enumerate(((0.425, 0.866), (0.440, 0.884), (0.470, 0.904), (0.515, 0.922))): self.scale(0.282 + i * 0.098, 0.088, z0, z1, 0.046 - i * 0.004, 0.05)
        # pillars that float from the roof to the hips
        n = 15 if not far else 6
        q = curve([(0.330, 1.040, -0.30), (0.470, 1.040, 0.20), (0.610, 1.005, 0.70), (0.735, 0.940, 1.22), (0.790, 0.890, 1.62)], n)
        q[-1, 1] = self.deck_y(q[-1, 0], q[-1, 2]) - 0.012
        f = np.linspace(0, 1, n)
        self.m.add('shell', 'paint', *sickle(q, np.tile([1.0, -0.30, 0.10], (n, 1)), 0.040 + 0.150 * np.sin(np.minimum(f * 1.08, 1) * math.pi) ** 0.7, 0.024), prio=0)
        P, O = self.bottom_path(self.tz(-0.90), self.tz(0.92), 12 if not far else 4)
        self.blade('shell', P + [0, 0.012, 0], O, [(-0.02, -0.012), (0.056, -0.012), (0.064, 0.012), (0.056, 0.014), (0.044, 0.0), (0.0, 0.010)], 'carbon', sharp=(1, 2, 3, 4))
        self.arch_lip('paint', 0.004, 0.012)

    def tusk(self):
        """Light that curls up out of the mouth on both sides."""
        n = 13 if not Detail.lod else 6
        q = curve([(0.300, 0.205), (0.420, 0.200), (0.505, 0.245), (0.535, 0.315), (0.520, 0.385)], n)
        P = np.array([self.on_front(x, y)[0] for x, y in q])
        f = np.linspace(0, 1, n)
        P[:, 2] += 0.030 - 0.055 * f
        w = 0.052 * np.sin(0.25 + f * (math.pi - 0.30)) ** 0.8 * (1 - 0.35 * f)
        T = np.gradient(P, axis=0)
        self.m.add('bumperF', 'paint', *sickle(P + [0, 0, 0.008], np.cross(T, [0, 0, 1.0]), w * 1.5, 0.030), prio=0)
        self.m.add('bumperF', 'drl', *sickle(P - [0, 0, 0.012], np.cross(T, [0, 0, 1.0]), w * 0.55, 0.014), prio=1)

    def front_details(self):
        self.tusk()
        self.bulkhead(True, 0.18, 0.36, 0.52, 0.36)
        for i, (x, y, r) in enumerate(((0.808, 0.576, 0.024), (0.735, 0.543, 0.022), (0.665, 0.515, 0.019))):
            c = self.projector(x, y, r, sink=0.014, axis=(0.16, 0.10, -1))
            if i == 0: self.anchors['headlights'] += [[c[0], c[1], c[2] - 0.06], [-c[0], c[1], c[2] - 0.06]]
        self.light_line([(0.440, 0.443), (0.560, 0.463), (0.665, 0.484), (0.770, 0.522), (0.862, 0.562)], 0.0060, sink=0.006)
        self.slats((0.225, 0.275, 0.325), 0.56, 0.850, 'bumperF', cls='carbon', depth=0.05, h=0.004, out=0.040, n=5)
        t1 = float(self.skin.T(self.sz(self.skin, self.za[0] - self.ra * 0.96, 0.0, 0.2, 3.9)))
        P, O = self.bottom_path(0, t1, 22 if not Detail.lod else 8)
        self.blade('bumperF', P, O, [(-0.10, -0.012), (0.030, -0.012), (0.036, -0.006), (0.030, 0.002), (0.0, 0.012)], 'carbon', sharp=(1, 3))
        self.emblem(FOX, 0, 0.425, 0.034, cls='accent', out=0.004)
        if not Detail.lod: self.wiper((0.35, 0.04), (-0.95, 0.42))

    def rear_details(self):
        self.bulkhead(False, 0.27, 0.48, 0.60, 0.22)
        # three brush strokes a side
        for (x0, y0), (x1, y1), w in (((0.300, 0.690), (0.876, 0.752), 0.017), ((0.420, 0.640), (0.880, 0.690), 0.015), ((0.540, 0.592), (0.876, 0.628), 0.013)):
            f = np.linspace(0, 1, 9 if not Detail.lod else 4)
            self.light_line([(x0 + (x1 - x0) * q, y0 + (y1 - y0) * q ** 1.4) for q in f], w * (0.25 + 0.75 * f ** 0.8), 'tail', 0.014, False, n=6)
        P = self.on_rear(0.76, 0.735)[0]
        self.anchors['taillights'] += [[P[0], P[1], P[2]], [-P[0], P[1], P[2]]]
        self.slats((0.560, 0.592, 0.624, 0.656, 0.688), 0, 0.300, cls='trim', depth=0.02, h=0.004, out=0.030, front=False)
        self.front_word('ONI', 0.050, 0.625, False, wide=1.3, space=1.6, cls='badge')
        self.box('shell', 'reverse', (0.13, 0.014, 0.012), self.on_rear(0.44, 0.556)[0] + [0, 0, -0.040], 0.004, seg=0)
        # the neck guard of the helmet: stepped plates around the back of the cabin
        g, n = self.gh, 11 if not Detail.lod else 6
        for i, k in enumerate((1.46, 1.16, 0.86, 0.56, 0.26)):
            S = np.linspace(g.S(3.22 - i * 0.02), g.length, n)
            uv = np.stack([S, np.full(n, float(g.V(k)))], 1)
            N = g.normal(uv) * [1, 0, 1]
            N /= np.linalg.norm(N, axis=1, keepdims=True)
            f = 0.25 + 0.75 * smooth(0, 0.35, np.linspace(0, 1, n))
            pr = np.array([[(-0.05, 0.050), (0.012 * q, 0.030), (0.062 * q, 0.002), (0.060 * q, -0.010), (-0.02, 0.006)] for q in f])
            self.m.add('shell', 'paint', *top_up(sweep(g.P(uv), (N, np.tile([0, 1.0, 0], (n, 1))), pr, sharp=(2, 3)), 3 * n), prio=0)
        if not Detail.lod:
            z = self.rails[0].zr
            for x in (0.13, 0.33, 0.53, 0.70):
                self.upright('bumperR', 'carbon', [(z - 0.14, 0.165), (z + 0.15, 0.190), (z + 0.255, 0.300), (z + 0.225, 0.375), (z - 0.14, 0.265)], x, 0.014)

    MIRROR = dict(z=-0.74, y=0.800, size=(0.165, 0.060, 0.105), out=0.175, cls='carbon')
    EXH = []

    def exhausts(self):
        """Flat pipes, left and right of the plate."""
        z = self.on_rear(0.36, 0.440)[0][2] + 0.016
        self.EXH = [dict(x=0.390, y=0.440, r=0.034, cls='exhaust', z=z, scale=(2.1, 0.8))]
        super().exhausts()

    PLATE_AT = dict(y=0.435, panel='bumperR')
    KIT = dict(lip=0.060, skirt=0.040, diff=(0.56, 0.38), lipcls='carbon', over=0.045, reach=0.10, canard=True)

    def spoilers(self):
        foot = lambda x, z: np.array([x, self.deck_y(x, min(z, 2.08)), min(z, 2.08)])
        # stock: active wing, risen out of the tail
        self.wing('spoiler0', 2.10, 0.990, 0.86, 0.27, 0.10, [(0.46, -0.05, 0.13, 0.10)], (0.10, 0.0), 'paint', foot=foot, post_cls='carbon', drop=0.020)
        self.tail_spoilers(((1, 0.05, 0.030), (2, 0.12, 0.085)))
        self.wing('spoiler3', 2.10, 1.055, 0.88, 0.28, 0.10, [(0.52, -0.08, 0.20, 0.14)], (0.14, 0.0), 'paint', foot=foot, post_cls='carbon', drop=0.02)
        self.wing('spoiler4', 2.12, 1.230, 0.95, 0.33, 0.14, [(0.46, -0.12, 0.20, 0.12)], (0.27, 0.04), 'carbon', foot=foot, post_cls='carbon', second=True)

    def hood_poly(self): return super().hood_poly(x_max=0.50)
    hood_bumps = {1: [], 2: []}

    def hood_cuts(self, k):
        if k == 1: return self.folds() + [Cut(rpoly([(0.050, -1.735, 0.02), (0.150, -1.700, 0.02), (0.230, -1.440, 0.03), (0.050, -1.500, 0.02)]), cls='grille', depth=0.045, only='hood1', wallcls='carbon', roll=0.008)]
        return self.folds() + [Cut(rpoly([(0.06, z, 0.010), (0.34, z + 0.09, 0.010), (0.34, z + 0.120, 0.010), (0.06, z + 0.030, 0.010)]), cls='gap', depth=0.025, only='hood2', wallcls='trim', roll=0.004) for z in (-1.72, -1.64, -1.56, -1.48)]


class Tempesta(Best, Car):
    """V12 wedge: one line from the nose to the roof, folded sheet, pop-up lamps over a black light bar, air boxes on the shoulders,
    a hollow door that feeds the hips, twelve trumpets under a louvred cover, four pipes in the middle."""
    name = 'valkyr-tempesta'
    ENGINE = False
    STRETCH = 5
    L, W, H, WB, R = 4.72, 2.05, 1.09, 2.72, 0.350
    REAR_WHEEL = 1.05
    TYRE = 0.285
    ARCH = 0.038
    FLARE = (0.0, 0.10)
    RING = 0.045
    ROUNDEL = (-0.36, 0.405, 0.135)
    ROOF_Z = -0.05
    HOOD_END = -1.20
    HANDLE = 'trim'
    FRAME_CLS = 'trim'
    COLORS = dict(seat='#26262c', seat2='#d9b25a', accent='#b3202a', caliper='#d9b25a')
    TUB, BAY, WELL = 0.74, 0.11, 0.62

    def spec(self):
        hw = Line([(-2.36, 0.870), (-1.36, 0.968, 0.3), (-0.55, 0.905, 0.3), (0.20, 0.915, 0.3), (0.95, 1.018, 0.25), (1.36, 1.030, 0.3), (2.36, 0.960)], 0.3)
        yb = Line([(-2.36, 0.140), (-1.6, 0.120), (1.5, 0.125), (2.36, 0.300)], 0.25)
        yt = Line([(-2.36, 0.470), (-1.98, 0.632, 0.15), (-1.44, 0.803, 0.22), (-1.02, 0.785, 0.2), (-0.55, 0.755, 0.3), (0.40, 0.812, 0.3), (1.15, 0.900, 0.25), (2.36, 0.905)], 0.3)
        self.yt = yt
        fold = Line([(-2.36, 0.395), (-1.36, 0.570, 0.3), (0.00, 0.590, 0.4), (1.36, 0.690, 0.3), (2.36, 0.720)], 0.3)
        self.fold = fold
        waist = lambda z: 0.085 * smooth(-0.98, -0.55, z) * (1 - smooth(0.55, 0.92, z))
        A = Rail(-2.36, 2.36, hw, fold, 0.20, 0.07, (0.16, 0.26), (0.12, 0.14), 1.6, 2.4)
        self.rails = [
            A.variant(0.070, 0.300, lambda z: 0.095 + 0.4 * waist(z), yb),
            A.variant(0.004, 0.130, lambda z: 0.030 + 0.6 * waist(z), yb.shift(0.045)),
            A.variant(0.004, 0.030, lambda z: 0.014 + waist(z), lambda z: fold(z) - 0.170 + 0.050 * smooth(-1.5, -2.3, z)),
            A,
            A.variant(0.050, 0.000, 0.040, lambda z: yt(z) - 0.050 + 0.020 * smooth(-1.8, -2.3, z)),
            A.variant(0.100, 0.030, 0.105, yt),
            A.variant(0.230, 0.100, 0.230, yt.shift(0.006)),
        ]
        self.radii = [0, 0.020, 0.026, 0.010, 0.014, 0.020, 0]
        self.ref = 3
        # the wings stand over a flat bonnet
        self.crown = Line([(-2.36, 0.01), (-1.95, -0.030, 0.2), (-1.40, -0.085, 0.25), (-0.95, -0.010, 0.3), (0.5, 0.010), (1.3, -0.020, 0.4), (2.36, 0.0)], 0.4)
        self.ramp = (0.4, 0.3)
        self.bumps = [lambda x, z: -0.022 * smooth(-0.030, 0.030, self.fan(z) - np.abs(x)) * smooth(-2.05, -1.75, z) * (1 - smooth(-1.25, -0.95, z))]
        self.feature_lines = [[(self.fan(z) + d, z) for z in (-1.98, -1.0)] for d in (-0.030, -0.011, 0.011, 0.030)]
        ghw = Line([(-1.5, 0.660), (-0.5, 0.705, 0.4), (0.40, 0.640, 0.3), (1.5, 0.480)], 0.3)
        ry = Line([(-0.40, 1.012), (0.02, 1.060), (0.60, 1.030)], 0.2)
        rw = Line([(-0.45, 0.470), (0.0, 0.485), (0.7, 0.440)], 0.3)
        base = Rail(-1.36, 1.36, ghw, 0, 0.24, 0.05, (0.15, 0.24), (0.09, 0.14), 1.7, 2.0)
        mid = Rail(-0.88, 1.03, Line([(-0.9, 0.572), (-0.2, 0.602), (0.4, 0.552), (1.1, 0.500)], 0.3), Line([(-0.9, 0.855), (0.2, 0.895), (1.1, 0.940)]), 0.17, 0.04, (0.14, 0.20), (0.09, 0.12), 1.7, 2.0)
        top = Rail(-0.38, 0.62, rw, ry, 0.10, 0.03, (0.11, 0.14), (0.08, 0.10), 1.7, 2.0)
        inn = top.variant(0.06, 0.05, 0.06, ry.shift(0.014))
        self.gh_rails = [base, mid, top, inn]
        self.gh_radii = [0, 0.25, 0.030, 0]
        self.roof_crown = 0.010
        self.HOOD = dict(front=0.04, side=0.05, rear=0.05)

    def fan(self, z): return 0.130 + 0.26 * (z + 2.0)

    seat_z, seat_x, seat_y, seat_back = 0.08, 0.33, 0.16, 0.44
    DASH = dict(z=-0.70, y=0.70)
    dash_w, cabin_end = 1.24, 0.56

    def side_cuts(self):
        return [
            self.door_cuts(-0.86, 0.34, 0.230, 0.03, 0.10, 0.10),
            Cut(self.ty([(self.tz(-1.06), 0.200), (self.tz(1.06), 0.215), (self.tz(1.06), 0.0), (self.tz(-1.06), 0.0)]), cls='trim'),
            # the hollow in the door ends in the mouth of the hip
            Cut(self.side([(0.420, 0.300, 0.02), (0.845, 0.262, 0.03), (0.900, 0.420, 0.02), (0.800, 0.640, 0.02), (0.520, 0.630, 0.01)]), cls='grille', depth=0.120, wallcls='paint', roll=0.008),
            Cut(self.side([(-0.930, 0.280, 0.01), (-0.870, 0.280, 0.01), (-0.820, 0.520, 0.01), (-0.905, 0.520, 0.01)]), cls='gap', depth=0.040, wallcls='trim'),
        ]

    def front_cuts(self):
        return [
            self.bumper_cut(True, [(-0.5, 0.445), (1.0, 0.445), (1.6, 0.460), (self.tz(-1.12), 0.525), (self.tz(-1.12), 0.0), (-0.5, 0.0)]),
            # black band with the running lights, mouths under it
            Cut(self.front([(-0.3, 0.345), (0.350, 0.345, 0.01), (0.860, 0.372, 0.015), (0.875, 0.425, 0.015), (0.350, 0.412, 0.01), (-0.3, 0.412)]), cls='housing', depth=0.022, wallcls='gap', roll=0.003),
            Cut(self.front([(-0.3, 0.180), (0.210, 0.180, 0.01), (0.270, 0.300, 0.02), (-0.3, 0.300)]), cls='grille', depth=0.070, wallcls='trim', roll=0.006),
            Cut(self.front([(0.380, 0.180, 0.02), (0.850, 0.190, 0.03), (0.870, 0.322, 0.02), (0.450, 0.300, 0.02)]), cls='grille', depth=0.085, wallcls='trim', roll=0.006),
        ]

    def rear_cuts(self):
        return [
            self.bumper_cut(False, [(self.tz(1.12), 0.520), (3.5, 0.520), (5.5, 0.520), (5.5, 0.0), (self.tz(1.12), 0.0)]),
            Cut(self.rear([(-0.3, 0.570), (0.700, 0.570, 0.02), (0.900, 0.640, 0.02), (0.905, 0.800, 0.02), (0.820, 0.838, 0.02), (-0.3, 0.838)]), cls='grille', depth=0.055, wallcls='gap', roll=0.005),
            Cut(self.rear([(-0.3, 0.05), (0.860, 0.05), (0.780, 0.400, 0.02), (0.330, 0.400, 0.02), (0.270, 0.480, 0.02), (-0.3, 0.480)]), cls='trim'),
        ]

    COVER = (0.50, 2.06)        # the opening over the engine
    def cover_x(self, z): return 0.500 + 0.020 * (z - 1.4)

    def top_cuts(self):
        lid = self.popup(0.645, -1.985, -1.720, 0.270, 0.62)
        z1 = self.COVER[1]
        c = self.folds() + [lid, Cut(rpoly([(-0.2, 1.0), (self.cover_x(1.0), 1.0), (self.cover_x(z1), z1, 0.03), (-0.2, z1)]), cls='gap', depth=0.190, wallcls='trim', roll=0.006)]
        if not Detail.lod:
            for i in range(4): c.append(Cut(rpoly([(0.630, 1.56 + i * 0.085, 0.008), (0.760, 1.53 + i * 0.085, 0.008), (0.760, 1.56 + i * 0.085, 0.008), (0.630, 1.59 + i * 0.085, 0.008)]), cls='gap', depth=0.030, wallcls='trim', roll=0.003))
        return c + [ledge(self)]

    def windows(self):
        ka, kb = 0.16, 1.66
        self.door_gh = self.gk([(-0.80, -0.2), (('t', 1.64), 1.78, 0.03), (0.300, 1.78, 0.02), (0.450, -0.2)])
        return [
            ('glass', self.gk([(('t', -1), 0.07), (('t', 1.44), 0.07, 0.04), (('t', 1.44), 1.70, 0.03), (('t', -1), 1.70)]), 0.010),
            ('glassdoorR', self.gk([(('t', 1.80), ka, 0.015), (('t', 1.76), kb, 0.03), (0.235, kb, 0.02), (0.370, ka, 0.02)]), 0.010),
            ('glass', self.gk([(0.520, ka, 0.015), (0.400, 1.42, 0.02), (0.560, 1.10, 0.03), (0.760, ka, 0.015)]), 0.010),
            ('glass', self.gk([(('t', 4.05), 1.02, 0.02), (('t', 4.05), 1.62, 0.02), (('t', 6), 1.62), (('t', 6), 1.02)]), 0.010),
        ]

    def gh_cuts(self): return [Cut(self.gk([(('t', 4.0), 0.92), (('t', 4.0), -0.3), (('t', 6), -0.3), (('t', 6), 0.92)]), cls='gap')]

    def side_details(self):
        far = Detail.lod
        self.arch_lip('trim', 0.006, 0.020)
        # air boxes on the shoulders
        self.airbox(0.42, 1.42, 0.700, 0.220, 0.120)
        P, O = self.bottom_path(self.tz(-0.94), self.tz(0.92), 10 if not far else 3)
        self.blade('shell', P, O, [(-0.02, -0.012), (0.046, -0.012), (0.052, 0.010), (0.030, 0.030), (0.0, 0.050)], 'trim', sharp=(1, 2, 3))
        if far: return
        for y in (0.375, 0.460, 0.545):
            Q, N = self.on_side(0.70, y)
            self.box('shell', 'trim', (0.012, 0.010, 0.30), Q + [-0.055, 0, 0], 0.003, rotm('x', -0.10), 0)
        self.side_word('V12', 0.050, -0.70, 0.655, part='doorR', wide=1.3, space=1.2, thick=0.003, sides=False, cls='badge')

    def airbox(self, z0, z1, x, w, h):
        """Square intake that stands on the shoulder, open to the front, and runs out into the tail."""
        far = Detail.lod
        q = np.linspace(0, 1, 9 if not far else 4)
        zs = z0 + (z1 - z0) * q
        X0, X1 = x - w / 2 + 0.030 * q, x + w / 2 - 0.020 * q
        top = [self.deck_y(x, z0) + h - 0.030 + (self.deck_y(x, z1) - 0.004 - self.deck_y(x, z0) - h + 0.030) * v ** 1.8 for v in q]
        r = 0.022
        rows = []
        for i, z in enumerate(zs):
            a, b, t = X0[i], X1[i], max(top[i], self.deck_y(x, z) - 0.006)
            ya, yb_ = self.deck_y(a - 0.012, z) - 0.010, self.deck_y(min(b + 0.022, 0.79), z) - 0.016
            t0, t1 = max(t, ya), max(t - 0.014, yb_)
            rr = min(r, max((t0 - ya) * 0.4, 1e-3))
            lean = 0.16 * max(t0 - ya, 0)
            rows.append([(a - 0.012, ya, z + 0.0), (a, t0 - rr, z + lean * 0.8), (a + rr * 0.3, t0 - rr * 0.3, z + lean), (a + rr, t0, z + lean), (b - rr, t1, z + lean), (b - rr * 0.3, t1 - rr * 0.3, z + lean), (b, t1 - rr, z + lean * 0.8), (b + 0.022, yb_, z)])
        G = np.array(rows)
        P, N, T = grid_mesh(G)
        if N[:, 1].sum() < 0: N, T = -N, T[:, ::-1]
        self.m.add('shell', 'paint', *fix_winding(P, N, T), prio=0)
        # mouth
        f = G[0]
        c = f.mean(0)
        inn = c + (f - c) * [0.86, 0.80, 1.0]
        k = len(f)
        self.m.add('shell', 'paint', *facing(grid_mesh(np.stack([f, inn], 1)), (0, 0, -1)), prio=0)
        back = inn + [0, 0, 0.09]
        P, N, T = grid_mesh(np.stack([inn, back], 1))
        self.m.add('shell', 'gap', *fix_winding(P, -N if ((P - c) * N)[:, :2].sum() > 0 else N, T), prio=1)
        F = np.array([(0, i, i + 1) for i in range(1, k - 1)])
        self.m.add('shell', 'gap', *fix_winding(back, np.tile([0, 0, -1.0], (k, 1)), F), prio=1)

    def front_details(self):
        far = Detail.lod
        self.light_line([(0.370, 0.360), (0.560, 0.370), (0.860, 0.387)], 0.0050, sink=0.014, part='bumperF')
        for x in (0.560, 0.660, 0.760):
            P, N = self.on_front(x, 0.394)
            if not far: self.box('bumperF', 'head', (0.066, 0.018, 0.012), P + [0, 0, 0.012], 0.004, rotm('y', -math.atan2(N[0], -N[2])))
        P, N = self.on_front(0.845, 0.395)
        self.box('bumperF', 'amber', (0.050, 0.020, 0.014), P - N * 0.006, 0.004, rotm('y', -math.atan2(N[0], -N[2])), 0)
        self.slats((0.215, 0.245, 0.275), 0.43, 0.83, 'bumperF', cls='trim', depth=0.03, h=0.004, out=0.030, n=4)
        P, O = self.bottom_path(0, 1.9, 16 if not far else 6)
        self.blade('bumperF', P, O, [(-0.08, -0.012), (0.026, -0.012), (0.032, -0.004), (0.026, 0.004), (0.0, 0.020)], 'trim', sharp=(1, 3), prio=1)
        self.badge(0.478, 0.034, out=0.003)
        self.bulkhead(True, 0.18, 0.42, 0.56, 0.30)
        if not far: self.wiper((0.30, 0.04), (-0.95, 0.42))

    def rear_details(self):
        far = Detail.lod
        self.bulkhead(False, 0.32, 0.52, 0.62, 0.24)
        # engine: two red banks, twelve trumpets
        y = self.deck_y(0, 1.40) - 0.150
        b = lambda cls, size, c, r=0.015, rot=None, seg=1: self.box('shell', cls, size, c, r, rot, seg, False)
        z0, z1 = 1.03, self.COVER[1] - 0.06
        zc, ln = (z0 + z1) / 2, z1 - z0
        b('disc', (0.30, 0.10, ln * 0.80), (0, y - 0.01, zc - 0.06), 0.02)
        for s in (-1, 1): b('accent', (0.200, 0.055, ln * 0.80), (s * 0.235, y + 0.030, zc - 0.06), 0.018, rotm('z', -s * 0.30))
        if not far:
            for s in (-1, 1):
                for i in range(6):
                    c = (s * 0.075, y + 0.055, zc - 0.06 + (i - 2.5) * ln * 0.125)
                    self.ring('shell', 'chrome', c, (0, 1, 0), [(-0.02, 0.026), (0.010, 0.028), (0.040, 0.044), (0.038, 0.038), (0.0, 0.022)], 14, False)
                    self.ring('shell', 'gap', c, (0, 1, 0), [(0.012, 0.030), (0.010, 1e-3)], 10, False)
            for s in (-1, 1): self.letters('V12', 0.060, lambda p, s=s: (np.array([s * 0.235 + p[0], y + 0.062 - 0.30 * s * p[0], zc - p[1]]), np.array([0, 1.0, 0])), 'badge', 'shell', 0.003, sides=False)
        # louvres
        zs = np.linspace(1.34, z1 - 0.02, 6)
        n = 7 if not far else 3
        for z in zs:
            w = self.cover_x(z)
            xs = np.linspace(0, w, n)
            P = np.array([[x, self.deck_y(x, z), z] for x in xs])
            self.m.add('shell', 'trim', *top_up(sweep(P, (np.tile([0, 0, 1.0], (n, 1)), np.tile([0, 1.0, 0], (n, 1))), [(-0.040, -0.014), (-0.036, -0.004), (0.036, 0.018), (0.040, 0.012), (0.034, 0.006), (-0.034, -0.016)], sharp=(1, 2, 4)), 3 * n), prio=1)
        self.upright('shell', 'trim', [(1.30, self.deck_y(0, 1.30) - 0.03), (z1 + 0.05, self.deck_y(0, z1) - 0.03), (z1 + 0.05, self.deck_y(0, z1) + 0.008), (1.30, self.deck_y(0, 1.30) + 0.008)], 0.0, 0.030, False)
        # lamps: a bracket that follows the edge of the panel, a blade inside it
        self.light_line([(0.500, 0.812), (0.660, 0.812), (0.812, 0.812), (0.852, 0.802), (0.880, 0.774), (0.882, 0.715), (0.878, 0.660), (0.850, 0.638), (0.700, 0.594), (0.580, 0.594)], 0.0115, 'tail', 0.014, False, n=6)
        self.light_line([(0.560, 0.708), (0.700, 0.708), (0.836, 0.708)], [0.006, 0.0135, 0.0135], 'tail', 0.024, False, n=6)
        P = self.on_rear(0.78, 0.715)[0]
        self.anchors['taillights'] += [[P[0], P[1], P[2]], [-P[0], P[1], P[2]]]
        self.box('shell', 'reverse', (0.10, 0.018, 0.012), self.on_rear(0.62, 0.650)[0] + [0, 0, -0.030], 0.004, seg=0)
        self.slats((0.605, 0.640, 0.675, 0.710, 0.745, 0.780, 0.812), 0, 0.46, cls='trim', depth=0.02, h=0.004, out=0.032, front=False)
        self.front_word('TEMPESTA', 0.060, 0.712, False, wide=1.2, space=1.3, thick=0.004)
        if not far:
            z = self.rails[0].zr
            for x in (0.36, 0.52, 0.68): self.upright('bumperR', 'trim', [(z - 0.16, 0.190), (z + 0.16, 0.225), (z + 0.270, 0.330), (z + 0.235, 0.395), (z - 0.16, 0.30)], x, 0.014)

    MIRROR = dict(z=-0.72, y=0.850, size=(0.185, 0.070, 0.110), out=0.170)
    EXH = []

    def exhausts(self):
        """Four pipes in a row in the middle, stepped out."""
        z = self.on_rear(0.05, 0.40)[0][2] + 0.060
        self.EXH = [dict(x=0.052, y=0.405, r=0.043, cls='exhaust', z=z + 0.03), dict(x=0.152, y=0.405, r=0.043, cls='exhaust', z=z)]
        super().exhausts()

    PLATE_AT = dict(y=0.540, panel='bumperR')
    KIT = dict(lip=0.055, skirt=0.032, diff=(0.58, 0.40), lipcls='carbon', over=0.045, reach=0.10, canard=True)

    def spoilers(self):
        self.tail_spoilers(((1, 0.05, 0.026), (2, 0.12, 0.080)))
        foot = lambda x, z: np.array([x, self.deck_y(x, min(z, 2.20)), min(z, 2.20)])
        self.wing('spoiler3', 2.18, 1.075, 0.92, 0.30, 0.09, [(0.62, -0.06, 0.26, 0.20)], (0.15, 0.0), 'paint', foot=foot, post_cls='paint', drop=-0.03, sweep_z=0.10, thick=0.09)
        self.wing('spoiler4', 2.20, 1.250, 0.96, 0.34, 0.13, [(0.60, -0.10, 0.24, 0.13)], (0.27, 0.04), 'carbon', foot=foot, post_cls='carbon', second=True)

    def hood_poly(self): return super().hood_poly(x_max=0.485)
    hood_bumps = {1: [], 2: []}

    def hood_cuts(self, k):
        if k == 1: return self.folds() + [Cut(rpoly([(0.070, -1.80, 0.015), (0.150, -1.80, 0.015), (0.250, -1.50, 0.02), (0.070, -1.50, 0.015)]), cls='grille', depth=0.040, only='hood1', wallcls='trim', roll=0.006)]
        return self.folds() + [Cut(rpoly([(0.05, z, 0.008), (0.17 + 0.26 * (z + 1.85), z, 0.008), (0.18 + 0.26 * (z + 1.85), z + 0.032, 0.008), (0.05, z + 0.032, 0.008)]), cls='gap', depth=0.025, only='hood2', wallcls='trim', roll=0.004) for z in (-1.85, -1.77, -1.69, -1.61, -1.53)]


class Leviathan(Best, Car):
    """Two thousand horsepower: chopped roof, nose down and tail up over huge rear tyres, a blower as high as the roof, pipes through
    the front wings, a jaw full of steel."""
    name = 'ironside-leviathan'
    L, W, H, WB, R = 5.08, 2.08, 1.26, 3.00, 0.360
    REAR_WHEEL = 1.20
    TYRE = 0.285
    ARCH = 0.040
    FLARE = (0.030, 0.13)
    RING = 0.043
    STRETCH = 5
    ROUNDEL = (0.13, 0.640, 0.165)
    ROOF_Z = 0.34
    HOOD_END = -0.65
    HANDLE = 'trim'
    COLORS = dict(seat='#22232a', seat2='#c8452e', exhaust='#8a8790', accent='#c8452e')
    WELL = 0.52

    def spec(self):
        hw = Line([(-2.46, 0.910), (-1.50, 0.978, 0.35), (-0.30, 0.918, 0.4), (0.50, 0.930, 0.3), (1.50, 1.022, 0.3), (2.46, 0.975)], 0.35)
        yb = Line([(-2.46, 0.205), (-1.95, 0.165, 0.2), (0.9, 0.180), (1.92, 0.225, 0.1), (2.46, 0.500)], 0.2)
        yt = Line([(-2.46, 0.735), (-2.18, 0.800, 0.12), (-1.40, 0.862, 0.5), (-0.20, 0.892, 0.4), (0.55, 0.930, 0.3), (1.35, 1.052, 0.35), (2.05, 1.040, 0.2), (2.46, 1.070)], 0.35)
        self.yt = yt
        fold = Line([(-2.46, 0.640), (-1.50, 0.735, 0.4), (0.10, 0.690, 0.4), (1.50, 0.905, 0.4), (2.46, 0.880)], 0.35)
        self.fold = fold
        waist = lambda z: 0.060 * smooth(-1.05, -0.60, z) * (1 - smooth(0.45, 0.95, z))
        A = Rail(-2.46, 2.46, hw, fold, 0.17, 0.05, (0.15, 0.20), (0.13, 0.16), 1.35, 2.5)
        self.rails = [
            A.variant(0.140, 0.120, 0.095, yb),
            A.variant(0.075, 0.050, 0.026, yb.shift(0.085)),
            A.variant(0.050, 0.022, lambda z: 0.008 + waist(z), lambda z: fold(z) - 0.215),
            A,
            A.variant(-0.012, 0.000, 0.026, lambda z: yt(z) - 0.052),
            A.variant(0.024, 0.026, 0.066, yt),
            A.variant(0.120, 0.100, 0.170, yt.shift(0.004)),
        ]
        self.radii = [0, 0.028, (0.06, 0.020, 0.05), (0.018, 0.014, 0.02), 0.020, 0.024, 0]
        self.ref = 3
        self.crown = Line([(-2.46, 0.020), (-1.2, 0.045, 0.5), (-0.5, 0.030), (0.8, 0.010), (2.46, 0.000)], 0.4)
        self.ramp = (0.4, 0.3)
        # raised centre that carries the blower
        self.bumps = [lambda x, z: 0.042 * smooth(-0.032, 0.032, self.spine(z) - np.abs(x)) * smooth(-2.20, -1.80, z) * (1 - smooth(-0.70, -0.20, z))]
        self.feature_lines = [[(self.spine(z) + d, z) for z in (-2.10, -0.72)] for d in (-0.032, -0.012, 0.012, 0.032)]
        ghw = lambda z: hw(z) - 0.150 - 0.15 * smooth(0.7, 1.7, z)
        ry = Line([(-0.10, 1.196), (0.30, 1.238), (0.85, 1.214)], 0.3)
        rw = Line([(-0.1, 0.585), (0.3, 0.605), (0.9, 0.565)], 0.3)
        base = Rail(-0.68, 1.66, ghw, 0, 0.17, 0.08, (0.15, 0.18), (0.14, 0.18))
        mid = Rail(-0.42, 1.28, lambda z: (ghw(z) + rw(z)) / 2 + 0.012, Line([(-0.4, 1.050), (0.5, 1.080), (1.4, 1.130)], 0.3), 0.13, 0.06, (0.14, 0.17), (0.13, 0.16))
        top = Rail(-0.12, 0.84, rw, ry, 0.09, 0.05, (0.13, 0.14), (0.12, 0.14))
        inn = top.variant(0.08, 0.07, 0.08, ry.shift(0.014))
        self.gh_rails = [base, mid, top, inn]
        self.gh_radii = [0, 0.35, 0.040, 0]
        self.roof_crown = 0.012
        self.HOOD = dict(front=0.050, side=0.045, rear=0.055)

    def spine(self, z): return 0.270 + 0.070 * (z + 2.1)

    seat_z, seat_x, seat_y, seat_back = 0.36, 0.38, 0.25, 0.47
    DASH = dict(z=-0.30, y=0.90)
    dash_w, cabin_end = 1.40, 1.02
    BLOWER_Z = -1.16

    def side_cuts(self):
        return [
            self.door_cuts(-0.46, 0.76, 0.320, 0.05, 0.03, 0.03),
            Cut(self.side([(-1.045, 0.350, 0.02), (-0.560, 0.350, 0.02), (-0.545, 0.500, 0.02), (-1.020, 0.540, 0.02)]), cls='gap', depth=0.060, wallcls='trim', roll=0.006),
            Cut(self.ty([(self.tz(-1.10), 0.285), (self.tz(1.04), 0.300), (self.tz(1.04), 0.0), (self.tz(-1.10), 0.0)]), cls='trim'),
            # gills on the hip
            *[Cut(self.side([(0.840 + i * 0.055, 0.760 + i * 0.016, 0.008), (0.866 + i * 0.055, 0.762 + i * 0.016, 0.008), (0.896 + i * 0.055, 0.880 + i * 0.016, 0.008), (0.870 + i * 0.055, 0.878 + i * 0.016, 0.008)]), cls='gap', depth=0.016) for i in range(3)],
        ]

    JAW = [(0.560, 0.262, 0.03), (0.800, 0.335, 0.05), (0.862, 0.540, 0.03), (0.480, 0.500, 0.05)]

    def front_cuts(self):
        return [
            self.bumper_cut(True, [(-0.5, 0.548), (0.8, 0.548), (1.2, 0.588), (self.tz(-1.2), 0.600), (self.tz(-1.2), 0.0), (-0.5, 0.0)]),
            Cut(self.front([(-0.3, 0.262)] + self.JAW + [(-0.3, 0.492)]), cls='gap', depth=0.110, wallcls='trim', roll=0.008),
            # eyes under the brow, joined by a slot
            Cut(self.front([(-0.3, 0.580), (0.420, 0.590, 0.03), (0.860, 0.622, 0.015), (0.878, 0.712, 0.020), (0.520, 0.656, 0.05), (-0.3, 0.622)]), cls='housing', depth=0.060, wallcls='gap', roll=0.005),
        ]

    def rear_cuts(self):
        return [
            self.bumper_cut(False, [(self.tz(1.2), 0.745), (3.5, 0.745), (5.5, 0.745), (5.5, 0.0), (self.tz(1.2), 0.0)]),
            Cut(self.rear([(-0.3, 0.785), (0.840, 0.785, 0.025), (0.905, 0.940, 0.03), (0.880, 0.985, 0.03), (-0.3, 0.985)]), cls='housing', depth=0.040, wallcls='gap', roll=0.005),
            Cut(self.rear([(-0.3, 0.10), (0.800, 0.10), (0.720, 0.590, 0.05), (-0.3, 0.615)]), cls='trim'),
        ]

    def hole(self, only):
        z = self.BLOWER_Z
        return Cut(rpoly([(-0.3, z - 0.300), (0.185, z - 0.300, 0.04), (0.185, z + 0.270, 0.04), (-0.3, z + 0.270)]), cls='gap', depth=0.050, wallcls='trim', roll=0.006, only=only)

    def top_cuts(self): return self.folds() + [self.hole('hood0'), ledge(self)]

    def windows(self):
        ka, kb = 0.20, 1.66
        self.door_gh = self.gk([(-0.44, -0.2), (('t', 1.70), 1.78, 0.03), (0.715, 1.78, 0.02), (0.790, -0.2)])
        return [
            ('glass', self.gk([(('t', -1), 0.12), (('t', 1.42), 0.12, 0.04), (('t', 1.43), 1.69, 0.04), (('t', -1), 1.69)]), 0.016),
            ('glassdoorR', self.gk([(('t', 1.88), ka, 0.02), (('t', 1.83), kb, 0.04), (0.670, kb, 0.02), (0.730, ka, 0.02)]), 0.013),
            ('glass', self.gk([(('t', 3.76), 0.22, 0.04), (('t', 3.72), 1.62, 0.04), (('t', 6), 1.62), (('t', 6), 0.22)]), 0.016),
        ]

    def make_bolts(self, part, z, r, n, a0, a1):
        """Bolt heads around a wheel arch."""
        if Detail.lod: return
        R = self.axle(z)[0]
        for a in np.linspace(a0, a1, n):
            P, N = self.on_side(z + r * math.cos(a), R + r * math.sin(a))
            self.dome(part, 'chrome', P + N * 0.002, N, 0.011, 0.007, 7, rings=2)

    def side_details(self):
        far = Detail.lod
        self.pull_handle(0.58, 0.790, cls='trim')
        self.arch_lip('trim', 0.012, 0.034)
        self.make_bolts('shell', self.za[1], self.axle(self.za[1])[1] + 0.070, 9, 0.30, math.pi - 0.30)
        # four pipes a side, up and out
        m = 7 if not far else 4
        for i in range(4):
            z = -1.000 + i * 0.118
            q = curve([(0.840, 0.415, z), (0.935, 0.425, z + 0.010), (0.985, 0.490, z + 0.050), (1.000, 0.590, z + 0.105), (1.006, 0.665, z + 0.150)], m)
            self.m.add('shell', 'exhaust', *tube(q, 0.033, 8 if not far else 5, caps=False), prio=1)
            if far: continue
            a = q[-1] - q[-2]; a /= np.linalg.norm(a)
            self.ring('shell', 'exhaust', q[-1], a, [(-0.002, 0.033), (0.003, 0.031), (0.0, 0.027), (-0.012, 0.026)], 12)
            self.ring('shell', 'gap', q[-1], a, [(-0.012, 0.026), (-0.050, 0.025), (-0.051, 1e-4)], 10)
        P, O = self.bottom_path(self.tz(-1.02), self.tz(0.94), 10 if not far else 3)
        self.blade('shell', P, O, [(-0.02, -0.014), (0.056, -0.014), (0.062, 0.004), (0.036, 0.030), (-0.01, 0.055)], 'trim', sharp=(1, 2), prio=1)
        if not far: self.side_word('LEVIATHAN', 0.058, 0.10, 0.420, wide=1.25, space=1.25, part='doorR', cls='badge', thick=0.003, sides=False)

    def front_details(self):
        far = Detail.lod
        self.bulkhead(True, 0.24, 0.55, 0.58, 0.28)
        # steel teeth
        for i in range(6):
            x = 0.055 + i * 0.118
            y0, y1 = 0.268 + 0.30 * max(0, x - 0.52), 0.500 + 0.06 * max(0, x - 0.40)
            a, b = self.on_front(x, y0)[0], self.on_front(x + 0.022, y1)[0]
            c = (a + b) / 2 + [0, 0, 0.058]
            self.box('bumperF', 'exhaust', (0.034, y1 - y0 + 0.03, 0.050), c, 0.006, rotm('x', -math.atan2(a[2] - b[2], y1 - y0)) @ rotm('z', -0.09) @ rotm('y', -0.20 - 0.35 * x), 0)
        for i, (x, y, r) in enumerate(((0.790, 0.655, 0.036), (0.690, 0.638, 0.031))):
            P, N = self.on_front(x, y)
            c = P + [0, 0, 0.036]
            self.lens(c, (0.12, 0.02, -1), r, halo='drl' if i == 0 else None)
            if i == 0: self.anchors['headlights'] += [[c[0], c[1], c[2] - 0.06], [-c[0], c[1], c[2] - 0.06]]
        self.light_line([(0.560, 0.612), (0.700, 0.622), (0.850, 0.640)], 0.0050, sink=0.045)
        self.slats((0.600,), 0, 0.50, cls='trim', depth=0.03, h=0.0045, out=0.024)
        self.front_word('IRONSIDE', 0.050, 0.690, wide=1.35, space=1.5, cls='chrome')
        P, O = self.bottom_path(0, 1.95, 20 if not far else 7)
        self.blade('bumperF', P, O, [(-0.10, -0.018), (0.052, -0.018), (0.058, -0.010), (0.050, 0.002), (0.0, 0.022)], 'trim', sharp=(1, 3), prio=1)
        self.supercharger(self.deck_y(0.19, self.BLOWER_Z) - 0.045, self.BLOWER_Z)

    def supercharger(self, y, z):
        """Twin screw blower with a three barrel hat, belt drive in front."""
        far = Detail.lod
        b = lambda cls, size, c, r=0.012, seg=1, rot=None, tp=None: self.box('shell', cls, size, np.array([0, y, z]) + c, r, rot, seg, False, 1, tp)
        b('trim', (0.30, 0.06, 0.48), (0, 0.020, 0), 0.010)
        b('disc', (0.22, 0.26, 0.40), (0, -0.140, 0), 0.010, 0)
        b('chrome', (0.330, 0.130, 0.420), (0, 0.105, 0.010), 0.045, 1)
        if not far:
            for i in range(7): b('disc', (0.338, 0.100, 0.012), (0, 0.105, -0.150 + i * 0.053), 0.003, 0)
            b('disc', (0.250, 0.012, 0.400), (0, 0.172, 0.010), 0.004, 0)
        b('trim', (0.230, 0.045, 0.300), (0, 0.190, 0.0), 0.010)
        # hat: wide mouth in front, falls away to the back
        flat = lambda p: np.stack([p[:, 0] * (1 - 0.70 * np.clip(p[:, 2] + 0.10, 0, 1)), np.where(p[:, 1] > 0, p[:, 1] * (1 - 1.9 * np.clip(p[:, 2] + 0.08, 0, 1)), p[:, 1]), p[:, 2] + 0.22 * p[:, 1]], 1)
        b('chrome', (0.480, 0.150, 0.340), (0, 0.285, -0.020), 0.050, 2, None, flat)
        for x in (-0.148, 0.0, 0.148):
            c = np.array([x, y + 0.285, z - 0.196])
            self.ring('shell', 'accent', c, (0, 0, -1), [(-0.03, 0.066), (0.010, 0.066), (0.014, 0.060), (0.0, 0.055)], 18, False)
            self.ring('shell', 'gap', c, (0, 0, -1), [(0.004, 0.056), (0.003, 1e-3)], 14, False)
            if not far: b('chrome', (0.104, 0.005, 0.016), c - [0, y, z] + [0, 0, -0.006], 0.001, 0, rotm('x', 0.5))
        # belt
        zb = z - 0.285
        for cy, r in ((0.115, 0.082), (-0.120, 0.066)):
            self.ring('shell', 'chrome', (0, y + cy, zb), (0, 0, -1), [(-0.040, r), (0.036, r), (0.040, r * 0.9), (0.020, r * 0.8), (0.020, r * 0.35), (0.034, r * 0.3), (0.034, 1e-3)], 20, False)
        a = np.concatenate([np.linspace(0, math.pi, 9), np.linspace(math.pi, 2 * math.pi, 9)])
        P = np.array([[(0.090 if i < 9 else 0.074) * math.cos(v), y + (0.115 if i < 9 else -0.120) + (0.090 if i < 9 else 0.074) * math.sin(v), zb] for i, v in enumerate(a)])
        T = np.roll(P, -1, 0) - np.roll(P, 1, 0); T /= np.linalg.norm(T, axis=1, keepdims=True)
        A = np.stack([T[:, 1], -T[:, 0], 0 * a], 1)
        Q, N, F = sweep(P, (A, np.tile([0, 0, 1.0], (len(a), 1))), [(-0.004, -0.030), (0.005, -0.030), (0.005, 0.030), (-0.004, 0.030)], closed=True, sharp=(1, 2))
        self.m.add('shell', 'rubber', *fix_winding(Q, N if ((Q - [0, y, zb]) * N).sum() > 0 else -N, F), False, 1)
        if far: return
        for s in (-1, 1): self.m.add('shell', 'accent', *tube(curve([(s * 0.13, y + 0.215, z + 0.17), (s * 0.20, y + 0.20, z + 0.20), (s * 0.215, y + 0.10, z + 0.16), (s * 0.20, y + 0.0, z + 0.12)], 8), 0.010, 6), False, 1)

    def rear_details(self):
        far = Detail.lod
        self.bulkhead(False, 0.40, 0.74, 0.60, 0.22)
        # the jaw again, in light
        for i in range(5):
            x = 0.385 + i * 0.100
            P, N = self.on_rear(x, 0.885)
            self.box('shell', 'tail', (0.066, 0.140, 0.030), P + [0, 0, -0.022], 0.010, rotm('z', -0.10), 0)
            if i == 3: self.anchors['taillights'] += [[P[0], P[1], P[2]], [-P[0], P[1], P[2]]]
        self.box('shell', 'reverse', (0.050, 0.100, 0.020), self.on_rear(0.300, 0.885)[0] + [0, 0, -0.026], 0.008, rotm('z', -0.10), 0)
        if not far: self.front_word('LEVIATHAN', 0.052, 0.880, False, wide=1.2, space=1.35, cls='chrome')
        # diff and axle tubes, seen between the tyres
        self.ring('shell', 'disc', (0, 0.420, 1.640), (0, 0, 1), [(-0.10, 0.135), (0.06, 0.130), (0.110, 0.095), (0.125, 1e-3)], 18, False)
        if not far:
            for x in (0.33, 0.55): self.upright('bumperR', 'trim', [(2.24, 0.430), (2.40, 0.450), (2.445, 0.580), (2.24, 0.580)], x, 0.014)

    MIRROR = dict(z=-0.26, y=1.000, size=(0.160, 0.095, 0.095), out=0.075)
    EXH = []

    def exhausts(self):
        for i in (1, 3): self.anchors['exhausts'] += [[s * 1.006, 0.690, -0.850 + i * 0.118] for s in (1, -1)]

    PLATE_AT = dict(y=0.545, panel='bumperR')
    KIT = dict(lip=0.055, skirt=0.030, diff=(0.50, 0.26), lipcls='trim', over=0.040, reach=0.12, canard=True)

    def cabin(self):
        super().cabin()
        self.cage(0.66, 0.560, 1.165)

    def spoilers(self):
        self.tail_spoilers(((1, 0.05, 0.030), (2, 0.13, 0.090)))
        foot = lambda x, z: np.array([x, self.deck_y(x, min(z, 2.32)), min(z, 2.32)])
        self.wing('spoiler3', 2.28, 1.270, 0.82, 0.30, 0.10, [(0.66, -0.06, 0.28, 0.22)], (0.16, 0.0), 'paint', foot=foot, post_cls='paint')
        self.wing('spoiler4', 2.30, 1.480, 0.94, 0.38, 0.14, [(0.50, -0.12, 0.26, 0.14)], (0.30, 0.04), 'carbon', foot=foot, post_cls='trim', second=True)

    hood_bumps = {1: [], 2: []}

    def hood_cuts(self, k):
        n = 'hood%d' % k
        if k == 1: return self.folds() + [self.hole(n)] + [Cut(rpoly([(0.400, z, 0.012), (0.600, z + 0.040, 0.012), (0.600, z + 0.085, 0.012), (0.400, z + 0.045, 0.012)]), cls='gap', depth=0.024, only=n, wallcls='trim', roll=0.004) for z in (-1.42, -1.30, -1.18, -1.06)]
        return self.folds() + [self.hole(n)]
