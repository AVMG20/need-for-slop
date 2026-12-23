// After the race: the place, what it paid and why, and one click to the next one.
import type { RaceStyle } from '../../shared/types'
import { leaderboard } from '../event'
import { UPGRADE_SLOTS } from '../../shared/types'
import { countUp, fill, fmtCash, fmtNum, fmtTime, h, ordSuffix, svg } from '../dom'
import { icon, type IconName } from '../art/icons'
import { classBadge, medal } from '../art/posters'
import { art } from '../kit'
import { go, type Screen } from '../nav'
import { activeCar, carDef, catalog, isUnlocked, me, owned, store, suggestedTrack, trackColor, trackGeo, trackMeta } from '../state'
import { sfx } from '../sfx'
import { confetti } from '../confetti'
import { starMoment } from '../starMoment'
import { startSolo, type ResultsArg, type Standing } from '../raceFlow'
import { gridView } from '../stage/gridView'
import { stage } from '../stage/stage'
import { routeArt } from '../art/route'

export function resultsScreen(arg: unknown): Screen {
    const r = arg as ResultsArg, { setup, outcome, reward, feed, rival } = r
    const t = trackMeta(setup.trackId)!, mp = setup.mode === 'mp'
    const out = !outcome.finished, place = reward?.place ?? outcome.place
    const verdict = outcome.busted ? 'Busted' : out ? 'Did not finish' : place === 1 ? 'You won' : place <= 3 ? 'Podium' : 'Finished'
    const timers: ReturnType<typeof setTimeout>[] = [], stops: (() => void)[] = []
    const at = (ms: number, f: () => void) => { timers.push(setTimeout(f, ms)) }

    // ---- the place
    const head = h('header.res-head', { style: { '--track': trackColor(t.id) } },
        out ? h('div.res-place.out', h('b', outcome.busted ? 'Busted' : 'DNF')) : h('div.res-place', h('b', String(place)), h('i', ordSuffix(place))),
        h('div.res-what', h('p.d3', outcome.busted ? 'They got you' : verdict), h('p.res-track', svg(routeArt(trackGeo(t.id), 40, 40, 4, 4)), h('span', h('b', t.name), h('span', setup.time === 'night' ? 'by night' : 'by day')))),
        !out && place <= 3 ? art(medal(place), 'art medal') : null)

    // ---- the bill
    const total = h('b.res-total', fmtCash(0)), base = (reward?.cash ?? 0) - (reward?.styleCash ?? 0)
    const record = me().trackRecords[t.id]
    const facts = h('dl.res-facts',
        h('div', h('dt', 'Time', reward?.newRecord && !out ? h('span.tag.hot', 'Record') : null), h('dd', out ? '–' : fmtTime(outcome.timeMs))),
        t.type === 'circuit' ? h('div', h('dt', 'Best lap'), h('dd', fmtTime(outcome.bestLapMs))) : null,
        reward?.newRecord ? null : h('div', h('dt', 'Your record'), h('dd', fmtTime(record))),
        h('div', h('dt', 'Top speed'), h('dd', `${Math.round(outcome.style?.topKmh ?? 0)} km/h`)))
    const gap = rival && !out ? (outcome.timeMs - rival.timeMs) / 1000 : null, versus = gap === null ? null : h('p.versus', { class: gap <= 0 ? 'beat' : '' }, icon(gap <= 0 ? 'trophy' : 'clock'), h('span', gap <= 0 ? `You beat ${rival!.name} by ${Math.abs(gap).toFixed(2)} s` : `${gap.toFixed(2)} s behind ${rival!.name}`))
    const style = styleRows(outcome.style)
    const bill = h('div.res-bill',
        h('div.line', h('span', out ? 'Showing up' : `${place}${ordSuffix(place)} place`, setup.power ? h('small.dim', ` against PR ${setup.power}`) : null), h('b', fmtCash(base))),
        h('div.line', h('span', 'Style bonus', h('small.dim', ` ${fmtNum(outcome.style?.score ?? 0)} points`)), h('b', fmtCash(reward?.styleCash ?? 0))),
        style.length ? h('ul.style-list', style.map(s => h('li', icon(s.icon), h('b', s.value), h('span.dim', s.name)))) : null,
        h('div.line.sum', h('span.t1', 'Earned'), total))
    const goalBox = h('div.goal')
    const standings = h('div.res-standings')
    const card = h('div.res-card', facts, versus, bill, leaderboard(t.id), reward ? goalBox : h('p.short-note', 'The server did not confirm this race, so nothing was paid.'))

    // ---- actions
    const next = suggestedTrack(), nextIsNew = next.id !== t.id
    const again = () => { void startSolo(setup.trackId, setup.power, setup.time) }
    const onward = place === 1 && !out && nextIsNew
    const actions = h('div.res-actions', mp
        ? h('button.btn.lg.hot.wide', { 'data-first': true, onclick: () => void go(store.myLobby ? 'lobby' : 'map', {}) }, icon('users'), 'Back to the lobby')
        : [onward ? h('button.btn.lg.hot.wide', { 'data-first': true, onclick: () => void go('map', { track: next.id }) }, 'Next race', icon('next'))
            : h('button.btn.lg.hot.wide', { 'data-first': true, onclick: again }, icon('retry'), 'Race again'),
        h('div.split', onward ? h('button.btn.soft', { onclick: again }, icon('retry'), 'Again') : null,
            h('button.btn.soft', { onclick: () => void go('map', {}) }, icon('map'), 'Map'), garageButton())])
    const el = h('section.results', { class: out ? 'lost' : place === 1 ? 'won' : '' }, head, mp ? standings : null, h('aside.res-panel', card, actions))

    // ---- multiplayer standings can come in late
    const drawStandings = () => {
        const st: Standing[] | null = feed?.standings ?? null
        fill(standings, h('h3.t1', st ? 'Final order' : 'Waiting for the others'), st ? h('ol', st.map(s => h('li', { class: s.id === me().player.id ? 'me' : '' }, h('b', String(s.place)), h('span', s.name), h('span.dim', s.timeMs ? fmtTime(s.timeMs) : 'DNF')))) : null)
    }
    if (mp) drawStandings()
    const off = feed?.on(drawStandings)

    return {
        name: 'results', el,
        enter() {
            const def = carDef(setup.you.car.carId)!
            const view = gridView()
            void view.setCars([{ carId: def.id, visual: def.visual, cosmetics: owned(def.id)?.cosmetics ?? setup.you.car.cosmetics }], setup.time)
            view.podium()
            stage().show(view)
            requestAnimationFrame(() => stage().setInsets({ right: (el.querySelector('.res-panel') as HTMLElement).offsetWidth, top: 56 }, true))
            at(200, () => { el.classList.add('go'); if (out) sfx.back(); else sfx.place() })
            if (!out && place === 1) at(420, () => confetti(el))
            if (reward) {
                at(800, () => stops.push(countUp(total, 0, reward.cash, 1100, fmtCash, sfx.count)))
                at(1950, () => { sfx.cash(); goalBox.classList.add('go') })
                if (reward.starUp) at(2500, () => starMoment(reward.stars, reward.bounty))
            }
            drawGoal(goalBox, reward ? me().cash - reward.cash : me().cash, out || place > 1)
        },
        back() { void go(mp && store.myLobby ? 'lobby' : 'map', {}); return true },
        destroy() { timers.forEach(clearTimeout); stops.forEach(f => f()); off?.() },
    }
}

