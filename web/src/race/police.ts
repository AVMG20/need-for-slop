// Police, now and then at night. A few patrol cars stand or cruise along the route, lit up so you see them in time: keep
// your distance, take the other lane or let a rival draw them. Whoever comes past close and fast (or runs into one) gets
// chased for a short while, rivals as much as you. At the highest heat there may be one roadblock with a wide gap.
// Runs on whoever simulates the AI (solo or multiplayer host); the others only see the cars.
import type { CarStats } from '../shared/types'
import type { Hazard } from './ai'
import type { Prop } from './props'
import type { RaceSim, Racer } from './sim'
import { clamp, rng } from './track'
import type { CarDims } from './vehicle'

export type CopKind = 'patrol' | 'interceptor'
/** quit = gave up, rolling out of the way */
export type CopMode = 'off' | 'parked' | 'cruise' | 'chase' | 'block' | 'quit' | 'wrecked'

export interface Cop {
    kind: CopKind
    mode: CopMode
    /** light bar on */
    siren: boolean
    /** id of the racer it is after */
    target: string
    hp: number
    /** s in the current mode */
    t: number
    /** which side of the road it keeps to (-1 left, 1 right) */
    side: number
    /** s until it leans on its target again */
    lean: number
    far: number
    /** racers that already went past without bothering it */
    ignored: Set<string>
}

export interface SpikeStrip { id: number, s: number, lat0: number, lat1: number, hit: Set<string> }
export interface Roadblock { id: number, s: number, gap: number, gapHalf: number, spikes: boolean }

/** Which cars there are, by heat. Every client builds the same pool. */
export const COP_POOL: Record<number, CopKind[]> = { 0: [], 1: ['patrol', 'patrol'], 2: ['patrol', 'patrol', 'interceptor'], 3: ['patrol', 'interceptor', 'patrol', 'patrol'] }
/** Patrols on the whole route, by heat. */
const PATROLS = [0, 2, 3, 3]
export const COP_DIMS: Record<CopKind, CarDims> = {
    patrol: { length: 4.85, width: 1.9, wheelbase: 2.85, trackWidth: 1.6, wheelRadius: 0.34, height: 1.48 },
    interceptor: { length: 4.55, width: 1.94, wheelbase: 2.68, trackWidth: 1.64, wheelRadius: 0.35, height: 1.28 },
}

/** Police cars are built to match what you drive: they can hang on, and you can get away. */
export function copStats(kind: CopKind, you: CarStats): CarStats {
    const fast = kind === 'interceptor'
    return {
        topSpeed: you.topSpeed * (fast ? 1.12 : 1.03), accel: you.accel * (fast ? 0.78 : 0.92), grip: Math.max(0.9, you.grip * (fast ? 1.04 : 0.98)),
        braking: Math.max(0.95, you.braking * 1.05), handling: 0.72, driftiness: 0.25, mass: fast ? 1560 : 1700, nitro: 4, drive: 'awd',
    }
}

/** A chase is over after this long, or when the target is this far ahead. */
const CHASE_TIME = 16
const LOSE_DIST = 85
/** Passing closer than this and faster than that is asking for it. */
const NOTICE_SIDE = 5.6
const NOTICE_SPEED = 25
const SPAWN_AHEAD = 480

const BUST_TIME = 5.5
const BUST_SPEED = 2.2

/** Busted meter of one human car: only fills while it really stands still with the police right beside it. */
export function bustedStep(value: number, car: Racer, cops: Racer[], dt: number): number {
    const v = car.veh
    const caught = v.speed < BUST_SPEED && !car.finished && cops.some(c => c.cop!.mode === 'chase' && c.cop!.target === car.spec.id && c.veh.pos.distanceToSquared(v.pos) < 81)
    return clamp(value + (caught ? dt / BUST_TIME : -dt / 1.2), 0, 1)
}

export class Police {
    readonly hazards: Hazard[] = []
    block: Roadblock | null = null
    private rand: () => number
    /** race distances where a patrol waits, still to come */
    private posts: number[] = []
    private blockAt = Infinity
    private blockProps: Prop[] = []

    constructor(private sim: RaceSim, heat: number, seed: number) {
        const r = this.rand = rng(seed * 17 + 3), L = sim.raceLength, n = PATROLS[heat]
        for (let i = 0; i < n; i++) this.posts.push(L * (0.16 + 0.68 * (i + 0.2 + 0.6 * r()) / n))
        if (heat >= 3 && r() < 0.7) this.blockAt = L * (0.5 + 0.28 * r())
        const from = Math.max(0, ...sim.racers.map(x => x.veh.raceDist))
        this.posts = this.posts.filter(d => d > from + 150)
        if (this.blockAt < from + 400) this.blockAt = Infinity
    }

