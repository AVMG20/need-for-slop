// One race from the grid to the finish: owns the loop, the phases and the clock, and wires the simulation to everything
// that shows it. Created by runRace (index.ts).
import * as THREE from 'three'
import type { RaceOutcome, RaceSetup } from '../shared/types'
import { TRACKS } from '../shared/world'
import type { RaceOptions } from './index'
import { loadWorld, type WorldView } from './assets'
import { RaceAudio, type AudioCar } from './audio/index'
import { CAM_MODES, RaceCamera, type CamMode, type CamTarget } from './camera'
import { CarView } from './carView'
import { Feedback } from './feedback'
import { RaceFx, type GroundLook } from './fx/index'
import { SpikeView } from './fx/spikes'
import { Hud } from './hud'
import { GhostCar, GhostRecorder } from './ghost'
import { finishInfo, hudState } from './hudFeed'
import type { AudioLevels, HudEvent, HudState, RaceHud } from './hud/state'
import { InputManager } from './input'
import { createPipeline, type Pipeline } from './look'
import { NetPlay, type Standing } from './net'
import { PropView } from './props'
import { RaceSim, type Racer } from './sim'
import { clamp, getTrack, type Track } from './track'
import { NO_INPUT, STEP, type CarInput } from './vehicle'

const INTRO = 6.2           // s of grid shots before the countdown
const LEVELS_KEY = 'nitrorush.audio'
const v3 = new THREE.Vector3()
const NO_ACTIONS = { reset: false, camera: false, pause: false, restart: false, lookBack: false, any: false }

export class RaceSession {
    readonly sim: RaceSim
    private wrap: HTMLDivElement
    private pipe: Pipeline
    private scene = new THREE.Scene()
    private track: Track
    private world!: WorldView
    private views = new Map<Racer, CarView>()
    private me!: CarView
    private ghosts: GhostCar[] = []
    private recorder = new GhostRecorder()
    private input = new InputManager()
    private camera: RaceCamera
    private fx!: RaceFx
    private props!: PropView
    private spikes!: SpikeView
    private hud!: RaceHud
    readonly audio: RaceAudio
    net: NetPlay | null = null
    private feedback!: Feedback
    private phase: HudState['phase'] = 'intro'
    private phaseT = 0
    private acc = 0
    private raf = 0
    private last = 0
    private paused = false
    private done = false
    private resolve!: (o: RaceOutcome) => void
    private outcome: RaceOutcome | null = null
    private resolveAt = Infinity
    private count = 4
    private lightsOff = 0
    private timeScale = 1
    private slowT = 0
    private slowTo = 1
    private freezeT = 0
    private nitroVis = 0
    private flash = 0
    private fade = 0
    private resetWait = 0
    private lookBack = false
    private standings: Standing[] | null = null
    private finishedAt = 0
    private resultTick = 0
    private levels: AudioLevels
    private startAt = 0             // multiplayer: local time of GO
    private front = new THREE.Vector3()
    private target: CamTarget
    private frames: number[] = []
    private scale = 1
    private slowFrames = 0
    private cursorT = 0
    readonly perf = { fps: 0, sim: 0, frame: 0 }
    private onResize = () => { this.pipe.resize(); this.camera.cam.aspect = this.aspect(); this.camera.cam.updateProjectionMatrix() }

