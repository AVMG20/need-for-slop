// Pinewood Trail: tall wet pines close to the road, a covered bridge below the falls, a sawmill you can drive through and a
// clear-cut where the sun gets in.
import * as THREE from 'three'
import { breathe } from '../road/geo'
import type { Track } from '../track'
import { falls } from './falls'
import { gulls, helicopter, smoke, spinner } from './life'
import type { Placer, Side } from './place'
import { parkCar, raceDay, shortcutLamps } from './town'
import { billboards, ground, sOf, woods, type Dress } from './tracks'

const TALL = ['tree_pine_a', 'tree_pine_b', 'tree_pine_c', 'tree_pine_a'], GREENS = ['#ffffff', '#eef4d8', '#dcebd8']
const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), M = new THREE.Matrix4()

/** Puts a piece that is modelled around the road (+z = back along it) on the line at s. */
export function span(p: Placer, t: Track, name: string, s: number, o: { y?: number, flip?: boolean, w?: number, l?: number, accent?: string, tint?: string } = {}) {
    const f = t.frameAt(s), k = o.flip ? -1 : 1
    X.copy(f.right).multiplyScalar(k); Z.copy(f.tan).multiplyScalar(-k); Y.crossVectors(Z, X)
    p.pool.putMatrix(name, M.makeBasis(X.multiplyScalar(o.w ?? 1), Y, Z.multiplyScalar(o.l ?? 1)).setPosition(f.pos.x, t.heightAtS(s) + (o.y ?? 0), f.pos.z), { accent: o.accent, tint: o.tint })
}
/** First and last distance of every bridge. */
function bridges(t: Track): [number, number][] {
    const out: [number, number][] = []
    for (let i = 1; i <= t.n; i++) { if (t.bridge[i] && !t.bridge[i - 1]) out.push([i * t.ds, 0]); if (!t.bridge[i] && t.bridge[i - 1]) out[out.length - 1][1] = i * t.ds }
    return out
}
function trestle(p: Placer, s0: number, s1: number) {
    const t = p.t, w = (s: number) => (t.halfWidthAt(s) + 1.7) / 5.9
    for (const [s, flip] of [[s0, false], [s1, true]] as const) span(p, t, 'abutment', s + (flip ? 1 : -1), { y: -0.75, flip: !flip, w: w(s) * 0.92 })
    const n = Math.max(1, Math.round((s1 - s0) / 12))
    for (let i = 1; i < n; i++) span(p, t, 'bridge_bent', s0 + (s1 - s0) * i / n, { y: -0.8, w: w(s0) })
}

/** Fills a rectangle that lies between roads. */
async function patch(p: Placer, x0: number, x1: number, z0: number, z1: number, n: number, kinds: [string, number][], room = 1) {
    const sum = kinds.reduce((a, k) => a + k[1], 0)
    for (let i = 0; i < n; i++) {
        if (i % 32 === 0) await breathe()
        const x = p.range(x0, x1), z = p.range(z0, z1)
        let r = p.rnd() * sum, name = kinds[0][0]; for (const [k, w] of kinds) { if ((r -= w) <= 0) { name = k; break } }
        p.put(name, x, z, p.rnd() * 6.3, { foot: [room, room], margin: 1, s: p.range(0.8, 1.2) })
    }
}

