// Drawings of upgrade parts and styling options. 64 px grid, flat, three tones:
// currentColor for the body, --b for the lit side, --a for the accent.
import type { CosmeticSlot, UpgradeSlot } from '../../shared/types'

const A = 'fill="var(--a, #ff4b1f)"'
const B = 'fill="var(--b, #b9b6ad)"'
const K = 'fill="currentColor"'
const W = 'fill="var(--w, #f6f3ec)"'
const box = (body: string, vb = '0 0 64 64') => `<svg viewBox="${vb}" aria-hidden="true">${body}</svg>`
const circ = (x: number, y: number, r: number, a: string) => `<circle cx="${x}" cy="${y}" r="${r}" ${a}/>`
const rot = (n: number, body: string, cx = 32, cy = 32) => Array.from({ length: n }, (_, i) => `<g transform="rotate(${(i * 360 / n).toFixed(2)} ${cx} ${cy})">${body}</g>`).join('')

export const PART_ART: Record<UpgradeSlot, string> = {
    engine: box(`
        <path ${K} d="M12 30h40v20l-4 6H16l-4-6z"/>
        <path ${B} d="M17 30h30v14H17z"/>
        <path ${K} d="M20 33h3v8h-3zM26 33h3v8h-3zM32 33h3v8h-3zM38 33h3v8h-3z"/>
        <path ${A} d="M14 19h36v8H14z"/><path ${K} d="M18 12h5v7h-5zM26.300 12h5v7h-5zM34.600 12h5v7h-5zM43 12h5v7h-5zM12 27h40v3H12z"/>
        <path ${W} d="M18 21.500h28v3H18z"/><path ${K} d="M6 34h6v10H6zM52 32h6v8h-6z"/>${circ(20, 50, 3.500, W)}${circ(44, 50, 3.500, W)}`),
    turbo: box(`
        <path ${K} d="M34 8h22v14H42a20 20 0 1 1-8-1z"/>
        <path ${B} d="M46 11h7v8h-7z"/>
        ${circ(32, 40, 17, K)}${circ(32, 40, 13.500, B)}
        ${rot(8, `<path ${K} d="M32 40c0-5 3-9 8-10-1 5-3 8-8 10z"/>`, 32, 40)}${circ(32, 40, 4.200, A)}
        <path ${A} d="M56 6h4v18h-4z"/>`),
    transmission: box(`
        ${circ(26, 27, 17, K)}${rot(10, `<path ${K} d="M22.500 6h7v8h-7z"/>`, 26, 27)}${circ(26, 27, 10, B)}${circ(26, 27, 4.500, K)}
        ${circ(46, 46, 10, A)}${rot(8, `<path ${A} d="M43.500 33h5v6h-5z"/>`, 46, 46)}${circ(46, 46, 4, W)}`),
    tires: box(`
        ${circ(32, 32, 27, K)}${rot(18, `<path fill="var(--w, #f6f3ec)" opacity=".55" d="M31 5h2v4.500h-2z"/>`)}
        ${circ(32, 32, 16.500, B)}${rot(5, `<path ${K} d="M29 17h6l-1.500 13h-3z"/>`)}${circ(32, 32, 4, A)}
        <path d="M14.500 22.500A20 20 0 0 1 22.500 14.500" fill="none" stroke="var(--a, #ff4b1f)" stroke-width="3"/><path d="M49.500 41.500a20 20 0 0 1-8 8" fill="none" stroke="var(--a, #ff4b1f)" stroke-width="3"/>`),
    suspension: box(`
        <path ${K} d="M27 4h10v12H27zM27 48h10v12H27z"/>${circ(32, 7, 3, W)}${circ(32, 57, 3, W)}
        <path ${B} d="M28 16h8v32h-8z"/>
        <path fill="none" stroke="var(--a, #ff4b1f)" stroke-width="5" stroke-linejoin="round" d="M17 19l30 5-30 6 30 6-30 6 30 5"/>
        <path ${K} d="M14 13h36v5H14zM14 46h36v5H14z"/>`),
    brakes: box(`
        ${circ(29, 33, 24, B)}${circ(29, 33, 12, K)}${circ(29, 33, 5, W)}
        ${rot(12, `<circle cx="29" cy="14.500" r="1.700" ${K}/><circle cx="33" cy="18" r="1.300" ${K}/>`, 29, 33)}
        <path ${A} d="M38 9c10 3 18 12 18 24 0 5-1 9-3 12l-11-6c1-2 1.500-4 1.500-6 0-6-3-11-8-13z"/>
        <path ${W} d="m46 20 5 7-2.500 2-5-7z"/>`),
    nitro: box(`
        <g transform="rotate(24 32 32)"><path ${A} d="M21 20a11 11 0 0 1 22 0v32a5 5 0 0 1-5 5H26a5 5 0 0 1-5-5z"/>
        <path ${K} d="M28 3h8v7h-8zM24 1h16v4H24z"/><path ${W} d="M21 27h22v14H21z"/><path ${K} d="m33.500 28.500-6.500 7h4l-1 4.500 7-7h-4.500z"/>
        <path fill="#fff" opacity=".35" d="M24.500 19a8 8 0 0 1 3-6v12h-3z"/></g>`),
}