    constructor(container: HTMLElement, private setup: RaceSetup, private opts: RaceOptions) {
        const geo = TRACKS.find(t => t.id === setup.trackId && t.points.length > 2) ?? TRACKS[0]
        this.track = getTrack(geo)
        const mp = setup.mode === 'mp' && !!opts.socket
        this.sim = new RaceSim(setup, this.track, { host: !mp || setup.hostId === opts.playerId, playerId: opts.playerId, autodrive: opts.autodrive ? 0.9 : undefined })
        this.levels = opts.levels ?? loadLevels()
        this.audio = new RaceAudio(this.levels)
        const fixed = getComputedStyle(container).position === 'static'
        this.wrap = document.createElement('div')
        this.wrap.style.cssText = `position:${fixed ? 'fixed' : 'absolute'};inset:0;overflow:hidden;background:#14171c;z-index:${fixed ? 50 : 1};user-select:none;cursor:none`
        this.wrap.addEventListener('mousemove', () => { this.wrap.style.cursor = 'default'; clearTimeout(this.cursorT); this.cursorT = window.setTimeout(() => { this.wrap.style.cursor = 'none' }, 1500) })
        container.appendChild(this.wrap)
        this.pipe = createPipeline(this.wrap, opts.quality)
        this.camera = new RaceCamera(this.aspect(), this.track)
        const pv = this.sim.player.veh
        this.target = { pos: new THREE.Vector3(), quat: new THREE.Quaternion(), yaw: 0, travel: 0, speed: 0, vTop: pv.tune.vTop, ax: 0, nitro: 0, draft: 0, airborne: false, rough: 0, height: 1.3, halfL: pv.halfL }
        if (mp) {
            this.net = new NetPlay(opts.socket!, opts.playerId, this.sim, {
                onFinished: (id, ms) => { const r = this.sim.racers.find(x => x.spec.id === id); if (r && r.kind === 'remote' && !r.finished) { r.finished = true; r.finishMs = ms } this.showFinish() },
                onResults: s => { this.standings = s; this.showFinish() },
                onHost: () => this.hudEvent({ type: 'hosting' }),
                onWreck: (id, by) => { const r = this.sim.all.find(x => x.spec.id === id), b = this.sim.all.find(x => x.spec.id === by) ?? null; if (r && r.kind === 'remote') { if (b === this.sim.player) this.sim.style.takedown(b.veh, !!r.cop); this.feedback?.wreck(r, b) } },
                onLeft: id => this.hud?.notify(`${this.sim.racers.find(r => r.spec.id === id)?.spec.name ?? 'A player'} left`, 'info', 2000),
            })
            this.startAt = (setup.startAt ?? Date.now() + opts.socket!.clockOffset + 8000) - opts.socket!.clockOffset
        }
        window.addEventListener('resize', this.onResize)
    }

    private aspect() { return Math.max(1, this.wrap.clientWidth || innerWidth) / Math.max(1, this.wrap.clientHeight || innerHeight) }

    /** Everything that takes a while: the world and the cars. */
    async load() {
        const { setup, opts, track } = this
        this.world = await loadWorld(this.scene, this.pipe, track, setup, opts.quality)
        const night = this.world.night
        this.camera.cam.far = this.world.farPlane
        this.camera.cam.updateProjectionMatrix()
        for (const r of this.sim.all) this.views.set(r, new CarView(r, this.scene, this.world.lights, night))
        this.me = this.views.get(this.sim.player)!
        for (const g of opts.ghosts ?? []) try { this.ghosts.push(new GhostCar(g, this.scene)) } catch (e) { console.warn('[race] ghost skipped', e) }
        this.target.height = this.me.model.dims.height
        if (this.net) for (const [r, v] of this.views) if (r.kind === 'remote') v.netQuat = this.net.view(r.spec.id).quat
        this.fx = new RaceFx(this.scene, track, groundLook(track, setup, this.world), opts.quality)
        this.props = new PropView(this.sim.props)
        this.spikes = new SpikeView(track)
        this.scene.add(this.props.group, this.spikes.group)
        const heat = setup.heat ?? 0
        this.hud = new Hud(this.wrap, { track, trackName: opts.trackName ?? title(track.geo.id), laps: setup.laps, sprint: !track.closed, mode: this.net ? 'mp' : 'solo', night: setup.time === 'night', heat })
        this.feedback = new Feedback(this.sim, this.views, this.fx, this.audio, this.camera, this.input, {
            slowmo: (s, t) => { if (!this.net) { this.slowTo = s; this.slowT = t } },
            freeze: ms => { if (!this.net) this.freezeT = Math.max(this.freezeT, ms / 1000) },
            hud: e => this.hudEvent(e),
            note: t => this.hud.notify(t, 'warn', 2600),
        })
        this.input.onAnyInput = () => this.audio.resume()
        const cam = opts.debug?.camera as CamMode | undefined
        if (cam && CAM_MODES.includes(cam)) this.camera.mode = cam
    }

