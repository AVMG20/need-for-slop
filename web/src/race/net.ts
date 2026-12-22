// Multiplayer, local first: your own car never waits for the network. Everybody sends their car ~15 times a second (the
// host also the AI and the police); the others are drawn where they should be *now*: the last known state is driven on
// along its arc, and whatever that got wrong is blended away over a few frames. So close racing looks and collides the
// same on both screens, give or take the last tenth of a second.
import * as THREE from 'three'
import type { GameSocket, Msg } from '../net/socket'
import type { CopMode, Roadblock } from './police'
import type { Racer, RaceSim } from './sim'
import { clamp } from './track'

export interface NetCarState {
    p: [number, number, number]
    q: [number, number, number, number]
    v: [number, number, number]
    /** yaw rate, and how fast the direction of travel turns */
    w?: number, tr?: number
    st: number, th: number, br: number, n: number
    lap: number, prog: number, dmg: number
    /** slip of the rear wheels, blown tyres (bits), wrecked, engine damage */
    sl?: number, ty?: number, wr?: number, en?: number
    /** police: mode, light bar, who it is after */
    md?: number, sr?: number, tg?: string
}

export interface Standing { id: string, name: string, isAI: boolean, timeMs: number | null, place: number }

export interface NetHandlers {
    onFinished(id: string, timeMs: number): void
    onResults(standings: Standing[]): void
    onHost(): void
    onWreck(id: string, by: string): void
    onLeft(id: string): void
}

const SEND_MS = 1000 / 15
const MAX_AHEAD = 0.4           // s a car is driven on without news
const LOST_MS = 6000
const MODES: CopMode[] = ['off', 'parked', 'cruise', 'chase', 'block', 'quit', 'wrecked']

interface Track1 {
    s: NetCarState
    /** when it was true, on this machine's performance clock */
    t: number
    got: number
    // what is shown minus what is predicted, fading out
    off: THREE.Vector3
    offQ: THREE.Quaternion
    init: boolean
}

export interface RemoteView { quat: THREE.Quaternion, brake: number, nitro: boolean }

export class NetPlay {
    private cars = new Map<string, Track1>()
    private views = new Map<string, RemoteView>()
    private unsub: (() => void)[] = []
    private nextSend = 0
    private contact = new Map<string, number>()
    hostId: string
    /** frames shown per remote car with their correction size, for the network tests */
    readonly stats = { snaps: 0, corrections: 0, maxError: 0, sumError: 0 }

    constructor(private socket: GameSocket, private playerId: string, private sim: RaceSim, private h: NetHandlers) {
        this.hostId = sim.setup.hostId ?? ''
        const on = (t: string, f: (m: Msg) => void) => this.unsub.push(socket.on(t, f))
        on('s', m => { const id = String(m.id ?? ''); if (id && id !== playerId) this.take(id, m as unknown as NetCarState, Number(m.ts)) })
        on('ai', m => { if (!this.isHost) for (const c of (m.cars as (NetCarState & { id: string })[]) ?? []) this.take(c.id, c, Number(m.ts)) })
        on('hit', m => {
            const imp = m.imp as number[] | undefined, from = String(m.id ?? ''), target = String(m.target ?? '')
            if (!imp || from === playerId) return
            const key = target + from
            // both sides feel the same contact: only the one that did not see it itself needs telling
            if (performance.now() - (this.contact.get(key) ?? -1e9) < 260) return
            sim.applyRemoteHit(target, new THREE.Vector3(imp[0] || 0, 0, imp[2] || 0), from)
        })
        on('fx', m => {
            if (m.id === playerId) return
            if (m.k === 'block') sim.showBlock(m.b as unknown as Roadblock)
            else if (m.k === 'unblock') sim.hideBlock(Number(m.b))
            else if (m.k === 'wreck') h.onWreck(String(m.car), String(m.by ?? ''))
        })
        on('finished', m => h.onFinished(String(m.id), Number(m.timeMs)))
        on('race.results', m => h.onResults((m.standings as Standing[]) ?? []))
        on('race.host', m => { const was = this.isHost; this.hostId = String(m.hostId); if (this.isHost && !was) { sim.takeOver(id => this.handover(id)); this.bindHost(); h.onHost() } })
        sim.remoteUpdate = r => this.show(r)
        sim.remoteHit = (r, imp) => {
            for (const a of [r.spec.id + playerId, playerId + r.spec.id]) this.contact.set(a, performance.now())
            this.send({ t: 'hit', target: r.spec.id, imp: [round(imp.x), 0, round(imp.z)] })
        }
        if (this.isHost) this.bindHost()
    }

    private bindHost() {
        this.sim.onBlock = b => this.send({ t: 'fx', k: 'block', b })
        this.sim.onBlockGone = b => this.send({ t: 'fx', k: 'unblock', b })
    }

