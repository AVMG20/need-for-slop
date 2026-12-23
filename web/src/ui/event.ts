// Pieces that describe an event, shared by the event panel and the lobby.
import type { BestTime, RaceTime, TrackMeta } from '../shared/types'
import { api } from '../net/api'
import { fill, fmtCash, fmtKm, fmtTime, h, ordSuffix, svg } from './dom'
import { icon, type IconName } from './art/icons'
import { poster, trackEmblem } from './art/posters'
import { routeArt } from './art/route'
import { features } from './route'
import { activeCar, carDef, catalog, difficulties, me, trackColor, trackGeo } from './state'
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

/** Day or night, and what night means. */
export function timePicker(time: RaceTime, onPick: (t: RaceTime) => void): { el: HTMLElement, set(t: RaceTime): void } {
    const bonus = Math.round((catalog().rewards.nightBonus - 1) * 100)
    const pick = (id: RaceTime, ic: IconName, name: string, extra: string) => h('button', { class: id, 'data-sfx': 'none', onclick: () => { if (time === id) return; sfx.notch(); onPick(id) } }, icon(ic), h('b', name), h('span', extra))
    const day = pick('day', 'sun', 'Day', 'No police'), night = pick('night', 'moon', 'Night', `+${bonus}%, maybe police`)
    const api = {
        el: h('div.picks.times', day, night),
        set(t: RaceTime) {
            time = t
            day.setAttribute('aria-pressed', String(t === 'day')); night.setAttribute('aria-pressed', String(t === 'night'))
        },
    }
    api.set(time)
    return api
}

/** How strong the rivals are, as one button per difficulty. `quote` fills in what a win pays for each of them. */
export function powerPicker(t: TrackMeta, value: number, onInput: (v: number) => void, quote?: (power: number) => Promise<number>): { el: HTMLElement, value(): number } {
    const levels = difficulties(t), at = (v: number) => levels.reduce((a, b) => Math.abs(b.power - v) < Math.abs(a.power - v) ? b : a)
    let now = at(value)
    const note = h('p.pick-note')
    const buttons = levels.map(l => {
        const pays = h('span.pays')
        void quote?.(l.power).then(n => { pays.textContent = fmtCash(n) }, () => {})
        return h('button', { 'data-level': l.level, 'data-sfx': 'none', onclick: () => { if (now === l) return; now = l; sfx.notch(); draw(); onInput(l.power) } }, l.beaten ? h('i.done', { title: 'You beat them' }, icon('check')) : null, h('b', l.label), h('span', `PR ${l.power}`), quote ? pays : null)
    })
    const draw = () => { buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(levels[i] === now))); note.textContent = now.note }
    draw()
    const el = h('section', h('h3.t2.ev-label', 'Rivals', h('span.board-hint', 'Your car: ', h('b', `PR ${activeCar().pr}`))), h('div.picks.power', { class: levels.length > 4 ? 'many' : '' }, buttons), note)
    return { el, value: () => now.power }
}

/** The best players on a track, and yourself when you are further down. */
export function leaderboard(trackId: string): HTMLElement {
    const list = h('ol'), box = h('section.board', h('h3.t2.ev-label', 'Top 5', h('span.board-hint')), list), my = me().player.id
    fill(list, h('li.empty', h('span', 'Loading')))
    api.times(trackId).then(times => {
        const top = times.slice(0, 5), mine = times.find(x => x.playerId === my)
        const row = (x: BestTime) => h('li', { class: (x.playerId === my ? 'me' : '') + (x.place === 1 ? ' first' : '') },
            h('b.n', String(x.place)), h('span.who', h('b', x.playerId === my ? 'You' : x.name), h('span.dim', `${carDef(x.car.carId)?.name ?? ''} ${x.pr}`)), h('b.t', fmtTime(x.timeMs)))
        if (!times.length) { fill(list, h('li.empty', h('span', 'Nobody has set a time yet. Be the first.'))); return }
        fill(list, top.map(row), mine && mine.place > 5 ? row(mine) : null)
        // what it takes to climb one place
        const above = mine && mine.place > 1 ? times.find(x => x.place === mine.place - 1) : null
        box.querySelector('.board-hint')!.textContent = above ? `${((mine!.timeMs - above.timeMs) / 1000).toFixed(2)} s behind ${mine!.place - 1}${ordSuffix(mine!.place - 1)}` : mine ? 'You hold the record' : 'Set a time to get on it'
    }, () => fill(list, h('li.empty', h('span', 'Could not load the times.'))))
    return box
}
