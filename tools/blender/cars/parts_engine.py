"""The engines: straight four and six, V8 and V12 out of one set of parts, each as factory, street, light and big version.
Crank along z, pulleys at the front (-z), exhaust to the right (+x) and on a V also to the left."""
import numpy as np
from partkit import *
from wheels import offset_flat

LAY = {  # cylinders per bank, distance between them, half the angle between the banks, height of the head above the crank
    'i4': (4, 0.118, 0.0, 0.205), 'i6': (6, 0.092, 0.0, 0.205), 'v8': (4, 0.122, math.radians(45), 0.205), 'v12': (6, 0.092, math.radians(33), 0.215)}
YC = 0.205                                      # height of the crank
HX, HY = 0.076, 0.088                           # half width and height of a head
LOG = {'heat3': 'iron', 'heat2': 'iron', 'heat1': 'iron', 'heat0': 'iron'}


class Lay:
    def __init__(s, id):
        s.id = id; s.n, s.p, s.h, s.dk = LAY[id]
        s.vee = s.h > 0
        s.L = s.n * s.p + 0.02                  # length of the block
        s.R = rotm('z', -s.h)                   # a bank leans to the right
        s.O = np.array([0, YC, 0]) + s.R @ np.array([0, s.dk, 0])
        s.z = [(i - (s.n - 1) / 2) * s.p for i in range(s.n)]
        s.zf = -s.L / 2                         # front of the block

    def at(s, x, y, z=0.0): return s.O + s.R @ np.array([x, y, z])


# ------------------------------------------------------------------------------------------------------------------- block
def block(a, e, trim, grade):
    col = {0: None, 1: None}.get(grade, {'iron': 'alu'} if trim == 'light' else {'iron': 'accent2'} if grade < RACE else {'iron': 'dark'})
    k = e.R @ np.array([1.0, 0, 0]); up = e.R @ np.array([0, 1.0, 0]); O = e.O - [0, YC, 0]
    if e.vee:
        ro, ri = O + k * HX, O - k * HX
        lo = ro - up * 0.105
        right = [(0.092, -0.065), (0.106, -0.02), (0.112, 0.015), (lo[0], lo[1]), (ro[0], ro[1]), (max(ri[0], 0.004), ri[1])]
        poly = right + [(0, ri[1] - 0.035)] + [(-x, y) for x, y in right[::-1]]
    else: poly = [(0.092, -0.065), (0.104, -0.02), (0.112, 0.015), (0.098, 0.075), (0.080, 0.100), (0.080, e.dk), (-0.080, e.dk), (-0.080, 0.100), (-0.098, 0.075), (-0.112, 0.015), (-0.104, -0.02), (-0.092, -0.065)]
    poly = [(x, y + YC) for x, y in poly]
    def body(g):
        g.plate('iron', poly, e.L, bevel=0.005)
        # oil gallery and the rail of the sump
        for s in (-1, 1):
            g.turn('iron', [(-e.L / 2 + 0.01, 0), (-e.L / 2 + 0.01, 0.013), (e.L / 2 - 0.01, 0.013), (e.L / 2 - 0.01, 0)], (s * 0.106, YC + 0.022, 0), 'z', 10)
            g.box('iron', (0.030, 0.012, e.L + 0.006), (s * 0.095, YC - 0.062, 0), 0.003)
    a.geo(f'eblock{e.id}', body, col=col)
    # one cylinder's worth of ribs, core plug and bolts
    side = unit(np.array([poly[4][0] - poly[3][0], poly[4][1] - poly[3][1]])) if e.vee else np.array([0, 1.0])
    base = np.array(poly[3]) if e.vee else np.array([0.080, YC + 0.100])
    rot = rotm('z', math.atan2(side[1], side[0]) - math.pi / 2)
    def rib(g): g.box('iron', (0.022, 0.112, 0.009), (0, 0.052, 0), 0.002, seg=0)
    def plug(g): g.turn('brass', [(0, 0.021), (0.005, 0.021), (0.005, 0.017), (0.002, 0.015), (0.002, 0)], ax='x', n=16)
    for i in range(e.n + 1): a.geo('erib', rib, at=(*base, (i - e.n / 2) * e.p), rot=rot, col=col)
    for i in range(e.n):
        q = base + side * 0.055
        a.geo('ecore', plug, at=(q[0], q[1], e.z[i]), rot=rot)
        for z in (-0.25, 0.25): a.put(HEX(), (0.098, YC - 0.068, e.z[i] + z * e.p), rotm('z', math.pi), 0.0075)
    # sump
    race = grade >= RACE
    def sump(g):
        y0 = YC - 0.068
        L = e.L
        if race and trim == 'light':            # dry sump: shallow and machined
            g.plate('billet', rpoly([(-0.098, y0), (0.098, y0), (0.086, y0 - 0.045, 0.01), (-0.086, y0 - 0.045, 0.01)], 2), L - 0.01, bevel=0.004)
            for i in range(9): g.box('billet', (0.172, 0.006, 0.008), (0, y0 - 0.050, (i - 4) * L / 10), 0.001, seg=0)
        else:
            c = 'alu' if race else 'dark'
            g.box(c, (0.190, 0.010, L), (0, y0 - 0.004, 0), 0.003)
            prof = [(-L / 2 + 0.012, y0), (L / 2 - 0.012, y0), (L / 2 - 0.012, y0 - 0.100, 0.022), (-L * 0.02, y0 - 0.100, 0.022), (-L * 0.10, y0 - 0.052, 0.02), (-L / 2 + 0.012, y0 - 0.046, 0.015)]
            g.plate(c, rpoly([(-z, y, *r) for z, y, *r in prof], 3), 0.166, (0, 0, 0), SIDE, bevel=0.012)
            if race:
                for i in range(7): g.box(c, (0.176, 0.006, L * 0.42), (0, y0 - 0.030 - i * 0.011, L * 0.24), 0.001, seg=0)
            g.turn('steel', [(0, 0.012), (0.006, 0.012), (0.012, 0.007), (0.012, 0)], (0.084, y0 - 0.080, L * 0.25), 'x', 6)
    a.geo(f'esump{e.id}{race and trim}', sump)
    stand(a, e)
    # rear: clutch housing plate and the ring gear
    def rear(g):
        g.plate('iron', circle((0, YC), 0.150, 28), 0.012, (0, 0, e.L / 2 + 0.004), bevel=0.003)
        g.turn('steel', [(0.012, 0.128), (0.026, 0.128), (0.026, 0.10), (0.034, 0.095), (0.034, 0.0)], (0, YC, e.L / 2), 'z', 30)
    a.geo(f'erear{e.id}', rear, col=col)
    def tooth(g): g.box('steel', (0.009, 0.007, 0.014), (0, 0, 0), seg=0)
    a.ring(piece('etooth', tooth), 40, 0.131, (0, YC, e.L / 2 + 0.019), 'z')


