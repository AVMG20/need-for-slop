"""Pinewood: tall pines, ferns and mossy things, everything around the sawmill, and the covered bridge."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../web/src/assets/models/scenery')
kit = Kit(os.path.join(OUT, 'forest.glb'))
WHITE, STONE, IRON, STEEL, WOOD, DWOOD, PALE = '#f3eee3', '#a8a196', '#2f343d', '#8f9aa4', '#a87449', '#5f4231', '#d9b07a'
BARK, MOSS = ['#6d4c39', '#7a5742', '#5f4334'], ['#5f7f3a', '#7f9f48', '#4d6f38']
W1, W2, ACC = Mat('#ffffff', TINT), Mat('#ffffff', TINT2), Mat('#ffffff', ACCENT)
BOARD, BOARDT, BOARDA = Mat('#8a5a3c', PAINT, 0, 2), Mat('#ffffff', TINT, 0, 2), Mat('#ffffff', ACCENT, 0, 2)
ROOF = Mat('#ffffff', ACCENT, 0, 3)
LAMPM = Mat('#ffe2a8', LAMP)


def done(b, view=900, dist=2, strength=.6, slim=0, **meta): b.meta = {'view': view, 'lod': 60, **meta}; kit.add(b, slim=slim, dist=dist, strength=strength)


def win(W, u, v, w, h, frame=WHITE, pat=2, q=1): W.box(u - w / 2 - .14, v - .14, u + w / 2 + .14, v + h + .14, 0, .1, frame); W.quad(u - w / 2, v, u + w / 2, v + h, Mat(frame, WINDOW, W.rnd(u, v), pat, q), .11)


def block(b, x0, x1, z0, z1, y0, y1, m):
    ws = walls(b, x1 - x0, z1 - z0, y0, (x0 + x1) / 2, (z0 + z1) / 2)
    for W in ws: W.quad(0, 0, W.w, y1 - y0, m)
    return ws


def log(b, p, q, r, i=0, n=8):
    """Round timber with pale sawn ends."""
    p, q = V3(p), V3(q); d = (q - p).normalized(); b.tube([p, q], r, BARK[i % 3], n)
    up = V3((0, 1, 0)) if abs(d.y) < .9 else V3((1, 0, 0)); u = (up - d * up.dot(d)).normalized(); w = d.cross(u)
    for c, s in ((p, -1), (q, 1)):
        for rr, col, e in ((r, PALE, .004), (r * .55, '#c4935c', .012)):
            ring = [c + d * s * e + (u * math.cos(a) + w * math.sin(a)) * rr for a in (2 * math.pi * (k + .5) / n for k in range(n))]
            b.poly(ring if s > 0 else ring[::-1], col)


def gable(b, x0, x1, z0, z1, y0, y1, m, under=DWOOD, over=.7, t=.22):
    """Pitched roof with the ridge along z."""
    c = (x0 + x1) / 2; k = (y1 - y0) / ((x1 - x0) / 2)
    for s, x in ((-1, x0 - over), (1, x1 + over)):
        y = y0 - over * k
        q = [(x, y, z1 + over), (x, y, z0 - over), (c, y1, z0 - over), (c, y1, z1 + over)]; b.poly(q if s > 0 else q[::-1], m)
        q = [(a, h - t, z) for a, h, z in q]; b.poly(q[::-1] if s > 0 else q, under)
        for z, f in ((z1 + over, 1), (z0 - over, -1)): q = [(x, y - t, z), (c, y1 - t, z), (c, y1 + .05, z), (x, y + .05, z)]; b.poly(q if s * f < 0 else q[::-1], WHITE)
        q = [(x, y - t, z1 + over), (x, y - t, z0 - over), (x, y, z0 - over), (x, y, z1 + over)]; b.poly(q if s > 0 else q[::-1], WHITE)


# ---- trees -----------------------------------------------------------------------------------------------------------------
def pine(name, h, r, tiers, crown, seed, cols):
    """Tall straight pine: a bare warm trunk, a few dead branches, then loose tiers that let the light through."""
    for lod in (0, 1):
        b = B(name + ('_far' if lod else ''), seed); rng = b.rng; lean = rng.uniform(-.5, .5)
        X = lambda y: lean * (y / h) ** 2
        n = 5 if lod else 8
        b.tube([(0, -.5, 0), (0, .5, 0), (X(h * .3), h * .3, 0), (X(h * .7), h * .7, 0), (X(h), h * .97, 0)], [h * .030, h * .021, h * .016, h * .010, .03], '#8a5b43', n)
        if not lod:
            for i in range(6):
                a, y = i * 2.4 + seed, h * (crown - .20 + .033 * i); L = rng.uniform(.6, 1.5); b.tube([(X(y), y, 0), (X(y) + math.cos(a) * L, y - .12 * L, math.sin(a) * L)], [.05, .02], '#7a6353', 4)
            for i in range(5): a = i * 1.26; b.tube([(math.cos(a) * h * .012, .5, math.sin(a) * h * .012), (math.cos(a) * h * .045, -.15, math.sin(a) * h * .045)], [.16, .07], '#7a4f3b', 5)
        T = max(3, tiers - 3) if lod else tiers
        for i in range(T):
            t = i / (T - 1); y0 = h * (crown + (.94 - crown) * t); shape = .55 + .45 * math.sin(math.pi * min(1, .28 + t * .9)) if t < .5 else 1.05 * (1 - t) ** .75 + .14
            rr = r * shape * rng.uniform(.86, 1.14); hh = h * (1 - crown) / T * 1.5; m = 7 if lod else 10
            ox, oz = X(y0) + rng.uniform(-.12, .12) * r, rng.uniform(-.12, .12) * r; pts = []
            for k in range(m * 2):
                a = math.pi * k / m + i * 1.1; q = (rng.uniform(.8, 1.2) if k % 2 == 0 else rng.uniform(.42, .58)) * rr
                pts.append(V3((ox + math.sin(a) * q, y0 - (.24 if k % 2 == 0 else .04) * rr + rng.uniform(-.06, .06) * rr, oz + math.cos(a) * q)))
            apex = V3((ox * .6 + X(y0) * .4, y0 + hh * .7, oz * .6)); ca, ct = mix(cols[0], cols[1], .4 + .5 * t), mix(cols[1], cols[2], .25 + .65 * t)
            for k in range(m * 2):
                p, q = pts[k], pts[(k + 1) % (m * 2)]; ns = [(V3((x.x - ox, 0, x.z - oz)).normalized() + V3((0, .7, 0))).normalized() for x in (p, q)] + [V3((0, 1, 0))]
                b.poly([p, q, apex], leafm('#fff', 50), None, ns, cols=[ct, ct, ca])
                b.poly([q, p, V3((ox, y0 + hh * .12, oz))], leafm(shade(cols[0], .82), 50), None, [(x + V3((0, -.9, 0))).normalized() for x in (ns[1], ns[0], V3((0, -1, 0)))])
        b.meta = {'lod': 58, 'view': 850}; kit.add(b, dist=2.5, strength=.45)


GP = ('#1f4b3a', '#35704a', '#7fae58'); GB = ('#22504a', '#3c7760', '#86b07a')
pine('tree_pine_a', 25, 3.6, 9, .42, 1, GP); pine('tree_pine_b', 20, 3.1, 8, .36, 2, GB); pine('tree_pine_c', 29, 3.9, 9, .50, 3, GP); pine('tree_pine_young', 9, 2.1, 7, .10, 4, GP)

def birch(name, h, seed, parts):
    for lod in (0, 1):
        b = B(name + ('_far' if lod else ''), seed); rng = b.rng
        P = [(0, -.3, 0), (.1, h * .3, .05), (-.05, h * .6, .1), (.2, h * .92, 0)]; b.tube(P, [.19, .15, .11, .04], '#ece8dc', 5 if lod else 8)
        if not lod:
            for i in range(16): y = .4 + i * h * .045; a = i * 2.1; r = .19 - .09 * y / h; q = V3((.1 * y / h, y, .05)); d = V3((math.cos(a), 0, math.sin(a))); t = V3((-d.z, 0, d.x)); c = q + d * (r + .012); s = rng.uniform(.05, .10); b.quad(c - t * s, c + t * s, c + t * s * .7 + V3((0, .05, 0)), c - t * s * .7 + V3((0, .05, 0)), '#3a3733', n=[d] * 4); b.quad(c + t * s, c - t * s, c - t * s * .7 + V3((0, .05, 0)), c + t * s * .7 + V3((0, .05, 0)), '#3a3733', n=[d] * 4)
            for a, o, y, r in parts[:4]: b.tube([(.05, y - 1.4, .08), (math.cos(a) * o * .8, y, math.sin(a) * o * .8)], [.07, .03], '#d9d4c6', 5)
        for i, (a, o, y, r) in enumerate(parts): clump(b, (math.cos(a) * o, y, math.sin(a) * o), r * (1.06 if lod else 1), (0, h * .62, 0), ('#557f3a', '#85ac48', '#b4c863'), 0 if lod else 30, (0 if i % 2 else 1) if lod else 2, .19, .9, 110, i * 1.7 + seed)
        b.meta = {'lod': 50, 'view': 800}; kit.add(b, dist=2, strength=.4)
birch('tree_birch_a', 10, 5, [(.3, 1.1, 5.0, 1.15), (2.4, 1.2, 5.8, 1.2), (4.4, 1.1, 5.2, 1.1), (1.4, .8, 7.3, 1.2), (3.7, .8, 7.6, 1.05), (0, .2, 9.0, 1.0)])
birch('tree_birch_b', 7.5, 6, [(.9, .9, 3.9, 1.0), (3.0, 1.0, 4.4, 1.05), (5.1, .8, 5.2, .95), (0, .1, 6.6, .9)])

b = B('fern', 7); rng = b.rng
for i in range(10):
    a = i * 2.39996; L = rng.uniform(.8, 1.2); d = V3((math.cos(a), 0, math.sin(a))); s = V3((-d.z, 0, d.x)); el = rng.uniform(.6, 1.1)
    rib = [d * L * u * (.55 + .45 * u) + V3((0, L * (el * u - .75 * u * u), 0)) for u in (0, .34, .7, 1)]; wd = [.07, .26, .17, .01]
    for k in range(3):
        c = leafm(mix('#4a8a38', '#b3d35c', k / 3 + rng.uniform(0, .2)), 26)
        for sd in (-1, 1): two(b, [rib[k], rib[k] + s * sd * wd[k] * L - V3((0, .03, 0)), rib[k + 1] + s * sd * wd[k + 1] * L - V3((0, .03, 0)), rib[k + 1]], c, [(V3((0, 1, 0)) + s * sd * .3).normalized()] * 4)
b.meta = {'view': 170, 'shadow': 0, 'w': 1.6, 'd': 1.6}; kit.add(b, dist=.5, strength=.5)


def mossy(b, x, z, s, seed, y0=0):
    """Boulder with a cushion of moss on top."""
    n = len(b.faces); chisel(b, s, seed, ['#8f8d86', '#a09d94', '#7f7d78'], 12, .06, m=PAINT, x=x, z=z, y0=y0)
    for f in b.faces[n:]:
        c = sum(f.v, V3()) / len(f.v); nn = (f.v[1] - f.v[0]).cross(f.v[2] - f.v[0]).normalized()
        if nn.y > .45 + .2 * noise.noise(c * .9): f.m = Mat(MOSS[int(abs(noise.noise(c * 1.7)) * 9) % 3])
for nm, s, sd in (('rock_moss_a', (1.6, 1.1, 1.3), 5), ('rock_moss_b', (3.0, 2.4, 2.5), 9), ('rock_moss_c', (5.4, 4.6, 4.2), 13)):
    b = B(nm, sd); mossy(b, 0, 0, s, sd); mossy(b, s[0] * 1.05, s[2] * .5, tuple(q * .45 for q in s), sd + 1); mossy(b, -s[0] * .95, s[2] * .55, tuple(q * .34 for q in s), sd + 2)
    done(b, 260 if s[0] < 2 else 900, 1.6, .7, slim=.03 * s[0])
def bluff(name, seed):
    """Rocky head with a gully for the falls: one folded rock face with ledges, a mossy brow and a grass back that runs into the
    hill. Front at +z, foot at y 0, the water drops from y 38 at x 0. meta.top: places on top where a tree can stand."""
    U0, U1, NU, NV = -62, 41, 74, 17
    def height(u):   # brow: highest around the water, down to the road level at both ends
        a = max(0, abs(u) - 13) / (45 if u < 0 else 30)
        return 40.5 - 21 * min(1, a) ** 1.25 + 2.6 * noise.noise(V3((u * .13, 3, seed))) * min(1, abs(u) / 9) - (2.6 if abs(u) < 4.6 else 0)
    def front(u):   # plan of the foot
        z = 5.5 - max(0, u - 10) * .95 - max(0, -u - 11) * .30 - max(0, -u - 34) * .5
        gully = max(0, 1 - (abs(u) / 8.5) ** 2); return z - 5.0 * gully
    b = B(name, seed); ledges = (.20, .44, .70, .88)
    def P(i, j):
        u = U0 + (U1 - U0) * i / NU; v = j / NV; h = height(u); wet = max(0, 1 - (abs(u) / 7) ** 2)
        back = 1.5 * v
        for k, l in enumerate(ledges):
            w = (.9 + 1.9 * noise.noise(V3((u * .09, k * 5.3, seed + 1)))) * (1 - .8 * wet)
            back += max(0, w) * 1.7 * max(0, min(1, (v - l - .07 * noise.noise(V3((u * .11, k, 7)))) * NV * .9))
        rib = 2.7 * (1 - abs(noise.noise(V3((u * .115, v * .5, seed + 4)))) * 2.6) + 1.2 * noise.noise(V3((u * .33, v * 1.7, seed)))
        z = front(u) - back + rib * (1 - .75 * wet)
        x = u + 1.0 * noise.noise(V3((u * .5, v * 5, 2 + seed)))
        y = -4 + (h + 4) * v + (0 if j in (0, NV) else .8 * noise.noise(V3((u * .4, v * 6, 11 + seed))))
        return V3((x, y, z))
    G = [[P(i, j) for j in range(NV + 1)] for i in range(NU + 1)]
    ROCK = ['#8d9089', '#9c9d92', '#83877f', '#a5a497', '#7b807b']
    for i in range(NU):
        u = U0 + (U1 - U0) * (i + .5) / NU; wet = max(0, 1 - (abs(u) / 8) ** 2)
        for j in range(NV):
            q = [G[i][j], G[i + 1][j], G[i + 1][j + 1], G[i][j + 1]]
            for t in ((q[0], q[1], q[2]), (q[0], q[2], q[3])) if (i + j) % 2 else ((q[0], q[1], q[3]), (q[1], q[2], q[3])):
                n = (t[1] - t[0]).cross(t[2] - t[0]).normalized(); c = (t[0] + t[1] + t[2]) / 3
                band = int(c.y / 3.1 + 1.6 * noise.noise(V3((c.x * .05, c.y * .05, 5)))) % 5
                col = mix(ROCK[band], '#6b6f73', .18 * abs(noise.noise(c * .3)) * 2)
                if n.y > .52 and wet < .5: col = MOSS[int(abs(noise.noise(c * .6)) * 9) % 3]
                elif wet > .08: col = mix(col, '#56625f', min(.75, wet * 1.1))
                b.poly(list(t), col)
    # brow: turf hangs over the edge in tongues
    TURF = ['#6f9a3c', '#628c38', '#7ba645']
    for i in range(NU):
        a, c = G[i][NV], G[i + 1][NV]
        if abs(a.x) < 4.2: continue
        o = V3((0, 0, .75)); up = V3((0, .35, 0)); m = TURF[i % 3]
        b.quad(a + o - V3((0, .25, 0)), c + o - V3((0, .25, 0)), c + up, a + up, m)
        for k in range(2):
            p, q = a.lerp(c, k / 2) + o, a.lerp(c, (k + 1) / 2) + o; d = .7 + 1.5 * abs(noise.noise(p * .9)); b.tri(p + (q - p) * .5 - V3((0, d, -.1)), q - V3((0, .25, 0)), p - V3((0, .25, 0)), shade(m, .9))
    # the back: turf up to the hill behind, a shallow bed for the creek
    top = []
    for i in range(NU):
        prev = None
        for r in range(9):
            def T(i):
                a = G[i][NV]; z = a.z - (r / 8) ** 1.3 * 72; k = r / 8; bed = 2.0 * max(0, 1 - (abs(a.x) / 6.5) ** 2) * min(1, r / 1.5)
                return V3((a.x * (1 - .12 * k), a.y + .35 - bed + (1.6 * noise.noise(V3((a.x * .06, z * .06, 3))) + 3.5 * k * k) * min(1, r), z))
            A, C = T(i), T(i + 1)
            if prev: b.quad(prev[0], prev[1], C, A, TURF[(i + r) % 3] if abs(noise.noise(A * .08)) > .18 else MOSS[0])
            prev = (A, C)
            if i % 4 == 1 and r in (1, 2, 3, 4) and abs(A.x) > 8 and noise.noise(A * .7) > -.12: top.append([round(A.x + .4, 1), round(A.y - .2, 1), round(A.z - 1, 1)])
    # stones: two that split the fall, a tumble at the foot
    def wetrock(x, y, z, r, sd): mossy(b, x, z, r, sd, y)
    wetrock(-1.6, 17.5, .6, (2.0, 2.0, 2.0), 91); wetrock(2.6, 9.0, 1.4, (1.9, 1.7, 1.8), 95)
    for i, (x, z, r) in enumerate(((-7.6, 7.5, 2.7), (6.8, 7.4, 2.5), (-11.5, 8.6, 1.9), (10.8, 5.0, 2.1), (-3.6, 11, 1.3), (3.8, 11.8, 1.5), (-17, 6.8, 2.6), (-25, 3.6, 2.2), (-34, .5, 2.8), (18, -2.2, 2.4), (27, -10, 2.4), (-46, -8, 2.4))): mossy(b, x, z, (r * 1.15, r, r), 100 + i, y0=.5 if abs(x) < 12 else 0)
    return b, top
b, top = bluff('falls', 14)
b.meta = {'view': 3000, 'lod': 260, 'w': 100, 'd': 70, 'h': 41, 'top': top}; kit.add(b, slim=1.2, dist=4, strength=.7)
b = B('fall_foam', 15)   # white water at the foot, flat lumps in a ring
for i in range(17): a = i * 2.39996; q = 1.2 + 1.05 * math.sqrt(i); b.blob(math.cos(a) * q * 1.35, .1, math.sin(a) * q * .75, .9 + .35 * math.sin(i * 3), .42 + .3 / (1 + i * .4), .8 + .3 * math.cos(i * 5), '#eef6f4' if i % 3 else '#d6e8e8', sub=1, amp=.12, seed=i)
done(b, 700, 1, .5, w=14, d=9, shadow=0)
b = B('log_fallen', 20); log(b, (-4.2, .42, 0), (3.6, .55, .5), .46, 1, 10); [two(b, [V3((-3.6 + i * .62, .9 + .015 * i, -.22 + i * .04)), V3((-3.6 + i * .62, .88 + .015 * i, .24 + i * .04)), V3((-3.0 + i * .62, .88 + .015 * i, .26 + i * .04)), V3((-3.0 + i * .62, .91 + .015 * i, -.2 + i * .04))], MOSS[i % 3], [V3((0, 1, 0))] * 4) for i in range(10) if i != 6]
for a, L in ((.4, 1.1), (1.5, .9), (2.6, 1.2), (3.8, .8), (5.2, 1.0)): b.tube([(-4.2, .45, 0), (-4.6 - .2 * L, .45 + math.sin(a) * L * .8, math.cos(a) * L)], [.16, .05], '#5f4334', 5)
b.tube([(1.2, .8, .3), (1.5, 1.8, .9)], [.09, .03], '#6d4c39', 5); done(b, 300, 1, w=11, d=2.8)
b = B('stump', 21); b.lathe([(.62, -.1), (.44, .18), (.38, .55)], 9, BARK[1]); b.poly([(math.sin(2 * math.pi * k / 9) * .38, .55, math.cos(2 * math.pi * k / 9) * .38) for k in range(9)], PALE); b.poly([(math.sin(2 * math.pi * k / 9) * .2, .56, math.cos(2 * math.pi * k / 9) * .2) for k in range(9)], '#c4935c'); [b.tube([(math.sin(a) * .3, .2, math.cos(a) * .3), (math.sin(a) * .85, -.08, math.cos(a) * .85)], [.14, .05], BARK[2], 5) for a in (.3, 1.7, 3.0, 4.6)]; done(b, 180, .8, w=1.4, d=1.4)

# ---- timber: piles, planks, the truck that brings it ------------------------------------------------------------------------------
def pile(b, L, rows, r=.42, y=0, x=0):
    k = 0
    for j, n in enumerate(rows):
        for i in range(n): z = (i - (n - 1) / 2) * r * 2.03; o = math.sin(k * 7.7) * .22; k += 1; log(b, (x - L / 2 + o, y + r + j * r * 1.76, z), (x + L / 2 + o, y + r + j * r * 1.76, z), r * (.92 + .12 * abs(math.sin(k * 3.1))), k)
b = B('log_pile', 22); pile(b, 8, (7, 6, 5, 4)); [b.box(x - .14, 0, z - .14, x + .14, 3.2, z + .14, DWOOD) for x in (-3, 3) for z in (-3.2, 3.2)]; done(b, 700, 1.2, .8, slim=.05, w=8.6, d=6.8, h=3.1)
b = B('log_pile_low', 23); pile(b, 6, (4, 3, 2), .34); done(b, 420, 1, .8, w=6.4, d=3, h=1.9)
b = B('lumber', 24)   # sawn planks on bearers, 5 m
for q, (x, z, h) in enumerate(((0, -.95, 6), (0, .95, 4))):
    for i in range(h): y = .18 + i * .30; c = mix(PALE, '#e8cfa0', (i * .37 + q * .5) % 1); b.box(-2.5 + .06 * math.sin(i * 3), y, z - .8, 2.5 + .06 * math.sin(i * 5), y + .22, z + .8, c); [b.box(u - .06, y + .22, z - .8, u + .06, y + .30, z + .8, DWOOD, skip='tb') for u in (-1.8, 0, 1.8)]
    [b.box(u - .1, 0, z - .8, u + .1, .18, z + .8, DWOOD) for u in (-1.8, 1.8)]
done(b, 360, 1, .7, w=5.2, d=3.8)
b = B('log_truck', 25)   # along x, cab at +x
def wheels(xs, r=.52):
    for x in xs:
        for z in (-1.0, 1.0): b.tube([(x, r, z - .22), (x, r, z + .22)], r, '#26282d', 12, caps=True); s = 1 if z > 0 else -1; b.tube([(x, r, z + s * .2), (x, r, z + s * .24)], r * .5, STEEL, 8, caps=True)
b.extrude([(4.6, .75), (7.6, .75), (7.6, 1.8), (6.6, 1.95), (6.2, 3.1), (4.6, 3.2)], -1.2, 1.2, ACC); b.quad((6.62, 2.0, 1.05), (6.62, 2.0, -1.05), (6.26, 3.0, -1.05), (6.26, 3.0, 1.05), Mat('#26282d', WINDOW, .4, 4, 1))
for s in (1, -1): q = [(5.0, 2.0, 1.21 * s), (6.4, 2.0, 1.21 * s), (6.05, 2.95, 1.21 * s), (5.0, 2.95, 1.21 * s)]; b.poly(q if s > 0 else q[::-1], Mat('#26282d', WINDOW, .4, 4, 1)); b.box(7.58, 1.1, s * .95 - .16, 7.66, 1.4, s * .95 + .16, Mat('#fff3d0', LAMP, 0, 1))
b.box(7.55, .6, -1.2, 7.8, .95, 1.2, STEEL); b.box(7.6, 1.05, -.6, 7.64, 1.7, .6, STEEL); b.cyl(4.45, -.95, 1.2, 4.0, .09, .09, 7, STEEL); b.cyl(4.45, .95, 1.2, 4.0, .09, .09, 7, STEEL)
b.box(-7.6, .85, -.5, 4.6, 1.15, .5, IRON); wheels((-6.4, -5.2, 3.4, 4.4 - .0, 6.7)); [b.box(x - .12, 1.15, -1.25, x + .12, 1.35, 1.25, IRON) for x in (-6.8, -3.4, 0, 3.0)]; [b.box(x - .07, 1.2, z - .07, x + .07, 3.4, z + .07, IRON) for x in (-6.8, -3.4, 0, 3.0) for z in (-1.2, 1.2)]
k = 0
for j, n in enumerate((3, 3, 3)):
    for i in range(n): log(b, (-7.9 + .3 * math.sin(k), 1.75 + j * .68, (i - 1) * .74), (3.8 + .3 * math.sin(k * 2), 1.75 + j * .68, (i - 1) * .74), .35, k); k += 1
done(b, 800, 1.2, .7, slim=.05, w=16, d=2.8, h=3.8)

# ---- the sawmill ---------------------------------------------------------------------------------------------------------------------
b = B('mill_shed', 30)   # open shed over the road, 40 m along z, passage 13.6 m wide, aisles on both sides
hw, L, W_, E, R = 6.8, 20, 15.5, 6.4, 11.6
for i in range(8):
    z = -L + .4 + i * (2 * L - .8) / 7
    for s in (-1, 1): b.box(s * hw - .22, 0, z - .22, s * hw + .22, 8.0, z + .22, DWOOD); b.box(s * W_ - .2, 0, z - .2, s * W_ + .2, E, z + .2, DWOOD); b.beam((s * hw, 5.4, z), (s * (hw - 2.4), 7.5, z), .26, .26, WOOD); b.beam((s * hw, 7.0, z), (s * W_, 4.3, z), .2, .22, WOOD)
    b.box(-hw, 7.5, z - .2, hw, 7.95, z + .2, WOOD); b.beam((0, 7.9, z), (0, R - .5, z), .26, .26, WOOD); [b.beam((s * 3.4, 7.9, z), (0, 9.6, z), .2, .2, WOOD) for s in (-1, 1)]
    if i % 2: b.lathe([(.62, 6.95), (.10, 7.35), (.05, 7.5)], 8, IRON, z=z); b.box(-.3, 6.9, z - .3, .3, 6.96, z + .3, LAMPM)
gable(b, -W_, W_, -L, L, E, R, ROOF, over=1.2)
for i in range(6):   # skylights
    z = -15.5 + i * 6.2
    for s in (-1, 1): f = lambda x, z: (s * x, R - (R - E) / W_ * x + .06, z); q = [f(9.4, z + 1.3), f(9.4, z - 1.3), f(4, z - 1.3), f(4, z + 1.3)]; b.poly(q if s > 0 else q[::-1], Mat('#dfe9ec', WINDOW, .1 + i * .13, 0, 2)); b.poly([(x, y - .34, z) for x, y, z in (q[::-1] if s > 0 else q)], Mat('#fff4d6', LAMP, 0, 1) if 0 else '#e9efe2')
for s in (-1, 1):
    q = Wall(b, (s * W_, 0, L * s), (0, 0, -s), 2 * L); q.quad(0, 0, 2 * L, 2.6, BOARD); q.quad(0, 0, 2 * L, 2.6, BOARD) if 0 else None; g = Wall(b, (s * (W_ - .05), 0, -L * s), (0, 0, s), 2 * L); g.quad(0, 0, 2 * L, 2.6, BOARD)
for s in (1, -1):   # gable ends above the opening
    f = lambda pts: b.poly([(x, y, s * L) for x, y in (pts if s > 0 else pts[::-1])], BOARDT); g = lambda pts: b.poly([(x, y, s * (L - .1)) for x, y in (pts[::-1] if s > 0 else pts)], BOARD)
    for P in ([(-hw, 7.6), (hw, 7.6), (hw, R - (R - E) / W_ * hw), (0, R), (-hw, R - (R - E) / W_ * hw)], [(-W_, 4.4), (-hw, 4.4), (-hw, R - (R - E) / W_ * hw), (-W_, E)], [(hw, 4.4), (W_, 4.4), (W_, E), (hw, R - (R - E) / W_ * hw)]): f(P); g(P)
    b.box(-hw - .3, 7.3, s * L - .2, hw + .3, 7.75, s * L + .2, WHITE); [b.box(x - .3, 0, s * L - .3, x + .3, 7.4, s * L + .3, WHITE) for x in (-hw, hw)]
    with b.at(0, 0, 0, ry=0 if s > 0 else 180): b.text('PINEWOOD SAWMILL', 0, 8.35, L + .02, 1.15, WHITE, .1, res=2)
    for x in (-3.4, -1.1, 1.1, 3.4): b.box(x * 2 - .2, 7.0, s * L - .1, x * 2 + .2, 7.2, s * L + .1, LAMPM) if abs(x) > 2 else None
# left aisle: carriage and blade; right aisle: planks drying
b.box(-13.2, 0, -15, -9.4, .5, 15, '#8d8a86'); [b.box(x - .06, .5, -15, x + .06, .62, 15, STEEL) for x in (-12.2, -10.4)]; b.box(-12.8, .7, -9, -9.8, 1.2, -1, ACC); log(b, (-11.3, 1.75, -9.4), (-11.3, 1.75, -.6), .55, 1, 10); b.box(-9.6, .5, .8, -8.4, 2.4, 2.8, ACC, ch=.1)
b.tube([(-10.2, 1.7, 1.76), (-10.2, 1.7, 1.84)], 1.5, '#c9d0d6', 26, caps=True); b.tube([(-10.2, 1.7, 1.7), (-10.2, 1.7, 1.9)], .35, IRON, 10, caps=True)
for j, z in enumerate((-15, -8, -1, 6, 13)):
    for i in range(5 + j % 3): b.box(9.0, .2 + i * .4, z - 2.6, 13.6, .5 + i * .4, z + 2.6, mix(PALE, '#edd6aa', (i * .4 + j * .3) % 1))
done(b, 2500, 4, .7, w=33, d=42, h=12, hw=hw)

b = B('sawmill', 31)   # the old mill at the pond: hall, saw tower, log ramp down into the water at -z
F, R_, K, L_ = block(b, -13, 13, -8, 8, -3, 7, BOARDT)
for W in (F, R_, K, L_): W.box(0, 0, W.w, 3.4, 0, .15, STONE, skip='kb'); [W.box(u - .12, 3.4, u + .12, 10, 0, .14, WHITE) for u in (.12, W.w - .12)]
gable(b, -13, 13, -8, 8, 7, 12.4, ROOF)
for s in (1, -1): q = [(-13, 7, s * 8), (13, 7, s * 8), (0, 12.4, s * 8)]; b.poly(q if s > 0 else q[::-1], BOARDT)
[win(F, u, 5.4, 1.5, 2.2) for u in (3, 6.2, 19.8, 23)]; [win(W, 2.6 + i * 3.6, 5.4, 1.5, 2.2) for W in (R_, L_) for i in range(4)]; F.box(10, 3.4, 16, 8.6, 0, .16, '#5a3d2b'); [F.box(10.2 + i * 2.9, 3.5, 12.9 + i * 2.9, 8.4, .16, .24, ACC) for i in range(2)]; win(F, 13, 10.6, 2.0, 1.8); b.box(-3.2, .2, 8, 3.2, .4, 10.5, DWOOD)
ws = block(b, 8, 15, -14, -7, -4, 14, BOARDT); gable(b, 8, 15, -14, -7, 14, 17.4, ROOF, over=.6); [win(W, 3.5, v, 1.4, 2) for W in ws for v in (9, 14)]
for s, z in ((1, -7), (-1, -14)): q = [(8, 14, z), (15, 14, z), (11.5, 17.4, z)]; b.poly(q if s > 0 else q[::-1], BOARDT)
b.beam((0, 6.4, -6), (0, -5.5, -33), 4.2, .5, DWOOD); [b.beam((x, 7.3, -6), (x, -4.6, -33), .3, 1.1, WOOD) for x in (-2.1, 2.1)]
for i in range(5): t = .16 + i * .15; y, z = 6.4 - 11.9 * t + .85, -6 - 27 * t; log(b, (-1.7, y, z), (1.7, y, z), .5, i, 9)
for t in (.25, .5, .75): y, z = 6.4 - 11.9 * t, -6 - 27 * t; [b.beam((s * 1.8, y, z), (s * 2.9, -10, z), .36, .36, DWOOD) for s in (-1, 1)]; b.beam((-2.4, y - 3, z), (2.4, y - 6, z), .2, .2, DWOOD)
b.cyl(-8, -2, 9, 19, .7, .6, 10, STEEL); b.lathe([(.95, 18.6), (.95, 19.0), (.62, 19.0)], 10, IRON, x=-8, z=-2)
done(b, 2500, 4, .65, slim=.12, w=27, d=17, h=17)

b = B('burner', 32)   # wigwam burner: rusty cone with a wire dome
prof = [(6.6, 0), (6.6, .8, STONE)] + [(6.4 - i * .55, .8 + i * 1.9 + 1.9, ['#a4553a', '#b8694a', '#8f4a36'][i % 3]) for i in range(7)]; b.lathe(prof, 18, '#a4553a', smooth=False)
for i in range(18): a = 2 * math.pi * i / 18; b.beam((math.sin(a) * 6.75, .8, math.cos(a) * 6.75), (math.sin(a) * 3.2, 14.1, math.cos(a) * 3.2), .14, .14, IRON) if i % 3 == 0 else None
for j in range(4): t0, t1 = j * math.pi / 8, (j + 1) * math.pi / 8; [b.beam((math.sin(a) * 3.1 * math.cos(t0), 14.1 + math.sin(t0) * 3.1, math.cos(a) * 3.1 * math.cos(t0)), (math.sin(a) * 3.1 * math.cos(t1), 14.1 + math.sin(t1) * 3.1, math.cos(a) * 3.1 * math.cos(t1)), .08, .08, IRON) for a in (k * math.pi / 5 for k in range(10))]; b.lathe([(3.1 * math.cos(t0), 14.05 + math.sin(t0) * 3.1), (3.1 * math.cos(t0) + .02, 14.2 + math.sin(t0) * 3.1)], 14, IRON)
D = Wall(b, (-1.4, 0, 6.55), (1, 0, 0), 2.8); D.box(0, 0, 2.8, 3.4, -.6, .15, IRON); D.quad(.4, .3, 2.4, 2.8, Mat('#ff9a4a', LAMP, 0, 1), .17); done(b, 2500, 3, .6, w=14, d=14, h=17)

# ---- people's places ------------------------------------------------------------------------------------------------------------------
b = B('lodge', 40)   # big log lodge with a glass gable, 26 x 16
b.box(-14, -2, -9, 14, .9, 9, STONE, ch=.15)
F, R_, K, L_ = block(b, -13, 13, -7, 6, .9, 6.6, BOARD)
[W.box(u - .3, 0, u + .3, 5.7, -.1, .28, DWOOD) for W in (F, R_, K, L_) for u in (.1, W.w - .1)]
with b.at(ry=90): gable(b, -6, 7, -13, 13, 6.6, 12.4, ROOF, over=1.1)
for s in (1, -1): q = [(s * 13, 6.6, 6), (s * 13, 6.6, -7), (s * 13, 12.4, -.5)]; b.poly(q if s > 0 else q[::-1], BOARD); G = Wall(b, (s * 13, 6.6, 3 * s - .5), (0, 0, -s), 6); win(G, 3, 1.0, 2.4, 2.2)
q = block(b, -4.6, 4.6, 5, 9.4, .9, 7.4, BOARD)   # front gable, all glass
gable(b, -4.6, 4.6, 3, 9.4, 7.4, 13.4, ROOF, over=1.1); b.poly([(-4.6, 7.4, 9.4), (4.6, 7.4, 9.4), (0, 13.4, 9.4)], BOARD)
b.quad((-3.6, 1.6, 9.46), (3.6, 1.6, 9.46), (3.6, 6.9, 9.46), (-3.6, 6.9, 9.46), Mat('#5a3d2b', WINDOW, .35, 2, 5)); b.poly([(-3.4, 7.4, 9.46), (3.4, 7.4, 9.46), (0, 11.9, 9.46)], Mat('#5a3d2b', WINDOW, .35, 4, 1), ((0, 0), (1, 0), (.5, 1))); [b.beam((x, 7.3, 9.52), (0, 12.2, 9.52), .22, .2, DWOOD) for x in (-3.7, 3.7)]; b.box(-3.8, 6.95, 9.4, 3.8, 7.35, 9.62, DWOOD)
[win(F, u, 1.6, 1.9, 2.5, '#efe2c4') for u in (2.6, 5.8, 20.2, 23.4)]; [win(W, 2.4 + i * 4, 1.6, 1.7, 2.3, '#efe2c4') for W in (R_, L_) for i in range(3)]
for s in (-1, 1):   # porch
    x0, x1 = (4.8, 13.6); b.box(s * x0, 4.7, 5.9, s * x1, 5.0, 9.3, ROOF); [log(b, (s * x, .9, 8.8), (s * x, 4.7, 8.8), .2, 1, 7) for x in (5.4, 9.2, 13.2)]; b.beam((s * x0, 1.9, 8.8), (s * x1, 1.9, 8.8), .14, .14, WOOD); [b.box(s * (x0 + .5 + i * .8) - .05, .9, 8.75, s * (x0 + .5 + i * .8) + .05, 1.9, 8.85, WOOD) for i in range(10)]
b.box(8.4, -1, -8.6, 11, 15, -6.4, STONE, ch=.2); b.box(8.1, 15, -8.9, 11.3, 15.5, -6.1, '#8d877c'); b.box(-2, .3, 9.4, 2, .6, 11, STONE); b.box(-2.4, -.4, 9.4, 2.4, .3, 12, STONE)
done(b, 2500, 3.5, .65, slim=.1, w=28, d=20, h=15)

b = B('cabin', 41)   # small log cabin, 8 x 7
b.box(-4.3, -1.5, -3.8, 4.3, .4, 3.8, STONE, ch=.1); F, R_, K, L_ = block(b, -4, 4, -3.5, 3.5, .4, 3.4, BOARD); [W.box(u - .2, 0, u + .2, 3, -.1, .2, DWOOD) for W in (F, R_, K, L_) for u in (.05, W.w - .05)]
gable(b, -4, 4, -3.5, 3.5, 3.4, 6.6, ROOF, over=1.0); [b.poly(q if s > 0 else q[::-1], BOARD) for s in (1, -1) for q in ([(-4, 3.4, s * 3.5), (4, 3.4, s * 3.5), (0, 6.6, s * 3.5)],)]
F.box(3.2, 0, 4.8, 2.3, 0, .14, ACC); win(F, 1.6, 1.0, 1.2, 1.2, '#efe2c4'); win(F, 6.4, 1.0, 1.2, 1.2, '#efe2c4'); win(F, 4, 3.6, 1.0, 1.0, '#efe2c4'); [win(W, 3.5, 1.0, 1.4, 1.2, '#efe2c4') for W in (R_, L_)]; b.box(2.2, 2, -2.8, 3.3, 7.6, -1.8, STONE, ch=.08); b.box(-3, .1, 3.5, 3, .4, 5.4, WOOD); [log(b, (x, .3, 5.2), (x, 3.2, 5.2), .1, 1, 6) for x in (-2.8, 2.8)]
done(b, 900, 2, .65, w=9, d=9, h=7)

b = B('fire_tower', 42)   # lookout, 24 m
for x in (-1, 1):
    for z in (-1, 1): b.beam((x * 3.3, -2, z * 3.3), (x * 1.8, 18, z * 1.8), .4, .4, DWOOD)
for i in range(4):
    y0, y1 = i * 4.5, (i + 1) * 4.5; r0, r1 = 3.15 - y0 * .075, 3.15 - y1 * .075
    for a, c in (((-1, 1), (1, 1)), ((1, 1), (1, -1)), ((1, -1), (-1, -1)), ((-1, -1), (-1, 1))): b.beam((a[0] * r0, y0, a[1] * r0), (c[0] * r1, y1, c[1] * r1), .16, .16, WOOD); b.beam((c[0] * r0, y0, c[1] * r0), (a[0] * r1, y1, a[1] * r1), .16, .16, WOOD); b.beam((a[0] * r1, y1, a[1] * r1), (c[0] * r1, y1, c[1] * r1), .2, .2, WOOD)
    s = 1 if i % 2 else -1; b.beam((-s * 1.6, y0, 0), (s * 1.6, y1, 0), 1.0, .12, WOOD); [b.beam((-s * 1.6, y0 + 1, z), (s * 1.6, y1 + 1, z), .07, .07, WHITE) for z in (-.5, .5)]
b.box(-3.6, 18, -3.6, 3.6, 18.35, 3.6, DWOOD); [b.beam((a[0] * 3.5, h, a[1] * 3.5), (c[0] * 3.5, h, c[1] * 3.5), .08, .1, WHITE) for h in (18.9, 19.4) for a, c in (((-1, 1), (1, 1)), ((1, 1), (1, -1)), ((1, -1), (-1, -1)), ((-1, -1), (-1, 1)))]
ws = block(b, -2.3, 2.3, -2.3, 2.3, 18.35, 21.6, BOARDT); [W.quad(.3, 1.15, W.w - .3, 2.85, Mat(WHITE, WINDOW, .4 + i * .1, 1, 4), .03) for i, W in enumerate(ws)]
P = [(-3.2, 3.2), (3.2, 3.2), (3.2, -3.2), (-3.2, -3.2)]; [b.poly([(p[0], 21.5, p[1]), (q[0], 21.5, q[1]), (0, 24, 0)], ROOF) for p, q in zip(P, P[1:] + P[:1])]; b.box(-3.2, 21.4, -3.2, 3.2, 21.5, 3.2, WHITE); b.cyl(0, 0, 24, 26.5, .06, .03, 5, IRON); b.blob(0, 26.6, 0, .22, .22, .22, Mat('#ff3b24', BLINK, .3), sub=1, amp=0); done(b, 3000, 3, .55, slim=.06, w=8, d=8, h=26)

b = B('camp', 43)   # two tents around a fire, 9 x 7
for x, z, a, m in ((-2.6, -1.4, 25, ACC), (2.5, -1.6, -30, W1)):
    with b.at(x, 0, z, ry=a):
        for s in (1, -1): q = [(s * 1.35, 0, 1.6), (s * 1.35, 0, -1.6), (0, 1.75, -1.5), (0, 1.75, 1.5)]; two(b, q, m, [(V3((s * .8, .6, 0)))] * 4)
        two(b, [(-1.35, 0, -1.6), (1.35, 0, -1.6), (0, 1.75, -1.5)], m, [V3((0, .2, -1))] * 3); b.poly([(-1.3, 0, 1.3), (1.3, 0, 1.3), (0, 1.68, 1.3)], '#3a3733'); b.beam((0, 1.75, 1.5), (0, 0, 2.6), .02, .02, IRON)
for i in range(8): a = i * .785; b.blob(math.cos(a) * .7, .1, 1.6 + math.sin(a) * .7, .2, .17, .2, '#8f8d86', sub=0, amp=.1, seed=i, flat=True)
for i in range(4): a = i * 1.57; b.beam((math.cos(a) * .45, .06, 1.6 + math.sin(a) * .45), (0, .55, 1.6), .12, .12, BARK[0])
b.lathe([(.26, .1), (.30, .35), (.02, 1.0)], 6, Mat('#ffb04a', LAMP, 0, 1), z=1.6, smooth=False); log(b, (-1.1, .25, 3.0), (1.1, .25, 3.0), .24, 1); log(b, (-2.0, .25, 1.1), (-1.6, .25, 2.4), .22, 2); done(b, 320, 1, w=9, d=7)
b = B('picnic', 44); b.box(-1.1, .72, -.45, 1.1, .8, .45, WOOD); [b.box(-1.1, .42, s * .85 - .16, 1.1, .49, s * .85 + .16, WOOD) for s in (-1, 1)]; [b.beam((x, 0, s * .95), (x, .72, s * .2), .09, .12, DWOOD) for x in (-.8, .8) for s in (-1, 1)]; [b.beam((x, .4, -.9), (x, .4, .9), .09, .1, DWOOD) for x in (-.8, .8)]; done(b, 200, .8, w=2.4, d=2.2)
b = B('trail_sign', 45); [log(b, (x, -.2, 0), (x, 2.9, 0), .13, 1, 7) for x in (-1.7, 1.7)]; b.box(-1.95, 1.3, -.09, 1.95, 2.6, .09, '#7a4f33', ch=.05); b.text('PINEWOOD', 0, 2.02, .1, .55, '#f3e2b0', .03, res=2); b.text('TRAIL', 0, 1.5, .1, .42, '#f3e2b0', .03, res=2); gable(b, -2.0, 2.0, -.25, .25, 2.9, 3.4, ROOF, over=.2, t=.08); done(b, 400, .8, w=4.4, d=.8)

b = B('log_gate', 46)   # gate of whole trunks over the road, 17 m clear, faces +z
for s in (-1, 1):
    for x, z, r in ((9.3, 0, .55), (10.3, .25, .5), (9.8, -.75, .5)): log(b, (s * x, -.8, z), (s * x, 8.6, z), r, 1, 9)
    b.beam((s * 9.2, 5.6, 0), (s * 6.2, 8.2, 0), .5, .5, BARK[0]); [b.lathe([(1.05, y), (1.1, y), (1.1, y + .25), (1.05, y + .25)], 8, IRON, x=s * 9.8, z=-.15) for y in (1.2, 5)]
    b.box(s * 9.0 - .2, 3.2, .6, s * 9.0 + .2, 3.8, 1, LAMPM); b.box(s * 9.0 - .3, 3.8, .5, s * 9.0 + .3, 3.92, 1.1, IRON); mossy(b, s * 11.4, 1.2, (1.4, 1.0, 1.1), 40 + s)
log(b, (-12.2, 8.9, .1), (12.2, 8.9, .1), .62, 0, 10); log(b, (-11.4, 10.1, -.1), (11.4, 10.1, -.1), .5, 2, 10)
for x in (-4.2, 4.2): b.beam((x, 8.5, .1), (x, 8.0, .1), .08, .08, IRON)
b.box(-5.2, 6.2, -.05, 5.2, 8.1, .25, '#7a4f33', ch=.08); b.text('RANGER STATION', 0, 6.82, .25, 1.05, '#f3e2b0', .05, res=2); b.quad((5.1, 6.3, -.06), (-5.1, 6.3, -.06), (-5.1, 8.0, -.06), (5.1, 8.0, -.06), '#6b442c')
done(b, 1500, 2, .6, w=26, d=3)

b = B('carved_bear', 47)   # chainsaw carving at the roadside, 6.5 m, faces +z
CAR, BEL, DRK = '#a5683d', '#cd9a5f', '#4a2f22'
def carve(x, y, z, rx, ry, rz, c, seed=0, sub=2): b.blob(x, y, z, rx, ry, rz, c, sub=sub, amp=.07, freq=2.2, flat=True, seed=seed, cols=lambda q: mix(c, '#5f3b25', .30 * (.5 + .5 * math.sin(q.y * 9 + noise.noise(q * 1.5) * 4))))
b.lathe([(1.9, -.6), (1.75, .1), (1.7, .7)], 11, BARK[1], smooth=False); b.poly([(math.sin(2 * math.pi * k / 11) * 1.7, .7, math.cos(2 * math.pi * k / 11) * 1.7) for k in range(11)], PALE); b.poly([(math.sin(2 * math.pi * k / 11) * 1.1, .71, math.cos(2 * math.pi * k / 11) * 1.1) for k in range(11)], '#c4935c')
for s in (-1, 1): carve(s * .72, 1.35, .1, .62, .95, .7, CAR, 3 + s); carve(s * .78, .85, .55, .5, .3, .72, CAR, 5 + s, 1); carve(s * .62, 5.95, -.02, .27, .30, .16, CAR, 7 + s, 1); b.blob(s * .27, 5.42, .77, .075, .09, .05, DRK, sub=1, amp=0); carve(s * 1.28, 3.35, .55, .36, .42, .85, CAR, 9 + s); carve(s * 1.12, 2.95, 1.12, .34, .30, .30, '#8a5633', 11 + s, 1)
carve(0, 2.9, 0, 1.32, 1.75, 1.08, CAR, 1); carve(0, 2.85, .42, .92, 1.35, .80, BEL, 2); carve(0, 5.2, .05, .84, .82, .78, CAR, 4); carve(0, 5.0, .72, .42, .32, .42, BEL, 6); b.blob(0, 5.16, 1.10, .16, .12, .10, DRK, sub=1, amp=0)
b.box(-1.75, 2.35, 1.25, 1.75, 3.65, 1.43, '#7a4f33', ch=.05); b.text('BEAR', 0, 3.07, 1.43, .58, '#f3e2b0', .04, res=1); b.text('WITH US', 0, 2.52, 1.43, .5, '#f3e2b0', .04, res=1)
done(b, 700, 1.2, .6, slim=.02, w=3.8, d=3.8, h=6.5)

b = B('canopy_walk', 48)   # platforms on trunks and a hanging bridge over the road (+z = back along it), 8.6 m clear, 31 m between the legs
def rope(z): return lambda x: V3((x, 9.4 - .8 * (1 - (x / 13.6) ** 2), z))
for s in (-1, 1):
    for x in (15.8, 19.2):
        for z in (-1.9, 1.9): log(b, (s * x, -7, z), (s * x, 12.6 if x < 17 else 12.6, z), .24, int(x), 7)
    for y0, y1 in ((.6, 4.6), (4.8, 8.8)):
        for z in (-1.9, 1.9): b.beam((s * 15.8, y0, z), (s * 19.2, y1, z), .14, .16, WOOD); b.beam((s * 19.2, y0, z), (s * 15.8, y1, z), .14, .16, WOOD)
    b.box(s * 13.6, 9.2, -2.3, s * 19.8, 9.45, 2.3, WOOD); [b.beam((s * 14, h, z), (s * 19.6, h, z), .09, .11, DWOOD) for h in (10.0, 10.5) for z in (-2.2, 2.2)]; [b.beam((s * 19.6, h, -2.2), (s * 19.6, h, 2.2), .09, .11, DWOOD) for h in (10.0, 10.5)]; [b.beam((s * 14, 9.4, z), (s * 14, 10.6, z), .12, .12, DWOOD) for z in (-2.2, -.9, .9, 2.2)]
    with b.at(s * 17.5, 0, 0): gable(b, -2.6, 2.6, -2.4, 2.4, 12.4, 14.4, ROOF, over=.5, t=.14)
    b.box(s * 17.5 - .16, 12.1, -.16, s * 17.5 + .16, 12.4, .16, LAMPM)
    for i in range(11): y = .3 + i * .84; b.beam((s * 19.75, y, .5 + .0 * i), (s * 19.75, y, 1.5), .07, .07, WOOD)
    [b.beam((s * 19.75, 0, z), (s * 19.75, 9.4, z), .08, .08, DWOOD) for z in (.5, 1.5)]
N = 38
for i in range(N): x = -13.6 + 27.2 * (i + .5) / N; q = rope(0)(x); b.box(x - .27, q.y - .04, -.85, x + .27, q.y + .04, .85, [WOOD, '#96663f', '#b58252'][i % 3])
for z in (-.92, .92):
    for h, r in ((0, .05), (1.05, .045), (.55, .03)): b.tube([rope(z)(-13.6 + 27.2 * i / 12) + V3((0, h, 0)) for i in range(13)], r, '#cbb58a', 4)
    [b.beam(rope(z)(x), rope(z)(x) + V3((0, 1.05, 0)), .04, .04, '#cbb58a') for x in (-13.6 + 27.2 * i / 19 for i in range(1, 19))]
done(b, 1500, 2, .5, slim=.03, w=42, d=6, h=15)

b = B('watermill', 49)   # boarded house on a tall stone foot, the wheel hangs on the -x side; front at +z
ws = block(b, -4, 4, -3.5, 3.5, 0, 4.4, BOARDT)
for j in range(11):
    y = -.9 * (j + 1); k = .05 * j
    for x0, z0, x1, z1 in ((-4.25 - k, 3.0, 4.25 + k, 3.75 + k), (-4.25 - k, -3.75 - k, 4.25 + k, -3.0), (-4.25 - k, -3, -3.4, 3), (3.4, -3, 4.25 + k, 3)):
        n = 7 if x1 - x0 > 3 else 1; m = 1 if n > 1 else 5
        for i in range(n):
            for q in range(m): b.box(x0 + (x1 - x0) * i / n, y, z0 + (z1 - z0) * q / m, x0 + (x1 - x0) * (i + 1) / n, y + .9, z0 + (z1 - z0) * (q + 1) / m, mix('#878378', '#aaa398', abs(math.sin(i * 2.7 + j * 4.3 + q * 1.9))), skip='bt')
b.box(-4.4, -.12, -3.9, 4.4, .06, 3.9, '#b3ada2'); [W.box(u - .16, 0, u + .16, 4.4, 0, .14, WHITE) for W in ws for u in (.16, W.w - .16)]
gable(b, -4, 4, -3.5, 3.5, 4.4, 8.4, ROOF, over=.8); [b.poly(q if s > 0 else q[::-1], BOARDT) for s in (1, -1) for q in ([(-4, 4.4, s * 3.5), (4, 4.4, s * 3.5), (0, 8.4, s * 3.5)],)]
F, R_, K, L_ = ws; F.box(3.1, 0, 4.9, 2.5, 0, .14, ACC); [win(F, u, 1.2, 1.1, 1.4) for u in (1.7, 6.3)]; win(F, 4, 5.0, 1.1, 1.3); [win(W, u, 1.2, 1.1, 1.4) for W in (R_, L_, K) for u in (1.9, W.w - 1.9)]; b.box(-.18, 2.7, 3.6, .18, 3.0, 3.9, LAMPM)
b.box(-4.9, -3.4, -.3, -4.0, -2.8, .3, DWOOD); [b.beam((-6.6, -11, z), (-6.6, -2.7, 0), .3, .3, DWOOD) for z in (-2.2, 2.2)]; b.tube([(-7.0, -3, 0), (-3.9, -3, 0)], .16, IRON, 8, caps=True)
done(b, 1500, 2, .6, slim=.04, w=9, d=9, h=9)
b = B('mill_wheel', 50); R, n = 3.3, 14   # turns around z
for z in (-.62, .62):
    for i in range(n): a, c = 2 * math.pi * i / n, 2 * math.pi * (i + 1) / n; [b.beam((math.cos(a) * r, math.sin(a) * r, z), (math.cos(c) * r, math.sin(c) * r, z), .12, .3, WOOD, skip='e') for r in (R - .25, R - 1.0)]
    for i in range(7): a = 2 * math.pi * i / 7; b.beam((0, 0, z), (math.cos(a) * (R - .3), math.sin(a) * (R - .3), z), .14, .16, DWOOD)
for i in range(n): a = 2 * math.pi * i / n; d = V3((math.cos(a), math.sin(a), 0)); b.beam(d * (R - 1.05), d * (R + .12), 1.3, .09, '#8a5a3c')
b.tube([(0, 0, -.8), (0, 0, .8)], .3, IRON, 8, caps=True); done(b, 900, 1.5, .4, w=7, d=2)

# ---- the covered bridge ------------------------------------------------------------------------------------------------------------------
b = B('covered_bay', 50)   # 6 m of it along z, 6.5 m clear on both sides
hw = 6.5
for s in (-1, 1):
    X = s * hw
    b.box(X - .18, -.6, -3.0, X + .18, 5.9, -2.64, DWOOD); b.box(X - .18, -.6, -.18, X + .18, 5.9, .18, DWOOD) if 0 else None
    b.box(X - .2, 5.5, -3, X + .2, 5.9, 3, WOOD, skip='fk'); b.box(X - .16, 1.35, -3, X + .16, 1.6, 3, WOOD, skip='fk')
    for i in range(3): z = -3 + i * 2; b.beam((X, 1.5, z), (X, 5.6, z + 2), .12, .26, WOOD, skip='e'); b.beam((X, 1.5, z + 2), (X, 5.6, z), .12, .26, WOOD, skip='e')
    o = Wall(b, (X + s * .22, -1.0, 3 * s), (0, 0, -s), 6); o.quad(0, 0, 6, 2.5, BOARDT); o.quad(0, 5.6, 6, 7.0, BOARDT); i_ = Wall(b, (X + s * .16, -1.0, -3 * s), (0, 0, s), 6); i_.quad(0, 0, 6, 2.5, BOARD); i_.quad(0, 5.6, 6, 7.0, BOARD)
    b.beam((X, 4.3, -2.82), (s * (hw - 1.9), 5.8, -2.82), .24, .24, WOOD)
b.box(-hw, 5.75, -3.0, hw, 6.1, -2.64, WOOD); b.beam((0, 6.1, -2.82), (0, 9.2, -2.82), .22, .22, WOOD); [b.beam((s * hw * .5, 6.1, -2.82), (0, 7.9, -2.82), .18, .18, WOOD) for s in (-1, 1)]
k = (9.6 - 5.9) / (hw + .2)
for s in (-1, 1): q = [(s * (hw + 1.2), 5.9 - k * 1.0, 3), (s * (hw + 1.2), 5.9 - k * 1.0, -3), (0, 9.6, -3), (0, 9.6, 3)]; b.poly(q if s > 0 else q[::-1], ROOF); q = [(x, y - .2, z) for x, y, z in q]; b.poly(q[::-1] if s > 0 else q, BOARD); x, y = s * (hw + 1.2), 5.9 - k; b.quad(*([(x, y - .2, 3), (x, y - .2, -3), (x, y, -3), (x, y, 3)][::s]), WHITE)
b.lathe([(.4, 5.35), (.06, 5.6), (.04, 5.75)], 8, IRON, z=-.0); b.box(-.18, 5.3, -.18, .18, 5.36, .18, LAMPM); b.meta = {'view': 1500, 'lod': 1e6, 'hw': hw, 'w': 14, 'd': 6}; kit.add(b, dist=2.5, strength=.6)
b = B('covered_end', 51)   # portal, faces +z
f = lambda pts, m=BOARDT: (b.poly([(x, y, .3) for x, y in pts], m), b.poly([(x, y, -.1) for x, y in pts[::-1]], BOARD))
f([(-hw - .5, -1.2), (-hw + .5, -1.2), (-hw + .5, 4.4), (-hw + 1.6, 5.7), (-hw + 1.6, 7.0), (-hw - .5, 5.75)]); f([(hw - .5, -1.2), (hw + .5, -1.2), (hw + .5, 5.75), (hw - 1.6, 7.0), (hw - 1.6, 5.7), (hw - .5, 4.4)]); f([(-hw + 1.6, 5.7), (hw - 1.6, 5.7), (hw - 1.6, 7.0), (0, 9.6), (-hw + 1.6, 7.0)])
A = [(-hw + .5, -1.2), (-hw + .5, 4.4), (-hw + 1.6, 5.7), (hw - 1.6, 5.7), (hw - .5, 4.4), (hw - .5, -1.2)]
for p, q in zip(A, A[1:]): b.beam((*p, .1), (*q, .1), .62, .34, WHITE)
for s in (-1, 1): b.beam((s * (hw + 1.7), 5.9 - k * 1.55, .35), (0, 9.72, .35), .3, .42, WHITE)
b.text('PINE CREEK', 0, 7.15, .3, .95, WHITE, .08, res=2); b.text('1911', 0, 6.25, .3, .6, WHITE, .08, res=2)
[(b.box(s * (hw - .1) - .16, 3.0, .45, s * (hw - .1) + .16, 3.5, .75, LAMPM), b.box(s * (hw - .1) - .22, 3.5, .3, s * (hw - .1) + .22, 3.6, .8, IRON)) for s in (-1, 1)]
b.meta = {'view': 1500, 'lod': 1e6, 'w': 15, 'd': 1}; kit.add(b, dist=2, strength=.5)
b = B('bridge_bent', 52)   # timber support, top at 0, reaches 30 m down
for x, t in ((-5.4, -.16), (-1.8, -.04), (1.8, .04), (5.4, .16)): b.beam((x, 0, 0), (x + t * 30, -30, 0), .5, .5, DWOOD)
b.box(-6.6, -.55, -.35, 6.6, 0, .35, WOOD)
for i in range(6): y0, y1 = -.8 - i * 5, -5.6 - i * 5; w0, w1 = 5.4 - y0 * .16, 5.4 - y1 * .16; b.beam((-w0, y0, .3), (w1, y1, .3), .2, .3, WOOD); b.beam((w0, y0, -.3), (-w1, y1, -.3), .2, .3, WOOD); b.beam((-w1 - .4, y1, 0), (w1 + .4, y1, 0), .3, .34, WOOD)
b.meta = {'view': 1500, 'w': 13, 'd': 1, 'lod': 1e6}; kit.add(b, dist=2, strength=.4)
b = B('abutment', 53)   # stone end of a bridge: top at 0, 16 wide, the bridge lies towards +z
for j in range(9): y = -1.2 * (j + 1); n = 7; [b.box(-8 + i * 16 / n + (.3 if j % 2 else 0) * (i > 0), y, -3, -8 + (i + 1) * 16 / n + (.3 if j % 2 else 0) * (i < n - 1), y + 1.2, .06 * math.sin(i * 5 + j * 3) + .5 + j * .12, mix('#8f8a80', '#aba499', abs(math.sin(i * 2.3 + j * 4.1))), ch=.08, skip='b') for i in range(n)]
b.box(-8.2, -.05, -3.2, 8.2, .02, .8, '#b3ada2') if 0 else None; b.meta = {'view': 1200, 'w': 16, 'd': 4, 'lod': 1e6}; kit.add(b, dist=1.5, strength=.6)
kit.write()
