"""Street and tuner cars that came after the first six."""
from cars_a import *
from details import *


class BoxArches:
    """Flat-faced box flares with a crisp edge around round wheel openings."""
    BOX_X = 0.92                # outer face at axle height
    BOX_REACH = 0.080           # lip above the wheel opening
    BOX_EDGE = 0.040            # width of the flank
    BOX_P = 3.4                 # squareness
    BOX_LEAN = 0.10             # how much the face leans in per metre

    def _squircle(self, c, s):
        p = self.BOX_P
        return (np.abs(c) ** p + np.maximum(s, 0) ** p) ** (-1 / p)

    def box_face(self, y): return self.BOX_X - self.BOX_LEAN * np.maximum(y - self.R, 0)

    def arch_flare(self, P, t):
        side = smooth(0.8, 1.4, t) * (1 - smooth(3.6, 4.2, t))
        ro, p = self.ra + self.BOX_REACH, self.BOX_P
        for z in self.za:
            rho = (np.abs(P[:, 2] - z) ** p + np.maximum(P[:, 1] - self.R, 0) ** p) ** (1 / p)
            P[:, 0] += np.maximum(self.box_face(P[:, 1]) - P[:, 0], 0) * (1 - smooth(ro - self.BOX_EDGE, ro, rho)) * side
        return P

    def box_ring(self, z, rho, n):
        """Squared outline around a wheel in the side view."""
        a = np.linspace(0, 2 * math.pi, n, endpoint=False)
        r = rho * self._squircle(np.cos(a), np.sin(a))
        s = self.skin
        return s.inv('zy', np.stack([z + r * np.cos(a), np.maximum(self.R + r * np.sin(a), 0.02)], 1), (s.S(1.02), s.S(3.98), 0, s.height))

    def skin_cuts(self):
        """The edges of the boxes are real edges in the mesh, so they stay crisp."""
        ro, w = self.ra + self.BOX_REACH, self.BOX_EDGE
        n = (60, 26, 12)[Detail.lod]
        return super().skin_cuts() + [Cut(self.box_ring(z, ro - w * q, n), step=9) for z in self.za for q in ((0, 0.45, 1) if not Detail.lod else (0, 1))]

    def arch_pts(self): return np.zeros((0, 2))

    def overfenders(self, part):
        """Bolt-on extension of the box: same outline, further out."""
        far, s = Detail.lod, self.skin
        lim = (s.S(1.02), s.S(3.98), 0, s.height * 0.999)
        ro = self.ra + self.BOX_REACH
        for zi, z in enumerate(self.za):
            n = 35 if not far else 11
            yb = float(self.rails[0].y(z)) + 0.02
            a0 = math.asin(max(-0.9, (yb - self.R) / self.ra))
            a = np.linspace(a0, math.pi - a0, n)
            c, sn = np.cos(a), np.sin(a)
            sq = self._squircle(c, sn)
            Xw = self._over_x(zi)
            #       (0 = wheel opening .. 1 = squared outline, metres on top, x)
            prof = [(1, 0.030, None, -0.004), (1, 0.028, None, 0.006), (1, -0.004, Xw, -0.012), (1, -0.018, Xw, 0.0), (0, 0.012, Xw, 0.0), (0, 0.0, Xw, -0.010), (0, 0.0, Xw, -0.075)]
            G = np.zeros((n, len(prof), 3))
            for j, (q, d, x, dx) in enumerate(prof):
                r = (ro + d) * sq if q else np.full(n, self.ra + d)
                y = self.R + r * sn
                zz = z + r * c
                y = np.minimum(np.maximum(y, yb), self.ytop(zz) - 0.03)
                xb = s.P(s.inv('zy', np.stack([zz, y], 1), lim))[:, 0] if x is None else x - self.BOX_LEAN * np.maximum(y - self.R, 0)
                G[:, j] = np.stack([xb + dx, y, zz], 1)
            P, N, T = fix_winding(*grid_mesh(G))
            if N[:, 0].sum() < 0: N, T = -N, T[:, ::-1]
            self.m.add(part, 'paint', P, N, T, prio=0)
            if not far:
                for ai in np.linspace(a0 + 0.30, math.pi - a0 - 0.30, 7):
                    r = (ro - 0.045) * float(self._squircle(math.cos(ai), math.sin(ai)))
                    y = self.R + r * math.sin(ai)
                    self.dome(part, 'trim', (Xw - self.BOX_LEAN * max(y - self.R, 0), y, z + r * math.cos(ai)), (1, 0.1, 0), 0.011, 0.007, 7, rings=2)


