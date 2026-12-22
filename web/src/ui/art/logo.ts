// Wordmark and app mark, drawn by us: heavy block letters with cut corners; the SLOP part melts over its baseline.
// The mark is an S that is also a winding road.

const S_ROAD = 'M47 17.500C43 12 36 10.500 30 11 20 12 15 17 16 23.500 17.500 32 46 31.500 47.500 41 48.500 48 42 53 32.500 53 25 53 19.500 50.500 16 46'
/** Square and full-bleed: whoever shows it rounds the corners. */
export const MARK = `<svg viewBox="0 0 64 64" aria-hidden="true"><path fill="#ff4b1f" d="M0 0h64v64H0z"/><path fill="none" stroke="#fff" stroke-width="14.500" stroke-linejoin="round" d="${S_ROAD}"/><path fill="none" stroke="#14171c" stroke-width="2.600" pathLength="100" stroke-dasharray="5.200 3.891" stroke-dashoffset="-1.950" d="${S_ROAD}"/></svg>`

// Letters are 20 wide, 40 tall, 7 px stems, cut corners instead of curves.
const L: Record<string, string> = {
    N: 'M0 0h7.500l5.500 17V0H20v40h-7.200L7 22v18H0z',
    E: 'M0 0h18v7H7v9.500h9v7H7V33h11v7H0z',
    D: 'M0 0h14l6 6v28l-6 6H0zM7 7v26h4.500L13 31.500v-23L11.500 7z',
    F: 'M0 0h18v7H7v10h9v7H7v16H0z',
    O: 'M5 0h10l5 5v30l-5 5H5l-5-5V5zM7 7v26h6V7z',
    R: 'M0 0h15l5 5v14l-3.500 3.500L20 40h-7.300L9.700 24H7v16H0zM7 7v10.500h6V7z',
    S: 'M5 0h10l5 5v8h-7V7H7v7l13 7v14l-5 5H5l-5-5v-8h7v6h6v-7.500L0 18V5z',
    L: 'M0 0h7v33h11v7H0z',
    P: 'M0 0h15l5 5v16l-5 5H7v14H0zM7 7v12h6V7z',
}
const W: Record<string, number> = { E: 18, F: 18, L: 18 }
/** Drips per letter: x, width, length below the baseline. */
const DRIP: Record<string, [number, number, number][]> = { S: [[5, 4.500, 9], [12, 3, 3]], L: [[7.500, 4.500, 6]], O: [[6, 5, 12]], P: [[0, 7, 7]] }

function word(text: string, x: number, drips = false): [markup: string, end: number] {
    let out = ''
    for (const ch of text) {
        // the drip starts inside the letter and ends round, a little wider than its neck
        const d = drips ? (DRIP[ch] ?? []).map(([a, w, n]) => `M${a} 37h${w}v${n}a${w / 2} ${w / 2} 0 0 1 ${-w} 0z`).join('') : ''
        out += `<g transform="translate(${x} 0)"><path d="${L[ch]}" fill-rule="evenodd"/>${d ? `<path d="${d}"/>` : ''}</g>`
        x += (W[ch] ?? 20) + 3
    }
    return [out, x - 3]
}
const NAME = 'role="img" aria-label="Need for Slop"'

/** One line, for the bar. */
export function wordmark(): string {
    const [need, a] = word('NEED', 0), [for_, b] = word('FOR', a + 10), [slop, c] = word('SLOP', b + 10, true)
    return `<svg viewBox="0 0 ${c} 52" ${NAME}><g fill="currentColor">${need}${for_}</g><g fill="var(--logo-2, #ff4b1f)">${slop}</g></svg>`
}
/** Two lines, SLOP large: boot screen, welcome, cover. */
export function wordmarkBig(): string {
    const [need, a] = word('NEED', 0), [for_, b] = word('FOR', a + 10), [slop, c] = word('SLOP', 0, true), k = b / c
    return `<svg viewBox="0 0 ${b} ${(46 + 53 * k).toFixed(1)}" ${NAME}><g fill="currentColor">${need}${for_}</g><g fill="var(--logo-2, #ff4b1f)" transform="translate(0 46) scale(${k.toFixed(4)})">${slop}</g></svg>`
}
