// The race itself, without anything to look at: cars, contacts, laps, slipstream, style, police, results. The session
// steps it at 120 Hz and turns its events into effects, sound and HUD; the scripts in tools/drive run it headless.
import * as THREE from 'three'
import type { CarVisual, RaceSetup, RacerSpec } from '../shared/types'
import { AIDriver, getRacingLine, type Traffic } from './ai'
import { bustedStep, COP_DIMS, COP_POOL, copStats, Police, type Cop, type Roadblock, type SpikeStrip } from './police'
import { PropField, type Prop, type PropHit } from './props'
import { StyleTracker } from './style'
import { clamp, lerp, type Track } from './track'
import { collideCars, NO_INPUT, STEP, Vehicle, type CarDims, type CarHit, type CarInput, type VehicleEvent } from './vehicle'

/** player = you, ai = driven here, remote = another client owns it (friends; AI and police too when you are not the host) */
export type Kind = 'player' | 'ai' | 'remote'

export interface Racer {
    spec: RacerSpec
    kind: Kind
    veh: Vehicle
    ai: AIDriver | null
    /** set for police cars */
    cop: Cop | null
    input: CarInput
    finished: boolean
    finishMs: number
    /** busted or gone: not racing any more */
    out: boolean
    lapTimes: number[]
    lapStartMs: number
    lapsDone: number
    /** last car that hit it, for takedowns */
    hitBy: { racer: Racer, time: number, speed: number } | null
    /** no contact with other cars until this sim time (after a respawn) */
    ghostUntil: number
}

export type SimEvent =
    | { type: 'car', racer: Racer, e: VehicleEvent }
    | { type: 'contact', a: Racer, b: Racer, hit: CarHit }
    | { type: 'prop', hit: PropHit, racer: Racer }
    | { type: 'lap', racer: Racer, lapMs: number }
    | { type: 'finish', racer: Racer }
    | { type: 'wreck', racer: Racer, by: Racer | null }
    | { type: 'respawn', racer: Racer }
    | { type: 'nearMiss', racer: Racer }
    | { type: 'police', what: 'ahead' | 'spotted' | 'interceptor' | 'roadblock' | 'spikes' | 'escaped', racer?: Racer }
    | { type: 'busted' }

export interface SimOptions {
    /** false when somebody else simulates the AI and the police */
    host: boolean
    playerId: string
    /** an AI drives the player's car (dev, telemetry) */
    autodrive?: number
    /** how close to the limit that AI takes corners and brakes (tools/drive/people.ts) */
    autopace?: { corner: number, brake: number }
}

export function dimsOf(v: CarVisual): CarDims {
    return { length: v.length, width: v.width, height: v.height, wheelbase: v.wheelbase, trackWidth: v.width * 0.84, wheelRadius: v.wheelRadius }
}

/** Share of the engine a driver gets out of the car. */
const paceOf = (skill: number) => 0.99 + 0.08 * skill
/** Nitro (tanks per second) a rival earns: people get theirs from drifts, near misses, launches and clean laps. */
const RIVAL_NITRO = 0.08

/** How far (m) the front rival is meant to be ahead of the best human, at the start and at the finish. */
const AHEAD_START = 72, AHEAD_END = 0
/** How long (s) the field takes to adapt; three times as quick at the end. */
const SETTLE_TIME = 10

const REV_ZONE: [number, number] = [0.62, 0.84]

export class RaceSim {
    readonly racers: Racer[] = []
    readonly cops: Racer[] = []
    /** racers and police, everything that can be bumped into */
    readonly all: Racer[] = []
    readonly player: Racer
    readonly props: PropField
    readonly raceLength: number
    readonly spikes: SpikeStrip[] = []
    police: Police | null = null
    style: StyleTracker
    events: SimEvent[] = []
    time = 0
    raceMs = 0
    started = false
    /** 0..1, your busted meter */
    busted = 0
    /** where the revs have to be when the light goes green */
    readonly revZone = REV_ZONE
    /** Moves remote cars; set by the session in multiplayer. */
    remoteUpdate: ((r: Racer) => void) | null = null
    /** A local car hit somebody else's: tell its owner. */
    remoteHit: ((target: Racer, impulse: THREE.Vector3) => void) | null = null
    host: boolean
    private propHits: PropHit[] = []
    private near = new Map<Racer, number>()
    private tick = 0
    private lastPlayerHit = -9

