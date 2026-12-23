"""What the cars in cars_a and cars_b share up close: calm arches, lamps with a reflector, boot lids, badges, cabin mirror."""
from body import *
from details import *

# maker's marks, drawn for this game
GATE = [(-1, 0.75), (1, 0.75), (0.86, 0.38), (0.62, 0.38), (0.62, -0.8), (0.26, -0.8), (0.26, 0.38), (-0.26, 0.38), (-0.26, -0.8), (-0.62, -0.8), (-0.62, 0.38), (-0.86, 0.38)]
WINGS = [(-1.35, 0.62), (-0.42, 0.40), (0, -0.05), (0.42, 0.40), (1.35, 0.62), (0.62, -0.02), (0, -0.78), (-0.62, -0.02)]
DAWN = [(math.cos(a) * r, math.sin(a) * r) for i in range(12) for a, r in [(i * math.pi / 6 + math.pi / 2, 1.0 if i % 3 == 0 else 0.52)]]
ANVIL = [(-1.1, 0.6), (0.95, 0.6), (0.95, 0.2), (0.35, 0.0), (0.35, -0.3), (0.75, -0.65), (-0.75, -0.65), (-0.35, -0.3), (-0.35, 0.0), (-1.1, 0.35)]
BOLT = [(-0.15, 1.0), (0.75, 1.0), (0.22, 0.18), (0.75, 0.18), (-0.45, -1.0), (-0.12, -0.12), (-0.7, -0.12)]
CROWN = [(-1.0, 0.65), (-0.5, 0.05), (0, 0.85), (0.5, 0.05), (1.0, 0.65), (0.75, -0.65), (-0.75, -0.65)]
HEX = [(math.cos(i * math.pi / 3), math.sin(i * math.pi / 3)) for i in range(6)]
DUNE = [(-1.2, -0.6), (-0.35, 0.75), (0.1, 0.05), (0.4, 0.45), (1.2, -0.6)]
PINE = [(0, 1.0), (0.48, 0.28), (0.24, 0.28), (0.76, -0.50), (0.18, -0.50), (0.18, -0.92), (-0.18, -0.92), (-0.18, -0.50), (-0.76, -0.50), (-0.24, 0.28), (-0.48, 0.28)]
STAR = [(math.cos(i * math.pi / 5 + math.pi / 2) * r, math.sin(i * math.pi / 5 + math.pi / 2) * r) for i in range(10) for r in [1.0 if i % 2 == 0 else 0.46]]
MARKS = dict(hanzo=GATE, vela=SAIL, ironside=ANVIL, kitsune=FOX, valkyr=WINGS, aurion=DAWN, nordvik=PEAK, zippa=BOLT, torq=HEX, ruska=PINE, dune=DUNE, brio=BOLT, sterling=CROWN,
             celeste=DAWN, police=STAR)


