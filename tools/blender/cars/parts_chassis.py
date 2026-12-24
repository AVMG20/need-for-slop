"""Tires, suspension and brakes."""
import numpy as np
from partkit import *

# ------------------------------------------------------------------------------------------------------------------- tires
# axis along x, the face at +x; radius of the tread R, half width w, radius of the rim r


def tyre(g, R, w, r, grooves=(), cls='tyre'):
    """Carcass with a soft shoulder; grooves: places across the tread."""
    s = R - r
    g.turn('tyreSide', [(w * 0.80, r - 0.004), (w * 0.90, r + 0.004), (w * 1.00, r + s * 0.40), (w * 0.985, r + s * 0.66), (w * 0.93, r + s * 0.86)], ax='x', n=44, crease=60)
    g.turn('tyreSide', [(-w * 0.93, r + s * 0.86), (-w * 0.985, r + s * 0.66), (-w * 1.00, r + s * 0.40), (-w * 0.90, r + 0.004), (-w * 0.80, r - 0.004)], ax='x', n=36, crease=60)
    pr = [(-w * 0.93, r + s * 0.86), (-w * 0.84, R - s * 0.045)]
    for x in sorted(grooves): pr += [(x - 0.006, R - 0.001), (x - 0.0045, R - 0.013), (x + 0.0045, R - 0.013), (x + 0.006, R - 0.001)]
    pr += [(w * 0.84, R - s * 0.045), (w * 0.93, r + s * 0.86)]
    g.turn(cls, pr, ax='x', n=44, crease=38)


def block(R, x0, x1, dz0, dz1, a0, a1, h=0.011):
    """Tread block between two places across and two angles, sheared from one edge to the other."""
    P = []
    for hh, k in ((0.0, 1.0), (h, 0.94)):
        for x, d in ((x0, dz0), (x1, dz1)):
            xm = (x0 + x1) / 2; am = (a0 + a1) / 2
            for a in (a0, a1):
                t = am + (a - am) * k + d; P.append((xm + (x - xm) * k, (R + hh) * math.cos(t), (R + hh) * math.sin(t)))
    P = np.array(P)
    F = [(4, 5, 7), (4, 7, 6), (0, 1, 5), (0, 5, 4), (2, 3, 7), (2, 7, 6), (0, 2, 6), (0, 6, 4), (1, 3, 7), (1, 7, 5)]
    c = P.mean(0) * [1, 0.9, 0.9]
    Q, N, T = [], [], []
    for f in F:
        n = np.cross(P[f[1]] - P[f[0]], P[f[2]] - P[f[0]]); n /= np.linalg.norm(n)
        if n @ (P[list(f)].mean(0) - c) < 0: n = -n
        T.append((len(Q), len(Q) + 1, len(Q) + 2)); Q += [P[i] for i in f]; N += [n] * 3
    return np.array(Q), np.array(N), np.array(T)


def letters(g, word, size, r, x, turns=2, cls='cream'):
    """A word on the sidewall, more than once around."""
    for k in range(turns):
        a0 = math.pi / 2 + TAU * k / turns
        g.text(cls, word, size, lambda p: (lambda a, q: np.stack([np.full(len(p), x), q * np.sin(a), q * np.cos(a)], 1))(a0 + p[:, 0] / r, r + p[:, 1]))


def barrel(g, w, r, cls='rim', lip=0.02):
    g.turn(cls, [(w * 0.84, r - 0.010), (w * 0.90, r + 0.006), (w * 0.94, r + 0.004), (w * 0.94, r - 0.006), (w * 0.80, r - lip), (w * 0.10, r - lip - 0.010)], ax='x', n=40, crease=50)
    g.turn('dark', [(w * 0.10, r - lip - 0.010), (-w * 0.9, r - lip - 0.004)], ax='x', n=28)
    g.turn('gap', [(-w * 0.3, r - lip), (-w * 0.3, 0)], ax='x', n=28)


def spoke_plate(g, cls, poly, h, x, dish=0.0, bevel=0.004, rot=0.0):
    """Outline (out, sideways) turned around the axle, face at x."""
    c, s = math.cos(rot), math.sin(rot)
    def warp(p): return np.stack([x + p[:, 2] - dish * (1 - np.hypot(p[:, 0], p[:, 1]) / 0.2) ** 2, p[:, 0] * c - p[:, 1] * s, p[:, 0] * s + p[:, 1] * c], 1)
    g.plate(cls, resample(np.asarray(poly, float), 0.035), h, bevel=bevel, warp=warp, back=False)


def nuts(a, grade, x, r=0.028, lock=False):
    if lock:                                    # one big centre nut
        a.geo('wlock', lambda g: (g.turn('accent', [(0, 0.030), (0.020, 0.030), (0.026, 0.024), (0.026, 0.014)], ax='x', n=6, crease=20), g.turn('billet', [(0.0, 0.040), (0.006, 0.040), (0.006, 0.028)], ax='x', n=20), g.turn('gap', [(0.020, 0.015), (0.020, 0)], ax='x', n=12)), at=(x, 0, 0))
    else:
        a.geo('wcap', lambda g: g.turn('dark', [(0, 0.018), (0.008, 0.016), (0.010, 0)], ax='x', n=16), at=(x, 0, 0))
        a.ring(HEX(), 5, r, (x - 0.002, 0, 0), 'x', 0.3, s=0.006)