    constructor(readonly setup: RaceSetup, readonly track: Track, private opts: SimOptions) {
        this.host = opts.host
        this.raceLength = track.closed ? track.length * Math.max(1, setup.laps) : track.finishS - track.startS
        const add = (spec: RacerSpec, kind: Kind, dims: CarDims, cop: Cop | null = null): Racer => {
            const r: Racer = {
                spec, kind, veh: new Vehicle(spec.id, spec.car.stats, dims), ai: null, cop, input: { ...NO_INPUT },
                finished: false, finishMs: 0, out: false, lapTimes: [], lapStartMs: 0, lapsDone: 0, hitBy: null, ghostUntil: 0,
            }
            r.veh.damageEnabled = kind !== 'remote'
            ;(cop ? this.cops : this.racers).push(r)
            this.all.push(r)
            return r
        }
        this.player = add(setup.you, 'player', dimsOf(setup.you.car.visual))
        for (const o of setup.opponents) add(o, this.host ? 'ai' : 'remote', dimsOf(o.car.visual))
        for (const o of setup.remotes) add(o, 'remote', dimsOf(o.car.visual))
        COP_POOL[setup.heat ?? 0].forEach((kind, i) => {
            const you = [setup.you, ...setup.remotes].reduce((a, b) => (b.car.pr > a.car.pr ? b : a))
            const spec: RacerSpec = { id: `cop-${i + 1}`, name: 'Police', isAI: true, grid: 90 + i, car: { ...you.car, carId: kind, stats: copStats(kind, you.car.stats) } }
            const cop: Cop = { kind, mode: 'off', siren: false, target: '', hp: 0, t: 0, far: 0, lean: 0, side: 1, ignored: new Set() }
            add(spec, this.host ? 'ai' : 'remote', COP_DIMS[kind], cop).veh.damageScale = 0.5
        })
        // worked out now, so nothing stalls when a guest has to take over the AI mid-race
        getRacingLine(track)
        for (const b of track.branches) getRacingLine(b.track, b.track.halfWidth)
        this.props = new PropField(track, setup.seed)
        this.style = new StyleTracker(this.raceLength)
        this.reset()
    }

    makeDriver(r: Racer, skill: number): AIDriver {
        return new AIDriver(r.veh, this.track, skill, this.setup.seed * 31 + r.spec.grid * 7 + 1, r.cop ? 'police' : 'racer', r === this.player && !r.finished ? this.opts.autopace : undefined)
    }

    /** Everybody on the grid, ready to go. */
    reset() {
        const t = this.track
        this.time = this.raceMs = this.busted = this.tick = this.settle = 0
        this.started = false
        this.events.length = 0
        this.spikes.length = 0
        this.near.clear()
        this.announced.clear()
        this.hunted = false
        this.props.reset()
        this.style = new StyleTracker(this.raceLength)
        this.racers.slice().sort((a, b) => a.spec.grid - b.spec.grid).forEach((r, i) => {
            const { s, lat } = t.gridSlot(i)
            r.veh.renew(0.35)
            r.veh.damageEnabled = r.kind !== 'remote'
            r.veh.placeAt(t, s, lat, t.deltaS(t.startS, s))
            Object.assign(r, { finished: false, finishMs: 0, out: false, lapTimes: [], lapStartMs: 0, lapsDone: 0, hitBy: null, ghostUntil: 0, input: { ...NO_INPUT } })
            r.ai = r.kind === 'ai' ? this.makeDriver(r, r.spec.skill ?? 0.7) : r === this.player && this.opts.autodrive ? this.makeDriver(r, this.opts.autodrive) : null
        })
        for (const c of this.cops) {
            Object.assign(c.cop!, { mode: 'off', siren: false, target: '' })
            c.hitBy = null
            c.veh.renew(1)
            c.veh.pos.set(0, -500, 0)
            c.veh.prevPos.copy(c.veh.pos)
        }
        this.police = this.host && this.setup.heat > 0 ? new Police(this, this.setup.heat, this.setup.seed) : null
    }

