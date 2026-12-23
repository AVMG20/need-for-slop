// The other streets of the map: every road of the network that touches the race corridor is built where it leaves the track,
// closed off with barriers, and the junction gets crosswalks and stop lines.
import * as THREE from 'three'
import type { Road, RoadKind } from '../../shared/world'
import type { Track } from '../track'
import { Geo } from './geo'
import type { TrackIndex, Nearest } from './trackIndex'
import type { Decals } from './decals'
import { Decal } from './decals'
import type { Boxes, Signs } from './barriers'
import { CURB, type RoadStyle } from './style'

/** One stretch of side road outside the race corridor. */
export interface SideRun {
    kind: RoadKind
    x: Float32Array, y: Float32Array, z: Float32Array, hw: Float32Array
    n: number
    /** junction with the track at the first / last point */
    from: Junction | null
    to: Junction | null
}
export interface Junction { s: number, side: number, hw: number, city: boolean }

const REACH = 420

/** Cuts the road network at the race corridor. */
export function findSideRoads(track: Track, index: TrackIndex, roads: readonly Road[]): SideRun[] {
    const out: SideRun[] = [], near: Nearest = { t: null, idx: -1, dist: Infinity, lat: 0, wall: 0 }
    const b = track.bounds
    for (const r of roads) {
        // even 4 m steps
        const px: number[] = [], pz: number[] = [], py: number[] = [], pw: number[] = [], up: boolean[] = []
        for (let i = 0; i < r.points.length - 1; i++) {
            const a = r.points[i], c = r.points[i + 1], len = Math.hypot(c[0] - a[0], c[1] - a[1]), k = Math.max(1, Math.round(len / 4))
            for (let j = 0; j < k; j++) { const u = j / k, m = (q: 0 | 1 | 2 | 3) => a[q] + (c[q] - a[q]) * u; px.push(m(0)); pz.push(m(1)); py.push(m(2)); pw.push(m(3)); up.push(!!r.bridges?.some(([f, t]) => i + u >= f && i + u < t)) }
        }
        let cur: { i: number[], from: Junction | null } | null = null, lastIn: Junction | null = null
        const flush = (to: Junction | null) => {
            if (!cur || cur.i.length < 4) { cur = null; return }
            const n = cur.i.length, run: SideRun = { kind: r.kind, x: new Float32Array(n), y: new Float32Array(n), z: new Float32Array(n), hw: new Float32Array(n), n, from: cur.from, to }
            cur.i.forEach((q, k) => { run.x[k] = px[q]; run.z[k] = pz[q]; run.hw[k] = pw[q] / 2; run.y[k] = py[q] })
            // meet the height of the race road at the junction
            for (const [j, end] of [[run.from, 0], [run.to, n - 1]] as const) if (j) {
                const y0 = track.heightAtS(j.s) - 0.02, d0 = y0 - run.y[end]
                for (let k = 0; k < n; k++) { const m = Math.abs(k - end) * 4; if (m < 40) run.y[k] += d0 * (1 - m / 40) }
            }
            out.push(run)
            cur = null
        }
        for (let i = 0; i < px.length; i++) {
            if (up[i] || px[i] < b.minX - REACH || px[i] > b.maxX + REACH || pz[i] < b.minZ - REACH || pz[i] > b.maxZ + REACH) { flush(null); lastIn = null; continue }
            index.nearest(px[i], pz[i], REACH, near)
            const inside = near.t !== null && near.dist < near.wall + 0.4
            if (!near.t) { flush(null); lastIn = null; continue }
            if (inside) {
                const j: Junction = { s: near.t === track ? near.idx * track.ds : -1, side: 0, hw: pw[i] / 2, city: r.kind === 'avenue' || r.kind === 'street' }
                if (cur) { const last = cur.i[cur.i.length - 1]; index.nearest(px[last], pz[last], REACH, near); j.side = Math.sign(near.lat) || 1; if (near.t === track) j.s = near.idx * track.ds; cur.i.push(i); if (i + 1 < px.length) cur.i.push(i + 1); flush(j.s >= 0 ? j : null) }
                lastIn = j
            } else {
                if (!cur) {
                    cur = { i: [], from: null }
                    if (lastIn && lastIn.s >= 0) { cur.from = { ...lastIn, side: Math.sign(near.lat) || 1, s: near.t === track ? near.idx * track.ds : lastIn.s }; if (i > 1) cur.i.push(i - 2); if (i > 0) cur.i.push(i - 1) }
                }
                cur.i.push(i)
                lastIn = null
            }
        }
        flush(null)
    }
    return out
}

