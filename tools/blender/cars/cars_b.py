"""Everything built out of the six playable cars: a new body type (estate), exchangeable faces, the
'coming soon' cars and the police."""
from cars_a import *


class Faces(Street):
    """Front and rear ends in relative coordinates, so any body can wear any face.
    FRONT = (lamps, grille, lower intake), REAR = lamps."""
    FRONT = ('slim', 'slot', 'mouth')
    REAR = 'slim'
    SPLIT = 0.50                # height of the bumper seam
    BUMPER_CLS = None
    BOOT = (1.80, 0.42)         # front edge of the boot lid: depth, half width
    STRIP = None                # class of a rubbing strip on the doors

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
        if lamps == 'square':
            c.append(Cut(self.fpoly([(0.62, S + 0.13, 0.01), (0.945, S + 0.13, 0.015), (0.945, 0.86, 0.015), (0.62, 0.86, 0.01)]), cls='head', depth=0.004, wallcls='chrome'))
            if not Detail.lod:      # fluted glass, indicator in the outer corner
                for u in np.arange(0.65, 0.915, 0.031): c.append(Cut(self.fpoly([(u, S + 0.15), (u + 0.004, S + 0.15), (u + 0.004, 0.84), (u, 0.84)]), cls='mirror'))
            c.append(Cut(self.fpoly([(0.90, S + 0.13), (0.945, S + 0.13, 0.015), (0.945, 0.86, 0.015), (0.90, 0.86)]), cls='amber', depth=0.004, wallcls='chrome'))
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
            c = self.on_front(*self.ff(0.80, (S + 0.98) / 2))[0] - [0, 0, 0.20 * r]
            self.reflector(c, (0.1, 0.08, -1), r); head(c)
        if lamps == 'quad':
            r = min(0.072, 0.135 * h)
            for u, q in ((0.68, 0.88), (0.87, 1)):
                c = self.on_front(*self.ff(u, (S + 0.98) / 2))[0] + [0, 0, 0.030]
                self.reflector(c, (0.1, 0.08, -1), r * q)
            head(c)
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
        if lamps == 'square': head(self.on_front(*self.ff(0.78, S + 0.24))[0])
        n = 6
        if grille == 'slats': self.slats([self.ff(0, w)[1] for w in np.linspace(S + 0.15, 0.84, 5)], 0, self.ff(0.50, 0)[0], cls='trim', depth=0.018, h=0.005, out=0.010)
        if grille == 'wide': self.slats([self.ff(0, w)[1] for w in np.linspace(S + 0.16, 0.83, 4)], 0, self.ff(0.56, 0)[0], cls='chrome', depth=0.018, h=0.004, out=0.020)
        if grille == 'shield' and not Detail.lod:
            for u in np.linspace(0.05, 0.27, 5):
                P = np.array([self.on_front(*self.ff(u, w))[0] for w in np.linspace(0.32, 0.86, 5)])
                self.m.add('shell', 'chrome', *tube(P + [0, 0, 0.012], 0.005, 5), prio=1)
        if low == 'mouth': self.slats([self.ff(0, w)[1] for w in np.linspace(0.235, S - 0.17, 3)], 0, self.ff(0.50, 0)[0], 'bumperF', depth=0.018, h=0.005, out=0.022)
        P, N = self.on_front(0.0005, self.ff(0, S + 0.19 if grille in ('none', 'slot') else (S + 0.97) / 2)[1])
        if lamps != 'bar': self.emblem(self.mark, 0, 0, 0.042, h=0.012, PN=(P - [0, 0, 0.004 if grille in ('slats', 'wide', 'shield') else 0], np.array([0, 0.12, -1])))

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
        if st in ('slim', 'blocks') and not Detail.lod:
            (x0, y0), (x1, y1) = self.rf(0.52 if st == 'slim' else 0.68, S + 0.31), self.rf(0.945, S + 0.32 if st == 'slim' else 0.80)
            c += self.tail_ribs(x0, x1, (y0,) if st == 'slim' else ((y0 + y1) / 2, y1), 0.0035)
        if st == 'bar' and not Detail.lod: add([(-1, S + 0.206), (0.93, S + 0.206), (0.93, S + 0.214), (-1, S + 0.214)], 'taildark', None)
        if self.BOOT and self.LID:
            x, y = self.rf(self.LID, S + 0.03)
            c += self.boot(x, y, *self.BOOT)
        return c

    EMBLEM = 0.86               # height of the badge on the tail
    LID = 0.44                  # half width of the boot lid, relative to the tail

    def top_cuts(self):
        c = super().top_cuts()
        return c + [b for b in self.boot_top() if b not in c]

    def rear_details(self):
        S = self.SPLIT
        maker, _, model = self.name.partition('-')
        if model:
            y = lambda w: self.rf(0, w)[1]
            if self.REAR in ('panel', 'round'): self.front_word(maker.upper(), 0.058, y((S + 1.0) / 2), False, wide=1.15, space=1.3, thick=0.004, sides=False)
            else: self.badge(y(S + 0.42 if self.REAR == 'bar' else self.EMBLEM), 0.036, False)
            if self.REAR in ('slim', 'blocks', 'tower') and model != 'patrol': self.tail_word(model.upper(), 0.044, self.rf(0.25, 0)[0], y(S + 0.13), wide=1.05)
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
                self.ring('shell', 'tail', c, (0.03, 0, 1), [(0.002, r * 0.97), (0.012, r * 0.80), (0.010, r * 0.50)], 22)
                self.dome('shell', 'taildark', c + [0, 0, 0.004], (0.03, 0, 1), r * 0.52, 0.007, 14, rings=2)

    def side_cuts(self): return super().side_cuts() + ([self.strip(self.STRIP_Y, 0.030, self.STRIP)] if self.STRIP and self.STRIP_Y else [])
    STRIP_Y = 0.50


