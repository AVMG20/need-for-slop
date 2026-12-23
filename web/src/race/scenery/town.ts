// Buildings on the plots of the map, and everything on sidewalks and side streets.
import * as THREE from 'three'
import { getLots, lotsNear, ROADS, type Lot } from '../../shared/world'
import type { ParkedCarSource } from '../cars'
import type { Nearest } from '../road/trackIndex'
import { breathe } from '../road/geo'
import type { Placer, Side } from './place'
import type { PutOpts } from './pool'

type R = () => number
const pickR = <T,>(r: R, a: readonly T[]) => a[Math.floor(r() * a.length * 0.99999)]
export const WARM = ['#e9c7a0', '#d98f6a', '#efe0c4', '#c9d3cf', '#b9553d', '#e6b98c', '#cfd8dd', '#f1e4cc', '#a9553f', '#dba77c']
const HOUSE = ['#f3ead8', '#e8c9a4', '#cfdadb', '#e9d9b4', '#d9b49a', '#b8c9c0', '#f0e2cf', '#c9d6df', '#e4a98a']
const ACC = ['#c8372b', '#2b6f5c', '#27507d', '#d98e2b', '#7d2d4c', '#3f7f8c', '#4c5f3a']
const SHED = ['#a9b7bd', '#c9b48e', '#8fa3a0', '#b9674a', '#d5d0c2', '#7f95a8']

/** Smallest stretch first: which drawn building suits a plot best. */
const STYLES: Record<string, [string, number, number][]> = {
    apartment: [['brick_a', 20, 15], ['brick_b', 14, 15], ['brick_c', 28, 16], ['balc_a', 22, 14], ['balc_b', 18, 16]],
    office: [['office_a', 26, 20], ['office_b', 30, 18], ['tower_c', 28, 20], ['brick_c', 28, 16], ['balc_b', 18, 16]],
    tower: [['tower_a', 26, 24], ['tower_b', 24, 24], ['tower_c', 28, 20]],
}

export interface TownOpts {
    /** how far from the race road buildings are built */
    range?: number
    /** leaves out plots; or does something else with them */
    skip?: (l: Lot) => boolean
}

export function lotsAlong(p: Placer, range: number): Lot[] {
    const set = new Set<Lot>()
    for (let i = 0; i <= p.t.n; i += 20) for (const l of lotsNear(p.t.px[i], p.t.pz[i], range)) set.add(l)
    void getLots
    return [...set]
}

const NEAR: Nearest = { t: null, idx: 0, dist: 0, lat: 0, wall: 0 }
export async function town(p: Placer, o: TownOpts = {}) {
    let k = 0
    const last: string[] = []
    for (const l of lotsAlong(p, o.range ?? 200)) {
        if (++k % 8 === 0) await breathe()
        if (l.kind === 'park' || o.skip?.(l)) continue
        // behind the first rows only tall buildings can be seen
        const n = p.ctx.index.nearest(l.x, l.z, 400, NEAR)
        if (n.dist - n.wall > (l.h > 45 ? 1e4 : l.h > 22 ? 115 : 72)) continue
        if (!p.offRoad(l.x, l.z, l.rot, l.w * 0.96, l.d * 0.96, 2.2) || !p.free(l.x, l.z, l.rot, l.w * 0.96, l.d * 0.96) || !p.dry(l.x, l.z, 0.3)) continue
        const r = mul(Math.round(l.x * 7 + l.z * 13) + 5)
        for (let i = 0; i < 3; i++) r()
        buildLot(p, l, r, last)
    }
}

export function mul(seed: number): R { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }

