"""Everything built out of the six playable cars: new body types (estate, pickup, roadster), exchangeable faces, the
'coming soon' cars and the police."""
from cars_a import *


class Faces:
    """Front and rear ends in relative coordinates, so any body can wear any face.
    FRONT = (lamps, grille, lower intake), REAR = lamps."""
    FRONT = ('slim', 'slot', 'mouth')
    REAR = 'slim'
    SPLIT = 0.50                # height of the bumper seam
    BUMPER_CLS = None

    def _frame(self, front):
        r = self.rails
        z = r[2](np.array([0.5 if front else 4.5]))[0, 2]
        yb = float(r[0].y(z))
        yt = float(r[-2](np.array([1.0 if front else 4.0]))[0, 1])
        x = float(r[2](np.array([1.45 if front else 3.55]))[0, 0])
        return x, yb, yt - 0.03

    def ff(self, u, w): x, a, b = self._frame(True); return (u * x if u >= 0 else -0.3, a + (b - a) * w)
    def rf(self, u, w): x, a, b = self._frame(False); return (u * x if u >= 0 else -0.3, a + (b - a) * w)

    def fpoly(self, pts, front=True):
        f = self.ff if front else self.rf
        q = [f(p[0], p[1]) + (p[2] if len(p) > 2 else 0,) for p in pts]
        return self.front(q) if front else self.rear(q)

    def seam(self, front):
        x, a, b = self._frame(front)
        y = a + (b - a) * self.SPLIT
        t = self.tz(self.za[0] + 0.1) if front else self.tz(self.za[1] - 0.1)
        kw = dict(cls=self.BUMPER_CLS) if self.BUMPER_CLS else {}
        if front: return self.bumper_cut(True, [(-0.5, y), (1.0, y), (t, y + 0.02), (t, 0.0), (-0.5, 0.0)], **kw)
        return self.bumper_cut(False, [(t, y + 0.02), (4.0, y), (5.5, y), (5.5, 0.0), (t, 0.0)], **kw)

    def front_cuts(self):
        lamps, grille, low = self.FRONT
        c = [self.seam(True)]
        S = self.SPLIT
        inlay = lambda p, cls='grille', d=0.045, w='trim', r=0.006: c.append(Cut(self.fpoly(p), cls=cls, depth=d, wallcls=w, roll=r))
        if low == 'mouth': inlay([(-1, 0.17), (0.52, 0.17, 0.03), (0.60, S - 0.10, 0.04), (-1, S - 0.08)])
        if low == 'slot': inlay([(-1, 0.18), (0.56, 0.18, 0.02), (0.60, S * 0.62, 0.02), (-1, S * 0.62)], d=0.035)
        if low == 'ducts':
            inlay([(-1, 0.16), (0.42, 0.16, 0.02), (0.48, S * 0.72, 0.03), (-1, S * 0.74)], d=0.06)
            inlay([(0.56, 0.16, 0.03), (0.92, 0.18, 0.03), (0.90, S - 0.06, 0.04), (0.64, S * 0.78, 0.04)], d=0.07)
        if grille == 'slats': inlay([(-1, S + 0.10), (0.52, S + 0.10, 0.02), (0.54, 0.88, 0.02), (-1, 0.89)], d=0.035)
        if grille == 'wide': inlay([(-1, S + 0.08), (0.96, S + 0.08, 0.03), (0.965, 0.90, 0.03), (-1, 0.91)], d=0.05, w='grille')
        if grille == 'slot': inlay([(-1, S + 0.13), (0.40, S + 0.14, 0.015), (0.44, S + 0.24, 0.015), (-1, S + 0.25)], d=0.03, w='gap')
        if grille == 'shield':
            c.append(Cut(self.fpoly([(-1, 0.26), (0.30, 0.26, 0.05), (0.40, 0.92, 0.04), (-1, 0.93)]), cls='chrome'))
            inlay([(-1, 0.295), (0.27, 0.295, 0.05), (0.365, 0.89, 0.04), (-1, 0.90)], d=0.04, w='gap')
        L = lambda p, d=0.03: c.append(Cut(self.fpoly(p), cls='housing', depth=d, wallcls='gap', roll=0.004))
        if lamps == 'slim': L([(0.58, S + 0.17, 0.02), (0.95, S + 0.22, 0.03), (0.97, 0.92, 0.03), (0.88, 0.92, 0.03), (0.56, S + 0.32, 0.02)])
        if lamps == 'blade': L([(0.52, S + 0.20, 0.012), (0.965, S + 0.30, 0.02), (0.975, S + 0.46, 0.02), (0.54, S + 0.30, 0.012)])
        if lamps == 'claw':
            L([(0.62, S + 0.10, 0.02), (0.95, S + 0.16, 0.03), (0.955, S + 0.27, 0.02), (0.66, S + 0.20, 0.02)])
            L([(0.66, S + 0.27, 0.02), (0.955, S + 0.335, 0.02), (0.95, S + 0.45, 0.03), (0.72, S + 0.37, 0.02)])
        if lamps == 'bar': L([(-1, S + 0.20), (0.965, S + 0.22, 0.02), (0.965, S + 0.36, 0.02), (-1, S + 0.32)], 0.018)
        if lamps == 'square' and grille != 'wide': L([(0.60, S + 0.08, 0.02), (0.965, S + 0.08, 0.03), (0.965, 0.90, 0.03), (0.60, 0.90, 0.02)], 0.015)
        if lamps in ('square', 'square2'):
            for a, b in ((0.62, 0.775), (0.79, 0.945)) if lamps == 'square2' else ((0.62, 0.945),):
                c.append(Cut(self.fpoly([(a, S + 0.13, 0.01), (b, S + 0.13, 0.015), (b, 0.86, 0.015), (a, 0.86, 0.01)]), cls='head', depth=0.004, wallcls='chrome'))
        if lamps == 'popup':
            c.append(Cut(self.fpoly([(0.62, S + 0.12, 0.015), (0.94, S + 0.13, 0.015), (0.94, S + 0.24, 0.015), (0.62, S + 0.23, 0.015)]), cls='amber', depth=0.004, wallcls='trim'))
        return c

    def front_details(self):
        lamps, grille, low = self.FRONT
        S = self.SPLIT
        x, a, b = self._frame(True)
        h = b - a
        def head(c): self.anchors['headlights'] += [[c[0], c[1], c[2] - 0.05], [-c[0], c[1], c[2] - 0.05]]
        def lens(u, w, r, sink=0.012):
            X, Y = self.ff(u, w)
            return self.projector(X, Y, r, sink=sink, axis=(0.1, 0.08, -1))
        def bar(p, r=0.0055, cls='drl', off=0.012):
            q = [self.on_front(*self.ff(max(u, 1e-3), w)) for u, w in p]
            P = np.array([v - n * off for v, n in q])
            if p[0][0] == 0: P[0, 0] = 0
            self.m.add('shell', cls, *tube(P, r, 5), prio=1)
        if lamps == 'round':
            r = min(0.098, 0.17 * h)
            c = lens(0.80, (S + 0.98) / 2, r, 0.0); head(c)
        if lamps == 'quad':
            r = min(0.072, 0.135 * h)
            c = lens(0.87, (S + 0.98) / 2, r, 0.030); head(c); lens(0.68, (S + 0.98) / 2, r * 0.88, 0.030)
        if lamps == 'slim':
            c = lens(0.86, S + 0.30, 0.036 * h / 0.5); head(c); lens(0.73, S + 0.265, 0.028 * h / 0.5)
            bar([(0.60 + i * 0.05, S + 0.19 + i * 0.007) for i in range(7)])
        if lamps == 'blade':
            bar([(0.55 + i * 0.058, S + 0.225 + i * 0.0125) for i in range(8)], 0.006)
            c = lens(0.90, S + 0.335, 0.022); head(c); lens(0.80, S + 0.305, 0.019)
        if lamps == 'claw':
            for w in (S + 0.17, S + 0.335):
                bar([(0.67 + i * 0.05, w + i * 0.012 - 0.03) for i in range(6)], 0.0055)
                c = lens(0.88, w + 0.022, 0.024)
            head(c)
        if lamps == 'bar':
            bar([(i * 0.119, S + 0.255 + 0.02 * (i / 8)) for i in range(9)], 0.007, off=0.006)
            c = lens(0.88, S + 0.28, 0.020); head(c)
        if lamps in ('square', 'square2'): head(self.on_front(*self.ff(0.78, S + 0.24))[0])
        n = 6
        if grille == 'slats': self.slats([self.ff(0, w)[1] for w in np.linspace(S + 0.15, 0.84, 5)], 0, self.ff(0.50, 0)[0], cls='trim', depth=0.018, h=0.005, out=0.010)
        if grille == 'wide': self.slats([self.ff(0, w)[1] for w in np.linspace(S + 0.16, 0.83, 4)], 0, self.ff(0.56, 0)[0], cls='chrome', depth=0.018, h=0.004, out=0.020)
        if grille == 'shield' and not Detail.lod:
            for u in np.linspace(0.05, 0.27, 5):
                P = np.array([self.on_front(*self.ff(u, w))[0] for w in np.linspace(0.32, 0.86, 5)])
                self.m.add('shell', 'chrome', *tube(P + [0, 0, 0.012], 0.005, 5), prio=1)
        if low == 'mouth': self.slats([self.ff(0, w)[1] for w in np.linspace(0.235, S - 0.17, 3)], 0, self.ff(0.50, 0)[0], 'bumperF', depth=0.018, h=0.005, out=0.022)
        P, N = self.on_front(0.0005, self.ff(0, S + 0.19 if grille in ('none', 'slot') else (S + 0.97) / 2)[1])
        if lamps != 'bar': self.dome('shell', 'badge', P + [0, 0, 0.004 if grille != 'shield' else 0.0], (0, 0.12, -1), 0.034, 0.012, 18, mirror=False)

    def rear_cuts(self):
        c = [self.seam(False)]
        S = self.SPLIT
        st = self.REAR
        def add(p, cls, d=0.003, w='taildark', r=0.003): c.append(Cut(self.fpoly(p, False), cls=cls, depth=d, wallcls=w, roll=r))
        if st == 'slim':
            add([(0.50, S + 0.18, 0.02), (0.955, S + 0.16, 0.03), (0.955, S + 0.38, 0.03), (0.47, S + 0.36, 0.02)], 'housing', 0.008, 'gap')
            add([(0.52, S + 0.275, 0.01), (0.94, S + 0.27, 0.02), (0.94, S + 0.36, 0.02), (0.50, S + 0.34, 0.01)], 'tail')
            add([(0.70, S + 0.185, 0.01), (0.94, S + 0.178, 0.02), (0.94, S + 0.25, 0.01), (0.70, S + 0.255, 0.01)], 'tail')
            add([(0.54, S + 0.19, 0.01), (0.68, S + 0.187, 0.01), (0.68, S + 0.255, 0.01), (0.53, S + 0.26, 0.01)], 'reverse')
        if st == 'blocks':
            add([(0.66, S + 0.08, 0.02), (0.96, S + 0.08, 0.02), (0.955, 0.90, 0.02), (0.66, 0.90, 0.02)], 'housing', 0.004, 'gap')
            add([(0.68, S + 0.24, 0.012), (0.945, S + 0.24, 0.012), (0.94, 0.875, 0.015), (0.68, 0.875, 0.012)], 'tail', -0.002)
            add([(0.68, S + 0.105, 0.01), (0.805, S + 0.105, 0.01), (0.805, S + 0.215, 0.01), (0.68, S + 0.215, 0.01)], 'reverse', -0.002, 'trim')
            add([(0.82, S + 0.105, 0.01), (0.945, S + 0.105, 0.01), (0.945, S + 0.215, 0.01), (0.82, S + 0.215, 0.01)], 'amber', -0.002, 'trim')
        if st == 'tower':
            add([(0.80, S + 0.02, 0.02), (0.97, S + 0.02, 0.02), (0.965, 0.96, 0.02), (0.80, 0.96, 0.02)], 'housing', 0.004, 'gap')
            for i, cl in enumerate(('reverse', 'amber', 'tail', 'tail')):
                w = S + 0.045 + i * (0.90 - S) / 4
                add([(0.815, w, 0.008), (0.955, w, 0.008), (0.955, w + (0.80 - S) / 4, 0.008), (0.815, w + (0.80 - S) / 4, 0.008)], cl, -0.002)
        if st in ('bar', 'panel', 'round'):
            top = 0.90 if st != 'bar' else S + 0.32
            add([(-1, S + 0.10), (0.95, S + 0.10, 0.03), (0.95, top, 0.03), (-1, top)], 'housing', 0.016, 'gap', 0.005)
        if st == 'bar': add([(-1, S + 0.165), (0.93, S + 0.165, 0.015), (0.93, S + 0.255, 0.015), (-1, S + 0.255)], 'tail', 0.010)
        if st == 'panel':
            for a, b in ((0.42, 0.665), (0.68, 0.925)): add([(a, S + 0.15, 0.01), (b, S + 0.15, 0.012), (b, 0.85, 0.012), (a, 0.85, 0.01)], 'tail', 0.004)
        if self.DOORS != 9 and getattr(self, 'BOOT', True):
            c.append(Cut(self.fpoly([(-1, S + 0.03), (0.44, S + 0.03, 0.03), (0.44, 1.5), (-1, 1.5)], False), panel='shell', gap=0.0034))
        return c

    def rear_details(self):
        S = self.SPLIT
        P = self.on_rear(*self.rf(0.80, S + 0.24))[0]
        self.anchors['taillights'] += [[P[0], P[1], P[2]], [-P[0], P[1], P[2]]]
        if self.REAR == 'round':
            x, a, b = self._frame(False)
            r = min(0.075, 0.15 * (b - a))
            for u in (0.84, 0.64):
                X, Y = self.rf(u, (S + 1.0) / 2)
                P, N = self.on_rear(X, Y)
                c = P - [0, 0, 0.004]
                self.ring('shell', 'chrome', c, (0.03, 0, 1), [(-0.02, r * 1.1), (0.008, r * 1.1), (0.010, r * 1.0), (0.002, r * 0.96)], 22)
                self.dome('shell', 'tail', c, (0.03, 0, 1), r * 0.97, 0.014, 22)