/** Ribbons for all side roads, in the vertex format of the road material. */
export function buildSideRoads(runs: SideRun[], sidewalk: boolean): THREE.BufferGeometry | null {
    const g = new Geo({ position: 3, normal: 3, aRoad: 4, aInfo: 4, aMore: 2 })
    for (const r of runs) {
        const dirt = r.kind === 'dirt' ? 1 : 0, city = sidewalk && !dirt && r.kind !== 'highway'
        let prev = -1
        for (let i = 0; i < r.n; i++) {
            const a = Math.max(0, i - 1), c = Math.min(r.n - 1, i + 1)
            const tx = r.x[c] - r.x[a], tz = r.z[c] - r.z[a], l = Math.hypot(tx, tz) || 1, rx = -tz / l, rz = tx / l
            const hw = r.hw[i], w = hw + 1.0, base = g.n
            // no paint inside the junction
            const paint = (r.from && i < 5) || (r.to && i > r.n - 6) ? 0 : 1
            const lats = [-w - 3, -w, -hw, 0, hw, w, w + 3]
            lats.forEach((lat, k) => {
                const drop = k === 0 || k === 6 ? (city ? 0.4 : 0.6) : 0
                g.v(r.x[i] + rx * lat, r.y[i] - drop - 0.015, r.z[i] + rz * lat, 0, 1, 0, lat, i * 4, hw, w, dirt, 0, paint, 50, 0, 0)
            })
            if (prev >= 0) for (let k = 0; k < 6; k++) g.quad(prev + k, prev + k + 1, base + k + 1, base + k)
            prev = base
        }
    }
    return g.empty ? null : g.build()
}

/** Raised sidewalks along city side streets; same vertex format as the main ones. */
export function sideWalkStrips(runs: SideRun[], inside: (x: number, z: number, m: number, skip: SideRun) => boolean): THREE.BufferGeometry | null {
    const g = new Geo({ position: 3, normal: 3, aBar: 4 }), W = 3.4
    const prof: [number, number, number, number][] = [[0, -0.2, -1, 0], [0, CURB, -1, 0], [0, CURB, 0, 1], [0.32, CURB, 0, 1], [W, CURB, 0, 1], [W, -0.4, 0, 1]]
    for (const r of runs) {
        if (r.kind !== 'avenue' && r.kind !== 'street') continue
        for (const side of [-1, 1]) {
            let prev = -1
            for (let i = 0; i < r.n; i++) {
                const a = Math.max(0, i - 1), c = Math.min(r.n - 1, i + 1), tx = r.x[c] - r.x[a], tz = r.z[c] - r.z[a], l = Math.hypot(tx, tz) || 1, rx = -tz / l * side, rz = tx / l * side
                const w0 = r.hw[i] + 1.0
                if (inside(r.x[i] + rx * (w0 + 0.3), r.z[i] + rz * (w0 + 0.3), 0.4, r) || inside(r.x[i] + rx * (w0 + W), r.z[i] + rz * (w0 + W), 0.4, r)) { prev = -1; continue }
                const base = g.n
                for (const [d, y, nd, ny] of prof) g.v(r.x[i] + rx * (w0 + d), r.y[i] + y, r.z[i] + rz * (w0 + d), rx * nd, ny, rz * nd, i * 4, y, d, side)
                if (prev >= 0) for (const q of [0, 2, 3, 4]) { if (side > 0) g.quad(prev + q, prev + q + 1, base + q + 1, base + q); else g.quad(prev + q + 1, prev + q, base + q, base + q + 1) }
                prev = base
            }
        }
    }
    return g.empty ? null : g.build()
}