/** Wheel styles, drawn from the front in the colour the player picked. */
export function wheelArt(style: number, color = 'var(--b, #b9b6ad)'): string {
    const c = `fill="${color}"`
    const face: Record<number, string> = {
        0: `${circ(32, 32, 19, c)}${rot(10, `<path ${K} d="M30.500 16h3v6h-3z"/>`)}${circ(32, 32, 7, K)}${circ(32, 32, 4, c)}`,
        1: `${circ(32, 32, 19, K)}${rot(5, `<path ${c} d="M27 13h10l-2.500 19h-5z"/>`)}${circ(32, 32, 5, c)}`,
        2: `${circ(32, 32, 19, K)}${rot(12, `<path d="M32 32 24 13.500M32 32l8-18.500" stroke="${color}" stroke-width="1.700"/>`)}${circ(32, 32, 6, c)}`,
        3: `${circ(32, 32, 19, c)}${rot(9, `<path ${K} d="M32 25c-1-5 2-8 5-10.500 1 5-1 8-5 10.500z"/>`)}${circ(32, 32, 4, K)}`,
        4: `${circ(32, 32, 19, c)}${circ(32, 32, 14.500, K)}${rot(6, `<path ${c} d="M29.500 18h5L33.500 32h-3z"/>`)}${circ(32, 32, 5, c)}`,
        5: `${circ(32, 32, 19, K)}${rot(5, `<path ${c} d="M26 13.500h4l1.500 18h-1zM34 13.500h4l-4.500 18h-1z"/>`)}${circ(32, 32, 5, c)}`,
        6: `${circ(32, 32, 19, c)}${rot(6, `<path ${K} d="M30 15h4v7h-4z"/>`)}${circ(32, 32, 9, 'fill="none" stroke="currentColor" stroke-width="1.500"')}${circ(32, 32, 3, K)}`,
    }
    return box(`${circ(32, 32, 27, 'fill="#22262c"')}${circ(32, 32, 20.500, c)}${face[style] ?? face[0]}`)
}