class Varg(BoxArches, SplitTub, Extras, RoofSpoilers, Car):
    """Rally hatch: short, high-waisted and square-shouldered, box arches, split black mask with cube lamps, roof scoop."""
    name = 'nordvik-varg'
    L, W, H, WB, R = 4.05, 1.84, 1.38, 2.53, 0.33
    TYRE = 0.225
    ARCH = 0.045
    STOCK_RIM = 3
    LOW = False
    ROUNDEL = (-0.12, 0.60, 0.20)
    ROOF_Z = 0.86
    HOOD_END = -0.75
    INTERIOR_ACCENT = 'accent'
    COLORS = dict(accent='#f2b01e')
    WING_Z = 1.40

    def spec(self):
        hw = Line([(-2.02, 0.80), (-1.3, 0.838), (-0.4, 0.835), (0.8, 0.842), (1.4, 0.838), (2.02, 0.785)], 0.4)
        yb = Line([(-2.02, 0.225), (-1.7, 0.20), (1.6, 0.20), (2.02, 0.26)], 0.2)
        yt = Line([(-2.02, 0.770), (-1.86, 0.808, 0.1), (-0.85, 0.925, 0.3), (0.5, 0.965, 0.4), (1.2, 1.000, 0.3), (2.02, 1.000)], 0.3)
        A = Rail(-2.02, 2.02, hw, Line([(-2.02, 0.50), (2.02, 0.56)]), 0.11, 0.05, (0.16, 0.22), (0.13, 0.15))
        self.rails = [
            A.variant(0.055, 0.075, 0.050, yb),
            A.variant(0.004, 0.012, 0.002, yb.shift(0.075)),
            A.variant(0.0, 0.0, 0.016),
            A.variant(0.012, 0.004, 0.0, yt.shift(-0.095)),
            A.variant(0.030, 0.022, 0.034, yt),
            A.variant(0.100, 0.070, 0.105, yt.shift(0.008)),
        ]
        self.radii = [0, 0.030, 0.06, 0.030, 0.034, 0]
        self.ref = 2
        self.crown = [(-2.02, 0.03), (-0.7, 0.042), (2.02, 0.03)]
        self.ramp = (0.40, 0.3)
        def bonnet(x, z):       # raised centre between two sharp creases
            w = 0.40 + 0.12 * (z + 1.9)
            return 0.020 * smooth(-0.016, 0.016, w - x) * smooth(-1.94, -1.6, z) * (1 - smooth(-0.8, 0, z))
        self.bumps = [bonnet]
        self.feature_lines = [[(0.40 + 0.12 * 0.06 + d, -1.84), (0.40 + 0.12 * 1.0 + d, -0.90)] for d in (-0.018, 0, 0.018)]
        ghw = lambda z: hw(z) - 0.108
        ry = Line([(-0.45, 1.262), (-0.05, 1.318), (0.80, 1.335), (1.55, 1.300)], 0.3)
        rw = Line([(-0.5, 0.56), (0.3, 0.59), (1.6, 0.56)], 0.3)
        base = Rail(-0.99, 1.84, ghw, 0, 0.17, 0.05, (0.16, 0.19), (0.13, 0.14))
        top = Rail(-0.40, 1.54, rw, ry, 0.10, 0.04, (0.13, 0.15), (0.12, 0.13))
        mid = Rail(-0.72, 1.72, lambda z: (ghw(z) + rw(z)) / 2 + 0.016, Line([(-0.8, 1.115), (1.8, 1.165)]), 0.135, 0.045, (0.145, 0.17), (0.125, 0.135))
        self.gh_rails = [base, mid, top, top.variant(0.075, 0.06, 0.075, ry.shift(0.018))]
        self.gh_radii = [0, 0.3, 0.042, 0]
        self.roof_crown = 0.020
        self.HOOD = dict(front=0.012, side=0.022, rear=0.07)

    seat_z, seat_x, seat_y, seat_back = 0.16, 0.35, 0.34, 0.50
    DASH = dict(z=-0.55, y=0.90)
    dash_w, cabin_end = 1.34, 1.65

    def lat(self, surf, side=0.13, face=0.075, corner=8, rc=4, straight=0.11): return super().lat(surf, side, face, corner, rc, straight)

    # outside ----------------------------------------------------------------------------------------------------
    def side_cuts(self):
        return [
            self.door_cuts(-0.80, 0.56, 0.345, 0.06, 0.03, 0.03),
            Cut(self.side([(-1.1, 0.0), (1.1, 0.0), (1.1, 0.292), (-1.1, 0.292)]), cls='trim'),
            self.handle_cut(0.40, 0.845),
            self.fuel_flap(1.38, 0.865, 0.062),
        ]

    def front_cuts(self):
        inlay = lambda p, cls, d, w='trim', r=0.006: Cut(self.front(p), cls=cls, depth=d, wallcls=w, roll=r)
        return [
            self.bumper_cut(True, [(-0.5, 0.545), (0.8, 0.545), (self.tz(-0.98), 0.56), (self.tz(-0.98), 0.0), (-0.5, 0.0)]),
            # split mask: grille and lamps in one black opening a side
            inlay([(0.050, 0.572, 0.012), (0.735, 0.566, 0.03), (0.765, 0.700, 0.03), (0.70, 0.722, 0.03), (0.050, 0.690, 0.015)], 'grille', 0.045, 'gap', 0.005),
            # mouth with a mesh, brake ducts, skid plate
            inlay([(-0.3, 0.315), (0.40, 0.315, 0.03), (0.48, 0.490, 0.04), (-0.3, 0.498)], 'grille', 0.075, 'trim', 0.008),
            inlay([(0.580, 0.275, 0.03), (0.745, 0.285, 0.03), (0.755, 0.478, 0.03), (0.660, 0.478, 0.03)], 'grille', 0.060, 'trim', 0.006),
            Cut(self.front([(-0.3, 0.12), (0.47, 0.12), (0.41, 0.292, 0.02), (-0.3, 0.292)]), cls='disc'),
        ]

    def rear_cuts(self):
        put = lambda p, cls, d=0.0, w='taildark', r=0.003, **kw: Cut(self.rear(p), cls=cls, depth=d, wallcls=w, roll=r, **kw)
        return [
            self.bumper_cut(False, [(self.tz(0.98), 0.575), (5.5, 0.585), (5.5, 0.0), (self.tz(0.98), 0.0)]),
            # tailgate
            Cut(self.rear([(-0.3, 0.600, 0), (0.520, 0.600, 0.03), (0.560, 1.2), (-0.3, 1.2)]), panel='shell', gap=0.0034),
            # hockey stick lamps that climb the shoulders
            put([(0.330, 0.735, 0.012), (0.560, 0.625, 0.02), (0.765, 0.625, 0.03), (0.765, 0.945, 0.03), (0.600, 0.945, 0.02), (0.585, 0.800, 0.03), (0.330, 0.800, 0.012)], 'housing', 0.012, 'gap', 0.004),
            put([(0.618, 0.735, 0.012), (0.748, 0.735, 0.012), (0.748, 0.930, 0.02), (0.618, 0.930, 0.012)], 'tail', 0.003),
            put([(0.352, 0.748, 0.006), (0.600, 0.748, 0.006), (0.600, 0.786, 0.006), (0.352, 0.786, 0.006)], 'tail', 0.003),
            put([(0.585, 0.640, 0.010), (0.660, 0.640, 0.010), (0.660, 0.718, 0.010), (0.585, 0.718, 0.010)], 'reverse', 0.003),
            put([(0.674, 0.640, 0.010), (0.748, 0.640, 0.010), (0.748, 0.718, 0.010), (0.674, 0.718, 0.010)], 'amber', 0.003),
            # plate recess, black apron
            put([(-0.3, 0.625), (0.255, 0.625, 0.02), (0.255, 0.785, 0.02), (-0.3, 0.785)], 'trim', 0.016, 'paint', 0.006),
            Cut(self.rear([(-0.3, 0.15), (0.63, 0.15), (0.54, 0.430, 0.04), (-0.3, 0.430)]), cls='trim'),
        ]

    def windows(self):
        ka, kb = 0.15, 1.72
        self.door_gh = self.gk([(-0.75, -0.2), (('t', 1.70), 1.80, 0.04), (0.53, 1.80, 0.02), (0.585, -0.2)])
        return [
            ('glass', self.gk([(('t', -1), 0.12), (('t', 1.42), 0.12, 0.04), (('t', 1.42), 1.70, 0.05), (('t', -1), 1.70)]), 0.018),
            ('glassdoorR', self.gk([(('t', 1.86), ka, 0.02), (('t', 1.82), kb, 0.05), (0.475, kb, 0.02), (0.525, ka, 0.03)]), 0.014),
            ('glass', self.gk([(0.650, ka, 0.03), (0.605, kb, 0.03), (0.98, kb, 0.03), (1.20, 0.85, 0.05), (1.10, ka, 0.05)]), 0.014),
            ('glass', self.gk([(('t', 3.74), 0.17, 0.05), (('t', 3.74), 1.64, 0.05), (('t', 6), 1.64), (('t', 6), 0.17)]), 0.018),
        ]

    def side_details(self):
        self.pull_handle(0.40, 0.845)
        self.mud_flaps(0.20, 0.085)
        self.scoop('shell', self.roof_y, -0.06, 0.62, 0.42, 0.062, lean=0.05, taper=0.80)
        self.aerial(0.98, 0.17)

    def front_details(self):
        a = self.cube_lamp(0.655, 0.640, 0.098, 0.090, sink=0.004)
        self.cube_lamp(0.545, 0.632, 0.090, 0.082, sink=0.004)
        self.anchors['headlights'] += [[a[0], a[1], a[2] - 0.03], [-a[0], a[1], a[2] - 0.03]]
        # light: a fang under each lamp pair
        self.light_line([(0.490, 0.583), (0.60, 0.581), (0.715, 0.580), (0.738, 0.592), (0.748, 0.640), (0.755, 0.690)], 0.0065, sink=0.012)
        self.slats((0.598, 0.626, 0.654), 0.056, 0.475, depth=0.02, h=0.0045, out=0.018)
        self.slats((0.350, 0.389, 0.428, 0.467), 0, 0.45, 'bumperF', depth=0.02, h=0.006, out=0.030)
        self.slats((0.33, 0.38, 0.43), 0.61, 0.745, 'bumperF', depth=0.02, h=0.005, out=0.024, n=4)
        self.emblem(PEAK, 0, 0.640, 0.036)
        self.tow_eye(0.33, 0.272)
        self.wipers()

    def rear_details(self):
        P = self.on_rear(0.68, 0.83)[0]
        self.anchors['taillights'] += [[P[0], P[1], P[2]], [-P[0], P[1], P[2]]]
        self.emblem(PEAK, 0, 0.870, 0.034, front=False)
        Street.tail_word(self, 'VARG', 0.050, 0.375, 0.870)
        self.wipers(((0.0, 0.36),), (0.22, 0.30), rear=True)
        self.tow_eye(0.42, 0.40, False, 'bumperR')
        P, N = self.on_rear(5e-4, 0.36)
        self.box('bumperR', 'tail', (0.13, 0.028, 0.02), P * [0, 1, 1], 0.005, mirror=False)

    MIRROR = dict(z=-0.50, y=1.035, size=(0.165, 0.125, 0.10), out=0.080)
    EXH = [dict(x=0.30, y=0.285, r=0.050)]
    PLATE_AT = dict(y=0.705, panel='shell')

    def cabin(self):
        super().cabin()
        self.cage(0.52, 0.56, 1.27, zf=-0.62, xf=0.52, yf=0.90)

    # tuning -----------------------------------------------------------------------------------------------------
    HOOD_CLS2 = 'carbon'

    def hood_cuts(self, k):
        slot = lambda x0, x1, z, h=0.045: Cut(rpoly([(x0, z, 0.012), (x1, z + 0.03, 0.012), (x1, z + 0.03 + h, 0.012), (x0, z + h, 0.012)]), cls='gap', depth=0.020, only='hood%d' % k, wallcls='trim')
        if k == 1: return [slot(0.27, 0.45, z) for z in (-1.42, -1.34)]
        return [slot(0.10, 0.42, z, 0.050) for z in (-1.56, -1.46, -1.36, -1.26)]

    def top_cuts(self):
        return [Cut(rpoly([(0.17, -1.50, 0.02), (0.41, -1.43, 0.02), (0.43, -1.25, 0.03), (0.19, -1.30, 0.03)]), cls='grille', depth=0.028, only='hood0', wallcls='gap', roll=0.005)]

    def body_top(self):
        super().body_top()
        self.scoop('hood1', self.deck_y, -1.42, -0.95, 0.40, 0.065)
        if Detail.lod: return
        for z in (-1.43, -1.36, -1.29):         # vanes in the vents
            y = [self.deck_y(x, z + (x - 0.3) * 0.28) - 0.010 for x in (0.18, 0.43)]
            self.box('hood0', 'trim', (0.255, 0.005, 0.034), (0.305, sum(y) / 2, z), 0.002, rotm('y', -0.28) @ rotm('x', 0.45) @ rotm('z', math.atan2(y[1] - y[0], 0.25)), 0)

    KIT = dict(lip=0.045, skirt=0.025, diff=(0.50, 0.28), lipcls='trim', over=0.050, reach=0.13, canard=True)

    def kits(self):
        super().kits()
        # rally pod: four lamps on a bar in front of the hood
        P, _ = self.on_front(5e-4, 0.700)
        z, y = P[2] - 0.075, 0.770
        for x, r in ((0.125, 0.088), (0.345, 0.088)): self.pod_lamp('kit1', (x, y, z + x * 0.10), r)
        self.m.add('kit1', 'trim', *tube([(0, y - 0.095, z + 0.03), (0.36, y - 0.095, z + 0.05), (0.44, y - 0.095, z + 0.10)], 0.014, 7), prio=0)
        for x in (0.235, 0.42):
            Q = self.on_front(x, 0.655)[0]
            self.m.add('kit1', 'trim', *tube([(x, y - 0.095, z + 0.045 + x * 0.06), (x, 0.665, Q[2] + 0.03)], 0.013, 6), prio=0)