    /** Green light. Returns true when you nailed the start. */
    go(): boolean {
        this.started = true
        this.raceMs = 0
        let perfect = false
        for (const r of this.racers) {
            if (r.kind === 'remote') continue
            const v = r.veh
            v.frozen = false
            if (r.ai) { if (Math.random() < 0.3 + 0.5 * r.ai.skill) v.vel.set(v.forwardX * 2.5, 0, v.forwardZ * 2.5) }
            else if (v.rpm01 > REV_ZONE[0] && v.rpm01 < REV_ZONE[1] && v.throttle > 0.1) {
                perfect = true
                v.vel.set(v.forwardX * 5, 0, v.forwardZ * 5)
                this.style.launch(v)
            } else if (v.rpm01 >= REV_ZONE[1] + 0.06) v.wheelSlip[2] = v.wheelSlip[3] = 1       // too many revs: just smoke
        }
        return perfect
    }

    step(player: CarInput) {
        this.time += STEP
        this.tick++
        if (this.started) this.raceMs += STEP * 1000
        if (this.started && this.tick % 4 === 0) this.slipstreams()
        if (this.started && this.tick % 30 === 0) this.keepTogether(STEP * 30)
        // ---- drivers
        const traffic: Traffic = { cars: this.all.filter(r => !r.out && !(r.cop && r.cop.mode === 'off') && !(r.finished && r.veh.speed < 3)).map(r => r.veh), hazards: this.police?.hazards ?? this.guestHazards, started: this.started }
        for (const r of this.all) {
            if (r.kind === 'remote') continue
            if (r.ai && (!r.cop || r.cop.mode === 'chase' || r.cop.mode === 'cruise' || r.cop.mode === 'quit')) {
                r.input = r.ai.update(STEP, traffic)
                if (r.ai.resetRequested) { r.ai.resetRequested = false; if (!r.cop && !r.finished) this.respawn(r) }
            } else r.input = r === this.player && !r.finished && !r.out ? player : NO_INPUT
            if (r.finished || r.out) this.rollOut(r)
        }
        // ---- cars
        for (const r of this.all) {
            if (r.kind === 'remote') this.remoteUpdate?.(r)
            else if (!(r.cop && r.cop.mode === 'off')) {
                const was = r.veh.wreckT
                r.veh.step(r.input, this.track, STEP)
                if (was > 0 && r.veh.wreckT <= 0 && !r.cop) this.respawn(r)
            }
        }
        this.contacts()
        // ---- things on the road
        for (const r of this.all) if (!(r.cop && r.cop.mode === 'off')) this.props.collide(r.veh, this.propHits)
        for (const hit of this.propHits) {
            const racer = this.all.find(r => r.veh === hit.car)!
            if (racer === this.player) this.style.smash(racer.veh)
            this.events.push({ type: 'prop', hit, racer })
        }
        this.propHits.length = 0
        this.props.update(STEP)
        if (this.spikes.length) this.checkSpikes()
        // ---- what happened
        for (const r of this.all) {
            if (!r.veh.events.length) continue
            for (const e of r.veh.events) { this.react(r, e); this.events.push({ type: 'car', racer: r, e }) }
            r.veh.events.length = 0
        }
        if (!this.started) return
        for (const r of this.racers) if (r.kind !== 'remote') this.progress(r)
        this.police?.update(STEP)
        const p = this.player
        if (!p.finished && !p.out) {
            this.nearMisses()
            this.style.update(p.veh, STEP)
            if (this.cops.length) {
                this.busted = bustedStep(this.busted, p, this.cops, STEP)
                this.watchPolice()
                if (this.busted >= 1) { p.out = true; p.veh.nitroActive = false; this.events.push({ type: 'busted' }) }
            }
        }
    }

