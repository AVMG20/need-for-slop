// One-shot sounds, computed once each in a few variations: metal on metal, concrete, guard rail, glass, plastic,
// cardboard, tyre blows, gear shifts, backfires. Played with a random variation and pitch so nothing repeats itself.
import { level, noiseRand, toBuffer } from './dsp'

const SR = 32000
export type Material = 'car' | 'wall' | 'rail' | 'fence' | 'tyres' | 'open' | 'plastic' | 'box'

interface Recipe { dur: number, thump?: [number, number, number], noise: [number, number, number, number], modes?: [number, number, number][], grains?: [number, number, number] }
/** thump: from Hz, to Hz, level; noise: lowpass Hz, highpass Hz, decay s, level; modes: Hz, decay s, level; grains: count, spread s, level */
const RECIPES: Record<string, Recipe> = {
    car: { dur: 0.7, thump: [125, 46, 1], noise: [3400, 160, 0.085, 1], modes: [[312, 0.11, 0.35], [547, 0.09, 0.3], [823, 0.07, 0.25], [1370, 0.05, 0.16]], grains: [9, 0.3, 0.3] },
    wall: { dur: 0.6, thump: [105, 38, 1.2], noise: [2100, 90, 0.11, 1], modes: [[214, 0.06, 0.2]], grains: [14, 0.35, 0.22] },
    rail: { dur: 1.1, thump: [150, 60, 0.7], noise: [4600, 320, 0.06, 0.8], modes: [[418, 0.38, 0.4], [691, 0.33, 0.34], [1137, 0.25, 0.26], [1793, 0.17, 0.18], [2610, 0.1, 0.1]] },
    fence: { dur: 0.9, thump: [120, 60, 0.5], noise: [5200, 700, 0.09, 0.7], modes: [[1240, 0.12, 0.12]], grains: [34, 0.55, 0.45] },
    tyres: { dur: 0.45, thump: [92, 40, 1.4], noise: [700, 50, 0.09, 0.8] },
    plastic: { dur: 0.35, thump: [190, 85, 0.7], noise: [2700, 240, 0.045, 0.9], modes: [[465, 0.05, 0.4], [902, 0.035, 0.25]] },
    box: { dur: 0.3, thump: [150, 80, 0.6], noise: [1500, 110, 0.05, 1] },
    glass: { dur: 1.1, noise: [9000, 2600, 0.05, 0.5], grains: [70, 0.7, 0.9] },
    crash: { dur: 1.9, thump: [92, 27, 1.7], noise: [2800, 45, 0.32, 1.1], modes: [[187, 0.3, 0.4], [329, 0.26, 0.3], [611, 0.2, 0.22], [1022, 0.13, 0.13]], grains: [90, 1.2, 0.6] },
    blow: { dur: 0.7, thump: [140, 34, 1.5], noise: [5200, 110, 0.09, 1.3] },
    pop: { dur: 0.16, thump: [230, 74, 1.1], noise: [2300, 120, 0.02, 1] },
    shift: { dur: 0.12, thump: [170, 95, 0.5], noise: [1900, 380, 0.014, 0.8], modes: [[760, 0.018, 0.3]] },
    land: { dur: 0.55, thump: [84, 34, 1.5], noise: [1200, 50, 0.075, 0.8], modes: [[142, 0.12, 0.4]] },
}

