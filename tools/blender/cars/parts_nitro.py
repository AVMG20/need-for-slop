"""Nitro bottles: a plain one, a pair of slim ones for a long burn, and one fat one with a bank of nozzles."""
import numpy as np
from partkit import *


def bottle(g, r, h):
    """Stands on y = 0, h is the shoulder."""
    g.turn('dark', [(0, 0), (0, r * 0.90), (0.010, r * 1.01, 0.006), (0.030, r * 1.01)], n=30)
    g.turn('bottle', [(0.020, r), (h, r)] + [(h + r * 0.80 * math.sin(q), r * 0.30 + r * 0.70 * math.cos(q)) for q in np.linspace(0.2, math.pi / 2, 7)] + [(h + r * 0.80 + 0.010, r * 0.30)], n=34, crease=40)
    g.turn('steel', [(h + r * 0.80, r * 0.32), (h + r * 0.80 + 0.020, r * 0.30), (h + r * 0.80 + 0.020, 0)], n=20)


def label(g, r, y0, y1, word, size, bolt_=True):
    g.turn('cream', [(y0, r + 0.0008), (y1, r + 0.0008)], n=34)
    for y in (y0, y1): g.turn('gap', [(y - 0.003, r + 0.0014), (y + 0.003, r + 0.0014)], n=34)
    q = r + 0.0018
    # wrapped around, readable from the front (-z)
    wrap = lambda x0, yy: lambda p: np.stack([-q * np.sin((p[:, 0] - x0) / q), yy + p[:, 1], -q * np.cos((p[:, 0] - x0) / q)], 1)
    ym = (y0 + y1) / 2
    for k in range(2):
        x0 = k * math.pi * q
        g.text('print', word, size, lambda p: wrap(-x0, ym + (0.0 if not bolt_ else -(y1 - y0) * 0.27))(p))
        if bolt_:                               # lightning
            z = (y1 - y0) * 0.30
            P = np.array([(0.10, 1.0), (-0.62, -0.18), (-0.10, -0.18), (-0.24, -1.0), (0.62, 0.26), (0.08, 0.26), (0.42, 1.0)]) * z
            F = [(0, 1, 2), (0, 2, 5), (0, 5, 6), (2, 3, 4), (2, 4, 5)]
            W = wrap(-x0, ym + (y1 - y0) * 0.16)(P) * [1 + 0.0035 / q, 1, 1 + 0.0035 / q]; n = np.stack([W[:, 0], 0 * W[:, 0], W[:, 2]], 1) / q
            g.add('accent', W, n, F)


def valve(g):
    """Brass valve with a hand wheel; the outlet leaves at +x, 0.045 high."""
    g.turn('brass', [(0, 0.022), (0.022, 0.022), (0.026, 0.017), (0.075, 0.017), (0.080, 0.012), (0.095, 0.012)], n=12, crease=20)
    g.turn('brass', [(0, 0.012), (0.038, 0.012), (0.038, 0.016), (0.052, 0.016), (0.052, 0)], (0, 0.045, 0), 'x', 8, 20)
    g.turn('steel', [(0, 0.010), (0.030, 0.010), (0.030, 0.014), (0.038, 0.014), (0.038, 0)], (0, 0.045, 0), '-x', 8, 20)
    t = np.linspace(0, TAU, 20, endpoint=False)
    g.tube('accent', np.stack([0.034 * np.cos(t), np.full(20, 0.102), 0.034 * np.sin(t)], 1), 0.0075, 7, closed=True)
    for i in range(3): g.box('accent', (0.064, 0.007, 0.008), (0, 0.102, 0), rot=rotm('y', TAU * i / 6), seg=0)
    g.turn('steel', [(0.095, 0.010), (0.112, 0.010), (0.112, 0)], n=6)


