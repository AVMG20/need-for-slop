"""Muscle, exotics and oddballs: delivery van, modern muscle, insect hypercar, prototype."""
from cars_a import *
from details import *
from street import MARKS


def sickle(path, across, width, thick=0.016):
    """Curved blade: lens section of the given width across the path, both edges sharp."""
    path, across = np.asarray(path, float), np.asarray(across, float)
    across = across / np.linalg.norm(across, axis=1, keepdims=True)
    T = np.gradient(path, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True)
    B = np.cross(T, across); B /= np.linalg.norm(B, axis=1, keepdims=True)
    w = np.maximum(np.broadcast_to(width, len(path)), 1e-4)
    t = thick * np.minimum(1, w / (thick * 2.5))
    lens = [(-0.5, 0), (-0.22, 0.5), (0.22, 0.5), (0.5, 0), (0.22, -0.5), (-0.22, -0.5), (-0.5, 0)]
    P, N, F = sweep(path, (across, B), np.array([[(a * w[i], b * t[i]) for a, b in lens] for i in range(len(path))]), sharp=(1, 2, 3, 4, 5))
    # outwards: away from the middle of the section it belongs to
    c = np.concatenate([np.repeat(path, 2, 0)] * 6)
    return fix_winding(P, N * np.where(((P - c) * N).sum(1) < 0, -1, 1)[:, None], F)


def curve(pts, n):
    """Smooth path through a few points."""
    pts = np.asarray(pts, float)
    d = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))])
    m = np.gradient(pts, d, axis=0)
    q = np.linspace(0, d[-1], n)
    i = np.clip(np.searchsorted(d, q, 'right') - 1, 0, len(d) - 2)
    h = (d[i + 1] - d[i])[:, None]; t = (q - d[i])[:, None] / h
    return (2 * t ** 3 - 3 * t ** 2 + 1) * pts[i] + (t ** 3 - 2 * t ** 2 + t) * h * m[i] + (3 * t ** 2 - 2 * t ** 3) * pts[i + 1] + (t ** 3 - t ** 2) * h * m[i + 1]


def ledge(car):
    """The strip of bodywork that you see from inside, under the glass, is not painted."""
    b = car.base_curve(-0.004, 60)
    return Cut(np.concatenate([[[-0.2, b[0, 1]]], b, [[-0.2, b[-1, 1]]]]), cls='trim')


class Blown:
    """A supercharger with an intake on top, coming through the lid."""
    def blower(self, part, y, z, k=1.0):
        b = lambda cls, size, c, r=0.015, seg=1, tp=None: self.box(part, cls, np.array(size) * k, np.array([0, y, z]) + np.array(c) * k, r * k, None, seg, False, 0, tp)
        b('chrome', (0.30, 0.11, 0.23), (0, 0.045, 0), 0.02)
        if not Detail.lod:
            for i in range(5): b('disc', (0.308, 0.007, 0.236), (0, 0.012 + i * 0.018, 0), 0.003, 0)
            self.ring(part, 'rubber', (0, y + 0.045 * k, z - 0.150 * k), (0, 0, -1), [(-0.03 * k, 0.058 * k), (0.012 * k, 0.058 * k), (0.014 * k, 0.050 * k), (0.012 * k, 1e-3)], 18, False)
        b('trim', (0.25, 0.04, 0.20), (0, 0.118, 0), 0.008)
        b('chrome', (0.34, 0.125, 0.20), (0, 0.190, -0.005), 0.03, 1, lambda p: p * np.stack([1 - 1.05 / k * np.clip(p[:, 2] + 0.02, 0, 1), 1 - 2.0 / k * np.clip(p[:, 2] + 0.03, 0, 1), np.ones(len(p))], 1))
        for x in (-0.103, 0.0, 0.103): self.ring(part, 'gap', (x * k, y + 0.190 * k, z - 0.106 * k), (0, 0, -1), [(-0.01, 0.044 * k), (0.002, 0.042 * k), (0.003, 1e-3)], 14, False, 0)