class Estate(Faces, RoofSpoilers, Raiden):
    """Long roof on the four-door platform."""
    name = 'car'
    REAR = 'tower'
    WING_Z = 1.92
    cabin_end = 2.05

    def spec(self):
        super().spec()
        hw = self.rails[2].hw
        yt = self.rails[4].y
        ghw = lambda z: hw(z) - 0.115
        ry = Line([(-0.3, 1.290), (0.30, 1.345), (1.2, 1.350), (2.1, 1.310)], 0.4)
        rw = Line([(-0.3, 0.575), (0.4, 0.61), (2.1, 0.575)], 0.3)
        base = Rail(-1.00, 2.185, ghw, 0, 0.19, 0.06, (0.17, 0.21), (0.15, 0.15))
        top = Rail(-0.27, 1.94, rw, ry, 0.10, 0.045, (0.14, 0.17), (0.14, 0.14))
        mid = Rail(-0.65, 2.10, lambda z: (ghw(z) + rw(z)) / 2 + 0.014, Line([(-0.7, 1.09), (0.4, 1.13), (2.2, 1.17)]), 0.145, 0.05, (0.155, 0.19), (0.145, 0.145))
        self.gh_rails = [base, mid, top, top.variant(0.08, 0.06, 0.08, ry.shift(0.020))]

    def windows(self):
        w = super().windows()
        ka, kb = 0.17, 1.70
        self.door2_gh = self.gk([(0.315, -0.2), (0.285, 1.78, 0.02), (1.10, 1.78, 0.03), (1.16, -0.2)])
        return [w[0], w[1],
                ('glass', self.gk([(0.36, ka, 0.02), (0.335, kb, 0.02), (1.04, kb, 0.03), (1.09, ka, 0.03)]), 0.014),
                ('glass', self.gk([(1.21, ka, 0.03), (1.16, kb, 0.03), (1.68, kb, 0.05), (1.86, ka, 0.05)]), 0.014),
                ('glass', self.gk([(('t', 3.72), 0.16, 0.05), (('t', 3.72), 1.68, 0.05), (('t', 6), 1.68), (('t', 6), 0.16)]), 0.018)]

    def details(self):
        super().details()
        # roof rails
        if Detail.lod: return
        z = np.linspace(-0.05, 1.70, 9)
        P = np.array([[0.505, self.roof_y(0.505, q) + 0.035 * min(1, 6 * min(q + 0.05, 1.70 - q) + 0.05), q] for q in z])
        self.m.add('shell', 'trim', *tube(P, 0.013, 6), prio=1)


