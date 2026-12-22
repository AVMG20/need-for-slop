// Everything painted or printed in the workshop: the mural, posters of made-up brands, sign boards, the name on the door.
// One canvas, cut into cards. Alpha is on/off, so sprayed edges stay crisp.
import * as THREE from 'three'

type G = CanvasRenderingContext2D
export interface Card { u: number, v: number, w: number, h: number }
const S = 2048
const INK = '#14171c', CREAM = '#f6ecd8', RED = '#ff4b1f', YELLOW = '#ffc929', TEAL = '#1fa39c', DEEP = '#1d2c4c', ORANGE = '#ff8a24'

const font = (g: G, px: number, weight = 900, stretch = 'condensed') => {
    g.font = `${weight} ${px}px "Archivo Variable", "Arial Narrow", "Helvetica Neue", Arial, sans-serif`
    ;(g as unknown as { fontStretch: string }).fontStretch = stretch
}
const blob = (g: G, x: number, y: number, r: number, k = 1) => { g.beginPath(); g.ellipse(x, y, r * k, r, 0, 0, 7); g.fill() }
/** Repeatable "random" numbers. */
const rng = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647

// ----------------------------------------------------------------------------------------------------------- mural
/** Fat letters are strokes along a skeleton, 200 x 300 units. */
const BONES: Record<string, string> = {
    S: 'M168 62C128 4 26 12 34 92 42 164 170 136 168 218 166 300 58 304 26 240',
    L: 'M56 22C48 110 44 190 42 262 90 268 130 262 176 250',
    O: 'M104 26C2 22 0 274 98 276 206 278 204 30 104 26Z',
    P: 'M44 286C50 200 54 110 58 40 206 -4 214 176 56 172',
}

function letters(word: string, W: number, H: number): HTMLCanvasElement {
    const c = document.createElement('canvas'); c.width = W; c.height = H
    const g = c.getContext('2d')!
    g.lineCap = g.lineJoin = 'round'
    const pose = [[0, 0, -0.07, 1.02], [252, 26, 0.05, 0.98], [470, -8, -0.03, 1.06], [712, 22, 0.08, 1.0]]
    const each = (draw: (p: Path2D, i: number) => void) => [...word].forEach((ch, i) => {
        const [x, y, r, s] = pose[i]
        g.save(); g.translate(92 + x, 84 + y); g.rotate(r); g.scale(s, s); draw(new Path2D(BONES[ch]), i); g.restore()
    })
    // fill layer with colour bands, kept inside the letters
    each(p => { g.lineWidth = 92; g.strokeStyle = YELLOW; g.stroke(p) })
    g.globalCompositeOperation = 'source-atop'
    const wave = (y: number, a: number, col: string) => { g.fillStyle = col; g.beginPath(); g.moveTo(0, H); g.lineTo(0, y); for (let x = 0; x <= W; x += 12) g.lineTo(x, y + Math.sin(x * 0.021 + y) * a + Math.sin(x * 0.053) * a * 0.4); g.lineTo(W, H); g.fill() }
    wave(214, 16, ORANGE); wave(300, 18, RED); wave(388, 12, '#d9290f')
    const r = rng(7)
    g.fillStyle = 'rgba(255,240,200,.9)'
    for (let i = 0; i < 26; i++) blob(g, r() * W, 90 + r() * 120, 3 + r() * 9)
    g.fillStyle = '#ffdf7a'
    for (let i = 0; i < 18; i++) blob(g, r() * W, 230 + r() * 180, 3 + r() * 8)
    g.globalCompositeOperation = 'source-over'
    // shine along the upper left of every stroke
    each(p => { g.save(); g.translate(-15, -17); g.lineWidth = 11; g.strokeStyle = CREAM; g.setLineDash([92, 34, 16, 130]); g.stroke(p); g.restore() })
    // outline, block shadow and halo go behind
    g.globalCompositeOperation = 'destination-over'
    each(p => { g.lineWidth = 116; g.strokeStyle = INK; g.stroke(p) })
    for (let k = 4; k <= 36; k += 4) each(p => { g.save(); g.translate(k * 0.9, k); g.lineWidth = 116; g.strokeStyle = k < 30 ? '#7a1626' : INK; g.stroke(p); g.restore() })
    each(p => { g.save(); g.translate(14, 16); g.lineWidth = 176; g.strokeStyle = CREAM; g.stroke(p); g.restore() })
    return c
}

