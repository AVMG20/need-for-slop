// UI sounds, synthesised: a small workshop. Clicks are switches, purchases are ratchets and bolts, not chimes.
import { settings } from './settings'

let ctx: AudioContext | null = null
let master: GainNode | null = null
let noiseBuf: AudioBuffer | null = null

function ac(): AudioContext | null {
    if (settings.sfx <= 0) return null
    try {
        if (!ctx) {
            ctx = new AudioContext()
            master = ctx.createGain()
            const comp = ctx.createDynamicsCompressor()
            master.connect(comp).connect(ctx.destination)
            noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
            const d = noiseBuf.getChannelData(0)
            for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
        }
        if (ctx.state === 'suspended') void ctx.resume()
        master!.gain.value = settings.sfx * .6
        return ctx
    } catch { return null }
}

/** The effects bus, for sounds made elsewhere (the engine in the garage). Null when effects are off. */
export const uiAudio = (): { ctx: AudioContext, out: AudioNode } | null => { const c = ac(); return c && master ? { ctx: c, out: master } : null }

/** A pitched thump or ping: sine/triangle with a fast pitch drop. */
function tone(freq: number, dur: number, vol: number, at = 0, to = freq, type: OscillatorType = 'triangle'): void {
    const a = ac(); if (!a || !master) return
    const t = a.currentTime + at, o = a.createOscillator(), g = a.createGain()
    o.type = type
    o.frequency.setValueAtTime(freq, t)
    if (to !== freq) o.frequency.exponentialRampToValueAtTime(to, t + dur * .7)
    g.gain.setValueAtTime(.0001, t)
    g.gain.exponentialRampToValueAtTime(vol, t + .004)
    g.gain.exponentialRampToValueAtTime(.0001, t + dur)
    o.connect(g).connect(master)
    o.start(t); o.stop(t + dur + .02)
}
/** Filtered noise: clicks, air, metal. */
function hiss(freq: number, dur: number, vol: number, at = 0, q = 1, to = freq): void {
    const a = ac(); if (!a || !master || !noiseBuf) return
    const t = a.currentTime + at, s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain()
    s.buffer = noiseBuf
    f.type = 'bandpass'; f.Q.value = q
    f.frequency.setValueAtTime(freq, t)
    if (to !== freq) f.frequency.exponentialRampToValueAtTime(to, t + dur)
    g.gain.setValueAtTime(vol, t)
    g.gain.exponentialRampToValueAtTime(.0001, t + dur)
    s.connect(f).connect(g).connect(master)
    s.start(t, Math.random() * .5); s.stop(t + dur + .02)
}

export const sfx = {
    hover: () => hiss(3800, .018, .05, 0, 2),
    click: () => { hiss(2300, .022, .3, 0, 1.4); tone(240, .06, .22, 0, 130) },
    back: () => { hiss(1500, .025, .25, 0, 1.4); tone(180, .07, .2, 0, 90) },
    tick: () => hiss(4600, .012, .12, 0, 3),
    notch: () => { hiss(3000, .014, .16, 0, 3); tone(520, .02, .05) },
    error: () => { tone(150, .1, .3, 0, 110); tone(130, .14, .3, .11, 95) },
    slide: () => hiss(500, .24, .22, 0, .7, 1900),
    /** ratchet, then the bolt goes home */
    fit: () => { for (let i = 0; i < 6; i++) hiss(2600 + i * 160, .02, .28, i * .048, 4); tone(120, .16, .5, .31, 60); hiss(900, .07, .3, .31, 1) },
    /** out of the exhaust */
    bang: () => { tone(170, .09, .55, 0, 55); hiss(1400, .07, .6, 0, .7, 500) },
    spray: () => { hiss(5200, .3, .14, 0, .8, 7000); hiss(2200, .05, .12, 0, 2) },
    cash: () => { [0, .06, .12].forEach((t, i) => { tone(1500 + i * 260, .11, .1, t); hiss(5200, .03, .1, t, 4) }) },
    count: () => hiss(5200, .012, .09, 0, 5),
    good: () => { tone(392, .14, .2); tone(588, .24, .2, .09) },
    star: () => { [392, 494, 588, 784].forEach((f, i) => tone(f, .42, .17, i * .1)); hiss(6000, .4, .05, .3, 1) },
    place: () => { tone(90, .45, .7, 0, 40, 'sine'); hiss(700, .16, .3, 0, .7, 200) },
    /** starter motor and a rev, for a new car */
    engine: () => {
        for (let i = 0; i < 5; i++) hiss(420, .05, .3, i * .085, 2)
        const a = ac(); if (!a || !master) return
        const t = a.currentTime + .45, o = a.createOscillator(), o2 = a.createOscillator(), f = a.createBiquadFilter(), g = a.createGain()
        o.type = 'sawtooth'; o2.type = 'square'
        for (const [osc, m] of [[o, 1], [o2, .5]] as const) {
            osc.frequency.setValueAtTime(42 * m, t); osc.frequency.exponentialRampToValueAtTime(190 * m, t + .34); osc.frequency.exponentialRampToValueAtTime(55 * m, t + 1)
            osc.connect(f); osc.start(t); osc.stop(t + 1.25)
        }
        f.type = 'lowpass'; f.frequency.setValueAtTime(300, t); f.frequency.exponentialRampToValueAtTime(1500, t + .34); f.frequency.exponentialRampToValueAtTime(260, t + 1)
        g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.32, t + .08); g.gain.setValueAtTime(.32, t + .5); g.gain.exponentialRampToValueAtTime(.0001, t + 1.2)
        f.connect(g).connect(master)
    },
}

/** Hover and click sounds for everything button-like; `data-sfx="none|back"` changes the click. */
export function installUiSounds(root: HTMLElement): void {
    let last: Element | null = null
    root.addEventListener('pointerover', e => {
        const b = (e.target as Element).closest?.('button:not(:disabled)') ?? null
        if (b && b !== last) sfx.hover()
        last = b
    })
    root.addEventListener('click', e => {
        const b = (e.target as Element).closest?.<HTMLElement>('button:not(:disabled)')
        if (!b || b.dataset.sfx === 'none') return
        if (b.dataset.sfx === 'back') sfx.back(); else sfx.click()
    }, true)
}
