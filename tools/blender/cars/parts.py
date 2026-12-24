"""The tuning parts on the trolley in the garage, and the trolley: seven slots, for each the factory part, a street part and two kinds
in three grades. blender -b --python build.py -- parts   writes web/src/assets/models/parts/<slot>.glb.
Every model stands on y = 0 (the top of the trolley), is about 0.8 m wide and is seen from the front right (-z, +x)."""
import os
import numpy as np
from partkit import *
from parts_chassis import brakes, suspension, tires
from parts_drive import gearboxes
from parts_engine import engines
from parts_nitro import nitros

SLOTS = ['engine', 'turbo', 'transmission', 'tires', 'suspension', 'brakes', 'nitro']


# ------------------------------------------------------------------------------------------------------------------- turbo
def compressor_wheel(n, R=0.1, H=0.08):
    """n curved blades and n splitters on a hub, open side at -z, back plate at z = 0."""
    hub = lambda s: (R * (0.20 + 0.80 * s ** 2.4), -H * (1 - s) ** 1.25)
    tip = lambda s: (R * (0.74 + 0.26 * s ** 2.2), -H * 0.10 - H * 0.90 * (1 - s) ** 1.6)
    ang = lambda s: 1.15 * (1 - s) ** 1.7 + 0.55 * s ** 2
    def blade(g, s0):
        P = []
        for s in np.linspace(s0, 1, 8):
            (r0, z0), (r1, z1) = hub(s), tip(s)
            P.append([(r * math.cos(f), r * math.sin(f), z) for t in np.linspace(0, 1, 3) for r, z, f in [(r0 + (r1 - r0) * t, z0 + (z1 - z0) * t, ang(s) + 0.10 * t * (1 - s))]])
        g.sheet('billet', np.array(P), R * 0.022)
    def core(g):
        g.turn('billet', [(0.012, R), (0.004, R)] + [(-hub(s)[1], hub(s)[0]) for s in np.linspace(1, 0, 9)] + [(H * 1.02, 0)], ax='-z', n=28, crease=40)
        g.turn('accent', [(H * 0.98, R * 0.13), (H * 1.22, R * 0.13), (H * 1.27, R * 0.10), (H * 1.27, 0)], ax='-z', n=6, crease=20)
    def f(a):
        a.geo('cwhub', core)
        for i in range(n):
            a.geo('cwblade', lambda g: blade(g, 0.0), rot=rotm('z', TAU * i / n)); a.geo('cwsplit', lambda g: blade(g, 0.34), rot=rotm('z', TAU * (i + 0.5) / n))
    return asm(f'cw{n}', f)


def volute(g, cls, Rw, r1, phi1, turn, out, r2=None, n=44, m=16, r0=0.30, flat=1.0, z=0.0, square=0.0):
    """Snail housing around z: a tube that grows on its way around and leaves in a straight line."""
    rows = []
    t0 = np.linspace(0, 1, n)
    sec = np.linspace(0, TAU, m, endpoint=False)
    sup = lambda v: np.sign(v) * np.abs(v) ** (1 / (1 + square))
    ca, sa = sup(np.cos(sec)), sup(np.sin(sec))
    for t in t0:
        r = r1 * (r0 + (1 - r0) * t)
        R = Rw + r * 0.93
        f = phi1 - turn * TAU * (1 - t) * 0.985
        c, u = np.array([R * math.cos(f), R * math.sin(f), z]), np.array([math.cos(f), math.sin(f), 0])
        rows.append(c + u * (r * ca)[:, None] + np.array([0, 0, 1.0]) * (r * flat * sa)[:, None])
    d = turn * np.array([-math.sin(phi1), math.cos(phi1), 0])
    r2 = r2 or r1
    for t in np.linspace(0, 1, 6)[1:]:
        k = 1 + (r2 / r1 - 1) * t
        rows.append(c + d * out * t + u * (r * k * ca)[:, None] + np.array([0, 0, 1.0]) * (r * k * (flat + (1 - flat) * t) * sa)[:, None])
    P = np.array(rows)
    Q, N, T = grid_mesh(P, closed_v=True)
    mid = np.repeat(P.mean(1), m, 0)
    if ((Q - mid) * N).sum() < 0: N = -N
    g.add(cls, Q, N, T)
    return c, d, r2                          # middle of the last ring of the snail, direction and radius of the outlet


