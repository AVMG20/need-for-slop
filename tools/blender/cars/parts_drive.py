"""Gearboxes: an ordinary one, a short racing box with its gears in the open, and a long finned one with a cooler.
Shaft along z, the bell housing opens to the front (-z)."""
import numpy as np
from partkit import *

H = 0.215                                       # height of the shaft


def oct_(w, h, c, y=0.0): return rpoly([(-w + c, y - h), (w - c, y - h), (w, y - h + c), (w, y + h - c), (w - c, y + h), (-w + c, y + h), (-w, y + h - c), (-w, y - h + c)], 1)


def gear(g):
    """Straight-cut gear, radius 1, 0.3 thick, around z."""
    n, p = 18, []
    for i in range(n):
        a = TAU * i / n
        for da, r in ((-0.085, 0.86), (-0.045, 1.0), (0.045, 1.0), (0.085, 0.86)): p.append((r * math.cos(a + da), r * math.sin(a + da)))
    g.plate('steel', p, 0.30, bevel=0.018)
    g.turn('billet', [(-0.20, 0.62), (-0.20, 0.40), (0.20, 0.40), (0.20, 0.62)][::-1], ax='z', n=16)


def bell(a, grade, back):
    """Bell housing with its mouth at z = -0.30, its back at z = `back`."""
    def f(g):
        z0, r0 = -0.30, 0.200
        g.turn('alu', [(z0, r0 - 0.010), (z0, r0 + 0.006), (z0 + 0.016, r0 + 0.006), (z0 + 0.020, r0 - 0.008), (z0 + 0.07, r0 - 0.018, 0.03), (back - 0.02, 0.118, 0.02), (back, 0.118)], ax='z', n=36)
        g.turn('gap', [(back - 0.03, 0.0), (back - 0.03, 0.105), (z0 + 0.075, r0 - 0.030), (z0, r0 - 0.010)][::-1], ax='z', n=36)
        for i in range(10):
            t = TAU * (i + 0.5) / 10; u = np.array([math.cos(t), math.sin(t), 0])
            g.box('alu', (0.008, 0.022, 0.132), u * 0.150 + [0, 0, -0.176], 0.002, rotm('z', t - math.pi / 2) @ rotm('x', 0.527), 0)
        # clutch side: plate, bearing and the splined shaft
        g.turn('steel', [(-0.150, 0), (-0.150, 0.050), (-0.170, 0.050), (-0.172, 0.034), (-0.200, 0.034), (-0.200, 0.018)][::-1], ax='z', n=20)
        g.turn('billet', [(-0.33, 0), (-0.33, 0.010), (-0.32, 0.015), (-0.15, 0.015)], ax='z', n=8, crease=20)
        for i in range(8): g.box('billet', (0.004, 0.005, 0.07), (0.0165 * math.cos(TAU * i / 8), 0.0165 * math.sin(TAU * i / 8), -0.275), rot=rotm('z', TAU * i / 8 - math.pi / 2), seg=0)
    a.geo(f'gbell{back}', f, at=(0, H, 0), col=metal(grade))
    a.ring(bolt(grade), 12, 0.199, (0, H, -0.284), 'z', 0.1, s=0.0085, col=gold(grade))


def metal(grade): return {0: {'alu': 'iron'}, 1: None, 2: None}.get(grade, {'alu': 'billet'})
def gold(grade): return {'billet': 'gold'} if grade == ELITE else None


def flange_out(a, z, grade, s=1.0):
    def f(g):
        g.turn('steel', [(0, 0.045), (0.02, 0.045), (0.02, 0.030), (0.045, 0.030), (0.045, 0.062), (0.060, 0.062), (0.060, 0.030), (0.066, 0.028), (0.066, 0)], ax='z', n=24)
    k = a.spin((0, H, z), (0, 0, 1), 0.5)
    a.geo('gflange', f, at=(0, H, z), s=s, group=k)
    a.ring(CAP(), 6, 0.047 * s, (0, H, z + 0.060 * s), 'z', s=0.007, group=k, col={'billet': 'accent'} if grade >= SPORT else {'billet': 'steel'})


def feet(a, zs):
    def f(g):
        for s in (-1, 1): g.box('dark', (0.026, 0.115, 0.036), (s * 0.085, 0.055, 0), 0.003, rotm('z', s * 0.25), 0)
        g.box('dark', (0.26, 0.020, 0.044), (0, 0.010, 0), 0.003)
        g.box('rubber', (0.13, 0.014, 0.040), (0, 0.100, 0), 0.003, seg=0)
    for z in zs: a.geo('gfoot', f, at=(0, 0, z))