class Pickup(Faces, Car):
    """Two-seat cab in front of an open bed."""
    name = 'car'
    L, W, H, WB, R = 5.10, 1.88, 1.68, 3.10, 0.375
    TYRE = 0.245
    ARCH = 0.055
    FLARE = (0.034, 0.10)
    FRONT = ('square', 'slats', 'slot')
    REAR = 'tower'
    ROUNDEL = (-0.05, 0.78, 0.23)
    ROOF_Z = 0.10
    HOOD_END = -1.0
    HANDLE = 'trim'
    BUMPER_CLS = 'trim'
    BOOT = False
    BED = (0.72, 2.40)
    seat_z, seat_x, seat_y, seat_back = 0.12, 0.40, 0.62, 0.50
    DASH = dict(z=-0.60, y=1.10)
    dash_w, cabin_end = 1.45, 0.45

    def spec(self):
        hw = Line([(-2.55, 0.85), (-1.8, 0.885, 0.5), (2.55, 0.875)], 0.5)
        yb = Line([(-2.55, 0.36), (-1.9, 0.32), (1.9, 0.33), (2.55, 0.40)], 0.3)
        yt = Line([(-2.55, 0.985), (-2.3, 1.03, 0.12), (-0.9, 1.09, 0.3), (2.55, 1.10)], 0.3)
        A = Rail(-2.55, 2.55, hw, Line([(-2.55, 0.68), (2.55, 0.70)]), 0.08, 0.02, (0.14, 0.18), (0.06, 0.08))
        self.rails = [
            A.variant(0.05, 0.03, 0.060, yb), A.variant(0.0, 0.0, 0.006, yb.shift(0.06)), A.variant(0, 0, 0),
            A.variant(0.006, 0.0, 0.008, yt.shift(-0.12)), A.variant(0.035, 0.0, 0.040, yt), A.variant(0.10, 0.05, 0.110, yt.shift(0.004)),
        ]
        self.radii = [0, 0.035, 0.05, 0.035, 0.035, 0]
        self.ref = 2
        self.crown = [(-2.55, 0.03), (-1.0, 0.045), (0.5, 0.01), (2.55, 0.0)]
        def dome(x, z):
            w = 0.36 + 0.08 * (z + 2.3)
            return 0.025 * smooth(-0.03, 0.03, w - x) * smooth(-2.4, -2.1, z) * (1 - smooth(-0.9, -0.3, z))
        self.bumps = [dome]
        self.feature_lines = [[(0.38 + d, -2.2), (0.36 + 0.08 * 1.2 + d, -1.1)] for d in (-0.03, 0, 0.03)]
        ghw = lambda z: hw(z) - 0.115
        ry = Line([(-0.4, 1.595), (0.0, 1.642), (0.45, 1.625)], 0.3)
        base = Rail(-1.12, 0.60, ghw, 0, 0.14, 0.03, (0.16, 0.16), (0.12, 0.10))
        top = Rail(-0.42, 0.44, 0.66, ry, 0.08, 0.03, (0.13, 0.13), (0.12, 0.10))
        mid = Rail(-0.79, 0.54, lambda z: (ghw(z) + 0.66) / 2 + 0.014, 1.36, 0.11, 0.03, (0.145, 0.145), (0.12, 0.10))
        self.gh_rails = [base, mid, top, top.variant(0.08, 0.06, 0.08, ry.shift(0.02))]
        self.gh_radii = [0, 0.3, 0.05, 0]
        self.roof_crown = 0.02
        self.HOOD = dict(front=0.02, side=0.03, rear=0.06)

    def side_cuts(self): return [self.door_cuts(-0.95, 0.30, 0.50, 0.07, 0.04, 0.0)]

    def top_cuts(self):
        a, b = self.BED
        w = 0.665
        return [Cut(rpoly([(-0.2, a), (w, a, 0.03), (w, b, 0.03), (-0.2, b)]), cls='liner', depth=0.44, wallcls='liner', roll=0.01)]

    def windows(self):
        ka, kb = 0.15, 1.70
        self.door_gh = self.gk([(-0.95, -0.2), (('t', 1.70), 1.78, 0.04), (0.285, 1.78, 0.02), (0.30, -0.2)])
        return [
            ('glass', self.gk([(('t', -1), 0.10), (('t', 1.40), 0.10, 0.05), (('t', 1.42), 1.69, 0.05), (('t', -1), 1.69)]), 0.016),
            ('glassdoorR', self.gk([(('t', 1.86), ka, 0.02), (('t', 1.82), kb, 0.05), (0.245, kb, 0.04), (0.255, ka, 0.04)]), 0.014),
            ('glass', self.gk([(('t', 3.95), 0.20, 0.04), (('t', 3.95), 1.62, 0.04), (('t', 6), 1.62), (('t', 6), 0.20)]), 0.016),
        ]

    def side_details(self):
        self.handle(0.16, 0.955, cls='trim')
        if not Detail.lod:      # bed ribs
            for z in np.linspace(self.BED[0] + 0.2, self.BED[1] - 0.2, 6): self.box('shell', 'trim', (1.28, 0.012, 0.05), (0, self.deck_y(0.3, z) - 0.434, z), 0.004, mirror=False)

    MIRROR = dict(z=-0.72, y=1.23, size=(0.19, 0.16, 0.10), out=0.09, cls='trim')
    EXH = [dict(x=0.55, y=0.36, r=0.038, both=False)]
    PLATE_AT = dict(y=0.55, panel='bumperR')
    hood_bumps = {1: [lambda x, z: 0.05 * smooth(-0.02, 0.05, 0.28 - x) * smooth(-1.95, -1.88, z) * (1 - smooth(-1.7, -1.2, z))], 2: [lambda x, z: 0.03 * smooth(-0.02, 0.05, 0.3 - x) * smooth(-2.2, -1.9, z) * (1 - smooth(-1.4, -1.1, z))]}

    def hood_cuts(self, k):
        if k == 1: return [Cut(rpoly([(-0.2, -1.955), (0.25, -1.955), (0.25, -1.89), (-0.2, -1.89)]), cls='gap', only='hood1')]
        return [Cut(rpoly([(0.10, z, 0.01), (0.30, z, 0.01), (0.30, z + 0.035, 0.01), (0.10, z + 0.035, 0.01)]), cls='gap', depth=0.012, only='hood2', wallcls='trim') for z in (-1.75, -1.68, -1.61)]

    def spoilers(self):
        self.tail_spoilers(((1, 0.03, 0.02), (2, 0.10, 0.07)))
        zb = 2.44
        foot = lambda x, z: np.array([x, self.deck_y(x, min(z, zb)), min(z, zb)])
        self.wing('spoiler3', 2.40, 1.36, 0.78, 0.26, 0.10, [(0.74, 0.02, 0.20, 0.16)], (0.12, 0.0), 'paint', foot=foot, post_cls='paint')
        self.wing('spoiler4', 2.36, 1.72, 0.88, 0.32, 0.14, [(0.74, 0.04, 0.2, 0.12)], (0.24, 0.03), 'carbon', foot=foot, post_cls='trim', second=True)


