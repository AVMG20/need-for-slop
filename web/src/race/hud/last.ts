// The finishing order of the last race, for the results screen after it. The HUD is the only one that hears about the rivals.
import type { FinishInfo } from './state'

export const last: { results: FinishInfo['results'] | null } = { results: null }