function render(name: string, variant: number): Float32Array {
    const r = RECIPES[name], n = Math.floor(r.dur * SR), x = new Float32Array(n), rand = noiseRand(variant * 977 + name.length * 31 + 5)
    const pick = 0.92 + rand() * 0.16
    if (r.thump) {
        const [f0, f1, g] = r.thump
        let ph = 0
        for (let i = 0; i < n; i++) { const t = i / SR; ph += 2 * Math.PI * (f1 + (f0 - f1) * Math.exp(-t * 26)) * pick / SR; x[i] += Math.sin(ph) * g * Math.exp(-t * 11) * Math.min(1, t * 900) }
    }
    {
        const [lp, hp, decay, g] = r.noise, kl = 1 - Math.exp(-2 * Math.PI * lp * pick / SR), kh = 1 - Math.exp(-2 * Math.PI * hp / SR)
        let a = 0, b = 0
        for (let i = 0; i < n; i++) { const t = i / SR; a += (rand() * 2 - 1 - a) * kl; b += (a - b) * kh; x[i] += (a - b) * g * 1.6 * (Math.exp(-t / decay) + 0.12 * Math.exp(-t / decay / 4)) }
    }
    for (const [f, d, g] of r.modes ?? []) {
        const w = 2 * Math.PI * f * pick * (1 + (rand() - 0.5) * 0.05) / SR, ph = rand() * 6
        for (let i = 0; i < n; i++) x[i] += Math.sin(w * i + ph) * g * Math.exp(-i / SR / d)
    }
    if (r.grains) {
        // bits and pieces landing after the hit
        const [count, spread, g] = r.grains, bright = name === 'glass' ? 3 : 1
        for (let k = 0; k < count; k++) {
            const at = Math.floor(Math.pow(rand(), 1.6) * spread * SR), f = (900 + rand() * 2600) * bright, d = 0.006 + rand() * 0.02, a = g * (0.2 + rand() * 0.8) * 0.4
            const end = Math.min(n, at + Math.floor(d * SR * 6))
            for (let i = at; i < end; i++) { const t = (i - at) / SR; x[i] += Math.sin(2 * Math.PI * f * t) * a * Math.exp(-t / d) }
        }
    }
    let peak = 0
    for (const v of x) peak = Math.max(peak, Math.abs(v))
    for (let i = 0; i < n; i++) x[i] = Math.tanh(x[i] / peak * 1.5) * Math.min(1, (n - i) / 400)
    return x
}

const raw = new Map<string, Float32Array>()
export class HitSounds {
    private bufs = new Map<string, AudioBuffer>()
    constructor(private ctx: AudioContext) {}
    get(name: string): AudioBuffer {
        const key = `${name}${Math.floor(Math.random() * 3)}`
        let b = this.bufs.get(key)
        if (!b) {
            let x = raw.get(key)
            if (!x) { x = render(name, +key.slice(-1)); raw.set(key, x) }
            this.bufs.set(key, b = toBuffer(this.ctx, x, SR))
        }
        return b
    }
}

/** Tyres on loose ground: a carpet of little stones. */
export function gravelLoop(seed: number, density: number): Float32Array {
    const n = SR * 2, x = new Float32Array(n), rand = noiseRand(seed)
    let a = 0
    for (let i = 0; i < n; i++) { a += (rand() * 2 - 1 - a) * 0.12; x[i] = a * 0.55 }
    for (let k = 0; k < density; k++) {
        const at = Math.floor(rand() * n), f = 500 + rand() * 2600, d = 0.0015 + rand() * 0.004, g = 0.15 + rand() * rand() * 0.8
        for (let i = 0; i < d * SR * 6; i++) { const t = i / SR; x[(at + i) % n] += Math.sin(2 * Math.PI * f * t) * g * Math.exp(-t / d) }
    }
    return level(x, 0.25)
}

/** Rubber on asphalt: stick-slip at a wandering pitch, several tyres that never agree, plus the tearing noise under it. */
export function squealLoop(seed: number): Float32Array {
    const n = SR * 3, x = new Float32Array(n), rand = noiseRand(seed)
    for (let v = 0; v < 3; v++) {
        const base = 640 + v * 170 + rand() * 60
        // whole number of wobbles per loop keeps it seamless
        const w1 = Math.round(3 + rand() * 4), w2 = Math.round(11 + rand() * 9), p1 = rand() * 6, p2 = rand() * 6
        let ph = 0
        const total = (() => { let s = 0; for (let i = 0; i < n; i++) s += freq(i); return s })()
        const fix = Math.round(total) / total
        function freq(i: number) { const u = i / n * 2 * Math.PI; return base * (1 + 0.05 * Math.sin(u * w1 + p1) + 0.022 * Math.sin(u * w2 + p2)) / SR }
        for (let i = 0; i < n; i++) {
            ph += freq(i) * fix
            const u = i / n * 2 * Math.PI, saw = 2 * (ph % 1) - 1
            x[i] += (Math.tanh(saw * 1.8) * 0.5 + Math.sin(ph * 2 * Math.PI) * 0.6) * (0.55 + 0.45 * Math.sin(u * (w1 + 2) + p2)) * 0.5
        }
    }
    let a = 0, b = 0
    for (let pass = 0; pass < 2; pass++) for (let i = 0; i < n; i++) { a += (rand() * 2 - 1 - a) * 0.22; b += (a - b) * 0.05; if (pass) x[i] += (a - b) * 1.5 }
    return level(x, 0.24)
}