    run(): Promise<RaceOutcome> {
        return new Promise(resolve => {
            this.resolve = resolve
            this.audio.resume()
            this.startIntro()
            this.last = performance.now()
            if (this.opts.debug?.manual) { this.frame(1 / 60); return }
            const loop = (now: number) => {
                if (this.done) return
                this.raf = requestAnimationFrame(loop)
                const dt = clamp((now - this.last) / 1000, 0, 0.1)
                this.last = now
                try { this.frame(dt) } catch (e) { console.error('[race] frame error', e) }
            }
            this.raf = requestAnimationFrame(loop)
        })
    }

    /** Dev harness: runs `seconds` of the race at 60 frames per second and draws only the last two. */
    advance(seconds: number) {
        const n = Math.max(1, Math.round(seconds * 60))
        for (let i = 0; i < n && !this.done; i++) { this.muteDraw = i < n - 2; this.frame(1 / 60) }
        this.muteDraw = false
        return this.debugState()
    }
    private muteDraw = false

    private hudEvent(e: HudEvent) {
        if (e.type === 'takedown' || e.type === 'busted') this.audio.duck(0.5, 0.8)
        this.hud?.event(e)
    }

    // ---- phases ------------------------------------------------------------------------------------------

    private startIntro() {
        this.phase = 'intro'
        this.phaseT = 0
        this.count = 4
        this.world.setStartLights('off')
        this.camera.snap()
        const order = this.sim.racers.slice().sort((a, b) => a.spec.grid - b.spec.grid)
        this.front.copy(order[0].veh.pos)
        const km = (this.sim.raceLength / 1000).toFixed(1)
        this.hud.showIntro(this.opts.trackName ?? title(this.track.geo.id), `${this.track.closed ? `${this.setup.laps} lap${this.setup.laps > 1 ? 's' : ''}` : 'Sprint'} · ${km} km · ${this.sim.racers.length} racers`)
        this.audio.start(this.setup.seed)
    }

    private introLen() { return this.opts.debug?.skipIntro ? 0.2 : INTRO }
    private toGo() { return this.net ? (this.startAt - Date.now()) / 1000 : this.introLen() + 3 - this.phaseT }

    private beforeStart(input: CarInput, any: boolean) {
        if (this.phase === 'intro') {
            const skip = !this.net && this.phaseT > 0.7 && (any || input.throttle > 0.5)
            if (skip) this.phaseT = Math.max(this.phaseT, this.introLen())
            if (this.toGo() <= 3) { this.phase = 'countdown'; this.hud.hideIntro(); this.camera.snap() }
        }
        if (this.phase !== 'countdown') return
        const left = this.toGo(), n = Math.ceil(left)
        if (n < this.count && n >= 1 && n <= 3) {
            this.count = n
            this.hud.countdown(n)
            this.audio.beep(false)
            this.world.setStartLights((4 - n) as 1 | 2 | 3)
        }
        if (left <= 0) {
            this.phase = 'race'
            this.phaseT = 0
            this.hud.countdown(0)
            this.audio.beep(true)
            this.world.setStartLights('go')
            this.lightsOff = 4
            if (this.sim.go()) { this.camera.zoom(8); this.input.rumble(0.6, 0.6, 250) }
        }
    }

    private endRace(busted: boolean) {
        const p = this.sim.player
        this.phase = 'finished'
        this.phaseT = 0
        this.finishedAt = performance.now()
        const style = this.sim.style.result(p.veh)
        this.feedback.run()
        const info = finishInfo(this.sim, this.bestLap(), style.score, busted, null, !!this.net)
        this.outcome = {
            finished: !busted, place: info.place, totalRacers: this.sim.racers.length, timeMs: info.timeMs, bestLapMs: Math.round(this.bestLap()),
            damage: Math.round(p.veh.overallDamage * 1000) / 1000, busted, style, ghost: busted ? null : this.recorder.encode(),
        }
        if (busted) this.audio.busted()
        else {
            this.net?.sendFinish(info.timeMs)
            this.fx.confetti()
            this.audio.finish(info.place)
            if (!this.net) { this.slowTo = 0.25; this.slowT = 1.5 }
        }
        this.resolveAt = this.net && !busted ? Infinity : this.finishedAt + (busted ? 4200 : 6000)
        this.showFinish()
    }
    private bestLap() { const l = this.sim.player.lapTimes; return l.length ? Math.min(...l) : this.sim.raceMs }

