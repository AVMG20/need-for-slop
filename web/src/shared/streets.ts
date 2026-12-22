// The city's street network: downtown's grid runs on in every direction, bends with the land, opens up into larger blocks
// and thins out towards the countryside, so the whole city is one fabric instead of separate patches.
import { flowing, inside, noise, smoothstep, type Vec2 } from './roads'

export interface Street { id: string, avenue: boolean, line: Vec2[] }
/** A block without buildings. */
export interface Green { x: number, z: number, w: number, d: number, rot: number }
export interface Obstacles {
    /** Lines the network may cross but not run along, with their width. */
    roads: { line: readonly (readonly number[])[], width: number, highway: boolean }[]
    /** Places without city streets. */
    closed: Vec2[][]
    land: Vec2[]
}

/** Grid lines in downtown's own coordinates; the first and last downtown line frame the regular part. */
const U = [-1240, -1085, -930, -780, -630, -480, -330, -180, -30, 120, 270, 420, 570, 720, 875, 1030, 1190, 1350, 1510, 1670, 1830, 1990]
const V = [-1240, -1090, -940, -800, -660, -540, -420, -300, -180, -60, 60, 180, 300, 420, 540, 670, 800, 940, 1080, 1220, 1370, 1520, 1670, 1820, 1970]
const CORE = { u0: -780, u1: 720, v0: -660, v1: 540 }
const AVENUE_U = [-930, -330, 120, 570, 1190, 1670], AVENUE_V = [-940, -180, 180, 800, 1220, 1670]

const chance = (i: number, j: number, salt: number) => (Math.abs(Math.sin(i * 127.1 + j * 311.7 + salt * 74.7) * 43758.5453)) % 1

/** How urban a place is: above 0 there are streets, 1 is the centre. */
export function urban(x: number, z: number): number {
    const blob = (cx: number, cz: number, rx: number, rz: number) => 1 - Math.hypot((x - cx) / rx, (z - cz) / rz)
    const reach = Math.max(blob(20, -80, 1230, 960), blob(1330, 60, 820, 1130), blob(-160, 1330, 1080, 880), blob(980, 640, 900, 760), blob(-1000, 330, 560, 560))
    return Math.min(1, reach * 1.25 + noise(x / 330 + 3, z / 330) * 0.16 + noise(x / 120, z / 120 + 8) * 0.07)
}