/** A cartoon race car from the side, nose to the right, wheels on y = 0, about 620 wide. */
function toonCar(g: G) {
    g.lineJoin = 'round'
    const body = new Path2D('M-300 -52C-306 -96 -296 -118 -262 -124L-150 -132C-104 -182 -40 -206 34 -204 92 -202 128 -172 164 -138 236 -130 292 -116 306 -84 314 -62 312 -46 302 -38L-286 -38C-296 -40 -300 -46 -300 -52Z')
    g.lineWidth = 26; g.strokeStyle = CREAM; g.stroke(body)
    g.lineWidth = 12; g.strokeStyle = INK; g.stroke(body)
    g.fillStyle = TEAL; g.fill(body)
    g.save(); g.clip(body)
    g.fillStyle = '#14736f'; g.fillRect(-320, -72, 640, 60)
    g.fillStyle = CREAM; g.beginPath(); g.moveTo(-320, -106); g.lineTo(320, -96); g.lineTo(320, -82); g.lineTo(-320, -90); g.fill()
    g.fillStyle = '#5fd0c4'; g.fillRect(-300, -140, 620, 12)
    g.restore()
    g.fillStyle = DEEP; g.strokeStyle = INK; g.lineWidth = 8
    const win = new Path2D('M-118 -136C-84 -170 -40 -186 6 -187L10 -136ZM26 -187C76 -186 108 -164 136 -136L28 -136Z')
    g.fill(win); g.stroke(win)
    g.fillStyle = '#7fd4e8'; g.fill(new Path2D('M-96 -140L-52 -174 -30 -178 -66 -140ZM44 -140L62 -180 80 -174 66 -140Z'))
    const wing = new Path2D('M-318 -196L-226 -190 -228 -172 -316 -176ZM-288 -176L-274 -176 -262 -122 -280 -122Z')
    g.lineWidth = 10; g.strokeStyle = INK; g.stroke(wing); g.fillStyle = RED; g.fill(wing)
    g.fillStyle = YELLOW; g.strokeStyle = INK; g.lineWidth = 7
    const lamp = new Path2D('M262 -112C286 -108 298 -100 300 -88L266 -90Z'); g.fill(lamp); g.stroke(lamp)
    for (const [x, r] of [[-186, 66], [196, 60]]) {
        g.fillStyle = INK; blob(g, x, -r + 6, r + 7); g.fillStyle = '#2f3440'; blob(g, x, -r + 6, r)
        g.fillStyle = YELLOW; blob(g, x, -r + 6, r * 0.58); g.strokeStyle = INK; g.lineWidth = 9
        for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(x, -r + 6); const a = i * 1.2566 + 0.4; g.lineTo(x + Math.cos(a) * r * 0.56, -r + 6 + Math.sin(a) * r * 0.56); g.stroke() }
        g.fillStyle = INK; blob(g, x, -r + 6, r * 0.16)
    }
}