class Open:
    """Turns a coupe into a roadster: windscreen only, open cockpit, roll hoops, head fairings."""
    COCKPIT = 0.62              # rear edge of the cockpit opening
    REAR_BENCH = 0

    def gh_cuts(self): return [Cut(self.gk([(('t', 1.86), -0.3), (('t', 1.86), 3.2), (('t', 6), 3.2), (('t', 6), -0.3)]), hole=True, wall=0.03, wallcls='trim', roll=0.006)]

    def windows(self):
        w = super().windows()
        self.door_gh = None; self.door2_gh = None
        return [w[0]]

    def greenhouse(self):
        g = self.gh
        cols, rows = self.lat(g, corner=6, straight=0.12)
        rows = rows[rows < g.V(2.32)]
        cuts = self.gh_cuts()
        for part, poly, fr in self.windows():
            if fr: cuts.insert(0, Cut(offset_poly(g, poly, fr), cls='trim'))
            cuts.insert(1, Cut(poly, panel=part, cls='glass', depth=0.006, wall=0.0))
        cuts.append(Cut(np.array([[-0.5, g.V(2.05)], [g.length + 1, g.V(2.05)], [g.length + 1, g.height + 1], [-0.5, g.height + 1]]), hole=True, wall=0.035, wallcls='trim', roll=0.006))
        trim_surface(self.m, g, g.bounds(cols, self.lat(g, corner=6)[1]), lattice(cols[1:-1], rows[1:-1]), cuts, 'shell', cls='trim')

    def base_curve(self, grow, n=40):
        b = super().base_curve(grow, n)
        # the opening ends behind the seats
        if grow < 0:
            z = self.COCKPIT
            b = b.copy()
            m = b[:, 1] > z
            if m.any():
                i = int(np.argmax(m))
                x = b[i - 1, 0]
                b[i:, 1] = z; b[i:, 0] = np.linspace(x, 0, len(b) - i)
        return b

    def side_details(self):
        super().side_details()
        z = self.COCKPIT + 0.05
        for x in (self.seat_x,):
            y = self.deck_y(x, z + 0.05)
            a = np.linspace(0, math.pi, 12 if not Detail.lod else 5)
            self.m.add('shell', 'chrome', *tube(np.stack([x + 0.17 * np.cos(a), y - 0.03 + 0.21 * np.sin(a) ** 0.8, np.full(len(a), z)], 1), 0.018, 7), prio=1)
            # fairing behind the hoop
            n = 9 if not Detail.lod else 5
            u, v = np.meshgrid(np.linspace(0, 1, n), np.linspace(-1, 1, 11 if not Detail.lod else 5), indexing='ij')
            ln = self.FAIR
            w = 0.19 * (1 - 0.35 * u)
            hh = 0.15 * (1 - u) ** 1.3 * (1 - v ** 2) ** 0.7 * smooth(-0.02, 0.10, u)
            X = x + v * w; Z = z + 0.02 + u * ln
            Yd = np.array([self.top.height(X[i], Z[i]) for i in range(n)])
            P, N, T = grid_mesh(np.stack([X, Yd - 0.004 + hh, Z], 2))
            if N[:, 1].sum() < 0: N, T = -N, T[:, ::-1]
            self.m.add('shell', 'paint', *fix_winding(P, N, T), prio=0)

    FAIR = 0.75

    def spoilers(self): super().spoilers()


