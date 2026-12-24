// Standalone harness for the race engine: http://localhost:5173/race.html (cars and stats from the dev server's catalog)
// track=<id> car=<id> stage=0..1 (upgrades) power=<pr of the field> ai=<n> laps=<n> seed=<n> time=day|night heat=0..3
// manual=1 (steps only through __race.advance(s), see tools/drive/shoot.mjs) skipintro=1 cam=chase|near|hood|bumper autodrive=1 speed=<x> quality=low|high
// ghosts=1 races the drives in localStorage 'dev.ghosts' (GhostInfo[]); window.__outcome.ghost is one of those after a race
// Multiplayer through the real server: mp=<name> (dev login) host=<players to wait for>, or mp=<name> to join the first
// open lobby; lag=<ms> delays every message, half on the way out and half on the way in.
import { api } from '../net/api'
import { WsSocket, type GameSocket, type Msg } from '../net/socket'
import { TRACKS } from '../shared/world'
import type { CarDef, CarStats, Catalog, RacerSpec, RaceSetup } from '../shared/types'
import { RaceAudio } from './audio/index'
import { runRace } from './index'

const app = document.getElementById('app')!
const q = new URLSearchParams(location.search)

function specFor(c: CarDef, t: number, id: string, name: string, grid: number, paint?: string, skill?: number): RacerSpec {
    const a = c.stockStats, b = c.maxStats
    const stats = Object.fromEntries(Object.entries(a).map(([k, v]) => [k, typeof v === 'number' ? v + (b[k as keyof CarStats] as number - v) * t : v])) as unknown as CarStats
    return { id, name, isAI: skill !== undefined, grid, skill, car: { carId: c.id, visual: c.visual, cosmetics: { ...c.defaultCosmetics, ...(paint ? { paint } : {}) }, stats, pr: Math.round(c.basePR + (c.maxPR - c.basePR) * t) } }
}

const NAMES = ['Marlowe', 'Rook', 'Juno', 'Vex', 'Dee', 'Tanaka', 'Rosa', 'Cruz']
const PAINTS = ['#d8402f', '#2f6fd8', '#e8b52a', '#3d9b5b', '#7a4bbf', '#e07b2c', '#2ba3a8', '#e9e6df']

export async function devSetup(p: URLSearchParams): Promise<RaceSetup> {
    const cat: Catalog = await (await fetch('/api/catalog')).json()
    const cars = cat.cars.filter(c => !c.comingSoon)
    const geo = TRACKS.find(t => t.id === p.get('track') && t.points.length > 2) ?? TRACKS[0]
    const num = (k: string, d: number) => Number(p.get(k) ?? d)
    const car = cars.find(c => c.id === p.get('car')) ?? cars[0]
    const stage = num('stage', 0), n = num('ai', 7), seed = num('seed', 7), night = p.get('time') === 'night'
    const power = num('power', Math.round(car.basePR + (car.maxPR - car.basePR) * stage))
    const fit = cars.filter(c => power >= c.basePR - 10 && power <= c.maxPR + 10)
    const field = fit.length ? fit : [car]
    return {
        raceId: 'dev-' + Date.now(), trackId: geo.id, laps: num('laps', cat.tracks.find(t => t.id === geo.id)?.laps ?? 1), power, mode: 'solo',
        time: night ? 'night' : 'day', heat: num('heat', night ? 1 : 0) as RaceSetup['heat'], seed, remotes: [],
        you: specFor(car, stage, 'me', 'You', n),
        opponents: Array.from({ length: n }, (_, i) => { const c = field[(i + seed) % field.length]; return specFor(c, Math.max(0, Math.min(1, (power - c.basePR) / (c.maxPR - c.basePR))), `ai-${i + 1}`, NAMES[(i + seed) % 8], i, PAINTS[(i * 3 + seed) % 8], 0.55 + 0.35 * (power - 100) / 400 + 0.04 * ((i % 3) - 1)) }),
    }
}

