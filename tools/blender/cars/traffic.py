"""Parked cars and traffic: one light merged mesh per car (body, dark glass, wheels), for instancing by the scenery."""
from cars_b import *
import wheels as W


class Van(Faces, Car):
    """One-and-a-half box delivery van."""
    name = 'car'
    L, W, H, WB, R = 4.95, 1.96, 2.02, 3.10, 0.345
    TYRE = 0.22
    FLARE = (0.020, 0.08)
    FRONT = ('square', 'slot', 'slot')
    REAR = 'tower'
    SPLIT = 0.42
    BUMPER_CLS = 'trim'
    BOOT = False
    MIRROR = dict(z=-1.28, y=1.30, size=(0.17, 0.24, 0.10), out=0.08, cls='trim')
    EXH = []
    PLATE_AT = dict(y=0.62, panel='bumperR')
    HANDLE = 'trim'
    REAR_GLASS = True
    ZR = 2.46

    def spec(self):
        zr = self.ZR
        hw = Line([(-2.48, 0.86), (-1.7, 0.925, 0.4), (zr, 0.925)], 0.4)
        yb = Line([(-2.48, 0.27), (-1.9, 0.23), (1.9, 0.23), (zr if zr > 2 else 2.5, 0.30)], 0.3)
        yt = Line([(-2.48, 0.955), (-1.9, 1.09, 0.2), (-1.2, 1.17, 0.3), (2.5, 1.18)], 0.3)
        A = Rail(-2.48, zr, hw, 0.64, 0.12, 0.03, (0.22, 0.26), (0.07, 0.09))
        self.rails = [A.variant(0.06, 0.03, 0.05, yb), A.variant(0, 0, 0.006, yb.shift(0.12)), A.variant(0, 0, 0),
                      A.variant(0.03, 0.0, 0.006, yt.shift(-0.12)), A.variant(0.09, 0.005, 0.035, yt), A.variant(0.17, 0.03, 0.075, yt.shift(0.004))]
        self.radii = [0, 0.06, 0.05, 0.05, 0.05, 0]
        self.crown = [(-2.48, 0.03), (-1.5, 0.05), (2.5, 0.0)]
        ghw = lambda z: hw(z) - 0.062
        ry = Line([(-1.1, 1.86), (-0.7, 1.945), (zr, 1.95)], 0.3)
        base = Rail(-1.90, zr - 0.03, ghw, 0, 0.20, 0.03, (0.18, 0.20), (0.07, 0.09))
        top = Rail(-1.12, zr - 0.10, 0.765, ry, 0.10, 0.03, (0.15, 0.16), (0.08, 0.10))
        mid = Rail(-1.52, zr - 0.055, lambda z: (ghw(z) + 0.765) / 2 + 0.02, 1.55, 0.15, 0.03, (0.165, 0.18), (0.075, 0.095))
        self.gh_rails = [base, mid, top, top.variant(0.10, 0.06, 0.10, ry.shift(0.025))]
        self.gh_radii = [0, 0.4, 0.07, 0]
        self.roof_crown = 0.02
        self.HOOD = dict(front=0.02, side=0.03, rear=0.06)

    def side_cuts(self): return [self.door_cuts(-1.62, -0.55, 0.36, 0.07, 0.05, 0.0)]

    def windows(self):
        ka, kb = 0.12, 1.45
        w = [('glass', self.gk([(('t', -1), 0.08), (('t', 1.40), 0.08, 0.05), (('t', 1.42), 1.62, 0.05), (('t', -1), 1.62)]), 0.02),
             ('glass', self.gk([(('t', 1.84), ka, 0.03), (('t', 1.82), kb, 0.05), (-0.62, kb, 0.05), (-0.60, ka, 0.05)]), 0.018)]
        if self.REAR_GLASS: w.append(('glass', self.gk([(('t', 4.05), 0.25, 0.04), (('t', 4.05), 1.35, 0.04), (('t', 4.92), 1.35, 0.04), (('t', 4.92), 0.25, 0.04)]), 0.018))
        return w

    def side_details(self): self.handle(-0.72, 1.0, cls='trim')


class Truck(Van):
    """Small box truck: van nose, closed cargo box."""
    ZR = -0.42
    REAR_GLASS = False
    WB = 3.55
    L = 6.3
    REAR = 'none'
    PLATE = False

    def __init__(self):
        super().__init__()

    def make_surfaces(self):
        # only the front axle sits in the cab
        self.za = (-self.WB / 2 + 0.10,)
        super().make_surfaces()

    def seam(self, front):
        if front: 
            self.za = (self.za[0], 1.0); c = super().seam(True); self.za = self.za[:1]
            return c
        return Cut(self.ty([(4.95, 0.5), (4.99, 0.5), (4.99, 0.52), (4.95, 0.52)]))

    def rear_details(self):
        m = self.m
        self.box('shell', 'white', (2.16, 2.05, 4.05), (0, 0.98 + 1.02, 1.66), 0.05, mirror=False, prio=0)
        self.box('shell', 'trim', (2.18, 0.10, 4.08), (0, 0.97, 1.66), 0.02, mirror=False)
        self.box('shell', 'under', (0.9, 0.22, 4.6), (0, 0.72, 1.2), 0.02, mirror=False)
        self.box('shell', 'trim', (1.96, 0.16, 0.10), (0, 0.50, 3.62), 0.02, mirror=False)
        self.box('shell', 'tail', (0.20, 0.12, 0.03), (0.84, 0.66, 3.66), 0.01)
        self.box('shell', 'gap', (0.02, 1.7, 0.012), (0, 2.0, 3.69), 0.003, mirror=False)
        for y in (1.45, 2.55): self.box('shell', 'trim', (0.10, 0.05, 0.03), (0.98, y, 3.69), 0.006)
        self.box('shell', 'accent', (0.012, 0.34, 3.7), (1.08, 1.55, 1.66), 0.003)
        for z in (0.55, 2.55): self.box('shell', 'trim', (0.05, 0.34, 0.03), (0.92, 0.72, z), 0.01)

    axles = (-1.675, 1.875)


