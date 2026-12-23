// What each of the seven tracks looks like beside the road.
import * as THREE from 'three'
import { LAND, lotsNear } from '../../shared/world'
import { breathe } from '../road/geo'
import { Drape } from './drape'
import { balloon, blimp, boat, ferrisWheel, gondolas, gulls, helicopter, Rail, smoke, train, windTurbine } from './life'
import type { Placer, Side } from './place'
import { flag, lotsAlong, junctions, parkCar, poles, raceDay, shortcutLamps, sideStreets, sidewalk, town, WARM, wire } from './town'

export type Dress = (p: Placer) => Promise<void>
const BOX = ['#b8412f', '#2f6fa0', '#d8902a', '#4a7f5a', '#d6d2c6', '#5a6a8a', '#2f8a94', '#8a3f35']
export const SIDES: Side[] = [-1, 1]

/** Trees in loose groups, thicker away from the road. */
export async function woods(p: Placer, kinds: string[], from: number, to: number, density: number, o: { s?: [number, number], slope?: number, s0?: number, s1?: number, tint?: string[], min?: number, side?: Side } = {}) {
    await p.scatter(from, to, density, (x, z, _d, _s, sd) => {
        if (o.side && sd !== o.side) return
        const n = Math.sin(x * 0.031 + 2) * Math.sin(z * 0.027) + Math.sin(x * 0.011 - z * 0.017)
        if (n < (o.min ?? -0.7) || p.slope(x, z) > (o.slope ?? 0.75) || !p.ctx.index.clear(x, z, 1, 1.6) || !p.free(x, z, 0, 2.2, 2.2) || !p.dry(x, z, 1.2)) return
        p.pool.put(p.pick(kinds), x, p.ground(x, z) - 0.1, z, { ry: p.rnd() * 6.3, s: p.range(...(o.s ?? [0.8, 1.25])), tint: o.tint ? p.pick(o.tint) : undefined }); p.reserve(x, z, 0, 1.6, 1.6)
    }, o.s0, o.s1)
}
/** Low stuff close to the road: shrubs, grass, stones. */
export async function ground(p: Placer, kinds: [string, number][], from: number, to: number, density: number, o: { slope?: number, s?: [number, number], sink?: number, s0?: number, s1?: number, tint?: string[] } = {}) {
    const sum = kinds.reduce((a, k) => a + k[1], 0)
    await p.scatter(from, to, density, (x, z) => {
        if (p.slope(x, z, 1) > (o.slope ?? 0.8) || !p.ctx.index.clear(x, z, 0.8, 0.5) || !p.free(x, z, 0, 1, 1) || !p.dry(x, z, 0.8)) return
        let r = p.rnd() * sum, name = kinds[0][0]; for (const [k, w] of kinds) { if ((r -= w) <= 0) { name = k; break } }
        // long things lie at any angle: keep all of them behind the barrier
        const R = p.pool.asset(name).radius * 1.15; if (R > 1.7 && !p.ctx.index.clear(x, z, R, 0.2)) return
        p.pool.put(name, x, p.ground(x, z) - (o.sink ?? 0.05), z, { ry: p.rnd() * 6.3, s: p.range(...(o.s ?? [0.75, 1.3])), tint: o.tint ? p.pick(o.tint) : undefined })
    }, o.s0, o.s1)
}
/** Big thing straight ahead when a corner comes up. */
export function ahead(p: Placer, i: number, name: string, off: number, o: Parameters<Placer['put']>[4] & { turn?: number } = {}): boolean {
    const c = p.corners[i]; if (!c) return false
    for (const k of [0, 10, 22, 36]) { const v = p.sightline(c, off + k); if (p.put(name, v.x, v.z, v.ry + (o.turn ?? 0), { streets: true, ...o })) return true }
    return false
}
export function billboards(p: Placer, list: number[], name = 'billboard_mono', off = 9) {
    for (const i of list) ahead(p, i, name, off, { foot: [12, 2] })
}
/** Overhead piece across the race road at distance s. */
export function over(p: Placer, name: string, s: number, o: { accent?: string, tint?: string, s?: [number, number, number], y?: number, flip?: boolean } = {}) {
    const f = p.t.frameAt(s), i = p.t.idxAt(s), mid = (p.t.wallR[i] - p.t.wallL[i]) / 2
    p.pool.put(name, f.pos.x + f.right.x * mid, f.pos.y + (o.y ?? 0), f.pos.z + f.right.z * mid, { ry: Math.atan2(-f.tan.x, -f.tan.z) + (o.flip ? Math.PI : 0), accent: o.accent, tint: o.tint, s: o.s })
}
/** Distance along the track of the point closest to (x, z). */
export const sOf = (p: Placer, x: number, z: number) => p.t.project(x, z, -1).s
const dtown = (x: number, z: number): [number, number] => { const c = Math.cos(-0.14), s = Math.sin(-0.14); return [x * c - z * s, x * s + z * c] }