def wheel_stock(a, grade):
    R, w, r = 0.300, 0.092, 0.192
    street = grade == 1
    a.geo('wt0', lambda g: tyre(g, R - 0.010, w, r, (-0.030, 0.030)))
    # square blocks: two shoulders and a zigzag in the middle
    def tread(g):
        st = TAU / 34
        g.add('tyre', *block(R - 0.011, -0.088, -0.038, 0.0, 0.02, 0, st * 0.72)); g.add('tyre', *block(R - 0.011, 0.038, 0.088, 0.02, 0.0, 0, st * 0.72)); g.add('tyre', *block(R - 0.011, -0.022, 0.022, 0.0, 0.06, st * 0.3, st * 1.05))
    t = piece('wtread0', tread)
    for i in range(34): a.put(t, rot=rotm('x', TAU * i / 34))
    a.geo(f'wname{street}', lambda g: letters(g, 'STREET' if street else 'FACTORY', 0.026, (R + r) / 2 + 0.002, w * 1.004, cls='tyre' if not street else 'cream'))
    if not street:                              # steel wheel
        def steel(g):
            barrel(g, w, r, 'steel')
            g.turn('steel', [(0.022, r - 0.022), (0.030, r - 0.050), (0.052, r - 0.085), (0.060, 0.080), (0.046, 0.062), (0.056, 0.040), (0.056, 0)], ax='x', n=36, crease=25)
            for i in range(10): g.turn('gap', [(0, 0.014), (0.002, 0.014), (0.002, 0)], (0.044, 0.125 * math.cos(TAU * i / 10), 0.125 * math.sin(TAU * i / 10)), aim((0.8, 0.6 * math.cos(TAU * i / 10), 0.6 * math.sin(TAU * i / 10))), 10)
        a.geo('wsteel', steel); nuts(a, 0, 0.056, 0.036)
    else:
        def five(g):
            barrel(g, w, r)
            g.turn('rim', [(0.040, 0.052), (0.062, 0.050), (0.064, 0.0)], ax='x', n=24)
        a.geo('wbarrel1', five)
        sp = lambda g: spoke_plate(g, 'rim', [(0.030, -0.030), (0.110, -0.020), (r - 0.012, -0.034), (r - 0.012, 0.034), (0.110, 0.020), (0.030, 0.030)], 0.026, 0.050, 0.0, 0.005)
        for i in range(5): a.geo('wspoke1', sp, rot=rotm('x', TAU * i / 5))
        nuts(a, 1, 0.064, 0.034)


def wheel_slick(a, grade):
    """Fat, smooth and soft, on a forged wheel with one nut."""
    R, w, r = 0.300, 0.148, 0.176
    def t(g):
        tyre(g, R, w, r)
        # wear marks and a painted ring
        g.turn('accent', [(w * 1.003, r + 0.078), (w * 0.994, r + 0.088)], ax='x', n=44)
    a.geo('wt1', t)
    def dots(g):
        for x in (-0.09, -0.045, 0, 0.045, 0.09): g.turn('gap', [(0, 0.0045), (0.001, 0.0045), (0.001, 0)], (x, R - 0.0002, 0), 'y', 6)
    for i in range(14): a.geo('wdots', dots, rot=rotm('x', TAU * i / 14))
    a.geo('wname2', lambda g: letters(g, 'SLICK', 0.034, r + 0.045, w * 1.004))
    def b(g): barrel(g, w, r, 'billet', 0.016); g.turn('rim', [(0.050, 0.048), (0.076, 0.044), (0.076, 0.0)], ax='x', n=24)
    a.geo('wbarrel2', b)
    if grade >= RACE:                           # thin forked spokes
        def fork(g):
            for s in (-1, 1): spoke_plate(g, 'rim', [(0.034, s * 0.002), (0.095, s * 0.004), (r - 0.012, s * 0.030), (r - 0.012, s * 0.046), (0.085, s * 0.018), (0.034, s * 0.016)][::s], 0.024, 0.062, 0.02, 0.004)
        for i in range(10): a.geo('wfork', fork, rot=rotm('x', TAU * i / 10), col={'rim': 'gold'} if grade == ELITE else {'rim': 'dark'})
        a.ring(CAP(), 20, r - 0.006, (w * 0.94 - 0.001, 0, 0), 'x', s=0.005)
    else:
        for i in range(7): a.geo('wspoke2', lambda g: spoke_plate(g, 'rim', [(0.034, -0.020), (0.100, -0.012), (r - 0.012, -0.020), (r - 0.012, 0.020), (0.100, 0.012), (0.034, 0.020)], 0.026, 0.062, 0.02, 0.005), rot=rotm('x', TAU * i / 7))
    nuts(a, grade, 0.076, lock=True)


