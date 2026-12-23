// Finds places beside the road: clear of asphalt, run-off, shortcuts and of everything placed before.
import * as THREE from 'three'
import { ROADS } from '../../shared/world'
import type { Track } from '../track'
import { rng } from '../track'
import { breathe } from '../road/geo'
import { streamAt } from '../road/stream'
import type { SceneryCtx } from './index'
import { stackBuilding, type BuildingSpec } from './buildings'
import type { Pool, PutOpts } from './pool'

export type Side = -1 | 1
export interface Spot { x: number, z: number, y: number, ry: number, s: number, side: Side }
export interface Corner { s0: number, s1: number, apex: number, /** outside of the bend */ out: Side, sharp: number, angle: number }
interface Block { x: number, z: number, ax: number, az: number, hw: number, hd: number, r: number }

const CELL = 32

export class Placer {
    readonly rnd: () => number
    readonly t: Track
    readonly corners: Corner[]
    readonly high: boolean
    readonly night: boolean
    /** undo for things that do not live in the pool */
    readonly cleanup: (() => void)[] = []
    readonly anims: ((t: number, dt: number, cam: THREE.Camera) => void)[] = []
    private blocks = new Map<number, Block[]>()
    private roadMap = new Map<number, { ax: number, az: number, bx: number, bz: number, r: number }[]>()

    constructor(readonly ctx: SceneryCtx, readonly pool: Pool) {
        this.t = ctx.track
        this.rnd = rng(ctx.seed * 104729 + 71)
        this.high = ctx.quality === 'high'
        this.night = ctx.time === 'night'
        this.corners = findCorners(ctx.track)
        this.indexRoads()
    }

    pick<T>(a: readonly T[]): T { return a[Math.floor(this.rnd() * a.length * 0.99999)] }
    range(a: number, b: number) { return a + this.rnd() * (b - a) }
    chance(p: number) { return this.rnd() < p }

    /** Point `off` metres behind the barrier on one side; ry turns +z of an asset towards the road. */
    spot(s: number, side: Side, off: number): Spot {
        const t = this.t, f = t.frameAt(s), i = t.idxAt(s), lat = side * ((side < 0 ? t.wallL[i] : t.wallR[i]) + off)
        const x = f.pos.x + f.right.x * lat, z = f.pos.z + f.right.z * lat
        return { x, z, y: this.ctx.heightAt(x, z), ry: Math.atan2(-side * f.right.x, -side * f.right.z), s: t.wrapS(s), side }
    }
    /** Heading for something that looks at oncoming drivers. */
    facing(s: number) { const f = this.t.frameAt(s); return Math.atan2(-f.tan.x, -f.tan.z) }

    ground(x: number, z: number) { return this.ctx.heightAt(x, z) }
    /** Lowest and highest ground under a rectangle. */
    groundRect(x: number, z: number, ry: number, w: number, d: number): { lo: number, hi: number } {
        const c = Math.cos(ry), s = Math.sin(ry); let lo = Infinity, hi = -Infinity
        for (const u of [-0.5, 0, 0.5]) for (const v of [-0.5, 0, 0.5]) { const h = this.ground(x + (u * w) * c + (v * d) * s, z - (u * w) * s + (v * d) * c); lo = Math.min(lo, h); hi = Math.max(hi, h) }
        return { lo, hi }
    }
    /** Dry land: not in the sea or a stream. */
    dry(x: number, z: number, min = 0.6) { const y = this.ground(x, z); return (this.ctx.waterY === null || y > this.ctx.waterY + min) && y > (streamAt(x, z) ?? -99) + 0.25 }

