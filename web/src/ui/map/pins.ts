// Pins on the map: a small plate per event, on a stem that stands where the race starts. Plates push each other apart.
// From far away only the races show; districts and places still to be built appear when you zoom in.
import type { TrackMeta } from '../../shared/types'
import { DISTRICTS } from '../../shared/world'
import { h, plural, rem, svg } from '../dom'
import { icon } from '../art/icons'
import { trackEmblem } from '../art/posters'
import { catalog, isCompleted, isUnlocked, me, store, suggestedTrack, trackColor, trackGeo } from '../state'
import type { MapView } from './mapView'

interface Label { el: HTMLElement, x: number, z: number, w: number, h: number }
/** Plates that hang below their place, because the city stands above it. */
const BELOW = new Set(['downtown-dash'])
interface Pin { t: TrackMeta, at: readonly number[], below: boolean, el: HTMLElement, line: SVGLineElement, foot: SVGCircleElement, x: number, y: number, ox: number, oy: number, w: number, h: number, soon: boolean }

export class Pins {
    readonly el = h('div.pins')
    private pins: Pin[] = []
    private stems = svg('<svg class="stems" aria-hidden="true"></svg>')
    private marks = h('div.marks')
    private markPos: { el: HTMLElement, x: number, z: number, y: number }[] = []
    private selected: string | null = null
    private labels: Label[] = DISTRICTS.map(d => ({ el: h('span.district', d.name), x: d.label[0], z: d.label[1], w: 0, h: 0 }))

    constructor(private view: MapView, onPick: (id: string) => void) {
        this.el.append(...this.labels.map(l => l.el), this.stems, this.marks)
        // quiet ones first, so the ones you can play are painted and placed on top
        const rank = (t: TrackMeta) => t.comingSoon ? 0 : isUnlocked(t) ? 2 : 1
        for (const t of [...catalog().tracks].sort((a, b) => rank(a) - rank(b))) {
            if (!trackGeo(t.id)) continue
            const el = h('button.pin', { onclick: () => onPick(t.id), onfocus: () => { if (document.documentElement.dataset.input === 'keys') this.view.peek(trackGeo(t.id)!.pin[0], trackGeo(t.id)!.pin[1]) } })
            const line = document.createElementNS('http://www.w3.org/2000/svg', 'line'), foot = document.createElementNS('http://www.w3.org/2000/svg', 'circle')
            this.stems.append(line, foot)
            this.el.append(el)
            this.pins.push({ t, at: this.view.routes.start(t.id) ?? trackGeo(t.id)!.pin, below: BELOW.has(t.id), el, line, foot, x: 0, y: 0, ox: 0, oy: 0, w: 0, h: 0, soon: t.comingSoon })
        }
        this.refresh()
    }

    refresh(): void {
        const next = suggestedTrack().id
        for (const p of this.pins) {
            const { t } = p, open = isUnlocked(t), lobbies = store.lobbies.filter(l => l.trackId === t.id && l.state === 'open').length
            p.el.className = 'pin ' + (t.comingSoon ? 'soon' : open ? 'open' : 'locked') + (t.id === next && open ? ' next' : '') + (t.id === this.selected ? ' sel' : '')
            p.el.style.setProperty('--track', trackColor(t.id))
            if (t.id === next) p.el.dataset.first = ''; else delete p.el.dataset.first
            p.el.setAttribute('aria-label', `${t.name}, ${t.comingSoon ? 'coming soon' : open ? t.type : `locked until PR ${t.minPR}`}`)
            p.el.replaceChildren(h('span.emblem', !open && !t.comingSoon ? icon('lock') : svg(trackEmblem(t.id))), h('b', t.name),
                ...(open && isCompleted(t) ? [h('span.won', { title: 'Won' }, icon('check'))] : open && !me().trackRecords[t.id] ? [h('span.new', 'New')] : !open && !t.comingSoon ? [h('span.need', `PR ${t.minPR}`)] : []),
                ...(lobbies ? [h('span.pin-lobby', { title: plural(lobbies, 'open lobby', 'open lobbies') }, icon('users'), String(lobbies))] : []))
            p.w = 0
        }
    }
    select(id: string | null): void {
        this.selected = id
        this.el.classList.toggle('has-sel', !!id)
        this.pins.forEach(p => p.el.classList.toggle('sel', p.t.id === id))
        this.markPos = (id ? this.view.routes.marks(id) : []).map(m => ({ ...m, el: h('span.waypoint', { class: m.kind }, m.kind === 'start' ? 'Start' : m.kind === 'finish' ? icon('flag') : icon('jump')) }))
        this.marks.replaceChildren(...this.markPos.map(m => m.el))
    }

