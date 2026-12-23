"""Low buildings: townhouses, houses, shops, diner, fuel station, motel, beach houses, chalets, civic landmarks."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../web/src/assets/models/scenery')
kit = Kit(os.path.join(OUT, 'low.glb'))
WHITE, CREAM, STONE, CONC, IRON = '#f3eee3', '#efe0c4', '#d9cfbb', '#b9b4aa', '#2c3038'
SLATE, TILE, WOOD, DWOOD = '#5d6470', '#c0603f', '#a87449', '#6d4a35'
W1, W2, ACC = Mat('#ffffff', TINT), Mat('#ffffff', TINT2), Mat('#ffffff', ACCENT)
WBR, WSD = Mat('#ffffff', TINT, 0, 1), Mat('#ffffff', TINT, 0, 2)
LAMPM = Mat('#ffe2a8', LAMP)
V3 = Vector


def done(b, view=700, dist=2.2, strength=.65, **meta): b.meta = {'view': view, 'lod': 55, **meta}; kit.add(b, slim=.22 if len(b.faces) > 250 else 0, dist=dist, strength=strength)


def gable(b, x0, x1, z0, z1, y, rise, over=.45, m=TILE, wall=None, t=.16, axis='x', trim=WHITE):
    """Pitched roof with overhang; ridge along `axis`. wall: material of the gable triangles."""
    if axis == 'z':
        with b.at(ry=90): return gable(b, -z1, -z0, x0, x1, y, rise, over, m, wall, t, 'x', trim)
    zc = (z0 + z1) / 2; half = (z1 - z0) / 2; sl = rise / half
    ey = y - over * sl; X0, X1 = x0 - over * .7, x1 + over * .7
    for s in (1, -1):
        e = zc + s * (half + over)
        q = [(X0, ey + t, e), (X1, ey + t, e), (X1, y + rise + t, zc), (X0, y + rise + t, zc)]
        u = [(X0, ey, e), (X1, ey, e), (X1, y + rise, zc), (X0, y + rise, zc)]
        b.poly(q if s > 0 else q[::-1], m); b.poly(u[::-1] if s > 0 else u, trim)
        f = [u[0], u[1], q[1], q[0]]; b.poly(f if s > 0 else f[::-1], trim)
        for X, d in ((X0, -1), (X1, 1)):
            i = 0 if d < 0 else 1; k = 3 if d < 0 else 2
            f = [u[i], q[i], q[k], u[k]]; b.poly(f if (d < 0) == (s < 0) else f[::-1], trim)
    b.box(X0, y + rise + t - .05, zc - .13, X1, y + rise + t + .09, zc + .13, shade(M(m).c, .8))
    if wall:
        b.poly([(x1, y, z1), (x1, y, z0), (x1, y + rise, zc)], wall); b.poly([(x0, y, z0), (x0, y, z1), (x0, y + rise, zc)], wall)


def hip(b, x0, x1, z0, z1, y, rise, over=.5, m=TILE, t=.14, trim=WHITE):
    X0, X1, Z0, Z1 = x0 - over, x1 + over, z0 - over, z1 + over
    h = min(X1 - X0, Z1 - Z0) / 2
    if X1 - X0 >= Z1 - Z0: a, c = (X0 + h, y + rise, (Z0 + Z1) / 2), (X1 - h, y + rise, (Z0 + Z1) / 2)
    else: a, c = ((X0 + X1) / 2, y + rise, Z1 - h), ((X0 + X1) / 2, y + rise, Z0 + h)
    b.box(X0, y - t, Z0, X1, y, Z1, trim, skip='t')
    P = [(X0, y, Z1), (X1, y, Z1), (X1, y, Z0), (X0, y, Z0)]
    if X1 - X0 >= Z1 - Z0: F = [[P[0], P[1], c, a], [P[1], P[2], c], [P[2], P[3], a, c], [P[3], P[0], a]]
    else: F = [[P[0], P[1], a], [P[1], P[2], c, a], [P[2], P[3], c], [P[3], P[0], a, c]]
    for f in F: b.poly([q for i, q in enumerate(f) if q != f[i - 1]], m)


def win(W, u, v, w=1.2, h=1.4, wall=None, pat=2, frame=WHITE, shutter=None, sill=True, box=None, kind=WINDOW, q=1):
    """Surface-mounted window with a real frame (for walls that are plain quads)."""
    W.box(u - w / 2 - .12, v - .12, u + w / 2 + .12, v + h + .12, 0, .09, frame)
    W.quad(u - w / 2, v, u + w / 2, v + h, Mat(frame, kind, W.rnd(u, v), pat, q), .1)
    if sill: W.box(u - w / 2 - .2, v - .2, u + w / 2 + .2, v - .1, 0, .2, frame)
    if shutter:
        for s in (-1, 1): W.box(u + s * (w / 2 + .14) + (-.42 if s < 0 else 0), v - .05, u + s * (w / 2 + .14) + (0 if s < 0 else .42), v + h + .05, 0, .07, shutter)
    if box:
        W.box(u - w / 2, v - .42, u + w / 2, v - .12, .05, .38, DWOOD)
        for i in range(4): p = W.p(u - w / 2 + w * (i + .5) / 4, v - .02, .24); W.b.blob(p.x, p.y, p.z, .2, .18, .18, Mat(box if i % 2 else '#5f9a4a', LEAF, 0, 0, 1), sub=0, seed=i)


def door(W, u, w=1.0, h=2.1, m=ACC, v=0, frame=WHITE, glass=True):
    W.box(u - w / 2 - .14, v, u + w / 2 + .14, v + h + .16, 0, .1, frame); W.box(u - w / 2, v, u + w / 2, v + h, .1, .13, m, skip='k')
    if glass: W.quad(u - w * .3, v + h * .55, u + w * .3, v + h * .9, Mat('#ffffff', WINDOW, W.rnd(u), 0, 2), .14)
    W.box(u + w * .3, v + h * .45, u + w * .38, v + h * .5, .13, .2, '#d9b25a')


def block(b, x0, x1, z0, z1, y0, y1, m):
    """Plain wall box without lid; returns its four walls front, right, back, left."""
    ws = walls(b, x1 - x0, z1 - z0, y0, (x0 + x1) / 2, (z0 + z1) / 2)
    for W in ws: W.quad(0, 0, W.w, y1 - y0, m)
    return ws


def bush(b, x, y, z, r, c='#4f8a3f', seed=0): b.blob(x, y, z, r, r * .85, r, Mat(c, LEAF, 0, 8, 1), sub=1, seed=seed + x, nc=(x, y - r * .5, z))
def chimney(b, x, z, y0, y1, m='#a85a42'): b.box(x - .4, y0, z - .35, x + .4, y1, z + .35, Mat(m, PAINT, 0, 1)); b.box(x - .5, y1, z - .45, x + .5, y1 + .18, z + .45, CONC); b.cyl(x, z, y1 + .18, y1 + .5, .14, .12, 7, '#7d4a38')


# ---- townhouses (rows): 7 x 12, three storeys ---------------------------------------------------------------------------------
def sides(R, L, tag):
    """End walls show where the row stops: a few small windows, an old painted advert high up, a pipe."""
    for W in (R, L):
        ad = (W is R) == (tag in 'ac')
        if ad: W.quad(1.6, 4.4, 10.4, 8.8, Mat('#c9bfae', PAINT, 0), .012); W.quad(1.75, 4.55, 10.25, 8.65, Mat('#ffffff', SIGN, .5, 1), .024)
        for f in range(3):
            for u in ((2.2, 9.6) if ad and f == 0 else () if ad else (2.6, 6, 9.4) if f else (3.4, 8.4)): W.box(u - .5, 1.5 + f * 2.95, u + .5, 3.05 + f * 2.95, 0, .05, STONE); W.quad(u - .4, 1.6 + f * 2.95, u + .4, 2.95 + f * 2.95, Mat(WHITE, WINDOW, W.rnd(u, f), 1, 1), .06)
        W.box(11.3, 0, 11.45, 9.6, 0, .12, IRON); W.box(0, 0, W.w, .7, 0, .04, STONE)


def townhouse(tag, seed, bay, roofkind):
    b = B(f'town_{tag}', seed); w, d, h = 7.0, 12.0, 9.8
    F, R, K, L = walls(b, w, d)
    for i, W in ((1, R), (2, K), (3, L)): W.quad(0, 0, W.w, h, WBR)
    for f in range(3): win(K, 2, 1.4 + f * 3.1); win(K, 5, 1.4 + f * 3.1)
    sides(R, L, tag)
    F.quad(0, 0, w, 1.2, W2); F.quad(0, 1.2, w, h, WBR)
    # stoop
    for i in range(6): F.box(.7, 0, 2.5, 1.2 - i * .2, i * .3, (i + 1) * .3, CONC, skip='kb')
    F.box(.7, 1.0, 2.5, 1.2, 0, .1, CONC)
    for u in (.62, 2.58):
        b.beam(F.p(u, 2.1, .1), F.p(u, 1.0, 1.8), .06, .06, IRON); [F.box(u - .02, 1.2 - i * .2, u + .02, 2.1 - i * .2, i * .3 + .1, i * .3 + .14, IRON) for i in range(6)]
    door(F, 1.6, 1.1, 2.4, ACC, 1.2); F.box(.75, 3.75, 2.45, 4.05, 0, .5, STONE); F.box(.85, 3.3, 1.0, 3.75, 0, .3, STONE); F.box(2.2, 3.3, 2.35, 3.75, 0, .3, STONE)
    F.box(2.7, 2.6, 2.86, 2.95, .02, .2, LAMPM)
    if bay:
        # projecting bay over three floors
        c0, c1, o = 3.2, 6.5, .95
        p = [(c0, 0), (c0 + .7, o), (c1 - .7, o), (c1, 0)]
        for (u0, d0), (u1, d1) in zip(p, p[1:]):
            A, Bq = F.p(u0, 0, d0), F.p(u1, 0, d1); S = Wall(b, A, Bq - A, (Bq - A).length)
            S.quad(0, 0, S.w, h - .6, WBR if S.w > 1.5 else W2)
            for f in range(3): win(S, S.w / 2, 1.75 + f * 2.95, S.w * .62, 1.75, pat=1, sill=False)
            for v in (1.2, 4.3, 7.2): S.box(-.04, v, S.w + .04, v + .16, 0, .1, STONE)
        for q in ([F.p(u, h - .6, dd) for u, dd in p],): b.poly(q, STONE)
        for f in (1, 2): win(F, 1.6, 1.75 + f * 2.95, 1.15, 1.75, pat=1)
    else:
        for f in range(3):
            for u in ((3.7, 5.6) if f == 0 else (1.6, 3.7, 5.6)): win(F, u, 1.75 + f * 2.95, 1.15, 1.75, pat=1, shutter=ACC if f else None, box='#d8446a' if f == 1 else None)
        for v in (4.35, 7.3): F.box(0, v, w, v + .14, 0, .08, STONE)
    if roofkind == 'mansard':
        b.box(-w / 2 - .02, h, -d / 2 - .25, w / 2 + .02, h + .3, d / 2 + .35, STONE)
        o = .9; y = h + .3
        for s in (1, -1):
            q = [(-w / 2, y, s * d / 2), (w / 2, y, s * d / 2), (w / 2, y + 2.5, s * (d / 2 - o)), (-w / 2, y + 2.5, s * (d / 2 - o))]; b.poly(q if s > 0 else q[::-1], SLATE)
        for s in (1, -1): q = [(s * w / 2, y, d / 2), (s * w / 2, y, -d / 2), (s * w / 2, y + 2.5, -d / 2 + o), (s * w / 2, y + 2.5, d / 2 - o)]; b.poly(q if s > 0 else q[::-1], WBR)
        b.quad((-w / 2, y + 2.5, d / 2 - o), (w / 2, y + 2.5, d / 2 - o), (w / 2, y + 2.5, -d / 2 + o), (-w / 2, y + 2.5, -d / 2 + o), '#6d6a68')
        for x in (-1.9, 1.6):
            b.box(x - .75, y + .2, d / 2 - 1.2, x + .75, y + 2.0, d / 2 + .05, WHITE, skip='k'); W = Wall(b, (x - .75, y + .2, d / 2 + .05), (1, 0, 0), 1.5); W.quad(.2, .2, 1.3, 1.6, Mat(WHITE, WINDOW, W.rnd(0), 1, 1), .02)
            gable(b, x - .75, x + .75, d / 2 - 1.4, d / 2 + .05, y + 2.0, .55, .14, SLATE, WHITE, .06, 'z')
        chimney(b, w / 2 - .9, -2, y + 1.5, y + 3.8)
    else:
        for o, y, hh in ((.15, h, .25), (.4, h + .25, .2), (.6, h + .45, .22)): b.box(-w / 2, y, -d / 2, w / 2, y + hh, d / 2 + o, STONE if o < .5 else W2)
        for i in range(8): F.box(.3 + i * .85, h - .25, .55 + i * .85, h + .3, 0, .38, STONE)
        for x0, z0, x1, z1 in ((-w / 2, d / 2 - .3, w / 2, d / 2 + .1), (-w / 2, -d / 2, w / 2, -d / 2 + .3), (-w / 2, -d / 2 + .3, -w / 2 + .3, d / 2 - .3), (w / 2 - .3, -d / 2 + .3, w / 2, d / 2 - .3)): b.box(x0, h + .67, z0, x1, h + 1.35, z1, W2)
        chimney(b, -w / 2 + .8, -3, h + .6, h + 2.8)
    b.box(3.3 - w / 2, 0, d / 2 + .15, 6.6 - w / 2, .5, d / 2 + (1.7 if bay else 1.0), CONC, top='#4b3a2c')
    for i in range(5): bush(b, 3.6 - w / 2 + i * .65, .75, d / 2 + (1.4 if bay else .6), .42, '#4f8a3f' if i % 2 else '#6aa044', i)
    done(b, 800, w=w, d=d, h=h)


townhouse('a', 1, True, 'flat'); townhouse('b', 2, False, 'mansard'); townhouse('c', 3, True, 'mansard'); townhouse('d', 4, False, 'flat')


# ---- suburban houses, garden included (16 x 16 plot, street at +z) -----------------------------------------------------------------
def fence(b, x0, z0, x1, z1, h=.95, m=WHITE, gap=.42):
    a, c = V3((x0, 0, z0)), V3((x1, 0, z1)); L = (c - a).length; n = max(1, round(L / gap)); d = (c - a) / L
    for v in (.3, .72): b.beam(a + V3((0, v, 0)), c + V3((0, v, 0)), .05, .09, m)
    for i in range(n + 1):
        p = a + d * L * i / n; s = V3((-d.z, 0, d.x)) * .035; w = d * .075
        for sd in (1, -1):
            q = [p + s * sd - w * sd * -1 * -1, p + s * sd + w * sd, p + s * sd + w * sd + V3((0, h, 0)), p + s * sd - w * sd + V3((0, h, 0))]
            q[0] = p + s * sd - w * sd; b.poly(q if sd < 0 else q, m)
            b.poly(q[::-1], m)


def path(b, x0, x1, z0, z1, m='#c9c0b0'): b.box(x0, 0, z0, x1, .06, z1, m, skip='b')


b = B('house_a', 11)   # gabled two-storey with porch and garage
F, R, K, L = block(b, -5.5, 2.5, -5, 3, 0, 5.6, WSD)
gable(b, -5.5, 2.5, -5, 3, 5.6, 2.6, .55, SLATE, WSD)
block(b, 2.5, 7, -4, 2, 0, 2.9, WSD); gable(b, 2.5, 7, -4, 2, 2.9, 1.9, .4, SLATE, WSD)
G = Wall(b, (2.5, 0, 2), (1, 0, 0), 4.5); G.box(.6, 0, 3.9, 2.3, 0, .06, WHITE)
for i in range(4): G.box(.7, .1 + i * .54, 3.8, .58 + i * .54, .06, .1, '#e2ddd0')
gable(b, -1.2, 2.0, 0, 3.9, 4.6, 1.3, .3, SLATE, WHITE, .12, 'z')
for u, v in ((1.6, 3.5), (3.6, 3.5), (6.6, 3.5)): win(F, u, v, 1.3, 1.4, pat=2, shutter=ACC)
win(F, 1.9, .9, 2.0, 1.5, pat=2, q=2, shutter=ACC); door(F, 5.2, 1.0, 2.15)
b.box(-1.8, 0, 3, 2.4, .35, 5, '#b9a58a'); b.box(-2.0, 2.75, 3, 2.6, 2.95, 5.2, WHITE); gable(b, -2.0, 2.6, 3, 7.0, 2.95, .02, 0, SLATE) if 0 else b.quad((-2.1, 2.96, 5.3), (2.7, 2.96, 5.3), (2.7, 3.7, 3), (-2.1, 3.7, 3), SLATE)
for x in (-1.7, .3, 2.3): b.box(x - .09, .35, 4.75, x + .09, 2.75, 4.93, WHITE)
b.box(-.2, 0, 5, .9, .18, 5.4, '#b9a58a'); b.box(1.2, 2.2, 3.1, 1.35, 2.5, 3.25, LAMPM)
for u in (2, 6): win(L, u, 3.5); win(R, u, 3.5) if u > 4 else None; win(L, u, .9)
win(K, 2, .9); win(K, 5.5, .9); win(K, 2, 3.5); win(K, 5.5, 3.5)
chimney(b, -4.4, -2.5, 6.4, 9.2)
path(b, -.2, .9, 5.4, 9); path(b, 3, 6.6, 2.1, 9, '#b5afa6')
for i, (x, z) in enumerate(((-4.8, 3.8), (-3.6, 3.9), (-2.5, 3.8), (-6.2, 1))): bush(b, x, .45, z, .6, ['#4f8a3f', '#6aa044', '#c9517a'][i % 3], i)
for x0, x1 in ((-7.6, -.4), (1.1, 2.8)): fence(b, x0, 8.6, x1, 8.6)
fence(b, -7.6, 8.6, -7.6, -6.5)
done(b, w=15.4, d=16, h=8.4)

b = B('house_b', 12)   # low ranch house, hip roof, carport
F, R, K, L = block(b, -7, 4, -4.5, 2.5, 0, 3.0, W1); block(b, -7, -2.6, 2.5, 4.6, 0, 3.0, W1)
hip(b, -7, 4, -4.5, 2.5, 3.0, 2.1, .7, TILE); gable(b, -7, -2.6, -1, 4.6, 3.0, 1.55, .6, TILE, W1, .14, 'z')
Q = Wall(b, (-7, 0, 4.6), (1, 0, 0), 4.4); win(Q, 2.2, .8, 2.6, 1.5, pat=0, q=3, shutter=ACC)
win(F, 6.2, .8, 1.5, 1.4, pat=0, q=2); door(F, 8.2, 1.0, 2.15); win(F, 10, .5, 1.3, 1.9, pat=0)
b.box(4, 2.75, -3.5, 8, 2.95, 3.2, WHITE, top='#c9c3b8')
for x, z in ((7.8, 3), (7.8, -3.3), (4.2, 3)): b.box(x - .1, 0, z - .1, x + .1, 2.75, z + .1, WHITE)
path(b, 4.2, 7.7, -3, 9, '#b5afa6'); path(b, .7, 1.8, 2.5, 9)
b.box(-6.4, 0, 5.4, -3, .45, 6.4, '#a85a42', top='#4b3a2c')
for i in range(4): bush(b, -6 + i * .9, .7, 5.9, .42, ['#c9517a', '#6aa044'][i % 2], i)
b.tube([(6.9, 0, 9.0), (6.9, 1.05, 9.0)], .05, IRON, 5); b.box(6.7, 1.0, 8.75, 7.1, 1.35, 9.25, ACC)
for u in (2, 5): win(L, u, .9); win(K, u + 1, .9); win(R, 5.5, .9) if u == 2 else None
chimney(b, 1.5, -2.6, 3.8, 6.2); bush(b, -7.8, .5, 2.6, .7, seed=3); bush(b, 3.2, .4, 3.2, .5, '#6aa044', 4)
done(b, w=16, d=14, h=5)

b = B('house_c', 13)   # Mediterranean villa with loggia
F, R, K, L = block(b, -5, 4, -4.5, 2.5, 0, 6.2, W1); hip(b, -5, 4, -4.5, 2.5, 6.2, 1.7, .6, TILE)
T = block(b, 4, 7.2, -3.5, 3.2, 0, 7.6, W1); hip(b, 4, 7.2, -3.5, 3.2, 7.6, 1.2, .45, TILE)
b.box(-5, 0, 2.5, 4, .3, 4.8, '#cdb693'); b.box(-5.2, 3.0, 2.5, 4, 3.3, 5.0, WHITE)
for i in range(4):
    x = -4.8 + i * 2.75; b.cyl(x, 4.7, .3, 2.7, .17, .14, 8, WHITE); b.box(x - .24, 2.7, 4.46, x + .24, 3.0, 4.94, WHITE); b.box(x - .22, .3, 4.48, x + .22, .5, 4.92, WHITE)
for i in range(30): b.box(-5.1 + i * .31, 3.3, 4.82, -5.02 + i * .31, 4.05, 4.9, WHITE, skip='bt')
b.box(-5.2, 4.05, 4.76, 4, 4.15, 4.96, WHITE)
for u in (1.6, 4.5, 7.4): win(F, u, 3.45, 1.2, 2.1, pat=5, sill=False, shutter=ACC); win(F, u, .5, 1.3, 2.0, pat=5, sill=False)
win(T[0], 1.6, 4.9, 1.1, 1.5, shutter=ACC); door(T[0], 1.6, 1.2, 2.4)
for u in (1.6, 5): win(L, u, 1); win(L, u, 4); win(T[1], u, 1); win(T[1], u, 5); win(K, u, 4); win(K, u + 1, 1)
for i, x in enumerate((-5.6, 7.7)): b.tube([(x, 0, 3.6), (x, .7, 3.6)], .12, DWOOD, 5); b.lathe([(.35, .7), (.5, 1.2), (.4, 2.6), (.02, 4.0)], 8, Mat('#3e7a45', LEAF, 0, 10, 1), x=x, z=3.6)
path(b, 5, 6.2, 3.2, 9, '#cdb693'); b.box(5.0, 2.7, 3.2, 6.2, 2.85, 4.1, TILE)
for i in range(3): bush(b, -4 + i * 1.5, .45, 5.8, .55, ['#e2518a', '#4f8a3f'][i % 2], i)
done(b, w=14, d=14, h=8.5)

b = B('house_d', 14)   # modern: two stacked boxes
F, R, K, L = block(b, -6, 5, -4, 3, 0, 3.1, '#e9e4d8'); F.quad(0, 0, 4.2, 3.1, WOOD, .02)
b.box(-6.3, 3.0, -4.3, 5.3, 3.25, 3.4, '#4a4d54', top='#c9c3b8')
U = block(b, -2.5, 6.8, -3.4, 4.2, 3.25, 6.4, W1); b.box(-2.7, 6.4, -3.6, 7.0, 6.65, 4.4, '#4a4d54', top='#8d8a86'); b.quad((-2.5, 3.25, -3.4), (6.8, 3.25, -3.4), (6.8, 3.25, 4.2), (-2.5, 3.25, 4.2), '#cfc8bb')
U[0].quad(.4, .4, 6.2, 2.75, Mat('#30353c', WINDOW, .3, 0, 4), .02); U[0].box(.2, .2, 6.4, .4, 0, .3, '#30353c'); U[0].box(.2, 2.75, 6.4, 2.95, 0, .5, '#30353c'); win(U[1], 3, .8, 2.8, 1.3, frame='#30353c', pat=0, q=2)
F.quad(4.6, .2, 9.2, 2.7, Mat('#30353c', WINDOW, .6, 0, 3), .02); door(F, 10.2, 1.1, 2.3, ACC, frame='#30353c', glass=False)
b.box(6.4, 0, 3.6, 6.7, 3.25, 3.9, '#4a4d54'); path(b, 3.6, 4.8, 3, 9); path(b, -5.8, -2, 3, 9, '#b5afa6')
b.box(-1.2, .0, 5.2, 3, .5, 8.0, '#d9d2c4', top='#4fb7cf')
for i in range(4): bush(b, -6.6, .5, -3 + i * 1.6, .55, '#4f8a3f', i)
win(L, 3, 1, 1.6, 1.2, frame='#30353c', pat=0); win(K, 4, 1, 2.4, 1.3, frame='#30353c', pat=0, q=2)
done(b, w=14.5, d=14, h=6.6)


# ---- shops and roadside ------------------------------------------------------------------------------------------------------------
import importlib.util
def awn(W, a0, a1, y, out, m=ACC, drop=.5):
    n = max(4, round((a1 - a0) / .45)); p = W.p; b = W.b
    for i in range(n):
        u0, u1 = a0 + (a1 - a0) * i / n, a0 + (a1 - a0) * (i + 1) / n; c = m if i % 2 else '#f6f1e6'; um = (u0 + u1) / 2
        b.quad(p(u0, y - drop, out), p(u1, y - drop, out), p(u1, y, .02), p(u0, y, .02), c); b.quad(p(u1, y - drop, out), p(u0, y - drop, out), p(u0, y - .03, .02), p(u1, y - .03, .02), '#cfc8bd')
        b.poly([p(u0, y - drop - .2, out), p(um, y - drop - .28, out), p(u1, y - drop - .2, out), p(u1, y - drop, out), p(u0, y - drop, out)], c)


def store(W, u0, u1, y1=2.9, frame='#2a3038', seed=.2, dr=None):
    W.box(u0, 0, u1, .45, 0, .12, frame); n = max(1, round((u1 - u0) / 1.8))
    W.quad(u0, .45, u1, y1, Mat(frame, SHOP, seed, 0, n), .06); W.box(u0 - .1, y1, u1 + .1, y1 + .14, 0, .16, frame)
    if dr is not None: W.box(dr, 0, dr + 1.2, y1, .06, .14, frame); W.quad(dr + .12, .2, dr + 1.08, y1 - .15, Mat(shade(frame, 1.1), SHOP, seed + .3, 4, 1), .15)


def signboard(W, u0, u1, v0, v1, m, d=.12, lit=1): W.box(u0 - .08, v0 - .08, u1 + .08, v1 + .08, 0, d, '#2a3038'); W.quad(u0, v0, u1, v1, Mat('#fff', SIGN, W.rnd(u0), m, lit), d + .01)


b = B('shop_corner', 21)   # corner store, chamfered entrance, flat roof
w, d, h = 14, 13, 4.6
pts = [(-w / 2, d / 2), (w / 2 - 2.4, d / 2), (w / 2, d / 2 - 2.4), (w / 2, -d / 2), (-w / 2, -d / 2)]
ws = []
for p, q in zip(pts, pts[1:] + pts[:1]):
    W = Wall(b, (p[0], 0, p[1]), (q[0] - p[0], 0, q[1] - p[1]), math.hypot(q[0] - p[0], q[1] - p[1])); W.quad(0, 0, W.w, h, WBR); W.box(-.05, h - .35, W.w + .05, h, 0, .3, STONE); W.box(0, h, W.w, h + .8, -.3, .05, W2, skip=''); W.box(-.03, h + .8, W.w + .03, h + .95, -.35, .15, STONE, skip=''); ws.append(W)
b.poly([(x, h + .05, z) for x, z in pts], '#6d6a68')
store(ws[0], .6, 5.4, dr=None, seed=.31); store(ws[0], 6.1, 11, seed=.31); store(ws[1], .5, ws[1].w - .5, 2.9, '#7d2a22', .31, dr=ws[1].w / 2 - .6); store(ws[2], .6, 6.4, seed=.31)
for W, a, c in ((ws[0], .5, 11.1), (ws[2], .5, 6.5)): awn(W, a, c, 3.35, 1.4); signboard(W, a + 1.5, a + 5.5 if W is ws[2] else a + 8, 3.55, 4.2, 0)
signboard(ws[1], .3, ws[1].w - .3, 3.35, 3.85, 0); awn(ws[1], .2, ws[1].w - .2, 3.2, 1.0)
win(ws[2], 9, 1.4, 1.4, 1.4); door(ws[4], 3, 1.1, 2.2); 
for i in range(3):   # produce crates outside
    x = -5.6 + i * 1.5; b.box(x, .0, d / 2 + .3, x + 1.2, .55, d / 2 + 1.1, WOOD); b.quad((x, .6, d / 2 + 1.1), (x + 1.2, .6, d / 2 + 1.1), (x + 1.2, .85, d / 2 + .3), (x, .85, d / 2 + .3), DWOOD)
    for k in range(8): b.blob(x + .2 + (k % 4) * .27, .72 + (k // 4) * .1, d / 2 + .9 - (k // 4) * .35, .13, .12, .13, ['#e2452f', '#f28a2e', '#7fae3c'][i], sub=0, amp=0)
done(b, w=w, d=d, h=h)

b = B('shop_row', 22)   # three small shops with different fronts
for i, (x, hh) in enumerate(((-6, 5.2), (0, 6.6), (6, 4.8))):
    F, R, K, L = block(b, x - 3, x + 3, -5, 5, 0, hh, [W1, WBR, W2][i]); b.quad((x - 3, hh - .5, 5), (x + 3, hh - .5, 5), (x + 3, hh - .5, -5), (x - 3, hh - .5, -5), '#6d6a68')
    store(F, .4, 5.6, 2.8, ['#23453c', '#2a3038', '#5a2f22'][i], .13 + i * .3, dr=[.5, 2.4, 4.2][i]); signboard(F, .5, 5.5, 3.15, 3.8, 0); awn(F, .3, 5.7, 3.05, 1.2) if i != 1 else F.box(.3, 3.0, 5.7, 3.12, 0, 1.0, IRON)
    F.box(-.02, hh - .3, 6.02, hh, 0, .35, STONE); b.box(x - 3, hh, 4.75, x + 3, hh + .5, 5.05, [W1, WBR, W2][i]) if i != 1 else b.extrude([(x - 2, hh), (x + 2, hh), (x + 1.2, hh + .9), (x - 1.2, hh + .9)], 4.7, 5.05, WBR)
    if i == 1: [win(F, u, 4.4, 1.0, 1.3, pat=1) for u in (1.2, 3, 4.8)]
    win(K, 3, 1.3)
done(b, w=18, d=10, h=6.6)

b = B('diner', 23)   # chrome diner with rounded ends
n = 8; w, r, h = 11, 3.2, 3.3
o = [(-w / 2 + math.cos(a) * r * -1, math.sin(a) * r) for a in ()]
pts = [(-w / 2, r), (w / 2, r)] + [(w / 2 + math.sin(math.pi * k / n) * r, math.cos(math.pi * k / n) * r) for k in range(1, n)] + [(w / 2, -r), (-w / 2, -r)] + [(-w / 2 - math.sin(math.pi * k / n) * r, -math.cos(math.pi * k / n) * r) for k in range(1, n)]
for p, q in zip(pts, pts[1:] + pts[:1]):
    W = Wall(b, (p[0], 0, p[1]), (q[0] - p[0], 0, q[1] - p[1]), math.hypot(q[0] - p[0], q[1] - p[1])); W.quad(0, 0, W.w, h, '#cfd6da')
    for v, c in ((.35, ACC), (.6, '#eef2f3'), (.8, ACC)): W.box(0, v, W.w, v + .13, 0, .05, c, skip='klr')
    W.quad(.06 if W.w < 2 else 0, 1.15, W.w - .06 if W.w < 2 else W.w, 2.55, Mat('#c4ccd0', SHOP, .4, 0, max(1, round(W.w / 1.4))), .03)
b.prism([(x * 1.06, z * 1.12) for x, z in pts], h - .35, h, ACC, '#e3e7e8', bot=True); b.prism([(x * .96, z * .9) for x, z in pts], h, h + .3, '#eef2f3', '#b9bfc3')
b.box(-1.2, 0, r, 1.2, 2.7, r + 1.4, '#cfd6da'); W = Wall(b, (-1.2, 0, r + 1.4), (1, 0, 0), 2.4); W.quad(.3, .1, 2.1, 2.4, Mat('#c4ccd0', SHOP, .5, 0, 2), .02); b.box(-1.5, 2.7, r - .2, 1.5, 2.95, r + 1.7, ACC); b.box(-1.5, 0, r + 1.4, 1.5, .15, r + 2.4, CONC)
b.box(-2.6, h + .3, .4, 2.6, h + 1.9, .65, '#2a3038'); W = Wall(b, (-2.4, h + .5, .66), (1, 0, 0), 4.8); W.quad(0, 0, 4.8, 1.2, Mat('#fff', SIGN, .5, 26, 2)); W2_ = Wall(b, (2.4, h + .5, .39), (-1, 0, 0), 4.8); W2_.quad(0, 0, 4.8, 1.2, Mat('#fff', SIGN, .5, 26, 2))
done(b, w=18, d=11, h=h)

b = B('gas_station', 24)
b.box(-9, 0, -2.5, 9, .12, 8.5, '#c4bfb5')
b.box(-7.5, 5.0, -1, 7.5, 5.9, 7, WHITE, ch=.12); b.box(-7.56, 5.2, -1.06, 7.56, 5.65, 7.06, ACC, skip='tb')
for x in (-4.5, 4.5):
    for z in (0, 6): b.box(x - .22, 0, z - .22, x + .22, 5.0, z + .22, WHITE)
    b.box(x - .9, .12, -.4, x + .9, .3, 6.4, CONC)
    for z in (1.6, 4.4):
        b.box(x - .42, .3, z - .3, x + .42, 1.9, z + .3, ACC, ch=.06); b.box(x - .43, 1.15, z - .22, x + .43, 1.7, z + .22, Mat('#dff1ea', LAMP)); b.box(x - .46, 1.9, z - .34, x + .46, 2.15, z + .34, WHITE); b.tube([(x + .45, 1.5, z), (x + .75, 1.0, z + .1), (x + .5, .6, z + .1)], .03, IRON, 4)
for x in (-5, -1.7, 1.7, 5):
    for z in (1, 5): b.quad((x - .8, 4.98, z - .5), (x + .8, 4.98, z - .5), (x + .8, 4.98, z + .5), (x - .8, 4.98, z + .5), Mat('#fff4dc', LAMP))
W = Wall(b, (-3, 5.12, 7.08), (1, 0, 0), 6); W.quad(0, 0, 3.2, .7, Mat('#fff', SIGN, .5, 25, 2))
F, R, K, L = block(b, -7, 7, -9, -3.5, 0, 3.8, W1); b.box(-7.3, 3.8, -9.3, 7.3, 4.2, -3.1, ACC, top='#8d8a86'); store(F, .5, 9, 2.7, '#e9e4d8', .77, dr=4.4); store(F, 9.6, 13.4, 2.7, '#e9e4d8', .41); signboard(F, 3, 7, 2.95, 3.6, 0)
b.box(9.6, 0, 8.6, 9.9, 7.2, 8.9, WHITE); b.box(11.2, 0, 8.6, 11.5, 7.2, 8.9, WHITE)
for s, z in ((1, 8.95), (-1, 8.55)): W = Wall(b, (9.4 if s > 0 else 11.7, 0, z), (s, 0, 0), 2.3); W.box(0, 4.6, 2.3, 7.4, -.1 if 0 else 0, .06, WHITE); W.quad(.1, 6.5, 2.2, 7.1, Mat('#fff', SIGN, .5, 25, 2), .07); W.quad(.1, 5.7, 2.2, 6.2, Mat('#fff', SIGN, .5, 24, 2), .07); W.quad(.1, 5.0, 2.2, 5.5, Mat('#fff', SIGN, .5, 24, 2), .07)
done(b, 900, 3, w=20, d=18, h=6)

b = B('motel', 25)
for f in range(2):
    y = f * 3.0; F, R, K, L = block(b, -13, 13, -4, 2, y, y + 3.0, W1)
    for i in range(6): u = 2.2 + i * 4.33; door(F, u - .9, .95, 2.05, ACC, v=.12); win(F, u + .75, .95, 1.5, 1.2, pat=0, sill=False); F.box(u - .1, 2.2, u + .05, 2.4, 0, .15, LAMPM)
    b.box(-13, y - (.0 if f == 0 else .18), 2, 13, y + .12, 4.2, CONC)
    for i in range(7): x = -12.9 + i * 4.3; b.box(x - .08, y + .12, 4.0, x + .08, y + 3, 4.16, WHITE)
for i in range(70): b.box(-12.9 + i * .37, 3.12, 4.06, -12.86 + i * .37, 4.05, 4.1, IRON, skip='bt')
b.box(-13, 4.05, 4.03, 13, 4.12, 4.13, IRON); b.box(-13.4, 6.0, -4.4, 13.4, 6.35, 4.6, WHITE, top='#8d8a86'); b.box(-13.45, 6.05, -4.45, 13.45, 6.2, 4.65, ACC, skip='tb')
for i in range(12): b.box(13.0 + (i * .22 if 0 else 0), i * .25, 3.6 - i * .4, 14.2, i * .25 + .12, 4.0 - i * .4, CONC)
b.box(-15.6, 0, 4, -15.2, 8.5, 4.4, '#2a3038'); b.box(-17.2, 0, 4, -16.8, 7.4, 4.4, '#2a3038')
for s, z in ((1, 4.5), (-1, 3.9)):
    W = Wall(b, (-18 if s > 0 else -14.4, 0, z), (s, 0, 0), 3.6); W.box(0, 5.6, 3.6, 7.0, -.0, .1, '#1c8a7c'); W.quad(.1, 5.7, 3.5, 6.9, Mat('#fff', SIGN, .5, 29, 2), .11); W.quad(.7, 4.7, 2.9, 5.3, Mat('#fff', SIGN, .5, 30, 2), .11); W.box(.7, 4.7, 2.9, 5.3, 0, .1, IRON)
done(b, 800, w=30, d=9, h=6.4)

b = B('cafe', 26)
F, R, K, L = block(b, -5, 5, -4, 2, 0, 4.0, W1); store(F, .5, 9.5, 2.9, '#23453c', .62, dr=4.4); awn(F, .3, 9.7, 3.3, 1.8, drop=.6); signboard(F, 2.8, 7.2, 3.4, 3.95, 0); b.box(-5.2, 4.0, -4.2, 5.2, 4.3, 2.3, STONE, top='#6d6a68')
store(R, .5, 5.5, 2.9, '#23453c', .62)
for i, (x, z) in enumerate(((-3.6, 4.6), (-.9, 5.2), (1.9, 4.7), (4.2, 5.3))):
    b.cyl(x, z, .72, .78, .42, .42, 12, WHITE); b.cyl(x, z, 0, .72, .04, .04, 6, IRON); b.cyl(x, z, 0, .04, .28, .28, 8, IRON)
    b.cyl(x, z, .78, 2.5, .03, .03, 5, WHITE); b.cyl(x, z, 2.15, 2.75, 1.35, .04, 8, ACC if i % 2 else '#f6f1e6', smooth=False, top=False); b.cyl(x, z, 2.13, 2.15, 1.35, 1.35, 8, '#cfc8bd', bot=True, top=False)
    for a in (0, 2.1, 4.2): px, pz = x + math.cos(a + i) * .8, z + math.sin(a + i) * .8; b.box(px - .2, .42, pz - .2, px + .2, .47, pz + .2, WOOD); b.box(px + math.cos(a + i) * .2 - .18, .47, pz + math.sin(a + i) * .2 - .04, px + math.cos(a + i) * .2 + .18, .95, pz + math.sin(a + i) * .2 + .04, WOOD); [b.box(px + q * .16 - .02, 0, pz + r * .16 - .02, px + q * .16 + .02, .42, pz + r * .16 + .02, IRON, skip='tb') for q in (-1, 1) for r in (-1, 1)]
for x in (-5.4, 5.4): b.box(x - .4, 0, 2.6, x + .4, .55, 6.4, DWOOD, top='#4b3a2c'); [bush(b, x, .8, 3 + i * .75, .42, ['#4f8a3f', '#6aa044'][i % 2], i) for i in range(5)]
done(b, 600, w=11, d=10, h=4.3)

b = B('cinema', 27)
F, R, K, L = block(b, -8, 8, -9, 5, 0, 10, W1); F.box(-.1, 9.6, 16.1, 10, 0, .4, STONE); b.quad((-8, 9.8, 5), (8, 9.8, 5), (8, 9.8, -9), (-8, 9.8, -9), '#6d6a68')
for i in range(7): F.box(1.2 + i * 2.1, 4.6, 1.75 + i * 2.1, 11.2 - abs(i - 3) * .55, 0, .4, W2)
F.quad(1.5, .2, 14.5, 3.3, Mat('#b99a63', SHOP, .9, 0, 6), .05); F.box(1.3, 3.3, 14.7, 3.5, 0, .3, '#7d2a22')
b.box(-6.6, 3.9, 5, 6.6, 5.2, 8.2, '#7d2a22'); b.box(-6.7, 3.75, 4.9, 6.7, 3.9, 8.3, LAMPM); b.box(-6.7, 5.2, 4.9, 6.7, 5.32, 8.3, '#d9b25a')
M_ = Wall(b, (-6.3, 4.0, 8.21), (1, 0, 0), 12.6); M_.quad(.3, .1, 12.3, 1.05, '#fff6df'); 
for i, t in enumerate(('THE LONG WAY DOWN', 'MIDNIGHT ON MILL STREET')): b.text(t, 0, 4.62 - i * .42, 8.2, .42, '#2a2226', .04, res=1)
b.box(-.7, 5.3, 5, .7, 14, 6.6, '#7d2a22', ch=.15); b.box(-.8, 5.4, 6.55, .8, 14.2, 6.75, '#d9b25a')
for i, c in enumerate('LUNA'):
    for s in (0, 180):
        with b.at(0, 12.2 - i * 1.75, 5.8, ry=90 + s): b.text(c, 0, 0, .72, 1.7, Mat('#ffe9c0', LAMP), .08, res=1)
done(b, 1200, 3, w=16, d=16, h=10)


# ---- coast ------------------------------------------------------------------------------------------------------------------------------
b = B('beach_house_a', 31)
for x in (-4.5, 0, 4.5):
    for z in (-3.5, 0, 5.2): b.cyl(x, z, -3, 1.6, .17, .15, 6, DWOOD)
b.box(-5.2, 1.5, -4.2, 5.2, 1.7, 5.8, '#b9966c'); F, R, K, L = block(b, -4.8, 4.8, -4, 2.6, 1.7, 5.0, WSD); gable(b, -4.8, 4.8, -4, 2.6, 5.0, 2.3, .7, '#8fa3ad', WSD, axis='z')
g = Wall(b, (-4.8, 5.0, 2.6), (1, 0, 0), 9.6); b.poly([g.p(0, 0), g.p(9.6, 0), g.p(4.8, 2.3)], WSD) if 0 else None
F.quad(2.2, .1, 7.4, 2.7, Mat(WHITE, WINDOW, .2, 0, 4), .04); F.box(2.0, 0, 2.2, 2.9, 0, .1, WHITE); F.box(7.4, 0, 7.6, 2.9, 0, .1, WHITE); F.box(2.0, 2.7, 7.6, 2.9, 0, .1, WHITE)
win(F, 1.1, .8, 1.0, 1.4, shutter=ACC); win(F, 8.5, .8, 1.0, 1.4, shutter=ACC); win(R, 2, .8); win(R, 5, .8); win(L, 2, .8); win(L, 5, .8); win(K, 3, .8); win(K, 6.5, .8)
for (x0, z0, x1, z1) in ((-5.1, 5.7, -1.2, 5.7), (1.2, 5.7, 5.1, 5.7), (-5.1, 2.7, -5.1, 5.7), (5.1, 5.7, 5.1, 2.7)):
    b.beam((x0, 2.65, z0), (x1, 2.65, z1), .1, .08, WHITE); n = 8
    for i in range(n + 1): x, z = x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n; b.box(x - .03, 1.7, z - .03, x + .03, 2.65, z + .03, WHITE, skip='tb')
for i in range(6): b.box(-1.1, 1.45 - i * .28, 5.8 + i * .32, 1.1, 1.55 - i * .28, 6.15 + i * .32, '#b9966c')
b.box(3.2, 1.7, 4.2, 4.2, 2.1, 5.2, ACC); done(b, w=11, d=11, h=7)

b = B('beach_huts', 32)
for i, c in enumerate(('#e2574c', '#f3c548', '#3c8fb0', '#f6f1e6', '#4f9d7a')):
    x = -5.6 + i * 2.8; F, R, K, L = block(b, x - 1.1, x + 1.1, -1.3, 1.1, .35, 2.5, c); b.box(x - 1.25, .15, -1.4, x + 1.25, .35, 2.0, '#b9966c'); gable(b, x - 1.1, x + 1.1, -1.3, 1.1, 2.5, .9, .3, WHITE if i % 2 else '#8fa3ad', c, .08, 'z')
    for k in range(3): F.box(.15 + k * .74, 0, .45 + k * .74, 2.1, 0, .02, '#f6f1e6' if c != '#f6f1e6' else '#3c8fb0')
    F.box(.6, .02, 1.6, 1.9, .02, .06, shade(c, .8))
done(b, 500, 1.2, w=14, d=4, h=3.4)

b = B('lifeguard', 33)
for x in (-1.2, 1.2):
    for z in (-1.2, 1.2): b.beam((x * 1.3, -.5, z * 1.3), (x, 2.2, z), .16, .16, WHITE)
b.box(-1.9, 2.2, -1.6, 1.9, 2.35, 2.2, '#b9966c'); F, R, K, L = block(b, -1.3, 1.3, -1.3, 1.1, 2.35, 4.4, ACC); gable(b, -1.3, 1.3, -1.3, 1.1, 4.4, .7, .5, WHITE, ACC, .08)
for W in (F, R, L): W.quad(.3, .75, W.w - .3, 1.75, Mat(WHITE, WINDOW, W.rnd(0), 0, 2), .03); W.box(.2, .65, W.w - .2, .75, 0, .1, WHITE)
b.beam((-1.0, 2.3, 2.2), (-1.0, -.3, 4.6), .1, .16, WHITE); b.beam((.0, 2.3, 2.2), (.0, -.3, 4.6), .1, .16, WHITE); [b.box(-1.0, 2.0 - i * .4, 2.45 + i * .37, 0, 2.06 - i * .4, 2.65 + i * .37, WHITE) for i in range(6)]
b.cyl(1.6, -1.4, 2.3, 6.4, .05, .04, 5, WHITE)
for s in (1, -1): q = [(1.6, 5.5, -1.4), (3.0, 5.5, -1.4), (3.0, 6.3, -1.4), (1.6, 6.3, -1.4)]; b.poly(q if s > 0 else q[::-1], Mat('#e5352b', FLAG, 0, 6), ((0, 0), (1, 0), (1, 1), (0, 1)) if s > 0 else ((0, 1), (1, 1), (1, 0), (0, 0)))
done(b, 500, 1.2, w=4, d=5, h=5)

b = B('sunshade', 34)
b.cyl(0, 0, 0, 2.3, .04, .03, 6, WHITE)
for i in range(8):
    a, c = 2 * math.pi * i / 8, 2 * math.pi * (i + 1) / 8; m = ACC if i % 2 else '#f6f1e6'
    p = [(math.sin(a) * 1.5, 1.85, math.cos(a) * 1.5), (math.sin(c) * 1.5, 1.85, math.cos(c) * 1.5), (0, 2.45, 0)]; b.poly(p, m); b.poly(p[::-1], '#cfc8bd'); q = [(p[0][0], 1.7, p[0][2]), (p[1][0], 1.7, p[1][2]), p[1], p[0]]; b.poly(q, m); b.poly(q[::-1], m)
b.box(.5, .2, -.9, 1.1, .3, .7, '#f6f1e6'); b.poly([(.5, .3, -.5), (1.1, .3, -.5), (1.1, .85, -1.1), (.5, .85, -1.1)], ACC); b.poly([(.5, .3, -.5), (1.1, .3, -.5), (1.1, .85, -1.1), (.5, .85, -1.1)][::-1], ACC)
b.quad((-1.4, .03, .9), (-.6, .03, .9), (-.6, .03, -.8), (-1.4, .03, -.8), ACC)
done(b, 260, 1)


# ---- mountains ------------------------------------------------------------------------------------------------------------------------------
def chalet(tag, seed, w, d, fl):
    b = B(f'chalet_{tag}', seed)
    b.box(-w / 2, -2, -d / 2, w / 2, 1.6, d / 2, '#a9a199', skip='b'); y = 1.6; H = 2.8 * fl
    F, R, K, L = block(b, -w / 2, w / 2, -d / 2, d / 2, y, y + H, Mat('#a5683d', PAINT, 0, 2)); rise = w * .29
    gable(b, -w / 2, w / 2, -d / 2, d / 2, y + H, rise, 1.3, '#6b4a3a', '#a5683d', .3, 'z', DWOOD)
    b.poly([(-w / 2, y + H, d / 2), (w / 2, y + H, d / 2), (0, y + H + rise, d / 2)], '#a5683d') if 0 else None
    for f in range(fl):
        v = .7 + f * 2.8; n = 3 if w > 9 else 2
        for i in range(n):
            u = w * (i + .5) / n; win(F, u, v, 1.3, 1.35, pat=2, shutter=ACC, box='#e2452f' if f else None)
        for W in (R, L): win(W, d * .3, v, 1.1, 1.3, shutter=ACC); win(W, d * .7, v, 1.1, 1.3, shutter=ACC)
        if f:
            o = 1.3; b.box(-w / 2 - .2, y + f * 2.8 - .1, d / 2, w / 2 + .2, y + f * 2.8 + .05, d / 2 + o, DWOOD); b.box(-w / 2 - .2, y + f * 2.8 + .95, d / 2 + o - .1, w / 2 + .2, y + f * 2.8 + 1.07, d / 2 + o + .02, DWOOD)
            for i in range(int(w / .28)): x = -w / 2 + i * .29; b.box(x, y + f * 2.8 + .05, d / 2 + o - .06, x + .2, y + f * 2.8 + .95, d / 2 + o - .02, '#8a5836', skip='tb')
    win(F, w / 2, H + .4, 1.1, 1.2, pat=2); door(F, w * .82, 1.1, 2.1, DWOOD, v=.05) if fl > 1 else None
    b.box(w * .32 - .7, 0, d / 2, w * .32 + .7, 1.6, d / 2 + .9, '#a9a199'); [b.box(w * .32 - .7, 0, d / 2 + .9 + i * .3, w * .32 + .7, 1.35 - i * .27, d / 2 + 1.2 + i * .3, '#a9a199') for i in range(5)]
    b.box(-w * .28, y + H + rise * .2, -d * .25, -w * .28 + 1, y + H + rise + 1.4, -d * .25 + 1, '#a9a199'); b.box(-w * .28 - .12, y + H + rise + 1.4, -d * .25 - .12, -w * .28 + 1.12, y + H + rise + 1.6, -d * .25 + 1.12, SLATE)
    for i in range(3):   # log pile
        for k in range(6 - i): b.cyl(0, 0, 0, 0.01, .01, .01, 3, DWOOD) if 0 else b.tube([(-w / 2 - .9, .15 + i * .26, -1.4 + k * .3 + i * .15), (-w / 2 - .1, .15 + i * .26, -1.4 + k * .3 + i * .15)], .14, ['#a87449', '#94623f'][k % 2], 6, caps=True)
    done(b, 900, w=w, d=d, h=y + H)


chalet('a', 41, 9, 9, 2); chalet('b', 42, 12, 11, 2); chalet('c', 43, 7, 7.5, 1)


# ---- civic landmarks -----------------------------------------------------------------------------------------------------------------------------
b = B('clock_tower', 51)   # station with a clock tower
F, R, K, L = block(b, -19, 19, -8, 8, 0, 11, WBR)
b.box(-19.3, 0, -8.3, 19.3, 1.2, 8.3, STONE); b.box(-19.5, 10.6, -8.5, 19.5, 11.3, 8.5, STONE); hip(b, -19, 19, -8, 8, 11.3, 4.2, .9, '#5f7f76')
def arch(W, u, v, w, h, kind=WINDOW, pat=2, fr=STONE, q=2, lit=0):
    n = 8; r = w / 2; o = [(u - r, v), (u + r, v)] + [(u + math.cos(math.pi * k / n) * r, v + h - r + math.sin(math.pi * k / n) * r) for k in range(n + 1)]
    W.b.poly([W.p(x, y, .07) for x, y in o], Mat('#3a4248', kind, W.rnd(u), pat, q), [((x - u + r) / w, (y - v) / h) for x, y in o])
    for (x0, y0), (x1, y1) in zip(o[1:], o[2:] + o[:1]):
        if y0 == v and y1 == v: continue
        a, c = (x0 - u, y0 - v - h + r), (x1 - u, y1 - v - h + r)
        def ext(x, y): 
            dx, dy = x - u, max(0, y - (v + h - r)); l = math.hypot(dx, dy) or 1; return x + dx / l * .35, y + dy / l * .35
        e0, e1 = ext(x0, y0), ext(x1, y1); W.b.quad(W.p(x1, y1, .22), W.p(x0, y0, .22), W.p(*e0, .22), W.p(*e1, .22), fr); W.b.quad(W.p(x0, y0, .22), W.p(x1, y1, .22), W.p(x1, y1, .0), W.p(x0, y0, .0), fr); W.b.quad(W.p(*e1, .22), W.p(*e0, .22), W.p(*e0, 0), W.p(*e1, 0), fr)
for i in range(9):
    u = 2.6 + i * 4.1
    if i == 4: continue
    arch(F, u, 1.6, 2.6, 6.2, SHOP if i in (3, 5) else WINDOW); arch(K, u, 1.6, 2.6, 6.2); F.box(u - .9, 8.6, u + .9, 9.8, 0, .1, STONE); F.quad(u - .7, 8.75, u + .7, 9.65, Mat('#3a4248', WINDOW, F.rnd(u), 2, 2), .11)
for W in (R, L): [arch(W, u, 1.6, 2.6, 6.2) for u in (3.5, 8, 12.5)]
T = block(b, -4, 4, 1, 9, 0, 27, WBR); arch(T[0], 4, 0.1, 3.6, 7, SHOP, 2, STONE, 3)
for W in T:
    for u in (0, 7.2): W.box(u, 0, u + .8, 27, 0, .25, STONE)
    W.box(-.3, 26, 8.3, 27, 0, .5, STONE); [arch(W, u, 20.4, 1.5, 4.6) for u in (2.2, 4, 5.8)] if 0 else [arch(W, 4, v, 1.6, 3.2) for v in (12.5,)]
    c = W.p(4, 21.2, .1); n = 20
    ring = lambda r, d: [W.p(4 + math.cos(2 * math.pi * k / n) * r, 21.2 + math.sin(2 * math.pi * k / n) * r, d) for k in range(n)]
    A, Bq, C = ring(2.9, .1), ring(2.9, .5), ring(2.45, .5)
    for k in range(n): j = (k + 1) % n; b.quad(A[k], A[j], Bq[j], Bq[k], STONE); b.quad(Bq[k], Bq[j], C[j], C[k], STONE)
    b.poly(ring(2.46, .3), Mat('#fff3d2', LAMP, 0, 1))
    for k in range(12): a = math.pi * k / 6; x, y = math.cos(a) * 2.05, math.sin(a) * 2.05; W.box(4 + x - .09, 21.2 + y - .16, 4 + x + .09, 21.2 + y + .16, .3, .36, IRON)
    for a, l, wd in ((1.95, 1.35, .2), (.6, 1.9, .14)):
        d = (math.cos(a), math.sin(a)); s = (-d[1] * wd / 2, d[0] * wd / 2); b.quad(*[W.p(4 + x, 21.2 + y, .4) for x, y in ((-s[0], -s[1]), (-s[0] + d[0] * l, -s[1] + d[1] * l), (s[0] + d[0] * l, s[1] + d[1] * l), (s[0], s[1]))][::1], IRON)
b.box(-4.4, 27, .6, 4.4, 28, 9.4, STONE)
Bf = block(b, -3.2, 3.2, 1.8, 8.2, 28, 33, STONE)
for W in Bf: arch(W, 3.2, .5, 2.6, 4, WINDOW, 4, WHITE, 1)
b.box(-3.6, 33, 1.4, 3.6, 33.5, 8.6, STONE)
P = [(-3.6, 8.6), (3.6, 8.6), (3.6, 1.4), (-3.6, 1.4)]
for p, q in zip(P, P[1:] + P[:1]): b.poly([(p[0], 33.5, p[1]), (q[0], 33.5, q[1]), (0, 42, 5)], '#5f7f76')
b.cyl(0, 5, 41.6, 45, .12, .03, 6, '#d9b25a'); b.blob(0, 42.3, 5, .4, .4, .4, '#d9b25a', sub=1, amp=0)
b.box(-6, 0, 8, 6, .5, 12, CONC); b.box(-5.5, .5, 8, 5.5, .8, 11.4, CONC)
done(b, 3000, 4, .6, w=39, d=19, h=45)

b = B('city_hall', 52)   # colonnade and dome
F, R, K, L = block(b, -21, 21, -9, 6, 0, 12, W1); b.box(-21.3, 0, -9.3, 21.3, 2, 6.3, STONE); b.box(-21.6, 11.4, -9.6, 21.6, 12.6, 6.6, STONE, top='#8d8a86')
for i in range(12):
    u = 2 + i * 3.45
    if 4 <= i <= 7: continue
    win(F, u, 3, 1.5, 3, pat=2, frame=STONE); win(F, u, 7.6, 1.5, 2.2, pat=2, frame=STONE)
for i in range(12): win(K, 2 + i * 3.45, 3, 1.5, 3, frame=STONE); win(K, 2 + i * 3.45, 7.6, 1.5, 2.2, frame=STONE)
for W in (R, L): [win(W, u, v, 1.5, hh, frame=STONE) for u in (2.5, 6, 9.5, 13) for v, hh in ((3, 3), (7.6, 2.2))]
F.quad(14.5, 2, 27.5, 9.5, Mat('#8f7a4e', SHOP, .3, 2, 5), .03)
for i in range(9): b.box(-9 - i * .0, 0, 6 + i * .45, 9, 2 - i * .22, 10.8 - (8 - i) * .45 + .45, STONE, skip='bk')
b.box(-9, 1.7, 6, 9, 2, 10.4, STONE)
for i in range(6): x = -7.5 + i * 3; b.cyl(x, 9.4, 2.4, 10.4, .55, .45, 12, WHITE); b.box(x - .7, 2, 8.7, x + .7, 2.4, 10.1, WHITE); b.box(x - .7, 10.4, 8.7, x + .7, 10.9, 10.1, WHITE)
b.box(-9, 10.9, 6, 9, 12.3, 10.4, STONE); gable(b, -9, 9, 2, 10.4, 12.3, 3.2, .5, '#8d8a86', STONE, .3, 'z')
b.box(-6, 12.6, -7, 6, 15, 4, W1)
b.lathe([(5.4, 15), (5.4, 15.6), (4.9, 15.6), (4.9, 21), (5.6, 21), (5.6, 21.6), (5.0, 21.7)], 20, STONE, z=-1.5)
for i in range(12): a = 2 * math.pi * i / 12; b.cyl(math.sin(a) * 5.25, -1.5 + math.cos(a) * 5.25, 15.6, 21, .28, .26, 8, WHITE); q = 2 * math.pi * (i + .5) / 12; W = Wall(b, (math.sin(q) * 4.95 - math.cos(q) * .8, 16.2, -1.5 + math.cos(q) * 4.95 + math.sin(q) * .8), (math.cos(q), 0, -math.sin(q)), 1.6); W.quad(0, 0, 1.6, 4, Mat(STONE, WINDOW, W.rnd(0), 1, 1), .02)
b.lathe([(5.0, 21.7), (4.8, 23.6), (4.2, 25.4), (3.2, 27), (1.9, 28.1), (1.1, 28.5), (1.1, 30.6, WHITE), (1.4, 30.7, WHITE), (.9, 31.6), (.1, 32.6), (.05, 35)], 20, '#5f9384', z=-1.5)
for x in (-14, 14):
    b.cyl(x, 9, 0, 13, .12, .07, 8, WHITE)
    for s in (1, -1): q = [(x, 10.8, 9), (x + 3.2, 10.8, 9), (x + 3.2, 12.7, 9), (x, 12.7, 9)]; b.poly(q if s > 0 else q[::-1], Mat('#fff', FLAG, 0, 12), ((0, 0), (1, 0), (1, 1), (0, 1)) if s > 0 else ((0, 1), (1, 1), (1, 0), (0, 0)))
done(b, 3000, 4, .6, w=43, d=21, h=35)

b = B('pond', 54); n = 18; O = [(math.cos(2 * math.pi * k / n) * 9 * (1 + .12 * math.sin(3 * 2 * math.pi * k / n)), math.sin(2 * math.pi * k / n) * 6 * (1 + .1 * math.cos(2 * 2 * math.pi * k / n))) for k in range(n)]
b.prism([(x * 1.09, z * 1.12) for x, z in O], -.6, .22, STONE); b.poly([(x, .26, z) for x, z in reversed(O)], '#58b4c9'); b.poly([(x * .7 + .6, .27, z * .7) for x, z in reversed(O)], '#78cbd8')
for i in range(7): a = i * 1.1; b.cyl(math.cos(a) * 6, math.sin(a) * 3.8, .27, .3, .5, .5, 7, '#5f9a4a')
done(b, 500, 1, w=20, d=14)
b = B('bandstand', 55); n = 8; b.cyl(0, 0, 0, .8, 4, 4, 8, STONE, smooth=False)
for i in range(8): a = 2 * math.pi * i / 8; x, z = math.sin(a) * 3.6, math.cos(a) * 3.6; b.cyl(x, z, .8, 4, .1, .09, 7, WHITE); a2 = a + math.pi / 4; (b.beam((x, 1.7, z), (math.sin(a2) * 3.6, 1.7, math.cos(a2) * 3.6), .1, .1, WHITE), b.beam((x, 1.2, z), (math.sin(a2) * 3.6, 1.2, math.cos(a2) * 3.6), .06, .06, WHITE)) if i != 0 else None; b.beam((x, 3.9, z), (math.sin(a2) * 3.6, 3.9, math.cos(a2) * 3.6), .16, .24, WHITE)
b.cyl(0, 0, 4.0, 6.2, 4.5, .5, 8, ACC, smooth=False); b.cyl(0, 0, 3.95, 4.0, 4.5, 4.5, 8, WHITE, bot=True); b.cyl(0, 0, 6.2, 7.0, .5, .5, 8, WHITE); b.cyl(0, 0, 7.0, 7.9, .75, .02, 8, ACC, smooth=False); b.box(-1, 0, 3.6, 1, .4, 4.9, STONE); done(b, 600, 1.5, w=9, d=9)
b = B('church', 53)
F, R, K, L = block(b, -5, 5, -16, 4, 0, 8, W1); gable(b, -5, 5, -16, 4, 8, 5.5, .6, TILE, W1, .25, 'z')
for W in (R, L): [arch(W, u, 2, 1.6, 4.8) for u in (3, 7.5, 12, 16.5)]; [W.box(u - .4, 0, u + .4, 6.5, 0, .9, W1) for u in (.4, 5.2, 9.8, 14.3, 19.6)]
T = block(b, -3, 3, 2, 8, 0, 17, W1); arch(T[0], 3, .1, 2.4, 4.2, SHOP, 5, STONE, 1)
for W in T: arch(W, 3, 11.5, 1.8, 3.8, WINDOW, 4); W.box(-.2, 16.4, 6.2, 17, 0, .4, STONE); W.box(-.1, 9.4, 6.1, 9.8, 0, .2, STONE)
P = [(-3.3, 8.3), (3.3, 8.3), (3.3, 1.7), (-3.3, 1.7)]
for p, q in zip(P, P[1:] + P[:1]): b.poly([(p[0], 17, p[1]), (q[0], 17, q[1]), (0, 27, 5)], TILE)
b.box(-.08, 26.7, 4.92, .08, 29, 5.08, '#d9b25a'); b.box(-.6, 28, 4.92, .6, 28.16, 5.08, '#d9b25a')
done(b, 1500, 3, w=11, d=25, h=17)
kit.write()
