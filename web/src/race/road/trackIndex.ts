// Spatial hash over all driven road samples (main line and shortcuts): fast "how far is the nearest road" for scenery placement
// and terrain.
import type { Track } from '../track'

export interface Nearest {
    /** track the nearest sample belongs to (main or a branch); null when nothing within range */
    t: Track | null
    idx: number
    dist: number
    /** signed lateral offset (+ = right of that track's driving direction) */
    lat: number
    /** barrier offset on that side at the sample */
    wall: number
}
interface Entry { t: Track, i: number }
/** Points of the other streets near the track: x, z, surface height, half width. */
export interface SidePoint { x: number, z: number, y: number, hw: number, run: object }

export class TrackIndex {
    readonly tracks: Track[]
    private map = new Map<number, Entry[]>()
    constructor(readonly track: Track, readonly cell = 40) {
        this.tracks = [track, ...track.branches.map(b => b.track)]
        this.add(track, 0, track.n)
        for (const b of track.branches) this.add(b.track, Math.floor(b.bFrom / b.track.ds), Math.ceil(b.bTo / b.track.ds))
    }
    private add(t: Track, i0: number, i1: number) {
        const c = this.cell
        for (let i = Math.max(0, i0); i <= Math.min(t.n, i1); i++) {
            const k = this.key(Math.floor(t.px[i] / c), Math.floor(t.pz[i] / c))
            const a = this.map.get(k)
            if (a) a.push({ t, i }); else this.map.set(k, [{ t, i }])
        }
    }
    private key(cx: number, cz: number) { return (cx + 4096) * 8192 + (cz + 4096) }

    /** Nearest centreline sample within `maxR` (else t = null, dist = Infinity). `skip` ignores one track. */
    nearest(x: number, z: number, maxR = 200, out: Nearest = { t: null, idx: -1, dist: Infinity, lat: 0, wall: 0 }, skip: Track | null = null): Nearest {
        const c = this.cell, r = Math.ceil(maxR / c), cx = Math.floor(x / c), cz = Math.floor(z / c)
        let best: Entry | null = null, bd = maxR * maxR
        // rings from the inside out, so most queries stop early
        for (let ring = 0; ring <= r; ring++) {
            if (best && (ring - 1) * c > Math.sqrt(bd)) break
            for (let dz = -ring; dz <= ring; dz++) for (let dx = -ring; dx <= ring; dx += Math.abs(dz) === ring ? 1 : Math.max(1, ring * 2)) {
                const a = this.map.get(this.key(cx + dx, cz + dz))
                if (!a) continue
                for (const e of a) {
                    if (e.t === skip) continue
                    const ex = e.t.px[e.i] - x, ez = e.t.pz[e.i] - z, d = ex * ex + ez * ez
                    if (d < bd) { bd = d; best = e }
                }
            }
        }
        if (!best) { out.t = null; out.idx = -1; out.dist = Infinity; out.lat = 0; out.wall = 0; return out }
        const t = best.t, i = best.i, dist = Math.sqrt(bd)
        out.t = t; out.idx = i
        out.lat = (x - t.px[i]) * t.rx[i] + (z - t.pz[i]) * t.rz[i]
        out.dist = Math.min(dist, Math.max(Math.abs(out.lat), dist - t.ds))
        out.wall = out.lat < 0 ? t.wallL[i] : t.wallR[i]
        return out
    }

    private sides = new Map<number, SidePoint[]>()
    addSide(points: SidePoint[]) {
        for (const p of points) {
            const k = this.key(Math.floor(p.x / 24), Math.floor(p.z / 24)), a = this.sides.get(k)
            if (a) a.push(p); else this.sides.set(k, [p])
        }
    }
    /** The closed side street whose edge is within `margin` of (x, z), if any. `skip` ignores one street. */
    sideAt(x: number, z: number, margin: number, skip: object | null = null): { p: SidePoint, d: number } | null {
        if (!this.sides.size) return null
        const cx = Math.floor(x / 24), cz = Math.floor(z / 24), r = Math.ceil((margin + 14) / 24)
        let best: SidePoint | null = null, bd = margin
        for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) for (const p of this.sides.get(this.key(cx + i, cz + j)) ?? []) {
            if (p.run === skip) continue
            const d = Math.hypot(p.x - x, p.z - z) - p.hw
            if (d < bd) { bd = d; best = p }
        }
        return best && { p: best, d: bd }
    }

    private tmp: Nearest = { t: null, idx: -1, dist: Infinity, lat: 0, wall: 0 }
    /** On the driven corridor (road up to the barrier, plus a margin)? */
    onTrack(x: number, z: number, margin: number): boolean {
        const n = this.nearest(x, z, 60, this.tmp)
        return n.t !== null && n.dist < n.wall + margin
    }
    /** True when a disc of radius r at (x, z) stays clear of every road (side streets too) by `margin` beyond its barriers. */
    clear(x: number, z: number, r: number, margin = 1): boolean {
        const n = this.nearest(x, z, this.track.wallOffset + 10 + margin + r, this.tmp)
        // a run-off begins and ends with a step in the barrier: count the wider side of it
        let wall = n.wall
        if (n.t) { const t = n.t, w = n.lat < 0 ? t.wallL : t.wallR, k = Math.ceil((4 + r) / t.ds); for (let i = Math.max(0, n.idx - k); i <= Math.min(t.n, n.idx + k); i++) if (w[i] > wall) wall = w[i] }
        return (!n.t || n.dist > wall + margin + r) && !this.sideAt(x, z, r + margin)
    }
}
