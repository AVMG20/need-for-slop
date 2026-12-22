// What a moment feels like: takes the simulation's events and answers with effects, sound, camera, rumble, slow motion
// and HUD messages, scaled by how much it concerns you.
import * as THREE from 'three'
import type { RaceAudio } from './audio/index'
import type { RaceCamera } from './camera'
import type { CarView } from './carView'
import type { RaceFx } from './fx/index'
import type { HudEvent } from './hud/state'
import type { InputManager } from './input'
import type { RaceSim, Racer, SimEvent } from './sim'
import { clamp, EDGE_NAMES } from './track'
import type { VehicleEvent } from './vehicle'

export interface Juice {
    /** Slows time to `scale` for `seconds` of real time (ignored in multiplayer). */
    slowmo(scale: number, seconds: number): void
    /** Holds the picture for a moment on a hard hit (ignored in multiplayer). */
    freeze(ms: number): void
    hud(e: HudEvent): void
    /** a quiet line of text */
    note(text: string): void
}

export class Feedback {
    private bestLap = 0
    private place = 0
    private placeT = 0
    private lastScream = -9

    constructor(private sim: RaceSim, private views: Map<Racer, CarView>, private fx: RaceFx, private audio: RaceAudio, private camera: RaceCamera, private input: InputManager, private juice: Juice) {}

    get bestLapMs() { return this.bestLap }
    reset() { this.bestLap = 0; this.place = 0; this.placeT = 0 }

    /** Handle everything since the last frame. */
    run() {
        const sim = this.sim
        for (const e of sim.events) this.event(e)
        sim.events.length = 0
        for (const e of sim.style.events) {
            this.juice.hud(e)
            if (e.type === 'style') this.audio.style(e.kind, e.points)
        }
        sim.style.events.length = 0
    }

    private event(e: SimEvent) {
        const me = this.sim.player
        switch (e.type) {
            case 'car': this.car(e.racer, e.e); break
            case 'contact': {
                const mine = e.a === me || e.b === me
                this.audio.impact(e.hit.speed, 'car', e.hit.point, mine)
                break
            }
            case 'prop': {
                this.fx.propHit(e.hit)
                const mine = e.racer === me
                this.audio.impact(4 + e.hit.strength * 9, e.hit.prop.kind === 'box' ? 'box' : 'plastic', e.hit.prop, mine)
                if (mine) { this.camera.shake(0.12 + e.hit.strength * 0.16); this.input.rumble(0.35, 0.5, 70) }
                break
            }
            case 'lap': if (e.racer === me) this.lap(e.lapMs); break
            case 'finish':
                if (e.racer !== me) this.juice.hud({ type: 'rivalFinished', name: e.racer.spec.name, place: this.sim.ranking().indexOf(e.racer) + 1 })
                break
            case 'wreck': this.wreck(e.racer, e.by); break
            case 'respawn': {
                const v = this.views.get(e.racer)!
                if (e.racer === me) { this.camera.snap(); this.juice.hud({ type: 'respawn' }) } else v.kick(0.6)
                break
            }
            case 'nearMiss': this.audio.whoosh(e.racer.veh.pos); this.camera.shake(0.14); this.input.rumble(0.1, 0.5, 90); break
            case 'police':
                if (e.what === 'ahead') { this.audio.chirp(e.racer!.veh.pos); this.juice.note('Police ahead, keep your distance') }
                else { this.juice.hud({ type: 'police', what: e.what }); this.audio.radio() }
                break
            case 'busted': this.juice.hud({ type: 'busted' }); break
        }
    }

