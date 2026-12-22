"""City buildings: stackable storeys (street level, middle, roof) in five styles, plus whole low buildings."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../web/src/assets/models/scenery')
kit = Kit(os.path.join(OUT, 'city.glb'))

STONE, CONC, DARK, WHITE = '#d9cfbb', '#b9b4aa', '#3a3d46', '#f3eee3'
ROOF, TAR, METAL, IRON = '#8d8a86', '#5b5a60', '#a9afb6', '#2c3038'
W1 = Mat('#ffffff', TINT)
WB = Mat('#ffffff', TINT, 0, 1)
W2 = Mat('#ffffff', TINT2)
ACC = Mat('#ffffff', ACCENT)


def shopfront(W, u0, u1, h, style, rng, lod=0):
    """Street-level bay: pilasters, plinth, big pane, fascia with a sign, awning."""
    b, m = W.b, .28
    rng = random.Random(int(W.rnd(u0) * 1e6))
    seed = rng.random()
    y0, y1, y2 = .5, h - 1.35, h - .55
    door = style == 'door'
    # wall around
    W.ring(u0, 0, u1, h, u0 + m, 0.02, u1 - m, y2 + .12, W2)
    if lod:
        W.quad(u0 + m, 0.02, u1 - m, y1, Mat('#3a2a22', SHOP, seed, 0, 3)); W.quad(u0 + m, y1, u1 - m, y2 + .12, Mat('#fff', SIGN, seed, 0, 1)); return
    d = -.45
    W.reveal(u0 + m, 0.02, u1 - m, y2 + .12, .45, W2, 0, '#8f8b84')
    fr = rng.choice(['#27303a', '#5a2f22', '#efe9dc', '#23453c', '#3c2b4a'])
    a0, a1 = u0 + m, u1 - m
    dw = 1.15
    dx = a0 + .15 if rng.random() < .5 else a1 - .15 - dw
    W.box(a0, .02, a1, y0, d, d + .1, shade(fr, .85))
    q = max(1, round((a1 - a0) / 1.7))
    W.quad(a0, y0, a1, y1, Mat(fr, SHOP, seed, 0, q), d)
    # door leaf in front of the pane
    W.box(dx, .02, dx + dw, y1 - .12, d, d + .14, fr)
    W.quad(dx + .14, .32, dx + dw - .14, y1 - .3, Mat(shade(fr, 1.1), SHOP, seed + .1, 4, 1), d + .16)
    W.box(dx + dw - .28, 1.0, dx + dw - .2, 1.5, d + .16, d + .24, '#d9b25a')
    # fascia + sign
    W.box(a0, y1, a1, y2 + .12, d, -.1, fr)
    W.quad(a0 + .1, y1 + .1, a1 - .1, y2 + .02, Mat('#fff', SIGN, seed, 0, 1), -.08)
    for i in range(3):
        uu = a0 + (a1 - a0) * (i + .5) / 3
        W.box(uu - .04, y2 + .16, uu + .04, y2 + .22, 0, .42, IRON); W.box(uu - .11, y2 + .02, uu + .11, y2 + .17, .32, .48, Mat('#ffe2a8', LAMP))
    if style == 'awning': awning(W, a0 - .1, a1 + .1, y1 + .02, 1.35, rng)


def awning(W, a0, a1, y, out, rng, drop=.62):
    b = W.b
    n = max(4, round((a1 - a0) / .42))
    p = W.p
    for i in range(n):
        u0, u1 = a0 + (a1 - a0) * i / n, a0 + (a1 - a0) * (i + 1) / n
        m = ACC if i % 2 else '#f6f1e6'
        dm = Mat('#c4c4c4', ACCENT) if i % 2 else '#cfc8bd'
        b.quad(p(u0, y - drop, out), p(u1, y - drop, out), p(u1, y, .02), p(u0, y, .02), m)
        b.quad(p(u1, y - drop - .02, out), p(u0, y - drop - .02, out), p(u0, y - .05, .02), p(u1, y - .05, .02), dm)
        um = (u0 + u1) / 2
        b.poly([p(u0, y - drop - .2, out), p(um, y - drop - .29, out), p(u1, y - drop - .2, out), p(u1, y - drop, out), p(u0, y - drop, out)], m)
        b.poly([p(u0, y - drop, out - .01), p(u1, y - drop, out - .01), p(u1, y - drop - .2, out - .01), p(um, y - drop - .29, out - .01), p(u0, y - drop - .2, out - .01)], dm)
    for u in (a0, a1):
        t = [p(u, y - drop, out), p(u, y, .02), p(u, y - drop, .02)]
        b.poly(t, '#e3dccf'); b.poly(t[::-1], '#e3dccf')


def entrance(W, u0, u1, h, rng, lod=0, canopy=True):
    """Apartment / office entrance: steps, double glass door, canopy."""
    a0, a1 = (u0 + u1) / 2 - 1.1, (u0 + u1) / 2 + 1.1
    W.ring(u0, 0, u1, h, a0, .02, a1, 2.9, W2)
    g = Mat('#5a4030', SHOP, W.rnd(u0), 5, 1)
    if lod: W.quad(a0, .02, a1, 2.9, g); return
    W.reveal(a0, .02, a1, 2.9, .8, WHITE, 0, '#9c968c'); W.quad(a0, .02, a1, 2.9, g, -.8)
    W.box(a0 - .25, 0, a0, 3.1, 0, .16, WHITE); W.box(a1, 0, a1 + .25, 3.1, 0, .16, WHITE)
    if canopy:
        W.box(a0 - .4, 3.05, a1 + .4, 3.3, 0, 1.7, ACC, skip='k'); W.box(a0 - .3, 2.98, a1 + .3, 3.05, .1, 1.55, Mat('#ffe6b8', LAMP), skip='kt')
    else: W.box(a0 - .4, 3.1, a1 + .4, 3.4, 0, .4, WHITE)
    for u in (a0 - .55, a1 + .55): W.box(u - .1, 2.0, u + .1, 2.4, .02, .24, Mat('#ffe2a8', LAMP))


def cornice(b, w, d, y, steps, m, dent=0, dm=None):
    """Stepped cornice around a block: steps = [(out, height)] from bottom to top."""
    for out, h in steps:
        b.box(-w / 2 - out, y, -d / 2 - out, w / 2 + out, y + h, d / 2 + out, m, skip='')
        y += h
    if dent:
        o = steps[0][0] if len(steps) < 2 else steps[1][0]
        yb = y - steps[-1][1] - .02 - (steps[1][1] if len(steps) > 2 else 0)
        for W in walls(b, w, d):
            n = int(W.w / dent)
            for i in range(n):
                u = W.w * (i + .5) / n
                W.box(u - .12, yb - .34, u + .12, yb, 0, o * .92, dm or m, skip='kt')
    return y


def roof(b, w, d, y, parapet, m, t=.35, floor=TAR, cap=None):
    """Flat roof with a parapet, y = roof deck."""
    X, Z = w / 2, d / 2
    b.quad((-X + t, y, Z - t), (X - t, y, Z - t), (X - t, y, -Z + t), (-X + t, y, -Z + t), floor)
    for x0, z0, x1, z1 in ((-X, Z - t, X, Z), (-X, -Z, X, -Z + t), (-X, -Z + t, -X + t, Z - t), (X - t, -Z + t, X, Z - t)):
        b.box(x0, y - .2, z0, x1, y + parapet, z1, m, skip='bt')
    c, o = cap or CONC, .08
    for x0, z0, x1, z1 in ((-X - o, Z - t - o, X + o, Z + o), (-X - o, -Z - o, X + o, -Z + t + o), (-X - o, -Z + t + o, -X + t + o, Z - t - o), (X - t - o, -Z + t + o, X + o, Z - t - o)):
        b.box(x0, y + parapet, z0, x1, y + parapet + .14, z1, c)


# ---- roof gear ---------------------------------------------------------------------------------------------------------
def ac(b, x, y, z, s=1, ry=0):
    with b.at(x, y, z, ry, sc=s):
        b.box(-1, .15, -.7, 1, 1.25, .7, '#c9cbc9', ch=.08)
        for i in range(5): b.box(-.9, .32 + i * .17, .7, .15, .40 + i * .17, .73, '#8f9496')
        b.cyl(.55, 0, 1.25, 1.38, .5, .5, 12, '#6d7276', topm='#3c4046')
        b.cyl(-.45, 0, 1.25, 1.38, .5, .5, 12, '#6d7276', topm='#3c4046')
        for q in (-.8, .8): b.box(q - .1, 0, -.7, q + .1, .15, .7, '#5b5e62')


def hut(b, x, y, z, w=3.4, d=3, h=2.7, m=W2):
    with b.at(x, y, z):
        b.box(-w / 2, 0, -d / 2, w / 2, h, d / 2, m, skip='b'); b.box(-w / 2 - .15, h, -d / 2 - .15, w / 2 + .15, h + .2, d / 2 + .15, CONC)
        b.box(-.5, .05, d / 2, .5, 2.1, d / 2 + .06, '#56605f'); b.box(.7, 2.0, d / 2, 1, 2.25, d / 2 + .2, Mat('#ffe2a8', LAMP))


def watertank(b, x, y, z):
    with b.at(x, y, z):
        for a in range(4):
            q = math.pi / 4 + a * math.pi / 2; c, s = math.cos(q) * 1.25, math.sin(q) * 1.25
            b.beam((c * 1.1, 0, s * 1.1), (c, 2.6, s), .16, .16, IRON); q2 = q + math.pi / 2
            b.beam((c * 1.1, .2, s * 1.1), (math.cos(q2) * 1.25, 2.4, math.sin(q2) * 1.25), .07, .07, IRON)
        b.cyl(0, 0, 2.5, 2.7, 1.75, 1.75, 14, '#4a3a30', bot=True)
        for i in range(3): b.cyl(0, 0, 2.7 + i * .98, 3.68 + i * .98, 1.62, 1.6, 14, ['#8a5a3c', '#94623f', '#8a5a3c'][i], top=False); b.cyl(0, 0, 3.62 + i * .98, 3.70 + i * .98, 1.68, 1.68, 14, IRON, bot=True)
        b.cyl(0, 0, 5.64, 6.9, 1.9, .05, 14, '#5d6268', top=False); b.cyl(0, 0, 5.6, 5.64, 1.9, 1.9, 14, '#3c4046', bot=True)


def antenna(b, x, y, z, h=6):
    b.cyl(x, z, y, y + h, .07, .04, 6, METAL)
    for i, k in enumerate((.55, .7, .85)): b.box(x - .9 + i * .2, y + h * k, z - .03, x + .9 - i * .2, y + h * k + .06, z + .03, METAL)


for nm, fn in (('roof_ac', lambda b: ac(b, 0, 0, 0)), ('roof_hut', lambda b: hut(b, 0, 0, 0)), ('roof_tank', lambda b: watertank(b, 0, 0, 0)), ('roof_antenna', lambda b: antenna(b, 0, 0, 0))):
    b = B(nm); fn(b); b.meta = {'view': 420, 'lod': 150}; kit.add(b, dist=1.2)
b = B('roof_dishes')
for i, (x, z, r) in enumerate(((0, 0, 1.1), (2.4, .4, .75))):
    b.cyl(x, z, 0, 1.2, .1, .1, 6, IRON)
    with b.at(x, 1.35, z, ry=25 * i, rx=-50): b.lathe([(0.02, 0), (r * .5, r * .1), (r, r * .38)], 14, '#e9e6de'); b.lathe([(r, r * .38), (r * .5, r * .1 + .03), (.02, .03)], 14, '#c9c6bd'); b.beam((0, 0, 0), (0, r * .7, 0), .05, .05, IRON)
b.meta = {'view': 260}; kit.add(b, dist=1)
b = B('roof_garden')
for x0, z0, x1, z1 in ((-4, -3, 4, -2), (-4, 2, -1, 3), (1, 2, 4, 3)): b.box(x0, 0, z0, x1, .6, z1, '#8a5a3c', top='#4b3a2c')
for i in range(14):
    r = b.rng
    z = r.choice((-2.5, 2.5)); x = r.uniform(-3.7, 3.7) if z < 0 else r.choice((r.uniform(-3.7, -1.3), r.uniform(1.3, 3.7)))
    b.blob(x, .85, z, .55, r.uniform(.4, .8), .5, Mat(r.choice(['#4f8a3f', '#6aa044', '#3e7a45']), LEAF, 0, 20, 1), sub=1, seed=i)
b.box(-2.2, 0, -1, 2.2, .12, 1.4, '#b98a5a')
b.cyl(0, .2, .1, 2.3, .05, .05, 6, WHITE); b.cyl(0, .2, 2.1, 2.7, 1.5, .02, 8, ACC, smooth=False)
for x in (-1.1, 1.1): b.box(x - .3, .12, -.1, x + .3, .55, .5, WHITE)
b.meta = {'view': 220}; kit.add(b, dist=1)


# ---- style: brick apartments -------------------------------------------------------------------------------------------
def brick_floor(b, w, d, h, nx, nz, lod, fire=(), y=0, top=False, arch=False):
    for wi, W in enumerate(walls(b, w, d, y)):
        n = nx if wi % 2 == 0 else nz
        bw = W.w / n
        if lod: far_floor(W, 0, h, n, min(1.25, bw * .46), .75, h - .55, WB, '#f4efe4', 1); continue
        for i in range(n):
            u0, u1 = i * bw, (i + 1) * bw
            ww = min(1.25, bw * .46)
            a0, a1 = (u0 + u1) / 2 - ww / 2, (u0 + u1) / 2 + ww / 2
            W.window(u0, 0, u1, h, a0, .75, a1, h - .55, WB, '#f4efe4', .24, pat=1, lod=lod, sill=WHITE)
            if not lod:
                W.box(a0 - .14, .58, a1 + .14, .75, 0, .16, STONE)
                if arch:
                    um = (a0 + a1) / 2
                    b.poly([W.p(a0 - .12, h - .55, .08), W.p(a1 + .12, h - .55, .08), W.p(a1 + .2, h - .22, .08), W.p(um + .16, h - .16, .08), W.p(um - .16, h - .16, .08), W.p(a0 - .2, h - .22, .08)], STONE)
                    b.quad(W.p(a0 - .12, h - .55, 0), W.p(a1 + .12, h - .55, 0), W.p(a1 + .12, h - .55, .08), W.p(a0 - .12, h - .55, .08), STONE)
                else: W.box(a0 - .12, h - .55, a1 + .12, h - .25, 0, .1, STONE)
        if not lod:
            W.box(0, h - .12, W.w, h, 0, .07, W2, skip='klr')
    if fire and not lod:
        W = walls(b, w, d, y)[0]; bw = w / nx
        for f in fire:
            u0, u1 = f * bw + .1, (f + 2) * bw - .1
            y0 = .45; o = 1.25
            for k in range(7): W.box(u0, y0, u1, y0 + .05, .06 + k * .17, .06 + k * .17 + .09, IRON, skip='')
            W.box(u0, y0 - .06, u0 + .07, y0 + .06, 0, o, IRON); W.box(u1 - .07, y0 - .06, u1, y0 + .06, 0, o, IRON)
            for v in (.5, 1.0): W.box(u0, y0 + v, u1, y0 + v + .05, o - .05, o, IRON, skip=''); [W.box(u, y0 + v, u + .05, y0 + v + .05, 0, o, IRON, skip='') for u in (u0, u1 - .05)]
            nb = 9
            for k in range(nb + 1):
                u = u0 + (u1 - u0 - .04) * k / nb; W.box(u, y0, u + .04, y0 + 1.0, o - .04, o, IRON, skip='kbt')
            # stair to the next landing
            s0, s1 = W.p(u0 + .5, y0 + .05, .62), W.p(u1 - .6, y0 + h, .62)
            for off in (-.28, .28):
                q = W.n * off
                b.beam(s0 + q, s1 + q, .05, .16, IRON)
            for k in range(1, 10):
                c = s0.lerp(s1, k / 10); W2_ = c - W.o; u = W2_.dot(W.u); W.box(u - .11, c.y - W.o.y - .02, u + .11, c.y - W.o.y + .02, .34, .9, IRON, skip='')


def brick(tag, w, d, nx, nz, fire, arch, seed):
    h, hb = 3.4, 4.6
    for lod in (0, 1):
        sfx = '_far' if lod else ''
        b = B(f'brick_{tag}_base{sfx}', seed); rng = b.rng
        for wi, W in enumerate(walls(b, w, d)):
            n = max(2, round(W.w / 5.2)); bw = W.w / n
            for i in range(n):
                if wi == 2 or (wi in (1, 3) and i >= 1 and n > 2):
                    W.window(i * bw, 0, (i + 1) * bw, hb, i * bw + 1.4, 1.5, (i + 1) * bw - 1.4, 3.6, WB, '#3a4248', .2, pat=2, lod=lod)
                elif wi == 0 and i == n // 2 and n > 2: entrance(W, i * bw, (i + 1) * bw, hb, rng, lod)
                else: shopfront(W, i * bw, (i + 1) * bw, hb, 'awning' if rng.random() < .75 else 'plain', rng, lod)
        cornice(b, w, d, hb - .32, [(.12, .16), (.26, .16)], STONE)
        b.meta = {'w': w, 'd': d, 'h': hb, 'view': 900, 'lod': 55}; kit.add(b, dist=2.6, strength=.7)
        b = B(f'brick_{tag}_mid{sfx}', seed + 1); brick_floor(b, w, d, h, nx, nz, lod, fire, arch=arch)
        b.meta = {'w': w, 'd': d, 'h': h, 'view': 900, 'lod': 60}; kit.add(b, dist=1.6, ground=False, strength=.6)
        b = B(f'brick_{tag}_top{sfx}', seed + 2); brick_floor(b, w, d, h, nx, nz, lod, arch=arch)
        y = cornice(b, w, d, h, [(.18, .22), (.5, .2), (.75, .22)] if not lod else [(.5, .64)], STONE if arch else W2, dent=.9 if not lod else 0, dm=STONE if arch else W2)
        roof(b, w, d, y - .1, .75, WB if arch else W2, cap=STONE)
        b.meta = {'w': w, 'd': d, 'h': h, 'roof': y - .1, 'view': 900, 'lod': 70}; kit.add(b, dist=1.8, ground=False, strength=.6)


brick('a', 20, 15, 7, 5, (1, 4), False, 11)
brick('b', 14, 15, 5, 5, (1,), True, 21)
brick('c', 28, 16, 10, 5, (), True, 31)


# ---- style: plaster apartments with balconies -----------------------------------------------------------------------------
def balcony(W, u0, u1, y, out, kind, lod=0):
    b = W.b
    if lod: W.quad(u0, y - .2, u1, y + .95, ACC if kind == 'solid' else '#c9d5da', out); return
    W.box(u0, y - .2, u1, y, 0, out, WHITE)
    if kind == 'solid':
        W.box(u0, y, u1, y + .95, out - .1, out, ACC, skip=''); W.box(u0, y, u0 + .1, y + .95, 0, out - .1, ACC); W.box(u1 - .1, y, u1, y + .95, 0, out - .1, ACC)
        W.box(u0 - .03, y + .95, u1 + .03, y + 1.02, out - .13, out + .03, WHITE, skip='')
    else:
        W.box(u0, y + .98, u1, y + 1.05, out - .07, out, IRON, skip=''); W.box(u0, y + .98, u0 + .06, y + 1.05, 0, out, IRON, skip=''); W.box(u1 - .06, y + .98, u1, y + 1.05, 0, out, IRON, skip='')
        n = round((u1 - u0) / .34)
        for k in range(n + 1):
            u = u0 + (u1 - u0 - .03) * k / n; W.box(u, y, u + .03, y + .98, out - .05, out - .02, IRON, skip='kbt')
        for k in range(1, 3):
            for u in (u0, u1 - .03): W.box(u, y, u + .03, y + .98, k * out / 3, k * out / 3 + .03, IRON, skip='bt')
    r = b.rng
    if r.random() < .7:
        u = r.uniform(u0 + .4, u1 - .5); c = W.p(u, y, out * .5); b.cyl(c.x, c.z, c.y, c.y + .4, .16, .22, 7, '#b5653d'); b.blob(c.x, c.y + .65, c.z, .32, .4, .32, Mat(r.choice(['#4f8a3f', '#6aa044']), LEAF, 0, 0, 1), sub=1, seed=r.random() * 9)
    if r.random() < .45:
        u = r.uniform(u0 + .5, u1 - 1); W.box(u, y + .55, u + .7, y + 1.12, out + .01, out + .05, r.choice(['#e9e2d0', '#d65a3e', '#4c7fb0', '#e8b84a']), skip='')


def balc_floor(b, w, d, h, nx, nz, lod, kind):
    for wi, W in enumerate(walls(b, w, d)):
        n = nx if wi % 2 == 0 else nz
        bw = W.w / n
        for i in range(n):
            u0, u1 = i * bw, (i + 1) * bw; um = (u0 + u1) / 2
            bal = (wi % 2 == 0 and i % 3 != 2) or (wi % 2 and i % 2 == 0)
            if bal: W.window(u0, 0, u1, h, um - 1.05, .06, um + 1.05, h - .5, W1, '#ffffff', .22, pat=5, lod=lod)
            else: W.window(u0, 0, u1, h, um - .75, .95, um + .75, h - .5, W1, '#ffffff', .22, pat=0, lod=lod, sill=WHITE)
            if bal: balcony(W, u0 + .25, u1 - .25, .04, 1.45, kind, lod)
            elif not lod:
                W.box(um - .85, .83, um + .85, .95, 0, .12, WHITE)
                if (i + wi) % 2 == 0:
                    W.box(um - 1.2, .95, um - .78, h - .5, 0, .06, ACC); W.box(um + .78, .95, um + 1.2, h - .5, 0, .06, ACC)


def balc(tag, w, d, nx, nz, kind, seed):
    h, hb = 3.2, 4.4
    for lod in (0, 1):
        sfx = '_far' if lod else ''
        b = B(f'balc_{tag}_base{sfx}', seed); rng = b.rng
        for wi, W in enumerate(walls(b, w, d)):
            n = max(2, round(W.w / 5)); bw = W.w / n
            for i in range(n):
                if wi == 2: W.window(i * bw, 0, (i + 1) * bw, hb, i * bw + 1.3, 1.5, (i + 1) * bw - 1.3, 3.5, W1, '#3a4248', .2, pat=0, lod=lod)
                elif i == n // 2 and wi == 0: entrance(W, i * bw, (i + 1) * bw, hb, rng, lod)
                else: shopfront(W, i * bw, (i + 1) * bw, hb, 'awning' if rng.random() < .5 else 'plain', rng, lod)
        b.box(-w / 2 - .3, hb - .25, -d / 2 - .3, w / 2 + .3, hb, d / 2 + .3, WHITE)
        b.meta = {'w': w, 'd': d, 'h': hb, 'view': 900, 'lod': 55}; kit.add(b, dist=2.6, strength=.7)
        b = B(f'balc_{tag}_mid{sfx}', seed + 1); balc_floor(b, w, d, h, nx, nz, lod, kind)
        b.meta = {'w': w, 'd': d, 'h': h, 'view': 900, 'lod': 60}; kit.add(b, dist=1.8, ground=False, strength=.6)
        b = B(f'balc_{tag}_top{sfx}', seed + 2); balc_floor(b, w, d, h, nx, nz, lod, kind)
        b.box(-w / 2 - .35, h, -d / 2 - .35, w / 2 + .35, h + .25, d / 2 + .35, WHITE)
        # set-back penthouse
        roof(b, w, d, h + .26, .55, WHITE, t=.2)
        with b.at(0, h + .26, -.8):
            pw, pd = w - 6, d - 5.5
            for W in walls(b, pw, pd):
                n = max(2, round(W.w / 3)); bw = W.w / n
                for i in range(n): W.window(i * bw, 0, (i + 1) * bw, 2.9, i * bw + .2, .1, (i + 1) * bw - .2, 2.5, W2, '#39424a', .1, pat=0, lod=lod)
            b.box(-pw / 2 - .8, 2.9, -pd / 2 - .8, pw / 2 + .8, 3.15, pd / 2 + .8, WHITE, top=TAR)
        b.meta = {'w': w, 'd': d, 'h': h, 'roof': h + .26 + 3.15, 'view': 900, 'lod': 70}; kit.add(b, dist=1.8, ground=False, strength=.6)


balc('a', 22, 14, 6, 4, 'rail', 41)
balc('b', 18, 16, 5, 4, 'solid', 51)


# ---- style: offices ----------------------------------------------------------------------------------------------------------
def office_floor(b, w, d, h, n2, lod, style):
    """Two storeys. style: grid (deep concrete frame), band (ribbon windows with a fin)."""
    fh = h / 2
    for wi, W in enumerate(walls(b, w, d)):
        n = max(3, round(W.w / (3.6 if style == 'grid' else 7.2))); bw = W.w / n
        for f in range(2):
            y = f * fh
            if lod: far_floor(W, y, fh, n, bw - .84 if style == 'grid' else bw, .85 if style == 'grid' else 1.05, fh - (.35 if style == 'grid' else .25), W1, '#3b444c', 0); continue
            for i in range(n):
                u0, u1 = i * bw, (i + 1) * bw
                if style == 'grid':
                    W.window(u0, y, u1, y + fh, u0 + .42, y + .85, u1 - .42, y + fh - .35, W1, '#3b444c', .55, pat=0, lod=lod)
                    W.quad(u0 + .42, y + .85, u0 + .421, y + .851, W1) if 0 else None
                else:
                    W.window(u0, y, u1, y + fh, u0, y + 1.05, u1, y + fh - .25, W1, '#4a545c', .3, pat=0, lod=lod)
            if style == 'band' and not lod:
                W.box(-.35, y + fh - .22, W.w + .35, y + fh - .05, 0, .45, WHITE, skip='k')
        if style == 'grid' and not lod:
            for i in range(n + 1): W.box(max(0, i * bw - .16), 0, min(W.w, i * bw + .16), h, 0, .22, W1, skip='kbt')


def office(tag, w, d, style, seed):
    h, hb = 7.2, 5.4
    for lod in (0, 1):
        sfx = '_far' if lod else ''
        b = B(f'office_{tag}_base{sfx}', seed); rng = b.rng
        for wi, W in enumerate(walls(b, w - 1.6, d - 1.6)):
            n = max(3, round(W.w / 5.4)); bw = W.w / n
            for i in range(n):
                if wi == 0 and i == n // 2: entrance(W, i * bw, (i + 1) * bw, hb - .7, rng, lod)
                else:
                    W.window(i * bw, 0, (i + 1) * bw, hb - .7, i * bw + .25, .35, (i + 1) * bw - .25, hb - 1.3, W2, '#2c343b', .15, kind=SHOP if wi == 0 else WINDOW, pat=0, lod=lod)
        b.box(-w / 2, hb - .7, -d / 2, w / 2, hb, d / 2, W1, skip='t')
        for W in walls(b, w, d):   # colonnade
            n = max(3, round(W.w / 5.4)); bw = W.w / n
            for i in range(n): W.box(i * bw + (-.0 if i == 0 else -.3), 0, i * bw + (.6 if i == 0 else .3), hb - .7, -.6, 0, W1, skip='bt')
        b.meta = {'w': w, 'd': d, 'h': hb, 'view': 1100, 'lod': 60}; kit.add(b, dist=3, strength=.7)
        b = B(f'office_{tag}_mid{sfx}', seed + 1); office_floor(b, w, d, h, 0, lod, style)
        b.meta = {'w': w, 'd': d, 'h': h, 'view': 1100, 'lod': 70}; kit.add(b, dist=1.8, ground=False, strength=.6)
        b = B(f'office_{tag}_top{sfx}', seed + 2)
        for W in walls(b, w, d): W.quad(0, 0, W.w, .9, W1)
        b.box(-w / 2 - .25, .9, -d / 2 - .25, w / 2 + .25, 1.25, d / 2 + .25, WHITE)
        roof(b, w, d, 1.15, .9, W1)
        with b.at(w * .1, 1.15, -d * .08):
            lw, ld = w * .5, d * .45
            b.box(-lw / 2, 0, -ld / 2, lw / 2, 3.4, ld / 2, '#a7a9a8', skip='b')
            for W in walls(b, lw, ld):
                for i in range(int(W.w / .5)): W.box(i * .5 + .1, .3, i * .5 + .35, 3.1, 0, .09, '#7f8486', skip='kbt')
        b.meta = {'w': w, 'd': d, 'h': 1.2, 'roof': 1.15, 'view': 1100}; kit.add(b, dist=2, ground=False, strength=.6)


office('a', 26, 20, 'grid', 61)
office('b', 30, 18, 'band', 71)


# ---- style: glass tower ------------------------------------------------------------------------------------------------------
def tower_floor(b, w, d, h, style, lod, floors=4):
    fh = h / floors
    for wi, W in enumerate(walls(b, w, d)):
        if style == 'glass':
            for f in range(floors):
                y = f * fh
                W.quad(0, y, W.w, y + .75, W1); W.quad(0, y + .75, W.w, y + fh, Mat('#dfe6ea', WINDOW, W.rnd(0, y), 3, round(W.w / 1.5)))
            if not lod:
                n = round(W.w / 3)
                for i in range(n + 1): W.box(max(0, W.w * i / n - .07), 0, min(W.w, W.w * i / n + .07), h, 0, .28, '#e6ebee', skip='kbt')
        elif style == 'deco' and lod:
            for f in range(floors): W.quad(0, f * fh, W.w, f * fh + .95, W1); W.quad(0, f * fh + .95, W.w, (f + 1) * fh, Mat('#ffffff', WINDOW, W.rnd(0, f * fh), 6, round(W.w / 3.4)))
        elif style == 'deco':
            n = round(W.w / 3.4); bw = W.w / n
            for i in range(n):
                for f in range(floors):
                    y = f * fh; u0, u1 = i * bw, (i + 1) * bw
                    W.window(u0, y, u1, y + fh, u0 + .85, y + .95, u1 - .85, y + fh, W1, '#cfc4ab', .3, pat=1, lod=lod, rv=W2)
                    if not lod: W.box(u0 + .85, y + .2, u1 - .85, y + .95, -.3 + .0, -.12, W2, skip='kblr')
            if not lod:
                for i in range(n + 1): W.box(max(0, i * bw - .42), 0, min(W.w, i * bw + .42), h, 0, .38, W1, skip='kbt')
        else:   # frame: slabs with recessed glass
            for f in range(floors):
                y = f * fh; n = round(W.w / 5); bw = W.w / n
                W.quad(0, y + .55, W.w, y + fh, Mat('#2e363d', WINDOW, W.rnd(0, y), 3, round(W.w / 1.25)), -.7 if not lod else 0)
                W.box(0, y, W.w, y + .55, -.7 if not lod else -.02, .25, W1, skip='k')
                if not lod:
                    for i in range(n + 1): W.box(max(0, i * bw - .25), y + .55, min(W.w, i * bw + .25), y + fh, -.7, 0, W2, skip='kbt')


def crown(b, w, d, style):
    if style == 'glass':
        for W in walls(b, w, d):
            W.quad(0, 0, W.w, 4.2, Mat('#dfe6ea', WINDOW, .1, 3, round(W.w / 1.5)))
            n = round(W.w / 3)
            for i in range(n + 1): W.box(max(0, W.w * i / n - .07), 0, min(W.w, W.w * i / n + .07), 4.6, 0, .28, '#e6ebee', skip='kb')
        roof(b, w, d, 3.2, 1.2, '#c9d1d6', t=.3)
        ac(b, -w * .2, 3.2, 0, 1.8); ac(b, w * .2, 3.2, d * .15, 1.8); b.box(-w * .15, 3.2, -d * .35, w * .15, 7, -d * .1, '#a7a9a8')
        b.cyl(w * .28, -d * .28, 3.2, 17, .22, .08, 8, METAL); b.cyl(w * .28, -d * .28, 17, 17.5, .25, .25, 6, Mat('#ff3a20', BLINK, .2), bot=True)
        return 3.2
    if style == 'deco':
        y, k = 0, 1.0
        for i, (s, h) in enumerate(((1, 1.6), (.82, 5.5), (.62, 5), (.42, 4.5))):
            ww, dd = w * s, d * s
            with b.at(0, y, 0):
                for W in walls(b, ww, dd):
                    if h > 2:
                        n = max(2, round(W.w / 3)); bw = W.w / n
                        for q in range(n): W.window(q * bw, 0, (q + 1) * bw, h, q * bw + .8, .8, (q + 1) * bw - .8, h - .9, W1, '#cfc4ab', .3, pat=1, rv=W2)
                        for q in range(n + 1): W.box(max(0, q * bw - .4), 0, min(W.w, q * bw + .4), h + .8, 0, .35, W1, skip='kb')
                    else: W.quad(0, 0, W.w, h, W1)
                b.box(-ww / 2 - .15, h, -dd / 2 - .15, ww / 2 + .15, h + .35, dd / 2 + .15, STONE)
            y += h + .35
        r = min(w, d) * .17
        b.lathe([(r * 1.25, y), (r * 1.25, y + .8), (r, y + .9), (r * .95, y + 3.4), (r * .7, y + 5.4), (r * .35, y + 7.2), (.18, y + 8.4), (.12, y + 16), (.02, y + 17)], 8, '#6f9b8c', smooth=False)
        return 1.95
    for W in walls(b, w, d): W.quad(0, 0, W.w, 1.0, W1)
    roof(b, w, d, .9, 1.4, W1)
    b.box(-w * .3, .9, -d * .3, w * .3, 5.2, d * .3, W2); b.box(-w * .33, 5.2, -d * .33, w * .33, 5.6, d * .33, W1)
    b.cyl(w * .15, 0, 5.6, 6.0, 3.8, 3.8, 20, '#8f9496'); ac(b, -w * .18, 5.6, 0, 1.6)
    return .9


def tower(tag, w, d, style, seed):
    h, hb = 15.2, 8.0
    for lod in (0, 1):
        sfx = '_far' if lod else ''
        b = B(f'tower_{tag}_base{sfx}', seed); rng = b.rng
        for wi, W in enumerate(walls(b, w + 1, d + 1)):
            n = max(3, round(W.w / 5.6)); bw = W.w / n
            for i in range(n):
                if i == n // 2 and wi == 0:
                    W.ring(i * bw, 0, (i + 1) * bw, hb - .8, i * bw + .4, .02, (i + 1) * bw - .4, 6.2, W1); g = Mat('#cfb27a', SHOP, .3, 2, 3)
                    if lod: W.quad(i * bw + .4, .02, (i + 1) * bw - .4, 6.2, g)
                    else:
                        W.reveal(i * bw + .4, .02, (i + 1) * bw - .4, 6.2, 1.2, STONE); W.quad(i * bw + .4, .02, (i + 1) * bw - .4, 6.2, g, -1.2); W.box(i * bw - .6, 4.2, (i + 1) * bw + .6, 4.55, 0, 2.6, ACC, skip='k')
                        W.box(i * bw - .4, 4.12, (i + 1) * bw + .4, 4.2, .1, 2.4, Mat('#ffe6b8', LAMP), skip='kt')
                else: W.window(i * bw, 0, (i + 1) * bw, hb - .8, i * bw + .7, .7, (i + 1) * bw - .7, 6.0, W1, '#b99a63' if style == 'deco' else '#39424a', .5, kind=SHOP if wi != 2 else WINDOW, pat=2 if style == 'deco' else 0, lod=lod, rv=STONE)
        b.box(-w / 2 - .5, 0, -d / 2 - .5, w / 2 + .5, .35, d / 2 + .5, '#8f8b84', skip='tb') if 0 else None
        b.box(-w / 2 - .75, hb - .8, -d / 2 - .75, w / 2 + .75, hb, d / 2 + .75, STONE if style == 'deco' else WHITE)
        b.meta = {'w': w, 'd': d, 'h': hb, 'view': 2500, 'lod': 70}; kit.add(b, dist=3, strength=.7)
        b = B(f'tower_{tag}_mid{sfx}', seed + 1); tower_floor(b, w, d, h, style, lod)
        b.meta = {'w': w, 'd': d, 'h': h, 'view': 2500, 'lod': 90}; kit.add(b, dist=1.8, ground=False, strength=.6)
        if lod: continue
        b = B(f'tower_{tag}_step', seed + 2)   # terrace where the tower steps back
        for W in walls(b, w, d): W.quad(0, 0, W.w, .8, W1)
        roof(b, w, d, .7, 1.0, W1, cap=STONE if style == 'deco' else WHITE)
        b.meta = {'w': w, 'd': d, 'h': .8, 'view': 2500}; kit.add(b, dist=2, ground=False, strength=.6)
        b = B(f'tower_{tag}_top', seed + 3); r = crown(b, w, d, style)
        b.meta = {'w': w, 'd': d, 'h': 1, 'roof': r, 'view': 2500, 'lod': 120}; kit.add(b, slim=1.3, dist=2.2, ground=False, strength=.6)


tower('a', 26, 24, 'glass', 81)
tower('b', 24, 24, 'deco', 91)
tower('c', 28, 20, 'frame', 101)

kit.write()