class Estate(Faces, RoofSpoilers, Raiden):
    """Long roof on the four-door platform."""
    name = 'car'
    REAR = 'tower'
    WING_Z = 1.92
    cabin_end = 2.05
    BOOT = (2.05, 0.46)
    LID = 0.62
    SCOOP = False
    RAILS = 'trim'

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
        if Detail.lod: return
        self.wipers(((-0.30, 0.12),), (0.16, 0.24), rear=True)
        # roof rails
        z = np.linspace(-0.05, 1.70, 9)
        P = np.array([[0.505, self.roof_y(0.505, q) + 0.035 * min(1, 6 * min(q + 0.05, 1.70 - q) + 0.05), q] for q in z])
        self.m.add('shell', self.RAILS, *tube(P, 0.013, 6), prio=1)


class Fastback(Brawler):
    """Brawler with a roof that runs into the tail."""
    name = 'car'
    BOOT = (1.60, 0.62)
    WORD = None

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
        w.append(('glass', self.gz([(0.76, 0.995, 0.015), (0.735, 1.175, 0.02), (0.80, 1.180, 0.03), (1.24, 1.020, 0.02), (1.24, 0.995, 0.015)]), 0.013))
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


HATCH, SEDAN, SUPER = map(faced, (Pip, Raiden, Phantom))
HATCH.BOOT, SUPER.BOOT, SEDAN.SCOOP = (1.62, 0.44), None, False


# what sets them apart: small mixins that only add to a body
class Cargo:
    """Crates and a suitcase between the roof rails."""
    def details(self):
        super().details()
        b = lambda cls, size, x, z, lift=0.045, r=0.02, a=0.0: self.box('shell', cls, size, (x, self.roof_y(abs(x), z) + lift + size[1] / 2, z), r, rotm('y', a), mirror=False)
        for z in (0.12, 0.72, 1.32): b('trim', (1.02, 0.022, 0.05), 0, z, 0.022, 0.006)
        b('cargo', (0.50, 0.24, 0.60), -0.20, 0.42, a=0.05); b('cargo', (0.40, 0.17, 0.44), 0.27, 0.36, a=-0.08); b('accent', (0.62, 0.15, 0.42), 0.06, 1.03, r=0.04, a=0.04)
        if Detail.lod: return
        for z in (0.24, 0.60): b('seat2', (0.52, 0.250, 0.03), -0.20, z, r=0.004, a=0.05)


