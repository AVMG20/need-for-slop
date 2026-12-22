// What the server told us. Never computes game numbers itself.
import type { Catalog, CarDef, LobbyInfo, Me, OwnedCar, RaceTime, Tier, TrackMeta } from '../shared/types'
import type { AppSocket } from '../net/socket'
import type { Config } from '../net/api'
import { TRACKS, type TrackGeo } from '../shared/world'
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

export function setMe(me: Me): void { store.me = me; emit('me') }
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
export const trackMeta = (id: string): TrackMeta | undefined => store.catalog?.tracks.find(t => t.id === id)
export const trackGeo = (id: string): TrackGeo | undefined => TRACKS.find(t => t.id === id)
export const isUnlocked = (t: TrackMeta): boolean => !t.comingSoon && me().bestPR >= t.minPR

/** Selectable rival power for a track (catalog.power rules). */
export function powerRange(t: TrackMeta): { min: number, max: number, step: number } {
    const { step, aboveOwn } = catalog().power
    return { min: t.minPR, max: Math.max(t.minPR, Math.floor((activeCar().pr + aboveOwn) / step) * step), step }
}
/** A fair race: just under your own car. */
export function fairPower(t: TrackMeta): number {
    const r = powerRange(t)
    return Math.max(r.min, Math.min(r.max, r.min + Math.floor((activeCar().pr - r.min) / r.step) * r.step))
}

export type Difficulty = { label: string, note: string, level: 0 | 1 | 2 | 3 }
export function difficulty(power: number): Difficulty {
    const d = power - activeCar().pr
    if (d <= -20) return { label: 'Easy', note: 'Your car is a lot faster.', level: 0 }
    if (d <= 4) return { label: 'Even', note: 'Same pace. The better driver wins.', level: 1 }
    if (d <= 18) return { label: 'Hard', note: 'They are faster. Drive clean.', level: 2 }
    return { label: 'Brutal', note: 'You need slipstream, nitro and nerve.', level: 3 }
}

/** The event a player should do next: the newest unlocked one without a record, else the hardest unlocked. */
export function suggestedTrack(): TrackMeta {
    const open = catalog().tracks.filter(isUnlocked).sort((a, b) => a.minPR - b.minPR)
    return open.find(t => !me().trackRecords[t.id]) ?? open[(me().races ?? 0) % open.length] ?? catalog().tracks[0]
}

export const TIER_NAMES: Record<Tier, string> = { starter: 'Starter', low: 'Street', mid: 'Sport', high: 'Hyper', legend: 'Legend' }
export const TIERS: Tier[] = ['starter', 'low', 'mid', 'high', 'legend']
export const carName = (c: CarDef): string => `${c.maker} ${c.name}`
export const trackColor = (id: string): string => trackGeo(id)?.color ?? '#ff4b1f'
