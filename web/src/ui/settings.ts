// Player settings, kept in localStorage when the sandbox allows it.
import { clamp, storageGet, storageSet } from './dom'

export interface Settings { quality: 'low' | 'high', sfx: number, music: number, ghosts: boolean }

const num = (key: string, d: number): number => {
    const v = storageGet(key)
    return v !== null && isFinite(Number(v)) ? clamp(Number(v), 0, 1) : d
}
export const settings: Settings = {
    quality: storageGet('nitrorush.quality') === 'low' ? 'low' : 'high',
    sfx: num('nitrorush.sfx', .8),
    music: num('nitrorush.music', .5),
    ghosts: storageGet('nitrorush.ghosts') !== 'false',
}
const listeners = new Set<() => void>()

export function updateSettings(patch: Partial<Settings>): void {
    Object.assign(settings, patch)
    for (const k of ['quality', 'sfx', 'music', 'ghosts'] as const) storageSet('nitrorush.' + k, String(settings[k]))
    listeners.forEach(f => f())
}
export function onSettings(f: () => void): () => void { listeners.add(f); return () => listeners.delete(f) }