// ---- 1. Harbor Loop ------------------------------------------------------------------------------------------------------
function stackYard(p: Placer, s: number, side: Side, off: number, cols: number, rows: number, max: number) {
    const L = 12.9, D = 2.7, q = p.spot(s, side, off + rows * D / 2), w = cols * L, d = rows * D
    if (!p.ok(q.x, q.z, q.ry, w, d, 1.6) || !p.dry(q.x, q.z, 0.2)) return false
    p.reserve(q.x, q.z, q.ry, w + 1, d + 1)
    const c = Math.cos(q.ry), sn = Math.sin(q.ry)
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
        const n = Math.max(1, Math.round(max * (0.45 + 0.6 * p.rnd()) - (j === rows - 1 ? 1 : 0)))
        for (let k = 0; k < n; k++) {
            const u = (i - (cols - 1) / 2) * L + p.range(-0.15, 0.15), v = (j - (rows - 1) / 2) * D
            p.pool.put('container_40', q.x + u * c + v * sn, q.y + k * 2.6, q.z - u * sn + v * c, { ry: q.ry + (p.chance(0.5) ? Math.PI : 0), tint: p.pick(BOX) })
        }
    }
    return true
}
const harbor: Dress = async p => {
    const t = p.t
    // the water front: ship and cranes on the nearest quays
    const coast: { x: number, z: number, d: number, tx: number, tz: number, s: number }[] = [], near = { t: null as never, idx: 0, dist: 0, lat: 0, wall: 0 }
    await breathe(); for (let i = 0; i + 1 < LAND.length; i++) {
        const [ax, az] = LAND[i], [bx, bz] = LAND[i + 1], L = Math.hypot(bx - ax, bz - az), x = (ax + bx) / 2, z = (az + bz) / 2
        p.ctx.index.nearest(x, z, 700, near)
        if (near.t && x < 2200 && z > 1000) coast.push({ x, z, d: near.dist, tx: (bx - ax) / L, tz: (bz - az) / L, s: near.idx * t.ds })
    }
    // land lies on the inside of LAND; find the seaward normal by looking at the ground
    const sea = (c: typeof coast[0]): [number, number] => { const n: [number, number] = [-c.tz, c.tx]; return p.ground(c.x + n[0] * 60, c.z + n[1] * 60) < p.ground(c.x - n[0] * 60, c.z - n[1] * 60) ? n : [-n[0], -n[1]] }
    coast.sort((a, b) => a.d - b.d)
    const berths: typeof coast = []
    await breathe(); for (const c of coast) if (berths.length < 3 && berths.every(b => Math.hypot(b.x - c.x, b.z - c.z) > 190)) berths.push(c)
    berths.forEach((c, k) => {
        const n = sea(c), ry = Math.atan2(n[0], n[1])
        if (k < 2) boat(p, 'ship_cargo', c.x + n[0] * 34, c.z + n[1] * 34, Math.atan2(-c.tz, c.tx), { accent: k ? '#27507d' : '#c8372b', y: 0.4, s: 1.15 })
        else { boat(p, 'yacht', c.x + n[0] * 26, c.z + n[1] * 26, Math.atan2(-c.tz, c.tx)); boat(p, 'tugboat', c.x + n[0] * 60, c.z + n[1] * 50, 1, { accent: '#d98e2b', speed: 2, range: 60 }) }
        for (const u of k < 2 ? [-34, 34] : [0]) { const x = c.x + c.tx * u - n[0] * 11, z = c.z + c.tz * u - n[1] * 11; p.pool.put('crane_sts', x, Math.max(0.6, p.ground(x, z)), z, { ry, accent: ['#d8562f', '#2f6fa0', '#e0a02c'][k] }); p.reserve(x, z, ry, 24, 30) }
        for (let u = -70; u <= 70; u += 20) { const x = c.x + c.tx * u - n[0] * 1.5, z = c.z + c.tz * u - n[1] * 1.5; p.pool.put('bollards', x, Math.max(0.5, p.ground(x, z)), z, { ry }) }
        gulls(p, c.x, 22, c.z, 6, 30)
    })
    // two big cranes work the yard right next to the track, where you drive towards them
    await breathe(); for (const [i, col] of [[1, '#d8562f'], [3, '#2f6fa0'], [5, '#e0a02c']] as const) ahead(p, i, 'crane_sts', 16, { accent: col, foot: [24, 24], turn: Math.PI / 2 * (i % 2 ? 1 : -1) })
    await breathe(); raceDay(p, { color: '#1f7fc4', corners: 3 })
    // container walls with gaps, so the sea and the cranes flash by
    await breathe(); p.along(43, (s, side, k) => {
        if (p.chance(0.16)) return
        const near2 = p.chance(0.65)
        if (!stackYard(p, s + 8, side, near2 ? 4.2 : 9, p.chance(0.5) ? 3 : 2, near2 ? 2 : 3, near2 ? 3 : 5)) stackYard(p, s + 8, side, 4.5, 1, 2, 3)
        else if (k % 3 === 0) { const q = p.spot(s + 8, side, 16); if (p.ctx.index.clear(q.x, q.z, 8, 2)) p.pool.put('crane_rtg', q.x, q.y, q.z, { ry: q.ry, accent: p.pick(['#e0a02c', '#d8562f']) }) }
    }, { stagger: true })
    await town(p, { range: 210 })
    await breathe(); p.along(27, (s, side) => { stackYard(p, s, side, p.range(5, 14), 2, 2, 3) || stackYard(p, s, side, p.range(4, 9), 1, 2, 3) }, { stagger: true })
    await breathe(); fillRow(p, ['warehouse_a', 'warehouse_b', 'crane_rtg', 'tank_a'], [8, 22], 30, { tints: ['#a9b7bd', '#c9b48e', '#b9674a', '#d5d0c2'], accents: ['#c8372b', '#27507d', '#2b6f5c', '#e0a02c'] })
    await breathe(); greens(p); billboards(p, [0, 2, 4])
    await breathe(); p.along(64, (s, side) => { const q = p.spot(s, side, 2.2); if (p.put('port_light', q.x, q.z, q.ry, { foot: [2, 2], margin: 0.7 })) p.glow(q.x + Math.sin(q.ry) * 7, q.y, q.z + Math.cos(q.ry) * 7, 21, '#ffd29a', 0.85) }, { stagger: true })
    await breathe(); p.along(31, (s, side) => { p.lamp('lamp_city', s, side, 1.4) }, { stagger: true })
    await breathe(); p.along(17, (s, side) => {
        const n = p.pick(['pallets', 'barrels', 'forklift', 'pallets', 'dumpster', 'people_a', 'barrels'])
        p.beside(n, s, side, p.range(1.4, 2.4), { turn: p.range(-1.2, 1.2), accent: '#3f7f8c', foot: [2, 2], margin: 0.8 })
    }, { stagger: true })
    await sideStreets(p, { cars: 0.3, lamp: 'lamp_city' })
    await breathe(); for (const j of junctions(p)) crowdStreet(p, j)
    await breathe(); for (let i = 0; i < 5; i++) { const c = coast[Math.min(coast.length - 1, 4 + i * 5)], n = sea(c); boat(p, 'sailboat', c.x + n[0] * p.range(160, 330), c.z + n[1] * p.range(160, 330), p.rnd() * 6, { accent: p.pick(['#e2452f', '#f3c548', '#3c8fb0']), speed: 3, range: 120 }) }
    if (p.night) helicopter(p, '#1d3f77'); else blimp(p, 1330, 95, 1290, 120, '#ff4b1f')
}
function crowdStreet(p: Placer, j: ReturnType<typeof junctions>[0]) {
    const ry = Math.atan2(-j.dx, -j.dz), n = Math.max(1, Math.floor(j.hw * 2 / 8.4)), k = n > 1 ? 1 : Math.min(1, j.hw * 2 / 9.6)
    for (let i = 0; i < n; i++) { const u = (i - (n - 1) / 2) * 9, x = j.x + j.dx + Math.cos(ry) * u, z = j.z + j.dz - Math.sin(ry) * u; if (p.ctx.index.onTrack(x, z, 3)) continue; p.pool.put('crowd_' + 'abc'[Math.floor(p.rnd() * 2.99)], x, j.y, z, { ry, s: [k, 1, 1] }) }
}

