// Small helpers to build geometry along a track.
import * as THREE from 'three'
import type { Track } from '../track'

/** Growing vertex buffers with named float attributes. */
export class Geo {
    private data: Record<string, { size: number, a: number[] }>
    private idx: number[] = []
    n = 0
    constructor(attrs: Record<string, number>) {
        this.data = {}
        for (const k in attrs) this.data[k] = { size: attrs[k], a: [] }
    }
    /** Pushes one vertex: values in the order the attributes were declared. */
    v(...vals: number[]): number {
        let o = 0
        for (const k in this.data) { const d = this.data[k]; for (let i = 0; i < d.size; i++) d.a.push(vals[o++]) }
        return this.n++
    }
    tri(a: number, b: number, c: number) { this.idx.push(a, b, c) }
    quad(a: number, b: number, c: number, d: number) { this.idx.push(a, b, c, a, c, d) }
    get empty() { return this.idx.length === 0 }
    build(): THREE.BufferGeometry {
        const g = new THREE.BufferGeometry()
        for (const k in this.data) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(this.data[k].a), this.data[k].size))
        g.setIndex(this.n > 65535 ? new THREE.BufferAttribute(new Uint32Array(this.idx), 1) : new THREE.BufferAttribute(new Uint16Array(this.idx), 1))
        g.computeBoundingSphere()
        return g
    }
}

/** A run of samples of one track (main line or shortcut). */
export interface Part { t: Track, i0: number, i1: number, branch: boolean }

export function parts(track: Track): Part[] {
    return [{ t: track, i0: 0, i1: track.n, branch: false }, ...track.branches.map(b => ({ t: b.track, i0: Math.floor(b.bFrom / b.track.ds), i1: Math.ceil(b.bTo / b.track.ds), branch: true }))]
}

/** Shortcuts on a bridge are timber jetties. */
export const isJetty = (p: Part) => p.branch && p.t.bridge.includes(1)

/** Position on the track plane, interpolated between samples. */
export function at(t: Track, s: number, lat: number, up = 0, out = new THREE.Vector3()): THREE.Vector3 {
    s = t.wrapS(s)
    const f = s / t.ds
    let i = Math.floor(f); if (i >= t.n) i = t.n - 1
    const u = f - i, j = i + 1, m = (a: Float32Array) => a[i] + (a[j] - a[i]) * u
    return out.set(m(t.px) + m(t.rx) * lat, m(t.py) + up, m(t.pz) + m(t.rz) * lat)
}

const lineCache = new WeakMap<Track, { line: Float32Array, brake: Float32Array }>()
/**
 * The line a fast driver takes (lateral offset per sample, + = right) and how hard he brakes (0..1). Used to paint rubber on
 * the road. Found by pulling a rubber band tight between the road edges.
 */
export function racingLine(t: Track): { line: Float32Array, brake: Float32Array } {
    const c = lineCache.get(t)
    if (c) return c
    const n = t.n, o = new Float32Array(n + 1), K = 4
    for (let it = 0; it < 260; it++) {
        const k = it < 120 ? K * 3 : it < 200 ? K * 2 : K
        for (let i = 0; i <= n; i++) {
            const a = t.wrapIdx(i - k), b = t.wrapIdx(i + k)
            if (a === i || b === i) continue
            const mx = (t.px[a] + t.rx[a] * o[a] + t.px[b] + t.rx[b] * o[b]) / 2 - t.px[i], mz = (t.pz[a] + t.rz[a] * o[a] + t.pz[b] + t.rz[b] * o[b]) / 2 - t.pz[i]
            const lim = Math.max(0, t.hw[i] - 1.6)
            const want = Math.max(-lim, Math.min(lim, mx * t.rx[i] + mz * t.rz[i]))
            o[i] += (want - o[i]) * 0.6
        }
    }
    // speed profile from the curvature of that line, then brake where it drops
    const sp = new Float32Array(n + 1), brake = new Float32Array(n + 1)
    for (let i = 0; i <= n; i++) {
        const a = t.wrapIdx(i - 3), b = t.wrapIdx(i + 3)
        const p = (j: number): [number, number] => [t.px[j] + t.rx[j] * o[j], t.pz[j] + t.rz[j] * o[j]]
        const [ax, az] = p(a), [mx, mz] = p(i), [bx, bz] = p(b)
        const h1 = Math.atan2(mx - ax, mz - az), h2 = Math.atan2(bx - mx, bz - mz)
        let d = h2 - h1; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2
        sp[i] = Math.min(75, Math.sqrt(13 / Math.max(1e-4, Math.abs(d) / (3 * t.ds))))
    }
    for (let pass = 0; pass < (t.closed ? 2 : 1); pass++) for (let i = n - 1; i >= 0; i--) {
        const lim = Math.sqrt(sp[i + 1] * sp[i + 1] + 2 * 11 * t.ds)
        if (sp[i] > lim) { sp[i] = lim; brake[i] = 1 }
    }
    for (let i = 1; i <= n; i++) { const lim = Math.sqrt(sp[i - 1] * sp[i - 1] + 2 * 6 * t.ds); if (sp[i] > lim) sp[i] = lim }
    const sm = brake.slice()
    for (let i = 0; i <= n; i++) { let s = 0; for (let k = -5; k <= 5; k++) s += sm[t.wrapIdx(i + k)]; brake[i] = s / 11 }
    const r = { line: o, brake }
    lineCache.set(t, r)
    return r
}

let since = 0
/** Call between pieces of heavy building work: gives the page a turn when this turn has lasted long enough. */
export async function breathe(): Promise<void> {
    if (performance.now() - since < 10) return
    await new Promise<void>(r => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); r() }; c.port2.postMessage(0) })
    since = performance.now()
}
