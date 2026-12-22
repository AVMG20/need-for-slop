// Lobbies over the WebSocket: keep the store in sync, host, join, leave, and hand over to the race.
import type { LobbyInfo, RaceSetup, RaceTime } from '../shared/types'
import { emit, store } from './state'
import { toast } from './dialog'
import { go, screen } from './nav'
import { isRacing, runMultiplayer } from './raceFlow'
import { sfx } from './sfx'

let waiting: ReturnType<typeof setTimeout> | null = null
const answered = (): boolean => { if (!waiting) return false; clearTimeout(waiting); waiting = null; return true }
function ask(msg: { t: string, [k: string]: unknown }): void {
    if (!store.socket?.connected) { toast('No connection to the lobby server yet. Try again in a moment.', 'error'); return }
    store.socket.send(msg)
    answered()
    waiting = setTimeout(() => { waiting = null; toast('The lobby server did not answer. Try again.', 'error') }, 6000)
}

export function installLobbies(): void {
    const s = store.socket!
    s.on('_open', () => s.send({ t: 'lobby.list' }))
    s.on('_close', () => { if (store.myLobby) toast('Connection lost. Reconnecting.', 'error') })
    s.on('lobbies', m => { store.lobbies = (m.lobbies as LobbyInfo[]) ?? []; emit('lobbies') })
    s.on('lobby', m => {
        const before = store.myLobby, l = (m.lobby as LobbyInfo | null) ?? null
        store.myLobby = l
        if (l && before?.id === l.id && l.players.length > before.players.length) sfx.good()
        emit('myLobby')
        if (l && answered() && screen()?.name !== 'lobby') void go('lobby')
    })
    s.on('error', m => { answered(); toast(String(m.message ?? 'That did not work'), 'error') })
    s.on('race.start', m => { if (store.myLobby && !isRacing()) void runMultiplayer(m.setup as RaceSetup) })
}

export const hostLobby = (trackId: string, power: number, time: RaceTime): void => ask({ t: 'lobby.create', trackId, power, time, ai: 7 })
export function joinLobby(id: string): void { if (store.myLobby?.id === id) void go('lobby'); else ask({ t: 'lobby.join', lobbyId: id }) }
export const setLobby = (patch: { trackId?: string, power?: number, time?: RaceTime, ai?: number }): void => { store.socket?.send({ t: 'lobby.set', ...patch }) }
export const setReady = (ready: boolean): void => { store.socket?.send({ t: 'lobby.ready', ready }) }
export const startLobby = (): void => { store.socket?.send({ t: 'lobby.start' }) }
export function leaveLobby(): void {
    store.socket?.send({ t: 'lobby.leave' })
    store.myLobby = null
    emit('myLobby')
    void go('map', {})
}