    update(dt: number) {
        const sim = this.sim
        for (const r of sim.cops) this.unit(r, dt)
        const humans = sim.racers.filter(r => !r.spec.isAI && !r.finished && !r.out)
        if (!humans.length) return
        const lead = humans.reduce((a, b) => (b.veh.raceDist > a.veh.raceDist ? b : a))
        const dist = lead.veh.raceDist
        if (this.posts.length && dist > this.posts[0] - SPAWN_AHEAD) {
            const free = sim.cops.find(c => c.cop!.mode === 'off')
            if (free) { this.post(free, lead, this.posts[0]); this.posts.shift() } else if (dist > this.posts[0] - 200) this.posts.shift()
        }
        if (!this.block && dist > this.blockAt - 620) { if (this.setBlock(lead) || dist > this.blockAt) this.blockAt = Infinity }
        this.updateBlock()
    }

    private spawn(r: Racer, s: number, lat: number, turn: number, dist: number, mode: CopMode, side: number) {
        const v = r.veh, t = this.sim.track
        v.renew(1)
        v.placeAt(t, t.wrapS(s), lat, dist)
        v.yaw = v.prevYaw = v.yaw + turn
        v.frozen = mode === 'parked' || mode === 'block'
        r.ai = this.sim.makeDriver(r, 0.9)
        r.ai.steady = true
        Object.assign(r.cop!, { mode, siren: true, t: 0, far: 0, target: '', lean: 4, side, hp: r.cop!.kind === 'interceptor' ? 30 : 24, ignored: new Set() } satisfies Partial<Cop>)
        r.hitBy = null
    }

    private off(r: Racer) {
        Object.assign(r.cop!, { mode: 'off', siren: false, target: '' } satisfies Partial<Cop>)
        r.veh.frozen = true
        r.veh.pos.set(0, -500, 0)
        r.veh.vel.set(0, 0, 0)
    }

    /** Straight, solid, not near a jump, a shortcut or the finish. */
    private goodSpot(s: number, straight = 0.007): boolean {
        const t = this.sim.track, i = t.idxAt(s)
        if (t.maxCurvAhead(s - 40, 60) > straight || t.gap[i] || t.surf[i] > 0) return false
        if (t.jumps.some(j => Math.abs(t.deltaS(j.lipS, s)) < 90 + j.gap)) return false
        return !t.branches.some(b => { const d = t.deltaS(b.mainFrom - 60, s); return d > 0 && d < t.deltaS(b.mainFrom, b.mainTo) + 130 })
    }

    /** A patrol at race distance `at`: parked on the shoulder, or cruising along. */
    private post(r: Racer, lead: Racer, at: number) {
        const t = this.sim.track, v = lead.veh
        for (let k = 0; k < 14; k++) {
            const dist = at + k * 14, s = t.wrapS(v.mainS + dist - v.raceDist)
            if (!this.goodSpot(s, 0.016)) continue
            const side = this.rand() < 0.5 ? -1 : 1, hw = t.hw[t.idxAt(s)]
            if (this.rand() < 0.6) this.spawn(r, s, side * (hw - 0.4), -side * 0.22, dist, 'parked', side)
            else {
                this.spawn(r, s, side * hw * 0.55, 0, dist, 'cruise', side)
                r.veh.vel.set(r.veh.forwardX * 12, 0, r.veh.forwardZ * 12)
            }
            return
        }
    }

    private chase(r: Racer, target: Racer) {
        Object.assign(r.cop!, { mode: 'chase', siren: true, target: target.spec.id, t: 0, far: 0, lean: 5 + this.rand() * 3 } satisfies Partial<Cop>)
        r.veh.frozen = false
    }

    /** Somebody ran into it. */
    provoke(r: Racer, by: Racer) {
        const m = r.cop!.mode
        if (!by.cop && !by.finished && (m === 'parked' || m === 'cruise' || m === 'block')) this.chase(r, by)
    }

