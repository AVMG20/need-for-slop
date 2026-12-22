// What the driver does besides driving fast: drifts, air, near misses, slipstream, takedowns, smashing things.
// Every action gives nitro right away and points into a running combo; the combo banks into the style score
// (0..10000, paid out by the server) when you stop, and a crash throws away what was not banked yet.
import type { RaceStyle } from '../shared/types'
import type { HudCombo, HudEvent, StyleKind } from './hud/state'
import { clamp } from './track'
import type { Vehicle } from './vehicle'

const COMBO_TIME = 3.2          // s without doing anything before the combo banks
const FULL_KM = 22             // how many km the points are written for; shorter races count more per action

const NAMES: Record<StyleKind, string> = {
    drift: 'Drift', air: 'Big air', nearMiss: 'Near miss', takedown: 'Takedown', slipstream: 'Slipstream',
    topSpeed: 'Flat out', launch: 'Perfect start', smash: 'Smash', cleanLap: 'Clean lap',
}

export class StyleTracker {
    readonly totals: RaceStyle = { score: 0, driftM: 0, airMs: 0, nearMisses: 0, takedowns: 0, slipstreamMs: 0, topKmh: 0 }
    combo: HudCombo | null = null
    events: HudEvent[] = []
    private live: StyleKind | null = null
    private liveAmount = 0
    private kinds = new Set<StyleKind>()
    private raw = 0                 // points in the combo before the multiplier
    private actions = 0
    private idle = 0
    private pointScale: number
    private flatOut = 0
    private crashed = false

    constructor(raceLength: number) { this.pointScale = clamp(FULL_KM * 1000 / Math.max(800, raceLength), 2, 10) }

    /** Before damage the car gets nitro from here, so every reward is felt at once. */
    private action(car: Vehicle, kind: StyleKind, amount: string, points: number, nitro: number) {
        car.nitro = Math.min(1, car.nitro + nitro)
        this.raw += points
        this.actions++
        this.kinds.add(kind)
        this.idle = 0
        this.events.push({ type: 'style', kind, text: amount ? `${NAMES[kind]} ${amount}` : NAMES[kind], points: Math.round(points), nitro })
    }

    private get multiplier() { return clamp(1 + (this.kinds.size - 1) * 0.5 + Math.max(0, this.actions - this.kinds.size) * 0.1, 1, 5) }

    nearMiss(car: Vehicle, kmhDiff: number) {
        this.totals.nearMisses++
        this.action(car, 'nearMiss', '', 70 + Math.min(80, kmhDiff), 0.09)
    }
    takedown(car: Vehicle, police: boolean) {
        this.totals.takedowns++
        this.action(car, 'takedown', '', police ? 260 : 320, 0.45)
    }
    /** Shook off the police: the HUD has its own line for it. */
    escape(car: Vehicle) {
        car.nitro = Math.min(1, car.nitro + 0.35)
        this.raw += 260; this.actions++; this.idle = 0
    }
    launch(car: Vehicle) { this.action(car, 'launch', '', 100, 0.2) }
    cleanLap(car: Vehicle) { this.action(car, 'cleanLap', '', 150, 0.15) }
    smash(car: Vehicle) {
        // props are small change: no pop-up spam, just a sip of nitro
        car.nitro = Math.min(1, car.nitro + 0.012)
        if (this.combo) { this.raw += 5; this.idle = Math.min(this.idle, 0.6) }
    }
    /** A big hit costs whatever is not banked. */
    crash() { this.crashed = true }

    update(car: Vehicle, dt: number) {
        const T = this.totals
        T.topKmh = Math.max(T.topKmh, Math.round(car.kmh))
        // ---- continuous actions: one at a time, the first one that applies
        const doing: StyleKind | null = car.airborne && car.airTime > 0.25 ? 'air'
            : car.drifting && car.speed > 9 ? 'drift'
            : car.draft > 0.5 ? 'slipstream' : null
        if (doing !== this.live) {
            if (this.live) this.finishLive(car)
            this.live = doing
            this.liveAmount = 0
        }
        if (doing) {
            this.idle = 0
            if (doing === 'drift') { this.liveAmount += car.speed * dt; T.driftM += car.speed * dt }
            else {
                this.liveAmount += dt
                if (doing === 'air') { T.airMs += dt * 1000; car.nitro = Math.min(1, car.nitro + dt * 0.16) }
                else { T.slipstreamMs += dt * 1000; car.nitro = Math.min(1, car.nitro + dt * 0.055 * car.draft) }
            }
        } else this.idle += dt
        this.flatOut = car.speed > car.tune.vTop * 1.02 ? this.flatOut + dt : 0
        if (this.flatOut > 2.5) { this.flatOut = -6; this.action(car, 'topSpeed', `${Math.round(car.kmh)} km/h`, 80, 0) }

        if (this.crashed) {
            this.crashed = false
            if (this.raw > 0) this.close(true)
        }
        const running = this.raw + this.livePoints()
        if (running <= 20 && !this.actions) { this.combo = null; return }
        if (this.idle > COMBO_TIME) { this.close(false); return }
        const c = this.combo ??= { kind: null, amount: 0, points: 0, multiplier: 1, timer: 1 }
        c.kind = this.live
        c.amount = this.liveAmount
        c.multiplier = this.multiplier
        c.points = Math.round(running * c.multiplier * this.pointScale)
        c.timer = clamp(1 - this.idle / COMBO_TIME, 0, 1)
    }

    private livePoints() {
        const a = this.liveAmount
        return this.live === 'drift' ? a * 1.5 : this.live === 'air' ? a * 120 : this.live === 'slipstream' ? a * 18 : 0
    }

    private finishLive(car: Vehicle) {
        const kind = this.live!, a = this.liveAmount, points = this.livePoints()
        if (kind === 'drift' && a > 25) this.action(car, kind, `${Math.round(a)} m`, points, Math.min(0.12, a * 0.0008))
        else if (kind === 'air' && a > 0.35) this.action(car, kind, `${(a + 0.25).toFixed(1)} s`, points, 0.05)
        else if (kind === 'slipstream' && a > 1.8) this.action(car, kind, `${a.toFixed(1)} s`, points, 0.04)
        this.live = null
        this.liveAmount = 0
    }

    /** Banks the running combo, or drops it after a crash. */
    private close(lost: boolean) {
        const mult = this.multiplier
        const points = Math.round(this.raw * mult * this.pointScale)
        if (!lost) this.totals.score = Math.min(10000, this.totals.score + points)
        if (points > 60) this.events.push({ type: 'combo', points, multiplier: mult, lost })
        this.raw = this.actions = this.idle = 0
        this.kinds.clear()
        this.combo = null
    }

    /** At the finish line everything counts. */
    result(car: Vehicle): RaceStyle {
        if (this.live) this.finishLive(car)
        if (this.raw > 0) this.close(false)
        const T = this.totals
        return { ...T, score: Math.round(T.score), driftM: Math.round(T.driftM), airMs: Math.round(T.airMs), slipstreamMs: Math.round(T.slipstreamMs) }
    }
}
