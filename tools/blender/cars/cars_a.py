"""The six playable cars."""
from street import *


class RoofSpoilers:
    """Lip, duck tail and wings on the rear edge of the roof (hatches and estates)."""
    WING_Z = 1.45

    def roof_edge(self, t0=3.2, n=16, k=2.0):
        g = self.gh
        S = np.linspace(g.S(t0), g.length, n if not Detail.lod else 7)
        return np.stack([S, np.full(len(S), float(g.V(k)))], 1)

    def spoilers(self):
        g = self.gh
        # 1 lip and 2 ducktail along the rear edge of the roof
        for kind, (l, h) in ((1, (0.075, 0.006)), (2, (0.17, 0.035))):
            p = self.roof_edge(3.35)
            P = g.P(p)
            n = len(P)
            f = smooth(0, 0.25, np.linspace(0, 1, n))
            A, B = np.tile([0, 0, 1.0], (n, 1)), np.tile([0, 1.0, 0], (n, 1))
            pr = np.array([[(-0.10, 0.012), (0.0, 0.016 + h * 0.4 * q), (l * q, 0.012 + h * q), (l * q + 0.004, 0.0 + h * q), (l * q - 0.004, -0.012 + h * q), (0.0, -0.05), (-0.03, -0.06)] for q in 0.25 + 0.75 * f])
            self.m.add('spoiler%d' % kind, 'paint', *top_up(sweep(P, (A, B), pr, sharp=(2, 4)), 3 * n), prio=0)
        zw = self.WING_Z
        y = self.roof_y(0.3, zw)
        foot = lambda x, z: np.array([x, self.roof_y(x, min(z, zw)), min(z, zw)])
        self.wing('spoiler3', zw + 0.10, y + 0.095, 0.56, 0.22, 0.12, [(0.36, -0.10, 0.16, 0.14)], (0.10, 0.0), 'paint', foot=foot, post_cls='paint')
        self.wing('spoiler4', zw + 0.07, y + 0.22, 0.70, 0.27, 0.16, [(0.38, -0.12, 0.2, 0.12)], (0.2, 0.03), 'carbon', foot=foot, post_cls='trim', second=True)


class Pip(RoofSpoilers, Street, Car):
    """Boxy 90s hatch: upright cabin, black bumpers, round lamps in a black grille."""
    name = 'hanzo-pip'
    L, W, H, WB, R = 3.75, 1.66, 1.42, 2.40, 0.31
    TYRE = 0.185
    ARCH = 0.045
    FLARE = (0.022, 0.075)
    INTERIOR_ACCENT = 'accent'

    def spec(self):
        hw = Line([(-1.9, 0.725), (-1.25, 0.79), (-0.3, 0.818), (0.7, 0.818), (1.3, 0.80), (1.9, 0.745)], 0.4)
        self.hwl = hw
        yb = Line([(-1.9, 0.20), (-1.3, 0.175), (1.3, 0.175), (1.9, 0.22)], 0.2)
        yt = Line([(-1.9, 0.725), (-1.70, 0.755, 0.1), (-0.75, 0.86, 0.3), (0.6, 0.905, 0.5), (1.9, 0.93)], 0.3)
        self.yt = yt
        A = Rail(-1.875, 1.875, hw, Line([(-1.9, 0.51), (1.9, 0.535)]), 0.10, 0.045, (0.20, 0.24), (0.13, 0.15))
        self.rails = [
            A.variant(0.05, 0.05, 0.055, yb),
            A.variant(0.005, 0.005, 0.004, yb.shift(0.06)),
            A.variant(0.0, 0.0, 0.0),
            A.variant(0.022, 0.010, 0.006, yt.shift(-0.085)),
            A.variant(0.050, 0.030, 0.042, yt),
            A.variant(0.115, 0.075, 0.105, yt.shift(0.008)),
        ]
        self.radii = [0, 0.032, 0.03, 0.045, 0.05, 0]
        self.ref = 2
        self.crown = [(-1.9, 0.03), (-0.6, 0.045), (1.9, 0.03)]
        self.ramp = (0.45, 0.3)
        # shallow raised centre panel on the hood
        def bulge(x, z):
            w = 0.34 + 0.10 * (z + 1.7)
            return 0.014 * smooth(-0.02, 0.02, w - x) * smooth(-1.72, -1.5, z) * (1 - smooth(-0.8, 0, z))
        self.bumps = [bulge]
        self.feature_lines = [[(0.34 + d, -1.66), (0.34 + 0.10 * 1.0 + d, -0.7)] for d in (-0.022, 0, 0.022)]
        ghw = lambda z: hw(z) - 0.098
        ry = Line([(-0.45, 1.315), (-0.05, 1.372), (0.75, 1.385), (1.55, 1.345)], 0.3)
        rw = Line([(-0.5, 0.565), (0.3, 0.60), (1.7, 0.565)], 0.3)
        base = Rail(-0.99, 1.765, ghw, None or 0, 0.16, 0.05, (0.16, 0.18), (0.13, 0.13))
        top = Rail(-0.36, 1.555, rw, ry, 0.09, 0.04, (0.13, 0.15), (0.13, 0.13))
        mid = Rail(-0.70, 1.695, lambda z: (ghw(z) + rw(z)) / 2 + 0.014, Line([(-0.8, 1.10), (1.8, 1.14)]), 0.125, 0.045, (0.145, 0.165), (0.13, 0.13))
        inn = top.variant(0.075, 0.06, 0.075, ry.shift(0.020))
        self.gh_rails = [base, mid, top, inn]
        self.gh_radii = [0, 0.3, 0.05, 0]
        self.roof_crown = 0.022
        self.HOOD = dict(front=0.012, side=0.022, rear=0.07)

    seat_z, seat_x, seat_y, seat_back = 0.18, 0.34, 0.36, 0.50
    DASH = dict(z=-0.52, y=0.86)
    dash_w, cabin_end, REAR_BENCH = 1.3, 1.6, 1.05

    STRIP = 'trim'              # rubbing strip between the arches

    def side_cuts(self):
        c = []
        c.append(self.door_cuts(-0.80, 0.52, 0.31, 0.06, 0.03, 0.02))
        if self.STRIP: c.append(self.strip(0.485, 0.038, self.STRIP, -0.86, 0.83))
        return c + [self.handle_cut(0.36, 0.80), self.fuel_flap(1.20, 0.80, 0.062)]

    def front_cuts(self):
        c = []
        ys = 0.515
        c.append(self.bumper_cut(True, [(-0.5, ys), (self.tz(-0.95), ys + 0.006), (self.tz(-0.95), 0.0), (-0.5, 0.0)], cls='trim'))
        # black grille band with the lamps in it
        c.append(Cut(self.front([(-0.3, 0.545), (0.70, 0.545, 0.05), (0.695, 0.700, 0.05), (-0.3, 0.712)]), cls='grille', depth=0.022, wallcls='trim', roll=0.004))
        # bumper opening
        c.append(Cut(self.front([(-0.3, 0.305), (0.46, 0.305, 0.03), (0.50, 0.395, 0.03), (-0.3, 0.395)]), cls='grille', depth=0.05, wallcls='trim', roll=0.006))
        for x in (0.585,): c.append(Cut(self.front([(x - 0.085, 0.430, 0.012), (x + 0.085, 0.430, 0.012), (x + 0.085, 0.490, 0.012), (x - 0.085, 0.490, 0.012)]), cls='gap', depth=0.010, wallcls='trim', roll=0.004))
        return c

    def rear_cuts(self):
        c = []
        ys = 0.515
        c.append(self.bumper_cut(False, [(self.tz(0.95), ys + 0.018), (5.5, ys + 0.022), (5.5, 0.0), (self.tz(0.95), 0.0)], cls='trim'))
        # tail lamps: upright blocks
        c.append(Cut(self.rear([(0.50, 0.57, 0.02), (0.72, 0.57, 0.02), (0.715, 0.83, 0.03), (0.50, 0.83, 0.02)]), cls='housing', depth=0.004, wallcls='gap'))
        c.append(Cut(self.rear([(0.515, 0.665, 0.015), (0.708, 0.665, 0.015), (0.703, 0.815, 0.02), (0.515, 0.815, 0.015)]), cls='tail', depth=-0.003, wallcls='taildark'))
        c.append(Cut(self.rear([(0.515, 0.585, 0.012), (0.605, 0.585, 0.012), (0.605, 0.65, 0.012), (0.515, 0.65, 0.012)]), cls='reverse', depth=-0.003, wallcls='trim'))
        c.append(Cut(self.rear([(0.62, 0.585, 0.012), (0.71, 0.585, 0.012), (0.71, 0.65, 0.012), (0.62, 0.65, 0.012)]), cls='amber', depth=-0.003, wallcls='trim'))
        c += self.tail_ribs(0.52, 0.70, (0.715, 0.765))
        # step pad in the bumper
        c.append(Cut(self.rear([(-0.3, 0.478), (0.62, 0.478, 0.01), (0.62, 0.492, 0.01), (-0.3, 0.492)]), cls='gap', depth=0.006))
        return c + self.boot(0.455, 0.560, 1.62, 0.44)

    def top_cuts(self): return self.boot_top()

    def windows(self):
        g = self.gh
        ka, kb = 0.17, 1.70
        self.door_gh = self.gk([(-0.75, -0.2), (('t', 1.70), 1.78, 0.04), (0.50, 1.78, 0.02), (0.54, -0.2)])
        return [
            ('glass', self.gk([(('t', -1), 0.12), (('t', 1.42), 0.12, 0.04), (('t', 1.42), 1.69, 0.05), (('t', -1), 1.69)]), 0.016),
            ('glassdoorR', self.gk([(('t', 1.86), ka, 0.02), (('t', 1.82), kb, 0.05), (0.44, kb, 0.03), (0.47, ka, 0.03)]), 0.014),
            ('glass', self.gk([(0.62, ka, 0.03), (0.58, kb, 0.03), (1.20, kb, 0.05), (1.34, ka, 0.05)]), 0.014),
            ('glass', self.gk([(('t', 3.72), 0.16, 0.05), (('t', 3.72), 1.68, 0.05), (('t', 6), 1.68), (('t', 6), 0.16)]), 0.016),
        ]

    def side_details(self):
        self.pull_handle(0.36, 0.80, cls='trim')
        self.blinker(-0.92, 0.62)

    def front_details(self):
        P, N = self.on_front(0.565, 0.624)
        self.reflector(P + [0, 0, 0.004], (0.10, 0.04, -1), 0.083)
        self.anchors['headlights'] += [[P[0], P[1], P[2] - 0.02], [-P[0], P[1], P[2] - 0.02]]
        for i, y in enumerate((0.572, 0.600, 0.628, 0.656, 0.684)):
            if Detail.lod: break
            P = np.array([self.on_front(x, y)[0] for x in np.linspace(0.0, 0.44, 6)])
            P[0, 0] = 0
            n = len(P)
            self.m.add('shell', 'trim', *fix_winding(*sweep(P + [0, 0, 0.006], (np.tile([0, 0, -1.0], (n, 1)), np.tile([0, 1.0, 0], (n, 1))), [(-0.016, -0.006), (0.0, -0.005), (0.0, 0.005), (-0.016, 0.006)], sharp=(1, 2))), prio=1)
        self.badge(0.628, 0.042, out=-0.004)
        # indicators in the bumper
        P, N = self.on_front(0.585, 0.46)
        self.box('bumperF', 'amber', (0.15, 0.045, 0.02), P + N * 0.0, 0.007, rotm('y', -math.atan2(N[0], -N[2])))

    def rear_details(self):
        P = self.on_rear(0.61, 0.74)[0]
        self.anchors['taillights'] += [[P[0], P[1], P[2]], [-P[0], P[1], P[2]]]
        # tailgate handle, names and the wiper on the glass
        P, N = self.on_rear(0.001, 0.625)
        self.box('shell', 'trim', (0.40, 0.045, 0.026), P + N * 0.006, 0.01, mirror=False)
        self.tail_word('HANZO', 0.050, -0.30, 0.79)
        self.tail_word('PIP', 0.050, 0.34, 0.79)
        self.wipers(((-0.30, 0.10),), (0.16, 0.24), rear=True)

    MIRROR = dict(z=-0.47, y=0.985, size=(0.155, 0.115, 0.095), out=0.075, cls='trim')
    EXH = [dict(x=0.42, y=0.215, r=0.03, both=False)]
    PLATE_AT = dict(y=0.40, panel='bumperR')

    hood_bumps = {
        1: [lambda x, z: 0.045 * smooth(-0.015, 0.03, 0.22 - x) * smooth(-1.34, -1.30, z) * (1 - smooth(-1.25, -0.92, z))],
        2: [lambda x, z: 0.03 * smooth(-0.03, 0.05, 0.27 - x) * smooth(-1.5, -1.2, z) * (1 - smooth(-1.1, -0.85, z))],
    }

    def hood_cuts(self, k):
        if k == 1: return [Cut(rpoly([(-0.2, -1.345), (0.205, -1.345), (0.205, -1.298), (-0.2, -1.298)]), cls='grille', only='hood1')]
        return [Cut(rpoly([(0.10, -1.28 + i * 0.075, 0.01), (0.25, -1.26 + i * 0.075, 0.01), (0.25, -1.23 + i * 0.075, 0.01), (0.10, -1.25 + i * 0.075, 0.01)]), cls='gap', depth=0.012, only='hood2', wallcls='carbon') for i in range(4)]