    /** Called for every drawn map frame. */
    place(free: { left: number, right: number, top: number, bottom: number }): void {
        const r = rem(), gap = .375 * r
        const shown: Pin[] = []
        for (const p of this.pins) {
            const a = this.view.project(p.at[0], p.at[1])
            p.x = a.x; p.y = a.y
            if (!p.w) { p.w = p.el.offsetWidth; p.h = p.el.offsetHeight }
            // places that are not built yet only show up when you look closer
            const on = a.visible && !(p.soon && this.view.far01 > .62)
            if (on) shown.push(p)
            p.el.style.visibility = p.line.style.visibility = p.foot.style.visibility = on ? '' : 'hidden'
        }
        // wanted spot: straight above the place, kept inside the free area
        const box = shown.map(p => {
            const stem = (p.soon ? .7 : 1.5) * r, x = p.x - p.w / 2, y = p.below ? p.y + stem : p.y - stem - p.h
            const inX = Math.max(free.left + r, Math.min(free.right - p.w - r, x)), inY = Math.max(free.top + r, Math.min(free.bottom - p.h - r, y))
            const off = Math.abs(inX - x) > p.w || Math.abs(inY - y) > p.h * 2.5
            return { p, x: off ? x : inX, y: off ? y : inY, m: p.soon ? 1 : p.el.classList.contains('open') ? .35 : .6 }
        })
        for (let n = 0; n < 14; n++) {
            let hit = false
            for (let i = 0; i < box.length; i++) for (let j = i + 1; j < box.length; j++) {
                const a = box[i], b = box[j]
                const dx = Math.min(a.x + a.p.w, b.x + b.p.w) - Math.max(a.x, b.x) + gap, dy = Math.min(a.y + a.p.h, b.y + b.p.h) - Math.max(a.y, b.y) + gap
                if (dx <= 0 || dy <= 0) continue
                hit = true
                const t = a.m + b.m
                // plates are wide: sliding up or down is nearly always the shorter way out
                if (dy < dx * 1.4) { const s = (a.p.y < b.p.y ? 1 : -1) * dy / t; a.y -= s * a.m; b.y += s * b.m }
                else { const s = (a.p.x < b.p.x ? 1 : -1) * dx / t; a.x -= s * a.m; b.x += s * b.m }
            }
            if (!hit) break
        }
        for (const b of box) {
            const p = b.p
            // ease the offset, not the position: plates stay glued to the map while it moves
            p.ox += (b.x - p.x - p.ox) * .35; p.oy += (b.y - p.y - p.oy) * .35
            if (Math.abs(p.ox - (b.x - p.x)) > 400) { p.ox = b.x - p.x; p.oy = b.y - p.y }
            const x = p.x + p.ox, y = p.y + p.oy
            p.el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`
            const sx = Math.max(x + 8, Math.min(x + p.w - 8, p.x)), sy = p.y > y + p.h ? y + p.h - 1 : p.y < y ? y + 1 : y + p.h / 2
            for (const [k, v] of [['x1', sx], ['y1', sy], ['x2', p.x], ['y2', p.y]] as const) p.line.setAttribute(k, v.toFixed(1))
            p.foot.setAttribute('cx', p.x.toFixed(1)); p.foot.setAttribute('cy', p.y.toFixed(1))
            p.foot.setAttribute('r', String(r * (p.soon ? .14 : .22)))
                        p.line.setAttribute('class', p.soon ? 'soon' : ''); p.foot.setAttribute('class', p.soon ? 'soon' : '')
            p.line.style.opacity = p.foot.style.opacity = this.selected ? '0' : ''
        }
        for (const l of this.labels) {
            if (!l.w) { l.w = l.el.offsetWidth; l.h = l.el.offsetHeight }
            const a = this.view.project(l.x, l.z), x = a.x - l.w / 2, y = a.y - l.h / 2
            const clear = a.visible && this.view.far01 < .8 && y > free.top && !this.selected && !box.some(b => b.x < x + l.w + 4 && b.x + b.p.w > x - 4 && b.y < y + l.h + 2 && b.y + b.p.h > y - 2 || b.p.x > x - 4 && b.p.x < x + l.w + 4 && Math.min(b.y, b.p.y) < y + l.h && Math.max(b.y, b.p.y) > y - 3)
            l.el.classList.toggle('on', clear)
            l.el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`
        }
        for (const m of this.markPos) { const a = this.view.project(m.x, m.z, m.y); m.el.style.transform = `translate(${a.x.toFixed(1)}px, ${a.y.toFixed(1)}px) translate(-50%, -50%)` }
    }
}
