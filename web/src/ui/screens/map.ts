// Home: Solara Bay on the table. Pick an event, or take the next race with one click.
import { fill, fmtCash, h, plural, rem, svg } from '../dom'
import { icon } from '../art/icons'
import { routeArt } from '../art/route'
import { api } from '../../net/api'
import { cupName, seg } from '../kit'
import { cup } from '../art/posters'
import type { Screen } from '../nav'
import { catalog, isUnlocked, me, nextLevel, setTime, store, subscribe, suggestedTrack, trackColor, trackGeo, trackMeta } from '../state'
import { sfx } from '../sfx'
import { EventPanel } from '../eventPanel'
import { mapView } from '../map/mapView'
import { Pins } from '../map/pins'
import { stage } from '../stage/stage'
import { startSolo } from '../raceFlow'
import { joinLobby } from '../lobbyNet'
import { roundCard } from '../prestige'

export interface MapArg { track?: string }

export function mapScreen(arg?: unknown): Screen {
    const a = (arg ?? {}) as MapArg
    const view = mapView()
    const panel = new EventPanel(() => close(), id => open(id))
    const pins = new Pins(view, id => open(id))
    const round = roundCard(id => open(id))
    const card = h('div.next-race'), lobbies = h('div.open-lobbies')
    const time = seg([{ id: 'day', label: 'Day', icon: 'sun' }, { id: 'night', label: 'Night', icon: 'moon' }], store.time, t => setTime(t), 'time')
    const zoom = h('div.zoom', h('button.btn.sq', { 'aria-label': 'Zoom in', onclick: () => view.zoomBy(1.5) }, icon('plus')), h('button.btn.sq', { 'aria-label': 'Zoom out', onclick: () => view.zoomBy(1 / 1.5) }, icon('minus')), h('button.btn.sq', { 'aria-label': 'Show the whole map', onclick: () => close(true) }, icon('focus')))
    const el = h('section.map', pins.el, h('div.map-left', lobbies, card, round.el), h('div.map-tools', time, zoom), panel.el)

    const free = () => {
        const i = stage().getInsets(), r = rem()
        // pins live inside the section, which starts under the bar
        return { left: 0, right: stage().width - (panel.track ? i.right : 0), top: 4 * r, bottom: stage().height - r }
    }
    const routes = () => view.routes.set(new Set(catalog().tracks.filter(isUnlocked).map(t => t.id)), panel.track?.id ?? null)

    function open(id: string): void {
        if (panel.track?.id === id) return
        const was = !!panel.track
        panel.open(id)
        if (!was) sfx.slide()
        el.classList.add('with-panel')
        stage().setInsets({ top: 4 * rem(), right: panel.el.offsetWidth + rem() })
        pins.select(id)
        routes()
        view.focus(id, trackGeo(id)!.pin)
        if (document.documentElement.dataset.input === 'keys') (panel.el.querySelector<HTMLElement>('[data-first]') ?? panel.el.querySelector<HTMLElement>('button'))?.focus({ preventScroll: true })
        stage().invalidate()
    }
    function close(home = true): void {
        panel.close()
        el.classList.remove('with-panel')
        stage().setInsets({ top: 4 * rem() })
        pins.select(null)
        routes()
        if (home) view.home()
        stage().invalidate()
    }

    /** The next race, ready to go: the level that is worth a new cup. */
    function drawCard(): void {
        const t = suggestedTrack(), level = nextLevel(t), power = level.power, pay = h('b')
        const btn = h('button.btn.lg.hot', { 'data-first': true, onclick: () => void startSolo(t.id, power, store.time, btn) }, icon('flag'), 'Race')
        fill(card,
            h('button.next-info', { onclick: () => open(t.id), style: { '--track': trackColor(t.id) }, 'aria-label': `${t.name}, details` },
                h('span.next-route', svg(routeArt(trackGeo(t.id), 60, 60, 7, 5))),
                h('span', h('span.small.dim', !me().races ? 'Your first race' : `Next race, ${level.label}`), h('b.d4', t.name),
                    h('span.next-win', h('span', 'Win ', pay), level.beaten ? null : h('span', svg(cup(level.level, true)), cupName(level.level))))), btn)
        api.quote(t.id, power, store.time).then(q => { pay.textContent = fmtCash(q.payouts[0]) }, () => {})
    }
    function drawLobbies(): void {
        const list = store.lobbies.filter(l => l.state === 'open' && l.id !== store.myLobby?.id && l.players.length < l.max).slice(0, 3)
        fill(lobbies, list.map(l => h('button.lobby-row', { onclick: () => joinLobby(l.id) }, icon('users'),
            h('span', h('b', `${l.hostName}'s lobby`), h('span.small.dim', `${trackMeta(l.trackId)?.name ?? ''}, ${l.time === 'night' ? 'night' : 'day'}, ${plural(l.players.length, 'player')}`)), h('span.tag.hot', 'Join'))))
    }
    const refresh = () => { routes(); pins.refresh(); drawCard(); round.draw(); panel.refresh(); stage().invalidate() }
    const offs = [
        subscribe('me', refresh),
        subscribe('lobbies', () => { drawLobbies(); pins.refresh(); panel.refresh(); stage().invalidate() }),
        subscribe('time', () => { time.set(store.time); el.classList.toggle('night', store.time === 'night'); view.setTime(store.time); drawCard(); panel.refresh() }),
    ]
    return {
        name: 'map', el,
        enter() {
            view.onMove = () => pins.place(free())
            view.onTap = () => { if (panel.track) close() }
            view.setTime(store.time, true)
            el.classList.toggle('night', store.time === 'night')
            stage().show(view)
            drawCard(); drawLobbies(); routes()
            stage().setInsets({ top: 4 * rem() }, true)
            if (a.track && trackMeta(a.track)) open(a.track); else view.home()
        },
        back() { if (panel.track) { sfx.back(); close() } return true },
        look: (x, y) => view.look(x, y),
        key(k) {
            if (k === '+' || k === '=') view.zoomBy(1.4); else if (k === '-') view.zoomBy(1 / 1.4); else if (k === 'n' || k === 'N') setTime(store.time === 'day' ? 'night' : 'day'); else return false
            return true
        },
        destroy() { offs.forEach(f => f()); view.onMove = () => {}; view.onTap = () => {} },
    }
}
