"""Landmarks and things that move: lighthouse, pier, wheel, observatory, tunnels, trains, boats, balloons, helicopter."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../web/src/assets/models/scenery')
kit = Kit(os.path.join(OUT, 'special.glb'))
WHITE, STONE, CONC, IRON, STEEL, WOOD, DWOOD, TILE = '#f3eee3', '#d9cfbb', '#b9b4aa', '#2f343d', '#8f9aa4', '#a87449', '#6d4a35', '#c0603f'
W1, W2, ACC = Mat('#ffffff', TINT), Mat('#ffffff', TINT2), Mat('#ffffff', ACCENT)
LAMPM = Mat('#ffe2a8', LAMP)
V3 = Vector
def done(b, view=3000, dist=3, strength=.55, **meta): b.meta = {'view': view, 'lod': 120, **meta}; kit.add(b, dist=dist, strength=strength)
def win(W, u, v, w, h, frame=WHITE, pat=2, q=1): W.box(u - w / 2 - .12, v - .12, u + w / 2 + .12, v + h + .12, 0, .09, frame); W.quad(u - w / 2, v, u + w / 2, v + h, Mat(frame, WINDOW, W.rnd(u, v), pat, q), .1)
def block(b, x0, x1, z0, z1, y0, y1, m):
    ws = walls(b, x1 - x0, z1 - z0, y0, (x0 + x1) / 2, (z0 + z1) / 2)
    for W in ws: W.quad(0, 0, W.w, y1 - y0, m)
    return ws
def both(b, pts, m, uv=None): b.poly(pts, m, uv); b.poly(pts[::-1], m, uv[::-1] if uv else None)


b = B('lighthouse', 1)
prof = [(5, -2), (5, .6, STONE), (4.2, .6, STONE), (4.2, 1.2, STONE), (3.4, 1.2)]
for i in range(6): r0, r1 = 3.3 - i * .24, 3.3 - (i + 1) * .24; y = 1.2 + i * 3.6; prof += [(r0, y + .001, '#d8372a' if i % 2 else WHITE), (r1, y + 3.6, '#d8372a' if i % 2 else WHITE)]
b.lathe(prof + [(2.9, 22.8, WHITE), (2.9, 23.2, WHITE), (1.5, 23.2, '#8d8a86')], 20, STONE)
b.lathe([(1.35, 23.2), (1.35, 26.0)], 12, Mat('#fff0c0', LAMP, 0, 1), smooth=False); [b.beam((math.sin(a) * 1.42, 23.2, math.cos(a) * 1.42), (math.sin(a) * 1.42, 26, math.cos(a) * 1.42), .09, .09, IRON) for a in (i * .5236 + .26 for i in range(12))]
b.lathe([(1.9, 26), (1.9, 26.2), (1.1, 27.3), (.25, 28.1), (.3, 28.5), (.03, 28.9), (.03, 30.4)], 12, '#d8372a')
for i in range(16): a = i * .3927; b.beam((math.sin(a) * 2.8, 23.2, math.cos(a) * 2.8), (math.sin(a) * 2.8, 24.2, math.cos(a) * 2.8), .05, .05, IRON)
b.lathe([(2.77, 24.18), (2.84, 24.18), (2.84, 24.26), (2.77, 24.26)], 16, IRON)
F = Wall(b, (-.6, 1.2, 3.35), (1, 0, 0), 1.2); F.box(-.15, 0, 1.35, 2.6, -.4, .1, STONE); F.box(.05, 0, 1.15, 2.3, .1, .14, '#2d5a7a')
for y, r in ((9, 2.78), (16, 2.32)): W = Wall(b, (-.45, y, r + .02), (1, 0, 0), .9); W.box(-.12, -.12, 1.02, 1.5, -.3, .06, STONE); W.quad(0, 0, .9, 1.38, Mat(WHITE, WINDOW, .3, 2, 1), .07)
ws = block(b, 4.6, 13.5, -3.6, 2.6, 0, 3.6, WHITE); [win(ws[0], u, 1, 1.1, 1.4) for u in (2, 6.6)]; ws[0].box(3.8, 0, 4.9, 2.2, 0, .1, '#2d5a7a'); [win(ws[1], u, 1, 1.1, 1.4) for u in (1.6, 4.4)]
for s in (1, -1): q = [(4.2, 3.4, -.5 + s * 3.6), (14, 3.4, -.5 + s * 3.6), (13.2, 5.8, -.5), (5, 5.8, -.5)]; b.poly(q if s > 0 else q[::-1], '#d8372a')
b.poly([(14, 3.4, 3.1), (14, 3.4, -4.1), (13.2, 5.8, -.5)], '#d8372a'); b.poly([(4.2, 3.4, -4.1), (4.2, 3.4, 3.1), (5, 5.8, -.5)], '#d8372a'); done(b, 5000, w=20, d=10, h=30, ly=24.6)

# ---- pier with funfair ------------------------------------------------------------------------------------------------------------
b = B('pier', 2)   # runs along +x from the shore, deck at 4.6 m, 120 m
for i in range(21):
    x = i * 6; [b.cyl(x, z, -4, 4.2, .28, .24, 7, DWOOD, top=False) for z in (-6, 0, 6)]; b.box(x - .2, 3.9, -6.6, x + .2, 4.3, 6.6, DWOOD)
    if i < 20 and i % 2 == 0: b.beam((x, 0, -6), (x, 3.9, 6), .15, .15, DWOOD); b.beam((x, 0, 6), (x, 3.9, -6), .15, .15, DWOOD)
b.box(-2, 4.3, -7, 122, 4.6, 7, '#b9966c', skip=''); b.box(96, 4.3, -16, 140, 4.6, 16, '#b9966c', skip=''); [b.cyl(x, z, -4, 4.3, .3, .26, 7, DWOOD, top=False) for x in (98, 106, 114, 122, 130, 138) for z in (-15, -9, 9, 15)]
def rail(x0, z0, x1, z1):
    n = max(1, round(math.hypot(x1 - x0, z1 - z0) / 2)); b.beam((x0, 5.7, z0), (x1, 5.7, z1), .12, .1, WHITE); b.beam((x0, 5.2, z0), (x1, 5.2, z1), .06, .06, WHITE); [b.box(x0 + (x1 - x0) * i / n - .06, 4.6, z0 + (z1 - z0) * i / n - .06, x0 + (x1 - x0) * i / n + .06, 5.7, z0 + (z1 - z0) * i / n + .06, WHITE, skip='b') for i in range(n + 1)]
rail(0, 6.9, 96, 6.9); rail(0, -6.9, 96, -6.9); rail(96, 6.9, 96, 15.9); rail(96, -6.9, 96, -15.9); rail(96, 15.9, 140, 15.9); rail(96, -15.9, 140, -15.9); rail(140, -15.9, 140, 15.9)
for i in range(9): x = 6 + i * 10; [(b.cyl(x, z, 4.6, 8.6, .07, .05, 6, IRON), b.blob(x, 8.85, z, .28, .28, .28, LAMPM, sub=1, amp=0)) for z in (-6.4, 6.4)]
for x, w, c, s in ((14, 7, '#e2574c', 1), (26, 6, '#f3c548', -1), (40, 8, '#3c8fb0', 1), (56, 6, '#4f9d7a', -1), (70, 8, '#e2574c', 1), (84, 6, '#f3c548', -1)):
    z = s * 3.6; ws = block(b, x - w / 2, x + w / 2, z - 2, z + 2, 4.6, 7.8, WHITE); f = ws[2 if s > 0 else 0]; f.quad(.4, 1.0, w - .4, 2.6, Mat(WHITE, SHOP, x * .013 % 1, 0, round(w / 1.6)), .03); f.box(.2, .8, w - .2, 1.0, 0, .5, c)
    n = 8
    for i in range(n): u0, u1 = w * i / n, w * (i + 1) / n; both(b, [f.p(u0, 2.5, 1.4), f.p(u1, 2.5, 1.4), f.p(u1, 3.1, 0), f.p(u0, 3.1, 0)], c if i % 2 else WHITE)
    P = [(x - w / 2 - .3, z + 2.3), (x + w / 2 + .3, z + 2.3), (x + w / 2 + .3, z - 2.3), (x - w / 2 - .3, z - 2.3)]; [b.poly([(p[0], 7.8, p[1]), (q[0], 7.8, q[1]), (x, 9.6, z)], c) for p, q in zip(P, P[1:] + P[:1])]
b.box(-1.6, 4.6, -7.4, -.4, 11, -6.2, ACC, ch=.1); b.box(-1.6, 4.6, 6.2, -.4, 11, 7.4, ACC, ch=.1); b.box(-1.4, 9, -7, -.6, 11.4, 7, WHITE)
for s in (-1, 1): W = Wall(b, (-1 + s * .42, 9.3, s * 5.6), (0, 0, -s), 11.2); W.quad(0, 0, 11.2, 1.9, Mat('#fff', SIGN, .5, 12, 2), .01)
n = 16; b.cyl(131, 7, 4.6, 5.3, 5.2, 5.2, n, ACC); b.cyl(131, 7, 5.3, 9.4, .7, .7, 10, WHITE)   # carousel
for i in range(n): a, c = 2 * math.pi * i / n, 2 * math.pi * (i + 1) / n; m = '#e2574c' if i % 2 else WHITE; q = [(131 + math.sin(a) * 5.6, 9.2, 7 + math.cos(a) * 5.6), (131 + math.sin(c) * 5.6, 9.2, 7 + math.cos(c) * 5.6), (131, 12, 7)]; both(b, q, m); both(b, [(q[0][0], 8.5, q[0][2]), (q[1][0], 8.5, q[1][2]), q[1], q[0]], m); (b.cyl(131 + math.sin(a) * 4.2, 7 + math.cos(a) * 4.2, 5.3, 9.2, .06, .06, 5, '#d9b25a'), b.box(131 + math.sin(a) * 4.2 - .25, 6.2, 7 + math.cos(a) * 4.2 - .5, 131 + math.sin(a) * 4.2 + .25, 7, 7 + math.cos(a) * 4.2 + .5, ['#f3c548', '#3c8fb0', WHITE][i % 3], ch=.1)) if i % 2 else None
done(b, 5000, 4, .5)
b = B('ferris_legs', 3)
for z in (-2.6, 2.6): [b.beam((x, 0, z * 1.5), (0, 19, z), .7, .7, WHITE) for x in (-8, 8)]; b.beam((-4.2, 9, z * 1.25), (4.2, 9, z * 1.25), .4, .4, WHITE); b.lathe([(1.1, 0), (.02, .01)], 6, WHITE) if 0 else None
b.tube([(0, 19, -3.1), (0, 19, 3.1)], .8, ACC, 12, caps=True); b.box(-9.5, 0, -4.6, 9.5, .8, 4.6, ACC); done(b, 5000, 3)
b = B('ferris_wheel', 4)   # turns around z, centre at the origin
N, R = 16, 17
for z in (-1.5, 1.5):
    for rr, t in ((R, .16), (R * .86, .1)): P = [(math.cos(2 * math.pi * i / 32) * rr, math.sin(2 * math.pi * i / 32) * rr, z) for i in range(33)]; b.tube(P, t, WHITE, 5)
    for i in range(N): a = 2 * math.pi * i / N; b.beam((0, 0, z * 1.4), (math.cos(a) * R, math.sin(a) * R, z), .09, .09, WHITE, skip='e')
    for i in range(32): a = 2 * math.pi * (i + .5) / 32; b.blob(math.cos(a) * R, math.sin(a) * R, z * 1.12, .2, .2, .2, Mat(['#ffd98a', '#ff9a6a'][i % 2], LAMP), sub=0, amp=0)
for i in range(N): a = 2 * math.pi * i / N; b.beam((math.cos(a) * R, math.sin(a) * R, -1.5), (math.cos(a) * R, math.sin(a) * R, 1.5), .12, .12, STEEL)
done(b, 5000, 1, .2, R=R, n=N)
b = B('ferris_cabin', 5); b.lathe([(.2, -2.6), (1.0, -2.4), (1.15, -1.6), (1.15, -1.45, WHITE), (1.15, -1.4, WHITE)], 8, ACC, smooth=False); b.lathe([(1.0, -1.5), (.02, -1.5)], 8, WOOD) if 0 else None; [b.beam((math.sin(a) * 1.05, -1.4, math.cos(a) * 1.05), (math.sin(a) * 1.05, -.4, math.cos(a) * 1.05), .07, .07, WHITE) for a in (i * math.pi / 2 for i in range(4))]; b.lathe([(1.3, -.4), (.1, .15)], 8, ACC, smooth=False); b.lathe([(.1, -.35), (1.3, -.4)], 8, WHITE, smooth=False) if 0 else None; done(b, 3000, 1)

b = B('observatory', 6)
b.lathe([(15, -4), (15, .8), (14.6, .8), (0.1, .8)], 28, STONE); b.lathe([(8.6, .8), (8.6, 7.4), (9.2, 7.4), (9.2, 8.2), (8.4, 8.2), (8.4, 9.4)], 28, W1)
for i in range(14): a = 2 * math.pi * i / 14; b.box(0, 0, 0, 0.001, .001, .001, WHITE) if 0 else None; q = Wall(b, (math.sin(a) * 8.45 - math.cos(a) * .7, 2, math.cos(a) * 8.45 + math.sin(a) * .7), (math.cos(a), 0, -math.sin(a)), 1.4); q.box(-.15, -.15, 1.55, 3.95, -.1, .2, STONE); q.quad(0, 0, 1.4, 3.8, Mat(STONE, WINDOW, i * .07, 2, 1), .22)
def dome(r, y0, z=0, x=0, slit=True, m='#e9e6de'):
    n, k = 28, 9
    for i in range(n):
        a, c = 2 * math.pi * i / n, 2 * math.pi * (i + 1) / n
        if slit and i in (n - 1, 0): continue
        for j in range(k):
            t, u = math.pi / 2 * j / k, math.pi / 2 * (j + 1) / k; f = lambda A, T: (x + math.sin(A) * math.cos(T) * r, y0 + math.sin(T) * r, z + math.cos(A) * math.cos(T) * r); g = lambda A, T: (math.sin(A) * math.cos(T), math.sin(T), math.cos(A) * math.cos(T)); q = [f(a, t), f(c, t), f(c, u)] + ([f(a, u)] if j < k - 1 else []); b.poly(q, m if i % 4 else shade(m, .93), None, [g(a, t), g(c, t), g(c, u)] + ([g(a, u)] if j < k - 1 else []))
dome(8.2, 9.4)
for s in (-1, 1): P = [(s * 1.85, 9.4 + math.sin(t * math.pi / 2 / 8) * 8.3, math.cos(t * math.pi / 2 / 8) * 8.35) for t in range(9)]; b.tube(P, .22, STEEL, 5)
b.box(-1.8, 9.4, -2, 1.8, 11, 5, '#23262d'); b.tube([(0, 11, 0), (0, 16.8, 5.8)], [.9, 1.15], WHITE, 12, caps=True); b.tube([(0, 16.2, 5.2), (0, 17.0, 6.0)], 1.3, ACC, 12, caps=True)
ws = block(b, -20, -8, -4, 4, .2, 6, W1); b.box(-20.4, 6, -4.4, -8, 6.5, 4.4, STONE, top='#8d8a86'); [win(ws[0], 1.6 + i * 2.6, 1.8, 1.3, 2.6, STONE) for i in range(4)]; [win(ws[3], 2 + i * 2, 1.8, 1.2, 2.6, STONE) for i in range(3)]
b.cyl(-25, 0, 0, 6, 3.6, 3.6, 18, W1, top=False); dome(3.7, 6, 0, -25, False); b.lathe([(3.6, 5.6), (3.95, 5.6), (3.95, 6), (3.6, 6)], 18, STONE, x=-25)
for i in range(6): b.box(-2.6, 0, 8.4 + (5 - i) * .5, 2.6, .8 - (5 - i) * .13, 8.9 + (5 - i) * .5, STONE, skip='bk') if 0 else None
b.box(-1.7, .8, 8.2, 1.7, 5.4, 9.8, STONE); b.box(-1, .8, 9.8, 1, 4.2, 9.9, DWOOD); [b.beam((math.sin(a) * 14.7, .8, math.cos(a) * 14.7), (math.sin(a) * 14.7, 1.8, math.cos(a) * 14.7), .08, .08, IRON) for a in (i * .2618 for i in range(24))]; b.lathe([(14.66, 1.76), (14.74, 1.76), (14.74, 1.85), (14.66, 1.85)], 28, IRON)
done(b, 5000, 4, w=44, d=30, h=18)

# ---- tunnel portal: road comes out towards +z ------------------------------------------------------------------------------------------
def portal(name, hw, h, m, trim):
    b = B(name, 7); n = 14; W = hw + 9; H = h + 6
    arc = [(-hw, 0)] + [(-math.cos(math.pi * k / n) * hw, h * .42 + math.sin(math.pi * k / n) * h * .58) for k in range(n + 1)] + [(hw, 0)]
    out = [(-W, -2)] + [(-W, H * .6), (-W * .82, H * .84), (-W * .55, H)] + [(W * .55, H), (W * .82, H * .84), (W, H * .6), (W, -2)]
    top = [(x, max(y + 2.2, H + .8 - abs(x) * .22)) for x, y in arc]
    for (a, c), (ta, tc) in zip(zip(arc, arc[1:]), zip(top, top[1:])): b.quad((a[0], a[1], 0), (c[0], c[1], 0), (tc[0], tc[1], 0), (ta[0], ta[1], 0), m)
    for s in (-1, 1): q = [(s * hw, -2, 0), (s * W, -2, 0), (s * W, H * .55, 0), (s * hw, top[0][1], 0)]; b.poly(q if s > 0 else q[::-1], m)
    for s in (-1, 1): q = [(s * W, -2, 0), (s * W, -2, -6), (s * W, H * .55, -6), (s * W, H * .55, 0)]; b.poly(q if s > 0 else q[::-1], m)
    for a, c in zip(arc, arc[1:]):   # voussoirs and bore
        ex = lambda p: (p[0] * (1 + 1.1 / hw), p[1] + (1.1 if p[1] > h * .5 else .0)); A, C = ex(a), ex(c)
        b.quad((a[0], a[1], .5), (c[0], c[1], .5), (C[0], C[1], .5), (A[0], A[1], .5), trim); b.quad((A[0], A[1], .5), (C[0], C[1], .5), (C[0], C[1], 0), (A[0], A[1], 0), trim); b.quad((c[0], c[1], .5), (a[0], a[1], .5), (a[0], a[1], -40), (c[0], c[1], -40), '#8a8680')
    for (a, c) in zip(top, top[1:]): b.quad((a[0], a[1] - .1, .7), (c[0], c[1] - .1, .7), (c[0], c[1] + .5, .7), (a[0], a[1] + .5, .7), trim); b.quad((a[0], a[1] + .5, .7), (c[0], c[1] + .5, .7), (c[0], c[1] + .5, -6), (a[0], a[1] + .5, -6), trim)
    for i in range(4): z = -4 - i * 9; [b.box(s * hw * .62 - .5, h * .84, z - .15, s * hw * .62 + .5, h * .84 + .12, z + .15, Mat('#ffd9a0', LAMP, 0, 1)) for s in (-1, 1)]
    S = Wall(b, (-3.2, h + 1.6, .72), (1, 0, 0), 6.4); done(b, 2500, 4, .6, hw=hw, h=h)
portal('tunnel_portal', 9, 8, '#b3a896', STONE)

# ---- rail ---------------------------------------------------------------------------------------------------------------------------------
b = B('viaduct', 8)   # elevated railway module, 24 m along x, track at 9 m
b.box(-12, 7.6, -2.6, 12, 8.8, 2.6, ACC); [b.box(-12 + i * 2 - .08, 7.7, z, -12 + i * 2 + .08, 8.7, z + s * .14, ACC) for i in range(12) for z, s in ((2.6, 1), (-2.6, -1))]; b.box(-12, 8.8, -2.9, 12, 9.0, 2.9, CONC)
for z in (-1, 1): b.box(-12, 9.0, z * .72 - .05, 12, 9.16, z * .72 + .05, STEEL)
for z in (-2.8, 2.8): b.beam((-12, 9.9, z), (12, 9.9, z), .06, .06, IRON); [b.beam((-12 + i * 2.4, 9, z), (-12 + i * 2.4, 9.9, z), .06, .06, IRON) for i in range(10)]
done(b, 1500, 2, len=24)
b = B('viaduct_pier', 9); b.box(-.8, -1, -.8, .8, 6.4, .8, CONC, ch=.12); b.extrude([(-3, 7.6), (-3, 7.1), (-.9, 6.0), (.9, 6.0), (3, 7.1), (3, 7.6)], -.8, .8, CONC) if 0 else None
with b.at(ry=90): b.extrude([(-3, 7.6), (-3, 7.1), (-.9, 6.0), (.9, 6.0), (3, 7.1), (3, 7.6)], -.8, .8, CONC)
b.box(-1.3, -1, -1.3, 1.3, .5, 1.3, STONE, ch=.1); done(b, 1200, 2)
def coach(name, nose):
    b = B(name, 10); L = 9.4
    b.box(-L, .9, -1.45, L if not nose else L - 2.2, 3.7, 1.45, W1, ch=.18); b.box(-L + .3, 3.7, -1.1, L - 2.4, 4.0, 1.1, STEEL, ch=.1)
    if nose:
        P = [(L - 2.3, .95, 3.68, 1.42), (L - .8, .95, 3.4, 1.35), (L, 1.0, 2.3, 1.15), (L + .3, 1.1, 1.7, .95)]
        for (x0, a0, c0, w0), (x1, a1, c1, w1) in zip(P, P[1:]):
            for s in (1, -1): q = [(x0, a0, s * w0), (x1, a1, s * w1), (x1, c1, s * w1), (x0, c0, s * w0)]; b.poly(q if s > 0 else q[::-1], W1)
            b.quad((x0, c0, w0), (x1, c1, w1), (x1, c1, -w1), (x0, c0, -w0), Mat('#26282d', WINDOW, .4, 4, 1) if x0 > L - 1 else W1)
        x, a, c, w = P[-1]; b.quad((x, a, w), (x, a, -w), (x, c, -w), (x, c, w), ACC); [b.box(x, 1.2, z - .16, x + .06, 1.42, z + .16, Mat('#fff3d0', LAMP, 0, 1)) for z in (-.6, .6)]
    for s, z in ((1, 1.46), (-1, -1.46)):
        W = Wall(b, (-L if s > 0 else (L - (2.4 if nose else 0)), .9, z), (s, 0, 0), 2 * L - (2.4 if nose else 0)); W.quad(.5, 1.2, W.w - .5, 2.2, Mat('#26282d', WINDOW, .55, 3, 9), .02); W.quad(.2, .35, W.w - .2, .75, ACC, .02); [W.box(W.w * t - .7, .1, W.w * t + .7, 2.35, 0, .05, W2) for t in (.28, .72)]
    b.box(-L + .5, .35, -1.1, L - 2.5, .9, 1.1, IRON); [b.tube([(x, .42, z - .06), (x, .42, z + .06)], .42, '#26282d', 9, caps=True) for x in (-7, -5, 4.4, 6.4) for z in (-.72, .72)]; done(b, 1500, 1, len=19.4)
coach('train_head', True); coach('train_coach', False)
b = B('freight_loco', 11); b.box(-7.5, .8, -1.4, 7.5, 1.5, 1.4, IRON); b.box(-7, 1.5, -.95, 3.4, 3.6, .95, ACC, ch=.15); b.box(3.4, 1.5, -1.45, 6.2, 4.3, 1.45, ACC, ch=.12); b.box(6.2, 1.5, -.95, 7.3, 2.9, .95, ACC, ch=.1); C = Wall(b, (3.4, 1.5, 1.46), (1, 0, 0), 2.8); C.quad(.4, 1.3, 2.4, 2.4, Mat('#26282d', WINDOW, .3, 0, 2), .01); D = Wall(b, (6.2, 1.5, -1.46), (-1, 0, 0), 2.8); D.quad(.4, 1.3, 2.4, 2.4, Mat('#26282d', WINDOW, .3, 0, 2), .01); E = Wall(b, (6.21, 1.5, 1.4), (0, 0, -1), 2.8); E.quad(.2, 1.6, 2.6, 2.5, Mat('#26282d', WINDOW, .3, 0, 2), .01); b.quad((-6.8, 2.2, .97), (3.2, 2.2, .97), (3.2, 2.6, .97), (-6.8, 2.6, .97), '#f3c548'); b.quad((3.2, 2.2, -.97), (-6.8, 2.2, -.97), (-6.8, 2.6, -.97), (3.2, 2.6, -.97), '#f3c548'); [b.cyl(x, 0, 3.6, 4.1, .3, .26, 8, IRON) for x in (-4, -1)]; b.box(7.3, 2.0, -.4, 7.38, 2.4, .4, Mat('#fff3d0', LAMP, 0, 1)); [b.tube([(x, .5, z - .06), (x, .5, z + .06)], .5, '#26282d', 10, caps=True) for x in (-6, -4.4, -2.8, 2.8, 4.4, 6) for z in (-.75, .75)]; [b.beam((-7 + i * 1.5, 1.5, z), (-7 + i * 1.5, 2.4, z), .04, .04, WHITE) for i in range(8) for z in (-1.35, 1.35)]; [b.beam((-7, 2.4, z), (3.4, 2.4, z), .05, .05, WHITE) for z in (-1.35, 1.35)]; done(b, 1500, 1, len=15.6)
b = B('freight_car', 12); b.box(-6.6, .8, -1.3, 6.6, 1.1, 1.3, IRON); [b.tube([(x, .5, z - .06), (x, .5, z + .06)], .5, '#26282d', 9, caps=True) for x in (-5.4, -3.8, 3.8, 5.4) for z in (-.75, .75)]; b.extrude([(-1.45, 1.1), (1.45, 1.1), (1.5, 3.2), (-1.5, 3.2)], -6.4, 6.4, W1) if 0 else None
b.box(-6.4, 1.1, -1.45, 6.4, 3.3, 1.45, Mat('#ffffff', TINT, 0, 3), skip='bt'); b.quad((-6.4, 2.9, 1.45), (6.4, 2.9, 1.45), (6.4, 2.9, -1.45), (-6.4, 2.9, -1.45), '#5a4a42'); [b.blob(-4.6 + i * 2.3, 3.0, 0, 1.5, .7, 1.2, '#6b574b', sub=1, amp=.2, seed=i, flat=True) for i in range(5)]; [b.box(-6.4 + i * 1.82 - .06, 1.1, z, -6.4 + i * 1.82 + .06, 3.35, z + s * .1, W2) for i in range(8) for z, s in ((1.45, 1), (-1.45, -1))]; done(b, 1500, 1, len=13.6)
b = B('trestle', 13)   # timber trestle bent module: 12 m along x, deck at 16 m
for x in (-6, 0):
    for z in (-1.3, 1.3): b.beam((x, -6, z * 4.2), (x, 15.2, z), .5, .5, DWOOD); 
    b.beam((x, -6, 0), (x, 15.2, 0), .5, .5, DWOOD); [b.beam((x, y, -1.3 * (4.2 - 3.2 * (y + 6) / 21.2) - .3), (x, y, 1.3 * (4.2 - 3.2 * (y + 6) / 21.2) + .3), .3, .35, WOOD) for y in (1, 6, 11)]; b.beam((x, 1, -4), (x, 6, 3.3), .2, .25, WOOD); b.beam((x, 6, 3.3), (x, 11, -2.4), .2, .25, WOOD); b.box(x - .35, 15.0, -2.2, x + .35, 15.5, 2.2, DWOOD)
for z in (-1.1, 1.1): b.box(-6, 15.5, z - .25, 6, 16.1, z + .25, WOOD); b.box(-6, 16.35, z * .65 - .05, 6, 16.5, z * .65 + .05, STEEL)
[b.box(-5.9 + i * .8, 16.1, -1.7, -5.6 + i * .8, 16.35, 1.7, DWOOD) for i in range(15)]; [b.beam((-6, y, s * w), (6, y, s * w), .2, .3, WOOD) for y, w in ((6, 3.1), (11, 2.1)) for s in (-1, 1)]; done(b, 1800, 2, len=12)

# ---- helpers for the dressing: unit pieces that get scaled ---------------------------------------------------------------------------
b = B('plinth', 40); b.box(-.5, -1, -.5, .5, 0, .5, Mat('#c9c2b4', TINT2), skip='b'); b.meta = {'view': 900, 'w': 1, 'd': 1}; kit.add(b, strength=0)
b = B('slab', 41); b.box(-.5, -1, -.5, .5, 0, .5, W1, skip='b'); b.meta = {'view': 700, 'w': 1, 'd': 1, 'shadow': 0}; kit.add(b, strength=0)
b = B('wire', 42)   # one metre along x, hangs one metre
P = [(-.5 + i / 10, -(1 - (2 * i / 10 - 1) ** 2), 0) for i in range(11)]
for p, q in zip(P, P[1:]):
    for y, z in ((.02, 0), (0, .02)): both(b, [(p[0], p[1] - y, -z), (q[0], q[1] - y, -z), (q[0], q[1] + y, z), (p[0], p[1] + y, z)], IRON)
b.meta = {'view': 320, 'shadow': 0, 'w': 1, 'd': 1, 'lod': 1e6}; kit.add(b, strength=0)
b = B('rails', 43)   # 12 m of track along x on ballast
b.extrude([(-2.1, -.8), (2.1, -.8), (1.5, .22), (-1.5, .22)], -6, 6, '#8f8378') if 0 else None
for s in (1, -1): q = [(-6, -.8, s * 2.6), (6, -.8, s * 2.6), (6, .2, s * 1.6), (-6, .2, s * 1.6)]; b.poly(q if s > 0 else q[::-1], '#93877b')
b.quad((-6, .2, 1.6), (6, .2, 1.6), (6, .2, -1.6), (-6, .2, -1.6), '#a0948a'); [b.box(-5.75 + i, .2, -1.3, -5.45 + i, .3, 1.3, DWOOD, skip='b') for i in range(12)]; [b.box(-6, .3, z - .05, 6, .45, z + .05, STEEL, skip='b') for z in (-.72, .72)]
done(b, 700, 1.2, len=12, w=12, d=5)
b = B('puff', 44); rng = b.rng   # smoke
for i in range(5): a = i * 1.26; b.blob(math.cos(a) * .55 * (i > 0), .1 * i, math.sin(a) * .55 * (i > 0), .62, .55, .62, Mat('#ffffff', LEAF, 0, 0, 1), sub=1, amp=.1, seed=i, nc=(0, -.2, 0))
b.meta = {'view': 5000, 'shadow': 0, 'w': 1, 'd': 1}; kit.add(b, strength=0)
b = B('gallery', 45)   # avalanche gallery: 8 m along z, hill side at -x, open side at +x
hw = 9.0
for i in range(2): z = -2 + i * 4; b.box(hw, -1.5, z - .45, hw + .9, 6.2, z + .45, CONC, ch=.08); b.poly([(hw, 4.6, z + .4), (hw, 6.2, z + .4), (hw - 1.6, 6.2, z + .4)][::-1], CONC); b.poly([(hw, 4.6, z - .4), (hw, 6.2, z - .4), (hw - 1.6, 6.2, z - .4)], CONC); b.quad((hw - 1.6, 6.2, z + .4), (hw, 4.6, z + .4), (hw, 4.6, z - .4), (hw - 1.6, 6.2, z - .4), CONC)
b.box(hw - .3, 6.2, -4, hw + 1.3, 7.1, 4, STONE, skip='fk'); b.quad((-hw - .8, 7.2, 4), (hw, 6.2, 4), (hw, 6.2, -4), (-hw - .8, 7.2, -4), '#a39d92', n=None) if 0 else b.quad((-hw, 7.0, -4), (hw, 6.2, -4), (hw, 6.2, 4), (-hw, 7.0, 4), '#a39d92')
b.quad((-hw - 2.5, 8.6, 4), (hw + 1.3, 7.1, 4), (hw + 1.3, 7.1, -4), (-hw - 2.5, 8.6, -4), '#7f9a5c'); b.quad((-hw, -1.5, 4), (-hw, -1.5, -4), (-hw, 7.0, -4), (-hw, 7.0, 4), '#b3aa9c'); b.box(-hw, 2.4, -.35, -hw + .35, 7, .35, CONC, skip='l'); b.box(-hw, .9, -4, -hw + .06, 1.5, 4, '#f3c548', skip='lfktb')
b.box(-1.2, 6.42, -.25, 1.2, 6.62, .25, Mat('#ffe2a8', LAMP, 0, 1)); b.box(hw + 1.3, 7.0, -4, hw + 1.55, 7.35, 4, WHITE, skip='fk')
b.meta = {'view': 900, 'w': 20, 'd': 8, 'hw': hw}; kit.add(b, dist=3, strength=.6)
b = B('gallery_end', 46)   # portal wall for the first and last bay
for s in (1, -1): f = lambda q: b.poly(q if s > 0 else q[::-1], STONE); f([(-hw - 6, -2, s * .4), (-hw, -2, s * .4), (-hw, 9.6, s * .4), (-hw - 6, 7, s * .4)]); f([(-hw, 6.9, s * .4), (hw + 1.5, 6.1, s * .4), (hw + 1.5, 8.3, s * .4), (-hw, 9.6, s * .4)])
b.quad((-hw, 6.9, -.4), (hw + 1.5, 6.1, -.4), (hw + 1.5, 6.1, .4), (-hw, 6.9, .4), CONC); b.quad((-hw, 9.6, .4), (hw + 1.5, 8.3, .4), (hw + 1.5, 8.3, -.4), (-hw, 9.6, -.4), WHITE); b.quad((-hw - 6, 7, .4), (-hw, 9.6, .4), (-hw, 9.6, -.4), (-hw - 6, 7, -.4), WHITE); b.quad((-hw, -2, .4), (-hw, -2, -.4), (-hw, 6.9, -.4), (-hw, 6.9, .4), CONC); b.quad((hw + 1.5, 6.1, .4), (hw + 1.5, 6.1, -.4), (hw + 1.5, 8.3, -.4), (hw + 1.5, 8.3, .4), STONE)
b.meta = {'view': 1200, 'w': 22, 'd': 1}; kit.add(b, dist=2, strength=.5)
b = B('sail_shade', 47); [b.cyl(x, z, 0, 4.2 if x * z > 0 else 3.2, .07, .05, 6, WHITE) for x in (-3, 3) for z in (-3, 3)]; both(b, [(-3, 4.1, -3), (3, 3.1, -3), (3, 4.1, 3), (-3, 3.1, 3)], ACC); done(b, 300, 1, w=6.5, d=6.5)

# ---- in the air and on the water --------------------------------------------------------------------------------------------------------------
b = B('helicopter', 14); G = '#1d3f77'
b.lathe([(.05, -2.4), (.7, -1.8), (1.05, -.6), (1.1, .5), (.8, 1.6), (.25, 2.3)], 12, W1) if 0 else None
with b.at(rx=90):   # nose towards +z
    b.lathe([(.15, -2.6), (.62, -1.9), (1.05, -.6), (1.1, .5)], 12, ACC); b.lathe([(1.1, .5), (.92, 1.5), (.5, 2.2), (.05, 2.5)], 12, Mat('#30465e', WINDOW, .4, 4, 1)); b.lathe([(.32, -7.2), (.42, -4), (.62, -1.9)], 8, ACC); b.lathe([(1.12, -.35), (1.12, .1)], 12, WHITE)
b.box(-.08, .1, -7.8, .08, 2.0, -6.7, ACC); b.box(-1, .2, -6.4, 1, .3, -5.8, ACC); b.box(-.6, .9, -1.2, .6, 1.55, .8, ACC, ch=.1); b.cyl(0, 0, 1.5, 2.0, .12, .12, 6, IRON); [b.tube([(x, -1.7, -1.6), (x, -1.7, 1.5), (x, -1.5, 1.9)], .06, IRON, 5) for x in (-1.1, 1.1)]; [b.beam((x, -1.7, z), (x * .7, -.8, z), .07, .07, IRON) for x in (-1.1, 1.1) for z in (-1, .8)]
b.box(-.2, -1.3, .9, .2, -1.0, 1.3, Mat('#fff3d0', LAMP, 0, 1)); b.box(-.08, 2.0, -7.6, .08, 2.15, -7.4, Mat('#ff3a20', BLINK, .3)); b.box(1.05, -.3, 0, 1.15, -.15, .15, Mat('#40ff80', BLINK, .6)); done(b, 1500, 1)
b = B('rotor', 15); [both(b, [(math.cos(a) * .2 - math.sin(a) * .12, 0, math.sin(a) * .2 + math.cos(a) * .12), (math.cos(a) * 5.4 - math.sin(a) * .16, 0, math.sin(a) * 5.4 + math.cos(a) * .16), (math.cos(a) * 5.4 + math.sin(a) * .16, 0, math.sin(a) * 5.4 - math.cos(a) * .16), (math.cos(a) * .2 + math.sin(a) * .12, 0, math.sin(a) * .2 - math.cos(a) * .12)], IRON) for a in (i * math.pi / 2 for i in range(4))]; b.cyl(0, 0, -.1, .15, .22, .15, 8, IRON); done(b, 1200, .5, 0)
def hull(b, S, m0, m1, deck, y=-.6):
    for (x0, w0, d0), (x1, w1, d1) in zip(S, S[1:]):
        for s in (1, -1):
            for (ka, kb, t0, t1, m) in ((.45, .86, 0, .5, m0), (.86, 1, .5, 1, m1)):
                f = lambda x, w, d, k, t: (x, y + (d - y) * t, s * w * k); q = [f(x0, w0, d0, ka, t0), f(x1, w1, d1, ka, t0), f(x1, w1, d1, kb, t1), f(x0, w0, d0, kb, t1)]; b.poly(q if s > 0 else q[::-1], m)
        b.quad((x0, d0 - .08, w0), (x1, d1 - .08, w1), (x1, d1 - .08, -w1), (x0, d0 - .08, -w0), deck)
    x, w, d = S[0]; b.poly([(x, y, -w * .45), (x, y, w * .45), (x, (y + d) / 2, w * .86), (x, d, w), (x, d, -w), (x, (y + d) / 2, -w * .86)], m1)
b = B('sailboat', 16); hull(b, [(-4, 1.0, .75), (-1.5, 1.4, .8), (1.5, 1.2, .95), (4.6, .06, 1.3)], '#23262d', WHITE, WOOD); b.box(-1.6, .8, -.7, 1.4, 1.35, .7, WHITE, ch=.12); b.cyl(.6, 0, 1.2, 12, .07, .045, 6, WHITE); b.beam((.6, 1.9, 0), (-3.8, 1.9, .5), .09, .09, WHITE)
P = [(.5, 2.0, 0), (-3.7, 2.05, .5), (-1.6, 6.5, .45), (.52, 11.8, 0)]; both(b, P, WHITE); b.poly([(.5, 7.0, .01), (-1.75, 6.2, .46), (-1.35, 7.2, .42), (.5, 8.0, .01)], ACC) ; b.poly([(.5, 7.0, -.01), (-1.75, 6.2, .44), (-1.35, 7.2, .40), (.5, 8.0, -.01)][::-1], ACC); both(b, [(4.4, 1.4, 0), (.9, 1.7, .4), (.65, 10.6, 0)], ACC); done(b, 1800, 1)
b = B('motorboat', 17); hull(b, [(-3.4, 1.15, .8), (0, 1.25, .85), (2, .9, .95), (3.8, .05, 1.1)], ACC, WHITE, '#e3ddd0'); b.box(-3.9, .1, -.3, -3.4, 1.4, .3, '#26282d', ch=.06); q = [(.6, .8, 1.0), (.6, .8, -1.0), (.1, 1.5, -.85), (.1, 1.5, .85)]; both(b, q, Mat('#30465e', WINDOW, .4, 4, 1)); [b.box(x - .3, .75, z - .3, x + .3, 1.25, z + .3, ACC, ch=.05) for x in (-.9, -2) for z in (-.55, .55)]; done(b, 700, 1)
b = B('yacht', 18); hull(b, [(-15, 3.4, 2.6), (-6, 3.9, 2.8), (6, 3.6, 3.2), (13, 1.8, 3.9), (17, .08, 4.5)], '#23324a', WHITE, WOOD, -1.2); b.box(-11, 2.7, -2.9, 7, 5.0, 2.9, WHITE, ch=.25); b.box(-9, 5.0, -2.5, 3.6, 7.1, 2.5, WHITE, ch=.25); [(W.quad(.8, .7, W.w - .8, 1.7, Mat('#30465e', WINDOW, .5, 3, max(2, round(W.w / 2))), .02)) for W in walls(b, 18, 5.8, 2.7, -2) + walls(b, 12.6, 5, 5.0, -2.7)]; b.box(-10, 7.1, -2.7, 4, 7.3, 2.7, WHITE); b.beam((-6, 7.3, 1.6), (-7, 9.4, 0), .2, .2, WHITE); b.beam((-6, 7.3, -1.6), (-7, 9.4, 0), .2, .2, WHITE); b.cyl(-7, 0, 9.3, 11.4, .06, .04, 5, WHITE); done(b, 2500, 2)
b = B('gull', 19)
b.lathe([(.02, -.32), (.09, -.1), (.08, .12), (.02, .3)], 5, WHITE) if 0 else b.tube([(0, 0, -.35), (0, .02, 0), (0, .05, .3), (0, .04, .42)], [.03, .1, .07, .02], WHITE, 5)
for s in (-1, 1): m = Mat(WHITE, FLAG, 0, 6); both(b, [(0, .03, .16), (0, .03, -.1), (s * .6, .16, -.14), (s * .6, .16, .1)], WHITE); both(b, [(s * .6, .16, .1), (s * .6, .16, -.14), (s * 1.15, .06, -.24)], '#9aa3ad')
done(b, 700, .3, 0, shadow=0)
b = B('balloon', 20); n = 20
prof = [(1.1, 5.2), (2.2, 6.6), (4.4, 9.2), (6.2, 12.4), (6.9, 15.6), (6.4, 18.8), (4.8, 21.4), (2.6, 23), (.05, 23.7)]
for i in range(n):
    m = ACC if i % 2 else (WHITE if i % 4 else W1); a, c = 2 * math.pi * i / n, 2 * math.pi * (i + 1) / n
    for (r0, y0), (r1, y1) in zip(prof, prof[1:]):
        L = math.hypot(r1 - r0, y1 - y0); nr = lambda A: (math.sin(A) * (y1 - y0) / L, (r0 - r1) / L, math.cos(A) * (y1 - y0) / L); q = [(math.sin(a) * r0, y0, math.cos(a) * r0), (math.sin(c) * r0, y0, math.cos(c) * r0), (math.sin(c) * r1, y1, math.cos(c) * r1), (math.sin(a) * r1, y1, math.cos(a) * r1)]; b.poly(q, m, None, [nr(a), nr(c), nr(c), nr(a)])
b.box(-.7, 0, -.7, .7, 1.2, .7, '#a87449', ch=.08); b.box(-.76, 1.1, -.76, .76, 1.25, .76, DWOOD); [b.beam((x * .65, 1.2, z * .65), (x * .9, 5.3, z * .9), .04, .04, IRON) for x in (-1, 1) for z in (-1, 1)]; b.cyl(0, 0, 2.6, 3.0, .18, .14, 7, STEEL); b.cyl(0, 0, 3.0, 4.2, .16, .02, 6, Mat('#ffb54a', LAMP, 0, 1)); done(b, 5000, 2, .2)
b = B('blimp', 21); 
with b.at(rx=90): b.lathe([(.05, -17), (2.2, -14), (4.2, -8), (4.9, 0), (4.5, 7), (3.0, 13), (1.2, 16), (.05, 17)], 20, WHITE); b.lathe([(4.93, -1.6), (4.95, 0), (4.93, 1.6)], 20, ACC)
[b.poly(q if k else q[::-1], ACC) for k in (0, 1) for q in ([(0, 1.5, -9), (0, 6.2, -15), (0, 6.2, -17.6), (0, .5, -16.6)], [(0, -1.5, -9), (0, -6.2, -15), (0, -6.2, -17.6), (0, -.5, -16.6)], [(1.5, 0, -9), (6.2, 0, -15), (6.2, 0, -17.6), (.5, 0, -16.6)], [(-1.5, 0, -9), (-6.2, 0, -15), (-6.2, 0, -17.6), (-.5, 0, -16.6)])]; b.box(-1.1, -6.4, -3.5, 1.1, -4.6, 3.8, WHITE, ch=.2)
for s in (-1, 1): W = Wall(b, (s * 4.4, -1.9, 6 * s), (0, 0, -s), 12); q = [W.p(0, 0, .75), W.p(12, 0, .75), W.p(12, 3, .75), W.p(0, 3, .75)]; b.quad(*q, Mat('#fff', SIGN, .5, 3, 2)); b.quad(*q[::-1], WHITE)
done(b, 6000, 2, .2)
b = B('turbine_tower', 22); b.lathe([(2.1, -2), (1.0, 52)], 14, WHITE); b.lathe([(2.6, -2), (2.6, .5), (.1, .6)], 12, CONC); b.box(-1.3, 51.6, -4, 1.3, 54.4, 3, WHITE, ch=.4); b.box(-.2, 54.4, -3.4, .2, 54.8, -3, Mat('#ff3a20', BLINK, .2)); done(b, 6000, 2)
b = B('turbine_rotor', 23)   # spins around z
with b.at(rx=90): b.lathe([(1.1, -1.2), (1.1, 0), (.7, 1.0), (.05, 1.4)], 12, WHITE)
for i in range(3):
    with b.at(rz=i * 120): S = [(1, .5, .35), (5, 1.15, .3), (14, .75, .16), (24, .28, .06), (27, .05, .02)]; [([b.poly(q, WHITE) for q in ([(-w0 * .3, y0, t0), (w0, y0, 0), (w1, y1, 0), (-w1 * .3, y1, t1)], [(w0, y0, 0), (-w0 * .3, y0, -t0), (-w1 * .3, y1, -t1), (w1, y1, 0)], [(-w0 * .3, y0, -t0), (-w0 * .3, y0, t0), (-w1 * .3, y1, t1), (-w1 * .3, y1, -t1)])]) for (y0, w0, t0), (y1, w1, t1) in zip(S, S[1:])]
done(b, 6000, 1, 0)
b = B('water_tower', 24)
for i in range(6): a = i * math.pi / 3; b.beam((math.sin(a) * 6, 0, math.cos(a) * 6), (math.sin(a) * 4.2, 22, math.cos(a) * 4.2), .5, .5, WHITE); a2 = a + math.pi / 3; [b.beam((math.sin(a) * (6 - y0 * .082), y0, math.cos(a) * (6 - y0 * .082)), (math.sin(a2) * (6 - (y0 + 7) * .082), y0 + 7, math.cos(a2) * (6 - (y0 + 7) * .082)), .12, .12, STEEL) for y0 in (1, 8, 14.8)]; [b.beam((math.sin(a) * (6 - y * .082), y, math.cos(a) * (6 - y * .082)), (math.sin(a2) * (6 - y * .082), y, math.cos(a2) * (6 - y * .082)), .2, .2, WHITE) for y in (8, 15)]
b.cyl(0, 0, 0, 22, .7, .7, 10, WHITE); b.lathe([(.8, 20.4), (3.4, 21.4), (5.6, 23.4), (6.2, 26), (6.2, 31, ACC), (6.2, 32), (6.5, 32), (6.5, 32.3), (.6, 36.4), (.5, 37.2), (.05, 37.6)], 24, W1); b.lathe([(6.3, 23.9), (7.2, 23.9), (7.2, 24.1), (6.3, 24.1)], 24, IRON); [b.beam((math.sin(a) * 7.1, 24.1, math.cos(a) * 7.1), (math.sin(a) * 7.1, 25.1, math.cos(a) * 7.1), .06, .06, IRON) for a in (i * .2618 for i in range(24))]; b.lathe([(7.05, 25.05), (7.13, 25.05), (7.13, 25.15), (7.05, 25.15)], 24, IRON)
for k in range(3):
    for i, ch in enumerate('SOLARA'):
        a = k * 2.0944 + (i - 2.5) * .27
        with b.at(math.sin(a) * 6.22, 27.4, math.cos(a) * 6.22, ry=math.degrees(a)): b.text(ch, 0, 0, 0, 2.6, WHITE, .05, res=1)
done(b, 5000, 3, w=14, d=14, h=37)
b = B('radio_mast', 25)
for y in range(0, 60, 5):
    r0, r1 = 1.7 - y * .022, 1.7 - (y + 5) * .022; P = [(math.sin(i * 2.0944), math.cos(i * 2.0944)) for i in range(3)]; c = '#d8372a' if (y // 5) % 2 else WHITE
    for i in range(3): p, q = P[i], P[(i + 1) % 3]; b.beam((p[0] * r0, y, p[1] * r0), (p[0] * r1, y + 5, p[1] * r1), .18, .18, c, skip='e'); b.beam((p[0] * r0, y, p[1] * r0), (q[0] * r1, y + 5, q[1] * r1), .08, .08, c, skip='e')
b.cyl(0, 0, 60, 68, .12, .05, 6, WHITE); b.box(-.25, 60, -.25, .25, 60.5, .25, Mat('#ff3a20', BLINK, .8)); b.box(-.9, 38, .9, .9, 39.6, 1.4, WHITE, ch=.2); done(b, 5000, 1, .2)
b = B('gondola_tower', 26); b.lathe([(1.0, -4), (.55, 17)], 10, STEEL); b.box(-3.4, 16.6, -.35, 3.4, 17.3, .35, ACC); [b.box(x - .25, 17.3, -1.7, x + .25, 17.7, 1.7, IRON) for x in (-3, 3)]; done(b, 2500, 2, y=17.8)
b = B('gondola', 27); b.box(-1.1, -4.3, -1.3, 1.1, -2.2, 1.3, ACC, ch=.35); [W.quad(.35, .75, W.w - .35, 1.7, Mat('#30465e', WINDOW, .4, 4, 1), .02) for W in walls(b, 2.2, 2.6, -4.3)]; b.beam((0, -2.2, 0), (0, .1, 0), .12, .12, IRON); b.box(-.15, 0, -.6, .15, .25, .6, IRON); done(b, 1500, 1)
b = B('donut', 28)   # Dottie's giant donut on a roof stand
n, k, R, r = 24, 12, 3.6, 1.6
P = [[V3((math.cos(2 * math.pi * i / n) * (R + math.cos(2 * math.pi * j / k) * r), 8.4 + math.sin(2 * math.pi * i / n) * (R + math.cos(2 * math.pi * j / k) * r), math.sin(2 * math.pi * j / k) * r * .95)) for j in range(k)] for i in range(n)]
NN = [[V3((math.cos(2 * math.pi * i / n) * math.cos(2 * math.pi * j / k), math.sin(2 * math.pi * i / n) * math.cos(2 * math.pi * j / k), math.sin(2 * math.pi * j / k))) for j in range(k)] for i in range(n)]
for i in range(n):
    for j in range(k): a, c = (i + 1) % n, (j + 1) % k; b.quad(P[i][j], P[a][j], P[a][c], P[i][c], '#f08aa6' if (1 <= j <= 4 or (j in (0, 5) and i % 3)) else '#d9964f', n=[NN[i][j], NN[a][j], NN[a][c], NN[i][c]])
for i in range(60): a, q = i * 2.4, .5 + (i * .618 % 1) * 2.1; c = V3((math.cos(a) * (R + math.cos(q) * r), 8.4 + math.sin(a) * (R + math.cos(q) * r), math.sin(q) * r * .95)); nn = V3((math.cos(a) * math.cos(q), math.sin(a) * math.cos(q), math.sin(q))); t = nn.orthogonal().normalized() * .22; b.beam(c + nn * .05 - t, c + nn * .05 + t, .1, .1, ['#f3c548', WHITE, '#3c8fb0', '#4f9d7a'][i % 4])
ws = block(b, -5, 5, -4, 2.4, 0, 3.4, W1); b.box(-5.6, 3.4, -4.6, 5.6, 3.8, 3.4, ACC); ws[0].quad(.6, .8, 6, 2.8, Mat(WHITE, SHOP, .55, 0, 3), .03); ws[0].box(7, 0, 8.4, 2.5, 0, .1, '#f08aa6'); [b.beam((x, 3.8, -.5), (x, 5.2, 0), .4, .4, WHITE) for x in (-2, 2)]; b.text("DOTTIE'S", 0, 3.42, 3.36, .4, WHITE, .04, res=1); done(b, 1500, 2, w=11, d=8, h=13.6)
b = B('mine_tower', 29)   # headframe with shed
for s in (-1, 1): b.beam((s * 2.2, 0, -2), (s * 1.2, 17, 0), .45, .45, DWOOD); b.beam((s * 2.6, 0, 9), (s * 1.2, 16, .6), .45, .45, DWOOD); [b.beam((s * (2.2 - y * .06), y, -2 + y * .118), (s * (2.6 - y * .085), y, 9 - y * .52), .25, .25, WOOD) for y in (4, 9)]
for y in (4, 9, 14): b.beam((-2.2 + y * .06, y, -2 + y * .118), (2.2 - y * .06, y, -2 + y * .118), .28, .28, WOOD); b.beam((-2.2 + y * .06, y - 4, -2 + (y - 4) * .118), (2.2 - y * .06, y, -2 + y * .118), .18, .18, WOOD)
b.box(-2, 16.6, -1, 2, 17, 1.6, DWOOD)
for z in (-.0,):
    for t in range(12): a, c = t * .5236, (t + 1) * .5236; b.beam((-.3, 18.6 + math.sin(a) * 1.5, math.cos(a) * 1.5), (-.3, 18.6 + math.sin(c) * 1.5, math.cos(c) * 1.5), .3, .2, '#7a4a35', skip='e'); b.beam((-.3, 18.6, 0), (-.3, 18.6 + math.sin(a) * 1.5, math.cos(a) * 1.5), .08, .08, '#7a4a35') if t % 2 else None
b.beam((-.3, 20.1, 0), (-.3, 3, 14), .05, .05, IRON); ws = block(b, -4, 4, 11, 19, 0, 5, Mat('#9a6a4a', PAINT, 0, 2)); [b.poly(q, '#8f5a48') for q in ([(-4.5, 4.8, 19.5), (4.5, 4.8, 19.5), (4.5, 7.4, 15), (-4.5, 7.4, 15)], [(4.5, 4.8, 10.5), (-4.5, 4.8, 10.5), (-4.5, 7.4, 15), (4.5, 7.4, 15)])]; b.poly([(4, 5, 19), (4, 5, 11), (4, 7.2, 15)], '#9a6a4a'); b.poly([(-4, 5, 11), (-4, 5, 19), (-4, 7.2, 15)], '#9a6a4a'); [win(ws[1], u, 1.6, 1.3, 1.6, DWOOD) for u in (2, 6)]; ws[0].box(2.6, 0, 5.4, 3.2, 0, .1, DWOOD); done(b, 3000, 2.5, w=9, d=22, h=20)
kit.write()
