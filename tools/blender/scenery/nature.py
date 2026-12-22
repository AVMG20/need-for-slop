"""Trees, shrubs, rocks, mesas."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
import bmesh

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../web/src/assets/models/scenery')
kit = Kit(os.path.join(OUT, 'nature.glb'))
V3 = Vector


def leafm(c, sway=0): return Mat(c, LEAF, 0, sway, 1)


def two(b, pts, m, n):
    b.poly(pts, m, None, n); b.poly(pts[::-1], m, None, n[::-1])


def clump(b, c, r, tree, cols, leaves=34, sub=1, ls=.34, squash=.86, sway=90, seed=0):
    """Foliage cloud: a displaced ball covered with leaf tufts that break up the outline. Normals follow the whole crown."""
    rng = b.rng
    c = V3(c); tree = V3(tree)
    lo, hi = tree.y - r * 1.6, tree.y + r * 1.9
    def col(p, k=0):
        t = max(0, min(1, (p.y - lo) / (hi - lo) + rng.uniform(-.02, .02) + k))
        return mix(cols[0], cols[1], min(1, t * 2)) if t < .5 else mix(cols[1], cols[2], t * 2 - 1)
    def nor(p): return ((p - c).normalized() * .55 + (p - tree).normalized() * .6 + V3((0, .12, 0))).normalized()
    Vs, F = ico(sub)
    off = V3((seed * 3.1 + c.x, c.y, c.z + seed))
    P = [c + V3((v.x, v.y * squash, v.z)) * r * (.90 + .26 * noise.noise(v * 1.7 + off) + (.20 * abs(noise.noise(v * 4.2 + off)) if sub > 1 else 0)) for v in Vs]
    for f in F:
        pts = [P[i] for i in f]
        b.poly(pts, leafm(col(sum(pts, V3()) / 3), sway), None, [nor(p) for p in pts])
    for i in range(leaves):
        y = 1 - 2 * (i + .5) / leaves; a = i * 2.39996 + seed; q = math.sqrt(1 - y * y)
        d = V3((math.cos(a) * q, y * squash, math.sin(a) * q)); p = c + d * r * (.93 + .26 * noise.noise(d.normalized() * 1.7 + off) + rng.uniform(-.03, .03))
        t = d.cross(V3((rng.uniform(-1, 1), rng.uniform(-1, 1), rng.uniform(-1, 1)))).normalized(); w = d.cross(t).normalized()
        s = r * ls * rng.uniform(.75, 1.25)
        lift = d.normalized() * s * rng.uniform(0, .28)
        A, Bp, C, D = p - t * s * .55, p - w * s * .52, p + t * s * 1.05 + lift, p + w * s * .52
        two(b, [A, Bp, C, D], leafm(col(C, .06), sway), [nor(p)] * 4)


def broadleaf(name, h, crown, clumps, cols, trunk, seed, leaves=52, far=True):
    """clumps: [(angle, out, y, r)]"""
    for lod in ((0, 1) if far else (0,)):
        b = B(name + ('_far' if lod else ''), seed)
        cy = h * crown; tc = V3((0, cy, 0))
        tr, n = trunk
        bark, bark2 = '#8b7a66', '#6d5e50'
        fork = h * .34
        b.tube([(0, -.3, 0), (0, .5, 0), (.05, fork * .6, .03), (0, fork, 0)], [tr * 1.5, tr * 1.05, tr * .9, tr * .85], bark, 5 if lod else 8)
        if not lod:
            for a, o, y, r in clumps[:4]:
                e = V3((math.cos(a) * o * .8, y, math.sin(a) * o * .8)); m = V3((e.x * .45, fork + (y - fork) * .55, e.z * .45))
                b.tube([(0, fork - .3, 0), m, e], [tr * .62, tr * .42, tr * .18], bark2, 5)
        for i, (a, o, y, r) in enumerate(clumps):
            if lod: clump(b, (math.cos(a) * o, y, math.sin(a) * o), r * 1.07, tc, cols, 0, 1 if i % 3 == 0 else 0, seed=i * 1.7 + seed)
            else: clump(b, (math.cos(a) * o, y, math.sin(a) * o), r, tc, cols, leaves, 2, .2, seed=i * 1.7 + seed)
        b.meta = {'lod': 55, 'view': 900}; kit.add(b, dist=2.2, strength=.55, grad=None)


G1 = ('#2f5f38', '#4f8c3c', '#8cb648'); G2 = ('#2c5a44', '#43804a', '#79ad55'); G3 = ('#4a6a2e', '#7d9a3a', '#b9bf58')
broadleaf('tree_plane_a', 9.5, .66, [(0.3, 1.9, 5.4, 1.9), (2.3, 2.0, 5.9, 2.0), (4.3, 1.8, 5.2, 1.8), (1.2, 1.0, 7.7, 1.9), (3.6, 1.1, 7.6, 1.8), (5.4, 1.5, 7.0, 1.7), (0, 0, 8.7, 1.5)], G1, (.24, 8), 3)
broadleaf('tree_plane_b', 7.6, .68, [(0.9, 1.4, 4.4, 1.5), (3.0, 1.5, 4.7, 1.6), (5.2, 1.4, 4.3, 1.5), (0, .4, 6.2, 1.7), (2.2, .9, 5.8, 1.4)], G2, (.19, 8), 4)
broadleaf('tree_oak', 8, .62, [(0.2, 3.0, 4.6, 2.1), (1.5, 2.7, 4.9, 2.2), (2.8, 3.1, 4.5, 2.0), (4.0, 2.8, 5.0, 2.2), (5.2, 2.9, 4.6, 2.1), (0.8, 1.3, 6.4, 2.1), (3.4, 1.2, 6.5, 2.2)], G3, (.38, 8), 5)
broadleaf('tree_street', 6.2, .7, [(0, 0, 4.1, 1.55), (1.4, .7, 5.0, 1.25), (4.2, .7, 4.9, 1.25)], G1, (.13, 8), 6)
broadleaf('tree_jacaranda', 7.4, .68, [(0.3, 2.3, 4.7, 1.7), (1.9, 2.2, 5.0, 1.7), (3.5, 2.4, 4.6, 1.7), (5.0, 2.1, 5.1, 1.7), (0, .3, 6.2, 1.9)], ('#5b4a9c', '#8d6fcb', '#c3a4ea'), (.2, 8), 7)


def umbrella_pine(name, h, seed):
    for lod in (0, 1):
        b = B(name + ('_far' if lod else ''), seed); rng = b.rng
        lean = rng.uniform(-.8, .8)
        top = V3((lean, h * .8, .3))
        b.tube([(0, -.3, 0), (0, .6, 0), (lean * .35, h * .4, .1), (lean * .8, h * .68, .25)], [.42, .3, .24, .2], '#8a5f46', 5 if lod else 8)
        tc = V3((lean, h * .55, .3))
        for i in range(8):
            a = i * 2 * math.pi / 7; o = 0 if i == 7 else h * .3 * rng.uniform(.85, 1.1)
            c = top + V3((math.cos(a) * o, h * (.10 if i == 7 else rng.uniform(-.02, .05)), math.sin(a) * o)); r = h * (.2 if i == 7 else .165)
            if not lod and i < 7: b.tube([(lean * .75, h * .62, .25), (c.x * .6 + lean * .3, h * .7, c.z * .6), tuple(c)], [.15, .11, .05], '#7a533d', 5)
            clump(b, c, r * (1.05 if lod else 1), tc, ('#2d5a3f', '#3f7a45', '#7aa04c'), 0 if lod else 34, (0 if i % 2 else 1) if lod else 2, .2, .56, 50, i * 1.3)
        b.meta = {'lod': 60, 'view': 1000}; kit.add(b, dist=2, strength=.5)


umbrella_pine('tree_pine_umbrella_a', 10, 8); umbrella_pine('tree_pine_umbrella_b', 7.5, 9)


def cypress(name, h, r, seed):
    for lod in (0, 1):
        b = B(name + ('_far' if lod else ''), seed); rng = b.rng
        b.tube([(0, -.3, 0), (0, 1, 0)], [.18, .16], '#7a5c46', 5)
        prof = [(.35, .5), (.8, 1.0), (.98, h * .25), (1, h * .4), (.82, h * .62), (.5, h * .82), (0.04, h)]
        n = 7 if lod else 11
        rows = [[V3((math.sin(2 * math.pi * k / n + j * .4) * q * r * rng.uniform(.88, 1.12), y, math.cos(2 * math.pi * k / n + j * .4) * q * r * rng.uniform(.88, 1.12))) for k in range(n)] for j, (q, y) in enumerate(prof)]
        def col(y): return leafm(mix('#264d38', '#5f8f45', max(0, min(1, y / h * 1.05 - .05))), 90)
        for j in range(len(rows) - 1):
            for k in range(n):
                l = (k + 1) % n; q = [rows[j][k], rows[j][l], rows[j + 1][l], rows[j + 1][k]]
                b.poly(q, col(sum((p.y for p in q)) / 4), None, [(V3((p.x, .35 * r, p.z))).normalized() for p in q])
        if not lod:
            for i in range(104):
                y = h * (i + 1) / 118 + .4; q = .04
                for (q0, y0), (q1, y1) in zip(prof, prof[1:]):
                    if y0 <= y <= y1: q = q0 + (q1 - q0) * (y - y0) / (y1 - y0)
                a = i * 2.39996; d = V3((math.sin(a), 0, math.cos(a))); t = V3((d.z, 0, -d.x)); p = d * q * r * .95 + V3((0, y, 0)); s = .34 * rng.uniform(.8, 1.3) * min(1, r)
                two(b, [p - t * s * .5, p - V3((0, s * .6, 0)), p + t * s * .5, p + d * s * .45 + V3((0, s * 1.6, 0))], col(y + 1), [(d + V3((0, .35, 0))).normalized()] * 4)
        b.meta = {'lod': 50, 'view': 900}; kit.add(b, dist=2, strength=.35)


cypress('tree_cypress_a', 9, 1.05, 10); cypress('tree_cypress_b', 6.5, .8, 11)


def spruce(name, h, r, tiers, seed, cols=('#1f4a3c', '#2f6a49', '#6b9c58')):
    for lod in (0, 1):
        b = B(name + ('_far' if lod else ''), seed); rng = b.rng
        b.tube([(0, -.4, 0), (0, h * .5, 0)], [h * .028, h * .015], '#6b4c3a', 5)
        T = max(3, tiers - 3) if lod else tiers
        for i in range(T):
            t = i / T; y0 = h * (.1 + .78 * t); rr = r * (1 - t) ** .85 * (1.0 + .08 * math.sin(i * 2.3)) + .12; hh = h / T * 1.75
            n = 7 if lod else 11
            pts, vals = [], []
            for k in range(n * 2):
                a = math.pi * k / n + i * .7
                q = (rng.uniform(.92, 1.12) if k % 2 == 0 else rng.uniform(.62, .74)) * rr
                pts.append(V3((math.sin(a) * q, y0 - (0.10 * rr + (.18 if k % 2 == 0 else 0) * rr) + rng.uniform(-.05, .05) * rr, math.cos(a) * q)))
            apex = V3((0, y0 + hh * .72, 0))
            k0 = .35 + .5 * t
            ca, ct = mix(cols[0], cols[1], k0), mix(cols[1], cols[2], .25 + .6 * t)
            for k in range(n * 2):
                p, q = pts[k], pts[(k + 1) % (n * 2)]
                ns = [(V3((x.x, 0, x.z)).normalized() + V3((0, .55, 0))).normalized() for x in (p, q)] + [V3((0, 1, 0))]
                b.poly([p, q, apex], leafm('#fff', 60), None, ns, cols=[ct, ct, ca])
                if not lod: b.poly([q, p, V3((0, y0 + hh * .15, 0))], leafm(shade(cols[0], .8), 60), None, [(x + V3((0, -.4, 0))).normalized() for x in (ns[1], ns[0], V3((0, -1, 0)))])
        b.meta = {'lod': 60, 'view': 1100}; kit.add(b, dist=2.5, strength=.5, grad=None)


spruce('tree_spruce_a', 13, 2.7, 8, 12); spruce('tree_spruce_b', 9.5, 2.3, 7, 13); spruce('tree_spruce_c', 6, 1.6, 6, 14)


def palm(name, h, bend, nf, fl, seed, skirt=True):
    for lod in (0, 1):
        b = B(name + ('_far' if lod else ''), seed); rng = b.rng
        n = 3 if lod else 9
        path = [V3((bend * (k / n) ** 1.8, h * k / n - (.3 if k == 0 else 0), 0)) for k in range(n + 1)]
        rs = [.17 * (1 + .55 * max(0, 1 - k / n * 5)) - .04 * k / n for k in range(n + 1)]
        if lod: b.tube(path, rs, '#a08b72', 4)
        else:
            for k in range(n):
                b.tube([path[k], path[k].lerp(path[k + 1], .86), path[k + 1]], [rs[k] * .92, rs[k] * 1.16, rs[k] * .95], ['#a8937a', '#98836b'][k % 2], 7)
        c = path[-1] + V3((0, .1, 0))
        if not lod:
            b.blob(c.x, c.y - .15, c.z, .34, .42, .34, '#8f7a4e', sub=1, seed=seed)
            for i in range(4): a = i * 1.7; b.blob(c.x + math.cos(a) * .32, c.y - .35, c.z + math.sin(a) * .32, .15, .17, .15, '#b5762f', sub=0)
        def frond(a, el, L, col0, col1, seg, sway):
            d = V3((math.cos(a), 0, math.sin(a))); s = V3((-d.z, 0, d.x))
            rib = []
            for k in range(seg + 1):
                t = k / seg
                rib.append(c + d * (L * (t * math.cos(el) * (1 - .12 * t))) + V3((0, L * (math.sin(el) * t - .78 * t * t), 0)))
            for k in range(seg):
                p, q = rib[k], rib[k + 1]; t0, t1 = k / seg, (k + 1) / seg
                wd = L * .27 * math.sin(math.pi * min(1, .16 + t0 * .86)) ** .8
                f = (q - p).normalized()
                for sd in (-1, 1):
                    up = (V3((0, 1, 0)) * .9 + s * sd * .25 + d * .25).normalized()
                    if lod:
                        w1 = L * .27 * math.sin(math.pi * min(1, .16 + t1 * .86)) ** .8 if k < seg - 1 else 0.02
                        o0, o1 = p + s * sd * wd * .8 - V3((0, wd * .45, 0)), q + s * sd * w1 * .8 - V3((0, w1 * .45, 0))
                        two(b, [p, q, o1, o0], leafm(mix(col0, col1, t0), sway), [up] * 4)
                    else:
                        tip = p + s * sd * wd + f * wd * .75 - V3((0, wd * (.42 + .25 * t0), 0))
                        mid = p.lerp(tip, .5) + V3((0, wd * .1, 0)) + f * L / seg * .5
                        two(b, [p, q, mid.lerp(tip, .45) + f * .05, tip], leafm(mix(col0, col1, t0 * .8 + rng.uniform(0, .25)), sway), [up] * 4)
        N = max(6, nf - 5) if lod else nf
        for i in range(N):
            a = i * 2.39996 + seed; t = i / N
            frond(a, 1.15 - 1.25 * t, fl * (.82 + .2 * math.sin(i * 1.9)), '#3f7440', '#93b454' if t < .7 else '#8b9a4c', 4 if lod else 9, 120)
        if skirt and not lod:
            for i in range(9): frond(i * 2.4 + 1, -1.05, fl * .42, '#8a6b45', '#b8945c', 4, 40)
        b.meta = {'lod': 60, 'view': 1000}; kit.add(b, dist=1.5, strength=.35)


palm('tree_palm_a', 11, .9, 17, 3.3, 15); palm('tree_palm_b', 7.5, -1.6, 15, 3.4, 16, False); palm('tree_palm_c', 14, .5, 17, 3.0, 17); palm('tree_palm_small', 2.6, .25, 11, 2.3, 18, False)


# ---- low plants ---------------------------------------------------------------------------------------------------------
def shrub(name, parts, cols, seed, leaves=34, ls=.28, flowers=None):
    b = B(name, seed); rng = b.rng
    for i, (x, y, z, r) in enumerate(parts):
        clump(b, (x, y, z), r, (0, 0, 0), cols, leaves, 1, ls, .8, 14, i * 2.1)
        if flowers:
            for k in range(9):
                a, q = rng.uniform(0, 6.28), rng.uniform(.25, .98); s = math.sqrt(1 - q * q); d = V3((math.cos(a) * s, q * .85, math.sin(a) * s))
                p = V3((x, y, z)) + d * r * 1.12; t = d.orthogonal().normalized(); w = d.cross(t); f = r * .16
                b.poly([p + t * f, p + w * f, p - t * f, p - w * f], leafm(flowers, 14), None, [d] * 4)
    b.meta = {'view': 230, 'lod': 32}; kit.add(b, dist=1, strength=.5)
    f = B(name + '_far', seed)
    for i, (x, y, z, r) in enumerate(parts): clump(f, (x, y, z), r * 1.1, (0, 0, 0), cols, 0, 0, ls, .8, 14, i * 2.1)
    f.meta = b.meta; kit.add(f, dist=1, strength=.5)


shrub('shrub_a', [(0, .45, 0, .75), (.75, .35, .2, .5), (-.6, .32, -.2, .5)], G1, 21)
shrub('shrub_b', [(0, .6, 0, .9), (.5, .35, .6, .55)], G2, 22)
shrub('shrub_flower', [(0, .5, 0, .8), (.8, .4, .1, .55), (-.6, .35, .3, .5)], G1, 23, flowers='#e2518a')
shrub('shrub_dry', [(0, .3, 0, .5), (.45, .22, .2, .35), (-.4, .25, -.1, .36)], ('#6f6a3e', '#98904f', '#c2b56c'), 24, 40, .4)
shrub('shrub_sage', [(0, .26, 0, .45), (-.42, .2, .2, .3)], ('#5f7062', '#8a9a80', '#b9bf9c'), 25, 40, .4)

b = B('hedge', 26)   # 4 m piece
for i in range(5):
    x = -1.6 + i * .8
    clump(b, (x, .55, 0), .52, (x, .1, 0), G2, 26, 1, .26, 1.15, 0, i)
b.meta = {'view': 260, 'len': 4}; kit.add(b, dist=1, strength=.5)

for nm, cols, H, n in (('grass_green', ('#4f8c3c', '#9cc255'), .55, 20), ('grass_dry', ('#a98f4c', '#dcc583'), .6, 22), ('reed', ('#6d7a3a', '#c9b86a'), 1.5, 22)):
    b = B(nm, 27); rng = b.rng
    for i in range(n):
        a = i * 2.4; r = .45 * math.sqrt(i / n); p = V3((math.cos(a) * r, -.05, math.sin(a) * r)); o = V3((math.cos(a + .4), 0, math.sin(a + .4))) * H * rng.uniform(.1, .5) + V3((0, H * rng.uniform(.6, 1.1), 0))
        s = V3((-math.sin(a * 3), 0, math.cos(a * 3))) * .05
        two(b, [p - s, p + s, p + o], leafm(mix(cols[0], cols[1], rng.random()), 30), [V3((0, 1, 0))] * 3)
    b.meta = {'view': 110, 'shadow': 0}; kit.add(b, strength=0)

b = B('agave', 28); rng = b.rng
for i in range(22):
    a = i * 2.39996; t = i / 22; el = .25 + 1.05 * t; L = 1.05 - .35 * t
    d = V3((math.cos(a), 0, math.sin(a))); s = V3((-d.z, 0, d.x))
    p0, p1, p2 = d * .1, d * L * .55 * math.cos(el) + V3((0, L * .6 * math.sin(el), 0)), d * L * math.cos(el) + V3((0, L * math.sin(el), 0)); u = V3((0, 1, 0))
    for sd in (-1, 1):
        n = [(u + s * sd * -.5).normalized()] * 4
        c = leafm(mix('#5b8a78', '#9fbf9a', t), 0)
        two(b, [p0, p0 + s * sd * .09, p1 + s * sd * .13 + V3((0, .06, 0)), p1], c, n); two(b, [p1, p1 + s * sd * .13 + V3((0, .06, 0)), p2], c, n[:3])
b.meta = {'view': 170}; kit.add(b, dist=.6, strength=.7)

b = B('cactus_saguaro', 29)
def cact(path, r):
    n = 12
    pts = [V3(p) for p in path]
    for i in range(len(pts) - 1):
        d = (pts[i + 1] - pts[i]).normalized()
    b.tube(pts, [r * .9] + [r] * (len(pts) - 3) + [r * .8, r * .25], '#5d8a4e', 10)
    for k in range(5):  # ribs
        a = 2 * math.pi * k / 5
        def off(i):
            d = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized(); u = V3((0, 0, 1)); w = d.cross(u).normalized(); u = w.cross(d)
            return u * math.cos(a) + w * math.sin(a)
        b.tube([p + off(i) * r * (.86 if i < len(pts) - 2 else .55) for i, p in enumerate(pts[:-1])], r * .2, '#8bb06a', 4)
cact([(0, -.2, 0), (0, 1.5, 0), (.03, 3.3, 0), (0, 4.9, 0), (0, 5.4, 0), (0, 5.6, 0)], .36)
cact([(.2, 1.9, 0), (.8, 1.95, .05), (1.15, 2.4, .08), (1.18, 3.4, .08), (1.18, 3.9, .08), (1.18, 4.05, .08)], .23)
cact([(-.2, 2.5, 0), (-.65, 2.55, -.05), (-.95, 2.9, -.08), (-.97, 3.7, -.08), (-.97, 4.15, -.08), (-.97, 4.3, -.08)], .21)
b.meta = {'view': 500}; kit.add(b, dist=.7, strength=.6)

b = B('cactus_pear', 30); rng = b.rng
for i in range(11):
    a = i * 2.4; lvl = i // 4; r = .28 + .32 * (i % 4) / 4; y = .3 + lvl * .42
    with b.at(math.cos(a) * r, y, math.sin(a) * r, ry=rng.uniform(0, 180), rz=rng.uniform(-28, 28)): b.blob(0, 0, 0, .27, .34, .08, leafm(mix('#4f8a5c', '#9dba6c', lvl / 2.5), 0), sub=1, amp=.03); b.blob(.1, .34, 0, .06, .09, .06, '#d8446a', sub=0, amp=0)
b.meta = {'view': 170}; kit.add(b, dist=.6)

b = B('tree_dead', 31)
b.tube([(0, -.3, 0), (.1, 1.2, 0), (-.1, 2.6, .1), (.3, 3.9, 0)], [.3, .22, .16, .05], '#a59a8c', 7)
for p in ([(0, 1.6, 0), (.9, 2.5, .3), (1.3, 3.4, .2)], [(-.05, 2.2, 0), (-.8, 2.9, -.4), (-1.0, 3.8, -.3)], [(.9, 2.5, .3), (1.6, 2.7, .7)], [(-.1, 2.6, .1), (.1, 3.2, .8)]): b.tube(p, [.12, .08, .03][:len(p)], '#b3a898', 5)
b.meta = {'view': 400}; kit.add(b, dist=1)


# ---- rocks: real chiselled blocks, clipped by planes, bevelled, painted in strata ----------------------------------------------
def chisel(b, size, seed, bands, planes=13, bevel=.07, sink=.12, m=TINT, y0=0, flat_top=False, x=0, z=0):
    rng = random.Random(seed)
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=2)
    for i in range(planes):
        n = V3((rng.gauss(0, 1), rng.gauss(0, .75) + .2, rng.gauss(0, 1))).normalized()
        if flat_top and n.y > .5: n.y *= .2; n.normalize()
        d = rng.uniform(.68, .95)
        g = bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=n * d, plane_no=n, clear_outer=True)
        ed = [e for e in g['geom_cut'] if isinstance(e, bmesh.types.BMEdge)]
        if len(ed) > 2: bmesh.ops.contextual_create(bm, geom=ed)
    if bevel: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, segments=1, affect='EDGES', clamp_overlap=True)
    if len(bands) > 1:
        for k in range(1, len(bands) * 2):
            y = -1 + 2 * k / (len(bands) * 2) + rng.uniform(-.05, .05)
            bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, y, 0), plane_no=V3((rng.uniform(-.06, .06), 1, rng.uniform(-.06, .06))))
    bm.normal_update()
    sx, sy, sz = size
    for f in bm.faces:
        c = f.calc_center_median()
        k = int((c.y + 1) / 2 * len(bands) * 1.999) % len(bands)
        col = mix(bands[k], '#ffffff', .22 if f.normal.y > .75 else 0)
        pts = [V3((x + v.co.x * sx, y0 + (v.co.y + 1 - sink * 2) * sy, z + v.co.z * sz)) for v in f.verts]
        n = V3()
        for i in range(len(pts)): n += (pts[i] - pts[0]).cross(pts[(i + 1) % len(pts)] - pts[0])
        fn = V3((f.normal.x / sx, f.normal.y / sy, f.normal.z / sz))
        if n.dot(fn) < 0: pts.reverse()
        if max(p.y for p in pts) < -.05: continue
        b.poly(pts, Mat(col, m))
    bm.free()


GREY = ['#a9a49c', '#b8b2a8', '#9c978f']
for i, (nm, s) in enumerate((('rock_a', (1.5, 1.0, 1.2)), ('rock_b', (2.4, 1.5, 1.8)), ('rock_c', (.8, .5, .65)), ('rock_d', (3.6, 3.2, 2.8)))):
    b = B(nm, 40 + i); chisel(b, s, 40 + i * 3, GREY, 12, .06)
    if nm in ('rock_a', 'rock_b'): chisel(b, tuple(q * .42 for q in s), 60 + i, GREY, 10, .08, x=s[0] * .95, z=s[2] * .5)
    b.meta = {'view': 260 if s[0] < 2 else 700, 'lod': 40}; kit.add(b, slim=.03 * s[0], dist=1.6, strength=.7)

RED = ['#b9694a', '#cc8a62', '#a3543c', '#dcb490', '#b26247']


def strata(b, R, H, seed, talus=.28, segs=30, squash=1.0, bands=RED, cap=True, waist=0, x=0, z=0):
    """Mesa / butte: talus slope with gullies, a tall fluted cliff with thin painted beds, a ledge and a smaller cap cliff."""
    rng = random.Random(seed); off = V3((seed * 1.7, seed * .9, 0))
    A = 1 + talus
    lay = [(-1.5, A * 1.12, 0, 1), (H * .10, A * .98, 0, 1), (H * .22, 1 + talus * .42, 0, 1), (H * .31, 1.03, 1, .6)]
    beds = sorted(rng.uniform(.36, .70) for _ in range(3))
    y0 = .31
    for i, q in enumerate(beds + [.73]):
        t = (q - .31) / .42
        lay.append((H * (q - .022), 1.0 - .05 * t - waist * math.sin(math.pi * q), 2 if i % 2 else 0, 0)); lay.append((H * q, 1.0 - .05 * t - waist * math.sin(math.pi * q) + .012, 3 if i % 2 else 4, 0))
    lay += [(H * .775, .86 - waist * .7, 1, .3), (H * .86, .835 - waist * .6, 2, 0), (H * .88, .85 - waist * .5, 3, 0), (H * .975, .835 - waist * .4, 0, 0), (H * .98, .86 - waist * .4, 4, 0), (H, .845 - waist * .4, 4, 0)]
    rows = []
    for yy, r, c, soft in lay:
        row = []
        for i in range(segs):
            a = 2 * math.pi * i / segs; d = V3((math.cos(a), 0, math.sin(a)))
            big = noise.noise(d * 1.2 + off) * .36 + noise.noise(d * 2.7 + off) * .2
            flute = -abs(noise.noise(d * 6.5 + off)) * .30 + (.05 if i % 2 else -.03)
            gully = -abs(noise.noise(d * 5.0 - off)) * .25 * soft
            f = 1 + big + flute * (1 - soft) + gully
            row.append(V3((x + d.x * R * r * f, yy, z + d.z * R * r * f * squash)))
        rows.append((row, bands[c % len(bands)]))
    for (Q, _), (C, c) in zip(rows, rows[1:]):
        for i in range(segs):
            j = (i + 1) % segs
            b.quad(Q[j], Q[i], C[i], C[j], Mat(shade(c, 1 + .035 * math.sin(i * 2.7)), TINT))
    top = rows[-1][0]; cen = sum(top, V3()) / segs + V3((0, H * .01, 0))
    for i in range(segs): b.poly([top[(i + 1) % segs], top[i], cen], Mat(mix(bands[3], '#ffffff', .12), TINT))


for nm, R, H, sq, seed, w in (('mesa_a', 30, 44, .72, 3, 0), ('mesa_b', 48, 38, .6, 5, 0), ('butte', 13, 46, .85, 7, .02), ('spire', 5.2, 32, .9, 9, .10)):
    b = B(nm, seed); strata(b, R, H, seed, .5 if nm != 'spire' else .8, 56 if R > 20 else 30, sq, waist=w); b.meta = {'view': 4000, 'shadow': 1}; kit.add(b, dist=8, strength=.6)
b = B('hoodoo', 50)
for i, (x, z, h, r) in enumerate(((0, 0, 9, 1.5), (3.6, 1.2, 6.5, 1.2), (-3, 1.6, 5.2, 1.1))):
    strata(b, r, h, 11 + i, 1.1, 14, 1, waist=.16, x=x, z=z)
    chisel(b, (r * 1.25, r * .5, r * 1.15), 80 + i, ['#e2a878'], 9, .08, y0=h * .98, x=x, z=z, sink=.05)
b.meta = {'view': 900}; kit.add(b, dist=3, strength=.7)
b = B('cliff_block', 51)   # layered block that stands next to the road
for i, (x, z, s) in enumerate(((0, 0, (5, 4.4, 3.2)), (6.2, .8, (3.4, 2.9, 2.6)), (-5.6, .6, (3.2, 2.2, 2.4)))): chisel(b, s, 90 + i, RED, 11, .04, flat_top=True, x=x, z=z)
b.meta = {'view': 900}; kit.add(b, dist=2.5, strength=.8)
b = B('rock_red_a', 52); chisel(b, (1.7, 1.1, 1.3), 97, RED[:3], 12, .06); chisel(b, (.7, .5, .6), 99, RED[:3], 10, .08, x=1.9, z=.7); b.meta = {'view': 350}; kit.add(b, dist=1.5, strength=.7)
b = B('rock_red_b', 53); chisel(b, (3.0, 2.3, 2.4), 93, RED, 13, .05); b.meta = {'view': 700}; kit.add(b, dist=2, strength=.7)

# natural arch over the road: 30 m span, 17 m clear
b = B('rock_arch', 54); rng = random.Random(5)
N, M_ = 26, 14
rows = []
for i in range(N + 1):
    t = i / N; a = math.pi * (1 - t); c = V3((math.cos(a) * 24, math.sin(a) ** .8 * 21 - 1.5, 0))
    d = V3((-math.sin(a) * 24, math.cos(a) * 21, 0)).normalized(); up = V3((-d.y, d.x, 0)) * (1 if math.cos(a) else 1)
    out = V3((math.cos(a), math.sin(a), 0))
    thick = 5.0 + 6.0 * abs(math.cos(a)) ** 3; deep = 5.2 + 5.5 * abs(math.cos(a)) ** 3
    row = []
    for k in range(M_):
        q = 2 * math.pi * k / M_; n = 1 + .28 * noise.noise(V3((i * .35, math.cos(q) * 1.4, math.sin(q) * 1.4 + 9)))
        cq, sq_ = math.cos(q), math.sin(q); sup = (abs(cq) ** 4 + abs(sq_) ** 4) ** -.25
        row.append(c + out * cq * sup * thick * .62 * n + V3((0, 0, sq_ * sup * deep * .62 * n)))
    rows.append(row)
bm = bmesh.new()
gv = [[bm.verts.new(p) for p in r] for r in rows]
for A, C in zip(gv, gv[1:]):
    for k in range(M_): bm.faces.new((A[k], A[(k + 1) % M_], C[(k + 1) % M_], C[k]))
cuts, y = [], -2.0
while y < 30: y += rng.uniform(1.1, 3.4); cuts.append(y)
for y in cuts: bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, y, 0), plane_no=V3((.03, 1, .05)))
for f in bm.faces:
    c = f.calc_center_median(); k = sum(1 for y in cuts if c.y + .03 * c.x + .05 * c.z > y)
    b.poly([v.co.copy() for v in f.verts], Mat(RED[[0, 1, 0, 3, 2, 1, 4, 0, 3, 1][k % 10]], TINT))
bm.free()
b.meta = {'view': 3000, 'span': 34, 'clear': 14}; kit.add(b, dist=8, strength=.6)
kit.write()
