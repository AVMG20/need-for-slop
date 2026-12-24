"""Small parts that make a car believable up close: scoops, wipers, lamp internals, badges, flaps, cage."""
from body import *


class Extras:
    """Mix in before Car. Everything is optional: a car calls what it needs from its own hooks."""

    # places on the glass ----------------------------------------------------------------------------------------
    def on_glass(self, x, k, rear=False, out=0.0):
        """Point and normal on the windscreen (or rear window) at width x and row k."""
        g = self.gh
        s = np.linspace(0, float(g.S(1.9)), 160) if not rear else np.linspace(g.length, float(g.S(3.1)), 160)
        X = g.P(np.stack([s, np.full(160, float(g.V(k)))], 1))[:, 0]
        q = float(np.interp(abs(x), np.maximum.accumulate(X), s))
        P, N = self.at(g, (q, float(g.V(k))))
        m = np.array([1.0 if x >= 0 else -1.0, 1, 1])
        return P * m + N * m * out, N * m

    def wipers(self, blades=((-0.52, 0.00), (0.02, 0.54)), k=(0.17, 0.26), rear=False):
        """Parked wipers: (x of the inner end, x of the tip)."""
        if Detail.lod: return
        for a, b in blades:
            f = np.linspace(0, 1, 7)
            P = np.array([self.on_glass(a + (b - a) * q, k[0] + (k[1] - k[0]) * q, rear, 0.012)[0] for q in f])
            self.m.add('shell', 'gap', *tube(P, 0.0065, 5), False, 1)
            p0 = self.on_glass(a + (b - a) * 0.10, -0.02 if not rear else 0.06, rear, 0.016)[0]
            mid = (P[2] + P[3]) / 2
            self.m.add('shell', 'trim', *tube([p0, (p0 + mid) / 2 + [0, 0.012, 0], mid], [0.012, 0.009, 0.006], 5), False, 1)

    # intakes ----------------------------------------------------------------------------------------------------
    def scoop(self, part, height, z0, z1, w, h, cls='paint', x=0.0, lip=0.012, taper=0.72, lean=0.03, power=2.8, mirror=False, mouth=0.10, flip=False):
        """Open scoop on a surface: height(x, z) is the panel under it, z0 the mouth, z1 where it has sunk into the panel.
        flip turns it around, so it breathes out at the back."""
        far = Detail.lod
        nu, nv = (17, 9) if not far else (7, 4)
        a = np.linspace(-1, 1, nu)
        X = np.sign(a) * np.abs(a) ** 0.72
        H = np.maximum(1 - np.abs(X) ** power, 0) ** (1 / power)
        q = np.linspace(0, 1, nv)
        ground = lambda xs, z: np.array([height(v, z) for v in xs])
        def shell(q, inset=0.0):
            z = z0 + (z1 - z0) * q
            xs = x + X * (w / 2 - inset) * (1 - (1 - taper) * q)
            g = ground(xs, z)
            top = height(x, z) + (h * (1 - q ** 2) ** 1.1 if q < 1 else 0) - inset
            y = np.maximum(g - 0.006, g + (top - g) * H)
            return np.stack([xs, y, z + (lean * (1 if z1 > z0 else -1)) * (y - g) / max(h, 1e-6)], 1)
        G = np.stack([shell(v) for v in q], 1)
        def put(P, c, up):
            P, N, T = fix_winding(*grid_mesh(P))
            if (N * up).sum() < 0: N, T = -N, T[:, ::-1]
            self.m.add(part, c, P, N, T, mirror, 0)
        put(G, cls, np.array([0, 1.0, 0]))
        s = 1.0 if z1 > z0 else -1.0
        I = shell(0, lip)
        put(np.stack([shell(0), I], 1), cls, np.array([0, 0, -s]))
        d = I + [0, 0, s * mouth]; d[:, 1] = np.minimum(d[:, 1], np.array([height(p[0], p[2]) for p in d]) + h * 0.75)
        put(np.stack([I, d], 1), 'gap', np.array([0, -1.0, 0]))
        base = d.copy(); base[:, 1] = np.array([height(p[0], p[2]) for p in d]) - 0.004
        put(np.stack([d, base], 1), 'gap', np.array([0, 0, -s]))
        fl = I.copy(); fl[:, 1] = np.array([height(p[0], p[2]) for p in I]) + 0.0015
        base[:, 1] += 0.0055
        put(np.stack([fl, base], 1), 'gap', np.array([0, 1.0, 0]))

    # lamps ------------------------------------------------------------------------------------------------------
    def cube_lamp(self, x, y, w, h, sink=0.010, yaw=0.10, part='shell', depth=0.03, cls='head', bezel='chrome'):
        """Square projector: bezel, dark step, lens."""
        P, N = self.on_front(x, y)
        R = rotm('y', -yaw)
        c = P + [0, 0, sink]
        self.box(part, bezel, (w, h, depth), c + R @ [0, 0, depth / 2], 0.007, R)
        self.box(part, 'gap', (w * 0.84, h * 0.84, 0.006), c + R @ [0, 0, -0.001], 0.003, R, 0)
        self.box(part, cls, (w * 0.70, h * 0.70, 0.012), c + R @ [0, 0, -0.004], 0.005, R)
        return c

    def light_line(self, pts, r=0.006, cls='drl', sink=0.010, front=True, part='shell', n=5):
        """Tube of light that follows the body: pts in (x, y)."""
        q = [(self.on_front if front else self.on_rear)(max(x, 5e-4), y) for x, y in pts]
        P = np.array([p - m * sink for p, m in q])
        if pts[0][0] == 0: P[0, 0] = 0
        self.m.add(part, cls, *tube(P, r, n if not Detail.lod else 4), prio=1)

    def pod_lamp(self, part, c, r, cover=True):
        """Round rally lamp with a deep shell and a stone guard cross."""
        c = np.array(c, float)
        self.ring(part, 'trim', c, (0, 0, -1), [(-0.085, r * 0.45), (-0.06, r * 0.82), (-0.01, r * 1.04), (0.008, r * 1.04), (0.010, r * 0.95), (-0.004, r * 0.90)], 22)
        self.ring(part, 'chrome', c, (0, 0, -1), [(-0.004, r * 0.91), (-0.012, r * 0.72)], 22)
        self.dome(part, 'head', c + [0, 0, 0.012], (0, 0, -1), r * 0.74, 0.022, 20)
        if cover and not Detail.lod: self.box(part, 'trim', (r * 1.95, 0.007, 0.006), c + [0, 0, -0.012], 0.002, seg=0)

    def build(self):
        super().build()
        for p in ('spoiler1', 'spoiler2'):      # lip and ducktail show their painted side
            for i, (pr, P, N, C, T) in enumerate(self.m.parts.get(p, [])):
                P, N, T = fix_winding(*orient_out(P, N, T, P.mean(0) * [0, 1, 1] + P * [1, 0, 0]))
                self.m.parts[p][i] = (pr, P, N, C, T)
        return self

    # trim -------------------------------------------------------------------------------------------------------
    def emblem(self, poly, x, y, size=0.04, part='shell', cls='badge', front=True, out=0.004, h=0.006, PN=None, back=None):
        """Flat maker's badge: polygon in units of `size` on the nose or tail."""
        if Detail.lod: return
        if back: self.emblem(np.asarray(poly, float) * 1.32 + [0, 0.02], x, y, size, part, back, front, out, h * 0.5, PN)
        P, N = PN if PN is not None else (self.on_front if front else self.on_rear)(max(x, 5e-4), y)
        N = np.array([0, N[1], N[2]]) if x == 0 else N
        N = N / np.linalg.norm(N)
        if x == 0: P = P * [0, 1, 1]
        U = np.cross([0, 1.0, 0], N); U /= np.linalg.norm(U)
        V = np.cross(N, U)
        c = P + N * (out + h / 2)
        self.m.add(part, cls, *extrude(np.asarray(poly, float) * size, h, 0.0015, lambda p: c + p[:, :1] * U + p[:, 1:2] * V + p[:, 2:3] * N, back=False), mirror=x != 0, prio=1)

    def mud_flaps(self, w=0.23, y0=0.075, cls='accent', gap=0.055):
        for i, z in enumerate(self.za):
            x = self.arch_x(i) - self.SINK - w / 2 + 0.018
            y1 = float(self.rails[0].y(z)) + 0.07
            self.box('shell', cls, (w, y1 - y0, 0.010), (x, (y0 + y1) / 2, z + self.ra + gap - 0.012), 0.004, rotm('x', -0.10))

    def tow_eye(self, x, y, front=True, part='bumperF', cls='accent', r=0.026):
        if Detail.lod: return
        P, N = (self.on_front if front else self.on_rear)(x, y)
        a = np.linspace(0, 2 * math.pi, 14, endpoint=False)
        s = -1 if front else 1
        self.m.add(part, cls, *tube(np.stack([np.full(14, P[0]), P[1] + r * np.sin(a), P[2] + s * (r * 0.9 + r * np.cos(a))], 1), 0.0075, 6, True), prio=1)

    def pull_handle(self, z, y, part='doorR', w=0.17, h=0.032, cls='paint'):
        """Bow in front of the recess that `handle_cut` presses into the door."""
        if Detail.lod: return
        P, N = self.on_side(z, y)
        R = rotm('z', math.asin(max(-1, min(1, N[1]))))
        self.box(part, cls, (0.016, h * 0.62, w), P + N * 0.010, 0.007, R)
        for q in (-1, 1): self.box(part, cls, (0.020, h * 0.5, 0.022), P + N * 0.001 + [0, 0, q * (w / 2 - 0.012)], 0.004, R, 0)

    def handle_cut(self, z, y, w=0.17, h=0.032):
        return Cut(self.side([(z - w * 0.42, y - h * 0.85, 0.014), (z + w * 0.42, y - h * 0.85, 0.014), (z + w * 0.42, y + h * 0.85, 0.014), (z - w * 0.42, y + h * 0.85, 0.014)]), cls='gap', depth=0.012, wallcls='trim', roll=0.003)

    def fuel_flap(self, z, y, r=0.075): return Cut(self.side([(z - r, y - r, r * 0.45), (z + r, y - r, r * 0.45), (z + r, y + r, r * 0.45), (z - r, y + r, r * 0.45)]), gap=0.0024)

    def aerial(self, z, h=0.20):
        if Detail.lod: return
        y = self.roof_y(0.0, z)
        self.m.add('shell', 'trim', *tube([(0, y - 0.004, z), (0, y + 0.020, z + 0.006), (0, y + 0.024, z + 0.010), (0, y + h, z + h * 0.62)], [0.016, 0.010, 0.0045, 0.003], 6), False, 1)

    def cage(self, zb, xb, yt, cls='white', zf=None, xf=None, yf=None):
        """Roll cage: main hoop, diagonal, back stays and the bars along the windscreen."""
        if Detail.lod: return
        t = lambda p, r=0.021, mirror=True: self.m.add('cabin', cls, *tube(rpoly3(p), r, 7), mirror, 1)
        t([(xb + 0.05, 0.30, zb), (xb + 0.05, yt - 0.16, zb), (xb - 0.04, yt, zb), (0, yt, zb)])
        t([(xb, 0.34, zb + 0.01), (-xb + 0.02, yt - 0.03, zb + 0.01)], 0.018, False)
        t([(xb - 0.05, yt - 0.02, zb), (xb - 0.02, 0.55, zb + 0.62)], 0.018)
        if zf is not None: t([(xb - 0.02, yt - 0.01, zb), (xf, yt - 0.005, zf + 0.34), (xf + 0.07, yf, zf)], 0.018)


