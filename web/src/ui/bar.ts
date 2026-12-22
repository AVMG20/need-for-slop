// The bar on top: where you are, what you have.
import { countUp, fmtCash, fmtNum, h, plural, svg } from './dom'
import { icon, type IconName } from './art/icons'
import { wordmark } from './art/logo'
import { go, onNav, screen, type ScreenName } from './nav'
import { catalog, me, store, subscribe } from './state'
import { openGemShop } from './gemshop'
import { openSettings } from './settingsDialog'
import { openDialog } from './dialog'
import { plusGems } from './copy'

export const TABS: { id: ScreenName, name: string, icon: IconName }[] = [
    { id: 'map', name: 'Map', icon: 'map' }, { id: 'garage', name: 'Garage', icon: 'garage' }, { id: 'dealership', name: 'Dealership', icon: 'dealer' },
]
export function stepTab(step: 1 | -1): void {
    const i = TABS.findIndex(t => t.id === screen()?.name)
    if (i >= 0) void go(TABS[(i + step + TABS.length) % TABS.length].id)
}

export function buildBar(): HTMLElement {
    const tabs = TABS.map(t => h('button', { onclick: () => void go(t.id), dataset: { tab: t.id } }, icon(t.icon), h('span', t.name)))
    const cashEl = h('b', fmtCash(me().cash)), gemEl = h('b', fmtNum(me().player.gems)), stars = h('span.stars'), boost = h('span.tag.money.boost')
    const lobbyBtn = h('button.btn.hot.sm.lobby-chip', { onclick: () => void go('lobby') })
    const el = h('header.bar',
        h('button.logo', { 'aria-label': 'Need for Slop, to the map', onclick: () => void go('map') }, svg(wordmark())),
        h('nav', { 'aria-label': 'Main' }, tabs),
        lobbyBtn,
        h('div.wallet',
            boost,
            h('span.w.money', { title: 'Cash' }, cashEl),
            h('button.w.gems', { title: 'Gems: open the gem shop', onclick: () => openGemShop() }, icon('gem'), gemEl),
            h('button.w.rank', { title: 'Star level', onclick: openStars }, stars),
            h('button.w.set', { 'aria-label': 'Settings', onclick: openSettings }, icon('gear'))))

    let shown = me().cash, stop = () => {}
    const render = () => {
        const m = me()
        if (m.cash !== shown) { stop(); stop = countUp(cashEl, shown, m.cash, 700, fmtCash); shown = m.cash }
        gemEl.textContent = fmtNum(m.player.gems)
        stars.replaceChildren(...catalog().stars.map((_, i) => icon('star', i < m.stars ? 'on' : '')))
        boost.style.display = m.boostRacesLeft ? '' : 'none'
        boost.textContent = `2x cash, ${plural(m.boostRacesLeft, 'race')}`
        const l = store.myLobby
        lobbyBtn.style.display = l && screen()?.name !== 'lobby' ? '' : 'none'
        if (l) lobbyBtn.replaceChildren(icon('users'), `Back to lobby ${l.players.length}/${l.max}`)
    }
    subscribe('me', render)
    subscribe('myLobby', render)
    onNav(name => {
        tabs.forEach(b => { if (b.dataset.tab === name) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current') })
        render()
    })
    render()
    return el
}

function openStars(): void {
    const have = me().stars
    openDialog({
        title: 'Star level', cls: 'stars-dialog',
        body: [
            h('ol.star-list', catalog().stars.map((s, i) => h('li', { class: i < have ? 'done' : i === have ? 'next' : '' },
                icon(i < have ? 'check' : 'star'), h('div', h('b.t1', s.name), h('span.small.dim', s.description))))),
            h('p.small.dim', plusGems),
        ],
    })
}