    /** What the police mean to you, worked out here so it is the same for the host and everybody else. */
    private watchPolice() {
        const p = this.player
        for (const c of this.cops) {
            const m = c.cop!.mode, d = c.veh.raceDist - p.veh.raceDist
            if (m === 'off') this.announced.delete(c)
            else if ((m === 'parked' || m === 'cruise') && d > 0 && d < 300 && !this.announced.has(c)) { this.announced.add(c); this.events.push({ type: 'police', what: 'ahead', racer: c }) }
        }
        const b = this.roadblock, bd = b ? this.track.deltaS(p.veh.mainS, b.s) : -1
        if (b && bd > 0 && bd < 430 && !this.announced.has(b.id)) { this.announced.add(b.id); this.events.push({ type: 'police', what: b.spikes ? 'spikes' : 'roadblock' }) }
        const after = this.cops.find(c => c.cop!.mode === 'chase' && c.cop!.target === p.spec.id)
        if (after && !this.hunted) this.events.push({ type: 'police', what: after.cop!.kind === 'interceptor' ? 'interceptor' : 'spotted', racer: after })
        else if (!after && this.hunted) { this.style.escape(p.veh); this.events.push({ type: 'police', what: 'escaped' }) }
        this.hunted = !!after
    }
    private announced = new Set<Racer | number>()
    /** police are after you right now */
    hunted = false

    // ---- racing ------------------------------------------------------------------------------------------

    /** Behind somebody at speed the air is easier. */
    private slipstreams() {
        // the player's nitro comes from the style tracker; rivals earn theirs here, from the same things
        for (const { kind, veh } of this.racers) if (kind === 'ai' && !veh.nitroActive) veh.nitro = Math.min(1, veh.nitro + STEP * 4 * (RIVAL_NITRO + 0.055 * veh.draft + (veh.airborne ? 0.16 : 0)))
        for (const r of this.all) {
            const v = r.veh
            if (r.kind === 'remote' || (r.cop && r.cop.mode !== 'chase')) continue
            let best = 0
            if (v.speed > 24 && !v.airborne) for (const o of this.all) {
                if (o === r || (o.cop && o.cop.mode !== 'chase')) continue
                const dx = o.veh.pos.x - v.pos.x, dz = o.veh.pos.z - v.pos.z
                const ahead = dx * v.forwardX + dz * v.forwardZ
                const reach = 9 + v.speed * 0.3
                if (ahead < 4 || ahead > reach || o.veh.speed < 20) continue
                const side = Math.abs(-dx * v.forwardZ + dz * v.forwardX)
                best = Math.max(best, clamp(1.7 - side / 1.1, 0, 1) * clamp((reach - ahead) / (reach * 0.55), 0, 1))
            }
            // it builds up over a second, so weaving through does nothing
            v.draft += (best - v.draft) * Math.min(1, STEP * 4 * (best > v.draft ? 1.3 : 3))
        }
    }

