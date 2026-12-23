// Track math: spline sampling, frames, per-sample width/surface/edges, jumps, shortcut branches, projection
// (world -> track coords), race distance. Pure geometry, no rendering.
// Coordinates: x = east, z = south, y = up; forward of a car = -z at yaw 0.
import * as THREE from 'three'
import type { EdgeType, Surface, TrackBranch, TrackGeo, TrackPoint } from '../shared/world'

export const SAMPLE_DS = 2          // meters between samples (approx.)
export const SHOULDER = 1.2         // meters of run-off between road edge and a solid barrier
export const RUNOFF = 7             // meters of gravel run-off on 'open' edges (soft tyre wall behind)

export const SURF: Record<Surface, number> = { asphalt: 0, dirt: 1, gravel: 2 }
export const SURF_NAMES: Surface[] = ['asphalt', 'dirt', 'gravel']
export const EDGE: Record<EdgeType, number> = { wall: 0, fence: 1, rail: 2, tyres: 3, open: 4 }
export const EDGE_NAMES: EdgeType[] = ['wall', 'fence', 'rail', 'tyres', 'open']
/** Grip / rolling resistance per surface code (gravel run-off uses code 2). */
export const SURF_GRIP = [1, 0.74, 0.66]
export const SURF_ROLL = [0, 0.035, 0.055]

export interface Projection {
    /** distance along the spline, 0..length */
    s: number
    /** signed lateral offset from the centerline, + = right of the driving direction */
    lat: number
    /** nearest sample index */
    idx: number
    /** road surface height under the point (gap samples: chasm floor) */
    y: number
    /** horizontal distance beyond the end of an open track (0 inside), for branch corridors */
    beyond: number
}

/** Interpolated frame at distance s. */
export interface Frame {
    pos: THREE.Vector3      // centerline point
    tan: THREE.Vector3      // unit 3D tangent (driving direction)
    right: THREE.Vector3    // unit horizontal right vector
    curv: number            // signed curvature 1/m, + = turning left
    yaw: number             // heading: forward = (-sin yaw, 0, -cos yaw)
}

export interface JumpInfo { lipS: number, startS: number, gapEnd: number, height: number, gap: number, vNeed: number }

export interface Branch {
    index: number
    geo: TrackBranch
    track: Track
    /** main-line distances where the branch leaves / rejoins */
    mainFrom: number
    mainTo: number
    /** branch distances of the junction points; the branch corridor is only valid between them */
    bFrom: number
    bTo: number
}

export class Track {
    readonly geo: TrackGeo
    readonly closed: boolean
    /** Default width (geo.width) and derived scalars (kept for convenience; use the per-sample arrays). */
    readonly width: number
    readonly halfWidth: number
    readonly wallOffset: number
    readonly length: number
    readonly n: number
    readonly ds: number
    // sample arrays (length n + 1; for closed tracks sample n duplicates 0)
    readonly px: Float32Array
    readonly py: Float32Array          // road surface height incl. ramps (gap samples: road height as if no gap)
    readonly pz: Float32Array
    readonly tx: Float32Array
    readonly ty: Float32Array
    readonly tz: Float32Array
    readonly rx: Float32Array
    readonly rz: Float32Array
    readonly curv: Float32Array        // smoothed signed curvature
    readonly yaw: Float32Array
    /** half road width per sample */
    readonly hw: Float32Array
    /** lateral distance from the centerline to the left / right barrier face (positive numbers) */
    readonly wallL: Float32Array
    readonly wallR: Float32Array
    /** road surface code per sample (SURF) */
    readonly surf: Uint8Array
    /** edge type code per sample (EDGE) */
    readonly edgeL: Uint8Array
    readonly edgeR: Uint8Array
    /** 1 where the barrier is open because a branch corridor overlaps it (no wall mesh, no collision there) */
    readonly openL: Uint8Array
    readonly openR: Uint8Array
    /** 1 where there is no road (jump chasm) */
    readonly gap: Uint8Array
    /** 1 where the road stands on a bridge */
    readonly bridge: Uint8Array
    /** extra slope from ramps (dy/ds), for physics pitch */
    readonly rampSlope: Float32Array
    /** spline distance of every control point */
    readonly cpS: number[]
    readonly jumps: JumpInfo[] = []
    readonly branches: Branch[] = []
    /** Where the start/finish line is (spline distance) and where a sprint ends. */
    readonly startS: number
    readonly finishS: number
    readonly bounds: { minX: number, maxX: number, minZ: number, maxZ: number }