class SplitTub:
    """Mix in before Car: behind the seats the cabin tub steps in, so it stays out of the rear wheels."""
    def tub(self, zf, zr, w, yb, yt):
        z = self.za[1] - self.axle(self.za[1])[1] - 0.04
        super().tub(zf, z, w, yb, yt)
        super().tub(z, zr, min(w, self.arch_x(1) - self.SINK - self.TYRE - 0.03), yb, yt)


class CleanSill:
    """The turn under the doors runs along real edges in the mesh, so its shadow ends in a line and not in teeth."""
    SILL_K = (1.15, 1.3)        # rows of the skin that become edges

    def skin_cuts(self):
        c = super().skin_cuts()
        if Detail.lod: return c
        s, (a, b) = self.skin, (float(self.sz(self.skin, z, 1.0)) for z in (self.za[0] + self.ra * 0.9, self.za[1] - self.ra * 0.9))
        lo, hi = (float(s.V(k)) for k in self.SILL_K)
        return c + [Cut(np.array([(a, lo), (b, lo), (b, hi), (a, hi)]), step=0.13)]


def rpoly3(pts, r=0.09, seg=4):
    """Path with rounded corners in 3D."""
    p = [np.array(q, float) for q in pts]
    out = [p[0]]
    for a, b, c in zip(p, p[1:], p[2:]):
        u, w = a - b, c - b
        d = min(r, np.linalg.norm(u) * 0.45, np.linalg.norm(w) * 0.45)
        A, C = b + u / np.linalg.norm(u) * d, b + w / np.linalg.norm(w) * d
        out += [(1 - q) ** 2 * A + 2 * q * (1 - q) * b + q * q * C for q in np.linspace(0, 1, seg + 1)]
    return np.array(out + [p[-1]])


# maker's marks, drawn for this game
FOX = [(-1, 1.0), (-0.42, 0.55), (0, 0.42), (0.42, 0.55), (1, 1.0), (0.78, 0.05), (0, -0.95), (-0.78, 0.05)]
PEAK = [(-1.1, 0.75), (-0.55, 0.75), (0, -0.25), (0.55, 0.75), (1.1, 0.75), (0.28, -0.80), (-0.28, -0.80)]
SAIL = [(-0.95, -0.7), (0.95, -0.7), (0.35, 0.9), (0.10, 0.9), (-0.10, -0.1)]
