// AI drivers. They use the same car as the player and read the road like one: a racing line with a speed for every
// meter of it, a lane chosen a few times a second from what is around (cars, roadblocks, slipstream, a door to shut),
// and a character that decides how much they risk, what they do when somebody leans on them and how often they get it
// wrong.
import { clamp, lerp, rng, SURF_GRIP, Track } from './track'
import { G, type CarInput, type Vehicle } from './vehicle'

export class RacingLine {
    readonly lat: Float32Array
    readonly curv: Float32Array
    readonly n: number
    constructor(readonly track: Track, maxHalf = Infinity) {
        const n = this.n = track.n
        const lat = this.lat = new Float32Array(n + 1)
        const margin = 1.75
        const px = track.px, pz = track.pz, rx = track.rx, rz = track.rz
        const P = (i: number, out: number[]) => {
            const j = track.wrapIdx(i)
            out[0] = px[j] + rx[j] * lat[j]; out[1] = pz[j] + rz[j] * lat[j]
        }
        const a = [0, 0], b = [0, 0]
        for (const [k, iters] of [[14, 160], [8, 160], [4, 120]] as const) {
            for (let it = 0; it < iters; it++) {
                for (let i = 0; i <= n; i++) {
                    if (!track.closed && (i < k || i > n - k)) { lat[i] *= 0.9; continue }
                    P(i - k, a); P(i + k, b)
                    const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2
                    const target = (mx - px[i]) * rx[i] + (mz - pz[i]) * rz[i]
                    const lim = Math.max(0, Math.min(track.hw[i], maxHalf) - margin)
                    lat[i] = clamp(lat[i] + (target - lat[i]) * 0.55, -lim, lim)
                }
                if (track.closed) lat[n] = lat[0]
            }
        }
        // curvature of the racing line
        const yaw = new Float32Array(n + 1)
        for (let i = 0; i <= n; i++) {
            P(i - 1, a); P(i + 1, b)
            yaw[i] = Math.atan2(-(b[0] - a[0]), -(b[1] - a[1]))
        }
        const ds = track.length / n
        const raw = new Float32Array(n + 1)
        for (let i = 0; i <= n; i++) {
            let d = yaw[track.wrapIdx(i + 3)] - yaw[track.wrapIdx(i - 3)]
            while (d > Math.PI) d -= Math.PI * 2
            while (d < -Math.PI) d += Math.PI * 2
            raw[i] = d / (6 * ds)
        }
        this.curv = new Float32Array(n + 1)
        for (let i = 0; i <= n; i++) {
            let acc = 0, w = 0
            for (let k = -4; k <= 4; k++) { const wk = 5 - Math.abs(k); acc += raw[track.wrapIdx(i + k)] * wk; w += wk }
            this.curv[i] = acc / w
        }
    }

    latAt(s: number): number {
        const t = this.track
        s = t.wrapS(s)
        const f = s / t.length * t.n
        let i = Math.floor(f); if (i >= t.n) i = t.n - 1
        return this.lat[i] + (this.lat[i + 1] - this.lat[i]) * (f - i)
    }
}

const lineCache = new WeakMap<Track, RacingLine>()
/** `maxHalf` keeps the line of a shortcut inside its own lane where it still overlaps the main road. */
export function getRacingLine(track: Track, maxHalf = Infinity): RacingLine {
    let l = lineCache.get(track)
    if (!l) { l = new RacingLine(track, maxHalf); lineCache.set(track, l) }
    return l
}

/** What a driver is like, 0..1 each. */
export interface Character {
    /** brakes late, squeezes into gaps, leans on people */
    nerve: number
    /** keeps it clean; low = mistakes, more of them under pressure */
    calm: number
    /** slides through hairpins, dumps nitro early */
    show: number
    /** remembers who hit it */
    temper: number
}

/** Something on the road to steer around: only `gapLat` +- `gapHalf` is free at main-line distance `s`. */
export interface Hazard { s: number, gapLat: number, gapHalf: number }