class Trail:
    """All-road: plastic arches and sills."""
    def side_cuts(self): return super().side_cuts() + [Cut(self.side([(-1.2, 0.02), (1.2, 0.02), (1.2, 0.285), (-1.2, 0.270)]), cls='trim')]
    def details(self):
        super().details()
        self.arch_lip('trim', 0.012, 0.050)


class TwoTone:
    ROOF_CLS = PILLAR = 'paint2'


class Dress:
    """Bright trim: window frames, waistline, sills, a line around the tail."""
    FRAME_CLS = 'chrome'
    STRIP = 'badge'
    STRIP_Y = 0.40
    HANDLE = 'chrome'


class Sharp:
    """Splitter, diffuser with fins, two pipes in the middle."""
    def front_details(self):
        super().front_details()
        P, O = self.bottom_path(0, 1.9, 16 if not Detail.lod else 6)
        self.blade('bumperF', P, O, [(-0.08, -0.012), (0.028, -0.012), (0.034, -0.004), (0.028, 0.006), (0.0, 0.03)], 'trim', sharp=(1, 3), prio=1)

    def rear_cuts(self): return super().rear_cuts() + [Cut(self.fpoly([(-1, -0.2), (0.74, -0.2), (0.64, 0.24, 0.04), (-1, 0.25)], False), cls='trim')]
    def rear_details(self):
        super().rear_details()
        x, a, b = self._frame(False)
        self.fins([q * x for q in self.FINS], a - 0.01, a + 0.20 * (b - a))

    FINS = (0.28, 0.42, 0.56)


def soon(id_, base, L, W, H, WB, R, front, rear, *mix, **kw):
    mix = tuple(mix)
    attrs = dict(name=id_, TARGET=dict(L=L, W=W, H=H, WB=WB, R=R * 1.05, shift=kw.pop('shift', 0.0)), FRONT=front, REAR=rear)
    attrs.update(kw)
    return type(id_.replace('-', '_'), mix + (base,), attrs)


CREAM = dict(seat='#cbbb9c', seat2='#e4d8bf', interior='#4a4038')

SOON = [
    soon('hanzo-mule', Estate, 4.30, 1.68, 1.46, 2.55, 0.29, ('square', 'slats', 'slot'), 'tower', Cargo, Boxy, STOCK_RIM=0, LOW=False, BUMPER_CLS='trim', SPLIT=0.46, STRIP='trim', STRIP_Y=0.52),
    soon('kitsune-kit', HATCH, 3.95, 1.73, 1.36, 2.50, 0.30, ('slim', 'slot', 'mouth'), 'slim', Sharp, TwoTone, ModernCabin, STOCK_RIM=3, LOW=True, STRIP=None, EXH=[dict(x=0.09, y=0.235, r=0.036, cls='exhaust')]),
    soon('ruska-volk', SEDAN, 4.45, 1.70, 1.42, 2.60, 0.30, ('quad', 'wide', 'none'), 'blocks', Dress, Boxy, STOCK_RIM=0, LOW=False, BUMPER_CLS='trim', SPLIT=0.44, STRIP_Y=0.56),
    soon('nordvik-fjord', Estate, 4.95, 1.92, 1.43, 2.90, 0.34, ('claw', 'slats', 'ducts'), 'tower', Trail, ModernCabin, STOCK_RIM=3, RAILS='chrome', EXH=[dict(x=0.52, y=0.255, r=0.040)], COLORS=CREAM),
    soon('aurion-specter', SUPER, 4.60, 2.03, 1.08, 2.70, 0.35, ('claw', 'none', 'ducts'), 'round', Sharp, SPLIT=0.46, ROOF_CLS='paint', PILLAR='paint', SNORKEL=False, EXH=[dict(x=0.12, y=0.245, r=0.050, cls='exhaust')]),
    soon('celeste-zenith', SUPER, 4.70, 2.06, 1.08, 2.78, 0.35, ('bar', 'none', 'slot'), 'bar', Sharp, ModernCabin, SPLIT=0.46, SNORKEL=False, EXH=[dict(x=0.10, y=0.235, r=0.040, cls='exhaust')], COLORS=CREAM),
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
    SCOOP = False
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