def turbo(name, grade, trim, size=1.18):
    """trim: stock, street, quick, giant"""
    q, big = trim == 'quick', trim == 'giant'
    Rw, r1 = (0.108, 0.060) if not big else (0.150, 0.080)
    if q: Rw, r1 = 0.097, 0.054
    zc, zt = (-0.150, 0.150) if not big else (-0.185, 0.185)
    k = 1.28 if big else 1.0                        # the hot side of the giant one is the same casting, a size up
    Rt, rt = 0.084 * k, 0.062 * k
    inlet = {'stock': 0.10, 'street': 0.11, 'quick': 0.075, 'giant': 0.15}[trim]
    body = 'std' if trim in ('stock', 'street') else trim          # the shape; grades differ in finish and in what is bolted on
    cov = {'alu': 'billet'} if grade >= RACE else None
    neck = 0.155 * k              # from the shaft down to the exhaust flange
    H = {'std': 0.275, 'quick': 0.300, 'giant': 0.345}[body]
    def build(whole):
        a = Asm(); whole.put(a, s=size)
        # ---- compressor side
        def cover(g):
            c, d, r = volute(g, 'alu', Rw, r1, math.pi, -1, 0.10 if not big else 0.13, r1 * 0.86, 38, 13, 0.26)
            bore = Rw * 0.76
            st = bore + 0.013
            g.turn('alu', [(-0.012, Rw + 0.002), (r1 * 0.70, Rw + r1 * 0.75), (r1 * 0.98, Rw * 0.98, 0.012), (r1 * 1.05, st + 0.008, 0.012), (inlet - 0.03, st), (inlet - 0.024, st + 0.007), (inlet - 0.012, st + 0.007), (inlet - 0.006, st), (inlet, st - 0.004), (inlet, bore + 0.004), (inlet - 0.012, bore), (0.075 * Rw / 0.108, bore), (0.035 * Rw / 0.108, bore * 1.06), (0.012, Rw * 0.9), (0.0, Rw + 0.002)], ax='-z', n=36, crease=35, seg=1)
            # ribs between the snail and the inlet
            for i in range(6 if not big else 9):
                f = 0.5 + TAU * i / 6; u = np.array([math.cos(f), math.sin(f), 0])
                g.box('alu', (0.006, 0.05 * Rw / 0.1, 0.03), u * (Rw * 0.98) + np.array([0, 0, -r1 * 1.05]), 0.002, rotm('z', f - math.pi / 2), 0)
            # back rim that takes the clamp
            g.turn('alu', [(-0.030, Rw * 0.9), (-0.030, Rw + 0.020), (0.0, Rw + 0.020)], ax='-z', n=36)
            e = c + d * (0.10 if not big else 0.13)
            hose_end(g, 'alu', r1 * 0.86, 0.05, 0.84, 18, e - d * 0.004, aim(d))
        a.geo('tcovgiant' if big else 'tcovstd', cover, at=(0, H, zc), s=(0.9, 0.9, 0.75) if q else 1, col=cov)
        a.geo(f'tback{body}', lambda g: g.turn('gap', [(0.0, Rw), (0.002, Rw), (0.002, 0)], ax='-z', n=36), at=(0, H, zc + 0.012))
        w = a.spin((0, H, zc), (0, 0, 1), 1.0, 'idle')
        a.put(compressor_wheel(6 if not big else 8), (0, H, zc + 0.008), s=Rw * 9.7, group=w, col={'billet': 'gold'} if grade == ELITE else {'billet': 'alu'} if grade < SPORT else None)
        if big or grade >= RACE:                    # anodised ring in the mouth
            a.geo(f'tring{trim}', lambda g: g.turn('accent', [(-0.028, Rw * 0.76 + 0.012), (-0.028, Rw * 0.76 + 0.022), (-0.006, Rw * 0.76 + 0.022), (-0.002, Rw * 0.76 + 0.018), (-0.002, Rw * 0.76 + 0.011)], ax='-z', n=40), at=(0, H, zc - inlet + 0.03))
        # ---- bearing housing
        zb0, zb1 = zc + 0.030, zt - rt * 0.8
        def core(g):
            g.turn('iron', [(-0.110, 0.092), (-0.100, 0.092), (-0.094, 0.055), (-0.03, 0.044), (0.04, 0.044), (0.085, 0.062), (0.088, 0.08), (0.10, 0.08)], ax='z', n=24)
            for y, w in ((0.042, 0.060), (-0.040, 0.070)): g.box('iron', (w, 0.050, w), (0, y, 0), 0.006)
            for i in range(5):
                f = -0.4 + i * 0.75; g.box('iron', (0.006, 0.040, 0.17), (0.052 * math.cos(f), 0.052 * math.sin(f), 0), 0.002, rotm('z', f - math.pi / 2), 0)
        a.geo('tcore', core, at=(0, H, (zb0 + zb1) / 2), s=(1.4, 1.4, 1.25) if big else 1, col={'iron': 'steel'} if grade >= RACE else None)
        zm = (zb0 + zb1) / 2
        a.geo('toilflange', lambda g: g.plate('steel', rpoly([(-0.032, 0, 0.012), (0, -0.02, 0.01), (0.032, 0, 0.012), (0, 0.02, 0.01)], 3), 0.012, (0, 0, 0), FLAT, bevel=0.002), at=(0, H + 0.071, zm))
        for s in (-1, 1): a.put(bolt(grade), (s * 0.023, H + 0.077, zm), s=0.0055)
        # ---- turbine side
        def hot(g):
            Rt, rt, neck = 0.084, 0.062, 0.155
            col = lambda P: [['iron', 'heat1', 'heat2', 'heat3', 'heat0', 'heat0'][int(v)] for v in np.clip((np.hypot(P[:, 0], P[:, 1]) - Rt * 0.9) / (rt * 1.9) * 5 + 0.3, 0, 5)]
            volute(g, col, Rt, rt, 0.0, -1, neck, rt * 0.80, 30, 12, 0.32, 1.0, 0, 0.12)
            g.turn('iron', [(-rt * 0.9, Rt * 0.8), (-rt * 0.9, Rt), (rt * 0.6, Rt + rt * 0.72), (rt * 0.95, Rt * 0.98), (rt * 1.25, Rt * 0.86), (rt * 1.9, Rt * 0.86), (rt * 1.9, Rt * 0.98), (rt * 2.2, Rt * 0.98), (rt * 2.2, Rt * 0.72)], ax='z', n=30)
            g.turn('gap', [(rt * 2.2, Rt * 0.72), (rt * 1.1, Rt * 0.70), (rt * 1.1, 0)], ax='z', n=24)
        a.geo('thot', hot, at=(0, H, zt), s=k, col={'heat0': 'iron', 'heat1': 'iron', 'heat2': 'iron', 'heat3': 'iron'} if not grade else {'heat0': 'iron', 'heat1': 'iron', 'heat2': 'heat1', 'heat3': 'iron'} if grade < RACE else None)
        if grade >= SPORT: a.put(vband('vband', 0.1), (0, H, zt + rt * 2.2 + 0.004), AX['z'] @ rotm('y', 0.9), (Rt * 0.98 + 0.004) * 10)
        a.put(vband('vband', 0.1), (0, H, zc + 0.022), AX['z'] @ rotm('y', 0.75), (Rw + 0.018) * 10, col={'steel': 'accent'} if grade == ELITE else None)
        xf = Rt + rt * 0.93
        a.geo('tfl', lambda g: flange(g, 'iron', (0.186, 0.161), 0.018, 0.043), at=(xf, H - neck, zt), s=k)
        for x in (-1, 1):
            for z in (-1, 1): a.put(HEX(), (xf + x * rt * 1.18, H - neck + 0.009, zt + z * rt * 0.98), s=0.010)
        # ---- foot it stands on: a plate, the exhaust stub and a cradle under the compressor
        def foot(g):
            w = 0.27 if not big else 0.32
            g.plate('dark', rpoly([(-w, -0.24, 0.03), (w, -0.24, 0.03), (w, 0.27, 0.03), (-w, 0.27, 0.03)], 2), 0.014, (0.03, 0.007, 0), FLAT)
            if not q:                               # a stub of the test bench
                yy = H - neck - 0.009
                g.turn('steel', [(0.014, rt * 1.05), (0.03, rt * 0.75, 0.01), (yy, rt * 0.75)], (xf, 0, zt), n=20)
        a.geo(f'tfoot{body}', foot)
        if q:                                       # bolted straight onto a short cast manifold
            ym = 0.072
            def log(g):
                g.turn('heat0', [(-0.215, 0), (-0.215, 0.030, 0.012), (-0.205, 0.040), (0.205, 0.040), (0.215, 0.030, 0.012), (0.215, 0)], (xf - 0.02, ym, zt), 'x', 16)
                for i in range(4):
                    x = xf - 0.02 + (i - 1.5) * 0.115
                    g.tube(lambda P: [['heat3', 'heat2', 'heat1', 'heat0', 'heat0'][int(v)] for v in np.clip((zt - 0.02 - P[:, 2]) / 0.14 * 4, 0, 4)], bend([(x, ym, zt - 0.02), (x, ym, zt - 0.10), (x, ym - 0.008, zt - 0.145)], 0.03, 3), 0.027, 12, caps=False)
                g.box('iron', (0.10, 0.06, 0.09), (xf, ym + 0.030, zt), 0.01)
            a.geo('tlog', log, col=None if grade >= RACE else {'heat3': 'iron', 'heat2': 'iron', 'heat1': 'iron', 'heat0': 'iron'})
            port = lambda g: (g.plate('steel', rpoly([(-0.052, -0.038, 0.012), (0.052, -0.038, 0.012), (0.052, 0.038, 0.012), (-0.052, 0.038, 0.012)], 2), 0.012, holes=[circle((0, 0), 0.024, 14)]), g.turn('gap', [(0.003, 0.025), (0.003, 0)], ax='-z', n=12))
            for i in range(4):
                x = xf - 0.02 + (i - 1.5) * 0.115
                a.geo('tport', port, at=(x, ym - 0.008, zt - 0.148))
                for sx, sy in ((-1, 1), (1, -1)): a.put(bolt(grade), (x + sx * 0.038, ym - 0.008 + sy * 0.025, zt - 0.154), '-z', 0.0075)
        def cradle(g):
            hh = H - Rw - 0.055 if not q else H - Rw - 0.06
            for x in (-1, 1): g.box('dark', (0.016, hh + 0.05, 0.022), (x * 0.05, hh / 2 + 0.015, zc + 0.03), 0.003, rotm('z', x * 0.20))
            g.box('dark', (0.13, 0.014, 0.03), (0, hh * 0.9, zc + 0.03), 0.003)
        a.geo(f'tcradle{body}', cradle)
        # ---- oil and water
        cl, r = 'hose' if grade < SPORT else 'braid', 0.010
        line(a, f'toil{body}{cl}', [(0, H + 0.100, zm), (0.01, H + 0.17, zm + 0.01), (0.10, H + 0.22, zm + 0.05), (0.22, H + 0.13, zm + 0.10), (0.25, H - 0.05, zm + 0.12), (0.25, 0.03, zm + 0.10)], r, cl, dirs=((0, 1, 0), None), ends=(True, False))
        line(a, f'tdrain{body}{cl}', [(0, H - 0.065, zm), (0, H - 0.12, zm), (0.02, H * 0.42, zm), (0.05, 0.02, zm)], r * 1.35, cl, ends=(True, False))
        if grade >= SPORT: line(a, f'twat{trim}', [(-0.040, H, zm), (-0.10, H + 0.01, zm), (-0.17, H - 0.06, zm + 0.05), (-0.19, H - 0.18, zm + 0.12), (-0.19, 0.03, zm + 0.16)], 0.008, 'braid', ends=(True, False))
        # ---- boost control
        if not big:
            ax_, ay = (Rw + 0.045) * 0.80, H + (Rw + 0.045) * 0.86
            def act(g):
                g.turn('steel', [(-0.052, 0), (-0.052, 0.024, 0.01), (-0.012, 0.043), (-0.004, 0.043), (-0.004, 0.047), (0.004, 0.047), (0.004, 0.043), (0.012, 0.043), (0.040, 0.026, 0.012), (0.048, 0.010), (0.048, 0)], ax='z', n=24)
                g.tube('billet', [(0, 0, 0.045), (0, -0.006, zt - zc + 0.0)], 0.0048, 8)
                g.box('billet', (0.012, 0.012, 0.024), (0, -0.0055, zt - zc - 0.03), 0.003)
                g.tube('steel', [(0, 0, -0.052), (0, 0, -0.075)], 0.006, 8)
            a.geo(f'tact{body}', act, at=(ax_, ay, zc + 0.02), col={'steel': 'accent'} if grade >= SPORT else None)
            a.geo(f'tactb{body}', lambda g: g.plate('steel', rpoly([(-0.03, -0.055, 0.01), (0.03, -0.055, 0.01), (0.022, 0.03, 0.012), (-0.022, 0.03, 0.012)], 3), 0.006), at=(ax_, ay, zc + 0.012), rot=rotm('z', -0.75))
            def lever(g):
                g.box('iron', (0.016, 0.075, 0.012), (ax_ * 0.86, ay - H - 0.035, 0.022), 0.004, rotm('z', -0.5))
                g.turn('iron', [(0, 0), (0, 0.014), (0.03, 0.014), (0.03, 0)], (ax_ * 0.70, ay - H - 0.065, 0.0), 'z', 14)
            a.geo(f'tlev{body}', lever, at=(0, H, zt))
        else:
            # its own wastegate on a stub, with a short pipe to nowhere
            def gate(g):
                g.tube(heat(0.10, 0.0, 1, 'heat0', ('heat1', 'heat2', 'heat3')), bend([(xf - 0.02, -0.11, 0), (xf + 0.10, -0.06, -0.01), (xf + 0.115, 0.06, -0.01)], 0.06, 8), 0.030, 14)
                g.turn('steel', [(0.055, 0.026), (0.055, 0.044), (0.075, 0.044), (0.075, 0.036), (0.120, 0.036)], (xf + 0.115, 0, -0.01), 'y', 24)
                g.tube(heat(0.10, 0.24, 0, 'heat0', ('heat1', 'heat2', 'heat3')), bend([(xf + 0.115, 0.095, -0.01), (xf + 0.21, 0.10, -0.01), (xf + 0.25, 0.10, -0.10)], 0.05, 6), 0.024, 14, caps=False)
            a.geo('tgate', gate, at=(0, H, zt))
            def top(g):
                g.turn('accent', [(0, 0.030), (0, 0.052), (0.016, 0.052), (0.016, 0.040), (0.026, 0.040), (0.026, 0.050), (0.036, 0.050), (0.036, 0.040), (0.046, 0.040), (0.046, 0.050), (0.062, 0.050, 0.012), (0.078, 0.030), (0.078, 0.012), (0.092, 0.012), (0.092, 0)], n=28)
            a.geo('tgatetop', top, at=(xf + 0.115, H + 0.120, zt - 0.01))
            a.ring(bolt(grade), 6, 0.044, (xf + 0.115, H + 0.136, zt - 0.01), s=0.005)
            line(a, 'tgatel', [(xf + 0.115, H + 0.215, zt - 0.01), (xf + 0.10, H + 0.27, zt - 0.05), (0.13, H + 0.31, zt - 0.17), (0.05, H + 0.30, zc + 0.03), (0.035, H + Rw + r1 * 1.0, zc)], 0.007, 'braid', dirs=((0, 1, 0), (0, 1, 0)))
        # ---- what the better ones get on top
        if grade >= RACE:
            n = 8 if not big else 12
            a.ring(CAP(), n, Rw + r1 * 0.36, (0, H, zc - r1 * 0.90), '-z', 0.2, s=0.0055, col={'billet': 'gold'} if grade == ELITE else None)
        if big and grade >= RACE:                   # velocity stack
            def horn(g):
                R0 = Rw * 0.76 + 0.013
                prof = [(0.0, R0 + 0.006), (0.03, R0 + 0.004), (0.06, R0 + 0.010), (0.085, R0 + 0.026), (0.098, R0 + 0.046), (0.099, R0 + 0.056)]
                g.turn('accent', prof + [(0.106, R0 + 0.056), (0.107, R0 + 0.044), (0.094, R0 + 0.020), (0.06, R0 + 0.002), (0.0, R0 - 0.004)], ax='-z', n=40, crease=50)
            a.geo('thorn', horn, at=(0, H, zc - inlet), col={'accent': 'carbon'} if grade == ELITE else None)
        if grade == ELITE and q:
            a.geo('tcarbon', lambda g: g.turn('carbon', [(r1 * 0.72, Rw + r1 * 0.80), (r1 * 1.03, Rw * 1.02, 0.012), (r1 * 1.12, Rw * 0.80 + 0.012)], ax='-z', n=48), at=(0, H, zc))
        # maker's plate on the snail
        flat = r1 * 1.012 if not q else 0.0455
        if not (q and grade == ELITE): a.geo(f'tplate{trim}', lambda g: g.text('print' if grade < SPORT else 'accent', {'stock': 'OEM', 'street': 'T25', 'quick': 'QUICK', 'giant': 'GIANT'}[trim], 0.020 if not big else 0.028, lambda p: (lambda f, r: np.stack([r * np.cos(f), r * np.sin(f), np.full(len(p), -flat)], 1))(math.pi / 2 + p[:, 0] / (Rw + r1 * 1.0), Rw + r1 * 0.72 + p[:, 1])), at=(0, H, zc))
    model(name, build)


