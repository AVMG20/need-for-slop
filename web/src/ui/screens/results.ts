// After the race: your car on the street with your place and the prize money next to it, the timing sheet on the right, and
// what that money buys one click away.
import { countUp, fill, fmtCash, fmtGap, fmtTime, h, ordSuffix, svg } from '../dom'
import { icon } from '../art/icons'
import { cup, medal } from '../art/posters'
import { art, cupName } from '../kit'
import { go, type Screen } from '../nav'
import { bestBuy, carDef, catalog, cups, difficulties, isUnlocked, me, owned, store, suggestedTrack, trackColor, trackGeo, trackMeta } from '../state'
import { sfx } from '../sfx'
import { confetti } from '../confetti'
import { starMoment } from '../starMoment'
import { buyRow } from '../buyRow'
import type { GarageArg } from './garage'
import { startSolo, type ResultsArg } from '../raceFlow'
import { carThumb } from '../stage/thumbs'
import { gridView } from '../stage/gridView'
import { stage } from '../stage/stage'
import { routeArt } from '../art/route'

export function resultsScreen(arg: unknown): Screen {
    const { setup, outcome, reward, feed, rival, best, cups: had, order } = arg as ResultsArg
    const t = trackMeta(setup.trackId)!, mp = setup.mode === 'mp'
    const out = !outcome.finished, place = reward?.place ?? outcome.place, won = !out && place === 1
    const timers: ReturnType<typeof setTimeout>[] = [], stops: (() => void)[] = []
    const at = (ms: number, f: () => void) => { timers.push(setTimeout(f, ms)) }

    // ---- the place, the prize and the money
    const level = difficulties(t).find(d => d.power === setup.power), fresh = won && cups(t) > had && level
    const total = h('b.res-total', fmtCash(0)), style = reward?.styleCash ?? 0
    const head = h('header.res-head', { style: { '--track': trackColor(t.id) } },
        out ? h('div.res-place.out', h('b', outcome.busted ? 'Busted' : 'DNF')) : h('div.res-place', h('b', String(place)), h('i', ordSuffix(place))),
        h('div.res-what',
            h('p.res-track', svg(routeArt(trackGeo(t.id), 40, 40, 4, 4)), h('span', h('b', t.name), h('span', `${level ? level.label + ', ' : ''}${setup.time === 'night' ? 'by night' : 'by day'}`))),
            total,
            h('p.res-bill', !reward ? 'The server did not confirm this race, so it paid nothing.' : style ? [h('span', out ? 'For showing up ' : 'Prize ', h('b', fmtCash(reward.cash - style))), h('span', 'Style ', h('b', fmtCash(style)))] : !reward.cash ? 'You have to finish to get paid' : out ? 'For showing up' : 'Prize money')),
        fresh ? h('div.res-award', art(cup(fresh.level, true), 'art'), h('b', `${cupName(fresh.level)} won`)) : !out && place <= 3 ? h('div.res-award', art(medal(place), 'art medal')) : null)

    // ---- the timing sheet
    const sheet = h('ol.sheet'), sheetHead = h('span')
    const drawSheet = () => {
        const list = feed?.standings?.map(s => ({ name: s.name, place: s.place, timeMs: s.timeMs, isPlayer: s.id === me().player.id, out: s.timeMs === null })) ?? (mp ? null : order)
        sheetHead.textContent = list ? `${list.length} cars` : mp ? 'Waiting for the others' : 'You left early'
        const cars = [setup.you, ...setup.opponents, ...setup.remotes], first = list?.find(r => r.place === 1)?.timeMs ?? 0
        fill(sheet, (list ?? [{ name: me().player.name, place, timeMs: out ? null : outcome.timeMs, isPlayer: true, out }]).map((r, i) => {
            const spec = r.isPlayer ? setup.you : cars.find(c => c.name === r.name)
            return h('li', { class: r.isPlayer ? 'me' : '', style: { '--i': String(i) } }, h('b.n', String(r.place)), h('span.who', h('b', r.isPlayer ? 'You' : r.name), h('span', carDef(spec?.car.carId ?? '')?.name)),
                h('span.t', r.out ? 'Out' : r.timeMs === null ? 'On track' : r.place === 1 || !first ? fmtTime(r.timeMs) : fmtGap(r.timeMs - first)))
        }))
    }
    drawSheet()
    const fact = (name: string, value: string, by?: number | null) => h('div', h('dt', name), h('dd', value, by ? h('small', { class: by < 0 ? 'up' : 'down' }, fmtGap(by)) : null))
    const facts = h('dl.res-facts',
        fact(reward?.newRecord && !out ? 'New best time' : 'Your time', out ? 'No time' : fmtTime(outcome.timeMs), !out && best ? outcome.timeMs - best : null),
        t.type === 'circuit' && !out ? fact('Best lap', fmtTime(outcome.bestLapMs)) : null,
        fact('Top speed', `${Math.round(outcome.style?.topKmh ?? 0)} km/h`))
    const gap = rival && !out ? outcome.timeMs - rival.timeMs : null
    const versus = gap === null ? null : h('p.versus', { class: gap <= 0 ? 'beat' : '' }, icon(gap <= 0 ? 'trophy' : 'clock'), gap <= 0 ? `You beat the ${fmtTime(rival!.timeMs)} of ${rival!.name}` : `${rival!.name} did it ${(gap / 1000).toFixed(2)} s faster`)
    const goal = h('div.res-goal')

    // ---- actions
    const next = suggestedTrack(), onward = won && next.id !== t.id
    const again = () => { void startSolo(setup.trackId, setup.power, setup.time) }
    const actions = h('div.res-actions', mp
        ? h('button.btn.lg.hot.wide', { 'data-first': true, onclick: () => void go(store.myLobby ? 'lobby' : 'map', {}) }, icon('users'), 'Back to the lobby')
        : [onward ? h('button.btn.lg.hot.wide', { 'data-first': true, onclick: () => void go('map', { track: next.id }) }, 'Next race', icon('next'))
            : h('button.btn.lg.hot.wide', { 'data-first': true, onclick: again }, icon('retry'), 'Race again'),
        h('div.split', onward ? h('button.btn.soft', { onclick: again }, icon('retry'), 'Again') : null,
            h('button.btn.soft', { onclick: () => void go('map', {}) }, icon('map'), 'Map'), h('button.btn.soft', { onclick: () => void go('garage') }, icon('tune'), 'Garage'))])
    const el = h('section.results', { class: out ? 'lost' : won ? 'won' : '' }, head,
        h('aside.res-panel', h('div.res-card', h('h3.ev-label', 'Timing sheet', sheetHead), sheet, facts, versus, h('div.grow'), reward ? goal : null), actions))
    const off = feed?.on(drawSheet)

    return {
        name: 'results', el,
        enter() {
            const def = carDef(setup.you.car.carId)!
            const view = gridView()
            void view.setCars([{ carId: def.id, visual: def.visual, cosmetics: owned(def.id)?.cosmetics ?? setup.you.car.cosmetics }], setup.time)
            view.podium()
            stage().show(view)
            requestAnimationFrame(() => stage().setInsets({ right: (el.querySelector('.res-panel') as HTMLElement).offsetWidth, top: 56 }, true))
            at(120, () => { el.classList.add('go'); if (out) sfx.back(); else sfx.place() })
            if (won) at(300, () => confetti(el))
            if (fresh) at(620, () => sfx.star())
            if (reward) {
                at(480, () => stops.push(countUp(total, 0, reward.cash, 900, fmtCash, sfx.count)))
                at(1400, () => { sfx.cash(); total.classList.add('paid'); goal.classList.add('go') })
                if (reward.starUp) at(2000, () => starMoment(reward.stars, reward.bounty))
            }
            drawGoal(goal, reward ? me().cash - reward.cash : me().cash)
        },
        back() { void go(mp && store.myLobby ? 'lobby' : 'map', {}); return true },
        destroy() { timers.forEach(clearTimeout); stops.forEach(f => f()); off?.() },
    }
}

