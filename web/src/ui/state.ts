// What the server told us. Never computes game numbers itself.
import type { Catalog, CarDef, LobbyInfo, Me, OwnedCar, RaceTime, Tier, TrackMeta, Part, UpgradeSlot } from '../shared/types'
import type { AppSocket } from '../net/socket'
import type { Config } from '../net/api'
import { TRACKS, type TrackGeo } from '../shared/world'
import { applyRound, completePower } from '../shared/rounds'
import { storageGet, storageSet } from './dom'

type Key = 'me' | 'lobbies' | 'myLobby' | 'time'

export const store = {
    config: null as Config | null,
    me: null as Me | null,
    catalog: null as Catalog | null,
    lobbies: [] as LobbyInfo[],
    myLobby: null as LobbyInfo | null,
    socket: null as AppSocket | null,
    /** day or night on the map; the event you start uses the same */
    time: (storageGet('nitrorush.time') === 'night' ? 'night' : 'day') as RaceTime,
}

const listeners = new Map<Key, Set<() => void>>()
export function subscribe(key: Key, fn: () => void): () => void {
    let s = listeners.get(key)
    if (!s) listeners.set(key, s = new Set())
    s.add(fn)
    return () => { s.delete(fn) }
}
export function emit(key: Key): void { [...listeners.get(key) ?? []].forEach(f => { try { f() } catch (e) { console.error(e) } }) }

export function setMe(me: Me): void {
    if (store.catalog) applyRound(store.catalog, me.prestige)
    store.me = me
    emit('me')
}
export function setTime(t: RaceTime): void {
    if (store.time === t) return
    store.time = t
    storageSet('nitrorush.time', t)
    emit('time')
}

export const me = (): Me => store.me!
export const catalog = (): Catalog => store.catalog!
export const carDef = (id: string): CarDef | undefined => store.catalog?.cars.find(c => c.id === id)
export const owned = (id: string): OwnedCar | undefined => store.me?.cars.find(c => c.carId === id)
export const activeCar = (): OwnedCar => owned(me().activeCarId) ?? me().cars[0]
/** The part in a slot of the car in use. */
export const fittedPart = (slot: UpgradeSlot, car = activeCar()): Part => { const all = catalog().upgradeSlots.find(s => s.slot === slot)!.parts; return all.find(p => p.id === car.fitted[slot]) ?? all[0] }
/** What the parts on a car make of it together. */
export function buildName(car = activeCar()): string {
    const sum = (k: 'speed' | 'accel' | 'handling' | 'drift') => catalog().upgradeSlots.reduce((n, s) => n + (fittedPart(s.slot, car).tilt[k] ?? 0), 0)
    const [name, much] = ([['Top speed build', sum('speed') / .17], ['Launch build', sum('accel') / .25], ['Corner build', sum('handling') / .09], ['Drift build', sum('drift') / .27]] as [string, number][]).sort((a, b) => b[1] - a[1])[0]
    return much > .34 ? name : catalog().upgradeSlots.some(s => fittedPart(s.slot, car).grade) ? 'All-rounder' : 'Factory spec'
}
/** What you pay for a part when you trade in the one it replaces. */
export function tradePrice(slot: UpgradeSlot, id: string): number {
    const shop = activeCar().shop!
    return shop[id].price - shop[activeCar().fitted[slot]].sell
}
/** The slots where you can pay for something better right now. */
export const slotsInReach = (): UpgradeSlot[] => catalog().upgradeSlots.filter(s => !!bestBuy(s.slot)?.can).map(s => s.slot)