def knob(g, r=0.030):
    g.turn('accent', [(0, 0.010), (0.006, 0.014), (0.022, r * 0.92), (0.036, r), (0.052, r * 0.86), (0.062, r * 0.5), (0.064, 0)], n=18, crease=60)


def lever(a, at, grade, tall=0.24):
    def boot(g):
        g.box('dark', (0.110, 0.012, 0.120), (0, 0.006, 0), 0.004)
        g.turn('rubber', [(0.010, 0.050), (0.018, 0.052), (0.026, 0.040), (0.034, 0.043), (0.042, 0.031), (0.050, 0.034), (0.058, 0.021), (0.070, 0.012)], n=18, crease=60)
    a.geo('gboot', boot, at=at)
    for sx in (-1, 1):
        for sz in (-1, 1): a.put(bolt(grade), (at[0] + sx * 0.044, at[1] + 0.012, at[2] + sz * 0.049), s=0.006)
    tilt = rotm('x', 0.16)
    a.geo(f'grod{tall}', lambda g: g.turn('billet', [(0.05, 0.0075), (tall, 0.006)], n=10), at=at, rot=tilt)
    a.geo('gknob', knob, at=np.array(at) + tilt @ [0, tall - 0.005, 0], rot=tilt, col={'accent': 'black'} if grade < SPORT else None)


def standard(grade):
    def build(a):
        bell(a, grade, -0.10)
        def case(g):
            g.plate('alu', oct_(0.108, 0.112, 0.040), 0.250, (0, 0, 0.020), bevel=0.006)
            for z in (-0.095, 0.140): g.plate('alu', oct_(0.122, 0.126, 0.044), 0.016, (0, 0, z), bevel=0.003)
            for i in range(3):
                for s in (-1, 1): g.box('alu', (0.010, 0.130, 0.009), (s * 0.111, 0, -0.035 + i * 0.055), 0.002, seg=0)
            for s in (-1, 1): g.box('alu', (0.012, 0.010, 0.220), (s * 0.110, 0.0, 0.020), 0.002, seg=0)
            g.turn('alu', [(0.145, 0.105), (0.165, 0.098), (0.270, 0.058), (0.330, 0.054), (0.330, 0.062), (0.345, 0.062), (0.345, 0.030)], ax='z', n=24)
            for i in range(6):
                t = TAU * (i + 0.5) / 6; g.box('alu', (0.007, 0.030, 0.12), (0.080 * math.cos(t), 0.080 * math.sin(t), 0.210), 0.002, rotm('z', t - math.pi / 2) @ rotm('x', 0.36), 0)
            g.turn('brass', [(0, 0.014), (0.010, 0.014), (0.010, 0)], (0.108, -0.055, 0.090), 'x', 6)
            g.box('dark', (0.040, 0.030, 0.040), (0.112, 0.055, -0.045), 0.004, seg=0)
        a.geo('gcase', case, at=(0, H, 0), col=metal(grade))
        for i in range(8): a.put(bolt(grade), (0.116 * math.cos(TAU * (i + .5) / 8), H + 0.119 * math.sin(TAU * (i + .5) / 8), 0.132), rotm('x', -math.pi / 2), 0.007)
        lever(a, (0, H + 0.110, 0.035), grade)
        flange_out(a, 0.345, grade)
        feet(a, (-0.02, 0.20))
    return build


