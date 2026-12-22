// Engines. For every kind of engine a set of loops at fixed revs is synthesised the way the real thing works: each
// cylinder fires a pressure pulse into the exhaust at its own moment and strength, gas noise rides on the pulses, the
// pipe answers with its resonances. Playing the two nearest loops at the right speed gives a continuous engine with the
// lumpiness, rasp and howl in the right places. One set under load, one coasting.
import { level, lowpass, noiseRand, resonate, toBuffer } from './dsp'

export interface EngineType {
    cyl: number
    /** firing moments within one cycle (0..1); uneven = burble */
    fire: number[]
    /** strength per cylinder */
    amp: number[]
    /** resonances: frequency, sharpness, gain */
    pipe: [number, number, number][]
    /** pulse length in ms: long = soft, short = raspy */
    pulse: number
    rasp: number            // 0..1 gas noise
    drive: number           // distortion
    /** loudness of the turbo whistle and blow-off */
    turbo: number
    redline: number
    /** how eager it is to crackle on the overrun */
    pops: number
}

const even = (n: number) => Array.from({ length: n }, (_, i) => i / n)
const vary = (n: number, d: number, seed: number) => { const r = noiseRand(seed * 7919); return Array.from({ length: n }, () => 1 - d + 2 * d * r()) }

export const ENGINES: Record<string, EngineType> = {
    // rattly little four with a thin exhaust
    hatch: { cyl: 4, fire: even(4), amp: vary(4, 0.16, 3), pipe: [[190, 1.6, 0.7], [520, 3, 0.75], [1350, 3.5, 0.5], [2700, 3, 0.2]], pulse: 1.7, rasp: 0.42, drive: 1.6, turbo: 0, redline: 7000, pops: 0.35 },
    // rev-happy twin cam
    coupe: { cyl: 4, fire: even(4), amp: vary(4, 0.1, 5), pipe: [[230, 3, 1], [640, 4, 0.9], [1500, 4, 0.6], [3100, 3, 0.25]], pulse: 1.35, rasp: 0.36, drive: 2, turbo: 0.15, redline: 7800, pops: 0.6 },
    // big block: each bank gets an uneven beat
    muscle: { cyl: 8, fire: [0, 0.112, 0.25, 0.39, 0.5, 0.612, 0.75, 0.862], amp: [1.15, 0.7, 1, 0.72, 1.12, 0.92, 0.66, 1], pipe: [[78, 2.6, 1.5], [165, 3, 1.1], [410, 2.5, 0.55], [1100, 2, 0.18]], pulse: 2.9, rasp: 0.3, drive: 2.4, turbo: 0, redline: 6800, pops: 0.8 },
    // turbo flat four: offbeat thrum
    sedan: { cyl: 4, fire: [0, 0.215, 0.5, 0.715], amp: [1.15, 0.78, 1.1, 0.82], pipe: [[115, 3, 1.3], [300, 3, 0.9], [760, 3, 0.5], [1900, 2.5, 0.2]], pulse: 2.1, rasp: 0.38, drive: 2.1, turbo: 1, redline: 7600, pops: 0.75 },
    // straight six
    sports: { cyl: 6, fire: even(6), amp: vary(6, 0.07, 9), pipe: [[170, 3, 1.1], [430, 4, 1], [1050, 4.5, 0.8], [2300, 3.5, 0.35]], pulse: 1.4, rasp: 0.26, drive: 2.2, turbo: 0.6, redline: 8300, pops: 0.85 },
    // twelve cylinders, all howl
    super: { cyl: 12, fire: even(12), amp: vary(12, 0.09, 13), pipe: [[240, 3, 0.9], [620, 5, 1.1], [1450, 6, 1], [2900, 5, 0.6]], pulse: 0.85, rasp: 0.2, drive: 2.5, turbo: 0.1, redline: 9000, pops: 0.9 },
}
const ALIAS: Record<string, string> = { wagon: 'sedan', roadster: 'coupe', pickup: 'muscle', patrol: 'muscle', interceptor: 'sports' }
export const engineOf = (body: string) => ENGINES[body] ? body : ALIAS[body] ?? 'sedan'