    private showFinish() {
        if (!this.outcome) return
        const info = finishInfo(this.sim, this.bestLap(), this.outcome.style.score, this.outcome.busted, this.standings, !!this.net)
        this.outcome.place = info.place
        if (this.standings && this.resolveAt === Infinity) this.resolveAt = performance.now() + 3500
        this.hud.showFinish(info)
    }

    private afterFinish() {
        const now = performance.now()
        if (now - this.resultTick > 700) { this.resultTick = now; this.showFinish() }
        if (this.net && !this.standings && this.resolveAt === Infinity) {
            const waited = now - this.finishedAt
            if (waited > 50000 || (!this.net.connected && waited > 6000)) this.resolveAt = now
        }
        if (now >= this.resolveAt && this.outcome) this.finish(this.outcome)
    }

    private finish(o: RaceOutcome) {
        if (this.done) return
        this.done = true
        cancelAnimationFrame(this.raf)
        this.resolve(o)
    }

    private togglePause() {
        if (this.paused) { this.paused = false; this.hud.hidePause(); this.audio.setPaused(false); return }
        this.paused = true
        if (!this.net) this.audio.setPaused(true)
        const close = () => { this.paused = false; this.audio.setPaused(false) }
        this.hud.showPause({
            canRestart: !this.net,
            onResume: close,
            onRestart: () => { close(); this.restart() },
            onQuit: () => {
                close()
                this.opts.onQuit?.()
                const p = this.sim.player
                this.finish({ finished: false, place: this.sim.ranking().indexOf(p) + 1, totalRacers: this.sim.racers.length, timeMs: Math.round(this.sim.raceMs), bestLapMs: Math.round(this.bestLap()), damage: p.veh.overallDamage, busted: false, style: this.sim.style.result(p.veh), ghost: null })
            },
            levels: this.levels,
            onLevels: l => { this.levels = { ...l }; this.audio.setLevels(l); saveLevels(l); this.opts.onLevels?.(l) },
        })
    }

    private restart() {
        this.sim.reset()
        this.recorder.reset()
        this.fx.clear()
        this.feedback.reset()
        for (const v of this.views.values()) v.renew()
        this.outcome = null
        this.resolveAt = Infinity
        this.hud.hideFinish()
        this.timeScale = 1
        this.slowT = this.freezeT = this.acc = this.fade = 0
        this.startIntro()
        this.phaseT = this.introLen() - 0.25          // straight to the countdown the second time
    }

    // ---- the loop ------------------------------------------------------------------------------------------