function styleRows(s: RaceStyle | undefined): { icon: IconName, name: string, value: string }[] {
    if (!s) return []
    return ([
        { icon: 'drift', name: 'drifted', value: `${Math.round(s.driftM)} m`, on: s.driftM >= 10 },
        { icon: 'draft', name: 'in the slipstream', value: `${(s.slipstreamMs / 1000).toFixed(1)} s`, on: s.slipstreamMs >= 500 },
        { icon: 'near', name: s.nearMisses === 1 ? 'near miss' : 'near misses', value: String(s.nearMisses), on: s.nearMisses > 0 },
        { icon: 'air', name: 'in the air', value: `${(s.airMs / 1000).toFixed(1)} s`, on: s.airMs >= 300 },
        { icon: 'crash', name: s.takedowns === 1 ? 'takedown' : 'takedowns', value: String(s.takedowns), on: s.takedowns > 0 },
    ] as { icon: IconName, name: string, value: string, on: boolean }[]).filter(x => x.on)
}

/** What comes next: a better car, else the next event, else the next star. */
function drawGoal(box: HTMLElement, before: number, lost: boolean): void {
    // lost with money for parts in your pocket: that is the way forward
    const car0 = activeCar(), parts = UPGRADE_SLOTS.filter(s => car0.next[s] && car0.next[s]!.cost <= me().cash).length
    if (lost && parts) {
        fill(box, icon('tune'), h('div', h('span.t2', 'Make your car faster'), h('span.small.dim', `You can afford ${parts} ${parts === 1 ? 'upgrade' : 'upgrades'} right now.`)), h('button.btn.soft', { onclick: () => void go('garage') }, 'Upgrade'))
        return
    }
    // the next step up, not a car that is slower than what you have
    const top = Math.max(...me().cars.map(c => carDef(c.carId)!.maxPR))
    const car = catalog().cars.filter(c => !c.comingSoon && !owned(c.id) && c.maxPR > top).sort((a, b) => a.price - b.price)[0]
    const locked = catalog().tracks.filter(t => !t.comingSoon && !isUnlocked(t)).sort((a, b) => a.minPR - b.minPR)[0]
    if (car) {
        const f = (n: number) => `${Math.min(100, n / car.price * 100)}%`, bar = h('i', { style: { width: f(before) } })
        fill(box, art(classBadge(car.tier)), h('div', h('span.t2', me().cash >= car.price ? `You can buy the ${car.name}` : `Next car: ${car.name}`), h('div.save-bar', bar)), h('span.dim', me().cash >= car.price ? 'Go and get it' : `${fmtCash(car.price - me().cash)} to go`))
        setTimeout(() => { bar.style.width = f(me().cash) }, 1950)
    } else if (locked) {
        fill(box, icon('lock'), h('div', h('span.t2', `Next event: ${locked.name}`), h('div.save-bar', h('i', { style: { width: `${me().bestPR / locked.minPR * 100}%` } }))), h('span.dim', `PR ${me().bestPR} of ${locked.minPR}`))
    } else {
        const star = catalog().stars[me().stars]
        if (star) fill(box, icon('star'), h('div', h('span.t2', `Next star: ${star.name}`), h('span.small.dim', star.description)))
        else fill(box, icon('trophy'), h('div', h('span.t2', 'Every star is yours'), h('span.small.dim', 'Now beat your own records.')))
    }
}
function garageButton(): HTMLElement {
    const c = activeCar(), can = UPGRADE_SLOTS.filter(s => c.next[s] && c.next[s]!.cost <= me().cash).length
    return h('button.btn.soft', { onclick: () => void go('garage') }, icon('tune'), 'Garage', can ? h('span.count', { title: 'Upgrades you can afford' }, String(can)) : null)
}