class Courier(Blown, RoofSpoilers, Car):
    """Slammed 70s delivery van: pug nose with sleepy lamps and a grin, one crease around slab sides, side pipes, big rear
    wheels, a V8 between the seats."""
    name = 'torq-courier'
    L, W, H, WB, R = 4.60, 1.90, 1.72, 2.75, 0.335
    REAR_WHEEL = 1.15
    TYRE = 0.225
    ARCH = 0.045
    FLARE = (0.0, 0.14)
    RING = 0.045
    STOCK_RIM = 2
    ENGINE = False
    ROUNDEL = (0.56, 0.93, 0.25)
    ROOF_Z = 0.55
    HOOD_END = -1.75
    WING_Z = 2.14
    EXH = []

    def spec(self):
        hw = Line([(-2.30, 0.862), (-1.55, 0.905, 0.4), (-0.4, 0.922, 0.5), (1.4, 0.938, 0.5), (2.30, 0.915)], 0.4)
        yb = Line([(-2.30, 0.235), (-1.9, 0.195), (1.8, 0.195), (2.30, 0.245)], 0.25)
        yt = Line([(-2.30, 0.885), (-2.12, 0.945, 0.12), (-1.60, 1.035, 0.35), (-0.9, 1.055, 0.4), (2.30, 1.055)], 0.3)
        A = Rail(-2.285, 2.285, hw, 0.62, 0.075, 0.030, (0.17, 0.20), (0.08, 0.10), 2.3, 2.3)
        self.rails = [
            A.variant(0.055, 0.045, 0.075, yb),
            A.variant(0.004, 0.004, 0.012, yb.shift(0.075)),
            A,
            A.variant(0.012, 0.0, 0.003, lambda z: yt(z) - 0.040 - 0.03 * smooth(-1.9, -2.25, z)),
            A.variant(0.042, 0.016, 0.026, yt),
            A.variant(0.100, 0.034, 0.052, yt.shift(0.006)),
        ]
        self.radii = [0, 0.045, 0.06, (0.05, 0.010, 0.010), (0.05, 0.016, 0.016), 0]
        self.crown = [(-2.30, 0.035), (-1.7, 0.045), (2.30, 0.03)]
        self.ramp = (0.35, 0.2)
        ghw = lambda z: hw(z) - 0.066
        ry = Line([(-1.1, 1.610), (-0.7, 1.655, 0.3), (1.6, 1.665, 0.4), (2.2, 1.645)], 0.3)
        rw = lambda z: hw(z) - 0.118
        base = Rail(-1.80, 2.238, ghw, 0, 0.15, 0.030, (0.16, 0.17), (0.075, 0.09))
        mid = Rail(-1.44, 2.225, lambda z: hw(z) - 0.080, Line([(-1.5, 1.345), (2.3, 1.36)]), 0.13, 0.030, (0.15, 0.16), (0.075, 0.09))
        top = Rail(-1.075, 2.195, rw, ry, 0.10, 0.030, (0.14, 0.15), (0.08, 0.09))
        inn = top.variant(0.075, 0.055, 0.075, ry.shift(0.022))
        self.gh_rails = [base, mid, top, inn]
        self.gh_radii = [0, 0.25, 0.050, 0]
        self.roof_crown = 0.022
        self.HOOD = dict(front=0.012, side=0.028, rear=0.055)

    seat_z, seat_x, seat_y, seat_back = -0.42, 0.47, 0.60, 0.50
    DASH = dict(z=-1.30, y=1.06)
    dash_w, cabin_end = 1.52, 2.12

    def side_cuts(self):
        return [self.door_cuts(-0.945, 0.12, 0.445, 0.05),
                Cut(self.side([(-0.87, 0.325, 0.02), (-0.33, 0.325, 0.02), (-0.33, 0.405, 0.02), (-0.87, 0.405, 0.02)]), cls='grille', depth=0.05, wallcls='paint', roll=0.008)]

    def smile(self, x, y0, h, up):
        """Grin: a band of height h that curls up towards its ends."""
        q = np.linspace(0, 1, 9)
        lo = [(-0.3, y0)] + [(x * i, y0 + up * i ** 2.4) for i in q]
        return lo + [(x * i + 0.012, y0 + h + (up - h * 0.30) * i ** 2.4) for i in q[::-1]] + [(-0.3, y0 + h)]

    def front_cuts(self):
        c = [self.bumper_cut(True, [(-0.5, 0.470), (self.tz(-1.2), 0.470), (self.tz(-1.2), 0.0), (-0.5, 0.0)])]
        c.append(Cut(self.front(self.smile(0.470, 0.560, 0.135, 0.105)), cls='chrome', depth=-0.006, wallcls='chrome', roll=0.005))
        c.append(Cut(self.front(self.smile(0.448, 0.574, 0.107, 0.103)), cls='grille', depth=0.055, wallcls='gap', roll=0.006))
        c.append(Cut(self.front([(-0.3, 0.262), (0.42, 0.262, 0.02), (0.46, 0.330, 0.03), (-0.3, 0.330)]), cls='grille', depth=0.04, wallcls='gap', roll=0.006))
        return c

    def rear_cuts(self):
        c = [self.bumper_cut(False, [(self.tz(1.2), 0.470), (5.5, 0.470), (5.5, 0.0), (self.tz(1.2), 0.0)])]
        c.append(Cut(self.rear([(0.0, 0.500), (0.735, 0.500, 0.04), (0.735, 1.2), (0.0, 1.2)]), gap=self.GAP))
        for y0, y1, cl in ((0.505, 0.590, 'reverse'), (0.600, 0.685, 'amber'), (0.695, 0.860, 'tail')):
            c.append(Cut(self.rear([(0.775, y0, 0.012), (0.862, y0, 0.012), (0.862, y1, 0.012), (0.775, y1, 0.012)]), cls=cl, depth=-0.010, wallcls='chrome', roll=0.004))
        return c

    def windows(self):
        z0, z1 = self._door
        self.door_gh = self.gz([(z0, 1.02), (-0.945, 1.38, 0.12), (-0.800, 1.635, 0.05), (0.12, 1.635, 0.03), (z1, 1.02)])
        return [
            ('glass', self.gk([(('t', -1), 0.10), (('t', 1.44), 0.10, 0.06), (('t', 1.42), 1.72, 0.06), (('t', -1), 1.72)]), 0.018),
            ('glassdoorR', self.gz([(-0.890, 1.110, 0.03), (-0.890, 1.375, 0.12), (-0.765, 1.595, 0.05), (0.065, 1.595, 0.05), (0.065, 1.110, 0.05)]), 0.014),
            ('glass', self.gz([(-1.395, 1.110, 0.025), (-1.005, 1.110, 0.03), (-1.005, 1.345, 0.05)]), 0.014),
            ('glass', self.gk([(('t', 4.07), 0.42, 0.05), (('t', 4.07), 1.58, 0.05), (('t', 4.93), 1.58, 0.05), (('t', 4.93), 0.42, 0.05)]), 0.016),
        ]

    def gh_cuts(self):
        g = self.gh
        s, L = float(g.S(4.0)) + 0.045, g.length
        port = g.inv('zy', circle(self.PORT, 0.150, 28), (g.S(2.1), g.S(3.9), 0, g.height))
        return [Cut(np.array([[s, -0.1], [L, -0.1], [L, g.V(1.86)], [s, g.V(1.86)]]), gap=self.GAP), Cut(port, panel='glass', cls='glass', depth=0.004, wall=0.0)]

    PORT = (1.56, 1.330)

    def side_details(self):
        self.handle(0.02, 0.90, w=0.15)
        g, far = self.gh, Detail.lod
        P, N = self.at(g, g.inv('zy', np.array([self.PORT]), (g.S(2.1), g.S(3.9), 0, g.height))[0])
        self.ring('shell', 'chrome', P, N, [(-0.01, 0.182), (0.006, 0.180), (0.012, 0.165), (0.004, 0.147), (-0.006, 0.146)], 32)
        # bright line under the crease, from the front wheel to the tail
        for part, z0, z1, n in (('shell', -1.96, -0.949, 9), ('doorR', -0.941, 0.116, 8), ('shell', 0.124, 2.12, 11)):
            z = np.linspace(z0, z1, n if not far else 3)
            P, N = map(np.array, zip(*[self.on_side(q, float(self.yt(q)) - 0.075) for q in z]))
            self.m.add(part, 'chrome', *fix_winding(*sweep(P, (np.tile([0, 1.0, 0], (len(z), 1)), N), [(-0.008, -0.004), (-0.005, 0.005), (0.005, 0.005), (0.008, -0.004)], sharp=(1, 2))), prio=1)

        if far: return
        for x in (0.09, 0.27, 0.45, 0.63):       # pressed ribs on the cargo roof
            zz = np.concatenate([[-0.40, -0.37], np.linspace(-0.2, 1.85, 5), [2.02, 2.05]])
            w = np.array([0.3, 1, 1, 1, 1, 1, 1, 1, 0.3])[:, None, None] * np.array([(-0.034, 0.0), (-0.020, 0.009), (0.020, 0.009), (0.034, 0.0)])
            P = np.array([[x, self.roof_y(x, q) + 0.002, q] for q in zz])
            self.m.add('shell', 'paint', *facing(sweep(P, (np.tile([1.0, 0, 0], (9, 1)), np.tile([0, 1.0, 0], (9, 1))), w, sharp=(1, 2)), (0, 1, 0)), prio=0)

    def yt(self, z): return self.rails[4].y(z)

    def make_surfaces(self):
        super().make_surfaces()
        self.skin.dom_scale = (1.0, 2.5)        # triangles run along the car

    # flat sides need few points
    def lat(self, surf, side=0.13, face=0.12, corner=8, rc=4, straight=0.11): return super().lat(surf, *((side, face, corner, rc, straight) if Detail.lod else (0.22, 0.15, min(corner, 7), rc, 0.2)))
    def feature_pts(self, cols): return [self.arch_pts()] if Detail.lod else [self.arch_pts(), crease_points(self.skin, cols, 5, [], 0.1)]

    def top_cuts(self): return [ledge(self)]

    def sleepy_lamp(self, x, y, r):
        """Round lamp under a half closed eyelid in body colour."""
        P, N = self.on_front(x, y)
        c, a = P + [0, 0, 0.012], np.array([0.05, 0.02, -1])
        self.ring('shell', 'chrome', c, a, [(-0.07, r * 1.13), (0.020, r * 1.13), (0.030, r * 1.06), (0.022, r * 0.98), (-0.006, r * 0.95)], 28)
        self.dome('shell', 'head', c + [0, 0, 0.004], a, r * 0.96, 0.034, 26, rings=4)
        n, m = (17, 6) if not Detail.lod else (7, 3)
        R = r * 1.045
        u = np.linspace(-1, 1, n)
        lid = R * (0.16 - 0.06 * u)                    # the edge of the lid drops towards the middle of the car
        top = np.sqrt(np.maximum(R * R - (u * R) ** 2, 0))
        X = np.repeat(u[:, None] * R, m + 1, 1)
        w = np.linspace(0, 1, m)
        lid = np.minimum(lid, top)
        Y = np.concatenate([lid[:, None], lid[:, None] + (top - lid)[:, None] * w[None]], 1)
        Z = 0.018 + 0.050 * np.sqrt(np.maximum(1 - (X ** 2 + Y ** 2) / (R * R), 0))
        Z[:, 0] = 0.014
        P, N, T = grid_mesh(np.stack([c[0] + X, c[1] + Y, c[2] - Z], 2)[:, 1:])
        if N[:, 2].sum() > 0: N, T = -N, T[:, ::-1]
        self.m.add('shell', 'paint', *fix_winding(P, N, T), prio=0)
        P, N, T = grid_mesh(np.stack([c[0] + X, c[1] + Y, c[2] - Z], 2)[:, :2])
        if N[:, 1].sum() > 0: N, T = -N, T[:, ::-1]
        self.m.add('shell', 'paint', *fix_winding(P, N, T), prio=0)
        self.anchors['headlights'] += [[c[0], c[1], c[2] - 0.06], [-c[0], c[1], c[2] - 0.06]]

    chrome_bumper = Brawler.chrome_bumper

    def front_details(self):
        self.sleepy_lamp(0.655, 0.700, 0.104)
        for i in range(3):           # slats that follow the grin
            if Detail.lod: break
            n = 11
            P = np.array([self.on_front(max(x, 5e-4), 0.603 + i * 0.026 + 0.095 * (x / 0.45) ** 2.4)[0] for x in np.linspace(0, 0.435 + i * 0.006, n)]); P[0, 0] = 0
            self.m.add('shell', 'chrome', *fix_winding(*sweep(P + [0, 0, 0.012], (np.tile([0, 0, -1.0], (n, 1)), np.tile([0, 1.0, 0], (n, 1))), [(-0.02, -0.004), (0.0, -0.0035), (0.0, 0.0035), (-0.02, 0.004)], sharp=(1, 2))), prio=1)
        self.front_word('TORQ', 0.072, 0.815, wide=1.25, space=1.35, cls='chrome')
        P, N = self.on_front(0.700, 0.535)
        self.box('shell', 'chrome', (0.150, 0.046, 0.020), P + N * 0.002, 0.010, rotm('y', -math.atan2(N[0], -N[2])))
        self.box('shell', 'amber', (0.132, 0.030, 0.022), P + N * 0.006, 0.008, rotm('y', -math.atan2(N[0], -N[2])))
        self.chrome_bumper('bumperF', 0.0, 1.96, 0.415, 0.046, 0.055, True)
        if not Detail.lod:
            for x in (0.36,):
                P, N = self.on_front(x, 0.415)
                self.box('bumperF', 'rubber', (0.045, 0.150, 0.045), P + [0, 0.0, -0.050], 0.018)
        self.arch_lip()
        self.wiper((-0.95, 0.03), (0.25, 0.22)); self.wiper((0.30, 0.03), (1.18, 0.30))

    def rear_details(self):
        self.chrome_bumper('bumperR', 3.10, 5.0, 0.415, 0.046, 0.055, True)
        P = self.on_rear(0.815, 0.77)[0]
        self.anchors['taillights'] += [[P[0], P[1], P[2]], [-P[0], P[1], P[2]]]
        if Detail.lod: return
        g = self.gh
        for y in (0.60, 0.93):
            P, N = self.on_rear(0.742, y)
            self.box('shell', 'chrome', (0.075, 0.034, 0.020), P + [0, 0, 0.004], 0.007)
        P, N = self.on_rear(0.055, 0.84)
        self.box('shell', 'chrome', (0.030, 0.170, 0.030), P + [0, 0, 0.012], 0.010)
        self.front_word('COURIER', 0.062, 0.655, False, wide=1.15, space=1.25)

    def exhausts(self):
        """Side pipes: four headers out of the sill, one long megaphone in front of the rear wheel."""
        far = Detail.lod
        x, y, z0, z1 = 0.898, 0.225, -0.80, 0.865
        z = np.array([z0 - 0.10, z0, 0.35, z1 - 0.10, z1])
        path = np.stack([[x - 0.05, x, x, x + 0.004, x + 0.030], [y + 0.05, y, y, y, y + 0.004], z], 1)
        r = np.array([0.030, 0.040, 0.046, 0.054, 0.056])
        self.m.add('shell', 'chrome', *tube(path, r, 14 if not far else 7, caps=False), prio=1)
        a = path[-1] - path[-2]; a /= np.linalg.norm(a)
        self.ring('shell', 'chrome', path[-1], a, [(-0.002, r[-1]), (0.003, r[-1] * 0.95), (0.0, r[-1] * 0.86), (-0.01, r[-1] * 0.84)], 14)
        self.ring('shell', 'gap', path[-1], a, [(-0.01, r[-1] * 0.84), (-0.06, r[-1] * 0.8), (-0.061, 1e-4)], 10)
        self.anchors['exhausts'] += [[s * float(path[-1][0]), float(path[-1][1]), z1] for s in (1, -1)]
        if far: return
        for i in range(4):
            zi = -0.80 + i * 0.125
            self.m.add('shell', 'chrome', *tube([(0.85, 0.368, zi), (0.905, 0.366, zi), (0.930, 0.345, zi + 0.01), (0.934, 0.305, zi + 0.035), (0.915, 0.255, zi + 0.075), (0.90, 0.225, zi + 0.12)], 0.024, 8, caps=False), prio=1)
        for zi in (-0.12, 0.52): self.box('shell', 'trim', (0.07, 0.10, 0.030), (x - 0.045, y + 0.035, zi), 0.006, seg=0)

    MIRROR = dict(z=-1.02, y=1.150, size=(0.150, 0.190, 0.080), out=0.105, cls='chrome')
    PLATE_AT = dict(y=0.320, panel='bumperR')
    KIT = dict(lip=0.05, skirt=None, diff=(0.42, 0.26), lipcls='trim', over=0.050, reach=0.12, canard=False)

    def cabin(self):
        super().cabin()
        b = lambda cls, size, c, r=0.02, rot=None: self.box('cabin', cls, size, c, r, rot, 1, False)
        # the V8 between the seats
        y = 0.90
        b('disc', (0.30, 0.44, 0.62), (0, y - 0.17, -0.56), 0.04)
        if not Detail.lod:
            for s in (-1, 1):
                b('accent', (0.13, 0.08, 0.58), (s * 0.135, y + 0.06, -0.56), 0.025, rotm('z', -s * 0.6))
                for i in range(4): self.m.add('cabin', 'chrome', *tube([(s * 0.19, y + 0.0, -0.78 + i * 0.145), (s * 0.245, y - 0.06, -0.77 + i * 0.145), (s * 0.255, y - 0.24, -0.74 + i * 0.145)], 0.021, 7), False, 1)
            self.ring('cabin', 'chrome', (0, y + 0.14, -0.60), (0, 1, 0), [(-0.05, 0.10), (0.0, 0.135), (0.055, 0.135), (0.065, 0.125), (0.075, 0.02), (0.090, 0.018), (0.092, 1e-3)], 22, False)
            # parcels, and a bottle that is not milk
            for cl, size, c, a in (('cargo', (0.42, 0.34, 0.40), (0.40, 0.42, 1.55), 0.12), ('cargo', (0.50, 0.42, 0.46), (-0.38, 0.46, 1.60), -0.08), ('cargo', (0.32, 0.26, 0.30), (-0.34, 0.80, 1.62), 0.3), ('seat2', (0.505, 0.03, 0.08), (-0.38, 0.672, 1.60), -0.08)):
                b(cl, size, c, 0.012, rotm('y', a))
            self.m.add('cabin', 'sirenB', *tube([(0.36, 0.70, 1.28), (0.36, 0.70, 1.33), (0.36, 0.70, 1.72), (0.36, 0.70, 1.78)], [0.05, 0.085, 0.085, 0.03], 12), False, 1)

    hood_bumps = {
        1: [lambda x, z: 0.050 * smooth(-0.02, 0.035, 0.26 - x) * smooth(-2.125, -2.075, z) * (1 - smooth(-2.0, -1.78, z))],
        2: [],
    }

    def hood_cuts(self, k):
        if k == 1: return [Cut(rpoly([(-0.2, -2.130), (0.245, -2.130), (0.245, -2.076), (-0.2, -2.076)]), cls='gap', only='hood1')]
        return [Cut(rpoly([(-0.2, -2.13), (0.19, -2.13, 0.02), (0.19, -1.875, 0.02), (-0.2, -1.875)]), cls='gap', depth=0.03, only='hood2', wallcls='chrome', roll=0.008)]

    def body_top(self):
        super().body_top()
        if Detail.lod > 1: return
        self.blower('hood2', self.deck_y(0, -2.0), -2.0)


