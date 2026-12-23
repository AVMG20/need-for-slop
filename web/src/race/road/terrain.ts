// The ground around the road: cel-painted by district and slope, finer near the track, with ledges and flat facets on cliffs.
import * as THREE from 'three'
import { toonMaterial } from '../look'
import { breathe, Geo } from './geo'
import { COUNTRY, countryAt, districtAt, heightAt as mapHeight, urban, type DistrictKind } from '../../shared/world'
import type { TrackIndex, Nearest } from './trackIndex'
import { CURB, SIDEWALK, SIDEWALK_START } from './style'

/** Ground paint of one kind of district. */
export interface Biome {
    a: string
    b: string
    /** cliff colours: three strata */
    rock: [string, string, string]
    /** paved with slabs */
    paved: number
    /** cut cliffs into ledges, 0..1 */
    ledges: number
    /** beaches below this height */
    sand: string
    /** pale tops above this height (m) */
    snow?: number
}

export const BIOMES: Record<DistrictKind, Biome> = {
    city: { a: '#a7a6ad', b: '#9c9ba4', rock: ['#8f8d92', '#a19e9f', '#7f7d86'], paved: 1, ledges: 0, sand: '#dcc79c' },
    port: { a: '#a49f98', b: '#98938e', rock: ['#8f8b86', '#a39e96', '#7d7a78'], paved: 1, ledges: 0, sand: '#d3c19c' },
    industrial: { a: '#ad9a80', b: '#9f8b72', rock: ['#9a7f66', '#b1967a', '#85705d'], paved: 0.45, ledges: 0, sand: '#d3b98f' },
    airport: { a: '#9fae72', b: '#8fa064', rock: ['#8f8d82', '#a5a296', '#7a786f'], paved: 0, ledges: 0, sand: '#d9c594' },
    suburb: { a: '#97b765', b: '#86a759', rock: ['#a59a86', '#b9ad96', '#8d8474'], paved: 0, ledges: 0.2, sand: '#e6d3a2' },
    hills: { a: '#a0b566', b: '#8ea558', rock: ['#a3937c', '#b9a78c', '#877a69'], paved: 0, ledges: 0.5, sand: '#e2ce9c' },
    canyon: { a: '#d9a06f', b: '#c98d5c', rock: ['#c0714c', '#dda577', '#a35a42'], paved: 0, ledges: 1, sand: '#e5b67c' },
    desert: { a: '#e3b476', b: '#d6a263', rock: ['#c97f50', '#e2ad76', '#a96744'], paved: 0, ledges: 0.8, sand: '#ecca92' },
    mountain: { a: '#6f9a5a', b: '#5f8a50', rock: ['#8a8c94', '#a5a6a9', '#70727d'], paved: 0, ledges: 0.7, sand: '#cbbb95', snow: 240 },
    forest: { a: '#6d9c52', b: '#5b8a48', rock: ['#8c8478', '#a19888', '#746d65'], paved: 0, ledges: 0.4, sand: '#d2c296' },
    island: { a: '#93a45c', b: '#9a7f86', rock: ['#77757f', '#928e94', '#5f5e6b'], paved: 0, ledges: 0.55, sand: '#cdbb9b' },
    coast: { a: '#a9b96c', b: '#95a95d', rock: ['#c9ab82', '#dfc59b', '#ab8d6c'], paved: 0, ledges: 0.5, sand: '#ecd7a2' },
}

export interface TerrainInput {
    index: TrackIndex
    land: Land
    /** world is a square of this half size; outside it the ground sinks into the sea */
    half: number
    sidewalk: boolean
    /** direction of the street grid, radians */
    grid: number
    quality: 'low' | 'high'
    waterY: number
}

export interface Terrain {
    objects: THREE.Object3D[]
    /** rendered ground height beside the road */
    heightAt: (x: number, z: number) => number
}

