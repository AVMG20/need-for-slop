// Puts complete city buildings together from the storeys in the kit: street level, middle floors, roof and roof gear,
// fitted to the footprint and height of a building plot.
import type { Pool } from './pool'

export interface BuildingSpec {
    style: string
    x: number
    y: number
    z: number
    /** direction the front (+z of the asset) looks */
    ry: number
    /** plot size and wanted height; 0 = the size it was drawn at */
    w: number
    d: number
    h: number
    seed: number
}

/** Believable wall colours: warm stone, plaster and brick, a few cool ones. */
const PALETTE: Record<string, string[]> = {
    brick: ['#b9553d', '#a4492f', '#c97b52', '#8f4a3a', '#d19a6a', '#c4b49a', '#9c5b45', '#b76a4a'],
    balc: ['#f0dcb8', '#efc9a0', '#e8a884', '#f3e6cf', '#d8dcd2', '#e7b98a', '#c9d6d4', '#f2d2b6'],
    office: ['#d8cdb8', '#c9c2b4', '#b9bfbf', '#e2d6bf', '#a9a39a', '#cfae8e'],
    tower: ['#e6dcc6', '#cfd6d8', '#d9b893', '#c2b7a4', '#b7c4cb'],
}
const ACCENTS = ['#c8372b', '#2b6f5c', '#27507d', '#d98e2b', '#7d2d4c', '#3f7f8c', '#b5522f', '#4c5f3a']
const pick = <T,>(a: T[], r: number) => a[Math.floor(r * 0.9999 * a.length)]
const fr = (n: number) => { const v = Math.sin(n * 91.17 + 3.1) * 43758.5453; return v - Math.floor(v) }

export const STYLES = ['brick_a', 'brick_b', 'brick_c', 'balc_a', 'balc_b', 'office_a', 'office_b', 'tower_a', 'tower_b', 'tower_c']

export function stackBuilding(pool: Pool, b: BuildingSpec, tint?: string): { w: number, d: number, h: number } {
    const base = pool.asset(b.style + '_base'), mid = pool.asset(b.style + '_mid'), top = pool.asset(b.style + '_top')
    const fam = b.style.split('_')[0]
    const sx = b.w ? b.w / base.meta.w : 1, sz = b.d ? b.d / base.meta.d : 1
    const col = tint ?? pick(PALETTE[fam], fr(b.seed * 7 + 1)), acc = pick(ACCENTS, fr(b.seed * 13 + 2))
    const cos = Math.cos(b.ry), sin = Math.sin(b.ry)
    const put = (name: string, y: number, kx = 1, kz = 1, ox = 0, oz = 0, own = false) => pool.put(name, b.x + ox * cos + oz * sin, b.y + y, b.z - ox * sin + oz * cos,
        { ry: b.ry, s: own ? 1 : [sx * kx, 1, sz * kz], tint: col, accent: acc, seed: fr(b.seed + y * 0.013 + 0.5), base: y })
    put(b.style + '_base', 0)
    let y = base.meta.h
    const mh = mid.meta.h
    const n = Math.max(b.h < 8 ? 0 : 1, Math.round((b.h - y - (fam === 'tower' ? 6 : mh)) / mh))
    if (fam === 'tower') {
        // one or two setbacks on the tall ones
        const cut1 = n >= 4 ? Math.round(n * (0.45 + 0.2 * fr(b.seed + 4))) : 99, cut2 = n >= 7 ? cut1 + Math.max(1, Math.round((n - cut1) * 0.55)) : 99
        let k = 1
        for (let i = 0; i < n; i++) {
            if (i === cut1 || i === cut2) { put(b.style + '_step', y, k, k); k *= 0.8; y += 0.7 }
            put(b.style + '_mid', y, k, k)
            y += mh
        }
        put(b.style + '_top', y, k, k)
        return { w: base.meta.w * sx, d: base.meta.d * sz, h: y + top.size.y }
    }
    for (let i = 0; i < n; i++) { put(b.style + '_mid', y); y += mh }
    put(b.style + '_top', y)
    // gear on the free part of the roof
    const deck = y + top.meta.roof, W = base.meta.w * sx, D = base.meta.d * sz
    if (fam === 'brick') {
        put('roof_hut', deck, 1, 1, W * 0.22, -D * 0.2, true)
        if (fr(b.seed + 6) < 0.6) put('roof_tank', deck, 1, 1, -W * 0.27, -D * 0.12, true)
        else put('roof_garden', deck, 1, 1, -W * 0.18, D * 0.12, true)
        put('roof_ac', deck, 1, 1, W * 0.12, D * 0.22, true)
    } else if (fam === 'office') {
        put('roof_ac', deck, 1, 1, -W * 0.33, D * 0.2, true)
        put('roof_ac', deck, 1, 1, -W * 0.33, -D * 0.2, true)
        put(fr(b.seed + 8) < 0.5 ? 'roof_dishes' : 'roof_antenna', deck, 1, 1, W * 0.38, D * 0.32, true)
    } else {
        put('roof_ac', deck, 1, 1, W * 0.1, -D * 0.06, true)
        if (fr(b.seed + 8) < 0.6) put('roof_antenna', deck, 1, 1, -W * 0.15, 0, true)
    }
    return { w: W, d: D, h: deck + 4 }
}