    // ---- occupancy ----------------------------------------------------------------------------------------------------------
    private cells(x: number, z: number, r: number, f: (k: number) => void) {
        for (let i = Math.floor((x - r) / CELL); i <= Math.floor((x + r) / CELL); i++) for (let j = Math.floor((z - r) / CELL); j <= Math.floor((z + r) / CELL); j++) f((i + 4096) * 8192 + j + 4096)
    }
    reserve(x: number, z: number, ry: number, w: number, d: number) {
        const b: Block = { x, z, ax: Math.cos(ry), az: -Math.sin(ry), hw: w / 2, hd: d / 2, r: Math.hypot(w, d) / 2 }
        this.cells(x, z, b.r, k => { const a = this.blocks.get(k); if (a) a.push(b); else this.blocks.set(k, [b]) })
    }
    /** True when the rectangle touches nothing placed before. */
    free(x: number, z: number, ry: number, w: number, d: number): boolean {
        const ax = Math.cos(ry), az = -Math.sin(ry), hw = w / 2, hd = d / 2, r = Math.hypot(hw, hd); let ok = true
        this.cells(x, z, r, k => {
            if (!ok) return
            for (const b of this.blocks.get(k) ?? []) {
                const dx = b.x - x, dz = b.z - z
                if (dx * dx + dz * dz > (r + b.r) ** 2) continue
                // separating axes of two rectangles
                const c = Math.abs(ax * b.ax + az * b.az), s = Math.abs(ax * -b.az + az * b.ax)
                if (Math.abs(dx * ax + dz * az) > hw + b.hw * c + b.hd * s) continue
                if (Math.abs(dx * -az + dz * ax) > hd + b.hw * s + b.hd * c) continue
                if (Math.abs(dx * b.ax + dz * b.az) > b.hw + hw * c + hd * s) continue
                if (Math.abs(dx * -b.az + dz * b.ax) > b.hd + hw * s + hd * c) continue
                ok = false; return
            }
        })
        return ok
    }
    /** Rectangle stays `margin` metres behind every barrier of the race road. */
    offRoad(x: number, z: number, ry: number, w: number, d: number, margin: number): boolean {
        const c = Math.cos(ry), s = Math.sin(ry), nu = Math.max(1, Math.ceil(w / 5)), nv = Math.max(1, Math.ceil(d / 5))
        for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
            if (i > 0 && i < nu && j > 0 && j < nv) continue
            const u = (i / nu - 0.5) * w, v = (j / nv - 0.5) * d
            if (!this.ctx.index.clear(x + u * c + v * s, z - u * s + v * c, 0, margin)) return false
        }
        return this.ctx.index.clear(x, z, Math.min(w, d) / 2, margin)
    }
    private indexRoads() {
        for (const r of ROADS) for (let i = 0; i + 1 < r.points.length; i++) {
            const a = r.points[i], b = r.points[i + 1], seg = { ax: a[0], az: a[1], bx: b[0], bz: b[1], r: r.width / 2 }
            const L = Math.hypot(seg.bx - seg.ax, seg.bz - seg.az) / 2 + seg.r
            this.cells((seg.ax + seg.bx) / 2, (seg.az + seg.bz) / 2, L, k => { const l = this.roadMap.get(k); if (l) l.push(seg); else this.roadMap.set(k, [seg]) })
        }
    }
    /** Distance to the edge of the nearest road of the map within the neighbouring cells (other streets, not only the race). */
    roadDist(x: number, z: number): number {
        let best = Infinity
        this.cells(x, z, CELL / 2, k => {
            for (const s of this.roadMap.get(k) ?? []) {
                const dx = s.bx - s.ax, dz = s.bz - s.az, u = Math.max(0, Math.min(1, ((x - s.ax) * dx + (z - s.az) * dz) / (dx * dx + dz * dz || 1)))
                best = Math.min(best, Math.hypot(x - s.ax - dx * u, z - s.az - dz * u) - s.r)
            }
        })
        return best
    }

    /** All checks at once for a rectangle. */
    ok(x: number, z: number, ry: number, w: number, d: number, margin = 1.2): boolean {
        return this.offRoad(x, z, ry, w, d, margin) && this.free(x, z, ry, w, d)
    }

    // ---- placing -------------------------------------------------------------------------------------------------------------
    /** Places an asset on the ground when there is room. size overrides the footprint that is reserved. */
    put(name: string, x: number, z: number, ry: number, o: PutOpts & { margin?: number, pad?: number, y?: number, force?: boolean, foot?: [number, number], streets?: boolean } = {}): boolean {
        if (!this.pool.has(name)) return false
        const a = this.pool.asset(name), s = o.s ?? 1, sx = typeof s === 'number' ? s : s[0], sz = typeof s === 'number' ? s : s[2]
        const w = (o.foot?.[0] ?? a.meta.w ?? Math.min(a.size.x, 60)) * sx + (o.pad ?? 0), d = (o.foot?.[1] ?? a.meta.d ?? Math.min(a.size.z, 60)) * sz + (o.pad ?? 0)
        if (!o.force) {
            if (!this.ok(x, z, ry, w, d, o.margin ?? 1.2) || !this.dry(x, z)) return false
            if (o.streets && this.roadDist(x, z) < Math.min(w, d) / 2) return false
        }
        this.reserve(x, z, ry, w, d)
        this.pool.put(name, x, o.y ?? this.groundRect(x, z, ry, w * 0.8, d * 0.8).lo, z, { ...o, ry })
        return true
    }
    /** Beside the road, front to the road. off = distance between the barrier and the front of the asset. */
    beside(name: string, s: number, side: Side, off: number, o: Parameters<Placer['put']>[4] & { turn?: number } = {}): Spot | null {
        if (!this.pool.has(name)) return null
        const a = this.pool.asset(name), k = typeof o.s === 'number' ? o.s : o.s?.[2] ?? 1
        const p = this.spot(s, side, off + (o.foot?.[1] ?? a.meta.d ?? a.size.z) * k / 2), ry = p.ry + (o.turn ?? 0)
        return this.put(name, p.x, p.z, ry, o) ? { ...p, ry } : null
    }
    building(b: BuildingSpec, tint?: string): { w: number, d: number, h: number } {
        this.reserve(b.x, b.z, b.ry, b.w, b.d)
        return stackBuilding(this.pool, b, tint)
    }

    /** Walks along both sides of the road. */
    along(step: number, f: (s: number, side: Side, k: number) => void, o: { from?: number, to?: number, sides?: Side[], stagger?: boolean } = {}) {
        const a = o.from ?? 0, b = o.to ?? this.t.length, sides = o.sides ?? [-1, 1]
        let k = 0
        for (let s = a + step * 0.3; s < b; s += step, k++) for (const side of sides) {
            const at = s + (o.stagger && side > 0 ? step / 2 : 0)
            if (!this.t.bridge[this.t.idxAt(at)]) f(at, side, k)
        }
    }
    /** Random points in a band behind the barriers. density = points per 1000 m2. */
    async scatter(from: number, to: number, density: number, f: (x: number, z: number, d: number, s: number, side: Side) => void, s0 = 0, s1 = this.t.length): Promise<void> {
        const n = Math.round((s1 - s0) * (to - from) * 2 * density / 1000 * (this.high ? 1 : 0.5)), near = { t: null as Track | null, idx: 0, dist: 0, lat: 0, wall: 0 }
        for (let i = 0; i < n; i++) {
            if (i % 32 === 0) await breathe()
            const side: Side = this.rnd() < 0.5 ? -1 : 1, s = this.range(s0, s1), off = from + (to - from) * Math.pow(this.rnd(), 1.35), p = this.spot(s, side, off)
            this.ctx.index.nearest(p.x, p.z, 200, near)
            if (near.t && near.dist - near.wall < from * 0.9) continue
            f(p.x, p.z, off, s, side)
        }
    }
    slope(x: number, z: number, e = 2) { const h = this.ground(x, z); return Math.max(Math.abs(this.ground(x + e, z) - h), Math.abs(this.ground(x, z + e) - h), Math.abs(this.ground(x - e, z) - h), Math.abs(this.ground(x, z - e) - h)) / e }

    /** The place a driver looks at when a corner comes up: straight on behind the outside barrier. */
    sightline(c: Corner, off = 14): { x: number, z: number, y: number, ry: number, s: number } {
        const t = this.t, f = t.frameAt(c.s0 - 10), px = f.pos.x, pz = f.pos.z, tx = f.tan.x, tz = f.tan.z, near = { t: null as Track | null, idx: 0, dist: 0, lat: 0, wall: 0 }
        let d = 20
        for (; d < 260; d += 3) {
            this.ctx.index.nearest(px + tx * d, pz + tz * d, 120, near)
            if (d > 40 && near.t && near.dist > near.wall + off) break
            if (!near.t) break
        }
        const x = px + tx * d, z = pz + tz * d
        return { x, z, y: this.ground(x, z), ry: Math.atan2(-tx, -tz), s: c.s0 }
    }
    lamp(name: string, s: number, side: Side, off: number, tint?: string): Spot | null {
        const p = this.spot(s, side, off)
        if (!this.ctx.index.clear(p.x, p.z, 0.2, 0.3) || !this.free(p.x, p.z, p.ry, 0.5, 0.5) || !this.dry(p.x, p.z, 0.2)) return null
        this.reserve(p.x, p.z, p.ry, 0.6, 0.6)
        this.pool.put(name, p.x, p.y, p.z, { ry: p.ry, accent: tint })
        const m = this.pool.asset(name).meta
        if (this.night) this.ctx.lights.addLamps([{ x: p.x + Math.sin(p.ry) * (m.lz + 1.2), y: this.t.heightAtS(s), z: p.z + Math.cos(p.ry) * (m.lz + 1.2), radius: name === 'lamp_highway' ? 16 : name === 'lamp_classic' ? 9 : 12.5, color: name === 'lamp_highway' ? '#ffc98a' : '#ffb566', intensity: 1 }])
        return p
    }
    glow(x: number, y: number, z: number, radius: number, color = '#ffc07a', intensity = 0.7) { if (this.night) this.ctx.lights.addLamps([{ x, y, z, radius, color, intensity }]) }
}

export function findCorners(t: Track, limit = 1 / 95): Corner[] {
    const out: Corner[] = []
    let i = 0
    while (i < t.n) {
        const c = t.curv[i]
        if (Math.abs(c) < limit) { i++; continue }
        const sg = Math.sign(c); let j = i, ap = i, ang = 0
        while (j < t.n && Math.sign(t.curv[j]) === sg && Math.abs(t.curv[j]) > limit * 0.7) { if (Math.abs(t.curv[j]) > Math.abs(t.curv[ap])) ap = j; ang += Math.abs(t.curv[j]) * t.ds; j++ }
        if (ang > 0.35) out.push({ s0: i * t.ds, s1: j * t.ds, apex: ap * t.ds, out: (sg > 0 ? 1 : -1) as Side, sharp: Math.abs(t.curv[ap]), angle: ang })
        i = j + 1
    }
    return out
}
