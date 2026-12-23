"""Race weekend: spectators, stands, marshal posts, flags, tents, trucks, footbridge."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../web/src/assets/models/scenery')
kit = Kit(os.path.join(OUT, 'race.glb'))
WHITE, STONE, CONC, IRON, STEEL, WOOD = '#f3eee3', '#d9cfbb', '#b9b4aa', '#2f343d', '#8f9aa4', '#a87449'
W1, ACC = Mat('#ffffff', TINT), Mat('#ffffff', ACCENT)
LAMPM = Mat('#ffe2a8', LAMP)
V3 = Vector
def done(b, view=400, dist=1, strength=.5, **meta): b.meta = {'view': view, 'lod': 45, **meta}; kit.add(b, dist=dist, strength=strength)


def person(b, x, y, z, r, pose=0, ry=0, sc=1, lod=0, sit=False, N=4):
    """Stylised spectator; parts: 0 skin, 1 shirt, 2 trousers, 3 hair."""
    P = [Mat(c, CROWD, r, k) for k, c in enumerate(('#d9a47c', '#e85d34', '#2f3a55', '#4a3226'))]
    with b.at(x, y, z, ry, sc=sc):
        def limb(p, q, a, c, m, n=N): b.tube([p, q], [a, c], m, n, smooth=not lod)
        if lod:
            b.box(-.17, 0 if not sit else .3, -.1, .17, .85, .1, P[2], skip='bt'); b.box(-.21, .85, -.12, .21, 1.42, .12, P[1], skip='b'); b.box(-.11, 1.48, -.11, .11, 1.76, .11, P[0], skip='b')
            if pose == 1: b.box(-.3, 1.3, -.05, -.2, 2.0, .05, P[0], skip='b'); b.box(.2, 1.3, -.05, .3, 2.0, .05, P[0], skip='b')
            return
        if sit: limb((-.09, .5, 0), (-.1, .5, .36), .09, .08, P[2]); limb((.09, .5, 0), (.1, .5, .36), .09, .08, P[2]); limb((-.1, .5, .36), (-.1, .06, .4), .07, .06, P[2]); limb((.1, .5, .36), (.1, .06, .4), .07, .06, P[2]); dy = -.36
        else: limb((-.09, .84, 0), (-.11, .04, 0), .1, .07, P[2]); limb((.09, .84, 0), (.11, .04, .03), .1, .07, P[2]); dy = 0
        b.lathe([(.13, .82 + dy), (.17, .95 + dy), (.21, 1.3 + dy), (.17, 1.43 + dy), (.06, 1.47 + dy)], N + 1, P[1])
        b.lathe([(.05, 1.47 + dy), (.105, 1.54 + dy), (.115, 1.65 + dy), (.02, 1.77 + dy)], 6, P[0]); b.lathe([(.125, 1.66 + dy), (.115, 1.75 + dy), (.02, 1.81 + dy)], 6, P[3], z=-.02) if r > .2 else b.lathe([(.14, 1.68 + dy), (.13, 1.76 + dy), (.02, 1.81 + dy)], 7, P[1])
        s = .2; sh = 1.36 + dy
        A = {0: [((-s, sh, 0), (-.27, 1.1 + dy, .02), (-.24, .86 + dy, .08)), ((s, sh, 0), (.27, 1.1 + dy, .02), (.24, .86 + dy, .08))],
             1: [((-s, sh, 0), (-.36, 1.58 + dy, .04), (-.28, 1.9 + dy, .05)), ((s, sh, 0), (.36, 1.6 + dy, .02), (.26, 1.92 + dy, .06))],
             2: [((-s, sh, 0), (-.3, 1.12 + dy, .1), (-.1, 1.22 + dy, .26)), ((s, sh, 0), (.37, 1.6 + dy, .04), (.34, 1.94 + dy, .02))],
             3: [((-s, sh, 0), (-.25, 1.2 + dy, .2), (-.06, 1.5 + dy, .24)), ((s, sh, 0), (.25, 1.2 + dy, .2), (.06, 1.5 + dy, .24))]}[pose]
        for p, q, h in A: limb(p, q, .06, .05, P[1]); limb(q, h, .045, .04, P[0])
        if pose == 3: b.box(-.09, 1.5 + dy, .22, .09, 1.6 + dy, .3, '#26282d')


def fan(b, x, y, z, r, up, sit):
    """Spectator for the stands, about 50 triangles."""
    P = [Mat(c, CROWD, r, k) for k, c in enumerate(('#d9a47c', '#e85d34', '#2f3a55', '#4a3226'))]
    d = -.36 if sit else 0
    with b.at(x, y, z, b.rng.uniform(-16, 16), sc=b.rng.uniform(.95, 1.08)):
        b.box(-.16, 0 if not sit else .3, -.09, .16, .86 + d, .09 if not sit else .38, P[2], skip='bk')
        W, w = .21, .15
        for s_ in (1, -1): q = [(-w * s_, .84 + d, .11 * s_), (w * s_, .84 + d, .11 * s_), (W * s_, 1.42 + d, .1 * s_), (-W * s_, 1.42 + d, .1 * s_)]; b.poly(q, P[1]); q = [(w * s_, .84 + d, .11 * s_), (w * s_, .84 + d, -.11 * s_), (W * s_, 1.42 + d, -.1 * s_), (W * s_, 1.42 + d, .1 * s_)]; b.poly(q, P[1])
        b.poly([(-W, 1.42 + d, .1), (W, 1.42 + d, .1), (W, 1.42 + d, -.1), (-W, 1.42 + d, -.1)], P[1])
        b.lathe([(.09, 1.46 + d), (.13, 1.62 + d), (.1, 1.74 + d)], 5, P[0]); b.lathe([(.135, 1.68 + d), (.11, 1.8 + d), (.01, 1.84 + d)], 5, P[3] if r > .25 else P[1], z=-.015)
        for s_ in (-1, 1):
            if up: b.tube([(s_ * .22, 1.36 + d, 0), (s_ * .3, 1.95 + d, .05)], [.06, .045], P[0], 3)
            else: b.tube([(s_ * .23, 1.38 + d, 0), (s_ * .2, 1.0 + d, .16)], [.06, .045], P[1], 3)


def barrier(b, x0, x1, z, y=0, m=STEEL):
    """Crowd-control barrier."""
    n = round((x1 - x0) / 2.2); L = (x1 - x0) / n
    for i in range(n):
        a, c = x0 + i * L + .05, x0 + (i + 1) * L - .05; b.tube([(a, y + .05, z), (a, y + 1.08, z), (c, y + 1.08, z), (c, y + .05, z)], .025, m, 4); b.beam((a, y + .25, z), (c, y + .25, z), .03, .03, m); [b.beam((a + (c - a) * k / 9, y + .25, z), (a + (c - a) * k / 9, y + 1.08, z), .016, .016, m, skip='e') for k in range(1, 9)]; [b.beam((q, y + .04, z - .3), (q, y + .04, z + .3), .05, .04, m) for q in (a, c)]


for k in range(3):   # groups behind a barrier, 9 m wide, looking at +z
    for lod in (0, 1):
        b = B(f'crowd_{"abc"[k]}' + ('_far' if lod else ''), 30 + k); rng = b.rng
        for i in range(15):
            row = i // 8; x = -4 + (i % 8) * 1.13 + rng.uniform(-.25, .25) + row * .5; z = -.55 - row * .95 + rng.uniform(-.15, .15); r = rng.random(); p = rng.choice((0, 1, 1, 2, 2, 3)); ry = rng.uniform(-28, 28); s = rng.uniform(.92, 1.06) if rng.random() > .12 else .7
            person(b, x, 0, z, r, p if not lod else (1 if p in (1, 2) else 0), ry, s, lod)
        if not lod: barrier(b, -4.6, 4.6, 0)
        else: b.box(-4.6, .9, -.02, 4.6, 1.08, .02, STEEL, skip='kb')
        if k == 1 and not lod: b.box(-1.6, 1.05, .04, 1.6, 1.0, .05, WHITE) if 0 else b.quad((-2.3, .2, .05), (2.3, .2, .05), (2.3, 1.02, .05), (-2.3, 1.02, .05), Mat('#fff', SIGN, .5, 3, 1))
        done(b, 300, .7, .3)
for k in range(3):   # loose people
    for lod in (0, 1):
        b = B(f'people_{"abc"[k]}' + ('_far' if lod else ''), 40 + k); rng = b.rng
        for i in range([2, 3, 4][k]): a = i * 2.2 + k; person(b, math.cos(a) * .65, 0, math.sin(a) * .65, rng.random(), rng.choice((0, 0, 2, 3)), rng.uniform(-180, 180), rng.uniform(.93, 1.05), lod)
        done(b, 260, .7, .3)

for lod in (0, 1):   # grandstand 24 m, looking at +z
    b = B('grandstand' + ('_far' if lod else ''), 50); rng = b.rng; N = 8
    for i in range(N):
        y, z = 1.4 + i * .52, 1.6 - i * .85
        b.box(-12, y - .52 if i else .9, z - .85, 12, y, z, CONC if i % 2 else '#aaa59c', skip='kb' if i < N - 1 else 'b')
        if not lod: b.box(-11.8, y + .3, z - .62, 11.8, y + .38, z - .3, ACC, skip='b'); b.box(-11.8, y, z - .5, 11.8, y + .3, z - .42, IRON, skip='tbkrl')
        for k in range(24 if not lod else 22):
            if rng.random() < .17: continue
            x = -11.4 + k * (.99 if not lod else 1.05); 
            if abs(abs(x) - 4) < .55: continue
            r = rng.random(); st = rng.random() < .4
            if lod: person(b, x, y - (0 if st else .3), z - .4, r, 1 if st and rng.random() < .5 else 0, 0, 1.05, 1)
            else: fan(b, x, y, z - .45, r, st and rng.random() < .7, not st)
    for s in (-1, 1):
        b.poly([(s * 12, 0, 1.7), (s * 12, 1.4, 1.7), (s * 12, 5.1, -5.1), (s * 12, 0, -5.1)][::-1 if s > 0 else 1], ACC)
        b.box(s * 12 - .15, 0, -5.3, s * 12 + .15, 9.4, -5.0, WHITE); b.beam((s * 12, 9.2, -5.2), (s * 12, 8.2, 2.4), .3, .3, WHITE)
    b.box(-12, .0, 1.62, 12, 1.4, 1.75, ACC); [b.quad((-11.5 + i * 5.8, .25, 1.77), (-6.3 + i * 5.8, .25, 1.77), (-6.3 + i * 5.8, 1.25, 1.77), (-11.5 + i * 5.8, 1.25, 1.77), Mat('#fff', SIGN, .5, [9, 10, 13, 14][i], 1)) for i in range(4)]
    b.quad((-12, 0, -5.1), (12, 0, -5.1), (12, 5, -5.1), (-12, 5, -5.1)[::1], CONC) if 0 else b.quad((12, 0, -5.1), (-12, 0, -5.1), (-12, 9.2, -5.1), (12, 9.2, -5.1), WHITE); b.quad((-12, 5, -5.0), (12, 5, -5.0), (12, 9.2, -5.0), (-12, 9.2, -5.0), '#d9d4c8')
    q = [(-12.6, 8.3, 3.0), (12.6, 8.3, 3.0), (12.6, 9.5, -5.6), (-12.6, 9.5, -5.6)]; b.poly(q, ACC); b.poly([(x, y - .25, z) for x, y, z in q][::-1], WHITE); b.quad((-12.6, 8.0, 3.02), (12.6, 8.0, 3.02), (12.6, 8.5, 3.02), (-12.6, 8.5, 3.02), WHITE)
    if not lod: [b.beam((-8 + i * 8, 5, -5), (-8 + i * 8, 8.4, 2.2), .16, .16, STEEL) for i in range(3)]; b.tube([(-12, 2.35, 1.7), (12, 2.35, 1.7)], .035, STEEL, 5); [b.beam((-12 + i * 2, 1.4, 1.7), (-12 + i * 2, 2.35, 1.7), .04, .04, STEEL) for i in range(13)]
    b.meta = {'view': 900, 'lod': 24, 'w': 25, 'd': 9}; kit.add(b, dist=1.2, strength=.35)

# football stadium in the infield: bowl, roof ring, floodlight masts
b = B('stadium', 70); n = 48; X, Z = 82, 62
def E(k, r, y): a = 2 * math.pi * k / n; return (math.cos(a) * (X + r), y, -math.sin(a) * (Z + r))
def band(r0, y0, r1, y1, m, flip=False, every=None):
    for k in range(n):
        mm = every(k) if every else m
        q = [E(k, r0, y0), E(k + 1, r0, y0), E(k + 1, r1, y1), E(k, r1, y1)]; b.poly(q[::-1] if flip else q, mm)
band(0, 0, 0, 5, W1, every=lambda k: Mat('#3a4248', SHOP, k * .02, 4, 3) if k % 3 else W1); band(1.2, 5, 1.2, 6.4, ACC); band(1.2, 6.4, 0, 6.4, WHITE); band(0, 6.4, 3, 17, W1, every=lambda k: Mat('#e6ebee', WINDOW, k * .07 % 1, 3, 4) if k % 2 else W1); band(3.4, 17, 3.4, 18.6, ACC)
band(3.4, 18.6, -17, 22.5, WHITE); band(3.0, 17, -17, 21.8, '#cfcabd', True); band(-17, 21.8, -17, 22.5, ACC, True)
for t in range(7): r0, r1 = -4 - t * 3.2, -4 - (t + 1) * 3.2; y0 = 15.5 - t * 2; band(r0, y0, r1, y0 - 2, '#888', True, every=lambda k, t=t: Mat(['#c8574a', '#d9d2c2', '#4a6fa0', '#d8a13a'][(k * 7 + t * 3) % 4], PAINT) if (k + t) % 5 else Mat('#8d8a86'))
b.poly([E(k, -26.4, 1.5) for k in range(n)], '#5f9a4a')
for k in range(0, n, 2): p, q = E(k, .4, 0), E(k, 4.2, 18.6); b.beam(p, q, .7, .9, WHITE)
for sx in (-1, 1):
    for sz in (-1, 1):
        x, z = sx * 70, sz * 56; b.beam((x, 0, z), (x * .96, 44, z * .96), 1.3, 1.3, STEEL)
        with b.at(x * .95, 44, z * .95, ry=math.degrees(math.atan2(-x, -z)), rx=18):
            b.box(-5, -2.5, -.4, 5, 3.5, .1, IRON)
            for i in range(6):
                for j in range(3): b.box(-4.6 + i * 1.6, -2 + j * 1.8, .1, -3.4 + i * 1.6, -.8 + j * 1.8, .3, Mat('#fff3d6', LAMP))
for a in (0, 12, 24, 36): p = E(a, 1.6, 0); 
S = Wall(b, (-9, 8.6, Z + 1.6), (1, 0, 0), 18); S.box(-.4, -.4, 18.4, 4.9, 0, 3.4, IRON, skip='k'); S.quad(0, 0, 18, 4.5, Mat('#fff', SIGN, .5, 9, 2), 3.42); S2 = Wall(b, (9, 8.6, -Z - 1.6), (-1, 0, 0), 18); S2.box(-.4, -.4, 18.4, 4.9, 0, 3.4, IRON, skip='k'); S2.quad(0, 0, 18, 4.5, Mat('#fff', SIGN, .5, 11, 2), 3.42)
done(b, 4000, 5, .5, w=172, d=132, h=48)
b = B('floodlight', 71); b.beam((0, 0, 0), (0, 21, 0), .5, .5, STEEL); b.box(-.8, -1, -.8, .8, .6, .8, CONC, ch=.1)
with b.at(0, 21, 0, rx=22):
    b.box(-3, -1.4, -.3, 3, 2.2, .1, IRON)
    for i in range(4):
        for j in range(2): b.box(-2.7 + i * 1.45, -1.1 + j * 1.7, .1, -1.6 + i * 1.45, .2 + j * 1.7, .28, Mat('#fff3d6', LAMP))
done(b, 1500, 1)
b = B('hay', 72)
for x, y in ((-1.3, 0), (0, 0), (1.3, 0), (-.65, .55), (.65, .55)): b.box(x - .6, y, -.35, x + .6, y + .52, .35, '#dcb85e', ch=.05); [b.box(x + q - .03, y - .005, -.36, x + q + .03, y + .53, .36, '#b5653d', skip='lr') for q in (-.3, .3)]
done(b, 200, 1)

b = B('marshal_post', 60); b.box(-1.3, .9, -1, 1.3, 1.05, 1, WOOD); [b.box(x - .06, 0, z - .06, x + .06, 3.2, z + .06, WHITE) for x in (-1.2, 1.2) for z in (-.9, .9)]; b.prism([(-1.6, -1.3), (1.6, -1.3), (1.6, 1.3), (-1.6, 1.3)], 3.2, 3.35, '#f58220'); b.box(-1.25, 1.05, .9, 1.25, 1.95, .96, '#f58220'); b.quad((-1.1, 1.15, .98), (1.1, 1.15, .98), (1.1, 1.85, .98), (-1.1, 1.85, .98), Mat('#fff', SIGN, .5, 3, 1)); person(b, .3, 1.05, .2, .27, 2, 10); [b.box(-1.7, i * .3, -.3, -1.3, i * .3 + .08, .3, WOOD) for i in range(3)]
b.cyl(-1.45, .95, 0, 4.6, .03, .025, 5, STEEL)
for s in (1, -1): q = [(-1.45, 3.7, .95), (-.35, 3.7, .95), (-.35, 4.5, .95), (-1.45, 4.5, .95)]; b.poly(q if s > 0 else q[::-1], Mat('#ffd02a', FLAG, 0, 7) if 1 else 0, ((0, 0), (1, 0), (1, 1), (0, 1)) if s > 0 else ((0, 1), (1, 1), (1, 0), (0, 0)))
done(b, 420)

b = B('flag_feather', 61); b.lathe([(.32, 0), (.32, .06), (.05, .12)], 8, IRON); b.tube([(0, .1, 0), (0, 3.3, 0), (.07, 3.85, 0), (.28, 4.3, 0), (.58, 4.5, 0)], [.03, .024, .02, .016, .012], STEEL, 5)
P = [(0, .7), (0, 1.5), (0, 2.4), (0, 3.2), (.07, 3.85), (.28, 4.3), (.58, 4.5)]; Q = [(.40, 1.0), (.74, 1.65), (.90, 2.4), (.98, 3.15), (.98, 3.75), (.90, 4.2), (.66, 4.48)]   # sail on a bent pole: straight luff, full leech, cut away at the bottom
for i in range(6):
    q = [(P[i][0], P[i][1], 0), (Q[i][0], Q[i][1], 0), (Q[i + 1][0], Q[i + 1][1], 0), (P[i + 1][0], P[i + 1][1], 0)]; m = Mat('#ffffff', FLAG, 0, 1)
    b.poly(q, m, ((0, 0), (1, 0), (1, 1), (0, 1))); b.poly(q[::-1], m, ((0, 1), (1, 1), (1, 0), (0, 0)))
for i, c in enumerate(('#1b1d22', '#f6f3ec')):   # checkered foot
    for s in (1, -1):
        for j in range(2): x0, y0 = .02 + ((i + j) % 2) * .24, 1.08 + j * .2; q = [(x0, y0 + x0 * .35, .024 * s), (x0 + .24, y0 + (x0 + .24) * .35, .024 * s), (x0 + .24, y0 + .2 + (x0 + .24) * .35, .024 * s), (x0, y0 + .2 + x0 * .35, .024 * s)]; b.poly(q if s > 0 else q[::-1], c)
for ry, x, z in ((0, .66, .03), (180, .26, -.03)):   # lettering, read from bottom to top
    with b.at(x, 1.72, z, ry=ry, rz=90): b.text('SLOP GP', 0, 0, 0, .56, Mat('#ffffff', TINT), 0, align='LEFT', res=1, sx=.86)
done(b, 320, .5, .2)
b = B('flag_pole', 62); b.lathe([(.35, 0), (.35, .3), (.08, .35)], 8, CONC); b.cyl(0, 0, .3, 9, .07, .035, 7, WHITE); b.blob(0, 9.05, 0, .1, .1, .1, '#d9b25a', sub=1, amp=0)
for j in range(4):
    for s in (1, -1): x0, x1 = j * .72, (j + 1) * .72; q = [(x0, 7.1, 0), (x1, 7.1, 0), (x1, 8.9, 0), (x0, 8.9, 0)]; b.poly(q if s > 0 else q[::-1], Mat('#ffffff', FLAG, 0, 10), ((j / 4, 0), ((j + 1) / 4, 0), ((j + 1) / 4, 1), (j / 4, 1)) if s > 0 else ((j / 4, 1), ((j + 1) / 4, 1), ((j + 1) / 4, 0), (j / 4, 0)))
done(b, 700, .5, .2)
b = B('bunting', 63)   # 20 m string of pennants between two poles
for s in (-1, 1): b.cyl(s * 10, 0, 0, 5, .06, .05, 6, WHITE)
def sag(x): return 4.8 - 1.0 * (1 - (x / 10) ** 2)
b.tube([(-10 + i * 2, sag(-10 + i * 2), 0) for i in range(11)], .015, IRON, 3)
for i in range(38):
    x = -9.7 + i * .52; m = ['#e8512e', '#f6f1e6', '#f3c548', '#2f6fa0'][i % 4]; q = [(x, sag(x), 0), (x + .16, sag(x) - .42, 0), (x + .32, sag(x + .32), 0)]; b.poly(q, Mat(m, FLAG if 0 else PAINT)); b.poly(q[::-1], m)
done(b, 350, .5, .1, span=20)
b = B('tent', 64)   # pit tent 6 x 5
for x in (-3, 3):
    for z in (-2.5, 2.5): b.cyl(x, z, 0, 2.7, .05, .05, 6, STEEL)
P = [(-3.1, 2.6), (3.1, 2.6), (3.1, -2.6), (-3.1, -2.6)]
for p, q in zip(P, P[1:] + P[:1]):
    m = ((p[0] + q[0]) / 2 * .55, 3.1, (p[1] + q[1]) / 2 * .55); b.poly([(p[0], 2.6, p[1]), (q[0], 2.6, q[1]), (0, 4.3, 0)], ACC); b.poly([(p[0], 2.6, p[1]), (q[0], 2.6, q[1]), (0, 4.3, 0)][::-1], WHITE); b.quad((p[0], 2.25, p[1]), (q[0], 2.25, q[1]), (q[0], 2.62, q[1]), (p[0], 2.62, p[1]), WHITE); b.quad((q[0], 2.25, q[1]), (p[0], 2.25, p[1]), (p[0], 2.62, p[1]), (q[0], 2.62, q[1]), WHITE)
b.quad((3, 0, -2.5), (-3, 0, -2.5), (-3, 2.6, -2.5), (3, 2.6, -2.5), WHITE); b.quad((-3, 0, -2.48), (3, 0, -2.48), (3, 2.6, -2.48), (-3, 2.6, -2.48), '#d9d4c8'); b.quad((-1.6, 1.0, -2.45), (1.6, 1.0, -2.45), (1.6, 1.8, -2.45), (-1.6, 1.8, -2.45), Mat('#fff', SIGN, .5, 3, 1)); b.box(-2.4, 0, -1.8, -.2, .85, -1.1, '#3a4248'); [b.tube([(1.4, .2 + i * .24, -1.4), (1.4, .42 + i * .24, -1.4)], .32, '#26282d', 12, caps=True) for i in range(3)]; person(b, 1.2, 0, .6, .4, 0, 30); done(b, 500, 1.5, w=6.5, d=5.5)
b = B('race_truck', 65)   # transporter, along x
b.box(-7.5, 1.1, -1.25, 3.2, 4.0, 1.25, W1, ch=.1); b.box(-7.4, .75, -1.2, 3.1, 1.1, 1.2, IRON); b.box(-7.52, 1.7, -1.28, 3.22, 2.0, 1.28, ACC, skip='tb'); b.quad((-6, 2.3, 1.27), (1.5, 2.3, 1.27), (1.5, 3.7, 1.27), (-6, 3.7, 1.27), Mat('#fff', SIGN, .5, 3, 1)); b.quad((1.5, 2.3, -1.27), (-6, 2.3, -1.27), (-6, 3.7, -1.27), (1.5, 3.7, -1.27), Mat('#fff', SIGN, .5, 3, 1))
b.extrude([(3.8, .7), (6.6, .7), (6.6, 1.9), (6.3, 3.3), (3.8, 3.4)], -1.2, 1.2, ACC); b.quad((6.62, 2.0, 1.05), (6.62, 2.0, -1.05), (6.34, 3.15, -1.05), (6.34, 3.15, 1.05), Mat('#26282d', WINDOW, .4, 4, 1)); [b.quad((5.0, 2.0, z), (6.2, 2.0, z), (6.0, 3.0, z), (5.0, 3.0, z)) if 0 else None for z in ()]; b.poly([(4.9, 2.0, 1.21), (6.3, 2.0, 1.21), (6.1, 3.0, 1.21), (4.9, 3.0, 1.21)], Mat('#26282d', WINDOW, .4, 4, 1)); b.poly([(4.9, 2.0, -1.21), (6.3, 2.0, -1.21), (6.1, 3.0, -1.21), (4.9, 3.0, -1.21)][::-1], Mat('#26282d', WINDOW, .4, 4, 1)); b.box(6.55, .9, -1.1, 6.7, 1.7, 1.1, STEEL)
for x in (-6.4, -5.2, 1.6, 4.0, 5.9): [b.tube([(x, .52, z), (x, .52, z * 1.36)], .52, '#26282d', 12, caps=True) for z in (-.9, .9)]
done(b, 700, 1.5, w=15, d=3)
b = B('footbridge', 66)   # pedestrian bridge over the track, 32 m clear span
for s in (-1, 1):
    b.box(s * 17 - 1.2, 0, -1.5, s * 17 + 1.2, 6.6, 1.5, WHITE, ch=.1); b.box(s * 17 - 1.25, 2, -1.55, s * 17 + 1.25, 2.5, 1.55, ACC, skip='tb')
    for i in range(14): x = s * (18.4 + i * .55); y = 6.4 - i * .47; b.box(x - .28, y - .12, -1.2, x + .28, y, 1.2, STEEL)
    b.beam((s * 18.2, 6.4, 1.25), (s * 25.8, 0, 1.25), .12, .4, ACC); b.beam((s * 18.2, 6.4, -1.25), (s * 25.8, 0, -1.25), .12, .4, ACC)
b.box(-18.2, 6.4, -1.4, 18.2, 6.9, 1.4, STEEL); b.box(-18.2, 8.9, -1.6, 18.2, 9.05, 1.6, ACC)
for z in (-1.4, 1.4): [b.box(-18 + i * 3 - .06, 6.9, z - .06, -18 + i * 3 + .06, 8.9, z + .06, STEEL) for i in range(13)]; b.beam((-18, 7.9, z), (18, 7.9, z), .06, .06, STEEL)
for z, s in ((1.5, 1), (-1.5, -1)):
    b.box(-13, 6.3, min(z, z + s * .1), 13, 8.3, max(z, z + s * .1), WHITE)
    for i, c in enumerate((9, 3, 13)): x0 = s * (-12.6 + i * 8.6); q = [(x0, 6.45, z + s * .12), (x0 + s * 8, 6.45, z + s * .12), (x0 + s * 8, 8.15, z + s * .12), (x0, 8.15, z + s * .12)]; b.poly(q, Mat('#fff', SIGN, .5, c, 2), ((0, 0), (1, 0), (1, 1), (0, 1)))
[person(b, -9 + i * 3.7, 6.9, .9, i * .16, i % 4, 0, 1, 1) for i in range(6)]; done(b, 1500, 1.5, .4, span=32)
b = B('camera_tower', 67); [b.beam((x, 0, z), (x * .8, 7, z * .8), .12, .12, STEEL) for x in (-1.3, 1.3) for z in (-1.3, 1.3)]
for i in range(3): y = i * 2.3; [b.beam((-1.25, y + .2, z), (1.15, y + 2.3, z), .06, .06, STEEL) for z in (-1.2, 1.2)]; [b.beam((x, y + .2, -1.2), (x, y + 2.3, 1.1), .06, .06, STEEL) for x in (-1.2, 1.2)]
b.box(-1.3, 7, -1.3, 1.3, 7.15, 1.3, WOOD); [b.box(-1.3, 7.15, z, 1.3, 8.0, z + .06, ACC) for z in (-1.3, 1.24)]; person(b, -.3, 7.15, -.3, .5, 3, 15); b.box(-.2, 8.2, .3, .15, 8.55, 1.1, '#26282d'); b.beam((0, 8.2, .6), (0, 7.2, .6), .08, .08, IRON); done(b, 600)
b = B('scoreboard', 68); [b.box(x - .25, -1, -.5, x + .25, 6, 0, STEEL) for x in (-4, 4)]; b.box(-6, 5, -.7, 6, 11, .1, '#23262d', ch=.1); b.quad((-5.6, 9.4, .12), (0.4, 9.4, .12), (.4, 10.7, .12), (-5.6, 10.7, .12), Mat('#fff', SIGN, .5, 3, 2))
for r in range(5): y = 8.6 - r * .75; b.box(-5.5, y, .1, -4.9, y + .5, .13, Mat('#ffc929', LAMP, 0, 1)); b.box(-4.6, y + .08, .1, -1.6 + (r * 7 % 3) * .8, y + .4, .13, Mat('#f6f3ec', LAMP, 0, 1)); b.box(2.4, y + .08, .1, 5.2, y + .4, .13, Mat('#ff6a3c', LAMP, 0, 1))
done(b, 1000, 1.5)
b = B('pit_building', 69)   # 60 m pits with glass lounge
b.box(-30, 0, -7, 30, 5, 5, WHITE, skip='fb'); F = Wall(b, (-30, 0, 5), (1, 0, 0), 60)
for i in range(12): u = 5 * i; F.ring(u, 0, u + 5, 5, u + .4, .02, u + 4.6, 3.8, WHITE); F.reveal(u + .4, .02, u + 4.6, 3.8, 1.4, '#e3ddd0', 0, '#8d8a86'); F.quad(u + .4, .02, u + 4.6, 3.8, Mat('#23262d', SHOP, i * .083, 4, 1), -1.4); F.box(u + .4, 3.0, u + 4.6, 3.8, -.3, -.2, ACC); F.quad(u + 1.2, 3.1, u + 3.8, 3.7, Mat('#fff', SIGN, .5, 9 + i % 6, 1), -.18)
b.box(-30.5, 5, -7.5, 30.5, 5.5, 6.5, ACC); G = Wall(b, (-29, 5.5, 3.5), (1, 0, 0), 58); G.quad(0, 0, 58, 3.6, Mat('#e6ebee', WINDOW, .3, 3, 28)); b.box(-29, 5.5, -6, 29, 9.1, 3.5, WHITE, skip='fb'); b.box(-30, 9.1, -7, 30, 9.6, 5.5, WHITE, top='#8d8a86'); b.box(-30.05, 9.2, -7.05, 30.05, 9.45, 5.55, ACC, skip='tb')
[b.beam((-29 + i * 2.9, 5.5, 6.2), (-29 + i * 2.9, 6.5, 6.2), .05, .05, STEEL) for i in range(21)]; b.beam((-29.5, 6.5, 6.2), (29.5, 6.5, 6.2), .07, .07, STEEL); [person(b, -27 + i * 2.3, 5.5, 5.2, (i * .37) % 1, (0, 1, 0, 0)[i % 4], 0, 1, 1) for i in range(24)]
b.box(-4, 9.6, -3, 4, 14, 3, WHITE); [W.quad(.4, 1.2, W.w - .4, 3.4, Mat('#e6ebee', WINDOW, .6, 3, 4), .02) for W in walls(b, 8, 6, 9.6)]; b.box(-4.5, 14, -3.5, 4.5, 14.4, 3.5, ACC); T = Wall(b, (-3.4, 14.6, 1), (1, 0, 0), 6.8); T.box(0, 0, 6.8, 1.9, -.3, 0, '#23262d', skip=''); T.quad(.1, .1, 6.7, 1.8, Mat('#fff', SIGN, .5, 3, 2), .01)
done(b, 2500, 3, .5, w=61, d=14)
kit.write()