def wheel_hard(a, grade):
    """Tall and narrow with hardly any rubber, long grooves and a closed face."""
    R, w, r = 0.315, 0.066, 0.258
    gr = (-0.034, 0.0, 0.034)
    a.geo('wt2', lambda g: tyre(g, R, w, r, gr))
    def cut(g):
        for x0, x1, d in ((-0.060, -0.042, 0.05), (0.042, 0.060, -0.05)):
            P = np.array([(x0, *((R - 0.0002) * np.array([math.cos(q), math.sin(q)]))) for q in (0, 0.014)] + [(x1, *((R - 0.0002) * np.array([math.cos(q + d), math.sin(q + d)]))) for q in (0.014, 0)])
            g.add('gap', P, np.tile(unit([0, 1, 0]), (4, 1)), [(0, 1, 2), (0, 2, 3)])
    for i in range(30): a.geo('wcut', cut, rot=rotm('x', TAU * i / 30))
    a.geo('wname3', lambda g: letters(g, 'SPEED', 0.022, (R + r) / 2 + 0.002, w * 1.004, 3))
    a.geo('wbarrel3', lambda g: barrel(g, w, r, 'billet', 0.010))
    x = 0.050
    if grade >= RACE:                           # turbofan: a disc of curved blades
        def disc(g):
            g.turn('rim', [(x - 0.012, r - 0.006), (x + 0.004, r - 0.012), (x + 0.004, r - 0.040), (x - 0.004, r - 0.046)], ax='x', n=44)
            g.turn('dark', [(x - 0.004, r - 0.046), (x - 0.004, 0.060)], ax='x', n=36)
            g.turn('rim', [(x - 0.004, 0.080), (x + 0.010, 0.074), (x + 0.018, 0.046), (x + 0.018, 0)], ax='x', n=30)
        a.geo('wfan', disc, col={'rim': 'carbon', 'dark': 'gap'} if grade == ELITE else {'rim': 'accent'})
        def blade(g):
            P = []
            for t in np.linspace(0, 1, 6):
                q = 0.070 + (r - 0.112) * t; a0 = 0.55 * t * t
                P.append([(x - 0.002 + 0.014 * k * (1 - 0.35 * t), q * math.cos(a0 + 0.045 * k), q * math.sin(a0 + 0.045 * k)) for k in (0, 1)])
            g.sheet('rim', np.array(P), 0.004)
        for i in range(24): a.geo('wblade', blade, rot=rotm('x', TAU * i / 24), col={'rim': 'billet'})
        a.ring(CAP(), 12, r - 0.024, (x + 0.004, 0, 0), 'x', s=0.0055, col={'billet': 'gold'} if grade == ELITE else None)
    else:
        for i in range(12): a.geo('wspoke3', lambda g: spoke_plate(g, 'rim', [(0.034, -0.013), (0.120, -0.008), (r - 0.010, -0.014), (r - 0.010, 0.014), (0.120, 0.008), (0.034, 0.013)], 0.022, 0.040, 0.0, 0.004), rot=rotm('x', TAU * i / 12))
        a.geo('whub3', lambda g: g.turn('rim', [(0.030, 0.052), (0.052, 0.048), (0.052, 0)], ax='x', n=24))
    if grade >= RACE: nuts(a, grade, x + 0.018, lock=True)
    else: nuts(a, grade, 0.052, 0.033)


def tires():
    def m(name, fn, grade, R, w):
        def b(whole):
            one = asm(name + 'w', lambda a: fn(a, grade))
            # one on its side as a pedestal, one standing in front of it, one leaning at the back
            lie = rotm('z', math.pi / 2)
            whole.put(one, (-0.16, w, 0.10), rotm('y', 0.5) @ lie)
            whole.put(one, (-0.20, w * 3 + 0.004, 0.12), rotm('y', 1.7) @ lie)
            whole.put(one, (0.20, R + 0.001, -0.10), rotm('y', 1.02) @ rotm('x', 0.35))
            def chock(g):
                for s in (-1, 1): g.plate('dark', [(0.05, 0), (0.17, 0), (0.17, 0.05)], 0.06, bevel=0.004, rot=rotm('y', 0 if s > 0 else math.pi))
            whole.geo('wchock', chock, at=(0.20, 0, -0.10), rot=rotm('y', 1.02 + math.pi / 2))
        model(name, b, 0.0)
    m('stock', wheel_stock, 0, 0.300, 0.092); m('street', wheel_stock, 1, 0.300, 0.092)
    for g in (2, 3, 4): m(f'slick{g}', wheel_slick, g, 0.300, 0.148); m(f'hard{g}', wheel_hard, g, 0.315, 0.066)


# -------------------------------------------------------------------------------------------------------------- suspension
def spring(g, cls, y0, y1, r, wire, coils, r1=None):
    """Wound wire with flat ends."""
    n = int(coils * 15)
    t = np.linspace(0, 1, n)
    y = y0 + wire + (y1 - y0 - 2 * wire) * (t - 0.075 * np.sin(TAU * t) * 1.6)
    rr = r + ((r1 or r) - r) * np.sin(math.pi * t)
    a = TAU * coils * t
    g.tube(cls, np.stack([rr * np.cos(a), y, rr * np.sin(a)], 1), wire, 8)


def threads(y0, y1, r, n):
    q = [(y0, r)]
    for i in range(n):
        y = y0 + (y1 - y0) * (i + 0.5) / n; h = (y1 - y0) / n
        q += [(y - h * 0.36, r), (y - h * 0.10, r - 0.004), (y + h * 0.10, r - 0.004), (y + h * 0.36, r)]
    return q + [(y1, r)]


def collar(g):
    """Ring nut with notches, inner radius 0.036, stands on y = 0."""
    g.turn('accent', [(0, 0.036), (0, 0.056), (0.012, 0.056), (0.012, 0.036)], n=24)
    for i in range(8): g.box('gap', (0.010, 0.0125, 0.006), (0.0545 * math.cos(TAU * i / 8), 0.006, 0.0545 * math.sin(TAU * i / 8)), rot=rotm('y', -TAU * i / 8), seg=0)


def eye(g):
    """Lower eye with a bolt through it, centre at 0."""
    g.turn('steel', [(-0.020, 0), (-0.020, 0.028), (0.020, 0.028), (0.020, 0)], ax='z', n=20)
    g.turn('rubber', [(-0.024, 0), (-0.024, 0.019), (0.024, 0.019), (0.024, 0)], ax='z', n=14)
    g.turn('billet', [(-0.050, 0), (-0.050, 0.010), (-0.040, 0.010), (-0.040, 0.007), (0.050, 0.007), (0.050, 0)], ax='z', n=8)