/** What the money is good for: a better car you can have now, else the best part, else how far the next car is. */
function drawGoal(box: HTMLElement, before: number): void {
    // the next step up, not a car that is slower than what you have
    const top = Math.max(...me().cars.map(c => carDef(c.carId)!.maxPR)), cash = me().cash
    const up = catalog().cars.filter(c => !c.comingSoon && !owned(c.id) && c.maxPR > top).sort((a, b) => a.price - b.price), car = up.filter(c => c.price <= cash).pop() ?? up[0]
    const part = bestBuy(), locked = catalog().tracks.filter(t => !t.comingSoon && !isUnlocked(t)).sort((a, b) => a.minPR - b.minPR)[0]
    if (car && car.price <= cash) {
        box.append(h('button.buy-row', { onclick: () => void go('dealership', car.id) }, h('span.buy-pic', carThumb({ carId: car.id, visual: car.visual, cosmetics: car.defaultCosmetics })),
            h('span.buy-what', h('small.dim', 'You can buy this car now'), h('b', car.name), h('span', h('span.up', `Up to PR ${car.maxPR}`), h('span.cost', fmtCash(car.price)))), icon('next')))
    } else if (part?.can) {
        box.append(buyRow(part, 'You can pay for this now', () => { sfx.slide(); void go('garage', { room: 'shelf', slot: part.slot, part: part.part.id } satisfies GarageArg) }))
    }
    if (car && car.price > cash) {
        const f = (n: number) => `${Math.min(100, n / car.price * 100)}%`, bar = h('i', { style: { width: f(before) } })
        box.append(h('div.goal', h('span', h('b', car.name), h('span.dim', `${fmtCash(car.price - cash)} to go`)), h('div.save-bar', bar)))
        setTimeout(() => { bar.style.width = f(cash) }, 1400)
    } else if (locked && !(car && part?.can)) {
        box.append(h('div.goal', h('span', h('b', locked.name), h('span.dim', `opens at PR ${locked.minPR}, you have ${me().bestPR}`)), h('div.save-bar', h('i', { style: { width: `${me().bestPR / locked.minPR * 100}%` } }))))
    }
}