export interface Crossing { s: number, hw: number, city: boolean }

/** Junctions along the track, both sides merged. */
export function crossings(track: Track, runs: SideRun[]): Crossing[] {
    const list: Crossing[] = []
    for (const r of runs) for (const j of [r.from, r.to]) if (j) {
        const o = list.find(c => Math.abs(track.deltaS(c.s, j.s)) < 9)
        if (o) { o.hw = Math.max(o.hw, j.hw); o.city ||= j.city } else list.push({ s: j.s, hw: j.hw, city: j.city })
    }
    return list
}

/** Closed-road barriers and signs where side roads meet the track, plus paint on both roads. */
export function dressJunctions(track: Track, runs: SideRun[], cross: Crossing[], st: RoadStyle, d: Decals, signs: Signs, boxes: Boxes) {
    for (const c of cross) {
        if (!c.city || Math.abs(track.curvatureAt(c.s)) > 1 / 60) continue
        if (Math.abs(track.deltaS(track.startS, c.s)) < 45 || (!track.closed && Math.abs(c.s - track.finishS) < 30)) continue
        for (const e of [-1, 1]) {
            const s = c.s + e * (c.hw + 3.2), hw = track.halfWidthAt(s)
            if (!track.closed && (s < 6 || s > track.length - 6)) continue
            d.add(track, Decal.Zebra, s - 1.7, s + 1.7, -hw + 0.5, hw - 0.5, st.line)
            // stop line on the side the traffic comes from
            const q = s + e * 3.6
            if (e < 0) d.add(track, Decal.Solid, q - 0.25, q + 0.25, 0.4, hw - 0.5, st.line); else d.add(track, Decal.Solid, q - 0.25, q + 0.25, -hw + 0.5, -0.4, st.line)
        }
        // lane arrows on the approach
        const s = c.s - c.hw - 22, hw = track.halfWidthAt(s)
        if ((track.closed || s > 10) && st.lanes >= 4) { d.add(track, Decal.Atlas, s, s + 5, hw * 0.25 - 1.1, hw * 0.25 + 1.1, st.line, 'arrowUp'); d.add(track, Decal.Atlas, s, s + 5, hw * 0.75 - 1.1, hw * 0.75 + 1.1, st.line, 'arrowR') }
    }
    for (const r of runs) for (const end of [0, 1]) {
        if (!(end ? r.to : r.from)) continue
        // first point clear of the corridor, then a few metres down the side road
        const k = end ? r.n - 5 : 4, k2 = end ? k - 1 : k + 1
        if (k2 < 0 || k2 >= r.n) continue
        const dx = r.x[k] - r.x[k2], dz = r.z[k] - r.z[k2], yaw = Math.atan2(-dx, -dz)
        const rx = Math.cos(yaw), rz = -Math.sin(yaw), hw = r.hw[k], n = Math.max(2, Math.floor(hw * 2 / 2.1))
        for (let i = 0; i < n; i++) {
            const o = (i - (n - 1) / 2) * 2.1, x = r.x[k] + rx * o, z = r.z[k] + rz * o, col = i % 2 ? '#f6f3ec' : '#d8362a'
            boxes.box(x, r.y[k] + 0.22, z, 1.95, 0.44, 0.55, yaw, col); boxes.box(x, r.y[k] + 0.68, z, 1.85, 0.50, 0.30, yaw, col)
        }
        if (r.kind !== 'dirt') signs.board(r.x[k], r.y[k] + 1.0, r.z[k], yaw, 3.4, 0.85, 'closed', '#f6f3ec', '#17181f', '#d8362a')
        for (const o of [-1.5, 1.5]) boxes.box(r.x[k] + rx * o + Math.sin(yaw) * 0.08, r.y[k] + 0.9, r.z[k] + rz * o + Math.cos(yaw) * 0.08, 0.08, 1.9, 0.08, yaw, '#8d939e')
    }
}
