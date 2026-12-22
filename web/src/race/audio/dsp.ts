// Small offline synthesis helpers: everything you hear is computed once into short buffers, then played back.
export type Rand = () => number
export function noiseRand(seed: number): Rand {
    let a = seed >>> 0 || 1
    return () => { a ^= a << 13; a >>>= 0; a ^= a >>> 17; a ^= a << 5; a >>>= 0; return a / 4294967296 }
}

/** Two-pole resonator run over a loop until it is seamless. */
export function resonate(x: Float32Array, sr: number, freq: number, q: number, gain: number, out: Float32Array) {
    const w = 2 * Math.PI * freq / sr, r = Math.exp(-w / (2 * q)), a1 = 2 * r * Math.cos(w), a2 = -r * r, g = gain * (1 - r)
    let y1 = 0, y2 = 0
    for (let pass = 0; pass < 2; pass++) for (let i = 0; i < x.length; i++) {
        const y = g * x[i] + a1 * y1 + a2 * y2
        y2 = y1; y1 = y
        if (pass) out[i] += y
    }
}

/** One-pole lowpass over a loop, in place. */
export function lowpass(x: Float32Array, sr: number, freq: number) {
    const k = 1 - Math.exp(-2 * Math.PI * freq / sr)
    let y = 0
    for (let pass = 0; pass < 2; pass++) for (let i = 0; i < x.length; i++) { y += (x[i] - y) * k; if (pass) x[i] = y }
}

export function level(x: Float32Array, rms: number) {
    let s = 0, mean = 0
    for (const v of x) mean += v
    mean /= x.length
    for (let i = 0; i < x.length; i++) { x[i] -= mean; s += x[i] * x[i] }
    const k = rms / Math.max(1e-6, Math.sqrt(s / x.length))
    for (let i = 0; i < x.length; i++) x[i] = Math.tanh(x[i] * k * 1.1) / 1.1
    return x
}

export function toBuffer(ctx: BaseAudioContext, x: Float32Array, sr: number): AudioBuffer {
    const b = ctx.createBuffer(1, x.length, sr)
    b.copyToChannel(x as Float32Array<ArrayBuffer>, 0)
    return b
}

/** Makes a noise-like buffer loop without a click: the end is faded over into the beginning. */
export function seamless(x: Float32Array, fade: number): Float32Array {
    const n = x.length - fade, out = x.slice(0, n)
    for (let i = 0; i < fade; i++) { const u = i / fade; out[i] = x[i] * Math.sqrt(u) + x[n + i] * Math.sqrt(1 - u) }
    return out
}