// ---- 2. Downtown Dash ------------------------------------------------------------------------------------------------------
/** The square the shortcut runs through. */
function park(p: Placer) {
    const l0 = lotsNear(-190, 306, 30).find(l => l.kind === 'park'); if (!l0) return
    const g = new Drape(p), { x, z, w, d, rot: ry } = l0, c = Math.cos(ry), s = Math.sin(ry), at = (u: number, v: number): [number, number] => [x + u * c + v * s, z - u * s + v * c]
    g.rect(x, z, ry, w, d, '#7fae52', 0.05, 2.5)
    const P: [number, number][][] = [[[-46, 30], [-20, 16], [0, 12], [22, 18], [46, 34]], [[0, 12], [6, 24], [4, 37]], [[-20, 16], [-28, 26], [-30, 37]], [[22, 18], [30, 4], [46, -2]]]
    for (const l of P) g.path(l.map(q => at(q[0], q[1])), 3.2, '#e0cba0', 0.1)
    const put = (n: string, u: number, v: number, t = 0, o = {}) => { const [px, pz] = at(u, v); return p.put(n, px, pz, ry + t, { margin: 1.2, ...o }) }
    put('fountain', 0, 13, 0, { foot: [9, 9] }); put('bandstand', 28, 26, Math.PI, { accent: '#b5522f' }); put('pond', -8, 28, 0.4, { s: 0.75 }); put('statue', -34, 14, Math.PI)
    put('newsstand', 14, 33, 0, { accent: '#c8372b' }); put('food_truck', -20, 34, 0, { tint: '#f3e6cf', accent: '#27507d' }); put('cafe', 36, 10, -Math.PI / 2, { tint: '#efe0c4', accent: '#2b6f5c', s: 0.9 })
    for (let i = 0; i < 9; i++) { const u = -40 + i * 10; put('bench', u, 9 + (i % 2) * 14, i % 2 ? 0 : Math.PI) }
    for (let i = 0; i < 46; i++) { const u = p.range(-45, 45), v = p.range(-36, 36); put(p.pick(['tree_plane_a', 'tree_plane_b', 'tree_oak', 'tree_jacaranda', 'tree_plane_a']), u, v, p.rnd() * 6, { foot: [3, 3], s: p.range(0.85, 1.2), margin: 1.6 }) }
    for (let i = 0; i < 40; i++) put(p.pick(['shrub_a', 'shrub_flower', 'shrub_b', 'people_a', 'people_b']), p.range(-44, 44), p.range(-35, 36), p.rnd() * 6, { foot: [1.6, 1.6] })
    for (let u = -44; u <= 44; u += 4.2) for (const v of [-36, 36]) put('hedge', u, v, 0, { foot: [3.9, 0.8], margin: 1.5 })
    for (let u = -36; u <= 36; u += 18) { const [px, pz] = at(u, 16); if (put('lamp_classic', u, 20, 0, { foot: [0.6, 0.6] })) p.glow(px, p.ground(px, pz), pz, 9) }
    const off = g.build(p.ctx.root)
    if (off) p.cleanup.push(off)
}
/** The other green blocks of the city: lawn, two paths, trees, a centrepiece. */
function greens(p: Placer, range = 230) {
    const g = new Drape(p)
    for (const l of lotsAlong(p, range)) {
        if (l.kind !== 'park' || Math.hypot(l.x + 190, l.z - 306) < 40) continue
        const c = Math.cos(l.rot), s = Math.sin(l.rot), at = (u: number, v: number): [number, number] => [l.x + u * c + v * s, l.z - u * s + v * c], W = l.w / 2, D = l.d / 2
        g.rect(l.x, l.z, l.rot, l.w, l.d, '#7fae52', 0.05, 4); g.path([at(-W, -D * 0.6), at(0, 0), at(W, D * 0.6)], 3, '#e0cba0', 0.1); g.path([at(-W * 0.6, D), at(0, 0), at(W * 0.5, -D)], 3, '#e0cba0', 0.1)
        const put = (n: string, u: number, v: number, t: number, o = {}) => { const [x, z] = at(u, v); return p.put(n, x, z, l.rot + t, { margin: 1.4, ...o }) }
        put(p.pick(['fountain', 'statue', 'bandstand', 'pond']), 0, 0, 0, { accent: '#b5522f' }); put(p.pick(['cafe', 'newsstand', 'food_truck']), W * 0.6, D * 0.3, 0, { tint: '#efe0c4', accent: '#2b6f5c' })
        const n = Math.round(l.w * l.d / 190)
        for (let i = 0; i < n; i++) put(p.pick(['tree_plane_a', 'tree_oak', 'tree_plane_b', 'tree_jacaranda']), p.range(-W + 3, W - 3), p.range(-D + 3, D - 3), p.rnd() * 6, { foot: [3.4, 3.4], s: p.range(0.85, 1.25) })
        for (let i = 0; i < n; i++) put(p.pick(['bench', 'shrub_flower', 'shrub_a', 'people_a', 'people_b', 'bench']), p.range(-W + 2, W - 2), p.range(-D + 2, D - 2), p.rnd() * 6, { foot: [1.8, 1.8] })
    }
    const off = g.build(p.ctx.root)
    if (off) p.cleanup.push(off)
}
/** Row of big things behind the barrier wherever there is room. */
function fillRow(p: Placer, kinds: string[], off: [number, number], step: number, o: { chance?: number, tints?: string[], accents?: string[], s?: [number, number], done?: (n: string, x: number, y: number, z: number) => void } = {}) {
    p.along(step, (s, side) => {
        if (!p.chance(o.chance ?? 0.85)) return
        const n = p.pick(kinds), k = p.range(...(o.s ?? [0.85, 1.1])), q = p.beside(n, s, side, p.range(...off), { tint: o.tints && p.pick(o.tints), accent: o.accents && p.pick(o.accents), s: k, streets: true, margin: 2.4 })
        if (q && o.done) o.done(n, q.x, q.y, q.z)
    }, { stagger: true })
}
/** Elevated railway above one of the cross streets of the grid. */
function metro(p: Placer, x0: number, x1: number, z: number) {
    const a = dtown(x0, z), b = dtown(x1, z), L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.floor(L / 24), tx = (b[0] - a[0]) / L, tz = (b[1] - a[1]) / L, ry = Math.atan2(-tz, tx), pts: THREE.Vector3[] = []
    const gy: number[] = []
    for (let i = 0; i <= n; i++) gy.push(p.ground(a[0] + tx * i * 24, a[1] + tz * i * 24))
    // even line high enough above every street it crosses
    for (let k = 0; k < 6; k++) for (let i = 1; i < n; i++) gy[i] = Math.max(gy[i], (gy[i - 1] + gy[i + 1]) / 2)
    for (let i = 0; i <= n; i++) {
        const x = a[0] + tx * i * 24, z2 = a[1] + tz * i * 24
        pts.push(new THREE.Vector3(x, gy[i] + 9.15, z2))
        if (!p.ctx.index.onTrack(x, z2, 1.2)) { const g = p.ground(x, z2); p.pool.put('viaduct_pier', x, g, z2, { ry, s: [1, (gy[i] - g + 7.6) / 7.6, 1] }) }
        if (i < n) {
            const y0 = gy[i], y1 = gy[i + 1], m = new THREE.Matrix4().compose(new THREE.Vector3(x + tx * 12, (y0 + y1) / 2, z2 + tz * 12), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, Math.atan2(y1 - y0, 24), 'YXZ')), new THREE.Vector3(1.002, 1, 1))
            p.pool.putMatrix('viaduct', m, { accent: '#4d6f63' })
        }
    }
    const car = (name: string) => ({ name, tint: '#eceff0', accent: '#d8402c' })
    train(p, new Rail(pts), [car('train_head'), car('train_coach'), car('train_coach'), car('train_head')], 17, { start: 60, pause: 90 })
}
const downtown: Dress = async p => {
    const t = p.t
    await breathe(); metro(p, -800, 760, -60)
    // landmarks first: they get the best plots
    ahead(p, 0, 'clock_tower', 7, { tint: '#b9553d', foot: [39, 19] }) || ahead(p, 1, 'clock_tower', 7, { tint: '#b9553d', foot: [39, 19] })
    ahead(p, 2, 'cinema', 6.2, { tint: '#d98f6a', accent: '#7d2d4c' }); ahead(p, 3, 'city_hall', 9, { tint: '#eadfc8', accent: '#c8372b' }) || ahead(p, 4, 'city_hall', 9, { tint: '#eadfc8', accent: '#c8372b' }) || ahead(p, 5, 'city_hall', 9, { tint: '#eadfc8', accent: '#c8372b' })
    await breathe(); park(p); await breathe(); greens(p)
    await breathe(); raceDay(p, { color: '#ff4b1f', corners: 4, tents: false })
    await breathe(); for (const j of junctions(p)) {
        crowdStreet(p, j)
        for (const [s, sd] of [[j.s0 - 2.2, 1], [j.s1 + 2.2, -1]] as const) { const q = p.spot(s, sd, 1.3); if (p.ctx.index.clear(q.x, q.z, 0.3, 0.3) && p.free(q.x, q.z, q.ry, 1, 1)) { p.pool.put('traffic_light', q.x, q.y, q.z, { ry: q.ry }); p.reserve(q.x, q.z, q.ry, 1, 1) } }
        const q = p.spot(j.s0 - 1.4, j.side, 2.4); if (p.ctx.index.clear(q.x, q.z, 0.3, 0.3)) p.pool.put('sign_street', q.x, q.y, q.z, { ry: q.ry + 0.4 })
    }
    await sidewalk(p, { trees: ['tree_street', 'tree_street', 'tree_plane_b', 'tree_jacaranda'], lamp: 'lamp_city', lampStep: 27, treeScale: 0.95, people: 0.8 })
    await town(p, { range: 250 })
    // side of the hill north of the grid is not built up on the map: trees and billboards keep it tight
    await breathe(); fillGaps(p, 5.4, WARM)
    await woods(p, ['tree_plane_a', 'tree_plane_b', 'tree_oak'], 6, 60, 3.2, { min: -2 })
    await ground(p, [['shrub_a', 2], ['shrub_b', 1], ['shrub_flower', 1]], 5, 30, 4)
    shortcutLamps(p, 'lamp_classic', 24, 12, '#ffbd78', 1.2)
    await breathe(); billboards(p, [1, 3, 5, 6], 'billboard_mono', 6)
    await sideStreets(p, { cars: 0.62, trees: ['tree_street', 'tree_plane_b'], lamp: 'lamp_city', range: 150 })
    gulls(p, -190, 34, 306, 8, 30)
    if (p.night) helicopter(p, '#1d3f77', 46); else blimp(p, 60, 175, -150, 260, '#ff4b1f')
    void t
}
/** Houses in a row where the plots leave the street open. */
function fillGaps(p: Placer, off: number, tints: string[], kinds = ['town_a', 'town_b', 'town_c', 'town_d'], o: { s0?: number, s1?: number, step?: number } = {}) {
    for (const side of SIDES) for (let s = o.s0 ?? 6; s < (o.s1 ?? p.t.length - 6); s += o.step ?? 7.1) {
        const n = p.pick(kinds), a = p.pool.asset(n), q = p.spot(s, side, off + a.meta.d / 2 + 1.7)
        if (p.slope(q.x, q.z, 6) > 0.2) continue
        if (p.ok(q.x, q.z, q.ry, a.meta.w, a.meta.d + 2, 3.6)) {
            p.reserve(q.x, q.z, q.ry, a.meta.w, a.meta.d + 2); const g = p.groundRect(q.x, q.z, q.ry, a.meta.w, a.meta.d), f = p.spot(s, side, off + 1).y
            if (g.lo < f - 0.1) p.pool.put('plinth', q.x, f, q.z, { ry: q.ry, s: [a.meta.w - 0.1, f - g.lo + 0.6, a.meta.d], tint: '#c9c2b4' })
            p.pool.put(n, q.x, f, q.z, { ry: q.ry, tint: p.pick(tints), accent: p.pick(['#c8372b', '#2b6f5c', '#27507d', '#d98e2b']) })
        }
    }
}