class Roadster:
    """Open body: framed windscreen, a cockpit with upholstered walls and a padded edge, roll hoops."""
    COCKPIT = 0.62              # rear edge of the opening
    SILL = 0.045                # width of the painted door top
    CORNER = 0.10
    SCREEN = (1.78, 1.70, 1.90) # edge of the windscreen: t at the foot, t and row at the top

    def screen_outline(self):
        t0, t1, k = self.SCREEN
        return self.gk([(('t', 0), 0), (('t', t0), 0), (('t', t1), k, 0.055), (('t', 0), k)])

    def greenhouse(self):
        g = self.gh
        cols, rows = self.lat(g, corner=6, straight=0.12)
        t0, t1, k = self.SCREEN
        glass = self.gk([(('t', -1), 0.10), (('t', t0 - 0.13), 0.10, 0.04), (('t', t1 - 0.10), k - 0.17, 0.05), (('t', -1), k - 0.17)])
        out = self.screen_outline()
        trim_surface(self.m, g, out, lattice(cols[1:-1], rows[1:-1]), [Cut(glass, panel='glass', cls='glass', depth=0.004, wall=0.0)], 'shell', cls='trim')
        # round frame along the free edge
        edge = np.array([[float(g.S(t0)), 0.0], *[p for p in out if p[1] > float(g.V(0.05)) and p[0] > 1e-3], [0.0, float(g.V(k))]])
        P = g.P(edge)
        self.m.add('shell', self.SCREEN_CLS, *tube(P, 0.015, 7 if not Detail.lod else 4, caps=False), prio=0)
    SCREEN_CLS = 'trim'

    def opening(self):
        """Edge of the cockpit in plan (x, z), from the dash around the door top to the middle behind the seats."""
        n = 60 if not Detail.lod else 24
        b = super().base_curve(-0.045, n)
        front = b[(b[:, 1] < -0.25) & (np.arange(n) < np.argmax(b[:, 0]))]
        top = self.top
        side = lambda z: float(np.interp(z, top._z, top._x)) - self.SILL
        zs = np.linspace(front[-1, 1] + 0.12, self.COCKPIT - self.CORNER, 7 if not Detail.lod else 3)
        r = self.CORNER
        a = np.linspace(0, math.pi / 2, 6 if not Detail.lod else 3)
        xc = side(self.COCKPIT - r) - r
        corner = np.stack([xc + r * np.cos(a), self.COCKPIT - r + r * np.sin(a)], 1)[1:]
        return np.concatenate([front, [(side(z), z) for z in zs], corner, [(x, self.COCKPIT) for x in np.linspace(xc, 0, 17 if not Detail.lod else 6)[1:]]])

    def base_curve(self, grow, n=40): return self.opening() if grow == -0.035 else super().base_curve(grow, n)

    def tub(self, zf, zr, w, yb, yt):
        """Door cards and floor grow out of the opening, so nothing gapes."""
        E = self.opening()
        n = len(E)
        Y = np.array([self.deck_y(x, z) for x, z in E])
        def row(d, y): return np.stack([np.maximum(E[:, 0] - d * np.minimum(E[:, 0] / 0.2, 1), 0), np.full(n, y) if np.isscalar(y) else y, E[:, 1] - d * np.clip((E[:, 1] - 0.1) / 0.3, -0.2, 1)], 1)
        rows = [(0.0, Y - 0.004, None), (0.004, Y - 0.05, 'interior'), (0.030, Y - 0.12, 'seat'), (0.036, Y - 0.30, 'seat'), (0.055, 0.22, 'interior')]
        if Detail.lod: rows = [rows[0], rows[-1]]
        for (d0, y0, _), (d1, y1, cl) in zip(rows, rows[1:]):
            G = np.stack([row(d0, y0), row(d1, y1)], 1)
            i = int(np.argmax(E[:, 1] > -0.30))
            self.m.add('cabin', 'interior', *facing_in(G[:i + 1]), True, 1)
            self.m.add('cabin', cl, *facing_in(G[i:]), True, 1)
        f = row(0.055, 0.225)
        self.m.add('cabin', 'interior', *fix_winding(np.concatenate([f, f * [0, 1, 1]]), np.tile([0, 1.0, 0], (2 * n, 1)), [t for i in range(n - 1) for t in ((i, i + 1, n + i), (i + 1, n + i + 1, n + i))]), True, 1)
        # padded roll
        m = E[:, 1] > -0.30
        P = np.stack([E[:, 0], Y + 0.004, E[:, 1]], 1)[m]
        self.m.add('shell', 'seat', *tube(P, 0.016, 7 if not Detail.lod else 4), prio=1)

    def hoop(self, x, z, w, h, r=0.019, cls='chrome', brace=0.26):
        """Roll hoop with two legs, a padded crown bar and a stay."""
        y = self.deck_y(x, z)
        p = rpoly3([(x - w / 2, y - 0.03, z), (x - w / 2 + 0.015, y + h, z + 0.02), (x + w / 2 - 0.015, y + h, z + 0.02), (x + w / 2, y - 0.03, z)], 0.10, 6 if not Detail.lod else 2)
        self.m.add('shell', cls, *tube(p, r, 8 if not Detail.lod else 4), prio=1)
        if Detail.lod: return
        self.m.add('shell', cls, *tube([(x, y + h - 0.004, z + 0.02), (x, y + h * 0.55, z + brace * 0.6), (x, self.deck_y(x, z + brace) - 0.02, z + brace)], r * 0.62, 6), prio=1)
        self.m.add('shell', cls, *tube([(x - w / 2 + 0.01, y + h * 0.50, z + 0.01), (x + w / 2 - 0.01, y + h * 0.50, z + 0.01)], r * 0.55, 6), prio=1)

    def dials(self, n=3, x=0.0, r=0.036, dx=0.10):
        """Round gauges in the middle of the dash and a gear lever."""
        if Detail.lod: return
        d = self.DASH
        y, z = d['y'] - 0.055, d['z'] + 0.172
        for i in range(n):
            c = (x + (i - (n - 1) / 2) * dx, y, z)
            self.ring('cabin', 'chrome', c, (0, 0.15, 1), [(-0.01, r * 1.12), (0.008, r * 1.1), (0.006, r * 0.92)], 14, False)
            self.dome('cabin', 'white', c, (0, 0.15, 1), r * 0.94, 0.003, 14, False, rings=1)
        g = np.array([0, self.seat_y + 0.17, d['z'] + 0.50])
        self.m.add('cabin', 'chrome', *tube([g, g + [0, 0.11, 0.02]], 0.007, 6), False, 1)
        self.m.add('cabin', 'accent', *ellipsoid((0.045, 0.045, 0.045), g + [0, 0.125, 0.022], 10, 7), False, 1)


def facing_in(P):
    """Wall around the cockpit, looking at the middle."""
    Q, N, T = fix_winding(*grid_mesh(P))
    if ((Q - [0, 0, 0.1]) * N)[:, [0, 2]].sum() > 0: N, T = -N, T[:, ::-1]
    return Q, N, T


