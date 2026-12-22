// Building plots along the streets of the whole map.
import { random, smoothstep, type Vec2 } from './roads'
import { districtAt, heightAt } from './ground'
import { PARKS, ROADS, TRACKS, type DistrictKind, type Road } from './worldData'
import { urban } from './streets'

export type LotKind = 'tower' | 'office' | 'apartment' | 'shop' | 'townhouse' | 'house' | 'warehouse' | 'factory' | 'park'
/** `rot` turns the lot about y; its front (+z) looks at the street. w = street frontage, d = depth, h = building height. */
export interface Lot { x: number, z: number, w: number, d: number, rot: number, h: number, kind: LotKind, district: string }

const CELL = 80
const key = (x: number, z: number) => (Math.floor(x / CELL) + 512) * 1024 + Math.floor(z / CELL) + 512
class Buckets<T> {
    private map = new Map<number, T[]>()
    add(x: number, z: number, v: T) { const k = key(x, z), a = this.map.get(k); if (a) a.push(v); else this.map.set(k, [v]) }
    /** Everything in the cells within r; true as soon as `hit` says so. */
    some(x: number, z: number, r: number, hit: (v: T) => boolean): boolean {
        for (let i = Math.floor((x - r) / CELL); i <= Math.floor((x + r) / CELL); i++) for (let j = Math.floor((z - r) / CELL); j <= Math.floor((z + r) / CELL); j++) {
            const cell = this.map.get((i + 512) * 1024 + j + 512)
            if (cell) for (const v of cell) if (hit(v)) return true
        }
        return false
    }
}

const SIDEWALK = 5.4
interface Seg { a: readonly number[], b: readonly number[], clear: number }

let lots: Lot[] | null = null
const index = new Buckets<Lot>()

/** Extra room where a race has a run-off instead of a wall. */
function runoff(road: Road): (i: number) => number {
    const t = TRACKS.find(t => t.id === road.id)
    if (!t) return () => 0
    const open = (t.sections ?? []).filter(s => s.left === 'open' || s.right === 'open')
    return i => 1.5 + (open.some(s => s.from <= s.to ? i >= s.from - 2 && i <= s.to + 2 : i >= s.from - 2 || i <= s.to + 2) ? 7 : 0)
}

const ZONES: Partial<Record<DistrictKind, { w: Vec2, d: Vec2, gap: Vec2, fill: number }>> = {
    city: { w: [16, 30], d: [16, 24], gap: [0, 0.6], fill: 0.97 },
    port: { w: [22, 38], d: [20, 30], gap: [3, 12], fill: 0.7 },
    industrial: { w: [24, 36], d: [24, 34], gap: [4, 12], fill: 0.8 },
    suburb: { w: [13, 18], d: [13, 16], gap: [4, 9], fill: 0.88 },
    coast: { w: [14, 20], d: [13, 18], gap: [10, 34], fill: 0.55 },
}

/** The city changes gradually from towers to blocks of flats to houses, whatever the district is called. */
function use(kind: DistrictKind, x: number, z: number, avenue: boolean, r: () => number): { kind: LotKind, h: number } {
    const p = r()
    switch (kind) {
        case 'port': return p < 0.8 ? { kind: 'warehouse', h: 9 + r() * 5 } : { kind: 'office', h: 13 + r() * 9 }
        case 'industrial': return p < 0.55 ? { kind: 'warehouse', h: 9 + r() * 6 } : { kind: 'factory', h: 13 + r() * 10 }
        case 'coast': return p < 0.8 ? { kind: 'house', h: 6 + r() * 2.5 } : { kind: 'shop', h: 6 }
    }
    const c = Math.hypot(x - 230, z + 330) + (avenue ? -90 : 0) + (r() - 0.5) * 120
    if (c < 330 && p < 0.55) return { kind: 'tower', h: 58 + r() * 75 * (1 - c / 480) }
    if (c < 500 && p < 0.75) return { kind: 'office', h: 24 + r() * 26 }
    if (c < 830) return p < 0.68 ? { kind: 'apartment', h: 14 + r() * 13 } : p < 0.88 ? { kind: 'shop', h: 6 + r() * 5 } : { kind: 'townhouse', h: 10 + r() * 3 }
    if (c < 1150) return p < 0.2 ? { kind: 'apartment', h: 12 + r() * 6 } : p < 0.75 ? { kind: 'townhouse', h: 9 + r() * 3 } : p < 0.86 ? { kind: 'shop', h: 6 + r() * 2 } : { kind: 'house', h: 7 + r() * 2 }
    return p < 0.06 ? { kind: 'shop', h: 6 } : p < 0.16 ? { kind: 'townhouse', h: 9 + r() * 2 } : { kind: 'house', h: 6 + r() * 2.5 }
}

