// The lobby: everybody's car on the start grid, the event on the right, one button to go.
import type { LobbyInfo } from '../../shared/types'
import { fill, h, plural, rem } from '../dom'
import { icon } from '../art/icons'
import { pr, slider } from '../kit'
import { go, type Screen } from '../nav'
import { carDef, fairPower, isUnlocked, catalog, me, owned, store, subscribe } from '../state'
import { leaveLobby, setLobby, setReady, startLobby } from '../lobbyNet'
import { eventHeader, leaderboard, powerPicker, timePicker } from '../event'
import { trackMeta } from '../state'
import { gridView } from '../stage/gridView'
import { stage } from '../stage/stage'
import { sfx } from '../sfx'

export function lobbyScreen(): Screen {
    const view = gridView()
    const labels = Array.from({ length: 6 }, () => h('div.grid-label'))
    const side = h('aside.event.open.lobby-side')
    const el = h('section.lobby',
        h('div.lobby-title', h('h1.d4', 'Lobby'), h('p', { 'data-sub': true })),
        h('div.grid-labels', labels), side)
    let board: { key: string, el: HTMLElement } | null = null
    let sig = '', send: ReturnType<typeof setTimeout> | undefined

    const place = () => labels.forEach((l, i) => {
        const a = view.anchor(i)
        l.style.transform = `translate(${a.x.toFixed(1)}px, ${a.y.toFixed(1)}px) translate(-50%, -100%)`
    })

    function render(): void {
        const l = store.myLobby
        if (!l) return
        const my = me().player.id, host = l.hostId === my, mine = l.players.find(p => p.id === my), t = trackMeta(l.trackId)!
        el.querySelector('[data-sub]')!.textContent = host ? 'You are the host. Friends can join from their map.' : `Hosted by ${l.hostName}`
        labels.forEach((box, i) => {
            const p = l.players[i]
            box.className = 'grid-label' + (p ? p.id === my ? ' me' : '' : ' free') + (p?.ready || p?.id === l.hostId ? ' ready' : '')
            fill(box, p ? [h('div.gl-name', p.id === l.hostId ? icon('crown') : p.ready ? icon('check') : null, h('b', p.name), pr(p.pr)), h('span.gl-state', p.id === l.hostId ? carDef(p.carId)?.name : p.ready ? 'Ready' : 'Not ready')]
                : i < l.max ? h('span', 'Open spot') : null)
        })
        void view.setCars(l.players.map(p => {
            const d = carDef(p.carId)
            if (!d) return null
            const cos = p.id === my ? owned(p.carId)?.cosmetics : p.cosmetics
            return { carId: d.id, visual: d.visual, cosmetics: cos ?? d.defaultCosmetics }
        }), l.time)

        // the side only changes with the event itself, so the host's slider is not rebuilt while dragging
        const next = JSON.stringify([l.trackId, l.time, l.ai, host, l.state, l.players.length, l.players.map(p => p.ready), host ? '' : l.power])
        if (next === sig) return
        sig = next
        const waitingFor = l.players.filter(p => !p.ready && p.id !== l.hostId).length
        const key = `${l.trackId} ${me().races}`
        if (board?.key !== key) board = { key, el: leaderboard(l.trackId) }
        fill(side, eventHeader(t, l.time),
            h('div.ev-body', host ? hostControls(l) : guestFacts(l), board.el),
            h('div.ev-foot',
                l.state === 'racing' ? h('p.ev-lock', icon('flag'), h('span', h('b.t1', 'They are racing'), h('span.dim', 'You are in the next one.')))
                    : host
                        ? [waitingFor ? h('p.dim.center', `Waiting for ${plural(waitingFor, 'player')}. You can also just start.`) : null, h('button.btn.lg.hot.wide', { 'data-first': true, onclick: startLobby }, icon('flag'), 'Start race')]
                        : h('button.btn.lg.wide', { class: mine?.ready ? 'soft' : 'hot', 'data-first': true, 'data-sfx': 'none', onclick: () => { setReady(!mine?.ready); if (mine?.ready) sfx.back(); else sfx.good() } }, mine?.ready ? [icon('check'), 'Ready'] : 'Ready up'),
                h('div.split', h('button.btn.quiet', { onclick: () => void go('garage') }, icon('garage'), 'Garage'), h('button.btn.quiet', { 'data-sfx': 'back', onclick: leaveLobby }, icon('exit'), 'Leave'))))
        requestAnimationFrame(() => stage().setInsets({ top: 64, right: side.offsetWidth + rem(), bottom: 0 }))
    }
    function hostControls(l: LobbyInfo): Node[] {
        const tracks = catalog().tracks.filter(isUnlocked), i = tracks.findIndex(t => t.id === l.trackId), t = tracks[i] ?? trackMeta(l.trackId)!
        const step = (d: number) => { const n = tracks[(i + d + tracks.length) % tracks.length]; setLobby({ trackId: n.id, power: fairPower(n) }) }
        const later = (patch: Parameters<typeof setLobby>[0]) => { clearTimeout(send); send = setTimeout(() => setLobby(patch), 220) }
        const aiText = h('b', aiLabel(l.ai))
        const times = timePicker(l.time, time => setLobby({ time }))
        return [
            tracks.length > 1 ? h('div.split.tracks', h('button.btn.soft', { 'aria-label': 'Previous track', onclick: () => step(-1) }, icon('back')), h('span.t2', `Track ${i + 1} of ${tracks.length}`), h('button.btn.soft', { 'aria-label': 'Next track', onclick: () => step(1) }, icon('next'))) : h('i'),
            times.el,
            powerPicker(t, l.power, v => later({ power: v })).el,
            h('section.ai', h('h3.t2.ev-label', 'Fill the grid with rivals', aiText), slider({ min: 0, max: 7, step: 1, value: l.ai, label: 'Computer rivals', onInput: v => { aiText.textContent = aiLabel(v); later({ ai: v }) } })),
        ]
    }
    const aiLabel = (n: number): string => n === 0 ? 'Only players' : `Up to ${n}`
    const guestFacts = (l: LobbyInfo): Node => h('ul.fitted',
        h('li', h('span.dim', 'When'), icon(l.time === 'night' ? 'moon' : 'sun'), h('b', l.time === 'night' ? 'Night, maybe police' : 'Day')),
        h('li', h('span.dim', 'Rival power'), pr(l.power)), h('li', h('span.dim', 'Computer rivals'), h('b', aiLabel(l.ai))),
        h('li', h('span.dim', 'Players'), h('b', `${l.players.length} of ${l.max}`)))

    const offs = [subscribe('myLobby', render), subscribe('me', render)]
    return {
        name: 'lobby', el,
        enter() { view.lobby(place); stage().show(view); render(); stage().setInsets({ top: 64, right: side.offsetWidth + rem(), bottom: 0 }, true) },
        back() { void go('map', {}); return true },
        look: x => view.drag(x * 900),
        destroy() { offs.forEach(f => f()); clearTimeout(send) },
    }
}