export interface Traffic {
    cars: Vehicle[]
    hazards: Hazard[]
    started: boolean
}

/** Speed for every sample of the line: what the corners allow, then braking distances backwards from them. */
export function speedProfile(t: Track, curv: Float32Array, car: Vehicle, corner: number, brake: number): Float32Array {
    const n = t.n, tn = car.tune
    const v = new Float32Array(n + 1)
    const cap = tn.gearTop[tn.gearTop.length - 1]
    for (let i = 0; i <= n; i++) {
        const mu = tn.latG * corner * SURF_GRIP[t.surf[i]]
        const den = Math.abs(curv[i]) + 1e-5 - mu * tn.downforce / 4900
        v[i] = den <= 0 ? cap : Math.min(cap, Math.sqrt(mu / den))
    }
    const ds = t.length / n
    for (let p = 0; p < (t.closed ? 2 : 1); p++) {
        for (let i = n - 1; i >= 0; i--) {
            const j = t.closed ? (i + 1) % n : i + 1
            // brakes and corner share the same tyres: what the bend takes is not there for slowing down
            const side = Math.min(1, v[j] * v[j] * Math.abs(curv[i]) / (tn.latG * SURF_GRIP[t.surf[i]]))
            const a = tn.brakeA * brake * SURF_GRIP[t.surf[i]] * Math.sqrt(1 - 0.9 * side * side) - G * (t.ty[i] < 0 ? -t.ty[i] : 0)
            const lim = Math.sqrt(v[j] * v[j] + 2 * Math.max(2.5, a) * ds)
            if (v[i] > lim) v[i] = lim
        }
        if (t.closed) v[n] = v[0]
    }
    // a chasm needs enough speed over the lip
    for (const j of t.jumps) if (j.vNeed > 0) t.forRange(j.lipS - 70, j.lipS + j.gap + 4, i => { v[i] = Math.max(v[i], Math.min(cap, j.vNeed)) })
    return v
}

export class AIDriver {
    readonly line: RacingLine
    readonly skill: number
    char: Character
    /** never makes a mistake (reference driver of the telemetry scripts) */
    steady = false
    resetRequested = false
    /** set by the simulation: 1 = as good as it can, a bit under or over keeps the field together */
    pace = 1
    /** Police: where on the road to go (lateral) and how fast, instead of racing. */
    order: { lat: number, speed: number } | null = null
    private profile: Float32Array
    /** the same for somebody who follows the middle of the road, for when the line is taken */
    private offLine: Float32Array
    private bLines: RacingLine[] = []
    private bProfiles: Float32Array[] = []
    /** the shortcut taken at the next junction, -1 = none */
    private plan = -1
    private planned = new Set<number>()
    private rand: () => number
    /** 0 = on the racing line .. 1 = somewhere else on the road, where its speeds are not true */
    private off = 0
    private lane = 0                // where on the road it wants to be (lateral)
    private laneNow = 0
    private think = 0
    private cap = Infinity
    private stuck = 0
    /** where it last got any further, and how long ago */
    private reached = -Infinity
    private idle = 0
    private reverse = 0
    private backedOut = -99
    private mistake: 'late' | 'wide' | 'lift' | null = null
    private mistakeT = 0
    private nextMistake: number
    private phase: number
    private nitroT = 0
    private shaken = 0              // s of being careful after a hit
    private grudge: Vehicle | null = null
    private grudgeT = 0
    private flick = 0
    private launch: number
    private t = 0