    /**
     * The field stays within reach of the best human. Two parts, both small enough to go unnoticed: every rival eases off
     * a little when far ahead and pushes when far behind, and the whole field slowly settles on the pace of the race
     * (`settle`), so a careful driver and a quick one both get a race. How far they go is limited on both sides: at full push
     * they are as quick as people in the same car, so upgrades are what beats them, and in the first events they hardly wait
     * for anybody, so a stock car has to earn its first wins. Measured against real results with tools/drive/people.ts.
     */
    private keepTogether(dt: number) {
        const humans = this.racers.filter(r => !r.spec.isAI && !r.out)
        const rivals = this.racers.filter(r => r.kind === 'ai' && r.ai && !r.finished)
        if (!humans.length || !rivals.length) return
        const lead = Math.max(...humans.map(r => r.veh.raceDist))
        const early = clamp((this.raceMs - 3000) / 11000, 0, 1)
        const skill = rivals.reduce((a, r) => a + r.ai!.skill, 0) / rivals.length
        // early on the leader is up the road, towards the end it comes within reach
        const done = clamp(lead / this.raceLength, 0, 1), ahead = lerp(AHEAD_START, AHEAD_END, done)
        const front = Math.max(...rivals.map(r => r.veh.raceDist))
        if (humans.some(r => !r.finished)) this.settle = clamp(this.settle + clamp((front - lead - ahead) / 70, -1, 1) * early * dt * (1 + 2 * done) / SETTLE_TIME, -1, clamp(0.22 + (skill - 0.55) * 6, 0.2, 0.9))
        for (const r of rivals) {
            const ai = r.ai!, x = clamp((r.veh.raceDist - lead) / 160, -0.8, 1) * early
            const ease = 0.32 - 0.08 * ai.skill, waits = this.settle > 0
            r.veh.aiPower = Math.min(1.3, paceOf(ai.skill) * (1 - (x > 0 ? ease : 0.07) * x) * (1 - (waits ? 0.42 : 0.2) * this.settle))
            ai.pace = Math.min(1.06, (1 - (x > 0 ? 0.075 : 0.03) * x) * (1 - (waits ? 0.3 : 0.06) * this.settle))
        }
    }
    /** -1 = the field pushes .. 1 = it waits */
    private settle = 0

    private progress(r: Racer) {
        const v = r.veh
        if (r.finished || r.out) return
        if (this.track.closed) {
            const laps = Math.floor(v.raceDist / this.track.length)
            if (laps > r.lapsDone && v.raceDist > 0) {
                r.lapsDone = laps
                const lapMs = this.raceMs - r.lapStartMs
                r.lapTimes.push(lapMs)
                r.lapStartMs = this.raceMs
                this.events.push({ type: 'lap', racer: r, lapMs })
            }
        }
        if (v.raceDist >= this.raceLength) {
            r.finished = true
            r.finishMs = this.raceMs
            v.damageEnabled = false
            if (!this.track.closed) r.lapTimes = [this.raceMs]
            this.events.push({ type: 'finish', racer: r })
        }
    }

    /** After the line: the autopilot takes over and lets it roll out. */
    private rollOut(r: Racer) {
        if (!r.ai && r.finished) r.ai = this.makeDriver(r, 0.6)
        const left = this.track.closed ? 999 : this.track.length - r.veh.mainS
        // each one stops a bit further back than the one before it
        const queue = this.track.closed ? 0 : this.racers.filter(o => o !== r && o.finished && o.finishMs < r.finishMs).length * 3
        const want = r.out ? 0 : Math.min(28, Math.sqrt(Math.max(0, left - 14 - queue) * 11))
        const v = r.veh.speed
        r.input = { ...r.input, nitro: false, handbrake: false, throttle: v < want ? Math.min(0.5, r.input.throttle) : 0, brake: v > want + 0.5 && v > 0.8 ? clamp((v - want) * 0.25, 0.3, 1) : 0 }
    }

    respawn(r: Racer) {
        r.veh.resetOnTrack(this.track)
        // rolling, so it is not a sitting duck
        const v = Math.min(14, r.veh.tune.vTop * 0.25)
        r.veh.vel.set(r.veh.forwardX * v, 0, r.veh.forwardZ * v)
        r.ghostUntil = this.time + 1.6
        this.events.push({ type: 'respawn', racer: r })
    }

    ranking(): Racer[] {
        return [...this.racers].sort((a, b) => {
            if (a.out !== b.out) return a.out ? 1 : -1
            if (a.finished && b.finished) return a.finishMs - b.finishMs
            if (a.finished !== b.finished) return a.finished ? -1 : 1
            return b.veh.raceDist - a.veh.raceDist
        })
    }