    constructor(geo: TrackGeo, isBranch = false) {
        this.geo = geo
        this.closed = geo.closed
        this.width = geo.width
        this.halfWidth = geo.width / 2
        this.wallOffset = this.halfWidth + SHOULDER
        const pts = geo.points.map(p => new THREE.Vector3(p[0], p[2] ?? 0, p[1]))
        const curve = new THREE.CatmullRomCurve3(pts, geo.closed, 'centripetal', 0.5)
        const divisions = Math.max(2000, pts.length * 40)
        curve.arcLengthDivisions = divisions
        const lengths = curve.getLengths(divisions)
        const L = lengths[lengths.length - 1]
        const n = Math.max(16, Math.round(L / SAMPLE_DS))
        this.n = n
        this.length = L
        const ds = this.ds = L / n
        // control point distances
        const segs = geo.closed ? pts.length : pts.length - 1
        this.cpS = pts.map((_, k) => lengths[Math.min(divisions, Math.round(k / segs * divisions))])
        if (geo.closed) this.cpS.push(L)

        const mk = () => new Float32Array(n + 1)
        this.px = mk(); this.py = mk(); this.pz = mk()
        this.tx = mk(); this.ty = mk(); this.tz = mk()
        this.rx = mk(); this.rz = mk()
        this.curv = mk(); this.yaw = mk()
        this.hw = mk(); this.wallL = mk(); this.wallR = mk(); this.rampSlope = mk()
        this.surf = new Uint8Array(n + 1); this.edgeL = new Uint8Array(n + 1); this.edgeR = new Uint8Array(n + 1)
        this.openL = new Uint8Array(n + 1); this.openR = new Uint8Array(n + 1); this.gap = new Uint8Array(n + 1); this.bridge = new Uint8Array(n + 1)

        const v = new THREE.Vector3()
        const count = geo.closed ? n : n + 1
        for (let i = 0; i < count; i++) {
            curve.getPointAt(Math.min(1, i / n), v)
            this.px[i] = v.x; this.py[i] = v.y; this.pz[i] = v.z
        }
        if (geo.closed) { this.px[n] = this.px[0]; this.py[n] = this.py[0]; this.pz[n] = this.pz[0] }
        // smooth elevation (avoid kinks at control points)
        const ySm = new Float32Array(n + 1)
        for (let pass = 0; pass < 3; pass++) {
            for (let i = 0; i <= n; i++) {
                let acc = 0, w = 0
                for (let k = -6; k <= 6; k++) {
                    const j = this.wrapIdx(i + k)
                    const wk = 7 - Math.abs(k)
                    acc += this.py[j] * wk; w += wk
                }
                ySm[i] = acc / w
            }
            this.py.set(ySm)
        }
        if (geo.closed) this.py[n] = this.py[0]
        // tangents (from the smooth base elevation)
        for (let i = 0; i <= n; i++) {
            const a = this.wrapIdx(i - 1), b = this.wrapIdx(i + 1)
            let dx = this.px[b] - this.px[a], dy = this.py[b] - this.py[a], dz = this.pz[b] - this.pz[a]
            const len = Math.hypot(dx, dy, dz) || 1
            dx /= len; dy /= len; dz /= len
            this.tx[i] = dx; this.ty[i] = dy; this.tz[i] = dz
            const h = Math.hypot(dx, dz) || 1
            this.rx[i] = -dz / h; this.rz[i] = dx / h
            this.yaw[i] = Math.atan2(-dx, -dz)
        }
        // curvature from heading change, smoothed
        const raw = new Float32Array(n + 1)
        for (let i = 0; i <= n; i++) {
            const a = this.wrapIdx(i - 2), b = this.wrapIdx(i + 2)
            raw[i] = wrapAngle(this.yaw[b] - this.yaw[a]) / (4 * ds)
        }
        for (let i = 0; i <= n; i++) {
            let acc = 0, w = 0
            for (let k = -5; k <= 5; k++) { const wk = 6 - Math.abs(k); acc += raw[this.wrapIdx(i + k)] * wk; w += wk }
            this.curv[i] = acc / w
        }

        // ---- width per sample: smoothstep between control points -----------------------------------
        const cpW = geo.points.map(p => p[3] ?? geo.width)
        for (let i = 0; i <= n; i++) {
            const s = i * ds
            const k = this.cpIndexAt(s)
            const k0 = Math.floor(k), t = k - k0
            const w0 = cpW[k0 % cpW.length], w1 = cpW[(k0 + 1) % cpW.length] ?? w0
            const e = t * t * (3 - 2 * t)
            this.hw[i] = (w0 + (w1 - w0) * e) / 2
        }

        // ---- sections: surface + edges ------------------------------------------------------------------
        const defEdge = EDGE[geo.edge ?? 'wall']
        this.edgeL.fill(defEdge); this.edgeR.fill(defEdge)
        for (const sec of geo.sections ?? []) {
            const a = this.sAtCp(sec.from), b = this.sAtCp(sec.to)
            this.forRange(a, b, i => {
                if (sec.surface) this.surf[i] = SURF[sec.surface]
                if (sec.left) this.edgeL[i] = EDGE[sec.left]
                if (sec.right) this.edgeR[i] = EDGE[sec.right]
                if (sec.bridge) this.bridge[i] = 1
            })
        }

        // ---- jumps: ramp profile + chasm -------------------------------------------------------------------
        for (const j of geo.jumps ?? []) {
            const lipS = this.sAtCp(j.at)
            const len = j.length ?? 16
            const gap = j.gap ?? 0
            const startS = lipS - len
            this.forRange(startS, lipS, i => {
                const u = clamp(this.deltaS(startS, i * ds) / len, 0, 1)
                this.py[i] += j.height * u * u
                this.rampSlope[i] = 2 * j.height * u / len
            })
            if (gap > 0) this.forRange(lipS + 0.01, lipS + gap, i => { this.gap[i] = 1 })
            const theta = Math.atan(2 * j.height / len)
            const vNeed = gap > 0 ? Math.sqrt(16 * (gap + 6) / Math.max(0.2, Math.sin(2 * theta))) * 1.08 : 0
            this.jumps.push({ lipS, startS, gapEnd: lipS + gap, height: j.height, gap, vNeed })
        }
        if (geo.closed) { this.py[n] = this.py[0] }

        // ---- barrier offsets ---------------------------------------------------------------------------------
        for (let i = 0; i <= n; i++) {
            this.wallL[i] = this.hw[i] + (this.edgeL[i] === EDGE.open ? RUNOFF : SHOULDER)
            this.wallR[i] = this.hw[i] + (this.edgeR[i] === EDGE.open ? RUNOFF : SHOULDER)
        }

        if (geo.closed) { this.startS = 0; this.finishS = L }
        else { this.startS = Math.min(90, L * 0.08); this.finishS = L - Math.min(130, L * 0.05) }

        // ---- branches -----------------------------------------------------------------------------------------
        if (!isBranch) (geo.branches ?? []).forEach((b, k) => this.branches.push(this.buildBranch(b, k)))
        for (const br of this.branches) this.markOpenings(br)

        let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity
        for (let i = 0; i <= n; i++) {
            minX = Math.min(minX, this.px[i]); maxX = Math.max(maxX, this.px[i])
            minZ = Math.min(minZ, this.pz[i]); maxZ = Math.max(maxZ, this.pz[i])
        }
        this.bounds = { minX, maxX, minZ, maxZ }
    }