/** What the terrain needs from the map, precomputed on its 15 m grid. */
export interface Land {
    /** ground height through a cubic spline: rounded hills instead of creased squares */
    height(x: number, z: number): number
    /** 0..1, how much rock is cut into ledges */
    ledges(x: number, z: number): number
}
const C = 15, HALF = 3300, N = HALF * 2 / C + 1
let land: Land | null = null
export async function readLand(): Promise<Land> {
    if (land) return land
    // the map builds its own grids on first use; ask for them in separate turns
    countryAt(0, 0); await breathe(); mapHeight(0, 0); await breathe()
    const g = new Float32Array(N * N), l = new Float32Array(N * N)
    for (let j = 0; j < N; j++) {
        if (j % 40 === 0) await breathe()
        for (let i = 0; i < N; i++) {
            const x = i * C - HALF, z = j * C - HALF, c = countryAt(x, z)
            g[j * N + i] = mapHeight(x, z)
            let v = 0
            for (let k = COUNTRY.length - 1; k >= 0; k--) v += (BIOMES[COUNTRY[k]].ledges - v) * c[COUNTRY[k]]
            l[j * N + i] = urban(x, z) > 0 ? 0 : v
        }
    }
    const w = (t: number, k: number) => k === 0 ? (1 - t) ** 3 / 6 : k === 1 ? (3 * t ** 3 - 6 * t * t + 4) / 6 : k === 2 ? (-3 * t ** 3 + 3 * t * t + 3 * t + 1) / 6 : t ** 3 / 6
    const cell = (v: number) => Math.max(1, Math.min(N - 3.001, (v + HALF) / C))
    return land = {
        height(x, z) {
            const u = cell(x), v = cell(z), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j
            const w0 = w(a, 0), w1 = w(a, 1), w2 = w(a, 2), w3 = w(a, 3)
            let h = 0
            for (let k = 0; k < 4; k++) { const c = (j + k - 1) * N + i; h += (g[c - 1] * w0 + g[c] * w1 + g[c + 1] * w2 + g[c + 2] * w3) * w(b, k) }
            return h
        },
        ledges(x, z) {
            const u = cell(x), v = cell(z), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, c = j * N + i
            return (l[c] * (1 - a) + l[c + 1] * a) * (1 - b) + (l[c + N] * (1 - a) + l[c + N + 1] * a) * b
        },
    }
}

const PAINT = ['a', 'b', 'r0', 'r1', 'r2', 'sand'] as const
/** Biome colours in linear light, 18 numbers in the order of PAINT. */
const colors = new Map<DistrictKind, number[]>()
function paintOf(kind: DistrictKind): number[] {
    let p = colors.get(kind)
    if (!p) {
        const b = BIOMES[kind], c = new THREE.Color()
        p = [b.a, b.b, ...b.rock, b.sand].flatMap(s => c.set(s).toArray())
        colors.set(kind, p)
    }
    return p
}
/** Ground paint at a place: the kinds of country laid over green lowland, paved where the city is. Writes PAINT + paved, ledges, snow line. */
function groundPaint(x: number, z: number, ledges: number, out: number[]): number[] {
    const n = PAINT.length * 3, base = paintOf('suburb'), cover = countryAt(x, z)
    for (let i = 0; i < n; i++) out[i] = base[i]
    const over = (kind: DistrictKind, w: number) => { if (w > 0) { const p = paintOf(kind); for (let i = 0; i < n; i++) out[i] += (p[i] - out[i]) * w } }
    let snow = 1e4
    for (let k = COUNTRY.length - 1; k >= 0; k--) { const kind = COUNTRY[k]; over(kind, cover[kind]); if (cover[kind] > 0.3) snow = BIOMES[kind].snow ?? 1e4 }
    const d = districtAt(x, z)?.kind, town = Math.max(0, Math.min(1, urban(x, z) * 3.2))
    const built = d === 'city' || d === 'port' || d === 'industrial' ? d : null
    const paved = built ? BIOMES[built].paved : d === 'suburb' ? 0.32 * town : town
    // the paving shader picks plots by this value, so only the colour of paved ground is laid over here
    if (paved > 0.02) over(built ?? 'city', smooth(0.1, 0.4, paved))
    out[n] = paved; out[n + 1] = ledges; out[n + 2] = snow
    return out
}

