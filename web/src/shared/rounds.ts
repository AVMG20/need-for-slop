// A track asks for a faster car, and has faster rivals, after every prestige. The catalog has all rounds; this puts the one
// a player is in on the tracks themselves.
import type { Catalog, TrackMeta } from './types'

export function applyRound(cat: Catalog, prestige: number): void {
    for (const t of cat.tracks) Object.assign(t, t.rounds[Math.min(prestige, t.rounds.length - 1)])
}
/** The rival power that counts as having won a track: Medium. */
export const completePower = (t: TrackMeta): number => t.levels?.[1]?.power ?? Infinity