    /** Fractional control point index at spline distance s. */
    cpIndexAt(s: number): number {
        const c = this.cpS
        for (let k = 0; k < c.length - 1; k++) {
            if (s <= c[k + 1] || k === c.length - 2) return k + clamp((s - c[k]) / Math.max(1e-6, c[k + 1] - c[k]), 0, 1)
        }
        return 0
    }

    /** Spline distance of a (fractional) control point index. */
    sAtCp(k: number): number {
        const c = this.cpS
        const last = c.length - 1
        if (this.closed) k = ((k % last) + last) % last
        k = clamp(k, 0, last)
        const k0 = Math.min(last - 1, Math.floor(k))
        return c[k0] + (c[k0 + 1] - c[k0]) * (k - k0)
    }

    /** Calls f for every sample index in [a, b] (wrapping on circuits when b < a). */
    forRange(a: number, b: number, f: (i: number) => void) {
        const ds = this.ds
        if (this.closed) {
            a = this.wrapS(a); b = this.wrapS(b)
            let span = b - a
            if (span < 0) span += this.length
            const i0 = Math.round(a / ds), cnt = Math.round(span / ds)
            for (let k = 0; k <= cnt; k++) f(this.wrapIdx(i0 + k))
            if (this.wrapIdx(i0 + cnt) === 0 || i0 === 0) { /* keep n == 0 in sync */ }
            this.syncEnd()
        } else {
            const i0 = Math.max(0, Math.round(a / ds)), i1 = Math.min(this.n, Math.round(b / ds))
            for (let i = i0; i <= i1; i++) f(i)
        }
    }

