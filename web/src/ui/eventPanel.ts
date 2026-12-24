// The panel next to the map: everything about one event, and the button that starts it.
import type { Quote, RaceTime, TrackMeta } from '../shared/types'
import { api } from '../net/api'
import { fill, h, plural, svg } from './dom'
import { icon } from './art/icons'
import { eventHeader, leaderboard, lineUp, powerPicker, prizes, timePicker } from './event'
import { trackEmblem } from './art/posters'
import { powerDial } from './kit'
import { activeCar, carDef, catalog, fairPower, isUnlocked, me, setTime, store, trackMeta } from './state'
import { hostLobby, joinLobby } from './lobbyNet'
import { startSolo } from './raceFlow'
import { go } from './nav'

/** The rival power last picked per track. */
const picked = new Map<string, number>()

/** What a race pays, asked once for everything that changes it. */
const quotes = new Map<string, Promise<Quote>>()
function payout(trackId: string, power: number, time: RaceTime): Promise<Quote> {
    const key = [trackId, power, time, activeCar().pr, me().boostRacesLeft > 0].join()
    let q = quotes.get(key)
    if (!q) { quotes.set(key, q = api.quote(trackId, power, time)); q.catch(() => quotes.delete(key)) }
    return q
}

export class EventPanel {
    readonly el = h('aside.event', { 'aria-label': 'Event' })
    track: TrackMeta | null = null
    private power = 100
    private board: { id: string, races: number, el: HTMLElement } | null = null
    private raceBtn: HTMLElement | null = null
    private landed = 0
    constructor(private onClose: () => void, private pick: (id: string) => void) {}

    open(id: string): void {
        const t = trackMeta(id)
        if (!t) return
        this.track = t
        this.el.classList.remove('land'); void this.el.offsetWidth; this.el.classList.add('land')
        clearTimeout(this.landed); this.landed = window.setTimeout(() => this.el.classList.remove('land'), 900)   // a redraw must not land again
        this.render()
        this.el.classList.add('open')
    }
    close(): void { this.track = null; this.el.classList.remove('open') }
    refresh(): void { if (this.track) this.render() }
    start(): void { if (this.track && isUnlocked(this.track)) void startSolo(this.track.id, this.power, store.time, this.raceBtn ?? undefined) }

    private render(): void {
        const t = this.track!, close = h('button.btn.sq.ev-close', { 'aria-label': 'Back to the map', 'data-sfx': 'back', onclick: () => this.onClose() }, icon('close'))
        const head = eventHeader(t, store.time)
        this.el.dataset.kind = t.comingSoon ? 'soon' : isUnlocked(t) ? 'open' : 'locked'
        if (t.comingSoon) {
            const next = catalog().tracks.filter(x => !x.comingSoon && isUnlocked(x)).pop()
            fill(this.el, head, close, h('div.ev-body', h('p.t1', t.description.replace(/\s*Coming soon\.?$/i, '')), h('p.ev-lock', icon('lock'), h('span', h('b.t1', 'Still being built'), h('span.dim', 'This road opens in a later season.')))),
                next ? h('div.ev-foot', h('button.btn.soft.wide', { 'data-first': true, onclick: () => { this.onClose(); this.pick(next.id) } }, h('span.emblem', svg(trackEmblem(next.id))), `Race ${next.name} instead`)) : null)
            return
        }
        if (!isUnlocked(t)) {
            const car = me().cars.find(c => c.pr === me().bestPR) ?? activeCar(), dial = powerDial()
            fill(this.el, head, close, h('div.ev-body', h('p', t.description),
                h('div.ev-need', dial.el, h('span', h('b.d3', `PR ${t.minPR}`), h('span.t2', 'opens this map'), h('span.dim', `Your ${carDef(car.carId)!.name} needs ${plural(t.minPR - me().bestPR, 'point', 'points')} more.`)))),
                h('div.ev-foot', h('button.btn.lg.hot.wide', { 'data-first': true, onclick: () => void go('garage', { room: 'parts' }) }, icon('tune'), 'Tune your car')))
            dial.set(me().bestPR, t.minPR)
            return
        }
        const time = store.time, prize = prizes()
        let grid = lineUp(this.power)
        const price = () => {
            const at = this.power
            const next = lineUp(at); grid.replaceWith(next); grid = next
            payout(t.id, at, time).then(q => { if (at === this.power && this.track === t) prize.set(q) }, () => {})
        }
        const times = timePicker(time, setTime)
        const power = powerPicker(t, picked.get(t.id) ?? fairPower(t), v => { this.power = v; picked.set(t.id, v); price() })
        this.power = power.value()
        // the board is only asked again after a race, not when something else on the panel changes
        if (this.board?.id !== t.id || this.board.races !== me().races) this.board = { id: t.id, races: me().races, el: leaderboard(t.id, 4) }
        const open = store.lobbies.filter(l => l.trackId === t.id && l.state === 'open' && l.players.length < l.max && l.id !== store.myLobby?.id)
        this.raceBtn = h('button.btn.lg.hot.race', { 'data-first': true, onclick: () => this.start() }, icon('flag'), 'Race')
        fill(this.el, head, close,
            h('div.ev-body', power.el, times.el, open.length ? null : grid, prize.el, this.board.el),
            h('div.ev-foot',
                open.map(l => h('button.btn.soft.wide.join', { onclick: () => joinLobby(l.id) }, icon('users'), h('span', `Join ${l.hostName}`), h('span.dim', plural(l.players.length, 'player')))),
                h('div.split', this.raceBtn, h('button.btn.lg.soft.friends', { title: 'Race with friends', 'aria-label': 'Race with friends', onclick: () => hostLobby(t.id, this.power, store.time) }, icon('users'), h('span', 'Friends')))))
        price()
    }
}
