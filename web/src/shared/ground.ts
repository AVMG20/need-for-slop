// Height of the ground everywhere on the map: gentle shapes, district detail, coast, and roads cut into it.
import { inside, noise, smoothstep } from './roads'
import { COASTS, detailHeight, DISTRICTS, gentleHeight, ROADS, STREAMS, WORLD_HALF, type District, type DistrictKind } from './worldData'

const CELL = 15, HALF = WORLD_HALF + 300, N = Math.round(HALF * 2 / CELL) + 1
let grid: Float32Array | null = null

/** Kinds of country, in cover order; each fades into the next over a few hundred meters instead of stopping at a border. */
export const COUNTRY = ['island', 'canyon', 'mountain', 'desert', 'forest', 'hills', 'coast'] as const satisfies DistrictKind[]
export type Country = typeof COUNTRY[number]
const FADE: Record<Country, number> = { island: 60, canyon: 260, mountain: 300, desert: 520, forest: 420, hills: 420, coast: 300 }
let cover: Record<Country, Float32Array> | null = null

/** Signed distance to a polygon's edge for every cell, positive inside; exact enough for soft borders and beaches. */
function depthIn(poly: readonly (readonly number[])[]): Float32Array {
    const d = new Float32Array(N * N), inner = new Uint8Array(N * N)
    for (let j = 0; j < N; j++) {
        const z = j * CELL - HALF, xs: number[] = []
        for (let i = 0, k = poly.length - 1; i < poly.length; k = i++) {
            const a = poly[i], b = poly[k]
            if ((a[1] > z) !== (b[1] > z)) xs.push((b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0])
        }
        xs.sort((a, b) => a - b)
        for (let i = 0; i + 1 < xs.length; i += 2) {
            const from = Math.max(0, Math.ceil((xs[i] + HALF) / CELL)), to = Math.min(N - 1, Math.floor((xs[i + 1] + HALF) / CELL))
            for (let k = from; k <= to; k++) inner[j * N + k] = 1
        }
    }
    for (let c = 0; c < d.length; c++) {
        const k = c % N, v = inner[c]
        d[c] = (k && inner[c - 1] !== v) || (k < N - 1 && inner[c + 1] !== v) || (c >= N && inner[c - N] !== v) || (c < N * (N - 1) && inner[c + N] !== v) ? CELL / 2 : 1e6
    }
    const D = CELL * Math.SQRT2
    for (let j = 1; j < N; j++) for (let k = 1; k < N - 1; k++) {
        const c = j * N + k
        d[c] = Math.min(d[c], d[c - 1] + CELL, d[c - N] + CELL, d[c - N - 1] + D, d[c - N + 1] + D)
    }
    for (let j = N - 2; j >= 0; j--) for (let k = N - 2; k > 0; k--) {
        const c = j * N + k
        d[c] = Math.min(d[c], d[c + 1] + CELL, d[c + N] + CELL, d[c + N + 1] + D, d[c + N - 1] + D)
    }
    for (let c = 0; c < d.length; c++) if (!inner[c]) d[c] = -d[c]
    return d
}

function buildCover(): Record<Country, Float32Array> {
    const out = {} as Record<Country, Float32Array>
    for (const kind of COUNTRY) {
        const w = out[kind] = new Float32Array(N * N), fade = FADE[kind]
        for (const d of DISTRICTS) if (d.kind === kind) {
            const depth = depthIn(d.poly)
            for (let c = 0; c < w.length; c++) {
                if (depth[c] < -fade) continue
                if (depth[c] > fade * 1.1) { w[c] = 1; continue }
                const x = c % N * CELL - HALF, z = Math.floor(c / N) * CELL - HALF
                const t = depth[c] / fade + noise(x / 170, z / 170) * 0.4 + noise(x / 60, z / 60) * 0.12
                w[c] = Math.max(w[c], smoothstep(-0.45, 0.55, t))
            }
        }
    }
    return out
}

function sample(g: Float32Array, x: number, z: number): number {
    const u = Math.max(0, Math.min(N - 1.001, (x + HALF) / CELL)), v = Math.max(0, Math.min(N - 1.001, (z + HALF) / CELL))
    const i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, c = j * N + i
    return (g[c] * (1 - a) + g[c + 1] * a) * (1 - b) + (g[c + N] * (1 - a) + g[c + N + 1] * a) * b
}

/** How much of each kind of country is at a place (0..1 each, they may overlap); nothing means green lowland. */
export function countryAt(x: number, z: number): Record<Country, number> {
    cover ??= buildCover()
    const out = {} as Record<Country, number>
    for (const k of COUNTRY) out[k] = sample(cover[k], x, z)
    return out
}