def gauge(g):
    """Pressure gauge looking to -z on a stub."""
    g.turn('steel', [(-0.014, 0.034), (0.010, 0.038), (0.014, 0.036), (0.014, 0.032), (0.009, 0.031)], ax='-z', n=26)
    g.turn('cream', [(0.009, 0.031), (0.009, 0)], ax='-z', n=26)
    for i in range(9):
        q = -0.75 + i * (math.pi + 1.5) / 8
        g.box('print' if i < 6 else 'red', (0.0075, 0.0025, 0.001), (0.0255 * math.cos(q), 0.0255 * math.sin(q), -0.0095), rot=rotm('z', q), seg=0)
    g.box('red', (0.026, 0.0032, 0.001), (0.008, 0.007, -0.0102), rot=rotm('z', 0.7), seg=0)
    g.turn('print', [(0.009, 0.005), (0.013, 0.005), (0.013, 0)], ax='-z', n=8)
    g.turn('brass', [(-0.055, 0.007), (-0.032, 0.007), (-0.032, 0.010), (-0.020, 0.010)], n=6, crease=20)


def strap(a, name, r, y, grade, foot):
    """Band around a bottle with a clamp in front and a bracket behind it down to the plate."""
    def f(g):
        g.turn('steel', [(-0.014, r + 0.0005), (-0.014, r + 0.005), (0.014, r + 0.005), (0.014, r + 0.0005)], n=34)
        for s in (-1, 1): g.box('steel', (0.007, 0.028, 0.030), (r * 0.70 + s * 0.010, 0, -r * 0.72 - 0.014), 0.002, rotm('y', 0.77), 0)
        g.turn('billet', [(-0.026, 0), (-0.026, 0.008), (-0.018, 0.008), (-0.018, 0.005), (0.022, 0.005), (0.022, 0)], (r * 0.70 + 0.006, 0, -r * 0.72 - 0.018), aim((0.72, 0, 0.70)), 8)
        g.box('dark', (0.060, 0.034, 0.022), (0, 0, r + 0.014), 0.003)
    a.geo(name, f, at=(foot[0], y, foot[1]), col={'steel': 'accent'} if grade >= RACE else None)


def solenoid(g):
    """Electric valve, stands on y = 0, line in at -x and out at +x."""
    g.box('billet', (0.056, 0.034, 0.044), (0, 0.017, 0), 0.004)
    g.turn('accent', [(0.034, 0.024), (0.090, 0.024, 0.004), (0.096, 0.018), (0.096, 0)], n=20)
    g.turn('dark', [(0.044, 0.0245), (0.050, 0.0245)], n=20)
    g.turn('steel', [(0.096, 0.007), (0.104, 0.007), (0.104, 0)], n=6)
    for s, x in ((-1, '-x'), (1, 'x')): g.turn('brass', [(0.026, 0.011), (0.046, 0.011), (0.046, 0)], (0, 0.017, 0), x, 6)
    g.tube('lead', spline([(0.010, 0.080, 0.022), (0.014, 0.076, 0.050), (0.030, 0.030, 0.070), (0.040, 0.004, 0.110)], 9), 0.004, 5)


def base(a, name, w, d):
    a.geo(name, lambda g: (g.plate('dark', rpoly([(-w, -d, 0.03), (w, -d, 0.03), (w, d, 0.03), (-w, d, 0.03)], 2), 0.016, (0, 0.008, 0), FLAT), [g.turn('steel', [(0, 0.010), (0.007, 0.009), (0.007, 0)], (x * (w - 0.035), 0.016, z * (d - 0.035)), n=6) for x in (-1, 1) for z in (-1, 1)]))


def rails(a, name, x, h, z):
    """Upright at the back that carries the straps."""
    a.geo(name, lambda g: g.box('dark', (0.060, h, 0.012), (0, h / 2, 0), 0.002, seg=0), at=(x, 0.012, z))