    private frame(real: number) {
        const t0 = performance.now()
        const p = this.sim.player
        const read = this.input.read(real, p.veh.kmh, p.veh.slide)
        const act = this.paused ? { ...NO_ACTIONS, pause: read.actions.pause } : read.actions
        if (act.pause && this.phase !== 'finished') this.togglePause()
        if (act.restart && !this.net && this.phase === 'race' && this.sim.raceMs > 1000) this.restart()
        if (this.paused && !this.net) { this.draw(0, 0); return }
        this.watchSpeed(real)

        // ---- time: frozen on a hard hit, slowed for the big moments
        this.freezeT = Math.max(0, this.freezeT - real)
        this.slowT -= real
        const goal = this.slowT > 0 ? this.slowTo : 1
        this.timeScale += (goal - this.timeScale) * Math.min(1, real * (goal < this.timeScale ? 22 : 4.5))
        const dt = this.freezeT > 0 ? real * 0.04 : real * this.timeScale * (this.opts.debug?.speed ?? 1)
        this.phaseT += this.phase === 'finished' ? real : dt

        let input: CarInput = this.paused ? NO_INPUT : read.car
        if (this.opts.autodrive && p.ai) input = p.input
        if (this.phase === 'intro' || this.phase === 'countdown') this.beforeStart(read.car, act.any)
        if (this.lightsOff > 0 && (this.lightsOff -= dt) <= 0) this.world.setStartLights('off')
        if (act.camera) { this.camera.mode = CAM_MODES[(CAM_MODES.indexOf(this.camera.mode) + 1) % CAM_MODES.length]; this.camera.snap() }
        this.resetWait -= dt
        if (act.reset && this.phase === 'race' && this.resetWait <= 0) { this.resetWait = 1.5; this.sim.respawn(p) }
        this.lookBack = act.lookBack && this.phase === 'race'

        // ---- simulation, fixed steps
        this.acc += dt
        const max = 14 * (this.opts.debug?.speed ?? 1)
        let n = 0
        while (this.acc >= STEP && n < max) { this.sim.step(input); this.acc -= STEP; n++ }
        if (n >= max) this.acc = 0
        this.perf.sim += (performance.now() - t0 - this.perf.sim) * 0.05

        if (this.phase === 'race') {
            const g = this.me.model.group
            v3.copy(p.veh.pos)
            this.recorder.add(p.finished ? p.finishMs : this.sim.raceMs, v3, g.quaternion, p.veh.raceDist, p.veh.nitroActive, p.veh.brake > 0.1)
            for (const e of this.sim.events) {
                if (e.type === 'finish' && e.racer === p) { this.endRace(false); break }
                if (e.type === 'busted') { this.endRace(true); break }
            }
        }
        if (this.net?.isHost) for (const e of this.sim.events) {
            if (e.type === 'finish' && e.racer.spec.isAI) this.net.sendFinish(Math.round(e.racer.finishMs), e.racer.spec.id)
            if (e.type === 'wreck') this.net.sendWreck(e.racer.spec.id, e.by?.spec.id ?? '')
        }
        this.feedback.run()
        this.feedback.watchPlace(dt)
        if (this.phase === 'finished') this.afterFinish()
        this.draw(dt, real)
        this.net?.tick(r => this.views.get(r)!.model.group.quaternion)
        this.perf.frame += (performance.now() - t0 - this.perf.frame) * 0.05
    }

    private draw(dt: number, real: number) {
        const sim = this.sim, v = sim.player.veh, alpha = clamp(this.acc / STEP, 0, 1)
        if (this.net) for (const [r, view] of this.views) {
            if (r.kind === 'remote') { const n = this.net.view(r.spec.id); view.netBrake = n.brake; view.netNitro = n.nitro } else if (view.netQuat) view.netQuat = null
        }
        for (const view of this.views.values()) view.update(alpha, dt, sim.time, view === this.me || this.phase === 'intro' ? null : this.camera.cam.position)
        for (const g of this.ghosts) g.update(dt, sim.raceMs, this.phase === 'race' || this.phase === 'countdown', this.me.pos, this.camera.cam.position)
        this.props.sync()
        this.spikes.sync(sim.spikes)

        // ---- camera
        this.nitroVis += ((v.nitroActive ? 1 : 0) - this.nitroVis) * Math.min(1, dt * 7)
        const t = this.target, g = this.me.model.group
        t.pos.copy(g.position); t.quat.copy(g.quaternion)
        Object.assign(t, { yaw: v.renderPose(alpha, this.feedback.tmp), travel: Math.atan2(-v.vel.x, -v.vel.z), speed: v.speed, ax: v.ax, nitro: this.nitroVis, draft: v.draft, airborne: v.airborne, rough: v.loose })
        if (this.phase === 'intro' && !this.opts.debug?.skipIntro) {
            const len = this.net ? Math.max(1, this.toGo() - 3 + this.phaseT) : INTRO
            const f = this.track.frameAt(v.mainS)
            this.camera.intro(clamp(this.phaseT / len, 0, 1), t, this.front, (g.position.x - f.pos.x) * f.right.x + (g.position.z - f.pos.z) * f.right.z > 0 ? 1 : -1)
        } else if (this.phase === 'finished' && !this.outcome?.busted) {
            const f = this.track.frameAt(this.track.closed ? this.track.startS + 26 : this.track.finishS + 26)
            this.camera.finish(this.phaseT, real, t, f.pos, f.right, this.track.hw[this.track.idxAt(this.track.finishS)] - 0.6)
        } else if (dt > 0) this.camera.update(this.freezeT > 0 ? real : dt, t, this.lookBack)

        const racing = this.phase === 'race' || this.phase === 'finished'
        this.fx.update(dt, sim.time, this.camera.cam, [...this.views.values()], this.me, racing && this.phase === 'race')
        // ---- screen
        const fast = clamp(v.speed / v.tune.vTop, 0, 1.2)
        this.flash *= Math.exp(-real * 9)
        this.fade += ((this.outcome?.busted ? 0.55 : 0) - this.fade) * Math.min(1, real * 1.5)
        const outside = this.phase === 'race' && (this.camera.mode === 'chase' || this.camera.mode === 'near')
        this.pipe.setSpeedFx({ speed: racing ? clamp((fast - 0.3) / 0.7, 0, 1) : 0, nitro: this.nitroVis, lines: outside ? clamp((fast - 0.72) / 0.35, 0, 1) * 0.4 + this.nitroVis * 0.6 : 0, flash: this.flash, fade: this.fade, tint: this.me.flameColor })
        this.world.update(dt, this.camera.cam)
        if (real > 0 || dt > 0) {
            this.hud.setVisible(this.phase !== 'intro')
            this.hud.update(hudState(sim, this.phase, this.views, this.feedback.bestLapMs, this.ghosts))
            this.hear(real)
        }
        if (!this.muteDraw) this.pipe.render(this.scene, this.camera.cam, dt)
        if (this.opts.debug) { const w = window as unknown as Record<string, unknown>; w.__race = this; w.__dbg = this.debugState() }
    }