function mural(g: G, W: number, H: number) {
    const r = rng(21)
    // sprayed ground: overlapping clouds, torn edge
    const cloud = (col: string, y0: number, amp: number, x0: number, x1: number, size: number) => { g.fillStyle = col; for (let x = x0; x < x1; x += size * 0.55) blob(g, x, y0 + Math.sin(x * 0.011) * amp + (r() - 0.5) * amp, size * (0.8 + r() * 0.5), 1.25) }
    cloud(DEEP, H * 0.52, 60, 130, W - 130, 230)
    cloud('#25406b', H * 0.40, 50, 220, W - 260, 150)
    // sun with rays behind the car
    g.save(); g.translate(1520, 420)
    g.fillStyle = '#f0702a'
    for (let i = 0; i < 18; i++) { const a = i * Math.PI / 9; g.beginPath(); g.moveTo(Math.cos(a - 0.075) * 200, Math.sin(a - 0.075) * 200); g.lineTo(Math.cos(a) * (i % 2 ? 372 : 330), Math.sin(a) * (i % 2 ? 372 : 330)); g.lineTo(Math.cos(a + 0.075) * 200, Math.sin(a + 0.075) * 200); g.fill() }
    g.fillStyle = YELLOW; blob(g, 0, 0, 250); g.fillStyle = ORANGE; blob(g, 0, 26, 214); g.fillStyle = RED
    g.beginPath(); g.arc(0, 26, 214, 0.25, Math.PI - 0.25); g.fill()
    g.restore()
    // skyline and palms
    g.fillStyle = '#101c36'
    let x = 1130
    while (x < 1960) { const w = 34 + r() * 58, h = 70 + r() * 190; g.fillRect(x, 600 - h, w + 1, h + 20); g.fillStyle = YELLOW; for (let i = 0; i < 5; i++) if (r() < 0.6) g.fillRect(x + 8 + r() * (w - 22), 600 - h + 14 + r() * (h - 30), 7, 10); g.fillStyle = '#101c36'; x += w }
    const palm = (px: number, py: number, s: number) => {
        g.save(); g.translate(px, py); g.scale(s, s); g.strokeStyle = g.fillStyle = INK; g.lineWidth = 13; g.lineCap = 'round'
        g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(-14, -120, 22, -236); g.stroke()
        for (let i = 0; i < 7; i++) { const a = -Math.PI * (0.02 + i * 0.16); g.beginPath(); g.moveTo(22, -236); g.quadraticCurveTo(22 + Math.cos(a) * 80, -236 + Math.sin(a) * 74 - 34, 22 + Math.cos(a) * 126, -236 + Math.sin(a) * 40 + 34); g.quadraticCurveTo(22 + Math.cos(a) * 60, -236 + Math.sin(a) * 46 - 4, 22, -236); g.fill() }
        g.restore()
    }
    palm(1160, 640, 1.25); palm(1916, 640, 1.05)
    // speed lines and the road
    g.fillStyle = INK; g.beginPath(); g.moveTo(980, 640); g.lineTo(2010, 596); g.lineTo(2016, 700); g.lineTo(960, 724); g.fill()
    g.fillStyle = CREAM; for (let i = 0; i < 6; i++) { g.save(); g.translate(1010 + i * 170, 682 - i * 6.6); g.rotate(-0.04); g.fillRect(0, 0, 96, 12); g.restore() }
    // smoke puffs, light side up
    const puff = (px: number, py: number, s: number) => { g.fillStyle = INK; blob(g, px, py, s + 7); g.fillStyle = '#c4b7c9'; blob(g, px, py, s); g.fillStyle = CREAM; blob(g, px + s * 0.12, py - s * 0.16, s * 0.82) }
    for (const [px, py, s] of [[1075, 560, 62], [1010, 610, 74], [1130, 618, 66], [1200, 604, 52], [940, 650, 52]]) puff(px, py, s)
    g.save(); g.translate(1545, 640); g.rotate(-0.055); g.scale(1.12, 1.12)
    for (const [w, h, col] of [[250, 34, RED], [190, 22, ORANGE], [120, 12, YELLOW]] as const) { g.fillStyle = col; g.beginPath(); g.moveTo(-296, -66 - h); g.quadraticCurveTo(-296 - w * 0.6, -66 - h * 0.9, -296 - w, -66); g.quadraticCurveTo(-296 - w * 0.6, -66 + h * 0.7, -296, -66 + h); g.fill() }
    toonCar(g); g.restore()
    // the word
    const L = letters('SLOP', 1040, 480)
    g.save(); g.translate(60, 96); g.rotate(-0.035); g.scale(1.04, 1.12); g.drawImage(L, 0, 0); g.restore()
    // NEED FOR, brushed above it
    g.save(); g.translate(150, 116); g.rotate(-0.05); font(g, 118, 900, 'extra-condensed'); g.textBaseline = 'middle'; g.lineJoin = 'round'
    g.lineWidth = 26; g.strokeStyle = INK; g.strokeText('NEED FOR', 0, 0); g.fillStyle = CREAM; g.fillText('NEED FOR', 0, 0); g.restore()
    // drips, stars, crown, arrow, spatter
    const drip = (px: number, py: number, w: number, l: number, col: string) => { g.fillStyle = col; g.fillRect(px - w / 2, py, w, l); blob(g, px, py + l, w * 0.72, 0.9) }
    for (const [px, l, col] of [[208, 62, '#d9290f'], [246, 30, '#d9290f'], [520, 48, '#d9290f'], [742, 70, '#d9290f'], [790, 34, '#d9290f'], [986, 54, '#d9290f']] as const) drip(px, 588, 13, l, col)
    for (const [px, py, l] of [[330, 690, 60], [1240, 716, 46], [1800, 700, 56], [612, 700, 44]]) drip(px, py, 11, l, DEEP)
    const star = (px: number, py: number, s: number, col: string) => { g.fillStyle = col; g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? s * 0.42 : s; g.lineTo(px + Math.cos(a) * q, py + Math.sin(a) * q) } g.closePath(); g.lineJoin = 'round'; g.lineWidth = 12; g.strokeStyle = INK; g.stroke(); g.fill() }
    star(1096, 150, 48, YELLOW); star(1178, 236, 26, CREAM); star(1880, 176, 40, TEAL); star(1206, 104, 20, RED)
    g.save(); g.translate(690, 74); g.rotate(0.07); g.fillStyle = YELLOW; g.strokeStyle = INK; g.lineWidth = 13; g.lineJoin = 'round'
    const crown = new Path2D('M-70 40L-82 -34 -40 2 0 -50 40 2 82 -34 70 40Z'); g.stroke(crown); g.fill(crown); g.fillStyle = RED; blob(g, 0, 20, 9); blob(g, -36, 22, 7); blob(g, 36, 22, 7); g.restore()
    for (let i = 0; i < 90; i++) { const px = 90 + r() * (W - 180), s = 2 + r() * r() * 13; g.fillStyle = [TEAL, RED, YELLOW, CREAM][(r() * 4) | 0]; blob(g, px, r() < 0.5 ? 40 + r() * 90 : H - 140 + r() * 110, s) }
}