class Taxi(SEDAN):
    name = 'car'
    FRONT = ('square', 'slats', 'slot')
    REAR = 'blocks'
    TARGET = dict(L=4.75, W=1.82, H=1.46, WB=2.78, R=0.33)
    LOW = False
    make_surfaces = Car.make_surfaces
    def top_cuts(self): return []
    def details(self):
        super().details()
        y = self.roof_y(0.0, 0.35)
        self.box('shell', 'trim', (0.62, 0.03, 0.18), (0, y + 0.012, 0.35), 0.01, mirror=False)
        self.box('shell', 'plate', (0.54, 0.15, 0.14), (0, y + 0.095, 0.35), 0.03, mirror=False)


class Saloon(SEDAN):
    name = 'car'
    FRONT = ('slim', 'slats', 'slot')
    REAR = 'slim'
    TARGET = dict(L=4.60, W=1.80, H=1.44, WB=2.70, R=0.325)
    make_surfaces = Car.make_surfaces
    def top_cuts(self): return []


class City(ModernCabin, HATCH):
    name = 'car'
    FRONT = ('round', 'none', 'slot')
    REAR = 'blocks'
    SPLIT = 0.42
    TARGET = dict(L=3.50, W=1.60, H=1.50, WB=2.32, R=0.29)


class Hatch(HATCH):
    name = 'car'
    FRONT = ('slim', 'slats', 'mouth')
    REAR = 'blocks'
    TARGET = dict(L=4.0, W=1.74, H=1.46, WB=2.52, R=0.31)


class Wagon(Estate):
    name = 'car'
    FRONT = ('square', 'slats', 'slot')
    TARGET = dict(L=4.65, W=1.80, H=1.48, WB=2.70, R=0.325)
    make_surfaces = Car.make_surfaces
    def top_cuts(self): return []


class Work(Pickup):
    name = 'car'
    TARGET = dict(L=5.05, W=1.86, H=1.74, WB=3.05, R=0.365)


TRAFFIC = dict(city=City, hatch=Hatch, saloon=Saloon, taxi=Taxi, estate=Wagon, pickup=Work, van=Van, truck=Truck)


def build_traffic():
    from export import weld, occlusion
    parts, meta = {}, {'cars': {}}
    Detail.lod = 1
    rim, tyre = W.rim_flat(), W.tyre_flat()
    for name, cls in TRAFFIC.items():
        Detail.lod = 2
        car = cls().build()
        o = dict(L=car.L, W=car.W, H=car.H, WB=car.WB, R=car.R); o.update(car.TARGET or {})
        kx, k = o['W'] / car.W, o['R'] / car.R
        ty = car.TYRE * k
        x = [car.arch_x(i) * kx - 0.02 for i in range(len(car.za))]
        if len(x) == 1: x.append(x[0] - 0.02)
        ax = getattr(car, 'axles', (-o['WB'] / 2, o['WB'] / 2))
        lst = [e for n, l in car.m.parts.items() if not n.startswith(('hood1', 'hood2', 'spoiler', 'kit')) for e in l]
        for i, z in enumerate(ax):
            for r, rad, wd in ((rim, 0.68 * o['R'], ty * 0.94), (tyre, o['R'], ty)):
                for pr, P, N, C, T in r.p:
                    Q = P * [wd, rad, rad] + [x[i] - ty / 2, o['R'], z]
                    M = N / [wd, rad, rad]; M /= np.linalg.norm(M, axis=1, keepdims=True)
                    lst.append((1, Q, M, C, T)); lst.append((1, Q * [-1, 1, 1], M * [-1, 1, 1], C, T[:, ::-1]))
        m = Mesh(); m.parts['a'] = lst
        v = weld(*m.merged('a'))
        big = [(P, N, C, T, 0) for _, P, N, C, T in lst if np.ptp(P, axis=0).max() > 0.55]
        parts[name] = (*v, occlusion([v], big, 20)[0])
        meta['cars'][name] = {'length': o['L'], 'width': o['W'], 'height': o['H'] + (0.95 if name == 'truck' else 0.16 if name == 'taxi' else 0)}
    Detail.lod = 0
    return parts, meta
