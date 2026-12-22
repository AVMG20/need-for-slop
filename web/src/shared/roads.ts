// Turns a handful of authored road nodes into the smooth, evenly spaced points everything else draws and drives on.

export type Vec2 = [number, number]
/** x, z, elevation y (default 0), road width at this point in meters (default: the road's `width`). */
export type TrackPoint = [number, number, number?, number?]
/** x, z, corner radius, elevation y, width */
export type CornerNode = [x: number, z: number, radius?: number, y?: number, width?: number]

const STEP = 12

/** A smooth line plus the way back from authored node numbers (fractions allowed) to point indices. */
export interface Line { points: TrackPoint[], at(node: number): number }

function line(points: TrackPoint[], nodeIndex: number[], closed: boolean): Line {
    const idx = closed ? [...nodeIndex, points.length] : nodeIndex
    return {
        points,
        at(node) {
            const k = Math.max(0, Math.min(idx.length - 1.0001, node)), i = Math.floor(k)
            return idx[i] + (idx[i + 1] - idx[i]) * (k - i)
        },
    }
}

/** Straights joined by circular corners: city streets. */
export function corners(nodes: CornerNode[], closed = false): Line {
    const n = nodes.length, out: TrackPoint[] = [], index: number[] = []
    const last = () => out[out.length - 1]
    const straightTo = (x: number, z: number, y?: number, w?: number) => {
        const a = last()
        if (a) {
            const len = Math.hypot(x - a[0], z - a[1])
            if (len < 1.5) return
            const steps = Math.max(1, Math.round(len / STEP))
            for (let i = 1; i < steps; i++) {
                const u = i / steps
                out.push([a[0] + (x - a[0]) * u, a[1] + (z - a[1]) * u, mix(a[2], y, u), mix(a[3], w, u)])
            }
        }
        out.push([x, z, y, w])
    }
    for (let i = 0; i < n; i++) {
        const [x, z, r = 0, y, w] = nodes[i]
        const p = nodes[(i + n - 1) % n], q = nodes[(i + 1) % n]
        const end = !closed && (i === 0 || i === n - 1)
        const la = Math.hypot(p[0] - x, p[1] - z), lb = Math.hypot(q[0] - x, q[1] - z)
        const ax = (p[0] - x) / la, az = (p[1] - z) / la, bx = (q[0] - x) / lb, bz = (q[1] - z) / lb
        const half = Math.acos(Math.max(-1, Math.min(1, ax * bx + az * bz))) / 2
        if (end || r <= 0 || half > Math.PI / 2 - 0.01) { straightTo(x, z, y, w); index.push(out.length - 1); continue }
        const tan = Math.min(r / Math.tan(half), la * 0.49, lb * 0.49), radius = tan * Math.tan(half)
        const mx = ax + bx, mz = az + bz, ml = Math.hypot(mx, mz), d = radius / Math.sin(half)
        const cx = x + mx / ml * d, cz = z + mz / ml * d
        const a0 = Math.atan2(z + az * tan - cz, x + ax * tan - cx)
        let sweep = Math.atan2(z + bz * tan - cz, x + bx * tan - cx) - a0
        sweep = Math.atan2(Math.sin(sweep), Math.cos(sweep))
        const steps = Math.max(3, Math.ceil(Math.abs(sweep) * radius / STEP))
        straightTo(x + ax * tan, z + az * tan, y, w)
        const first = out.length - 1
        for (let k = 1; k <= steps; k++) out.push([cx + Math.cos(a0 + sweep * k / steps) * radius, cz + Math.sin(a0 + sweep * k / steps) * radius, y, w])
        index.push(first + steps / 2)
    }
    if (closed) {
        const a = out[0]
        straightTo(a[0], a[1], a[2], a[3])
        out.pop()
    }
    return line(out, index, closed)
}

/** A flowing line through every node: country, coast and mountain roads. */
export function flowing(nodes: TrackPoint[], closed = false): Line {
    const n = nodes.length, out: TrackPoint[] = [], index: number[] = []
    const node = (i: number): TrackPoint => {
        if (closed) return nodes[((i % n) + n) % n]
        if (i < 0) return mirror(nodes[0], nodes[1])
        if (i >= n) return mirror(nodes[n - 1], nodes[n - 2])
        return nodes[i]
    }
    for (let i = 0; i < (closed ? n : n - 1); i++) {
        const p = [node(i - 1), node(i), node(i + 1), node(i + 2)]
        const steps = Math.max(1, Math.round(Math.hypot(p[2][0] - p[1][0], p[2][1] - p[1][1]) / STEP))
        index.push(out.length)
        for (let k = 0; k < steps; k++) {
            const u = k / steps, e = u * u * (3 - 2 * u)
            const [x, z] = centripetal(p, u)
            out.push([x, z, mix(p[1][2], p[2][2], e), mix(p[1][3], p[2][3], e)])
        }
    }
    if (!closed) { index.push(out.length); out.push([...nodes[n - 1]]) }
    return line(out, index, closed)
}

const mirror = (a: TrackPoint, b: TrackPoint): TrackPoint => [2 * a[0] - b[0], 2 * a[1] - b[1], a[2], a[3]]
function mix(a: number | undefined, b: number | undefined, u: number): number | undefined {
    return a === undefined ? b : b === undefined ? a : a + (b - a) * u
}

function centripetal(p: TrackPoint[], u: number): Vec2 {
    const t = [0, 0, 0, 0]
    for (let i = 1; i < 4; i++) t[i] = t[i - 1] + Math.max(1e-3, Math.sqrt(Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])))
    const at = t[1] + (t[2] - t[1]) * u
    const between = (a: Vec2, b: Vec2, ta: number, tb: number): Vec2 => {
        const k = (at - ta) / (tb - ta)
        return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]
    }
    const q = p.map(v => [v[0], v[1]] as Vec2)
    const a = between(q[0], q[1], t[0], t[1]), b = between(q[1], q[2], t[1], t[2]), c = between(q[2], q[3], t[2], t[3])
    return between(between(a, b, t[0], t[2]), between(b, c, t[1], t[3]), t[1], t[2])
}

export function inside(poly: readonly (readonly number[])[], x: number, z: number): boolean {
    let hit = false
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
        const a = poly[i], b = poly[j]
        if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) hit = !hit
    }
    return hit
}

export const smoothstep = (a: number, b: number, v: number) => {
    const t = Math.max(0, Math.min(1, (v - a) / (b - a)))
    return t * t * (3 - 2 * t)
}

/** Smooth value noise in -1..1. */
export function noise(x: number, z: number): number {
    const hash = (i: number, j: number) => {
        let h = Math.imul(i, 374761393) + Math.imul(j, 668265263) | 0
        h = Math.imul(h ^ h >>> 13, 1274126177)
        return ((h ^ h >>> 16) >>> 0) / 2147483648 - 1
    }
    const i = Math.floor(x), j = Math.floor(z), u = smoothstep(0, 1, x - i), v = smoothstep(0, 1, z - j)
    return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v
}

export function random(seed: number): () => number {
    let s = seed >>> 0
    return () => {
        s = s + 0x6d2b79f5 | 0
        let t = Math.imul(s ^ s >>> 15, 1 | s)
        t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t
        return ((t ^ t >>> 14) >>> 0) / 4294967296
    }
}