    private syncEnd() {
        const n = this.n
        if (!this.closed || !this.hw) return
        this.surf[n] = this.surf[0]; this.edgeL[n] = this.edgeL[0]; this.edgeR[n] = this.edgeR[0]
        this.gap[n] = this.gap[0]
    }

    private buildBranch(b: TrackBranch, index: number): Branch {
        const mainFrom = this.sAtCp(b.from), mainTo = this.sAtCp(b.to)
        const w = b.width ?? this.width
        const mp = (s: number, width?: number): TrackPoint => {
            const f = this.frameAt(s)
            return [f.pos.x, f.pos.z, this.heightAtS(s), width ?? this.hw[this.idxAt(s)] * 2]
        }
        const lead = 24
        const pts: TrackPoint[] = [mp(mainFrom - lead), mp(mainFrom), ...b.points.map(p => [p[0], p[1], p[2] ?? this.heightAtS(mainFrom), p[3] ?? w] as TrackPoint), mp(mainTo), mp(mainTo + lead)]
        const nb = pts.length
        const sections = [{ from: 1.35, to: nb - 2.35, surface: b.surface ?? 'asphalt', left: b.edge ?? 'wall', right: b.edge ?? 'wall' }, ...(b.bridge ? [{ from: b.bridge[0] + 2, to: b.bridge[1] + 2, bridge: true }] : [])]
        const geo: TrackGeo = {
            id: `${this.geo.id}#b${index}`, theme: this.geo.theme, closed: false, width: w, color: this.geo.color, day: this.geo.day,
            wetNight: this.geo.wetNight, pin: this.geo.pin, points: pts, sections, edge: b.edge ?? 'wall',
        }
        const track = new Track(geo, true)
        return { index, geo: b, track, mainFrom, mainTo, bFrom: track.cpS[1], bTo: track.cpS[nb - 2] }
    }

    /** Opens barriers where corridors overlap (main wall inside the branch road and vice versa). */
    private markOpenings(br: Branch) {
        const bt = br.track
        const p: Projection = { s: 0, lat: 0, idx: 0, y: 0, beyond: 0 }
        // main walls inside the branch corridor
        for (let i = 0; i <= this.n; i++) {
            const d = this.deltaS(br.mainFrom - 40, i * this.ds)
            const span = this.deltaS(br.mainFrom - 40, br.mainTo + 40)
            if (d < 0 || d > span) continue
            for (const side of [-1, 1]) {
                const off = side < 0 ? this.wallL[i] : this.wallR[i]
                const x = this.px[i] + this.rx[i] * off * side, z = this.pz[i] + this.rz[i] * off * side
                bt.project(x, z, -1, p)
                if (p.s > br.bFrom - 4 && p.s < br.bTo + 4 && Math.abs(p.lat) < bt.hw[p.idx] + 1.0) {
                    if (side < 0) this.openL[i] = 1; else this.openR[i] = 1
                }
            }
        }
        // branch walls inside the main corridor (and outside its valid range)
        let hint = this.idxAt(br.mainFrom)
        for (let i = 0; i <= bt.n; i++) {
            const s = i * bt.ds
            if (s < br.bFrom || s > br.bTo) { bt.openL[i] = 1; bt.openR[i] = 1; continue }
            for (const side of [-1, 1]) {
                const off = side < 0 ? bt.wallL[i] : bt.wallR[i]
                const x = bt.px[i] + bt.rx[i] * off * side, z = bt.pz[i] + bt.rz[i] * off * side
                this.project(x, z, hint, p)
                hint = p.idx
                if (Math.abs(p.lat) < this.hw[p.idx] + 1.0) { if (side < 0) bt.openL[i] = 1; else bt.openR[i] = 1 }
            }
        }
        this.syncOpen()
    }
    private syncOpen() { if (this.closed) { this.openL[this.n] = this.openL[0]; this.openR[this.n] = this.openR[0] } }

