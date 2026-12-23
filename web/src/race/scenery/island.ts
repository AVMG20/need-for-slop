// Island Bridge: the suspension bridge, Gannet Isle with its fishing village and jetty, the causeway with the lifting bridge that
// got stuck half open, and the old battery that looks back over the bay.
import * as THREE from 'three'
import { LAND } from '../../shared/world'
import { softBlend } from '../look'
import { breathe } from '../road/geo'
import { boat, gulls, helicopter, spinner } from './life'
import { span } from './pinewood'
import type { Placer, Side } from './place'
import { Drape } from './drape'
import { crowd, flag, parkCar, raceDay, town } from './town'
import { ahead, billboards, ground, SIDES, sOf, type Dress } from './tracks'

const ROSE = '#d9577a', PAINT = ['#b5432f', '#e9dfc8', '#c98f3c', '#5f8a9a', '#f0e8d8', '#8f3f35', '#7fa08f', '#d9b27a'], ROOF = ['#4a4c58', '#6d4a44', '#3f5a5f', '#5a5048'], HULL = ['#2f6f8f', '#c8492c', '#3f6b61', '#e0a02c', '#f0e8d8', '#27405f']
const A = new THREE.Vector3(), B = new THREE.Vector3(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), M = new THREE.Matrix4()

/** Pylons, main cables, hangers, deck and lamps between s0 and s1. */
function suspension(p: Placer, s0: number, s1: number) {
    const t = p.t, n = Math.round((s1 - s0) / 12), d = (s1 - s0) / n, at = (k: number) => s0 + k * d, q = Math.round(n * 0.2), mid = n / 2
    const { top, cable } = p.pool.asset('pylon').meta, low = t.heightAtS(at(mid)) + 5
    /** Height of the cable above the sea at joint k. */
    const sag = (k: number) => {
        if (k >= q && k <= n - q) return low + (top - low) * ((k - mid) / (mid - q)) ** 2
        const e = Math.min(k, n - k) / q, y0 = t.heightAtS(k < mid ? s0 : s1) + 6.4
        return y0 + (top - y0) * e - 26 * e * (1 - e)
    }
    const point = (k: number, side: Side, y: number, out: THREE.Vector3) => { const f = t.frameAt(at(k)); return out.set(f.pos.x + f.right.x * side * cable, y, f.pos.z + f.right.z * side * cable) }
    for (let k = 0; k <= n; k++) {
        const s = at(k), f = t.frameAt(s), y = t.heightAtS(s), pylon = k === q || k === n - q, ry = Math.atan2(-f.tan.x, -f.tan.z)
        if (k < n) span(p, t, 'bridge_deck', s + d / 2, { l: d / 12 })
        if (pylon) p.pool.put('pylon', f.pos.x, 0, f.pos.z, { ry })
        if (k % 8 === 0 || pylon) span(p, t, 'bridge_joint', s, { y: 0.012, w: t.hw[t.idxAt(s)] * 2 + 2.2 })
        for (const side of SIDES) {
            const cy = sag(k)
            if (k < n) {
                point(k, side, cy, A); point(k + 1, side, sag(k + 1), B)
                Z.subVectors(B, A); X.set(-Z.z, 0, Z.x).normalize(); Y.crossVectors(Z, X).normalize()
                p.pool.putMatrix('main_cable', M.makeBasis(X, Y, Z).setPosition((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2))
            }
            if (!pylon && cy - y > 3) {
                point(k, side, y, A)
                p.pool.put('hanger', A.x, y, A.z, { ry, s: [1, cy - y - 0.4, 1] }); p.pool.put('cable_clamp', A.x, cy, A.z, { ry })
            }
            if (cy - y > 3) { point(k, side, cy, A); p.pool.put('cable_lamp', A.x, cy, A.z) }
            if (k % 3 === 1) lamp(p, s, side, 11.6)
        }
    }
    span(p, t, 'anchorage', s0 - 6); span(p, t, 'anchorage', s1 + 6, { flip: true })
    for (const k of [q, n - q]) for (const side of SIDES) { point(k, side, 60, A); gulls(p, A.x + side * 20, 66, A.z, 4, 24) }
    return { mid: at(mid) }
}
function lamp(p: Placer, s: number, side: Side, lat: number) {
    const f = p.t.frameAt(s), y = p.t.heightAtS(s), c = (l: number) => [f.pos.x + f.right.x * side * l, f.pos.z + f.right.z * side * l]
    const [x, z] = c(lat), [gx, gz] = c(lat - 4.6)
    p.pool.put('bridge_lamp', x, y, z, { ry: Math.atan2(-side * f.right.x, -side * f.right.z) }); p.glow(gx, y, gz, 15, '#ffc98a', 1)
}
/** The approach stands on hammerhead piers. */
function viaduct(p: Placer, s0: number, s1: number) {
    const n = Math.round((s1 - s0) / 26)
    for (let k = 1; k <= n; k++) {
        const f = p.t.frameAt(s0 + (s1 - s0) * k / n), y = f.pos.y - 1.6, ry = Math.atan2(-f.tan.x, -f.tan.z), g = Math.max(-6, p.ground(f.pos.x, f.pos.z))
        p.pool.put('road_pier_head', f.pos.x, y, f.pos.z, { ry })
        if (y - 2.8 > g) p.pool.put('road_pier', f.pos.x, y - 2.8, f.pos.z, { ry, s: [1, (y - 2.8 - g + 1.5) / 8, 1] })
        for (const side of SIDES) lamp(p, s0 + (s1 - s0) * (k - 0.5) / n, side, 10.1)
    }
}

/** The harbour across the water: what you see from the bridge on the right. */
function mainland(p: Placer) {
    let last = [0, 0], k = 0
    for (const [x, z] of LAND) {
        if (x < 1150 || x > 1990 || z < 1480 || Math.hypot(x - last[0], z - last[1]) < 62) continue
        last = [x, z]; k++
        const c = p.t.project(x, z, -1), ry = Math.atan2(1700 - x, 1300 - z) + Math.PI, inX = x - Math.sin(ry) * 30, inZ = z - Math.cos(ry) * 30
        if (Math.abs(c.lat) < 60) continue
        if (k % 3 === 1) p.pool.put('crane_sts', x - Math.sin(ry) * 14, 1, z - Math.cos(ry) * 14, { ry, accent: ['#d8562f', '#2f6fa0', '#e0a02c'][k % 3], far: 2600 })
        for (const u of [-20, 14]) p.pool.put(p.pick(['warehouse_a', 'warehouse_b', 'tank_a', 'factory_hall']), inX + Math.cos(ry) * u - Math.sin(ry) * 20, 1, inZ - Math.sin(ry) * u - Math.cos(ry) * 20, { ry, tint: p.pick(['#c9b48e', '#b9674a', '#d5d0c2', '#a9b7bd']), accent: p.pick(['#c8372b', '#27507d', '#2b6f5c']), far: 2400 })
        for (let i = 0; i < 5; i++) for (let j = 0; j <= i % 3; j++) p.pool.put('container_40', inX + Math.cos(ry) * (i * 13 - 26), 1 + j * 2.6, inZ - Math.sin(ry) * (i * 13 - 26), { ry, tint: p.pick(['#b8412f', '#2f6fa0', '#d8902a', '#4a7f5a', '#d6d2c6']), far: 1600 })
    }
    boat(p, 'ship_cargo', 1690, 1830, 0.35, { accent: '#c8372b', y: 0.4, s: 1.2 }); boat(p, 'ship_cargo', 2620, 1700, 1.1, { accent: '#27507d', y: 0.4, s: 1.3, speed: 4, range: 220 }); boat(p, 'tugboat', 1880, 1880, 1.2, { accent: '#d98e2b', speed: 3, range: 90 })
    for (const [x, z] of [[1960, 1700], [2290, 1640], [2330, 1980], [1980, 2090], [2420, 2180], [1880, 2210], [1700, 2100]]) boat(p, 'sailboat', x, z, p.rnd() * 6, { accent: p.pick(['#e2452f', '#f3c548', '#3c8fb0', ROSE]), speed: p.range(2, 4), range: 110, s: p.range(1, 1.4) })
    boat(p, 'trawler', 2120, 2010, 0.5, { accent: '#f0e8d8', tint: '#c8492c', speed: 4, range: 150 }); boat(p, 'yacht', 2360, 1820, 2.2, { s: 1.2, speed: 4, range: 180 })
}

/** The port on the mainland, in blocks between straight lanes: what the bridge looks down on. */
async function port(p: Placer) {
    const A0 = 0.06, c = Math.cos(A0), s = Math.sin(A0), W = 74, D = 58, near = { t: null as never, idx: 0, dist: 0, lat: 0, wall: 0 }, g = new Drape(p), at = (x: number, z: number, u: number, v: number): [number, number] => [x + u * c + v * s, z - u * s + v * c]
    const COL = ['#b8412f', '#2f6fa0', '#d8902a', '#4a7f5a', '#d6d2c6', '#5a6a8a', '#2f8a94'], box = (x: number, z: number, y: number) => p.pool.put('container_40', x, y, z, { ry: A0 + (p.chance(0.5) ? Math.PI : 0), tint: p.pick(COL), far: 1500 })
    let k = 0
    for (let j = 0; j < 9; j++) for (let i = 0; i < 12; i++) {
        const [x, z] = at(1160 + i * (W + 13), 1190 + j * (D + 12), 0, 0), d = p.ctx.index.nearest(x, z, 900, near)
        if (!near.t || d.dist - d.wall < 58 || ![[-W, -D], [W, -D], [-W, D], [W, D]].every(([u, v]) => p.ground(...at(x, z, u * 0.6, v * 0.75)) > 3) || !p.free(x, z, A0, W * 0.8, D * 0.8)) continue
        await breathe(); p.reserve(x, z, A0, W, D); k++
        // a lane with a painted line along two sides of every block
        g.rect(...at(x, z, 0, D / 2 + 6), A0, W + 26, 11, '#77757c', 0.06, 12); g.rect(...at(x, z, W / 2 + 6.5, 0), A0, 11, D + 24, '#77757c', 0.05, 12); g.rect(...at(x, z, 0, D / 2 + 6), A0, W, 0.5, '#efeadd', 0.12, 12)
        const kind = (i * 5 + j * 3 + Math.floor(p.rnd() * 2)) % 7, y = p.ground(x, z)
        if (kind < 3) {
            g.rect(x, z, A0, W, D, '#a7a29a', 0.05, 12)
            for (let a = 0; a < 5; a++) for (let b = 0; b < 4; b++) { if (p.chance(0.12)) continue; const top = Math.floor(p.range(1, 4.6)); for (let r = 0; r < 3; r++) for (let h = 0; h < top - (r === 2 ? 1 : 0); h++) box(...at(x, z, (a - 2) * 13.2, (b - 1.5) * 13.4 + (r - 1) * 2.7), y + h * 2.6) }
            if (kind === 0) p.pool.put('crane_rtg', ...((q): [number, number, number] => [q[0], y, q[1]])(at(x, z, p.range(-20, 20), -6.7)), { ry: A0 + Math.PI / 2, accent: p.pick(['#e0a02c', '#d8562f']), far: 1900 })
        } else if (kind < 5) {
            g.rect(x, z, A0, W, D, '#b3aca1', 0.05, 12)
            for (const u of [-25, 6]) { const [hx, hz] = at(x, z, u, -6); p.pool.put(kind === 3 ? 'warehouse_a' : p.pick(['warehouse_b', 'factory_hall']), hx, y, hz, { ry: A0, tint: p.pick(['#c9b48e', '#b9674a', '#d5d0c2', '#a9b7bd']), accent: p.pick(['#c8372b', '#27507d', '#2b6f5c']), far: 2200 }) }
            for (let a = 0; a < 8; a++) box(...at(x, z, 30.5, -24 + a * 6), y)
        } else if (kind === 5) {
            g.rect(x, z, A0, W, D, '#a7a29a', 0.05, 12); for (let a = 0; a < 4; a++) for (let b = 0; b < 3; b++) { const [tx, tz] = at(x, z, (a - 1.5) * 18, (b - 1) * 18); p.pool.put('tank_a', tx, y, tz, { ry: a, tint: p.pick(['#e3ddd0', '#d5d8d4', '#e6d9c0']), accent: p.pick(['#c8553a', '#3f7f8c']), far: 1900 }) }
        } else {
            g.rect(x, z, A0, W, D, '#8fa85c', 0.05, 12); for (let a = 0; a < 26; a++) { const [tx, tz] = at(x, z, p.range(-34, 34), p.range(-26, 26)); p.pool.put(p.pick(['tree_plane_a', 'tree_plane_b', 'tree_cypress_b']), tx, y, tz, { ry: p.rnd() * 6, s: p.range(0.8, 1.2), far: 1300 }) }
        }
        if (k % 2) { const [lx, lz] = at(x, z, W / 2, D / 2); p.pool.put('port_light', lx, y, lz, { ry: A0, far: 1400 }); p.glow(lx, y, lz, 30, '#ffd29a', 0.9) }
    }
    const off = g.build(p.ctx.root); if (off) p.cleanup.push(off)
}

/** The bridgehead: a paved square where everybody comes to see them off. */
function plaza(p: Placer) {
    const t = p.t, g = new Drape(p)
    for (let s = 14; s < 236; s += 9) for (const side of SIDES) { const q = p.spot(s + 4.5, side, 21); g.rect(q.x, q.z, q.ry, 9.6, 41, (Math.round(s / 9) & 1) ? '#cbbfa9' : '#c2b49d', 0.05, 4.5) }
    const off = g.build(p.ctx.root); if (off) p.cleanup.push(off)
    for (const s of [146, 142, 138, 150, 206]) if (p.beside('bay_letters', s, -1, 9.5, { tint: '#f6f3ec', accent: ROSE, turn: -0.55, margin: 1.5 })) break
    p.beside('bridge_hall', t.startS + 14, 1, 8, { tint: '#f4efe4', accent: '#548777', margin: 2 })
    for (const [d, side] of [[-14, -1], [14, -1], [62, 1]] as [number, Side][]) p.beside('grandstand', t.startS + d, side, 4.6, { accent: side < 0 ? ROSE : '#548777', margin: 1.5 })
    for (const [d, side, name] of [[-40, 1, 'food_truck'], [-46, -1, 'food_truck'], [86, 1, 'tent'], [94, 1, 'food_truck'], [30, -1, 'statue'], [104, -1, 'fountain'], [122, 1, 'fountain'], [-58, 1, 'tent']] as [number, Side, string][]) p.beside(name, t.startS + d, side, name === 'fountain' || name === 'statue' ? 13 : 7, { tint: '#f3e6cf', accent: p.pick([ROSE, '#27507d', '#548777']), margin: 1.5 })
    for (let s = 12; s < 236; s += 8.5) for (const side of SIDES) { const q = p.spot(s + p.range(-2, 2), side, p.range(44, 56)); if (p.free(q.x, q.z, 0, 4, 4)) p.pool.put(p.pick(['tree_plane_a', 'tree_plane_b', 'tree_plane_a', 'tree_cypress_b']), q.x, q.y, q.z, { ry: p.rnd() * 6, s: p.range(0.85, 1.25) }) }
    // palms in a double row, low lamps between them, cars of everybody who came
    for (let s = 16; s < 234; s += 13) for (const side of SIDES) { const q = p.spot(s, side, 2.7); if (p.ctx.index.clear(q.x, q.z, 0.4, 1) && p.free(q.x, q.z, q.ry, 1.3, 1.3)) { p.pool.put(p.pick(['tree_palm_a', 'tree_palm_c', 'tree_palm_a']), q.x, q.y, q.z, { ry: p.rnd() * 6, s: p.range(0.72, 0.9) }); p.reserve(q.x, q.z, q.ry, 1.3, 1.3) } p.lamp('lamp_classic', s + 6.5, side, 1.5) }
    for (let s = 24; s < 232; s += 3.4) for (const side of SIDES) { const q = p.spot(s, side, 36); if (p.chance(0.75) && p.ok(q.x, q.z, q.ry, 2.6, 5.4, 2)) { p.reserve(q.x, q.z, q.ry, 2.6, 5.4); parkCar(p, q.x, q.y + 0.06, q.z, q.ry + (p.chance(0.5) ? Math.PI : 0)) } }
    for (let i = 0; i < 60; i++) { const s = p.range(16, 230), side = p.pick(SIDES); p.beside(p.pick(['people_a', 'people_b', 'people_c', 'bench', 'planter', 'bikes']), s, side, p.range(4.5, 28), { turn: p.range(-1, 1), foot: [2, 2], margin: 1 }) }
    p.along(17, (s, side, k) => { flag(p, s, side, 0.8, [ROSE, '#f6f3ec', '#548777'][k % 3]) }, { from: 116, to: 230, stagger: true })
}

/** Houses that front the street, one after the other. */
function row(p: Placer, side: Side, from: number, to: number, off: [number, number]) {
    for (let s = from; s < to;) {
        const name = p.pick(['fisher_a', 'fisher_b', 'fisher_c', 'fisher_a', 'fisher_b']), a = p.pool.asset(name), o = p.range(...off), q = p.spot(s + a.meta.w / 2, side, o + a.meta.d / 2)
        if (p.ok(q.x, q.z, q.ry, a.meta.w, a.meta.d, 0.8) && p.ground(q.x, q.z) > 1.4) {
            const front = p.spot(s + a.meta.w / 2, side, o)
            p.reserve(q.x, q.z, q.ry, a.meta.w + 0.6, a.meta.d); p.pool.put(name, q.x, Math.max(front.y, p.groundRect(q.x, q.z, q.ry, a.meta.w, a.meta.d).lo), q.z, { ry: q.ry, tint: p.pick(PAINT), accent: p.pick(ROOF) })
            s += a.meta.w + p.range(1.2, 3.4)
        } else s += 4
    }
}

function village(p: Placer) {
    const t = p.t, at = (x: number, z: number) => sOf(p, x, z), [from, arch, to] = [at(2445, 2772), at(2310, 2654), at(2170, 2756)]
    span(p, t, 'arch_house', arch, { tint: '#e9dfc8', accent: '#3f5a5f' })
    { const f = t.frameAt(arch); p.reserve(f.pos.x, f.pos.z, Math.atan2(-f.tan.x, -f.tan.z), 24, 10); p.glow(f.pos.x, f.pos.y, f.pos.z, 11, '#ffc98a', 1) }
    // the harbour is on the left: quay walls, a market hall, boat houses on stilts
    for (let s = at(2424, 2742); s < at(2226, 2712); s += 7.4) {
        const q = p.spot(s, -1, 17), y = t.heightAtS(s) - 0.05
        if (p.ctx.index.clear(q.x, q.z, 3, 1)) p.pool.put('quay', q.x, y, q.z, { ry: q.ry + Math.PI, s: [1.02, 1, 1.86] })
    }
    p.beside('fish_market', at(2375, 2668), -1, 3.2, { tint: '#e9dfc8', accent: '#3f5a5f', y: t.heightAtS(at(2375, 2668)) })
    for (const [x, z, n] of [[2432, 2752, 'hut_a'], [2400, 2690, 'hut_b'], [2296, 2657, 'hut_a'], [2240, 2690, 'hut_b'], [2222, 2722, 'hut_a']] as const) {
        const s = at(x, z), a = p.pool.asset(n), q = p.spot(s, -1, 17.4 + a.meta.d / 2), w = p.ctx.index
        if (w.clear(q.x, q.z, 5, 1) && p.free(q.x, q.z, q.ry, a.meta.w, a.meta.d)) { p.reserve(q.x, q.z, q.ry, a.meta.w, a.meta.d); p.pool.put(n, q.x, t.heightAtS(s) - 0.1, q.z, { ry: q.ry + Math.PI, tint: p.pick(PAINT), accent: p.pick(ROOF) }) }
    }
    p.along(9, (s, side) => { if (side < 0) p.beside(p.pick(['net_rack', 'pots', 'fish_crates', 'net_rack', 'pots', 'rowboat', 'people_a', 'people_b', 'bench']), s, side, p.range(1.6, 9), { turn: p.range(-0.5, 0.5), tint: p.pick(HULL), margin: 1, y: t.heightAtS(s) - 0.1 }) }, { from, to })
    row(p, 1, from - 60, to + 14, [2, 3.4]); row(p, 1, from - 40, to, [15, 18]); row(p, -1, from - 70, from + 4, [2.4, 4]); row(p, -1, to - 24, to + 30, [2.4, 4])
    { const q = p.spot(at(2392, 2668), 1, 34); p.put('church', q.x, q.z, q.ry, { tint: '#f0e8d8', accent: '#4a4c58', margin: 2 }) }
    p.along(20, (s, side) => { p.lamp('lamp_classic', s, side, 1.1) }, { from: from - 50, to: to + 20, stagger: true })
    p.along(12, (s, side) => { if (p.chance(0.6)) p.beside(p.pick(['people_a', 'people_b', 'people_c', 'fish_crates', 'bench', 'pots']), s, side, p.range(1.0, 1.8), { foot: [1.8, 1.5], margin: 0.6 }) }, { from, to, stagger: true })
    // moored boats
    for (const [x, z, r, n] of [[2372, 2752, 0.4, 'trawler'], [2330, 2724, 1.9, 'trawler'], [2392, 2778, -0.3, 'motorboat'], [2290, 2738, 1.2, 'rowboat'], [2310, 2752, 2.6, 'rowboat'], [2352, 2772, 0.1, 'rowboat'], [2278, 2756, 0.6, 'motorboat'], [2350, 2706, 0.2, 'rowboat']] as const) boat(p, n, x, z, r, { tint: p.pick(HULL), accent: p.pick(ROOF) })
    gulls(p, 2330, 22, 2740, 9, 40)
}

/** The shortcut: piles, lamps, boats tied up and a net loft where it bends. */
function jetty(p: Placer) {
    const t = p.t.branches[0].track, on = Array.from(t.bridge).flatMap((b, i) => b ? [i * t.ds] : []), s0 = on[0], s1 = on[on.length - 1], n = Math.round((s1 - s0) / 8)
    const spot = (s: number, lat: number) => { const f = t.frameAt(s); return { x: f.pos.x + f.right.x * lat, z: f.pos.z + f.right.z * lat, y: f.pos.y, ry: Math.atan2(-Math.sign(lat) * f.right.x, -Math.sign(lat) * f.right.z) } }
    for (let k = 0; k <= n; k++) {
        const s = s0 + (s1 - s0) * k / n, side = k % 2 ? 1 : -1
        span(p, t, 'jetty_bent', s, { w: 1.5 })
        if (k % 3 === 1) { const q = spot(s, side * 5.3); p.pool.put('jetty_lamp', q.x, q.y, q.z, { ry: q.ry }); p.glow(q.x + Math.sin(q.ry) * 2, q.y, q.z + Math.cos(q.ry) * 2, 9, '#ffc98a', 0.95) }
    }
    for (const [u, lat, name] of [[0.34, -12.3, 'hut_b'], [0.72, 12.2, 'hut_a'], [0.9, -12.2, 'hut_a']] as const) { const q = spot(s0 + (s1 - s0) * u, lat); p.pool.put(name, q.x, q.y - 0.1, q.z, { ry: q.ry, tint: p.pick(PAINT), accent: p.pick(ROOF) }); p.reserve(q.x, q.z, q.ry, 9, 11) }
    for (const [u, lat, name] of [[0.16, 9.2, 'trawler'], [0.5, -9.4, 'trawler'], [0.55, 9.3, 'rowboat'], [0.62, -8.6, 'rowboat'], [0.1, -9, 'motorboat']] as const) {
        // where the jetty bends, move out until bow and stern are clear of it
        let q = spot(s0 + (s1 - s0) * u, lat); const L = p.pool.asset(name).size.x / 2, W = p.pool.asset(name).size.z / 2
        for (let l = Math.abs(lat); l < 20; l += 0.4) { q = spot(s0 + (s1 - s0) * u, Math.sign(lat) * l); const c = Math.cos(q.ry), s = Math.sin(q.ry); if ([-1, -0.5, 0, 0.5, 1].every(e => { const m = t.project(q.x + e * L * c + W * s, q.z - e * L * s + W * c, -1); return Math.abs(m.lat) > t.wallL[m.idx] + 0.5 })) break }
        boat(p, name, q.x, q.z, q.ry, { tint: p.pick(HULL), accent: '#c8492c' }) }
}

function causeway(p: Placer) {
    const t = p.t, j = t.jumps[0], s0 = sOf(p, 2130, 2770), s1 = sOf(p, 1760, 2648)
    span(p, t, 'lift_gate', j.startS - 1, { tint: '#f0e8d8', accent: ROSE })
    for (const side of SIDES) { const q = p.spot(j.startS - 13, side, 0.6); p.pool.put('boom', q.x, t.heightAtS(j.startS - 13) - 0.1, q.z, { ry: q.ry + (side > 0 ? 0 : Math.PI), tint: '#f0e8d8' }); p.reserve(q.x, q.z, 0, 1, 1) }
    // the far side meets you with a stone face
    span(p, t, 'landing', j.gapEnd - 0.12, { y: -0.04 })
    { const q = p.spot(j.gapEnd + 8, 1, 4.2); p.pool.put('lift_cabin', q.x, t.heightAtS(j.gapEnd + 8), q.z, { ry: q.ry, tint: '#e9dfc8', accent: '#3f5a5f' }); p.reserve(q.x, q.z, q.ry, 6, 6) }
    { const f = t.frameAt((j.lipS + j.gapEnd) / 2), c = (lat: number, along = 0) => [f.pos.x + f.right.x * lat + f.tan.x * along, f.pos.z + f.right.z * lat + f.tan.z * along] as const, ry = Math.atan2(-f.right.z, f.right.x)
      for (const lat of [-34, 34, -70, 70]) for (const [e, col] of [[-10, '#c8372b'], [10, '#2b7f5c']] as const) { const [x, z] = c(lat, e); boat(p, 'nav_buoy', x, z, 0, { accent: col }) }
      const [x, z] = c(58); boat(p, 'trawler', x, z, ry + Math.PI, { tint: '#2f6f8f', accent: '#c8492c' }); const [x2, z2] = c(-95); boat(p, 'sailboat', x2, z2, ry, { accent: ROSE, s: 1.3 }) }
    p.along(16, (s, side) => { if (s > j.startS - 8 && s < j.gapEnd + 4) return; const q = p.spot(s, side, 0.9); p.pool.put('tide_post', q.x, t.heightAtS(s) - 0.1, q.z, {}); p.glow(q.x, t.heightAtS(s), q.z, 5.5, '#ffb45a', 0.55) }, { from: s0, to: s1 })
    // boulders keep the sea off the road
    p.along(1.9, (s, side) => { for (const [a, b, name, chance] of [[2.2, 7, 'rock_sea_a', 0.75], [6, 14, 'rock_sea_b', 0.3], [8, 15, 'rock_sea_a', 0.4]] as const) {
        if (!p.chance(chance)) continue
        const q = p.spot(s, side, p.range(a, b)); if (s > j.lipS - 6 && s < j.gapEnd + 5 && b > 7 || !p.free(q.x, q.z, 0, 1, 1)) continue
        p.pool.put(name, q.x, Math.max(-1.6, q.y - (name === 'rock_sea_b' ? 1.7 : 0.6)), q.z, { ry: p.rnd() * 6.3, s: p.range(0.55, 1.05) })
    } }, { from: s0 - 10, to: s1 + 20 })
    gulls(p, 1960, 14, 2700, 8, 34)
}

/** Walls between two points in steps of about 12 m, the parapet to the outside. */
function rampart(p: Placer, a: [number, number], b: [number, number], y: number) {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / 12)), ry = Math.atan2(-(b[1] - a[1]), b[0] - a[0])
    for (let i = 0; i < n; i++) { const u = (i + 0.5) / n, x = a[0] + (b[0] - a[0]) * u, z = a[1] + (b[1] - a[1]) * u; p.pool.put('bat_wall', x, y, z, { ry, s: [L / n / 12, 1, 1] }); p.reserve(x, z, ry, L / n, 5) }
}
function battery(p: Placer) {
    const t = p.t, g0 = sOf(p, 1482, 2478), g1 = sOf(p, 1528, 2368), W0 = 40, W1 = 40
    const ends = [g0, g1].map(s => { const f = t.frameAt(s); return { x: f.pos.x, z: f.pos.z, rx: f.right.x, rz: f.right.z, y: t.heightAtS(s) } }), y = Math.min(ends[0].y, ends[1].y)
    span(p, t, 'bat_gate', g0, { accent: ROSE }); span(p, t, 'bat_gate', g1, { accent: ROSE, flip: true })
    for (const e of ends) { p.reserve(e.x, e.z, Math.atan2(-e.rz, e.rx), 27, 13); p.glow(e.x, e.y, e.z, 13, '#ffbf78', 1) }
    const c = (e: typeof ends[0], lat: number): [number, number] => [e.x + e.rx * lat, e.z + e.rz * lat], [a, b] = ends
    const L0 = c(a, -W0), L1 = c(b, -W0), R0 = c(a, W1), R1 = c(b, W1)
    rampart(p, L0, c(a, -13), y); rampart(p, c(a, 13), R0, y); rampart(p, R1, c(b, 13), y); rampart(p, c(b, -13), L1, y); rampart(p, R0, R1, y); rampart(p, L1, L0, y)
    for (const q of [L0, L1, R0, R1]) { p.pool.put('bat_tower', q[0], y - 0.5, q[1], { accent: ROSE, ry: p.rnd() * 6 }); p.reserve(q[0], q[1], 0, 12, 12) }
    // inside: vaults along both walls, guns, and the best place to watch
    const m = (g0 + g1) / 2
    for (const side of SIDES) for (const d of [-21, 21]) p.beside('casemates', m + d, side, 15, { accent: d > 0 ? '#3f5a5f' : '#6d4a44', margin: 2 })
    for (const side of SIDES) { crowd(p, g0 + 12, g1 - 12, side, 1.2, 0.9); for (const d of [-40, -30, 32, 41]) flag(p, m + d, side, 0.7, d % 4 ? ROSE : '#f6f3ec'); for (const d of [-12, 0, 12]) p.beside(p.pick(['tent', 'cannon', 'food_truck']), m + d, side, 6, { accent: p.pick([ROSE, '#27507d']), tint: '#f3e6cf' }) }
    for (let i = 0; i < 9; i++) { const u = i / 8, x = L1[0] + (L0[0] - L1[0]) * u, z = L1[1] + (L0[1] - L1[1]) * u; if (i % 2) p.pool.put('cannon', x - a.rx * 9, p.ground(x - a.rx * 9, z - a.rz * 9), z - a.rz * 9, { ry: Math.atan2(-a.rx, -a.rz) }) }
    for (const s of [g0 + 30, m, g1 - 30]) for (const side of SIDES) p.lamp('lamp_classic', s, side, 1)
}