    private camV = new THREE.Vector3()
    private camP = new THREE.Vector3()
    private camF = new THREE.Vector3()
    private hear(dt: number) {
        const cam = this.camera.cam, sim = this.sim, me = sim.player, v = me.veh
        if (dt > 0) { this.camV.copy(cam.position).sub(this.camP).divideScalar(dt); if (this.camV.lengthSq() > 140 * 140) this.camV.copy(v.vel) }
        this.camP.copy(cam.position)
        this.camF.set(0, 0, -1).applyQuaternion(cam.quaternion)
        const cars: AudioCar[] = sim.all.filter(r => !(r.cop && r.cop.mode === 'off')).map(r => ({
            id: r.spec.id, body: r.cop ? r.cop.kind : r.spec.car.visual.body, player: r === me, pos: r.veh.pos, vel: r.veh.vel,
            rpm: r.veh.rpm, rpm01: r.veh.rpm01, throttle: r.veh.throttle, boost: r.veh.boost, shifting: r.veh.shiftTimer > 0, limiter: r.veh.limiter > 0,
            nitro: r.kind === 'remote' ? !!this.net?.view(r.spec.id).nitro : r.veh.nitroActive, slip: r.veh.airborne ? 0 : Math.max(r.veh.wheelSlip[2], r.veh.wheelSlip[0]), siren: r.cop?.mode === 'chase',
        }))
        const rank = sim.ranking(), i = rank.indexOf(me)
        const near = [rank[i - 1], rank[i + 1]].filter(r => r && !r.out).map(r => Math.abs(r.veh.raceDist - v.raceDist))
        const t = this.track
        this.audio.update(dt, {
            listener: cam.position, forward: this.camF, velocity: this.camV, cars,
            speed: v.speed, top: v.tune.vTop, slip: v.airborne ? 0 : Math.max(...v.wheelSlip), loose: v.loose, surface: v.surface, wet: isWet(t, this.setup), scrape: v.wallScrape,
            airborne: v.airborne, draft: v.draft, flat: v.damage.tyres.filter(x => x <= 0).length, engineHurt: v.damage.engine,
            crowd: [t.pointAt(t.startS, 0), t.pointAt(t.closed ? t.startS : t.finishS, 0)].map(p => p.clone()),
            racing: this.phase === 'race', phase: this.phase,
            tension: clamp(0.35 + 0.35 * clamp(1 - Math.min(...near, 80) / 60, 0, 1) + 0.25 * clamp(v.raceDist / sim.raceLength, 0, 1) + (sim.hunted ? 0.25 : 0) + 0.2 * this.nitroVis, 0, 1),
        })
    }