class Street(SplitTub, Extras):
    """Mix in before Car."""
    RING = 0.015
    WIPERS = ((-0.52, 0.00), (0.02, 0.54))

    @property
    def mark(self): return MARKS.get(self.name.split('-')[0], HEX)

    def make_surfaces(self):
        super().make_surfaces()
        self.skin.dom_scale = (1.0, 2.0)

    def feature_pts(self, cols):
        """Rings around the wheels go first, so nothing breaks the highlight on the arches."""
        return super().feature_pts(cols)[::-1]

    def details(self):
        super().details()
        if self.gh and self.WIPERS: self.wipers(self.WIPERS)

    # lamps ------------------------------------------------------------------------------------------------------
    def projector(self, x, y, r, front=True, axis=None, sink=0.012, cls='head', part='shell', ring='chrome', back=0.03):
        P, N = self.on_front(x, y) if front else self.on_rear(x, y)
        s = -1 if front else 1
        c = P - np.array([0, 0, s]) * sink
        self.lens(c, axis if axis is not None else (0.12, 0.02, s), r, part, ring, cls, seg=min(1, 0.5 + r * 10))
        return c

    def reflector(self, c, axis, r, part='shell'):
        """Classic lamp: chrome bezel, bright rim of the glass, mirror bowl with a bulb."""
        a = np.array(axis, float); a /= np.linalg.norm(a)
        c = np.asarray(c, float)
        if Detail.lod: return self.dome(part, 'head', c, a, r * 0.95, r * 0.2, 12)
        self.ring(part, 'chrome', c, a, [(-r * 0.6, r * 1.13), (r * 0.10, r * 1.13), (r * 0.17, r * 1.06), (r * 0.08, r * 0.96)], 22)
        self.ring(part, 'head', c, a, [(r * 0.08, r * 0.97), (r * 0.10, r * 0.86), (0.0, r * 0.84)], 22)
        self.ring(part, 'chrome', c, a, [(0.0, r * 0.85), (-r * 0.09, r * 0.70), (-r * 0.14, r * 0.50), (-r * 0.16, r * 0.30)], 22)
        self.dome(part, 'head', c - a * r * 0.15, a, r * 0.42, r * 0.30, 14, rings=3)

    def tail_ribs(self, x0, x1, ys, h=0.005, cls='taildark'):
        """Ribs in the glass of a tail lamp."""
        if Detail.lod: return []
        return [Cut(self.rear([(x0, y - h), (x1, y - h), (x1, y + h), (x0, y + h)]), cls=cls) for y in ys]

    # lids and flaps ---------------------------------------------------------------------------------------------
    def boot(self, x, y, z, xf, r=0.035):
        """Shut line of the boot: up from height y at width x, over the edge and across the deck to depth z (width xf there)."""
        if Detail.lod: return []
        s = self.skin
        b, m = self.rear(np.array([[x, y], [0.001, y]]), raw=True)
        S = np.linspace(s.S(3.02), s.length, 400)
        k = int(np.argmin(np.abs(s.edge_curve(S)[:, 0] - x)))
        P, F = s.edge_curve(S)[k, [0, 2]], np.array([xf, z])
        far = P + (P - F) * 0.2 / max(P[1] - z, 0.05)
        h, e = s.height + 0.05, s.length + 0.2
        self._boot = Cut(rpoly([(-0.2, z), (F[0], z, r), tuple(far), (-0.2, far[1])]), panel='shell', gap=0.0034)
        return [Cut(rpoly([(e, m[1]), (b[0], b[1], r), (S[k], h), (e, h)]), panel='shell', gap=0.0034)]

    def boot_top(self):
        b = getattr(self, '_boot', None)
        return [b] if b is not None and not Detail.lod else []

    def strip(self, y, h=0.036, cls='trim', z0=None, z1=None, dy=0.012):
        """Rubbing strip along the doors, between the wheels unless told otherwise."""
        a, b = z0 or self.za[0] + self.ra + 0.05, z1 or self.za[1] - self.ra - 0.05
        return Cut(self.side([(a, y), (b, y + dy), (b, y + dy + h), (a, y + h)]), cls=cls)

    # badges -----------------------------------------------------------------------------------------------------
    def badge(self, y, size=0.034, front=True, cls='badge', **kw): self.emblem(self.mark, 0, y, size, front=front, cls=cls, **kw)

    def tail_word(self, text, size, x, y, cls='badge', **kw):
        """Name on the tail with its middle at x (negative = left)."""
        def place(p):
            q = x + p[0]
            P, N = self.on_rear(max(abs(q), 5e-4), y + p[1])
            m = [math.copysign(1, q), 1, 1]
            return P * m, N * m
        self.letters(text, size, place, cls, thick=0.003, sides=False, **kw)

    def blinker(self, z, y, w=0.06, h=0.022):
        """Side repeater on the front wing."""
        if Detail.lod: return
        P, N = self.on_side(z, y)
        self.box('shell', 'amber', (0.014, h, w), P + N * 0.002, 0.005, rotm('z', math.asin(max(-1, min(1, N[1])))))

    def fins(self, xs, y0, y1, ln=0.16, part='bumperR'):
        """Upright fins of a diffuser."""
        if Detail.lod: return
        for x in xs:
            z = self.on_rear(x, y1)[0][2]
            self.m.add(part, 'trim', *extrude(np.array([(z - ln, y0), (z + 0.004, y0), (z + 0.030, y1), (z - ln, y1)]), 0.012, 0.003, lambda p: np.stack([x + p[:, 2], p[:, 1], p[:, 0]], 1)), mirror=x > 0, prio=1)

    # tail pipes -------------------------------------------------------------------------------------------------
    def exhausts(self):
        """Pipes end just behind the bumper they come out of."""
        keep = self.EXH
        self.EXH = [e if e.get('z') is not None else {**e, 'z': max(self.on_rear(e['x'] + dx * e['r'], e['y'] + dy * e['r'])[0][2] for dx, dy in ((0, 1), (0.8, 0.6), (-0.8, 0.6))) + 0.028} for e in keep]
        super().exhausts()
        self.EXH = keep

    def mid_engine(self, z0, z1, y, w=0.26):
        """Engine under the rear window."""
        if Detail.lod: return
        b = lambda cls, size, c, r=0.02, rot=None: self.box('cabin', cls, size, c, r, rot, 1, False)
        ln, zc = z1 - z0, (z0 + z1) / 2
        b('interior', (w * 4.6, 0.40, 0.03), (0, y - 0.17, z0 - 0.05), 0.01)
        b('disc', (w * 1.7, 0.30, ln), (0, y - 0.22, zc), 0.04)
        for s in (-1, 1): b('accent', (w * 0.55, 0.07, ln * 0.94), (s * w * 0.62, y - 0.045, zc), 0.022, rotm('z', -s * 0.35))
        for q in np.linspace(-0.36, 0.36, 4): b('chrome', (w * 0.62, 0.045, ln * 0.13), (0, y - 0.03, zc + q * ln), 0.018)

    # cabin ------------------------------------------------------------------------------------------------------
    def tub(self, zf, zr, *a):
        if zr > self.za[1] - self.axle(self.za[1])[1]: super().tub(zf, zr, *a)
        else: Car.tub(self, zf, zr, *a)

    def cabin(self):
        super().cabin()
        if Detail.lod: return
        P, N = self.on_glass(0.0, 1.45)
        c = P - N * 0.05 + [0, -0.02, 0.03]
        self.box('cabin', 'trim', (0.20, 0.055, 0.025), c, 0.010, None, 1, False)
        self.box('cabin', 'mirror', (0.18, 0.040, 0.004), c + [0, 0, 0.0135], 0.001, None, 0, False)
        self.box('cabin', 'trim', (0.018, 0.018, 0.07), (c + P) / 2, 0.004, None, 0, False)
        d = self.DASH
        for x in (-0.16, 0.16): self.box('cabin', 'interior', (0.13, 0.04, 0.012), (x * 0.55, d['y'] - 0.05, d['z'] + 0.168), 0.004, None, 0, False)
        g = np.array([0.0, self.seat_y + 0.18, d['z'] + 0.50])
        self.m.add('cabin', 'chrome', *tube([g, g + [0, 0.10, 0.02]], 0.007, 5), False, 1)
        self.m.add('cabin', 'accent', *ellipsoid((0.045, 0.045, 0.045), g + [0, 0.115, 0.022], 8, 6), False, 1)