def stand(a, e):
    def cross(g):
        g.box('dark', (0.36, 0.026, 0.040), (0, 0.013, 0), 0.003)
        for s in (-1, 1):
            g.box('dark', (0.024, 0.20, 0.030), (s * 0.140, 0.112, 0), 0.003, rotm('z', s * 0.10), 0)
            g.box('steel', (0.055, 0.010, 0.036), (s * 0.118, YC + 0.004, 0), 0.002, seg=0)
    for z in (-1, 1): a.geo('estand', cross, at=(0, 0, z * (e.L / 2 - 0.06)))
    for s in (-1, 1): a.geo('estandl', lambda g: g.box('dark', (0.030, 0.022, 0.4), r=0.003, seg=0), at=(s * 0.15, 0.012, 0), s=(1, 1, (e.L - 0.08) / 0.4))


# ------------------------------------------------------------------------------------------------------------ head and covers
def head(a, e, trim, grade):
    """In the frame of the bank: y up from the deck, exhaust at +x."""
    L, alu = e.L - 0.006, trim != 'stock' or e.id != 'v8'
    def body(g):
        g.plate('alu', rpoly([(-HX, 0.002), (HX, 0.002), (HX, 0.052), (HX - 0.012, HY), (-HX + 0.012, HY), (-HX, 0.052)], 1), L, bevel=0.004)
        g.box('copper', (2 * HX + 0.006, 0.004, L + 0.004), (0, 0.0, 0), seg=0)
    a.geo(f'ehead{e.id}', body, col=None if alu else {'alu': 'iron'})
    def port(g):
        g.plate('steel', rpoly([(-0.036, 0, 0.012), (-0.02, -0.022, 0.012), (0.02, -0.022, 0.012), (0.036, 0, 0.012), (0.02, 0.022, 0.012), (-0.02, 0.022, 0.012)], 1), 0.009, (HX + 0.004, 0.026, 0), SIDE, bevel=0.002)
    for z in e.z:
        a.geo('eport', port, at=(0, 0, z))
        for s in (-1, 1): a.put(bolt(grade), (HX + 0.0085, 0.026, z + s * 0.029), 'x', 0.0065)
        if not e.vee or e.id == 'v12':  # injector side: a small boss per cylinder
            a.geo('eboss', lambda g: g.turn('alu', [(0, 0.014), (0.012, 0.014), (0.012, 0)], n=10), at=(-HX + 0.004, 0.066, z), rot='-x')
    ohv = e.id == 'v8'
    (cover_ohv if ohv else cover_twin)(a, e, trim, grade)


def cover_ohv(a, e, trim, grade):
    """One wide cover per bank with leads coming over the edge."""
    L = e.L - 0.012
    fin = grade >= SPORT
    def cov(g):
        if not fin:                             # pressed steel
            g.plate('paint', rpoly([(-0.058, 0), (0.058, 0), (0.050, 0.050, 0.022), (-0.050, 0.050, 0.022)], 4), L - 0.03, (0, HY, 0), bevel=0.012)
            g.box('paint', (0.130, 0.005, L), (0, HY + 0.003, 0), 0.002)
        else:                                   # cast, with fins
            g.plate('accent', rpoly([(-0.060, 0), (0.060, 0), (0.054, 0.052, 0.008), (-0.054, 0.052, 0.008)], 1), L, (0, HY, 0), bevel=0.006)
            for i in range(7): g.box('billet', (0.0055, 0.012, L - 0.10), (-0.042 + i * 0.014, HY + 0.056, 0), seg=0)
    a.geo(f'ecovo{fin}', cov, col=({'paint': 'black'} if not grade else None) if not fin else {'accent': 'carbon'} if trim == 'light' and grade >= RACE else None)
    for z in ((-0.42, -0.14, 0.14, 0.42) if not fin else (-0.46, 0.46)):
        for s in (-1, 1): a.put(bolt(grade), (s * 0.056 if not fin else s * 0.045, HY + (0.006 if not fin else 0.052), z * L), s=0.008)
    cap(a, (0.0, HY + (0.050 if not fin else 0.060), -L * (0.30 if not fin else 0.44)), grade)
    leads(a, e, grade)


def cap(a, at, grade):
    def f(g):
        g.turn('black', [(0, 0.020), (0.008, 0.020), (0.010, 0.026), (0.024, 0.026), (0.028, 0.020), (0.028, 0)], n=12, crease=25)
        g.box('black', (0.040, 0.010, 0.009), (0, 0.031, 0), 0.002, seg=0)
    a.geo('eoilcap', f, at=at, col={'black': 'billet'} if grade >= RACE else None)


def leads(a, e, grade):
    """A plug lead per cylinder over the edge of the cover to a loom, and one thick lead away from it."""
    top = HY + 0.030
    def lead(g):
        g.tube('lead', spline([(0.088, 0.052, 0.030), (0.112, 0.088, 0.024), (0.098, top + 0.010, 0.010), (0.070, top + 0.018, 0.0)], 9), 0.0052, 6)
        g.tube('black', [(0.074, 0.040, 0.032), (0.092, 0.057, 0.029)], 0.0095, 8)
    for z in e.z: a.geo('elead', lead, at=(0, 0, z), col=None if grade else {'lead': 'black'})
    a.geo(f'eloom{e.id}', lambda g: g.tube('black', [(0.066, top + 0.016, -e.L * 0.40), (0.066, top + 0.016, e.L * 0.44)], 0.010, 8))