export async function buildTerrain(o: TerrainInput): Promise<Terrain> {
    const { index } = o
    const near: Nearest = { t: null, idx: -1, dist: Infinity, lat: 0, wall: 0 }
    const REACH = 90
    /** Ground that meets the road: just below it between the barriers, blending into the natural height. */
    const shaped = (x: number, z: number, forMesh: boolean): number => {
        let h = o.land.height(x, z)
        const sd = index.sideAt(x, z, 14)
        if (sd) h = sd.p.y - 0.4 + (h - sd.p.y + 0.4) * smooth(2.5, 14, sd.d)
        const n = index.nearest(x, z, REACH, near)
        const lg = o.land.ledges(x, z)
        if (lg > 0) {
            // rock breaks into ledges: steep risers, sloping shelves, wandering along the hill
            const wob = Math.sin(x * 0.021 + z * 0.013) * 2.4 + Math.sin(z * 0.043 - x * 0.031) * 1.3 + Math.sin(x * 0.11 + z * 0.09) * 0.5
            const STEP = 8.5, q = (h + wob) / STEP, i = Math.floor(q), f = q - i
            const far = n.t ? smooth(12, 40, n.dist - n.wall) : 1
            h += (((i + f * 0.28 + 0.72 * smooth(0.52, 0.86, f)) * STEP - wob) - h) * lg * 0.8 * far
        }
        if (!n.t) return h
        const d = n.dist - n.wall, t = n.t
        const road = t.py[n.idx]
        const base = forMesh ? road - (d < 1.2 ? 0.45 : 0.12) : road - 0.1
        if (t.gap[n.idx] && d < 14) return Math.min(h, road - 13)
        if (t.bridge[n.idx]) return d < 3 ? Math.min(h, road - 0.8) : h
        const k = smooth(o.sidewalk ? 9 : 2.5, o.sidewalk ? 34 : 24, d)
        return base + (h - base) * k
    }
    const heightAt = (x: number, z: number) => {
        const h = shaped(x, z, false)
        if (o.sidewalk && near.t) {
            const d = near.dist - near.wall - SIDEWALK_START
            if (d > -0.1 && d < SIDEWALK) return near.t.py[near.idx] + CURB
        }
        return h
    }

    // ---- patches with four levels of detail around the road
    const CELL = 64, b = index.track.bounds, FAR = o.quality === 'high' ? 760 : 560
    const x0 = Math.floor((b.minX - FAR) / CELL), x1 = Math.ceil((b.maxX + FAR) / CELL), z0 = Math.floor((b.minZ - FAR) / CELL), z1 = Math.ceil((b.maxZ + FAR) / CELL)
    const regions = new Map<string, Geo>()
    const used = new Set<string>()
    const paint: number[] = []
    const patch = (g: Geo, px: number, pz: number, size: number, div: number, height: (x: number, z: number) => number, skirt: number) => {
        const st = size / div, e = Math.max(1.2, st * 0.5), row = div + 3
        const H: number[] = [], base = g.n
        for (let j = -1; j <= div + 1; j++) for (let i = -1; i <= div + 1; i++) {
            const ii = Math.max(0, Math.min(div, i)), jj = Math.max(0, Math.min(div, j)), x = px + ii * st, z = pz + jj * st
            const edge = i !== ii || j !== jj
            const h = height(x, z)
            H.push(h)
            const nx = height(x - e, z) - height(x + e, z), nz = height(x, z - e) - height(x, z + e), l = Math.hypot(nx, 2 * e, nz)
            g.v(x, edge ? h - skirt : h, z, nx / l, 2 * e / l, nz / l, ...groundPaint(x, z, o.land.ledges(x, z), paint))
        }
        for (let j = 0; j < row - 1; j++) for (let i = 0; i < row - 1; i++) {
            const q = base + j * row + i
            // split along the flatter diagonal
            if (Math.abs(H[j * row + i] - H[(j + 1) * row + i + 1]) < Math.abs(H[j * row + i + 1] - H[(j + 1) * row + i])) { g.tri(q, q + row, q + row + 1); g.tri(q, q + row + 1, q + 1) }
            else { g.tri(q, q + row, q + 1); g.tri(q + 1, q + row, q + row + 1) }
        }
    }
    const mk = () => new Geo({ position: 3, normal: 3, aA: 3, aB: 3, aR0: 3, aR1: 3, aR2: 3, aSand: 3, aT: 3 })
    const probe: Nearest = { t: null, idx: -1, dist: Infinity, lat: 0, wall: 0 }
    for (let cz = z0; cz < z1; cz++) for (let cx = x0; cx < x1; cx++) {
        await breathe()
        const px = cx * CELL, pz = cz * CELL, d = index.nearest(px + CELL / 2, pz + CELL / 2, FAR + 60, probe).dist - CELL * 0.6
        if (d > FAR) continue
        const div = d < 26 ? 22 : d < 95 ? 13 : d < 260 ? 7 : 3
        used.add(cx + ',' + cz)
        const key = Math.floor(cx / 6) + ',' + Math.floor(cz / 6)
        let g = regions.get(key); if (!g) regions.set(key, g = mk())
        const memo = new Map<number, number>()
        patch(g, px, pz, CELL, o.quality === 'high' ? div : Math.max(2, Math.round(div * 0.7)), (x, z) => {
            const k = Math.round((x - px + 100) * 64) * 65536 + Math.round((z - pz + 100) * 64)
            let h = memo.get(k); if (h === undefined) memo.set(k, h = shaped(x, z, true)); return h
        }, div > 12 ? 1.2 : 4)
    }
    // ---- the rest of the map as a coarse backdrop
    const back = mk(), BC = CELL * 6, half = Math.ceil(o.half / BC) * BC
    for (let z = -half; z < half; z += CELL * 2) for (let x = -half; x < half; x += CELL * 2) {
        const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL)
        let all = true
        for (const i of [0, 1]) for (const j of [0, 1]) if (!used.has((cx + i) + ',' + (cz + j))) all = false
        if (all) continue
        const dd = Math.hypot(Math.max(b.minX - x, 0, x - b.maxX), Math.max(b.minZ - z, 0, z - b.maxZ))
        if (dd > 3200) continue
        await breathe()
        patch(back, x, z, CELL * 2, dd < 1400 ? 2 : 1, (qx, qz) => { const h = o.land.height(qx, qz); return h > 0.5 ? Math.max(h - 1.5, 0.35) : h }, 12)
    }

    const mat = toonMaterial({
        name: 'terrain', ink: 0, soft: 0.05,
        glsl: {
            key: 'terrain', pars: 'varying vec3 vA, vB, vR0, vR1, vR2, vSand, vT;', parsVertex: 'attribute vec3 aA, aB, aR0, aR1, aR2, aSand, aT;', vertex: 'vA = aA; vB = aB; vR0 = aR0; vR1 = aR1; vR2 = aR2; vSand = aSand; vT = aT;',
            uniforms: { uWaterY: { value: o.waterY }, uGrid: { value: new THREE.Vector2(Math.cos(o.grid), Math.sin(o.grid)) } },
            parsFragment: /* glsl */`
                uniform float uWaterY; uniform vec2 uGrid; float nrRock; vec3 nrTilt;
                /** Nearest and second nearest of scattered points: id in xy, distance to the border in z. */
                vec3 nrCells(vec2 p) {
                    vec2 i = floor(p), f = fract(p), id = vec2(0.0); float a = 9.0, b = 9.0; vec2 ra = vec2(0.0), rb = vec2(0.0);
                    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
                        vec2 g = vec2(float(x), float(y)), r = g + 0.15 + 0.7 * vec2(nrHash(i + g), nrHash(i + g + 37.0)) - f; float d = dot(r, r);
                        if (d < a) { b = a; rb = ra; a = d; ra = r; id = i + g; } else if (d < b) { b = d; rb = r; }
                    }
                    return vec3(id, dot(0.5 * (ra + rb), normalize(rb - ra)));
                }
                float nrLine(float x, float half_, float f) { return clamp((half_ - abs(x)) / f + 0.5, 0.0, 1.0) * min(1.0, half_ * 2.0 / f); }`,
            albedo: /* glsl */`
                vec2 w = vWorld.xz; float px = length(fwidth(w));
                vec3 wn = normalize(inverseTransformDirection(normalize(vNormal), viewMatrix));
                float det = 1.0 - smoothstep(0.25, 1.4, px);
                float n1 = nrNoise(w * 0.030), n2 = nrNoise(w * 0.11 + 7.0), n3 = nrNoise(w * 0.6);
                // two flat greens in big soft-edged shapes, then small tufts near the camera
                float sh = n1 * 0.62 + n2 * 0.38;
                vec3 c = mix(vA, vB, smoothstep(0.49, 0.49 + 0.02 + px * 0.05, sh));
                c = mix(c, vA * 1.10, 0.8 * smoothstep(0.665, 0.685 + px * 0.05, nrNoise(w * 0.055 + 31.0)));
                float gr = 1.0 - vT.x;
                float tuft = smoothstep(0.70, 0.74, nrNoise(w * vec2(2.4, 1.9)) * 0.7 + n3 * 0.3) * det * gr;
                c *= 1.0 - 0.13 * tuft;
                c *= 1.0 + 0.10 * smoothstep(0.78, 0.82, nrNoise(w * 3.3 + 17.0)) * det * gr;
                // city ground: plots of slabs, asphalt yards with bays, brick and small lawns, each framed by a curb
                float paved = 0.0;
                if (vT.x > 0.02) {
                    vec2 q = vec2(w.x * uGrid.x + w.y * uGrid.y, -w.x * uGrid.y + w.y * uGrid.x);
                    vec2 pc = vec2(27.0, 21.0), pi = floor(q / pc), pf = q - pi * pc, f = max(fwidth(q), vec2(1e-3));
                    float k = nrHash(pi + 3.0), dB = min(min(pf.x, pc.x - pf.x), min(pf.y, pc.y - pf.y)), fm = max(f.x, f.y);
                    vec3 pv = c * (0.98 + 0.06 * nrHash(pi + 11.0));
                    float ln;
                    if (k < 0.40) {
                        vec2 g = q / 2.25; ln = max(nrLine((fract(g.x + 0.5) - 0.5) * 2.25, 0.02, f.x), nrLine((fract(g.y + 0.5) - 0.5) * 2.25, 0.02, f.y));
                        pv *= (1.0 + 0.07 * step(0.80, nrHash(floor(g + 0.5))) - 0.06 * step(nrHash(floor(g + 0.5) + 5.0), 0.12)) * (1.0 - 0.28 * ln);
                    } else if (k < 0.70) {
                        pv = vec3(0.165, 0.170, 0.195) * (1.0 + 0.08 * step(0.55, n2));
                        float bay = step(pf.y, 6.0) + step(pc.y - 6.0, pf.y);
                        float mark = nrLine((fract(pf.x / 2.7 + 0.5) - 0.5) * 2.7, 0.06, f.x) * bay * step(2.0, pf.x) * step(pf.x, 25.0);
                        pv = mix(pv, vec3(0.80, 0.79, 0.74), mark * 0.85);
                        pv *= 1.0 - 0.25 * smoothstep(0.74, 0.76, nrNoise(q * 0.45 + 3.0));
                    } else if (k < 0.86) {
                        vec2 g = q / vec2(1.1, 0.55); g.x += 0.5 * mod(floor(g.y), 2.0);
                        ln = max(nrLine((fract(g.x + 0.5) - 0.5) * 1.1, 0.018, f.x), nrLine((fract(g.y + 0.5) - 0.5) * 0.55, 0.018, f.y));
                        pv = vec3(0.46, 0.285, 0.215) * (1.0 + 0.10 * (nrHash(floor(g)) - 0.5) * (1.0 - smoothstep(0.1, 0.5, fm))) * (1.0 - 0.25 * ln);
                    } else {
                        pv = vec3(0.235, 0.385, 0.130) * (1.0 - 0.14 * smoothstep(0.52, 0.55, sh)) * (1.0 - 0.10 * step(0.5, fract(pf.x / 5.0)));
                    }
                    pv = mix(pv, c * 1.16, nrLine(dB - 0.22, 0.18, fm)); pv *= 1.0 - 0.3 * nrLine(dB - 0.44, 0.03, fm);
                    // whole plots are paved or left green, so town and country never blur into each other
                    paved = step(0.5, vT.x + (nrHash(pi + 23.0) - 0.5) * 0.7);
                    c = mix(c, pv, paved);
                }
                // beach
                float sd = vWorld.y - uWaterY + (n2 - 0.5) * 1.6;
                c = mix(vSand, c, smoothstep(2.4, 2.5, sd)); c = mix(vSand * 0.80, c, smoothstep(0.45, 0.55, sd + (n3 - 0.5) * 0.3));
                // cliffs: strata that follow the height, broken by a slow warp
                float slope = 1.0 - wn.y;
                nrRock = smoothstep(0.215, 0.235, slope + (n2 - 0.5) * 0.10 + (n3 - 0.5) * 0.04) * (1.0 - paved);
                float y0 = vWorld.y + nrNoise(w * 0.013) * 9.0 + (nrNoise(w * 0.07) - 0.5) * 1.6;
                // blocks: columns that break off differently in every ledge
                float lg = floor(y0 / 6.4); vec3 cel = nrCells(w * 0.115 + vec2(nrHash(vec2(lg, 1.0)), nrHash(vec2(lg, 2.0))) * 7.0);
                vec3 hb = vec3(nrHash(cel.xy + lg), nrHash(cel.xy + lg + 19.0), nrHash(cel.xy + lg + 41.0));
                nrTilt = (hb - 0.5) * vec3(0.62, 0.42, 0.62) * (1.0 - smoothstep(0.5, 2.5, px));
                // broad bands, each split into a few thin beds
                float y = y0 / 6.4 * 2.0, fy = max(fwidth(y), 1e-4), bi = floor(y), bf = fract(y), h0 = nrHash(vec2(bi, 3.0)), h1 = nrHash(vec2(bi + 1.0, 3.0));
                vec3 r0 = h0 < 0.42 ? vR0 : h0 < 0.78 ? vR1 : vR2, r1 = h1 < 0.42 ? vR0 : h1 < 0.78 ? vR1 : vR2;
                vec3 rk = mix(r0, r1, smoothstep(1.0 - fy - 0.02, 1.0, bf));
                float bed = y * 4.0 + (hb.x - 0.5) * 0.8, fb = fy * 4.0;
                rk *= 1.0 + (0.10 * step(0.55, nrHash(vec2(floor(bed), 7.0))) - 0.05) * (1.0 - smoothstep(0.3, 0.9, fb));
                rk *= 1.0 - 0.22 * nrLine(fract(y * 0.5) * 6.4 - 0.12, 0.10, fy * 3.2);
                rk *= 1.0 + 0.09 * (hb.z - 0.5);
                rk *= 1.0 - 0.30 * (1.0 - smoothstep(0.4, 1.6, cel.z / max(fwidth(cel.z), 1e-4))) * (1.0 - smoothstep(0.35, 1.6, px)) * step(0.3, hb.y);
                rk = mix(rk, mix(vR0, vR1, 0.4), smoothstep(0.5, 1.4, fy));
                c = mix(c, rk, nrRock);
                c = mix(c, vec3(0.86, 0.90, 0.96), smoothstep(vT.z, vT.z + 3.0, vWorld.y + (n1 - 0.5) * 60.0 + (n2 - 0.5) * 18.0) * smoothstep(0.42, 0.36, slope));
                diffuseColor.rgb = c;`,
            // rock is carved into blocks: every block of a ledge has its own plane, so edges are straight and shapes stay big
            emissive: /* glsl */`
                if (nrRock > 0.01) {
                    vec3 bN = inverseTransformDirection(normal, viewMatrix);
                    normal = normalize(mix(normal, normalize((viewMatrix * vec4(bN + nrTilt, 0.0)).xyz), nrRock));
                }`,
        },
    })
    const objects: THREE.Object3D[] = []
    for (const g of [...regions.values(), back]) {
        if (g.empty) continue
        const m = new THREE.Mesh(g.build(), mat)
        m.receiveShadow = true; m.castShadow = g !== back
        m.name = 'terrain'
        objects.push(m)
    }
    return { objects, heightAt }
}

export function smooth(a: number, b: number, x: number) { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
