// From a menu into the race and back: start call, loading screen, runRace, finish call, results.
import { api } from '../net/api'
import { GAME_SLUG, tellHub } from '../net/hub'
import type { GhostTime, RaceOutcome, RaceReward, RaceSetup, RaceTime } from '../shared/types'
import { last } from '../race/hud/last'
import type { FinishInfo } from '../race/hud/state'
import { h, sleep, svg } from './dom'
import { closeDialogs, toast } from './dialog'
import { TIPS } from './copy'
import { go } from './nav'
import { carDef, cups, me, setMe, store, trackColor, trackGeo, trackMeta } from './state'
import { settings, updateSettings } from './settings'
import { stage } from './stage/stage'
import { poster } from './art/posters'
import { routeArt } from './art/route'
import { icon } from './art/icons'

export interface Standing { id: string, name: string, isAI: boolean, timeMs: number | null, place: number }

/** Multiplayer standings may arrive before or after your own race ends. */
export class StandingsFeed {
    standings: Standing[] | null = null
    private subs = new Set<() => void>()
    set(s: Standing[]): void { this.standings = s; this.subs.forEach(f => f()) }
    on(f: () => void): () => void { this.subs.add(f); return () => { this.subs.delete(f) } }
}
/** `rival` is the best time of anybody else before this race, `best` your own, `cups` how many you had on this map. */
export interface ResultsArg { rival: GhostTime | null, best: number | null, cups: number, order: FinishInfo['results'] | null, setup: RaceSetup, outcome: RaceOutcome, reward: RaceReward | null, feed: StandingsFeed | null }

let racing = false
export const isRacing = (): boolean => racing

export async function startSolo(trackId: string, power: number, time: RaceTime, btn?: HTMLElement): Promise<void> {
    if (racing) return
    racing = true
    btn?.classList.add('busy')
    try { await race(await api.raceStart(trackId, power, time), null) } catch { /* toast shown */ } finally {
        racing = false
        btn?.classList.remove('busy')
    }
}

/** The server sent race.start to our lobby. */
export async function runMultiplayer(setup: RaceSetup): Promise<void> {
    if (racing) return
    racing = true
    const feed = new StandingsFeed()
    const off = store.socket!.on('race.results', m => feed.set((m.standings as Standing[]) ?? []))
    setTimeout(off, 20 * 60_000)
    try { await race(setup, feed) } finally { racing = false }
}

async function race(setup: RaceSetup, feed: StandingsFeed | null): Promise<void> {
    closeDialogs()
    const root = document.getElementById('race-root')!
    const loading = loadingScreen(setup)
    document.body.append(loading.el)
    const shown = performance.now()
    const engine = import('../race/index'), ghostly = api.ghosts(setup.trackId).catch(() => [])
    await sleep(320)
    stage().stop()
    document.body.classList.add('racing')
    last.results = null
    let outcome: RaceOutcome | null = null, found: GhostTime[] = []
    try {
        const { runRace, preloadRace } = await engine
        found = await ghostly
        const ghosts = settings.ghosts ? found.map(g => ({ id: 'ghost-' + g.playerId, name: g.name, timeMs: g.timeMs, mine: g.playerId === me().player.id, record: g.place === 1, carId: g.car.carId, cosmetics: g.car.cosmetics, data: g.data })) : []
        await preloadRace(setup, ghosts)
        // long enough to read the tip; multiplayer has a fixed start time
        if (setup.mode === 'solo') await sleep(Math.max(0, 1500 - (performance.now() - shown)))
        outcome = await runRace(root, setup, {
            socket: setup.mode === 'mp' ? store.socket : null, playerId: me().player.id, quality: settings.quality, ghosts, trackName: trackMeta(setup.trackId)?.name,
            levels: { sfx: settings.sfx, music: settings.music }, onLevels: updateSettings,
            onReady: () => requestAnimationFrame(() => requestAnimationFrame(loading.done)),
        })
    } catch (e) {
        console.error('race failed', e)
        toast('Something broke in the race. Your car and cash are safe.', 'error')
    }
    if (!outcome) { leave(root, loading.done); void go('map', {}, true); return }

    let reward: RaceReward | null = null
    const best = me().trackRecords[setup.trackId], record = outcome.finished && (!best || outcome.timeMs < best)
    try {
        reward = await api.raceFinish({
            raceId: setup.raceId, finished: outcome.finished, place: outcome.place, timeMs: Math.round(outcome.timeMs), bestLapMs: Math.round(outcome.bestLapMs),
            damage: outcome.damage, styleScore: Math.round(outcome.style?.score ?? 0), ghost: record ? outcome.ghost ?? undefined : undefined,
        })
    } catch { /* toast shown; the results say it was not confirmed */ }
    const gems = me().player.gems, had = cups(trackMeta(setup.trackId)!)
    try { setMe(await api.me()) } catch { /* keep the old state */ }
    await go('results', { setup, outcome, reward, feed, best: best ?? null, cups: had, order: last.results, rival: found.find(g => g.playerId !== me().player.id) ?? null } satisfies ResultsArg, true)
    leave(root, loading.done)
    if (reward?.starUp) tellHub({ type: 'star', game: GAME_SLUG, stars: reward.stars })
    if (reward?.bounty || me().player.gems !== gems) tellHub({ type: 'wallet', gems: me().player.gems })
}
function leave(root: HTMLElement, done: () => void): void {
    done()
    root.replaceChildren()
    document.body.classList.remove('racing')
    stage().start()
}

function loadingScreen(setup: RaceSetup): { el: HTMLElement, done: () => void } {
    const t = trackMeta(setup.trackId), first = me().races === 0
    const tip = first
        ? h('ul.load-keys', ([[['W', 'A', 'S', 'D'], 'to drive'], [['Shift'], 'for nitro'], [['Space'], 'to drift']] as [string[], string][]).map(([k, t]) => h('li', k.map(x => h('span.key', x)), t)))
        : h('p.load-tip.t1', TIPS[Math.floor(Math.random() * TIPS.length)])
    const grid = [setup.you, ...setup.opponents, ...setup.remotes].sort((a, b) => a.grid - b.grid)
    const el = h('div.loading', { class: setup.time, style: { '--track': trackColor(setup.trackId) }, role: 'status' },
        h('div.load-art', svg(poster(setup.trackId, setup.time))),
        // the grid as it stands on the road: two staggered rows, pole in front
        h('ol.load-grid', { 'aria-label': 'Starting grid' }, grid.map((r, i) => h('li', { class: r === setup.you ? 'me' : '', style: { '--i': String(i) } }, h('b.n', String(i + 1)), h('span', h('b', r === setup.you ? 'You' : r.name), h('span', `${carDef(r.car.carId)?.name ?? ''} ${r.car.pr}`))))),
        h('div.load-panel',
            h('div.load-route', svg(routeArt(trackGeo(setup.trackId), 100, 100, 8, 5))),
            h('div.load-name', h('p.t1', t?.district), h('h1.d1', t?.name ?? setup.trackId),
                h('p.load-meta', t?.type === 'circuit' ? `${setup.laps} laps` : 'Sprint', h('i'), setup.time === 'night' ? 'Night' : 'Day', h('i'), `Rivals PR ${setup.power}`,
                    setup.remotes.length ? [h('i'), icon('users'), `${setup.remotes.length + 1} players`] : null)),
            tip),
        h('div.load-bar', h('i')))
    let gone = false
    return { el, done: () => { if (gone) return; gone = true; el.classList.add('out'); setTimeout(() => el.remove(), 420) } }
}