def cover_twin(a, e, trim, grade):
    """Two cam humps with the coils in the valley between them."""
    L, x0 = e.L - 0.010, 0.040
    carbon = trim == 'light' and grade >= RACE
    def hump(g):
        arc = [(-0.032, 0), (0.032, 0), (0.032, 0.020)] + [(0.032 * math.cos(t), 0.020 + 0.027 * math.sin(t)) for t in np.linspace(0.3, math.pi - 0.3, 7)] + [(-0.032, 0.020)]
        g.plate('paint', arc, L, (0, HY, 0), bevel=0.008)
        for i in range(3): g.box('paint', (0.004, 0.007, L - 0.06), ((i - 1) * 0.013, HY + 0.049 - 0.002 * abs(i - 1), 0), seg=0)
    col = {'paint': 'black'} if not grade else None if grade == 1 else {'paint': 'carbon'} if carbon else {'paint': 'accent'}
    for s in (-1, 1): a.geo(f'ehump{e.id}', hump, at=(s * x0, 0, 0), col=col)
    def valley(g):
        g.box('paint', (0.05, 0.020, L - 0.02), (0, HY + 0.010, 0), 0.002, seg=0)
        for s in (-1, 1): g.turn('alu', [(0, 0.036), (0.006, 0.036), (0.006, 0.030), (0.010, 0.026), (0.010, 0)], (s * x0, HY + 0.018, -L / 2), '-z', 18)
    a.geo(f'evalley{e.id}', valley, col=col)
    def coil(g):
        g.box('black', (0.032, 0.026, 0.046), (0, HY + 0.032, 0), 0.004)
        g.box('dark', (0.020, 0.012, 0.020), (0, HY + 0.045, 0.020), 0.002, seg=0)
        g.tube('lead', spline([(0, HY + 0.045, 0.030), (0.006, HY + 0.060, 0.040), (0.010, HY + 0.052, 0.050)], 5), 0.004, 5)
    for z in e.z:
        a.geo('ecoil', coil, at=(0, 0, z), col={'black': 'accent'} if carbon or grade == 1 else None)
    for i in range(e.n + 1):
        for s in (-1, 1): a.put(bolt(grade), (s * 0.074, HY + 0.012, (i - e.n / 2) * (L - 0.03) / e.n), s=0.006, col={'billet': 'gold'} if grade == ELITE else None)
    a.geo(f'eloom2{e.id}', lambda g: g.tube('black', [(0.010, HY + 0.050, -L * 0.42), (0.010, HY + 0.050, L * 0.47)], 0.006, 6))
    cap(a, (x0, HY + 0.050, -L * 0.36), grade)


# ----------------------------------------------------------------------------------------------------------------- exhaust
def exhaust(a, e, trim, grade):
    """Right side, in the frame of the engine."""
    h, S = e.h, lambda z: e.at(HX + 0.010, 0.026, z)
    out = e.R @ np.array([1.0, 0, 0])
    red = LOG if not grade else None if grade >= RACE else {'heat3': 'heat1', 'heat2': 'heat1'}
    if trim in ('stock', 'street'):             # cast log
        P = S(0) + out * 0.045
        def log(g):
            g.turn('heat0', [(-e.L / 2 + 0.02, 0), (-e.L / 2 + 0.02, 0.022, 0.008), (-e.L / 2 + 0.03, 0.028), (e.L * 0.40, 0.034), (e.L * 0.46, 0.034), (e.L * 0.46, 0.0)], (P[0], P[1], 0), 'z', 14)
            g.tube('heat0', bend([(P[0], P[1], e.L * 0.38), (P[0] + 0.02, P[1] - 0.02, e.L * 0.44), (P[0] + 0.015, P[1] - 0.15, e.L * 0.46)], 0.05, 5), 0.031, 14)
            g.plate('heat0', circle((0, 0), 0.048, 20), 0.012, (P[0] + 0.015, P[1] - 0.15, e.L * 0.46), FLAT)
        a.geo(f'elog{e.id}', log, col={'heat0': 'iron'} if not grade else None)
        def stub(g): g.tube(lambda P: ['heat1' if p[0] < 0.012 else 'heat0' for p in P], [(0, 0, 0), (0.02, 0, 0), (0.045, 0, 0)], 0.022, 12, caps=False)
        for z in e.z: a.geo('estub', stub, at=S(z), rot=rotm('z', -h), col=LOG if not grade else None)
        if not grade:                           # heat shield
            def shield(g):
                t = np.linspace(-0.5, 2.0, 7)
                g.sheet('steel', np.stack([np.stack([P[0] + 0.044 * np.cos(t), P[1] + 0.044 * np.sin(t), np.full(7, z)], 1) for z in np.linspace(-e.L * 0.36, e.L * 0.30, 2)]), 0.003)
            a.geo(f'eshield{e.id}', shield)
        return
    ramp = lambda s0: lambda P: [['heat0', 'heat1', 'heat2', 'heat3', 'heat1', 'heat0'][int(v)] for v in np.clip(np.linalg.norm(P - s0, axis=1) / 0.27 * 5 + 0.2, 0, 5)]
    if trim == 'big' and e.vee and grade >= SPORT:      # open pipes, up and out
        s = S(0)
        def zoom(g):
            p = bend([s, s + out * 0.075, s + [0.175, 0.005 if h > 0.6 else 0.02, 0.055], s + [0.235, 0.165, 0.105]], 0.060, 7)
            g.tube(ramp(s), p, 0.0225, 12, caps=False)
            d = unit(p[-1] - p[-2])
            g.turn('gap', [(-0.012, 0.021), (-0.012, 0)], p[-1], aim(d), 12)
            g.turn('steel', [(-0.006, 0.0225), (-0.006, 0.0255), (0.001, 0.0255), (0.001, 0.0205)], p[-1], aim(d), 14)
        for z in e.z: a.geo(f'ezoom{e.id}', zoom, at=(0, 0, z), col=red)
        return
    # tubes that run together, three or four at a time
    m = 3 if e.n == 6 else e.n
    r = 0.0195 if m == 4 else 0.021
    zc = (m - 1) / 2 * e.p
    cx, cy = S(0)[0] + (0.085 if e.vee else 0.115), YC - 0.055 if not e.vee else YC - 0.02
    zcol = zc + (0.105 if m == 4 else 0.075)
    off = {3: [(-1, 0.6), (1, 0.6), (0, -1.1)], 4: [(-1, 1), (1, 1), (-1, -1), (1, -1)]}[m]
    def tubes(g):
        for i in range(m):
            z = (i - (m - 1) / 2) * e.p
            s = S(z)
            ox, oy = off[(m - 1 - i) % m]
            end = np.array([cx + ox * r * 1.02, cy + oy * r * 1.02, zcol])
            lead = max(0.02, (zcol - z) * 0.45)
            p = bend([s, s + out * (0.055 + 0.012 * i), [end[0], end[1] + 0.015, z + 0.03 + 0.012 * i], end + [0, 0, -0.045], end], [0, 0.042, 0.045, 0.05, 0], 4)
            g.tube(ramp(s), p, r, 9, caps=False)
        g.turn('heat0', [(-0.012, r * 2.35), (0.004, r * 2.42), (0.045, r * 1.75), (0.085, r * 1.55), (0.085, r * 1.4)], (cx, cy, zcol), 'z', 18, 40)
        g.turn('gap', [(0.080, r * 1.42), (0.080, 0)], (cx, cy, zcol), 'z', 18)
        g.turn('steel', [(0.072, r * 1.55), (0.072, r * 2.3), (0.084, r * 2.3), (0.084, r * 1.5)], (cx, cy, zcol), 'z', 18)
    for k in ([0] if m == e.n else [-1, 1]): a.geo(f'ehdr{e.id}', tubes, at=(0, 0, k * 1.5 * e.p), col=red)