// ---- 3. Foundry Circuit --------------------------------------------------------------------------------------------------------
/** Freight line beside a straight run between two points. */
function freight(p: Placer, a: [number, number], b: [number, number], y: number, speed: number, cars: number, accent: string) {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.floor(L / 12), tx = (b[0] - a[0]) / L, tz = (b[1] - a[1]) / L, ry = Math.atan2(-tz, tx), pts: THREE.Vector3[] = [], hs: number[] = []
    for (let i = 0; i <= n; i++) hs.push(p.ground(a[0] + tx * i * 12, a[1] + tz * i * 12))
    for (let k = 0; k < 40; k++) for (let i = 1; i < n; i++) hs[i] += ((hs[i - 1] + hs[i + 1]) / 2 - hs[i]) * 0.5
    for (let i = 0; i < n; i++) {
        const x = a[0] + tx * (i * 12 + 6), z = a[1] + tz * (i * 12 + 6), h = (hs[i] + hs[i + 1]) / 2 + y
        pts.push(new THREE.Vector3(x, h + 0.42, z))
        p.pool.putMatrix('rails', new THREE.Matrix4().compose(new THREE.Vector3(x, h, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, Math.atan2(hs[i + 1] - hs[i], 12), 'YXZ')), new THREE.Vector3(1.002, 1, 1)))
        p.reserve(x, z, ry, 12.5, 6)
    }
    train(p, new Rail(pts), [{ name: 'freight_loco', accent }, ...Array.from({ length: cars }, (_, i) => ({ name: 'freight_car', tint: ['#8a5a48', '#6f7f8a', '#9a7a4a', '#5f7f6f'][i % 4] }))], speed, { start: L * 0.4, pause: 60 })
}
/** Straight strip beside the track that stays clear of it: tries offsets along the bounding side. */
function clearStrip(p: Placer, a: [number, number], b: [number, number], w: number): boolean {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), ry = Math.atan2(-(b[1] - a[1]), b[0] - a[0]); let bad = 0
    for (let d = 0; d <= L; d += 8) { const x = a[0] + (b[0] - a[0]) * d / L, z = a[1] + (b[1] - a[1]) * d / L; if (p.ctx.index.onTrack(x, z, w / 2 + 1)) bad++ }
    void ry
    return bad === 0
}
const foundry: Dress = async p => {
    // cooling towers and the blast furnace group in the infield: seen from almost everywhere
    const wind: [number, number] = [4.6, 1.6], spot = (name: string, x: number, z: number, ry: number, o: Parameters<Placer['put']>[4] = {}) => { for (let k = 0; k < 14; k++) { const a = k * 2.4, r = k * 7; if (p.put(name, x + Math.cos(a) * r, z + Math.sin(a) * r, ry, { margin: 4, streets: true, ...o })) return [x + Math.cos(a) * r, z + Math.sin(a) * r] as [number, number] } return null }
    await breathe(); for (const [x, z] of [[-1660, 120], [-1620, 165], [-1705, 160]]) { const q = spot('cooling_tower', x, z, 0, { tint: '#d8d2c6', accent: '#c8553a' }); if (q) smoke(p, q[0], p.ground(...q) + 37, q[1], { r: 5.5, wind, color: '#f1efeb', n: 8, rise: 4.4 }) }
    await breathe(); for (const [x, z] of [[-1310, 170], [-1290, 200], [-1330, 205], [-1520, 640], [-1890, 620], [-1240, 480], [-1420, 130]]) { const q = spot('chimney_brick', x, z, 0.3, { tint: '#b9674a' }); if (q) smoke(p, q[0], p.ground(...q) + 41.5, q[1], { r: 1.9, wind, color: '#cfc9c6' }) }
    await breathe(); for (const [x, z] of [[-1220, 120], [-1700, 640], [-1560, 180], [-1930, 330]]) { const q = spot('chimney_steel', x, z, 0, { accent: '#d8402c' }); if (q && p.chance(0.7)) smoke(p, q[0], p.ground(...q) + 31, q[1], { r: 1.2, wind, color: '#e6e2de', n: 7 }) }
    await breathe(); for (const [x, z, n] of [[-1260, 230, 'tank_a'], [-1240, 150, 'tank_sphere'], [-1275, 255, 'tank_a'], [-1210, 180, 'tank_sphere'], [-1540, 480, 'silos'], [-1760, 420, 'silos'], [-1860, 480, 'tank_a'], [-1845, 460, 'tank_a'], [-1700, 100, 'tank_sphere'], [-1340, 330, 'tank_a']] as const) spot(n, x, z, p.rnd() * 6, { tint: p.pick(['#e3ddd0', '#c9d3d6', '#d9b98c']), accent: p.pick(['#c8553a', '#e0a02c', '#3f7f8c']) })
    // freight line along the north side
    const N: [number, number][] = [[-2080, -52], [-980, -20]]
    if (clearStrip(p, N[0], N[1], 6)) freight(p, N[0], N[1], 0.2, 11, 9, '#e0a02c')
    // pipes and gantries over the road
    await breathe(); for (const [i, u] of [[0, 0.5], [3, 0.5], [6, 0.5], [8, 0.5]] as const) {
        const a = p.corners[i], b = p.corners[i + 1]; if (!a || !b) continue
        const s = a.s1 + (b.s0 - a.s1) * u; if (b.s0 - a.s1 > 50) over(p, 'pipe_bridge', s, { accent: i % 2 ? '#c8553a' : '#3f6f7a' })
    }
    await breathe(); raceDay(p, { color: '#e39a1c', corners: 3, off: 1.2 })
    await breathe(); p.along(46, (s, side) => { if (p.chance(0.6)) for (const d of [0, 12]) { const q = p.spot(s + d, side, 5.5); if (p.ok(q.x, q.z, q.ry, 12, 4.4, 2)) { p.reserve(q.x, q.z, q.ry, 12, 4.4); p.pool.put('pipe_rack', q.x, q.y, q.z, { ry: q.ry, accent: '#a4553a' }) } } }, { stagger: true })
    await town(p, { range: 220 })
    // scrapyard inside the shortcut
    await breathe(); for (let i = 0; i < 70; i++) { const x = -1290 + p.range(-110, 110), z = 650 + p.range(-90, 100); if (p.ctx.index.clear(x, z, 2.5, 1.4)) { if (p.chance(0.45)) { if (p.free(x, z, 0, 4, 4)) { const y = p.ground(x, z), a = p.rnd() * 6; p.reserve(x, z, 0, 4, 4); for (let k = 0; k < p.range(1, 3.6); k++) parkCar(p, x + p.range(-0.3, 0.3), y + k * 1.05, z + p.range(-0.3, 0.3), a + p.range(-0.3, 0.3), ['hatch', 'saloon', 'estate']) } } else p.put(p.pick(['pallets', 'barrels', 'dumpster', 'container_20', 'rock_c']), x, z, p.rnd() * 6, { tint: p.pick(BOX), accent: '#4c5f3a', margin: 1.4 }) } }
    // rows of wrecks, crushed boxes and a crane right along the shortcut
    { const b = p.t.branches[0], u = b.track; for (let k = 0, d = b.bFrom + 16; d < b.bTo - 16; d += 9.5, k++) for (const side of SIDES) {
        await (k % 6 ? null : breathe()); const f = u.frameAt(d), i = u.idxAt(d), at = (off: number): [number, number] => { const l = side * ((side < 0 ? u.wallL[i] : u.wallR[i]) + off); return [f.pos.x + f.right.x * l, f.pos.z + f.right.z * l] }, ry = Math.atan2(-side * f.right.x, -side * f.right.z)
        const q = (k * 3 + (side > 0 ? 2 : 0)) % 7, [x, z] = at(q === 5 ? 9 : 5.2)
        if (q === 5) { p.put('crane_rtg', x, z, ry + Math.PI / 2, { accent: '#e0a02c', s: 0.62, margin: 1.4 }); continue }
        if (q === 3) { p.put('container_20', x, z, ry + p.range(-0.3, 0.3), { tint: p.pick(BOX), margin: 1.4 }); continue }
        for (const [o, n] of [[3.9, 3.4], [9.4, 4.6]] as const) { const [a, c] = at(o); if (!p.ok(a, c, ry, 5, 5, 1.4)) continue; const y = p.ground(a, c), t = ry + Math.PI / 2 + p.range(-0.12, 0.12); p.reserve(a, c, ry, 5, 5); for (let j = 0; j < p.range(1.6, n); j++) parkCar(p, a + p.range(-0.25, 0.25), y + j * 1.05, c + p.range(-0.25, 0.25), t + p.range(-0.15, 0.15), ['hatch', 'saloon', 'estate']) }
    } }
    const puffs = (n: string, x: number, y: number, z: number) => { if (n === 'chimney_brick') smoke(p, x, y + 41.5, z, { r: 1.9, wind, color: '#cfc9c6' }); if (n === 'chimney_steel' && p.chance(0.5)) smoke(p, x, y + 31, z, { r: 1.2, wind, n: 6 }) }
    await breathe(); fillRow(p, ['chimney_brick', 'chimney_steel', 'silos', 'tank_sphere', 'chimney_brick'], [9, 16], 118, { tints: ['#b9674a', '#c98a62', '#d9b98c'], accents: ['#d8402c', '#e0a02c'], s: [0.95, 1.05], done: puffs })
    await breathe(); fillRow(p, ['factory_hall', 'warehouse_b', 'warehouse_a', 'factory_hall', 'silos', 'tank_a', 'tank_a', 'tank_sphere'], [6, 13], 21, { tints: ['#a9b7bd', '#c9b48e', '#b9674a', '#d5d0c2', '#a9553f', '#7f95a8'], accents: ['#c8553a', '#e0a02c', '#3f7f8c', '#d8402c'], s: [0.8, 1.05] })
    await breathe(); await breathe(); greens(p)
    await breathe(); billboards(p, [1, 4, 7, 9])
    await breathe(); p.along(36, (s, side) => { p.lamp('lamp_highway', s, side, 1.5) }, { stagger: true })
    shortcutLamps(p, 'lamp_highway', 38, 15, '#ffc98a')
    await breathe(); poles(p, 1, 4.4, { step: 40 })
    await breathe(); p.along(15, (s, side) => { p.beside(p.pick(['pallets', 'barrels', 'container_20', 'dumpster', 'barrels', 'forklift', 'shrub_dry', 'grass_dry']), s, side, p.range(1.8, 4), { turn: p.range(-0.5, 0.5), tint: p.pick(BOX), accent: p.pick(['#c8553a', '#3f7f8c']), margin: 0.9 }) }, { stagger: true })
    await ground(p, [['shrub_dry', 3], ['grass_dry', 5], ['rock_c', 1]], 1.5, 30, 14)
    await woods(p, ['tree_plane_b', 'tree_oak', 'tree_dead'], 14, 130, 1.1, { tint: ['#ffffff', '#e8dcae', '#d9c48f'] })
    await breathe(); for (let i = 0, x = -2250; i < 9; i++, x += 170) { const z = 930 + 30 * Math.sin(i); if (p.ctx.index.clear(x, z, 4, 4)) p.pool.put('pylon', x, p.ground(x, z), z, { ry: 1.57 }) }
    await breathe(); for (const j of junctions(p)) crowdStreet(p, j)
    await sideStreets(p, { cars: 0.35, lamp: 'lamp_city' })
    if (p.night) helicopter(p, '#1d3f77')
}