class Spyder(CleanSill, Roadster, Extras, Car):
    """Tiny roadster: wave-shaped wings over the wheels, pop-up lamps, wide mouth, tan cockpit and two roll hoops."""
    name = 'vela-spyder'
    projector, HALO = Street.projector, None
    L, W, H, WB, R = 3.95, 1.70, 1.16, 2.30, 0.31
    TYRE = 0.20
    ARCH = 0.038
    FLARE = (0.034, 0.13)
    STOCK_RIM = 1
    ROUNDEL = (0.02, 0.50, 0.17)
    ROOF_Z = 1.45
    HOOD_END = -0.60
    INTERIOR_ACCENT = 'seat2'
    COLORS = dict(seat='#a9602f', seat2='#c98548')
    COCKPIT = 0.60

    def spec(self):
        hw = Line([(-1.975, 0.715), (-1.15, 0.798, 0.5), (-0.25, 0.790, 0.4), (0.45, 0.795, 0.4), (1.15, 0.812, 0.5), (1.975, 0.725)], 0.5)
        yb = Line([(-1.975, 0.205), (-1.5, 0.17), (1.4, 0.17), (1.975, 0.25)], 0.3)
        yt = Line([(-1.975, 0.540), (-1.74, 0.655, 0.16), (-1.14, 0.775, 0.40), (-0.30, 0.722, 0.45), (0.35, 0.735, 0.4), (1.10, 0.832, 0.45), (1.975, 0.742)], 0.4)
        A = Rail(-1.975, 1.975, hw, Line([(-1.975, 0.400), (-1.1, 0.45, 0.5), (1.975, 0.53)]), 0.20, 0.13, (0.32, 0.42), (0.28, 0.32))
        self.rails = [
            A.variant(0.085, 0.13, 0.085, yb),
            A.variant(0.012, 0.022, 0.012, yb.shift(0.055)),
            A.variant(0.0, 0.0, 0.010),
            A.variant(0.050, 0.006, 0.012, lambda z: yt(z) - 0.085 + 0.02 * smooth(-1.4, -1.95, z)),
            A.variant(0.110, 0.045, 0.062, yt),
            A.variant(0.215, 0.110, 0.140, yt.shift(0.008)),
        ]
        self.radii = [0, 0.040, 0.07, 0.055, (0.08, 0.075, 0.045), 0]
        self.ref = 2
        self.crown = Line([(-1.975, 0.03), (-1.15, 0.004, 0.3), (-0.6, 0.052, 0.3), (0.4, 0.045), (1.2, 0.0, 0.3), (1.975, 0.022)], 0.3)
        self.ramp = (0.5, 0.3)
        def fairing(x, z):      # humps behind the seats that run out into the boot
            d = np.clip(1 - ((x - self.seat_x) / 0.215) ** 2, 0, 1)
            return 0.105 * d * d * smooth(0.45, 0.60, z) * (1 - smooth(0.72, 1.62, z))
        self.bumps = [fairing]
        self.feature_lines = [[(self.seat_x + d, 0.62), (self.seat_x + d, 1.60)] for d in ((-0.215, -0.16, -0.105, -0.05, 0, 0.05, 0.105, 0.16, 0.215) if not Detail.lod else (-0.21, 0, 0.21))]
        ghw = lambda z: hw(z) - 0.115
        base = Rail(-0.74, 1.10, ghw, 0, 0.17, 0.10, (0.17, 0.25), (0.17, 0.20))
        top = Rail(-0.17, 0.60, 0.560, Line([(-0.2, 1.128), (0.6, 1.150)]), 0.10, 0.05, (0.14, 0.17), (0.14, 0.15))
        mid = Rail(-0.465, 0.90, lambda z: (ghw(z) + 0.560) / 2 + 0.010, 0.935, 0.135, 0.07, (0.155, 0.21), (0.155, 0.175))
        self.gh_rails = [base, mid, top, top.variant(0.07, 0.06, 0.07, Line([(-0.2, 1.145), (0.6, 1.167)]))]
        self.gh_radii = [0, 0.4, 0.04, 0]
        self.HOOD = dict(front=0.02, side=0.035, rear=0.06)

    seat_z, seat_x, seat_y, seat_back = 0.20, 0.33, 0.24, 0.46
    DASH = dict(z=-0.36, y=0.735)
    dash_w, cabin_end = 1.20, 0.55
    def windows(self): return []
    def hood_poly(self): return super().hood_poly(x_max=lambda z: 0.325 + 0.34 * smooth(-1.28, -0.78, z))   # stays between the pop-ups

    # outside ----------------------------------------------------------------------------------------------------
    def side_cuts(self):
        return [
            self.door_cuts(-0.60, 0.50, 0.290, 0.08, 0.05, 0.05),
            # gill behind the front wheel
            Cut(self.side([(-0.735, 0.470, 0.012), (-0.700, 0.462, 0.012), (-0.665, 0.600, 0.012), (-0.720, 0.612, 0.012)]), cls='gap', depth=0.020, wallcls='trim'),
            Cut(self.side([(-1.68, 0.445, 0.014), (-1.565, 0.450, 0.014), (-1.565, 0.485, 0.014), (-1.68, 0.480, 0.014)]), cls='amber', depth=-0.003, wallcls='trim'),
            self.fuel_flap(1.47, 0.650, 0.052),
        ]

    def front_cuts(self):
        inlay = lambda p, cls, d, w='trim', r=0.006: Cut(self.front(p), cls=cls, depth=d, wallcls=w, roll=r)
        return [
            self.bumper_cut(True, [(-0.5, 0.470), (0.9, 0.470), (1.4, 0.478), (self.tz(-0.95), 0.500), (self.tz(-0.95), 0.0), (-0.5, 0.0)]),
            # letterbox over the full width with the driving lamps in its ends, and the thin nose slot of the family
            inlay([(-0.3, 0.270), (0.560, 0.276, 0.04), (0.690, 0.330, 0.04), (0.690, 0.398, 0.04), (0.560, 0.410, 0.03), (-0.3, 0.404)], 'grille', 0.060, 'trim', 0.008),
            inlay([(-0.3, 0.498), (0.255, 0.494, 0.008), (0.255, 0.512, 0.008), (-0.3, 0.518)], 'grille', 0.024, 'gap', 0.003),
        ]

    def rear_cuts(self):
        r = lambda x, y, d, cls='housing': Cut(self.rear(circle((x, y), d, 28), raw=True), cls=cls, depth=0.014, wallcls='gap', roll=0.005)
        return [
            self.bumper_cut(False, [(self.tz(0.95), 0.500), (4.0, 0.485), (5.5, 0.485), (5.5, 0.0), (self.tz(0.95), 0.0)]),
            r(0.580, 0.590, 0.082), r(0.408, 0.585, 0.062),
            Cut(self.rear([(-0.3, 0.545), (0.262, 0.545, 0.02), (0.262, 0.655, 0.02), (-0.3, 0.655)]), cls='trim', depth=0.010, wallcls='gap', roll=0.004),
            Cut(self.rear([(-0.3, 0.18), (0.50, 0.18), (0.42, 0.335, 0.04), (-0.3, 0.335)]), cls='trim'),
        ]

    def top_cuts(self):
        # pop-ups, boot lid, cover of the folded hood
        lid = Cut(rpoly([(-0.2, 1.06), (0.55, 1.06, 0.06), (0.45, 1.765, 0.08), (-0.2, 1.765)]), gap=0.0034)
        return [self.popup(0.437, -1.490, -1.285, 0.180), lid]

    def side_details(self):
        self.handle(0.36, 0.632, cls='chrome', w=0.12, h=0.022)
        for s in (1, -1): self.hoop(self.seat_x, 0.655, 0.36, 0.215)
        # chrome sill strip and boot hinges
        P, O = self.bottom_path(self.tz(-0.76), self.tz(0.76), 8 if not Detail.lod else 3)
        self.blade('shell', P + [0, 0.045, 0], O, [(0.0, -0.016), (0.020, -0.012), (0.026, 0.004), (0.012, 0.014)], 'chrome', prio=1)

    def front_details(self):
        for x, r in ((0.590, 0.044), (0.475, 0.036)): self.projector(x, 0.343, r, part='bumperF', cls='drl', sink=0.020)
        self.slats((0.340,), 0, 0.41, 'bumperF', cls='paint', depth=0.030, h=0.012, out=0.010)
        self.slats((0.298, 0.378), 0, 0.42, 'bumperF', depth=0.02, h=0.0035, out=0.030)
        self.emblem(SAIL, 0, 0.555, 0.030)
        self.wipers(((-0.46, -0.02), (0.02, 0.48)), (0.16, 0.24))
        if Detail.lod: return
        # mirror on the windscreen frame
        P, N = self.on_glass(0, 1.62, out=-0.045)
        self.box('cabin', 'dash', (0.20, 0.055, 0.03), P, 0.012, mirror=False)
        self.box('cabin', 'mirror', (0.18, 0.040, 0.004), P + [0, 0, 0.016], 0.002, seg=0, mirror=False)

    def rear_details(self):
        for x, y, r, cl in ((0.580, 0.590, 0.082, 'tail'), (0.408, 0.585, 0.062, 'reverse')):
            P, N = self.on_rear(x, y)
            c, a = P - N * 0.010, N
            self.ring('shell', 'chrome', c, a, [(-0.004, r * 0.99), (0.014, r * 0.97), (0.016, r * 0.89), (0.006, r * 0.86)], 26)
            self.dome('shell', cl, c, a, r * 0.86, 0.016, 24)
            self.ring('shell', 'taildark' if cl == 'tail' else 'chrome', c, a, [(0.010, r * 0.48), (0.021, r * 0.44), (0.021, r * 0.36), (0.010, r * 0.32)], 20)
        P = self.on_rear(0.580, 0.590)[0]
        self.anchors['taillights'] += [[P[0], P[1], P[2]], [-P[0], P[1], P[2]]]
        self.emblem(SAIL, 0, 0.695, 0.026, front=False)
        self.front_word('SPYDER', 0.046, 0.440, False, part='bumperR', wide=1.2, space=1.4)
        P, N = self.on_rear(5e-4, 0.375)
        self.box('bumperR', 'tail', (0.12, 0.022, 0.02), P * [0, 1, 1], 0.005, mirror=False)

    MIRROR = dict(z=-0.35, y=0.800, size=(0.145, 0.095, 0.085), out=0.075)
    EXH = [dict(x=0.115, y=0.245, r=0.036)]
    PLATE_AT = dict(y=0.600, panel='shell')
    KIT = dict(lip=0.045, skirt=0.028, diff=(0.42, 0.24), lipcls='trim', over=0.050, reach=0.12, canard=False)

    def cabin(self):
        super().cabin()
        self.dials()

    def spoilers(self):
        self.tail_spoilers(((1, 0.045, 0.028), (2, 0.10, 0.080)))
        foot = lambda x, z: np.array([x, self.deck_y(x, min(z, 1.84)), min(z, 1.84)])
        self.wing('spoiler3', 1.82, 0.945, 0.66, 0.21, 0.10, [(0.50, -0.05, 0.18, 0.14)], (0.12, 0.0), 'paint', foot=foot, post_cls='paint', drop=0.02)
        self.wing('spoiler4', 1.80, 1.12, 0.74, 0.27, 0.14, [(0.40, -0.06, 0.17, 0.10)], (0.21, 0.03), 'carbon', foot=foot, post_cls='trim', second=True)

    hood_bumps = {2: [lambda x, z: 0.030 * smooth(-0.02, 0.06, 0.20 - x) * smooth(-1.40, -1.05, z) * (1 - smooth(-0.95, -0.72, z))]}

    def hood_cuts(self, k):
        slot = lambda x0, x1, z: Cut(rpoly([(x0, z, 0.010), (x1, z + 0.02, 0.010), (x1, z + 0.052, 0.010), (x0, z + 0.032, 0.010)]), cls='gap', depth=0.014, only='hood%d' % k, wallcls='trim')
        return [slot(0.10, 0.27, z) for z in (-1.24, -1.17, -1.10)] if k == 1 else [slot(0.25, 0.42, z) for z in (-1.20, -1.12, -1.04, -0.96)]