// ------------------------------------------------------------------------------------------------- posters and boards
function poster(g: G, i: number, w: number, h: number) {
    const fill = (c: string) => { g.fillStyle = c; g.fillRect(0, 0, w, h) }
    const text = (s: string, y: number, px: number, col: string, max = w - 36, weight = 900) => { font(g, px, weight, 'extra-condensed'); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = col; g.fillText(s, w / 2, y, max) }
    if (i === 0) {          // tyre brand
        fill(YELLOW); g.fillStyle = INK; blob(g, w / 2, 210, 142); g.fillStyle = YELLOW; blob(g, w / 2, 210, 74); g.strokeStyle = YELLOW; g.lineWidth = 9
        for (let k = 0; k < 22; k++) { const a = k * Math.PI / 11; g.beginPath(); g.moveTo(w / 2 + Math.cos(a) * 112, 210 + Math.sin(a) * 112); g.lineTo(w / 2 + Math.cos(a + 0.12) * 144, 210 + Math.sin(a + 0.12) * 144); g.stroke() }
        text('MUDFLAP', 398, 92, INK); text('TYRES THAT ARGUE BACK', 450, 30, INK, w - 60, 700)
    } else if (i === 1) {   // oil
        fill(TEAL); g.save(); g.translate(w / 2, 214); g.fillStyle = INK; g.fill(new Path2D('M0 -150C64 -60 100 -14 100 46A100 100 0 0 1 -100 46C-100 -14 -64 -60 0 -150Z')); g.fillStyle = ORANGE; g.fill(new Path2D('M0 -96C40 -34 66 -4 66 42A66 66 0 0 1 -66 42C-66 -4 -40 -34 0 -96Z')); g.fillStyle = CREAM; blob(g, -26, 40, 17); g.restore()
        text('GRONK OIL', 398, 88, CREAM); text('SLIPPERY SINCE TUESDAY', 450, 30, INK, w - 60, 700)
    } else if (i === 2) {   // race poster
        fill('#f0702a'); g.fillStyle = YELLOW; blob(g, w / 2, 210, 120); g.fillStyle = DEEP; g.beginPath(); g.moveTo(0, 320); g.lineTo(90, 200); g.lineTo(160, 280); g.lineTo(230, 170); g.lineTo(w, 310); g.lineTo(w, h); g.lineTo(0, h); g.fill()
        g.save(); g.translate(w / 2 + 6, 330); g.scale(0.44, 0.44); toonCar(g); g.restore()
        text('SOLARA BAY', 62, 74, INK); text('NIGHT RUN', 408, 86, CREAM)
    } else if (i === 3) {   // brakes
        fill(CREAM); g.fillStyle = RED; g.save(); g.translate(w / 2, 200); g.beginPath(); for (let k = 0; k < 6; k++) g.lineTo(Math.cos(k * 1.0472) * 146, Math.sin(k * 1.0472) * 146); g.fill(); g.fillStyle = CREAM; blob(g, 0, 0, 92); g.fillStyle = INK; for (let k = 0; k < 12; k++) blob(g, Math.cos(k * 0.5236) * 68, Math.sin(k * 0.5236) * 68, 8); blob(g, 0, 0, 34); g.restore()
        text('HEXA BRAKES', 394, 78, INK); text('STOP. THEN GO AGAIN.', 448, 32, RED, w - 60, 700)
    } else if (i === 4) {   // nitro
        fill(DEEP); g.fillStyle = '#7fd4e8'; g.save(); g.translate(w / 2, 212); g.rotate(0.35); g.fill(new Path2D('M-46 -92A46 46 0 0 1 46 -92L46 120A30 30 0 0 1 16 150L-16 150A30 30 0 0 1 -46 120Z')); g.fillRect(-15, -176, 30, 40); g.fillStyle = CREAM; g.fillRect(-46, -28, 92, 74); g.fillStyle = RED; g.font = '900 64px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Z', 0, 10); g.restore()
        text('ZOOMY', 392, 104, YELLOW); text('NITROUS FOR NICE PEOPLE', 450, 30, CREAM, w - 50, 700)
    } else {                // crew
        fill(RED); g.fillStyle = CREAM; g.fillRect(96, 0, 34, h); g.fillRect(148, 0, 14, h)
        font(g, 190, 900, 'extra-condensed'); g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillStyle = INK
        g.save(); g.translate(248, h - 26); g.rotate(-Math.PI / 2); g.fillText('SLOP CREW', 0, 0, h - 52); g.restore()
    }
    g.strokeStyle = 'rgba(20,23,28,.35)'; g.lineWidth = 5; g.strokeRect(2, 2, w - 4, h - 4)
}