    /** Finished cars by time, then the others by when they should arrive. */
    estimate(): { r: Racer, ms: number, finished: boolean }[] {
        return this.racers.map(r => {
            if (r.finished) return { r, ms: r.finishMs, finished: true }
            const pace = Math.max(12, r.veh.raceDist > 50 ? r.veh.raceDist / Math.max(1, this.raceMs / 1000) : r.veh.speed)
            return { r, ms: r.out ? Infinity : this.raceMs + Math.max(0, this.raceLength - r.veh.raceDist) / pace * 1000, finished: false }
        }).sort((a, b) => a.ms - b.ms)
    }

    // ---- contact ----------------------------------------------------------------------------------------

    private solid(r: Racer) { return !(r.cop && r.cop.mode === 'off') && r.ghostUntil < this.time && !r.out }

    private contacts() {
        const n = this.all.length
        for (let i = 0; i < n; i++) {
            const A = this.all[i]
            if (!this.solid(A)) continue
            for (let j = i + 1; j < n; j++) {
                const B = this.all[j]
                if (!this.solid(B) || (A.kind === 'remote' && B.kind === 'remote')) continue
                let hit: CarHit | null
                if (A.kind === 'remote' || B.kind === 'remote') {
                    const mine = A.kind === 'remote' ? B : A, theirs = A.kind === 'remote' ? A : B
                    hit = collideCars(mine.veh, theirs.veh, true)
                    if (hit && hit.speed > 0.6) this.remoteHit?.(theirs, hit.impulse)
                } else hit = collideCars(A.veh, B.veh)
                if (!hit) continue
                this.near.delete(A); this.near.delete(B)
                if (hit.speed < 1) continue
                this.wakeUp(A, B); this.wakeUp(B, A)
                this.markHit(A, B, hit.speed); this.markHit(B, A, hit.speed)
                this.events.push({ type: 'contact', a: A, b: B, hit })
            }
        }
    }

    /** Running into a police car is one way to get its attention. */
    private wakeUp(r: Racer, by: Racer) { if (r.cop && r.kind === 'ai') { r.veh.frozen = false; this.police?.provoke(r, by) } }

    private markHit(r: Racer, by: Racer, speed: number) {
        if (speed > 2) r.hitBy = { racer: by, time: this.time, speed }
        r.ai?.onHit(speed, by.veh)
        if (r === this.player) this.lastPlayerHit = this.time
        // a hard hit can be enough on its own
        if (r.kind === 'ai' && !r.finished && r.veh.wreckT <= 0) {
            // rivals only bump each other; it takes a human to knock one out
            const limit = r.cop ? 12 : by.spec.isAI ? Infinity : 13
            // who was driven into, not who drove into somebody
            const nx = r.veh.pos.x - by.veh.pos.x, nz = r.veh.pos.z - by.veh.pos.z
            const into = (by.veh.vel.x + r.veh.vel.x) * nx + (by.veh.vel.z + r.veh.vel.z) * nz
            if (r.cop && speed > 3) { r.cop.hp -= (speed - 2) * (by.cop ? 0.3 : 1); if (r.cop.hp <= 0) { this.wreck(r, by); return } }
            if (speed > limit && into > 0 && !by.cop) this.wreck(r, by)
        }
    }

    private react(r: Racer, e: VehicleEvent) {
        if (e.type !== 'impact' || !e.wall) return
        if (r === this.player && e.speed > 8) this.style.crash()
        if (r.kind !== 'ai' || r.finished || r.veh.wreckT > 0) return
        // into the wall right after somebody pushed it: that is a takedown
        const h = r.hitBy
        const pushed = h && this.time - h.time < 1.8 && h.speed > 2.5
        if (r.cop) {
            r.cop.hp -= Math.max(0, e.speed - 3) * 1.2
            if (r.cop.hp <= 0 || (pushed && e.speed > 8)) this.wreck(r, pushed ? h.racer : null)
        } else if (pushed && e.speed > 6.5 && !h.racer.spec.isAI) this.wreck(r, h.racer)
        else r.ai?.onHit(e.speed * 0.6, null)
    }