    get isHost() { return this.hostId === this.playerId }
    get connected() { return this.socket.connected }

    private take(id: string, s: NetCarState, ts: number) {
        if (!Array.isArray(s.p) || !Array.isArray(s.q) || !Array.isArray(s.v)) return
        const now = performance.now()
        let t = Number.isFinite(ts) ? ts - this.socket.clockOffset - Date.now() + now : now
        t = clamp(t, now - 600, now)
        let c = this.cars.get(id)
        if (!c) { c = { s, t, got: now, off: new THREE.Vector3(), offQ: new THREE.Quaternion(), init: false }; this.cars.set(id, c); return }
        if (t <= c.t) return
        // keep showing what was on screen: remember how far the new truth is from it
        this.predict(c, now, this.pa, this.qa)
        this.pa.add(c.off); this.qa.premultiply(c.offQ)
        c.s = s; c.t = t; c.got = now
        this.predict(c, now, this.pb, this.qb)
        c.off.copy(this.pa).sub(this.pb)
        c.offQ.copy(this.qa).multiply(this.qb.invert())
        const err = c.off.length()
        this.stats.corrections++; this.stats.sumError += err; this.stats.maxError = Math.max(this.stats.maxError, err)
        if (err > 9) { c.off.set(0, 0, 0); c.offQ.identity(); this.stats.snaps++ }
    }
    private pa = new THREE.Vector3(); private pb = new THREE.Vector3(); private qa = new THREE.Quaternion(); private qb = new THREE.Quaternion(); private qt = new THREE.Quaternion()
    private up = new THREE.Vector3(0, 1, 0)

    /** Where a car is at `now`: its last state driven on along an arc. */
    private predict(c: Track1, now: number, pos: THREE.Vector3, quat: THREE.Quaternion) {
        const dt = clamp((now - c.t) / 1000, 0, MAX_AHEAD), s = c.s, w = s.w ?? 0
        const a = (s.tr ?? w) * dt / 2, cos = Math.cos(a), sin = Math.sin(a)
        const vx = s.v[0] * cos + s.v[2] * sin, vz = s.v[2] * cos - s.v[0] * sin
        pos.set(s.p[0] + vx * dt, s.p[1] + s.v[1] * dt, s.p[2] + vz * dt)
        quat.set(s.q[0], s.q[1], s.q[2], s.q[3]).premultiply(this.qt.setFromAxisAngle(this.up, w * dt)).normalize()
    }

    view(id: string): RemoteView {
        let v = this.views.get(id)
        if (!v) { v = { quat: new THREE.Quaternion(), brake: 0, nitro: false }; this.views.set(id, v) }
        return v
    }

    /** Puts a remote car where it belongs right now (every simulation step). */
    private show(r: Racer) {
        const c = this.cars.get(r.spec.id), v = r.veh, now = performance.now()
        v.prevPos.copy(v.pos); v.prevYaw = v.yaw
        if (!c) return
        const dt = 1 / 120, fade = Math.exp(-dt / 0.11)
        c.off.multiplyScalar(fade)
        c.offQ.slerp(this.qt.identity(), 1 - fade)
        const pos = this.pa, quat = this.qa
        this.predict(c, now, pos, quat)
        pos.add(c.off); quat.premultiply(c.offQ)
        if (!c.init) { v.prevPos.copy(pos); c.init = true }
        const s = c.s, view = this.view(r.spec.id)
        v.pos.copy(pos)
        view.quat.copy(quat); view.brake = s.br; view.nitro = !!s.n
        v.vel.set(s.v[0], 0, s.v[2]); v.vy = s.v[1]
        const f = this.pb.set(0, 0, -1).applyQuaternion(quat)
        v.yaw = Math.atan2(-f.x, -f.z)
        v.yawRate = s.w ?? 0
        v.speed = Math.hypot(s.v[0], s.v[2])
        v.slipAngle = v.speed > 4 ? Math.atan2(s.v[0] * Math.cos(v.yaw) - s.v[2] * Math.sin(v.yaw), Math.max(0.1, -s.v[0] * Math.sin(v.yaw) - s.v[2] * Math.cos(v.yaw))) : 0
        v.raceDist = s.prog + v.speed * clamp((now - c.t) / 1000, 0, MAX_AHEAD)
        v.proj = this.sim.track.project(pos.x, pos.z, v.proj.idx, v.proj)
        v.mainS = v.proj.s; v.pathLat = v.proj.lat
        v.steer = -s.st * 0.35; v.throttle = s.th; v.nitroActive = !!s.n
        v.gear = v.tune.gearFor(v.speed) + 1
        v.rpm = v.tune.idle + clamp(v.speed / v.tune.gearTop[v.gear - 1], 0.12 + 0.1 * s.th, 1) * (v.tune.redline - v.tune.idle)
        v.airborne = pos.y - v.proj.y > 0.35
        const i = v.proj.idx
        v.surface = this.sim.track.surf[i]; v.loose = v.surface ? 1 : 0
        for (let w = 0; w < 4; w++) { v.wheelSpin[w] += v.speed / v.wheelR * dt; v.wheelSlip[w] = v.airborne ? 0 : (s.sl ?? 0) * (w < 2 ? 0.35 : 1) }
        const ty = s.ty ?? 0
        for (let w = 0; w < 4; w++) if (ty & (1 << w) && v.damage.tyres[w] > 0) { v.damage.tyres[w] = 0; v.events.push({ type: 'tyreBlown', wheel: w }) }
        v.damage.engine = s.en ?? 0
        v.wreckT = s.wr ? 1 : 0
        if (s.lap) r.lapsDone = Math.max(r.lapsDone, s.lap - 1)
        if (r.cop) { r.cop.mode = MODES[s.md ?? 0] ?? 'off'; r.cop.siren = !!s.sr; r.cop.target = s.tg ?? '' }
        if (!r.cop && !r.spec.isAI && !r.finished && !r.out && now - c.got > LOST_MS) { r.out = true; this.h.onLeft(r.spec.id) }
        // police cars that nobody talks about any more are gone
        if (r.cop && now - c.got > 1500) r.cop.mode = 'off'
    }

