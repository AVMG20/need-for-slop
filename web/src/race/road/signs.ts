// Vector-sharp lettering for boards, arches and road paint. All words, logos and symbols are drawn once into a two-channel
// distance field, so they stay crisp from one metre to the horizon. Red channel = lettering, green = the logo's second colour.
import * as THREE from 'three'
import { breathe } from './geo'
import saira from './fonts/saira-condensed.woff2?url'
import righteous from './fonts/righteous.woff2?url'
import kaushan from './fonts/kaushan-script.woff2?url'
import bowlby from './fonts/bowlby-one.woff2?url'
import archivo from './fonts/archivo-black.woff2?url'

const W = 2048, H = 1536, CELL = 128, SPREAD = 10
type Ctx = CanvasRenderingContext2D
/** x, y, w, h in cells of 128 px */
type Cell = [number, number, number, number]

export interface Brand { cell: string, bg: string, fg: string, accent: string }

/** Invented sponsors. */
export const BRANDS: Record<string, Brand> = {
    hexoil: { cell: 'hexoil', bg: '#ffc929', fg: '#1b1d26', accent: '#e2372b' },
    zenko: { cell: 'zenko', bg: '#17181f', fg: '#ffffff', accent: '#ff4b1f' },
    torko: { cell: 'torko', bg: '#d8262c', fg: '#ffffff', accent: '#ffd23f' },
    palmera: { cell: 'palmera', bg: '#0f8f9c', fg: '#fff6df', accent: '#ff9f4a' },
    radio: { cell: 'radio', bg: '#f6f3ec', fg: '#23306b', accent: '#ff4b1f' },
    fizz: { cell: 'fizz', bg: '#ff6a3d', fg: '#ffffff', accent: '#ffe08a' },
    mira: { cell: 'mira', bg: '#1f4fb4', fg: '#ffffff', accent: '#ffc929' },
    grid: { cell: 'grid', bg: '#f6f3ec', fg: '#15171c', accent: '#1aa260' },
    logo: { cell: 'logo', bg: '#ff4b1f', fg: '#ffffff', accent: '#17181f' },
    bayline: { cell: 'bayline', bg: '#ffffff', fg: '#0d5c8c', accent: '#56b6dd' },
}

const CELLS: Record<string, Cell> = {
    hexoil: [0, 0, 4, 1], zenko: [4, 0, 4, 1], torko: [8, 0, 4, 1], palmera: [12, 0, 4, 1],
    radio: [0, 1, 4, 1], fizz: [4, 1, 4, 1], mira: [8, 1, 4, 1], grid: [12, 1, 4, 1],
    logo: [0, 2, 4, 1], bayline: [4, 2, 4, 1], start: [8, 2, 4, 1], finish: [12, 2, 4, 1],
    solara: [8, 3, 8, 1],
    chevR: [0, 4, 2, 2], chevL: [2, 4, 2, 2], arrowUp: [4, 4, 1, 2], arrowL: [5, 4, 1, 2], arrowR: [6, 4, 1, 2], shortcut: [7, 4, 4, 1], closed: [7, 5, 4, 1], detour: [11, 4, 4, 1],
    slow: [11, 5, 3, 1], d50: [14, 5, 1, 1], d100: [15, 5, 1, 1], d150: [15, 4, 1, 1],
    n1: [0, 6, 1, 1], n2: [1, 6, 1, 1], n3: [2, 6, 1, 1], n4: [3, 6, 1, 1], n5: [4, 6, 1, 1], n6: [5, 6, 1, 1], n7: [6, 6, 1, 1], n8: [7, 6, 1, 1],
    curve: [8, 6, 2, 2], jump: [10, 6, 2, 2], noentry: [12, 6, 2, 2], roadwork: [14, 6, 2, 2],
}

const F = {
    saira: '"NR Saira"', right: '"NR Righteous"', script: '"NR Kaushan"', bowlby: '"NR Bowlby"', arch: '"NR Archivo"',
}

/** Draws text centred in the box, scaled to fit. */
function text(c: Ctx, s: string, font: string, x: number, y: number, w: number, h: number, o: { italic?: number, align?: 'l' | 'c', size?: number } = {}) {
    let px = h * (o.size ?? 1)
    c.font = `${px}px ${font}, "Arial Narrow", Impact, sans-serif`
    const tw = c.measureText(s).width
    const k = Math.min(1, w / tw)
    px *= k
    c.save()
    c.font = `${px}px ${font}, "Arial Narrow", Impact, sans-serif`
    c.textBaseline = 'alphabetic'
    const m = c.measureText(s), up = m.actualBoundingBoxAscent, dn = m.actualBoundingBoxDescent
    c.translate(o.align === 'l' ? x : x + (w - m.width) / 2, y + (h + up - dn) / 2)
    if (o.italic) c.transform(1, 0, -o.italic, 1, 0, 0)
    c.fillText(s, 0, 0)
    c.restore()
}
const poly = (c: Ctx, p: number[]) => { c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); c.fill() }
const disc = (c: Ctx, x: number, y: number, r: number) => { c.beginPath(); c.arc(x, y, r, 0, 7); c.fill() }
const erase = (c: Ctx, f: () => void) => { c.globalCompositeOperation = 'destination-out'; f(); c.globalCompositeOperation = 'source-over' }