# ------------------------------------------------------------------------------------------------------------------ intake
def trumpet(g):
    """Throttle body with a bell mouth, 0.115 high, on y = 0."""
    g.turn('billet', [(0, 0.030), (0.008, 0.030), (0.008, 0.026), (0.040, 0.026), (0.040, 0.031), (0.046, 0.031), (0.046, 0.027)], n=18)
    g.turn('accent', [(0.046, 0.0255), (0.075, 0.0255), (0.095, 0.029), (0.108, 0.036), (0.113, 0.043), (0.116, 0.043), (0.116, 0.039), (0.108, 0.031), (0.090, 0.024), (0.070, 0.0225)], n=24, crease=60)
    g.turn('gap', [(0.080, 0.0232), (0.052, 0.0225), (0.052, 0)], n=18)
    g.turn('brass', [(0.053, 0.0215), (0.055, 0.0215), (0.055, 0)], (0, 0.004, 0), rotm('z', 0.35), 14)
    g.box('steel', (0.010, 0.010, 0.072), (0, 0.024, 0), 0.002, seg=0)


def intake(a, e, trim, grade):
    if trim in ('stock', 'street'): return plenum(a, e, trim, grade) if e.id != 'v8' else carb(a, e, grade)
    if trim == 'light': return trumpets(a, e, grade)
    blower(a, e, grade)


def trumpets(a, e, grade):
    col = {4: {'accent': 'carbon'}, 3: None, 2: None}[grade]
    tall = {2: 1.0, 3: 1.15, 4: 1.3}[grade]
    sides = (1, -1) if e.vee else (1,)
    for s in sides:
        # from the intake port on the inside of the head, up in the V or out to the left
        P = e.at(-HX, 0.045); inn = -(e.R @ np.array([1.0, 0, 0]))
        lean = {'v8': 0.10, 'v12': 0.05}.get(e.id, -0.62)
        d = np.array([math.sin(lean), math.cos(lean), 0])
        end = P + inn * 0.030 + d * 0.050 if e.vee else P + np.array([-0.075, 0.055, 0])
        if e.vee: end = np.array([max(end[0], 0.040), end[1] + 0.02, 0])
        def run(g): g.tube('alu', bend([P, P + inn * 0.028 if e.vee else P + [-0.045, 0.006, 0], end], 0.03, 4), 0.0265, 12)
        for z in e.z:
            a.geo(f'erun{e.id}', run, at=(0, 0, z), s=(s, 1, 1))
            a.geo('etrump', trumpet, at=(s * end[0], end[1], z), rot=aim((s * d[0], d[1], 0)), s=(1, tall, 1), col=col)
        # fuel rail with an injector per cylinder
        q = end + np.array([(0.052 if e.vee else -0.045), 0.020, 0]) if not e.vee else end + np.array([0.0, 0.030, 0])
        if not e.vee:
            q = end + np.array([math.cos(lean), -math.sin(lean), 0]) * 0.050 + d * 0.022
            rail(a, e, q, grade)
    if e.vee: rail(a, e, np.array([0, e.at(-HX, 0.045)[1] + 0.105, 0]), grade)


def rail(a, e, q, grade):
    def f(g):
        g.plate('accent', rpoly([(-0.009, -0.009, 0.003), (0.009, -0.009, 0.003), (0.009, 0.009, 0.003), (-0.009, 0.009, 0.003)], 1), e.L * 0.94, bevel=0.002)
        for z in e.z: g.turn('black', [(-0.030, 0.006), (-0.012, 0.006), (-0.012, 0.009), (0, 0.009)], (0, 0, z), n=8)
    a.geo(f'erail{e.id}', f, at=q)
    z = -e.L * 0.47
    line(a, f'efuel{e.id}', [q + [0, 0, z], q + [0, -0.005, z - 0.045], q + [0.045, -0.09, z - 0.060], (0.115, YC + 0.10, z - 0.045), (0.120, YC + 0.03, z + 0.05)], 0.0075, 'braid' if grade >= RACE else 'hose', n=22)


def plenum(a, e, trim, grade):
    """Runners from a chest: over the top on a V, up the left side on a straight engine."""
    if e.vee:
        top = e.at(0, HY)[1] + 0.085
        P = e.at(-HX, 0.045); inn = -(e.R @ np.array([1.0, 0, 0]))
        def run(g): g.tube('alu', bend([P, P + inn * 0.030, [P[0] * 0.55, top - 0.07, 0], [0.105, top + 0.028, 0], [0.045, top + 0.010, 0]], [0, 0.03, 0.03, 0.045, 0], 5), 0.0185, 10)
        for i, z in enumerate(e.z):
            for s in (1, -1): a.geo(f'eprun{e.id}', run, at=(0, 0, z + s * 0.012), s=(s, 1, 1))
        C0 = np.array([0, top, 0]); w = 0.058
    else:
        P = e.at(-HX, 0.045)
        C0 = np.array([-0.205, P[1] + 0.085, 0]); w = 0.050
        def run(g): g.tube('alu', bend([P, P + [-0.05, 0, 0], [C0[0] + 0.025, P[1] - 0.055, 0], [C0[0] - 0.045, P[1] - 0.030, 0], C0 + [-0.030, 0, 0]], [0, 0.03, 0.04, 0.045, 0], 5), 0.0205, 10)
        for z in e.z: a.geo(f'eprun{e.id}', run, at=(0, 0, z))
    def chest(g):
        L = e.L * 0.90
        g.turn('alu', [(-L / 2 - 0.012, 0.036), (-L / 2, 0.036), (-L / 2, w * 0.92, 0.012), (-L / 2 + 0.05, w), (L / 2 - 0.03, w * 0.9, 0.03), (L / 2, w * 0.5), (L / 2, 0)], ax='z', n=20)
        for i in range(e.n - 1): g.turn('alu', [(-0.005, w * 0.9), (-0.005, w + 0.006), (0.005, w + 0.006), (0.005, w * 0.9)], (0, 0, (e.z[i] + e.z[i + 1]) / 2), 'z', 20)
        # throttle body
        z = -L / 2 - 0.012
        g.turn('steel', [(0, 0.048), (0.010, 0.048), (0.010, 0.038), (0.050, 0.038), (0.050, 0.033), (0.02, 0.033)], (0, 0, z), '-z', 20)
        g.turn('gap', [(0.02, 0.033), (0.02, 0)], (0, 0, z), '-z', 16)
        g.box('black', (0.030, 0.045, 0.034), (0.050, 0.0, z - 0.030), 0.004)
    a.geo(f'echest{e.id}', chest, at=C0, col=None if grade else {'alu': 'black'} if not e.vee else None)
    if grade:                                   # open filter
        cone(a, C0 + [0, 0, -e.L * 0.45 - 0.058])