    /** Knocks an AI or police car out. Rivals are back in a few seconds, police cars are done. */
    wreck(r: Racer, by: Racer | null) {
        if (r.veh.wreckT > 0 || (r.cop && r.cop.mode === 'wrecked')) return
        if (r.cop) { r.cop.mode = 'wrecked'; r.cop.siren = false; r.cop.target = ''; r.cop.t = 0; r.veh.frozen = false; r.veh.damage.engine = 1; r.veh.wreck(60) }
        else r.veh.wreck(2.7)
        r.hitBy = null
        if (by === this.player && !by.finished) this.style.takedown(by.veh, !!r.cop)
        this.events.push({ type: 'wreck', racer: r, by })
    }

    /** An impulse from another client's car onto one that is simulated here. */
    applyRemoteHit(targetId: string, imp: THREE.Vector3, byId: string) {
        const r = this.all.find(x => x.spec.id === targetId && x.kind !== 'remote')
        if (!r || !this.solid(r)) return
        const v = r.veh
        v.vel.x += imp.x * v.invMass
        v.vel.z += imp.z * v.invMass
        const by = this.all.find(x => x.spec.id === byId)
        const speed = Math.hypot(imp.x, imp.z) * v.invMass * 1.5
        if (by) { this.wakeUp(r, by); this.markHit(r, by, speed) }
        if (speed > 2) {
            const n = imp.clone().setY(0).normalize()
            v.applyImpact(speed, v.pos.clone().addScaledVector(n, -1.2).setY(v.pos.y + 0.5), n, false, by?.veh)
        }
    }

    /** Passing close by at a different speed, without touching. */
    private nearMisses() {
        const p = this.player.veh
        if (p.speed < 18) { this.near.clear(); return }
        for (const r of this.all) {
            if (r === this.player || !this.solid(r)) continue
            const v = r.veh
            const dx = v.pos.x - p.pos.x, dz = v.pos.z - p.pos.z
            if (dx * dx + dz * dz > 400) { this.near.delete(r); continue }
            const along = dx * p.forwardX + dz * p.forwardZ
            const prev = this.near.get(r)
            this.near.set(r, along)
            if (prev === undefined || Math.sign(prev) === Math.sign(along) || Math.abs(along) > 4) continue
            const side = Math.abs(-dx * p.forwardZ + dz * p.forwardX) - p.halfW - v.halfW
            const diff = Math.hypot(p.vel.x - v.vel.x, p.vel.z - v.vel.z)
            if (side > 1 || side < -0.2 || diff < 6.5 || this.time - this.lastPlayerHit < 0.8) continue
            this.style.nearMiss(p, diff * 3.6)
            this.events.push({ type: 'nearMiss', racer: r })
        }
    }

    // ---- roadblocks (also placed by a remote host) -----------------------------------------------------

    /** Hazards for AI cars this client drives without having the police itself. */
    private guestHazards: Traffic['hazards'] = []
    onBlock: ((b: Roadblock) => void) | null = null
    onBlockGone: ((id: number) => void) | null = null
    roadblock: Roadblock | null = null

    addSpikes(s: SpikeStrip) { this.spikes.push(s) }

    placeBlockProps(b: Roadblock): Prop[] {
        this.roadblock = b
        const t = this.track, out: Prop[] = []
        const put = (kind: 'cone' | 'barrier' | 'drum', ds: number, lat: number, turn = 0) => {
            const p = t.pointAt(b.s + ds, lat)
            out.push(this.props.add(kind, p.x, p.y, p.z, t.frameAt(b.s + ds).yaw + turn))
        }
        const side = Math.sign(b.gap) || 1
        const inner = b.gap - side * (b.gapHalf + 0.5)
        const hw = t.hw[t.idxAt(b.s)]
        // cones lead into the gap, boards stand in front of the cars
        for (let k = 0; k < 5; k++) put('cone', -8 - k * 6, inner - side * k * 1.1)
        if (!b.spikes) for (let l = 1.4; l < Math.abs(inner + side * hw) - 0.8; l += 2.6) put('barrier', -4.5, inner - side * l)
        else put('drum', 0, inner)
        this.onBlock?.(b)
        return out
    }