    private state(r: Racer, quat: THREE.Quaternion): NetCarState {
        const v = r.veh
        const s: NetCarState = {
            p: [round(v.pos.x), round(v.pos.y), round(v.pos.z)], q: [round(quat.x, 1e4), round(quat.y, 1e4), round(quat.z, 1e4), round(quat.w, 1e4)],
            v: [round(v.vel.x), round(v.airborne ? v.vy : clamp(v.vy, -20, 20)), round(v.vel.z)], w: round(v.yawRate, 1e3), tr: round(v.turnRate, 1e3),
            st: round(r.input.steer), th: round(r.input.throttle), br: round(Math.max(v.gear === -1 ? 0 : r.input.brake, r.input.handbrake ? 1 : 0)), n: v.nitroActive ? 1 : 0,
            lap: r.cop ? 1 : Math.min(this.sim.setup.laps, r.lapsDone + 1), prog: round(v.raceDist, 10), dmg: round(v.overallDamage),
            sl: round(Math.max(v.wheelSlip[2], v.wheelSlip[3]), 20), en: round(v.damage.engine, 20), wr: v.wreckT > 0 ? 1 : 0,
        }
        let ty = 0
        v.damage.tyres.forEach((t, i) => { if (t <= 0) ty |= 1 << i })
        if (ty) s.ty = ty
        if (r.cop) { s.md = MODES.indexOf(r.cop.mode); s.sr = r.cop.siren ? 1 : 0; if (r.cop.target) s.tg = r.cop.target }
        return s
    }

    /** Sends what this client owns when it is time. `quat` gives the drawn orientation of a car. */
    tick(quat: (r: Racer) => THREE.Quaternion) {
        const now = performance.now()
        if (now < this.nextSend || !this.socket.connected) return
        this.nextSend = Math.max(now, this.nextSend + SEND_MS)
        const ts = Math.round(Date.now() + this.socket.clockOffset)
        this.send({ t: 's', ...this.state(this.sim.player, quat(this.sim.player)), ts })
        if (!this.isHost) return
        const cars = this.sim.all.filter(r => r.kind === 'ai' && (!r.cop || r.cop.mode !== 'off')).map(r => ({ id: r.spec.id, ...this.state(r, quat(r)) }))
        if (cars.length) this.send({ t: 'ai', cars, ts })
    }

    private handover(id: string) {
        const c = this.cars.get(id)
        if (!c) return null
        const pos = new THREE.Vector3(), q = new THREE.Quaternion()
        this.predict(c, performance.now(), pos, q)
        const f = new THREE.Vector3(0, 0, -1).applyQuaternion(q)
        return { pos, vel: new THREE.Vector3(c.s.v[0], 0, c.s.v[2]), yaw: Math.atan2(-f.x, -f.z), dist: c.s.prog, lap: c.s.lap }
    }

    send(msg: Msg) { try { this.socket.send(msg) } catch { /* keep racing locally */ } }
    sendWreck(car: string, by: string) { this.send({ t: 'fx', k: 'wreck', car, by }) }
    sendFinish(timeMs: number, aiId?: string) { this.send(aiId ? { t: 'finish', aiId, timeMs } : { t: 'finish', timeMs }) }
    dispose() { this.unsub.forEach(f => f()); this.unsub = []; this.sim.remoteUpdate = null; this.sim.remoteHit = null }
}

export function round(v: number, d = 100) { return Math.round(v * d) / d }