def cone(a, at):
    def f(g):
        g.turn('black', [(0, 0.040), (0.03, 0.040), (0.03, 0.062, 0.004), (0.045, 0.062)], ax='-z', n=20)
        g.turn('accent', [(0.120, 0.047), (0.132, 0.047), (0.136, 0.040), (0.136, 0)], ax='-z', n=20)
        k = 44
        t = np.linspace(0, TAU, k, endpoint=False); q = 1 + 0.045 * np.where(np.arange(k) % 2, 1, -1)
        g.grid('lead', np.stack([np.stack([np.cos(t) * r * q, np.sin(t) * r * q, np.full(k, z)], 1) for z, r in ((-0.042, 0.058), (-0.122, 0.046))], 1), closed_u=True, out=(0, 0, -0.08))
    a.geo('econe', f, at=at)


def carb(a, e, grade):
    """Cast manifold in the valley, a carburettor and a round air cleaner."""
    y0 = e.at(-HX, 0.05)[1]
    def man(g):
        g.box('alu', (0.10, 0.060, e.L * 0.52), (0, y0 + 0.018, 0), 0.012)
        P = e.at(-HX - 0.002, 0.045); 
        for z0, z1 in zip(e.z, (-0.09, -0.045, 0.045, 0.09)):
            for s in (-1, 1): g.tube('alu', bend([(s * P[0], P[1], z0), (s * (P[0] - 0.03), P[1] + 0.030, z0), (s * 0.02, y0 + 0.030, z1)], 0.03, 3), 0.022, 9)
        g.box('steel', (0.095, 0.045, 0.110), (0, y0 + 0.068, 0), 0.004)
        for s in (-1, 1): g.box('brass', (0.030, 0.026, 0.060), (0, y0 + 0.068, s * 0.066), 0.005)
        g.tube('steel', [(0.052, y0 + 0.062, -0.02), (0.075, y0 + 0.062, -0.02)], 0.004, 6)
        g.box('steel', (0.005, 0.045, 0.012), (0.074, y0 + 0.075, -0.02), 0.001, rotm('x', 0.4), 0)
    a.geo('ecarb', man)
    def can(g):
        R = 0.150
        g.turn('paint', [(0, 0.05), (0.004, R - 0.006, 0.006), (0.010, R), (0.014, R - 0.003)], n=40)
        k = 72
        t = np.linspace(0, TAU, k, endpoint=False); q = (R - 0.012) * (1 + 0.016 * np.where(np.arange(k) % 2, 1, -1))
        g.grid('cream', np.stack([np.stack([np.cos(t) * q, np.full(k, y), np.sin(t) * q], 1) for y in (0.013, 0.055)], 1), closed_u=True, out=(0, 0.03, 0))
        g.turn('paint', [(0.054, R - 0.003), (0.058, R), (0.064, R - 0.004, 0.005), (0.074, R * 0.62), (0.078, R * 0.56), (0.078, 0)], n=40, crease=25)
        g.turn('steel', [(0.078, 0.011), (0.082, 0.011), (0.088, 0.005), (0.088, 0)], n=8)
        g.box('steel', (0.030, 0.012, 0.004), (0, 0.092, 0), 0.001, seg=0)
    a.geo('eaircan', can, at=(0, y0 + 0.088, 0), col={'paint': 'black'} if not grade else {'paint': 'billet', 'cream': 'lead'})


# ------------------------------------------------------------------------------------------------------------------ blower
def blower(a, e, grade):
    """Supercharger with a scoop. On a straight engine it stands beside the head on its own runners."""
    ln = {2: 0.86, 3: 1.0, 4: 1.0}[grade]
    if e.vee:
        base = np.array([0, e.at(-HX, HY)[1] + 0.030, 0.0]); wide = 1.0
        def man(g):
            y0 = e.at(-HX, 0.045)
            w = 0.075
            g.plate('alu', rpoly([(-w - 0.02, 0.012), (w + 0.02, 0.012), (w + 0.02, 0.0), (y0[0] + 0.012, y0[1] - base[1] - 0.02), (-y0[0] - 0.012, y0[1] - base[1] - 0.02), (-w - 0.02, 0.0)], 1), e.L * 0.86, base - [0, 0.012, 0], bevel=0.005)
        a.geo(f'ebman{e.id}', man)
        for z in e.z:
            for s in (-1, 1): a.put(bolt(grade), (s * 0.088, base[1], z * 0.8), s=0.007)
    else:
        base = np.array([-0.175, e.at(0, HY)[1] + 0.010, 0.0]); wide = 0.86
        def man(g):
            P = e.at(-HX, 0.045)
            for z in e.z: g.tube('alu', bend([P + [0, 0, z], P + [-0.05, -0.004, z], [base[0], base[1] - 0.045, z * 0.72], [base[0], base[1], z * 0.72]], 0.04, 4), 0.024, 10)
            g.box('alu', (0.150, 0.018, 0.33), base - [0, 0.010, 0], 0.004)
        a.geo(f'ebman{e.id}', man)
    top = asm(f'blower{grade}', lambda b: blower_unit(b, grade))
    zs = min(1.0, (e.L - 0.03) / 0.40) * ln
    a.put(top, base, s=(wide, wide, zs))
    # drive: the blower's own wheel over the crank
    zp = e.zf - 0.098
    r1, r2 = 0.060, 0.082
    yb = base[1] + 0.088 * wide
    bp = a.spin((base[0], yb, zp), (0, 0, -1), 1.2)
    a.put(cog(), (base[0], yb, zp), '-z', (r1, 0.052, r1), group=bp)
    ck = a.spin((0, YC, zp), (0, 0, -1), 1.0)
    a.put(cog(), (0, YC, zp), '-z', (r2, 0.052, r2), group=ck, col={'accent': 'billet'})
    idl = (0.075 if e.vee else 0.10, (YC + yb) / 2 + 0.02)
    ii = a.spin((*idl, zp), (0, 0, -1), 1.8)
    a.put(cog(), (*idl, zp), '-z', (0.030, 0.052, 0.030), group=ii, col={'accent': 'steel'})
    belt(a, f'eblt{e.id}', [(base[0], yb, r1), (0, YC, r2), (idl[0], idl[1], 0.030)], zp, 0.046, 0.007, teeth=True)
    def snout(g):
        z0 = base[2] - 0.20 * zs
        g.turn('billet', [(0, 0.062), (0.012, 0.058), (0.03, 0.036), (abs(zp - z0), 0.030)], (base[0], yb, z0), '-z', 20)
    a.geo(f'esnout{e.id}{grade}', snout)
    def bracket(g):
        g.plate('billet', rpoly([(idl[0], idl[1] + 0.035, 0.02), (idl[0] - 0.035, idl[1], 0.02), (0.02, YC + 0.10, 0.02), (0.09, YC + 0.10, 0.02), (idl[0] + 0.03, idl[1], 0.02)], 2), 0.012, (0, 0, e.zf - 0.052), bevel=0.003)
        g.turn('steel', [(0, 0.012), (0.045, 0.012)], (*idl, e.zf - 0.052), '-z', 10)
    a.geo(f'ebrk{e.id}', bracket)