def horseshoe(r, legs, n=11):
    """Hoof print open at the bottom: points (a, b)."""
    a = np.linspace(-0.15, math.pi + 0.15, n if not Detail.lod else 6)
    q = np.stack([r * np.cos(a), r * np.sin(a)], 1)
    return np.concatenate([[[r * 0.80, -legs]], q, [[-r * 0.80, -legs]]])


class Lean:
    """Bodies with many rails: fewer points where the skin is calm."""
    TUB = 0.80                  # the cabin stays inside the waist

    def make_surfaces(self):
        super().make_surfaces()
        self.skin.dom_scale = (1.0, 2.5)        # triangles run along the car

    def tub(self, zf, zr, w, yb, yt): super().tub(zf, zr, min(w, self.TUB), yb, yt)

    def lat(self, surf, side=0.13, face=0.12, corner=8, rc=4, straight=0.11): return super().lat(surf, 0.17, 0.13, min(corner, 7), 3, 0.15) if not Detail.lod else super().lat(surf, side, face, corner, rc, straight)

    def feature_pts(self, cols):
        if Detail.lod: return super().feature_pts(cols)
        s = self.skin
        reach = lambda z: self.axle(z)[1] + self.FLARE[1]
        return [crease_points(s, cols, 4, [(self.sz(s, z - reach(z), 2.0), self.sz(s, z + reach(z), 2.0)) for z in self.za], 0.058), self.arch_pts()]