    constructor(readonly car: Vehicle, readonly track: Track, skill: number, seed: number, private kind: 'racer' | 'police' = 'racer', perfect?: { corner: number, brake: number }) {
        this.line = getRacingLine(track)
        const s = this.skill = clamp(skill, 0, 1)
        const r = this.rand = rng(seed)
        this.char = { nerve: clamp(r() * 0.8 + s * 0.25, 0, 1), calm: clamp(r() * 0.55 + s * 0.5, 0, 1), show: r(), temper: r() }
        // police only have to look busy; racers know their corners, the power of their car is what sets them apart
        const [c0, c1, b0, b1] = kind === 'racer' ? [0.73, 0.3, 0.88, 0.1] : [0.53, 0.32, 0.6, 0.32]
        const corner = perfect?.corner ?? c0 + c1 * s + 0.02 * this.char.nerve, brake = perfect?.brake ?? b0 + b1 * s + 0.05 * this.char.nerve
        this.profile = speedProfile(track, this.line.curv, car, corner, brake)
        this.offLine = speedProfile(track, track.curv, car, corner, brake)
        for (const b of track.branches) {
            const bl = getRacingLine(b.track, b.track.halfWidth)
            this.bLines.push(bl)
            const line = speedProfile(b.track, bl.curv, car, corner, brake), mid = speedProfile(b.track, b.track.curv, car, corner, brake)
            this.bProfiles.push(line.map((v, i) => Math.min(v, mid[i] * 1.05)))
        }
        this.nextMistake = 14 + r() * 40 * (0.4 + this.char.calm)
        this.phase = r() * 100
        this.launch = 0.05 + (1 - s) * 0.5 * r()
        this.laneNow = this.lane = car.pathLat
        car.careful = true
    }

    /** Somebody hit it: careful for a moment, and maybe not forgiving. */
    onHit(strength: number, by: Vehicle | null) {
        if (strength < 1.5) return
        this.shaken = Math.max(this.shaken, clamp(strength * 0.07, 0.1, 0.7) * (1.2 - this.char.nerve))
        if (by && this.rand() < this.char.temper * 0.7) { this.grudge = by; this.grudgeT = 6 + this.rand() * 8 }
    }

    private profileAt(s: number): number {
        const i = this.track.idxAt(s)
        return lerp(this.profile[i], Math.min(this.profile[i], this.offLine[i]), this.off)
    }

    /** Target speed d meters ahead on the path this car takes. */
    private speedAhead(d: number): number {
        const car = this.car, t = this.track
        if (car.path >= 0) {
            const b = t.branches[car.path]
            const sb = car.bproj.s + d
            return sb < b.bTo ? this.bProfiles[car.path][b.track.idxAt(sb)] : this.profileAt(b.mainTo + sb - b.bTo)
        }
        if (this.plan >= 0) {
            const b = t.branches[this.plan]
            const to = t.deltaS(car.mainS, b.mainFrom)
            if (to >= (b.geo.gentle ? -60 : 0) && d > to && b.bFrom + d - to < b.bTo) return this.bProfiles[this.plan][b.track.idxAt(b.bFrom + d - to)]
        }
        return this.profileAt(car.mainS + d)
    }

    /** Point to steer at, `look` meters ahead, `offset` meters beside the racing line. */
    private aim(look: number, out: number[]) {
        const car = this.car, t = this.track
        let tr = t, line = this.line, s = car.mainS + look
        if (car.path >= 0) {
            const b = t.branches[car.path]
            const sb = car.bproj.s + look
            if (sb < b.bTo) { tr = b.track; line = this.bLines[car.path]; s = sb } else s = b.mainTo + sb - b.bTo
        } else if (this.plan >= 0) {
            const b = t.branches[this.plan]
            const to = t.deltaS(car.mainS, b.mainFrom)
            if (to >= (b.geo.gentle ? -60 : -2) && look > to) { tr = b.track; line = this.bLines[this.plan]; s = Math.min(b.bTo, b.bFrom + look - (b.geo.gentle ? to : Math.max(0, to))) }
        }
        const room = tr.hw[tr.idxAt(s)] - 1.2
        const lat = clamp(line.latAt(s) + (tr === t ? this.laneNow : 0), -room, room)
        const f = tr.frameAt(s)
        out[0] = f.pos.x + f.right.x * lat
        out[1] = f.pos.z + f.right.z * lat
    }
    private target = [0, 0]

