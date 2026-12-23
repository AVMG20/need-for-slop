"""Bay islands: the suspension bridge, the fishing village, the lifting bridge in the causeway, the old battery and the heath."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../web/src/assets/models/scenery')
kit = Kit(os.path.join(OUT, 'island.glb'))
WHITE, STONE, CONC, IRON, STEEL, WOOD, DWOOD, ROPE = '#f3eee3', '#a7a09a', '#bdb8ae', '#2f343d', '#8f9aa4', '#a07a55', '#5f4a3c', '#c9ad7c'
GREEN, GREEN2, GREEN3 = '#6fa394', '#548777', '#3f6b61'   # verdigris paint: face, recess, struts in shade
GRAN = ['#8d8a90', '#a39fa2', '#75737c', '#97929a']
W1, W2, ACC = Mat('#ffffff', TINT), Mat('#ffffff', TINT2), Mat('#ffffff', ACCENT)
BOARDT, BOARDA, TIN = Mat('#ffffff', TINT, 0, 2), Mat('#ffffff', ACCENT, 0, 2), Mat('#ffffff', ACCENT, 0, 3)
LAMPM, GLOW, RED = Mat('#ffd998', LAMP, 0, 1), Mat('#ffc27a', LAMP), Mat('#ff3a20', BLINK, .3)
V3 = Vector


def done(b, view=900, dist=2, strength=.6, slim=0, **meta): b.meta = {'view': view, 'lod': 60, **meta}; kit.add(b, slim=slim, dist=dist, strength=strength)
def both(b, pts, m): b.poly(pts, m); b.poly(pts[::-1], m)
def win(W, u, v, w, h, frame=WHITE, pat=2, q=1): W.box(u - w / 2 - .12, v - .12, u + w / 2 + .12, v + h + .12, 0, .09, frame); W.quad(u - w / 2, v, u + w / 2, v + h, Mat(frame, WINDOW, W.rnd(u, v), pat, q), .1)
def face(b, pts, m, out):
    """Polygon turned so that it looks towards `out`."""
    n = V3()
    for i in range(len(pts)): n += (V3(pts[i]) - V3(pts[0])).cross(V3(pts[(i + 1) % len(pts)]) - V3(pts[0]))
    b.poly(pts if n.dot(V3(out)) > 0 else pts[::-1], m)


def block(b, x0, x1, z0, z1, y0, y1, m):
    ws = walls(b, x1 - x0, z1 - z0, y0, (x0 + x1) / 2, (z0 + z1) / 2)
    for W in ws: W.quad(0, 0, W.w, y1 - y0, m)
    return ws


def masonry(W, h, rows, seed=0, v0=0, lip=.05, u0=0, u1=None):
    """Courses of cut stone: every block a flat face of its own shade, a few of them standing out."""
    r = random.Random(seed); u1 = W.w if u1 is None else u1; rh = (h - v0) / rows
    for j in range(rows):
        u = u0; y = v0 + j * rh; first = True
        while u < u1 - .01:
            w = rh * r.uniform(1.5, 2.6) * (.55 if first and j % 2 else 1); first = False
            if u + w > u1 - rh * .7: w = u1 - u
            c = shade(GRAN[r.randrange(4)], r.uniform(.94, 1.06))
            if r.random() < .22: W.box(u + .03, y + .03, u + w - .03, y + rh - .03, 0, lip, c)
            W.quad(u, y, u + w, y + rh, c)
            u += w


def masonry_wall(b, x0, x1, z0, z1, y0, y1, rows, seed=0, top='#aaa6a6', lip=.05):
    for i, W in enumerate(walls(b, x1 - x0, z1 - z0, y0, (x0 + x1) / 2, (z0 + z1) / 2)): masonry(W, y1 - y0, max(1, round(rows)), seed + i, lip=lip)
    b.quad((x0, y1, z1), (x1, y1, z1), (x1, y1, z0), (x0, y1, z0), top)


# ---- suspension bridge ----------------------------------------------------------------------------------------------------------
# local axes: x across the deck, +z towards the shore the road comes from; the pylon stands with its origin on the water
CABLE = 13.4   # distance of the cables from the middle of the road


def leg(b, s, L, lod):
    """One leg from (height, centre, half width, half depth) sections, chamfered, with sunken panels that carry the light strips."""
    def ring(q): y, c, w, d = q; e = min(w, d) * .3; return [(s * c + x, y, z) for x, z in ((w - e, d), (w, d - e), (w, -d + e), (w - e, -d), (-w + e, -d), (-w, -d + e), (-w, d - e), (-w + e, d))]
    for a, c in zip(L, L[1:]):
        A, C = ring(a), ring(c); m0 = V3((s * (a[1] + c[1]) / 2, (a[0] + c[0]) / 2, 0))
        for i in range(8):
            j = (i + 1) % 8; mid = (V3(A[i]) + V3(A[j]) + V3(C[i]) + V3(C[j])) / 4 - m0; mid.y = 0
            face(b, [A[i], A[j], C[j], C[i]], GREEN if i % 2 == 0 else shade(GREEN, 1.08), mid)
        if c[0] - a[0] < 4: continue
        for f in (1, -1):   # light strips that show from the side
            S = lambda u, t: V3((s * (a[1] + (c[1] - a[1]) * t) + f * (a[2] + (c[2] - a[2]) * t + .04), a[0] + (c[0] - a[0]) * t, u)); face(b, [S(-.12, .05), S(.12, .05), S(.12, .95), S(-.12, .95)], GLOW, (f, 0, 0))
        if lod: continue
        for f in (1, -1):   # panels on the faces that drivers see
            P = lambda u, t, o: V3((s * (a[1] + (c[1] - a[1]) * t) + u * (a[2] + (c[2] - a[2]) * t), a[0] + (c[0] - a[0]) * t, f * (a[3] + (c[3] - a[3]) * t + o)))
            for u in (-.36, .36): face(b, [P(u - .17, .06, .02), P(u + .17, .06, .02), P(u + .17, .94, .02), P(u - .17, .94, .02)], GREEN2, (0, 0, f))
            face(b, [P(-.05, .05, .04), P(.05, .05, .04), P(.05, .95, .04), P(-.05, .95, .04)], GLOW, (0, 0, f))
    y, c, w, d = L[-1]; b.quad((s * c - w, y, d), (s * c + w, y, d), (s * c + w, y, -d), (s * c - w, y, -d), GREEN)


SEC = [(5.5, 17.6, 2.9, 4.2), (9, 17.4, 2.6, 3.9), (27, 16.4, 2.4, 3.6), (28, 16.35, 2.15, 3.3), (52, 15.0, 2.0, 3.0), (53, 14.95, 1.75, 2.7), (74, 13.9, 1.65, 2.5), (75, 13.85, 1.45, 2.25), (92, 13.45, 1.4, 2.1)]
def centre(y):
    for a, c in zip(SEC, SEC[1:]):
        if y <= c[0]: t = (y - a[0]) / (c[0] - a[0]); return a[1] + (c[1] - a[1]) * t, a[2] + (c[2] - a[2]) * t
def strut(b, y, h, rise, dep, lod):
    """Cross beam shaped like a shallow gull wing, with a lattice between two flanges."""
    c, w = centre(y); X = c - w + .15; n = 4 if lod else 12
    lo = lambda x: y - h / 2 + rise * (1 - (abs(x) / X) ** 2) ** 1.0; hi = lambda x: y + h / 2 + rise * .55 * (1 - abs(x) / X)
    xs = [-X + 2 * X * i / n for i in range(n + 1)]
    for a, c2 in zip(xs, xs[1:]):
        for f in (1, -1): face(b, [(a, lo(a), f * dep), (c2, lo(c2), f * dep), (c2, hi(c2), f * dep), (a, hi(a), f * dep)], GREEN2, (0, 0, f))
        face(b, [(a, lo(a), dep), (c2, lo(c2), dep), (c2, lo(c2), -dep), (a, lo(a), -dep)], GREEN3, (0, -1, 0)); face(b, [(a, hi(a), dep), (c2, hi(c2), dep), (c2, hi(c2), -dep), (a, hi(a), -dep)], GREEN, (0, 1, 0))
        if lod: continue
        for f in (1, -1):
            for g, t in ((lo, .45), (hi, -.45)): face(b, [(a, g(a), f * (dep + .22)), (c2, g(c2), f * (dep + .22)), (c2, g(c2) + t, f * (dep + .22)), (a, g(a) + t, f * (dep + .22))], GREEN, (0, 0, f)); face(b, [(a, g(a) + (t if t > 0 else 0), f * (dep + .22)), (c2, g(c2) + (t if t > 0 else 0), f * (dep + .22)), (c2, g(c2) + (t if t > 0 else 0), f * dep), (a, g(a) + (t if t > 0 else 0), f * dep)], shade(GREEN, 1.1), (0, 1, 0))
            m = (a + c2) / 2; b.beam((a, lo(a) + .4, f * (dep + .1)), (m, hi(m) - .4, f * (dep + .1)), .22, .22, GREEN); b.beam((m, hi(m) - .4, f * (dep + .1)), (c2, lo(c2) + .4, f * (dep + .1)), .22, .22, GREEN)


for lod in (0, 1):
    b = B('pylon' + ('_far' if lod else ''), 1)
    # granite pier with fenders against ships
    for s in (-1, 1):
        for q0, q1 in (((-24, 8.2, 8.0), (2.2, 7.4, 7.2)), ((2.2, 6.4, 6.4), (5.6, 5.8, 5.8))):
            R = lambda q, n=8: [(s * 17.6 + math.cos(math.pi * (2 * k + 1) / n) * q[1] * 1.05, q[0], math.sin(math.pi * (2 * k + 1) / n) * q[2] * 1.05) for k in range(n)]
            A, C = R(q0), R(q1); [face(b, [A[i], A[(i + 1) % 8], C[(i + 1) % 8], C[i]], GRAN[i % 4], (A[i][0] + A[(i + 1) % 8][0] - 2 * s * 17.6, 0, A[i][2] + A[(i + 1) % 8][2])) for i in range(8)]; b.poly(C[::-1] if (V3(C[1]) - V3(C[0])).cross(V3(C[2]) - V3(C[0])).y < 0 else C, '#b3aeac')
        if not lod:
            for k in range(8): a = math.pi * k / 4; b.box(s * 17.6 + math.cos(a) * 7.3 - .35, .2, math.sin(a) * 7.2 - .35, s * 17.6 + math.cos(a) * 7.3 + .35, 2.6, math.sin(a) * 7.2 + .35, DWOOD)
            for f in (1, -1): b.box(s * 17.6 - .3, 5.6, f * 5.2 - .3, s * 17.6 + .3, 6.5, f * 5.2 + .3, LAMPM)
    b.box(-11.5, 1.0, -2.4, 11.5, 4.6, 2.4, GRAN[1], ch=0 if lod else .3)
    for s in (-1, 1): leg(b, s, SEC, lod)
    strut(b, 22.0, 3.6, 0, 2.2, lod); strut(b, 55.5, 5.0, 2.6, 1.7, lod); strut(b, 73.5, 4.0, 2.2, 1.4, lod); strut(b, 89.0, 4.2, 2.6, 1.3, lod)
    if not lod:   # compass medallion in the top beam, saddles, service ladders, beacons
        for f in (1, -1):
            for k in range(20):
                a0, a1 = 2 * math.pi * k / 20, 2 * math.pi * (k + 1) / 20; Q = lambda a, r, z: (math.sin(a) * r, 91.2 + math.cos(a) * r, f * z)
                face(b, [Q(a0, 2.7, 1.9), Q(a1, 2.7, 1.9), Q(a1, 2.2, 1.9), Q(a0, 2.2, 1.9)], '#d9b25a', (0, 0, f)); face(b, [Q(a0, 2.2, 1.75), Q(a1, 2.2, 1.75), (0, 91.2, f * 1.75)], GREEN3, (0, 0, f)); face(b, [Q(a0, 2.7, 1.9), Q(a1, 2.7, 1.9), Q(a1, 2.7, 0), Q(a0, 2.7, 0)], GREEN, (math.sin(a0), math.cos(a0), 0))
            for k in range(8): a = math.pi * k / 4; r = 2.1 if k % 2 == 0 else 1.2; [face(b, [(0, 91.2, f * 1.95), (math.sin(a + e * .3) * .5, 91.2 + math.cos(a + e * .3) * .5, f * 1.8), (math.sin(a) * r, 91.2 + math.cos(a) * r, f * 1.8)], WHITE if e > 0 else '#d9b25a', (0, 0, f)) for e in (-1, 1)]
        for s in (-1, 1):
            for z in (-1.6, 1.6): b.beam((s * 17.9, 28, z * 1.0 + s * 0), (s * 14.9, 92, z * .6), .1, .1, GREEN3)
    for s in (-1, 1): b.box(s * CABLE - 1.0, 92, -2.6, s * CABLE + 1.0, 94.2, 2.6, GREEN2, ch=0 if lod else .4); b.cyl(s * CABLE, 0, 94.2, 97.2, .5, .28, 6, GREEN); b.box(s * CABLE - .3, 97.2, -.3, s * CABLE + .3, 97.9, .3, RED)
    b.meta = {'view': 6000, 'lod': 330, 'top': 94.3, 'cable': CABLE}; kit.add(b, dist=5, strength=.5)

for lod in (0, 1):
    b = B('bridge_deck' + ('_far' if lod else ''), 2)   # 12 m along z, road surface at y = 0: truss below, walkway and railing outside the crash barrier
    for s in (-1, 1):
        x = s * CABLE
        b.box(x - .35, -.55, -6, x + .35, .1, 6, GREEN, skip='fk'); b.box(x - .3, -5.0, -6, x + .3, -4.4, 6, GREEN2, skip='fk')
        for z in (-6, 0): b.beam((x, -4.7, z), (x, -.3, z + 3), .32, .36, GREEN2); b.beam((x, -.3, z + 3), (x, -4.7, z + 6), .32, .36, GREEN2)
        b.box(s * 10.4, -.25, -6, x, -.02, 6, '#a9a7a4', skip='fk')
        b.box(x - .06, 1.12, -6, x + .06, 1.22, 6, GREEN, skip='fk')
        if lod: continue
        [b.box(x - .03, y, -6, x + .03, y + .05, 6, GREEN2, skip='fk') for y in (.4, .76)]; [b.box(x - .07, .1, z - .07, x + .07, 1.15, z + .07, GREEN, skip='b') for z in (-6, -4, -2, 0, 2, 4)]
        [b.box(x - .22, -4.5, z - .22, x + .22, -.5, z + .22, GREEN2, skip='tb') for z in (-3, 3)]
    for z in (-3, 3): b.box(-CABLE, -1.6, z - .25, CABLE, -.9, z + .25, GREEN3); b.beam((-CABLE, -4.7, z), (0, -1.4, z), .28, .28, GREEN3); b.beam((CABLE, -4.7, z), (0, -1.4, z), .28, .28, GREEN3)
    b.meta = {'view': 5000, 'lod': 90}; kit.add(b, strength=.4 if not lod else 0, dist=2, ground=False)

b = B('main_cable', 3); b.tube([(0, 0, -.5), (0, 0, .5)], .46, '#8fb3a6', 8); b.meta = {'view': 6000, 'lod': 1e6}; kit.add(b, strength=0)   # one metre along z
b = B('hanger', 4)   # one metre high, stretched to length
for z in (-.22, .22): b.box(-.075, 0, z - .075, .075, 1, z + .075, '#9fbfb3', skip='tb')
b.meta = {'view': 2600, 'lod': 1e6}; kit.add(b, strength=0, ground=False)
b = B('cable_clamp', 5); b.box(-.62, -.75, -.5, .62, .55, .5, GREEN2, ch=.12); b.box(-.2, -1.2, -.35, .2, -.7, .35, GREEN3); done(b, 420, 1, .3)
for lod in (0, 1): b = B('cable_lamp' + ('_far' if lod else ''), 12); b.blob(0, .5 + .2 * lod, 0, *[.24 + .5 * lod] * 3, Mat('#ffb250', LAMP), sub=0 if lod else 1, amp=0); b.meta = {'view': 3000, 'lod': 170, 'shadow': 0}; kit.add(b, strength=0)
b = B('bridge_lamp', 6)   # hangs in over the road (+z = towards the road); lantern between two curved arms
b.tube([(0, 0, 0), (0, 5.8, 0), (0, 7.4, .5), (0, 8.1, 1.7), (0, 8.1, 2.6)], [.15, .12, .1, .08, .07], GREEN2, 7); b.box(-.28, 0, -.28, .28, .9, .28, GREEN, ch=.08); b.tube([(0, 6.3, .1), (0, 6.9, 1.2), (0, 7.75, 2.0)], .05, GREEN2, 5)
b.cyl(0, 2.6, 7.85, 8.15, .5, .12, 8, GREEN3); b.lathe([(.12, 7.1), (.36, 7.2), (.42, 7.6), (.40, 7.85)], 8, LAMPM, z=2.6, smooth=False); done(b, 2600, 1, .3, lz=2.6)
b = B('bridge_lamp_far', 6); b.beam((0, 0, 0), (0, 7.6, .4), .16, .16, GREEN2); b.beam((0, 7.6, .4), (0, 8.1, 2.6), .12, .12, GREEN2); b.box(-.45, 7.1, 2.15, .45, 7.95, 3.05, LAMPM); done(b, 2600, 1, .3)
b = B('bridge_joint', 7)   # finger joint: steel comb across the road, one metre wide, stretched to the road
b.box(-.5, 0, -.42, .5, .016, .42, '#7f8790', skip='b'); [b.box(-.5 + i / 24, .016, -.2, -.5 + (i + .5) / 24, .022, .2, '#3c414a', skip='b') for i in range(24)]; [b.box(-.5, .016, z - .05, .5, .024, z + .05, '#c9ccd0', skip='b') for z in (-.4, .4)]; b.meta = {'view': 160, 'shadow': 0, 'lod': 1e6}; kit.add(b, strength=0)

b = B('anchorage', 8)   # the cables run into this block; top at y = 0, front +z
for s in (-1, 1):
    masonry_wall(b, s * 11.2, s * 19.5, -13, 13, -30, 4.2, 14, 30 + s, lip=.18) if s > 0 else masonry_wall(b, -19.5, -11.2, -13, 13, -30, 4.2, 14, 29, lip=.18)
    x = s * 15.4; b.box(x - 4.6, 4.2, -13.6, x + 4.6, 5.0, 13.6, '#b9b4b0', ch=.15); b.box(x - 2.6, 5, -9, x + 2.6, 7.2, 2, GRAN[1], ch=.3); b.box(x - 1.6, 7.2, -7.5, x + 1.6, 7.6, .5, GREEN2)
    b.box(x - .5, 5.0, 10, x + .5, 8.4, 11, STONE, ch=.12); b.blob(x, 9.1, 10.5, .75, .75, .75, LAMPM, sub=1, amp=0)
done(b, 4000, 4, .5, w=40, d=27)

b = B('road_pier', 9)   # hammerhead pier of the approach: 1 = height, the head keeps its shape
b.box(-2.6, -8, -1.2, 2.6, 0, 1.2, CONC, ch=.3); [b.box(x - .25, -8, -1.28, x + .25, 0, 1.28, '#aca79e') for x in (-1.2, 1.2)]; done(b, 1500, 2, .4)
b = B('road_pier_head', 10); b.extrude([(-9.8, 0), (-9.8, -.9), (-2.6, -2.9), (2.6, -2.9), (9.8, -.9), (9.8, 0)], -1.35, 1.35, CONC); done(b, 1500, 2, .4)

b = B('toll_gate', 11)   # canopy across the road where the bridge begins: spans 2 x 11 m
for s in (-1, 1):
    b.box(s * 10.6 - .9, -.4, -3.6, s * 10.6 + .9, 1.1, 3.6, GRAN[1], ch=.15); b.box(s * 10.6 - .55, 1.1, -2.6, s * 10.6 + .55, 6.4, 2.6, GREEN, ch=.15)
    W = Wall(b, (s * 10.6 - .45, 1.1, 2.62), (1, 0, 0), .9); W.quad(.36, .3, .54, 4.8, GLOW, .02); W = Wall(b, (s * 10.6 + .45, 1.1, -2.62), (-1, 0, 0), .9); W.quad(.36, .3, .54, 4.8, GLOW, .02)
    b.box(s * 13.6 - 1.5, -.2, -1.8, s * 13.6 + 1.5, 3.0, 1.8, W1, ch=.12); [win(W, 1.5 if i % 2 == 0 else 1.8, 1.2, 1.7, 1.2, GREEN2, 0) for i, W in enumerate(walls(b, 3, 3.6, -.2, s * 13.6))]; b.box(s * 13.6 - 1.9, 3.0, -2.2, s * 13.6 + 1.9, 3.3, 2.2, GREEN2, ch=.08)
P = [(-17, 6.2), (-13, 6.9), (0, 8.1), (13, 6.9), (17, 6.2)]
for (x0, y0), (x1, y1) in zip(P, P[1:]):
    for z in (-4.4, 4.4): face(b, [(x0, y0, z), (x1, y1, z), (x1, y1 + .8, z), (x0, y0 + .8, z)], GREEN2, (0, 0, z))
    b.quad((x0, y0 + .8, 4.4), (x1, y1 + .8, 4.4), (x1, y1 + .8, -4.4), (x0, y0 + .8, -4.4), '#8fb3a6'); b.quad((x0, y0, -4.4), (x1, y1, -4.4), (x1, y1, 4.4), (x0, y0, 4.4), WHITE)
    m = ((x0 + x1) / 2, (y0 + y1) / 2 - .1); [b.box(m[0] - 1.3, m[1] - .06, z - .15, m[0] + 1.3, m[1] + .1, z + .15, LAMPM) for z in (-2, 2)]
b.text('GANNET BRIDGE', 0, 7.55 - .3, 4.42, 1.05, WHITE, .1, res=2); b.box(-6.2, 6.7, 4.2, 6.2, 8.5, 4.41, GREEN3, ch=.06)
for x in (-5.1, 0, 5.1): b.box(x - .55, 5.55, 4.2, x + .55, 6.55, 4.5, IRON, ch=.06); b.beam((x, 6.5, 4.35), (x, 7.4, 4.3), .1, .1, IRON); b.tri((x - .32, 6.2, 4.52), (x, 5.8, 4.52), (x + .32, 6.2, 4.52), Mat('#57e08a', LAMP, 0, 1))
done(b, 2000, 3, .55, w=36, d=9)
# ---- fishing village --------------------------------------------------------------------------------------------------------------
def gable(b, x0, x1, z0, z1, y0, y1, m, wall=None, over=.5, t=.2, trim=WHITE):
    """Pitched roof with the ridge along z; `wall` closes the triangles."""
    c = (x0 + x1) / 2; k = (y1 - y0) / ((x1 - x0) / 2)
    for s, x, e in ((-1, x0 - over, x0), (1, x1 + over, x1)):
        y = y0 - over * k
        face(b, [(x, y + t, z1 + over), (x, y + t, z0 - over), (c, y1 + t, z0 - over), (c, y1 + t, z1 + over)], m, (0, 1, 0)); face(b, [(x, y, z1 + over), (x, y, z0 - over), (c, y1, z0 - over), (c, y1, z1 + over)], DWOOD, (0, -1, 0))
        for z, f in ((z1 + over, 1), (z0 - over, -1)): face(b, [(x, y, z), (c, y1, z), (c, y1 + t + .04, z), (x, y + t + .04, z)], trim, (0, 0, f))
        face(b, [(x, y, z1 + over), (x, y, z0 - over), (x, y + t, z0 - over), (x, y + t, z1 + over)], trim, (s, 0, 0))
    if wall:
        for z, f in ((z1, 1), (z0, -1)): face(b, [(x0, y0, z), (x1, y0, z), (c, y1, z)], wall, (0, 0, f))
def corners(b, x0, x1, z0, z1, y0, y1, m=WHITE, w=.16): [b.box(x - w, y0, z - w, x + w, y1, z + w, m, skip='tb') for x in (x0, x1) for z in (z0, z1)]
def chimney(b, x, z, y0, y1): b.box(x - .4, y0, z - .4, x + .4, y1, z + .4, GRAN[1]); b.box(x - .5, y1, z - .5, x + .5, y1 + .2, z + .5, GRAN[2]); b.cyl(x, z, y1 + .2, y1 + .7, .17, .14, 6, '#b5603f')
def door(W, u, v=0, m=ACC, w=1.0, h=2.1): W.box(u - w / 2 - .14, v, u + w / 2 + .14, v + h + .14, 0, .08, WHITE); W.quad(u - w / 2, v, u + w / 2, v + h, m, .1); W.quad(u - w * .3, v + h * .55, u + w * .3, v + h * .88, Mat(WHITE, WINDOW, .4, 2, 1), .11)
def lantern(b, x, y, z): b.box(x - .13, y, z - .13, x + .13, y + .32, z + .13, LAMPM); b.box(x - .18, y + .32, z - .18, x + .18, y + .4, z + .18, IRON)
def ring_float(b, x, y, z, r, m, f=1): b.tube([(x + math.cos(a) * r, y + math.sin(a) * r, z) for a in (2 * math.pi * k / 10 for k in range(11))], r * .3, m, 5)
def stilts(b, x0, x1, z0, z1, y, nx, nz):
    for i in range(nx):
        for j in range(nz): x, z = x0 + (x1 - x0) * i / (nx - 1), z0 + (z1 - z0) * j / (nz - 1); b.cyl(x, z, -5, y, .2, .17, 6, DWOOD, top=False); b.cyl(x, z, -1.2, .5, .215, .21, 6, '#3f4a3c', top=False)
    for j in range(nz): z = z0 + (z1 - z0) * j / (nz - 1); b.beam((x0, -.6, z), (x1, y - .3, z), .14, .14, DWOOD); b.beam((x0, y - .16, z), (x1, y - .16, z), .22, .26, DWOOD)
def pot(b, x, y, z, ry=0):   # lobster pot
    with b.at(x, y, z, ry=ry):
        P = [(math.cos(a) * .34, math.sin(a) * .42) for a in (math.pi * k / 5 for k in range(6))]
        for (x0, y0), (x1, y1) in zip(P, P[1:]): face(b, [(x0, y0, -.45), (x1, y1, -.45), (x1, y1, .45), (x0, y0, .45)], '#7d8f5a' if y0 + y1 > .5 else '#5f7350', (x0 + x1, y0 + y1, 0))
        for z1 in (-.45, 0, .45): [b.beam((x0, y0, z1), (x1, y1, z1), .05, .05, '#c08a4a', skip='e') for (x0, y0), (x1, y1) in zip(P, P[1:])]
        for f in (1, -1): b.poly([(p[0], p[1], .44 * f) for p in (P if f > 0 else P[::-1])], '#3f4a3c')
def buoy(b, x, y, z, m, r=.22): b.lathe([(.03, y - r * 1.1), (r * .8, y - r * .6), (r, y), (r * .6, y + r * .9), (.05, y + r * 1.3)], 8, m, x=x, z=z)
BUOY = ['#e0572f', '#f0b93a', WHITE, '#2f7fa0']

b = B('hut_a', 20)   # boat house on stilts: front +z over the water, deck at y = 0
stilts(b, -3.2, 3.2, -4.6, 5.4, 0, 3, 4); b.box(-3.6, -.12, -5, 3.6, .06, 6.6, WOOD); ws = block(b, -2.7, 2.7, -4.5, 3, .06, 2.9, BOARDT); gable(b, -2.7, 2.7, -4.5, 3, 2.9, 5.2, TIN, BOARDT); corners(b, -2.7, 2.7, -4.5, 3, .06, 2.9)
F = ws[0]; F.box(1.2, 0, 4.2, 2.5, 0, .08, WHITE); [F.quad(1.3 + i * 1.42, .05, 2.66 + i * 1.42, 2.4, ACC, .1) for i in (0, 1)]; [b.beam((-1.4 + i * 1.42 + .06, .2, 3.13), (-.04 + i * 1.42 - .06, 2.3, 3.13), .09, .04, WHITE) for i in (0, 1)]
[win(ws[i], u, 1.0, .9, 1.0) for i in (1, 3) for u in (1.6, 5)]; win(ws[2], 2.7, 1.0, 1.0, 1.0); b.beam((0, 4.6, 3), (0, 4.6, 4.9), .16, .2, DWOOD); b.beam((0, 4.5, 4.8), (0, 3.2, 4.8), .03, .03, IRON); b.box(-.1, 3.0, 4.7, .1, 3.2, 4.9, IRON)
for i, x in enumerate((-2.2, -1.85, 2.0, 2.3)): buoy(b, x, 1.55 + (i % 2) * .4, 3.24, BUOY[i % 4], .17)
ring_float(b, 2.35, 2.35, 3.14, .3, '#e0572f'); lantern(b, -.72, 2.55, 3.15); pot(b, 2.9, .06, 4.3, 20); pot(b, 2.8, .06, 5.4, -10); pot(b, 2.9, .5, 4.7, 80); b.box(-3.3, .06, 4, -2.5, .5, 5.2, '#4f7f8f'); [b.beam((-3.3, -2.5, 6.66 + s * .3 - .3), (-3.3, 1.0, 6.66 + s * .3 - .3), .07, .07, DWOOD) for s in (0, 2)]; [b.beam((-3.3, -2 + i * .45, 6.36), (-3.3, -2 + i * .45, 6.96), .05, .05, DWOOD) for i in range(7)]
for z in (4.4, 6.4): [b.box(x - .06, .06, z - .06, x + .06, 1.0, z + .06, WHITE) for x in (-3.5, 3.5)]
[b.beam((x, .95, 3.1), (x, .95, 6.5), .07, .07, WHITE) for x in (-3.5, 3.5)]; done(b, 900, 2, .6, slim=.05, w=7.2, d=11.6)

b = B('hut_b', 21)   # net loft: two floors, outside stair, hoist
stilts(b, -4.2, 4.2, -4.6, 4.8, 0, 4, 4); b.box(-4.8, -.12, -5, 4.8, .06, 6.2, WOOD); ws = block(b, -4, 4, -4.5, 3, .06, 5.2, BOARDT); gable(b, -4, 4, -4.5, 3, 5.2, 8.0, TIN, BOARDT); corners(b, -4, 4, -4.5, 3, .06, 5.2)
F = ws[0]; F.box(2.6, 0, 5.4, 2.6, 0, .08, WHITE); F.quad(2.7, .05, 5.3, 2.5, ACC, .1); [b.beam((-1.3 + i * .52, .1, 3.13), (-1.3 + i * .52, 2.5, 3.13), .04, .03, IRON) for i in range(6)]; [win(F, u, .9, 1.0, 1.1) for u in (1.2, 6.8)]; [win(F, u, 3.4, 1.0, 1.2) for u in (1.2, 6.8)]; F.box(3.2, 3.0, 4.8, 5.0, 0, .08, WHITE); F.quad(3.3, 3.1, 4.7, 4.9, ACC, .1)
[win(ws[i], u, v, 1.0, 1.2) for i in (1, 3) for u in (1.5, 3.75, 6) for v in (.95, 3.4)]; b.beam((0, 7.0, 3), (0, 7.0, 5.4), .2, .26, DWOOD); b.beam((0, 6.9, 5.2), (0, 3.7, 5.2), .035, .035, IRON); b.box(-.5, 2.9, 4.7, .5, 3.6, 5.7, '#c08a4a')
b.text('NETS', 0, 5.45, 3.05, .8, WHITE, .05, res=1); lantern(b, -1.7, 2.7, 3.15); chimney(b, 2.4, -2.5, 6.3, 8.4)
for i in range(5): buoy(b, -3.4 + i * .36, 2.55 - (i % 2) * .3, 3.24, BUOY[i % 4], .18)
for i in range(6): pot(b, 3.2 + (i % 2) * .8, .06 + (i // 4) * .42, 3.9 + (i % 4) * .55 + (i // 4) * .4, i * 23)
[b.box(x - .06, .06, z - .06, x + .06, 1.0, z + .06, WHITE) for x in (-4.7, 4.7) for z in (4, 6.1)]; b.beam((-4.7, .95, 3.2), (-4.7, .95, 6.1), .07, .07, WHITE); done(b, 1000, 2, .6, slim=.05, w=9.6, d=11.2)

def cottage(name, seed, w, d, h, rise, porch, dormer):
    """Clapboard house on a granite foot, gable to the street (+z)."""
    b = B(name, seed); x0, x1, z0, z1 = -w / 2, w / 2, -d / 2, d / 2; masonry_wall(b, x0 - .08, x1 + .08, z0 - .08, z1 + .08, -1.5, .6, 3, seed, lip=.04); ws = block(b, x0, x1, z0, z1, .6, h, BOARDT); gable(b, x0, x1, z0, z1, h, h + rise, TIN, BOARDT); corners(b, x0, x1, z0, z1, .6, h)
    F = ws[0]; door(F, w * .5 if porch else w * .27, 0); fl = [.9] if h < 4.5 else [.9, 3.6]
    for v in fl:
        for u in ((w * .2, w * .8) if porch or v > 1 else (w * .56, w * .82)): win(F, u, v, 1.05, 1.35)
        for i in (1, 3): [win(ws[i], d * q, v, 1.05, 1.35) for q in (.2, .5, .8)]
        [win(ws[2], w * q, v, 1.05, 1.35) for q in (.25, .72)]
    G = Wall(b, (x0, h, z1), (1, 0, 0), w); win(G, w / 2, rise * .16, .95, 1.1); b.box(-1.1 if porch else x0 + w * .27 - .9, -.8, z1, 1.1 if porch else x0 + w * .27 + .9, .6, z1 + 1.3, GRAN[1]); [b.box((0 if porch else x0 + w * .27) - .9, -.8, z1 + 1.3 + i * .3, (0 if porch else x0 + w * .27) + .9, .4 - i * .2, z1 + 1.6 + i * .3, GRAN[0]) for i in range(3)]
    if porch:
        [b.box(x - .08, .6, z1 + 1.12, x + .08, 3.0, z1 + 1.28, WHITE) for x in (-1.1, 1.1)]; face(b, [(-1.4, 2.95, z1 + 1.5), (1.4, 2.95, z1 + 1.5), (1.4, 3.6, z1), (-1.4, 3.6, z1)], TIN, (0, 1, 1)); face(b, [(-1.4, 2.88, z1 + 1.5), (1.4, 2.88, z1 + 1.5), (1.4, 3.5, z1), (-1.4, 3.5, z1)], WHITE, (0, -1, 0))
    if dormer:
        for s in (-1, 1):
            with b.at(s * w * .27, h + rise * .22, 0, ry=90 * s): D = block(b, -.9, .9, -1.0, .85, 0, 1.5, BOARDT); win(D[0], .9, .3, 1.0, 1.0); gable(b, -.9, .9, -1.0, .85, 1.5, 2.2, TIN, BOARDT, over=.22, t=.12)
    chimney(b, w * .16, -d * .22, h + rise * .3, h + rise + .9); lantern(b, x0 + w * (.5 if porch else .27) + .85, 2.7, z1 + .16)
    for i, (x, z) in enumerate(((x0 + .9, z1 + .5), (x1 - .8, z1 + .55))): b.box(x - .55, -.8, z - .25, x + .55, .42, z + .25, DWOOD); [b.blob(x + e * .3, .5, z, .26, .22, .22, Mat(['#d9577a', '#f0b93a', '#c98ab0'][(i + e) % 3], LEAF, 0, 4, 1), sub=1, seed=e) for e in (-1, 0, 1)]
    done(b, 1100, 2.2, .6, slim=.05, w=w + .4, d=d + 1.4)
cottage('fisher_a', 22, 7.2, 9.0, 3.5, 2.9, True, True); cottage('fisher_b', 23, 6.4, 8.4, 6.0, 2.6, False, False); cottage('fisher_c', 24, 9.0, 8.2, 3.4, 3.4, False, True)

b = B('arch_house', 25)   # harbour master's house over the street: clear width 2 x 7 m, height 5.4 m, road along z
masonry_wall(b, 7.0, 11.4, -4.2, 4.2, -2, 6.2, 8, 3); masonry_wall(b, -11.4, -7.0, -4.2, 4.2, -2, 6.2, 8, 7)
n = 10; A = [(-math.cos(math.pi * k / n) * 7.0, 4.0 + math.sin(math.pi * k / n) * 1.5) for k in range(n + 1)]
for (x0, y0), (x1, y1) in zip(A, A[1:]):
    for f in (1, -1): face(b, [(x0, y0, f * 4.2), (x1, y1, f * 4.2), (x1, 6.2, f * 4.2), (x0, 6.2, f * 4.2)], GRAN[1], (0, 0, f)); e = lambda x, y: (x * 1.0, y + .55); face(b, [(x0, y0, f * 4.35), (x1, y1, f * 4.35), (*e(x1, y1), f * 4.35), (*e(x0, y0), f * 4.35)], '#c4bcb4', (0, 0, f)); face(b, [(*e(x0, y0), f * 4.35), (*e(x1, y1), f * 4.35), (*e(x1, y1), f * 4.2), (*e(x0, y0), f * 4.2)], '#c4bcb4', (0, 1, 0))
    face(b, [(x0, y0, 4.35), (x1, y1, 4.35), (x1, y1, -4.35), (x0, y0, -4.35)], '#8f8a88', (0, -1, 0))
b.box(-11.7, 6.2, -4.6, 11.7, 6.55, 4.6, WHITE); ws = block(b, -11.2, 11.2, -4.1, 4.1, 6.55, 9.7, BOARDT); corners(b, -11.2, 11.2, -4.1, 4.1, 6.55, 9.7)
for i in (0, 2): [win(ws[i], u, 1.0, 1.1, 1.4) for u in (1.8, 4.6, 7.4, 15, 17.8, 20.6)]; ws[i].box(9.3, .6, 13.1, 2.9, 0, .5, WHITE); ws[i].quad(9.5, .95, 12.9, 2.7, Mat(WHITE, WINDOW, .7, 2, 3), .52)
for i in (1, 3): [win(ws[i], u, 1.0, 1.1, 1.4) for u in (2.2, 6)]
with b.at(ry=90): gable(b, -4.1, 4.1, -11.2, 11.2, 9.7, 12.6, TIN, BOARDT)
for f in (1, -1):
    with b.at(0, 9.6, f * 2.4, ry=0 if f > 0 else 180): D = block(b, -1.7, 1.7, -2, 1.9, 0, 2.2, BOARDT); D[0].box(.75, .45, 2.65, 2.35 - .2, 0, .06, WHITE); b.poly([(math.sin(a) * .8, 1.35 + math.cos(a) * .8, 1.98) for a in (-2 * math.pi * k / 16 for k in range(16))], Mat('#fff3d8', LAMP, 0, 0)); b.beam((0, 1.35, 2.0), (.0, 1.95, 2.0), .07, .03, IRON); b.beam((0, 1.35, 2.0), (.4, 1.1, 2.0), .07, .03, IRON); gable(b, -1.7, 1.7, -2, 1.9, 2.2, 3.6, TIN, BOARDT, over=.35)
    lantern(b, -7.6, 3.3, f * 4.5); lantern(b, 7.6, 3.3, f * 4.5)
chimney(b, -8, -1.5, 11, 13.6); chimney(b, 8, 1.5, 11, 13.6); b.cyl(0, 0, 12.6, 18.5, .09, .05, 6, WHITE); both(b, [(0, 17, 0), (0, 18.3, 0), (2.2, 18.1, 0), (1.7, 17.65, 0), (2.2, 17.2, 0)], Mat('#d9577a', FLAG, 0, 6)); done(b, 1600, 3, .6, w=23, d=9, hw=7.0)

b = B('fish_market', 26)   # open hall with stalls, front +z
b.box(-8, -.8, -3.5, 8, .15, 4, '#b3aba2'); [b.box(x - .16, .15, z - .16, x + .16, 3.6, z + .16, WHITE) for x in (-7.4, -2.5, 2.5, 7.4) for z in (-3, 3.4)]; ws = block(b, -7.7, 7.7, -3.3, -2.9, .15, 3.6, BOARDT)
with b.at(ry=90): gable(b, -3.6, 3.3, -7.7, 7.7, 3.6, 6.2, TIN, BOARDT, over=.8)
for i, x in enumerate((-5, 0, 5)):
    b.box(x - 1.7, .15, .8, x + 1.7, .95, 2.2, W1); b.box(x - 1.8, .95, .7, x + 1.8, 1.05, 2.3, WHITE); [b.box(x - 1.5 + k * 1.05, 1.05, .9, x - .6 + k * 1.05, 1.22, 2.1, ['#4f7f8f', '#c08a4a', '#b8c4c8'][(i + k) % 3]) for k in range(3)]; [b.blob(x - 1.2 + k * .5, 1.27, 1.2 + (k % 2) * .5, .22, .08, .09, '#c9d3d8' if k % 3 else '#d98a6a', sub=0, amp=0) for k in range(6)]; b.box(x - .4, 3.0, 1.2, x + .4, 3.12, 1.6, LAMPM)
b.text('FISH MARKET', 0, 3.75, 3.95, .8, WHITE, .06, res=1); done(b, 900, 2.5, .6, slim=.05, w=17, d=9)

b = B('net_rack', 27)   # nets drying on poles, 7 m along x
for x in (-3.4, 0, 3.4): b.beam((x, 0, -.7), (x, 2.7, 0), .11, .11, DWOOD); b.beam((x, 0, .7), (x, 2.7, 0), .11, .11, DWOOD)
b.beam((-3.7, 2.7, 0), (3.7, 2.7, 0), .11, .11, WOOD)
for i in range(12):
    x0, x1 = -3.3 + i * .55, -3.3 + (i + 1) * .55; y0, y1 = .7 + .35 * math.sin(i * 1.7), .7 + .35 * math.sin((i + 1) * 1.7); c = ['#4f7a78', '#5f8a80', '#46706f'][i % 3]
    for s in (1, -1): both(b, [(x0, 2.72, s * .06), (x1, 2.72, s * .06), (x1, y1, s * (.35 + .1 * math.sin(i * 2.3 + 1))), (x0, y0, s * (.35 + .1 * math.sin(i * 2.3)))], c)
for i in range(7): buoy(b, -3 + i, 2.5, .28, BUOY[i % 4], .13)
done(b, 260, 1.2, .5, w=7.6, d=1.8)
b = B('pots', 28); [pot(b, -1.1 + (i % 3) * .95 + (i // 6) * .3, (i // 6) * .43 if i < 12 else .86, -.5 + ((i // 3) % 2) * 1.0, (i * 37) % 24 - 12) for i in range(14)]; [buoy(b, 1.75 + (i % 2) * .3, .2 + (i // 4) * .2, -.6 + (i % 4) * .4, BUOY[i % 4], .2) for i in range(7)]; b.tube([(math.cos(a) * (.5 - a * .012) - 1.95, .07 + a * .012, math.sin(a) * (.5 - a * .012)) for a in (k * .6 for k in range(26))], .05, ROPE, 4); done(b, 220, 1, .6, w=4.4, d=2.2)
b = B('fish_crates', 29); r = random.Random(4)
for i in range(11):
    k = [0, 0, 0, 0, 1, 1, 1, 2, 2, 0, 0][i]; x = [-1.2, -.3, .6, 1.5, -1.0, -.1, .9, -.6, .4, -1.9, 2.0][i]; z = [0, .1, -.05, .05, 0, .05, 0, 0, .1, .9, .8][i]
    with b.at(x, k * .36, z, ry=r.uniform(-9, 9)): c = ['#4f7f8f', '#c9653f', '#d9c9a0', '#3f6b61'][i % 4]; b.box(-.42, 0, -.3, .42, .34, .3, c, skip='t'); b.quad((-.38, .26, .26), (.38, .26, .26), (.38, .26, -.26), (-.38, .26, -.26), '#c9d3d8' if i % 2 else '#8fa3ad')
done(b, 200, .8, .6, w=4.6, d=2)
def hull(b, S, m0, m1, deck, y=-.6):
    for (x0, w0, d0), (x1, w1, d1) in zip(S, S[1:]):
        for s in (1, -1):
            for ka, kb, t0, t1, m in ((.45, .86, 0, .5, m0), (.86, 1, .5, .86, m1), (1, 1.03, .86, 1, WHITE)):
                f = lambda x, w, d, k, t: (x, y + (d - y) * t, s * w * k); face(b, [f(x0, w0, d0, ka, t0), f(x1, w1, d1, ka, t0), f(x1, w1, d1, kb, t1), f(x0, w0, d0, kb, t1)], m, (0, 0, s))
        b.quad((x0, d0 - .25, w0), (x1, d1 - .25, w1), (x1, d1 - .25, -w1), (x0, d0 - .25, -w0), deck)
    x, w, d = S[0]; face(b, [(x, y, -w * .45), (x, y, w * .45), (x, (y + d) / 2, w * .86), (x, d, w), (x, d, -w), (x, (y + d) / 2, -w * .86)], m1, (-1, 0, 0))
b = B('trawler', 30)   # bow at +x
hull(b, [(-7, 2.0, 1.5), (-3, 2.5, 1.5), (2, 2.4, 1.8), (5, 1.5, 2.3), (7.6, .08, 2.9)], '#7a3b34', W1, '#b98f66', -1); ws = block(b, .2, 3.4, -1.5, 1.5, 1.3, 4.0, WHITE); b.box(-.1, 4.0, -1.8, 3.7, 4.2, 1.8, ACC); [ws[i].quad(.3, 1.5, ws[i].w - .3, 2.4, Mat(WHITE, WINDOW, .3, 1, 3), .02) for i in (0, 1, 2)]; b.cyl(1.0, 0, 4.2, 5.2, .32, .28, 8, ACC)
b.cyl(-1.2, 0, 1.3, 8.6, .13, .08, 6, WOOD); b.beam((-1.2, 2.6, 0), (-6.2, 6.6, 0), .12, .12, WOOD); b.beam((-1.2, 8.3, 0), (-6.2, 6.6, 0), .03, .03, IRON); b.beam((-1.2, 8.3, 0), (7.2, 3.1, 0), .03, .03, IRON); b.beam((-6.6, 1.3, -1.6), (-6.6, 4.3, -1.6), .14, .14, WHITE); b.beam((-6.6, 1.3, 1.6), (-6.6, 4.3, 1.6), .14, .14, WHITE); b.beam((-6.6, 4.3, -1.6), (-6.6, 4.3, 1.6), .14, .14, WHITE)
both(b, [(-6.55, 4.2, -1.4), (-6.55, 4.2, 1.4), (-5.4, 1.6, 1.0), (-5.4, 1.6, -1.0)], '#4f7a78'); [ring_float(b, x, 1.5, 2.66 if x < 0 else 2.5, .3, IRON) for x in (-4, -1, 1.6)]; b.box(-.4, 5.4, -.12, -.1, 5.7, .12, LAMPM) if 0 else b.box(-1.35, 6.4, -.15, -1.05, 6.75, .15, LAMPM); [pot(b, -3.4 + i * .8, 1.25, -1 + (i % 2) * 1.6, i * 30) for i in range(4)]; done(b, 1500, 2, .5, slim=.04)
b = B('rowboat', 31); hull(b, [(-1.9, .55, .38), (-.6, .78, .36), (.8, .7, .42), (2.1, .05, .62)], '#6d4a35', W1, '#c9a27a', -.25); [b.box(x - .13, .22, -.62, x + .13, .3, .62, WOOD) for x in (-1, .2)]; [b.beam((-1.2, .42, s * .35), (1.4, .45, s * .5), .05, .05, ROPE) for s in (-1, 1)]; done(b, 500, 1, .4)
b = B('quay', 32)   # 8 m of harbour wall along x; top at y = 0, water side +z
W = Wall(b, (-4, -5, 0), (1, 0, 0), 8); masonry(W, 5, 6, 5, lip=.06); b.box(-4, -.28, -1.2, 4, .06, .12, '#bdb5ad', skip='lr'); b.quad((-4, .0, -1.2), (4, 0, -1.2), (4, 0, -9), (-4, 0, -9), '#a59d96'); b.cyl(2.2, -.55, .06, .5, .17, .14, 8, IRON); b.cyl(2.2, -.55, .5, .66, .27, .24, 8, IRON); [b.beam((x, -4, .16), (x, .3, .16), .06, .06, IRON) for x in (-2.3, -1.8)]; [b.beam((-2.3, -3.6 + i * .42, .16), (-1.8, -3.6 + i * .42, .16), .045, .045, IRON) for i in range(9)]
[ring_float(b, x, -1.2, .16, .36, '#23262d') for x in (.4, 3.4)]; b.box(-3.9, -4, 0, -3.6, -.3, .3, DWOOD); done(b, 700, 1.5, .5, shadow=0)
b = B('landing', 46); W = Wall(b, (-8, -5, 0), (1, 0, 0), 16); masonry(W, 4.7, 6, 15, lip=.06); b.box(-8, -.34, -.4, 8, 0, .16, '#c4bcb4'); [b.box(x - .3, -5, 0, x + .3, -.4, .34, DWOOD) for x in (-7.4, -2.5, 2.5, 7.4)]; done(b, 700, 1.5, .5, shadow=0)   # stone face under the far end of the jump
b = B('jetty_bent', 33)   # piles under a jetty, 1 = deck height above them at y = 0; made 7 m wide
for s in (-1, 1): b.beam((s * 3.9, -7, 0), (s * 3.4, 1.0, 0), .36, .36, DWOOD); b.cyl(s * 3.4, 0, 1.0, 1.12, .25, .2, 7, WHITE); b.tube([(s * 3.75, -3.4, 0), (s * 3.6, -1.9, 0)], .24, '#46563f', 7)
b.box(-3.9, -1.2, -.2, 3.9, -.8, .2, DWOOD); b.beam((-3.7, -4, 0), (3.6, -1.1, 0), .16, .16, DWOOD); done(b, 700, 1.5, .4)
b = B('jetty_lamp', 34); b.cyl(0, 0, 0, 3.2, .1, .08, 6, WHITE); b.beam((0, 3.1, 0), (0, 3.1, .5), .06, .06, IRON); lantern(b, 0, 2.68, .5); done(b, 700, 1, .3, lz=.5)

# ---- causeway and lifting bridge ---------------------------------------------------------------------------------------------------
ROCK = ['#73717b', '#84818a', '#676570', '#8e8a94']
for nm, sz, seed in (('rock_sea_a', (1.5, .9, 1.2), 61), ('rock_sea_b', (2.6, 1.7, 2.1), 62), ('rock_sea_c', (4.4, 3.4, 3.4), 63)): b = B(nm, seed); chisel(b, sz, seed * 3, ROCK, 14, .06); (chisel(b, (sz[0] * .5, sz[1] * .55, sz[2] * .5), seed * 5, ROCK, 11, .08, x=sz[0] * 1.1, z=sz[2] * .5) if nm != 'rock_sea_c' else None); b.meta = {'view': 420 if sz[0] < 2 else 900, 'lod': 45}; kit.add(b, slim=.03 * sz[0], dist=1.6, strength=.7)
b = B('sea_stack', 64); SOFT = ['#77757f', '#82808a', '#6d6b76']   # tall rocks standing in the surf
for sz, sd, x, z, y in (((8.5, 9, 7), 170, 0, 0, -5), ((6, 9.5, 5), 171, .8, -.3, 8), ((3.4, 8, 3.2), 172, -8.5, 2, -4), ((2.4, 4.5, 2.6), 175, 8.4, 3.5, -3)): chisel(b, sz, sd, SOFT, 16, .05, y0=y, sink=.05, x=x, z=z)
done(b, 4000, 5, .7)
b = B('tide_post', 35); [b.cyl(0, 0, -.5 + i * .55, .05 + i * .55, .12, .12, 7, '#d9577a' if i % 2 else WHITE, top=i == 5) for i in range(6)]; b.box(-.1, 2.8, -.1, .1, 3.0, .1, Mat('#ffb03a', LAMP)); done(b, 500, 1, .3)
b = B('nav_buoy', 36); b.lathe([(.9, -.5), (1.3, 0), (1.3, .5), (.9, .8), (.05, .85)], 12, ACC); [b.beam((math.cos(a) * .8, .8, math.sin(a) * .8), (math.cos(a) * .25, 3.6, math.sin(a) * .25), .09, .09, ACC) for a in (i * math.pi / 2 for i in range(4))]; b.cyl(0, 0, 3.5, 3.7, .4, .4, 8, ACC); b.cyl(0, 0, 3.7, 4.1, .16, .12, 7, Mat('#ffffff', BLINK, .3)); done(b, 1200, 1, .4)

b = B('lift_gate', 37)   # stands on the shore end of the lifting bridge: portal over the road, balance beams with weights (behind, +z), clear 2 x 7.6 m
for s in (-1, 1):
    masonry_wall(b, s * 9.3 - 1.7, s * 9.3 + 1.7, -2.6, 3.2, -6, 1.2, 6, 50 + s) ; b.box(s * 8.9 - .45, 1.2, -.5, s * 8.9 + .45, 10.4, .5, W1, ch=.08); b.beam((s * 8.9, 1.4, 3), (s * 8.9, 7.4, .3), .4, .4, W1); W = Wall(b, (s * 8.9 - .4, 1.2, .52), (1, 0, 0), .8); [W.quad(.08, 1 + i * 2.2, .72, 2.1 + i * 2.2, ACC, .01) for i in range(4)]
    # balance beam: tilted, the chain end over the gap (-z)
    b.beam((s * 8.9, 8.6, 9.2), (s * 8.9, 13.4, -9.4), .5, .8, W1); b.beam((s * 8.9, 13.2, -9.2), (s * 8.5, 3.4, -11.4), .1, .1, IRON); b.box(s * 8.9 - .7, 6.9, 7.6, s * 8.9 + .7, 9.1, 10.2, GRAN[2], ch=.12); b.box(s * 8.9 - .25, 10.4, -1.1, s * 8.9 + .25, 11.6, 1.1, IRON, ch=.08)
b.box(-9.4, 9.0, -.55, 9.4, 10.3, .55, W1, ch=.08); [face(b, [(-7 + i * 2, 9.15, f * .57), (-6 + i * 2, 9.15, f * .57), (-5.3 + i * 2, 10.15, f * .57), (-6.3 + i * 2, 10.15, f * .57)], ACC, (0, 0, f)) for i in range(7) for f in (1, -1)]; b.beam((-8.9, 13.2, -8.8), (8.9, 13.2, -8.8), .4, .5, W1); b.beam((-8.9, 8.9, 8.2), (8.9, 8.9, 8.2), .4, .5, W1)
[b.beam((s * 8.4, 9.0, 0), (s * 6.6, 9.0 - .01, 0), .3, .3, W1) for s in (-1, 1)]; [b.beam((s * 8.6, 7.2, 0), (s * 6.8, 9.05, 0), .28, .28, W1) for s in (-1, 1)]; [b.box(s * 5.6 - .35, 8.2, .5, s * 5.6 + .35, 8.9, .8, IRON) for s in (-1, 1)]; [b.box(s * 5.6 - .22, 8.33, .8, s * 5.6 + .22, 8.77, .86, RED) for s in (-1, 1)]; [lantern(b, s * 7.9, 5.2, .5) for s in (-1, 1)]; done(b, 2500, 3, .55, w=22, d=12)
b = B('lift_cabin', 38); masonry_wall(b, -2.4, 2.4, -2.4, 2.4, -5, 3.0, 6, 55); ws = block(b, -2.1, 2.1, -2.1, 2.1, 3.0, 5.8, BOARDT); [W.quad(.3, .9, 3.9, 2.4, Mat(WHITE, WINDOW, .6 + i * .05, 0, 3), .03) for i, W in enumerate(ws)]; corners(b, -2.1, 2.1, -2.1, 2.1, 3.0, 5.8)
for a in range(4):
    with b.at(ry=90 * a): face(b, [(-2.7, 5.7, 2.7), (2.7, 5.7, 2.7), (0, 7.6, 0)], TIN, (0, 1, 1))
b.box(-.3, 7.4, -.3, .3, 8.2, .3, RED); b.box(-2.9, 2.8, -2.9, 2.9, 3.0, 2.9, WHITE); done(b, 1500, 2, .6, w=5.8, d=5.8)
b = B('boom', 39); b.box(-.35, 0, -.35, .35, 1.3, .35, W1, ch=.06)   # raised barrier: arm 7 m
with b.at(0, 1.1, 0, rz=-22): [b.box(-.09, i * .95, -.06, .09, (i + 1) * .95, .06, '#d8372a' if i % 2 else WHITE) for i in range(8)]; b.box(-.2, -1.1, -.2, .2, -.3, .2, IRON)
b.box(-.12, 1.3, .1, .12, 1.55, .34, RED); done(b, 600, 1, .4)

# ---- the old battery --------------------------------------------------------------------------------------------------------------
b = B('bat_wall', 40)   # 12 m along x, outside +z: leaning foot, string course, parapet with gun ports
W = Wall(b, (-6, 1.6, 1.5), (1, 0, 0), 12); masonry(W, 5.0, 6, 71, lip=.07); r = random.Random(9)
for i in range(6): x0, x1 = -6 + i * 2, -4 + i * 2; face(b, [(x0, -6, 3.9), (x1, -6, 3.9), (x1, 1.6, 1.5), (x0, 1.6, 1.5)], shade(GRAN[i * 3 % 4], .94), (0, .3, 1))
b.box(-6, 6.3, -1.5, 6, 6.75, 1.75, '#b8b2ae', skip='lr'); [b.box(x0, 6.75, .3, x1, 8.2, 1.5, GRAN[1], skip='b') for x0, x1 in ((-6, -4.2), (-3.0, 3.0), (4.2, 6))]; [b.box(x0 - .05, 8.2, .2, x1 + .05, 8.4, 1.6, '#c4bcb4', skip='') for x0, x1 in ((-6, -4.2), (-3.0, 3.0), (4.2, 6))]; W = Wall(b, (6, -6, -1.5), (-1, 0, 0), 12); masonry(W, 12.3, 9, 72, lip=.05); done(b, 1800, 2.5, .6, slim=.1, w=12, d=4, len=12)
b = B('bat_tower', 41)   # round corner tower with a small lookout
n = 16
for j in range(12):
    y0, y1 = -6 + j * 1.35, -6 + (j + 1) * 1.35; r0, r1 = (6.2 - min(1, (y0 + 6) / 8) * 1.2, 6.2 - min(1, (y1 + 6) / 8) * 1.2)
    for i in range(n): a0, a1 = 2 * math.pi * (i + .5 * (j % 2)) / n, 2 * math.pi * (i + 1 + .5 * (j % 2)) / n; face(b, [(math.sin(a0) * r0, y0, math.cos(a0) * r0), (math.sin(a1) * r0, y0, math.cos(a1) * r0), (math.sin(a1) * r1, y1, math.cos(a1) * r1), (math.sin(a0) * r1, y1, math.cos(a0) * r1)], shade(GRAN[(i * 7 + j * 3) % 4], 1 + .04 * ((i + j) % 3 - 1)), (math.sin((a0 + a1) / 2), 0, math.cos((a0 + a1) / 2)))
b.lathe([(5.0, 10.2), (5.6, 10.5), (5.6, 11.0), (5.2, 11.0), (5.2, 12.2), (4.6, 12.2), (4.6, 11.0), (.1, 11.0)], n, '#b8b2ae', smooth=False); b.lathe([(1.9, 11), (1.9, 13.8), (2.4, 13.8), (.1, 16.2)], 10, GRAN[1], smooth=False); [b.box(math.sin(a) * 1.75 - .28, 12, math.cos(a) * 1.75 - .28, math.sin(a) * 1.75 + .28, 13.2, math.cos(a) * 1.75 + .28, GLOW) for a in (0, 1.57, 3.14, 4.71)]; b.cyl(0, 0, 16, 21, .08, .05, 6, WHITE); both(b, [(0, 19.4, 0), (0, 20.9, 0), (2.8, 20.6, 0), (2.2, 20.15, 0), (2.8, 19.6, 0)], Mat('#ffffff', FLAG, 0, 7)); done(b, 2500, 3, .6, slim=.08, w=12, d=12)
b = B('bat_gate', 42)   # gatehouse: road along z, clear 2 x 6.6 m, 6.4 m high; outside +z
hw, H, D = 6.6, 6.4, 5.5; n = 12; A = [(-hw, -2)] + [(-math.cos(math.pi * k / n) * hw, 3.6 + math.sin(math.pi * k / n) * 2.8) for k in range(n + 1)] + [(hw, -2)]
for s in (-1, 1):
    for f in (1, -1): W = Wall(b, (s * 9.8 - 3.2 if f > 0 else s * 9.8 + 3.2, -2, f * D), (f, 0, 0), 6.4); masonry(W, 12, 10, 80 + s * 2 + f, lip=.08)
    W = Wall(b, (s * 13, -2, D * s), (0, 0, -s), D * 2); masonry(W, 12, 10, 90 + s); [b.box(s * 9.8 - .5, 1.0, f * D - .1, s * 9.8 + .5, 3.6, f * D + .14, '#c4bcb4') for f in (1, -1)]; [b.box(s * 9.8 - .3, 1.3, f * D - .1, s * 9.8 + .3, 3.3, f * D + .16, '#2b2a33') for f in (1, -1)]
for k, ((x0, y0), (x1, y1)) in enumerate(zip(A, A[1:])):
    face(b, [(x0, y0, D), (x1, y1, D), (x1, y1, -D), (x0, y0, -D)], shade(GRAN[k % 4], .8), (-(x0 + x1), 4 - y0 - y1, 0) if k in (0, n + 1) else (-(x0 + x1), 7.2 - (y0 + y1) - 3, 0))
    if k in (0, n + 1): continue
    for f in (1, -1):
        face(b, [(x0, y0, f * D), (x1, y1, f * D), (x1, 10, f * D), (x0, 10, f * D)], shade(GRAN[(k * 3) % 4], 1.0 + .04 * (k % 2)), (0, 0, f)); e = lambda x, y: (x * 1.14, 3.6 + (y - 3.6) * 1.32); q = shade('#c4bcb4', 1 - .1 * (k % 2)); face(b, [(x0, y0, f * (D + .22)), (x1, y1, f * (D + .22)), (*e(x1, y1), f * (D + .22)), (*e(x0, y0), f * (D + .22))], q, (0, 0, f)); face(b, [(*e(x0, y0), f * (D + .22)), (*e(x1, y1), f * (D + .22)), (*e(x1, y1), f * D), (*e(x0, y0), f * D)], q, (x0 + x1, 2, 0)); face(b, [(x0, y0, f * (D + .22)), (x1, y1, f * (D + .22)), (x1, y1, f * D), (x0, y0, f * D)], q, (-(x0 + x1), -2, 0))
b.box(-13.3, 10, -D - .35, 13.3, 10.5, D + .35, '#b8b2ae')
for f in (1, -1): [b.box(-13 + i * 3.25, 10.5, f * (D - .5) - .5, -11.2 + i * 3.25, 12, f * (D - .5) + .5, GRAN[i % 4]) for i in range(8)]; b.box(-1.7, 8.0, f * (D + .1) - .2, 1.7, 9.7, f * (D + .1) + .25, '#c4bcb4', ch=.12); b.text('1794', 0, 8.45, D + .36, 1.1, IRON, .04, res=1) if f > 0 else None; [lantern(b, s * 7.3, 3.4, f * (D + .45)) for s in (-1, 1)]
for z in (-2.5, 2.5): b.box(-.45, 6.05, z - .45, .45, 6.25, z + .45, LAMPM)
for s in (-1, 1): b.cyl(s * 11.5, 0, 10.5, 18, .1, .06, 6, WHITE); both(b, [(s * 11.5, 16, 0), (s * 11.5, 17.8, 0), (s * 11.5 + 3, 17.5, 0), (s * 11.5 + 2.4, 16.9, 0), (s * 11.5 + 3, 16.2, 0)], Mat('#ffffff', FLAG, 0, 7))
done(b, 2500, 3, .6, slim=.1, w=27, d=12, hw=hw)
b = B('casemates', 43)   # vaulted store rooms inside, 20 m along x, front +z
ws = walls(b, 20, 7, -1.5); masonry(ws[1], 7, 5, 1); masonry(ws[3], 7, 5, 2); masonry(ws[2], 7, 5, 3); F = ws[0]; F.quad(0, 0, 20, 7, GRAN[1])
for i in range(5):
    u = 2 + i * 4; arc = [(u - 1.3, 1.5)] + [(u - math.cos(math.pi * k / 8) * 1.3, 3.7 + math.sin(math.pi * k / 8) * 1.2) for k in range(9)] + [(u + 1.3, 1.5)]; b.poly([F.p(x, y, .04) for x, y in arc][::-1], '#2f2d38'); [face(b, [F.p(x0, y0, .16), F.p(x1, y1, .16), F.p(u + (x1 - u) * 1.22, 3.7 + (y1 - 3.7) * 1.22 if y1 > 3.7 else y1, .16), F.p(u + (x0 - u) * 1.22, 3.7 + (y0 - 3.7) * 1.22 if y0 > 3.7 else y0, .16)], '#c4bcb4', (0, 0, 1)) for (x0, y0), (x1, y1) in zip(arc, arc[1:])]
    (F.quad(u - 1.2, 1.5, u + 1.2, 3.7, BOARDA, .06) if i % 2 == 0 else F.quad(u - 1.0, 1.9, u + 1.0, 3.6, GLOW, .06)); F.box(u + 1.85, 0, u + 2.15, 6.6, 0, .35, GRAN[2]) if i < 4 else None
b.box(-10.3, 5.5, -3.8, 10.3, 5.9, 3.9, '#b8b2ae', top='#93a45c'); [b.box(-10 + i * 2.6, 5.9, 3.0, -8.4 + i * 2.6, 6.8, 3.7, GRAN[i % 4]) for i in range(8)]; done(b, 1200, 2.5, .6, slim=.08, w=20.6, d=8)
b = B('cannon', 44); b.box(-.75, .2, -1.3, .75, .7, 1.3, DWOOD, ch=.08); [b.tube([(x, .35, z), (x + .18 * (1 if x > 0 else -1), .35, z)], .35, IRON, 9, caps=True) for x in (-.75, .75) for z in (-.8, .8)]; [b.box(x - .1, .7, -.9, x + .1, 1.15, .7, DWOOD) for x in (-.5, .5)]; b.tube([(0, 1.05, -1.5), (0, 1.1, -1.35), (0, 1.15, -.4), (0, 1.35, 2.0), (0, 1.36, 2.2)], [.2, .42, .4, .27, .33], '#3c4048', 10, caps=True); [b.blob(1.5 + (i % 3) * .34 + (i // 6) * .17, .17 + (i // 6) * .27, -.6 + ((i // 3) % 2) * .34, .17, .17, .17, IRON, sub=1, amp=0) for i in range(9)]; done(b, 300, 1, .6, w=3, d=4)
b = B('beacon', 45)   # the islands' light: granite, eight-sided, dark lantern
prof = [(6.5, -4), (6.0, .4), (5.0, .4), (4.7, 1.6)]
b.lathe(prof, 8, GRAN[2], smooth=False)
for j in range(14):
    y0, y1 = 1.6 + j * 1.75, 1.6 + (j + 1) * 1.75; r0, r1 = 4.5 - j * .13, 4.5 - (j + 1) * .13
    for i in range(8): a0, a1 = 2 * math.pi * i / 8, 2 * math.pi * (i + 1) / 8; face(b, [(math.sin(a0) * r0, y0, math.cos(a0) * r0), (math.sin(a1) * r0, y0, math.cos(a1) * r0), (math.sin(a1) * r1, y1, math.cos(a1) * r1), (math.sin(a0) * r1, y1, math.cos(a0) * r1)], (mix('#e9e2d8', GRAN[(i + j) % 4], .18 if j not in (5, 10) else .9)), (math.sin((a0 + a1) / 2), 0, math.cos((a0 + a1) / 2)))
b.lathe([(2.68, 26.1), (3.9, 27.0), (3.9, 27.5), (2.2, 27.5)], 8, '#b8b2ae', smooth=False); [b.beam((math.sin(a) * 3.7, 27.5, math.cos(a) * 3.7), (math.sin(a) * 3.7, 28.6, math.cos(a) * 3.7), .07, .07, IRON) for a in (k * math.pi / 8 for k in range(16))]; b.lathe([(3.66, 28.55), (3.76, 28.55), (3.76, 28.66), (3.66, 28.66)], 16, IRON)
b.lathe([(1.9, 27.5), (1.9, 28.3)], 8, IRON, smooth=False); b.lathe([(1.7, 28.3), (1.7, 31.2)], 8, Mat('#fff0c0', LAMP, 0, 1), smooth=False); [b.beam((math.sin(a) * 1.85, 28.3, math.cos(a) * 1.85), (math.sin(a) * 1.85, 31.2, math.cos(a) * 1.85), .12, .12, IRON) for a in (k * math.pi / 4 for k in range(8))]; b.lathe([(2.4, 31.2), (2.4, 31.5), (1.3, 32.8), (.4, 33.5), (.45, 34.1), (.05, 34.6)], 8, '#34474a', smooth=False)
F = Wall(b, (-.7, .4, 4.4), (1, 0, 0), 1.4); F.box(-.3, 0, 1.7, 3.2, -.6, .4, '#c4bcb4'); F.quad(.1, 0, 1.3, 2.7, '#d9577a', .42)
for y in (8, 15, 22): r1 = 4.5 - (y - 1.6) / 1.75 * .13; W = Wall(b, (-.5, y, r1 * .925 + .02), (1, 0, 0), 1); W.box(-.15, -.15, 1.15, 1.75, -.3, .1, '#c4bcb4'); W.quad(0, 0, 1, 1.6, Mat(WHITE, WINDOW, .4, 2, 1), .11)
b.lathe([(9, -4), (9, .4), (6, .42)], 16, GRAN[3]); done(b, 5000, 3, .5, slim=.06, w=18, d=18, ly=29.7)

# ---- heath ------------------------------------------------------------------------------------------------------------------------
PINE = ('#33553f', '#4f7a4c', '#8a9f5a')
for nm, seed, h, k in (('pine_bent_a', 51, 7.5, 1), ('pine_bent_b', 52, 5.6, .85), ('pine_bent_c', 53, 9.5, 1.15)):   # shaped by the west wind: everything leans to +x
    for lod in (0, 1):
        b = B(nm + ('_far' if lod else ''), seed); X = lambda y: h * .42 * (y / h) ** 1.7
        b.tube([(0, -.6, 0), (X(h * .2), h * .2, .1), (X(h * .5), h * .5, -.15), (X(h * .85), h * .85, .1)], [h * .055, h * .042, h * .03, h * .015], '#8a6a58', 5 if lod else 8)
        L = [(.95, .92, .0, 1.5), (.65, .74, .9, 1.25), (.7, .7, -1.0, 1.2), (1.5, .84, .45, 1.25), (1.9, .72, -.5, 1.0), (.1, .60, .3, .85)]
        for i, (dx, y, z, r) in enumerate(L):
            p = V3((X(h * y) + (dx - .5) * h * .27, h * y, z * h * .2)); b.tube([(X(h * y * .8), h * y * .8, 0), p], [h * .018, h * .008], '#7a5f50', 4) if not lod else None
            clump(b, p, r * k * h / 7.5 * 1.05, (X(h * .8), h * .7, 0), PINE, leaves=12 if lod else 40, sub=0 if lod else 1, ls=.42, squash=.42, sway=50, seed=i + seed)
        b.meta = {'lod': 60, 'view': 1100}; kit.add(b, dist=2, strength=.45)
def tufts(name, seed, n, r, h, cols, view, top=None):
    b = B(name, seed); g = b.rng
    for i in range(n):
        a, d = i * 2.4, r * math.sqrt((i + .5) / n); x, z = math.cos(a) * d, math.sin(a) * d; hh = h * g.uniform(.7, 1.15) * (1 - .35 * d / r)
        for q in range(3): c = g.uniform(0, 3.14); w = g.uniform(.12, .2) * (1 + h); dx, dz = math.cos(c) * w, math.sin(c) * w; lx, lz = g.uniform(-.1, .1), g.uniform(-.1, .1); two(b, [(x - dx, 0, z - dz), (x + dx, 0, z + dz), (x + dx * .7 + lx, hh, z + dz * .7 + lz), (x - dx * .7 + lx, hh * .86, z - dz * .7 + lz)], leafm(cols[(i + q) % len(cols)], 24), [V3((x * .4, 1, z * .4)).normalized()] * 4)
    b.meta = {'view': view, 'shadow': 0}; kit.add(b, dist=.5, strength=.4)
tufts('heather', 54, 26, 1.1, .42, ['#a8648c', '#8f5480', '#c07fa0', '#6f7f52'], 150); tufts('moor_grass', 55, 20, .9, .75, ['#b8a75c', '#a39a55', '#8f944f'], 130)
b = B('gorse', 56); [b.blob(x, y, z, r, r * .8, r, Mat(c, LEAF, 0, 8, 1), sub=1, amp=.25, freq=2.5, seed=i, nc=(x, y - r * .5, z)) for i, (x, y, z, r, c) in enumerate(((0, .5, 0, .85, '#5f7a3f'), (.8, .4, .3, .6, '#6f8a45'), (-.7, .35, .35, .6, '#567038')))]; g = b.rng
for i in range(70): a = g.uniform(0, 6.28); e = g.uniform(.1, 1.4); q = [(0, .5, 0, .85), (.8, .4, .3, .6), (-.7, .35, .35, .6)][i % 3]; n = V3((math.cos(a) * math.cos(e), math.sin(e), math.sin(a) * math.cos(e))); p = V3(q[:3]) + V3((n.x * q[3], n.y * q[3] * .8, n.z * q[3])) * 1.03; t = n.orthogonal().normalized() * .1; w = n.cross(t); two(b, [p - t, p - w, p + t, p + w], leafm('#f0c23a' if i % 4 else '#ffdf6a', 8), [n] * 4)
b.meta = {'view': 260}; kit.add(b, dist=1, strength=.5)
b = B('stone_wall', 57); r = random.Random(12)   # dry stone, 6 m along x
for f in (1, -1):
    for j in range(4):
        x = -3 - r.uniform(0, .3)
        while x < 3: w = r.uniform(.35, .75); y = j * .25; z = f * (.34 - j * .035); b.box(max(-3, x) + .015, y, z - .1 * f, min(3, x + w) - .015, y + .235, z + f * r.uniform(0, .05), shade(GRAN[r.randrange(4)], r.uniform(.9, 1.1)), skip='b' + ('k' if f > 0 else 'f')); x += w
b.box(-3, -.4, -.25, 3, .95, .25, '#4f4d56', skip='b'); x = -3
while x < 2.95: w = r.uniform(.2, .34); b.box(x, .96, -.3, min(3, x + w - .02), .96 + r.uniform(.22, .32), .3, shade(GRAN[r.randrange(4)], r.uniform(.95, 1.12)), skip='b'); x += w
b.meta = {'view': 330, 'lod': 45, 'len': 6, 'w': 6, 'd': .8}; kit.add(b, slim=.035, dist=.8, strength=.6)
b = B('sheep', 58); b.blob(0, .72, 0, .62, .44, .42, '#ece5d8', sub=1, amp=.12, freq=3); b.blob(.66, .92, 0, .24, .2, .16, '#4a4348', sub=1, amp=.05); [b.beam((x, .5, z), (x, 0, z), .1, .1, '#4a4348') for x in (-.32, .32) for z in (-.18, .18)]; [b.blob(.62, 1.02, s * .2, .06, .04, .12, '#4a4348', sub=0, amp=0) for s in (-1, 1)]; done(b, 260, .6, .5, w=1.6, d=1)
b = B('croft', 59)   # low stone cottage with a turf roof
masonry_wall(b, -5.5, 5.5, -2.8, 2.8, -1.5, 2.5, 6, 33, lip=.06)
with b.at(ry=90): gable(b, -2.8, 2.8, -5.5, 5.5, 2.5, 5.0, Mat('#8a8a4c', LEAF, 0, 0, 1), GRAN[1], over=.45, t=.32, trim='#7a6a48')
F = Wall(b, (-5.5, 0, 2.86), (1, 0, 0), 11); door(F, 5.5, 0); [win(F, u, .8, .9, 1.0) for u in (2.2, 8.8)]; K = Wall(b, (5.5, 0, -2.86), (-1, 0, 0), 11); [win(K, u, .8, .9, 1.0) for u in (3, 8)]; [chimney(b, s * 4.9, 0, 3.8, 5.9) for s in (-1, 1)]; lantern(b, .95, 2.1, 3.0); done(b, 1000, 2, .6, slim=.05, w=11.5, d=6.6)
b = B('standing_stone', 60); chisel(b, (.75, 2.1, .5), 221, GRAN, 9, .08); done(b, 900, 1.5, .6, w=1.6, d=1.2)
b = B('bay_letters', 61)   # the name of the bay in letters as tall as a van, on a planted wall; faces +z, 25 x 4 m
masonry_wall(b, -12.4, 12.4, -1.5, 1.7, -.3, .85, 2, 70); b.box(-12.6, .85, -1.7, 12.6, 1.02, 1.9, '#cfc8bd', ch=.04)
b.text('SOLARA BAY', 0, 1.1, -.35, 3.75, Mat('#ffffff', TINT), .75, res=2, sx=.98); b.text('SOLARA BAY', 0, 1.1, .36, 3.75, Mat('#ffffff', ACCENT), .1, res=2, sx=.98)
g = b.rng
for i in range(46): x = -12 + 24 * (i + .5) / 46; b.blob(x, 1.08, 1.45 + .12 * math.sin(i * 2.3), .34, .30, .30, Mat(['#5f8a45', '#6f9a4c', '#557d42'][i % 3], LEAF, 0, 10, 1), sub=1, amp=.2, seed=i); [b.blob(x + g.uniform(-.25, .25), 1.32 + g.uniform(-.06, .06), 1.5 + g.uniform(-.2, .3), .09, .08, .09, Mat(['#e8709a', '#f6c3d2', '#ffd070'][(i + k) % 3], LEAF, 0, 10, 1), sub=0, amp=0) for k in range(4)]
[b.box(x - .2, .9, 1.95, x + .2, 1.0, 2.15, LAMPM) for x in (-9, -4.5, 0, 4.5, 9)]
done(b, 1500, 2, .5, slim=.02, w=25.4, d=4.4, h=5)

b = B('bridge_hall', 62)   # pavilion at the bridgehead: glass hall under a roof that sweeps up like a sail, cafe terrace in front; 36 x 16, front +z
def roof(x): t = (x + 19) / 38; return 5.0 + 4.6 * t ** 1.7 - 1.0 * math.sin(math.pi * t)
X = [-19 + 38 * i / 16 for i in range(17)]
for x0, x1 in zip(X, X[1:]):
    y0, y1 = roof(x0), roof(x1); b.quad((x0, y0 + .4, 9.6), (x1, y1 + .4, 9.6), (x1, y1 + .4, -8.4), (x0, y0 + .4, -8.4), Mat('#ffffff', TINT)); b.quad((x0, y0, -8.4), (x1, y1, -8.4), (x1, y1, 9.6), (x0, y0, 9.6), '#e2c39a')
    for z, d in ((9.6, 1), (-8.4, -1)): face(b, [(x0, y0, z), (x1, y1, z), (x1, y1 + .4, z), (x0, y0 + .4, z)], ACC, (0, 0, d))
    if x0 > -16.9 and x1 < 16.9:
        for z, d in ((6, 1), (-7, -1)): face(b, [(x0, 0, z), (x1, 0, z), (x1, .55, z), (x0, .55, z)], GRAN[1], (0, 0, d)); q = [(x0, .55, z), (x1, .55, z), (x1, y1, z), (x0, y0, z)]; uv = ((0, 0), (1, 0), (1, 1), (0, 1)); b.poly(q if d > 0 else [q[1], q[0], q[3], q[2]], Mat('#3a4a4c', WINDOW, abs(math.sin(x0 * 3.1)), 3, 2), uv)
for s in (-1, 1): b.box(s * 19 - .05, roof(s * 19), -8.4, s * 19 + .05, roof(s * 19) + .4, 9.6, ACC); x = 16.6 * s; W = Wall(b, (x, 0, 6 if s > 0 else -7), (0, 0, -s), 13); W.quad(0, 0, 13, roof(x), Mat('#ffffff', TINT)); [win(W, u, 1.2, 1.8, 2.2, GREEN2, 0) for u in (3, 6.5, 10)]
for i in range(6): x = -16 + i * 6.4; b.beam((x, 0, 8.9), (x + .9, roof(x + .9), 8.6), .26, .26, WHITE); b.box(x - .4, 0, 8.5, x + .4, .35, 9.3, STONE, ch=.05)
b.box(-18, -.4, -8, 18, .06, 10.4, '#cdbfa6'); b.box(2.4, .06, 6.0, 5.6, 2.9, 6.12, IRON); b.quad((2.6, .1, 6.14), (5.4, .1, 6.14), (5.4, 2.75, 6.14), (2.6, 2.75, 6.14), Mat('#3a4a4c', WINDOW, .3, 5, 2))
b.text('GREAT BAY BRIDGE', 0, 0, 0, .1, WHITE, 0) if 0 else None; b.box(-14.6, 3.5, 6.02, -.6, 4.6, 6.3, GREEN3, ch=.05); b.text('BRIDGE HALL & CAFE', -7.6, 3.78, 6.3, .95, WHITE, .06, res=2, sx=.92)
for i, (x, z) in enumerate(((-14, 7.6), (-10.6, 8.0), (-7.4, 7.5), (8.6, 7.8), (12.2, 7.5))): b.cyl(x, z, .06, .8, .05, .05, 5, IRON); b.cyl(x, z, .78, .84, .55, .55, 9, WHITE); b.cyl(x, z, .84, 2.3, .03, .03, 4, WHITE); b.lathe([(1.35, 2.15), (.05, 2.75)], 8, Mat('#ffffff', ACCENT) if i % 2 else Mat('#f6f3ec'), x=x, z=z, smooth=False); [b.box(x + dx - .22, .4, z - .2, x + dx + .22, .48, z + .2, WOOD) for dx in (-.95, .95)]
[b.box(-14 + i * 5.6 - .6, roof(-14 + i * 5.6) - .12, 7.4, -14 + i * 5.6 + .6, roof(-14 + i * 5.6) - .02, 7.7, LAMPM) for i in range(6)]
done(b, 1500, 3, .6, slim=.05, w=38, d=19, h=10)

b = B('windmill', 63)   # old tower mill on the heath; faces +z, the sails turn at (0, 12.6, 4.6)
S = 14; prof = [(4.5, -1.5)] + [(4.3 - .165 * y, y) for y in (0, 1.4, 2.8, 4.2, 5.6, 7.0, 8.4, 9.8, 11.2)]
for (r0, y0), (r1, y1) in zip(prof, prof[1:]):
    for i in range(S):
        a, c = 2 * math.pi * (i + (.5 if int(y1 / 1.4) % 2 else 0)) / S, 2 * math.pi * (i + 1 + (.5 if int(y1 / 1.4) % 2 else 0)) / S
        b.quad((math.sin(a) * r0, y0, math.cos(a) * r0), (math.sin(c) * r0, y0, math.cos(c) * r0), (math.sin(c) * r1, y1, math.cos(c) * r1), (math.sin(a) * r1, y1, math.cos(a) * r1), shade('#e8e0d0', .9 + .12 * abs(math.sin(i * 5.1 + y0 * 2.7))) if y1 > 1.5 else GRAN[i % 4])
b.lathe([(2.75, 11.2), (3.1, 11.3), (3.1, 11.7), (2.6, 11.8)], S, WHITE, smooth=False); b.lathe([(2.7, 11.75), (2.6, 12.9), (1.9, 14.1), (.9, 14.9), (.06, 15.2)], S, Mat('#ffffff', ACCENT, 0, 2), smooth=False); b.cyl(0, 0, 15.1, 16.1, .05, .03, 5, IRON)
b.tube([(0, 12.6, 1.5), (0, 12.6, 4.6)], .28, DWOOD, 8, caps=True); b.beam((0, 12.4, -2.4), (0, 4.6, -6.6), .3, .3, WOOD); [b.beam((s * 2.2, 11.9, -1.4), (0, 4.8, -6.5), .18, .18, WOOD) for s in (-1, 1)]
F = Wall(b, (-1.1, 0, 4.28), (1, 0, 0), 2.2); F.box(.1, 0, 2.1, 2.7, -.5, .12, WHITE); F.quad(.3, 0, 1.9, 2.5, Mat('#ffffff', ACCENT, 0, 2), .14)
for y, r in ((4.6, 3.56), (7.8, 3.03)): W = Wall(b, (-.6, y, r + .04), (1, 0, 0), 1.2); W.box(0, 0, 1.2, 1.4, -.4, .08, WHITE); W.quad(.14, .14, 1.06, 1.26, Mat(WHITE, WINDOW, .3, 2), .1)
b.box(-1.5, -1, 4.0, 1.5, .02, 5.4, STONE); done(b, 2500, 3, .6, slim=.06, w=9, d=11, h=16)
b = B('mill_sails', 64)   # turns around z
for k in range(4):
    with b.at(0, 0, 0, rz=k * 90 + 12):
        b.box(-.1, .2, -.1, .1, 7.6, .1, DWOOD); [b.box(-.1, y - .04, .02, 1.75, y + .04, .1, WOOD) for y in (1.5, 2.5, 3.5, 4.5, 5.5, 6.5, 7.4)]; b.box(1.66, 1.4, .02, 1.75, 7.45, .1, WOOD)
        for s in (1, -1): q = [(.12, 1.5, .12 * s), (1.6, 1.5, .12 * s), (1.6, 7.4, .12 * s), (.12, 7.4, .12 * s)]; b.poly(q if s > 0 else q[::-1], '#efe4cc')
b.tube([(0, 0, -.25), (0, 0, .35)], .42, IRON, 8, caps=True); done(b, 2500, 1.5, .3, w=15, d=1)
kit.write()