export const BANDS = [1000, 1700, 2700, 4000, 5600, 7600]
const SR = 32000

function renderLoop(e: EngineType, rpm: number, load: boolean, seed: number): Float32Array {
    const cycle = 120 / rpm                                 // two turns of the crank, seconds
    const cycles = Math.max(4, Math.round(0.75 / cycle))    // enough of them that the ear finds no pattern
    const n = Math.round(cycles * cycle * SR)
    const gas = new Float32Array(n)
    const rand = noiseRand(seed + rpm)
    const len = e.pulse / 1000 * (load ? 1 : 0.8)
    for (let c = 0; c < cycles; c++) for (let k = 0; k < e.cyl; k++) {
        const at = (c + e.fire[k] + (rand() - 0.5) * 0.006) / cycles * n
        const a = e.amp[k] * (1 + (rand() - 0.5) * (load ? 0.14 : 0.34)) * (load ? 1 : 0.7)
        const span = Math.floor(len * SR * 5)
        let hiss = 0
        for (let i = 0; i < span; i++) {
            const t = i / SR / len
            // steep rise, long tail with a rarefaction behind it
            const p = (Math.exp(-t * 1.6) - Math.exp(-t * 9)) - 0.28 * Math.exp(-((t - 2.6) ** 2) * 1.4)
            hiss += (rand() * 2 - 1 - hiss) * 0.6
            const j = Math.floor(at + i) % n
            gas[(j + n) % n] += a * (p + hiss * e.rasp * Math.exp(-t * 0.9) * (load ? 1 : 0.55))
        }
    }
    const out = new Float32Array(n)
    // the bark of an exhaust is in the steep edges of the pulses: feed those to the upper resonances
    const edge = new Float32Array(n)
    for (let i = 0; i < n; i++) edge[i] = (gas[i] - gas[(i + n - 1) % n] * 0.93) * 17
    for (const [f, q, g] of e.pipe) resonate(f > 280 ? edge : gas, SR, f * (0.88 + 0.12 * rpm / 5000), q * (load ? 1 : 1.25), g * 5 * Math.pow(f / 260, f > 260 ? 0.75 : 0.6), out)
    for (let i = 0; i < n; i++) out[i] += gas[i] * 0.12
    level(out, 0.42)
    const d = load ? e.drive : e.drive * 0.55
    for (let i = 0; i < n; i++) out[i] = Math.tanh(out[i] * d) / Math.tanh(d)
    if (!load) lowpass(out, SR, 2600)
    return level(out, 0.3)
}

const cache = new Map<string, Float32Array>()
/** One loop; computed once per page. */
export function engineLoop(type: string, band: number, load: boolean): Float32Array {
    const key = `${type}${band}${load}`
    let l = cache.get(key)
    if (!l) { l = renderLoop(ENGINES[type], BANDS[band], load, type.length * 101 + band * 13); cache.set(key, l) }
    return l
}

export interface EngineState { rpm: number, rpm01: number, throttle: number, boost: number, shifting: boolean, limiter: boolean, nitro: boolean }

/** A running engine: `full` = your own (load and coast loops), else only the load loops. */
export class EngineVoice {
    readonly out: GainNode
    private bands: { rpm: number, on: AudioBufferSourceNode, off: AudioBufferSourceNode | null, onG: GainNode, offG: GainNode | null }[] = []
    private tone: BiquadFilterNode
    private cut: GainNode
    private whistle: OscillatorNode | null = null
    private whistleG: GainNode | null = null
    private load = 0
    private flutter = 0