    clearBlock(id: number, props: Prop[]) {
        this.props.removeExtras(props)
        const i = this.spikes.findIndex(s => s.id === id)
        if (i >= 0) this.spikes.splice(i, 1)
        if (this.roadblock?.id === id) this.roadblock = null
        this.onBlockGone?.(id)
    }

    /** Guest side of a roadblock: the host's cars arrive as remote cars, boards and spikes are placed here. */
    showBlock(b: Roadblock) {
        const hw = this.track.hw[this.track.idxAt(b.s)]
        if (b.spikes) this.addSpikes({ id: b.id, s: b.s, lat0: b.gap > 0 ? -hw : b.gap + b.gapHalf, lat1: b.gap > 0 ? b.gap - b.gapHalf : hw, hit: new Set() })
        this.guestProps.set(b.id, this.placeBlockProps(b))
    }
    private guestProps = new Map<number, Prop[]>()
    hideBlock(id: number) { this.clearBlock(id, this.guestProps.get(id) ?? []); this.guestProps.delete(id) }

    private checkSpikes() {
        const t = this.track
        for (const sp of this.spikes) for (const r of this.racers) {
            if (r.kind === 'remote' || sp.hit.has(r.spec.id)) continue
            const v = r.veh
            const d = t.deltaS(sp.s, v.mainS)
            if (d < -v.halfL || d > v.halfL || v.airborne || v.path >= 0) continue
            const l = v.pathLat - v.trackW / 2, rr = v.pathLat + v.trackW / 2
            const hitL = l > sp.lat0 && l < sp.lat1, hitR = rr > sp.lat0 && rr < sp.lat1
            if (!hitL && !hitR) continue
            sp.hit.add(r.spec.id)
            // front tyre on the side that ran over it, and a slow puncture behind it
            if (hitL) { v.hurtTyre(0, 2); v.hurtTyre(2, 0.5) }
            if (hitR) { v.hurtTyre(1, hitL ? 0.6 : 2); v.hurtTyre(3, 0.5) }
        }
    }

    // ---- multiplayer --------------------------------------------------------------------------------------

    /** The host left and this client takes over: drive the AI and police cars on from where they were last seen. */
    takeOver(state: (id: string) => { pos: THREE.Vector3, vel: THREE.Vector3, yaw: number, dist: number, lap: number } | null) {
        this.host = true
        for (const r of this.all) {
            if (!r.spec.isAI || r.kind !== 'remote') continue
            r.kind = 'ai'
            const v = r.veh
            v.damageEnabled = true
            v.frozen = !this.started
            const st = state(r.spec.id)
            if (st) {
                v.pos.copy(st.pos); v.vel.copy(st.vel); v.yaw = st.yaw
                v.prevPos.copy(v.pos); v.prevYaw = v.yaw
                v.raceDist = st.dist
                v.proj = this.track.project(v.pos.x, v.pos.z, -1)
                v.mainS = v.lastS = v.proj.s
                v.gear = v.tune.gearFor(v.speed) + 1
                r.lapsDone = Math.max(0, st.lap - 1)
            }
            if (!r.cop || r.cop.mode !== 'off') r.ai = this.makeDriver(r, r.cop ? 0.92 : r.spec.skill ?? 0.7)
        }
        for (const id of [...this.guestProps.keys()]) this.hideBlock(id)
        if (this.setup.heat > 0) this.police = new Police(this, this.setup.heat, this.setup.seed + 1)
    }
}
