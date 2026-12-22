// The sound of a race. Everything is synthesised (no files): engines, tyres, wind, hits, sirens, crowd and music, mixed
// on two buses (effects, music) with a limiter behind them. The context starts on the first key press; until then, and
// when there is no WebAudio, every call is a no-op.
import type * as THREE from 'three'
import type { AudioLevels, HudState, StyleKind } from '../hud/state'
import { clamp } from '../track'
import { noiseRand, seamless, toBuffer } from './dsp'
import { ENGINES, engineOf, EngineVoice } from './engine'
import { gravelLoop, HitSounds, squealLoop, type Material } from './hits'
import { Music } from './music'

type P3 = { x: number, y: number, z: number }

export interface AudioCar {
    id: string
    /** body type, or the kind of police car */
    body: string
    player: boolean
    pos: THREE.Vector3
    vel: THREE.Vector3
    rpm: number, rpm01: number, throttle: number, boost: number, shifting: boolean, limiter: boolean, nitro: boolean
    slip: number
    siren: boolean
}

export interface AudioFrame {
    listener: THREE.Vector3
    forward: THREE.Vector3
    velocity: THREE.Vector3
    cars: AudioCar[]
    // your own car
    speed: number, top: number, slip: number, loose: number, surface: number, wet: boolean, scrape: number
    airborne: boolean, draft: number, flat: number, engineHurt: number
    crowd: THREE.Vector3[]
    racing: boolean
    phase: HudState['phase']
    tension: number
}

const SR = 32000
const OTHERS = 5            // rivals heard at once

/** A continuous sound: loop -> filter -> gain. */
class Layer {
    readonly src: AudioBufferSourceNode
    readonly filter: BiquadFilterNode
    readonly gain: GainNode
    constructor(private ctx: AudioContext, buf: AudioBuffer, type: BiquadFilterType, freq: number, q: number, dest: AudioNode) {
        this.src = ctx.createBufferSource(); this.src.buffer = buf; this.src.loop = true
        this.filter = ctx.createBiquadFilter(); this.filter.type = type; this.filter.frequency.value = freq; this.filter.Q.value = q
        this.gain = ctx.createGain(); this.gain.gain.value = 0
        this.src.connect(this.filter).connect(this.gain).connect(dest)
        this.src.start(0, Math.random() * 1.5)
    }
    set(gain: number, freq?: number, rate?: number, tc = 0.05) {
        const t = this.ctx.currentTime
        this.gain.gain.setTargetAtTime(gain, t, tc)
        if (freq) this.filter.frequency.setTargetAtTime(freq, t, tc)
        if (rate) this.src.playbackRate.setTargetAtTime(rate, t, tc)
    }
}

interface Other { voice: EngineVoice, pan: StereoPannerNode, id: string, body: string }
interface Siren { osc: OscillatorNode, lfo: OscillatorNode, depth: GainNode, gain: GainNode, pan: StereoPannerNode, lp: BiquadFilterNode, id: string }

export class RaceAudio {
    ctx: AudioContext | null = null
    /** for the level tests */
    tap: AnalyserNode | null = null
    private levels: AudioLevels
    private sfx!: GainNode
    private duckG!: GainNode
    private musicG!: GainNode
    private room!: GainNode
    private hits!: HitSounds
    private music: Music | null = null
    private mine: EngineVoice | null = null
    private others: Other[] = []
    private sirens: Siren[] = []
    private l!: Record<'road' | 'wind' | 'buffet' | 'squeal' | 'gravel' | 'spray' | 'scrape' | 'nitro' | 'nitroLow' | 'crowd' | 'flat', Layer>
    private seed = 1
    private paused = false
    private dead = false
    private lastHit = new Map<string, number>()
    private flatT = 0
    private cheer = 0
    private listen = { x: 0, y: 0, z: 0, rx: 1, rz: 0 }

    /** Tests render into an offline context instead. */
    static create: () => BaseAudioContext = () => new (window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)({ latencyHint: 'interactive' })

    constructor(levels: AudioLevels) { this.levels = { ...levels } }

    private get live() { return !!this.ctx && (this.ctx.state === 'running' || !(this.ctx instanceof AudioContext)) }

    /** Call on any user input (autoplay policy). */
    resume() {
        if (this.dead) return
        if (!this.ctx) {
            try { this.ctx = RaceAudio.create() as AudioContext } catch { return }
            this.build()
        }
        if (this.ctx.state === 'suspended' && !this.paused && this.ctx instanceof AudioContext) void this.ctx.resume().catch(() => {})
    }