// ---- 4. Canyon Run ----------------------------------------------------------------------------------------------------------------
const canyon: Dress = async p => {
    const t = p.t
    // roadhouse at the start
    p.beside('gas_station', t.startS + 62, 1, 3, { accent: '#c8372b', tint: '#efe0c4', foot: [20, 18] }); p.beside('diner', t.startS + 96, 1, 5, { accent: '#27507d', foot: [18, 11] }); p.beside('motel', t.startS + 72, -1, 6, { accent: '#1c8a7c', tint: '#e9c7a0', foot: [32, 10] })
    await breathe(); { const q = p.spot(t.startS + 40, -1, 34); p.put('water_tower', q.x, q.z, 0.4, { tint: '#efe6d2', accent: '#c8553a' }) }
    await breathe(); raceDay(p, { color: '#c9402a', corners: 4 })
    // natural arch over the road, on the straightest piece after a corner
    const flat = (lo: number, hi: number, len: number) => { let best = -1, bc = 9; for (let s = lo; s < hi; s += 6) { let m = 0; for (let d = -len / 2; d <= len / 2; d += 6) { m = Math.max(m, Math.abs(t.curvatureAt(s + d))); if (t.gap[t.idxAt(s + d)] || t.rampSlope[t.idxAt(s + d)] > 0) m = 9 } if (m < bc) { bc = m; best = s } } return best }
    const arch = flat(t.length * 0.30, t.length * 0.42, 40); over(p, 'rock_arch', arch, { tint: '#ffffff', y: -0.5 })
    const arch2 = flat(t.length * 0.84, t.length * 0.92, 40); over(p, 'rock_arch', arch2, { tint: '#f6dcc4', y: -0.5, flip: true })
    await breathe(); { const f = t.frameAt(arch); p.reserve(f.pos.x, f.pos.z, Math.atan2(-f.tan.x, -f.tan.z), 66, 14) }
    // timber trestle with a mine train crossing high above
    const ts = flat(t.length * 0.52, t.length * 0.62, 60), f = t.frameAt(ts), rx = f.right.x, rz = f.right.z, y = f.pos.y, pts: THREE.Vector3[] = [], ry = Math.atan2(-rz, rx)
    await breathe(); for (let i = -14; i <= 14; i++) {
        const x = f.pos.x + rx * i * 12, z = f.pos.z + rz * i * 12, g = p.ground(x, z); pts.push(new THREE.Vector3(x, y + 16.4, z))
        const over_ = p.ctx.index.onTrack(x, z, 1) || p.ctx.index.onTrack(x - rx * 6, z - rz * 6, 1)
        if (g > y + 15.2) { p.pool.put('rails', x, y + 16.05, z, { ry }); continue }
        if (over_) { p.pool.put('viaduct', x, y + 7.2, z, { ry, s: [0.505, 1, 0.72], accent: '#7a4a35' }) }
        else p.pool.put('trestle', x, y, z, { ry })
    }
    train(p, new Rail(pts), [{ name: 'freight_loco', accent: '#b5522f' }, ...[0, 1, 2, 3].map(i => ({ name: 'freight_car', tint: ['#8a5a48', '#9a7a4a'][i % 2] }))], 9, { start: 100, pause: 20 })
    // mine
    await breathe(); for (const [s, side] of [[ts - 130, 1], [ts - 90, -1], [ts + 120, 1], [ts + 80, -1]] as [number, Side][]) if (p.beside('mine_tower', s, side, 8, { foot: [9, 24], turn: 0.3 })) break
    // rock giants: near ones frame the corners, far ones make the horizon
    await breathe(); for (let i = 0; i < p.corners.length; i++) ahead(p, i, ['butte', 'mesa_a', 'spire', 'butte'][i % 4], [16, 26, 9, 18][i % 4], { foot: [[34, 34], [66, 50], [16, 16], [34, 34]][i % 4] as [number, number], streets: false, s: p.range(0.7, 0.95), tint: p.pick(['#ffffff', '#ffe9d6']) })
    await breathe(); for (let i = 0; i < 26; i++) { const s = p.rnd() * t.length, side = p.pick(SIDES), q = p.spot(s, side, p.range(110, 330)), n = p.pick(['mesa_a', 'mesa_b', 'butte', 'butte', 'spire']); if (p.ctx.index.clear(q.x, q.z, n === 'mesa_b' ? 74 : 48, 6) && p.free(q.x, q.z, 0, 60, 60)) { p.reserve(q.x, q.z, 0, 60, 60); const a = p.rnd() * 6, k = p.range(0.8, 1.5); p.pool.put(n, q.x, p.groundRect(q.x, q.z, a, 40, 40).lo - 1, q.z, { ry: a, s: k, tint: p.pick(['#ffffff', '#ffe9d6', '#f2d4c0']) }) } }
    // walls of layered rock right behind the guard rail
    await breathe(); p.along(34, (s, side) => { if (p.chance(0.55)) { const n = p.pick(['cliff_block', 'rock_red_b', 'cliff_block', 'hoodoo']); const w = n === 'cliff_block' ? [18, 6] : n === 'hoodoo' ? [11, 5] : [6, 5]; p.beside(n, s, side, p.range(2.2, 9), { foot: w as [number, number], s: p.range(0.8, 1.35), tint: p.pick(['#ffffff', '#ffe9d6', '#f6d8c2']), turn: p.range(-0.25, 0.25), margin: 1.6 }) } }, { stagger: true })
    await breathe(); p.along(11, (s, side) => { if (p.chance(0.5)) p.beside(p.pick(['rock_red_a', 'shrub_dry', 'shrub_sage', 'rock_red_a', 'agave', 'cactus_pear', 'grass_dry']), s, side, p.range(1.0, 3.5), { foot: [1.6, 1.6], turn: p.rnd() * 6, s: p.range(0.7, 1.2), margin: 0.8 }) }, { stagger: true })
    await ground(p, [['shrub_sage', 5], ['shrub_dry', 4], ['grass_dry', 7], ['cactus_pear', 1], ['agave', 2], ['rock_red_a', 2], ['cactus_saguaro', 1.4], ['tree_dead', 0.4]], 2, 90, 9, { slope: 0.7 })
    await breathe(); billboards(p, [0, 3, 6], 'billboard_wood', 7)
    await breathe(); poles(p, -1, 3.4, { step: 42 })
    await breathe(); p.along(120, (s, side) => { p.lamp('lamp_wood', s, side, 1.3) }, { stagger: true }); for (const c of p.corners) for (const d of [0, 0.5, 1]) p.lamp('lamp_wood', c.s0 + (c.s1 - c.s0) * d, c.out, 1.3)
    await breathe(); p.along(420, (s, side) => { p.beside(p.pick(['sign_dir_c', 'sign_dir_a']), s, 1, 1.5, { turn: 0, margin: 0.8 }); void side }, { sides: [1] })
    const hot = [[-1500, -1080], [-1620, -1330], [-1330, -1700], [-1760, -1950], [-1900, -1300], [-1560, -1660]]
    hot.forEach(([x, z], i) => balloon(p, x, p.ground(x, z) + 85 + (i % 3) * 32, z, ['#e2452f', '#2f6fa0', '#3f8a6a', '#7d2d4c', '#e0a02c', '#1c8a7c'][i], 1.2, ['#f3c548', '#f3eee3'][i % 2]))
    gulls(p, -1650, 130, -1300, 4, 70)
    if (p.night) helicopter(p, '#1d3f77', 40)
}

