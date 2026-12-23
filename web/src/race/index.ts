// Public API of the race engine; the UI only imports from this file.
import type { RaceOutcome, RaceSetup } from '../shared/types'
import type { GameSocket } from '../net/socket'
import { preload } from './assets'
import type { AudioLevels } from './hud/state'
import type { GhostInfo } from './ghost'
import { RaceSession } from './session'

export type { AudioLevels } from './hud/state'
export type { GhostInfo } from './ghost'

export interface RaceOptions {
    /** Multiplayer only: the shared socket (already connected). null for solo. */
    socket: GameSocket | null
    /** The local player's id (to tell remote messages apart). */
    playerId: string
    quality: 'low' | 'high'
    /** Shown on the grid; default is made from the track id. */
    trackName?: string
    /** Best times to race against, as see-through cars. */
    ghosts?: GhostInfo[]
    /** Volumes 0..1. Left out: the race remembers its own. */
    levels?: AudioLevels
    /** The player changed them in the pause menu. */
    onLevels?: (levels: AudioLevels) => void
    /** Called when the player quits from the pause menu (the promise still resolves with finished=false). */
    onQuit?: () => void
    /** The world is built and the first frame is about to be drawn: time to take the loading screen away. */
    onReady?: () => void
    /** Dev harness only: an AI drives the player's car. */
    autodrive?: boolean
    /** Dev harness only: state on window.__dbg / __race; `manual` = nothing moves until __race.advance(seconds). */
    debug?: { skipIntro?: boolean, camera?: string, speed?: number, manual?: boolean }
}

/** Loads what a race needs ahead of time (car models, world assets), e.g. while the event panel is open. Cached. */
export async function preloadRace(setup: RaceSetup, ghosts: GhostInfo[] = []): Promise<void> { await preload(setup, ghosts.map(g => g.carId)) }

/**
 * Takes over `container` (full screen), runs grid -> countdown -> race -> finish, then resolves.
 * Every GPU resource and listener is gone before it resolves.
 */
export async function runRace(container: HTMLElement, setup: RaceSetup, opts: RaceOptions): Promise<RaceOutcome> {
    await preloadRace(setup, opts.ghosts)
    const session = new RaceSession(container, setup, opts)
    try {
        await session.load()
        opts.onReady?.()
        return await session.run()
    } finally {
        session.dispose()
    }
}