class Sprint(Street, Car):
    """80s wedge coupe: low nose, pop-up lamps, black belt moulding, glass hatchback."""
    name = 'vela-sprint'
    L, W, H, WB, R = 4.10, 1.70, 1.25, 2.42, 0.318
    TYRE = 0.20
    ARCH = 0.04
    FLARE = (0.028, 0.12)
    STOCK_RIM = 1
    ROUNDEL = (-0.02, 0.52, 0.19)
    ROOF_Z = 0.38
    HOOD_END = -0.72

    def spec(self):
        hw = Line([(-2.05, 0.735), (-1.3, 0.80), (-0.3, 0.828), (1.1, 0.832), (2.05, 0.765)], 0.5)
        yb = Line([(-2.05, 0.185), (-1.5, 0.165), (1.4, 0.165), (2.05, 0.23)], 0.3)
        yt = Line([(-2.05, 0.585), (-1.80, 0.635, 0.12), (-0.72, 0.792, 0.4), (0.4, 0.828, 0.4), (1.9, 0.862, 0.2), (2.05, 0.858)], 0.3)
        A = Rail(-2.05, 2.05, hw, Line([(-2.05, 0.455), (-1.0, 0.50, 0.5), (2.05, 0.545)]), 0.15, 0.07, (0.24, 0.34), (0.17, 0.20))
        self.rails = [
            A.variant(0.075, 0.09, 0.075, yb),
            A.variant(0.012, 0.012, 0.010, yb.shift(0.06)),
            A.variant(0.0, 0.0, 0.0),
            A.variant(0.035, 0.012, 0.014, lambda z: yt(z) - 0.075 + 0.02 * smooth(-1.4, -2.0, z)),
            A.variant(0.085, 0.030, 0.050, yt),
            A.variant(0.19, 0.085, 0.120, yt.shift(0.012)),
        ]
        self.radii = [0, 0.035, 0.035, 0.05, (0.07, 0.045, 0.03), 0]
        self.ref = 2
        self.crown = [(-2.05, 0.03), (-0.7, 0.040), (2.05, 0.02)]
        self.ramp = (0.5, 0.3)
        def edge(x, z):      # hood creases that run from the pop-ups to the windscreen
            w = 0.30 + 0.12 * (z + 1.8)
            return 0.012 * smooth(-0.025, 0.025, w - x) * smooth(-1.80, -1.55, z) * (1 - smooth(-0.8, 0, z))
        self.bumps = [edge]
        self.feature_lines = [[(0.30 + d, -1.8), (0.30 + 0.12 * 1.05 + d, -0.75)] for d in (-0.026, 0, 0.026)]
        ghw = lambda z: hw(z) - 0.105 - 0.10 * smooth(0.9, 1.75, z)
        ry = Line([(-0.1, 1.165), (0.32, 1.212), (0.85, 1.180)], 0.35)
        rw = Line([(-0.2, 0.53), (0.35, 0.565), (1.0, 0.53)], 0.3)
        base = Rail(-0.86, 1.86, ghw, 0, 0.20, 0.08, (0.17, 0.22), (0.17, 0.20))
        top = Rail(-0.10, 0.86, rw, ry, 0.10, 0.05, (0.13, 0.17), (0.14, 0.15))
        mid = Rail(-0.50, 1.42, lambda z: (ghw(z) + 0.548) / 2 + 0.012, Line([(-0.5, 0.995), (0.6, 1.025), (1.45, 1.030)]), 0.15, 0.065, (0.15, 0.195), (0.155, 0.175))
        inn = top.variant(0.075, 0.07, 0.075, ry.shift(0.018))
        self.gh_rails = [base, mid, top, inn]
        self.gh_radii = [0, 0.4, 0.05, 0]
        self.roof_crown = 0.018
        self.HOOD = dict(front=0.012, side=0.03, rear=0.06)

    seat_z, seat_x, seat_y, seat_back = 0.36, 0.34, 0.27, 0.46
    DASH = dict(z=-0.40, y=0.79)
    dash_w, cabin_end = 1.28, 1.75

    def side_cuts(self):
        c = []
        ys = lambda z: float(self.rails[2].y(z))
        w = 0.030
        top = [(t, ys(self.rails[2](np.array([min(max(t, 0), 5.0)]))[0, 2]) + w) for t in np.linspace(-0.3, 5.3, 57)]
        bot = [(t, y - 2 * w) for t, y in top[::-1]]
        c.append(self.door_cuts(-0.70, 0.56, 0.30, 0.06, 0.05, 0.03))
        c.append(Cut(self.ty(top + bot), cls='trim', depth=-0.004, wallcls='trim', roll=0.003))
        c.append(Cut(self.side([(-1.74, 0.36, 0.01), (-1.60, 0.36, 0.01), (-1.60, 0.40, 0.01), (-1.74, 0.40, 0.01)]), cls='amber', depth=-0.003, wallcls='trim'))
        return c + [self.handle_cut(0.42, 0.735), self.fuel_flap(1.18, 0.735, 0.055)]

    def hood_poly(self):
        """The lid starts behind the pop-up lamps."""
        q = super().hood_poly()
        return np.stack([q[:, 0], np.maximum(q[:, 1], -1.39)], 1)

    def front_cuts(self):
        c = []
        ys = lambda z: float(self.rails[2].y(z))
        tf, tr = self.tz(-1.0), self.tz(1.0)
        c.append(self.bumper_cut(True, [(-0.5, 0.455), (0.9, 0.457), (tf, ys(-1.0)), (tf, 0.0), (-0.5, 0.0)]))
        # nose slot and lower intake
        c.append(Cut(self.front([(-0.3, 0.268), (0.555, 0.268, 0.02), (0.595, 0.372, 0.035), (-0.3, 0.372)]), cls='grille', depth=0.05, wallcls='trim', roll=0.006))
        c.append(Cut(self.front([(-0.3, 0.512), (0.50, 0.512, 0.016), (0.52, 0.556, 0.016), (-0.3, 0.562)]), cls='grille', depth=0.03, wallcls='gap'))
        # indicators in the bumper
        c.append(Cut(self.front([(0.632, 0.290, 0.015), (0.735, 0.295, 0.015), (0.735, 0.345, 0.015), (0.632, 0.345, 0.015)]), cls='amber', depth=0.004, wallcls='trim'))
        return c

    def rear_cuts(self):
        c = []
        ys = lambda z: float(self.rails[2].y(z))
        tf, tr = self.tz(-1.0), self.tz(1.0)
        c.append(self.bumper_cut(False, [(tr, ys(1.0)), (5.5, 0.545), (5.5, 0.0), (tr, 0.0)]))
        # tail: one black band with the lamps in it
        c.append(Cut(self.rear([(-0.3, 0.615), (0.705, 0.61, 0.03), (0.70, 0.775, 0.03), (-0.3, 0.785)]), cls='housing', depth=0.010, wallcls='gap', roll=0.004))
        for i, (x0, x1, cl) in enumerate(((0.555, 0.685, 'tail'), (0.415, 0.540, 'tail'), (0.335, 0.402, 'reverse'))):
            c.append(Cut(self.rear([(x0, 0.632, 0.012), (x1, 0.630, 0.012), (x1, 0.758, 0.012), (x0, 0.762, 0.012)]), cls=cl, depth=0.003, wallcls='taildark'))
        c += self.tail_ribs(0.42, 0.68, (0.674, 0.718))
        return c + self.boot(0.63, 0.812, 1.25, 0.66)

    def top_cuts(self): return [self.popup(0.43, -1.675, -1.425, 0.25)] + self.boot_top()

    def windows(self):
        ka, kb = 0.16, 1.70
        self.door_gh = self.gk([(-0.62, -0.2), (('t', 1.72), 1.78, 0.04), (0.555, 1.78, 0.02), (0.60, -0.2)])
        return [
            ('glass', self.gk([(('t', -1), 0.10), (('t', 1.40), 0.10, 0.05), (('t', 1.42), 1.69, 0.05), (('t', -1), 1.69)]), 0.014),
            ('glassdoorR', self.gk([(('t', 1.88), ka, 0.02), (('t', 1.84), kb, 0.05), (0.49, kb, 0.03), (0.53, ka, 0.03)]), 0.013),
            ('glass', self.gk([(0.66, ka, 0.03), (0.62, kb, 0.03), (0.74, kb, 0.05), (1.20, ka, 0.06)]), 0.013),
            ('glass', self.gk([(('t', 3.66), 0.13, 0.05), (('t', 3.62), 1.70, 0.05), (('t', 6), 1.70), (('t', 6), 0.13)]), 0.018),
        ]

    PILLAR = 'paint'

    def gh_cuts(self):
        # black B-pillar
        return [Cut(self.gk([(0.53, 0.10), (0.49, 1.76), (0.63, 1.76), (0.67, 0.10)]), cls='trim')]

    def side_details(self):
        self.pull_handle(0.42, 0.735, cls='trim')

    def front_details(self):
        self.slats((0.294, 0.320, 0.346), 0, 0.33, 'bumperF', depth=0.018, h=0.0045, out=0.026)
        self.cube_lamp(0.440, 0.320, 0.165, 0.078, sink=0.012, yaw=0.14, part='bumperF', bezel='trim')      # driving lamps
        self.slats((0.530, 0.545), 0, 0.49, depth=0.012, h=0.0028, out=0.014)
        self.badge(0.537, 0.032, out=-0.010)

    def rear_details(self):
        P = self.on_rear(0.56, 0.70)[0]
        self.anchors['taillights'] += [[P[0], P[1], P[2]], [-P[0], P[1], P[2]]]
        self.front_word('VELA', 0.072, 0.698, False, wide=1.25, space=1.5)

    MIRROR = dict(z=-0.34, y=0.895, size=(0.16, 0.105, 0.10), out=0.07)
    EXH = [dict(x=0.45, y=0.235, r=0.034, both=False), dict(x=0.37, y=0.235, r=0.034, both=False)]
    PLATE_AT = dict(y=0.395, panel='bumperR')

    def tail_path(self, n=22, v=None):
        s = self.skin
        S = np.linspace(s.S(3.25), s.length, n if not Detail.lod else 8)
        return np.stack([S, np.full(len(S), s.V(4.0))], 1)

    def spoilers(self):
        self.tail_spoilers(((1, 0.05, 0.030), (2, 0.105, 0.085)))
        foot = lambda x, z: np.array([x, self.deck_y(x, min(z, 1.95)), min(z, 1.95)])
        self.wing('spoiler3', 1.93, 1.05, 0.68, 0.23, 0.10, [(0.52, -0.05, 0.20, 0.15)], (0.13, 0.0), 'paint', foot=foot, post_cls='paint', drop=0.02)
        self.wing('spoiler4', 1.92, 1.23, 0.76, 0.29, 0.14, [(0.40, -0.06, 0.18, 0.10)], (0.22, 0.03), 'carbon', foot=foot, post_cls='trim', second=True)

    hood_bumps = {
        1: [lambda x, z: 0.018 * smooth(-0.02, 0.05, 0.28 - x) * smooth(-1.25, -1.1, z) * (1 - smooth(-0.95, -0.8, z))],
        2: [lambda x, z: 0.045 * smooth(-0.02, 0.05, 0.24 - x) * smooth(-1.30, -1.24, z) * (1 - smooth(-1.15, -0.80, z))],
    }

    def hood_cuts(self, k):
        if k == 1: return [Cut(rpoly([(0.09, z, 0.01), (0.26, z + 0.02, 0.01), (0.26, z + 0.05, 0.01), (0.09, z + 0.03, 0.01)]), cls='gap', depth=0.012, only='hood1', wallcls='trim') for z in (-1.16, -1.09, -1.02, -0.95)]
        return [Cut(rpoly([(-0.2, -1.305), (0.225, -1.305), (0.225, -1.245), (-0.2, -1.245)]), cls='grille', only='hood2')]