// record=<seconds>: with manual=1, renders the sound of the race into a buffer (see tools/drive/audio.mjs)
const record = Number(q.get('record') ?? '0')
if (record) {
    const ctx = new OfflineAudioContext(2, 44100 * record, 44100)
    RaceAudio.create = () => ctx
    ;(window as unknown as Record<string, unknown>).__offline = ctx
}

/** The real socket with a slow line in between. */
function slow(s: WsSocket, ms: number): GameSocket {
    // like a real connection: a bit of jitter, but messages stay in order
    let outAt = 0, inAt = 0
    const later = (at: number, f: () => void) => { const t = Math.max(at, performance.now() + ms / 2 + Math.random() * ms * 0.12); setTimeout(f, t - performance.now()); return t }
    return {
        send: m => { outAt = later(outAt, () => s.send(m)) },
        on: (t, h) => s.on(t, m => { inAt = later(inAt, () => h(m)) }),
        get clockOffset() { return s.clockOffset }, get connected() { return s.connected },
    }
}

async function joinRace(name: string): Promise<{ setup: RaceSetup, socket: GameSocket, id: string }> {
    const me = await api.devLogin(name), s = new WsSocket(), wait = Number(q.get('host') ?? '0')
    s.connect()
    const started = new Promise<RaceSetup>(r => s.on('race.start', m => r(m.setup as RaceSetup)))
    await new Promise<void>(r => { if (s.connected) r(); else s.on('_open', () => r()) })
    await new Promise(r => setTimeout(r, 1500))         // clock pings
    if (wait) {
        s.on('lobby', m => { const l = m.lobby as { players: unknown[], state: string } | null; if (l && l.state === 'open' && l.players.length >= wait) setTimeout(() => s.send({ t: 'lobby.start' }), 800) })
        const trackId = q.get('track') ?? 'harbor-loop', medium = (await api.catalog()).tracks!.find(t => t.id === trackId)!.rounds![0].levels![1].power
        s.send({ t: 'lobby.create', trackId, power: medium, time: q.get('time') ?? 'day', ai: Number(q.get('ai') ?? '3') })
    } else {
        let joined = false
        s.on('lobbies', m => { const l = (m.lobbies as { id: string, state: string }[]).find(x => x.state === 'open'); if (l && !joined) { joined = true; s.send({ t: 'lobby.join', lobbyId: l.id }) } })
        s.send({ t: 'lobby.list' } as Msg)
    }
    const setup = await started
    if (q.get('heat')) setup.heat = Number(q.get('heat')) as RaceSetup['heat']         // the server rolls it
    if (q.get('laps')) setup.laps = Number(q.get('laps'))
    const lag = Number(q.get('lag') ?? '0')
    return { setup, socket: lag ? slow(s, lag) : s, id: me.player.id }
}

for (;;) {
    const mp = q.get('mp') ? await joinRace(q.get('mp')!) : null
    const setup = mp?.setup ?? await devSetup(q)
    const outcome = await runRace(app, setup, {
        socket: mp?.socket ?? null, playerId: mp?.id ?? 'me', quality: q.get('quality') === 'low' ? 'low' : 'high', autodrive: q.get('autodrive') === '1',
        ghosts: q.get('ghosts') === '1' ? JSON.parse(localStorage.getItem('dev.ghosts') ?? '[]') : [],
        debug: { skipIntro: q.get('skipintro') === '1', camera: q.get('cam') ?? undefined, speed: Number(q.get('speed') ?? '1'), manual: q.get('manual') === '1' },
    })
    console.log('[race outcome]', JSON.stringify(outcome))
    ;(window as unknown as Record<string, unknown>).__outcome = outcome
    const again = document.createElement('button')
    again.textContent = `P${outcome.place}/${outcome.totalRacers} ${(outcome.timeMs / 1000).toFixed(2)} s, again?`
    again.style.cssText = 'position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);padding:16px 28px;font:600 18px system-ui;background:#ff4b1f;color:#fff;border:0;border-radius:6px;cursor:pointer'
    app.appendChild(again)
    await new Promise<void>(r => again.addEventListener('click', () => { again.remove(); r() }))
}