const boxes = new Map<District, [number, number, number, number]>()
export function districtAt(x: number, z: number): District | null {
    for (const d of DISTRICTS) {
        let b = boxes.get(d)
        if (!b) {
            const xs = d.poly.map(p => p[0]), zs = d.poly.map(p => p[1])
            boxes.set(d, b = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)])
        }
        if (x > b[0] && x < b[1] && z > b[2] && z < b[3] && inside(d.poly, x, z)) return d
    }
    return null
}

/** Calls f for every grid cell within `r` of the segments of a line, with the distance to the nearest one. */
function around(line: readonly (readonly number[])[], r: number, f: (cell: number, dist: number, y: number, i: number) => void, skip: (i: number) => boolean = () => false) {
    for (let i = 0; i < line.length - 1; i++) {
        if (skip(i)) continue
        const a = line[i], b = line[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1
        const lo = (v: number) => Math.max(0, Math.ceil((v - r + HALF) / CELL)), hi = (v: number) => Math.min(N - 1, Math.floor((v + r + HALF) / CELL))
        for (let j = lo(Math.min(a[1], b[1])); j <= hi(Math.max(a[1], b[1])); j++) for (let k = lo(Math.min(a[0], b[0])); k <= hi(Math.max(a[0], b[0])); k++) {
            const x = k * CELL - HALF, z = j * CELL - HALF
            const u = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2))
            const d = Math.hypot(a[0] + dx * u - x, a[1] + dz * u - z)
            if (d < r) f(j * N + k, d, (a[2] ?? 0) + ((b[2] ?? 0) - (a[2] ?? 0)) * u, i)
        }
    }
}

const FLAT = new Set<DistrictKind>(['city', 'port', 'industrial', 'airport', 'suburb'])

function build(): Float32Array {
    cover ??= buildCover()
    const h = new Float32Array(N * N), coast = depthIn(COASTS[0]), near = new Float32Array(N * N).fill(1e9)
    const sum = new Float32Array(N * N), weight = new Float32Array(N * N)
    for (const poly of COASTS.slice(1)) depthIn(poly).forEach((d, c) => { if (d > coast[c]) coast[c] = d })
    const REACH = 170
    for (const r of ROADS) around(r.points, REACH, (c, d, y) => {
        const w = (1 - d / REACH) ** 2 / (d * d + 60)
        sum[c] += y * w; weight[c] += w
        near[c] = Math.min(near[c], Math.max(0, d - r.width / 2))
    }, r.bridges && (i => r.bridges!.some(([a, b]) => i >= a && i < b)))
    for (let j = 0; j < N; j++) for (let k = 0; k < N; k++) {
        const c = j * N + k, x = k * CELL - HALF, z = j * CELL - HALF
        if (coast[c] < 0) { h[c] = -1.5 - Math.min(22, -coast[c] * 0.16); continue }
        const kind = districtAt(x, z)?.kind
        const steep = kind === 'canyon' || kind === 'mountain'
        let y = gentleHeight(x, z)
        // seen from the road, the land rises from the verge instead of from sea level
        const cut = smoothstep(steep ? 8 : 14, steep ? 58 : 130, near[c])
        if (weight[c] > 0) { const road = sum[c] / weight[c]; y = road + (y - road) * smoothstep(20, REACH, near[c]) }
        // countryside detail, faded between neighbours; built-up districts stay flat
        let detail = detailHeight(x, z, undefined)
        for (const q of COUNTRY) if (cover![q][c] > 0) detail += (detailHeight(x, z, q) - detail) * cover![q][c]
        if (kind && (FLAT.has(kind) || kind === 'island')) detail = detailHeight(x, z, kind)
        y += detail * cut
        // down to the beach; harbour walls drop straight into the water, the islands end in cliffs
        const beach = kind === 'port' ? 1 : smoothstep(0, kind === 'island' ? 30 : 90, coast[c])
        h[c] = Math.max(weight[c] > 0 && near[c] < 20 ? 1.5 : 0.6, 0.6 + (y - 0.6) * beach)
    }
    // streams cut their own valley, except where a road crosses on a dam
    for (const s of STREAMS) around(s.points, 130, (c, d, y, i) => {
        const out = d - s.points[i][3] / 2, bank = out < 10 ? y - 2.6 : y - 2.6 + (out - 10) * 0.42 + ((out - 10) / 26) ** 2 * 5
        h[c] = Math.min(h[c], h[c] + (Math.max(bank, y - 2.6) - h[c]) * smoothstep(2, 20, near[c]))
    })
    return h
}

/** Ground height in meters; the sea is at 0, below it is sea floor. */
export function heightAt(x: number, z: number): number {
    grid ??= build()
    return sample(grid, x, z)
}
