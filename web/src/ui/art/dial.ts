// The round instrument: a ring of blocks that light up. The rev counter in the race and the power rating in the workshop.

/** Degrees, clockwise from the bottom left to the bottom right. */
const FROM = 135, SWEEP = 270
export const polar = (r: number, at: number): [number, number] => { const a = (FROM + SWEEP * at) * Math.PI / 180; return [100 + Math.cos(a) * r, 100 + Math.sin(a) * r] }
const xy = (r: number, at: number): string => polar(r, at).map(n => n.toFixed(2)).join(' ')
/** A stroke along the ring, from `a` to `b` (0..1). */
export const arc = (r: number, a: number, b: number): string => `M${xy(r, a)}A${r} ${r} 0 ${(b - a) * SWEEP > 180 ? 1 : 0} 1 ${xy(r, b)}`

/** `n` blocks between two radii in a 200 x 200 box, with a gap of `gap` (share of a block). */
export function blocks(n: number, inner: number, outer: number, gap = .3): string[] {
    return Array.from({ length: n }, (_, i) => {
        const a = i / n, b = (i + 1 - gap) / n
        return `M${xy(inner, a)}L${xy(outer, a)}A${outer} ${outer} 0 0 1 ${xy(outer, b)}L${xy(inner, b)}A${inner} ${inner} 0 0 0 ${xy(inner, a)}z`
    })
}