function build(): Lot[] {
    const r = random(20261222), out: Lot[] = [], roads = new Buckets<Seg>()
    for (const road of ROADS) {
        const extra = runoff(road)
        for (let i = 0; i < road.points.length - 1; i++) {
            const a = road.points[i], b = road.points[i + 1]
            roads.add((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, { a, b, clear: Math.max(a[3], b[3]) / 2 + SIDEWALK - 0.3 + extra(i) })
        }
    }
    const free = (l: Lot) => {
        const c = Math.cos(l.rot), s = Math.sin(l.rot), spots: Vec2[] = []
        for (const u of [-0.5, 0, 0.5]) for (const v of [-0.5, 0, 0.5]) spots.push([l.x + c * u * l.w + s * v * l.d, l.z - s * u * l.w + c * v * l.d])
        const blocked = roads.some(l.x, l.z, 40, g => {
            const dx = g.b[0] - g.a[0], dz = g.b[1] - g.a[1], len = dx * dx + dz * dz || 1, clear = g.clear * g.clear
            for (const [x, z] of spots) {
                const u = Math.max(0, Math.min(1, ((x - g.a[0]) * dx + (z - g.a[1]) * dz) / len)), ex = g.a[0] + dx * u - x, ez = g.a[1] + dz * u - z
                if (ex * ex + ez * ez < clear) return true
            }
            return false
        })
        return !blocked && !index.some(l.x, l.z, 60, o => overlap(l, o)) && heightAt(l.x, l.z) > 1 && spots.every(p => heightAt(p[0], p[1]) > 0.5)
    }
    const place = (l: Lot) => { if (!free(l)) return false; out.push(l); index.add(l.x, l.z, l); return true }

    // the square the downtown shortcut crosses is a park
    const park: Lot = { x: -190, z: 306, w: 92, d: 74, rot: 0.14, h: 0, kind: 'park', district: 'downtown' }
    out.push(park); index.add(park.x, park.z, park)

    for (const g of PARKS) {
        const l: Lot = { x: g.x, z: g.z, w: g.w, d: g.d, rot: g.rot, h: 0, kind: 'park', district: districtAt(g.x, g.z)?.id ?? '' }
        out.push(l); index.add(l.x, l.z, l)
    }

    for (const road of ROADS) {
        const street = road.id.startsWith('city-')
        if (road.kind === 'highway' && road.id !== 'coastal-highway' || road.kind === 'dirt' || road.kind === 'mountain') continue
        const extra = runoff(road)
        for (const side of [-1, 1]) {
            let wait = 4
            for (let i = 0; i < road.points.length - 1; i++) {
                const a = road.points[i], b = road.points[i + 1], len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
                const tx = (b[0] - a[0]) / len, tz = (b[1] - a[1]) / len, nx = -tz * side, nz = tx * side
                for (let s = 0; s < len; s += 2) {
                    if ((wait -= 2) > 0) continue
                    const px = a[0] + tx * s, pz = a[1] + tz * s, d0 = districtAt(px + nx * 25, pz + nz * 25), level = urban(px, pz)
                    let kind = d0?.kind ?? (street ? 'suburb' : undefined)
                    if (kind === 'city' && level < 0.4 || street && kind && !(kind in ZONES)) kind = 'suburb'
                    const zone = kind && ZONES[kind]
                    if (!kind || !zone) { wait = 12; continue }
                    const between = (v: Vec2) => v[0] + (v[1] - v[0]) * r()
                    const w = between(zone.w), d = between(zone.d)
                    // the edge of the city frays out
                    if (r() > zone.fill * (kind === 'suburb' ? smoothstep(-0.12, 0.3, level) * 0.75 + 0.25 : 1)) { wait = w; continue }
                    const off = a[3] / 2 + SIDEWALK + extra(i) + d / 2, along = w / 2
                    const lot = (x: number, z: number, w: number, d: number): Lot => ({ x, z, w, d, rot: Math.atan2(-nx, -nz), district: d0?.id ?? '', ...use(kind!, x, z, road.kind === 'avenue', r) })
                    const x = px + tx * along + nx * off, z = pz + tz * along + nz * off
                    if (!place(lot(x, z, w, d))) continue
                    wait = w + between(zone.gap)
                    // a second row fills the blocks of the city
                    if (kind === 'city' && r() < 0.7) { const back = off + d / 2 + 9; place(lot(px + tx * along + nx * back, pz + tz * along + nz * back, w * 0.9, 15)) }
                }
            }
        }
    }
    return out
}

function overlap(a: Lot, b: Lot): boolean {
    const dx = b.x - a.x, dz = b.z - a.z
    if (Math.hypot(dx, dz) > (Math.hypot(a.w, a.d) + Math.hypot(b.w, b.d)) / 2) return false
    const axes = (l: Lot): [Vec2, Vec2] => [[Math.cos(l.rot), -Math.sin(l.rot)], [Math.sin(l.rot), Math.cos(l.rot)]]
    const A = axes(a), B = axes(b), GAP = 0.15
    const reach = (l: Lot, X: [Vec2, Vec2], n: Vec2) => Math.abs(X[0][0] * n[0] + X[0][1] * n[1]) * l.w / 2 + Math.abs(X[1][0] * n[0] + X[1][1] * n[1]) * l.d / 2
    return [...A, ...B].every(n => Math.abs(dx * n[0] + dz * n[1]) < reach(a, A, n) + reach(b, B, n) + GAP)
}

export function getLots(): Lot[] { return lots ??= build() }

/** Lots whose centre lies within r of (x, z). */
export function lotsNear(x: number, z: number, r: number): Lot[] {
    getLots()
    const out: Lot[] = []
    index.some(x, z, r, l => { if (Math.hypot(l.x - x, l.z - z) <= r) out.push(l); return false })
    return out
}