// ---- 5. Coastal Highway --------------------------------------------------------------------------------------------------------------
const seaSide = (p: Placer, s: number): Side => { const a = p.spot(s, 1, 70), b = p.spot(s, -1, 70); return a.x > b.x ? 1 : -1 }
/** Points on the beach: x where the land meets the sea east of z. */
function shoreX(z: number): number { let best = -1e9; for (let i = 0; i + 1 < LAND.length; i++) { const [ax, az] = LAND[i], [bx, bz] = LAND[i + 1]; if ((az > z) !== (bz > z)) best = Math.max(best, ax + (bx - ax) * (z - az) / (bz - az)) } return best }
const coast: Dress = async p => {
    const t = p.t, sea = seaSide(p, t.length / 2), land = -sea as Side
    // the pier with the wheel, visible from the first long curve
    const pz = 330, px = shoreX(pz) - 26, py = 0.3
    p.pool.put('pier', px, py, pz, { ry: 0, accent: '#e2574c', s: 1.25 }); ferrisWheel(p, px + 140 * 1.02, py + 4.6 * 1.25, pz - 4, 0.0, '#1c8ca6')
    await breathe(); for (const z of [180, 500]) for (let k = 0; k < 3; k++) boat(p, 'motorboat', shoreX(z) + p.range(60, 160), z + p.range(-40, 40), p.rnd() * 6, { accent: p.pick(['#e2452f', '#27507d']), speed: 6, range: 90 })
    // lighthouse on the headland, straight ahead on the way north
    const lz = -470, lx = shoreX(lz) - 34, ly = Math.max(2, p.ground(lx, lz)); p.pool.put('lighthouse', lx, ly, lz, { ry: -1.9, s: 1.5 }); p.reserve(lx, lz, 0, 34, 24)
    await breathe(); { const z2 = -1330, x2 = shoreX(z2) - 30; p.pool.put('lighthouse', x2, Math.max(1, p.ground(x2, z2)), z2, { ry: -1.2, s: 1.2 }); p.reserve(x2, z2, 0, 26, 18) }
    // the big lighthouse and the funfair stand on the sea side, close enough to fill the view
    const near = (name: string, from: number, off: number, o: Parameters<Placer['beside']>[4]) => { for (let k = 0; k < 14; k++) { const q = p.beside(name, from + k * 14, sea, off, o); if (q) return q } return null }
    for (const u of [0.43, 0.83]) near('lighthouse', t.length * u, 14, { s: 1.35, foot: [17, 11], turn: 0.5 })
    { const q = near('ferris_legs', t.length * 0.2, 26, { accent: '#1c8ca6', foot: [40, 14], turn: 0.5 }); if (q) { ferrisWheel(p, q.x, q.y, q.z, q.ry, '#1c8ca6'); p.glow(q.x, q.y, q.z, 26, '#ffd9a0', 0.8); for (let k = -3; k <= 3; k++) if (k) near(p.pick(['food_truck', 'tent', 'cafe', 'newsstand']), q.s + k * 15, 10, { tint: '#f3e6cf', accent: p.pick(['#e2574c', '#f3c548', '#1c8ca6']) }) } }
    // rock gallery on the narrow part
    const n0 = sOf(p, 2510, -650) + 30, n1 = sOf(p, 2290, -1050)
    await breathe(); gallery(p, n0 + 20, n0 + 20 + 9 * 8, sea); gallery(p, n1 - 80, n1 - 80 + 8 * 8, sea)
    await breathe(); raceDay(p, { color: '#12938f', corners: 4 })
    await town(p, { range: 260, skip: l => { const q = p.t.project(l.x, l.z, -1); return Math.sign(q.lat) === sea && (Math.round(l.x + l.z) % 3) !== 0 } })
    // hotels and villas on the land side
    await breathe(); for (const [z, sd] of [[760, -1], [640, -1], [-1700, -1], [-1800, -1]] as const) { const s = sOf(p, 2300, z); void sd; for (let k = 0; k < 3; k++) { const q = p.spot(s + k * 34, land, 26); if (p.ok(q.x, q.z, q.ry, 24, 16, 6)) { const g = p.groundRect(q.x, q.z, q.ry, 24, 16); p.building({ style: k % 2 ? 'balc_b' : 'balc_a', x: q.x, y: g.lo + (g.hi - g.lo) * 0.5, z: q.z, ry: q.ry, w: 24, d: 16, h: 20 + k * 6, seed: p.rnd() }, p.pick(['#f6efe0', '#f3e0c0', '#efd2b8'])); p.pool.put('plinth', q.x, g.lo + (g.hi - g.lo) * 0.5, q.z, { ry: q.ry, s: [23.8, g.hi - g.lo + 1, 15.8], tint: '#c9c2b4' }) } } }
    // palms in pairs all the way
    await breathe(); p.along(19, (s, side, k) => { const i = t.idxAt(s); if (t.hw[i] < 7.4) return; const q = p.spot(s, side, 2.2); if (p.ctx.index.clear(q.x, q.z, 0.5, 1) && p.free(q.x, q.z, 0, 1.4, 1.4)) { p.pool.put(['tree_palm_a', 'tree_palm_c', 'tree_palm_a', 'tree_palm_b'][k % 4], q.x, q.y - 0.05, q.z, { ry: p.rnd() * 6.3, s: p.range(0.85, 1.1) }); p.reserve(q.x, q.z, 0, 1.4, 1.4) } })
    await breathe(); p.along(38, (s, side) => { p.lamp('lamp_highway', s + 9.5, side, 1.5) }, { stagger: true })
    // beach life down at the water
    await breathe(); for (let z = -1850; z < 850; z += 13) { const x = shoreX(z); for (let k = 0; k < 2; k++) { const bx = x - p.range(10, 46), bz = z + p.range(-6, 6); if (p.ground(bx, bz) > 0.9 && p.ground(bx, bz) < 5) p.put(p.pick(['sunshade', 'sunshade', 'people_a', 'sail_shade', 'tree_palm_b', 'tree_palm_small']), bx, bz, p.rnd() * 6, { accent: p.pick(['#e2574c', '#f3c548', '#3c8fb0', '#1c8ca6']), foot: [3, 3], margin: 3 }) } }
    await breathe(); for (const z of [620, 120, -160, -900, -1180, -1600]) { const x = shoreX(z) - 30; p.put(z % 200 ? 'beach_huts' : 'lifeguard', x, z, Math.PI / 2, { accent: '#e2574c', margin: 3 }) }
    // green hills: umbrella pines and cypresses, thick on the land side
    await woods(p, ['tree_pine_umbrella_a', 'tree_pine_umbrella_b', 'tree_cypress_a', 'tree_cypress_b', 'tree_oak'], 7, 150, 4.4, { slope: 0.8, side: land })
    await woods(p, ['tree_cypress_b', 'tree_pine_umbrella_b', 'tree_palm_small', 'tree_palm_b'], 9, 60, 0.8, { slope: 0.8, side: sea, min: 0.2 })
    await ground(p, [['shrub_a', 3], ['shrub_flower', 3], ['agave', 3], ['grass_green', 6], ['rock_b', 0.8], ['rock_a', 1.2], ['tree_palm_small', 0.6], ['shrub_b', 2]], 1.4, 50, 13)
    await breathe(); billboards(p, [0, 2, 5, 7]); p.along(700, s => { p.beside('sign_dir_b', s, 1, 1.4, { margin: 0.8, foot: [3.4, 0.4] }) }, { sides: [1] })
    const wx = [[2230, -330], [2190, -200], [2210, -60], [2180, -470], [2260, 40]]; for (const [x, z] of wx) windTurbine(p, x, z, 0.9 + p.range(-0.1, 0.1), 0.95)
    await breathe(); for (let i = 0; i < 11; i++) { const z = 780 - i * 250; boat(p, 'sailboat', shoreX(z) + p.range(110, 420), z, p.rnd() * 6, { accent: p.pick(['#e2452f', '#f3c548', '#3c8fb0', '#f28a2e']), speed: p.range(2, 4), range: 140, s: p.range(1, 1.5) }) }
    boat(p, 'yacht', shoreX(-100) + 170, -100, 1.4, { s: 1.5, speed: 4, range: 200 }); boat(p, 'yacht', shoreX(-1450) + 150, -1450, 1.2, { s: 1.3 }); boat(p, 'ship_cargo', 3250, -300, 1.5, { s: 1.4, accent: '#27507d', y: 0.4 })
    await breathe(); for (const s of [0.12, 0.35, 0.6, 0.85]) { const q = p.spot(t.length * s, sea, 26); gulls(p, q.x, q.y + 15, q.z, 6, 24) }
    await sideStreets(p, { cars: 0.3 })
    if (p.night) helicopter(p, '#1d3f77', 44)
}
/** Open rock gallery over the road from s0 to s1; `open` is the side with the view. */
export function gallery(p: Placer, s0: number, s1: number, open: Side) {
    const t = p.t, X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), m = new THREE.Matrix4(), hw0 = p.pool.asset('gallery').meta.hw as number, n = Math.round((s1 - s0) / 8)
    for (let k = 0; k <= n; k++) {
        const s = s0 + k * 8, f = t.frameAt(s), i = t.idxAt(s), need = Math.max(t.wallL[i], t.wallR[i]) + 0.9, w = need / hw0
        X.copy(f.right).multiplyScalar(open); Z.copy(f.tan).multiplyScalar(-open); Y.crossVectors(Z, X)
        // a little longer on the outside of bends so no gap opens
        const z = 1.02 + Math.abs(t.curvatureAt(s)) * need
        m.makeBasis(X.clone().multiplyScalar(w), Y.clone(), Z.clone().multiplyScalar(z)).setPosition(f.pos.x, f.pos.y - 0.1, f.pos.z)
        if (k < n) p.pool.putMatrix('gallery', m, {})
        if (k === 0 || k === n) { m.makeBasis(X.clone().multiplyScalar(w), Y.clone(), Z.clone()).setPosition(f.pos.x - f.tan.x * (k ? 4 : 4.2), f.pos.y - 0.1 - f.tan.y * 4, f.pos.z - f.tan.z * 4); p.pool.putMatrix('gallery_end', m, {}) }
        if (k % 1 === 0) p.glow(f.pos.x, f.pos.y, f.pos.z, 9, '#ffcf96', 0.75)
        p.reserve(f.pos.x, f.pos.z, Math.atan2(X.x, X.z) + Math.PI / 2, need * 2 + 6, 9)
    }
}

