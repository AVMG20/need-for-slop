"""Wheels: seven rim designs plus stock variants, tyres, brake disc and caliper.
Modelled for the right side (face at +x). Rim radius 1 = bead seat, rim width 1; the game scales them to every car."""
import math
import numpy as np
from kernel import *

TAU = 2 * math.pi


def sub(poly, step=0.12):
    return resample(np.asarray(poly, float), step)


class Rim:
    def __init__(self, name):
        self.name, self.p = name, []

    def add(self, cls, P, N, T):
        self.p.append((0, np.asarray(P, float), np.asarray(N, float), np.full(len(P), CI[cls]) if isinstance(cls, str) else np.asarray(cls), np.asarray(T, int)))

    def turn(self, cls, prof, n=40, sharp=False):
        n = n if not Detail.lod else max(8, n // 3)
        self.add(cls, *fix_winding(*lathe(prof, n, 'x', sharp=sharp)))

    def plate(self, cls, poly, h, dish, bevel=0.018, rot=0.0, step=0.14, swirl=0.0, flip=1):
        """Flat outline in (radial, tangential) bent over the dish x = dish(r)."""
        c, s = math.cos(rot), math.sin(rot)
        def place(p):
            r = np.hypot(p[:, 0], p[:, 1])
            a = np.arctan2(p[:, 1], p[:, 0]) + swirl * (r - 0.2) ** 1.0 * flip
            return np.stack([dish(r) + p[:, 2], r * np.cos(a + rot), r * np.sin(a + rot)], 1)
        if Detail.lod:
            q = sub(poly, 0.9)
            P = place(np.concatenate([q, np.full((len(q), 1), h / 2)], 1))
            c = P.mean(0)
            self.add(cls, *fix_winding(np.concatenate([P, [c]]), np.tile([1.0, 0, 0], (len(P) + 1, 1)), [(i, (i + 1) % len(P), len(P)) for i in range(len(P))]))
            return
        self.add(cls, *extrude(sub(poly, step), h, bevel, place, back=False))

    def array(self, n, fn, phase=0.0):
        for i in range(n): fn(phase + TAU * i / n)

    def barrel(self, cls='rim', lip=0.10, face=0.46, back=-0.5, depth=None, lipcls=None):
        lc = lipcls or cls
        self.turn(lc, [(face - 0.03, 1.03), (face + 0.012, 1.028), (face + 0.03, 1.005), (face + 0.026, 0.975), (face + 0.0, 0.955)], 36)
        inner = 0.955 - 0.02
        d = depth if depth is not None else 0.30
        self.turn(lc, [(face, 0.955), (face - d * 0.5, inner), (face - d, inner - lip * 0.2)], 36)
        self.turn('rimdark', [(face - d, inner - lip * 0.2), (0.0, 0.88), (back, 0.90)], 18)

    def hub(self, x, r=0.17, cls='rim', cap='rimdark', nuts=5, nr=0.105):
        if Detail.lod:
            self.turn(cls, [(x - 0.2, r * 1.18), (x, r), (x + 0.03, 1e-4)], 18)
            return
        self.turn(cls, [(x - 0.25, r * 1.18), (x - 0.03, r * 1.12), (x, r)], 24)
        self.turn(cls, [(x, r), (x + 0.004, r * 0.5)], 24)
        self.turn(cap, [(x + 0.0, r * 0.52), (x + 0.03, r * 0.48), (x + 0.036, r * 0.38), (x + 0.036, 1e-4)], 18)
        if Detail.lod: return
        for i in range(nuts):
            a = TAU * (i + 0.5) / nuts
            c = (x - 0.005, nr * 1.28 * math.cos(a), nr * 1.28 * math.sin(a))
            self.add('chrome', *fix_winding(*lathe([(0, 0.026), (0.028, 0.024), (0.036, 0.016), (0.036, 1e-4)], 6, 'x', c)))


def spoke(r0, r1, w0, w1, wm=None):
    """Tapered bar along +radial."""
    if wm is None: return [(r0, -w0), (r1, -w1), (r1, w1), (r0, w0)]
    m = (r0 + r1) / 2
    return [(r0, -w0), (m, -wm), (r1, -w1), (r1, w1), (m, wm), (r0, w0)]


def rim_steel(name='rim0a'):
    """Pressed steel wheel with a silver hubcap."""
    R = Rim(name)
    R.barrel('rim', depth=0.10)
    holes = 12
    n = 72 if not Detail.lod else 24
    prof = [(0.33, 0.95), (0.30, 0.86), (0.33, 0.76), (0.40, 0.66), (0.42, 0.56), (0.40, 0.50)]
    R.turn('rim', prof, 48)
    if not Detail.lod:
        for i in range(holes):
            a = TAU * i / holes
            c = np.array([0.365, 0.71 * math.cos(a), 0.71 * math.sin(a)])
            P = np.stack([np.full(12, 0.0), 0.055 * np.cos(np.linspace(0, TAU, 12, endpoint=False)), 0.055 * np.sin(np.linspace(0, TAU, 12, endpoint=False))], 1)
            # dark oval lying on the cone
            M = rotm('x', a)
            tilt = rotm('z', -math.atan2(0.07, 0.1))
            Q = (P * [1, 1, 1.25]) @ tilt.T @ M.T + c + np.array([0.012, 0, 0])
            F = [(0, i + 1, i + 2) for i in range(10)]
            R.add('gap', *fix_winding(Q, np.tile([1.0, 0, 0], (12, 1)), F))
    R.turn('chrome', [(0.38, 0.52), (0.44, 0.50), (0.49, 0.42), (0.505, 0.3), (0.50, 0.22), (0.515, 0.18), (0.525, 0.10), (0.525, 1e-4)], 32)
    return R


def rim_phone(name='rim0b'):
    """Flat 80s disc with round holes."""
    R = Rim(name)
    R.barrel('rim', depth=0.14)
    n = 10
    out = circle((0, 0), 0.94, 60 if not Detail.lod else 24)
    dish = lambda r: 0.36 + 0.05 * (1 - r)
    holes = [circle((0.66 * math.cos(TAU * i / n), 0.66 * math.sin(TAU * i / n)), 0.125, 14) for i in range(n)]
    R.disc_holes(out, holes, dish)
    R.hub(0.42, 0.17, nuts=4)
    return R


def rim_mag(name='rim0c'):
    """Classic muscle five-spoke with a deep polished lip."""
    R = Rim(name)
    R.barrel('chrome', depth=0.34)
    dish = lambda r: 0.10 + 0.24 * np.clip(1 - r, 0, 1) ** 1.2
    R.array(5, lambda a: R.plate('rim', spoke(0.16, 0.93, 0.13, 0.10, 0.155), 0.16, dish, 0.03, a))
    R.turn('rimdark', [(0.02, 0.9), (0.1, 0.3)], 24)
    R.hub(0.36, 0.20, 'chrome', 'rim', 5, 0.10)
    return R


def rim_multi(name='rim0d'):
    """Modern ten-spoke."""
    R = Rim(name)
    R.barrel('rim', depth=0.2)
    dish = lambda r: 0.30 + 0.10 * r ** 3 - 0.02
    R.array(10, lambda a: R.plate('rim', spoke(0.18, 0.96, 0.055, 0.042, 0.04), 0.14, dish, 0.018, a))
    R.hub(0.36, 0.2)
    return R


def rim_five(name='rim1'):
    R = Rim(name)
    R.barrel('rim', depth=0.24)
    dish = lambda r: 0.24 + 0.16 * r ** 2
    R.array(5, lambda a: R.plate('rim', [(0.14, -0.15), (0.45, -0.105), (0.80, -0.10), (0.965, -0.155), (0.965, 0.155), (0.80, 0.10), (0.45, 0.105), (0.14, 0.15)], 0.19, dish, 0.035, a))
    R.hub(0.33, 0.19)
    return R


def rim_mesh(name='rim2'):
    R = Rim(name)
    R.barrel('rim', depth=0.22, lipcls='chrome')
    dish = lambda r: 0.20 + 0.14 * r ** 1.6
    n = 14
    def y(a):
        for s in (-1, 1):
            tip = TAU / n * 0.95 * s
            q = np.array([(0.20, 0.0), (0.93, 0.93 * math.tan(tip))])
            d = q[1] - q[0]; d /= np.linalg.norm(d); w = np.array([-d[1], d[0]]) * 0.026
            q[1] = q[0] + d * 0.76
            R.plate('rim', [q[0] - w, q[1] - w, q[1] + w, q[0] + w], 0.10, dish, 0.014, a, 0.25)
    R.array(n, y)
    if not Detail.lod:
        for i in range(24):
            a = TAU * i / 24
            R.add('chrome', *fix_winding(*lathe([(0, 0.016), (0.02, 0.014), (0.02, 1e-4)], 6, 'x', (0.355, 0.90 * math.cos(a), 0.90 * math.sin(a)))))
    R.hub(0.30, 0.2, nuts=5)
    return R


def rim_turbine(name='rim3'):
    R = Rim(name)
    R.barrel('rim', depth=0.16)
    dish = lambda r: 0.24 + 0.14 * np.sqrt(np.clip(r, 0, 1))
    n = 15 if not Detail.lod else 10
    R.array(n, lambda a: R.plate('rim', [(0.20, -0.022), (0.55, -0.036), (0.965, -0.075), (0.965, 0.075), (0.55, 0.036), (0.20, 0.022)], 0.13, dish, 0.018, a, 0.16, swirl=0.62))
    R.hub(0.36, 0.21)
    return R


def rim_dish(name='rim4'):
    R = Rim(name)
    R.barrel('chrome', depth=0.62)
    dish = lambda r: -0.06 + 0.20 * np.clip(1 - r, 0, 1) ** 1.5
    R.array(6, lambda a: R.plate('rim', spoke(0.14, 0.90, 0.115, 0.095, 0.085), 0.16, dish, 0.03, a))
    R.turn('rim', [(-0.14, 0.91), (0.02, 0.905), (0.04, 0.87), (0.02, 0.83), (-0.14, 0.82)], 40)
    if not Detail.lod:
        for i in range(24):
            a = TAU * i / 24
            R.add('chrome', *fix_winding(*lathe([(0, 0.02), (0.025, 0.016), (0.025, 1e-4)], 6, 'x', (0.035, 0.868 * math.cos(a), 0.868 * math.sin(a)))))
    R.hub(0.16, 0.2)
    return R


def rim_split(name='rim5'):
    R = Rim(name)
    R.barrel('rim', depth=0.2)
    dish = lambda r: 0.22 + 0.18 * r ** 2.2
    def y(a):
        for s in (-1, 1):
            R.plate('rim', [(0.14, s * 0.0), (0.40, s * 0.02), (0.96, s * 0.20), (0.96, s * 0.335), (0.62, s * 0.165), (0.36, s * 0.105), (0.14, s * 0.12)], 0.15, dish, 0.022, a, 0.16)
    R.array(5, y)
    R.hub(0.34, 0.19)
    return R


def rim_mono(name='rim6'):
    """Closed aero face with five slots."""
    R = Rim(name)
    R.barrel('rim', depth=0.10)
    out = circle((0, 0), 0.955, 60 if not Detail.lod else 25)
    dish = lambda r: 0.34 + 0.06 * np.cos(np.clip(r, 0, 1) * 1.4)
    holes = []
    for i in range(6):
        a = TAU * i / 6
        c, s = math.cos(a), math.sin(a)
        q = rpoly([(0.44, -0.075, 0.05), (0.80, -0.155, 0.07), (0.80, 0.155, 0.07), (0.44, 0.075, 0.05)], 3)
        holes.append(np.stack([q[:, 0] * c - q[:, 1] * s, q[:, 0] * s + q[:, 1] * c], 1))
    R.disc_holes(out, holes, dish)
    R.hub(0.425, 0.19)
    return R


def disc_holes(self, out, holes, dish, h=0.10):
    """Plate with bevelled holes, bent over the dish."""
    from mathutils.geometry import delaunay_2d_cdt
    from mathutils import Vector
    if Detail.lod: out, holes = out[::2], [simplify(q, 0.02)[:8] if len(q) > 16 else q[::3] for q in holes]
    b = 0.02
    grow = lambda q, d: offset_flat(q, d)
    rings = [out] + [grow(q, b) for q in holes]
    V, E, o = [], [], 0
    for q in rings:
        V += [Vector(map(float, p)) for p in q]; E += [(o + i, o + (i + 1) % len(q)) for i in range(len(q))]; o += len(q)
    for r in (0.3, 0.55) if not Detail.lod else (): V += [Vector((r * math.cos(a), r * math.sin(a))) for a in np.linspace(0, TAU, 12, endpoint=False)]
    vo, _, fo, *_ = delaunay_2d_cdt(V, E, [], 1, 1e-6, False)
    P2 = np.array([(v.x, v.y) for v in vo]); F = np.array([f for f in fo if len(f) == 3])
    C = P2[F].mean(1)
    ok = inside(out, C)
    for q in rings[1:]: ok &= ~inside(q, C)
    F = F[ok]
    r = np.hypot(P2[:, 0], P2[:, 1])
    e = 1e-3
    sl = (dish(r + e) - dish(r - e)) / (2 * e)
    N = np.stack([np.ones(len(r)), -sl * P2[:, 0] / np.maximum(r, 1e-6), -sl * P2[:, 1] / np.maximum(r, 1e-6)], 1)
    N /= np.linalg.norm(N, axis=1, keepdims=True)
    self.add('rim', *fix_winding(np.stack([dish(r), P2[:, 0], P2[:, 1]], 1), N, F))
    for q0 in holes:
        q1 = grow(q0, b)
        n = len(q0)
        c = q0.mean(0)
        inw = c - q0; inw /= np.linalg.norm(inw, axis=1, keepdims=True)
        x = lambda q: dish(np.hypot(q[:, 0], q[:, 1]))
        rows = [np.stack([x(q1), q1[:, 0], q1[:, 1]], 1), np.stack([x(q0) - b * 0.7, q0[:, 0], q0[:, 1]], 1), np.stack([x(q0) - h, q0[:, 0], q0[:, 1]], 1)]
        Q, N, T = grid_mesh(np.stack(rows, 1), closed_u=True)
        nn = np.concatenate([[0], [1]]) * 0
        ref = np.stack([np.full(n * 3, 0.3), np.repeat(inw[:, 0], 3), np.repeat(inw[:, 1], 3)], 1)
        if (N * ref).sum() < 0: N = -N
        self.add('rim', *fix_winding(Q, N, T))


Rim.disc_holes = disc_holes


def offset_flat(q, d):
    s = 1 if area(q) > 0 else -1
    e1, e2 = q - np.roll(q, 1, 0), np.roll(q, -1, 0) - q
    f = lambda e: np.stack([e[:, 1], -e[:, 0]], 1) / np.maximum(np.linalg.norm(e, axis=1, keepdims=True), 1e-9) * s
    n = f(e1) + f(e2)
    return q + n / np.maximum((n * f(e1)).sum(1, keepdims=True), 0.5) * d


def tyre(name, ratio):
    """Outer radius 1, width 1."""
    R = Rim(name)
    n = 36 if not Detail.lod else 14
    w = 0.5
    R.turn('rubber', [(0.40, ratio * 0.99), (0.455, ratio + 0.015), (w, ratio + (1 - ratio) * 0.42), (w - 0.006, ratio + (1 - ratio) * 0.62), (w - 0.03, 0.955), (0.43, 0.988), (0.36, 1.0)][::-1], n)
    if not Detail.lod:
        x = 0.36
        for g in (0.17, -0.17):
            R.turn('rubber', [(g + 0.035, 1.0), (x, 1.0)], n)
            R.turn('gap', [(g - 0.035, 1.0), (g, 0.965), (g + 0.035, 1.0)], n)
            x = g - 0.035
        R.turn('rubber', [(-0.36, 1.0), (x, 1.0)], n)
        R.turn('rubber', [(-0.42, ratio * 0.99), (-w, ratio + (1 - ratio) * 0.5), (-0.45, 0.975), (-0.36, 1.0)], n)
    else: R.turn('rubber', [(-0.42, ratio), (-0.45, 0.975), (0.36, 1.0)], n)
    return R


def rim_flat(name='flat'):
    """For parked cars: a dish with a dark ring."""
    R = Rim(name)
    P = lambda prof, cls, n: R.add(cls, *lathe(prof, n, 'x'))
    P([(0.42, 1.03), (0.36, 0.86)], 'rim', 12)
    P([(0.30, 0.86), (0.30, 0.62)], 'rimdark', 12)
    P([(0.36, 0.62), (0.44, 1e-4)], 'rim', 9)
    return R


def tyre_flat():
    R = Rim('flat')
    R.add('rubber', *lathe([(-0.44, 0.97), (0.40, 1.0)], 12, 'x'))
    R.add('rubber', *lathe([(0.40, 1.0), (0.42, 0.68)], 12, 'x'))
    return R


def brake():
    R = Rim('brake')
    R.turn('disc', [(-0.045, 0.715), (0.05, 0.715), (0.055, 0.70), (0.055, 0.38)], 28, sharp=True)
    R.turn('rimdark', [(0.05, 0.37), (0.12, 0.34), (0.13, 0.20)], 14)
    if not Detail.lod:
        for i in range(20):
            for r, k in ((0.47, 0), (0.60, 0.5)):
                a = TAU * (i + k) / 20
                c = np.array([0.057, r * math.cos(a), r * math.sin(a)])
                q = np.linspace(0, TAU, 5, endpoint=False)
                P = np.stack([np.zeros(5), 0.018 * np.cos(q), 0.018 * np.sin(q)], 1) + c
                R.add('rimdark', *fix_winding(P, np.tile([1.0, 0, 0], (5, 1)), [(0, 1, 2), (0, 2, 3), (0, 3, 4)]))
    return R


def caliper():
    """Static; sits at the front of the disc (towards -z)."""
    R = Rim('caliper')
    a = np.linspace(-0.55, 0.55, 9 if not Detail.lod else 4)
    grid = []
    for q in a:
        e = 1 - 0.22 * (abs(q) / 0.55) ** 4
        prof = [(0.02, 0.42), (0.145, 0.43), (0.17, 0.47), (0.17, 0.70 * e), (0.14, 0.80 * e), (-0.10, 0.80 * e), (-0.10, 0.6)]
        c, s = math.cos(math.pi + 0.25 + q), math.sin(math.pi + 0.25 + q)
        grid.append([(x, -r * s * 1.0, r * c) for x, r in prof])
    Q, N, T = grid_mesh(np.array(grid))
    m = Q[:, 1:].mean(0)
    if ((Q - np.array([0.03, m[0], m[1]])) * N).sum() < 0: N, T = -N, T[:, ::-1]
    R.add('caliper', Q, N, T)
    for i in (0, len(a) - 1):
        P = np.array(grid[i]); t = np.array([0, *(np.array(grid[i])[:, 1:].mean(0) - m)]); t /= np.linalg.norm(t)
        F = [(0, j, j + 1) for j in range(1, len(P) - 1)]
        R.add('caliper', *fix_winding(P, np.tile(t, (len(P), 1)), F))
    return R


ALL = [rim_steel, rim_phone, rim_mag, rim_multi, rim_five, rim_mesh, rim_turbine, rim_dish, rim_split, rim_mono, lambda: tyre('tyreA', 0.68), lambda: tyre('tyreB', 0.76), brake, caliper]


def build_all():
    from export import weld
    parts = {}
    for lod in (0, 1):
        Detail.lod = lod
        for fn in ALL:
            r = fn()
            m = Mesh(); m.parts[r.name] = r.p
            v = weld_fine(*m.merged(r.name))
            # cheap occlusion: deeper inside the barrel is darker
            P = v[0]
            rr = np.hypot(P[:, 1], P[:, 2])
            ao = np.ones(len(P))
            if r.name.startswith('rim'): ao = np.clip(0.25 + 0.75 * smooth(-0.35, 0.30, P[:, 0]), 0, 1)
            if r.name in ('brake', 'caliper'): ao[:] = 0.8
            parts[r.name + ('@1' if lod else '')] = (*v, ao)
    Detail.lod = 0
    return parts


def weld_fine(P, N, C, T, hull):
    from export import weld
    return weld(P, N, C, T, hull)
