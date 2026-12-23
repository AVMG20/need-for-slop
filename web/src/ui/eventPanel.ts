// The panel next to the map: everything about one event, and the button that starts it.
import type { RaceTime, TrackMeta } from '../shared/types'
import { api } from '../net/api'
import { fill, fmtCash, h, plural } from './dom'
import { icon } from './art/icons'
import { eventFacts, eventHeader, leaderboard, powerPicker, timePicker } from './event'
import { activeCar, carDef, fairPower, isUnlocked, me, setTime, store, trackMeta } from './state'
import { hostLobby, joinLobby } from './lobbyNet'
import { startSolo } from './raceFlow'
import { go } from './nav'

/** The rival power last picked per track. */
const picked = new Map<string, number>()

/** What a win pays, asked once for everything that changes it. */
const quotes = new Map<string, Promise<number>>()
function winPays(trackId: string, power: number, time: RaceTime): Promise<number> {
    const key = [trackId, power, time, activeCar().pr, me().boostRacesLeft > 0].join()
    let q = quotes.get(key)
    if (!q) { quotes.set(key, q = api.quote(trackId, power, time).then(r => r.payouts[0])); q.catch(() => quotes.delete(key)) }
    return q
}

export class EventPanel {
    readonly el = h('aside.event', { 'aria-label': 'Event' })
    track: TrackMeta | null = null
    private power = 100
    private board: { id: string, races: number, el: HTMLElement } | null = null
    private raceBtn: HTMLElement | null = null
    constructor(private onClose: () => void) {}

    open(id: string): void {
        const t = trackMeta(id)
        if (!t) return
        this.track = t
        this.render()
        this.el.classList.add('open')
    }
    close(): void { this.track = null; this.el.classList.remove('open') }
    refresh(): void { if (this.track) this.render() }
    start(): void { if (this.track && isUnlocked(this.track)) void startSolo(this.track.id, this.power, store.time, this.raceBtn ?? undefined) }

    private render(): void {
        const t = this.track!, close = h('button.btn.sq.ev-close', { 'aria-label': 'Back to the map', 'data-sfx': 'back', onclick: () => this.onClose() }, icon('close'))
        const head = eventHeader(t, store.time)
        if (t.comingSoon) {
            fill(this.el, head, close, h('div.ev-body', h('p', t.description.replace(/\s*Coming soon\.?$/i, '')), eventFacts(t), h('div.grow'), h('p.ev-lock', icon('lock'), h('span', h('b.t1', 'Still being built'), h('span.dim', 'This road opens in a later season.')))))
            return
        }
        if (!isUnlocked(t)) {
            const car = me().cars.find(c => c.pr === me().bestPR) ?? activeCar(), frac = me().bestPR / t.minPR
            fill(this.el, head, close, h('div.ev-body', h('p', t.description), eventFacts(t), h('div.grow'),
                h('div.ev-lock', icon('lock'), h('span', h('b.t1', `Needs a car with PR ${t.minPR}`), h('span.dim', `Your ${carDef(car.carId)!.name} is at ${me().bestPR}.`))),
                h('div.save-bar', h('i', { style: { width: `${frac * 100}%` } })),
                h('button.btn.lg.hot.wide', { 'data-first': true, onclick: () => void go('garage') }, icon('tune'), 'Tune your car')))
            return
        }
        const time = store.time, wins = new Map<number, number>()
        const quote = async (power: number) => { const n = await winPays(t.id, power, time); wins.set(power, n); drawPay(); return n }
        const pay = h('span.race-pay')
        const drawPay = () => { const n = wins.get(this.power); pay.textContent = n ? `Win ${fmtCash(n)}` : '' }
        const times = timePicker(time, setTime)
        const power = powerPicker(t, picked.get(t.id) ?? fairPower(t), v => { this.power = v; picked.set(t.id, v); drawPay() }, quote)
        this.power = power.value()
        // the board is only asked again after a race, not when something else on the panel changes
        if (this.board?.id !== t.id || this.board.races !== me().races) this.board = { id: t.id, races: me().races, el: leaderboard(t.id) }
        const open = store.lobbies.filter(l => l.trackId === t.id && l.state === 'open' && l.players.length < l.max && l.id !== store.myLobby?.id)
        this.raceBtn = h('button.btn.lg.hot.wide.race', { 'data-first': true, onclick: () => this.start() }, icon('flag'), 'Race', pay)
        fill(this.el, head, close,
            h('div.ev-body',
                eventFacts(t),
                power.el,
                times.el,
                this.board.el),
            h('div.ev-foot',
                this.raceBtn,
                open.map(l => h('button.btn.soft.wide.join', { onclick: () => joinLobby(l.id) }, icon('users'), h('span', `Join ${l.hostName}`), h('span.dim', plural(l.players.length, 'player')))),
                h('button.btn.quiet.wide', { onclick: () => hostLobby(t.id, this.power, store.time) }, icon('users'), 'Race with friends')))
    }
}