def short(grade):
    """A racing box without its lid: you look at the gears."""
    race = grade >= RACE
    def build(a):
        bell(a, max(grade, 1), -0.10)
        z0, z1 = -0.085, 0.215
        def frame(g):
            for z, t in ((z0, 0.020), (z1, 0.022)): g.plate('alu', oct_(0.142, 0.142, 0.050, -0.010), t, (0, 0, z), bevel=0.004)
            for x, y in ((-0.118, 0.100), (0.118, 0.100), (-0.118, -0.122), (0.118, -0.122)):
                g.turn('billet', [(z0, 0.013), (z1, 0.013)], (x, y, 0), 'z', 12)
            g.plate('alu', rpoly([(-0.125, -0.150), (0.125, -0.150), (0.140, -0.130), (0.140, -0.096), (-0.140, -0.096), (-0.140, -0.130)], 1), z1 - z0, (0, 0, (z0 + z1) / 2), bevel=0.003)
            for i in range(6): g.box('alu', (0.288, 0.008, 0.010), (0, -0.116, z0 + 0.04 + i * 0.046), 0.001, seg=0)
            g.turn('alu', [(0.222, 0.088), (0.240, 0.082), (0.270, 0.056), (0.300, 0.054), (0.300, 0.030)], ax='z', n=24)
            for y in (0.047, -0.062): g.turn('billet', [(z0, 0.014), (z1, 0.014)], (0, y, 0), 'z', 10)
            for i in range(3): g.turn('steel', [(z0, 0.006), (z1, 0.006)], (0.072 - i * 0.012 + 0.012, 0.112 + i * 0.012, 0), 'z', 8)
        a.geo('gframe', frame, at=(0, H, 0), col=metal(max(grade, 1)))
        for z, d in ((z0 - 0.0100, '-z'), (z1 + 0.011, 'z')):
            for x, y in ((-0.118, 0.100), (0.118, 0.100), (-0.118, -0.122), (0.118, -0.122)): a.put(CAP(), (x, H + y, z), d, 0.011, col={'billet': 'accent'})
        # two shafts of gears, each pair fills the same distance
        up = a.spin((0, H + 0.047, 0), (0, 0, 1), 1.0); dn = a.spin((0, H - 0.062, 0), (0, 0, 1), -1.0)
        big = [0.074, 0.068, 0.061, 0.054, 0.047] if race else [0.074, 0.064, 0.053, 0.045]
        n = len(big); st = (z1 - z0 - 0.055) / n
        for i, r in enumerate(big):
            z = z0 + 0.030 + st * (i + 0.5); w = st * 0.52 / 0.30
            a.put(piece('gear', gear), (0, H + 0.047, z), s=(r, r, w), group=up, col={'steel': 'gold'} if grade == ELITE and i % 2 else {'steel': 'billet'})
            a.put('gear', (0, H - 0.062, z), rotm('z', 0.17), (0.114 - r, 0.114 - r, w), group=dn)
            a.geo('gdog', lambda g: [g.turn('accent', [(-0.007, 0.020), (-0.007, 0.047), (0.007, 0.047), (0.007, 0.020)], ax='z', n=12, crease=20)], at=(0, H + 0.047, z + st * 0.5), group=up)
        # sequential shifter: a tower with a long lever and a rod to the box
        def tower(g):
            for s in (-1, 1): g.plate('accent', rpoly([(-0.045, 0), (0.045, 0), (0.020, 0.115, 0.018), (-0.020, 0.115, 0.018)], 3), 0.008, (s * 0.024, 0, 0), SIDE, holes=[circle((0, 0.045), 0.015, 12)], bevel=0.002)
            g.box('accent', (0.075, 0.010, 0.11), (0, 0.005, 0), 0.002)
            g.turn('billet', [(-0.036, 0), (-0.036, 0.009), (0.036, 0.009), (0.036, 0)], (0, 0.098, 0), 'x', 10)
        a.geo('gtower', tower, at=(0.0, H + 0.130, 0.150))
        a.geo('glid', lambda g: g.box('alu', (0.150, 0.014, 0.150), (0, 0, 0), 0.003), at=(0, H + 0.127, 0.150), col=metal(grade))
        t = rotm('x', 0.14)
        a.geo('glever', lambda g: (g.turn('billet', [(-0.05, 0.009), (0.02, 0.010), (0.20, 0.0065)], n=10), g.turn('black', [(0.19, 0.013), (0.20, 0.015), (0.275, 0.015), (0.285, 0.010), (0.285, 0)], n=12), g.turn('accent', [(0.186, 0.014), (0.186, 0.017), (0.194, 0.017), (0.194, 0.014)], n=12)), at=(0, H + 0.228, 0.150), rot=t)
        def rod(g):
            g.tube('billet', [(0.045, 0.060, 0.150), (0.085, -0.02, 0.02)], 0.006, 8)
            for p in ((0.045, 0.060, 0.150), (0.085, -0.02, 0.02)): g.ball('steel', 0.022, p, nu=10, nv=7)
        a.geo('grodl', rod, at=(0, H + 0.130, 0))
        if race: line(a, 'gwire', [(0.10, H + 0.10, z1 + 0.005), (0.12, H + 0.16, z1 + 0.05), (0.05, H + 0.20, z1 + 0.04), (0.02, H + 0.17, 0.190)], 0.006, 'hose', ends=(False, False), n=14)
        if grade == ELITE: line(a, 'goil', [(0.130, H - 0.12, z0 + 0.06), (0.185, H - 0.10, z0 + 0.08), (0.190, H + 0.02, z0 + 0.12), (0.150, H + 0.09, z1 - 0.06), (0.120, H + 0.115, z1 - 0.01)], 0.009, 'braid', n=18)
        flange_out(a, 0.300, grade)
        feet(a, (0.0, 0.17))
    return build