export interface Buy { slot: UpgradeSlot, part: Part, cost: number, gain: number, /** you have the cash */ can: boolean }
/** The best next part for the car in use, in one slot or in all of them: the biggest step you can pay for, else the cheapest one to save for. */
export function bestBuy(only?: UpgradeSlot): Buy | null {
    const car = activeCar(), shop = car.shop, all: Buy[] = []
    if (!shop) return null
    for (const s of catalog().upgradeSlots) if (!only || s.slot === only) {
        const now = fittedPart(s.slot).grade
        for (const part of s.parts) if (part.grade > now) {
            const cost = shop[part.id].owned ? 0 : tradePrice(s.slot, part.id)
            all.push({ slot: s.slot, part, cost, gain: shop[part.id].pr - car.pr, can: cost <= me().cash })
        }
    }
    const can = all.filter(b => b.can).sort((a, b) => b.gain - a.gain || a.cost - b.cost)
    return can[0] ?? all.sort((a, b) => a.cost - b.cost || b.gain - a.gain)[0] ?? null
}
/** The kinds of cars the server puts on the grid at this power (carsForPower in internal/game/ai.go). */
export const fieldFor = (power: number): CarDef[] => catalog().cars.filter(c => c.basePR <= power + 10 && power <= c.maxPR + 10)
export const trackMeta = (id: string): TrackMeta | undefined => store.catalog?.tracks.find(t => t.id === id)
export const trackGeo = (id: string): TrackGeo | undefined => TRACKS.find(t => t.id === id)
export const isUnlocked = (t: TrackMeta): boolean => !t.comingSoon && me().bestPR >= t.minPR

export type Difficulty = { label: string, note: string, level: number, power: number, beaten: boolean }
/** The events of a track, with how your car compares. They are fixed: after an upgrade the same rivals are easier. */
export function difficulties(t: TrackMeta): Difficulty[] {
    const own = activeCar().pr, done = me().beaten[t.id] ?? 0
    return t.levels.map((l, level) => {
        const d = l.power - own, best = l.name === 'Brutal'
        const note = d > 45 ? 'Far too fast for your car. Upgrade first.' : d > 12 ? 'Faster cars than yours. Drive the race of your life.'
            : d > -12 ? best ? 'Cars like yours, driven by the best.' : 'Cars like yours. You have to drive well.' : d > -40 ? 'Your car is faster than theirs.' : 'Your car has outgrown these rivals.'
        return { label: l.name, note, level, power: l.power, beaten: l.power <= done }
    })
}
/** The level to try next on a track: the hardest unbeaten one your car is a match for, else the first unbeaten one. Easy is for who picks it. */
export function nextLevel(t: TrackMeta): Difficulty {
    const all = difficulties(t).slice(1), todo = all.filter(d => !d.beaten), fits = (d: Difficulty) => d.power <= activeCar().pr + 5
    return todo.filter(fits).pop() ?? todo[0] ?? all.filter(fits).pop() ?? all[0]
}
export const fairPower = (t: TrackMeta): number => nextLevel(t).power

/** Won on Medium or harder in this round. */
export const isCompleted = (t: TrackMeta): boolean => (me().beaten[t.id] ?? 0) >= completePower(t)
/** Tracks won in this round, of all there are. */
export function roundProgress(): { won: number, all: number, next: number | null } {
    const tracks = catalog().tracks.filter(t => !t.comingSoon), first = Math.min(...tracks.map(t => t.rounds[me().prestige + 1]?.minPR ?? Infinity))
    return { won: tracks.filter(isCompleted).length, all: tracks.length, next: Number.isFinite(first) ? first : null }
}

/** One cup for every level of every map: how many you have won in this round. */
export const cups = (t: TrackMeta): number => t.comingSoon ? 0 : difficulties(t).filter(d => d.beaten).length
export function cupProgress(): { won: number, all: number } {
    const tracks = catalog().tracks.filter(t => !t.comingSoon)
    return { won: tracks.reduce((n, t) => n + cups(t), 0), all: tracks.reduce((n, t) => n + t.levels.length, 0) }
}

/** The event a player should do next: a map that is not won yet, then the rivals still unbeaten, then anything. */
export function suggestedTrack(): TrackMeta {
    const open = catalog().tracks.filter(isUnlocked).sort((a, b) => a.minPR - b.minPR)
    const todo = open.filter(t => !nextLevel(t).beaten).sort((a, b) => nextLevel(a).power - nextLevel(b).power)
    return open.find(t => !isCompleted(t)) ?? todo[0] ?? open[me().races % Math.max(1, open.length)] ?? catalog().tracks[0]
}

export const TIER_NAMES: Record<Tier, string> = { starter: 'Starter', low: 'Street', mid: 'Sport', high: 'Hyper', legend: 'Legend' }
export const TIERS: Tier[] = ['starter', 'low', 'mid', 'high', 'legend']
export const carName = (c: CarDef): string => `${c.maker} ${c.name}`
export const trackColor = (id: string): string => trackGeo(id)?.color ?? '#ff4b1f'
