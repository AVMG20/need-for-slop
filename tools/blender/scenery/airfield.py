"""Solara Airfield: aircraft, hangars, terminal and tower, and everything that drives or stands on the apron.
Aircraft are drawn along x with the nose at +x."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../web/src/assets/models/scenery')
kit = Kit(os.path.join(OUT, 'airfield.glb'))
WHITE, CONC, IRON, STEEL, GREY, DARK, RUB = '#f3f1ea', '#b9b6ae', '#2f343d', '#97a1ab', '#c9ced2', '#23262d', '#26282d'
W1, W2, ACC = Mat('#ffffff', TINT), Mat('#ffffff', TINT2), Mat('#ffffff', ACCENT)
SHEET, SHEETA = Mat('#ffffff', TINT, 0, 3), Mat('#ffffff', ACCENT, 0, 3)
LAMPM = Mat('#ffe9c0', LAMP)


def done(b, view=900, dist=3, strength=.55, slim=0, **meta): b.meta = {'view': view, 'lod': 90, **meta}; kit.add(b, slim=slim, dist=dist, strength=strength)


def win(W, u, v, w, h, frame=WHITE, pat=3, q=1): W.box(u - w / 2 - .12, v - .12, u + w / 2 + .12, v + h + .12, 0, .1, frame); W.quad(u - w / 2, v, u + w / 2, v + h, Mat(frame, WINDOW, W.rnd(u, v), pat, q), .11)


def block(b, x0, x1, z0, z1, y0, y1, m):
    ws = walls(b, x1 - x0, z1 - z0, y0, (x0 + x1) / 2, (z0 + z1) / 2)
    for W in ws: W.quad(0, 0, W.w, y1 - y0, m)
    return ws


# ---- aircraft parts --------------------------------------------------------------------------------------------------------
def body(b, S, mat, n=18):
    """Fuselage through stations (x, y centre, half height, half width). mat(i, k, a) gives the paint; a = 0 at the top."""
    def ring(q): x, y, ry, rz = q; return [(V3((x, y + math.cos(a) * ry, math.sin(a) * rz)), V3((0, math.cos(a) / ry, math.sin(a) / rz)).normalized()) for a in (2 * math.pi * k / n for k in range(n + 1))]
    for i, (p, q) in enumerate(zip(S, S[1:])):
        A, C = ring(p), ring(q); sl = V3((-(q[2] - p[2]) / max(.01, abs(q[0] - p[0])), 0, 0)) * (1 if q[0] > p[0] else -1)
        for k in range(n):
            pts = [A[k][0], C[k][0], C[k + 1][0], A[k + 1][0]]; ns = [(v[1] + sl).normalized() for v in (A[k], C[k], C[k + 1], A[k + 1])]
            keep = [j for j in range(4) if (pts[j] - pts[j - 1]).length > 1e-4]
            if len(keep) > 2: pts, ns = [pts[j] for j in keep], [ns[j] for j in keep]
            if (pts[1] - pts[0]).cross(pts[2] - pts[0]).dot(ns[0]) < 0: pts.reverse(); ns.reverse()
            b.poly(pts, mat(i, k, 2 * math.pi * (k + .5) / n), None, ns)


def loft(b, S, m, tip=None, vertical=False):
    """Wing or fin through sections (leading edge point, chord, thickness)."""
    P = ((0, 0), (.10, .42), (.36, .55), (1, .03), (1, -.03), (.36, -.38), (.10, -.30))
    def sec(q): (x, y, z), c, t = q; return [V3((x - u * c, y, z + v * t)) if vertical else V3((x - u * c, y + v * t, z)) for u, v in P]
    R = [sec(q) for q in S]
    for i, (A, C) in enumerate(zip(R, R[1:])):
        mid = (sum(A, V3()) + sum(C, V3())) / (2 * len(P))
        for k in range(len(P)):
            j = (k + 1) % len(P); q = [A[k], A[j], C[j], C[k]]; o = sum(q, V3()) / 4 - mid
            if (q[1] - q[0]).cross(q[2] - q[0]).dot(o) < 0: q.reverse()
            b.poly(q, (tip or m) if i == len(R) - 2 and len(R) > 2 else m)
    for r in (R[0], R[-1]): b.poly(r, tip or m); b.poly(r[::-1], tip or m)


def engine(b, x, y, z, r, L, m, pylon=None):
    """Turbofan: lip, dark intake with fan and spinner, bypass, hot core. pylon = height of the wing above it."""
    with b.at(x, y, z, rz=-90):
        b.lathe([(r * .72, -L * .5), (r * .86, -L * .42), (r, -L * .05), (r, L * .32), (r * .97, L * .46), (r * .88, L * .5)], 16, m)
        b.lathe([(r * .88, L * .5), (r * .80, L * .46), (r * .78, L * .3)], 16, STEEL); b.lathe([(r * .78, L * .3), (.02, L * .3)][::1], 16, DARK, smooth=False); b.lathe([(r * .24, L * .3), (.02, L * .46)], 10, WHITE)
        b.lathe([(r * .30, -L * .72), (r * .52, -L * .5), (r * .72, -L * .5)], 14, STEEL); b.lathe([(.02, -L * .70), (r * .30, -L * .72)], 10, DARK)
        for i in range(12): a = 2 * math.pi * i / 12; c = 2 * math.pi * (i + .45) / 12; f = lambda A, q: (math.sin(A) * r * q, L * .302 + (.02 if q > .5 else .05), math.cos(A) * r * q); b.poly([f(a, .24), f(a, .77), f(c, .77), f(c, .24)], STEEL); b.poly([f(a, .24), f(a, .77), f(c, .77), f(c, .24)][::-1], STEEL)
    if pylon: b.extrude([(x - L * .55, y + r * .6), (x + L * .2, y + r * .6), (x + L * .05, y + pylon), (x - L * .75, y + pylon)], z - .14, z + .14, GREY)


def leg(b, x, y, z, r=.5, w=.34, pair=True):
    b.cyl(x, z, r, y, .13, .15, 7, STEEL)
    for s in ((-1, 1) if pair else (0,)): b.tube([(x, r, z + s * .42 - w / 2), (x, r, z + s * .42 + w / 2)], r, RUB, 12, caps=True); b.tube([(x, r, z + s * .42 - w / 2 - .01), (x, r, z + s * .42 + w / 2 + .01)], r * .45, GREY, 8, caps=True)


def strip(b, x0, x1, y, h, z, n, frame):
    """Row of cabin windows on both sides."""
    for s in (1, -1): q = [(x0, y, s * z), (x1, y, s * z), (x1, y + h, s * z), (x0, y + h, s * z)]; b.poly(q if s > 0 else q[::-1], Mat(frame, WINDOW, .55, 6, n), ((0, 0), (1, 0), (1, 1), (0, 1)) if s > 0 else ((1, 1), (0, 1), (0, 0), (1, 0))[::1])


def lights(b, tip, tail):
    for s, c in ((1, '#46ff80'), (-1, '#ff4030')): x, y, z = tip; b.box(x - .25, y - .06, s * z - .1, x + .15, y + .12, s * z + .1, Mat(c, BLINK, .1))
    b.box(tail[0] - .1, tail[1], -.08, tail[0] + .1, tail[1] + .2, .08, Mat('#ff3a20', BLINK, .5))


COCK = Mat('#2a3a4c', WINDOW, .4, 4, 1)

# ---- the freighter: high wing over the road, nose door open ----------------------------------------------------------------------
b = B('plane_freighter', 1)
C, R = 5.4, 4.15
S = [(-39, 9.6, .5, .4), (-34, 8.9, 1.5, 1.3), (-26, 7.4, 2.9, 2.7), (-17, 6.1, 3.8, 3.8), (-8, C, R, R), (10, C, R, R), (21, C, R, R)]
paint = lambda i, k, a: (Mat('#dfe3e4') if abs(math.pi - a) < 1.0 else ACC if 1.28 < abs((a + math.pi) % (2 * math.pi) - math.pi) < 1.75 and i > 1 else W1)
body(b, S, paint, 22)
ring = lambda q, x: [(x, C + math.cos(a) * R * q, math.sin(a) * R * q) for a in (2 * math.pi * k / 22 for k in range(23))]
A, D = ring(1, 21), ring(.9, 21); E_ = ring(.9, -6)
for k in range(22): b.quad(A[k], D[k], D[k + 1], A[k + 1], GREY); b.quad(D[k], E_[k], E_[k + 1], D[k + 1], '#5b636c')
b.poly(E_[:-1][::-1], '#3a4048'); b.poly(E_[:-1], '#3a4048'); b.box(-6, 2.6, -3.1, 21, 2.75, 3.1, '#7d858c'); [b.box(x, C + 3.3, -.8, x + .5, C + 3.45, .8, LAMPM) for x in (0, 6, 12, 18)]
for i in range(4): x = 15 - i * 4.4; b.box(x - 1.9, 2.75, -2.1, x + 1.9, 5.6, 2.1, ['#d8902a', '#d6d2c6', '#2f6fa0', '#4a7f5a'][i], ch=.1); [b.box(x - 1.95, 2.8, z, x + 1.95, 5.65, z + .12, IRON) for z in (-1.2, 1.1)]
with b.at(20.6, C + R * .96, 0, rz=74):   # visor, hinged up
    V = [(0, -R * .96, R, R), (5, -R * .98, R * .94, R * .95), (9.4, -R * 1.05, R * .74, R * .76), (12.6, -R * 1.18, R * .42, R * .46), (14, -R * 1.26, .12, .12)]; body(b, V, lambda i, k, a: ACC if 1.28 < abs((a + math.pi) % (2 * math.pi) - math.pi) < 1.75 else W1, 22)
    b.poly([(0.02, -R * .96 + math.cos(2 * math.pi * k / 22) * R, math.sin(2 * math.pi * k / 22) * R) for k in range(22)], '#4a525b'); b.poly([(0.02, -R * .96 + math.cos(2 * math.pi * k / 22) * R, math.sin(2 * math.pi * k / 22) * R) for k in range(22)][::-1], '#4a525b')
body(b, [(6, 9.2, .4, 1.0), (10, 9.5, 1.0, 1.7), (16, 9.5, 1.25, 1.9), (19.4, 9.3, 1.0, 1.6), (21.2, 8.9, .5, 1.0)], lambda i, k, a: COCK if i == 3 and abs((a + math.pi) % (2 * math.pi) - math.pi) < 1.2 else W1, 14)
b.quad((21, 2.7, 2.6), (30, .1, 2.6), (30, .1, -2.6), (21, 2.7, -2.6), '#8d959c'); b.quad((21, 2.4, -2.6), (30, 0, -2.6), (30, 0, 2.6), (21, 2.4, 2.6), IRON); [b.beam((21, 2.75, z), (30, .15, z), .12, .16, '#f0b428') for z in (-2.5, 2.5)]
b.box(-9, 8.6, -3.6, 7, 10.4, 3.6, W1, ch=.9)
for s in (1, -1):
    loft(b, [((5.5, 10.0, s * 2), 13, 2.0), ((2.4, 9.8, s * 14), 9.6, 1.4), ((-3.6, 9.3, s * 36), 4.6, .6), ((-4.4, 9.9, s * 37.4), 3.4, .3)], '#d5dadd', ACC); [engine(b, x + 4.6, 7.25, s * z, 1.45, 5.6, W1, 2.0) for x, z in ((.8, 13.5), (-1.6, 24))]
    loft(b, [((-31, 19.3, s * .4), 7, .8), ((-36, 18.9, s * 12.5), 3.4, .4)], '#d5dadd', ACC); [b.beam((x, 9.3 - .3, s * z), (x - 5, 9.0 - .3, s * z), .35, .3, GREY) for x, z in ((-5.4, 9), (-6, 18.5), (-6.4, 29))]
    b.box(-7, 1.1, s * 3.0, 3, 3.6, s * 4.9, W1, ch=.5); [leg(b, x, 1.8, s * 4.0, .72, .5) for x in (-5.4, -3.2, -1)]
loft(b, [((-23, 9.8, 0), 14, 1.5), ((-30, 18.6, 0), 9.4, 1.0), ((-30.6, 19.6, 0), 9, .8)], ACC, W1, True); leg(b, 17, 2.4, 0, .6, .4)
for s in (1, -1):
    with b.at(0, 0, 0, ry=0 if s > 0 else 180): b.text('SOLARA CARGO', (-4 if s > 0 else 4), 6.35, 4.02, 1.75, IRON, .05, res=2)
lights(b, (-4.6, 9.9, 37.4), (-31, 19.8)); done(b, 5000, 6, .6, slim=.25, w=62, d=10, h=20)

# ---- airliner, commuter, bizjet, light planes -----------------------------------------------------------------------------------------
def airliner(name, gear):
    b = B(name, 2); C, R = 3.7, 1.98
    S = [(-20, 4.9, .25, .2), (-17, 4.6, .8, .7), (-12.5, 4.1, 1.5, 1.45), (-7, C, R, R), (11, C, R, R), (14.4, C - .06, 1.86, 1.86), (17, C - .25, 1.42, 1.5), (18.9, C - .52, .78, .9), (19.7, C - .7, .1, .12)]
    body(b, S, lambda i, k, a: COCK if i == 6 and .25 < abs((a + math.pi) % (2 * math.pi) - math.pi) < 1.25 else ACC if (abs(math.pi - a) < .95 or i < 2) else W1, 20)
    strip(b, -11, 12.6, C + .32, .5, R + .0, 26, '#ffffff'); [(b.box(x - .5, C - .75, s * (R - .03), x + .5, C + 1.15, s * (R + .03), GREY)) for x in (13.7, -10.6) for s in (1, -1)]
    for s in (1, -1):
        loft(b, [((4.4, 2.5, s * 1.2), 7.2, 1.0), ((1.4, 2.9, s * 6.4), 4.6, .6), ((-3.6, 3.7, s * 16.6), 1.9, .25), ((-4.6, 5.3, s * 17.3), 1.0, .12)], '#d5dadd', ACC); engine(b, 3.6, 1.75, s * 5.7, 1.02, 3.6, ACC, .75); loft(b, [((-13.6, 5.0, s * .4), 3.6, .4), ((-17, 5.5, s * 6.2), 1.6, .15)], '#d5dadd')
        if gear: leg(b, -1.4, 2.4, s * 2.7, .55, .36)
        with b.at(ry=0 if s > 0 else 180): b.text('BAYLINE', 5.4 * s, C + 1.02, R * .86, .95, IRON, .05, res=2)
    loft(b, [((-11, 5.3, 0), 6.4, .5), ((-16.4, 11.2, 0), 2.6, .25)], ACC, None, True)
    if gear: leg(b, 13.4, 2.0, 0, .42, .26)
    lights(b, (-4.8, 5.3, 17.3), (-17.4, 11.2)); done(b, 5000, 3, .5, slim=.06, w=38, d=8, h=11.5)
airliner('plane_airliner', True); airliner('plane_flying', False)

b = B('plane_prop', 3); C, R = 2.7, 1.35   # high wing commuter, 22 m
body(b, [(-11.4, 3.5, .15, .12), (-8, 3.2, .75, .65), (-4.5, 2.85, 1.2, 1.15), (-1, C, R, R), (6, C, R, R), (8.4, C - .1, 1.1, 1.15), (10, C - .35, .6, .7), (10.7, C - .5, .1, .1)], lambda i, k, a: COCK if i == 5 and .2 < abs((a + math.pi) % (2 * math.pi) - math.pi) < 1.2 else ACC if abs(math.pi - a) < 1.05 else W1, 16); strip(b, -5.4, 5.8, C + .15, .46, R, 12, '#ffffff')
for s in (1, -1):
    loft(b, [((2.6, 4.2, s * .3), 3.0, .5), ((2.5, 4.25, s * 4.6), 2.9, .45), ((1.6, 4.5, s * 12), 1.6, .2)], '#d5dadd', ACC); loft(b, [((-9, 7.0, s * .1), 2.0, .25), ((-9.6, 7.1, s * 3.8), 1.2, .12)], '#d5dadd'); leg(b, .3, 2.4, s * 2.0, .45, .28); b.beam((.3, 1.9, s * 1.1), (.3, 2.2, s * 2.0), .3, .24, W1)
    with b.at(0, 0, s * 4.2, rz=-90): b.lathe([(.1, -1.6), (.5, -.6), (.56, 1.8), (.46, 3.3), (.32, 3.6)], 10, ACC, x=-3.75); b.lathe([(.3, 3.62), (.02, 4.2)], 10, IRON, x=-3.75)
    for j in range(6): a = j * math.pi / 3 + .3; f = V3((3.78, 3.75, s * 4.2)); d = V3((0, math.cos(a), math.sin(a))); t = V3((0, -math.sin(a), math.cos(a))); q = [f + d * .3 - t * .08, f + d * 1.75 - t * .13, f + d * 1.75 + t * .1 + V3((.06, 0, 0)), f + d * .3 + t * .1]; two(b, q, IRON, [V3((1, 0, 0))] * 4)
loft(b, [((-6.4, 3.7, 0), 4, .35), ((-9.0, 7.1, 0), 2.2, .2)], ACC, None, True); leg(b, 7.6, 1.8, 0, .34, .2); lights(b, (1.0, 4.5, 12), (-9.8, 7.2)); done(b, 3000, 2, .5, slim=.03, w=22, d=8, h=7.4)

b = B('plane_jet', 4); C, R = 1.85, .92   # bizjet, 15 m
body(b, [(-7.4, 2.4, .1, .08), (-5.4, 2.2, .5, .46), (-2.6, C, R, R), (3.6, C, R, R), (5.4, C - .08, .74, .78), (6.8, C - .3, .36, .42), (7.5, C - .4, .05, .05)], lambda i, k, a: COCK if i == 3 and .1 < abs((a + math.pi) % (2 * math.pi) - math.pi) < 1.15 else ACC if 1.75 < abs((a + math.pi) % (2 * math.pi) - math.pi) < 2.2 else W1, 14); strip(b, -1.8, 3.0, C + .1, .4, R, 6, '#ffffff')
for s in (1, -1): loft(b, [((.8, 1.2, s * .5), 3.0, .4), ((-2.0, 1.55, s * 6.6), 1.1, .12), ((-2.7, 2.3, s * 7.0), .6, .08)], '#d5dadd', ACC); engine(b, -3.4, 2.35, s * 1.5, .5, 2.4, W1); b.box(-4.0, 2.25, s * .7, -3.0, 2.45, s * 1.2, W1); loft(b, [((-6.0, 4.6, s * .05), 1.6, .16), ((-7.0, 4.65, s * 2.4), .8, .08)], '#d5dadd'); leg(b, -.9, 1.3, s * 1.3, .3, .2)
loft(b, [((-3.8, 2.6, 0), 3.2, .3), ((-6.0, 4.7, 0), 1.7, .16)], ACC, None, True); leg(b, 5.0, 1.3, 0, .24, .16); done(b, 1500, 1.5, .5, slim=.02, w=15, d=6, h=4.8)

def light(name, bi, seed):
    b = B(name, seed); C = 1.45
    body(b, [(-4.6, 1.75, .08, .06), (-2.6, 1.6, .34, .28), (-.8, C, .62, .52), (1.0, C, .64, .54), (2.4, C - .1, .46, .42), (2.7, C - .12, .3, .3)], lambda i, k, a: W1 if abs(math.pi - a) < 1.5 else ACC, 12); b.box(-.9, 1.85, -.46, 1.1, 2.45, .46, Mat('#33485c', WINDOW, .4, 4, 1), top=W1) if not bi else b.box(-1.3, 2.0, -.25, -.8, 2.3, .25, COCK)
    y = 2.55 if not bi else 2.9
    for s in (1, -1):
        loft(b, [((1.1, y, s * .1), 1.5, .2), ((.9, y + .1, s * 5.2), 1.1, .12)], W1, ACC); loft(b, [((-3.6, 1.75, s * .1), 1.0, .1), ((-3.9, 1.78, s * 1.6), .6, .06)], W1); b.beam((.3, 1.2, s * .5), (.2, y, s * (2.8 if not bi else 3.6)), .1, .07, W1)
        if bi: loft(b, [((.9, 1.1, s * .3), 1.4, .18), ((.8, 1.2, s * 4.9), 1.1, .12)], W1, ACC); [b.beam((x, 1.2, s * 3.6), (x + .1, y, s * 3.7), .08, .06, IRON) for x in (.6, -.1)]; b.beam((.5, 2.0, s * .3), (.5, y, s * .7), .06, .06, IRON)
        b.beam((.6, 1.1, s * .35), (.7, .35, s * 1.0), .12, .08, W1); b.tube([(.7, .28, s * 1.0 - .08), (.7, .28, s * 1.0 + .08)], .28, RUB, 10, caps=True)
    loft(b, [((-3.2, 1.8, 0), 1.4, .1), ((-4.0, 3.1, 0), .8, .07)], ACC, None, True)
    if bi: b.tube([(-4.4, .16, -.05), (-4.4, .16, .05)], .15, RUB, 8, caps=True)
    else: b.cyl(2.1, 0, .25, 1.1, .05, .05, 5, STEEL); b.tube([(2.1, .22, -.07), (2.1, .22, .07)], .22, RUB, 9, caps=True)
    b.lathe([(.16, 0), (.02, .35)], 8, ACC) if 0 else None
    for a in (.6, .6 + math.pi): d = V3((0, math.cos(a), math.sin(a))); t = V3((0, -math.sin(a), math.cos(a))); f = V3((2.78, C - .12, 0)); two(b, [f - t * .07, f + d * .95 - t * .09, f + d * .95 + t * .05, f + t * .07], IRON, [V3((1, 0, 0))] * 4)
    done(b, 900, 1, .5, slim=.008, w=8.4, d=10.4, h=3.2)
light('plane_light', False, 5); light('plane_biplane', True, 6)

b = B('plane_wreck', 7)   # burnt hull the fire crew trains on
C, R = 2.6, 1.95; burn = lambda i, k, a: Mat(['#6b5548', '#8a6a52', '#4a423e', '#a0826a'][(i * 3 + k * 5) % 4])
body(b, [(-11, 3.0, 1.0, .95), (-6, 2.7, 1.8, 1.75), (0, C, R, R), (4, C, R, R)], burn, 16); body(b, [(6.4, C - .2, R * .98, R), (10, C - .3, 1.6, 1.65), (12, C - .7, .9, 1.0), (12.8, C - .9, .1, .1)], burn, 16)
for x, d in ((4, 1), (6.4, -1), (-11, -1)): r = R * (.97 if x > 0 else .5); q = [(x, C + (.4 if x < 0 else 0) + math.cos(2 * math.pi * k / 16) * r, math.sin(2 * math.pi * k / 16) * r) for k in range(16)]; b.poly(q if d < 0 else q[::-1], '#23201f'); b.poly(q[::-1] if d < 0 else q, '#23201f')
for s in (1, -1): loft(b, [((2, 1.7, s * 1), 5, .8), ((-.5, 1.2, s * 7), 3.2, .4)], '#7a6152'); [b.box(x - .22, C + .3, s * (R - .06), x + .22, C + .8, s * (R + .02), '#1d1a1a') for x in range(-5, 4)]
loft(b, [((-6.6, 4.2, 0), 4, .4), ((-9.6, 7.2, 0), 2.2, .2)], '#5a4a42', None, True); done(b, 900, 2.5, .7, slim=.05, w=24, d=8, h=7)

# ---- buildings -----------------------------------------------------------------------------------------------------------------------------
def arch(w, h, n=16, e=.82): return [(-math.cos(math.pi * k / n) * w, h * max(0, math.sin(math.pi * k / n)) ** e) for k in range(n + 1)]
b = B('hangar_open', 20)   # drive straight through along z: 44 wide, 44 long, lane 15 m clear
hw, W, L, H, n = 7.4, 22, 22, 13.5, 16; A = arch(W, H, n)
for (x0, y0), (x1, y1) in zip(A, A[1:]): b.quad((x0, y0, L), (x1, y1, L), (x1, y1, -L), (x0, y0, -L), SHEETA); b.quad((x0 * .99, y0 - .3, -L), (x1 * .99, y1 - .3, -L), (x1 * .99, y1 - .3, L), (x0 * .99, y0 - .3, L), '#cfd3d2')
for i in range(7):   # ribs
    z = -L + .4 + i * (2 * L - .8) / 6; I = arch(W - .7, H - .8, n); [b.beam((*p, z), (*q, z), .3, .5, WHITE) for p, q in zip(I, I[1:])]; J = arch(W - 1.9, H - 2.1, n)[2:-2]; [b.beam((*p, z), (*q, z), .16, .16, STEEL) for p, q in zip(J, J[1:])]; [b.beam((*I[k + 2], z), (*J[min(len(J) - 1, k + (k % 2))], z), .12, .12, STEEL) for k in range(len(J))]
    if i % 2: [(b.box(x - .9, 10.2, z - .35, x + .9, 10.4, z + .35, LAMPM), b.beam((x, 10.4, z), (x, 11.6, z), .05, .05, IRON)) for x in (-9, 0, 9)]
for s in (1, -1):   # gables: door opening 34 x 9, leaves pushed aside
    dw, dh = 17, 8.8; top = [p for p in A if p[1] > dh]; q = [(-dw, dh)] + top + [(dw, dh)]
    b.poly([(x, y, s * L) for x, y in (q[::-1] if s > 0 else q)], SHEET); b.poly([(x, y, s * (L - .15)) for x, y in (q if s > 0 else q[::-1])], '#b9c0c2')
    for t in (1, -1): lo = [p for p in A if p[1] <= dh and p[0] * t > 0]; lo = lo if t > 0 else lo[::-1]; q = [(t * dw, 0), (t * dw, dh)] + lo; b.poly([(x, y, s * L) for x, y in (q[::-1] if s * t > 0 else q)], SHEET); b.poly([(x, y, s * (L - .15)) for x, y in (q if s * t > 0 else q[::-1])], '#b9c0c2')
    b.box(-dw - .6, dh, s * L - .35, dw + .6, dh + .5, s * L + .5, WHITE)
    for t in (1, -1):
        for j in range(2): x0, x1 = sorted((t * (9.6 + j * 3.6), t * (13.6 + j * 3.6))); z = s * (L + .3 + j * .32); b.box(x0, .1, z - .12, x1, dh, z + .12, W2); b.quad(*[(p, 5.6 if r < 2 else 7.6, z + s * .14) for p, r in (((x0 + .4, 0), (x1 - .4, 1), (x1 - .4, 2), (x0 + .4, 3)) if s > 0 else ((x1 - .4, 0), (x0 + .4, 1), (x0 + .4, 2), (x1 - .4, 3)))], Mat(IRON, WINDOW, .3 + j * .2, 3, 4)); b.box(x0, 1.2, z - .14, x1, 1.9, z + .14, ACC, skip='tb')
    with b.at(ry=0 if s > 0 else 180): b.text('HANGAR 7', 0, 9.95, L + .02, 1.7, IRON, .1, res=2)
[b.quad((x0, .03, L), (x1, .03, L), (x1, .03, -L), (x0, .03, -L), '#b4b7b6') for x0, x1 in ((-W + .6, -6.6), (6.6, W - .6))]; [b.quad((x - .12, .045, L), (x + .12, .045, L), (x + .12, .045, -L), (x - .12, .045, -L), '#f0b428') for x in (-7.3, 7.3)]
for x, z in ((-18.6, -12), (-18.6, -3), (18.6, 8)): b.box(x - 1, 0, z - 3, x + 1, 1.0, z + 3, STEEL); b.box(x - 1.05, 1.0, z - 3.05, x + 1.05, 1.1, z + 3.05, '#a87449'); [b.box(x - .7, 1.1, z - 2.4 + i * 1.3, x + .1, 1.5 + .2 * (i % 2), z - 1.5 + i * 1.3, ['#d8402c', '#2f6fa0', '#e0a02c', IRON][i]) for i in range(4)]
for x, z in ((-12.5, 16), (13, -16)): b.box(x - 1.4, .2, z - .5, x + 1.4, .5, z + .5, '#e0a02c'); engine(b, x, 1.75, z, .95, 2.8, '#d5dadd'); [b.beam((x + u, .5, z), (x + u, 1.0, z), .16, .3, '#e0a02c') for u in (-.9, .9)]
for z in (-8, -5): b.box(17.2, 0, z, 18.4, 1.9, z + 2.2, '#c8372b' if z < -6 else '#2f6fa0', ch=.05)
done(b, 3500, 5, .6, slim=.12, w=45, d=46, h=14, hw=hw)

def hangar(name, seed, num):
    b = B(name, seed); W, L, H, n = 18, 15, 11.5, 14; A = arch(W, H, n)
    for (x0, y0), (x1, y1) in zip(A, A[1:]): b.quad((x0, y0, L), (x1, y1, L), (x1, y1, -L), (x0, y0, -L), SHEETA)
    b.poly([(x, y, -L) for x, y in A], SHEET); b.poly([(x, y, L) for x, y in A][::-1], SHEET); b.box(-15.4, 7.3, L, 15.4, 7.9, L + .7, WHITE); I = arch(W + .12, H + .12, n)
    for (p, q) in zip(I, I[1:]): b.beam((*p, L + .1), (*q, L + .1), .5, .3, WHITE)
    for j in range(6):
        u = -15 + j * 5; z = L + (.34 if j % 2 else .16)
        if j == 2 and num == '3': b.quad((u, 0, L + .02), (u + 5, 0, L + .02), (u + 5, 7.3, L + .02), (u, 7.3, L + .02), Mat(DARK, SHOP, .4, 4, 1)); continue
        b.box(u + .04, .1, z - .12, u + 4.96, 7.3, z + .12, W2, skip='k'); b.quad((u + .5, 4.6, z + .13), (u + 4.5, 4.6, z + .13), (u + 4.5, 6.4, z + .13), (u + .5, 6.4, z + .13), Mat(IRON, WINDOW, .13 * j, 3, 4)); b.box(u + .04, 1.0, z - .1, u + 4.96, 1.7, z + .14, ACC, skip='ktb')
    b.text(num, 0, 8.45, L + .02, 2.2, IRON, .1, res=2); [b.box(x - .4, 8.0, L + .2, x + .4, 8.25, L + 1.0, LAMPM) for x in (-9, 9)]
    ws = block(b, W - 1.5, W + 4.5, -10, 6, 0, 4, W1); b.box(W - 1.5, 4, -10.3, W + 4.8, 4.3, 6.3, WHITE, top='#8d9296'); [win(ws[1], 2 + i * 3.4, 1.2, 2.2, 1.5, WHITE, 1) for i in range(4)]; ws[0].box(3.6, 0, 4.8, 2.3, 0, .1, ACC); done(b, 2500, 4, .55, slim=.12, w=42, d=33, h=12)
hangar('hangar_a', 21, '3'); hangar('hangar_b', 22, '5')
b = B('hangar_row', 23)   # four small ones for light aircraft, 44 x 12
b.box(-22, 0, -6, 22, 4.4, 6, SHEET, skip='tf'); b.poly([(-22.5, 4.3, 6.6), (22.5, 4.3, 6.6), (22.5, 5.4, 0), (-22.5, 5.4, 0)], SHEETA); b.poly([(22.5, 4.3, -6.6), (-22.5, 4.3, -6.6), (-22.5, 5.4, 0), (22.5, 5.4, 0)], SHEETA); [b.poly(q if s > 0 else q[::-1], SHEET) for s in (1, -1) for q in ([(s * 22, 4.3, 6), (s * 22, 4.3, -6), (s * 22, 5.4, 0)],)]
b.box(-22.5, 3.9, 6, 22.5, 4.4, 6.7, WHITE)
for i in range(4): u = -21.6 + i * 10.9; b.quad((u, 0, 5.98), (u + 10.4, 0, 5.98), (u + 10.4, 3.9, 5.98), (u, 3.9, 5.98), DARK if i == 1 else W2) if i != 1 else [b.quad((u, 0, -5.5), (u + 10.4, 0, -5.5), (u + 10.4, 3.9, -5.5), (u, 3.9, -5.5), '#6d757b'), b.quad((u, 0, 6), (u, 0, -5.5), (u, 3.9, -5.5), (u, 3.9, 6), '#7d858b'), b.quad((u + 10.4, 0, -5.5), (u + 10.4, 0, 6), (u + 10.4, 3.9, 6), (u + 10.4, 3.9, -5.5), '#7d858b')]; [b.box(u + j * 2.6 + .05, .05, 6, u + j * 2.6 + 2.55, 3.85, 6.08, W2) for j in range(4)] if i != 1 else None; b.box(u - .35, 0, 5.8, u - .1, 4, 6.4, WHITE)
done(b, 1500, 2.5, .55, w=45, d=13, h=5.5)

b = B('terminal', 24)   # front (+z) to the apron: glass hall under a swept roof, 96 x 20
F, R_, K, L_ = block(b, -48, 48, -10, 10, 0, 4.6, W1)
for i in range(16): u = i * 6; F.box(u, 0, u + .5, 10.5, 0, .5, WHITE); F.quad(u + .5, .4, u + 6, 4.2, Mat(WHITE, SHOP, i * .061, 4, 3), .06)
G = Wall(b, (-48, 4.6, 10), (1, 0, 0), 96); G.box(0, 0, 96, .5, 0, 1.6, W2); [G.quad(i * 6 + .5, .5, i * 6 + 6, 5.6, Mat('#e6ebee', WINDOW, i * .067 % 1, 3, 3), .06) for i in range(16)]
[(W.quad(0, 4.6, W.w, 10.4, Mat('#e6ebee', WINDOW, .4, 3, 8))) for W in (R_, L_)]; K.quad(0, 4.6, 96, 9.6, W1); [win(K, 4 + i * 8, 5.6, 5, 2.4, WHITE, 3, 4) for i in range(12)]
P = [(14.5, 11.6), (12, 11.9), (4, 11.4), (-4, 10.6), (-11.5, 9.8)]
for (z0, y0), (z1, y1) in zip(P, P[1:]): b.quad((-50, y0 + .5, z0), (50, y0 + .5, z0), (50, y1 + .5, z1), (-50, y1 + .5, z1), WHITE); b.quad((-50, y1, z1), (50, y1, z1), (50, y0, z0), (-50, y0, z0), '#b98a5e'); [b.quad(*(q if s > 0 else q[::-1]), ACC) for s in (1, -1) for q in ([(s * 50, y0, z0), (s * 50, y1, z1), (s * 50, y1 + .5, z1), (s * 50, y0 + .5, z0)],)]
b.quad((-50, 11.6, 14.5), (50, 11.6, 14.5), (50, 12.1, 14.5), (-50, 12.1, 14.5), ACC); b.quad((50, 9.8, -11.5), (-50, 9.8, -11.5), (-50, 10.3, -11.5), (50, 10.3, -11.5), ACC); [b.beam((x, 5.1, 11.4), (x, 11.6, 13.6), .3, .3, WHITE) for x in range(-45, 46, 15)]
b.text('SOLARA AIRFIELD', 0, 13.2, 11.5, 3.0, ACC, .4, res=2); [b.beam((x, 12.1, 11.6), (x, 13.3, 11.6), .14, .14, STEEL) for x in range(-16, 17, 4)]
for x0 in (-48, -16, 16): b.box(x0, 5.1, 11.5, x0 + 32, 6.1, 11.6, Mat('#cfe0e6', WINDOW, .3, 3, 10))
done(b, 4000, 4, .55, slim=.12, w=100, d=26, h=17)
b = B('jetbridge', 25)   # from the terminal (z = 0) out to z = 22
b.cyl(0, 1.5, 0, 7.6, 1.9, 1.9, 14, W1); b.beam((0, 5.6, 2), (0, 4.6, 19), 2.8, 2.7, W2); [b.beam((s * 1.42, 5.6, 3), (s * 1.42, 4.7, 18), .06, 1.0, Mat('#cfe0e6', WINDOW, .4, 3, 8)) for s in (-1, 1)]; b.box(-2, 2.9, 18.6, 2, 6.2, 21.6, ACC, ch=.2); b.quad((-1.7, 3.2, 21.62), (1.7, 3.2, 21.62), (1.7, 5.9, 21.62), (-1.7, 5.9, 21.62), DARK)
[b.beam((s * 1.2, 0.6, 16), (s * 1.0, 3.6, 16), .24, .24, STEEL) for s in (-1, 1)]; b.beam((-1.4, .6, 16), (1.4, .6, 16), .3, .3, STEEL); [b.tube([(s * 1.4 - .16, .5, 16), (s * 1.4 + .16, .5, 16)], .5, RUB, 11, caps=True) for s in (-1, 1)]; done(b, 1500, 2, .55, w=5, d=22, h=7.8)

b = B('control_tower', 26)
b.lathe([(4.2, 0), (3.2, 3), (2.7, 14), (2.6, 24), (4.6, 28)], 16, W1); [b.box(-.5, 4 + i * 4, 2.55 + (.35 if i == 0 else .12), .5, 6.2 + i * 4, 2.95 + (.35 if i == 0 else 0), Mat(IRON, WINDOW, .2 * i, 1, 1)) for i in range(5)]
b.lathe([(4.6, 28), (5.6, 28), (5.6, 28.6, ACC), (5.2, 28.6), (5.2, 29.2)], 12, W1, smooth=False, rot=.26); b.lathe([(4.7, 29.2), (5.7, 32.4)], 12, Mat('#9fc3cf', WINDOW, .45, 3, 2), smooth=False, rot=.26); b.lathe([(5.7, 32.4), (6.5, 32.4), (6.5, 33.1, ACC), (5.6, 33.6), (.1, 34)], 12, WHITE, smooth=False, rot=.26)
for i in range(12): a = i * math.pi / 6 + .26; b.beam((math.sin(a) * 4.72, 29.2, math.cos(a) * 4.72), (math.sin(a) * 5.72, 32.4, math.cos(a) * 5.72), .16, .16, WHITE); b.beam((math.sin(a) * 5.5, 28.6, math.cos(a) * 5.5), (math.sin(a) * 5.5, 29.6, math.cos(a) * 5.5), .05, .05, IRON)
b.lathe([(5.46, 29.55), (5.54, 29.55), (5.54, 29.63), (5.46, 29.63)], 12, IRON, rot=.26); [b.cyl(x, z, 34, 34 + h, .07, .04, 5, IRON) for x, z, h in ((1.5, .5, 5), (-1.8, -1, 3.5), (0, 2, 2.4))]; b.box(1.35, 39, .35, 1.65, 39.3, .65, Mat('#ff3a20', BLINK, .3)); b.lathe([(1.3, 34.8), (1.3, 35.6)], 10, W1, x=-1.6, z=1.4)
ws = block(b, -9, 9, -7, 5, 0, 5, W1); b.box(-9.4, 5, -7.4, 9.4, 5.5, 5.4, ACC, top='#8d9296'); [win(W, 2.2 + i * 3, 1.4, 2, 2, WHITE, 3, 2) for W in ws for i in range(int((W.w - 1) / 3))]; done(b, 5000, 3, .6, slim=.08, w=20, d=16, h=40)

b = B('radar_mast', 27); [b.beam((x * 2, 0, z * 2), (x * 1.2, 11, z * 1.2), .24, .24, W1) for x in (-1, 1) for z in (-1, 1)]
for i in range(4): y = i * 2.75; [b.beam((-1.9 + y * .07, y, z * (1.95 - y * .07)), (1.75 - y * .07, y + 2.75, z * (1.75 - y * .07)), .1, .1, STEEL) for z in (-1, 1)]; [b.beam((x * (1.95 - y * .07), y, 1.9 - y * .07), (x * (1.75 - y * .07), y + 2.75, -1.75 + y * .07), .1, .1, STEEL) for x in (-1, 1)]
b.box(-1.7, 11, -1.7, 1.7, 11.3, 1.7, ACC); b.cyl(0, 0, 11.3, 12.4, .5, .4, 10, STEEL); done(b, 2500, 1.5, .4, w=4.5, d=4.5, h=12.4)
b = B('radar_dish', 28); n = 12   # turns about y
for i in range(n): x0, x1 = -4.2 + i * 8.4 / n, -4.2 + (i + 1) * 8.4 / n; c = lambda x, y: (x, y, .035 * x * x + .12 * (y - 1.3) ** 2); two(b, [V3(c(x0, .2)), V3(c(x1, .2)), V3(c(x1, 2.6)), V3(c(x0, 2.6))], ACC if i % 4 == 0 else W1, [V3((0, .2, 1))] * 4)
[b.beam((x, 1.3, .1), (0, .4, -1.2), .1, .1, STEEL) for x in (-3, 3)]; b.beam((0, .2, 0), (0, .2, 2.4), .14, .14, STEEL); b.box(-.4, .1, 2.2, .4, .8, 2.7, IRON); b.box(-.3, -.1, -1.4, .3, .9, 0, STEEL); done(b, 2500, .8, .3)
b = B('radome', 29); b.box(-4, 0, -4, 4, 4, 4, W1); b.box(-4.3, 4, -4.3, 4.3, 4.4, 4.3, ACC); [b.lathe([(math.sin(t) * 4.4, 8 - math.cos(t) * 4.4), (math.sin(t + .26) * 4.4, 8 - math.cos(t + .26) * 4.4)], 14, WHITE if i % 2 else '#e6e8e6', smooth=False) for i, t in enumerate(q * .262 + .45 for q in range(10))]; done(b, 2500, 2, .4, w=9, d=9, h=12)

# ---- small things ----------------------------------------------------------------------------------------------------------------------------
b = B('windsock', 40); b.cyl(0, 0, 0, 6, .08, .06, 7, WHITE); b.lathe([(.55, 0), (.55, .12), (.1, .2)], 10, '#e8702a'); b.tube([(0, 5.8, 0), (.35, 5.9, 0)], .03, IRON, 5)
for i in range(5): r0, r1 = .42 - i * .05, .42 - (i + 1) * .05; x0, x1 = .35 + i * .7, .35 + (i + 1) * .7; [b.poly([(x0, 5.9 + math.cos(p) * r0 - i * .05, math.sin(p) * r0), (x1, 5.9 + math.cos(p) * r1 - i * .05 - .05, math.sin(p) * r1), (x1, 5.9 + math.cos(q) * r1 - i * .05 - .05, math.sin(q) * r1), (x0, 5.9 + math.cos(q) * r0 - i * .05, math.sin(q) * r0)][::d], Mat('#e8602a' if i % 2 == 0 else WHITE, FLAG, 0, 8), ((i / 5, 0), ((i + 1) / 5, 0), ((i + 1) / 5, 1), (i / 5, 1))[::d]) for p, q in ((2 * math.pi * k / 9, 2 * math.pi * (k + 1) / 9) for k in range(9)) for d in (1, -1)]
done(b, 700, .6, .2, w=2, d=2)
for nm, c in (('edge_light', '#fff2cc'), ('taxi_light', '#5a8dff')):
    b = B(nm, 41); b.cyl(0, 0, 0, .28, .05, .05, 6, IRON); b.cyl(0, 0, .28, .46, .11, .09, 8, Mat(c, LAMP, 0, 1)); b.cyl(0, 0, 0, .05, .18, .16, 8, '#e0a02c'); b.meta = {'view': 420, 'shadow': 0, 'w': .4, 'd': .4}; kit.add(b, strength=0)
b = B('approach_light', 42); b.beam((0, 0, 0), (0, 1.6, 0), .12, .12, '#e8702a'); b.box(-2.2, 1.6, -.08, 2.2, 1.75, .08, '#e8702a'); [b.box(x - .16, 1.75, -.14, x + .16, 2.05, .14, Mat('#fff2cc', LAMP, 0, 1)) for x in (-2, -1, 0, 1, 2)]; done(b, 900, .5, .2, w=4.6, d=.6)
def board(name, txt, bg, fg, w, h=1.25, post=.45):
    b = B(name, 43); b.box(-w / 2, post, -.16, w / 2, post + h, .16, IRON, ch=.04); [b.quad(*[(s * x, y, s * .165) for x, y in ((-w / 2 + .07, post + .07), (w / 2 - .07, post + .07), (w / 2 - .07, post + h - .07), (-w / 2 + .07, post + h - .07))], Mat(bg, LAMP if bg != DARK else PAINT)) for s in (1, -1)]; [b.box(x - .06, 0, -.06, x + .06, post, .06, STEEL) for x in (-w / 2 + .4, w / 2 - .4)]
    for s in (1, -1):
        with b.at(ry=0 if s > 0 else 180): b.text(txt, 0, post + h * .24, .17, h * .78, fg, .012, res=2)
    done(b, 500, .5, .2, w=w, d=.5)
board('taxi_sign_a', 'A  <27', '#f0c02c', IRON, 3.0); board('taxi_sign_b', 'B3>', '#f0c02c', IRON, 2.0); board('taxi_sign_hold', '27', '#d8301f', WHITE, 1.8)
for k in (1, 2, 3): board(f'dist_{k}', str(k), DARK, WHITE, 1.7, 1.9, .7)
b = B('blast_fence', 44)   # 6 m of curved deflector, front +z
for i in range(4): t0, t1 = i / 4, (i + 1) / 4; f = lambda t: (3.2 * t, 1.3 - 1.7 * t * t); (y0, z0), (y1, z1) = f(t0), f(t1); two(b, [V3((-3, y0, z0)), V3((3, y0, z0)), V3((3, y1, z1)), V3((-3, y1, z1))], '#e8702a' if i == 3 else W1, [V3((0, .5, 1)).normalized()] * 4)
[b.beam((x, 0, -1.2), (x, 3.0, -.3), .12, .12, STEEL) for x in (-2.6, 0, 2.6)]; done(b, 700, 1, .4, w=6, d=2.6)

def wheels(b, xs, zz=.95, r=.45):
    for x in xs:
        for s in (-1, 1): b.tube([(x, r, s * zz - .16), (x, r, s * zz + .16)], r, RUB, 11, caps=True); b.tube([(x, r, s * (zz + .14)), (x, r, s * (zz + .18))], r * .5, STEEL, 8, caps=True)
def cab(b, x0, x1, y0, y1, w, m):
    b.extrude([(x0, y0), (x1, y0), (x1, y0 + (y1 - y0) * .42), (x1 - (x1 - x0) * .22, y1), (x0, y1)], -w, w, m); k = y0 + (y1 - y0) * .46; d = (x1 - x0) * .22
    b.quad((x1 + .01, k, w * .88), (x1 + .01, k, -w * .88), (x1 - d + .06, y1 - .12, -w * .88), (x1 - d + .06, y1 - .12, w * .88), COCK)
    for s in (1, -1): q = [(x0 + .25, k, s * (w + .01)), (x1 - .15, k, s * (w + .01)), (x1 - d - .05, y1 - .15, s * (w + .01)), (x0 + .25, y1 - .15, s * (w + .01))]; b.poly(q if s > 0 else q[::-1], COCK); b.box(x1 - .02, y0 + .1, s * w * .7 - .14, x1 + .05, y0 + .35, s * w * .7 + .14, Mat('#fff3d0', LAMP, 0, 1))
b = B('fire_truck', 50)   # crash tender, along x
b.box(-5, .9, -1.45, 5, 1.3, 1.45, IRON); cab(b, 2.4, 5.2, 1.0, 3.6, 1.45, ACC); b.box(-5, 1.3, -1.45, 2.3, 3.5, 1.45, ACC, ch=.12); b.box(-5.02, 1.9, -1.47, 2.32, 2.2, 1.47, '#f3f1ea', skip='tb'); [b.box(-4.4 + i * 1.6, 1.45, s * 1.44, -3.1 + i * 1.6, 3.2 if i % 2 else 1.85, s * 1.48, STEEL) for i in range(4) for s in (1, -1)]; b.cyl(.8, 0, 3.5, 4.0, .4, .3, 8, STEEL); b.beam((.8, 4.0, 0), (3.6, 4.4, 0), .2, .2, STEEL); [b.box(2.6, 3.6, z - .25, 3.0, 3.85, z + .25, Mat('#4a80ff', BLINK, .3 + z * .2)) for z in (-.9, .9)]; wheels(b, (-3.6, -2.0, 3.4), 1.15, .68); done(b, 900, 1.5, .5, slim=.03, w=10.6, d=3)
b = B('fuel_truck', 51); b.box(-4.4, .7, -1.1, 4.4, 1.0, 1.1, IRON); cab(b, 2.2, 4.5, .8, 2.9, 1.15, W1)
with b.at(-1.1, 2.05, 0, rz=-90): b.lathe([(.1, -3.2), (1.0, -3.0), (1.08, -2.8), (1.08, 2.8), (1.0, 3.0), (.1, 3.2)], 14, W1); b.lathe([(1.1, -.5), (1.1, .5)], 14, ACC)
b.box(-4.0, .95, 1.0, 1.6, 1.4, 1.25, ACC); b.box(-4.3, 3.1, -.3, 2, 3.2, .3, STEEL); wheels(b, (-3.2, -2.1, 3.3), .92, .48); done(b, 700, 1.2, .5, w=9, d=2.4)
b = B('stairs', 52)   # passenger stairs, top at +x
b.box(-3.4, .5, -.9, 2.2, .9, .9, ACC); cab(b, -3.4, -1.9, .6, 2.0, .9, ACC) if 0 else None
for i in range(13): b.box(-2.6 + i * .4, .8 + i * .22, -.8, -2.1 + i * .4, .92 + i * .22, .8, STEEL)
b.box(2.5, 3.6, -.9, 3.9, 3.75, .9, STEEL)
for s in (1, -1): b.poly([(-2.8, .7, s * .85), (2.6, 3.5, s * .85), (3.9, 3.5, s * .85), (3.9, 4.8, s * .85), (2.5, 4.8, s * .85), (-2.8, 1.9, s * .85)][::s], W1); b.poly([(-2.8, .7, s * .8), (2.6, 3.5, s * .8), (3.9, 3.5, s * .8), (3.9, 4.8, s * .8), (2.5, 4.8, s * .8), (-2.8, 1.9, s * .8)][::-s], GREY); b.beam((1.6, .8, s * .7), (2.8, 3.5, s * .7), .14, .14, STEEL); b.beam((-1.6, .9, s * .7), (3.2, 3.4, s * .7), .1, .1, STEEL)
wheels(b, (-2.6, 1.6), .75, .34); done(b, 500, 1, .5, w=7.4, d=2)
b = B('tug', 53)   # baggage tractor with three carts
b.box(3.4, .4, -.75, 6.2, 1.1, .75, ACC, ch=.08); b.box(3.4, 1.1, -.7, 4.4, 1.5, .7, IRON); [b.beam((x, 1.1, z), (x, 2.3, z), .07, .07, IRON) for x in (3.5, 5) for z in (-.65, .65)]; b.box(3.3, 2.3, -.75, 5.2, 2.4, .75, W1); wheels(b, (3.9, 5.7), .66, .32)
for j in range(3):
    x = 1.2 - j * 3.3; b.box(x - 1.3, .45, -.75, x + 1.3, .6, .75, STEEL); wheels(b, (x - .9, x + .9), .6, .24); b.beam((x + 1.3, .5, 0), (x + 2.1, .5, 0), .08, .08, IRON); [b.beam((x + u, .6, z), (x + u, 1.9, z), .05, .05, IRON) for u in (-1.25, 1.25) for z in (-.7, .7)]; b.box(x - 1.35, 1.9, -.8, x + 1.35, 1.96, .8, ACC)
    rng = b.rng; [b.box(x - 1.1 + i * .55, .6, -.6 + .62 * k, x - .65 + i * .55, .6 + rng.uniform(.4, .95), -.1 + .62 * k, ['#8a3f35', '#2f4a6a', '#c79a62', '#4c5f3a', '#26282d'][(i * 3 + k + j) % 5]) for i in range(4) for k in range(2)]
done(b, 400, .8, .5, w=14, d=1.8)
b = B('uld', 54)   # air cargo containers
for x, z, h in ((-1.8, 0, 0), (.2, .1, 0), (2.2, 0, 0), (-.8, 0, 1.65)): b.extrude([(x - .75, h + .12), (x + .75, h + .12), (x + .95, h + .5), (x + .95, h + 1.7), (x - .95, h + 1.7), (x - .95, h + .5)], z - .75, z + .75, GREY); b.quad((x - .8, h + .55, z + .76), (x + .8, h + .55, z + .76), (x + .8, h + 1.55, z + .76), (x - .8, h + 1.55, z + .76), ACC); b.box(x - .9, h, z - .75, x + .9, h + .12, z + .75, IRON)
done(b, 400, .8, .6, w=6, d=1.8)
kit.write()
