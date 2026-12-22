// The menus: stage, bar, screens, input, socket and hub wiring.
import { h } from './dom'
import { buildBar, stepTab } from './bar'
import { dialogOpen, dismissTop } from './dialog'
import { installFocus } from './focus'
import { go, initNav, onNav, registerScreen, screen } from './nav'
import { me, setMe, store, subscribe } from './state'
import { isRacing } from './raceFlow'
import { installUiSounds, sfx } from './sfx'
import { onSettings, settings } from './settings'
import { Stage, setStage, stage } from './stage/stage'
import { resetThumbs } from './stage/thumbs'
import { dropGridView } from './stage/gridView'
import { dropMapView } from './map/mapView'
import { installLobbies } from './lobbyNet'
import { mapScreen } from './screens/map'
import { garageScreen } from './screens/garage'
import { dealershipScreen } from './screens/dealership'
import { lobbyScreen } from './screens/lobby'
import { resultsScreen } from './screens/results'
import { dropCarViews } from './screens/bench'
import { welcome } from './welcome'
import { GAME_SLUG, onHubHello, tellHub } from '../net/hub'
import { starMoment } from './starMoment'

export async function startApp(root: HTMLElement): Promise<void> {
    const canvas = root.appendChild(h('div', { id: 'stage', tabindex: -1 }))
    setStage(new Stage(canvas))
    initNav(root)
    registerScreen('map', mapScreen)
    registerScreen('garage', garageScreen)
    registerScreen('dealership', dealershipScreen)
    registerScreen('lobby', lobbyScreen)
    registerScreen('results', resultsScreen)
    onNav(name => { root.dataset.screen = name })
    installUiSounds(document.body)
    installFocus({
        enabled: () => !isRacing(),
        back() {
            if (dismissTop()) return
            const s = screen()
            if (!s || s.back?.()) return
            sfx.back()
            void go('map', {})
        },
        tab: step => { if (!dialogOpen()) stepTab(step) },
        look: (x, y) => { if (!dialogOpen()) screen()?.look?.(x, y) },
        rev: on => { if (!on || !dialogOpen()) screen()?.rev?.(on) },
        key: k => !dialogOpen() && !!screen()?.key?.(k),
    })

    let quality = settings.quality
    onSettings(() => {
        if (settings.quality === quality) return
        quality = settings.quality
        dropMapView(); dropCarViews(); dropGridView(); resetThumbs()
        stage().rebuild()
        const s = screen()?.name
        if (s) void go(s, {}, true)
    })

    root.append(buildBar())
    // a new title or gem balance goes both ways between the hub's bar and ours
    let title = me().player.title
    subscribe('me', () => { const t = me().player.title; if (t && t !== title) { title = t; tellHub({ type: 'title', title: t }) } })
    // buying or tuning a car can earn a star too; after a race the results screen shows it
    let stars = me().stars
    subscribe('me', () => {
        if (me().stars > stars && !isRacing()) { starMoment(me().stars); tellHub({ type: 'star', game: GAME_SLUG, stars: me().stars }) }
        stars = me().stars
    })
    onHubHello(gems => { if (store.me && store.me.player.gems !== gems) setMe({ ...store.me, player: { ...store.me.player, gems } }) })

    installLobbies()
    store.socket!.connect()

    if (me().races === 0) await welcome()
    else await go('map', {}, true)
}