// ---- 6. Midnight Ring: the stadium circuit ----------------------------------------------------------------------------------------------
const ring: Dress = async p => {
    const t = p.t, col = '#7a3fb0', S = t.startS
    // the stadium in the infield
    const st: [number, number][] = [[1060, -1560], [1010, -1580], [1100, -1540], [1000, -1540]]
    await breathe(); for (const [x, z] of st) if (p.put('stadium', x, z, 0.06, { tint: '#efe6d6', accent: '#d8262c', margin: 5, streets: false })) { for (const [u, v] of [[-90, 0], [90, 0], [0, 75], [0, -75]]) p.glow(x + u, p.ground(x + u, z + v), z + v, 40, '#ffe2b0', 0.6); break }
    // pit lane side and grandstands along start and finish
    const inner: Side = p.t.project(1000, -1500, -1).lat > 0 ? 1 : -1
    p.beside('pit_building', S + 30, inner, 6, { accent: '#d8262c', margin: 2 })
    p.beside('scoreboard', S + 92, inner, 5, { foot: [12, 2], turn: 0 })
    await breathe(); for (let i = 0; i < 5; i++) p.beside('grandstand', S - 44 + i * 27, -inner as Side, 3, { accent: i % 2 ? '#d8262c' : col, margin: 1.5 })
    await breathe(); for (let i = 0; i < 4; i++) p.beside('race_truck', S - 30 - i * 17, inner, 8, { tint: p.pick(['#f3eee3', '#e0a02c', '#2f6fa0']), accent: p.pick(['#d8262c', '#1d2025', '#2b6f5c']) })
    over(p, 'footbridge', S + 150, { accent: '#d8262c' })
    const long = [...p.corners].sort((a, b) => a.s0 - b.s0)
    await breathe(); { let bs = -1, bl = 0; for (let i = 0; i + 1 < long.length; i++) { const L = long[i + 1].s0 - long[i].s1; if (L > bl && long[i].s1 > S + 500) { bl = L; bs = (long[i].s1 + long[i + 1].s0) / 2 } } if (bs > 0) over(p, 'footbridge', bs, { accent: col }) }
    // every corner: stand or crowd bank, marshals, camera tower, floodlights
    await breathe(); for (const [i, c] of p.corners.entries()) {
        const n = c.angle > 1 ? 3 : 2
        for (let k = 0; k < n; k++) p.beside('grandstand', c.apex + (k - (n - 1) / 2) * 27, c.out, 4, { accent: [col, '#d8262c', '#27507d', '#e0a02c'][(i + k) % 4], margin: 1.6 })
        p.beside('camera_tower', c.s0 - 12, c.out, 3, { accent: col, foot: [3, 3] })
        p.beside('marshal_post', c.s1 + 14, c.out, 1.4, {}); p.beside('marshal_post', c.apex, -c.out as Side, 1.4, {})
        for (const d of [c.s0 - 4, c.s1 + 6]) { const q = p.spot(d, c.out, 3.4); if (p.put('floodlight', q.x, q.z, q.ry, { foot: [2, 2], margin: 1 })) p.glow(q.x + Math.sin(q.ry) * 12, t.heightAtS(d), q.z + Math.cos(q.ry) * 12, 27, '#fff0d0', 0.95) }
    }
    await breathe(); fillRow(p, ['grandstand'], [3, 4.5], 58, { chance: 0.6, accents: [col, '#d8262c', '#27507d', '#e0a02c'], s: [1, 1] })
    await breathe(); raceDay(p, { color: col, corners: 6 })
    await breathe(); p.along(68, (s, side) => { const q = p.spot(s, side, 3); if (p.put('floodlight', q.x, q.z, q.ry, { foot: [2, 2], margin: 1 })) p.glow(q.x + Math.sin(q.ry) * 12, t.heightAtS(s), q.z + Math.cos(q.ry) * 12, 25, '#fff0d0', 0.9) }, { stagger: true })
    await breathe(); p.along(9.7, (s, side) => { if (p.chance(0.34)) p.beside('crowd_' + 'abc'[Math.floor(p.rnd() * 2.99)], s, side, 1.6, { foot: [9.2, 2.6], margin: 1 }) }, { stagger: true })
    await breathe(); p.along(24, (s, side, k) => { flag(p, s, side, 0.9, ['#d8262c', '#f6f3ec', col, '#e0a02c'][k % 4]) }, { stagger: true })
    await breathe(); p.along(33, (s, side) => { if (p.chance(0.5)) p.beside(p.pick(['tent', 'tent', 'food_truck', 'hay', 'tent', 'race_truck']), s, side, p.range(6, 10), { accent: p.pick(['#d8262c', col, '#27507d', '#d98e2b']), tint: '#f3e6cf' }) }, { stagger: true })
    await breathe(); p.along(9, (s, side) => { if (p.chance(0.25)) p.beside('hay', s, side, 1.0, { margin: 0.7, foot: [4, 0.8] }) })
    // the infield cut: its own masts, fans on the banks, trees behind them
    shortcutLamps(p, 'floodlight', 62, 25, '#fff0d0', 3)
    { const b = t.branches[0], u = b.track; for (let k = 0, d = b.bFrom + 18; d < b.bTo - 18; d += 11.5, k++) for (const side of SIDES) {
        const f = u.frameAt(d), i = u.idxAt(d), ry = Math.atan2(-side * f.right.x, -side * f.right.z), at = (off: number): [number, number] => { const l = side * ((side < 0 ? u.wallL[i] : u.wallR[i]) + off); return [f.pos.x + f.right.x * l, f.pos.z + f.right.z * l] }
        const v = (k + (side > 0 ? 3 : 0)) % 6, [x, z] = at(v === 4 ? 5.6 : 2.4)
        if (v < 2) p.put('crowd_' + 'abc'[k % 3], x, z, ry, { foot: [9.2, 2.6], margin: 0.8 })
        else if (v === 2) p.put('flag_feather', x, z, ry, { accent: [col, '#d8262c', '#e0a02c'][k % 3], tint: '#f8f5ee', foot: [0.7, 0.5], margin: 0.8 })
        else if (v === 4) p.put(p.pick(['tent', 'food_truck', 'race_truck']), x, z, ry, { accent: p.pick(['#d8262c', col, '#27507d']), tint: '#f3e6cf', margin: 1.2 })
        else p.put('hay', x, z, ry, { margin: 0.8, foot: [4, 0.8] })
        const [a, c] = at(p.range(12, 26)); p.put(p.pick(['tree_plane_a', 'tree_oak', 'tree_plane_b']), a, c, p.rnd() * 6, { foot: [3, 3], s: p.range(0.85, 1.25), margin: 2 })
    } }
    await town(p, { range: 240, skip: l => { const q = t.project(l.x, l.z, -1); return Math.abs(t.deltaS(S + 60, q.s)) < 260 && Math.abs(q.lat) < 70 } }); await breathe(); greens(p)
    await woods(p, ['tree_plane_a', 'tree_oak', 'tree_plane_b', 'tree_plane_a', 'tree_cypress_b'], 9, 120, 2.2, { min: -0.4 })
    await ground(p, [['shrub_a', 3], ['shrub_b', 2], ['shrub_flower', 1], ['grass_green', 5]], 2, 40, 9)
    await breathe(); billboards(p, [0, 2, 4, 6, 8]); for (let i = 0; i < 4; i++) balloon(p, 760 + i * 210, 95 + (i % 2) * 40, -1470 - (i % 2) * 180, [col, '#e2452f', '#e0a02c', '#2f6fa0'][i])
    await breathe(); for (const j of junctions(p)) crowdStreet(p, j)
    await sideStreets(p, { cars: 0.7, lamp: 'lamp_city' })
    if (p.night) helicopter(p, '#d8262c', 42); blimp(p, 1060, 130, -1600, 230, '#d8262c')
}