const TAIL = `<path ${K} d="M2 48V34l6-3h20l14 9h20v8z"/><path ${B} d="M8 31h19l6 4H8z" opacity=".55"/>`
const SPOILER = [
    TAIL,
    `${TAIL}<path ${A} d="M46 40h16l1-4-13 1.500z"/>`,
    `${TAIL}<path ${A} d="M42 40h20l2-10c-5 0-9 7-22 10z"/>`,
    `${TAIL}<path ${K} d="M47 28h4v12h-4z"/><path ${A} d="M39 24l24-3v6l-24 2z"/>`,
    `${TAIL}<path ${K} d="M43 20h3v20h-3zM54 20h3v20h-3z"/><path ${A} d="M35 14l28-3v6l-28 2z"/><path ${A} d="M59 7h5v14h-5z"/>`,
]
const FRONT = (extra: string, w = 0) => `<path ${K} d="M${10 - w} 50V34l7-4 5-12h20l5 12 7 4v16z"/><path ${B} d="M23.500 20h17l3.500 9H20z"/><path ${W} d="M${12 - w} 35h9v4h-9zM${43 + w} 35h9v4h-9z"/>${extra}`
const KIT = [
    FRONT(`<path ${B} d="M22 41h20v5H22z"/>`),
    FRONT(`<path ${B} d="M22 41h20v4H22z"/><path ${A} d="M6 48h52v5H6z"/>`),
    FRONT(`<path ${B} d="M22 41h20v4H22z"/><path ${A} d="M2 48h60v5H2zM3 34l8-4v18H3zM61 34l-8-4v18h-8 8z"/><path ${A} d="M53 30l8 4v14h-8z"/>`, 1),
]
const HOODP = 'M14 58V30c0-12 6-20 18-22 12 2 18 10 18 22v28z'
const HOOD = [
    `<path ${K} d="${HOODP}"/><path ${B} opacity=".5" d="M19 55V31c0-9 4-15 13-17z"/>`,
    `<path ${K} d="${HOODP}"/><path ${B} opacity=".5" d="M19 55V31c0-9 4-15 13-17z"/><path ${A} d="M22 30h8v4h-8zM22 37h8v4h-8zM34 30h8v4h-8zM34 37h8v4h-8z"/>`,
    `<path ${K} d="${HOODP}"/><path d="M18 24l24 30M16 36l18 22M24 15l24 30M32 12l17 21M46 24 22 54M48 36 30 58M40 15 16 45M32 12 15 33" stroke="var(--b, #b9b6ad)" stroke-width="1.400" opacity=".6"/><path ${A} d="M28 26h8v16h-8z"/>`,
]
const tint = (o: number) => `<path ${K} d="M4 46 16 20h34l10 26z"/><path fill="#cfe3ea" d="M12 42 20 25h26l7 17z"/><path fill="#0c0e11" opacity="${o}" d="M12 42 20 25h26l7 17z"/><path fill="#fff" opacity="${.75 - o * .6}" d="M24 28h6l-5 11h-6z"/>`
const TOP = `<path ${K} d="M20 6c4-3 20-3 24 0 3 6 3 46 0 52-4 3-20 3-24 0-3-6-3-46 0-52z"/>`
const GLASS = `<path fill="#cfe3ea" opacity=".75" d="M22 20c5-3 15-3 20 0l-2 6H24zM24 46h16l1 4c-5 2-13 2-18 0z"/>`
const LIVERY = [
    `${TOP}${GLASS}`,
    `${TOP}<path ${A} d="M26.500 4h4v56h-4zM33.500 4h4v56h-4z"/>${GLASS}`,
    `${TOP}<path ${A} d="M18.500 14h3.500v36h-3.500zM42 14h3.500v36H42z"/>${GLASS}`,
    `${TOP}${GLASS}${circ(32, 36, 7.500, W)}<path ${A} d="M30 32h4.500v8H32v-5.500h-2z"/>`,
    `${TOP}<path ${A} d="M20 6c4-3 20-3 24 0 1 3 1.500 7 1.800 12l-4-5-1.500 9-4-8-4 12-4-11-4 8-1.500-9-4.300 5C18.500 13 19 9 20 6z"/>${GLASS}`,
]
const FLAME = (c: string) => `<path ${K} d="M2 24h20v16H2z"/><path ${B} d="M22 26h6v12h-6z"/><path fill="${c}" d="M28 25c14-3 24 1 34 7-10 6-20 10-34 7z"/><path fill="#fff" opacity=".8" d="M28 29c8-1 14 0 20 3-6 3-12 4-20 3z"/>`
const GLOW = (c: string | null) => `<path ${K} d="M4 38v-8l7-3 7-9h20l10 9 10 3v8z"/><path ${B} d="M20 21h17l7 7H14z" opacity=".6"/>${circ(17, 39, 6, 'fill="#22262c"')}${circ(46, 39, 6, 'fill="#22262c"')}${c ? `<path fill="${c}" d="M4 49h56l-6 6H10z"/>` : `<path ${B} opacity=".5" d="M4 49h56v2H4z"/>`}`
const FINISH: Record<string, string> = {
    gloss: '<path fill="#fff" opacity=".85" d="M14 16h20L18 40h-8c0-10 0-18 4-24z"/>',
    metallic: '<path fill="#fff" opacity=".35" d="M10 30h44v8H10z"/><path fill="#fff" opacity=".8" d="M18 20h2v2h-2zM30 16h2v2h-2zM42 22h2v2h-2zM24 44h2v2h-2zM38 46h2v2h-2zM47 40h2v2h-2zM34 26h2v2h-2z"/>',
    matte: '<path fill="#000" opacity=".16" d="M10 34h44v14l-6 6H16l-6-6z"/>',
    pearl: '<path fill="#ffd1e8" opacity=".85" d="M10 14h16L10 40z"/><path fill="#cfe9ff" opacity=".85" d="M30 10h14L10 58V44z"/>',
    chrome: '<path fill="#e8eef2" d="M10 10h44v20H10z"/><path fill="#5c6873" d="M10 30h44v8H10z"/><path fill="#a9b6c0" d="M10 38h44v16H10z"/>',
    chameleon: '<path fill="#12a594" d="M10 10h44L10 40z"/><path fill="#6a4cc9" d="M54 10v24L22 54H10V40z"/><path fill="#c2418a" d="M54 34v20H22z"/>',
}

/** The drawing on an option card. `paint` is the car's current paint, `rim` its rim colour. */
export function optionArt(slot: CosmeticSlot, value: string | number | null, paint: string, rim: string): string {
    switch (slot) {
        case 'rims': return wheelArt(Number(value), rim)
        case 'spoiler': return box(SPOILER[Number(value)] ?? SPOILER[0])
        case 'kit': return box(KIT[Number(value)] ?? KIT[0])
        case 'hood': return box(HOOD[Number(value)] ?? HOOD[0])
        case 'tint': return box(tint([.1, .4, .68, .92][Number(value)] ?? .1))
        case 'livery': return box(LIVERY[Number(value)] ?? LIVERY[0])
        case 'underglow': return box(GLOW(value === null ? null : String(value)))
        case 'nitroColor': return box(FLAME(String(value)))
        case 'finish': return box(`<g><path fill="${paint}" d="M16 10h32l6 6v32l-6 6H16l-6-6V16z"/>${FINISH[String(value)] ?? ''}</g>`)
        default: return ''
    }
}