class Thunderhoof(Blown, Lean, Extras, Car):
    """Modern supercharged muscle: heavy brow over a full width slot, horseshoe lamps front and rear, pinched waist between
    big hips, short deck."""
    name = 'ironside-thunderhoof'
    L, W, H, WB, R = 5.05, 1.97, 1.29, 2.95, 0.36
    REAR_WHEEL = 1.04
    TYRE = 0.27
    ARCH = 0.040
    FLARE = (0.016, 0.12)
    STOCK_RIM = 3
    LOW = True
    ROUNDEL = (-0.02, 0.60, 0.21)
    ROOF_Z = 0.34
    HOOD_END = -0.6
    HANDLE = 'paint'
    RING = 0.031

    def spec(self):
        hw = Line([(-2.47, 0.905), (-1.50, 0.958, 0.5), (-0.35, 0.925, 0.5), (0.40, 0.925, 0.4), (1.45, 0.982, 0.5), (2.55, 0.900)], 0.45)
        yb = Line([(-2.47, 0.205), (-1.9, 0.165), (1.8, 0.165), (2.55, 0.270)], 0.3)
        yt = Line([(-2.47, 0.830), (-2.20, 0.872, 0.15), (-1.20, 0.925, 0.5), (0.30, 0.905, 0.4), (1.25, 0.980, 0.4), (2.55, 0.985)], 0.35)
        self.yt = yt
        waist = lambda z: 0.070 * smooth(-1.10, -0.60, z) * (1 - smooth(0.55, 1.10, z))
        A = Rail(-2.47, 2.55, hw, Line([(-2.47, 0.640), (-1.3, 0.700, 0.5), (0.6, 0.735, 0.5), (2.55, 0.780)]), 0.10, 0.075, (0.20, 0.24), (0.16, 0.20), 2.4, 2.4)
        self.rails = [
            A.variant(0.075, 0.150, 0.090, yb),
            A.variant(0.010, 0.040, 0.020, yb.shift(0.080)),
            A.variant(0.012, 0.012, lambda z: 0.006 + waist(z), Line([(-2.47, 0.440), (2.55, 0.500)])),
            A,
            A.variant(-0.022, -0.010, 0.022, lambda z: yt(z) - 0.066),
            A.variant(0.012, 0.026, 0.066, yt),
            A.variant(0.100, 0.100, 0.165, yt.shift(0.004)),
        ]
        self.radii = [0, 0.032, (0.08, 0.018, 0.06), (0.05, 0.014, 0.03), (0.026, 0.040, 0.022), (0.035, 0.040, 0.022), 0]
        self.ref = 3
        self.crown = [(-2.47, 0.020), (-0.7, 0.034), (2.55, 0.012)]
        self.ramp = (0.4, 0.35)
        self.bumps = [lambda x, z: 0.044 * smooth(-0.022, 0.026, self.bulge(z) - x) * smooth(-2.12, -1.86, z) * (1 - smooth(-0.6, 0.1, z))]
        self.feature_lines = [[(self.bulge(z) + d, z) for z in (-2.05, -0.72)] for d in (-0.030, -0.006, 0.022)]
        ghw = lambda z: hw(z) - 0.150 - 0.17 * smooth(0.6, 1.9, z)
        ry = Line([(-0.2, 1.205), (0.25, 1.258), (0.90, 1.222)], 0.35)
        rw = Line([(-0.2, 0.590), (0.3, 0.615), (1.0, 0.560)], 0.3)
        base = Rail(-0.78, 1.84, ghw, 0, 0.19, 0.12, (0.17, 0.21), (0.18, 0.24))
        mid = Rail(-0.48, 1.38, lambda z: (ghw(z) + rw(z)) / 2 + 0.014, Line([(-0.5, 1.045), (0.4, 1.070), (1.5, 1.100)], 0.3), 0.145, 0.09, (0.155, 0.19), (0.165, 0.20))
        top = Rail(-0.17, 0.90, rw, ry, 0.10, 0.06, (0.14, 0.16), (0.14, 0.17))
        inn = top.variant(0.08, 0.08, 0.085, ry.shift(0.018))
        self.gh_rails = [base, mid, top, inn]
        self.gh_radii = [0, 0.4, 0.055, 0]
        self.roof_crown = 0.016
        self.HOOD = dict(front=0.055, side=0.045, rear=0.055)

    def bulge(self, z): return 0.285 + 0.085 * (z + 2.1)

    seat_z, seat_x, seat_y, seat_back = 0.34, 0.39, 0.26, 0.50
    DASH = dict(z=-0.36, y=0.90)
    dash_w, cabin_end, REAR_BENCH = 1.44, 1.75, 1.08

    def side_cuts(self):
        return [
            self.door_cuts(-0.62, 0.68, 0.325, 0.06, 0.03, 0.03),
            # the waist ends in an intake, the front wheel breathes out behind it
            Cut(self.side([(0.780, 0.480, 0.02), (0.890, 0.480, 0.03), (0.985, 0.715, 0.015), (0.860, 0.715, 0.03)]), cls='grille', depth=0.060, wallcls='paint', roll=0.010),
            Cut(self.side([(-1.000, 0.520, 0.012), (-0.955, 0.520, 0.012), (-0.905, 0.690, 0.012), (-0.965, 0.690, 0.012)]), cls='gap', depth=0.030, wallcls='trim', roll=0.004),
            Cut(self.ty([(self.tz(-1.10), 0.272), (self.tz(1.10), 0.276), (self.tz(1.10), 0.0), (self.tz(-1.10), 0.0)]), cls='trim'),
            self.handle_cut(0.50, 0.800),
        ]

    def front_cuts(self):
        c = [self.bumper_cut(True, [(-0.5, 0.562), (1.0, 0.560), (1.6, 0.575), (self.tz(-1.2), 0.620), (self.tz(-1.2), 0.0), (-0.5, 0.0)])]
        # the slot under the brow
        c.append(Cut(self.front([(-0.3, 0.600), (0.60, 0.596, 0.05), (0.855, 0.618, 0.035), (0.872, 0.772, 0.030), (0.60, 0.752, 0.10), (-0.3, 0.722)]), cls='grille', depth=0.085, wallcls='gap', roll=0.006))
        # jaw
        c.append(Cut(self.front([(-0.3, 0.262), (0.46, 0.262, 0.03), (0.565, 0.470, 0.045), (-0.3, 0.484)]), cls='grille', depth=0.075, wallcls='trim', roll=0.008))
        c.append(Cut(self.front([(0.655, 0.300, 0.03), (0.835, 0.312, 0.03), (0.860, 0.500, 0.04), (0.735, 0.488, 0.04)]), cls='grille', depth=0.060, wallcls='trim', roll=0.008))
        c.append(Cut(self.front([(-0.3, 0.10), (0.95, 0.10), (0.95, 0.232), (-0.3, 0.232)]), cls='trim'))
        return c

    def rear_cuts(self):
        c = [self.bumper_cut(False, [(self.tz(1.2), 0.640), (3.6, 0.655), (5.5, 0.655), (5.5, 0.0), (self.tz(1.2), 0.0)])]
        c.append(Cut(self.rear([(-0.3, 0.700), (0.74, 0.700, 0.04), (0.835, 0.735, 0.03), (0.835, 0.895, 0.045), (-0.3, 0.905)]), cls='housing', depth=0.030, wallcls='gap', roll=0.005))
        c.append(Cut(self.rear([(-0.3, 0.12), (0.76, 0.12), (0.70, 0.415, 0.05), (-0.3, 0.430)]), cls='trim'))
        c.append(Cut(self.rear([(0.785, 0.420, 0.015), (0.845, 0.430, 0.015), (0.845, 0.560, 0.02), (0.785, 0.560, 0.015)]), cls='gap', depth=0.03, wallcls='trim'))
        c.append(Cut(self.rear([(-0.3, 0.672, 0), (0.60, 0.672, 0.02), (0.62, 1.3), (-0.3, 1.3)]), panel='shell', gap=0.0034))
        return c

    def windows(self):
        ka, kb = 0.20, 1.70
        self.door_gh = self.gk([(-0.585, -0.2), (('t', 1.70), 1.78, 0.04), (0.655, 1.78, 0.02), (0.725, -0.2)])
        return [
            ('glass', self.gk([(('t', -1), 0.10), (('t', 1.42), 0.10, 0.05), (('t', 1.43), 1.70, 0.05), (('t', -1), 1.70)]), 0.016),
            ('glassdoorR', self.gk([(('t', 1.88), ka, 0.02), (('t', 1.82), kb, 0.05), (0.615, kb, 0.02), (0.665, ka, 0.02)]), 0.013),
            ('glass', self.gz([(0.800, 0.985, 0.02), (0.765, 1.155, 0.03), (1.00, 1.075, 0.04), (1.205, 0.995, 0.02)]), 0.013),
            ('glass', self.gk([(('t', 3.76), 0.16, 0.06), (('t', 3.72), 1.66, 0.06), (('t', 6), 1.66), (('t', 6), 0.16)]), 0.018),
        ]

    def hoof(self, x, y, r, front, cls, tube_r, sink):
        """Horseshoe of light in the dark slot."""
        on = self.on_front if front else self.on_rear
        c = on(x, y)[0]
        q = horseshoe(r, r * 0.85)
        P = np.array([[x + a, y + b, on(x + a, y + b)[0][2] + sink] for a, b in q])
        self.m.add('shell', cls, *tube(P, tube_r, 6 if not Detail.lod else 4), prio=1)
        return c + [0, 0, sink]

    def front_details(self):
        for x, r in ((0.745, 0.058), (0.590, 0.050)):
            y = 0.680 if x > 0.7 else 0.668
            c = self.hoof(x, y, r, True, 'drl', 0.0095, 0.030)
            self.lens(c + [0, -0.004, 0.012], (0.06, 0.02, -1), r * 0.62)
            if x > 0.7: self.anchors['headlights'] += [[c[0], c[1], c[2] - 0.05], [-c[0], c[1], c[2] - 0.05]]
        self.slats((0.622, 0.650, 0.678, 0.706), 0, 0.50, cls='trim', depth=0.020, h=0.0035, out=0.030)
        for y in (0.300, 0.340, 0.380, 0.420, 0.460): self.slats((y,), 0, 0.484 + (y - 0.30) * 0.50, 'bumperF', depth=0.020, h=0.0045, out=0.034)
        self.front_word('IRONSIDE', 0.052, 0.522, wide=1.35, space=1.45, part='bumperF', cls='chrome')
        self.arch_lip(out=0.005, w=0.012)
        self.wipers(((-0.56, -0.02), (0.02, 0.56)), (0.14, 0.22))

    def rear_details(self):
        for x, r in ((0.740, 0.062), (0.585, 0.062)):
            P = self.hoof(x, 0.795, r, False, 'tail', 0.0135, -0.006)
            if not Detail.lod: self.box('shell', 'taildark', (r * 1.0, 0.088, 0.010), P + [0, -0.004, -0.014], 0.006, seg=0)
            if x > 0.7: self.anchors['taillights'] += [[P[0], P[1], P[2]], [-P[0], P[1], P[2]]]
        P = self.on_rear(0.420, 0.795)[0]
        self.box('shell', 'reverse', (0.110, 0.022, 0.014), P + [0, -0.045, -0.022], 0.006, seg=0)
        self.front_word('THUNDERHOOF', 0.058, 0.796, False, wide=1.1, space=1.25, cls='chrome')
        if not Detail.lod:
            for x in (0.0, 0.24): self.box('bumperR', 'trim', (0.014, 0.12, 0.20), (x, 0.335, 2.425), 0.004, seg=0, mirror=x > 0)

    def side_details(self):
        self.pull_handle(0.50, 0.800)
        P, O = self.bottom_path(self.tz(-1.0), self.tz(0.98), 10 if not Detail.lod else 3)
        self.blade('shell', P, O, [(-0.02, -0.010), (0.052, -0.010), (0.056, 0.004), (0.030, 0.026), (-0.02, 0.050)], 'trim', sharp=(1, 2), prio=1)

    MIRROR = dict(z=-0.36, y=1.010, size=(0.175, 0.110, 0.100), out=0.085)
    EXH = [dict(x=0.500, y=0.300, r=0.050, both=True, cls='exhaust'), dict(x=0.625, y=0.305, r=0.050, both=True, cls='exhaust')]
    PLATE_AT = dict(y=0.540, panel='bumperR')
    KIT = dict(lip=0.05, skirt=0.03, diff=(0.46, 0.30), lipcls='trim', over=0.050, reach=0.12, canard=True)

    def spoilers(self):
        self.tail_spoilers(((1, 0.05, 0.030), (2, 0.12, 0.085)))
        foot = lambda x, z: np.array([x, self.deck_y(x, min(z, 2.42)), min(z, 2.42)])
        self.wing('spoiler3', 2.36, 1.17, 0.78, 0.26, 0.08, [(0.62, -0.05, 0.24, 0.18)], (0.14, 0.0), 'paint', foot=foot, post_cls='paint', drop=0.02)
        self.wing('spoiler4', 2.38, 1.37, 0.88, 0.33, 0.14, [(0.46, -0.10, 0.22, 0.12)], (0.24, 0.03), 'carbon', foot=foot, post_cls='trim', second=True)

    hood_bumps = {1: [], 2: []}

    def hood_cuts(self, k):
        if k == 2: return [Cut(rpoly([(-0.2, -1.62), (0.195, -1.62, 0.02), (0.195, -1.31, 0.02), (-0.2, -1.31)]), cls='gap', depth=0.03, only='hood2', wallcls='chrome', roll=0.008)]
        return self.vents('hood1', -1.10, 3)

    def vents(self, only, z, n):
        return [Cut(rpoly([(0.09, z + i * 0.085, 0.012), (0.270, z + 0.03 + i * 0.085, 0.012), (0.270, z + 0.072 + i * 0.085, 0.012), (0.09, z + 0.042 + i * 0.085, 0.012)], 2), cls='gap', depth=0.022, only=only, wallcls='trim', roll=0.004) for i in range(0 if Detail.lod else n)]

    def top_cuts(self): return self.vents('hood0', -1.42, 3) + [ledge(self)]

    def body_top(self):
        super().body_top()
        if Detail.lod > 1: return
        self.scoop('hood1', self.deck_y, -1.76, -1.16, 0.44, 0.075)
        self.blower('hood2', self.deck_y(0, -1.47) - 0.01, -1.47, 0.95)


MANTIS = [(-1.0, 0.70), (-0.55, 0.85), (-0.25, 0.42), (0.25, 0.42), (0.55, 0.85), (1.0, 0.70), (0.36, -0.30), (0, -1.0), (-0.36, -0.30)]