class SprintSpyder(Open, Faces, Sprint):
    name = 'car'
    FRONT = ('popup', 'none', 'slot')
    REAR = 'round'
    COCKPIT = 0.66
    FAIR = 0.8
    HOOD_END = -0.72


class StilettoSpyder(Open, Faces, Stiletto):
    name = 'car'
    COCKPIT = 0.44
    FAIR = 0.9
    def rear_cuts(self): return Faces.rear_cuts(self)


class Fastback(Brawler):
    """Brawler with a roof that runs into the tail."""
    name = 'car'

    def spec(self):
        super().spec()
        g = self.gh_rails
        hw = self.rails[2].hw
        g[0].zr = 2.12; g[0].hw = lambda z: hw(z) - 0.135 - 0.16 * smooth(0.8, 2.0, z)
        g[1].zr = 1.60; g[1].y = Line([(-0.5, 1.07), (0.6, 1.10), (1.6, 1.135)], 0.3)
        g[1].hw = Line([(-0.5, 0.71), (0.4, 0.71), (1.5, 0.63)], 0.4)
        g[2].zr = 0.95; g[3].zr = 0.87

    def windows(self):
        w = super().windows()
        w.append(('glass', self.gk([(0.80, 0.30, 0.02), (0.77, 1.40, 0.03), (1.02, 0.62, 0.05), (1.18, 0.30, 0.05)]), 0.013))
        return w

    def cabin(self):
        self.cabin_end = 1.9
        super().cabin()