function beacon(p: Placer) {
    const x = 1853, z = 2293, y = Math.max(3, p.groundRect(x, z, 0, 12, 12).lo) + 0.5
    p.pool.put('beacon', x, y, z, { ry: -1.4 }); p.reserve(x, z, 0, 20, 20); p.glow(x, y, z, 26, '#ffe2b0', 0.6)
    p.beside('croft', p.t.length - 26, -1, 6, { accent: '#5f8a9a' })
    if (!p.night) return
    // the light goes round and sweeps over road, rocks and water
    const l = p.ctx.lights.addLight({ x, y, z, radius: 120, spread: 15, r: 1, g: 0.9, b: 0.68, intensity: 1.1 }), g = new THREE.BufferGeometry(), v: number[] = []
    for (const e of [1, -1]) for (const [ax, ay] of [[1, 0], [0, 1]]) for (const [z0, k] of [[1, -1], [1, 1], [240, 1], [1, -1], [240, 1], [240, -1]]) { const w = 1 + z0 * 0.055; v.push(ax * w * k, ay * w * k, -e * z0, k, z0 / 240) }
    const data = new THREE.InterleavedBuffer(new Float32Array(v), 5); g.setAttribute('position', new THREE.InterleavedBufferAttribute(data, 3, 0)); g.setAttribute('uv', new THREE.InterleavedBufferAttribute(data, 2, 3))
    const m = softBlend(new THREE.ShaderMaterial({
        side: THREE.DoubleSide, vertexShader: 'varying vec2 vB; void main() { vB = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: 'varying vec2 vB; void main() { float e = 1.0 - abs(vB.x), f = 1.0 - vB.y; gl_FragColor = vec4(1.0, 0.86, 0.6, 0.34 * smoothstep(0.0, 0.7, e) * f * f); }',
    }), true), beam = new THREE.Mesh(g, m)
    beam.position.set(x, y + 29.7, z); beam.renderOrder = 7; beam.frustumCulled = false; p.ctx.root.add(beam)
    p.cleanup.push(() => { beam.removeFromParent(); g.dispose(); m.dispose() })
    p.anims.push(t => { l.yaw = beam.rotation.y = t * 0.7 })
}