class Brawler(CleanSill, Street, Car):
    """60s muscle: long hood, short deck, hips over the rear wheels, four lamps in a deep full width grille, chrome."""
    name = 'ironside-brawler'
    L, W, H, WB, R = 5.00, 1.92, 1.34, 2.92, 0.362
    TYRE = 0.235
    ARCH = 0.045
    FLARE = (0.016, 0.07)
    STOCK_RIM = 2
    ROUNDEL = (0.0, 0.62, 0.23)
    ROOF_Z = 0.42
    HOOD_END = -0.6
    INTERIOR_ACCENT = 'seat'
    FRAME_CLS = 'chrome'
    WORD = 'BRAWLER'            # name on the front wings
    SILL_K = (0.70, 0.85)

    def spec(self):
        hw = Line([(-2.46, 0.855), (-1.5, 0.915, 0.5), (-0.35, 0.895, 0.5), (0.45, 0.898, 0.4), (1.45, 0.945, 0.5), (2.54, 0.865)], 0.4)
        yb = Line([(-2.46, 0.27), (-1.9, 0.20), (1.7, 0.20), (2.54, 0.31)], 0.3)
        yt = Line([(-2.46, 0.835), (-0.9, 0.885, 0.5), (0.35, 0.880, 0.3), (1.15, 0.965, 0.35), (2.1, 0.950, 0.3), (2.54, 0.905)], 0.3)
        A = Rail(-2.44, 2.54, hw, Line([(-2.46, 0.60), (-0.4, 0.60, 0.5), (1.4, 0.655, 0.5), (2.54, 0.64)]), 0.055, 0.05, (0.12, 0.17), (0.13, 0.18), 2.5, 2.5)
        self.rails = [
            A.variant(0.10, 0.13, 0.115, yb),
            A.variant(0.03, 0.03, 0.045, yb.shift(0.12)),
            A.variant(0.0, 0.0, 0.0),
            A.variant(-0.025, 0.010, 0.020, lambda z: yt(z) - 0.085 + 0.025 * smooth(-1.6, -2.2, z)),
            A.variant(-0.020, 0.045, 0.055, yt),
            A.variant(0.055, 0.12, 0.150, yt.shift(0.008)),
        ]
        self.radii = [0, 0.09, 0.028, (0.025, 0.045, 0.045), 0.028, 0]
        self.ref = 2
        self.crown = [(-2.46, 0.02), (-0.7, 0.032), (2.54, 0.02)]
        self.ramp = (0.4, 0.35)
        def dome(x, z):     # raised centre spine, widening to the windscreen
            w = 0.25 + 0.075 * (z + 2.3)
            return 0.022 * smooth(-0.034, 0.034, w - x) * smooth(-2.34, -2.05, z) * (1 - smooth(-0.4, 0.2, z))
        self.bumps = [dome]
        self.feature_lines = [[(0.25 + d, -2.25), (0.25 + 0.075 * 1.53 + d, -0.72)] for d in (-0.040, -0.013, 0.013, 0.040)]
        ghw = lambda z: hw(z) - 0.135 - 0.10 * smooth(0.7, 1.5, z)
        ry = Line([(-0.25, 1.245), (0.22, 1.300), (0.80, 1.268)], 0.35)
        rw = Line([(-0.3, 0.60), (0.3, 0.635), (0.9, 0.60)], 0.3)
        base = Rail(-0.80, 1.60, ghw, 0, 0.17, 0.10, (0.17, 0.20), (0.18, 0.22))
        top = Rail(-0.24, 0.80, rw, ry, 0.10, 0.06, (0.14, 0.16), (0.15, 0.17))
        mid = Rail(-0.53, 1.25, lambda z: (ghw(z) + rw(z)) / 2 + 0.014, Line([(-0.5, 1.07), (0.6, 1.09), (1.3, 1.13)]), 0.135, 0.08, (0.155, 0.18), (0.165, 0.195))
        inn = top.variant(0.08, 0.08, 0.085, ry.shift(0.020))
        self.gh_rails = [base, mid, top, inn]
        self.gh_radii = [0, 0.4, 0.055, 0]
        self.roof_crown = 0.020
        self.HOOD = dict(front=0.012, side=0.035, rear=0.07)

    def make_surfaces(self):
        super().make_surfaces()
        self.top.dom_scale = (2.4, 1.0)         # triangles run along the creases of the hood

    seat_z, seat_x, seat_y, seat_back = 0.32, 0.38, 0.32, 0.46
    DASH = dict(z=-0.40, y=0.87)
    dash_w, cabin_end, REAR_BENCH = 1.42, 1.5, 1.1

    def side_cuts(self):
        c = []
        c.append(self.door_cuts(-0.62, 0.68, 0.325, 0.06, 0.02, 0.0))
        # gills in front of the rear wheels
        for i in range(3):
            z = 0.80 + i * 0.062
            c.append(Cut(self.side([(z, 0.70 + i * 0.006, 0.01), (z + 0.026, 0.70 + i * 0.006, 0.01), (z + 0.006, 0.80 + i * 0.006, 0.01), (z - 0.02, 0.80 + i * 0.006, 0.01)]), cls='gap', depth=0.012))
        # side markers
        for z, y, cl in ((-2.17, 0.655, 'amber'), (2.20, 0.675, 'tail')): c.append(Cut(self.side([(z - 0.055, y - 0.018, 0.008), (z + 0.055, y - 0.018, 0.008), (z + 0.055, y + 0.018, 0.008), (z - 0.055, y + 0.018, 0.008)]), cls=cl, depth=-0.003, wallcls='chrome'))
        return c

    def front_cuts(self):
        c = []
        c.append(self.bumper_cut(True, [(-0.5, 0.545), (self.tz(-1.2), 0.545), (self.tz(-1.2), 0.0), (-0.5, 0.0)]))
        # deep grille with the lamps inside
        c.append(Cut(self.front([(-0.3, 0.575), (0.795, 0.575, 0.03), (0.80, 0.752, 0.035), (-0.3, 0.757)]), cls='grille', depth=0.075, wallcls='grille', roll=0.006))
        c.append(Cut(self.front([(-0.3, 0.325), (0.55, 0.325, 0.025), (0.60, 0.415, 0.03), (-0.3, 0.415)]), cls='grille', depth=0.04, wallcls='gap', roll=0.006))
        return c

    def rear_cuts(self):
        c = []
        c.append(self.bumper_cut(False, [(self.tz(1.2), 0.585), (5.5, 0.585), (5.5, 0.0), (self.tz(1.2), 0.0)]))
        # tail panel, two long lamps a side
        c.append(Cut(self.rear([(-0.3, 0.635), (0.80, 0.635, 0.03), (0.80, 0.825, 0.03), (-0.3, 0.832)]), cls='housing', depth=0.028, wallcls='gap', roll=0.005))
        for y0, y1 in ((0.654, 0.716), (0.738, 0.800)):
            c.append(Cut(self.rear([(0.31, y0, 0.012), (0.785, y0, 0.02), (0.785, y1, 0.02), (0.31, y1, 0.012)]), cls='tail', depth=0.006, wallcls='chrome', roll=0.004))
            if not Detail.lod: c += [Cut(self.rear([(x - 0.004, y0 + 0.002), (x + 0.004, y0 + 0.002), (x + 0.004, y1 - 0.002), (x - 0.004, y1 - 0.002)]), cls='taildark') for x in (0.47, 0.63)]
        return c + self.boot(0.62, 0.858, 1.70, 0.60)

    def top_cuts(self): return self.boot_top()

    def windows(self):
        ka, kb = 0.17, 1.70
        self.door_gh = self.gk([(-0.60, -0.2), (('t', 1.70), 1.78, 0.04), (0.655, 1.78, 0.02), (0.69, -0.2)])
        return [
            ('glass', self.gk([(('t', -1), 0.12), (('t', 1.40), 0.12, 0.05), (('t', 1.42), 1.69, 0.05), (('t', -1), 1.69)]), 0.018),
            ('glassdoorR', self.gk([(('t', 1.86), ka, 0.02), (('t', 1.82), kb, 0.05), (0.60, kb, 0.03), (0.635, ka, 0.03)]), 0.015),
            ('glass', self.gk([(('t', 3.72), 0.15, 0.06), (('t', 3.66), 1.66, 0.06), (('t', 6), 1.66), (('t', 6), 0.15)]), 0.018),
        ]

    def side_details(self):
        self.handle(0.50, 0.770, cls='chrome', w=0.17)
        self.arch_lip('chrome', 0.005, 0.012)
        if self.WORD: self.side_word(self.WORD, 0.060, -0.86, 0.730, wide=1.1, space=1.15, thick=0.003, sides=False)
        # rocker trim and window sill chrome
        P, O = self.bottom_path(self.tz(-0.92), self.tz(0.92), 8 if not Detail.lod else 3)
        self.blade('shell', P + [0, 0.05, 0], O, [(0.02, -0.02), (0.048, -0.012), (0.056, 0.012), (0.040, 0.02)], 'chrome', prio=1)

    def front_details(self):
        for i, (x, r) in enumerate(((0.69, 0.077), (0.525, 0.068))):
            P, N = self.on_front(x, 0.672)
            c = P + [0, 0, 0.035]
            self.reflector(c, (0.02, 0, -1), r)
            if i == 0: self.anchors['headlights'] += [[c[0], c[1], c[2] - 0.05], [-c[0], c[1], c[2] - 0.05]]
        self.slats((0.605, 0.6385, 0.672, 0.7055, 0.739), 0, 0.42, cls='chrome', depth=0.02, h=0.0035, out=0.030)
        P, N = self.on_front(0.0005, 0.672)
        self.emblem(ANVIL, 0, 0, 0.062, h=0.014, PN=(P + [0, 0, 0.026], np.array([0, 0, -1.0])))
        # chrome blade bumpers
        self.chrome_bumper('bumperF', 0.0, 1.98, 0.500, 0.036, 0.045)
        self.overrider('bumperF', self.on_front(0.40, 0.500)[0] - [0, 0, 0.045])

    def rear_details(self):
        self.chrome_bumper('bumperR', 3.05, 5.0, 0.535, 0.036, 0.042)
        self.overrider('bumperR', self.on_rear(0.40, 0.535)[0] + [0, 0, 0.042])
        P = self.on_rear(0.60, 0.73)[0]
        self.anchors['taillights'] += [[P[0], P[1], P[2]], [-P[0], P[1], P[2]]]
        P, N = self.on_rear(0.001, 0.73)
        self.dome('shell', 'chrome', P + [0, 0, -0.026], (0, 0, 1), 0.055, 0.03, 20, mirror=False)
        self.ring('shell', 'chrome', P + [0, 0, -0.026], (0, 0, 1), [(-0.01, 0.070), (0.010, 0.070), (0.014, 0.062), (0.004, 0.056)], 22, mirror=False)

    def overrider(self, part, c):
        """Upright horn on a chrome bumper."""
        if not Detail.lod: self.box(part, 'chrome', (0.046, 0.115, 0.040), c, 0.016, seg=2)

    def chrome_bumper(self, part, t0, t1, y, h, out, tuck=False):
        s = self.skin
        n = 26 if not Detail.lod else 9
        S = np.linspace(s.S(t0), s.S(t1), n)
        yy = y + 0.0 * S
        P = np.array([s.P(np.array([[q, self.vy(s, q, v)]]))[0] for q, v in zip(S, yy)])
        T = np.gradient(P, axis=0); T[:, 1] = 0; T /= np.linalg.norm(T, axis=1, keepdims=True)
        O = np.stack([T[:, 2], 0 * S, -T[:, 0]], 1)
        a = np.linspace(-math.pi / 2, math.pi / 2, 7 if not Detail.lod else 4)
        pr = [(-0.03, -h)] + [(out * (0.35 + 0.65 * math.cos(q)), h * math.sin(q)) for q in a] + [(-0.03, h)]
        q = np.linspace(0, 1, n) if t0 < 2 else np.linspace(1, 0, n)
        self.blade(part, P, O, pr, 'chrome', prio=1, taper=np.sqrt(np.clip((1 - q) / 0.07, 0.0, 1)) if tuck else None)

    MIRROR = dict(z=-0.40, y=0.985, size=(0.15, 0.105, 0.085), out=0.07, cls='chrome')
    EXH = [dict(x=0.52, y=0.275, r=0.040)]
    PLATE_AT = dict(y=0.44, panel='bumperR')

    def spoilers(self):
        self.tail_spoilers(((1, 0.055, 0.035), (2, 0.13, 0.095)))
        foot = lambda x, z: np.array([x, self.deck_y(x, min(z, 2.4)), min(z, 2.4)])
        self.wing('spoiler3', 2.30, 1.13, 0.76, 0.25, 0.08, [(0.60, -0.04, 0.24, 0.18)], (0.14, 0.0), 'paint', foot=foot, post_cls='paint', drop=0.02)
        self.wing('spoiler4', 2.32, 1.36, 0.86, 0.32, 0.14, [(0.44, -0.08, 0.2, 0.12)], (0.24, 0.03), 'carbon', foot=foot, post_cls='trim', second=True)

    hood_bumps = {
        1: [lambda x, z: 0.060 * smooth(-0.02, 0.035, 0.235 - x) * smooth(-1.72, -1.66, z) * (1 - smooth(-1.45, -0.80, z))],
        2: [lambda x, z: 0.085 * smooth(-0.02, 0.05, 0.24 - x) * smooth(-1.86, -1.78, z) * (1 - smooth(-1.2, -0.78, z))],
    }

    def hood_cuts(self, k):
        z = -1.725 if k == 1 else -1.865
        return [Cut(rpoly([(0.014, z), (0.215, z), (0.215, z + 0.058), (0.014, z + 0.058)]), cls='gap', only='hood%d' % k)]