# ---------------------------------------------------------------------------------------------------------- coming soon
def faced(base, order=None):
    """Same body, exchangeable face."""
    return type('F' + base.__name__, (Faces, base), {'name': 'car'})


class ModernCabin:
    """Rounder edges for current cars."""
    SOFT = 1.8
    def spec(self):
        super().spec()
        self.radii = [r if i in (0, len(self.radii) - 1) else (tuple(q * self.SOFT for q in r) if isinstance(r, tuple) else r * self.SOFT) for i, r in enumerate(self.radii)]


class Boxy:
    """Square shoulders and upright ends."""
    def spec(self):
        super().spec()
        self.radii = [0, 0.025, 0.02, 0.02, 0.022, 0]
        self.gh_radii = [0, 0.2, 0.03, 0]
        for r in self.rails: r.bf *= 0.45; r.cf = (0.10, 0.14); r.cr = (0.09, 0.10)


HATCH, COUPE, MUSCLE, FAST, SEDAN, SPORT, SUPER = map(faced, (Pip, Sprint, Brawler, Fastback, Raiden, Stiletto, Phantom))


def soon(id_, base, L, W, H, WB, R, front, rear, *mix, **kw):
    mix = tuple(mix)
    attrs = dict(name=id_, TARGET=dict(L=L, W=W, H=H, WB=WB, R=R * 1.05, shift=kw.pop('shift', 0.0)), FRONT=front, REAR=rear)
    attrs.update(kw)
    return type(id_.replace('-', '_'), mix + (base,), attrs)