class Shogun(CleanSill, SplitTub, Extras, Car):
    """Twin-turbo grand tourer: long hood, visor-like black roof, wide hips, shield of four light bars, ring tail lamps."""
    name = 'kitsune-shogun'
    L, W, H, WB, R = 4.65, 1.88, 1.28, 2.70, 0.355
    TYRE = 0.255
    ARCH = 0.036
    FLARE = (0.040, 0.16)
    STOCK_RIM = 3
    LOW = True
    ROUNDEL = (-0.10, 0.60, 0.20)
    ROOF_Z = 0.42
    HOOD_END = -0.75
    ROOF_CLS = 'paint2'
    PILLAR = 'paint'

    def spec(self):
        hw = Line([(-2.32, 0.80), (-1.35, 0.888, 0.5), (-0.35, 0.868, 0.5), (0.45, 0.875, 0.4), (1.35, 0.905, 0.5), (2.32, 0.825)], 0.5)
        yb = Line([(-2.32, 0.175), (-1.7, 0.155), (1.6, 0.160), (2.32, 0.25)], 0.3)
        yt = Line([(-2.32, 0.640), (-2.02, 0.735, 0.15), (-1.32, 0.845, 0.40), (-0.55, 0.868, 0.4), (0.45, 0.885, 0.4), (1.35, 0.965, 0.45), (2.32, 0.925)], 0.35)
        A = Rail(-2.32, 2.32, hw, Line([(-2.32, 0.450), (-1.2, 0.48, 0.5), (0.4, 0.52, 0.5), (2.32, 0.63)]), 0.17, 0.10, (0.24, 0.36), (0.20, 0.24))
        self.rails = [
            A.variant(0.050, 0.110, 0.070, yb),
            A.variant(-0.012, 0.025, 0.012, yb.shift(0.055)),
            A.variant(0.0, 0.0, 0.014),
            A.variant(0.045, -0.010, 0.008, lambda z: yt(z) - 0.100 + 0.03 * smooth(-1.6, -2.25, z)),
            A.variant(0.095, 0.022, 0.066, yt),
            A.variant(0.200, 0.085, 0.145, yt.shift(0.008)),
        ]
        self.radii = [0, 0.030, 0.07, 0.036, (0.06, 0.060, 0.032), 0]
        self.ref = 2
        self.crown = Line([(-2.32, 0.03), (-1.35, 0.018, 0.3), (-0.8, 0.045, 0.3), (0.8, 0.03), (2.32, 0.012)], 0.3)
        self.ramp = (0.45, 0.3)
        def blade(x, z):        # two long creases from the lamps to the windscreen, valley outside of them
            w = 0.30 + 0.17 * (z + 2.1)
            return 0.020 * smooth(-0.022, 0.022, w - x) * smooth(-2.12, -1.7, z) * (1 - smooth(-0.8, 0, z))
        self.bumps = [blade]
        self.feature_lines = [[(0.30 + 0.17 * 0.1 + d, -2.0), (0.30 + 0.17 * 1.25 + d, -0.85)] for d in (-0.024, 0, 0.024)]
        ghw = lambda z: hw(z) - 0.130 - 0.115 * smooth(0.8, 1.75, z)
        ry = Line([(-0.25, 1.198), (0.22, 1.250), (0.85, 1.215)], 0.4)
        rw = Line([(-0.3, 0.560), (0.25, 0.590), (1.0, 0.530)], 0.3)
        base = Rail(-0.96, 1.92, ghw, 0, 0.21, 0.09, (0.18, 0.24), (0.17, 0.22))
        top = Rail(-0.24, 0.88, rw, ry, 0.12, 0.06, (0.14, 0.17), (0.14, 0.15))
        mid = Rail(-0.62, 1.50, lambda z: (ghw(z) + float(rw(0.4))) / 2 + 0.012 - 0.02 * smooth(0.8, 1.5, z), Line([(-0.6, 1.035), (0.5, 1.068), (1.5, 1.085)]), 0.165, 0.075, (0.16, 0.205), (0.155, 0.185))
        self.gh_rails = [base, mid, top, top.variant(0.075, 0.07, 0.075, ry.shift(0.020))]
        self.gh_radii = [0, 0.4, 0.052, 0]
        self.roof_crown = 0.018
        self.HOOD = dict(front=0.014, side=0.035, rear=0.06)

    seat_z, seat_x, seat_y, seat_back = 0.32, 0.37, 0.28, 0.48
    DASH = dict(z=-0.46, y=0.84)
    dash_w, cabin_end, REAR_BENCH = 1.40, 1.75, 1.02

    # outside ----------------------------------------------------------------------------------------------------
    def side_cuts(self):
        return [
            self.door_cuts(-0.72, 0.62, 0.290, 0.07, 0.05, 0.04),
            Cut(self.side([(-1.1, 0.0), (1.1, 0.0), (1.1, 0.215), (-1.1, 0.205)]), cls='trim'),
            # tall breather behind the front wheel
            Cut(self.side([(-0.905, 0.500, 0.015), (-0.845, 0.500, 0.015), (-0.800, 0.690, 0.015), (-0.905, 0.720, 0.015)]), cls='grille', depth=0.030, wallcls='trim', roll=0.005),
            self.handle_cut(0.46, 0.765, 0.19),
            self.fuel_flap(1.55, 0.800, 0.060),
        ]

    def front_cuts(self):
        inlay = lambda p, cls, d, w='trim', r=0.006: Cut(self.front(p), cls=cls, depth=d, wallcls=w, roll=r)
        return [
            self.bumper_cut(True, [(-0.5, 0.548), (0.42, 0.548), (0.75, 0.530), (1.3, 0.530), (self.tz(-1.1), 0.570), (self.tz(-1.1), 0.0), (-0.5, 0.0)]),
            # lamps: long wedges that sweep up into the wings
            inlay([(0.415, 0.560, 0.015), (0.720, 0.545, 0.03), (0.785, 0.570, 0.03), (0.800, 0.668, 0.03), (0.735, 0.665, 0.03), (0.430, 0.605, 0.015)], 'housing', 0.034, 'gap', 0.004),
            # tall trapezoid mouth from the nose to the lip, corner ducts
            inlay([(-0.3, 0.232), (0.335, 0.232, 0.03), (0.430, 0.380, 0.05), (0.335, 0.530, 0.03), (-0.3, 0.535)], 'grille', 0.080, 'trim', 0.010),
            inlay([(0.540, 0.232, 0.03), (0.765, 0.245, 0.03), (0.790, 0.430, 0.04), (0.655, 0.405, 0.04)], 'grille', 0.070, 'trim', 0.008),
        ]

    def rear_cuts(self):
        return [
            self.bumper_cut(False, [(self.tz(1.1), 0.600), (3.6, 0.590), (5.5, 0.590), (5.5, 0.0), (self.tz(1.1), 0.0)]),
            Cut(self.rear([(-0.3, 0.618, 0), (0.345, 0.618, 0.03), (0.420, 1.2), (-0.3, 1.2)]), panel='shell', gap=0.0034),
            # sunken tail panel: one big ring a side, joined by a line of light
            Cut(self.rear([(-0.3, 0.655), (0.735, 0.650, 0.05), (0.780, 0.755, 0.06), (0.740, 0.850, 0.05), (-0.3, 0.858)]), cls='paint2', depth=0.014, wallcls='gap', roll=0.006),
            Cut(self.rear(circle((0.640, 0.753), 0.092, 32), raw=True), cls='housing', depth=0.026, wallcls='gap', roll=0.005),
            Cut(self.rear([(0.300, 0.690, 0.012), (0.440, 0.690, 0.012), (0.470, 0.728, 0.012), (0.300, 0.728, 0.012)]), cls='reverse', depth=0.010, wallcls='gap'),
            Cut(self.rear([(-0.3, 0.10), (0.70, 0.10), (0.600, 0.355, 0.05), (-0.3, 0.370)]), cls='trim', depth=0.020, wallcls='paint', roll=0.008),
            Cut(self.rear([(0.730, 0.340, 0.02), (0.800, 0.350, 0.02), (0.795, 0.520, 0.02), (0.755, 0.500, 0.02)]), cls='gap', depth=0.030),
        ]

    def windows(self):
        ka, kb = 0.15, 1.72
        self.door_gh = self.gk([(-0.64, -0.2), (('t', 1.70), 1.79, 0.04), (0.560, 1.79, 0.02), (0.655, -0.2)])
        return [
            ('glass', self.gk([(('t', -1), 0.10), (('t', 1.42), 0.10, 0.05), (('t', 1.42), 1.70, 0.05), (('t', -1), 1.70)]), 0.014),
            ('glassdoorR', self.gk([(('t', 1.86), ka, 0.02), (('t', 1.82), kb, 0.05), (0.515, kb, 0.02), (0.600, ka, 0.03)]), 0.013),
            ('glass', self.gk([(0.700, ka, 0.03), (0.615, kb, 0.03), (0.700, kb, 0.03), (1.20, 0.62, 0.08), (1.30, ka, 0.04)]), 0.013),
            ('glass', self.gk([(('t', 3.70), 0.16, 0.06), (('t', 3.64), 1.68, 0.06), (('t', 6), 1.68), (('t', 6), 0.16)]), 0.018),
        ]

    def gh_cuts(self):
        # black band over the doors joins the windscreen, roof and rear window
        return [Cut(self.gk([(0.595, 0.10), (0.510, 1.76), (0.620, 1.76), (0.705, 0.10)]), cls='trim'),
                Cut(np.array([[-1, float(self.gh.V(1.80))], [self.gh.length + 1, float(self.gh.V(1.80))], [self.gh.length + 1, self.gh.height + 1], [-1, self.gh.height + 1]]), cls='paint2')]

    def side_details(self):
        self.pull_handle(0.46, 0.765, w=0.19)
        if Detail.lod: return
        for y in (0.555, 0.610, 0.665):
            P, N = self.on_side(-0.865, y)
            self.box('shell', 'trim', (0.012, 0.010, 0.085), P + [-0.014, 0, 0], 0.004, seg=0)

    def front_details(self):
        # four upright light bars a side behind one another, over a thin blade
        for i, x in enumerate((0.735, 0.665, 0.595, 0.530)):
            y0, y1 = 0.575, 0.588 + (x - 0.43) * 0.20
            self.light_line([(x - 0.016, y0), (x + 0.010, y1)], 0.0105, 'head', 0.018, n=6)
        self.light_line([(0.440, 0.568), (0.58, 0.562), (0.715, 0.556), (0.770, 0.572), (0.785, 0.640)], 0.0055, sink=0.010)
        P = self.on_front(0.665, 0.600)[0]
        self.anchors['headlights'] += [[P[0], P[1], P[2] - 0.03], [-P[0], P[1], P[2] - 0.03]]
        # intercooler behind the mouth, one blade across
        self.slats((0.275, 0.315, 0.355, 0.445, 0.485), 0, 0.36, 'bumperF', depth=0.02, h=0.005, out=0.034)
        self.slats((0.400,), 0, 0.418, 'bumperF', cls='paint2', depth=0.05, h=0.013, out=0.006)
        self.slats((0.29, 0.34), 0.60, 0.765, 'bumperF', depth=0.02, h=0.005, out=0.026, n=4)
        self.emblem(FOX, 0, 0.592, 0.032, back='gap')
        self.wipers(((-0.56, -0.02), (0.02, 0.56)), (0.15, 0.24))

    def rear_details(self):
        P, N = self.on_rear(0.640, 0.753)
        c, r = P - N * 0.022, 0.092
        self.ring('shell', 'tail', c, N, [(0.002, r * 0.97), (0.022, r * 0.92), (0.025, r * 0.78), (0.004, r * 0.70)], 32)
        self.dome('shell', 'taildark', c, N, r * 0.62, 0.020, 22)
        self.ring('shell', 'tail', c, N, [(0.012, r * 0.34), (0.024, r * 0.32), (0.024, r * 0.20), (0.012, r * 0.18)], 18)
        self.light_line([(x, 0.780) for x in np.linspace(0.075, 0.555, 7)], 0.0075, 'tail', 0.010, False)
        self.anchors['taillights'] += [[P[0], P[1], P[2]], [-P[0], P[1], P[2]]]
        self.emblem(FOX, 0, 0.775, 0.036, front=False, out=-0.012)
        self.front_word('SHOGUN', 0.040, 0.890, False, wide=1.2, space=1.5, cls='gap')
        P, N = self.on_rear(5e-4, 0.300)
        self.box('bumperR', 'tail', (0.10, 0.030, 0.02), P * [0, 1, 1] - [0, 0, 0.016], 0.005, mirror=False)
        if Detail.lod: return
        for x in (0.13, 0.26, 0.40):
            P, N = self.on_rear(x, 0.265)
            self.box('bumperR', 'trim', (0.012, 0.16, 0.10), P - [0, 0.01, 0.030], 0.004, seg=0)

    MIRROR = dict(z=-0.42, y=0.965, size=(0.175, 0.105, 0.105), out=0.085)
    EXH = [dict(x=0.575, y=0.270, r=0.050), dict(x=0.455, y=0.270, r=0.050)]
    PLATE_AT = dict(y=0.475, panel='bumperR')
    KIT = dict(lip=0.050, skirt=0.030, diff=(0.52, 0.30), lipcls='trim', over=0.050, reach=0.13, canard=True)

    # tuning -----------------------------------------------------------------------------------------------------
    def top_cuts(self):
        return [Cut(rpoly([(0.24, -1.50, 0.02), (0.36, -1.47, 0.02), (0.44, -1.17, 0.02), (0.32, -1.24, 0.02)]), cls='grille', depth=0.026, only='hood0', wallcls='gap', roll=0.005)]

    hood_bumps = {2: [lambda x, z: 0.028 * smooth(-0.02, 0.06, 0.22 - x) * smooth(-1.75, -1.35, z) * (1 - smooth(-1.1, -0.85, z))]}

    def hood_cuts(self, k):
        slot = lambda x0, x1, z: Cut(rpoly([(x0, z, 0.012), (x1, z + 0.035, 0.012), (x1, z + 0.082, 0.012), (x0, z + 0.047, 0.012)]), cls='gap', depth=0.020, only='hood%d' % k, wallcls='trim')
        return [slot(0.27, 0.43, z) for z in (-1.52, -1.43, -1.34, -1.25)] if k == 1 else [slot(0.25, 0.46, z) for z in (-1.62, -1.52, -1.42, -1.32, -1.22)]

    def body_top(self):
        super().body_top()
        self.scoop('hood1', self.deck_y, -1.30, -0.90, 0.34, 0.052)

    def spoilers(self):
        self.tail_spoilers(((1, 0.050, 0.030), (2, 0.115, 0.090)))
        foot = lambda x, z: np.array([x, self.deck_y(x, min(z, 2.18)), min(z, 2.18)])
        self.wing('spoiler3', 2.12, 1.150, 0.74, 0.25, 0.10, [(0.60, -0.05, 0.22, 0.16)], (0.14, 0.0), 'paint', foot=foot, post_cls='paint', drop=0.02)
        self.wing('spoiler4', 2.14, 1.340, 0.84, 0.31, 0.14, [(0.42, -0.08, 0.2, 0.11)], (0.24, 0.03), 'carbon', foot=foot, post_cls='trim', second=True)