def plain(grade):
    def b(a):
        r, h = 0.098, 0.36
        base(a, 'nbase0', 0.24, 0.19)
        a.geo('nbot0', lambda g: bottle(g, r, h), at=(0.02, 0.016, 0), col={'bottle': 'iron'} if not grade else {'bottle': 'paint'})
        a.geo('nlab0', lambda g: label(g, r, 0.13, 0.26, 'NITRO', 0.034, False), at=(0.02, 0.016, 0))
        top = 0.016 + h + r * 0.8 + 0.018
        a.geo('nvalve', valve, at=(0.02, top, 0), col={'accent': 'black'} if not grade else {'accent': 'red'})
        for y in (0.095, 0.325): strap(a, 'nstrap0', r, y, 0, (0.02, 0))
        rails(a, 'nrail0', 0.02, 0.36, r + 0.030)
        cl = 'hose'
        line(a, 'nline0', [(0.075, top + 0.045, 0), (0.13, top + 0.04, 0), (0.185, top - 0.07, -0.01), (0.175, 0.20, -0.03), (0.160, 0.050, -0.045)], 0.009, cl, n=22, col={'accent': 'brass', 'accent2': 'steel'})
        a.geo('nsol', solenoid, at=(0.160, 0.016, -0.065), rot=rotm('y', 0.5), col={'accent': 'black'})
        if grade: a.geo('ngauge', gauge, at=(-0.034, top + 0.100, 0)); a.geo('ngst', lambda g: g.tube('brass', bend([(-0.034, 0.045, 0), (-0.054, 0.045, 0), (-0.054, 0.060, 0)], 0.008, 2), 0.006, 7), at=(0.02, top, 0))
    return b


def burn(grade):
    race = grade >= RACE
    def b(a):
        r, h, xs = 0.082, 0.46, (0.115, -0.115)
        base(a, 'nbase1', 0.27, 0.17)
        top = 0.016 + h + r * 0.8 + 0.018
        for x in xs:
            a.geo('nbot1', lambda g: bottle(g, r, h), at=(x, 0.016, 0), col={'bottle': 'carbon'} if grade == ELITE else None)
            a.geo('nlab1', lambda g: label(g, r, 0.15, 0.35, 'LONG', 0.034), at=(x, 0.016, 0))
            a.put(piece('nvalve', valve), (x, top, 0), rotm('y', 0 if x < 0 else math.pi))
            for y in (0.100, 0.415): strap(a, 'nstrap1', r, y, grade, (x, 0))
        for y in (0.100, 0.415): a.geo('nbar1', lambda g: g.box('dark', (0.36, 0.030, 0.012), seg=0), at=(0, y, r + 0.030))
        for s in (-1, 1): rails(a, 'nrail1', s * 0.115, 0.45, r + 0.040)
        # both into one block between the necks, one line down from there
        a.geo('ntee', lambda g: (g.box('billet', (0.052, 0.040, 0.034), (0, 0, 0), 0.004), g.turn('brass', [(0.020, 0.010), (0.050, 0.010), (0.050, 0.007)], n=6)), at=(0, top + 0.045, 0))
        for s in (-1, 1): a.geo('nstub', lambda g: g.tube('braid', [(0.026, 0, 0), (0.066, 0, 0)], 0.009, 8), at=(0, top + 0.045, 0), rot=rotm('y', 0 if s > 0 else math.pi))
        a.put(piece('ngauge', gauge), (0, top + 0.148, 0), s=1.25)
        cl = 'braid' if race else 'hose'
        line(a, 'nline1' + cl, [(0, top + 0.022, 0), (0, top - 0.03, -0.01), (0.0, 0.40, -0.05), (0.0, 0.22, -0.07), (0, 0.125, -0.085)], 0.010, cl, n=18)
        a.put(piece('nsol', solenoid), (0, 0.016, -0.090), rotm('y', math.pi / 2 + 0.6), 1.1)
        if race:                                # heater jackets with a wire
            for x in xs: a.geo('nheat', lambda g: g.turn('black', [(0.055, r + 0.001), (0.055, r + 0.005), (0.075, r + 0.005), (0.075, r + 0.001)], n=30), at=(x, 0.016, 0))
        if grade == ELITE:
            for x in xs: a.geo('ncol', lambda g: g.turn('gold', [(h + 0.004, r + 0.001), (h + 0.004, r + 0.004), (h + 0.016, r + 0.002), (h + 0.016, r - 0.006)], n=30), at=(x, 0.016, 0))
    return b