function drawLetters(c: Ctx) {
    const at = (k: string, f: (x: number, y: number, w: number, h: number) => void) => { const q = CELLS[k]; f(q[0] * CELL, q[1] * CELL, q[2] * CELL, q[3] * CELL) }
    at('hexoil', (x, y, w, h) => text(c, 'HEXOIL', F.right, x + 130, y + 24, w - 150, h - 48))
    at('zenko', (x, y, w, h) => { text(c, 'ZENKO', F.saira, x + 24, y + 20, 270, h - 40, { italic: 0.2 }); text(c, 'TYRES', F.saira, x + 318, y + 40, 170, h - 80, { italic: 0.2 }) })
    at('torko', (x, y, w, h) => text(c, 'TORKO', F.arch, x + 60, y + 22, w - 120, h - 44, { italic: 0.16 }))
    at('palmera', (x, y, w, h) => text(c, 'Palmera', F.script, x + 112, y + 14, w - 150, h - 28))
    at('radio', (x, y, w, h) => { text(c, 'RADIO SOLARA', F.saira, x + 28, y + 28, 300, h - 56); text(c, '98.3', F.bowlby, x + 350, y + 30, 140, h - 60) })
    at('fizz', (x, y, w, h) => text(c, 'FIZZ-O', F.bowlby, x + 90, y + 22, w - 180, h - 44))
    at('mira', (x, y, w, h) => text(c, 'MIRA SPARKS', F.saira, x + 116, y + 26, w - 140, h - 52, { italic: 0.12 }))
    at('grid', (x, y, w, h) => text(c, 'GRIDLINE', F.right, x + 34, y + 26, w - 130, h - 52))
    at('logo', (x, y, w, h) => text(c, 'NEED FOR SLOP', F.saira, x + 44, y + 22, w - 92, h - 44, { italic: 0.2 }))
    at('bayline', (x, y, w, h) => text(c, 'bayline', F.right, x + 130, y + 18, w - 180, h - 36))
    at('start', (x, y, w, h) => text(c, 'START', F.saira, x + 30, y + 14, w - 60, h - 28, { italic: 0.14 }))
    at('finish', (x, y, w, h) => text(c, 'FINISH', F.saira, x + 30, y + 14, w - 60, h - 28, { italic: 0.14 }))
    at('solara', (x, y, w, h) => text(c, 'SOLARA BAY STREET SERIES', F.saira, x + 30, y + 30, w - 60, h - 60))
    const chev = (x: number, y: number, w: number, h: number, d: number) => { for (const o of [-0.02, 0.32, 0.66]) { const a = d > 0 ? x + w * (o + 0.05) : x + w * (0.95 - o), s = w * 0.16 * d, k = w * 0.17 * d; poly(c, [a, y + h * 0.1, a + s, y + h * 0.1, a + s + k, y + h * 0.5, a + s, y + h * 0.9, a, y + h * 0.9, a + k, y + h * 0.5]) } }
    at('chevR', (x, y, w, h) => chev(x, y, w, h, 1)); at('chevL', (x, y, w, h) => chev(x, y, w, h, -1))
    at('arrowUp', (x, y, w, h) => { const m = x + w / 2; poly(c, [m, y + 14, m + 42, y + 96, m + 12, y + 96, m + 12, y + h - 14, m - 12, y + h - 14, m - 12, y + 96, m - 42, y + 96]) })
    const turn = (x: number, y: number, w: number, h: number, d: number) => { const m = x + w / 2; c.lineWidth = 22; c.beginPath(); c.moveTo(m - 22 * d, y + h - 14); c.lineTo(m - 22 * d, y + 120); c.quadraticCurveTo(m - 22 * d, y + 74, m + 14 * d, y + 74); c.stroke(); poly(c, [m + 10 * d, y + 28, m + 56 * d, y + 74, m + 10 * d, y + 120]) }
    at('arrowL', (x, y, w, h) => turn(x, y, w, h, -1)); at('arrowR', (x, y, w, h) => turn(x, y, w, h, 1))
    at('shortcut', (x, y, w, h) => text(c, 'SHORTCUT', F.saira, x + 30, y + 16, w - 60, h - 32, { italic: 0.12 }))
    at('closed', (x, y, w, h) => text(c, 'ROAD CLOSED', F.saira, x + 24, y + 20, w - 48, h - 40))
    at('detour', (x, y, w, h) => text(c, 'RACE EVENT', F.saira, x + 24, y + 20, w - 48, h - 40))
    at('slow', (x, y, w, h) => text(c, 'SLOW', F.saira, x + 24, y + 8, w - 48, h - 16))
    for (const [k, s] of [['d50', '50'], ['d100', '100'], ['d150', '150']]) at(k, (x, y, w, h) => text(c, s, F.saira, x + 12, y + 14, w - 24, h - 28))
    for (let i = 1; i <= 8; i++) at('n' + i, (x, y, w, h) => text(c, String(i), F.saira, x + 14, y + 10, w - 28, h - 20))
    at('curve', (x, y, w) => { c.lineWidth = 26; c.beginPath(); c.moveTo(x + 104, y + 208); c.lineTo(x + 104, y + 150); c.quadraticCurveTo(x + 104, y + 104, x + 150, y + 96); c.stroke(); poly(c, [x + 142, y + 56, x + 196, y + 88, x + 154, y + 134]); void w })
    at('jump', (x, y) => { poly(c, [x + 56, y + 190, x + 150, y + 150, x + 150, y + 190]); c.lineWidth = 14; c.beginPath(); c.arc(x + 128, y + 140, 62, -2.4, -0.7); c.stroke(); poly(c, [x + 160, y + 70, x + 196, y + 112, x + 150, y + 112]) })
    at('noentry', (x, y) => c.fillRect(x + 62, y + 108, 132, 40))
    at('roadwork', (x, y) => { poly(c, [x + 128, y + 70, x + 196, y + 190, x + 60, y + 190]) })
}
function drawShapes(c: Ctx) {
    const at = (k: string, f: (x: number, y: number, w: number, h: number) => void) => { const q = CELLS[k]; f(q[0] * CELL, q[1] * CELL, q[2] * CELL, q[3] * CELL) }
    at('hexoil', (x, y) => { const p: number[] = []; for (let i = 0; i < 6; i++) p.push(x + 72 + Math.cos(i * Math.PI / 3 + Math.PI / 6) * 46, y + 64 + Math.sin(i * Math.PI / 3 + Math.PI / 6) * 46); poly(c, p); erase(c, () => poly(c, [x + 80, y + 36, x + 52, y + 72, x + 70, y + 72, x + 62, y + 94, x + 92, y + 58, x + 73, y + 58])) })
    at('zenko', (x, y) => poly(c, [x + 326, y + 14, x + 512, y + 14, x + 512, y + 114, x + 302, y + 114]))
    at('torko', (x, y, w) => { c.fillRect(x, y + 6, w, 10); c.fillRect(x, y + 112, w, 10) })
    at('palmera', (x, y, w) => { disc(c, x + 66, y + 58, 38); erase(c, () => { for (let i = 0; i < 4; i++) c.fillRect(x + 20, y + 62 + i * 9, 100, 3 + i) }); c.fillRect(x, y + 108, w, 8) })
    at('radio', (x, y) => { c.beginPath(); c.roundRect(x + 340, y + 16, 160, 96, 20); c.fill() })
    at('fizz', (x, y) => { disc(c, x + 40, y + 44, 20); disc(c, x + 62, y + 88, 13); disc(c, x + 26, y + 92, 8); disc(c, x + 470, y + 40, 14); disc(c, x + 452, y + 84, 22) })
    at('mira', (x, y) => { poly(c, [x + 70, y + 10, x + 32, y + 72, x + 58, y + 72, x + 44, y + 118, x + 98, y + 52, x + 68, y + 52, x + 88, y + 10]) })
    at('grid', (x, y) => { for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) if ((i + j) % 2 === 0) c.fillRect(x + 424 + i * 18, y + 28 + j * 18, 18, 18) })
    at('logo', (x, y) => { poly(c, [x, y, x + 34, y, x + 8, y + 128, x, y + 128]); poly(c, [x + 504, y, x + 512, y, x + 512, y + 128, x + 478, y + 128]) })
    at('bayline', (x, y) => { c.lineWidth = 13; c.lineCap = 'round'; for (let k = 0; k < 3; k++) { c.beginPath(); for (let i = 0; i <= 20; i++) c.lineTo(x + 30 + i * 4.2, y + 40 + k * 24 + Math.sin(i / 20 * 6.28) * 8); c.stroke() } })
    at('closed', (x, y, w) => { for (let i = 0; i < 16; i++) { poly(c, [x + i * 32, y, x + i * 32 + 16, y, x + i * 32 + 8, y + 12, x + i * 32 - 8, y + 12]); poly(c, [x + i * 32, y + 116, x + i * 32 + 16, y + 116, x + i * 32 + 8, y + 128, x + i * 32 - 8, y + 128]) } void w })
    at('noentry', (x, y) => disc(c, x + 128, y + 128, 104))
    at('curve', (x, y) => { poly(c, [x + 128, y + 12, x + 244, y + 128, x + 128, y + 244, x + 12, y + 128]) })
    at('jump', (x, y) => { poly(c, [x + 128, y + 12, x + 244, y + 128, x + 128, y + 244, x + 12, y + 128]) })
}