export function cityStreets(place: (p: Vec2) => Vec2, o: Obstacles): { streets: Street[], greens: Green[] } {
    const node = (u: number, v: number): Vec2 => {
        const out = Math.hypot(Math.max(CORE.u0 - u, 0, u - CORE.u1), Math.max(CORE.v0 - v, 0, v - CORE.v1))
        const s = smoothstep(0, 620, out), [x, z] = place([u, v])
        return [x + s * (120 * Math.sin(z / 420 + 0.6) + 50 * Math.sin(x / 260)), z + s * (105 * Math.sin(x / 430 + 1.1) + 45 * Math.sin((x + z) / 310))]
    }
    const core = (i: number, j: number) => U[i] >= CORE.u0 && U[i] <= CORE.u1 && V[j] >= CORE.v0 && V[j] <= CORE.v1

    const keep = (i: number, j: number, along: 0 | 1): boolean => {
        const i2 = i + (along ? 0 : 1), j2 = j + (along ? 1 : 0)
        if (core(i, j) && core(i2, j2)) return true
        const a = node(U[i], V[j]), b = node(U[i2], V[j2]), avenue = along ? AVENUE_U.includes(U[i]) : AVENUE_V.includes(V[j])
        const mid: Vec2 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], level = urban(mid[0], mid[1])
        if (level < (avenue ? -0.02 : 0.03)) return false
        // blocks merge further out
        if (!avenue && chance(i, j, along) < 0.42 - level * 0.75) return false
        let beside = 0
        for (let k = 0; k <= 8; k++) {
            const x = a[0] + (b[0] - a[0]) * k / 8, z = a[1] + (b[1] - a[1]) * k / 8
            if (!inside(o.land, x, z) || o.closed.some(p => inside(p, x, z))) return false
            for (const r of o.roads) {
                const d = distance(r.line, x, z)
                if (r.highway && !avenue && d < r.width / 2 + 10) return false
                if (d < r.width / 2 + 26) { beside++; break }
            }
        }
        return beside < 5
    }

    const across = V.map((_, j) => U.map((_, i) => i + 1 < U.length && keep(i, j, 0)))
    const down = V.map((_, j) => U.map((_, i) => j + 1 < V.length && keep(i, j, 1)))
    connectedOnly(across, down)

    const streets: Street[] = []
    const trace = (id: string, avenue: boolean, count: number, used: (k: number) => boolean, at: (k: number) => Vec2) => {
        let run: Vec2[] = []
        for (let k = 0; k < count; k++) {
            if (k && used(k - 1)) run.push(at(k))
            else { if (run.length > 1) streets.push({ id: `${id}-${k}`, avenue, line: run }); run = [at(k)] }
        }
        if (run.length > 1) streets.push({ id, avenue, line: run })
    }
    V.forEach((v, j) => trace('city-v' + j, AVENUE_V.includes(v), U.length, k => across[j][k], k => node(U[k], v)))
    U.forEach((u, i) => trace('city-u' + i, AVENUE_U.includes(u), V.length, k => down[k][i], k => node(u, V[k])))

    const greens: Green[] = []
    for (let j = 0; j + 1 < V.length; j++) for (let i = 0; i + 1 < U.length; i++) {
        if (!across[j][i] || !across[j + 1][i] || !down[j][i] || !down[j][i + 1] || chance(i, j, 5) > (core(i, j) ? 0.03 : 0.12)) continue
        const p = [node(U[i], V[j]), node(U[i + 1], V[j]), node(U[i + 1], V[j + 1]), node(U[i], V[j + 1])]
        const x = p.reduce((s, q) => s + q[0], 0) / 4, z = p.reduce((s, q) => s + q[1], 0) / 4
        const w = Math.hypot(p[1][0] - p[0][0], p[1][1] - p[0][1]), d = Math.hypot(p[3][0] - p[0][0], p[3][1] - p[0][1])
        greens.push({ x, z, w: w - 46, d: d - 46, rot: -Math.atan2(p[1][1] - p[0][1], p[1][0] - p[0][0]) })
    }
    return { streets: streets.map(s => ({ ...s, line: flowing(s.line).points.map(p => [p[0], p[1]] as Vec2) })), greens }
}

function distance(line: readonly (readonly number[])[], x: number, z: number): number {
    let best = Infinity
    for (let i = 0; i < line.length - 1; i++) {
        const a = line[i], b = line[i + 1]
        if (Math.abs(a[0] - x) > 120 || Math.abs(a[1] - z) > 120) continue
        const dx = b[0] - a[0], dz = b[1] - a[1], u = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)))
        best = Math.min(best, Math.hypot(a[0] + dx * u - x, a[1] + dz * u - z))
    }
    return best
}

/** Removes streets that hang loose from the city. */
function connectedOnly(across: boolean[][], down: boolean[][]) {
    const n = U.length, seen = new Set<number>(), start = V.indexOf(-60) * n + U.indexOf(-30), queue = [start]
    seen.add(start)
    while (queue.length) {
        const c = queue.pop()!, i = c % n, j = (c - i) / n
        const go = (ok: boolean | undefined, k: number) => { if (ok && !seen.has(k)) { seen.add(k); queue.push(k) } }
        go(across[j][i], c + 1); go(i > 0 && across[j][i - 1], c - 1); go(down[j][i], c + n); go(j > 0 && down[j - 1][i], c - n)
    }
    for (let j = 0; j < V.length; j++) for (let i = 0; i < n; i++) if (!seen.has(j * n + i)) across[j][i] = down[j][i] = false
}
