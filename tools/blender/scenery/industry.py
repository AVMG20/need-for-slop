"""Industry and port: warehouses, factory halls, chimneys, tanks, pipes, cranes, containers, ships."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../web/src/assets/models/scenery')
kit = Kit(os.path.join(OUT, 'industry.glb'))
WHITE, STONE, CONC, IRON, STEEL, RUST = '#f3eee3', '#d9cfbb', '#b9b4aa', '#2c3038', '#8f9aa4', '#a4553a'
W1, W2, ACC = Mat('#ffffff', TINT), Mat('#ffffff', TINT2), Mat('#ffffff', ACCENT)
WBR, WCO, ACO = Mat('#ffffff', TINT, 0, 1), Mat('#ffffff', TINT, 0, 3), Mat('#ffffff', ACCENT, 0, 3)
LAMPM = Mat('#ffe2a8', LAMP)
V3 = Vector


def done(b, view=900, dist=3, strength=.65, **meta): b.meta = {'view': view, 'lod': 80, **meta}; kit.add(b, slim=.18 if len(b.faces) > 380 and view >= 700 else 0, dist=dist, strength=strength)


def block(b, x0, x1, z0, z1, y0, y1, m):
    ws = walls(b, x1 - x0, z1 - z0, y0, (x0 + x1) / 2, (z0 + z1) / 2)
    for W in ws: W.quad(0, 0, W.w, y1 - y0, m)
    return ws


def win(W, u, v, w, h, frame='#3a4248', pat=3, q=4):
    W.box(u - w / 2 - .12, v - .12, u + w / 2 + .12, v + h + .12, 0, .1, frame); W.quad(u - w / 2, v, u + w / 2, v + h, Mat(frame, WINDOW, W.rnd(u, v), pat, q), .11)


def rollup(W, u, w, h, m='#c8cdd0', dock=0):
    W.box(u - w / 2 - .2, dock, u + w / 2 + .2, dock + h + .25, 0, .12, IRON)
    n = round(h / .35)
    for i in range(n): W.box(u - w / 2, dock + i * h / n + .03, u + w / 2, dock + (i + 1) * h / n, .1, .17, m, skip='klr')
    if dock: W.box(u - w / 2 - .3, 0, u + w / 2 + .3, dock, 0, .5, IRON)
    W.box(u - .5, dock + h + .6, u + .5, dock + h + .8, 0, .7, IRON); W.box(u - .4, dock + h + .52, u + .4, dock + h + .6, .2, .65, LAMPM)


b = B('warehouse_a', 1)   # gabled corrugated shed, 24 x 34
w, d, h = 24, 34, 8
F, R, K, L = block(b, -12, 12, -17, 17, 0, h, WCO)
for W in (F, R, K, L): W.box(0, 0, W.w, 1.0, 0, .08, CONC, skip='kb')
rise = 3.4
for s in (1, -1):
    q = [(s * 12.5, h - .1, 17.4), (s * 12.5, h - .1, -17.4), (0, h + rise, -17.4), (0, h + rise, 17.4)]; b.poly(q if s > 0 else q[::-1], ACO); u = [(x, y - .25, z) for x, y, z in q]; b.poly(u[::-1] if s > 0 else u, IRON)
    f = [(s * 12.5, h - .1, 17.4), (0, h + rise, 17.4), (0, h + rise - .35, 17.4), (s * 12.5, h - .45, 17.4)]; b.poly(f if s > 0 else f[::-1], WHITE); g = [(x, y, -z) for x, y, z in f]; b.poly(g[::-1] if s > 0 else g, WHITE)
    for i in range(6): z = -14 + i * 5.6; q = [(s * 9, h + .82 + .12, z + 1), (s * 9, h + .82 + .12, z - 1), (s * 3, h + 2.55 + .12, z - 1), (s * 3, h + 2.55 + .12, z + 1)]; b.poly(q if s > 0 else q[::-1], Mat('#dfe9ec', WINDOW, .2 + i * .1, 0, 1))
b.poly([(-12, h, 17), (12, h, 17), (0, h + rise, 17)], WCO); b.poly([(12, h, -17), (-12, h, -17), (0, h + rise, -17)], WCO)
b.box(-.8, h + rise - .2, -15, .8, h + rise + .7, 15, STEEL)
rollup(F, 6, 4.6, 5); rollup(F, 17, 4.6, 5); F.box(11, 0, 12.2, 2.3, 0, .12, ACC)
b.box(-3, h + .2, 17, 3, h + 1.7, 17.12, WHITE); S = Wall(b, (-2.9, h + .3, 17.13), (1, 0, 0), 5.8); S.quad(0, 0, 5.8, 1.3, Mat('#fff', SIGN, .5, 27, 1))
for i in range(5): rollup(R, 4 + i * 6.5, 3.6, 3.4, dock=1.2)
for i in range(6): win(L, 3 + i * 5.6, 5.4, 3.6, 1.4)
done(b, w=24.5, d=35, h=11.4)

b = B('warehouse_b', 2)   # brick sawtooth factory, 30 x 26
w, d, h = 30, 26, 8.5
F, R, K, L = block(b, -15, 15, -13, 13, 0, h, WBR)
n = 5; bw = w / n
for i in range(n):
    x0, x1 = -15 + i * bw, -15 + (i + 1) * bw; y1 = h + 3.0
    b.quad((x0, h, 13), (x0 + .6, y1, 13), (x0 + .6, y1, -13), (x0, h, -13), STEEL) if 0 else None
    b.quad((x0, h, -13), (x0, h, 13), (x0 + .5, y1, 13), (x0 + .5, y1, -13), Mat('#3a4248', WINDOW, i * .19, 3, 14)); b.quad((x0 + .5, y1, 13), (x1, h, 13), (x1, h, -13), (x0 + .5, y1, -13), Mat('#8f8a86', PAINT, 0, 0))
    b.poly([(x0, h, 13), (x1, h, 13), (x0 + .5, y1, 13)], WBR); b.poly([(x1, h, -13), (x0, h, -13), (x0 + .5, y1, -13)], WBR); b.beam((x0 + .5, y1 + .05, 13.1), (x1, h + .05, 13.1), .3, .25, STONE); b.beam((x0 + .4, y1 + .1, -13), (x0 + .4, y1 + .1, 13.2), .35, .25, STONE)
for W in (F, R, K, L):
    k = round(W.w / 5.2); q = W.w / k
    for i in range(k + 1): W.box(max(0, i * q - .45), 0, min(W.w, i * q + .45), h, 0, .35, WBR, skip='kb'); 
    W.box(0, h - .5, W.w, h, 0, .5, STONE)
    for i in range(k):
        if W is F and i == 2: rollup(W, (i + .5) * q, 3.6, 4.4, ACC); continue
        win(W, (i + .5) * q, 1.6, q - 1.7, 5.0, pat=3, q=5); W.box((i + .5) * q - q / 2 + .75, 1.3, (i + .5) * q + q / 2 - .75, 1.5, 0, .25, STONE)
        for v in (2.9, 4.3): W.box(i * q + .85, v, (i + 1) * q - .85, v + .08, .11, .16, '#3a4248', skip='klr')
done(b, w=30, d=26, h=11.5)

b = B('factory_hall', 3)   # tall process hall with conveyor
F, R, K, L = block(b, -11, 11, -9, 9, 0, 17, WCO); b.box(-11.3, 16.6, -9.3, 11.3, 17.2, 9.3, ACC, top='#8d8a86')
b.box(-7, 17.2, -6, 7, 21, 2, W1); b.box(-7.3, 21, -6.3, 7.3, 21.4, 2.3, ACC, top='#8d8a86')
F.quad(2, 9.5, 20, 13, Mat('#3a4248', WINDOW, .3, 3, 12), .06); F.box(1.8, 9.2, 20.2, 9.5, 0, .25, STEEL); R.quad(2, 9.5, 16, 13, Mat('#3a4248', WINDOW, .5, 3, 9), .06); L.quad(2, 9.5, 16, 13, Mat('#3a4248', WINDOW, .7, 3, 9), .06)
rollup(F, 5, 4.4, 5.4, ACC); F.box(13, 0, 14.2, 2.3, 0, .12, IRON)
for i in range(4):   # ducts
    x = 1.5 + i * 2.4; b.tube([(x, 14.8, 9.5), (x, 7, 9.5), (x, 6, 10.2), (x, 2, 10.2)], .42, STEEL, 9); 
b.box(.6, .3, 9.4, 10, 2.2, 11.4, CONC)
b.beam((13, 14.6, -7), (13, 4, 8.4), 2.2, 2.2, WCO); b.box(11, 13.2, -10.4, 14.6, 16.4, -6, W2); b.box(11.4, 0, 7.4, 14.7, 5, 10.8, W2)   # conveyor along the side wall, inside the footprint
for t in (.3, .65): z, y = -7 + 15.4 * t, 14.6 - 10.6 * t; [b.beam((13 + q, y - 1, z), (13 + q * 1.4, 0, z), .3, .3, IRON) for q in (-1, 1)]; b.beam((11.7, y * .4, z), (14.3, y * .4, z), .2, .2, IRON)
for i, x in enumerate((-8.5, -5.6, -2.7)): b.cyl(x, -11.4, 0, 14, 1.35, 1.35, 14, W2, top=False); b.cyl(x, -11.4, 14, 15.2, 1.35, .3, 14, STEEL)
done(b, 1500, 4, w=30, d=22, h=21.4)

b = B('chimney_brick', 4)
b.box(-2.6, 0, -2.6, 2.6, 4, 2.6, WBR); b.box(-2.8, 4, -2.8, 2.8, 4.4, 2.8, STONE)
prof = [(2.05, 4.4)]
for i in range(9): y0 = 4.4 + i * 4; r = 2.05 - i * .1; c = '#ffffff' if i % 9 not in (6, 8) else '#f0e4d0'; prof += [(r, y0 + .01, Mat(c, TINT, 0, 1)), (r - .1, y0 + 4, Mat(c, TINT, 0, 1))]
prof += [(1.6, 40.4, STONE), (1.6, 41.4, STONE), (1.05, 41.4, STONE), (1.0, 39, '#2c2a2e')]
b.lathe(prof, 16, WBR); [b.lathe([(1.98 - i * .1, 8 + i * 8), (1.98 - i * .1, 8.3 + i * 8)], 16, IRON) for i in range(4)]
done(b, 3000, 3, h=41)
b = B('chimney_steel', 5)
b.lathe([(1.6, 0), (1.6, 2), (1.1, 3), (1.1, 20), (1.1, 24, ACC), (1.1, 26, WHITE), (1.1, 28, ACC), (1.1, 30, WHITE), (1.25, 30, STEEL), (1.25, 30.6, STEEL), (.9, 30.6, IRON), (.9, 29, IRON)], 14, STEEL)
for y in (12, 22): b.lathe([(1.1, y), (2.0, y), (2.0, y + .15), (1.1, y + .15)], 14, IRON); b.lathe([(1.95, y + 1), (2.02, y + 1), (2.02, y + 1.08), (1.95, y + 1.08)], 14, IRON); [b.beam((math.sin(a) * 1.98, y, math.cos(a) * 1.98), (math.sin(a) * 1.98, y + 1, math.cos(a) * 1.98), .06, .06, IRON) for a in (i * .7854 for i in range(8))]
b.cyl(0, 1.9, 30.6, 31, .2, .2, 6, Mat('#ff3a20', BLINK, .4)); [b.box(-.3, i * .8 + 3, 1.15, .3, i * .8 + 3.06, 1.3, IRON) for i in range(24)]
done(b, 2500, 2, h=31)

b = B('tank_a', 6)   # storage tanks with stair
b.lathe([(6, 0), (6, 7.6), (6.12, 7.6), (6.12, 7.8), (0.05, 9.2)], 28, W1); b.lathe([(6.02, 2.4), (6.07, 2.4), (6.07, 3.6), (6.02, 3.6)], 28, ACC)
for i in range(22):
    a = -.2 + i * .075; b.beam((math.sin(a) * 6.05, i * .35 + .2, math.cos(a) * 6.05), (math.sin(a) * 6.95, i * .35 + .2, math.cos(a) * 6.95), .42, .06, IRON)
P = [(math.sin(-.2 + i * .075) * 6.95, i * .35 + 1.2, math.cos(-.2 + i * .075) * 6.95) for i in range(0, 22, 3)]; b.tube(P, .04, IRON, 4)
for a in range(20): q = a * .314; b.beam((math.sin(q) * 5.9, 7.8, math.cos(q) * 5.9), (math.sin(q) * 5.9, 8.8, math.cos(q) * 5.9), .05, .05, IRON)
b.lathe([(5.87, 8.75), (5.93, 8.75), (5.93, 8.82), (5.87, 8.82)], 20, IRON)
done(b, 1200, 3, w=14, d=14, h=9)
b = B('tank_sphere', 7)
n = 24; prof = [(math.sin(math.pi * i / 14) * 5, 7 - math.cos(math.pi * i / 14) * 5, W1 if i not in (7, 8) else ACC) for i in range(15)]; prof[0] = (.02, 2, W1); prof[-1] = (.02, 12, W1); b.lathe(prof, n, W1)
for i in range(8): a = i * math.pi / 4; x, z = math.sin(a) * 4.9, math.cos(a) * 4.9; b.cyl(x, z, 0, 7, .3, .3, 7, WHITE); a2 = a + math.pi / 4; b.beam((x, .5, z), (math.sin(a2) * 4.9, 5.2, math.cos(a2) * 4.9), .1, .1, STEEL); b.beam((x, 5.2, z), (math.sin(a2) * 4.9, .5, math.cos(a2) * 4.9), .1, .1, STEEL)
b.cyl(0, 0, 12, 13, .5, .5, 8, IRON); done(b, 1200, 3, w=11, d=11, h=13)
b = B('silos', 8)
for i in range(4):
    x = -6.6 + i * 4.4; b.lathe([(2.1, 0), (2.1, 15), (2.2, 15), (2.2, 15.25), (.4, 17)], 16, W1, x=x); [b.lathe([(2.12, y), (2.18, y), (2.18, y + .16), (2.12, y + .16)], 16, W2, x=x) for y in (3, 6, 9, 12)]
b.box(-8.4, 17.2, -.8, 8.4, 19.4, .8, WCO); b.box(-8.7, 19.4, -1.1, 8.7, 19.6, 1.1, ACC); [b.beam((-8 + i * 5.33, 15.6, 0), (-8 + i * 5.33, 17.2, 0), .3, .3, IRON) for i in range(4)]; b.box(7.2, 0, 2.2, 9.8, 21, 4.4, WCO); b.box(7, 21, 2, 10, 21.3, 4.6, ACC)
done(b, 1500, 3, w=20, d=7, h=21)
b = B('cooling_tower', 9)
prof = [(13 - 5.2 * math.sin(min(1, t * 1.25) * math.pi / 2) + max(0, t - .8) * 5, .8 + t * 33) for t in (i / 12 for i in range(13))]
b.lathe([(13.6, 3.2)] + [(r, y + 2.4) for r, y in prof] + [(prof[-1][0] + .25, prof[-1][1] + 2.4, STONE), (prof[-1][0] + .25, prof[-1][1] + 3.2, STONE), (prof[-1][0] - .4, prof[-1][1] + 3.2, STONE), (prof[-1][0] - .6, prof[-1][1] - 3, '#4a4a52')], 28, W1)
b.lathe([(9.33, 26.6), (9.45, 26.6), (9.45, 29.4), (9.33, 29.4)], 28, ACC) if 0 else None
for i in range(14): a = i * math.pi / 7; b.beam((math.sin(a) * 14.3, 0, math.cos(a) * 14.3), (math.sin(a + .22) * 13.4, 3.3, math.cos(a + .22) * 13.4), .4, .4, CONC); b.beam((math.sin(a + .44) * 14.3, 0, math.cos(a + .44) * 14.3), (math.sin(a + .22) * 13.4, 3.3, math.cos(a + .22) * 13.4), .4, .4, CONC)
done(b, 3500, 5, w=29, d=29, h=37)

b = B('pipe_rack', 10)   # 12 m module, runs along x
for x in (-5, 5):
    for z in (-1.8, 1.8): b.box(x - .16, 0, z - .16, x + .16, 6.4, z + .16, ACC)
    for y in (4.4, 6.2): b.box(x - .14, y, -2.2, x + .14, y + .25, 2.2, ACC)
    b.beam((x, .2, -1.8), (x, 4.4, 1.8), .1, .1, ACC)
for z, r, y, c in ((-1.3, .42, 5.1, STEEL), (-.2, .3, 4.98, RUST), (.7, .3, 4.98, WHITE), (1.45, .22, 4.9, '#d8a13a'), (-1, .34, 6.8, WHITE), (.1, .34, 6.8, STEEL), (1.1, .26, 6.72, '#4f7f96')):
    b.tube([(-6, y, z), (6, y, z)], r, c, 9); [b.tube([(x - .08, y, z), (x + .08, y, z)], r * 1.2, IRON, 9, caps=True) for x in (-3, 2.4)]
done(b, 700, 2, w=12, d=4.4, h=7)
b = B('pipe_bridge', 11)   # crosses the road: 30 m span, 7.5 m clear
for s in (-1, 1):
    x = s * 15
    for z in (-1.4, 1.4): b.beam((x, -1, z * 1.6), (x, 8.2, z), .45, .45, ACC)
    b.beam((x, 3, -2), (x, 6.5, 1.6), .15, .15, ACC); b.beam((x, 6.5, -1.6), (x, 3, 2), .15, .15, ACC); b.box(x - 1, -1, -2.8, x + 1, .5, 2.8, CONC)
for z in (-1.4, 1.4):
    for y in (8.2, 10.6): b.beam((-16, y, z), (16, y, z), .28, .28, ACC)
    for i in range(12): x0 = -15 + i * 2.5; b.beam((x0, 8.2, z), (x0 + 1.25, 10.6, z), .13, .13, ACC); b.beam((x0 + 1.25, 10.6, z), (x0 + 2.5, 8.2, z), .13, .13, ACC)
for z, r, c in ((-.7, .5, STEEL), (.45, .42, '#d8a13a')): b.tube([(-19, 0, z), (-19, 8.4, z), (-18.4, 9.1, z), (18.4, 9.1, z), (19, 8.4, z), (19, 0, z)], r, c, 9)
b.box(-2.6, 7.9, 1.55, 2.6, 9.2, 1.7, '#f3c548'); T = Wall(b, (-2.5, 8, 1.71), (1, 0, 0), 5); T.quad(0, 0, 5, 1.1, Mat('#fff', SIGN, .5, 28, 1)); T2 = Wall(b, (2.5, 8, -1.71), (-1, 0, 0), 5); T2.box(-.1, -.1, 5.1, 1.2, -.12, 0, '#f3c548', skip=''); T2.quad(0, 0, 5, 1.1, Mat('#fff', SIGN, .5, 28, 1), .01)
done(b, 1200, 2, span=30, h=11)
b = B('pylon', 12)   # power line tower
def leg(y): return 3.2 * (1 - y / 30) ** 1.3 + .35
ys = [0, 5, 10, 14.5, 18.5, 22, 25, 28]
for y0, y1 in zip(ys, ys[1:]):
    a, c = leg(y0), leg(y1); P = [(-1, -1), (1, -1), (1, 1), (-1, 1)]
    for i in range(4): p, q = P[i], P[(i + 1) % 4]; b.beam((p[0] * a, y0, p[1] * a), (p[0] * c, y1, p[1] * c), .16, .16, STEEL, skip='e'); b.beam((p[0] * a, y0, p[1] * a), (q[0] * c, y1, q[1] * c), .08, .08, STEEL, skip='e'); b.beam((q[0] * a, y0, q[1] * a), (p[0] * c, y1, p[1] * c), .08, .08, STEEL, skip='e')
for y, l in ((18.5, 5), (22, 6.2), (25.5, 4.4)):
    for s in (-1, 1): b.beam((0, y + .9, .4), (s * l, y, 0), .1, .1, STEEL); b.beam((0, y + .9, -.4), (s * l, y, 0), .1, .1, STEEL); b.beam((0, y, 0), (s * l, y, 0), .12, .12, STEEL); b.cyl(s * l, 0, y - 1.1, y, .13, .13, 6, '#6f8f8a')
done(b, 1800, 1, .2, h=28)
b = B('pallets', 13)
for x, z, n, c in ((0, 0, 5, '#b98a5a'), (1.5, .3, 3, '#a87449')):
    for i in range(n): y = i * .16; [b.box(x - .6, y, z - .5 + k * .45, x + .6, y + .09, z - .4 + k * .45, shade(c, .8)) for k in range(3)]; [b.box(x - .6 + k * .27, y + .09, z - .5, x - .45 + k * .27, y + .13, z + .5, c) for k in range(5)]
done(b, 160, 1); b = B('barrels', 14)
for i, (x, z, y) in enumerate(((0, 0, 0), (.65, .1, 0), (.3, .62, 0), (-.5, .5, 0), (.33, .22, .9))): c = ['#2f6fa0', '#d8902a', '#2f6fa0', '#b8412f', '#d8902a'][i]; b.lathe([(.29, y), (.29, y + .28), (.31, y + .3), (.29, y + .32), (.29, y + .58), (.31, y + .6), (.29, y + .62), (.29, y + .88), (.02, y + .88)], 10, c, x=x, z=z)
done(b, 160, 1)
b = B('forklift', 15); b.box(-.55, .3, -1.1, .55, 1.1, .7, '#e8a92e', ch=.08); b.box(-.5, 1.1, -1.05, .5, 1.45, -.4, '#e8a92e', ch=.06); [b.beam((x, 1.1, z), (x, 2.1, z * .8), .06, .06, IRON) for x in (-.48, .48) for z in (-.7, .5)]; b.box(-.55, 2.1, -.65, .55, 2.16, .5, IRON); [b.box(x - .05, .1, .75, x + .05, 2.4, .85, IRON) for x in (-.35, .35)]; [b.box(x - .06, .25, .85, x + .06, .31, 1.9, STEEL) for x in (-.3, .3)]; [b.tube([(x, .28, z), (x * 1.32, .28, z)], .28, '#26282d', 10, caps=True) for x in (-.45, .45) for z in (-.75, .45)]; b.box(-.25, 1.1, -.35, .25, 1.2, .1, IRON)
done(b, 250, 1)


# ---- port ----------------------------------------------------------------------------------------------------------------
def container(b, x, y, z, L=12.2, m=W1, ry=0, open_=False):
    with b.at(x, y, z, ry):
        W, H = 2.44, 2.6
        for sx in (-1, 1):
            for sz in (-1, 1): b.box(sx * L / 2 - (.14 if sx > 0 else 0), 0, sz * W / 2 - (.14 if sz > 0 else 0), sx * L / 2 + (.14 if sx < 0 else 0), H, sz * W / 2 + (.14 if sz < 0 else 0), m)
        k = Mat(m.c, m.k, m.r, 3); i = .06
        b.quad((-L / 2, .1, W / 2 - i), (L / 2, .1, W / 2 - i), (L / 2, H - .1, W / 2 - i), (-L / 2, H - .1, W / 2 - i), k); b.quad((L / 2, .1, -W / 2 + i), (-L / 2, .1, -W / 2 + i), (-L / 2, H - .1, -W / 2 + i), (L / 2, H - .1, -W / 2 + i), k)
        for z0 in (-W / 2, W / 2 - .12): b.box(-L / 2, 0, z0, L / 2, .16, z0 + .12, m); b.box(-L / 2, H - .14, z0, L / 2, H, z0 + .12, m)
        b.quad((-L / 2, H - .05, W / 2), (L / 2, H - .05, W / 2), (L / 2, H - .05, -W / 2), (-L / 2, H - .05, -W / 2), Mat(shade(m.c, .92), m.k)); b.quad((-L / 2 + .04, 0, -W / 2), (-L / 2 + .04, 0, W / 2), (-L / 2 + .04, H, W / 2), (-L / 2 + .04, H, -W / 2), k)
        E = Wall(b, (L / 2 - .05, 0, W / 2), (0, 0, -1), W); E.quad(0, 0, W, H, m)
        for u in (.35, .95, 1.5, 2.1): E.box(u - .03, .15, u + .03, H - .15, .02, .08, '#d6dade'); 
        E.box(W / 2 - .02, .1, W / 2 + .02, H - .1, 0, .04, IRON)
for nm, L in (('container_40', 12.2), ('container_20', 6.1)): b = B(nm, 20); container(b, 0, 0, 0, L); done(b, 700, 1.5, w=L, d=2.44, h=2.6)

b = B('crane_sts', 21)   # ship-to-shore crane, boom over the water at +z
O = ACC
for x in (-9, 9):
    for z in (-9, 9):
        b.box(x - .75, 1.6, z - .75, x + .75, 30, z + .75, O); b.box(x - 2.4, .5, z - .6, x + 2.4, 1.7, z + .6, IRON); [b.tube([(x + q, .5, z - .4), (x + q, .5, z + .4)], .5, '#26282d', 9, caps=True) for q in (-1.7, -.6, .6, 1.7)]
    b.box(x - .6, 11, -9, x + .6, 12.4, 9, O); b.beam((x, 12.4, -9), (x, 29, 9), .6, .6, O); b.box(x - .7, 29, -14, x + .7, 30.6, 12, O)
for z in (-9, 9): b.box(-9, 13.6, z - .55, 9, 15, z + .55, O); b.box(-9, 29, z - .6, 9, 30.4, z + .6, O)
for x in (-2.4, 2.4):
    b.box(x - .45, 31, -20, x + .45, 32.8, 46, O)
    for z0 in (9,): b.beam((x * 1.6, 30, 9), (x, 46, 6), .7, .7, O); b.beam((x * 1.6, 30, -9), (x, 46, 6), .5, .5, O)
    b.beam((x, 46, 6), (x, 32.6, 28), .28, .28, O); b.beam((x, 46, 6), (x, 32.6, 43), .28, .28, O); b.beam((x, 46, 6), (x, 32.6, -18), .28, .28, O)
b.box(-2.8, 45.4, 5.4, 2.8, 46.4, 6.6, O); [b.box(-2.4, 31.4, z - .2, 2.4, 32.2, z + .2, O) for z in range(-18, 47, 8)]
b.box(-4, 30.6, -19, 4, 35.4, -10, WHITE); b.box(-4.2, 35.4, -19.2, 4.2, 35.7, -9.8, STEEL); H_ = Wall(b, (-4, 30.6, -10), (1, 0, 0), 8); H_.quad(1, 2, 7, 3.6, Mat('#fff', SIGN, .5, 27, 1), .02); E = Wall(b, (4, 30.6, -10), (0, 0, -1), 9); E.quad(1, 1.6, 8, 3.8, Mat('#fff', SIGN, .5, 27, 1), .02)
b.box(-1.9, 28.6, 20, 1.9, 30.6, 23, WHITE); C = Wall(b, (-1.9, 28.6, 23), (1, 0, 0), 3.8); C.quad(.2, .3, 3.6, 1.8, Mat('#3a4248', WINDOW, .3, 0, 3), .02)
[b.beam((x, 30.9, z), (x * 2.2, 14.4, z + 0), .08, .08, IRON) for x in (-1.2, 1.2) for z in (25, 28)]; b.box(-3, 13.7, 25.2, 3, 14.4, 27.8, '#f3c548')
[b.box(-9 + .9, 2 + i * 2.4, 9 + .8 + (i % 2) * .0, -9 + 3.4, 2.1 + i * 2.4, 9 + 1.8, IRON) for i in range(11)]
[b.beam((-8.1 + (2.5 if i % 2 else 0), 2.1 + i * 2.4, 10.3), (-8.1 + (0 if i % 2 else 2.5), 4.5 + i * 2.4, 10.3), .8, .12, IRON) for i in range(11)]
b.box(-.3, 46.4, 5.7, .3, 47, 6.3, Mat('#ff3a20', BLINK, .7)); b.box(-.3, 33, 45.6, .3, 33.5, 46, Mat('#ff3a20', BLINK, .1)); [b.box(x - .5, 30.4, z, x + .5, 30.9, z + .5, LAMPM) for x in (-9, 9) for z in (9.8, -10.3)]
done(b, 4000, 4, .5, h=47)
b = B('crane_rtg', 22)   # yard gantry crane
for x in (-12, 12):
    for z in (-3.6, 3.6): b.box(x - .4, 1.2, z - .4, x + .4, 17, z + .4, ACC); b.tube([(x - .45, .8, z), (x + .45, .8, z)], .8, '#26282d', 12, caps=True)
    b.box(x - .5, 1, -4.4, x + .5, 2.0, 4.4, ACC); b.box(x - .4, 16.2, -4, x + .4, 17.2, 4, ACC)
for z in (-2.2, 2.2): b.box(-13.4, 17, z - .4, 13.4, 18.4, z + .4, ACC)
b.box(-3, 18.4, -2.6, 1, 20.6, 2.6, WHITE); b.box(-5.8, 14.6, -1.2, -3.6, 16.8, 1.2, WHITE); b.quad((-5.8 + .0, 15.2, 1.22), (-3.6, 15.2, 1.22), (-3.6, 16.4, 1.22), (-5.8, 16.4, 1.22), Mat('#3a4248', WINDOW, .3, 0, 2)); [b.beam((x, 17, z), (x, 9.6, z), .07, .07, IRON) for x in (-2, 0) for z in (-1, 1)]; b.box(-4.5, 9, -1.1, 2.5, 9.6, 1.1, '#f3c548'); b.box(12.6, 2, -1.6, 14, 4.4, 1.6, WHITE)
done(b, 1500, 3, w=26, d=9, h=20)

b = B('ship_cargo', 23)   # container ship along x, bow at +x, deck 9 m above the water
secs = [(-62, 9.5, 11, 1), (-58, 10.5, 10, .93), (-40, 11, 9, .98), (20, 11, 9, .98), (42, 9.6, 9.6, .86), (54, 6, 11, .62), (62, 1.2, 13, .2), (64, .2, 13.4, .05)]
def ring(x, hw, dk, kw): return [V3((x, -3, -hw * kw * .8)), V3((x, 1.0, -hw * (kw * .5 + .5) if hw > 2 else -hw * kw)), V3((x, 3.0, -hw * .97)), V3((x, dk, -hw))]
R_ = [ring(*q) for q in secs]
for A, C in zip(R_, R_[1:]):
    for k in range(3):
        m = ['#a03a2c', WHITE, ACC][k]
        b.quad(C[k], A[k], A[k + 1], C[k + 1], m); f = lambda p: V3((p.x, p.y, -p.z)); b.quad(f(A[k]), f(C[k]), f(C[k + 1]), f(A[k + 1]), m)
    b.quad(V3((A[3].x, A[3].y - 1, -A[3].z)), V3((C[3].x, C[3].y - 1, -C[3].z)), V3((C[3].x, C[3].y - 1, C[3].z)), V3((A[3].x, A[3].y - 1, A[3].z)), '#8a6a58')
    for s in (1, -1): q = [V3((A[3].x, A[3].y, s * A[3].z)), V3((C[3].x, C[3].y, s * C[3].z)), V3((C[3].x, C[3].y - 1, s * C[3].z)), V3((A[3].x, A[3].y - 1, s * A[3].z))]; b.poly(q if s > 0 else q[::-1], shade('#c0b8aa', .9))
A = R_[0]; b.poly([V3((-62, p.y, -p.z)) for p in A[::-1]][::-1][::1] + [], ACC) if 0 else [b.quad(A[k], V3((-62, A[k].y, -A[k].z)), V3((-62, A[k + 1].y, -A[k + 1].z)), A[k + 1], ['#a03a2c', WHITE, ACC][k]) for k in range(3)]
b.box(-57, 9, -9.5, -46, 25, 9.5, WHITE); 
for f in range(5):
    for W in walls(b, 11, 19, 10.4 + f * 2.8, -51.5): [W.quad(1 + i * 1.9, .9, 2.1 + i * 1.9, 1.9, Mat('#3a4248', WINDOW, W.rnd(i, f), 4, 1), .03) for i in range(int((W.w - 1) / 1.9))]; W.box(-.1, 2.4, W.w + .1, 2.55, 0, .5, STEEL)
b.box(-56, 25, -12, -48, 28, 12, WHITE); [W.quad(.2, 1, W.w - .2, 2.3, Mat('#3a4248', WINDOW, .2, 3, round(W.w / 1.5)), .03) for W in walls(b, 8, 24, 25, -52)]; b.box(-56.5, 28, -12.4, -47.5, 28.4, 12.4, STEEL)
b.box(-60.5, 9, -3, -57.4, 26, 3, ACC, ch=.6); b.box(-60.6, 21, -3.1, -57.3, 23, 3.1, WHITE); b.cyl(-52, 0, 28.4, 37, .3, .12, 8, WHITE); b.beam((-52, 33, -3.4), (-52, 33, 3.4), .18, .18, WHITE); b.box(-52.2, 37, -.2, -51.8, 37.5, .2, Mat('#ff3a20', BLINK, .5))
cols = ['#b8412f', '#2f6fa0', '#d8902a', '#4a7f5a', '#d6d2c6', '#6a5a8a', '#2f8a94', '#8a3f35']
for i in range(7):
    for j in range(7):
        n = [4, 5, 5, 4, 5, 4, 3][i] - (1 if b.rng.random() < .35 else 0)
        for k in range(n): x = -38 + i * 12.6 + (0 if i < 7 else 0); z = -7.8 + j * 2.6; c = b.rng.choice(cols); b.box(x - 6.05, 9 + k * 2.6, z - 1.22, x + 6.05, 9 + k * 2.6 + 2.55, z + 1.22, Mat(c, PAINT, 0, 3), skip='b' + ('' if j in (0, 6) else ('f' if j < 6 else '')) )
b.beam((58, 12.5, 0), (58, 19, 0), .4, .4, WHITE)
done(b, 4000, 5, .5, w=126, d=22, h=37)

b = B('bollards', 24)
for x in (-6, 0, 6): b.lathe([(.32, 0), (.26, .15), (.2, .5), (.36, .62), (.36, .75), (.02, .85)], 10, '#3a3d46', x=x)
b.tube([(-6, .5, 0), (-4.5, .15, .2), (-1.5, .15, -.1), (0, .5, 0)], .06, '#c9b48a', 5); done(b, 170, .6)
b = B('port_light', 25); b.cyl(0, 0, 0, 22, .32, .16, 8, STEEL); b.box(-2.2, 21.6, -.9, 2.2, 22, .9, IRON); [b.box(x - .4, 21, z - .1, x + .4, 21.6, z + .25, LAMPM) for x in (-1.6, -.5, .6, 1.7) for z in (-.9, .75)]; b.lathe([(.9, 0), (.9, .6), (.02, .7)], 8, CONC); done(b, 1500, 1)
b = B('tugboat', 26)
S_ = [(-7, 2.4, 1.9), (-5, 2.8, 1.7), (2, 2.9, 1.8), (5.5, 2.1, 2.4), (7.6, .3, 3.0)]
for (x0, w0, d0), (x1, w1, d1) in zip(S_, S_[1:]):
    for s in (1, -1):
        for (ya, yb, ka, kb, m) in ((-1, .4, .7, .92, '#a03a2c'), (.4, None, .92, 1, ACC)):
            q = [(x0, ya, s * w0 * ka), (x1, ya, s * w1 * ka), (x1, d1 if yb is None else yb, s * w1 * kb), (x0, d0 if yb is None else yb, s * w0 * kb)]; b.poly(q if s > 0 else q[::-1], m)
        b.beam((x0, d0, s * w0), (x1, d1, s * w1), .35, .35, '#26282d')
    b.quad((x0, d0 - .3, w0), (x1, d1 - .3, w1), (x1, d1 - .3, -w1), (x0, d0 - .3, -w0), '#a87449')
b.quad((-7, -1, -1.7), (-7, -1, 1.7), (-7, 1.9, 2.4), (-7, 1.9, -2.4), ACC); b.box(-3, 1.5, -1.8, 2.6, 3.7, 1.8, WHITE, ch=.1); b.box(-.6, 3.7, -1.4, 2.4, 5.8, 1.4, WHITE, ch=.1); [W.quad(.2, .7, W.w - .2, 1.7, Mat('#3a4248', WINDOW, .3, 0, 2), .02) for W in walls(b, 3, 2.8, 3.7, .9)]; b.box(-.8, 5.8, -1.6, 2.6, 6, 1.6, ACC); b.cyl(-1.8, 0, 3.7, 6.3, .5, .45, 10, ACC); b.cyl(-1.8, 0, 5.6, 6.0, .52, .52, 10, WHITE); b.cyl(1, 0, 6, 8.4, .08, .04, 6, IRON)
done(b, 1500, 1.5, w=15, d=6, h=8)
kit.write()