def strut(a, grade):
    """What the factory fits: a pressed strut with a big soft spring."""
    st = grade == 1
    def body(g):
        g.turn('black', [(0.020, 0), (0.020, 0.028), (0.030, 0.034), (0.330, 0.034), (0.345, 0.028), (0.345, 0.014)], n=20)
        g.turn('black', [(0.215, 0.036), (0.200, 0.060), (0.205, 0.088), (0.216, 0.092), (0.222, 0.088), (0.214, 0.060), (0.232, 0.034)], n=30)
        for s in (-1, 1): g.plate('steel', rpoly([(-0.034, 0.015, 0.008), (0.060, 0.015, 0.008), (0.060, 0.140, 0.008), (-0.034, 0.140, 0.008)], 1), 0.006, (0, 0, s * 0.030), bevel=0.001)
        for y in (0.045, 0.110): g.turn('steel', [(-0.044, 0), (-0.044, 0.011), (-0.034, 0.011), (-0.034, 0.007), (0.040, 0.007), (0.040, 0.011), (0.048, 0.011), (0.048, 0)], (0.046, y, 0), 'z', 6)
        g.turn('billet', [(0.340, 0.010), (0.560, 0.010)], n=10)
        g.turn('rubber', [(0.400, 0.018), (0.408, 0.030), (0.420, 0.020), (0.432, 0.030), (0.444, 0.020), (0.456, 0.030), (0.468, 0.020), (0.480, 0.030), (0.505, 0.030)], n=16, crease=70)
        g.turn('black', [(0.488, 0.030), (0.486, 0.086), (0.494, 0.092), (0.504, 0.088), (0.508, 0.060)], n=30)
        g.turn('rubber', [(0.500, 0.074), (0.512, 0.076, 0.006), (0.530, 0.050), (0.534, 0.0)], n=24)
        g.turn('steel', [(0.530, 0.034), (0.538, 0.034), (0.540, 0.014), (0.560, 0.014), (0.560, 0)], n=12)
        for i in range(3): g.turn('steel', [(0.515, 0.006), (0.552, 0.006), (0.552, 0)], (0.060 * math.cos(TAU * i / 3), 0, 0.060 * math.sin(TAU * i / 3)), n=8)
    a.geo('sstrut', body, col={'black': 'iron'} if not st else {'black': 'steel'})
    a.geo('sspring0', lambda g: spring(g, 'spring', 0.218, 0.490, 0.076, 0.0115, 4.6, 0.084), col={'spring': 'dark'} if not st else {'spring': 'paint'})


def coilover(a, grade, y0, top, coils, wire, r, kind):
    """Threaded body, spring between two collars, plate or eye on top."""
    race = grade >= RACE
    perch = top - {'track': 0.285, 'drift': 0.400}[kind]
    def body(g):
        g.turn('billet', [(y0, 0.022), (y0 + 0.012, 0.034)] + threads(y0 + 0.02, perch + 0.075, 0.036, 11 if kind == 'track' else 10) + [(perch + 0.080, 0.030), (perch + 0.088, 0.013)], n=22, crease=25)
        g.turn('steel', [(perch + 0.080, 0.010), (top, 0.010)], n=10)
        g.turn('rubber', [(top - 0.095, 0.013), (top - 0.088, 0.024), (top - 0.07, 0.018), (top - 0.055, 0.026), (top - 0.045, 0.026)], n=14, crease=70)
    a.geo(f'sbody{kind}', body, col={'billet': 'gold'} if grade == ELITE else {'billet': 'steel'} if not race else None)
    a.geo('seye', eye, at=(0, y0 - 0.010, 0), rot=rotm('y', math.pi / 2))
    for d in (0, 0.0145): a.geo('scollar', collar, at=(0, perch - 0.030 + d, 0), rot=rotm('y', d * 40), col={'accent': 'steel'} if d == 0 else None)
    hat = top - 0.040
    a.geo('sseat', lambda g: g.turn('accent', [(0, 0.020), (-0.002, 0.056), (-0.002, 0.070), (0.010, 0.070), (0.016, 0.052), (0.034, 0.024), (0.034, 0.012)], n=26), at=(0, hat, 0), col={'accent': 'billet'} if race else {'accent': 'dark'})
    lo = perch - 0.003
    if kind == 'drift':                         # a small helper spring under the long one
        a.geo('shelp', lambda g: spring(g, 'billet', 0, 0.062, r, wire * 0.55, 2.7), at=(0, lo, 0))
        a.geo('sdiv', lambda g: g.turn('accent2', [(0, 0.040), (0, 0.080), (0.010, 0.080), (0.010, 0.040)], n=26), at=(0, lo + 0.062, 0))
        lo += 0.072
    a.geo(f'sspring{kind}', lambda g: spring(g, 'spring', 0, hat - lo, r, wire, coils), at=(0, lo, 0))
    if kind == 'track':                         # camber plate with slots
        def plate_(g):
            tri = rpoly([(-0.085, -0.055, 0.02), (0.085, -0.055, 0.02), (0.095, 0.0, 0.03), (0.050, 0.075, 0.02), (-0.050, 0.075, 0.02), (-0.095, 0.0, 0.03)], 3)
            sl = lambda x: rpoly([(x - 0.007, -0.030, 0.006), (x + 0.007, -0.030, 0.006), (x + 0.007, 0.030, 0.006), (x - 0.007, 0.030, 0.006)], 2)
            g.plate('billet', tri, 0.012, rot=FLAT, holes=[sl(-0.055), sl(0.055)], bevel=0.002)
            g.turn('accent', [(0.006, 0.034), (0.016, 0.034), (0.016, 0.022), (0.008, 0.018)], n=20)
            g.ball('steel', 0.034, (0, 0.010, 0), nu=14, nv=8)
            g.turn('steel', [(0.02, 0.012), (0.034, 0.012), (0.034, 0.008), (0.044, 0.008), (0.044, 0)], n=6)
        a.geo('scamber', plate_, at=(0, top - 0.002, 0), col=None if race else {'billet': 'steel'})
        for s in (-1, 1): a.put(CAP(), (s * 0.055, top + 0.004, 0.012), s=0.010, col={'billet': 'accent'})
    else:
        a.put('seye', (0, top + 0.022, 0), rotm('y', math.pi / 2)); a.geo('stop', lambda g: g.turn('steel', [(0, 0.010), (0.004, 0.016), (0.012, 0.016), (0.012, 0)], n=10), at=(0, top - 0.008, 0))