const INF = 1e20
function edt1d(f: Float64Array, d: Float64Array, v: Int32Array, z: Float64Array, n: number) {
    let k = 0
    v[0] = 0; z[0] = -INF; z[1] = INF
    for (let q = 1; q < n; q++) {
        let s: number
        do { const r = v[k]; s = (f[q] - f[r] + q * q - r * r) / (q - r) / 2 } while (s <= z[k] && --k > -1)
        k++
        v[k] = q; z[k] = s; z[k + 1] = INF
    }
    k = 0
    for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; const r = v[k]; d[q] = f[r] + (q - r) * (q - r) }
}
async function edt(g: Float32Array) {
    const m = Math.max(W, H), f = new Float64Array(m), d = new Float64Array(m), v = new Int32Array(m), z = new Float64Array(m + 1)
    for (let x = 0; x < W; x++) { if (x % 64 === 0) await breathe(); let any = false; for (let y = 0; y < H; y++) { f[y] = g[y * W + x]; if (f[y] < INF) any = true } if (!any) continue; edt1d(f, d, v, z, H); for (let y = 0; y < H; y++) g[y * W + x] = d[y] }
    for (let y = 0; y < H; y++) { if (y % 64 === 0) await breathe(); for (let x = 0; x < W; x++) f[x] = g[y * W + x]; edt1d(f, d, v, z, W); for (let x = 0; x < W; x++) g[y * W + x] = d[x] }
}
async function field(draw: (c: Ctx) => void): Promise<Uint8Array> {
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H
    const c = cv.getContext('2d', { willReadFrequently: true })!
    c.fillStyle = c.strokeStyle = '#fff'
    draw(c)
    const px = c.getImageData(0, 0, W, H).data, out = new Float32Array(W * H), inn = new Float32Array(W * H), r = new Uint8Array(W * H)
    for (let i = 0; i < W * H; i++) {
        const a = px[i * 4 + 3] / 255
        out[i] = a >= 1 ? 0 : a <= 0 ? INF : Math.max(0, 0.5 - a) ** 2
        inn[i] = a >= 1 ? INF : a <= 0 ? 0 : Math.max(0, a - 0.5) ** 2
    }
    await breathe()
    await edt(out); await edt(inn)
    for (let i = 0; i < W * H; i++) r[i] = Math.max(0, Math.min(255, Math.round((0.5 - (Math.sqrt(out[i]) - Math.sqrt(inn[i])) / (2 * SPREAD)) * 255)))
    return r
}