class Raiden(Street, Car):
    """Turbo four-door: angry slim lamps, big intercooler mouth, hood scoop, blistered arches."""
    name = 'kitsune-raiden'
    L, W, H, WB, R = 4.60, 1.80, 1.37, 2.68, 0.338
    TYRE = 0.225
    ARCH = 0.040
    FLARE = (0.040, 0.13)
    STOCK_RIM = 3
    LOW = True
    DOORS = 4
    ROUNDEL = (-0.28, 0.62, 0.20)
    ROOF_Z = 0.38
    HOOD_END = -0.8

    def spec(self):
        hw = Line([(-2.28, 0.775), (-1.35, 0.835), (-0.3, 0.850), (1.35, 0.850), (2.30, 0.785)], 0.5)
        yb = Line([(-2.28, 0.17), (-1.6, 0.165), (1.6, 0.165), (2.30, 0.23)], 0.3)
        yt = Line([(-2.28, 0.690), (-1.95, 0.765, 0.15), (-0.80, 0.905, 0.4), (0.6, 0.950, 0.5), (1.6, 0.990, 0.4), (2.30, 0.985)], 0.3)
        A = Rail(-2.28, 2.30, hw, Line([(-2.28, 0.50), (-1.2, 0.53, 0.5), (2.30, 0.62)]), 0.13, 0.07, (0.24, 0.32), (0.18, 0.22))
        self.rails = [
            A.variant(0.050, 0.09, 0.060, yb),
            A.variant(0.000, 0.012, 0.006, yb.shift(0.055)),
            A.variant(0.005, 0.0, 0.004),
            A.variant(0.050, 0.004, 0.012, lambda z: yt(z) - 0.105 + 0.03 * smooth(-1.5, -2.2, z)),
            A.variant(0.095, 0.035, 0.062, yt),
            A.variant(0.19, 0.10, 0.135, yt.shift(0.010)),
        ]
        self.radii = [0, 0.032, 0.10, 0.030, (0.06, 0.05, 0.035), 0]
        self.ref = 2
        self.crown = [(-2.28, 0.03), (-0.8, 0.045), (2.30, 0.025)]
        self.ramp = (0.45, 0.3)
        def rise(x, z):
            w = 0.36 + 0.13 * (z + 2.0)
            return 0.020 * smooth(-0.03, 0.03, w - x) * smooth(-2.0, -1.6, z) * (1 - smooth(-0.7, 0, z))
        self.bumps = [rise]
        self.feature_lines = [[(0.36 + d, -2.0), (0.36 + 0.13 * 1.15 + d, -0.85)] for d in (-0.03, 0, 0.03)]
        ghw = lambda z: hw(z) - 0.115 - 0.07 * smooth(1.0, 1.7, z)
        ry = Line([(-0.3, 1.285), (0.30, 1.338), (1.05, 1.305)], 0.4)
        rw = Line([(-0.3, 0.575), (0.4, 0.61), (1.2, 0.58)], 0.3)
        base = Rail(-1.00, 1.70, ghw, 0, 0.19, 0.08, (0.17, 0.21), (0.17, 0.19))
        top = Rail(-0.27, 1.06, rw, ry, 0.10, 0.05, (0.14, 0.17), (0.15, 0.16))
        mid = Rail(-0.65, 1.41, lambda z: (ghw(z) + rw(z)) / 2 + 0.014, Line([(-0.7, 1.09), (0.4, 1.13), (1.5, 1.16)]), 0.145, 0.065, (0.155, 0.19), (0.16, 0.175))
        inn = top.variant(0.08, 0.07, 0.08, ry.shift(0.020))
        self.gh_rails = [base, mid, top, inn]
        self.gh_radii = [0, 0.4, 0.055, 0]
        self.roof_crown = 0.022
        self.HOOD = dict(front=0.012, side=0.03, rear=0.06)

    seat_z, seat_x, seat_y, seat_back = 0.18, 0.36, 0.33, 0.50
    DASH = dict(z=-0.56, y=0.88)
    dash_w, cabin_end, REAR_BENCH = 1.36, 1.6, 1.12

    def side_cuts(self):
        c = []
        c.append(self.door_cuts(-0.86, 0.28, 0.315, 0.06, 0.05, 0.03))
        c.append(self.rear_door(0.28, 1.13, 0.315, 0.06, 0.03, 0.02))
        # vent behind the front wheel
        if self.SCOOP: c.append(Cut(self.side([(-0.925, 0.50, 0.012), (-0.895, 0.50, 0.012), (-0.905, 0.66, 0.012), (-0.955, 0.66, 0.012)]), cls='gap', depth=0.014))
        return c + [self.handle_cut(0.13, 0.835), self.handle_cut(0.92, 0.865), self.fuel_flap(1.52, 0.850, 0.062)]

    def front_cuts(self):
        c = []
        lamp = [(0.455, 0.612, 0.02), (0.76, 0.622, 0.03), (0.775, 0.705, 0.03), (0.70, 0.712, 0.03), (0.445, 0.655, 0.02)]
        c.append(self.bumper_cut(True, [(-0.5, 0.605), (0.75, 0.600), (1.25, 0.585), (self.tz(-1.15), 0.60), (self.tz(-1.15), 0.0), (-0.5, 0.0)]))
        # intercooler mouth, corner intakes, upper slot
        c.append(Cut(self.front([(-0.3, 0.270), (0.40, 0.270, 0.03), (0.47, 0.465, 0.04), (-0.3, 0.475)]), cls='grille', depth=0.06, wallcls='trim', roll=0.008))
        if not Detail.lod: c.append(Cut(self.front([(-0.3, 0.295), (0.355, 0.295, 0.01), (0.355, 0.448, 0.01), (-0.3, 0.452)]), cls='disc', depth=0.055, wallcls='gap'))
        c.append(Cut(self.front([(0.535, 0.270, 0.03), (0.74, 0.278, 0.03), (0.745, 0.415, 0.03), (0.585, 0.415, 0.04)]), cls='grille', depth=0.045, wallcls='trim', roll=0.006))
        c.append(Cut(self.front([(-0.3, 0.535), (0.34, 0.535, 0.02), (0.38, 0.585, 0.015), (-0.3, 0.592)]), cls='grille', depth=0.03, wallcls='gap', roll=0.004))
        c.append(Cut(self.front(lamp), cls='housing', depth=0.030, wallcls='gap', roll=0.004))
        c.append(Cut(self.front([(-0.3, 0.05), (0.80, 0.05), (0.80, 0.202), (-0.3, 0.206)]), cls='trim'))
        return c

    def rear_cuts(self):
        c = []
        c.append(self.bumper_cut(False, [(self.tz(1.15), 0.66), (5.5, 0.66), (5.5, 0.0), (self.tz(1.15), 0.0)]))
        # tail lamps
        c.append(Cut(self.rear([(0.44, 0.715, 0.02), (0.755, 0.715, 0.04), (0.755, 0.865, 0.04), (0.415, 0.865, 0.02)]), cls='housing', depth=0.008, wallcls='gap'))
        c.append(Cut(self.rear([(0.455, 0.796, 0.012), (0.742, 0.796, 0.03), (0.742, 0.852, 0.03), (0.440, 0.852, 0.012)]), cls='tail', depth=0.0, wallcls='taildark'))
        c.append(Cut(self.rear([(0.605, 0.730, 0.02), (0.742, 0.730, 0.03), (0.742, 0.782, 0.02), (0.605, 0.782, 0.01)]), cls='tail', depth=0.0, wallcls='taildark'))
        c.append(Cut(self.rear([(0.460, 0.730, 0.012), (0.592, 0.730, 0.01), (0.592, 0.782, 0.01), (0.455, 0.782, 0.012)]), cls='reverse', depth=0.002, wallcls='taildark'))
        c += self.tail_ribs(0.45, 0.735, (0.814, 0.833), 0.003)
        # lower bumper in black with a diffuser cut out
        c.append(Cut(self.rear([(-0.3, 0.15), (0.58, 0.15, 0.0), (0.50, 0.335, 0.04), (-0.3, 0.335)]), cls='trim'))
        return c + self.boot(0.40, 0.70, 1.80, 0.42)

    def windows(self):
        ka, kb = 0.17, 1.70
        self.door_gh = self.gk([(-0.80, -0.2), (('t', 1.70), 1.78, 0.04), (0.285, 1.78, 0.02), (0.315, -0.2)])
        self.door2_gh = self.gk([(0.315, -0.2), (0.285, 1.78, 0.02), (0.86, 1.78, 0.05), (1.20, -0.2)])
        return [
            ('glass', self.gk([(('t', -1), 0.11), (('t', 1.40), 0.11, 0.05), (('t', 1.42), 1.69, 0.05), (('t', -1), 1.69)]), 0.016),
            ('glassdoorR', self.gk([(('t', 1.86), ka, 0.02), (('t', 1.82), kb, 0.05), (0.245, kb, 0.02), (0.27, ka, 0.02)]), 0.014),
            ('glass', self.gk([(0.36, ka, 0.02), (0.335, kb, 0.02), (0.80, kb, 0.05), (1.10, ka, 0.05)]), 0.014),
            ('glass', self.gk([(('t', 3.70), 0.15, 0.06), (('t', 3.66), 1.68, 0.06), (('t', 6), 1.68), (('t', 6), 0.15)]), 0.018),
        ]

    def gh_cuts(self):
        return [Cut(self.gk([(0.255, 0.10), (0.23, 1.76), (0.35, 1.76), (0.375, 0.10)]), cls='trim')]

    def side_details(self):
        self.pull_handle(0.13, 0.835)
        self.pull_handle(0.92, 0.865, 'shell')

    def front_details(self):
        for i, (x, y, r) in enumerate(((0.665, 0.655, 0.036), (0.555, 0.640, 0.028))):
            c = self.projector(x, y, r, sink=0.010)
            if i == 0: self.anchors['headlights'] += [[c[0], c[1], c[2] - 0.04], [-c[0], c[1], c[2] - 0.04]]
        self.slats((0.305, 0.345, 0.385, 0.425), 0, 0.40, 'bumperF', depth=0.02, out=0.03)
        P, N = self.on_front(0.0005, 0.563)
        self.emblem(FOX, 0, 0, 0.040, PN=(P + [0, 0, 0.004], N))
        self.projector(0.665, 0.335, 0.034, part='bumperF', cls='drl', sink=0.02)

    def rear_details(self):
        P = self.on_rear(0.60, 0.80)[0]
        self.anchors['taillights'] += [[P[0], P[1], P[2]], [-P[0], P[1], P[2]]]
        self.fins((0.0, 0.14, 0.28), 0.225, 0.315)
        self.badge(0.865, 0.036, False, cls='chrome')
        self.tail_word('RAIDEN', 0.044, 0.265, 0.752, 'chrome', wide=1.1)

    MIRROR = dict(z=-0.50, y=1.03, size=(0.17, 0.11, 0.105), out=0.075)
    EXH = [dict(x=0.50, y=0.265, r=0.055, both=False)]
    PLATE_AT = dict(y=0.52, panel='bumperR')

    # the scoop is part of the standard hood
    hood_bumps = {
        1: [lambda x, z: 0.0 * x],
        2: [lambda x, z: 0.020 * smooth(-0.02, 0.05, 0.26 - x) * smooth(-1.9, -1.5, z) * (1 - smooth(-1.1, -0.9, z))],
    }

    SCOOP = True                # hood scoop and vents of the turbo

    def details(self):
        super().details()
        if self.SCOOP:
            for k, lift in enumerate((0, 0, 0.020)): self.scoop('hood%d' % k, lambda x, z: self.deck_y(x, z) + lift * float(smooth(-1.9, -1.5, z) * (1 - smooth(-1.1, -0.9, z))), -1.36, -0.93, 0.46, 0.066, 'carbon' if k == 2 else 'paint')

    def top_cuts(self):
        return self.boot_top()

    def hood_cuts(self, k):
        c = []
        for i in range(3 if k == 1 else 4):
            z = -1.72 + i * 0.075
            c.append(Cut(rpoly([(0.16, z, 0.01), (0.345, z - 0.04, 0.01), (0.345, z - 0.005, 0.01), (0.16, z + 0.035, 0.01)]), cls='gap', depth=0.014, only='hood%d' % k, wallcls='trim'))
        return c

    def spoilers(self):
        self.tail_spoilers(((1, 0.045, 0.028), (2, 0.11, 0.085)))
        foot = lambda x, z: np.array([x, self.deck_y(x, min(z, 2.2)), min(z, 2.2)])
        self.wing('spoiler3', 2.10, 1.245, 0.72, 0.25, 0.10, [(0.62, -0.05, 0.22, 0.17), (0.0005, -0.03, 0.12, 0.08)], (0.15, 0.0), 'paint', foot=foot, post_cls='paint', drop=0.015)
        self.wing('spoiler4', 2.12, 1.43, 0.80, 0.30, 0.14, [(0.42, -0.08, 0.2, 0.11)], (0.24, 0.03), 'carbon', foot=foot, post_cls='trim', second=True)