def reservoir(a, at, foot, grade, tag):
    """A gas bottle for the oil, on a hose."""
    def f(g):
        g.turn('billet', [(0, 0.012), (0, 0.030, 0.004), (0.150, 0.030), (0.158, 0.026), (0.158, 0)], n=20)
        g.turn('accent', [(0.150, 0.0305), (0.150, 0.033), (0.176, 0.033), (0.182, 0.028), (0.182, 0)], n=20)
        g.turn('dark', [(0.182, 0.018), (0.196, 0.016), (0.196, 0)], n=8, crease=20)
        for y in (0.045, 0.110): g.turn('dark', [(y, 0.0305), (y, 0.0325), (y + 0.012, 0.0325), (y + 0.012, 0.0305)], n=20)
    a.geo('sres', f, at=at, col={'billet': 'gold'} if grade == ELITE else None)
    p = np.asarray(at, float)
    line(a, 'sline' + tag, [p + [0, 0.0, 0], p + [0, -0.035, 0.0], (p + foot) / 2 + [0, -0.070, -0.02], np.asarray(foot) + [0.045, -0.01, 0], foot], 0.0085, 'braid', n=20)


def bench(a, w, d, eyes):
    def f(g):
        g.plate('dark', rpoly([(-w, -d, 0.03), (w, -d, 0.03), (w, d, 0.03), (-w, d, 0.03)], 2), 0.016, (0, 0.008, 0), FLAT)
        for x, y, z in eyes:
            for s in (-1, 1): g.plate('dark', rpoly([(-0.030, 0), (0.030, 0), (0.018, y + 0.018, 0.016), (-0.018, y + 0.018, 0.016)], 2), 0.010, (x + s * 0.032, 0.014, z), SIDE, bevel=0.002)
    a.geo(f'sbench{w}{len(eyes)}', f)


def joint(g):
    """Rose joint at 0 on a threaded shank along +y."""
    g.turn('steel', [(-0.011, 0.014), (-0.011, 0.026), (0.011, 0.026), (0.011, 0.014)], ax='z', n=18)
    g.ball('billet', 0.032, nu=12, nv=8)
    g.turn('steel', [(0.022, 0.011), (0.070, 0.009)], n=10)
    g.turn('accent', [(0.050, 0.017), (0.064, 0.017), (0.064, 0.008)], n=6, crease=20)


def suspension():
    def stock(grade):
        def b(a):
            one = asm(f'sone{grade}', lambda q: strut(q, grade))
            for x, z, y in ((0.17, 0.06, 0.5), (-0.17, -0.06, 0.3)):
                a.put(one, (x, 0.016, z), rotm('y', y), 1.22)
            bench(a, 0.34, 0.24, [])
        return b
    def track(grade):
        def b(a):
            one = asm(f'strk{grade}', lambda q: coilover(q, grade, 0.055, 0.470, 3.9, 0.0160, 0.062, 'track'))
            xs = (0.20, -0.20)
            for x in xs: a.put(one, (x, 0.012, 0), s=1.18)
            bench(a, 0.36, 0.17, [(x, 0.045, 0) for x in xs])
            # brace between the two towers
            y = 0.012 + 0.470 * 1.18 + 0.030
            def brace(g):
                g.tube('accent', bend([(0.160, y, 0.05), (0.125, y + 0.030, 0.05), (-0.125, y + 0.030, 0.05), (-0.160, y, 0.05)], 0.05, 5), 0.0165, 12)
                for s in (-1, 1): g.box('accent', (0.060, 0.010, 0.060), (s * 0.170, y - 0.014, 0.05), 0.003)
            a.geo('sbrace', brace, col={'accent': 'carbon'} if grade == ELITE else None)
            if grade >= RACE:
                for x in xs: reservoir(a, (x - 0.105, 0.170, -0.075), (x - 0.035, 0.120, -0.01), grade, f't{x}')
                for x in xs: a.geo('sclip', lambda g: g.box('dark', (0.075, 0.014, 0.014), rot=rotm('y', -0.7), seg=0), at=(x - 0.062, 0.235, -0.045))
        return b
    def drift(grade):
        def b(a):
            one = asm(f'sdrf{grade}', lambda q: coilover(q, grade, 0.055, 0.590, 4.9, 0.0165, 0.066, 'drift'))
            tilt, at2 = rotm('z', 0.13), ((0.22, 0.10), (-0.10, -0.02))
            for x, z in at2: a.put(one, (x, 0.016, z), tilt, 1.14)
            bench(a, 0.38, 0.25, [(x - 0.005, 0.045, z) for x, z in at2])
            # long adjustable arms lying in front
            def arm(q):
                q.geo('sarm', lambda g: (g.turn('accent', [(0, 0.012), (0.012, 0.019), (0.270, 0.019), (0.282, 0.012), (0.282, 0)], n=16), g.turn('dark', [(0.10, 0.0195), (0.18, 0.0195)], n=16)))
                q.geo('sjoint', joint, at=(0, -0.052, 0)); q.put('sjoint', (0, 0.334, 0), rotm('x', math.pi) )
            A = asm('sarma', arm)
            a.put(A, (0.20, 0.045, -0.200), aim((-1, 0, 0.02)), 1.0)
            a.put(A, (0.24, 0.045, -0.120), aim((-1, 0, 0.10)), 1.0)
            # knuckle with a lot of steering angle
            def knuckle(g):
                g.plate('alu', rpoly([(-0.050, -0.10, 0.02), (0.050, -0.10, 0.02), (0.065, 0.02, 0.03), (0.030, 0.150, 0.02), (-0.030, 0.150, 0.02), (-0.065, 0.02, 0.03)], 3), 0.036, holes=[circle((0, 0), 0.034, 20)], bevel=0.005)
                g.turn('billet', [(-0.030, 0.034), (-0.030, 0.052), (0.040, 0.052), (0.040, 0.034)], ax='z', n=24)
                g.box('alu', (0.150, 0.030, 0.026), (0.110, -0.060, 0), 0.006, rotm('z', -0.25))
            a.geo('sknuckle', knuckle, at=(-0.37, 0.150, -0.08), rot=rotm('y', -0.45) @ rotm('x', 0.14), col={'alu': 'accent'} if grade == ELITE else {'alu': 'billet'} if grade == RACE else None)
            a.ring(CAP(), 5, 0.043, (-0.37, 0.150, -0.08) + rotm('y', -0.45) @ rotm('x', 0.14) @ np.array([0, 0, -0.030]), rotm('y', -0.45) @ rotm('x', 0.14) @ AX['-z'], s=0.007)
            if grade >= RACE:
                for x, z in at2: reservoir(a, (x + 0.095, 0.250, z - 0.06), (x + 0.035, 0.130, z - 0.02), grade, f'd{x}')
                for x, z in at2: a.geo('sclip', lambda g: g.box('dark', (0.075, 0.014, 0.014), rot=rotm('y', -0.7), seg=0), at=(x + 0.045, 0.315, z - 0.030), rot=rotm('y', 1.4))
        return b
    model('stock', stock(0), 0.1); model('street', stock(1), 0.1)
    for g in (2, 3, 4): model(f'track{g}', track(g), 0.30); model(f'drift{g}', drift(g), 0.15)