// ---- 7. Summit Pass --------------------------------------------------------------------------------------------------------------------------
const summit: Dress = async p => {
    const t = p.t, L = t.length
    const village = (s0: number, n: number, big: boolean) => { for (let i = 0; i < n; i++) for (const side of SIDES) { const k = p.pick(big ? ['chalet_b', 'chalet_a'] : ['chalet_a', 'chalet_c', 'chalet_a']), q = p.spot(s0 + i * 21 + (side > 0 ? 9 : 0), side, p.range(8, 13)), a = p.pool.asset(k), g = p.groundRect(q.x, q.z, q.ry, a.meta.w, a.meta.d); if (g.hi - g.lo < 5 && p.ok(q.x, q.z, q.ry, a.meta.w + 1, a.meta.d + 4, 3)) { p.reserve(q.x, q.z, q.ry, a.meta.w + 1, a.meta.d + 4); p.pool.put(k, q.x, g.hi - 1.2, q.z, { ry: q.ry + p.range(-0.15, 0.15), accent: p.pick(['#2b6f5c', '#c8372b', '#27507d', '#d98e2b']) }) } } }
    // lodge and radio mast wait at the top
    await breathe(); { let best = null as null | { x: number, z: number, ry: number, lo: number, hi: number }; for (let s = t.finishS - 70; s < L; s += 6) for (const side of SIDES) for (const off of [14, 19, 25]) { const q = p.spot(s, side, off), g = p.groundRect(q.x, q.z, q.ry, 20, 18); if (p.offRoad(q.x, q.z, q.ry, 24, 22, 2) && (!best || g.hi - g.lo < best.hi - best.lo)) best = { x: q.x, z: q.z, ry: q.ry, ...g } }
      if (best) { const y = best.lo + Math.min(3, (best.hi - best.lo) * 0.6); p.pool.put('chalet_b', best.x, y, best.z, { ry: best.ry, s: 1.5, accent: '#c8372b' }); p.pool.put('plinth', best.x, y + 0.3, best.z, { ry: best.ry, s: [20, y - best.lo + 2.5, 18], tint: '#8f8b84' }); p.reserve(best.x, best.z, best.ry, 24, 22) } }
    await breathe(); { const q = p.spot(t.finishS + 20, 1, 60); p.pool.put('radio_mast', q.x, p.ground(q.x, q.z) - 0.5, q.z, {}); p.reserve(q.x, q.z, 0, 5, 5) }
    await breathe(); { let best: [number, number] | null = null, bh = -1; for (let x = -800; x < 160; x += 40) for (let z = -2980; z < -2000; z += 40) { const g = p.groundRect(x, z, 0, 40, 30); if (g.lo > bh && g.hi - g.lo < 16 && p.ctx.index.clear(x, z, 26, 8)) { bh = g.lo; best = [x, z] } } if (best) { p.pool.put('observatory', best[0], p.groundRect(best[0], best[1], 0, 40, 30).hi - 1, best[1], { ry: 0.6, tint: '#e6dcc8', accent: '#c8372b', s: 1.2 }); p.pool.put('plinth', best[0], p.groundRect(best[0], best[1], 0, 40, 30).hi - 0.4, best[1], { s: [46, 18, 36], ry: 0.6, tint: '#9a958c' }); p.reserve(best[0], best[1], 0.6, 56, 40) } }
    // cable car up the ridge, crossing the hairpins
    await breathe(); gondolas(p, [-330, -1500], [-330, -2820], 11, '#d8372a', (a, b, sag) => wire(p, a, b, sag))
    // avalanche galleries on the long traverses
    const run = (a: number, b: number) => { let best = -1, bl = 0, from = a; for (let s = a; s < b; s += 4) { const i = t.idxAt(s); if (Math.abs(t.curv[i]) > 1 / 130 || Math.max(t.wallL[i], t.wallR[i]) > 9 || t.rampSlope[i] > 0) from = s + 4; else if (s - from > bl) { bl = s - from; best = from } } return bl > 45 ? [best + 6, best + Math.min(bl - 6, 80)] : null }
    await breathe(); for (const [a, b] of [[0.06, 0.26], [0.34, 0.5], [0.56, 0.72], [0.8, 0.95]]) { const r = run(L * a, L * b); if (r) { const m = (r[0] + r[1]) / 2, l = p.spot(m, -1, 14).y, q = p.spot(m, 1, 14).y; gallery(p, r[0], r[1], l > q ? 1 : -1) } }
    await breathe(); raceDay(p, { color: '#2f7d4f', corners: 5 })
    await breathe(); village(t.startS - 60, 9, false); village(L * 0.45, 3, false); village(t.finishS - 110, 5, true)
    // forest up to the guard rail, thinner towards the top
    await breathe(); p.along(8.5, (s, side) => { if (p.chance(0.62 - 0.25 * s / L)) { const q = p.spot(s + p.range(-3, 3), side, p.range(2.2, 7)); if (p.slope(q.x, q.z) < 1.3 && p.ctx.index.clear(q.x, q.z, 0.6, 1.4) && p.free(q.x, q.z, 0, 1.6, 1.6)) { p.pool.put(p.pick(['tree_spruce_a', 'tree_spruce_b', 'tree_spruce_c', 'tree_spruce_a']), q.x, q.y - 0.25, q.z, { ry: p.rnd() * 6.3, s: p.range(0.75, 1.2), tint: p.pick(['#ffffff', '#e6f0d8', '#f2e8c8']) }); p.reserve(q.x, q.z, 0, 1.6, 1.6) } } }, { stagger: true })
    await woods(p, ['tree_spruce_a', 'tree_spruce_b', 'tree_spruce_a', 'tree_spruce_c'], 6, 170, 5.2, { slope: 1.25, s: [0.8, 1.45], min: -0.8, tint: ['#ffffff', '#e6f0d8', '#f2e8c8'] })
    await breathe(); p.along(26, (s, side) => { if (p.chance(0.6)) p.beside(p.pick(['rock_b', 'rock_d', 'rock_a', 'rock_b']), s, side, p.range(1.6, 7), { foot: [3, 3], turn: p.rnd() * 6, s: p.range(0.7, 1.25), margin: 1 }) }, { stagger: true })
    await ground(p, [['grass_green', 6], ['shrub_b', 2], ['rock_c', 2], ['rock_a', 1.4], ['shrub_flower', 1]], 1.2, 45, 12, { slope: 1.1 })
    await breathe(); p.along(46, (s, side) => { p.lamp('lamp_wood', s, side, 1.2) }, { stagger: true }); for (const c of p.corners) for (const d of [0.1, 0.5, 0.9]) p.lamp('lamp_wood', c.s0 + (c.s1 - c.s0) * d, c.out, 1.2)
    await breathe(); billboards(p, [1, 4], 'billboard_wood', 6); p.along(620, s => { p.beside('sign_dir_c', s, 1, 1.3, { foot: [3.4, 0.4], margin: 0.8 }) }, { sides: [1] })
    balloon(p, -120, t.heightAtS(L * 0.3) + 120, -1960, '#2f7d4f'); balloon(p, -520, t.heightAtS(L * 0.6) + 90, -2150, '#e2452f'); gulls(p, -330, t.heightAtS(L * 0.5) + 60, -2100, 5, 60)
    if (p.night) helicopter(p, '#1d3f77', 40)
}

export const DRESS: Record<string, Dress> = { 'harbor-loop': harbor, 'downtown-dash': downtown, 'foundry-circuit': foundry, 'canyon-run': canyon, 'coastal-highway': coast, 'midnight-ring': ring, 'summit-pass': summit }