class Stiletto(Street, Car):
    """Mid-engine sports car: cab forward, high front wings, big intakes behind the doors, slatted engine cover, cut-off tail."""
    name = 'valkyr-stiletto'
    ENGINE = False
    L, W, H, WB, R = 4.35, 1.90, 1.17, 2.55, 0.348
    TYRE = 0.25
    ARCH = 0.038
    FLARE = (0.020, 0.10)
    STOCK_RIM = 3
    LOW = True
    ROUNDEL = (-0.30, 0.50, 0.18)
    ROOF_Z = 0.05
    HOOD_END = -1.0
    HANDLE = 'trim'

    def spec(self):
        hw = Line([(-2.18, 0.80), (-1.35, 0.895, 0.5), (-0.35, 0.872, 0.5), (0.45, 0.905, 0.4), (1.25, 0.938, 0.5), (2.16, 0.865)], 0.45)
        yb = Line([(-2.18, 0.155), (-1.5, 0.135), (1.5, 0.140), (2.16, 0.22)], 0.3)
        yt = Line([(-2.18, 0.535), (-1.80, 0.690, 0.25), (-1.25, 0.808, 0.3), (-0.45, 0.760, 0.4), (0.5, 0.820, 0.4), (1.30, 0.900, 0.4), (2.16, 0.875)], 0.35)
        self.yt = yt
        A = Rail(-2.18, 2.17, hw, Line([(-2.18, 0.40), (-1.2, 0.44, 0.5), (0.4, 0.52, 0.5), (1.3, 0.60, 0.5), (2.17, 0.62)]), 0.24, 0.10, (0.28, 0.40), (0.20, 0.24))
        self.rails = [
            A.variant(0.060, 0.14, 0.085, yb),
            A.variant(0.000, 0.03, 0.020, yb.shift(0.045)),
            A.variant(0.005, 0.0, 0.0),
            A.variant(0.075, -0.004, 0.024, lambda z: yt(z) - 0.095 + 0.03 * smooth(-1.5, -2.1, z)),
            A.variant(0.145, 0.020, 0.085, yt),
            A.variant(0.27, 0.085, 0.185, lambda z: yt(z) + 0.002 - 0.012 * smooth(-2.0, -1.4, z) * (1 - smooth(-0.6, 0.2, z))),
        ]
        self.radii = [0, 0.028, 0.045, 0.055, (0.08, 0.075, 0.05), 0]
        self.ref = 2
        self.crown = Line([(-2.18, 0.02), (-1.6, -0.030, 0.2), (-1.0, 0.015, 0.3), (0.6, 0.02), (1.3, -0.01), (2.17, 0.004)], 0.3)
        self.ramp = (0.4, 0.25)
        def spine(x, z):
            w = 0.16 + 0.20 * (z + 2.0)
            return 0.016 * smooth(-0.03, 0.03, w - x) * smooth(-1.86, -1.6, z) * (1 - smooth(-0.6, 0, z))
        self.bumps = [spine]
        self.feature_lines = [[(0.16 + 0.04 + d, -1.8), (0.16 + 0.2 * 0.9 + d, -1.1)] for d in (-0.03, 0, 0.03)]
        ghw = lambda z: Line([(-1.2, 0.755), (-0.3, 0.755), (0.6, 0.72), (1.6, 0.53)], 0.4)(z)
        ry = Line([(-0.35, 1.085), (0.05, 1.135), (0.55, 1.095)], 0.3)
        rw = Line([(-0.4, 0.50), (0.0, 0.515), (0.6, 0.47)], 0.3)
        base = Rail(-1.22, 1.42, ghw, 0, 0.27, 0.10, (0.19, 0.27), (0.17, 0.24))
        top = Rail(-0.36, 0.56, rw, ry, 0.12, 0.05, (0.14, 0.17), (0.14, 0.15))
        mid = Rail(-0.80, 1.04, lambda z: 0.648 - 0.03 * smooth(0.2, 1.0, z), Line([(-0.8, 0.945), (0.2, 0.985), (1.05, 1.020)]), 0.195, 0.075, (0.165, 0.22), (0.155, 0.195))
        inn = top.variant(0.075, 0.07, 0.075, ry.shift(0.020))
        self.gh_rails = [base, mid, top, inn]
        self.gh_radii = [0, 0.4, 0.06, 0]
        self.roof_crown = 0.018
        self.HOOD = dict(front=0.02, side=0.05, rear=0.05)

    seat_z, seat_x, seat_y, seat_back = 0.18, 0.34, 0.22, 0.46
    DASH = dict(z=-0.62, y=0.76)
    dash_w, cabin_end = 1.34, 0.62

    def side_cuts(self):
        c = []
        c.append(self.door_cuts(-0.82, 0.36, 0.275, 0.07, 0.06, 0.10))
        # intake behind the door
        c.append(Cut(self.side([(0.500, 0.350, 0.03), (0.770, 0.345, 0.04), (0.745, 0.470, 0.05), (0.700, 0.735, 0.04), (0.600, 0.715, 0.02)]), cls='grille', depth=0.085, wallcls='paint', roll=0.012))
        # bare carbon sill, like the other cars of the house
        c.append(Cut(self.ty([(self.tz(-1.1), 0.205), (self.tz(1.1), 0.218), (self.tz(1.1), 0.0), (self.tz(-1.1), 0.0)]), cls='carbon'))
        return c

    def front_cuts(self):
        c = []
        c.append(self.bumper_cut(True, [(-0.5, 0.470), (0.8, 0.470), (1.35, 0.50), (self.tz(-1.1), 0.56), (self.tz(-1.1), 0.0), (-0.5, 0.0)]))
        # full width lower mouth split by two struts
        c.append(Cut(self.front([(-0.3, 0.236), (0.33, 0.236, 0.02), (0.38, 0.335, 0.03), (-0.3, 0.340)]), cls='grille', depth=0.06, wallcls='trim', roll=0.008))
        c.append(Cut(self.front([(0.43, 0.236, 0.03), (0.76, 0.246, 0.03), (0.735, 0.375, 0.04), (0.49, 0.340, 0.03)]), cls='grille', depth=0.07, wallcls='trim', roll=0.008))
        # lamps: long blades on top of the wings
        c.append(Cut(self.front([(0.485, 0.488, 0.02), (0.735, 0.535, 0.03), (0.755, 0.612, 0.03), (0.70, 0.618, 0.03), (0.50, 0.530, 0.02)]), cls='housing', depth=0.028, wallcls='gap', roll=0.004))
        c.append(Cut(self.front([(-0.3, 0.03), (0.86, 0.03), (0.86, 0.180), (-0.3, 0.176)]), cls='trim'))
        return c

    def rear_cuts(self):
        c = []
        c.append(self.bumper_cut(False, [(self.tz(1.1), 0.50), (3.4, 0.50), (3.8, 0.49), (5.5, 0.49), (5.5, 0.0), (self.tz(1.1), 0.0)]))
        # tail: black mesh panel, four round lamps
        c.append(Cut(self.rear([(-0.3, 0.560), (0.785, 0.565, 0.05), (0.770, 0.785, 0.06), (-0.3, 0.800)]), cls='grille', depth=0.030, wallcls='gap', roll=0.006))
        c.append(Cut(self.rear([(-0.3, 0.12), (0.66, 0.12), (0.60, 0.345, 0.05), (-0.3, 0.360)]), cls='trim'))
        c.append(Cut(self.rear([(0.70, 0.300, 0.02), (0.800, 0.320, 0.02), (0.790, 0.455, 0.02), (0.715, 0.440, 0.02)]), cls='gap', depth=0.03))
        return c

    def top_cuts(self):
        # engine cover with slats
        c = [Cut(rpoly([(-0.2, 1.425), (0.60, 1.405, 0.04), (0.665, 1.98, 0.05), (-0.2, 2.01)]), panel='shell', gap=0.0034)] if not Detail.lod else []
        for i in range(5):
            z = 1.46 + i * 0.098
            w = 0.50 + 0.012 * i
            c.append(Cut(rpoly([(-0.2, z), (w, z - 0.012, 0.02), (w, z + 0.045, 0.02), (-0.2, z + 0.057)]), cls='gap', depth=0.03, wallcls='trim', roll=0.004))
        return c

    def windows(self):
        ka, kb = 0.17, 1.68
        self.door_gh = self.gk([(-0.80, -0.2), (('t', 1.68), 1.78, 0.04), (0.33, 1.78, 0.03), (0.455, -0.2)])
        return [
            ('glass', self.gk([(('t', -1), 0.08), (('t', 1.42), 0.08, 0.06), (('t', 1.42), 1.69, 0.05), (('t', -1), 1.69)]), 0.012),
            ('glassdoorR', self.gk([(('t', 1.84), ka, 0.03), (('t', 1.80), kb, 0.06), (0.275, kb, 0.05), (0.39, ka, 0.04)]), 0.012),
            ('glass', self.gk([(('t', 3.70), 0.30, 0.06), (('t', 3.62), 1.62, 0.06), (('t', 6), 1.62), (('t', 6), 0.30)]), 0.016),
        ]

    def gh_cuts(self):
        # black band that joins the side glass with the intake
        return [Cut(self.gk([(0.36, 0.17), (0.25, 1.68, 0.02), (0.44, 1.66, 0.04), (0.98, 0.17, 0.05)]), cls='trim')]

    def side_details(self):
        self.handle(0.24, 0.655, w=0.14)
        self.blinker(-0.86, 0.60, 0.05, 0.018)
        P, O = self.bottom_path(self.tz(-0.88), self.tz(0.88), 8 if not Detail.lod else 3)
        self.blade('shell', P, O, [(-0.02, -0.010), (0.046, -0.010), (0.052, -0.002), (0.044, 0.008), (0.0, 0.020)], 'carbon', sharp=(1, 3), prio=1)
        # vanes in the side intake
        if not Detail.lod:
            for y in (0.44, 0.53, 0.62):
                P, N = self.on_side(0.69, y)
                self.box('shell', 'trim', (0.012, 0.012, 0.20), P + [-0.045, 0, 0], 0.004, seg=0)

    def front_details(self):
        for i, (x, y, r) in enumerate(((0.690, 0.565, 0.034), (0.595, 0.538, 0.030))):
            c = self.projector(x, y, r, sink=0.014, axis=(0.15, 0.25, -1))
            if i == 0: self.anchors['headlights'] += [[c[0], c[1], c[2] - 0.05], [-c[0], c[1], c[2] - 0.05]]
        # light blade along the lower edge of the lamp
        xs = np.linspace(0.50, 0.735, 8)
        P = np.array([self.on_front(x, 0.500 + (x - 0.50) * 0.205)[0] for x in xs])
        N = np.array([self.on_front(x, 0.500 + (x - 0.50) * 0.205)[1] for x in xs])
        self.m.add('shell', 'drl', *tube(P - N * 0.014, 0.0055, 5), prio=1)
        P, N = self.on_front(0.0005, 0.415)
        self.emblem(WINGS, 0, 0, 0.040, PN=(P, N))
        self.slats((0.266, 0.288, 0.310), 0, 0.33, 'bumperF', depth=0.02, h=0.0035, out=0.020)
        self.slats((0.272, 0.305), 0.47, 0.735, 'bumperF', cls='carbon', depth=0.03, h=0.0045, out=0.024, n=4)

    def rear_details(self):
        self.slats((0.345, 0.385, 0.425), 0.722, 0.782, 'bumperR', depth=0.02, h=0.004, out=0.010, front=False, n=2)
        for x, r in ((0.655, 0.074), (0.475, 0.066)):
            P, N = self.on_rear(x, 0.680)
            c = P - [0, 0, 0.012]
            a = (0.06, 0.0, 1)
            self.ring('shell', 'trim', c, a, [(-0.03, r * 1.12), (0.012, r * 1.12), (0.016, r * 1.02), (0.006, r * 0.94)], 24)
            self.ring('shell', 'tail', c, a, [(0.004, r * 0.95), (0.014, r * 0.80), (0.012, r * 0.52)], 24)
            self.dome('shell', 'taildark', c + [0, 0, 0.006], a, r * 0.54, 0.008, 16)
            self.anchors['taillights'] += [[P[0], P[1], P[2]], [-P[0], P[1], P[2]]] if x > 0.6 else []
        self.slats((0.60, 0.64, 0.68, 0.72, 0.76), 0, 0.38, cls='trim', depth=0.02, h=0.004, out=0.018, front=False)
        self.front_word('VALKYR', 0.074, 0.684, False, wide=1.2, space=1.35, thick=0.004)
        self.fins((0.26, 0.40, 0.53), 0.215, 0.330)

    WIPERS = ((-0.34, 0.30),)

    def cabin(self):
        super().cabin()
        self.mid_engine(0.76, 1.24, 0.83)

    MIRROR = dict(z=-0.66, y=0.865, size=(0.17, 0.095, 0.10), out=0.11)
    EXH = [dict(x=0.13, y=0.275, r=0.052, cls='exhaust')]
    PLATE_AT = dict(y=0.430, panel='bumperR')

    def spoilers(self):
        self.tail_spoilers(((1, 0.05, 0.030), (2, 0.12, 0.090)))
        foot = lambda x, z: np.array([x, self.deck_y(x, min(z, 2.02)), min(z, 2.02)])
        self.wing('spoiler3', 2.02, 1.06, 0.78, 0.25, 0.09, [(0.58, -0.06, 0.20, 0.15)], (0.13, 0.0), 'paint', foot=foot, post_cls='paint', drop=0.02)
        self.wing('spoiler4', 2.05, 1.25, 0.86, 0.31, 0.14, [(0.42, -0.12, 0.2, 0.11)], (0.23, 0.03), 'carbon', foot=foot, post_cls='trim', second=True)

    hood_bumps = {1: [], 2: []}

    def hood_cuts(self, k):
        if k == 1: return [Cut(rpoly([(0.10, -1.42, 0.03), (0.30, -1.36, 0.03), (0.33, -1.24, 0.03), (0.10, -1.27, 0.03)]), cls='grille', depth=0.03, only='hood1', wallcls='paint', roll=0.008)]
        return [Cut(rpoly([(0.10, z, 0.012), (0.30, z + 0.03, 0.012), (0.30, z + 0.065, 0.012), (0.10, z + 0.035, 0.012)]), cls='gap', depth=0.02, only='hood2', wallcls='trim') for z in (-1.52, -1.44, -1.36, -1.28)]


