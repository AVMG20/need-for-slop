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
    const loose = [...geo.sections ?? [], ...geo.branches ?? []].filter(s => s.surface === 'dirt' || s.surface === 'gravel')
    const ys = geo.points.map(p => p[2] ?? 0), climb = Math.max(...ys) - Math.min(...ys)
    const width = geo.width
    if (jumps) out.push({ icon: 'jump', text: jumps === 1 ? 'A jump' : `${jumps} jumps` })
    if (cuts) out.push({ icon: 'branch', text: cuts === 1 ? 'A shortcut' : `${cuts} shortcuts` })
    if (loose.length) out.push({ icon: 'dirt', text: loose.some(s => s.surface === 'dirt') ? 'Dirt' : 'Gravel' })
    if (climb > 45) out.push({ icon: 'climb', text: `${Math.round(climb)} m climb` })
    out.push({ icon: 'speed', text: width >= 17 ? 'Wide road' : width <= 12.5 ? 'Narrow road' : 'Medium road' })
    return out.slice(0, 4)
}
