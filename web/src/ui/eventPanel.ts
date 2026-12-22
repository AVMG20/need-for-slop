// The panel next to the map: everything about one event, and the button that starts it.
import type { TrackMeta } from '../shared/types'
import { api } from '../net/api'
import { fill, fmtCash, fmtTime, h, ordSuffix, plural } from './dom'
import { icon } from './art/icons'
import { eventFacts, eventHeader, powerPicker, timePicker } from './event'
import { activeCar, carDef, fairPower, isUnlocked, me, setTime, store, trackMeta } from './state'
import { hostLobby, joinLobby } from './lobbyNet'
import { startSolo } from './raceFlow'
import { go } from './nav'

/** The rival power last picked per track. */
const picked = new Map<string, number>()

export class EventPanel {
    readonly el = h('aside.event', { 'aria-label': 'Event' })
    track: TrackMeta | null = null
    private power = 100
    private pay = h('div.pay')
    private quoteSeq = 0
    private quoteTimer: ReturnType<typeof setTimeout> | undefined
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
        this.power = picked.get(t.id) ?? fairPower(t)
        const times = timePicker(store.time, setTime)
        const power = powerPicker(t, this.power, v => { this.power = v; picked.set(t.id, v); this.quote() })
        this.power = power.value()
        const best = me().trackRecords[t.id], open = store.lobbies.filter(l => l.trackId === t.id && l.state === 'open' && l.players.length < l.max && l.id !== store.myLobby?.id)
        this.raceBtn = h('button.btn.lg.hot.wide', { 'data-first': true, onclick: () => this.start() }, icon('flag'), 'Race')
        fill(this.el, head, close, h('div.ev-body',
            eventFacts(t),
            times.el,
            h('section', h('h3.t2.ev-label', 'Rivals'), power.el),
            h('div.ev-money', this.pay, h('p.ev-record', h('span.dim', 'Your record'), h('b', best ? fmtTime(best) : 'None yet'))),
            h('div.grow'),
            open.map(l => h('button.btn.soft.wide.join', { onclick: () => joinLobby(l.id) }, icon('users'), h('span', `Join ${l.hostName}`), h('span.dim', plural(l.players.length, 'player')))),
            this.raceBtn,
            h('button.btn.quiet.wide', { onclick: () => hostLobby(t.id, this.power, store.time) }, icon('users'), 'Play with friends')))
        this.quote(true)
    }

    private quote(now = false): void {
        clearTimeout(this.quoteTimer)
        this.quoteTimer = setTimeout(async () => {
            const seq = ++this.quoteSeq, t = this.track
            if (!t) return
            try {
                const q = await api.quote(t.id, this.power, store.time)
                if (seq !== this.quoteSeq) return
                fill(this.pay, q.payouts.slice(0, 3).map((n, i) => h('div', { class: i ? '' : 'win' }, h('span.dim', `${i + 1}${ordSuffix(i + 1)}`), h('b', fmtCash(n)))))
            } catch { /* the race itself still works */ }
        }, now ? 0 : 140)
    }
}
