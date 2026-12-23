// What the race tells the HUD. OWNER: drive (types), the HUD itself (race/hud/index.ts) is the ui owner's.
// The session calls update() every frame and event() when something happens once; the HUD only draws.
import type { Track } from '../track'

export interface HudCar {
    id: string
    x: number
    z: number
    /** heading: forward = (-sin yaw, 0, -cos yaw) */
    yaw: number
    color: string
    kind: 'player' | 'rival' | 'friend' | 'police' | 'ghost'
    finished: boolean
}

export interface HudDamage {
    front: number, rear: number, left: number, right: number   // 0 = pristine .. 1 = wrecked
    engine: number                                              // 0 = healthy .. 1 = limp
    tyres: [number, number, number, number]                     // health fl, fr, rl, rr: 1 = ok, 0 = blown
}

export interface HudStanding {
    id: string
    name: string
    isPlayer: boolean
    finished: boolean
    /** time gap to the player's car (negative = ahead of the player); null = unknown */
    gapMs: number | null
    /** out of the race for a moment after a takedown */
    wrecked: boolean
    /** busted by the police, or left the race */
    out: boolean
}

export type StyleKind = 'drift' | 'air' | 'nearMiss' | 'takedown' | 'slipstream' | 'topSpeed' | 'launch' | 'smash' | 'cleanLap'

/** The combo that is running right now: grows while you keep doing things, banks when you stop. */
export interface HudCombo {
    /** what you are doing at this moment (null = between actions, timer running) */
    kind: StyleKind | null
    /** live amount for `kind`: drift meters, air seconds, slipstream seconds */
    amount: number
    /** points in the combo so far, before banking (multiplier included) */
    points: number
    multiplier: number      // 1..5
    timer: number           // 1 = just did something .. 0 = the combo banks
}

export interface HudPolice {
    heat: 0 | 1 | 2 | 3
    /** 0..1: how full the busted meter is; 1 = busted */
    busted: number
    /** police cars chasing you right now */
    chasing: number
    /** a roadblock ahead: distance in m and where its gap is (-1 = left edge of the road .. 1 = right edge) */
    roadblock: { distance: number, gap: number, spikes: boolean } | null
}

export interface HudState {
    phase: 'intro' | 'countdown' | 'race' | 'finished'
    speedKmh: number
    rpm: number
    rpm01: number           // rpm / redline
    gear: number            // -1 = R, 0 = N, 1..n
    nitro: number           // 0..1 tank
    nitroActive: boolean
    /** the car is being pulled along behind another one, 0..1 */
    slipstream: number
    /** sliding right now: signed angle in degrees (+ = nose to the left), 0 = gripping */
    driftDeg: number
    /** before GO: hold the revs inside `zone` when the light goes green for a perfect start. null once racing */
    launch: { rev: number, zone: [number, number] } | null
    place: number
    total: number
    lap: number             // 1-based current lap (clamped to laps)
    laps: number
    raceTimeMs: number      // 0 before GO
    lapTimesMs: number[]    // completed laps
    currentLapMs: number
    bestLapMs: number       // 0 = none yet
    distanceLeftM: number   // to the finish
    progress: number        // 0..1 of the whole race
    damage: HudDamage
    cars: HudCar[]          // rivals, friends and police, for the minimap
    standings: HudStanding[]   // ordered by position
    /** best times you race against: how far you are behind (+) or ahead (-) of each, right now */
    ghosts: { name: string, color: string, deltaMs: number }[]
    wrongWay: boolean
    combo: HudCombo | null
    /** banked style so far, 0..10000 (RaceOutcome.style.score) */
    style: number
    police: HudPolice
}

/** One-off things worth showing. */
export type HudEvent =
    /** a style action was completed; `text` is ready to print, `nitro` is how much of the tank it gave (0..1) */
    | { type: 'style', kind: StyleKind, text: string, points: number, nitro: number }
    /** the running combo was banked (or lost in a crash) */
    | { type: 'combo', points: number, multiplier: number, lost: boolean }
    /** you wrecked someone; the session shows it in slow motion */
    | { type: 'takedown', victim: string, police: boolean }
    /** place changed during the race: from 5 to 4 = you gained one */
    | { type: 'place', from: number, to: number }
    | { type: 'lap', lap: number, laps: number, lapMs: number, best: boolean, deltaMs: number }
    | { type: 'finalLap' }
    | { type: 'police', what: 'spotted' | 'interceptor' | 'roadblock' | 'spikes' | 'escaped' | 'wrecked' }
    | { type: 'busted' }
    | { type: 'tyreBlown', wheel: number }
    | { type: 'respawn' }
    | { type: 'rivalFinished', name: string, place: number }
    | { type: 'hosting' }

export interface HudOptions {
    track: Track
    trackName: string
    laps: number
    sprint: boolean
    mode: 'solo' | 'mp'
    night: boolean
    heat: 0 | 1 | 2 | 3
}

export interface FinishInfo {
    place: number
    total: number
    timeMs: number
    bestLapMs: number
    /** `timeMs: null` = still racing; `out` = busted or left */
    results: { name: string, place: number, timeMs: number | null, isPlayer: boolean, out: boolean }[]
    /** true while waiting for other racers / server standings */
    pending: boolean
    busted: boolean
    style: number
}

export interface AudioLevels { sfx: number, music: number }

export interface PauseHandlers {
    canRestart: boolean
    onResume(): void
    onRestart(): void
    onQuit(): void
    /** live volume sliders, 0..1 (the session applies and remembers them) */
    levels: AudioLevels
    onLevels(levels: AudioLevels): void
}

/** What race/hud/index.ts has to export as `class Hud implements RaceHud`, with `new Hud(container, opts: HudOptions)`. */
export interface RaceHud {
    update(s: HudState): void
    event(e: HudEvent): void
    /** 3, 2, 1, then 0 = GO */
    countdown(n: number): void
    /** plain messages; everything with an own look comes through event() */
    notify(text: string, kind?: 'info' | 'warn' | 'good' | 'record', ms?: number): void
    showIntro(title: string, subtitle: string): void
    hideIntro(): void
    showPause(h: PauseHandlers): void
    hidePause(): void
    /** may be called again while the screen is up, when more racers finish */
    showFinish(f: FinishInfo): void
    hideFinish(): void
    /** false during cinematic shots (takedown, finish orbit) */
    setVisible(v: boolean): void
    dispose(): void
}