# ------------------------------------------------------------------------------------------------------------------ brakes
# the disc turns around z, its face to the front


def rotor(name, R, holes, slots, cls='disc', t=0.034, hat=0.42, vanes=36):
    """Two rings with vanes between them, drilled and slotted."""
    ri = R * 0.60
    def f(a):
        def face(g):
            hs = [circle((0, 0), ri, 36)]
            for k, (n, rr, rad, ph) in enumerate(holes): hs += [circle((R * rr * math.cos(TAU * (i + ph) / n), R * rr * math.sin(TAU * (i + ph) / n)), rad, 6) for i in range(n)]
            g.plate(cls, circle((0, 0), R, 56), t * 0.34, (0, 0, -t * 0.33), holes=hs, bevel=0.0015, edge='steel' if cls == 'disc' else None)
            if slots:
                for i in range(slots):
                    p = np.array([(q * math.cos(b + TAU * i / slots), q * math.sin(b + TAU * i / slots)) for q, b in ((R * 0.66, 0), (R * 0.80, 0.11), (R * 0.95, 0.17))])
                    d = np.gradient(p, axis=0); d /= np.linalg.norm(d, axis=1, keepdims=True); nn = np.stack([-d[:, 1], d[:, 0]], 1) * 0.0032
                    o = np.concatenate([p + nn, (p - nn)[::-1]]); z = -t * 0.5 - 0.0006
                    g.add('gap', np.c_[o, np.full(6, z)], np.tile([0, 0, -1.0], (6, 1)), [(0, 1, 4), (0, 4, 5), (1, 2, 3), (1, 3, 4)])
        a.geo(name + 'f', face)
        a.geo(name + 'b', lambda g: g.turn(cls, [(t * 0.16, R), (t * 0.5, R), (t * 0.5, ri)], ax='z', n=40))
        a.geo(name + 'c', lambda g: g.turn('gap', [(-t * 0.2, R * 0.93), (t * 0.2, R * 0.93)], ax='z', n=40))
        for i in range(vanes): a.geo(name + 'v', lambda g: g.box(cls, (0.005, R * 0.08, t * 0.40), (0, R * 0.955, 0), seg=0), rot=rotm('z', TAU * i / vanes) )
    return asm(name, f)


def hub(a, at, spin, grade, r, cls, bob=0, col=None):
    """The bell in the middle with studs, and floating bobbins on the good ones."""
    def f(g):
        g.turn(cls, [(-0.004, r * 1.02), (-0.004, r * 0.99), (0.004, r * 0.80), (0.046, r * 0.76, 0.010), (0.052, r * 0.50), (0.052, 0.034), (0.030, 0.032), (0.030, 0)], ax='-z', n=32, crease=28)
    a.geo(f'bhat{r:.3f}', f, at=at, group=spin, col=col)
    a.ring(CAP() if grade >= RACE else HEX(), 5, r * 0.60, np.asarray(at) - [0, 0, 0.050], '-z', 0.3, s=0.010, group=spin, col={'billet': 'steel'})
    if bob:
        def bb(g): g.turn('steel', [(0, 0.012), (0.006, 0.012), (0.006, 0.006), (0.004, 0.0)], ax='-z', n=12)
        for i in range(bob): a.geo('bbob', bb, at=np.asarray(at) + [r * 1.06 * math.cos(TAU * i / bob), r * 1.06 * math.sin(TAU * i / bob), -0.017], group=spin, col={'steel': 'gold'} if grade == ELITE else None)