def blower_unit(b, grade):
    """0.40 long, 0.23 wide, stands on y = 0, front at -z."""
    def case(g):
        w, h = 0.108, 0.150
        lobes = [(-0.075, 0)] + [(0.075, 0)] + [(w, 0.028, 0.02), (w, 0.085, 0.03), (0.075, 0.128, 0.03), (0.055, h, 0.006), (-0.055, h, 0.006), (-0.075, 0.128, 0.03), (-w, 0.085, 0.03), (-w, 0.028, 0.02)]
        g.plate('alu', rpoly([(x, y, *r) for x, y, *r in lobes], 3), 0.372, bevel=0.004)
        for s in (-1, 1): g.plate('alu', rpoly([(x * 1.05, y * 1.02 if y > 0.01 else 0, *r) for x, y, *r in lobes], 3), 0.016, (0, 0, s * 0.192), bevel=0.004)
    b.geo('bcase', case, col={'alu': 'billet'} if grade >= RACE else None)
    def rib(g): g.box('alu', (0.009, 0.011, 0.366), (0, 0.004, 0), 0.001, seg=0)
    for s in (-1, 1):
        for x, y, t in ((0.110, 0.040, 0), (0.111, 0.058, 0), (0.111, 0.076, 0), (0.104, 0.096, 0.6), (0.092, 0.113, 0.8)): b.geo('brib', rib, at=(s * x, y, 0), rot=rotm('z', -s * (math.pi / 2 - t)), col={'alu': 'billet'} if grade >= RACE else None)
    def front(g):
        for s in (-1, 1): g.turn('alu', [(0, 0.046), (0.012, 0.044), (0.016, 0.032), (0.016, 0)], (s * 0.050, 0.070, -0.200), '-z', 20)
    b.geo('bfront', front, col={'alu': 'accent'} if grade >= SPORT else None)
    for x, y in ((-0.098, 0.03), (0.098, 0.03), (-0.098, 0.095), (0.098, 0.095), (-0.045, 0.136), (0.045, 0.136), (0, 0.022)): b.put(bolt(grade), (x, y, -0.200), '-z', 0.0065, col={'billet': 'gold'} if grade == ELITE else None)
    # scoop
    holes = {2: 1, 3: 2, 4: 3}[grade]
    wd = {2: 0.115, 3: 0.185, 4: 0.250}[grade]
    def plate_(g): g.box('billet', (0.125, 0.016, 0.300), (0, 0.158, 0), 0.003)
    b.geo('bplate', plate_)
    def scoop(g):
        # side view (z, y), mouth at the front
        side = [(-0.165, 0.030), (-0.172, 0.052, 0.01), (-0.160, 0.132, 0.012), (-0.120, 0.142, 0.05), (0.020, 0.128, 0.09), (0.150, 0.050, 0.05), (0.158, 0.020, 0.01), (0.140, 0.0), (-0.110, 0.0), (-0.130, 0.022, 0.02)]
        g.plate('accent', rpoly([(-z, y, *r) for z, y, *r in side], 4), wd, (0, 0.166, 0), SIDE, bevel=0.012)
        w = wd / 2 - 0.013
        nrm = unit([0, 0.15, -1.0])
        rot = np.stack([[-1.0, 0, 0], np.cross(nrm, [-1.0, 0, 0]), nrm], 1)
        c = np.array([0, 0.166 + 0.091, -0.167])
        g.plate('gap', rpoly([(-w, -0.032, 0.012), (w, -0.032, 0.012), (w, 0.032, 0.012), (-w, 0.032, 0.012)], 3), 0.006, c, rot, bevel=0.001)
        for i in range(holes):
            x = (i - (holes - 1) / 2) * 0.068
            q = c + rot @ np.array([x, 0, 0.003])
            g.turn('billet', [(0, 0.031), (0.007, 0.031), (0.007, 0.027), (0.001, 0.027)], q, rot @ rotm('x', math.pi / 2), 20)
            g.turn('gold' if grade == ELITE else 'steel', [(0.002, 0.026), (0.004, 0.026), (0.004, 0)], q, rot @ rotm('x', math.pi / 2) @ rotm('z', 0.22), 16)
            g.box('billet', (0.060, 0.006, 0.006), q + nrm * 0.006, 0.001, rot, 0)
    b.geo(f'bscoop{grade}', scoop, col={'accent': 'carbon'} if grade == ELITE else None)
    if grade >= RACE:
        for s in (-1, 1): line(b, f'bfuel{s}', [(s * 0.055, 0.166, 0.10), (s * 0.095, 0.185, 0.06), (s * 0.115, 0.150, -0.04), (s * 0.120, 0.10, -0.12), (s * 0.112, 0.055, -0.17)], 0.0075, 'braid', dirs=((s, 1, 0), None), n=16)


