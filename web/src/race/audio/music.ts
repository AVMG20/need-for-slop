// The race loop: a breakbeat with a round, busy bass, muted guitar-like stabs and an organ pad, 126 bpm. It is written
// as patterns per bar and arranged by how tense the race is: more tension opens up layers and the filter, quiet
// stretches drop to drums and bass. Phrases of eight bars, four chord turns that rotate, fills at the end, so it
// does not grind.
import { noiseRand, toBuffer } from './dsp'

const SR = 32000
const BPM = 126
const STEP_T = 60 / BPM / 4
const LOOK = 0.18

const hz = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12)

type Drum = 'kick' | 'snare' | 'hat' | 'open' | 'ghost' | 'crash' | 'tom'
function drum(kind: Drum): Float32Array {
    const dur = { kick: 0.32, snare: 0.24, hat: 0.05, open: 0.24, ghost: 0.08, crash: 1.4, tom: 0.3 }[kind]
    const n = Math.floor(dur * SR), x = new Float32Array(n), r = noiseRand(kind.length * 71 + 9)
    let ph = 0, lp = 0, hp = 0, prev = 0
    for (let i = 0; i < n; i++) {
        const t = i / SR, w = r() * 2 - 1
        lp += (w - lp) * 0.55; hp = 0.82 * (hp + w - prev); prev = w
        if (kind === 'kick') { ph += (46 + 150 * Math.exp(-t * 42)) / SR; x[i] = Math.tanh(Math.sin(ph * 6.283) * 2 * Math.exp(-t * 9)) + w * 0.25 * Math.exp(-t * 300) }
        else if (kind === 'snare' || kind === 'ghost') { ph += (186 + 60 * Math.exp(-t * 60)) / SR; x[i] = (Math.sin(ph * 6.283) * 0.7 * Math.exp(-t * 26) + lp * 1.1 * Math.exp(-t * 17)) * (kind === 'ghost' ? Math.exp(-t * 30) : 1) }
        else if (kind === 'tom') { ph += (96 + 70 * Math.exp(-t * 20)) / SR; x[i] = Math.sin(ph * 6.283) * Math.exp(-t * 11) }
        else x[i] = hp * Math.exp(-t * (kind === 'hat' ? 85 : kind === 'open' ? 15 : 3.2)) * 0.8
    }
    return x
}

/** A plucked string (Karplus-Strong), muted or ringing. */
function pluck(midi: number, dur: number, damp: number, bright: number): Float32Array {
    const n = Math.floor(dur * SR), x = new Float32Array(n), N = Math.round(SR / hz(midi)), r = noiseRand(midi * 31)
    const d = new Float32Array(N)
    let lp = 0
    for (let i = 0; i < N; i++) { lp += (r() * 2 - 1 - lp) * bright; d[i] = lp }
    for (let i = 0, k = 0; i < n; i++, k = (k + 1) % N) { const y = d[k]; d[k] = (y + d[(k + 1) % N]) * 0.5 * damp; x[i] = Math.tanh(y * 2.4) * Math.min(1, (n - i) / 200) }
    return x
}

/** Finger bass: fundamental with a bit of growl. */
function bass(midi: number): Float32Array {
    const dur = 0.42, n = Math.floor(dur * SR), x = new Float32Array(n), f = hz(midi)
    let lp = 0, ph = 0
    for (let i = 0; i < n; i++) {
        const t = i / SR
        ph += f / SR
        const saw = 2 * (ph % 1) - 1, cut = 0.03 + 0.16 * Math.exp(-t * 13)
        lp += (saw + 0.4 * Math.sign(saw) - lp) * cut
        x[i] = Math.tanh((lp * 1.7 + Math.sin(ph * 6.283) * 0.8) * 1.3) * Math.exp(-t * 3.2) * Math.min(1, t * 400, (n - i) / 300)
    }
    return x
}