    private build() {
        const ctx = this.ctx!
        // master: gentle glue, then a brick wall so nothing ever clips
        const glue = ctx.createDynamicsCompressor()
        glue.threshold.value = -18; glue.knee.value = 14; glue.ratio.value = 3; glue.attack.value = 0.008; glue.release.value = 0.2
        const wall = ctx.createDynamicsCompressor()
        wall.threshold.value = -5; wall.knee.value = 0; wall.ratio.value = 20; wall.attack.value = 0.001; wall.release.value = 0.08
        this.tap = ctx.createAnalyser(); this.tap.fftSize = 4096
        glue.connect(wall); wall.connect(this.tap); this.tap.connect(ctx.destination)
        this.sfx = ctx.createGain(); this.duckG = ctx.createGain(); this.musicG = ctx.createGain()
        const low = (f: number) => { const h = ctx.createBiquadFilter(); h.type = 'highpass'; h.frequency.value = f; h.Q.value = 0.6; h.connect(glue); return h }
        this.sfx.connect(this.duckG).connect(low(42)); this.musicG.connect(low(38))
        this.setLevels(this.levels)
        // a street between buildings: a short slap for hits and engines
        const rate = ctx.sampleRate, n = Math.floor(rate * 0.55), ir = ctx.createBuffer(2, n, rate), r = noiseRand(77)
        for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let lp = 0; for (let i = 0; i < n; i++) { const t = i / rate; lp += (r() * 2 - 1 - lp) * 0.35; d[i] = lp * Math.exp(-t * 9) * (t < 0.022 ? 0 : 1) } }
        const conv = ctx.createConvolver(); conv.buffer = ir
        this.room = ctx.createGain(); this.room.gain.value = 0.2
        this.room.connect(conv).connect(this.sfx)
        this.hits = new HitSounds(ctx)