    /** Wraps (closed) or clamps (open) a sample index. */
    wrapIdx(i: number): number {
        const n = this.n
        if (this.closed) return ((i % n) + n) % n
        return i < 0 ? 0 : i > n ? n : i
    }

    /** Sample index nearest to distance s. */
    idxAt(s: number): number { return this.wrapIdx(Math.round(this.wrapS(s) / this.ds)) }

    /** Wraps (closed) or clamps (open) a spline distance. */
    wrapS(s: number): number {
        const L = this.length
        if (this.closed) return ((s % L) + L) % L
        return s < 0 ? 0 : s > L ? L : s
    }

    /** Signed shortest delta b - a along the track (handles wrap on circuits). */
    deltaS(a: number, b: number): number {
        let d = b - a
        if (this.closed) {
            const L = this.length
            d = ((d % L) + L) % L
            if (d > L / 2) d -= L
        }
        return d
    }

    private tmpF: Frame = { pos: new THREE.Vector3(), tan: new THREE.Vector3(), right: new THREE.Vector3(), curv: 0, yaw: 0 }

    /** Interpolated frame at distance s. Reuses `out` (or an internal temp when omitted). */
    frameAt(s: number, out: Frame = this.tmpF): Frame {
        s = this.wrapS(s)
        const f = s / this.ds
        let i = Math.floor(f)
        if (i >= this.n) i = this.n - 1
        const t = f - i
        const j = i + 1
        out.pos.set(lerp(this.px[i], this.px[j], t), lerp(this.py[i], this.py[j], t), lerp(this.pz[i], this.pz[j], t))
        out.tan.set(lerp(this.tx[i], this.tx[j], t), lerp(this.ty[i], this.ty[j], t), lerp(this.tz[i], this.tz[j], t)).normalize()
        out.right.set(lerp(this.rx[i], this.rx[j], t), 0, lerp(this.rz[i], this.rz[j], t)).normalize()
        out.curv = lerp(this.curv[i], this.curv[j], t)
        out.yaw = Math.atan2(-out.tan.x, -out.tan.z)
        return out
    }

    /** Start position `i` (0 = pole): distance along the track and lateral. Two staggered rows; also where the boxes are painted. */
    gridSlot(i: number): { s: number, lat: number } {
        const s = this.startS - 8 - i * 5.5
        return { s: this.closed ? this.wrapS(s) : Math.max(5, s), lat: (i % 2 ? 1 : -1) * Math.min(3.1, this.halfWidthAt(this.startS - 20) * 0.45) }
    }

    /** World point at (s, lateral, heightOffset). */
    pointAt(s: number, lat: number, out = new THREE.Vector3(), up = 0): THREE.Vector3 {
        const f = this.frameAt(s)
        return out.set(f.pos.x + f.right.x * lat, f.pos.y + up, f.pos.z + f.right.z * lat)
    }

    curvatureAt(s: number): number { return this.curv[this.idxAt(s)] }
    halfWidthAt(s: number): number { return this.hw[this.idxAt(s)] }

    heightAtS(s: number): number {
        s = this.wrapS(s)
        const f = s / this.ds
        let i = Math.floor(f); if (i >= this.n) i = this.n - 1
        return lerp(this.py[i], this.py[i + 1], f - i)
    }

