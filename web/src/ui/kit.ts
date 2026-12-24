// Building blocks shared by the screens.
import type { CarStats } from '../shared/types'
import { clamp, countUp, h, reducedMotion, svg, type Child } from './dom'
import { blocks } from './art/dial'
import { icon, type IconName } from './art/icons'
import { cup, CUP_NAMES } from './art/posters'
import { sfx } from './sfx'

export const pr = (n: number, cls = ''): HTMLElement => h('span.pr', { class: cls }, h('small', 'PR'), h('b', { style: { 'font-weight': '800' } }, String(n)))
export const cash = (n: number, cls = ''): HTMLElement => h('span.cash', { class: cls }, '$' + Math.round(n).toLocaleString('en-US'))
export const art = (markup: string, cls = 'art'): HTMLElement => h('span', { class: cls }, svg(markup))

/** The cups of a map, won ones in colour. */
export const cupRow = (won: number, all = 4, cls = ''): HTMLElement => h('span.cups', { class: cls, 'aria-label': `${won} of ${all} cups` }, Array.from({ length: all }, (_, i) => svg(cup(i, i < won))))
export const cupName = (level: number): string => `${CUP_NAMES[Math.min(level, 3)]} cup`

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
/** Rev-counter bars for `now`. `next` shows what they become: gain in green, loss in red, and by how much. `mark` compares with
 * another car: a tick where that one is, and the difference. `only` picks the ones to show. */
export function statBars(only?: (d: StatDef) => boolean): StatBars {
    const rows = STATS.filter(only ?? (() => true)).map(d => {
        const next = h('i.next'), now = h('i.now'), mark = h('i.mark'), v = h('span.v')
        return { d, next, now, mark, v, el: h('div.stat', h('span.n', d.name), v, h('div.track', next, now), mark) }
    })
    let first = true
    return {
        el: h('div.stats', rows.map(r => r.el)),
        set(now, next, mark) {
            for (const r of rows) {
                const a = r.d.get(now), b = next ? r.d.get(next) : a, base = mark ? r.d.get(mark) : a
                const changed = r.d.fmt(base) !== r.d.fmt(b)
                const up = b >= a
                // the white part is what stays; the coloured part is the difference
                const draw = () => {
                    r.now.style.transform = `scaleX(${at(r.d, up ? a : b)})`
                    r.next.style.transform = `scaleX(${at(r.d, up ? b : a)})`
                }
                // the first time they sweep up from zero, like gauges when the key turns
                if (first && !reducedMotion()) { r.now.style.transform = r.next.style.transform = 'scaleX(0)'; requestAnimationFrame(() => requestAnimationFrame(draw)) } else draw()
                r.next.className = up ? 'next' : 'less'
                r.el.classList.toggle('changed', changed && !mark)
                r.v.replaceChildren(...(changed ? [h('span.by', { class: b > base ? 'up' : 'down' }, delta(r.d, base, b))] : []), h('b', r.d.fmt(b)))
                r.mark.style.display = mark ? '' : 'none'
                if (mark) r.mark.style.left = `${at(r.d, base) * 100}%`
            }
            first = false
        },
    }
}
/** "+23", "−0.42": the unit is already behind the figure next to it. */
function delta(d: StatDef, from: number, to: number): string {
    const n = (v: number) => Math.abs(parseFloat(d.fmt(v))), x = n(to) - n(from), digits = d.fmt(to).match(/\.(\d+)/)?.[1].length ?? 0
    return `${x < 0 ? '−' : '+'}${Math.abs(x).toFixed(digits)}`
}

/** The big dial: the power rating of a car on the scale of the whole game. The lighter blocks are what this car can still become. */
export function powerDial(): { el: HTMLElement, set(pr: number, max: number): void } {
    const N = 45, TOP = 600, n = h('b', '0')
    const ring = svg(`<svg viewBox="0 0 200 172" aria-hidden="true">${blocks(N, 78, 96).map(d => `<path d="${d}"/>`).join('')}</svg>`), segs = [...ring.querySelectorAll('path')]
    const el = h('div.dial', ring, h('div.dial-n', h('small', 'PR'), n, h('span')))
    let shown = 0, stop = () => {}
    const light = (pr: number, max: number) => segs.forEach((s, i) => { const v = (i + .5) / N * TOP; s.setAttribute('class', v <= pr ? 'on' : v <= max ? 'can' : '') })
    return {
        el,
        set(pr, max) {
            el.querySelector('span')!.textContent = pr >= max ? 'Fully tuned' : `of ${max}`
            stop()
            if (pr === shown || reducedMotion()) { light(pr, max); n.textContent = String(pr); shown = pr; return }
            stop = countUp(n, shown, pr, 520, v => { light(v, max); return String(Math.round(v)) }); shown = pr
        },
    }
}

/** A row of tiles that is wider than the screen: arrows at both ends, wheel and drag, and it keeps what you picked in view. */
export function strip(row: HTMLElement): HTMLElement {
    const by = (d: number) => row.scrollBy({ left: d * row.clientWidth * .7, behavior: reducedMotion() ? 'auto' : 'smooth' })
    const prev = h('button.strip-go.prev', { 'aria-label': 'Scroll back', tabindex: -1, onclick: () => by(-1) }, icon('back')), next = h('button.strip-go.next', { 'aria-label': 'Scroll on', tabindex: -1, onclick: () => by(1) }, icon('next'))
    const see = () => { prev.classList.toggle('on', row.scrollLeft > 4); next.classList.toggle('on', row.scrollLeft < row.scrollWidth - row.clientWidth - 4) }
    row.addEventListener('scroll', see, { passive: true })
    row.addEventListener('wheel', e => { if (!e.deltaX) row.scrollLeft += e.deltaY }, { passive: true })
    new ResizeObserver(see).observe(row)
    new MutationObserver(see).observe(row, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'hidden'] })
    return h('div.strip', row, prev, next)
}

/** Grade pips, 4 per slot. */
export const pips = (level: number, next = false): HTMLElement => h('span.pips', Array.from({ length: 4 }, (_, i) => h('i', { class: i < level ? 'on' : next && i === level ? 'next' : '' })))