SOON = [
    soon('hanzo-mule', Estate, 4.30, 1.68, 1.46, 2.55, 0.29, ('square', 'slats', 'slot'), 'tower', Boxy, STOCK_RIM=0, LOW=False, BUMPER_CLS='trim', SPLIT=0.46),
    soon('zippa-pocket', HATCH, 3.30, 1.50, 1.48, 2.20, 0.27, ('round', 'none', 'slot'), 'blocks', ModernCabin, SPLIT=0.42),
    soon('torq-hauler', Pickup, 5.10, 1.86, 1.73, 3.10, 0.36, ('square', 'slats', 'slot'), 'tower', STOCK_RIM=0),
    soon('vela-spyder', SprintSpyder, 3.95, 1.70, 1.16, 2.30, 0.30, ('popup', 'none', 'slot'), 'round'),
    soon('kitsune-kit', HATCH, 3.95, 1.73, 1.36, 2.50, 0.30, ('slim', 'slot', 'mouth'), 'slim', ModernCabin, STOCK_RIM=3, LOW=True),
    soon('ironside-bandit', FAST, 4.95, 1.90, 1.26, 2.80, 0.34, ('square2', 'slats', 'slot'), 'panel', STOCK_RIM=2),
    soon('ruska-volk', SEDAN, 4.45, 1.70, 1.42, 2.60, 0.30, ('quad', 'wide', 'none'), 'blocks', Boxy, STOCK_RIM=0, LOW=False, BUMPER_CLS='trim', SPLIT=0.44, top_cuts=lambda s: [], make_surfaces=Car.make_surfaces, hood_cuts=lambda s, k: []),
    soon('dune-rattler', Pickup, 5.20, 2.02, 1.82, 3.20, 0.41, ('square2', 'slats', 'mouth'), 'tower', FLARE=(0.06, 0.13), STOCK_RIM=0),
    soon('brio-estate', Estate, 4.75, 1.82, 1.42, 2.75, 0.32, ('slim', 'slats', 'mouth'), 'slim', STOCK_RIM=3),
    soon('kitsune-shogun', COUPE, 4.65, 1.88, 1.28, 2.70, 0.34, ('slim', 'none', 'mouth'), 'round', ModernCabin, STOCK_RIM=3, LOW=True, top_cuts=lambda s: []),
    soon('ironside-thunderhoof', FAST, 5.05, 1.97, 1.29, 2.95, 0.36, ('slim', 'slats', 'mouth'), 'panel', ModernCabin, STOCK_RIM=3, LOW=True),
    soon('valkyr-mistral', StilettoSpyder, 4.20, 1.87, 1.11, 2.45, 0.33, ('blade', 'none', 'ducts'), 'round'),
    soon('sterling-monarch', SEDAN, 5.05, 1.93, 1.40, 3.00, 0.35, ('slim', 'shield', 'slot'), 'slim', ModernCabin, top_cuts=lambda s: [], make_surfaces=Car.make_surfaces, hood_cuts=lambda s, k: []),
    soon('torq-goliath', Pickup, 5.60, 2.12, 1.86, 3.40, 0.42, ('claw', 'shield', 'mouth'), 'tower', ModernCabin, BUMPER_CLS=None, STOCK_RIM=3, LOW=True),
    soon('nordvik-fjord', Estate, 4.95, 1.92, 1.43, 2.90, 0.34, ('claw', 'slats', 'ducts'), 'tower', ModernCabin, STOCK_RIM=3),
    soon('aurion-specter', SUPER, 4.60, 2.03, 1.08, 2.70, 0.35, ('claw', 'none', 'ducts'), 'round', SPLIT=0.46),
    soon('valkyr-tempesta', SPORT, 4.75, 2.05, 1.10, 2.72, 0.35, ('claw', 'none', 'ducts'), 'panel', Boxy, SPLIT=0.46),
    soon('kitsune-oni', SPORT, 4.50, 1.96, 1.15, 2.65, 0.34, ('blade', 'none', 'ducts'), 'bar', SPLIT=0.48),
    soon('sterling-regent', FAST, 4.90, 1.99, 1.25, 2.90, 0.36, ('round', 'shield', 'slot'), 'slim', ModernCabin, SOFT=2.4, STOCK_RIM=3, LOW=True),
    soon('mantis-scythe', SUPER, 4.55, 2.08, 1.05, 2.70, 0.35, ('claw', 'none', 'ducts'), 'bar', Boxy, SPLIT=0.44),
    soon('aurion-wraith', SUPER, 4.85, 2.10, 1.02, 2.80, 0.36, ('bar', 'none', 'ducts'), 'bar', SPLIT=0.46),
    soon('celeste-zenith', SUPER, 4.70, 2.06, 1.08, 2.78, 0.35, ('bar', 'none', 'slot'), 'bar', ModernCabin, SPLIT=0.46),
    soon('ironside-leviathan', MUSCLE, 5.15, 2.06, 1.24, 3.00, 0.37, ('blade', 'slats', 'mouth'), 'bar', ModernCabin, STOCK_RIM=3, LOW=True),
    soon('kitsune-kami', SPORT, 4.60, 2.00, 1.09, 2.70, 0.35, ('bar', 'none', 'ducts'), 'round', ModernCabin, SPLIT=0.46),
]