    /**
     * Nearest centerline point to (x, z). With a hint index the search is local (fast, and never jumps to a
     * different part of the track that happens to be close); falls back to a global search when lost unless
     * `localOnly`.
     */
    project(x: number, z: number, hint = -1, out: Projection = { s: 0, lat: 0, idx: 0, y: 0, beyond: 0 }, localOnly = false): Projection {
        let best = -1, bestD = Infinity
        if (hint >= 0) {
            for (let k = -24; k <= 24; k++) {
                const i = this.wrapIdx(hint + k)
                const dx = this.px[i] - x, dz = this.pz[i] - z
                const d = dx * dx + dz * dz
                if (d < bestD) { bestD = d; best = i }
            }
            const lim = this.wallOffset + RUNOFF + 30
            if (bestD > lim * lim && !localOnly) best = -1
        }
        if (best < 0) {
            bestD = Infinity
            for (let i = 0; i <= this.n; i++) {
                const dx = this.px[i] - x, dz = this.pz[i] - z
                const d = dx * dx + dz * dz
                if (d < bestD) { bestD = d; best = i }
            }
        }
        // refine on the segment best..best+1 or best-1..best
        const ds = this.ds
        let i0 = best, i1 = this.wrapIdx(best + 1)
        if (!this.closed && best === this.n) { i0 = this.n - 1; i1 = this.n }
        let ax = this.px[i0], az = this.pz[i0]
        let sx = this.px[i1] - ax, sz = this.pz[i1] - az
        let segLen2 = sx * sx + sz * sz || 1
        let u = ((x - ax) * sx + (z - az) * sz) / segLen2
        if (u < 0 && (this.closed || i0 > 0)) {
            i1 = i0; i0 = this.wrapIdx(i0 - 1)
            ax = this.px[i0]; az = this.pz[i0]
            sx = this.px[i1] - ax; sz = this.pz[i1] - az
            segLen2 = sx * sx + sz * sz || 1
            u = ((x - ax) * sx + (z - az) * sz) / segLen2
        }
        let beyond = 0
        if (!this.closed) {
            const segLen = Math.sqrt(segLen2)
            if (u < 0 && i0 === 0) beyond = -u * segLen
            else if (u > 1 && i1 === this.n) beyond = (u - 1) * segLen
        }
        u = Math.max(0, Math.min(1, u))
        const cx = ax + sx * u, cz = az + sz * u
        const rx = lerp(this.rx[i0], this.rx[i1], u), rz = lerp(this.rz[i0], this.rz[i1], u)
        out.s = this.wrapS((i0 + u) * ds)
        if (this.closed && i0 === this.n - 1 && i1 === 0) out.s = this.wrapS((this.n - 1 + u) * ds)
        out.lat = (x - cx) * rx + (z - cz) * rz
        out.idx = u < 0.5 ? i0 : i1
        out.y = lerp(this.py[i0], this.py[i1], u)
        out.beyond = beyond
        return out
    }

    /** Max curvature magnitude in [s, s + ahead]. */
    maxCurvAhead(s: number, ahead: number): number {
        let m = 0
        const step = SAMPLE_DS * 2
        for (let d = 0; d <= ahead; d += step) m = Math.max(m, Math.abs(this.curvatureAt(s + d)))
        return m
    }

    /** Main-line equivalent distance for a position on branch `b` at branch distance `sb`. */
    branchToMain(b: Branch, sb: number): number {
        const u = clamp((sb - b.bFrom) / Math.max(1, b.bTo - b.bFrom), 0, 1)
        const span = this.closed ? ((b.mainTo - b.mainFrom) % this.length + this.length) % this.length : b.mainTo - b.mainFrom
        return this.wrapS(b.mainFrom + span * u)
    }

    /** Jump whose chasm contains main distance s (or null). */
    jumpGapAt(s: number): JumpInfo | null {
        for (const j of this.jumps) { const d = this.deltaS(j.lipS, s); if (d > 0 && d < j.gap) return j }
        return null
    }
}

export function lerp(a: number, b: number, t: number) { return a + (b - a) * t }
export function wrapAngle(a: number) {
    while (a > Math.PI) a -= Math.PI * 2
    while (a < -Math.PI) a += Math.PI * 2
    return a
}
export function clamp(v: number, lo: number, hi: number) { return v < lo ? lo : v > hi ? hi : v }

/** Deterministic PRNG (mulberry32). */
export function rng(seed: number) {
    let a = seed >>> 0
    return () => {
        a = (a + 0x6d2b79f5) >>> 0
        let t = a
        t = Math.imul(t ^ (t >>> 15), t | 1)
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
}

/** Track cache: the same geometry object is reused across races. */
const cache = new Map<string, Track>()
export function getTrack(geo: TrackGeo): Track {
    const key = geo.id + ':' + JSON.stringify([geo.points, geo.sections, geo.jumps, geo.branches, geo.edge, geo.width])
    let t = cache.get(key)
    if (!t) { t = new Track(geo); cache.set(key, t) }
    return t
}