class Phantom(Street, Car):
    """Hypercar: teardrop cockpit between muscular wings, black roof, carbon sills, blades of light front and rear."""
    name = 'aurion-phantom'
    ENGINE = False
    L, W, H, WB, R = 4.70, 2.05, 1.07, 2.75, 0.358
    TYRE = 0.27
    ARCH = 0.036
    FLARE = (0.012, 0.09)
    STOCK_RIM = 3
    LOW = True
    ROUNDEL = (-0.40, 0.42, 0.155)
    ROOF_Z = -0.05
    HOOD_END = -1.15
    ROOF_CLS = 'paint2'
    PILLAR = 'paint2'
    HANDLE = 'trim'

    def spec(self):
        hw = Line([(-2.36, 0.86), (-1.40, 0.985, 0.4), (-0.45, 0.905, 0.4), (0.5, 0.945, 0.5), (1.38, 1.015, 0.5), (2.34, 0.93)], 0.45)
        yb = Line([(-2.36, 0.135), (-1.6, 0.120), (1.6, 0.125), (2.34, 0.24)], 0.3)
        yt = Line([(-2.36, 0.430), (-1.95, 0.660, 0.28), (-1.36, 0.830, 0.32), (-0.45, 0.680, 0.40), (0.45, 0.750, 0.4), (1.40, 0.875, 0.45), (2.34, 0.795)], 0.35)
        self.yt = yt
        A = Rail(-2.36, 2.34, hw, Line([(-2.36, 0.33), (-1.3, 0.40, 0.5), (-0.2, 0.36, 0.5), (0.8, 0.50, 0.5), (2.34, 0.60)]), 0.34, 0.12, (0.30, 0.46), (0.22, 0.26), 2.0, 2.4)
        self.rails = [
            A.variant(0.060, 0.24, 0.110, yb),
            A.variant(-0.010, 0.08, 0.045, yb.shift(0.040)),
            A.variant(0.015, 0.0, 0.0),
            A.variant(0.105, 0.010, 0.030, lambda z: yt(z) - 0.090 + 0.035 * smooth(-1.6, -2.2, z)),
            A.variant(0.185, 0.045, 0.110, yt),
            A.variant(0.34, 0.12, 0.235, lambda z: yt(z) + 0.004 - 0.03 * smooth(-2.1, -1.5, z) * (1 - smooth(-0.9, 0.0, z)) - 0.02 * smooth(0.7, 1.4, z)),
        ]
        self.radii = [0, 0.026, 0.030, 0.050, (0.09, 0.085, 0.05), 0]
        self.ref = 2
        self.crown = Line([(-2.36, 0.02), (-1.75, -0.055, 0.3), (-1.3, -0.075, 0.2), (-0.9, 0.00, 0.3), (0.4, 0.02), (1.3, -0.035, 0.4), (2.34, 0.0)], 0.3)
        self.ramp = (0.45, 0.3)
        # central spine behind the cockpit, runs out in the tail
        def fin(x, z): return 0.10 * smooth(1.0, 1.3, z) * (1 - smooth(1.6, 2.15, z)) * np.exp(-(x / 0.20) ** 2)
        self.bumps = [fin]
        ghw = Line([(-1.5, 0.66), (-0.4, 0.70, 0.5), (0.5, 0.60, 0.5), (1.7, 0.26)], 0.5)
        ry = Line([(-0.45, 0.975), (-0.02, 1.032), (0.55, 0.985)], 0.35)
        rw = Line([(-0.5, 0.445), (0.0, 0.460), (0.7, 0.36)], 0.3)
        base = Rail(-1.40, 1.62, ghw, 0, 0.36, 0.10, (0.20, 0.32), (0.12, 0.22), 2.0, 2.0)
        top = Rail(-0.44, 0.66, rw, ry, 0.14, 0.06, (0.14, 0.18), (0.12, 0.15), 2.0, 2.0)
        mid = Rail(-0.93, 1.20, lambda z: Line([(-0.9, 0.575), (-0.2, 0.598), (0.5, 0.52), (1.3, 0.32)], 0.4)(z), Line([(-0.9, 0.835), (0.2, 0.865), (1.2, 0.930)]), 0.25, 0.08, (0.17, 0.25), (0.12, 0.185), 2.0, 2.0)
        inn = top.variant(0.07, 0.07, 0.07, ry.shift(0.020))
        self.gh_rails = [base, mid, top, inn]
        self.gh_radii = [0, 0.4, 0.07, 0]
        self.roof_crown = 0.016
        if self.SNORKEL: self.roof_bumps = [lambda x, z: 0.045 * smooth(-0.02, 0.05, 0.13 - x) * smooth(-0.02, 0.06, z) * (1 - smooth(0.12, 0.44, z))]
        self.HOOD = dict(front=0.03, side=0.05, rear=0.05)

    seat_z, seat_x, seat_y, seat_back = 0.10, 0.31, 0.16, 0.44
    DASH = dict(z=-0.72, y=0.66)
    dash_w, cabin_end = 1.18, 0.60

    def hood_poly(self): return super().hood_poly(x_max=0.575)     # inside the vents on the wings

    SNORKEL = True              # scoop on the roof

    def roof_cuts(self):
        return [] if not self.SNORKEL else [Cut(rpoly([(-0.2, -0.018), (0.105, -0.018), (0.105, 0.035), (-0.2, 0.035)]), cls='gap')]

    def side_cuts(self):
        c = []
        c.append(self.door_cuts(-0.88, 0.34, 0.235, 0.07, 0.08, 0.14))
        # carbon sill
        c.append(Cut(self.side([(-1.1, 0.02), (1.1, 0.02), (1.1, 0.235), (-1.1, 0.205)]), cls='carbon'))
        # huge side intake that starts in the door line
        c.append(Cut(self.side([(0.480, 0.300, 0.03), (0.800, 0.290, 0.05), (0.810, 0.430, 0.05), (0.700, 0.655, 0.05), (0.545, 0.640, 0.02)]), cls='grille', depth=0.11, wallcls='carbon', roll=0.012))
        c.append(Cut(self.side([(-0.905, 0.47, 0.02), (-0.845, 0.43, 0.02), (-0.800, 0.60, 0.02), (-0.840, 0.62, 0.02)]), cls='gap', depth=0.03))
        return c

    def front_cuts(self):
        c = []
        c.append(self.bumper_cut(True, [(-0.5, 0.395), (0.8, 0.40), (1.4, 0.45), (self.tz(-1.15), 0.50), (self.tz(-1.15), 0.0), (-0.5, 0.0)]))
        # nose: wide mouth with a carbon blade, corner ducts
        c.append(Cut(self.front([(-0.3, 0.206), (0.40, 0.206, 0.02), (0.50, 0.285, 0.05), (-0.3, 0.300)]), cls='grille', depth=0.07, wallcls='carbon', roll=0.008))
        c.append(Cut(self.front([(0.555, 0.206, 0.03), (0.86, 0.216, 0.03), (0.83, 0.395, 0.05), (0.625, 0.330, 0.04)]), cls='grille', depth=0.08, wallcls='carbon', roll=0.008))
        # lamps: narrow slits
        c.append(Cut(self.front([(0.47, 0.420, 0.012), (0.825, 0.520, 0.03), (0.835, 0.590, 0.03), (0.76, 0.575, 0.03), (0.48, 0.450, 0.012)]), cls='housing', depth=0.030, wallcls='gap', roll=0.004))
        return c

    def rear_cuts(self):
        c = []
        c.append(self.bumper_cut(False, [(self.tz(1.15), 0.44), (3.5, 0.45), (5.5, 0.45), (5.5, 0.0), (self.tz(1.15), 0.0)]))
        # tail: open black rear with one bar of light
        c.append(Cut(self.rear([(-0.3, 0.455), (0.80, 0.470, 0.06), (0.835, 0.690, 0.07), (-0.3, 0.700)]), cls='grille', depth=0.055, wallcls='trim', roll=0.008))
        c.append(Cut(self.rear([(-0.3, 0.10), (0.75, 0.10), (0.70, 0.325, 0.06), (-0.3, 0.335)]), cls='carbon'))
        return c

    def top_cuts(self):
        c = [Cut(rpoly([(0.42, z, 0.02), (0.60, z + 0.05, 0.02), (0.61, z + 0.10, 0.02), (0.42, z + 0.05, 0.02)]), cls='gap', depth=0.03, wallcls='trim', roll=0.004) for z in (1.16, 1.27, 1.38, 1.49)]
        return c + [Cut(rpoly([(0.62, -1.60, 0.02), (0.72, -1.56, 0.02), (0.72, -1.30, 0.02), (0.64, -1.24, 0.02)]), cls='gap', depth=0.04, wallcls='trim')]

    def windows(self):
        ka, kb = 0.16, 1.66
        self.door_gh = self.gk([(-0.86, -0.2), (('t', 1.66), 1.78, 0.04), (0.30, 1.78, 0.03), (0.48, -0.2)])
        return [
            ('glass', self.gk([(('t', -1), 0.07), (('t', 1.42), 0.07, 0.06), (('t', 1.42), 1.68, 0.05), (('t', -1), 1.68)]), 0.0),
            ('glassdoorR', self.gk([(('t', 1.84), ka, 0.03), (('t', 1.78), kb, 0.06), (0.235, kb, 0.05), (0.41, ka, 0.05)]), 0.0),
            ('glass', self.gk([(('t', 3.9), 0.42, 0.05), (('t', 3.8), 1.60, 0.05), (('t', 6), 1.60), (('t', 6), 0.42)]), 0.0),
        ]

    def front_details(self):
        # daylight blade: a sharp tick
        PN = [self.on_front(x, 0.432 + (x - 0.47) * 0.30) for x in np.linspace(0.485, 0.815, 9)]
        self.m.add('shell', 'drl', *tube(np.array([p - n * 0.012 for p, n in PN]), 0.0065, 5), prio=1)
        for i, (x, yy, r) in enumerate(((0.780, 0.553, 0.024), (0.715, 0.532, 0.022), (0.652, 0.511, 0.020))):
            c = self.projector(x, yy, r, sink=0.014, axis=(0.2, 0.35, -1))
            if i == 0: self.anchors['headlights'] += [[c[0], c[1], c[2] - 0.06], [-c[0], c[1], c[2] - 0.06]]
        P, N = self.on_front(0.0005, 0.355)
        self.emblem(DAWN, 0, 0, 0.036, 'bumperF', PN=(P, N))
        # blade across the mouth
        P = np.array([self.on_front(max(x, 0.0005), 0.248)[0] for x in np.linspace(0, 0.46, 6)]); P[0, 0] = 0
        n = len(P)
        self.m.add('bumperF', 'carbon', *fix_winding(*sweep(P, (np.tile([0, 0, -1.0], (n, 1)), np.tile([0, 1.0, 0], (n, 1))), [(-0.05, -0.006), (0.0, -0.004), (0.004, 0.0), (0.0, 0.004), (-0.05, 0.006)], sharp=(2,))), prio=1)

    def rear_details(self):
        # light bar with hooks at the ends
        path = [(x, 0.655) for x in np.linspace(0.0, 0.74, 9)] + [(0.785, 0.640), (0.795, 0.600), (0.780, 0.545)]
        P = np.array([self.on_rear(max(x, 0.0005), yy)[0] for x, yy in path]); P[0, 0] = 0
        self.m.add('shell', 'tail', *tube(P - [0, 0, 0.012], 0.0125, 6), prio=1)
        self.anchors['taillights'] += [[0.70, 0.655, P[8][2]], [-0.70, 0.655, P[8][2]]]
        self.slats((0.50, 0.54, 0.58, 0.615), 0, 0.72, cls='trim', depth=0.02, h=0.004, out=0.035, front=False)
        self.front_word('AURION', 0.042, 0.732, False, wide=1.4, space=1.7)
        self.fins((0.16, 0.34, 0.52), 0.245, 0.320, 0.20)

    WIPERS = ((-0.30, 0.26),)

    def cabin(self):
        super().cabin()
        self.mid_engine(0.76, 1.22, 0.78, 0.20)

    MIRROR = dict(z=-0.74, y=0.80, size=(0.18, 0.075, 0.10), out=0.17, cls='carbon')
    EXH = [dict(x=0.075, y=0.565, r=0.052, cls='exhaust')]
    KIT = dict(lip=0.05, skirt=0.03, diff=(0.55, 0.40), lipcls='carbon', over=0.050, reach=0.10, canard=True)

    PLATE_AT = dict(y=0.405, panel='bumperR')

    def spoilers(self):
        self.tail_spoilers(((1, 0.06, 0.028), (2, 0.13, 0.085)))
        foot = lambda x, z: np.array([x, self.deck_y(x, min(z, 2.15)), min(z, 2.15)])
        self.wing('spoiler3', 2.16, 0.99, 0.84, 0.28, 0.08, [(0.50, -0.06, 0.22, 0.16)], (0.12, 0.0), 'paint', foot=foot, post_cls='carbon', drop=0.02)
        self.wing('spoiler4', 2.20, 1.18, 0.94, 0.33, 0.13, [(0.44, -0.12, 0.22, 0.12)], (0.24, 0.04), 'carbon', foot=foot, post_cls='carbon', second=True)

    hood_bumps = {1: [], 2: []}

    def hood_cuts(self, k):
        if k == 1: return [Cut(rpoly([(-0.2, -1.88), (0.26, -1.86, 0.03), (0.34, -1.70, 0.04), (-0.2, -1.73)]), cls='grille', depth=0.04, only='hood1', wallcls='carbon', roll=0.01)]
        return [Cut(rpoly([(0.08, -1.86, 0.03), (0.27, -1.84, 0.03), (0.36, -1.64, 0.04), (0.10, -1.68, 0.03)]), cls='grille', depth=0.04, only='hood2', wallcls='carbon', roll=0.01)]