    /** Lowers the internal resolution when the machine can't keep up. */
    private watchSpeed(dt: number) {
        if (dt <= 0) return
        this.frames.push(dt)
        if (this.frames.length < 60) return
        const sorted = this.frames.sort((a, b) => a - b), mid = sorted[30]
        this.perf.fps = 1 / mid
        this.frames = []
        this.slowFrames = mid > 1 / 50 ? this.slowFrames + 1 : 0
        if (this.slowFrames >= 2 && this.scale > 0.6) this.scale -= 0.1
        else if (mid < 1 / 75 && this.scale < 1) this.scale = Math.min(1, this.scale + 0.05)
        this.pipe.setScale(this.scale)
    }

    private debugState() {
        const s = this.sim, v = s.player.veh, info = this.pipe.renderer.info
        return {
            phase: this.phase, raceMs: Math.round(s.raceMs), kmh: Math.round(v.kmh), gear: v.gear, rpm01: +v.rpm01.toFixed(2), place: s.ranking().indexOf(s.player) + 1,
            dist: Math.round(v.raceDist), len: Math.round(s.raceLength), lat: +v.pathLat.toFixed(2), path: v.path, air: v.airborne, slip: +(v.slipAngle * 57.3).toFixed(1), drift: v.drifting, nitro: +v.nitro.toFixed(2), draft: +v.draft.toFixed(2), dmg: +v.overallDamage.toFixed(2),
            busted: +s.busted.toFixed(2), cops: s.cops.map(c => `${c.cop!.mode}:${Math.round(c.veh.raceDist - v.raceDist)}`), style: s.style.totals, fps: Math.round(this.perf.fps), simMs: +this.perf.sim.toFixed(2), frameMs: +this.perf.frame.toFixed(2),
            calls: info.render.calls, tris: info.render.triangles, scale: this.scale, puffs: this.fx.puffs.count, net: this.net?.stats,
        }
    }

    dispose() {
        this.done = true
        cancelAnimationFrame(this.raf)
        clearTimeout(this.cursorT)
        window.removeEventListener('resize', this.onResize)
        this.net?.dispose()
        this.input.dispose()
        for (const v of this.views.values()) v.dispose()
        for (const g of this.ghosts) g.dispose()
        this.fx?.dispose()
        this.props?.dispose()
        this.spikes?.dispose()
        this.world?.dispose()
        this.hud?.dispose()
        this.audio.dispose()
        this.scene.clear()
        this.pipe.dispose()
        this.wrap.remove()
    }
}

export function title(id: string) { return id.split('-').map(w => w[0].toUpperCase() + w.slice(1)).join(' ') }

function isWet(track: Track, setup: RaceSetup): boolean {
    const g = track.geo as { wet?: boolean, wetNight?: boolean }
    return setup.time === 'night' ? !!(g.wetNight ?? g.wet) : false
}

/** Colours of dust and litter per kind of place. */
function groundLook(track: Track, setup: RaceSetup, world: WorldView): GroundLook {
    const c = (...hex: string[]) => hex.map(h => new THREE.Color(h))
    const theme = track.geo.theme as string
    const city = ['harbor', 'downtown', 'industrial', 'ring', 'docks', 'bridge', 'airport'].includes(theme)
    const red = theme === 'canyon' || theme === 'desert'
    return {
        smoke: world.smoke,
        dust: (red ? c('#c9a689', '#c98554', '#c99a72') : c('#b3b0aa', '#b08e66', '#b9ad9a')) as GroundLook['dust'],
        leaves: red ? c('#b98a4a', '#8f6f3a', '#c4a363') : theme === 'summit' || theme === 'forest' ? c('#6f8f3e', '#b8862f', '#8a5a2c') : c('#7f9f45', '#d0a03a', '#b86b32'),
        city, wet: isWet(track, setup),
    }
}

function loadLevels(): AudioLevels {
    try { const v = JSON.parse(localStorage.getItem(LEVELS_KEY) ?? ''); if (Number.isFinite(v.sfx) && Number.isFinite(v.music)) return v } catch { /* first time, or no storage in this frame */ }
    return { sfx: 0.8, music: 0.5 }
}
function saveLevels(l: AudioLevels) { try { localStorage.setItem(LEVELS_KEY, JSON.stringify(l)) } catch { /* not allowed here */ } }