    private car(r: Racer, e: VehicleEvent) {
        const me = r === this.sim.player, view = this.views.get(r)
        if (!view) return
        const v = r.veh
        switch (e.type) {
            case 'impact': {
                this.fx.impact(view, e)
                if (e.wall) this.audio.impact(e.speed, EDGE_NAMES[this.edgeAt(r)], e.point, me)
                if (!me) break
                const s = clamp(e.speed / 15, 0, 1)
                this.camera.shake(0.18 + s * 0.75)
                this.camera.push(e.normal.x * e.speed * 0.35, 0.4 * s, e.normal.z * e.speed * 0.35)
                this.input.rumble(0.3 + s * 0.7, 0.3 + s * 0.5, 90 + s * 220)
                if (e.speed > 7) this.juice.freeze(30 + s * 55)
                break
            }
            case 'tyreBlown':
                this.fx.tyreBlown(view, e.wheel)
                this.audio.tyreBlown(view.pos, me)
                if (me) { this.juice.hud({ type: 'tyreBlown', wheel: e.wheel }); this.camera.shake(0.5); this.input.rumble(0.9, 0.6, 220) }
                break
            case 'shift':
                if (me) this.audio.shift(e.up)
                if (e.up && v.throttle > 0.8 && v.rpm01 > 0.5 && Math.random() < 0.45) this.pop(view, me, 0.7)
                break
            case 'blowoff': if (me) this.audio.blowOff(); break
            case 'backfire': this.pop(view, me, 1); break
            case 'nitroStart':
                this.audio.nitroStart(view.pos, me)
                if (me) { this.camera.zoom(6); this.camera.shake(0.22); this.input.rumble(0.5, 0.7, 180) }
                break
            case 'driftStart': if (me) this.input.rumble(0.15, 0.4, 120); break
            case 'driftEnd':
                if (me && e.boost > 0.35) { this.camera.zoom(3 + 3 * e.boost); view.flame.bang(1); this.audio.exitBoost(e.boost) }
                break
            case 'takeoff':
                // only a real jump: a crest that lets the car float for a moment is not worth a pause
                if (me && v.vy > 3.2 && v.speed > 22 && this.sim.time - this.lastScream > 4) { this.lastScream = this.sim.time; this.juice.slowmo(0.55, 0.55) }
                break
            case 'land':
                this.fx.land(view, e.speed)
                this.audio.land(e.speed, view.pos, me)
                if (me) {
                    const s = clamp(e.speed / 11, 0, 1)
                    this.camera.push(0, -2.2 - 5 * s, 0)
                    this.camera.shake(0.2 + 0.45 * s)
                    this.input.rumble(0.4 + 0.6 * s, 0.3, 120 + 120 * s)
                }
                break
            case 'fell': if (me) this.camera.snap(); break
        }
    }

    private pop(view: CarView, me: boolean, strength: number) {
        this.fx.backfire(view, strength)
        this.audio.backfire(view.pos, me, strength)
    }

    private edgeAt(r: Racer) {
        const v = r.veh, t = v.path >= 0 ? this.sim.track.branches[v.path].track : this.sim.track
        const i = Math.max(0, v.path >= 0 ? v.bproj.idx : v.proj.idx)
        return v.pathLat > 0 ? t.edgeR[i] : t.edgeL[i]
    }

    private lap(lapMs: number) {
        const p = this.sim.player, laps = this.sim.setup.laps
        const best = this.bestLap === 0 || lapMs < this.bestLap, delta = this.bestLap ? lapMs - this.bestLap : 0
        if (best) this.bestLap = lapMs
        this.juice.hud({ type: 'lap', lap: p.lapsDone, laps, lapMs, best: best && p.lapsDone > 1, deltaMs: delta })
        if (p.lapsDone === laps - 1) { this.juice.hud({ type: 'finalLap' }); this.audio.finalLap() }
    }

    wreck(r: Racer, by: Racer | null) {
        const view = this.views.get(r)
        if (!view) return
        const mine = by === this.sim.player
        this.fx.wreck(view)
        this.audio.crash(view.pos, mine)
        if (!mine) return
        this.juice.hud({ type: 'takedown', victim: r.spec.name, police: !!r.cop })
        this.camera.shake(0.55)
        this.camera.glance(view.pos, 0.9)
        this.juice.freeze(90)
        this.juice.slowmo(0.28, 1.05)
        this.input.rumble(1, 1, 380)
    }

    /** Gains and losses of place, but only the ones that last. */
    watchPlace(dt: number) {
        const p = this.sim.player
        if (!this.sim.started || p.finished || p.out) return
        const now = this.sim.ranking().indexOf(p) + 1
        if (!this.place) this.place = now
        if (now === this.place) { this.placeT = 0; return }
        this.placeT += dt
        if (this.placeT < 0.7 || this.sim.raceMs < 4000) return
        this.juice.hud({ type: 'place', from: this.place, to: now })
        if (now < this.place) this.audio.overtake()
        this.place = now
        this.placeT = 0
    }

    readonly tmp = new THREE.Vector3()
}