        const white = this.noise(2.2, 1, 5)
        const L = (b: AudioBuffer, t: BiquadFilterType, f: number, q: number) => new Layer(ctx, b, t, f, q, this.sfx)
        this.l = {
            road: L(this.noise(2.7, 0.08, 6), 'lowpass', 500, 0.3), wind: L(white, 'bandpass', 700, 0.45), buffet: L(this.noise(3.1, 0.012, 7), 'lowpass', 130, 0.7),
            squeal: L(toBuffer(ctx, squealLoop(3), SR), 'lowpass', 3200, 0.4), gravel: L(toBuffer(ctx, gravelLoop(4, 2600), SR), 'lowpass', 4000, 0.3),
            spray: L(white, 'highpass', 2600, 0.3), scrape: L(toBuffer(ctx, gravelLoop(9, 5200), SR), 'bandpass', 2300, 0.8),
            nitro: L(white, 'bandpass', 1500, 0.7), nitroLow: L(this.noise(2.9, 0.03, 8), 'lowpass', 190, 1.2),
            crowd: L(this.crowdLoop(), 'lowpass', 3200, 0.3), flat: L(this.noise(2.3, 0.05, 10), 'lowpass', 160, 2),
        }
    }

    /** Looping noise; `k` = darkness (1 = white, small = rumble). */
    private noise(sec: number, k: number, seed: number): AudioBuffer {
        const n = Math.floor(sec * SR), x = new Float32Array(n), r = noiseRand(seed)
        let a = 0, s = 0
        for (let i = 0; i < n; i++) { a += (r() * 2 - 1 - a) * k; x[i] = a; s += a * a }
        const g = 0.3 / Math.sqrt(s / n)
        for (let i = 0; i < n; i++) x[i] *= g
        return toBuffer(this.ctx!, seamless(x, 4000), SR)
    }

    /** Many voices, none of them clear: noise through moving vowels, with whistles. */
    private crowdLoop(): AudioBuffer {
        const n = SR * 5, x = new Float32Array(n), r = noiseRand(21)
        for (let v = 0; v < 26; v++) {
            const f0 = 170 + r() * 260, from = Math.floor(r() * n), len = Math.floor((0.5 + r() * 1.3) * SR), g = 0.3 + r() * 0.5, form = 650 + r() * 700, up = 0.9 + r() * 0.35
            let ph = 0, y1 = 0, y2 = 0
            const w = 2 * Math.PI * form / SR, rr = 0.985, a1 = 2 * rr * Math.cos(w)
            for (let i = 0; i < len; i++) {
                const u = i / len, env = Math.sin(Math.PI * u) ** 0.7
                ph += f0 * (1 + (up - 1) * u + 0.012 * Math.sin(i / SR * 38)) / SR
                const e = ((ph % 1) < 0.25 ? 1 : -0.33) * 0.6 + (r() * 2 - 1) * 0.5
                const y = e * 0.05 + a1 * y1 - rr * rr * y2; y2 = y1; y1 = y
                x[(from + i) % n] += y * env * g
            }
        }
        let s = 0
        for (const v of x) s += v * v
        const g = 0.28 / Math.sqrt(s / n)
        for (let i = 0; i < n; i++) x[i] = Math.tanh(x[i] * g)
        return toBuffer(this.ctx!, x, SR)
    }

    setLevels(l: AudioLevels) {
        this.levels = { ...l }
        if (!this.ctx) return
        const t = this.ctx.currentTime
        this.sfx.gain.setTargetAtTime(l.sfx * l.sfx * 0.52, t, 0.03)
        this.musicG.gain.setTargetAtTime(l.music * l.music * 0.6, t, 0.03)
    }
    setPaused(p: boolean) { this.paused = p; if (this.ctx) void (p ? this.ctx.suspend() : this.ctx.resume()).catch(() => {}) }
    /** Pulls the effects down for a moment so a big one stands out. */
    duck(to: number, seconds: number) {
        if (!this.ctx) return
        const t = this.ctx.currentTime
        this.duckG.gain.setTargetAtTime(to, t, 0.02)
        this.duckG.gain.setTargetAtTime(1, t + seconds, 0.25)
    }
    start(seed: number) { this.seed = seed; this.cheer = 0; this.music?.stop(0.2); this.startMusic() }
    private startMusic() {
        if (!this.ctx) return
        this.music ??= new Music(this.ctx, this.musicG, this.seed)
        this.music.start()
    }

    // ---- space ---------------------------------------------------------------------------------------------

    private place(p: P3) {
        const l = this.listen, dx = p.x - l.x, dy = p.y - l.y, dz = p.z - l.z
        const d = Math.max(0.5, Math.hypot(dx, dy, dz))
        return { d, pan: clamp((dx * l.rx + dz * l.rz) / Math.max(5, d), -0.9, 0.9), near: Math.min(1, 6 / d) * clamp(1.2 - d / 190, 0, 1) }
    }
    /** Pitch change from the relative speed along the line between source and listener. */
    private doppler(p: P3, v: P3, lv: P3) {
        const l = this.listen, dx = p.x - l.x, dy = p.y - l.y, dz = p.z - l.z, d = Math.hypot(dx, dy, dz) || 1
        return clamp(343 / (343 + ((v.x - lv.x) * dx + (v.z - lv.z) * dz) / d), 0.78, 1.28)
    }

    private shot(name: string, gain: number, at: P3 | null, rate = 1, wet = 0.5) {
        const ctx = this.ctx
        if (!ctx || !this.live || gain < 0.012) return
        const s = ctx.createBufferSource(), g = ctx.createGain()
        s.buffer = this.hits.get(name); s.playbackRate.value = rate * (0.94 + Math.random() * 0.12)
        g.gain.value = gain
        s.connect(g)
        if (at) { const p = ctx.createStereoPanner(); p.pan.value = this.place(at).pan; g.connect(p); p.connect(this.sfx); if (wet) p.connect(this.room) }
        else { g.connect(this.sfx); if (wet) g.connect(this.room) }
        s.start()
    }

    /** Filtered noise with an envelope, for things that breathe. */
    private breath(from: number, to: number, q: number, gain: number, attack: number, decay: number, at: P3 | null = null, type: BiquadFilterType = 'bandpass') {
        const ctx = this.ctx
        if (!ctx || !this.live) return
        const t = ctx.currentTime, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain()
        s.buffer = this.l.wind.src.buffer; f.type = type; f.Q.value = q
        f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + attack + decay)
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay)
        s.connect(f).connect(g)
        if (at) { const p = ctx.createStereoPanner(); p.pan.value = this.place(at).pan; g.connect(p).connect(this.sfx) } else g.connect(this.sfx)
        s.start(t, Math.random()); s.stop(t + attack + decay + 0.05)
    }
    private note(type: OscillatorType, f0: number, f1: number, gain: number, attack: number, decay: number, delay = 0) {
        const ctx = this.ctx
        if (!ctx || !this.live) return
        const t = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain()
        o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + attack + decay)
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay)
        o.connect(g).connect(this.sfx); o.start(t); o.stop(t + attack + decay + 0.05)
    }

    // ---- moments ---------------------------------------------------------------------------------------------

    impact(speed: number, what: Material | string, at: P3, mine: boolean) {
        if (!this.ctx || speed < 1.2) return
        const now = this.ctx.currentTime, key = what + (mine ? 'm' : 'o')
        if (now - (this.lastHit.get(key) ?? -1) < 0.09) return
        this.lastHit.set(key, now)
        const s = clamp((speed - 1) / 15, 0.04, 1), g = (mine ? 1 : this.place(at).near * 0.8) * (0.16 + 0.84 * Math.pow(s, 0.75))
        const name = what === 'open' ? 'plastic' : what
        this.shot(name, g * 0.9, at, 1.18 - 0.3 * s)
        if (s > 0.35 && (what === 'car' || what === 'wall')) this.shot('glass', g * 0.4 * s, at)
        if (s > 0.75) this.shot('crash', g * 0.6, at, 1.1)
    }
    crash(at: P3, mine: boolean) { const g = mine ? 1 : this.place(at).near; this.shot('crash', g, at); this.shot('glass', g * 0.7, at); this.shot('car', g * 0.8, at, 0.7) }
    tyreBlown(at: P3, mine: boolean) { const g = mine ? 1 : this.place(at).near * 0.8; this.shot('blow', g, at); if (mine) this.breath(3800, 900, 0.8, 0.22, 0.02, 0.9) }
    land(speed: number, at: P3, mine: boolean) { const g = clamp(speed / 10, 0.1, 1) * (mine ? 0.95 : this.place(at).near * 0.7); this.shot('land', g, at, 1.1 - 0.2 * g); if (speed > 7) this.shot('car', g * 0.4, at, 0.8) }
    shift(up: boolean) { this.shot('shift', up ? 0.32 : 0.22, null, up ? 1 : 1.15, 0) }
    backfire(at: P3, mine: boolean, strength: number) {
        const g = (mine ? 0.5 : this.place(at).near * 0.4) * strength, n = strength > 0.8 ? 1 + Math.floor(Math.random() * 3) : 1
        for (let i = 0; i < n; i++) setTimeout(() => this.shot('pop', g * (0.6 + Math.random() * 0.6), at, 0.85 + Math.random() * 0.4), i * (55 + Math.random() * 70))
    }
    blowOff() { if (this.mine && ENGINES[this.mine.type].turbo > 0.1) { const k = ENGINES[this.mine.type].turbo; this.breath(5200, 1700, 1.6, 0.13 * k, 0.012, 0.34); this.breath(2600, 1200, 3, 0.07 * k, 0.05, 0.24) } }
    nitroStart(at: P3, mine: boolean) { const g = mine ? 1 : this.place(at).near * 0.6; if (g < 0.05) return; this.breath(320, 3600, 1, 0.34 * g, 0.05, 0.5, at); if (mine) this.note('sine', 86, 38, 0.5, 0.01, 0.4) }
    exitBoost(k: number) { this.breath(500, 2600, 0.8, 0.16 * k, 0.05, 0.35) }
    whoosh(at: P3) { this.breath(1900, 480, 0.8, 0.42, 0.05, 0.28, at) }
    overtake() { this.note('triangle', 660, 660, 0.05, 0.005, 0.09); this.note('triangle', 990, 990, 0.06, 0.005, 0.14, 0.08) }
    finalLap() { for (let i = 0; i < 3; i++) this.note('triangle', 784, 784, 0.09, 0.005, 0.12, i * 0.13) }
    /** Police up ahead: two short whoops. */
    chirp(at: P3) { const g = 0.05 + 0.05 * this.place(at).near; for (let i = 0; i < 2; i++) this.note('square', 620, 1350, g, 0.03, 0.24, i * 0.34) }
    radio() { this.breath(1900, 1900, 5, 0.1, 0.01, 0.07); this.note('square', 1250, 1250, 0.018, 0.004, 0.07, 0.07) }
    style(kind: StyleKind, points: number) {
        if (kind === 'takedown') { [523, 659, 784, 1047].forEach((f, i) => this.note('triangle', f, f, 0.08, 0.005, 0.2, i * 0.06)); return }
        const f = 700 + Math.min(500, points)
        this.note('triangle', f, f, 0.045, 0.004, 0.08); this.note('sine', f * 1.5, f * 1.5, 0.045, 0.004, 0.15, 0.055)
    }
    beep(go: boolean) {
        const f = go ? 1046 : 523
        this.note('triangle', f, f, go ? 0.3 : 0.24, 0.004, go ? 0.55 : 0.16); this.note('sine', f * 2, f * 2, 0.08, 0.004, go ? 0.4 : 0.1)
        if (go) this.cheer = 1
        this.startMusic()
    }
    finish(place: number) {
        this.cheer = place === 1 ? 1.6 : 1
        this.music?.stop(0.9)
        const tune = place <= 3 ? [523, 659, 784, 1047, 1319] : [523, 494, 440]
        tune.forEach((f, i) => { this.note('triangle', f, f, 0.14, 0.006, i === tune.length - 1 ? 0.9 : 0.2, 0.15 + i * 0.13); this.note('sine', f / 2, f / 2, 0.1, 0.006, 0.3, 0.15 + i * 0.13) })
    }
    busted() { this.music?.stop(0.3); [392, 370, 349, 294].forEach((f, i) => this.note('sawtooth', f, f * 0.98, 0.07, 0.01, i === 3 ? 0.9 : 0.24, i * 0.24)) }

    // ---- every frame -------------------------------------------------------------------------------------------

    update(dt: number, f: AudioFrame) {
        const ctx = this.ctx
        if (!ctx || !this.live) return
        const h = Math.hypot(f.forward.x, f.forward.z) || 1
        Object.assign(this.listen, { x: f.listener.x, y: f.listener.y, z: f.listener.z, rx: -f.forward.z / h, rz: f.forward.x / h })
        const me = f.cars.find(c => c.player)
        if (me) {
            const type = engineOf(me.body)
            if (!this.mine) { this.mine = new EngineVoice(ctx, this.sfx, type, true); this.mine.out.connect(this.room) }
            const p = this.place(me.pos)
            // a hurt engine misses now and then
            const miss = f.engineHurt > 0.45 && Math.random() < f.engineHurt * 0.12 ? 0.35 : 1
            this.mine.update(me, 0.6 * miss * clamp(p.near + 0.35, 0, 1), 1, dt)
        }
        this.rivals(f, dt)
        this.wail(f)

        const L = this.l, v = f.speed, fast = clamp(v / Math.max(40, f.top), 0, 1.2), ground = f.airborne ? 0 : 1
        const roll = clamp(v / 45, 0, 1.3)
        L.road.set(roll * roll * 0.14 * ground * (1 - f.loose * 0.5), 260 + v * 11)
        L.wind.set(Math.pow(fast, 2.2) * 0.2 * (1 - 0.55 * f.draft), 420 + 900 * fast, undefined, 0.12)
        // in a slipstream the hiss goes and the air starts to thump
        L.buffet.set(f.draft * 0.26 + Math.pow(fast, 3) * 0.07, 90 + 60 * f.draft, undefined, 0.12)
        const slip = clamp((f.slip - 0.24) / 0.7, 0, 1) * ground * clamp(v / 7, 0, 1), hard = 1 - f.loose
        L.squeal.set(Math.pow(slip, 1.3) * 0.3 * hard * (f.wet ? 0.3 : 1), 1700 + 2200 * slip, 0.86 + 0.16 * slip + 0.1 * clamp(v / 50, 0, 1), 0.045)
        L.gravel.set(f.loose * ground * clamp(v / 22, 0, 1) * (0.22 + 0.2 * slip) * (f.surface === 2 ? 1.2 : 0.8), 1800 + v * 60, 0.7 + clamp(v / 50, 0, 0.8))
        L.spray.set(f.wet ? hard * ground * roll * roll * 0.12 : 0, 2200 + v * 30)
        L.scrape.set(f.scrape * 0.42, 1700 + v * 22, 0.9 + v * 0.008, 0.025)
        const nitro = me?.nitro ? 1 : 0
        L.nitro.set(nitro * 0.17, 1100 + 900 * fast, undefined, 0.05); L.nitroLow.set(nitro * 0.24, 150 + 60 * fast, undefined, 0.05)
        // a flat tyre slaps the road
        this.flatT += dt * v / 2
        L.flat.set(f.flat && ground ? clamp(v / 15, 0, 1) * (Math.sin(this.flatT * 6.28) > 0.2 ? 0.55 : 0.08) : 0, 170, undefined, 0.012)
        this.cheer = Math.max(0, this.cheer - dt * (f.phase === 'finished' ? 0.12 : 0.3))
        const c = f.crowd.reduce((a, p) => Math.max(a, clamp(1.15 - this.place(p).d / 130, 0, 1)), 0)
        L.crowd.set(c * (0.1 + 0.24 * this.cheer + (f.phase === 'intro' || f.phase === 'countdown' ? 0.06 : 0)), 1400 + 2200 * this.cheer, 0.96 + 0.1 * this.cheer, 0.25)
        this.music?.setTension(f.phase === 'race' ? f.tension : f.phase === 'finished' ? 0.2 : 0.16)
    }

    /** The nearest few rivals each get an engine; the rest is too far to matter. */
    private rivals(f: AudioFrame, dt: number) {
        const list = f.cars.filter(c => !c.player).map(c => ({ c, p: this.place(c.pos) })).filter(x => x.p.near > 0.02).sort((a, b) => a.p.d - b.p.d).slice(0, OTHERS)
        for (const o of this.others) if (o.id && !list.some(x => x.c.id === o.id)) { o.voice.mute(); o.id = '' }
        for (const { c, p } of list) {
            const type = engineOf(c.body)
            let o = this.others.find(x => x.id === c.id)
            if (!o) {
                o = this.others.find(x => !x.id && x.voice.type === type)
                if (!o) {
                    if (this.others.length >= OTHERS + 2) { const i = this.others.findIndex(x => !x.id); if (i < 0) continue; this.others[i].voice.dispose(); this.others.splice(i, 1) }
                    const pan = this.ctx!.createStereoPanner()
                    pan.connect(this.sfx)
                    o = { voice: new EngineVoice(this.ctx!, pan, type, false), pan, id: '', body: c.body }
                    this.others.push(o)
                }
                o.id = c.id
            }
            o.pan.pan.setTargetAtTime(p.pan, this.ctx!.currentTime, 0.05)
            o.voice.update(c, 0.3 * p.near, this.doppler(c.pos, c.vel, f.velocity), dt)
        }
    }

    /** Sirens: wail, switching to a fast yelp when close. Two at most, the closest ones. */
    private wail(f: AudioFrame) {
        const ctx = this.ctx!, t = ctx.currentTime
        const on = f.cars.filter(c => c.siren).map(c => ({ c, p: this.place(c.pos) })).sort((a, b) => a.p.d - b.p.d).slice(0, 2)
        while (this.sirens.length < on.length) {
            const osc = ctx.createOscillator(), lfo = ctx.createOscillator(), depth = ctx.createGain(), gain = ctx.createGain(), pan = ctx.createStereoPanner(), lp = ctx.createBiquadFilter()
            osc.type = 'square'; osc.frequency.value = 900; lfo.type = 'triangle'; lfo.frequency.value = 0.3 + this.sirens.length * 0.05
            depth.gain.value = 380; gain.gain.value = 0; lp.type = 'lowpass'; lp.frequency.value = 1800; lp.Q.value = 0.5
            lfo.connect(depth).connect(osc.frequency); osc.connect(lp).connect(gain).connect(pan); pan.connect(this.sfx); pan.connect(this.room)
            osc.start(); lfo.start()
            this.sirens.push({ osc, lfo, depth, gain, pan, lp, id: '' })
        }
        this.sirens.forEach((s, i) => {
            const x = on[i]
            if (!x) { s.gain.gain.setTargetAtTime(0, t, 0.15); return }
            const { d } = x.p, k = this.doppler(x.c.pos, x.c.vel, f.velocity)
            s.osc.frequency.setTargetAtTime(960 * k, t, 0.05)
            s.lfo.frequency.setTargetAtTime(d < 26 ? 3.1 : 0.32, t, 0.3)
            // carries far, but never on top of everything when it sits on your bumper
            s.gain.gain.setTargetAtTime(0.085 * clamp(14 / Math.max(14, d), 0, 1) * clamp(1.15 - d / 320, 0, 1), t, 0.1)
            s.lp.frequency.setTargetAtTime(700 + 1900 * clamp(1 - d / 160, 0, 1), t, 0.1)
            s.pan.pan.setTargetAtTime(x.p.pan, t, 0.06)
        })
    }

    dispose() {
        if (this.dead) return
        this.dead = true
        this.music?.dispose()
        if (this.ctx instanceof AudioContext) void this.ctx.close().catch(() => {})
        this.ctx = null
    }
}
