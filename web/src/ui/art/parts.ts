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

/** The two kinds of each slot, where they look different from the plain part. */
const KIND_ART: Record<string, string> = {
    light: box(`
        <path ${K} d="M16 32h32v18l-4 6H20l-4-6z"/><path ${B} d="M21 32h22v13H21z"/><path ${K} d="M24 35h3v7h-3zM30.500 35h3v7h-3zM37 35h3v7h-3z"/>
        <path ${A} d="M18 23h28v7H18z"/><path ${K} d="M22 17h5v6h-5zM29.500 17h5v6h-5zM37 17h5v6h-5zM16 30h32v3H16z"/>${circ(32, 50, 4, W)}
        <path ${A} d="M8 9c8-3 14-2 19 2-6 1-9 3-12 7-1-4-4-7-7-9z"/>`),
    big: box(`
        <path ${K} d="M6 32h52v20l-5 7H11l-5-7z"/><path ${B} d="M12 34h40v13H12z"/><path ${K} d="M15 37h4v7h-4zM22 37h4v7h-4zM29.500 37h4v7h-4zM37 37h4v7h-4zM44 37h4v7h-4z"/>
        <path ${A} d="M8 24h20l3 8H8zM56 24H36l-3 8h23z"/><path ${B} d="M20 13h24v13H20z"/><path ${K} d="M23 16h3v7h-3zM28 16h3v7h-3zM33 16h3v7h-3zM38 16h3v7h-3z"/><path ${A} d="M17 5h30l-3 8H20z"/><path ${K} d="M22 7.500h20v2.500H22z"/>
        ${circ(16, 53, 3.500, W)}${circ(48, 53, 3.500, W)}`),
    quick: box(`
        <path ${K} d="M36 18h16v10H42a14 14 0 1 1-6-1z"/><path ${B} d="M45 20h5v6h-5z"/>${circ(32, 40, 12.500, K)}${circ(32, 40, 9.500, B)}
        ${rot(6, `<path ${K} d="M32 40c0-4 2-6 6-7-1 4-2 6-6 7z"/>`, 32, 40)}${circ(32, 40, 3.200, A)}<path ${A} d="M52 16h4v14h-4z"/>
        <path fill="none" stroke="var(--a, #ff4b1f)" stroke-width="3.500" stroke-linecap="round" d="M5 30h9M3 39h10M5 48h9"/>`),
    giant: box(`
        <path ${K} d="M36 3h24v17H46a25 25 0 1 1-10-1z"/><path ${B} d="M49 6.500h8v10h-8z"/>${circ(30, 38, 21.500, K)}${circ(30, 38, 18, B)}
        ${rot(11, `<path ${K} d="M30 38c0-7 4-12 11-14-1 7-4 12-11 14z"/>`, 30, 38)}${circ(30, 38, 5, A)}<path ${A} d="M59 1h4v21h-4z"/>`),
    short: box(`
        ${circ(20, 34, 12.500, K)}${rot(9, `<path ${K} d="M17.500 18.500h5v6h-5z"/>`, 20, 34)}${circ(20, 34, 7, B)}${circ(20, 34, 3, K)}
        ${circ(45, 34, 11.500, A)}${rot(9, `<path ${A} d="M42.500 19.500h5v6h-5z"/>`, 45, 34)}${circ(45, 34, 4, W)}
        <path fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" d="M24 60l8-7 8 7"/>`),
    long: box(`
        ${circ(26, 32, 21.500, K)}${rot(14, `<path ${K} d="M23 6h6v7h-6z"/>`, 26, 32)}${circ(26, 32, 15, B)}${rot(5, `<path ${K} d="M24 17h4v12h-4z"/>`, 26, 32)}${circ(26, 32, 5, K)}
        ${circ(54, 47, 6, A)}${rot(6, `<path ${A} d="M52 38h4v4h-4z"/>`, 54, 47)}${circ(54, 47, 2.200, W)}`),
    slick: box(`
        ${circ(32, 32, 28.500, K)}${circ(32, 32, 24, 'fill="none" stroke="var(--a, #ff4b1f)" stroke-width="3.500"')}${circ(32, 32, 15, B)}${rot(5, `<path ${K} d="M29 18.500h6l-1.500 12h-3z"/>`)}${circ(32, 32, 3.600, W)}`),
    hard: box(`
        ${circ(37, 32, 25, K)}${rot(24, `<path fill="var(--w, #f6f3ec)" opacity=".55" d="M36.200 7.500h1.600v3h-1.600z"/>`, 37, 32)}${circ(37, 32, 19.500, B)}${rot(7, `<path ${K} d="M35 13.500h4l-1 17h-2z"/>`, 37, 32)}${circ(37, 32, 4, A)}
        <path fill="none" stroke="var(--a, #ff4b1f)" stroke-width="3.500" stroke-linecap="round" d="M2.500 23h7M2 33h6M4 43h7"/>`),
    track: box(`
        <path ${K} d="M27 9h10v9H27zM27 46h10v9H27z"/>${circ(32, 11, 3, W)}${circ(32, 53, 3, W)}<path ${B} d="M28 18h8v28h-8z"/>
        <path fill="none" stroke="var(--a, #ff4b1f)" stroke-width="5" stroke-linejoin="round" d="M17 22l30 3.500-30 4 30 4-30 4 30 4"/><path ${K} d="M12 16h40v5H12zM12 43h40v5H12zM6 58h52v3H6z"/>`),
    drift: box(`
        <g transform="rotate(20 32 30)"><path ${K} d="M27 2h10v11H27zM27 46h10v10H27z"/>${circ(32, 5, 2.600, W)}${circ(32, 53, 2.600, W)}<path ${B} d="M28 13h8v33h-8z"/>
        <path fill="none" stroke="var(--a, #ff4b1f)" stroke-width="4.500" stroke-linejoin="round" d="M19 16l26 7-26 7 26 7-26 7"/><path ${K} d="M16 11h32v4.500H16zM16 44h32v4.500H16z"/></g>
        <path fill="none" stroke="currentColor" stroke-width="3.500" stroke-linecap="round" d="M36 60c9 0 10-5 21-5M44 63c6 0 8-3 14-3"/>`),
    disc: box(`
        ${circ(28, 32, 28, B)}${circ(28, 32, 12, K)}${circ(28, 32, 5, W)}${rot(16, `<circle cx="28" cy="9" r="1.700" ${K}/><circle cx="31" cy="14" r="1.400" ${K}/>`, 28, 32)}
        <path ${A} d="M37 3c14 4 25 15 25 30 0 6-1 11-4 15l-13-7c2-3 2-5 2-8 0-8-5-14-12-17z"/><path ${W} d="m45 14 4 5-2.500 2-4-5zM52 24l3 6-3 1.300-3-6z"/>`),
    ceramic: box(`
        ${circ(30, 34, 20, K)}${circ(30, 34, 17.500, B)}${rot(9, `<path ${K} d="M29 17.500l4 2-3 7-2.500-1z"/>`, 30, 34)}${circ(30, 34, 8, K)}${circ(30, 34, 3.500, W)}
        <path ${A} d="M39 14c7 3 12 9 12 18 0 3 0 5-1 7l-8-3c1-6-1-11-6-14z"/><path ${A} d="M4 9c8-3 14-2 19 2-6 1-9 3-12 7-1-4-4-7-7-9z"/>`),
    burn: box(`
        <path ${A} d="M10 19a9 9 0 0 1 18 0v38a4 4 0 0 1-4 4H14a4 4 0 0 1-4-4zM36 19a9 9 0 0 1 18 0v38a4 4 0 0 1-4 4H40a4 4 0 0 1-4-4z"/><path ${K} d="M15.500 5h7v6h-7zM41.500 5h7v6h-7zM12 2h40v4H12z"/>
        <path ${W} d="M10 27h18v18H10zM36 27h18v18H36z"/><path ${K} d="M13 31h12v3H13zM13 37h12v3H13zM39 31h12v3H39zM39 37h12v3H39z"/>`),
    shot: box(`
        <path ${A} d="M14 25a18 18 0 0 1 36 0v28a6 6 0 0 1-6 6H20a6 6 0 0 1-6-6z"/><path ${K} d="M26 3h12v7H26zM20 1h24v4H20z"/><path ${W} d="M14 24h36v24H14z"/><path ${K} d="M35 25 21.500 38.500h8L27 47.500 42 33.500h-8.500z"/>`),
}
export const partArt = (slot: UpgradeSlot, kind: string): string => KIND_ART[kind] ?? PART_ART[slot]
/** Grey, blue, amber, red: how good a part is, on its picture and on the trolley. */
export const GRADE_COLOR = ['#8a929b', '#8a929b', '#5a9ec4', '#e8a51e', '#ff4b1f']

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