function buildLot(p: Placer, l: Lot, r: R, last: string[]) {
    const c = Math.cos(l.rot), s = Math.sin(l.rot)
    // stand on the height of the street front; a plinth fills the gap on the low side
    let y = -Infinity, lo = Infinity
    for (const u of [-0.45, 0, 0.45]) for (const v of [-0.48, 0, 0.5]) { const h = p.ground(l.x + u * l.w * c + v * l.d * s, l.z - u * l.w * s + v * l.d * c); if (v > 0.4) y = Math.max(y, h); lo = Math.min(lo, h) }
    y -= 0.03
    if (lo < y - 0.1) p.pool.put('plinth', l.x, y, l.z, { ry: l.rot, s: [l.w - 0.15, y - lo + 0.6, l.d - 0.15], tint: '#c9c2b4' })
    const at = (u: number, v: number): [number, number] => [l.x + u * c + v * s, l.z - u * s + v * c]
    const seed = r()
    const stack = (kind: string, h: number) => {
        let best = STYLES[kind][0], bs = 9
        for (const q of STYLES[kind]) { const e = Math.abs(Math.log(l.w / q[1])) * 1.2 + Math.abs(Math.log(l.d / q[2])) * 0.6 + r() * 0.35 + (last.includes(q[0]) ? 0.3 : 0); if (e < bs) { bs = e; best = q } }
        last.push(best[0]); if (last.length > 2) last.shift()
        p.building({ style: best[0], x: l.x, y, z: l.z, ry: l.rot, w: l.w, d: l.d, h, seed })
        const fam = best[0].slice(0, 5)
        if ((fam === 'brick' || fam === 'balc_') && r() < 0.5) { const [x, z] = at((r() < 0.5 ? -1 : 1) * l.w * 0.42, l.d / 2); p.pool.put('blade_sign', x, y + 4.7, z, { ry: l.rot }) }
        if (h < 17 && kind !== 'tower' && r() < 0.16) { const [x, z] = at(0, l.d * 0.12); p.pool.put('billboard_roof', x, y + stackHeight(best[0], h), z, { ry: l.rot + (r() - 0.5) * 0.9 }) }
    }
    const single = (name: string, w: number, d: number, o: PutOpts, front = true, minS = 0.8, maxS = 1.25) => {
        const sx = Math.min(maxS, Math.max(minS, l.w / w)), sz = Math.min(maxS, Math.max(minS, l.d / d)), [x, z] = at(0, front ? l.d / 2 - d * sz / 2 : 0)
        p.pool.put(name, x, y, z, { ry: l.rot, s: [sx, Math.min(1.15, Math.sqrt(sx * sz)), sz], ...o })
    }
    p.reserve(l.x, l.z, l.rot, l.w, l.d)
    switch (l.kind) {
        case 'tower': stack('tower', l.h); break
        case 'office': stack(l.h > 33 && l.w > 21 ? 'tower' : l.w < 21 ? 'apartment' : 'office', l.h); break
        case 'apartment': stack('apartment', l.h); break
        case 'shop': {
            const q = r()
            if (l.district === 'downtown') {
                if (q < 0.5) stack('apartment', 6)
                else if (q < 0.75) single('shop_row', 18, 10, { tint: pickR(r, WARM), accent: pickR(r, ACC) }, true, 0.8, 1.7)
                else single('shop_corner', 14, 13, { tint: pickR(r, WARM), accent: pickR(r, ACC) }, true, 0.8, 2)
            } else single(q < 0.4 ? 'cafe' : q < 0.7 ? 'shop_corner' : 'diner', q < 0.4 ? 11 : q < 0.7 ? 14 : 18, 12, { tint: pickR(r, WARM), accent: pickR(r, ACC) })
            break
        }
        case 'townhouse': {
            const n = Math.max(1, Math.round(l.w / 7.2)), w = l.w / n, sz = Math.min(1.25, l.d / 12)
            for (let i = 0; i < n; i++) { const [x, z] = at((i + 0.5) * w - l.w / 2, l.d / 2 - 6 * sz - 1.7); p.pool.put('town_' + 'abcd'[Math.floor(r() * 3.999)], x, y, z, { ry: l.rot, s: [w / 7, 1, sz], tint: pickR(r, WARM), accent: pickR(r, ACC) }) }
            break
        }
        case 'house': {
            const coast = l.district === 'shoreline', n = coast ? pickR(r, ['house_c', 'house_d', 'beach_house_a', 'house_c']) : pickR(r, ['house_a', 'house_b', 'house_c', 'house_d', 'house_a']), a = p.pool.asset(n)
            const k = Math.min(1.12, Math.max(0.85, Math.min(l.w / a.meta.w, l.d / a.meta.d))), [x, z] = at(0, 0)
            p.pool.put(n, x, y + (n === 'beach_house_a' ? 0.1 : 0), z, { ry: l.rot, s: [r() < 0.5 ? k : k, k, k], tint: pickR(r, HOUSE), accent: pickR(r, ACC) })
            if (r() < 0.55) { const [tx, tz] = at((r() < 0.5 ? -1 : 1) * (l.w / 2 + 2), -l.d * 0.3 + r() * 6); if (p.offRoad(tx, tz, 0, 2, 2, 1.5)) p.pool.put(coast ? pickR(r, ['tree_palm_a', 'tree_pine_umbrella_b', 'tree_cypress_b']) : pickR(r, ['tree_plane_b', 'tree_oak', 'tree_jacaranda', 'tree_cypress_b']), tx, p.ground(tx, tz), tz, { ry: r() * 6, s: 0.8 + r() * 0.35 }) }
            break
        }
        case 'warehouse': single(r() < 0.6 ? 'warehouse_a' : 'warehouse_b', 25, 30, { tint: pickR(r, SHED), accent: pickR(r, ACC) }, false, 0.75, 1.45); break
        case 'factory': r() < 0.55 ? single('factory_hall', 30, 22, { tint: pickR(r, SHED), accent: pickR(r, ACC) }, false, 0.75, 1.4) : single('warehouse_b', 30, 26, { tint: pickR(r, ['#b9674a', '#a9553f', '#c98a62']), accent: pickR(r, ACC) }, false, 0.8, 1.3); break
    }
}
const stackHeight = (style: string, h: number) => { const [b, m, t] = style.startsWith('brick') ? [4.6, 3.4, 3.94] : [4.4, 3.2, 3.5]; return b + Math.max(h < 8 ? 0 : 1, Math.round((h - b - m) / m)) * m + t }