/** Minor-key turns, root and quality (semitones above the root), one chord per bar. */
const KEY = 40          // E
const TURNS: { root: number, chord: number[] }[][] = [
    [{ root: 0, chord: [0, 3, 7, 10] }, { root: 0, chord: [0, 3, 7, 10] }, { root: 5, chord: [0, 3, 7, 10] }, { root: 3, chord: [0, 4, 7, 11] }],
    [{ root: 0, chord: [0, 3, 7, 10] }, { root: 8, chord: [0, 4, 7, 11] }, { root: 3, chord: [0, 4, 7] }, { root: 10, chord: [0, 4, 7, 10] }],
    [{ root: 5, chord: [0, 3, 7, 10] }, { root: 0, chord: [0, 3, 7, 10] }, { root: 8, chord: [0, 4, 7] }, { root: 7, chord: [0, 4, 7, 10] }],
]
const BASSLINES = [
    [0, -1, -1, 0, -1, -1, 12, -1, 0, -1, 10, -1, -1, 7, -1, 10],
    [0, -1, 0, -1, -1, 12, -1, 10, -1, 0, -1, -1, 7, -1, 10, 12],
    [0, -1, -1, 0, -1, 7, -1, -1, 0, 0, -1, 12, -1, 10, 7, -1],
]
const KICKS = ['x..x..x...x..x..', 'x.....x..xx...x.', 'x..x...x..x..x..']
const STABS = ['..x..x....x..x..', '...x..x...x...x.', '..x.....x..x....']
const LICK = [0, 3, 5, 7, 10, 12, 10, 7]

export class Music {
    readonly out: GainNode
    private tone: BiquadFilterNode
    private bufs = new Map<string, AudioBuffer>()
    private timer = 0
    private step = 0
    private next = 0
    private tension = 0.3
    private rand: () => number
    private turn = 0
    private pat = 0
    private live = false
    private pads: { o: OscillatorNode, g: GainNode }[] = []
    private padG: GainNode

    constructor(private ctx: AudioContext, dest: AudioNode, seed: number) {
        this.rand = noiseRand(seed + 11)
        this.out = ctx.createGain(); this.out.gain.value = 0
        this.tone = ctx.createBiquadFilter(); this.tone.type = 'lowpass'; this.tone.frequency.value = 900
        this.tone.connect(this.out).connect(dest)
        // organ pad: three drawbars per voice, kept far back
        this.padG = ctx.createGain(); this.padG.gain.value = 0
        const padF = ctx.createBiquadFilter(); padF.type = 'lowpass'; padF.frequency.value = 1100
        this.padG.connect(padF).connect(this.tone)
        for (let i = 0; i < 4; i++) {
            const o = ctx.createOscillator(), g = ctx.createGain()
            o.setPeriodicWave(ctx.createPeriodicWave(new Float32Array([0, 0, 0, 0, 0]), new Float32Array([0, 1, 0.55, 0.3, 0.12])))
            o.detune.value = (i - 1.5) * 4
            g.gain.value = 0.22
            o.connect(g).connect(this.padG); o.start()
            this.pads.push({ o, g })
        }
    }

    private buf(key: string, make: () => Float32Array): AudioBuffer {
        let b = this.bufs.get(key)
        if (!b) this.bufs.set(key, b = toBuffer(this.ctx, make(), SR))
        return b
    }
    private play(b: AudioBuffer, t: number, gain: number, pan = 0, rate = 1) {
        const s = this.ctx.createBufferSource(), g = this.ctx.createGain()
        s.buffer = b; s.playbackRate.value = rate; g.gain.value = gain
        if (pan) { const p = this.ctx.createStereoPanner(); p.pan.value = pan; s.connect(g).connect(p).connect(this.tone) } else s.connect(g).connect(this.tone)
        s.start(t)
    }

    start() {
        if (this.live) return
        this.live = true
        this.step = 0
        this.next = this.ctx.currentTime + 0.08
        this.out.gain.setTargetAtTime(1, this.ctx.currentTime, 0.4)
        this.timer = window.setInterval(() => this.schedule(), 40)
    }
    stop(fade = 0.5) {
        this.live = false
        clearInterval(this.timer)
        this.out.gain.setTargetAtTime(0, this.ctx.currentTime, fade)
        this.padG.gain.setTargetAtTime(0, this.ctx.currentTime, fade)
    }
    /** 0 = cruising .. 1 = wheel to wheel with the police behind you. */
    setTension(v: number) { this.tension += (v - this.tension) * 0.02 }