    /** Picks the lane with the least trouble. Offsets are relative to the racing line. */
    private chooseLane(tr: Traffic) {
        const car = this.car, t = this.track, c = this.char
        this.cap = Infinity
        const i = car.path >= 0 ? 0 : car.proj.idx
        const hw = car.path >= 0 ? t.branches[car.path].track.hw[car.bproj.idx] : t.hw[i]
        const room = hw - 1.25
        const u = car.speed
        const lineLat = car.path >= 0 ? car.pathLat : this.line.latAt(car.mainS + 6 + u * 0.35)
        // in a twisty bit there is one line; side by side is for the straights
        const corner = car.path >= 0 ? 0.5 : Math.min(1, t.maxCurvAhead(car.mainS, 8 + u * 1.1) * 48)
        const near: { gap: number, lat: number, at: number, v: number, car: Vehicle }[] = []
        const pt = car.path >= 0 ? t.branches[car.path].track : t, pi = car.path >= 0 ? car.bproj.idx : i
        for (const o of tr.cars) {
            if (o === car) continue
            let gap = o.raceDist - car.raceDist, olat = o.pathLat
            if (t.closed) { const L = t.length; gap = ((gap % L) + L * 1.5) % L - L / 2 }
            if (o.path !== car.path) {
                // on the other road at a junction: only matters when it really is close by
                const dx = o.pos.x - car.pos.x, dz = o.pos.z - car.pos.z
                if (dx * dx + dz * dz > 1600 || Math.abs(o.pos.y - car.pos.y) > 2) continue
                gap = dx * pt.tx[pi] + dz * pt.tz[pi]
                olat = car.pathLat + dx * pt.rx[pi] + dz * pt.rz[pi]
            }
            if (gap < -14 || gap > 24 + u * 0.7) continue
            // where it will be in a moment, not where it is
            const drift = o.vel.x * pt.rx[pi] + o.vel.z * pt.rz[pi]
            near.push({ gap, lat: clamp(olat + clamp(drift, -6, 6) * 0.45, -room, room), at: olat, v: o.speed, car: o })
        }
        let best = 0, bestCost = Infinity
        const width = car.halfW * 2 + 0.55
        const step = Math.max(0.8, room / 6)
        // the racing line itself comes first, then the lanes across the road
        for (let lat = -room - step; lat <= room + 0.01; lat += step) {
            if (lat < -room) lat = clamp(lineLat, -room, room)
            const first = bestCost === Infinity, off = lat - lineLat
            let cost = off * off * (0.08 + 0.62 * corner) + Math.abs(off - this.lane) * 0.5
            for (const o of near) {
                const side = Math.abs(lat - o.lat)
                const overlap = clamp(1.35 - side / width, 0, 1)
                const closing = u - o.v
                if (o.gap > 4.5) {
                    // catching it: the sooner we get there, the more its lane costs
                    const time = closing > 0.5 ? (o.gap - 4.5) / closing : 99
                    cost += overlap * (time < 2.6 ? 26 / (0.6 + time) : o.gap < 9 ? 9 : 0)
                    // otherwise sit in its slipstream
                    if (time >= 2.6 && u > 28 && corner < 0.15 && o.gap > 6 && o.gap < 9 + u * 0.3) cost -= clamp(1 - side, 0, 1) * 3 * this.skill
                } else if (o.gap > -4.5) {
                    const to = lat - car.pathLat, his = o.lat - car.pathLat
                    const through = to * his > 0 && Math.abs(to) > Math.abs(his) - width      // no moving through somebody
                    cost += overlap * 45 + (through ? 45 : 0)
                    if (o.car === this.grudge) cost -= clamp(1 - Math.abs(side - width * 0.8) / 1.2, 0, 1) * 46
                } else if (closing < -0.5 && c.nerve > 0.45) cost -= clamp(1 - side / 1.5, 0, 1) * 4 * c.nerve      // shut the door
            }
            for (const h of tr.hazards) {
                const d = t.deltaS(car.mainS, h.s)
                if (d > -6 && d < 170 && Math.abs(lat - h.gapLat) > h.gapHalf - 1.1) cost += 90 * (1.2 - d / 170) * clamp(Math.abs(lat - h.gapLat) / 3, 0.5, 2)
            }
            if (cost < bestCost) { bestCost = cost; best = off }
            if (first) lat = -room - step
        }
        this.lane = best
        // still behind somebody: match speed instead of ramming (hot heads leave less room)
        for (const o of near) {
            if (o.gap < 3 || Math.min(Math.abs(o.lat - car.pathLat), Math.abs(o.at - car.pathLat)) > width * 0.92) continue
            const safe = 5.4 - c.nerve * 0.5
            if (u > o.v) this.cap = Math.min(this.cap, o.v + Math.sqrt(2 * (4.5 + 3 * c.nerve) * Math.max(0, o.gap - safe)) + c.nerve * 0.7 - 0.2)
        }
        // coming out of a shortcut: slot in behind whoever is on the main road
        if (car.path >= 0) {
            const b = t.branches[car.path], left = b.bTo - car.bproj.s
            if (left < 70) for (const o of tr.cars) { const gap = o.raceDist - car.raceDist; if (o.path < 0 && gap > -7 && gap < 16) this.cap = Math.min(this.cap, Math.max(12, o.speed - 3)) }
        }
        for (const h of tr.hazards) {
            const d = t.deltaS(car.mainS, h.s)
            if (d > 0 && d < 90 && Math.abs(car.pathLat - h.gapLat) > h.gapHalf - 1) this.cap = Math.min(this.cap, 12 + d * 0.35)
        }
    }