// ---- junctions and side streets -------------------------------------------------------------------------------------------

export interface Junction { s0: number, s1: number, mid: number, side: Side, x: number, z: number, y: number, /** direction from the track into the street */ dx: number, dz: number, hw: number }

/** Where other streets meet the race road. */
export function junctions(p: Placer): Junction[] {
    const out: Junction[] = [], t = p.t, ix = p.ctx.index
    for (const side of [-1, 1] as Side[]) {
        let from = -1
        for (let i = 0; i <= t.n; i++) {
            const q = p.spot(i * t.ds, side, 6), hit = ix.sideAt(q.x, q.z, 0.1)
            if (hit && from < 0) from = i
            if ((!hit || i === t.n) && from >= 0) {
                const s0 = from * t.ds, s1 = i * t.ds, mid = (s0 + s1) / 2; from = -1
                if (s1 - s0 > 40) continue
                const a = p.spot(mid, side, 6), h = ix.sideAt(a.x, a.z, 3); if (!h) continue
                // follow the street outwards
                let best = null as null | { x: number, z: number, y: number }, bd = 0
                for (let k = -4; k <= 4; k++) { const b = p.spot(mid + k * 4, side, 24), m = ix.sideAt(b.x, b.z, 0); if (m && m.p.run === h.p.run) { const d = -m.d; if (d > bd) { bd = d; best = { x: m.p.x, z: m.p.z, y: m.p.y } } } }
                if (!best) continue
                const L = Math.hypot(best.x - h.p.x, best.z - h.p.z) || 1
                out.push({ s0, s1, mid, side, x: best.x, z: best.z, y: best.y, dx: (best.x - h.p.x) / L, dz: (best.z - h.p.z) / L, hw: h.p.hw })
            }
        }
    }
    return out
}