class Kami(Extras, Car):
    """Endurance racer with number plates: pontoon wings around a low nose, bubble canopy with a snorkel and a shark fin,
    hollow flanks, open tail with fox-tail slashes and a wing on swan necks."""
    name = 'kitsune-kami'
    projector, HALO = Street.projector, None
    ENGINE = False
    L, W, H, WB, R = 4.60, 2.00, 1.09, 2.70, 0.35
    TYRE = 0.275
    ARCH = 0.034
    FLARE = (0.010, 0.06)
    STOCK_RIM = 3
    LOW = True
    ROUNDEL = (-0.22, 0.42, 0.145)
    ROOF_Z = 0.36
    HOOD_END = -1.10
    PILLAR = 'paint2'
    HANDLE = 'trim'
    INTERIOR_ACCENT = 'accent'
    COLORS = dict(head='#ffe58a')
    CHANNEL = (0.45, 0.64)      # inner foot and crest of the pontoon walls

    def spec(self):
        hw = Line([(-2.25, 0.86), (-1.38, 0.982, 0.4), (-0.45, 0.905, 0.4), (0.45, 0.930, 0.4), (1.35, 0.992, 0.5), (2.28, 0.945)], 0.45)
        yb = Line([(-2.25, 0.105), (-1.6, 0.100), (1.5, 0.105), (2.28, 0.215)], 0.3)
        self.yt = yt = Line([(-2.25, 0.360), (-1.93, 0.640, 0.22), (-1.38, 0.818, 0.34), (-0.52, 0.600, 0.36), (0.30, 0.640, 0.40), (1.32, 0.868, 0.40), (2.28, 0.815)], 0.35)
        yc = Line([(-2.25, 0.330), (-1.90, 0.440, 0.2), (-1.20, 0.545, 0.4), (-0.75, 0.600, 0.3), (0.40, 0.660, 0.4), (1.25, 0.775, 0.4), (2.28, 0.760)], 0.35)
        lo, hi = self.CHANNEL
        dip = lambda x, z: (yt(z) - yc(z)) * (1 - smooth(lo, hi, np.abs(x)))
        waist = lambda z: 0.115 * smooth(-0.98, -0.45, z) * (1 - smooth(0.25, 0.95, z))
        A = Rail(-2.25, 2.28, hw, Line([(-2.25, 0.225), (-1.3, 0.34, 0.5), (0.0, 0.33, 0.5), (0.9, 0.44, 0.5), (2.28, 0.52)]), 0.26, 0.10, (0.26, 0.42), (0.20, 0.22), 2.4, 2.6)
        self.rails = [
            A.variant(0.030, 0.26, 0.060, yb),
            A.variant(-0.010, 0.12, 0.000, yb.shift(0.040)),
            A.variant(0.010, 0.0, lambda z: 0.004 + waist(z)),
            A.variant(0.085, -0.012, lambda z: 0.016 + 0.25 * waist(z), XZ(lambda x, z: yt(z) - 0.080 + 0.045 * smooth(-1.75, -2.2, z) - dip(x, z))),
            A.variant(0.175, 0.020, lambda z: 0.080, XZ(lambda x, z: yt(z) - dip(x, z))),
            A.variant(0.300, 0.090, lambda z: 0.185, XZ(lambda x, z: yt(z) + 0.004 - dip(x, z))),
        ]
        self.radii = [0, 0.022, 0.035, 0.045, (0.07, 0.075, 0.040), 0]
        self.ref = 2
        self.crown = 0.0
        self.ramp = (0.4, 0.3)
        # the deck between the pontoons follows the low centre line
        self.bumps = [lambda x, z: dip(np.interp(z, self.top._z, self.top._x), z) - dip(x, z),
                      lambda x, z: 0.018 * np.exp(-(x / 0.10) ** 2) * smooth(-1.85, -1.5, z) * (1 - smooth(-1.2, -0.9, z))]
        w = (0, 0.25, 0.5, 0.75, 1) if not Detail.lod else (0, 1)
        self.feature_lines = [[(lo + (hi - lo) * q, a), (lo + (hi - lo) * q, b)] for q in w for a, b in ((-1.80, -0.66), (0.70, 2.15))]
        ghw = Line([(-1.3, 0.555), (-0.4, 0.600, 0.4), (0.35, 0.555, 0.4), (1.5, 0.235)], 0.5)
        ry = Line([(-0.45, 0.972), (-0.05, 1.030), (0.55, 0.998)], 0.35)
        rw = Line([(-0.5, 0.395), (-0.05, 0.415), (0.6, 0.340)], 0.3)
        base = Rail(-1.18, 1.36, ghw, 0, 0.42, 0.12, (0.18, 0.38), (0.11, 0.24), 2.0, 2.0)
        top = Rail(-0.42, 0.58, rw, ry, 0.17, 0.07, (0.13, 0.20), (0.11, 0.15), 2.0, 2.0)
        mid = Rail(-0.82, 0.98, Line([(-0.9, 0.515), (-0.2, 0.545, 0.4), (0.5, 0.465, 0.4), (1.2, 0.290)], 0.4), Line([(-0.9, 0.800), (0.1, 0.845), (1.0, 0.890)]), 0.30, 0.09, (0.155, 0.29), (0.11, 0.19), 2.0, 2.0)
        self.gh_rails = [base, mid, top, top.variant(0.07, 0.07, 0.07, ry.shift(0.018))]
        self.gh_radii = [0, 0.4, 0.075, 0]
        self.roof_crown = 0.012
        self.HOOD = dict(front=0.05, side=0.05, rear=0.05)

    seat_z, seat_x, seat_y, seat_back = 0.14, 0.27, 0.14, 0.44
    DASH = dict(z=-0.60, y=0.64)
    dash_w, cabin_end = 1.02, 0.62
    WELL = 0.66
    def tub(self, zf, zr, w, yb, yt): super().tub(zf, zr, 0.64, 0.14, yt)
    def ytop(self, z): return self.yt(z)
    def shoulder(self, z): return self.yt(z) - 0.080
    def hood_poly(self): return super().hood_poly(x_max=self.CHANNEL[0] - 0.02)

    # outside ----------------------------------------------------------------------------------------------------
    def side_cuts(self):
        return [
            self.door_cuts(-0.70, 0.40, 0.205, 0.07, 0.05, 0.10),
            Cut(self.side([(-1.05, 0.0), (1.05, 0.0), (1.05, 0.175), (-1.05, 0.165)]), cls='carbon'),
            # the front wing is open behind the wheel, the engine breathes through the flank
            Cut(self.side([(-0.925, 0.215, 0.03), (-0.790, 0.215, 0.03), (-0.755, 0.420, 0.04), (-0.835, 0.560, 0.03), (-0.925, 0.560, 0.02)]), cls='grille', depth=0.080, wallcls='carbon', roll=0.010),
            Cut(self.side([(0.500, 0.235, 0.04), (0.850, 0.225, 0.04), (0.855, 0.430, 0.05), (0.740, 0.620, 0.05), (0.560, 0.585, 0.03)]), cls='grille', depth=0.130, wallcls='carbon', roll=0.012),
        ]

    def front_cuts(self):
        inlay = lambda p, cls, d, w='carbon', r=0.008: Cut(self.front(p), cls=cls, depth=d, wallcls=w, roll=r)
        return [
            self.bumper_cut(True, [(-0.5, 0.330), (0.75, 0.340), (1.4, 0.400), (self.tz(-1.12), 0.450), (self.tz(-1.12), 0.0), (-0.5, 0.0)]),
            inlay([(-0.3, 0.150), (0.40, 0.150, 0.02), (0.47, 0.235, 0.04), (-0.3, 0.262)], 'grille', 0.080),
            inlay([(0.545, 0.150, 0.03), (0.860, 0.158, 0.03), (0.850, 0.305, 0.05), (0.600, 0.285, 0.04)], 'grille', 0.090),
            # lamps: upright pockets in the front of the pontoons
            inlay([(0.555, 0.385, 0.02), (0.800, 0.420, 0.03), (0.850, 0.600, 0.05), (0.765, 0.640, 0.04), (0.640, 0.590, 0.04)], 'housing', 0.040, 'gap', 0.005),
        ]

    def rear_cuts(self):
        return [
            self.bumper_cut(False, [(self.tz(1.12), 0.435), (3.6, 0.450), (5.5, 0.450), (5.5, 0.0), (self.tz(1.12), 0.0)]),
            # everything between the pontoons is open
            Cut(self.rear([(-0.3, 0.480), (0.800, 0.490, 0.05), (0.880, 0.600, 0.06), (0.830, 0.735, 0.05), (0.560, 0.735, 0.06), (0.470, 0.690, 0.06), (-0.3, 0.690)]), cls='grille', depth=0.070, wallcls='carbon', roll=0.008),
            Cut(self.rear([(-0.3, 0.05), (0.800, 0.05), (0.735, 0.345, 0.06), (-0.3, 0.365)]), cls='carbon', depth=0.030, wallcls='carbon'),
        ]

    def top_cuts(self):
        slot = lambda z, x0=0.665, x1=0.770: Cut(rpoly([(x0, z, 0.012), (x1, z - 0.012, 0.012), (x1, z + 0.026, 0.012), (x0, z + 0.038, 0.012)]), cls='gap', depth=0.035, wallcls='carbon', roll=0.004)
        return [] if Detail.lod else [slot(z) for z in (-1.54, -1.47, -1.40, -1.33, -1.26, 1.18, 1.26, 1.34, 1.42)]

    def windows(self):
        ka, kb = 0.16, 1.62
        self.door_gh = self.gk([(-0.72, -0.2), (('t', 1.60), 1.78, 0.04), (0.270, 1.78, 0.03), (0.470, -0.2)])
        return [
            ('glass', self.gk([(('t', -1), 0.06), (('t', 1.44), 0.06, 0.06), (('t', 1.44), 1.66, 0.05), (('t', -1), 1.66)]), 0.0),
            ('glassdoorR', self.gk([(('t', 1.86), ka, 0.03), (('t', 1.76), kb, 0.06), (0.200, kb, 0.05), (0.390, ka, 0.05)]), 0.0),
        ]

    def gh_cuts(self):
        g = self.gh
        s0 = self.sz(g, 0.56, 1)
        return [Cut(np.array([[-1, float(g.V(1.80))], [g.length + 1, float(g.V(1.80))], [g.length + 1, g.height + 1], [-1, g.height + 1]]), cls='paint'),
                Cut(self.gk([(0.640, -0.4), (0.400, 1.5), (0.375, 3.2), (('t', 6), 3.2), (('t', 6), -0.4)]), cls='paint'),
                # louvres over the engine
                *[Cut(self.gk([(0.74 + i * 0.105, 0.34, 0.02), (0.685 + i * 0.095, 0.95, 0.02), (0.720 + i * 0.095, 0.95, 0.02), (0.785 + i * 0.105, 0.34, 0.02)]), cls='gap', depth=0.020, wallcls='trim') for i in range(3 if not Detail.lod else 0)]]

    def side_details(self):
        far = Detail.lod
        self.handle(0.28, 0.520, w=0.12)
        # snorkel that runs into the shark fin
        self.scoop('shell', self.roof_y, -0.10, 0.60, 0.26, 0.052, 'carbon', lean=0.04, taper=0.12)
        fin = rpoly([(0.42, 0.90), (0.50, 1.052, 0.06), (1.10, 1.050, 0.2), (1.93, 0.985, 0.05), (1.99, 0.72), (0.90, 0.72)], 4)
        self.m.add('shell', 'paint', *extrude(fin, 0.022, 0.005, lambda p: np.stack([p[:, 2], p[:, 1], p[:, 0]], 1)), mirror=False, prio=0)
        # floor that sticks out under the hollow flank
        P, O = self.bottom_path(self.tz(-0.92), self.tz(0.90), 12 if not far else 4)
        self.blade('shell', P + [0, 0.012, 0], O, [(-0.02, -0.012), (0.050, -0.012), (0.056, -0.004), (0.050, 0.004), (0.0, 0.010)], 'carbon', sharp=(1, 3))
        if far: return
        for y in (0.30, 0.37, 0.44):
            Q, N = self.on_side(-0.855, y)
            self.box('shell', 'carbon', (0.10, 0.008, 0.115), Q + [-0.055, 0, 0], 0.003, rotm('z', 0.25), 0)
        self.emblem(FOX, 0.011, 0, 0.075, cls='accent', out=0.0, PN=(np.array([0.0112, 0.915, 1.50]), np.array([1.0, 0, 0])))
        for z in (-1.66, -1.18):    # hood pins
            self.dome('hood0', 'chrome', (0.30, self.deck_y(0.30, z), z), (0, 1, 0.1), 0.014, 0.008, 10, rings=2)

    def front_details(self):
        for i, (x, y, r) in enumerate(((0.775, 0.575, 0.036), (0.735, 0.505, 0.032), (0.690, 0.440, 0.028))):
            c = self.projector(x, y, r, sink=0.014, axis=(0.18, 0.12, -1), back=0.02)
            if i == 0: self.anchors['headlights'] += [[c[0], c[1], c[2] - 0.05], [-c[0], c[1], c[2] - 0.05]]
        # claw of daylight along the inside of the pocket
        self.light_line([(0.575, 0.395), (0.605, 0.460), (0.645, 0.530), (0.690, 0.585), (0.760, 0.622)], 0.0075, sink=0.012)
        self.slats((0.205,), 0, 0.45, 'bumperF', cls='carbon', depth=0.06, h=0.009, out=0.012)
        self.slats((0.205, 0.250), 0.57, 0.85, 'bumperF', cls='carbon', depth=0.05, h=0.005, out=0.030, n=4)
        # splitter with fences
        t1 = float(self.skin.T(self.sz(self.skin, self.za[0] - self.ra * 0.96, 0.0, 0.2, 3.9)))
        P, O = self.bottom_path(0, t1, 22 if not Detail.lod else 8)
        self.blade('bumperF', P, O, [(-0.10, -0.014), (0.044, -0.014), (0.050, -0.008), (0.044, 0.0), (0.0, 0.010)], 'carbon', sharp=(1, 3))
        self.emblem(FOX, 0, 0.375, 0.040, cls='accent', out=0.001)
        self.tow_eye(0.500, 0.185)
        if Detail.lod: return
        # one big wiper, parked upright
        Q = np.array([self.on_glass(x, k, out=0.012)[0] for x, k in ((0.05, 0.30), (0.03, 0.60), (0.015, 0.90), (0.01, 1.20), (0.01, 1.45))])
        self.m.add('shell', 'gap', *tube(Q, 0.0075, 5), False, 1)
        self.m.add('shell', 'trim', *tube([self.on_glass(0.10, 0.0, out=0.02)[0], (Q[1] + Q[2]) / 2 + [0.012, 0.010, -0.006]], [0.014, 0.007], 6), False, 1)

    def rear_details(self):
        self.front_word('KAMI', 0.044, 0.722, False, wide=1.2, space=1.6, cls='gap')
        # fox tails: three slashes a side
        for i in range(3):
            x = 0.590 + i * 0.086
            self.light_line([(x, 0.520), (x + 0.018, 0.580), (x + 0.050, 0.640), (x + 0.096 - i * 0.012, 0.700)], [0.004, 0.012, 0.012, 0.004] if not Detail.lod else 0.010, 'tail', 0.016, False, n=6)
        self.light_line([(x, 0.665) for x in np.linspace(0, 0.44, 5)], 0.0055, 'tail', 0.030, False)
        P = self.on_rear(0.70, 0.60)[0]
        self.anchors['taillights'] += [[P[0], P[1], P[2]], [-P[0], P[1], P[2]]]
        self.slats((0.525, 0.565, 0.605), 0.20, 0.55, cls='trim', depth=0.02, h=0.005, out=0.045, front=False)
        P, N = self.on_rear(5e-4, 0.300)
        self.box('bumperR', 'tail', (0.07, 0.09, 0.02), P * [0, 1, 1] - [0, 0, 0.024], 0.006, mirror=False)
        for x in (0.200, 0.400, 0.600):     # tunnels
            z = self.rails[2].zr - 0.14
            pl = np.array([(z - 0.36, 0.150), (z + 0.07, 0.150), (z + 0.130, 0.215), (z + 0.140, 0.340), (z - 0.10, 0.300)])
            self.m.add('bumperR', 'carbon', *extrude(pl, 0.014, 0.003, lambda p, x=x: np.stack([x + p[:, 2], p[:, 1], p[:, 0]], 1)), prio=0)

    MIRROR = dict(z=-0.62, y=0.775, size=(0.165, 0.080, 0.105), out=0.20, cls='carbon')
    PLATE_AT = dict(y=0.405, panel='bumperR')

    def exhausts(self):
        z = self.on_rear(0.085, 0.585)[0][2] + 0.012
        self.EXH = [dict(x=0.085, y=0.582, r=0.064, cls='exhaust', z=z)]
        super().exhausts()

    # tuning -----------------------------------------------------------------------------------------------------
    KIT = dict(lip=0.075, skirt=0.050, diff=(0.60, 0.40), lipcls='carbon', over=0.045, reach=0.10, canard=True, skirtpaint=False)
    hood_bumps = {1: [], 2: []}

    def hood_cuts(self, k):
        if k == 1: return [Cut(rpoly([(-0.2, -1.70), (0.20, -1.69, 0.03), (0.30, -1.50, 0.04), (-0.2, -1.53)]), cls='grille', depth=0.045, only='hood1', wallcls='carbon', roll=0.010)]
        return [Cut(rpoly([(0.06, -1.72, 0.03), (0.22, -1.70, 0.03), (0.34, -1.42, 0.04), (0.09, -1.46, 0.03)]), cls='grille', depth=0.045, only='hood2', wallcls='carbon', roll=0.010)]

    def spoilers(self):
        foot = lambda x, z: np.array([x, self.deck_y(x, min(z, 2.10)), min(z, 2.10)])
        # stock: a wing over the full width on swan necks
        self.wing('spoiler0', 2.12, 0.985, 0.90, 0.27, 0.10, [(0.36, -0.16, 0.16, 0.13)], (0.20, 0.0), 'paint', foot=foot, post_cls='carbon', drop=0.02)
        self.tail_spoilers(((1, 0.05, 0.035), (2, 0.10, 0.090)))
        self.wing('spoiler3', 2.10, 1.080, 0.93, 0.29, 0.12, [(0.40, -0.14, 0.18, 0.12)], (0.26, 0.0), 'paint', foot=foot, post_cls='carbon', second=True)
        self.wing('spoiler4', 2.12, 1.220, 0.97, 0.34, 0.14, [(0.44, -0.14, 0.20, 0.12)], (0.32, 0.04), 'carbon', foot=foot, post_cls='carbon', second=True)