def caliper(name, R, w, span, pots, cls='accent', depth=0.105, h=0.46, bridge=True):
    """Fixed caliper over the edge of a disc of radius R, in the middle at angle 0 (+x). Pistons show through the window."""
    r0, r1 = R * (1 - h), R * 1.10
    def f(a):
        def half(g):
            t = np.linspace(-span, span, 13)
            wob = lambda q: 1 + 0.018 * math.cos(q / span * math.pi * pots)
            out = [(r1 * wob(q) * (1 - 0.10 * (abs(q) / span) ** 4) * math.cos(q), r1 * wob(q) * (1 - 0.10 * (abs(q) / span) ** 4) * math.sin(q)) for q in t]
            inn = [(r0 * math.cos(q), r0 * math.sin(q)) for q in t[::-1] * 0.94]
            g.plate(cls, out + inn, w, (0, 0, -(depth / 2 - w / 2)), bevel=0.008)
            for i in range(pots):               # round lands over the pistons
                q = (i - (pots - 1) / 2) * span * 1.72 / pots; rr = (r0 + r1) / 2 * 0.985
                g.turn(cls, [(0, 0.030), (0.007, 0.028), (0.007, 0.020), (0.004, 0.018), (0.004, 0)], (rr * math.cos(q), rr * math.sin(q), -depth / 2), '-z', 18)
        a.geo(name + 'h', half); a.put(name + 'h', rot=rotm('x', math.pi) )
        def mid(g):
            z = depth - w * 1.2
            for q in ((-span * 0.90, span * 0.90) if not bridge else (-span * 0.90, 0, span * 0.90)):
                g.box(cls, (R * 0.13, 0.026, z), (R * 1.055 * math.cos(q), R * 1.055 * math.sin(q), 0), 0.004, rotm('z', q))
            for s in (-1, 1):                   # pads
                t = np.linspace(-span * 0.72, span * 0.72, 7)
                g.plate('pad', [(R * 1.02 * math.cos(q), R * 1.02 * math.sin(q)) for q in t] + [(R * 0.66 * math.cos(q), R * 0.66 * math.sin(q)) for q in t[::-1]], 0.012, (0, 0, s * 0.0245), bevel=0.001)
            g.tube('steel', [(R * 1.09 * math.cos(-span * .5), R * 1.09 * math.sin(-span * .5), 0), (R * 1.09 * math.cos(span * .5), R * 1.09 * math.sin(span * .5), 0)], 0.005, 6)
        a.geo(name + 'm', mid)
    return asm(name, f)


def post(a, H, z, w=0.17):
    """Stand with an axle stub."""
    def f(g):
        g.plate('dark', rpoly([(-w, -0.14, 0.03), (w, -0.14, 0.03), (w, 0.16, 0.03), (-w, 0.16, 0.03)], 2), 0.016, (0, 0.008, z), FLAT)
        for s in (-1, 1): g.box('dark', (0.024, H + 0.02, 0.040), (s * 0.055, H / 2, z), 0.004, rotm('z', s * 0.12), 0)
        g.turn('steel', [(0, 0.045), (0.06, 0.045), (0.06, 0.024), (0.14, 0.024)], (0, H, z + 0.03), '-z', 18)
    a.geo(f'bpost{H:.2f}', f)