/** The wind has bent them all the same way. */
function pine(p: Placer, x: number, z: number) { p.put(p.pick(['pine_bent_a', 'pine_bent_b', 'pine_bent_c']), x, z, p.range(-0.45, 0.45), { foot: [2, 2], margin: 1.6, s: p.range(0.8, 1.35) }) }

export const island: Dress = async p => {
    const t = p.t, at = (x: number, z: number) => sOf(p, x, z), s0 = at(2080, 1470), s1 = at(2256, 2332), up = Array.from(t.bridge).indexOf(1) * t.ds
    span(p, t, 'toll_gate', 176, { tint: '#e9dfc8', w: 1.04 }); { const f = t.frameAt(176); p.reserve(f.pos.x, f.pos.z, Math.atan2(-f.tan.x, -f.tan.z), 36, 9); p.glow(f.pos.x, f.pos.y, f.pos.z, 15, '#ffe2b0', 1) }
    plaza(p); raceDay(p, { color: ROSE, corners: 4, tents: false }); await breathe()
    // nothing stands between the finish and the view back over the bay
    for (const [s, d] of [[t.startS, -46], [t.startS, -56], [t.startS, 48], [t.finishS, -42], [t.finishS, -54], [t.finishS, 40]]) p.beside('tent', s + d, 1, 9, { accent: p.pick([ROSE, '#27507d', '#d98e2b']) })
    viaduct(p, up, s0 - 16); suspension(p, s0, s1); await breathe()
    await town(p, { range: 240, skip: l => { const q = t.project(l.x, l.z, -1); return q.s < 250 && Math.abs(q.lat) < 58 } }); await port(p); mainland(p)
    p.along(30, (s, side) => { p.lamp('lamp_highway', s, side, 1.5) }, { to: up, stagger: true })
    p.along(24, (s, side) => { p.beside(p.pick(['warehouse_a', 'container_40', 'container_40', 'tank_a', 'warehouse_b']), s, side, p.range(5, 14), { tint: p.pick(['#b8412f', '#2f6fa0', '#d8902a', '#d5d0c2']), accent: p.pick(['#c8372b', '#27507d']), margin: 2 }) }, { from: 240, to: up, stagger: true })

    await breathe(); battery(p); beacon(p); village(p); jetty(p); await breathe(); causeway(p)

    // ---- the isles: heath, dry stone walls, crofts, crooked pines, stacks in the surf
    for (const [x, z, s, r] of [[2790, 2520, 1.1, 0], [2815, 2700, 1.35, 2], [2600, 2392, 0.9, 1], [2440, 2372, 0.7, 4], [2745, 2850, 0.8, 3], [1320, 2480, 1, 5], [1300, 2300, 0.8, 1], [2110, 2360, 0.75, 2]]) p.pool.put('sea_stack', x, 0, z, { s, ry: r })
    gulls(p, 2790, 44, 2560, 8, 40); gulls(p, 2760, 40, 2720, 6, 30)
    for (const [x, z, side, off] of [[2350, 2486, 1, 16], [2560, 2546, 1, 12], [2560, 2780, 1, 14], [1700, 2652, 1, 14], [1600, 2292, 1, 22]] as [number, number, Side, number][]) { const s = at(x, z), q = p.beside('croft', s, side, off, { accent: p.pick(['#5f8a9a', '#b5432f', '#3f6b61']), margin: 2 }); if (q) p.glow(q.x + Math.sin(q.ry) * 6, q.y, q.z + Math.cos(q.ry) * 6, 8) }
    // the mill stands where the road turns down to the village
    for (const [x, z] of [[2688, 2628], [2700, 2650], [2680, 2600], [2690, 2700]]) { const ry = Math.atan2(2500 - x, 2520 - z), y = p.ground(x, z); if (y < 3 || !p.put('windmill', x, z, ry, { accent: '#6d4a44', margin: 3 })) continue; spinner(p, 'mill_sails', x + Math.sin(ry) * 4.7, p.groundRect(x, z, ry, 7.2, 8.8).lo + 12.6, z + Math.cos(ry) * 4.7, ry, 0.42); p.glow(x, y, z, 14, '#ffc98a', 0.7); break }
    const land = [[s1 + 20, at(2445, 2772) - 50], [at(1750, 2648), t.length]]
    for (const [a, b] of land) {
        // walls run beside the road for a while, then climb away over the heath
        for (let s = a + 10; s < b; s += 6.05) if (Math.sin(s * 0.021) > -0.25) { const i = t.idxAt(s); if (Math.abs(t.curv[i]) < 1 / 45) p.beside('stone_wall', s, 1, 4.5 + 2 * Math.sin(s * 0.013), { foot: [5.6, 0.8], margin: 1.4 }) }
        for (let s = a + 40; s < b; s += 88) { const side: Side = 1, q = p.spot(s, side, 10); for (let k = 0; k < 13; k++) { const x = q.x - Math.sin(q.ry + 0.25) * k * 6.02, z = q.z - Math.cos(q.ry + 0.25) * k * 6.02; if (p.slope(x, z, 3) < 0.9) p.put('stone_wall', x, z, q.ry + 0.25 + Math.PI / 2, { foot: [5.6, 0.8], margin: 2 }) } }
        await ground(p, [['heather', 10], ['moor_grass', 5], ['gorse', 1.6], ['rock_sea_a', 0.7]], 1.2, 26, 34, { slope: 1.1, s: [0.8, 1.5], s0: a, s1: b })
        await ground(p, [['heather', 7], ['gorse', 3], ['rock_sea_b', 0.5], ['moor_grass', 3]], 22, 90, 9, { slope: 1.1, s: [1, 1.8], s0: a, s1: b })
        await p.scatter(4, 80, 1.9, (x, z) => { if (Math.sin(x * 0.031 + 2) * Math.sin(z * 0.027) + Math.sin(x * 0.011 - z * 0.017) > 0.15 && p.slope(x, z) < 0.95) pine(p, x, z) }, a, b)
        await p.scatter(8, 80, 0.7, (x, z) => { if (p.slope(x, z) < 0.5) p.put('sheep', x, z, p.rnd() * 6, { margin: 1.5 }) }, a, b)
        p.along(27, (s, side) => { const q = p.spot(s, side, p.range(3.4, 8)); if (side < 0 && s > t.finishS - 260) return; if (p.chance(0.6)) pine(p, q.x, q.z); else if (p.chance(0.6)) p.put(p.pick(['rock_sea_b', 'rock_sea_c']), q.x, q.z, p.rnd() * 6, { foot: [2.4, 2.4], margin: 1.4, s: p.range(0.7, 1.1) }) }, { from: a, to: b, stagger: true })
        p.along(58, (s, side) => { p.lamp('lamp_wood', s, side, 1.2) }, { from: a, to: b, stagger: true })
    }
    // a lone watch tower ahead on the way up to the battery, a stone circle on the heath
    for (const i of p.corners.keys()) if (p.corners[i].s0 > at(1660, 2662) && ahead(p, i, 'bat_tower', 16, { accent: ROSE, s: 0.8, foot: [12, 12] })) break
    { const h = at(2490, 2522), q = p.spot(h, 1, 36); for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283, x = q.x + Math.cos(a) * 9, z = q.z + Math.sin(a) * 9; p.put('standing_stone', x, z, -a + 1.57, { s: p.range(0.85, 1.4), margin: 1 }) } }
    billboards(p, [1], 'billboard_wood', 6)
    if (p.night) helicopter(p, '#1d3f77', 46)
}