class Scythe(Lean, Extras, Car):
    """Insect hypercar: honeycomb eyes on high wings, mandibles, a thorax waist, crescent blades along the flanks, wing covers over
    the engine and a dorsal fin."""
    name = 'mantis-scythe'
    ENGINE = False
    L, W, H, WB, R = 4.55, 2.08, 1.05, 2.70, 0.35
    REAR_WHEEL = 1.05
    TYRE = 0.275
    ARCH = 0.036
    FLARE = (0.014, 0.10)
    STOCK_RIM = 3
    LOW = True
    ROUNDEL = (-0.36, 0.43, 0.140)
    ROOF_Z = -0.10
    HOOD_END = -1.25
    ROOF_CLS = 'paint2'
    PILLAR = 'paint2'
    HANDLE = 'trim'

    def spec(self):
        hw = Line([(-2.26, 0.85), (-1.36, 0.990, 0.4), (-0.40, 0.850, 0.45), (0.35, 0.890, 0.4), (1.36, 1.018, 0.45), (2.29, 0.920)], 0.45)
        yb = Line([(-2.26, 0.130), (-1.6, 0.115), (1.5, 0.120), (2.29, 0.250)], 0.3)
        yt = Line([(-2.26, 0.395), (-1.95, 0.610, 0.25), (-1.38, 0.815, 0.28), (-0.50, 0.645, 0.40), (0.45, 0.715, 0.4), (1.36, 0.880, 0.40), (2.29, 0.815)], 0.35)
        self.yt = yt
        waist = lambda z: 0.075 * smooth(-1.05, -0.50, z) * (1 - smooth(0.45, 1.0, z))
        A = Rail(-2.26, 2.29, hw, Line([(-2.26, 0.315), (-1.3, 0.455, 0.5), (-0.2, 0.470, 0.5), (0.9, 0.590, 0.5), (2.29, 0.655)]), 0.42, 0.14, (0.28, 0.46), (0.22, 0.26), 1.7, 2.4)
        self.rails = [
            A.variant(0.080, 0.300, 0.125, yb),
            A.variant(-0.012, 0.120, 0.050, yb.shift(0.040)),
            A.variant(0.012, 0.050, lambda z: 0.020 + waist(z), Line([(-2.26, 0.235), (-1.2, 0.285), (0.6, 0.300), (2.29, 0.440)])),
            A.variant(0.020, 0.0, 0.0),
            A.variant(0.115, 0.012, 0.034, lambda z: yt(z) - 0.085 + 0.035 * smooth(-1.6, -2.2, z)),
            A.variant(0.200, 0.045, 0.115, yt),
            A.variant(0.360, 0.120, 0.240, lambda z: yt(z) + 0.004 - 0.04 * smooth(-2.1, -1.5, z) * (1 - smooth(-0.9, 0.0, z)) - 0.02 * smooth(0.7, 1.4, z)),
        ]
        self.radii = [0, 0.024, 0.040, (0.030, 0.014, 0.030), 0.045, (0.080, 0.060, 0.045), 0]
        self.ref = 3
        self.crown = Line([(-2.26, 0.015), (-1.75, -0.070, 0.3), (-1.32, -0.105, 0.2), (-0.9, 0.00, 0.3), (0.4, 0.02), (1.3, -0.055, 0.4), (2.29, -0.01)], 0.3)
        self.ramp = (0.45, 0.3)
        self.bumps = [
            lambda x, z: 0.034 * np.clip(1 - np.sqrt(x * x + 0.0006) / 0.15, 0, 1) * smooth(-1.89, -1.66, z) * (1 - smooth(-1.4, -0.9, z)),
            lambda x, z: 0.115 * smooth(0.8, 1.2, z) * (1 - smooth(1.50, 2.12, z)) * np.exp(-(x / 0.17) ** 2),
        ]
        self.feature_lines = [[(d, -1.86), (d, -1.35)] for d in (0.0, 0.03, 0.15)]
        ghw = Line([(-1.5, 0.615), (-0.5, 0.645, 0.5), (0.4, 0.560, 0.5), (1.5, 0.200)], 0.5)
        ry = Line([(-0.55, 0.950), (-0.12, 1.012), (0.45, 0.968)], 0.35)
        rw = Line([(-0.6, 0.415), (-0.1, 0.430), (0.5, 0.330)], 0.3)
        base = Rail(-1.50, 1.42, ghw, 0, 0.42, 0.10, (0.19, 0.32), (0.10, 0.20), 1.9, 2.0)
        mid = Rail(-1.02, 1.02, Line([(-1.0, 0.535), (-0.3, 0.556), (0.4, 0.475), (1.1, 0.285)], 0.4), Line([(-0.9, 0.815), (0.2, 0.850), (1.1, 0.915)]), 0.29, 0.08, (0.165, 0.25), (0.11, 0.17), 1.9, 2.0)
        top = Rail(-0.55, 0.50, rw, ry, 0.16, 0.06, (0.14, 0.18), (0.11, 0.14), 1.9, 2.0)
        inn = top.variant(0.07, 0.07, 0.07, ry.shift(0.018))
        self.gh_rails = [base, mid, top, inn]
        self.gh_radii = [0, 0.4, 0.07, 0]
        self.roof_crown = 0.014
        self.HOOD = dict(front=0.03, side=0.05, rear=0.045)

    seat_z, seat_x, seat_y, seat_back = 0.02, 0.29, 0.15, 0.44
    DASH = dict(z=-0.80, y=0.64)
    dash_w, cabin_end = 1.08, 0.50

    def side_cuts(self):
        return [
            self.door_cuts(-0.90, 0.26, 0.225, 0.07, 0.08, 0.14),
            Cut(self.ty([(self.tz(-1.1), 0.185), (self.tz(1.1), 0.195), (self.tz(1.1), 0.0), (self.tz(-1.1), 0.0)]), cls='carbon'),
            Cut(self.side([(0.330, 0.270, 0.03), (0.800, 0.262, 0.05), (0.830, 0.420, 0.06), (0.690, 0.690, 0.06), (0.560, 0.690, 0.02), (0.470, 0.450, 0.10)]), cls='grille', depth=0.11, wallcls='carbon', roll=0.012),
            Cut(self.side([(-0.945, 0.440, 0.015), (-0.880, 0.370, 0.015), (-0.800, 0.540, 0.02), (-0.850, 0.600, 0.015)]), cls='gap', depth=0.04, wallcls='carbon'),
        ]

    EYE = [(0.505, 0.460, 0.02), (0.660, 0.462, 0.04), (0.835, 0.540, 0.04), (0.850, 0.655, 0.05), (0.765, 0.668, 0.05), (0.610, 0.575, 0.05)]

    def front_cuts(self):
        c = [self.bumper_cut(True, [(-0.5, 0.372), (0.8, 0.380), (1.4, 0.440), (self.tz(-1.12), 0.480), (self.tz(-1.12), 0.0), (-0.5, 0.0)])]
        c.append(Cut(self.front([(-0.3, 0.185), (0.25, 0.185, 0.02), (0.33, 0.300, 0.05), (-0.3, 0.275)]), cls='grille', depth=0.075, wallcls='carbon', roll=0.008))
        c.append(Cut(self.front([(0.465, 0.185, 0.03), (0.855, 0.195, 0.03), (0.840, 0.370, 0.05), (0.560, 0.350, 0.05)]), cls='grille', depth=0.085, wallcls='carbon', roll=0.008))
        c.append(Cut(self.front(self.EYE), cls='housing', depth=0.030, wallcls='gap', roll=0.004))
        return c

    def rear_cuts(self):
        c = [self.bumper_cut(False, [(self.tz(1.15), 0.430), (3.5, 0.440), (5.5, 0.440), (5.5, 0.0), (self.tz(1.15), 0.0)])]
        c.append(Cut(self.rear([(-0.3, 0.470), (0.62, 0.450, 0.06), (0.850, 0.560, 0.06), (0.845, 0.735, 0.06), (0.50, 0.700, 0.10), (-0.3, 0.715)]), cls='grille', depth=0.060, wallcls='trim', roll=0.008))
        c.append(Cut(self.rear([(-0.3, 0.05), (0.78, 0.05), (0.70, 0.345, 0.06), (-0.3, 0.365)]), cls='carbon'))
        return c

    def top_cuts(self):
        c = [ledge(self)]
        # gills in the wing covers, breathers on the front wings
        for i in range(5):
            z = 1.30 + i * 0.125
            a = 0.13 + i * 0.012
            c.append(Cut(rpoly([(a, z - 0.03, 0.015), (0.44 - i * 0.012, z + 0.075, 0.02), (0.44 - i * 0.012, z + 0.125, 0.02), (a, z + 0.030, 0.015)]), cls='gap', depth=0.035, wallcls='trim', roll=0.005))
        for i in range(3):
            z = -1.52 + i * 0.105
            c.append(Cut(rpoly([(0.530, z - 0.02, 0.012), (0.690, z + 0.01, 0.015), (0.690, z + 0.055, 0.015), (0.530, z + 0.025, 0.012)]), cls='gap', depth=0.035, wallcls='trim', roll=0.004))
        return c

    def windows(self):
        ka, kb = 0.17, 1.66
        self.door_gh = self.gk([(-0.88, -0.2), (('t', 1.66), 1.78, 0.04), (0.20, 1.78, 0.03), (0.41, -0.2)])
        return [
            ('glass', self.gk([(('t', -1), 0.06), (('t', 1.44), 0.06, 0.06), (('t', 1.44), 1.68, 0.05), (('t', -1), 1.68)]), 0.0),
            ('glassdoorR', self.gk([(('t', 1.80), ka, 0.03), (('t', 1.75), kb, 0.06), (0.130, kb, 0.05), (0.330, ka, 0.05)]), 0.0),
            ('glass', self.gk([(0.460, ka, 0.03), (0.215, 1.45, 0.05), (0.52, 0.95, 0.06), (0.78, ka, 0.05)]), 0.0),
        ]

    def blade_on_side(self, cls, pts, width, out, thick=0.018, n=15, seam=None):
        """Crescent that hangs just outside the flank: pts (z, y), its broad side to the viewer. The part in front of the
        depth `seam` belongs to the door."""
        n = n if not Detail.lod else 6
        q = curve(np.array(pts, float), n)
        PN = [self.on_side(z, y) for z, y in q]
        f = np.linspace(0, 1, n)
        P = np.array([p for p, _ in PN]) + np.array([1.0, 0, 0]) * (out * np.sin(f * math.pi) ** 0.5)[:, None]
        T = np.gradient(P, axis=0)
        A, w = np.cross(T, [1.0, 0.25, 0]), width * np.sin(f * math.pi * 0.94 + 0.06) ** 0.8
        if seam is None: return self.m.add('shell', cls, *sickle(P, A, w, thick), prio=0)
        for part, a, b in (('doorR', 0.0, np.interp(seam - self.GAP, P[:, 2], f)), ('shell', np.interp(seam + self.GAP, P[:, 2], f), 1.0)):
            g = np.concatenate([[a], f[(f > a + 0.02) & (f < b - 0.02)], [b]])
            at = lambda V: np.stack([np.interp(g, f, V[:, k]) for k in range(3)], 1)
            Q, B, v = at(P), at(A), np.interp(g, f, w)
            self.m.add(part, cls, *sickle(Q, B, v, thick), prio=0)
            # closed where it was cut
            i, j = (-1, -2) if part == 'doorR' else (0, 1)
            d = Q[i] - Q[j]; d /= np.linalg.norm(d)
            e = B[i] - d * (B[i] @ d); e /= np.linalg.norm(e)
            h = np.cross(d, e)
            c = Q[i] + np.array([e * (q * v[i]) + h * (t * thick) for q, t in ((-0.5, 0), (-0.22, 0.5), (0.22, 0.5), (0.5, 0), (0.22, -0.5), (-0.22, -0.5))])
            self.m.add(part, cls, *fix_winding(c, np.tile(d, (6, 1)), [(0, 1, 2), (0, 2, 3), (0, 3, 4), (0, 4, 5)]), prio=0)

    def side_details(self):
        self.blade_on_side('paint', [(-0.10, 0.235), (0.34, 0.262), (0.60, 0.370), (0.735, 0.560), (0.755, 0.790)], 0.130, 0.055, thick=0.030, seam=0.262)
        self.blade_on_side('carbon', [(-0.98, 0.165), (-0.50, 0.160), (0.30, 0.170), (0.92, 0.215)], 0.050, 0.055, thick=0.014)

    def front_details(self):
        # compound eyes
        c0 = np.array([0.690, 0.565])
        cell = 0.0355
        cells = [(q, w) for q in range(-3, 4) for w in range(-2, 3)]
        n = 0
        for q, w in cells:
            x, y = c0[0] + cell * (q + w * 0.5) * 1.0, c0[1] + cell * (w * 0.87 + 0.42 * (q + w * 0.5))
            if not inside(offset_flat_poly(np.array([p[:2] for p in self.EYE]), -0.024), np.array([[x, y]]))[0]: continue
            P, N = self.on_front(x, y)
            a = N * 0.5 + np.array([0.05, 0.05, -0.6])
            c = P - N * 0.020
            n += 1
            if Detail.lod and n % 2: continue
            self.hexagon('shell', 'head', c, a, cell * 0.50 if not Detail.lod else cell * 0.75)
        k = self.on_front(0.72, 0.58)[0]
        self.anchors['headlights'] += [[k[0], k[1], k[2] - 0.06], [-k[0], k[1], k[2] - 0.06]]
        self.light_line([(0.520, 0.452), (0.660, 0.448), (0.770, 0.488), (0.842, 0.545), (0.862, 0.640)], 0.0065, sink=0.002)
        # mandibles
        for x0, x1, h, w in ((0.405, 0.330, 0.400, 0.085),):
            m = 13 if not Detail.lod else 6
            q = curve([(x0 + 0.07, h), (x0 + 0.015, h - 0.07), (x0 - 0.01, h - 0.145), (x1 - 0.02, 0.165), (x1 - 0.13, 0.135)], m)
            P = np.array([self.on_front(x, max(y, 0.165))[0] * [1, 0, 1] + [0, y, 0] for x, y in q])
            f = np.linspace(0, 1, m)
            P[:, 2] -= 0.012 + 0.040 * np.sin(f * math.pi * 0.9)
            self.m.add('bumperF', 'paint', *sickle(P, np.tile([1.0, 0, -0.30], (m, 1)), w * np.sin(np.minimum(f * 1.0 + 0.10, 1) * math.pi * 0.96) ** 0.7, 0.022), prio=0)
        self.emblem(MANTIS, 0, 0.324, 0.036, 'bumperF', out=0.010)
        self.wiper((0.35, 0.04), (-0.95, 0.42))

    def hexagon(self, part, cls, c, axis, r):
        a = np.array(axis, float); a /= np.linalg.norm(a)
        self.m.add(part, cls, *self.hexmesh(c, a, r), prio=1)

    def hexmesh(self, c, a, r):
        u = np.cross([0, 1.0, 0], a); u /= np.linalg.norm(u)
        v = np.cross(a, u)
        t = np.arange(6) * math.pi / 3 + math.pi / 6
        ring = lambda k, h: c + (np.cos(t)[:, None] * u + np.sin(t)[:, None] * v) * r * k + a * h
        P = np.concatenate([ring(1, 0), ring(0.72, r * 0.35), [c + a * r * 0.42]])
        n = np.concatenate([(ring(1, 0) - c) / r + a * 0.6, (ring(0.72, 0) - c) / r * 0.35 + a, [a]])
        T = [(i, (i + 1) % 6, 6 + i) for i in range(6)] + [((i + 1) % 6, 6 + (i + 1) % 6, 6 + i) for i in range(6)] + [(6 + i, 6 + (i + 1) % 6, 12) for i in range(6)]
        return fix_winding(P, n / np.linalg.norm(n, axis=1, keepdims=True), T)

    def rear_details(self):
        n = 13 if not Detail.lod else 7
        on = lambda q, d: np.array([self.on_rear(max(x, 5e-4), y)[0] for x, y in q]) + [0, 0, d]
        f = np.linspace(0, 1, n)
        for pts, w in (([(0.36, 0.672), (0.60, 0.672), (0.78, 0.630), (0.825, 0.540), (0.770, 0.470)], 0.034), ([(0.47, 0.600), (0.62, 0.596), (0.715, 0.560), (0.730, 0.505)], 0.024)):
            q = curve(pts, n)
            P = on(q, -0.006)
            T = np.gradient(P, axis=0)
            self.m.add('shell', 'tail', *sickle(P, np.cross(T, [0, 0, 1.0]), w * np.sin(f * math.pi * 0.95 + 0.05) ** 0.6, 0.020), prio=1)
        P = self.on_rear(0.70, 0.655)[0]
        self.anchors['taillights'] += [[P[0], P[1], P[2]], [-P[0], P[1], P[2]]]
        self.slats((0.505, 0.545, 0.585, 0.625, 0.665), 0.135, 0.44, cls='trim', depth=0.02, h=0.004, out=0.030, front=False)
        self.box('shell', 'reverse', (0.10, 0.016, 0.012), self.on_rear(0.50, 0.480)[0] + [0, 0, -0.030], 0.004, seg=0)
        # diffuser tunnels
        if not Detail.lod:
            for x in (0.0, 0.22, 0.44, 0.64):
                z = self.rails[0].zr
                self.m.add('bumperR', 'trim', *extrude(np.array([(z - 0.12, 0.170), (z + 0.16, 0.226), (z + 0.27, 0.305), (z + 0.23, 0.350), (z - 0.12, 0.26)]), 0.014, 0.003, lambda p, x=x: np.stack([x + p[:, 2], p[:, 1], p[:, 0] - 0.35 * x * x], 1)), mirror=x > 0, prio=1)
        # dorsal fin and the upright edges of the wing covers
        fin = curve([(0.02, 1.008), (0.40, 1.040), (1.00, 1.040), (1.60, 0.990), (2.12, 0.915)], 11)
        low = [(z, self.fin_foot(z)) for z in np.linspace(1.88, 0.02, 12)]
        self.m.add('shell', 'paint2', *extrude(np.concatenate([fin, low]), 0.014, 0.004, lambda p: np.stack([p[:, 2], p[:, 1], p[:, 0]], 1)), False, 0)

    def fin_foot(self, z):
        g = self.gh
        y = self.deck_y(0, z)
        if z < self.roof.z1: y = max(y, self.roof_y(0, z))
        elif z < 1.42:
            s = np.linspace(0, g.height, 200)
            P = g.P(np.stack([np.full(200, g.length), s], 1))
            y = max(y, float(np.interp(-z, -P[:, 2][::-1] if P[0, 2] < P[-1, 2] else -P[:, 2], P[:, 1][::-1] if P[0, 2] < P[-1, 2] else P[:, 1])))
        return y - 0.012

    TUB, BAY, WELL = 0.70, 0.12, 0.62
    MIRROR = dict(z=-0.80, y=0.785, size=(0.150, 0.062, 0.110), out=0.215, cls='carbon')
    EXH = []

    def exhausts(self):
        """Three hexagonal pipes, stacked like a comb."""
        z = self.on_rear(0.05, 0.585)[0][2]
        for x, y in ((0.0, 0.620), (0.066, 0.545)):
            for s in ((1, -1) if x else (1,)):
                c = np.array([x * s, y, z + 0.015])
                P, N, T = lathe([(-0.12, 0.046), (0.0, 0.046), (0.004, 0.042), (0.0, 0.037), (-0.01, 0.036)], 6, 'z', c, True)
                self.m.add('shell', 'exhaust', P, N, T, False, 1)
                P, N, T = lathe([(-0.01, 0.036), (-0.09, 0.034), (-0.091, 1e-4)], 6, 'z', c, True)
                self.m.add('shell', 'gap', P, N, T, False, 1)
                self.anchors['exhausts'].append([float(v) for v in c])

    PLATE_AT = dict(y=0.400, panel='bumperR')
    KIT = dict(lip=0.05, skirt=0.03, diff=(0.50, 0.36), lipcls='carbon', over=0.045, reach=0.10, canard=False)

    def spoilers(self):
        self.tail_spoilers(((1, 0.06, 0.030), (2, 0.13, 0.085)))
        foot = lambda x, z: np.array([x, self.deck_y(x, min(z, 2.12)), min(z, 2.12)])
        self.wing('spoiler3', 2.14, 1.02, 0.86, 0.28, 0.08, [(0.52, -0.08, 0.22, 0.15)], (0.13, 0.0), 'paint', foot=foot, post_cls='carbon', drop=0.03)
        self.wing('spoiler4', 2.16, 1.21, 0.95, 0.33, 0.13, [(0.44, -0.14, 0.22, 0.12)], (0.26, 0.04), 'carbon', foot=foot, post_cls='carbon', second=True)

    def hood_poly(self): return super().hood_poly(x_max=0.475)
    hood_bumps = {1: [], 2: []}

    def hood_cuts(self, k):
        if k == 1: return [Cut(rpoly([(0.10, -1.82, 0.03), (0.31, -1.70, 0.03), (0.36, -1.52, 0.04), (0.13, -1.62, 0.03)]), cls='grille', depth=0.045, only='hood1', wallcls='carbon', roll=0.01)]
        return [Cut(rpoly([(0.07, z, 0.012), (0.36, z + 0.09, 0.015), (0.36, z + 0.125, 0.015), (0.07, z + 0.035, 0.012)]), cls='gap', depth=0.025, only='hood2', wallcls='trim', roll=0.004) for z in (-1.84, -1.76, -1.68, -1.60)]