# ------------------------------------------------------------------------------------------------------------------- front
def cog():
    def f(g):
        g.turn('accent', [(-0.5, 0.80), (-0.5, 1.10), (-0.42, 1.10), (-0.42, 0.97), (0.42, 0.97), (0.42, 1.10), (0.5, 1.10), (0.5, 0.84), (0.30, 0.78), (0.30, 0.34), (0.44, 0.30), (0.44, 0)], n=24)
        for i in range(5): g.turn('gap', [(0.305, 0.17), (0.305, 0)], (0.56 * math.cos(TAU * i / 5), 0, 0.56 * math.sin(TAU * i / 5)), n=10)
    return piece('ecog', f)


def pulley():
    def f(g):
        g.turn('steel', [(-0.5, 0.70), (-0.5, 1.0), (-0.40, 1.0), (-0.34, 0.92), (0.34, 0.92), (0.40, 1.0), (0.5, 1.0), (0.5, 0.86), (0.24, 0.80), (0.24, 0.36), (0.40, 0.30), (0.40, 0)], n=22)
        for i in range(4): g.turn('gap', [(0.245, 0.15), (0.245, 0)], (0.58 * math.cos(TAU * i / 4), 0, 0.58 * math.sin(TAU * i / 4)), n=8)
        g.turn('dark', [(0.40, 0.17), (0.62, 0.17), (0.62, 0)], n=6)
    return piece('epulley', f)


def belt(a, name, wheels, z, w, t, teeth=False):
    """Belt around the outside of a row of wheels (x, y, r)."""
    pts = np.concatenate([circle((x, y), r + 0.001, 22) for x, y, r in wheels])
    pts = pts[np.lexsort((pts[:, 1], pts[:, 0]))]
    def half(ps):
        h = []
        for p in ps:
            while len(h) > 1 and np.cross(h[-1] - h[-2], p - h[-2]) <= 1e-9: h.pop()
            h.append(p)
        return h[:-1]
    hull = np.array(half(list(pts)) + half(list(pts[::-1])))
    def f(g):
        g.plate('belt', offset_flat(hull, t), w, (0, 0, z), holes=[hull], bevel=0.001)
        if teeth:
            q = resample(offset_flat(hull, t), 0.0165); m = len(q)
            for i in range(m):
                d = unit(q[(i + 1) % m] - q[i - 1])
                if i % 2: g.box('dark', (0.006, 0.0025, w * 0.96), (*q[i], z), rot=rotm('z', math.atan2(d[1], d[0])), seg=0)
    a.geo(name, f)


def alternator(b):
    def f(g):
        g.turn('alu', [(-0.045, 0.030), (-0.045, 0.052, 0.012), (-0.020, 0.062)], ax='-z', n=22)
        g.turn('steel', [(-0.020, 0.058), (0.018, 0.058)], ax='-z', n=22)
        g.turn('alu', [(0.018, 0.062), (0.040, 0.056, 0.012), (0.048, 0.034), (0.048, 0.012)], ax='-z', n=22)
        for i in range(9):
            t = TAU * i / 9
            g.box('gap', (0.010, 0.022, 0.004), (0.042 * math.cos(t), 0.042 * math.sin(t), -0.0455), rot=rotm('z', t - math.pi / 2), seg=0)
            g.box('copper', (0.012, 0.006, 0.026), (0.0585 * math.cos(t + 0.3), 0.0585 * math.sin(t + 0.3), 0), rot=rotm('z', t + 0.3 - math.pi / 2), seg=0)
        for s in (-1, 1): g.box('alu', (0.026, 0.034, 0.018), (0, s * 0.070, 0), 0.004)
    b.geo('ealt', f)


def front(a, e, trim, grade):
    zf = e.zf
    top = e.at(0, 0)[1] if not e.vee else e.at(-HX, 0)[1] - 0.02
    def cover(g):
        if e.vee: poly = [(-0.060, YC - 0.068, 0.02), (0.060, YC - 0.068, 0.02), (0.094, YC, 0.05), (0.082, top - 0.03, 0.03), (0.055, top + 0.012, 0.02), (-0.055, top + 0.012, 0.02), (-0.082, top - 0.03, 0.03), (-0.094, YC, 0.05)]
        else: poly = [(-0.070, YC - 0.068, 0.02), (0.070, YC - 0.068, 0.02), (0.090, YC, 0.05), (0.078, top + 0.02, 0.03), (0.078, top + HY + 0.004, 0.02), (-0.078, top + HY + 0.004, 0.02), (-0.078, top + 0.02, 0.03), (-0.090, YC, 0.05)]
        g.plate('alu', rpoly(poly, 3), 0.024, (0, 0, zf - 0.010), bevel=0.005)
        g.turn('alu', [(0, 0.058), (0.012, 0.050), (0.020, 0.040), (0.020, 0)], (0, YC, zf - 0.022), '-z', 20)
        g.turn('alu', [(0, 0.044), (0.016, 0.040), (0.026, 0.026), (0.026, 0)], (0, YC + 0.115, zf - 0.022), '-z', 18)
        for p in rpoly(poly, 1)[::2]: g.turn('steel', [(0, 0.007), (0.007, 0.006), (0.007, 0)], (p[0] * 0.90, YC + (p[1] - YC) * 0.95, zf - 0.022), '-z', 6)
    a.geo(f'efront{e.id}', cover, col=None if grade < RACE or trim != 'light' else {'alu': 'billet'})
    z = zf - 0.060
    ax_, ay = (-0.165, YC + 0.075) if e.vee else (0.140, YC + 0.105)
    wheels = [(0, YC, 0.066), (0, YC + 0.115, 0.044), (ax_, ay, 0.032)]
    big = trim == 'big'
    for i, (x, y, r) in enumerate(wheels):
        if big and i == 0: continue
        k = a.spin((x, y, z), (0, 0, -1), 0.066 / r)
        a.put(pulley(), (x, y, z), '-z', (r, 0.030, r), group=k, col={'steel': 'accent'} if grade >= SPORT and i < 2 else {'steel': 'dark'} if not grade else None)
    if big: a.geo('ehubpulley', lambda g: g.turn('steel', [(-0.015, 0.062), (-0.015, 0.066), (0.015, 0.066), (0.015, 0.05)], ax='-z', n=24), at=(0, YC, z))
    belt(a, f'ebelt{e.id}', wheels, z, 0.022, 0.005)
    a.put(asm('ealtasm', alternator), (ax_, ay, zf + 0.008), rotm('z', 0.5 if e.vee else -0.5))
    a.geo(f'ealtarm{e.id}', lambda g: g.plate('steel', rpoly([(ax_ * 0.45, ay + 0.02, 0.008), (ax_ * 0.45, ay - 0.008, 0.008), (ax_, ay - 0.085, 0.012), (ax_ * 1.12, ay - 0.075, 0.012), (ax_ * 0.62, ay + 0.02, 0.008)], 2), 0.008, bevel=0.002), at=(0, 0, zf + 0.002))
    # thermostat and the coolant hose
    s = 1 if e.vee else -1
    y = top + (0.03 if e.vee else HY * 0.6)
    x = 0.03 if e.vee else -0.085
    big_hose = spline([(x, y, zf - 0.010), (x + s * 0.020, y + 0.012, zf - 0.070), (s * 0.128, (y + YC + 0.075) / 2 + 0.02, zf - 0.100), (s * 0.118, YC + 0.085, zf - 0.080), (s * 0.070, YC + 0.055, zf - 0.016)], 16)
    if not (big and e.vee):
        def hose(g):
            g.tube('hose', big_hose, 0.020, 12)
            g.turn('alu', [(-0.006, 0.030), (0.006, 0.028), (0.016, 0.022)], (s * 0.070, YC + 0.055, zf - 0.020), '-z', 14)      # back into the water pump
            for i in (1, 14):
                d = unit(big_hose[i + 1] - big_hose[i - 1]); g.turn('steel', [(-0.005, 0.019), (-0.005, 0.0215), (0.005, 0.0215), (0.005, 0.019)], big_hose[i], aim(d), 12)
        a.geo(f'ehose{e.id}', hose, col={'hose': 'accent'} if grade >= SPORT else None)