def turbos():
    turbo('stock', 0, 'stock'); turbo('street', 1, 'street')
    for g in (2, 3, 4): turbo(f'quick{g}', g, 'quick', 1.12); turbo(f'giant{g}', g, 'giant')


# ----------------------------------------------------------------------------------------------------------------- trolley
def trolley():
    """The tool cart: stands on the floor, the mat on top is at 0.62 m. Drawers to the front (-z), things on a shelf below."""
    W, D, T = 1.20, 0.78, 0.62
    def body(g):
        # top tray with a raised edge and a rubber mat
        g.plate('red', rpoly([(-W / 2, -D / 2, 0.035), (W / 2, -D / 2, 0.035), (W / 2, D / 2, 0.035), (-W / 2, D / 2, 0.035)], 4), 0.045, (0, T - 0.026, 0), FLAT, bevel=0.006)
        rim = rpoly([(-W / 2 + 0.012, -D / 2 + 0.012, 0.03), (W / 2 - 0.012, -D / 2 + 0.012, 0.03), (W / 2 - 0.012, D / 2 - 0.012, 0.03), (-W / 2 + 0.012, D / 2 - 0.012, 0.03)], 4)
        g.tube('red', np.stack([rim[:, 0], np.full(len(rim), T + 0.004), rim[:, 1]], 1), 0.013, 8, closed=True)
        g.plate('rubber', rpoly([(-W / 2 + 0.05, -D / 2 + 0.05, 0.02), (W / 2 - 0.05, -D / 2 + 0.05, 0.02), (W / 2 - 0.05, D / 2 - 0.05, 0.02), (-W / 2 + 0.05, D / 2 - 0.05, 0.02)], 2), 0.006, (0, T - 0.003, 0), FLAT, bevel=0.002)
        # chest with drawers, posts, lower shelf
        g.box('redDark', (W - 0.10, 0.215, D - 0.10), (0, T - 0.155, 0), 0.006)
        for x in (-1, 1):
            for z in (-1, 1): g.box('dark', (0.042, 0.44, 0.042), (x * (W / 2 - 0.055), 0.32, z * (D / 2 - 0.055)), 0.005)
        g.box('red', (W - 0.07, 0.030, D - 0.07), (0, 0.135, 0), 0.008)
        for s in (-1, 1): g.box('red', (W - 0.07, 0.050, 0.012), (0, 0.160, s * (D / 2 - 0.041)), 0.004)
        for s in (-1, 1): g.box('red', (0.012, 0.050, D - 0.07), (s * (W / 2 - 0.041), 0.160, 0), 0.004)
        # push bar on the left
        g.tube('steel', bend([(-W / 2 + 0.01, T - 0.05, -0.27), (-W / 2 - 0.085, T - 0.02, -0.27), (-W / 2 - 0.085, T - 0.02, 0.27), (-W / 2 + 0.01, T - 0.05, 0.27)], 0.05, 4), 0.012, 8)
        g.tube('rubber', [(-W / 2 - 0.085, T - 0.02, -0.18), (-W / 2 - 0.085, T - 0.02, 0.18)], 0.017, 10)
    def drawer(g):
        g.box('red', (0.350, 0.088, 0.016), (0, 0, 0), 0.006)
        g.box('gap', (0.300, 0.010, 0.004), (0, 0.030, -0.008), seg=0)
        g.tube('billet', bend([(-0.125, 0.012, -0.006), (-0.125, 0.012, -0.030), (0.125, 0.012, -0.030), (0.125, 0.012, -0.006)], 0.012, 2), 0.0065, 7)
        g.box('cream', (0.060, 0.018, 0.003), (0.0, -0.020, -0.009), seg=0)
    def castor(g):
        g.turn('rubber', [(-0.020, 0.030), (-0.020, 0.050, 0.008), (0.020, 0.050, 0.008), (0.020, 0.030)], (0, 0.050, 0.022), 'x', 18)
        g.turn('steel', [(-0.021, 0), (-0.021, 0.030), (0.021, 0.030), (0.021, 0)], (0, 0.050, 0.022), 'x', 14)
        for s in (-1, 1): g.plate('steel', rpoly([(-0.040, -0.012, 0.01), (-0.012, -0.012, 0.01), (0.020, 0.056), (-0.030, 0.056)], 2), 0.005, (s * 0.028, 0.050, 0), SIDE, bevel=0.001)
        g.box('steel', (0.066, 0.008, 0.066), (0, 0.108, 0), 0.002, seg=0)
        g.box('amber', (0.034, 0.006, 0.040), (0, 0.082, -0.040), 0.002, rotm('x', -0.5), 0)
    def toolbox(g):
        g.box('blue', (0.34, 0.135, 0.19), (0, 0.068, 0), 0.008)
        g.box('blue', (0.35, 0.030, 0.20), (0, 0.150, 0), 0.010)
        g.tube('billet', bend([(-0.08, 0.165, 0), (-0.08, 0.200, 0), (0.08, 0.200, 0), (0.08, 0.165, 0)], 0.02, 3), 0.008, 8)
        for s in (-1, 1): g.box('billet', (0.028, 0.045, 0.010), (s * 0.10, 0.130, -0.100), 0.003)
    def can(g):
        g.turn('amber', [(0, 0), (0, 0.040, 0.004), (0.150, 0.040, 0.010), (0.168, 0.022), (0.172, 0.022)], n=18)
        g.turn('cream', [(0.045, 0.0405), (0.105, 0.0405)], n=18)
        g.turn('black', [(0.170, 0.016), (0.200, 0.014), (0.200, 0)], n=12)
    def wrench(g):
        L = 0.13
        jaw = lambda s: [(s * (L + 0.012), 0.024 * s), (s * (L + 0.040), 0.018 * s), (s * (L + 0.046), 0.008 * s), (s * (L + 0.018), 0.009 * s), (s * (L + 0.014), 0), (s * (L + 0.018), -0.009 * s), (s * (L + 0.046), -0.008 * s), (s * (L + 0.040), -0.018 * s), (s * (L + 0.012), -0.024 * s)]
        g.plate('billet', [(-L, 0.010), (L, 0.010)][::-1] + jaw(-1)[::1][::-1][::-1] + [(-L, -0.010), (L, -0.010)] + jaw(1)[::-1], 0.010, (0, 0.005, 0), FLAT, bevel=0.002)
    def rag(g):
        # a cloth over the right edge of the tray
        n, m = 16, 11
        P = np.zeros((n, m, 3))
        for i in range(n):
            u = i / (n - 1) * 0.36                      # along the cloth, over the edge
            for k in range(m):
                v = (k / (m - 1) - 0.5) * 0.22
                f = 0.010 * math.sin(v * 62 + u * 6) * min(1, max(0, (u - 0.10) / 0.14))
                if u < 0.12: q = (W / 2 - 0.125 + u, T + 0.012 + 0.012 * min(1, u / 0.09) + 0.002 * math.sin(v * 40), v)
                elif u < 0.17: a = (u - 0.12) / 0.05 * math.pi / 2; q = (W / 2 - 0.005 + 0.024 * math.sin(a), T + 0.024 * math.cos(a), v)
                else: q = (W / 2 + 0.020 + f + 0.006, T - (u - 0.17) * (1 + 0.10 * math.sin(v * 14)), v * (1 + (u - 0.17) * 0.5))
                P[i, k] = q
        g.sheet('cloth', P, 0.004)
    def driver(g):
        g.turn('lead', [(0, 0), (0, 0.010), (0.010, 0.013), (0.060, 0.012), (0.075, 0.007)], n=8)
        g.turn('billet', [(0.075, 0.0035), (0.170, 0.0035), (0.180, 0.002), (0.180, 0)], n=6)
    def build(a):
        a.geo('tbody', body)
        for i in range(3):
            for k in range(2): a.geo('tdrawer', drawer, at=((i - 1) * 0.362, T - 0.108 - k * 0.098, -D / 2 + 0.042))
        for x in (-1, 1):
            for z in (-1, 1): a.geo('tcastor', castor, at=(x * (W / 2 - 0.055), 0, z * (D / 2 - 0.055)), rot=rotm('y', 0.4 * x * z + (0.3 if x > 0 else 0)))
        a.geo('ttoolbox', toolbox, at=(0.26, 0.150, -0.10), rot=rotm('y', 0.12))
        a.geo('tcan', can, at=(-0.05, 0.150, -0.20)); a.put('tcan', (-0.15, 0.150, -0.15), rotm('y', 1), col={'amber': 'cloth'}); a.put('tcan', (-0.10, 0.150, 0.02), col={'amber': 'lead'})
        a.geo('twrench', wrench, at=(-0.37, 0.151, -0.18), rot=rotm('y', 0.35))
        a.put('twrench', (-0.40, 0.151, -0.08), rotm('y', 0.10), 0.8)
        a.geo('trag', rag, at=(0, 0, 0.16))
        # on the mat, out of the way of the part: a wrench and two screwdrivers
        a.put('twrench', (0.30, T, -0.305), rotm('y', 0.06), 0.9)
        a.geo('tdriver', driver, at=(0.02, T + 0.013, -0.315), rot=aim((-1, 0, 0.10))); a.put('tdriver', (-0.02, T + 0.013, -0.285), aim((-1, 0, 0.18)), col={'lead': 'amber'})
    model('trolley', build)


# ------------------------------------------------------------------------------------------------------------------- build
SHELVES = {'trolley': trolley, 'turbo': turbos, 'engine': engines, 'transmission': gearboxes, 'tires': tires, 'suspension': suspension, 'brakes': brakes, 'nitro': nitros}


def build_parts(out, only=()):
    """Writes one file per slot."""
    os.makedirs(out, exist_ok=True)
    for slot, fn in SHELVES.items():
        if [q for q in only if q != '-v'] and slot not in only: continue
        for d in (PIECES, ASMS, MODELS): d.clear()
        fn()
        ao = bake()
        names, meta = pack()
        size = write(os.path.join(out, slot + '.glb'), names, ao, meta)
        tris = sum(len(PIECES[n][3]) for n in names)
        big = max((sum(len(PIECES[p][3]) for p, _ in flatten(a)), n) for n, (a, _) in MODELS.items())
        if '-v' in only: print('\n'.join(f'   {n} {len(PIECES[n][3])}' for n in sorted(names, key=lambda n: -len(PIECES[n][3]))[:28]))
        print(f'PARTS {slot}: {size/1024:.0f} KB, {len(names)} pieces, {tris} tris, largest {big[1]} {big[0]} tris', flush=True)