# ---------------------------------------------------------------------------------------------------------- police
class Police:
    """Light bar, push bar, antennas."""
    def details(self):
        super().details()
        z = self.BAR_Z
        y = self.roof_y(0.3, z)
        w = 0.62
        self.box('shell', 'trim', (w * 2 - 0.04, 0.035, 0.20), (0, y + 0.03, z), 0.012, mirror=False)
        for x, cl, ww in ((0.40, 'sirenB', 0.40), (0.115, 'white', 0.14)):
            for s in (1, -1):
                c = {'sirenB': 'sirenB' if s > 0 else 'sirenR'}.get(cl, cl)
                self.box('shell', c, (ww, 0.085, 0.21), (s * x, y + 0.085, z), 0.025, seg=2, mirror=False)
        for x in (0.42,): self.box('shell', 'trim', (0.05, 0.06, 0.12), (x, y + 0.005, z), 0.01)
        # push bar
        zf = self.rails[2].zf
        yb = float(self.rails[0].y(zf))
        yt = self.ff(0, 0.80)[1]
        P = [(0.27, yb + 0.02, zf - 0.02), (0.27, yb + 0.06, zf - 0.10), (0.27, yt - 0.06, zf - 0.10), (0.245, yt, zf - 0.09), (0.0, yt, zf - 0.105)]
        self.m.add('bumperF', 'trim', *tube(np.array(P), 0.024, 7), prio=1)
        self.m.add('bumperF', 'trim', *tube(np.array([(0.0, (yb + yt) / 2, zf - 0.105), (0.27, (yb + yt) / 2, zf - 0.10)]), 0.02, 6), prio=1)
        if not Detail.lod:
            r = self.roof
            self.m.add('shell', 'trim', *tube([(0.22, self.roof_y(0.22, self.BAR_Z + 0.45) - 0.01, self.BAR_Z + 0.45), (0.22, self.roof_y(0.22, self.BAR_Z + 0.45) + 0.34, self.BAR_Z + 0.55)], [0.007, 0.003], 5), mirror=False, prio=1)


class Patrol(Police, Faces, Raiden):
    name = 'police-patrol'
    FRONT = ('square', 'slats', 'mouth')
    REAR = 'blocks'
    BAR_Z = 0.36
    STOCK_RIM = 0
    LOW = False
    TARGET = dict(L=4.85, W=1.88, H=1.42, WB=2.85, R=0.345)
    make_surfaces = Car.make_surfaces
    def top_cuts(self): return []
    def hood_cuts(self, k): return []
    def spoilers(self): pass
    def kits(self): pass


class Interceptor(Police, ModernCabin, Faces, Fastback):
    name = 'police-interceptor'
    FRONT = ('slim', 'slats', 'ducts')
    REAR = 'panel'
    BAR_Z = 0.42
    ROUNDEL = (-0.34, 0.60, 0.21)
    STOCK_RIM = 3
    LOW = True
    TARGET = dict(L=4.90, W=1.98, H=1.28, WB=2.85, R=0.365)
    def spoilers(self): self.tail_spoilers(((2, 0.10, 0.075),))
    def kits(self): pass
    def build(self):
        super().build()
        self.m.parts['shell'] += self.m.parts.pop('spoiler2')
        return self
