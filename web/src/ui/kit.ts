// Building blocks shared by the screens.
import type { CarStats } from '../shared/types'
import { clamp, h, svg, type Child } from './dom'
import { icon, type IconName } from './art/icons'
import { sfx } from './sfx'

export const pr = (n: number, cls = ''): HTMLElement => h('span.pr', { class: cls }, h('small', 'PR'), h('b', { style: { 'font-weight': '800' } }, String(n)))
export const cash = (n: number, cls = ''): HTMLElement => h('span.cash', { class: cls }, '$' + Math.round(n).toLocaleString('en-US'))
export const art = (markup: string, cls = 'art'): HTMLElement => h('span', { class: cls }, svg(markup))

/** One-of-n choice. */
export function seg<T extends string>(options: { id: T, label: Child, icon?: IconName }[], value: T, onPick: (v: T) => void, cls = ''): HTMLElement & { set(v: T): void } {
    const btns = options.map(o => h('button', { 'data-sfx': 'none', onclick: () => { if (el.dataset.v !== o.id) { sfx.notch(); el.set(o.id); onPick(o.id) } } }, o.icon ? icon(o.icon) : null, o.label))
    const el = h('div.seg', { class: cls }, btns) as unknown as HTMLElement & { set(v: T): void }
    el.set = v => { el.dataset.v = v; btns.forEach((b, i) => b.setAttribute('aria-pressed', String(options[i].id === v))) }
    el.set(value)
    return el
}

/** Slider with steps; works with mouse, touch, arrows and gamepad. */
export function slider(o: { min: number, max: number, step: number, value: number, label: string, onInput: (v: number) => void, tick?: boolean, extra?: Child }): HTMLElement & { set(v: number): void } {
    const fill = h('i.fill'), knob = h('i.knob')
    const el = h('div.slider', { role: 'slider', tabindex: 0, 'data-focus': true, 'aria-label': o.label, 'aria-valuemin': o.min, 'aria-valuemax': o.max }, h('i.rail', fill), o.extra ?? null, knob) as unknown as HTMLElement & { set(v: number): void }
    let v = o.value
    const at = () => o.max === o.min ? 1 : (v - o.min) / (o.max - o.min)
    el.set = n => {
        v = n
        fill.style.transform = `scaleX(${at()})`; knob.style.left = `${at() * 100}%`
        el.setAttribute('aria-valuenow', String(v))
    }
    const pick = (n: number) => {
        n = clamp(o.min + Math.round((n - o.min) / o.step) * o.step, o.min, o.max)
        if (Math.abs(n - v) < 1e-6) return
        el.set(n)
        if (o.tick !== false) sfx.notch()
        o.onInput(n)
    }
    const drag = (e: PointerEvent) => { const r = el.getBoundingClientRect(); pick(o.min + clamp((e.clientX - r.left) / r.width, 0, 1) * (o.max - o.min)) }
    el.addEventListener('pointerdown', e => { el.setPointerCapture(e.pointerId); drag(e) })
    el.addEventListener('pointermove', e => { if (el.hasPointerCapture(e.pointerId)) drag(e) })
    el.addEventListener('keydown', e => {
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); pick(v + (e.key === 'ArrowLeft' ? -1 : 1) * o.step) }
    })
    el.set(v)
    return el
}

// ------------------------------------------------------------------ car stats
interface StatDef { name: string, get: (s: CarStats) => number, min: number, max: number, fmt: (v: number) => string }
// Ranges cover the whole catalog, from the slowest starter to the fastest car fully upgraded.
export const STATS: StatDef[] = [
    { name: 'Top speed', get: s => s.topSpeed, min: 130, max: 430, fmt: v => `${Math.round(v)} km/h` },
    { name: '0 to 100', get: s => -s.accel, min: -8.6, max: -1.5, fmt: v => `${(-v).toFixed(2)} s` },
    { name: 'Handling', get: s => s.handling * .5 + (s.grip - .7) * .5, min: .22, max: 1.16, fmt: v => (v * 100 / 1.06).toFixed(0) },
    { name: 'Braking', get: s => s.braking, min: .6, max: 1.8, fmt: v => `${v.toFixed(2)} g` },
    { name: 'Drift', get: s => s.driftiness, min: 0, max: 1, fmt: v => (v * 100).toFixed(0) },
    { name: 'Nitro time', get: s => s.nitro, min: 1.2, max: 7.6, fmt: v => `${v.toFixed(1)} s` },
    { name: 'Nitro push', get: s => s.kick || 1, min: .4, max: 1.4, fmt: v => `${Math.round(v * 100)}%` },
]
const at = (d: StatDef, v: number) => clamp((v - d.min) / (d.max - d.min), .02, 1)

export interface StatBars { el: HTMLElement, set(now: CarStats, next?: CarStats | null, mark?: CarStats | null): void }
/** Bars for `now`; `next` shows what they become (green gain, red loss), `mark` draws a line for another car. `only` picks
 * the ones to show. */
export function statBars(only?: (d: StatDef) => boolean): StatBars {
    const rows = STATS.filter(only ?? (() => true)).map(d => {
        const next = h('i.next'), now = h('i.now'), mark = h('i.mark'), v = h('span.v')
        return { d, next, now, mark, v, el: h('div.stat', h('span.n', d.name), v, h('div.track', next, now, mark)) }
    })
    return {
        el: h('div.stats', rows.map(r => r.el)),
        set(now, next, mark) {
            for (const r of rows) {
                const a = r.d.get(now), b = next ? r.d.get(next) : a
                const changed = r.d.fmt(a) !== r.d.fmt(b)
                const up = b >= a
                // the solid ink bar is what stays; the coloured part is the difference
                r.now.style.transform = `scaleX(${at(r.d, up ? a : b)})`
                r.next.style.transform = `scaleX(${at(r.d, up ? b : a)})`
                r.next.className = up ? 'next' : 'less'
                r.el.classList.toggle('changed', changed)
                r.v.replaceChildren(...(changed ? [h('span.was', r.d.fmt(a)), h('span', { class: up ? 'up' : 'down' }, r.d.fmt(b))] : [document.createTextNode(r.d.fmt(a))]))
                r.mark.hidden = !mark
                r.mark.style.display = mark ? '' : 'none'
                if (mark) r.mark.style.left = `calc(${at(r.d, r.d.get(mark)) * 100}% - .1875rem)`
            }
        },
    }
}

/** Grade pips, 4 per slot. */
export const pips = (level: number, next = false): HTMLElement => h('span.pips', Array.from({ length: 4 }, (_, i) => h('i', { class: i < level ? 'on' : next && i === level ? 'next' : '' })))