    constructor(private ctx: AudioContext, dest: AudioNode, readonly type: string, full: boolean) {
        this.out = ctx.createGain(); this.out.gain.value = 0
        this.cut = ctx.createGain()
        this.tone = ctx.createBiquadFilter(); this.tone.type = 'lowpass'; this.tone.frequency.value = 3000; this.tone.Q.value = 0.4
        this.tone.connect(this.cut).connect(this.out).connect(dest)
        const pick = full ? [0, 1, 2, 3, 4, 5] : [0, 2, 4]
        for (const b of pick) {
            const src = (load: boolean) => {
                const s = ctx.createBufferSource()
                s.buffer = toBuffer(ctx, engineLoop(type, b, load), SR)
                s.loop = true
                const g = ctx.createGain(); g.gain.value = 0
                s.connect(g).connect(this.tone)
                s.start(0, Math.random() * 0.4)
                return [s, g] as const
            }
            const [on, onG] = src(true), off = full ? src(false) : null
            this.bands.push({ rpm: BANDS[b], on, onG, off: off?.[0] ?? null, offG: off?.[1] ?? null })
        }
        if (full && ENGINES[type].turbo > 0) {
            this.whistle = ctx.createOscillator(); this.whistle.type = 'sine'; this.whistle.frequency.value = 3000
            this.whistleG = ctx.createGain(); this.whistleG.gain.value = 0
            this.whistle.connect(this.whistleG).connect(this.cut)
            this.whistle.start()
        }
    }

    /** `gain` = loudness after distance, `pitch` = doppler factor. */
    update(s: EngineState, gain: number, pitch: number, dt: number) {
        const t = this.ctx.currentTime, tc = 0.02
        const load = s.throttle * (s.shifting ? 0.25 : 1)
        this.load += (load - this.load) * Math.min(1, dt * 14)
        const L = this.load
        const rpm = Math.max(700, s.rpm)
        const x = Math.log(rpm)
        for (let i = 0; i < this.bands.length; i++) {
            const b = this.bands[i], c = Math.log(b.rpm)
            const lo = i ? Math.log(this.bands[i - 1].rpm) : -1, hi = i < this.bands.length - 1 ? Math.log(this.bands[i + 1].rpm) : 99
            let w = x <= c ? (i ? (x - lo) / (c - lo) : 1) : (i < this.bands.length - 1 ? (hi - x) / (hi - c) : 1)
            w = Math.sin(Math.max(0, Math.min(1, w)) * Math.PI / 2)
            const rate = rpm / b.rpm * pitch
            b.on.playbackRate.setTargetAtTime(rate, t, tc)
            b.onG.gain.setTargetAtTime(w * (b.off ? 0.25 + 0.75 * L : 0.6 + 0.4 * L), t, tc)
            if (b.off) { b.off.playbackRate.setTargetAtTime(rate, t, tc); b.offG!.gain.setTargetAtTime(w * (1 - L) * 0.75, t, tc) }
        }
        this.tone.frequency.setTargetAtTime(1100 + (2600 + 9000 * s.rpm01) * (0.3 + 0.7 * L), t, 0.04)
        // the limiter bounces, a shift cuts the ignition
        this.flutter = s.limiter ? this.flutter + dt * 14 : 0
        const cut = s.limiter && this.flutter % 1 < 0.45 ? 0.35 : s.shifting ? 0.55 : 1
        this.cut.gain.setTargetAtTime(cut, t, 0.012)
        this.out.gain.setTargetAtTime(gain * (0.62 + 0.2 * L + 0.24 * s.rpm01), t, 0.05)
        if (this.whistle) {
            this.whistle.frequency.setTargetAtTime(2400 + 5200 * s.boost, t, 0.08)
            this.whistleG!.gain.setTargetAtTime(ENGINES[this.type].turbo * s.boost * s.boost * 0.018, t, 0.06)
        }
    }
    mute() { this.out.gain.setTargetAtTime(0, this.ctx.currentTime, 0.06) }

    dispose() {
        for (const b of this.bands) { b.on.stop(); b.off?.stop() }
        this.whistle?.stop()
        this.out.disconnect()
    }
}
