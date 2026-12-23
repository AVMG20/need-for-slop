// The paint of Solara Airfield on the race road: runway bars, numbers and centre line, yellow taxi lines, holding positions.
import { onField } from '../../shared/world'
import type { Track } from '../track'
import { Decal, type Decals } from './decals'

const WHITE = '#f0efe8', YELLOW = '#f0b428'

/** The part of the lap on the runway, as distances: it runs through the start line. */
export function runway(t: Track): { from: number, to: number, s(a: number): number } {
    const s = (a: number) => { const p = onField(a, 0); return t.project(p[0], p[1], -1).s }
    return { from: s(-310), to: s(318), s }
}

export function runwayPaint(t: Track, d: Decals) {
    const r = runway(t), bar = (a: number, len: number, lat: number, w: number) => d.add(t, Decal.Solid, r.s(a), r.s(a) + len, lat - w / 2, lat + w / 2, WHITE)
    for (let k = 0; k < 5; k++) for (const e of [-1, 1]) bar(-300, 26, e * (2.6 + k * 2.4), 1.5)
    for (const [k, cell] of ['n2', 'n7'].entries()) d.add(t, Decal.Atlas, r.s(-264), r.s(-264) + 13, k * 5 - 4.8, k * 5 - 0.2, WHITE, cell)
    for (const a of [-236, -205]) bar(a, 18, 0, 0.8)
    for (const a of [62, 100, 138, 176, 214, 252]) bar(a, 22, 0, 0.8)
    for (const e of [-1, 1]) { bar(72, 34, e * 7, 4); for (const a of [140, 210]) for (const k of [0, 1]) bar(a, 20, e * (5.4 + k * 2.6), 1.6) }
    // rubber where the wheels touch down
    for (let k = 0; k < 26; k++) { const h = (n: number) => Math.abs(Math.sin(k * 12.9 + n * 78.2) * 43758.5) % 1, s = r.s(-180 + h(1) * 330), lat = (h(2) < 0.5 ? -1 : 1) * (2.6 + h(3) * 3.4); d.add(t, Decal.Solid, s, s + 18 + h(4) * 40, lat - 0.2, lat + 0.2 + h(5) * 0.3, '#6a6d71') }
    // taxiways: a yellow line to follow, away from the apron
    const line = (from: number, to: number) => { for (let s = from; s < to; s += 30) d.add(t, Decal.Solid, s, Math.min(to, s + 30), -0.1, 0.1, YELLOW) }
    line(r.to + 6, r.from - 6)
    for (const s of [r.to + 95, r.from - 118]) for (const [k, type] of [[0, Decal.Solid], [0.6, Decal.Solid], [1.2, Decal.Zebra], [1.8, Decal.Zebra]] as const) { const hw = t.halfWidthAt(s) - 0.5; d.add(t, type, s + k, s + k + 0.3, -hw, hw, YELLOW) }
}
