// The shape of a race as a small drawing: road line, start, finish and what waits on the way.
import type { TrackGeo } from '../../shared/world'
import { trackLine } from '../route'

/** `w` x `h` viewBox; the line keeps the map's orientation (north up). */
export function routeArt(geo: TrackGeo | undefined, w = 100, h = 100, pad = 9, stroke = 5): string {
    const pts = geo ? trackLine(geo) : []
    if (pts.length < 2) return `<svg viewBox="0 0 ${w} ${h}" aria-hidden="true"></svg>`
    const xs = pts.map(p => p[0]), zs = pts.map(p => p[1])
    const x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs)
    const s = Math.min((w - pad * 2) / Math.max(1, x1 - x0), (h - pad * 2) / Math.max(1, z1 - z0))
    const X = (x: number) => (w / 2 + (x - (x0 + x1) / 2) * s).toFixed(1), Y = (z: number) => (h / 2 + (z - (z0 + z1) / 2) * s).toFixed(1)
    const step = Math.max(1, Math.floor(pts.length / 160))
    const d = pts.filter((_, i) => i % step === 0 || i === pts.length - 1).map((p, i) => `${i ? 'L' : 'M'}${X(p[0])} ${Y(p[1])}`).join('') + (geo!.closed ? 'z' : '')
    const a = pts[0], b = pts[pts.length - 1]
    return `<svg class="route" viewBox="0 0 ${w} ${h}" aria-hidden="true"><path class="r-line" pathLength="1" d="${d}" fill="none" stroke="currentColor" stroke-width="${stroke}" stroke-linejoin="round" stroke-linecap="round"/>` +
        `<circle cx="${X(a[0])}" cy="${Y(a[1])}" r="${stroke * .95}" fill="var(--start, #14171c)" stroke="currentColor" stroke-width="${stroke * .42}"/>` +
        (geo!.closed ? '' : `<path fill="var(--start, #14171c)" stroke="currentColor" stroke-width="${stroke * .42}" d="M${+X(b[0]) - stroke * .9} ${+Y(b[1]) - stroke * .9}h${stroke * 1.8}v${stroke * 1.8}h${-stroke * 1.8}z"/>`) + '</svg>'
}