def shot(grade):
    race = grade >= RACE
    def b(a):
        r, h = 0.165, 0.270
        base(a, 'nbase2', 0.33, 0.22)
        x0 = 0.10
        a.geo('nbot2', lambda g: bottle(g, r, h), at=(x0, 0.016, 0), col={'bottle': 'carbon'} if grade == ELITE else None)
        a.geo('nlab2', lambda g: label(g, r, 0.075, 0.245, 'HARD', 0.036), at=(x0, 0.016, 0))
        top = 0.016 + h + r * 0.8 + 0.018
        a.put(piece('nvalve', valve), (x0, top, 0), rotm('y', math.pi), 1.35)
        for y in (0.060, 0.275): strap(a, 'nstrap2', r, y, grade, (x0, 0))
        rails(a, 'nrail2', x0, 0.30, r + 0.030)
        a.put(piece('ngauge', gauge), (x0 + 0.062, top + 0.145, 0), s=1.3); a.geo('ngst2', lambda g: g.tube('brass', bend([(0.040, 0.061, 0), (0.062, 0.061, 0), (0.062, 0.085, 0)], 0.010, 2), 0.008, 7), at=(x0, top, 0))
        # a big solenoid feeding a rail with a nozzle per cylinder
        n = {2: 2, 3: 4, 4: 6}[grade]
        q = np.array([-0.205, 0.016, 0.02])
        a.put(piece('nsol', solenoid), q, rotm('y', math.pi / 2), 1.65)
        cl = 'braid' if race else 'hose'
        line(a, 'nline2' + cl, [(x0 - 0.070, top + 0.061, 0), (x0 - 0.16, top + 0.075, 0.0), (-0.20, top - 0.03, 0.05), (-0.235, 0.22, 0.13), (-0.205, 0.050, 0.108)], 0.0135, cl, n=24)
        w = 0.030 * n + 0.02
        def rail_(g):
            g.box('billet', (0.040, 0.034, w), (0, 0.075, 0), 0.004)
            for s in (-1, 1): g.box('dark', (0.014, 0.062, 0.014), (0, 0.030, s * (w / 2 - 0.014)), seg=0)
        a.geo(f'nrl{grade}', rail_, at=(-0.215, 0.012, -0.145), rot=rotm('y', math.pi / 2 - 0.12))
        def noz(g):
            g.turn('brass', [(0, 0.009), (0.012, 0.009), (0.012, 0.006), (0.022, 0.006)], n=6, crease=20)
            g.tube('copper', bend([(0, 0.018, 0), (0, 0.070, 0), (0, 0.105, -0.045)], 0.03, 4), 0.0055, 7)
            g.turn('accent', [(0, 0.0055), (0.004, 0.011), (0.022, 0.011), (0.040, 0.005), (0.040, 0)], (0, 0.100, -0.039), aim((0, 0.61, -0.79)), 10, 25)
        R = rotm('y', math.pi / 2 - 0.12)
        for i in range(n): a.geo('nnoz', noz, at=np.array([-0.215, 0.012 + 0.092, -0.145]) + R @ np.array([0, 0, (i - (n - 1) / 2) * 0.030]), rot=rotm('y', -0.12))
        line(a, 'nline3', [q + [0, 0.028, -0.075], q + [0, 0.028, -0.10], (-0.21, 0.09, -0.10), (-0.215, 0.092, -0.125)], 0.009, 'braid', ends=(False, False), n=8)
        if grade == ELITE: a.geo('ncol2', lambda g: g.turn('gold', [(h + 0.004, r + 0.001), (h + 0.004, r + 0.005), (h + 0.018, r + 0.003), (h + 0.018, r - 0.006)], n=34), at=(x0, 0.016, 0))
    return b


def nitros():
    def m(name, fn, s, yaw):
        def b(whole):
            a = Asm(); fn(a); whole.put(a, s=s)
        model(name, b, yaw)
    m('stock', plain(0), 1.12, -0.3); m('street', plain(1), 1.12, -0.3)
    for g in (2, 3, 4): m(f'burn{g}', burn(g), 1.08, -0.45); m(f'shot{g}', shot(g), 1.18, -0.40)
