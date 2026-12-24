// Pieces that describe an event, shared by the event panel and the lobby.
import type { BestTime, Quote, RaceTime, TrackMeta } from '../shared/types'
import { api } from '../net/api'
import { fill, fmtCash, fmtGap, fmtKm, fmtTime, h, ordSuffix, svg } from './dom'
import { icon, type IconName } from './art/icons'
import { cup, medal, poster, trackEmblem } from './art/posters'
import { routeArt } from './art/route'
import { features } from './route'
import { cupName } from './kit'
import { carThumb } from './stage/thumbs'
import { carDef, catalog, difficulties, fieldFor, me, trackColor, trackGeo } from './state'
import { sfx } from './sfx'

/** The race poster: the place, the route drawn over it, the name in big type and the facts. */
export function eventHeader(t: TrackMeta, time: RaceTime): HTMLElement {
    const geo = trackGeo(t.id)
    return h('header.ev-head', { class: time, style: { '--track': trackColor(t.id) } },
        h('div.ev-poster', svg(poster(t.id, time))),
        t.comingSoon ? null : h('div.ev-route', svg(routeArt(geo, 100, 100, 10, 6))),
        h('div.ev-name', h('p', h('span.emblem', svg(trackEmblem(t.id))), t.district), h('h2.d2', { style: { '--len': String(t.name.length) } }, h('span', t.name)), eventFacts(t)))
}
function eventFacts(t: TrackMeta): HTMLElement {
    return h('ul.ev-facts',
        h('li', icon(t.type === 'circuit' ? 'circuit' : 'sprint'), t.type === 'circuit' ? `${t.laps} laps of ${fmtKm(t.lengthM)}` : `Sprint, ${fmtKm(t.lengthM)}`),
        features(trackGeo(t.id)).map(f => h('li', icon(f.icon), f.text)))
}

/** Day or night, and what night means. */
export function timePicker(time: RaceTime, onPick: (t: RaceTime) => void): { el: HTMLElement, set(t: RaceTime): void } {
    const bonus = Math.round((catalog().rewards.nightBonus - 1) * 100)
    const pick = (id: RaceTime, ic: IconName, name: string, extra: string) => h('button', { class: id, 'data-sfx': 'none', onclick: () => { if (time === id) return; sfx.notch(); onPick(id) } }, icon(ic), h('b', name), h('span', extra))
    const day = pick('day', 'sun', 'Day', 'No police'), night = pick('night', 'moon', 'Night', `+${bonus}% prize, maybe police`)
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

/** What the first three win. */
export function prizes(): { el: HTMLElement, set(q: Quote | null): void } {
    const cells = [1, 2, 3].map(n => ({ n, b: h('b', '') }))
    return {
        el: h('ol.prizes', cells.map(c => h('li', { 'aria-label': `${c.n}${ordSuffix(c.n)} place` }, h('span.prize-medal', svg(medal(c.n))), c.b))),
        set(q) { cells.forEach(c => { c.b.textContent = q ? fmtCash(q.payouts[c.n - 1]) : '' }) },
    }
}
/** Some of the cars that race at this level. */
export function lineUp(power: number): HTMLElement {
    const all = fieldFor(power), step = Math.max(1, all.length / 4), some = Array.from({ length: Math.min(4, all.length) }, (_, i) => all[Math.floor(i * step)])
    return h('section.line-up', h('h3.ev-label', 'You race against', h('span', `7 rivals around PR ${power}`)),
        h('div', some.map(c => h('figure', { title: `${c.maker} ${c.name}` }, carThumb({ carId: c.id, visual: c.visual, cosmetics: c.defaultCosmetics }), h('figcaption', c.name)))))
}

/** How strong the rivals are, as one button per level with the cup it is worth. */
export function powerPicker(t: TrackMeta, value: number, onInput: (v: number) => void): { el: HTMLElement, value(): number } {
    const levels = difficulties(t), at = (v: number) => levels.reduce((a, b) => Math.abs(b.power - v) < Math.abs(a.power - v) ? b : a)
    let now = at(value)
    const note = h('p.pick-note')
    const buttons = levels.map(l => h('button', { 'data-level': l.level, 'data-sfx': 'none', title: l.beaten ? 'You beat them' : `Win for the ${cupName(l.level)}`, onclick: () => { if (now === l) return; now = l; sfx.notch(); draw(); onInput(l.power) } },
        h('i.lvl-cup', svg(cup(l.level, l.beaten))), h('b', l.label), h('span', `PR ${l.power}`)))
    const draw = () => { buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(levels[i] === now))); note.textContent = now.note }
    draw()
    const el = h('section', h('div.picks.power', { class: levels.length > 4 ? 'many' : '' }, buttons), note)
    return { el, value: () => now.power }
}

/** The lap board: the best players on a track, how far they are behind the first, and yourself when you are further down. */
export function leaderboard(trackId: string, rows = 5): HTMLElement {
    const list = h('ol.sheet'), hint = h('span'), box = h('section.board', h('h3.ev-label', 'Lap board', hint), list), my = me().player.id
    fill(list, h('li.empty', h('span', 'Loading')))
    api.times(trackId).then(times => {
        const mine = times.find(x => x.playerId === my), first = times[0]?.timeMs ?? 0
        const row = (x: BestTime) => h('li', { class: x.playerId === my ? 'me' : '' },
            h('b.n', String(x.place)), h('span.who', h('b', x.playerId === my ? 'You' : x.name), h('span', carDef(x.car.carId)?.name)), h('span.t', x.place === 1 ? fmtTime(x.timeMs) : fmtGap(x.timeMs - first)))
        if (!times.length) { fill(list, h('li.empty', h('span', 'No times yet. Set the first one.'))); return }
        const top = times.slice(0, mine && mine.place > rows ? rows - 1 : rows)
        fill(list, top.map(row), mine && mine.place > rows ? row(mine) : null)
        // what it takes to climb one place
        const above = mine && mine.place > 1 ? times.find(x => x.place === mine.place - 1) : null
        hint.textContent = above ? `${((mine!.timeMs - above.timeMs) / 1000).toFixed(2)} s behind ${mine!.place - 1}${ordSuffix(mine!.place - 1)}` : mine ? 'You hold the record' : 'You are not on it yet'
    }, () => fill(list, h('li.empty', h('span', 'Could not load the times.'))))
    return box
}