    /** One police car for one step. Its driving is AIDriver with orders. */
    private unit(r: Racer, dt: number) {
        const c = r.cop!, v = r.veh, sim = this.sim
        c.t += dt
        if (c.mode === 'off') return
        const racers = sim.racers.filter(x => !x.finished && !x.out)
        if (c.mode === 'wrecked') { if (c.t > 9) this.off(r); return }
        if (c.mode === 'quit') {
            r.ai!.order = { lat: c.side * sim.track.halfWidthAt(v.mainS) * 0.7, speed: 11 }
            if (c.t > 4 && racers.every(x => Math.abs(x.veh.raceDist - v.raceDist) > 170)) this.off(r)
            return
        }
        if (c.mode !== 'chase') {
            if (c.mode === 'cruise') { r.ai!.order = { lat: c.side * sim.track.halfWidthAt(v.mainS) * 0.55, speed: 13 }; v.aiPower = 0.7 }
            for (const x of racers) {
                const gap = x.veh.raceDist - v.raceDist
                if (gap < 0 || gap > 25 || c.ignored.has(x.spec.id)) continue
                c.ignored.add(x.spec.id)
                const close = Math.abs(x.veh.pathLat - v.pathLat) < NOTICE_SIDE && x.veh.path === v.path
                // rivals get lucky now and then, you have to earn it
                if (c.mode !== 'block' && close && x.veh.speed > NOTICE_SPEED && (!x.spec.isAI || this.rand() < 0.6)) { this.chase(r, x); return }
            }
            // everybody is past
            if (racers.every(x => x.veh.raceDist - v.raceDist > 190) || c.t > 90) this.off(r)
            return
        }
        // ---- chase
        const target = racers.find(x => x.spec.id === c.target)
        const gap = target ? target.veh.raceDist - v.raceDist : 1e9
        c.far = gap > LOSE_DIST || gap < -60 ? c.far + dt : 0
        if (!target || c.far > 1.2 || c.t > CHASE_TIME + (c.kind === 'interceptor' ? 4 : 0)) {
            // enough: lights off, let them go
            Object.assign(c, { mode: 'quit', siren: false, target: '', t: 0 } satisfies Partial<Cop>)
            v.aiPower = v.aiGrip = 1
            return
        }
        const tv = target.veh
        const push = clamp((gap - 14) / 50, 0, 1)
        v.aiPower = 1 + 0.35 * push
        v.aiGrip = 1 + 0.1 * push
        r.ai!.pace = 1 + 0.04 * push
        c.lean -= dt
        if (v.path !== tv.path || gap > 22) { r.ai!.order = null; return }
        // sits behind a rear corner; every few seconds it pulls up and leans in once, no more than a nudge
        const lean = c.lean < 0
        if (c.lean < -1.1) { c.lean = 5 + this.rand() * 4; c.side = -c.side }
        const lat = tv.pathLat + c.side * (lean ? 1.2 : 1.9)
        r.ai!.order = { lat, speed: tv.speed + (lean ? 2.5 : clamp((gap - 9) * 0.8, -4, 4)) }
    }

    // ---- the roadblock -------------------------------------------------------------------------------------

    private setBlock(lead: Racer): boolean {
        const sim = this.sim, t = sim.track, v = lead.veh
        const free = sim.cops.filter(c => c.cop!.mode === 'off')
        const spikes = this.rand() < 0.35
        if (free.length < (spikes ? 1 : 2)) return false
        for (let k = 0; k < 16; k++) {
            const dist = this.blockAt + k * 20, s = t.wrapS(v.mainS + dist - v.raceDist)
            const hw = t.hw[t.idxAt(s)]
            if (!this.goodSpot(s) || hw < 5.4 || dist > sim.raceLength - 250) continue
            // more than half of the road stays open, always along one side
            const gapHalf = Math.min(4.2, hw * 0.55)
            const side = this.rand() < 0.5 ? -1 : 1, gap = side * (hw - gapHalf)
            this.block = { id: 1 + Math.floor(this.rand() * 1e6), s, gap, gapHalf, spikes }
            const lat0 = side > 0 ? -hw : gap + gapHalf, lat1 = side > 0 ? gap - gapHalf : hw, span = lat1 - lat0
            if (spikes) {
                sim.addSpikes({ id: this.block.id, s, lat0, lat1, hit: new Set() })
                this.spawn(free[0], s + 9, -side * (hw - 0.6), side * 0.5, dist + 9, 'block', -side)
            } else {
                // nose to nose across the closed part, boards in front of them
                const n = span > 7.5 ? 2 : 1
                for (let i = 0; i < n; i++) this.spawn(free[i], s + i * 1.5, lat0 + span * (i + 0.5) / n, (Math.PI / 2 - 0.22) * (i ? 1 : -1), dist, 'block', -side)
            }
            this.hazards.push({ s, gapLat: gap, gapHalf })
            this.blockProps = sim.placeBlockProps(this.block)
            return true
        }
        return false
    }

    /** Clears it away once everybody is well past. */
    private updateBlock() {
        const b = this.block
        if (!b) return
        const t = this.sim.track
        const near = this.sim.racers.some(r => { const d = t.deltaS(r.veh.mainS, b.s); return !r.finished && !r.out && d > -70 && d < 1200 })
        if (near) return
        this.sim.clearBlock(b.id, this.blockProps)
        this.blockProps = []
        this.hazards.length = 0
        this.block = null
    }
}