def extras(a, e, trim, grade):
    """What hangs on the right side: oil filter, starter, dipstick, engine mount."""
    def filt(g):
        g.turn('dark', [(0, 0.030), (0.010, 0.030), (0.010, 0.036)], n=16)
        g.turn('accent', [(0.010, 0.036), (0.090, 0.036), (0.104, 0.030, 0.008), (0.104, 0)], n=20)
        g.turn('cream', [(0.030, 0.0366), (0.064, 0.0366)], n=20)
    a.geo('efilter', filt, at=(0.100, YC - 0.014, e.zf + 0.075), rot=aim((0.92, -0.38, 0)), col={'accent': 'amber'} if grade < SPORT else None)
    def starter(g):
        g.turn('black', [(0, 0.0), (0, 0.030), (0.11, 0.030), (0.115, 0.036), (0.15, 0.036), (0.15, 0)], ax='z', n=16)
        g.turn('steel', [(0.02, 0), (0.02, 0.018), (0.10, 0.018), (0.10, 0)], (0.018, 0.040, 0), 'z', 12)
        g.turn('copper', [(0, 0.005), (0.012, 0.005), (0.012, 0)], (0.018, 0.040, 0.02), '-z', 6)
    a.geo('estarter', starter, at=(0.140, YC - 0.028, e.L / 2 - 0.150))
    def mount(g):
        g.plate('steel', rpoly([(0, -0.04, 0.01), (0.075, -0.012, 0.01), (0.075, 0.012, 0.01), (0, 0.045, 0.01)], 2), 0.010, bevel=0.002)
        g.turn('rubber', [(-0.022, 0), (-0.022, 0.024), (0.022, 0.024), (0.022, 0)], (0.080, 0, 0), 'z', 14)
        g.turn('steel', [(-0.028, 0), (-0.028, 0.009), (0.028, 0.009), (0.028, 0)], (0.080, 0, 0), 'z', 8)
    for s in (-1, 1): a.geo('emount', mount, at=(s * 0.104, YC + 0.045, -0.02), s=(s, 1, 1))
    q = e.at(HX, 0.03, e.L * 0.13)
    def dip(g):
        g.tube('steel', spline([(0.104, YC - 0.03, e.L * 0.13), (0.150, YC + 0.05, e.L * 0.13), (q[0] + 0.050, q[1] + 0.03, e.L * 0.13), (q[0] + 0.062, q[1] + 0.13, e.L * 0.13)], 12), 0.0045, 6)
        c = np.array([q[0] + 0.062, q[1] + 0.150, e.L * 0.13]); t = np.linspace(0, TAU, 14, endpoint=False)
        g.tube('amber', c + np.stack([np.zeros(14), 0.020 * np.sin(t), 0.015 * np.cos(t)], 1), 0.004, 6, closed=True)
    if trim in ('stock', 'street'): a.geo(f'edip{e.id}', dip)
    if grade >= RACE and trim == 'light':       # oil pump of the dry sump with its lines
        def pump(g):
            g.turn('billet', [(-0.07, 0), (-0.07, 0.028), (0.07, 0.028), (0.07, 0)], ax='z', n=8, crease=20)
            for z in (-0.035, 0, 0.035): g.turn('accent', [(-0.004, 0.0), (-0.004, 0.032), (0.004, 0.032), (0.004, 0)], (0, 0, z), 'z', 8, 20)
        p = np.array([-0.135 if e.vee else 0.150, YC - 0.055, e.zf + 0.06])
        a.geo('epump', pump, at=p)
        s = np.sign(p[0])
        for i, z in enumerate((-0.02, 0.02)): line(a, f'eoil{e.id}{i}', [p + [s * 0.028, 0, z], p + [s * 0.075, -0.01, z + 0.02], p + [s * 0.070, -0.055, z + 0.12], (s * 0.088, YC - 0.092, e.zf + 0.24 + i * 0.05)], 0.0085, 'braid', n=16)


def engine(name_, id, trim, grade):
    def build(whole):
        e, a = Lay(id), Asm()
        whole.put(a, s=1.22 if trim != 'big' else 1.08 if e.vee else 1.14)
        block(a, e, trim, grade)
        side = Asm(); head(side, e, trim, grade)
        a.put(side, e.O, e.R)
        exhaust(a, e, trim, grade)
        if e.vee:
            a.put(side, e.O * [-1, 1, 1], e.R.T, (-1, 1, 1))
            pipes = Asm(); exhaust(pipes, e, trim, grade); a.put(pipes, s=(-1, 1, 1))
        intake(a, e, trim, grade); front(a, e, trim, grade); extras(a, e, trim, grade)
    model(name_, build, 0.35)


def engines():
    for id in LAY:
        engine(f'{id}-stock', id, 'stock', 0); engine(f'{id}-street', id, 'street', 1)
        for g in (2, 3, 4): engine(f'{id}-light{g}', id, 'light', g); engine(f'{id}-big{g}', id, 'big', g)
