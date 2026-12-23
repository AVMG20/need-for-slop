// What the menus need to know about a race route: its line, and its features in plain words.
import type { TrackGeo } from '../shared/world'
import type { IconName } from './art/icons'

/** Dense [x, z, y] points of the race, in driving order. The world keeps tracks on the road network, already smooth. */
export function trackLine(geo: TrackGeo): [number, number, number][] {
    return geo.points.map(p => [p[0], p[1], p[2] ?? 0])
}

export interface Feature { icon: IconName, text: string }
export function features(geo: TrackGeo | undefined): Feature[] {
    if (!geo) return []
    const out: Feature[] = []
    const jumps = geo.jumps?.length ?? 0, cuts = geo.branches?.length ?? 0
    // a shortcut on piles is planked, whatever it drives like
    const jetty = (geo.branches ?? []).some(b => b.bridge)
    const loose = [...geo.sections ?? [], ...(geo.branches ?? []).filter(b => !b.bridge)].filter(s => s.surface === 'dirt' || s.surface === 'gravel')
    // the longest way up and the longest way down
    let lo = Infinity, hi = -Infinity, climb = 0, drop = 0
    for (const [, , y = 0] of geo.points) { lo = Math.min(lo, y); hi = Math.max(hi, y); climb = Math.max(climb, y - lo); drop = Math.max(drop, hi - y) }
    const widths = geo.points.map(p => p[3]).filter((w): w is number => Number.isFinite(w)), narrow = Math.min(geo.width, ...widths), wide = Math.max(geo.width, ...widths)
    if (jumps) out.push({ icon: 'jump', text: jumps === 1 ? 'A jump' : `${jumps} jumps` })
    if (cuts) out.push({ icon: 'branch', text: cuts === 1 ? 'A shortcut' : `${cuts} shortcuts` })
    if (loose.length) out.push({ icon: 'dirt', text: loose.some(s => s.surface === 'dirt') ? 'Dirt' : 'Gravel' })
    if (jetty) out.push({ icon: 'dirt', text: 'Timber jetty' })
    if (Math.max(climb, drop) > 45) out.push({ icon: 'climb', text: climb >= drop ? `${Math.round(climb)} m climb` : `${Math.round(drop)} m drop` })
    out.push({ icon: 'speed', text: wide > narrow * 1.8 ? `${Math.round(narrow)} to ${Math.round(wide)} m wide` : geo.width >= 17 ? 'Wide road' : geo.width <= 12.5 ? 'Narrow road' : 'Medium road' })
    return out.slice(0, 4)
}