def long(grade):
    """Twice as many ribs, a deep case and a cooler on its side."""
    race = grade >= RACE
    def build(a):
        bell(a, max(grade, 1), -0.10)
        z1 = 0.300
        def case(g):
            g.plate('alu', oct_(0.104, 0.130, 0.040, 0.012), z1 + 0.09, (0, 0, (z1 - 0.09) / 2), bevel=0.006)
            for z in (-0.092, 0.095, z1): g.plate('alu', oct_(0.124, 0.150, 0.048, 0.012), 0.018, (0, 0, z), bevel=0.003)
            g.turn('alu', [(z1, 0.100), (z1 + 0.02, 0.094), (z1 + 0.09, 0.060), (z1 + 0.150, 0.056), (z1 + 0.150, 0.066), (z1 + 0.166, 0.066), (z1 + 0.166, 0.030)], ax='z', n=24)
            for i in range(6):
                t = TAU * (i + 0.5) / 6; g.box('alu', (0.007, 0.026, 0.085), (0.081 * math.cos(t), 0.081 * math.sin(t), z1 + 0.052), 0.002, rotm('z', t - math.pi / 2) @ rotm('x', 0.42), 0)
        a.geo('glcase', case, at=(0, H, 0), col=metal(max(grade, 1)))
        def fin(g): g.plate('alu', oct_(0.119, 0.145, 0.047, 0.012), 0.006, bevel=0.0015)
        for i in range(6 if not race else 8):
            for z in (-0.092, 0.095):
                m = 6 if not race else 8
                a.geo('gfin', fin, at=(0, H, z + (i + 1) * 0.19 / (m + 1)), col={'alu': 'accent'} if race and z > 0 and grade == ELITE else metal(max(grade, 1)))
        for z in (0.106, z1 + 0.010):
            for i in range(8): a.put(bolt(grade), (0.116 * math.cos(TAU * (i + .5) / 8), H + 0.012 + 0.140 * math.sin(TAU * (i + .5) / 8), z), 'z', 0.007, col=gold(grade))
        # pan underneath
        a.geo('gpan', lambda g: (g.box('accent', (0.200, 0.030, 0.300), (0, 0, 0), 0.006), [g.box('accent', (0.190, 0.008, 0.012), (0, -0.018, -0.12 + i * 0.04), 0.001, seg=0) for i in range(7)]), at=(0, H - 0.135, 0.10))
        # cooler with its lines
        def cooler(g):
            g.box('black', (0.022, 0.130, 0.200), (0, 0, 0), 0.002, seg=0)
            for i in range(9): g.box('steel', (0.030, 0.005, 0.196), (0, -0.056 + i * 0.014, 0), seg=0)
            for s in (-1, 1): g.box('accent', (0.036, 0.146, 0.018), (0, 0, s * 0.106), 0.004)
        c = np.array([0.185, H + 0.030, 0.150])
        if grade >= SPORT:
            a.geo('gcooler', cooler, at=c)
            for z in (0.05, 0.25): a.geo('gstrut', lambda g: g.box('dark', (0.065, 0.012, 0.012), seg=0), at=(0.142, H + 0.03, z))
            cl = 'braid' if race else 'hose'
            line(a, 'gl1' + cl, [c + [0, 0.076, -0.106], c + [0.0, 0.115, -0.115], c + [-0.05, 0.115, -0.16], (0.090, H + 0.105, -0.045)], 0.009, cl, n=16)
            line(a, 'gl2' + cl, [c + [0, 0.076, 0.106], c + [0.0, 0.125, 0.115], c + [-0.05, 0.120, 0.150], (0.060, H + 0.075, z1 + 0.04)], 0.009, cl, n=16)
        lever(a, (0, H + 0.142, 0.200), grade, 0.30)
        flange_out(a, z1 + 0.166, grade, 1.15)
        feet(a, (0.0, 0.23))
    return build


def gearboxes():
    def m(name, fn, s, dz):
        def b(whole):
            a = Asm(); fn(a); whole.put(a, (0, 0, dz), s=s)
        model(name, b, 0.78)
    m('stock', standard(0), 1.22, 0.0); m('street', standard(1), 1.22, 0.0)
    for g in (2, 3, 4): m(f'short{g}', short(g), 1.30, 0.04); m(f'long{g}', long(g), 1.16, -0.08)