export const pinewood: Dress = async p => {
    const t = p.t, L = t.length, br = t.branches[0], [brook, covered] = bridges(t)
    const at = (x: number, z: number, off = 0) => sOf(p, x, z) + off

    // ---- the covered bridge, with the falls right beside it
    trestle(p, ...brook); trestle(p, ...covered)
    const a = covered[0] - 6, n = Math.round((covered[1] - covered[0] + 12) / 6)
    for (let i = 0; i < n; i++) { span(p, t, 'covered_bay', a + i * 6 + 3, { accent: '#4c5a52', tint: '#b5432f', l: 1.01 }); if (i % 2) { const f = t.frameAt(a + i * 6 + 3); p.glow(f.pos.x, f.pos.y, f.pos.z, 9, '#ffc98a', 0.85) } }
    span(p, t, 'covered_end', a, { tint: '#b5432f' }); span(p, t, 'covered_end', a + n * 6, { tint: '#b5432f', flip: true })
    for (const s of [a, a + n * 6]) { const f = t.frameAt(s); p.reserve(f.pos.x, f.pos.z, Math.atan2(-f.tan.x, -f.tan.z), 17, 6) }
    { const x = -1990, y = 49, z = -2631, ry = Math.PI - 0.5, c = Math.cos(ry), sn = Math.sin(ry)
      p.pool.put('falls', x, y, z, { ry })
      for (const [u, h, v] of p.pool.asset('falls').meta.top as [number, number, number][]) p.pool.put(p.pick(TALL), x + u * c + v * sn, y + h, z - u * sn + v * c, { ry: p.rnd() * 6.3, s: p.range(0.5, 0.85), tint: p.pick(GREENS) })
      falls(p, x, y, z, ry, [
          { x0: 0, y0: 38.4, z0: 0, x1: 0, y1: 3, out: 7.4, w: [7, 9.5] }, { x0: -1.8, y0: 38.5, z0: 0.6, x1: -3.4, y1: 3, out: 8.0, w: [2.6, 3.4] }, { x0: 2, y0: 38.5, z0: 0.5, x1: 3.6, y1: 3, out: 7.8, w: [2.4, 3] }, { x0: 0.6, y0: 27, z0: 3.6, x1: 0.2, y1: 3, out: 5.4, w: [1.6, 3.4] },
      ], [{ x: 0, y: 3.2, z: 8.6, r: 6.5 }, { x: -4, y: 3.5, z: 9.5, r: 5 }, { x: 4.4, y: 3.4, z: 9, r: 5 }])
      p.reserve(x - sn * 22, z - c * 22, ry, 106, 72) }
    // nothing between the driver and the water
    p.reserve(-1962, -2656, 0.35, 70, 26); p.reserve(-2000, -2690, 0, 40, 40)
    for (const [x, z, k, s] of [[-2016, -2676, 'c', 0.8], [-1970, -2684, 'b', 1.1], [-2008, -2702, 'b', 1], [-1974, -2712, 'a', 1.4]] as const) p.pool.put('rock_moss_' + k, x, p.ground(x, z) - 0.6, z, { ry: p.rnd() * 6, s })

    // ---- the lookout on the ridge, straight ahead at the end of the clear-cut; nothing grows in front of it
    await breathe()
    { const s = at(-2925, -2668), f0 = t.frameAt(s), x = -2994, z = -2566, y = p.ground(x, z)
      p.pool.put('fire_tower', x, y, z, { ry: Math.atan2(f0.pos.x - x, f0.pos.z - z), accent: '#a8402c', tint: '#d9c7a4', s: 1.15 }); p.reserve(x, z, 0, 14, 14); p.glow(x, y, z, 18, '#ffc98a', 0.8)
      for (let k = 1; k < 9; k++) { const u = k / 9; p.reserve(x + (f0.pos.x - x) * u, z + (f0.pos.z - z) * u, Math.atan2(f0.pos.x - x, f0.pos.z - z), 5 + 9 * (1 - u), 14) } }
    // ---- a rope bridge from trunk to trunk over the road, and the old mill on the north brook
    for (const s of [at(-1700, -2780) - 6, at(-1440, -2690), at(-1735, -2742)]) { const i = t.idxAt(s); if (Math.abs(t.curv[i]) > 1 / 120 || t.wallL[i] > 11 || t.wallR[i] > 11) continue; const f = t.frameAt(s), ry = Math.atan2(-f.tan.x, -f.tan.z); span(p, t, 'canopy_walk', s, { accent: '#3f5a4a', y: -0.1 }); for (const e of [-1, 1]) { p.reserve(f.pos.x + f.right.x * e * 17.5, f.pos.z + f.right.z * e * 17.5, ry, 8, 8); p.glow(f.pos.x + f.right.x * e * 15, f.pos.y, f.pos.z + f.right.z * e * 15, 12, '#ffc98a', 0.8) } p.reserve(f.pos.x, f.pos.z, ry, 34, 10); break }
    { const x = -1601.5, z = -2905, y = 71.4, ry = Math.PI * 0.06, c = Math.cos(ry), sn = Math.sin(ry); p.pool.put('watermill', x, y, z, { ry: ry + Math.PI, tint: '#a8553c', accent: '#4c5a52' }); p.reserve(x, z, ry, 16, 10); spinner(p, 'mill_wheel', x + 5.9 * c, y - 3, z - 5.9 * sn, ry + Math.PI / 2, 0.45); p.glow(x + sn * 6, y, z + c * 6, 12, '#ffc98a', 0.9) }
    for (const [s, side] of [[at(-1340, -2560), -1], [at(-1300, -2545), 1], [at(-1350, -2565), 1]] as [number, Side][]) if (p.beside('carved_bear', s, side, 2.6, { turn: 0.75 * side, margin: 1.4 })) break

    // ---- start: the lodge, cabins, people who camped here for it
    await breathe()
    for (let k = 0; k < 12; k++) if (p.beside('lodge', t.startS + 34 + k * 9, 1, 7, { accent: '#3f5a4a', margin: 3, foot: [28, 22] })) break
    for (const [d, side] of [[-64, 1], [-38, -1], [26, -1], [52, -1], [120, 1], [150, -1]] as [number, Side][]) p.beside('cabin', t.startS + d, side, p.range(6, 10), { accent: p.pick(['#3f5a4a', '#a8402c', '#36566b']), turn: p.range(-0.3, 0.3), margin: 2 })
    p.beside('trail_sign', t.startS + 14, 1, 1.6, { accent: '#4c5a52', turn: -0.5 })
    for (let i = 0; i < 9; i++) { const q = p.spot(t.startS - 60 + i * 5.5, i % 2 ? 1 : -1, 5.5); if (p.ok(q.x, q.z, q.ry, 2.4, 5, 1.5)) { p.reserve(q.x, q.z, q.ry, 2.4, 5); parkCar(p, q.x, q.y, q.z, q.ry + p.range(-0.1, 0.1), ['pickup', 'estate', 'van', 'hatch']) } }
    raceDay(p, { color: '#4f8a3a', corners: 4 })

    // ---- the sawmill: a shed over the shortcut, the old mill on the pond, timber everywhere
    await breathe()
    const mid = br.track.project(-2535, -2900, -1).s, f = br.track.frameAt(mid), ry = Math.atan2(-f.tan.x, -f.tan.z)
    span(p, br.track, 'mill_shed', mid, { accent: '#a4432f', tint: '#b98a62', y: -0.05 }); p.reserve(f.pos.x, f.pos.z, ry, 34, 44)
    for (const d of [-16, -5, 6, 17]) { const q = br.track.frameAt(mid + d); p.glow(q.pos.x, q.pos.y, q.pos.z, 11, '#ffd29a', 0.95) }
    const free = (name: string, x: number, z: number, r: number, o: Parameters<Placer['put']>[4] = {}) => { for (let k = 0; k < 16; k++) { const b = k * 2.4, d = k * 3, px = x + Math.cos(b) * d, pz = z + Math.sin(b) * d; if (p.put(name, px, pz, r, { margin: 2.5, ...o })) return { x: px, z: pz } } return null }
    { const x = -2392, z = -2998, y = Math.max(29.4, p.ground(x, z)); p.pool.put('sawmill', x, y, z, { ry: 0.12, accent: '#4c5a52', tint: '#a8553c' }); p.reserve(x, z, 0.12, 30, 20) }
    { const q = free('burner', -2478, -2862, 0.4); if (q) { smoke(p, q.x, p.ground(q.x, q.z) + 17, q.z, { r: 2.2, color: '#eef0ea', wind: [3.4, 1.8] }); p.glow(q.x, p.ground(q.x, q.z), q.z, 16, '#ff9a4a', 0.9) } }
    smoke(p, -2400, 48, -3000, { r: 1.2, color: '#e6e9e4', wind: [3.4, 1.8], n: 7 })
    const s0 = at(-2250, -2978), s1 = at(-2745, -2762)
    await breathe(); p.along(23, (s, side) => { p.beside(p.pick(['log_pile', 'log_pile', 'lumber', 'log_pile', 'log_truck']), s, side, p.range(2.4, 5), { accent: p.pick(['#c8782c', '#a8402c', '#36566b']), margin: 1.6 }) }, { from: s0, to: s1, stagger: true })
    await breathe(); p.along(11, (s, side) => { p.beside(p.pick(['log_pile_low', 'lumber', 'log_pile_low', 'pallets', 'barrels', 'forklift']), s, side, p.range(1.8, 9), { accent: '#c8782c', turn: p.range(-0.4, 0.4), margin: 1.2 }) }, { from: s0, to: s1, stagger: true })
    await breathe(); for (let i = 0; i < 60; i++) { const x = p.range(-2620, -2380), z = p.range(-2960, -2760); p.put(p.pick(['log_pile', 'log_pile', 'log_pile_low', 'lumber', 'log_truck']), x, z, 0.5 + (i % 3 ? 0 : Math.PI / 2), { accent: p.pick(['#c8782c', '#a8402c']), margin: 2 }) }

    await patch(p, -2720, -2370, -2990, -2750, 520, [['fern', 9], ['grass_green', 7], ['stump', 1.6], ['rock_moss_a', 0.5], ['shrub_b', 1]])
    await patch(p, -2720, -2370, -3010, -2750, 90, [['tree_pine_a', 3], ['tree_pine_b', 3], ['tree_birch_a', 1], ['tree_birch_b', 1], ['tree_pine_young', 2]], 3)

    // ---- the clear-cut: stumps, piles and a truck in the low sun
    const c0 = at(-2745, -2762, -60), c1 = at(-2960, -2580, -20)
    await breathe(); await ground(p, [['stump', 5], ['fern', 2], ['log_fallen', 0.5], ['tree_pine_young', 0.35]], 2.5, 75, 9, { s0: c0, s1: c1 })
    p.along(38, (s, side) => { p.beside(p.pick(['log_pile', 'log_truck', 'log_pile']), s, side, p.range(3, 9), { accent: '#c8782c', turn: p.range(-0.2, 0.2) }) }, { from: c0 + 40, to: c1, stagger: true })

    // ---- the climb out: lookout tower at the last corner
    await breathe()
    const g0 = c1 + 90, g1 = t.finishS - 175          // birch grove between boulders, then the gate of the ranger station
    span(p, t, 'log_gate', g1); { const f = t.frameAt(g1); p.reserve(f.pos.x, f.pos.z, Math.atan2(-f.tan.x, -f.tan.z), 26, 5) }
    p.beside('lodge', t.finishS - 60, -1, 8, { accent: '#6b3a2e', foot: [28, 22] })
    await breathe(); p.along(26, (s, side) => { p.beside(p.pick(['rock_moss_c', 'rock_moss_b', 'rock_moss_c']), s, side, p.range(2, 7), { turn: p.rnd() * 6, s: p.range(0.8, 1.2), margin: 1.2 }) }, { from: g0, to: g1 - 10, stagger: true })
    await breathe(); p.along(5.2, (s, side) => { if (!p.chance(0.8)) return; const q = p.spot(s + p.range(-2, 2), side, p.range(1.8, 9)); if (p.ctx.index.clear(q.x, q.z, 0.4, 1) && p.free(q.x, q.z, 0, 1.2, 1.2)) { p.pool.put(p.pick(['tree_birch_a', 'tree_birch_b', 'tree_birch_a']), q.x, q.y - 0.1, q.z, { ry: p.rnd() * 6.3, s: p.range(0.85, 1.35), tint: p.pick(['#ffffff', '#f2f6dc', '#fff3c8']) }); p.reserve(q.x, q.z, 0, 1.4, 1.4) } }, { from: g0, to: g1, stagger: true })
    for (const [d, side] of [[-110, 1], [-125, -1], [-140, 1], [40, -1], [58, 1]] as [number, Side][]) p.beside('cabin', t.finishS + d, side, p.range(6, 9), { accent: p.pick(['#3f5a4a', '#a8402c']), margin: 2 })

    // ---- camps and picnic places wherever there is a bit of room
    await breathe(); p.along(210, (s0, side) => { const s = s0 + p.range(-60, 60); if (s > c0 && s < c1 || p.chance(0.25)) return; const q = p.beside('camp', s, side, 3.5, { accent: p.pick(['#c8492c', '#36566b', '#d9a02c']), foot: [9, 7] }); if (q) { p.glow(q.x, q.y, q.z, 8, '#ff9a4a', 0.9); p.beside('people_' + p.pick(['a', 'b', 'c']), s + 7, side, 3, { foot: [1.8, 1.8] }) } }, { stagger: true })
    p.along(290, (s, side) => { p.beside('picnic', s + p.range(-90, 90), side, p.range(2, 5), { turn: p.range(-0.7, 0.7) }) }, { stagger: true })

    // ---- the forest itself: a wall of trunks behind the rail, thinner only in the clear-cut
    await breathe(); p.along(4.6, (s, side) => {
        if (s > c0 && s < c1 || !p.chance(s > g0 && s < g1 ? 0.2 : 0.62)) return
        const q = p.spot(s + p.range(-2, 2), side, p.range(1.7, 6.5))
        if (p.slope(q.x, q.z) > 1.5 || !p.ctx.index.clear(q.x, q.z, 0.4, 1) || !p.free(q.x, q.z, 0, 1.3, 1.3)) return
        p.pool.put(p.pick(TALL), q.x, q.y - 0.2, q.z, { ry: p.rnd() * 6.3, s: p.range(0.8, 1.15), tint: p.pick(GREENS) }); p.reserve(q.x, q.z, 0, 1.6, 1.6)
    }, { stagger: true })
    for (const [from, to] of [[0, c0], [c1, L]]) {
        await woods(p, TALL, 4, 46, 9, { slope: 1.4, s: [0.75, 1.2], min: -1.2, tint: GREENS, s0: from, s1: to })
        await woods(p, ['tree_pine_young', 'tree_birch_a', 'tree_birch_b', 'tree_pine_young'], 2.5, 32, 3.2, { slope: 1.1, s: [0.7, 1.15], min: 0.05, tint: ['#ffffff', '#f2f6dc'], s0: from, s1: to })
    }
    await woods(p, [...TALL, 'tree_spruce_a'], 40, 210, 4.2, { slope: 1.5, s: [0.8, 1.35], min: -1.0, tint: GREENS })
    await ground(p, [['fern', 9], ['grass_green', 5], ['shrub_b', 1.2], ['rock_moss_a', 0.8], ['stump', 0.5], ['log_fallen', 0.25]], 1.2, 26, 34, { slope: 1.2, s: [0.7, 1.35] })
    // ferns lean over the rail everywhere
    await breathe(); p.along(2.6, (s, side) => { if (!p.chance(0.55)) return; const q = p.spot(s + p.range(-1, 1), side, p.range(0.7, 2.6)); if (p.ctx.index.clear(q.x, q.z, 0.3, 0.3) && p.dry(q.x, q.z) && p.free(q.x, q.z, 0, 0.6, 0.6)) p.pool.put(p.chance(0.8) ? 'fern' : 'grass_green', q.x, q.y - 0.05, q.z, { ry: p.rnd() * 6.3, s: p.range(0.6, 1.25) }) }, { stagger: true })
    await breathe(); p.along(30, (s, side) => { if (p.chance(0.6)) p.beside(p.pick(['rock_moss_a', 'rock_moss_b', 'log_fallen', 'rock_moss_b']), s, side, p.range(1.6, 6), { turn: p.rnd() * 6, s: p.range(0.7, 1.15), margin: 1 }) }, { stagger: true })

    shortcutLamps(p, 'lamp_wood', 40, 13, '#ffb566')
    for (const c of [t.startS, t.finishS]) p.along(23, (s, side) => { p.lamp('lamp_wood', s, side, 1.2) }, { from: c - 70, to: c + 95, stagger: true })
    await breathe(); p.along(52, (s, side) => { p.lamp('lamp_wood', s, side, 1.2) }, { stagger: true }); for (const c of p.corners) for (const d of [0.1, 0.5, 0.9]) p.lamp('lamp_wood', c.s0 + (c.s1 - c.s0) * d, c.out, 1.2)
    billboards(p, [2, 6], 'billboard_wood', 6)
    for (const u of [0.2, 0.62]) { const q = t.frameAt(L * u); gulls(p, q.pos.x, q.pos.y + 38, q.pos.z, 5, 45) }
    if (p.night) helicopter(p, '#1d3f77', 44)
}