let atlas: Promise<THREE.DataTexture> | null = null
/** The shared sign atlas; built once per page. */
export function signAtlas(): Promise<THREE.DataTexture> {
    return atlas ??= (async () => {
        await Promise.all([['NR Saira', saira], ['NR Righteous', righteous], ['NR Kaushan', kaushan], ['NR Bowlby', bowlby], ['NR Archivo', archivo]].map(async ([n, u]) => {
            const f = new FontFace(n, `url(${u})`)
            document.fonts.add(await f.load())
        })).catch(() => { /* falls back to system fonts */ })
        const a = await field(drawLetters), b = await field(drawShapes), data = new Uint8Array(W * H * 2)
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const s = (H - 1 - y) * W + x, o = (y * W + x) * 2; data[o] = a[s]; data[o + 1] = b[s] }
        const t = new THREE.DataTexture(data, W, H, THREE.RGFormat, THREE.UnsignedByteType)
        t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter
        t.generateMipmaps = true; t.anisotropy = 8; t.unpackAlignment = 1
        t.userData.shared = true
        t.needsUpdate = true
        return t
    })()
}

/** uv rect (u0, v0, u1, v1) of a cell. */
export function signUv(name: string): [number, number, number, number] {
    const c = CELLS[name] ?? CELLS.logo
    return [c[0] * CELL / W, 1 - (c[1] + c[3]) * CELL / H, (c[0] + c[2]) * CELL / W, 1 - c[1] * CELL / H]
}

/** GLSL: coverage of lettering (x) and second colour (y) at an atlas uv. */
export const SIGN_GLSL = /* glsl */`
uniform sampler2D uSigns;
vec2 signAt(vec2 uv) {
    vec2 d = texture2D(uSigns, uv).rg - 0.5;
    vec2 w = fwidth(uv) * vec2(${W}.0, ${H}.0);
    float px = max(length(w) * 0.7071, 0.15) / ${(2 * SPREAD).toFixed(1)};
    return clamp(d / px + 0.5, 0.0, 1.0);
}`