    update(dt: number, tr: Traffic): CarInput {
        const car = this.car, t = this.track, s = this.skill, c = this.char
        const input: CarInput = { throttle: 0, brake: 0, steer: 0, handbrake: false, nitro: false }
        this.t += dt
        if (!tr.started) {
            input.throttle = 0.25 + 0.4 * Math.max(0, Math.sin(this.t * 3.1 + this.phase))
            return input
        }
        if (this.launch > 0) { this.launch -= dt; if (this.launch > 0) return input }
        const u = car.vel.x * car.forwardX + car.vel.z * car.forwardZ
        const speed = car.speed

        // ---- shortcuts: decided once per approach, the good ones know them
        for (const b of t.branches) {
            const to = t.deltaS(car.mainS, b.mainFrom)
            if (to > 0 && to < 120 && !this.planned.has(b.index)) {
                this.planned.add(b.index)
                this.plan = this.rand() < 0.2 + 0.5 * s ? b.index : -1
            }
            if (to < (b.geo.gentle ? -75 : -40) && to > -200 && this.plan === b.index && car.path !== b.index) this.plan = -1
            if (to > 300 || to < -300) this.planned.delete(b.index)
        }
        if (car.path >= 0) this.plan = car.path

        // ---- getting out of trouble
        if (this.reverse > 0) {
            this.reverse -= dt
            const tr2 = car.path >= 0 ? t.branches[car.path].track : t
            const i = car.path >= 0 ? car.bproj.idx : car.proj.idx
            const off = angleTo(car.yaw, tr2.yaw[i])
            input.brake = 1
            input.steer = clamp(off * 1.5, -1, 1)       // backwards the nose swings the other way
            if (this.reverse <= 0) this.stuck = 0
            return input
        }
        // rubbing against something at a crawl is stuck as well
        const rubbing = speed < 5 && car.wallScrape > 0
        this.stuck = speed < 2 || rubbing ? this.stuck + dt : Math.max(0, this.stuck - dt * (speed < 5 ? 0.3 : 2))
        if (this.stuck > 1 && this.stuck < 4.5) {
            const tr2 = car.path >= 0 ? t.branches[car.path].track : t
            const i = car.path >= 0 ? car.bproj.idx : car.proj.idx
            const along = car.forwardX * tr2.tx[i] + car.forwardZ * tr2.tz[i]
            if (along < 0.75 || rubbing) {
                // backing out did not help the last time: let the marshals put it back on the road
                if (this.t - this.backedOut < 9) { this.resetRequested = true; this.stuck = 0; return input }
                this.backedOut = this.t
                this.reverse = 0.9 + this.rand() * 0.5; this.stuck = 2
                return input
            }
        }
        // wheels turning but wedged, on the nose of a shortcut for instance
        this.idle += dt
        if (car.raceDist > this.reached + 4) { this.reached = car.raceDist; this.idle = 0 }
        if (this.stuck > 4.5 || this.idle > 5 || car.wrongWayTime > 2.5) { this.resetRequested = true; this.stuck = this.idle = 0; this.reached = -Infinity }

        // ---- moods
        this.shaken = Math.max(0, this.shaken - dt)
        if (this.grudgeT > 0 && (this.grudgeT -= dt) <= 0) this.grudge = null
        this.nextMistake -= dt * (this.pressured(tr) ? 1.8 : 1)
        if (this.nextMistake <= 0 && !this.steady) {
            const r = this.rand()
            this.mistake = r < 0.45 ? 'late' : r < 0.75 ? 'wide' : 'lift'
            this.mistakeT = 1 + this.rand() * 1.4
            this.nextMistake = 12 + this.rand() * 55 * (0.35 + c.calm)
        }
        if (this.mistakeT > 0 && (this.mistakeT -= dt) <= 0) this.mistake = null

        // ---- lane
        this.think -= dt
        if (this.think <= 0) { this.think = 0.12 + this.rand() * 0.05; this.chooseLane(tr) }
        if (this.order) { this.lane = this.order.lat - (car.path >= 0 ? 0 : this.line.latAt(car.mainS + 8)); this.cap = this.order.speed }
        const drift = Math.sin(this.t * 0.7 + this.phase) * 0.25 * (1 - s)
        const wide = this.mistake === 'wide' ? 1.6 * (1.3 - s) * -Math.sign(this.line.curv[Math.max(0, car.proj.idx)] || 1) : 0
        const move = this.order ? 7 : 3.4 + 2.2 * c.nerve
        this.laneNow += clamp(this.lane + drift + wide - this.laneNow, -move * dt, move * dt)

        const astray = car.path >= 0 ? 0 : Math.max(Math.abs(this.laneNow), Math.abs(this.lane) * 0.8, Math.abs(car.pathLat - this.line.latAt(car.mainS)) - 0.6)
        this.off = clamp((astray - 0.7) / 2.4, 0, 1)

        // ---- steering: pure pursuit, turned into the yaw rate the car can give
        let look = 5.5 + Math.max(0, u) * 0.36
        // there is no steering in the air: line up with the landing before the lip
        for (const j of t.jumps) { const d = t.deltaS(car.mainS, j.lipS); if (d > -4 && d < 45) look = Math.max(look, d + j.gap + 12 + u * 0.55) }
        this.aim(look, this.target)
        const dx = this.target[0] - car.pos.x, dz = this.target[1] - car.pos.z
        const right = -dx * car.forwardZ + dz * car.forwardX, ahead = dx * car.forwardX + dz * car.forwardZ
        const d2 = Math.max(9, right * right + ahead * ahead)
        const curv = -2 * right / d2                    // + = left
        input.steer = car.airborne ? 0 : clamp(-curv * Math.max(u, 3) / car.yawLimit(), -1, 1)
        if (ahead < 0 && speed < 6) input.steer = right > 0 ? 1 : -1

        // ---- speed
        let vT = Math.min(this.speedAhead(2 + Math.max(0, u) * 0.12), this.speedAhead(2 + Math.max(0, u) * 0.3)) * Math.sqrt(car.groundGrip)
        if (Math.abs(curv) > 0.004) vT = Math.min(vT, Math.sqrt(1.35 * car.latLimit(u) * car.groundGrip / Math.abs(curv)) + 1)
        vT *= this.pace * (1 - clamp(Math.abs(this.laneNow) - 1.5, 0, 3) * 0.012)
        if (this.mistake === 'late') vT *= 1.12 - 0.05 * s
        if (this.shaken > 0) vT = Math.min(vT, Math.max(8, speed * 0.99))
        vT = Math.min(vT, this.cap)
        if (car.drifting && speed > 7) {
            // sliding: aim along the way it moves, steer against the angle, and lift when it gets wide or too quick
            const vr = (-dx * car.vel.z + dz * car.vel.x) / speed
            const want = -2 * vr / d2 * u * u / (car.latLimit(speed) * car.groundGrip)
            const wide = Math.sign(car.slipAngle) * Math.max(0, Math.abs(car.slipAngle) - 0.2)
            input.steer = -clamp(want - wide * 2.2, -1, 1)
            input.throttle = u > vT + 1.5 ? 0 : Math.abs(car.slipAngle) > 0.55 ? 0.4 : 0.85
            if (u > vT + 4) input.brake = clamp((u - vT) * 0.1, 0.15, 0.8)
            return input
        }
        const err = vT - u
        if (err > 0) input.throttle = clamp(0.5 + err * 0.4, 0, 1)
        else if (err < -0.7) input.brake = clamp(-err * 0.3, 0.15, 1)
        else input.throttle = 0.3
        if (this.mistake === 'lift') input.throttle *= 0.3
        if (Math.abs(car.slipAngle) > 0.25) input.throttle *= 0.6

        // ---- a handbrake turn for the crowd
        if (this.flick > 0) {
            this.flick -= dt
            input.handbrake = true; input.throttle = 1; input.brake = 0
            input.steer = Math.sign(input.steer) || 1
        } else if (c.show > 0.55 && u > 15 && u < 38 && u < vT + 1 && Math.abs(input.steer) > 0.75 && Math.abs(curv) > 1 / 48 && !this.pressured(tr) && this.rand() < dt * 1.3 * c.show) this.flick = 0.16

        // ---- nitro. Racers burn it like people do: whenever the road ahead lets them go faster, down to the last drop
        if (this.kind === 'racer') {
            let open = u > 6 && car.nitro > (car.nitroActive ? 0.006 : 0.12)
            for (let d = 6; d <= 14 + u * 0.5 && open; d += 8) if (this.speedAhead(d) < u + 1) open = false
            this.nitroT = open ? 1 : 0
        } else {
            this.nitroT -= dt
            if (car.nitro > 0.35 - 0.2 * c.show && u > 12 && this.nitroT <= 0 && input.brake === 0 && Math.abs(input.steer) < 0.45) {
                const far = 60 + u * 1.6
                let open = true
                for (let d = 15; d <= far && open; d += 15) if (this.speedAhead(d) < Math.min(u + 9, car.tune.vTop * 0.98)) open = false
                if (open && this.rand() < dt * (0.8 + 1.6 * s)) this.nitroT = 0.9 + this.rand() * 1.8
            }
        }
        input.nitro = this.nitroT > 0 && input.brake === 0 && input.throttle > 0.6
        return input
    }

    private pressured(tr: Traffic) {
        for (const o of tr.cars) { const gap = o.raceDist - this.car.raceDist; if (gap < 0 && gap > -9) return true }
        return false
    }
}

function angleTo(from: number, to: number) {
    let d = to - from
    while (d > Math.PI) d -= Math.PI * 2
    while (d < -Math.PI) d += Math.PI * 2
    return d
}