def brakes():
    def plain(grade):
        def b(a):
            R, H = 0.225, 0.262
            C = (0, H, 0)
            k = a.spin(C, (0, 0, 1), 0.4)
            a.put(rotor('br0', R, [], 0), C, group=k, col={'disc': 'iron'} if not grade else None)
            def slot(g): g.plate('gap', [(R * 0.66, -0.0032), (R * 0.95, 0.030), (R * 0.95, 0.0364), (R * 0.66, 0.0032)], 0.001, (0, 0, -0.0175), bevel=0.0002)
            for i in range(8 if grade else 0): a.geo('bslot', slot, at=C, rot=rotm('z', TAU * i / 8), group=k)
            hub(a, C, k, grade, R * 0.60, 'iron', col=None if grade else {'iron': 'rust'})
            post(a, H, 0.085)
            # sliding caliper with one piston
            def cal(g):
                t = np.linspace(-0.36, 0.36, 9)
                arc = lambda r, q: [(r * math.cos(x), r * math.sin(x)) for x in q]
                g.plate('iron', arc(R * 1.10, t) + arc(R * 0.66, t[::-1] * 0.8), 0.030, (0, 0, -0.044), holes=[rpoly([(R * 0.80, -0.035, 0.008), (R * 0.95, -0.035, 0.008), (R * 0.95, 0.035, 0.008), (R * 0.80, 0.035, 0.008)], 2)], bevel=0.007)
                g.plate('iron', arc(R * 1.12, t * 0.8) + arc(R * 1.02, t[::-1] * 0.8), 0.100, (0, 0, 0.006), bevel=0.006)
                g.turn('iron', [(0.022, 0), (0.022, 0.044), (0.075, 0.042, 0.008), (0.082, 0.030), (0.082, 0)], (R * 0.86, 0, 0), 'z', 20)
                for s in (-1, 1):
                    q = s * 0.46; c = (R * 0.98 * math.cos(q), R * 0.98 * math.sin(q))
                    g.box('iron', (0.050, 0.034, 0.024), (*c, 0.030), 0.004, rotm('z', q))
                    g.turn('steel', [(-0.05, 0), (-0.05, 0.011), (-0.04, 0.011), (-0.04, 0.007), (0.030, 0.007)], (*c, 0), 'z', 8)
                    g.turn('rubber', [(-0.036, 0.010), (-0.030, 0.013), (-0.024, 0.010), (-0.018, 0.013), (-0.012, 0.010)], (*c, 0), 'z', 10, 70)
                g.plate('pad', arc(R * 1.0, t * 0.7) + arc(R * 0.70, t[::-1] * 0.7), 0.010, (0, 0, -0.023), bevel=0.001)
            R3 = rotm('z', 0.55)
            a.geo('bcal0', cal, at=C, rot=R3, col=None if not grade else {'iron': 'paint'})
            q = np.array(C) + R3 @ np.array([R * 0.86, 0, 0.06])
            line(a, 'bhose0', [q + [0.02, 0.03, 0], q + [0.05, 0.07, 0.01], q + [0.10, 0.02, 0.05], q + [0.10, -0.12, 0.08], (0.22, 0.02, 0.17)], 0.009, 'hose', ends=(True, False), n=18)
        return b
    def disc(grade):
        """Huge, drilled and slotted, with a long caliper in the colour of the grade."""
        def b(a):
            R, H, race = 0.300, 0.345, grade >= RACE
            C = (0, H, 0)
            k = a.spin(C, (0, 0, 1), 0.4)
            n = 14
            a.put(rotor('brbig', R, [(n, 0.70, 0.0058, 0.1), (n, 0.79, 0.0058, 0.36), (n, 0.88, 0.0058, 0.62)], n, vanes=44), C, group=k)
            hub(a, C, k, grade, R * 0.58, 'black', 10 if race else 0, None if not race else {'black': 'gold'} if grade == ELITE else {'black': 'billet'})
            post(a, H, 0.095, 0.20)
            pots = {2: 2, 3: 3, 4: 4}[grade]
            q = rotm('z', 0.62)
            a.put(caliper(f'bcal{grade}', R, 0.036, 0.20 + 0.105 * pots, pots, 'bottle'), C, q)
            if grade == ELITE: a.put(asm(f'bcal{grade}', None), C, rotm('z', 0.62 + math.pi))
            sp = 0.20 + 0.105 * pots
            u = lambda ang, r, z: np.array(C) + r * np.array([math.cos(ang), math.sin(ang), 0]) + [0, 0, z]
            for sg in (-1, 1): a.put(bolt(grade), u(0.62 + sg * sp * 0.92, R * 1.02, -0.053), '-z', 0.010, col={'billet': 'gold'} if grade == ELITE else None)
            line(a, f'bhose{grade}', [u(0.62 + sp, R * 0.98, 0.03), u(0.62 + sp + 0.10, R * 1.10, 0.05), u(0.62 + sp * 0.6, R * 1.32, 0.09), u(0.0, R * 1.22, 0.12), (R * 1.05, 0.02, 0.18)], 0.009, 'braid' if race else 'hose', ends=(True, False), n=22)
        return b
    def ceramic(grade):
        """Small, dark and full of holes, with a caliper that is mostly air."""
        def b(a):
            R, H, race = 0.215, 0.262, grade >= RACE
            C = (0, H, -0.02)
            k = a.spin(C, (0, 0, 1), 0.4)
            n = 16
            a.put(rotor('brcer', R, [(n, 0.69, 0.0072, 0.0), (n, 0.80, 0.0072, 0.33), (n, 0.91, 0.0072, 0.66)], 0, 'ceramic', 0.030, vanes=30), C, group=k)
            def spider(g):                      # open star instead of a bell
                g.turn('accent', [(0.010, 0.052), (0.040, 0.050), (0.044, 0.044), (0.044, 0.030), (0.024, 0.028), (0.024, 0)], ax='-z', n=24)
                for i in range(8):
                    q = TAU * i / 8
                    g.plate('accent', rpoly([(0.040, -0.016), (R * 0.66, -0.009, 0.004), (R * 0.66, 0.009, 0.004), (0.040, 0.016)], 2), 0.014, (0, 0, -0.018), rotm('z', q), bevel=0.003)
            a.geo('bspider', spider, at=C, group=k)
            def bb(g): g.turn('steel', [(0, 0.012), (0.006, 0.012), (0.006, 0.006), (0.004, 0.0)], ax='-z', n=12)
            for i in range(8): a.geo('bbob', bb, at=np.array(C) + [R * 0.635 * math.cos(TAU * i / 8), R * 0.635 * math.sin(TAU * i / 8), -0.024], group=k, col={'steel': 'gold'} if grade == ELITE else None)
            a.ring(CAP(), 5, 0.038, np.array(C) - [0, 0, 0.043], '-z', 0.3, s=0.007, group=k)
            post(a, H, 0.075)
            q = rotm('z', 0.62)
            a.put(caliper('bcalc', R, 0.026, 0.50, 2, 'billet', 0.088, 0.36, False), C, q, col={'billet': 'dark'} if grade == SPORT else {'billet': 'carbon'} if grade == ELITE else None)
            u = lambda ang, r, z: np.array(C) + r * np.array([math.cos(ang), math.sin(ang), 0]) + [0, 0, z]
            line(a, 'bhosec', [u(1.12, R * 1.02, 0.02), u(1.15, R * 1.25, 0.04), u(0.75, R * 1.50, 0.08), u(0.1, R * 1.38, 0.12), (R * 1.2, 0.02, 0.17)], 0.008, 'braid' if race else 'hose', ends=(True, False), n=20)
            # a second one leaning against the stand
            lean = rotm('y', -0.55) @ rotm('x', 0.38)
            a.put(asm('brcer', None), (-0.33, R * 0.94, 0.03), lean, 1.0); a.put('bspider', (-0.33, R * 0.94, 0.03), lean)
        return b
    def m(name, fn, s, yaw=-0.12):
        def b(whole):
            a = Asm(); fn(a); whole.put(a, s=s)
        model(name, b, yaw)
    m('stock', plain(0), 1.35); m('street', plain(1), 1.35)
    for g in (2, 3, 4): m(f'disc{g}', disc(g), 1.18); m(f'ceramic{g}', ceramic(g), 1.30)
