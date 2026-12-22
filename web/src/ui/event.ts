// Pieces that describe an event, shared by the event panel and the lobby.
import type { RaceTime, TrackMeta } from '../shared/types'
import { fill, fmtKm, h, svg } from './dom'
import { icon, type IconName } from './art/icons'
import { poster, trackEmblem } from './art/posters'
import { routeArt } from './art/route'
import { slider } from './kit'
import { features } from './route'
import { activeCar, catalog, difficulty, powerRange, trackColor, trackGeo } from './state'
import { sfx } from './sfx'

/** Poster with the route drawn over it, name and facts. */
export function eventHeader(t: TrackMeta, time: RaceTime): HTMLElement {
    const geo = trackGeo(t.id)
    return h('header.ev-head', { class: time, style: { '--track': trackColor(t.id) } },
        h('div.ev-poster', svg(poster(t.id, time, t.comingSoon))),
        t.comingSoon ? null : h('div.ev-route', svg(routeArt(geo, 100, 100, 10, 6))),
        h('div.ev-name', h('p', h('span.emblem', svg(trackEmblem(t.id))), t.district), h('h2.d2', t.name)))
}
export function eventFacts(t: TrackMeta): HTMLElement {
    return h('ul.ev-facts',
        h('li', icon(t.type === 'circuit' ? 'circuit' : 'sprint'), t.type === 'circuit' ? `${t.laps} laps of ${fmtKm(t.lengthM)}` : `Sprint, ${fmtKm(t.lengthM)}`),
        features(trackGeo(t.id)).map(f => h('li', icon(f.icon), f.text)))
}

/** Two cards: what day means, what night means. */
export function timePicker(time: RaceTime, onPick: (t: RaceTime) => void): { el: HTMLElement, set(t: RaceTime): void } {
    const bonus = Math.round((catalog().rewards.nightBonus - 1) * 100)
    const card = (id: RaceTime, ic: IconName, name: string, note: string) => h('button.time-card', { class: id, 'data-sfx': 'none', onclick: () => { if (time === id) return; sfx.notch(); onPick(id) } }, icon(ic), h('b', name), h('span', note))
    const day = card('day', 'sun', 'Day', 'Clean racing'), night = card('night', 'moon', 'Night', `+${bonus}%, maybe police`)
    const api = { el: h('div.times', day, night), set(t: RaceTime) { time = t; day.setAttribute('aria-pressed', String(t === 'day')); night.setAttribute('aria-pressed', String(t === 'night')) } }
    api.set(time)
    return api
}

/** How strong the rivals are, measured against your own car. */
export function powerPicker(t: TrackMeta, value: number, onInput: (v: number) => void): { el: HTMLElement, value(): number } {
    const r = powerRange(t), own = activeCar().pr
    let v = Math.max(r.min, Math.min(r.max, value))
    const label = h('b.d3'), note = h('span.small.dim'), plate = h('span.pr', h('small', 'PR'), h('b', String(v)))
    const range = Math.max(1, r.max - r.min), pos = (n: number) => Math.max(0, Math.min(100, (n - r.min) / range * 100))
    const own100 = pos(own)
    const zones = h('i.zones', { style: { background: `linear-gradient(90deg, var(--go) ${pos(own - 20)}%, var(--text) ${pos(own - 20)}% ${pos(own + 5)}%, var(--money) ${pos(own + 5)}% ${pos(own + 19)}%, var(--hot) ${pos(own + 19)}%)` } })
    const mark = own >= r.min && own <= r.max ? h('i.own', { style: { left: `${own100}%` } }, h('span', { class: own100 > 70 ? 'l' : '' }, 'Your car')) : null
    const draw = () => {
        const d = difficulty(v)
        label.textContent = d.label; note.textContent = d.note
        plate.lastElementChild!.textContent = String(v)
        el.dataset.level = String(d.level)
    }
    const el = h('div.power', h('div.power-head', h('div', label, note), plate),
        range > 1 ? slider({ min: r.min, max: r.max, step: r.step, value: v, label: 'Rival power', extra: [zones, mark], onInput: n => { v = n; draw(); onInput(n) } }) : null)
    draw()
    return { el, value: () => v }
}