const BOARDS: [string, string, string, string][] = [
    ['MUDFLAP TYRES', YELLOW, INK, INK], ['BOLTZ TOOLS', RED, CREAM, CREAM], ['GRONK OIL', '#14605d', CREAM, ORANGE],
    ['HEXA BRAKES', CREAM, INK, RED], ['ZOOMY NITROUS', DEEP, YELLOW, '#7fd4e8'], ['NEED FOR SLOP', INK, CREAM, RED],
]
function board(g: G, i: number, w: number, h: number) {
    const [name, bg, fg, mark] = BOARDS[i]
    g.fillStyle = bg; g.fillRect(0, 0, w, h)
    g.strokeStyle = fg; g.lineWidth = 6; g.strokeRect(12, 12, w - 24, h - 24)
    g.fillStyle = mark
    if (i === 0) { blob(g, 92, h / 2, 52); g.fillStyle = bg; blob(g, 92, h / 2, 26) }
    else if (i === 1) { g.save(); g.translate(92, h / 2); g.beginPath(); for (let k = 0; k < 6; k++) g.lineTo(Math.cos(k * 1.0472) * 54, Math.sin(k * 1.0472) * 54); g.fill(); g.fillStyle = bg; blob(g, 0, 0, 25); g.restore() }
    else if (i === 2) { g.save(); g.translate(92, h / 2 + 8); g.scale(0.42, 0.42); g.fill(new Path2D('M0 -150C64 -60 100 -14 100 46A100 100 0 0 1 -100 46C-100 -14 -64 -60 0 -150Z')); g.restore() }
    else if (i === 3) { g.fillRect(52, h / 2 - 48, 80, 96); g.fillStyle = bg; blob(g, 92, h / 2, 27) }
    else if (i === 4) g.fill(new Path2D(`M110 30L52 ${h / 2 + 14}H88L74 ${h - 30} 134 ${h / 2 - 16}H98Z`))
    else { g.save(); g.translate(92, h / 2 + 34); g.scale(0.19, 0.24); g.lineWidth = 96; g.lineCap = g.lineJoin = 'round'; g.strokeStyle = mark; g.translate(-100, -290); g.stroke(new Path2D(BONES.S)); g.restore() }
    font(g, 112, 900, 'extra-condensed'); g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillStyle = fg
    g.fillText(name, 168, h / 2 + 8, w - 204)
}

export interface GarageArt { texture: THREE.CanvasTexture, mural: Card, posters: Card[], boards: Card[], door: Card }

export async function garageArt(): Promise<GarageArt> {
    await document.fonts?.load('900 100px "Archivo Variable"').catch(() => [])
    const c = document.createElement('canvas'); c.width = c.height = S
    const g = c.getContext('2d')!
    const at = (x: number, y: number, w: number, h: number, draw: () => void): Card => { g.save(); g.translate(x, y); g.beginPath(); g.rect(0, 0, w, h); g.clip(); draw(); g.restore(); return { u: x / S, v: 1 - (y + h) / S, w: w / S, h: h / S } }
    const m = at(0, 0, S, 780, () => mural(g, S, 780))
    const posters = [0, 1, 2, 3, 4, 5].map(i => at(i * 341 + 2, 792, 336, 480, () => poster(g, i, 336, 480)))
    const boards = [0, 1, 2, 3, 4, 5].map(i => at((i % 3) * 682 + 2, 1284 + (i / 3 | 0) * 190, 676, 180, () => board(g, i, 676, 180)))
    const door = at(0, 1676, S, 260, () => { font(g, 280, 900, 'semi-condensed'); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = CREAM; const w = S / 2; g.fillText('NEED FOR SLOP', w, 142, S - 60); g.globalCompositeOperation = 'destination-out'; for (let y = 60; y < 260; y += 100) g.fillRect(0, y, S, 7) })
    const texture = new THREE.CanvasTexture(c)
    texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 8
    return { texture, mural: m, posters, boards, door }
}