def offset_flat_poly(q, d):
    """Closed polygon moved outwards by d in its own plane."""
    q = q if area(q) > 0 else q[::-1]
    n = lambda e: np.stack([e[:, 1], -e[:, 0]], 1) / np.linalg.norm(e, axis=1, keepdims=True)
    m = n(q - np.roll(q, 1, 0)) + n(np.roll(q, -1, 0) - q)
    return q + m / np.maximum((m * m).sum(1, keepdims=True) / 2, 0.3) * d


class Wraith(Lean, Extras, Car):
    """One-off prototype: a painted shell that floats over a carbon hull, one black canopy from the nose to the tail, flying
    buttresses over open channels, a horizon of light in front and a halo behind."""
    name = 'aurion-wraith'
    ENGINE = False
    L, W, H, WB, R = 4.85, 2.10, 1.02, 2.80, 0.36
    REAR_WHEEL = 1.05
    TYRE = 0.28
    ARCH = 0.034
    FLARE = (0.010, 0.10)
    STOCK_RIM = 3
    LOW = True
    ROUNDEL = (-0.34, 0.560, 0.105)
    ROOF_Z = -0.05
    HOOD_END = -1.25
    ROOF_CLS = 'paint2'
    PILLAR = 'paint2'
    COLORS = {'badge': '#dcb878', 'caliper': '#c9a15a', 'accent': '#c9a15a', 'exhaust': '#a98a5c', 'paint2': '#0e1015'}
    TUB, BAY, WELL = 0.74, 0.11, 0.66

    def spec(self):
        hw = Line([(-2.40, 0.900), (-1.42, 1.015, 0.45), (-0.40, 0.905, 0.5), (0.40, 0.925, 0.45), (1.42, 1.036, 0.5), (2.44, 0.940)], 0.45)
        yb = Line([(-2.40, 0.120), (-1.6, 0.108), (1.6, 0.112), (2.44, 0.235)], 0.3)
        yt = Line([(-2.40, 0.405), (-2.02, 0.605, 0.28), (-1.42, 0.812, 0.32), (-0.50, 0.670, 0.45), (0.45, 0.705, 0.45), (1.36, 0.872, 0.45), (2.05, 0.835, 0.3), (2.44, 0.775)], 0.35)
        self.yt = yt
        edge = Line([(-2.40, 0.355), (-1.40, 0.480, 0.5), (0.0, 0.475, 0.6), (1.40, 0.585, 0.5), (2.44, 0.650)], 0.4)
        self.edge = edge
        under = lambda z: 0.105 * smooth(-1.05, -0.65, z) * (1 - smooth(0.55, 1.0, z))
        A = Rail(-2.40, 2.44, hw, edge, 0.36, 0.12, (0.28, 0.46), (0.22, 0.26), 2.0, 2.4)
        self.rails = [
            A.variant(0.060, 0.300, lambda z: 0.115 + 0.4 * under(z), yb),
            A.variant(-0.020, 0.130, lambda z: 0.045 + 0.7 * under(z), yb.shift(0.036)),
            A.variant(0.030, 0.040, lambda z: 0.022 + under(z), lambda z: edge(z) - 0.115),
            A,
            A.variant(0.120, 0.004, 0.030, lambda z: yt(z) - 0.080 + 0.035 * smooth(-1.6, -2.3, z)),
            A.variant(0.215, 0.034, 0.110, yt),
            A.variant(0.380, 0.110, 0.225, lambda z: yt(z) + 0.004 - 0.03 * smooth(-2.2, -1.6, z) * (1 - smooth(-0.9, 0.0, z)) - 0.02 * smooth(0.7, 1.4, z)),
        ]
        self.radii = [0, 0.022, 0.050, (0.010, 0.010, 0.014), (0.050, 0.060, 0.040), (0.090, 0.075, 0.040), 0]
        self.ref = 3
        self.crown = Line([(-2.40, 0.015), (-1.85, -0.050, 0.3), (-1.40, -0.085, 0.25), (-0.90, 0.00, 0.3), (0.35, 0.00, 0.3), (1.10, -0.120, 0.3), (1.75, -0.100, 0.3), (2.44, 0.0)], 0.3)
        self.ramp = (0.45, 0.35)
        ghw = Line([(-1.6, 0.630), (-0.45, 0.665, 0.5), (0.45, 0.560, 0.5), (1.30, 0.330, 0.5), (2.20, 0.120)], 0.5)
        ry = Line([(-0.55, 0.925), (-0.05, 0.985), (0.80, 0.930)], 0.45)
        rw = Line([(-0.6, 0.420), (-0.05, 0.436), (0.8, 0.270)], 0.35)
        base = Rail(-1.60, 2.02, ghw, 0, 0.42, 0.10, (0.20, 0.32), (0.07, 0.22), 2.0, 2.0)
        mid = Rail(-1.06, 1.46, Line([(-1.0, 0.548), (-0.2, 0.570), (0.5, 0.468), (1.45, 0.215)], 0.45), Line([(-1.0, 0.800), (0.2, 0.838), (0.9, 0.850), (1.5, 0.842)], 0.4), 0.29, 0.09, (0.17, 0.25), (0.08, 0.20), 2.0, 2.0)
        top = Rail(-0.52, 0.80, rw, ry, 0.16, 0.06, (0.14, 0.18), (0.09, 0.16), 2.0, 2.0)
        inn = top.variant(0.07, 0.07, 0.07, ry.shift(0.016))
        self.gh_rails = [base, mid, top, inn]
        self.gh_radii = [0, 0.45, 0.08, 0]
        self.roof_crown = 0.014
        self.HOOD = dict(front=0.03, side=0.05, rear=0.045)

    seat_z, seat_x, seat_y, seat_back = 0.04, 0.30, 0.13, 0.43
    DASH = dict(z=-0.80, y=0.64)
    dash_w, cabin_end = 1.12, 0.52

    def side_cuts(self):
        t0, t1 = self.tz(-1.12), self.tz(1.12)
        z = np.linspace(-1.12, 1.12, 13)
        hull = [(self.tz(q), float(self.edge(q)) - 0.014) for q in z]
        return [
            Cut(self.ty(hull + [(t1, 0.0), (t0, 0.0)]), cls='carbon'),
            self.door_cuts(-0.92, 0.36, 0.205, 0.07, 0.08, 0.16),
            Cut(self.side([(0.490, 0.235, 0.03), (0.900, 0.225, 0.04), (0.905, 0.420, 0.05), (0.800, 0.500, 0.03), (0.580, 0.480, 0.03)]), cls='grille', depth=0.10, wallcls='carbon', roll=0.010),
        ]

    def front_cuts(self):
        c = [self.bumper_cut(True, [(-0.5, 0.362), (0.9, 0.364), (1.4, 0.402), (self.tz(-1.17), 0.440), (self.tz(-1.17), 0.0), (-0.5, 0.0)])]
        # everything under the lip is open
        c.append(Cut(self.front([(-0.3, 0.166), (0.70, 0.166, 0.03), (0.905, 0.200, 0.04), (0.895, 0.382, 0.035), (0.66, 0.357, 0.10), (-0.3, 0.351)]), cls='grille', depth=0.090, wallcls='carbon', roll=0.006))
        return c

    def rear_cuts(self):
        c = [self.bumper_cut(False, [(self.tz(1.17), 0.440), (3.5, 0.430), (5.5, 0.430), (5.5, 0.0), (self.tz(1.17), 0.0)])]
        c.append(Cut(self.rear([(-0.3, 0.462), (0.66, 0.462, 0.07), (0.880, 0.540, 0.06), (0.860, 0.690, 0.06), (0.60, 0.706, 0.10), (-0.3, 0.712)]), cls='gap', depth=0.110, wallcls='carbon', roll=0.008))
        c.append(Cut(self.rear([(-0.3, 0.05), (0.84, 0.05), (0.78, 0.335, 0.07), (-0.3, 0.350)]), cls='carbon'))
        return c

    def channel(self):
        """The open channel between canopy and rear wings."""
        q = curve([(0.560, 0.55), (0.720, 0.95), (0.735, 1.45), (0.640, 1.95), (0.300, 2.18), (0.0, 2.21)], 26)
        return Cut(np.concatenate([[[-0.2, 0.55]], q, [[-0.2, 2.21]]]), cls='carbon')

    def top_cuts(self):
        c = [self.channel()]
        for i in range(6):          # breathers in its floor
            z = 1.02 + i * 0.135
            a, b = float(np.interp(z, [0.9, 2.0], [0.50, 0.24])), float(np.interp(z, [0.9, 1.5, 2.0], [0.655, 0.665, 0.52]))
            c.append(Cut(rpoly([(a, z, 0.012), (b, z + 0.030, 0.012), (b, z + 0.078, 0.012), (a, z + 0.048, 0.012)]), cls='gap', depth=0.030, wallcls='trim', roll=0.004))
        return c + [ledge(self)]

    def windows(self):
        ka, kb = 0.17, 1.66
        self.door_gh = self.gk([(-0.90, -0.2), (('t', 1.66), 1.78, 0.04), (0.28, 1.78, 0.03), (0.52, -0.2)])
        return [
            ('glass', self.gk([(('t', -1), 0.06), (('t', 1.46), 0.06, 0.06), (('t', 1.46), 1.70, 0.05), (('t', -1), 1.70)]), 0.0),
            ('glassdoorR', self.gk([(('t', 1.76), ka, 0.03), (('t', 1.72), kb, 0.06), (0.215, kb, 0.05), (0.435, ka, 0.05)]), 0.0),
            ('glass', self.gk([(0.560, ka, 0.03), (0.330, 1.50, 0.05), (0.70, 1.05, 0.08), (1.06, ka, 0.05)]), 0.0),
        ]

    def side_details(self):
        # flying buttresses: from the roof over the channel to the rear wings
        n = 17 if not Detail.lod else 7
        q = curve([(0.290, 0.885, -0.12), (0.480, 0.892, 0.46), (0.645, 0.884, 0.95), (0.770, 0.880, 1.40), (0.830, 0.850, 1.86)], n)
        q[-1, 1] = self.deck_y(q[-1, 0], q[-1, 2]) - 0.012
        f = np.linspace(0, 1, n)
        w = 0.030 + 0.130 * np.sin(np.minimum(f * 1.05, 1) * math.pi) ** 0.8
        self.m.add('shell', 'paint', *sickle(q, np.tile([1.0, -0.18, 0.15], (n, 1)), w, 0.026), prio=0)
        # one thin line of metal along the edge of the shell
        for part, z0, z1 in (('shell', -0.98, -0.922), ('doorR', -0.918, 0.356), ('shell', 0.364, 0.98)):
            z = np.linspace(z0, z1, 2 if z1 < -0.9 else 14 if not Detail.lod else 5)
            P = np.array([self.on_side(a, float(self.edge(a)) - 0.022)[0] for a in z]) + [0.003, 0, 0]
            self.m.add(part, 'badge', *tube(P, 0.0035, 5 if not Detail.lod else 3), prio=1)
        self.side_word('WRAITH', 0.052, -0.28, 0.232, wide=1.35, space=1.5, part='doorR')

    def front_details(self):
        # the horizon: one line of light under the lip that kicks up into the wings
        line_ = [(x, 0.336 + 0.026 * (x / 0.86) ** 3) for x in np.linspace(0, 0.86, 10)] + [(0.905, 0.385), (0.925, 0.430), (0.930, 0.490), (0.925, 0.545)]
        self.light_line(line_, 0.0070, sink=0.001)
        for i, (x, yy) in enumerate(((0.800, 0.282), (0.715, 0.270), (0.630, 0.260))):
            P, N = self.on_front(x, yy)
            c = P + [0, 0, 0.040]
            self.lens(c, (0.10, 0.02, -1), 0.030, 'bumperF')
            if i == 0: self.anchors['headlights'] += [[c[0], c[1], c[2] - 0.06], [-c[0], c[1], c[2] - 0.06]]
        if not Detail.lod:
            for x in (0.0, 0.18, 0.36, 0.52):
                z = self.on_front(max(x, 5e-4), 0.24)[0][2]
                self.box('bumperF', 'carbon', (0.010, 0.150, 0.10), (x, 0.245, z + 0.062), 0.003, seg=0, mirror=x > 0)
        # the lower wing of the nose
        n = 14 if not Detail.lod else 6
        P = np.array([self.on_front(max(x, 5e-4), 0.166)[0] for x in np.linspace(0, 0.86, n)]); P[0, 0] = 0
        self.m.add('bumperF', 'carbon', *fix_winding(*sweep(P + [0, 0, 0.01], (np.tile([0, 0, -1.0], (n, 1)), np.tile([0, 1.0, 0], (n, 1))), [(-0.06, -0.012), (0.035, -0.008), (0.045, 0.0), (0.035, 0.005), (-0.06, 0.012)], sharp=(2,))), prio=1)
        self.emblem(MARKS['aurion'], 0, 0.440, 0.036, out=0.006)
        self.wiper((0.30, 0.03), (-0.90, 0.40))

    def rear_details(self):
        # the halo, and a spine of light that runs down the tail
        k = 1 if not Detail.lod else 2
        q = [(x, 0.690 - 0.010 * (x / 0.78) ** 4) for x in np.linspace(0, 0.78, 9)[::k]] + [(0.835, 0.664), (0.856, 0.622), (0.848, 0.570), (0.800, 0.528), (0.720, 0.500)][::k] + [(x, 0.482) for x in np.linspace(0.64, 0, 7)[::k]]
        P = np.array([self.on_rear(max(x, 5e-4), y)[0] for x, y in q]); P[0, 0] = P[-1, 0] = 0
        self.m.add('shell', 'tail', *tube(P + [0, 0, -0.020], 0.0125, 7 if not Detail.lod else 4, caps=False), prio=1)
        self.anchors['taillights'] += [[0.80, 0.66, float(P[8 // k][2])], [-0.80, 0.66, float(P[8 // k][2])]]
        z0, z1 = 1.50, 2.415         # a low fin that carries the light
        y0, y1 = self.crest(z0) - 0.004, self.deck_y(0, z1) + 0.034
        z = np.linspace(z0, z1, 8 if not Detail.lod else 4)
        self.m.add('shell', 'carbon', *extrude(np.concatenate([[(z0, y0), (z1, y1), (z1 - 0.03, self.deck_y(0, z1) - 0.012)], [(v, self.crest(v) - 0.012) for v in z[-2::-1]]]), 0.012, 0.002, lambda p: np.stack([p[:, 2], p[:, 1], p[:, 0]], 1)), False, 1)
        self.m.add('shell', 'tail', *tube([(0, y0 + (y1 - y0) * f, z0 + (z1 - z0) * f) for f in (0.12, 0.4, 0.7, 0.995)], 0.0085, 6 if not Detail.lod else 4), False, 1)
        self.slats((0.535, 0.585, 0.635), 0.17, 0.66, cls='trim', depth=0.03, h=0.0035, out=0.070, front=False)
        self.box('shell', 'reverse', (0.13, 0.012, 0.012), self.on_rear(0.44, 0.505)[0] + [0, 0, -0.045], 0.004, seg=0)
        if not Detail.lod:
            for x in (0.0, 0.20, 0.40, 0.60, 0.74):
                b = self.rails[0].zr
                self.m.add('bumperR', 'trim', *extrude(np.array([(b - 0.16, 0.160), (b + 0.16, 0.218), (b + 0.27, 0.290), (b + 0.21, 0.330), (b - 0.16, 0.24)]), 0.012, 0.003, lambda p, x=x: np.stack([x + p[:, 2], p[:, 1], p[:, 0] - 0.20 * x * x], 1)), mirror=x > 0, prio=1)

    def crest(self, z):
        """Highest point of the middle of the car behind the cabin."""
        g = self.gh
        P = g.P(np.stack([np.full(200, g.length), np.linspace(0, g.height, 200)], 1))
        o = np.argsort(P[:, 2])
        return max(self.deck_y(0, z), float(np.interp(z, P[o, 2], P[o, 1], right=0)))

    MIRROR = dict(z=-0.82, y=0.800, size=(0.165, 0.042, 0.085), out=0.185, cls='carbon')
    EXH = []

    def exhausts(self):
        """One wide turbine in the middle of the halo."""
        z = self.on_rear(0.05, 0.585)[0][2] - 0.005
        c, sc = np.array([0, 0.585, z]), (1.55, 1.0)
        self.ring('shell', 'exhaust', c, (0, 0, 1), [(-0.11, 0.066), (-0.004, 0.072), (0.002, 0.068), (0.0, 0.058), (-0.04, 0.052)], 24, False, 1, sc)
        self.ring('shell', 'gap', c, (0, 0, 1), [(-0.04, 0.052), (-0.09, 0.050), (-0.091, 1e-4)], 18, False, 1, sc)
        if not Detail.lod:
            self.dome('shell', 'exhaust', c - [0, 0, 0.055], (0, 0, 1), 0.020, 0.040, 14, False, 1, sc)
            for i in range(12):
                a = i * math.pi / 6
                self.m.add('shell', 'exhaust', *fix_winding(*rbox((0.034, 0.0035, 0.022), 0.001, 0, c + [0.036 * math.cos(a) * sc[0], 0.036 * math.sin(a), -0.052], rotm('z', math.atan2(math.sin(a), math.cos(a) * sc[0])) @ rotm('x', 0.6))), False, 1)
        self.anchors['exhausts'] += [[0.05, 0.585, float(z)], [-0.05, 0.585, float(z)]]

    PLATE_AT = dict(y=0.392, panel='bumperR')
    KIT = dict(lip=0.05, skirt=0.03, diff=(0.55, 0.38), lipcls='carbon', over=0.040, reach=0.10, canard=False)

    def spoilers(self):
        self.tail_spoilers(((1, 0.05, 0.026), (2, 0.12, 0.075)))
        foot = lambda x, z: np.array([x, self.deck_y(x, min(z, 2.24)), min(z, 2.24)])
        self.wing('spoiler3', 2.26, 0.98, 0.88, 0.28, 0.08, [(0.66, -0.08, 0.24, 0.15)], (0.12, 0.0), 'paint', foot=foot, post_cls='carbon', drop=0.03)
        self.wing('spoiler4', 2.28, 1.16, 0.96, 0.33, 0.13, [(0.60, -0.14, 0.24, 0.12)], (0.24, 0.04), 'carbon', foot=foot, post_cls='carbon', second=True)

    def hood_poly(self): return super().hood_poly(x_max=0.50)
    hood_bumps = {1: [], 2: []}

    def hood_cuts(self, k):
        if k == 1: return [Cut(rpoly([(0.12, -1.88, 0.03), (0.34, -1.84, 0.03), (0.37, -1.71, 0.04), (0.14, -1.74, 0.03)]), cls='grille', depth=0.045, only='hood1', wallcls='carbon', roll=0.01)]
        return [Cut(rpoly([(0.08, z, 0.012), (0.36, z + 0.02, 0.012), (0.36, z + 0.050, 0.012), (0.08, z + 0.030, 0.012)]), cls='gap', depth=0.025, only='hood2', wallcls='trim', roll=0.004) for z in (-1.90, -1.83, -1.76)]