export function parkedPool(p: Placer, cars: ParkedCarSource[]) {
    for (const c of cars) p.pool.register('car_' + c.name, c.geometry, c.material, p.pool.asset(c.name === 'van' || c.name === 'truck' ? 'van_low' : 'car_low').geo, { view: p.high ? 170 : 90, lod: p.high ? 30 : 14, w: c.width, d: c.length, colors: c.colors })
}
export function parkCar(p: Placer, x: number, y: number, z: number, yaw: number, kinds = ['city', 'hatch', 'saloon', 'saloon', 'estate', 'taxi', 'van', 'pickup']) {
    const n = 'car_' + p.pick(kinds)
    if (!p.pool.has(n)) return
    p.pool.put(n, x, y, z, { ry: yaw, tint: p.pick(p.pool.asset(n).meta.colors as string[]) })
}

/** Parked cars, lamps and trees along the closed streets you look into. */
export async function sideStreets(p: Placer, o: { range?: number, cars?: number, trees?: string[], lamp?: string } = {}) {
    const ix = p.ctx.index, own = p.t.geo.id, range = o.range ?? 130, near = { t: null as never, idx: 0, dist: 0, lat: 0, wall: 0 }
    for (const r of ROADS) {
        if (r.id.startsWith(own) || r.kind === 'dirt') continue
        const town = r.kind === 'street' || r.kind === 'avenue'
        await breathe()
        let d = 0, nextCar = [3, 6], nextLamp = 10, nextTree = [6, 9]
        for (let i = 0; i + 1 < r.points.length; i++) {
            const a = r.points[i], b = r.points[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, tx = (b[0] - a[0]) / L, tz = (b[1] - a[1]) / L, hw = r.width / 2
            if (ix.nearest(a[0], a[1], range + 60, near).dist > range + 40) { d += L; nextCar = [d, d + 3]; nextLamp = d; nextTree = [d, d + 4]; continue }
            for (let q = 0; q < L; q += 1, d += 1) {
                const x = a[0] + tx * q, z = a[1] + tz * q, self = ix.sideAt(x, z, 0)
                if (!self) continue
                const n = ix.nearest(x, z, range + 40, near)
                if (n.dist > range || n.dist < n.wall + 25) continue
                const yaw = Math.atan2(-tx, -tz)
                for (const k of [0, 1]) {
                    const sd = k ? 1 : -1, px = -tz * sd, pz = tx * sd
                    const blocked = (off: number) => ix.sideAt(x + px * off, z + pz * off, 1.5, self.p.run) !== null
                    if (town && d >= nextCar[k]) {
                        nextCar[k] = d + 6.1
                        const off = hw - 1.2
                        if (p.rnd() < (o.cars ?? 0.6) && !blocked(off)) parkCar(p, x + px * off, self.p.y, z + pz * off, yaw + (k ? Math.PI : 0) + (p.rnd() - 0.5) * 0.05)
                    }
                    if (o.trees && d >= nextTree[k]) { nextTree[k] = d + p.range(11, 17); const off = hw + 2.3; if (!blocked(off) && p.free(x + px * off, z + pz * off, 0, 1, 1)) p.pool.put(p.pick(o.trees), x + px * off, self.p.y + 0.1, z + pz * off, { ry: p.rnd() * 6, s: p.range(0.8, 1.05) }) }
                }
                if (o.lamp && d >= nextLamp) {
                    nextLamp = d + 34
                    const sd = Math.round(d / 34) % 2 ? 1 : -1, px = -tz * sd, pz = tx * sd, off = hw + 1.7
                    if (ix.sideAt(x + px * off, z + pz * off, 1, self.p.run) === null) { p.pool.put(o.lamp, x + px * off, self.p.y + 0.12, z + pz * off, { ry: Math.atan2(-px, -pz) }); p.glow(x + px * (off - 3), self.p.y, z + pz * (off - 3), 11, '#ffb566', 0.8) }
                }
            }
        }
    }
}

// ---- the sidewalk of the race road --------------------------------------------------------------------------------------------

export interface WalkOpts {
    from?: number, to?: number
    trees: string[]
    lamp: string
    /** metres between lamps on one side */
    lampStep?: number
    furniture?: string[]
    people?: number
    treeScale?: number
}
/** Lamps, trees and street furniture in a steady rhythm right behind the barrier. */
export async function sidewalk(p: Placer, o: WalkOpts) {
    const t = p.t, step = o.lampStep ?? 27, a = o.from ?? 4, b = o.to ?? t.length - 2
    const clear = (s: number, side: Side, off: number, r: number) => { const q = p.spot(s, side, off); return p.ctx.index.clear(q.x, q.z, r, 0.4) && p.free(q.x, q.z, q.ry, r * 2, r * 2) ? q : null }
    const FUR = o.furniture ?? ['bench', 'trashcan', 'hydrant', 'mailbox', 'planter', 'planter', 'bikes', 'bench', 'newsstand', 'bus_stop', 'planter', 'bench']
    for (const side of [-1, 1] as Side[]) {
        const shift = side > 0 ? step / 2 : 0
        for (let s = a; s < b; s += step) {
            await breathe()
            p.lamp(o.lamp, s + shift, side, 1.4)
            for (const k of [0.33, 0.67]) {
                const q = clear(s + shift + step * k, side, 1.6, 0.5)
                if (q && o.trees.length) { p.pool.put('tree_grate', q.x, q.y + 0.01, q.z, { ry: q.ry }); p.pool.put(p.pick(o.trees), q.x, q.y, q.z, { ry: p.rnd() * 6.3, s: (o.treeScale ?? 1) * p.range(0.88, 1.12), far: 380 }); p.reserve(q.x, q.z, q.ry, 1.4, 1.4) }
            }
            const f = p.pick(FUR)
            if (f) p.beside(f, s + shift + step * 0.5, side, 1.0, { accent: p.pick(ACC), margin: 0.7 })
            const pp = o.people ?? 0.7
            for (let n = 0; n < 2; n++) if (p.rnd() < pp) p.beside('people_' + 'abc'[Math.floor(p.rnd() * 2.99)], s + shift + step * p.rnd(), side, p.range(1.6, 3.0), { turn: p.range(-1, 1), foot: [1.8, 1.8], margin: 0.8 })
        }
    }
}

/** Crowd behind barriers along a stretch of road. */
export function crowd(p: Placer, s0: number, s1: number, side: Side, off = 0.9, fill = 1) {
    for (let s = s0 + 4.8; s < s1; s += 9.6) if (p.rnd() < fill) p.beside('crowd_' + 'abc'[Math.floor(p.rnd() * 2.99)], s, side, off, { foot: [9.2, 2.6], margin: 0.5 })
}
/** Spectators, flags and tents around start, finish and the best corners. */
export function raceDay(p: Placer, o: { color: string, corners?: number, off?: number, tents?: boolean, stands?: number }) {
    const t = p.t, off = o.off ?? 0.9, stands = o.stands ?? 0
    for (const [k, at] of (t.closed ? [t.startS] : [t.startS, t.finishS]).entries()) {
        for (const side of [-1, 1] as Side[]) {
            for (let i = 0; i < stands; i++) p.beside('grandstand', at + (k ? -1 : 1) * (16 + i * 27) , side, off + 2.5, { accent: o.color, margin: 1.5 })
            for (const d of [-22, -11, 11, 22, 33]) flag(p, at + d, side, 0.7, d % 22 ? o.color : '#f6f3ec')
            crowd(p, at - 34, at + 40, side, off, 0.95)
            if (o.tents !== false) for (const d of [-46, -54, 48, 57]) p.beside('tent', at + d, side, off + 1.5, { accent: p.pick([o.color, '#27507d', '#d98e2b']) })
        }
    }
    const best = [...p.corners].sort((a, b) => b.sharp * b.angle - a.sharp * a.angle).slice(0, o.corners ?? 4)
    for (const c of best) {
        crowd(p, c.apex - 6, c.s1 + 22, c.out, off + 0.3, 0.85)
        p.beside('marshal_post', c.s0 - 6, c.out, off + 0.4, {})
        for (let i = 0; i < 3; i++) flag(p, c.s0 + 4 + i * 6, c.out, 0.6, i % 2 ? '#f6f3ec' : o.color)
    }
    return best
}
export function flag(p: Placer, s: number, side: Side, off: number, color: string) {
    const q = p.spot(s, side, off + 0.3)
    // not in the mouth of a shortcut
    for (const t of p.ctx.index.tracks) { const m = t.project(q.x, q.z, -1); if (m.beyond === 0 && Math.abs(m.lat) < (m.lat < 0 ? t.wallL[m.idx] : t.wallR[m.idx]) && Math.hypot(t.px[m.idx] - q.x, t.pz[m.idx] - q.z) < 20) return }
    p.beside('flag_feather', s, side, off, { accent: color, tint: new THREE.Color(color).getHSL({ h: 0, s: 0, l: 0 }).l > 0.55 ? '#23262d' : '#f8f5ee', foot: [0.7, 0.5], margin: 0.4, turn: Math.PI / 2 * -side })
}

/** Lamps on alternating sides of the shortcuts, behind their barriers. */
export function shortcutLamps(p: Placer, name: string, step: number, radius: number, color: string, off = 1.7) {
    for (const br of p.t.branches) for (let k = 0, d = br.bFrom + 20; d < br.bTo - 14; d += step, k++) {
        const t = br.track, f = t.frameAt(d), i = t.idxAt(d), e = k % 2 ? 1 : -1, w = (e < 0 ? t.wallL[i] : t.wallR[i]) + off, x = f.pos.x + f.right.x * e * w, z = f.pos.z + f.right.z * e * w, ry = Math.atan2(-e * f.right.x, -e * f.right.z)
        if (!p.ctx.index.clear(x, z, 0.3, 0.5) || !p.free(x, z, ry, 1, 1)) continue
        p.pool.put(name, x, p.ground(x, z), z, { ry }); p.reserve(x, z, ry, 1, 1); p.glow(x + Math.sin(ry) * (w - 1), f.pos.y, z + Math.cos(ry) * (w - 1), radius, color, 0.9)
    }
}

/** Cable between two points; sag in metres. */
export function wire(p: Placer, a: THREE.Vector3, b: THREE.Vector3, sag: number) {
    const d = new THREE.Vector3().subVectors(b, a), L = d.length(), x = d.clone().normalize(), z = new THREE.Vector3(-x.z, 0, x.x).normalize(), y = new THREE.Vector3().crossVectors(z, x)
    const m = new THREE.Matrix4().makeBasis(x.multiplyScalar(L), y.multiplyScalar(sag), z).setPosition((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2)
    p.pool.putMatrix('wire', m, {})
}
/** Row of wooden poles with wires beside the road. */
export function poles(p: Placer, side: Side, off: number, o: { step?: number, from?: number, to?: number, lamp?: boolean } = {}) {
    let prev: THREE.Vector3 | null = null, pr = 0
    const step = o.step ?? 38, up = new THREE.Vector3()
    for (let s = o.from ?? 10; s < (o.to ?? p.t.length - 10); s += step) {
        const q = p.spot(s, side, off)
        if (!p.ctx.index.clear(q.x, q.z, 0.3, 0.8) || !p.free(q.x, q.z, q.ry, 0.8, 0.8)) { prev = null; continue }
        const ry = q.ry + Math.PI / 2
        p.pool.put('power_pole', q.x, q.y, q.z, { ry }); p.reserve(q.x, q.z, q.ry, 0.8, 0.8)
        const top = new THREE.Vector3(q.x, q.y + 8.95, q.z)
        if (prev && prev.distanceTo(top) < step * 1.6) for (const o2 of [-1.2, 1.2, -0.55]) {
            // cross arms run along the asset's x axis
            const A = up.set(Math.cos(pr) * o2, 0, -Math.sin(pr) * o2).clone().add(prev), B = new THREE.Vector3(Math.cos(ry) * o2, 0, -Math.sin(ry) * o2).add(top)
            wire(p, A, B, step * 0.028)
        }
        prev = top; pr = ry
    }
}