    /** Fills the next moments with notes; runs on a timer. */
    schedule() {
        const now = this.ctx.currentTime
        if (this.next < now - 0.3) this.next = now + 0.05          // the tab slept
        while (this.next < now + LOOK) { this.beat(this.step++, this.next); this.next += STEP_T }
        this.tone.frequency.setTargetAtTime(3200 + 12000 * this.tension, now, 0.6)
    }

    private beat(n: number, t0: number) {
        const s = n % 16, bar = Math.floor(n / 16), phrase = Math.floor(bar / 8), inPhrase = bar % 8
        if (s === 0 && bar % 8 === 0) { this.turn = (phrase + Math.floor(this.rand() * 2)) % TURNS.length; this.pat = Math.floor(this.rand() * 3) }
        // a little swing on the off sixteenths
        const t = t0 + (n % 2 ? STEP_T * 0.14 : 0)
        const T = this.tension, chord = TURNS[this.turn][bar % 4], root = KEY + chord.root - (chord.root > 6 ? 12 : 0)
        const breakdown = phrase % 4 === 3 && inPhrase < 2
        const fill = inPhrase === 7 && s >= 10
        // ---- drums
        const kick = KICKS[this.pat][s] === 'x' && !breakdown
        if (kick) this.play(this.buf('kick', () => drum('kick')), t, 0.42)
        if (s === 4 || s === 12) this.play(this.buf('snare', () => drum('snare')), t, breakdown ? 0.22 : 0.5)
        else if ((s === 7 || s === 9 || s === 15) && T > 0.3 && this.rand() < 0.7) this.play(this.buf('ghost', () => drum('ghost')), t, 0.13)
        if (fill && T > 0.4) this.play(this.buf('tom', () => drum('tom')), t, 0.3, (s - 12) * 0.12, 1.5 - (s - 10) * 0.12)
        if (s % 2 === 0 || T > 0.62) this.play(this.buf('hat', () => drum('hat')), t, (s % 4 === 2 ? 0.3 : 0.18) * (0.6 + 0.6 * T), 0.2)
        if (s === 14 && bar % 2) this.play(this.buf('open', () => drum('open')), t, 0.22, 0.2)
        if (n && s === 0 && inPhrase === 0) this.play(this.buf('crash', () => drum('crash')), t, 0.2, -0.25)
        // ---- bass
        const b = BASSLINES[(this.pat + (inPhrase >= 4 ? 1 : 0)) % 3][s]
        if (b >= 0 && !(breakdown && s > 7)) { const m = root - 12 + (b === 10 && chord.chord[1] === 4 ? 9 : b); this.play(this.buf('b' + m, () => bass(m)), t, 0.3) }
        // ---- muted stabs, from middling tension
        if (STABS[this.pat][s] === 'x' && T > 0.38 && !breakdown) chord.chord.slice(0, 3).forEach((c, i) => { const m = root + 12 + c + (i === 0 ? 12 : 0); this.play(this.buf('g' + m, () => pluck(m, 0.16, 0.985, 0.7)), t + i * 0.004, 0.2, -0.35) })
        // ---- a lick on top when it gets close
        if (T > 0.66 && inPhrase % 4 >= 2 && s % 2 === 0 && this.rand() < 0.62) { const m = KEY + 24 + LICK[(s / 2 + bar * 3) % 8]; this.play(this.buf('l' + m, () => pluck(m, 0.5, 0.996, 0.85)), t, 0.2, 0.35) }
        if (s === 0) {
            chord.chord.concat(chord.chord[0] + 12).slice(0, 4).forEach((c, i) => this.pads[i].o.frequency.setTargetAtTime(hz(root + 12 + c), t, 0.03))
            this.padG.gain.setTargetAtTime(breakdown ? 0.16 : 0.05 + 0.06 * T, t, 0.3)
        }
    }

    dispose() { clearInterval(this.timer); for (const p of this.pads) p.o.stop(); this.out.disconnect() }
}
