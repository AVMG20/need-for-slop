// The painted ground of the map model: land, districts, beaches, roads, and the shallow water around the coast.
import * as THREE from 'three'
import { APRONS, COASTS, COUNTRY, countryAt, getLots, onField, ROADS, RUNWAY, STREAMS, urban, WORLD_HALF, type Country } from '../../shared/world'

export const S = .1                       // map model units per meter
export const EDGE = WORLD_HALF + 60       // the model ends a little outside the world

/** Landscape colours; `countryAt` says how much of each is at a place. */
const LANDSCAPE: Record<Country, string> = { island: '#a9b588', canyon: '#d59a70', mountain: '#aab69a', desert: '#e0c998', forest: '#8fb27a', hills: '#a9c48c', coast: '#cdd3a0' }
const GRASS = '#b0c792', GRASS_LIGHT = '#b7cc99', PAVED = '#d9d3c6', PAVED_GREEN = '#c6cfac'

type Ctx = CanvasRenderingContext2D
function canvas(size: number): [HTMLCanvasElement, Ctx] {
    const c = document.createElement('canvas'); c.width = c.height = size
    const g = c.getContext('2d')!
    const k = size / (EDGE * 2)
    g.setTransform(k, 0, 0, k, size / 2, size / 2)      // draw in world meters, x right, z down
    g.lineJoin = g.lineCap = 'round'
    return [c, g]
}
function shape(g: Ctx, pts: readonly (readonly number[])[], close = true): void {
    g.beginPath()
    pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))
    if (close) g.closePath()
}
/** Mainland and islands as one path. */
function coast(g: Ctx): void {
    g.beginPath()
    for (const c of COASTS) { c.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath() }
}
function texture(c: HTMLCanvasElement, color = true): THREE.CanvasTexture {
    const t = new THREE.CanvasTexture(c)
    if (color) t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = 8
    t.generateMipmaps = true
    t.minFilter = THREE.LinearMipmapLinearFilter
    return t
}

/** Smooth random field, 0..1. */
function field(x: number, z: number): number {
    const h = (i: number, j: number) => { const n = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return n - Math.floor(n) }
    const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v)
    return (h(i, j) * (1 - a) + h(i + 1, j) * a) * (1 - b) + (h(i, j + 1) * (1 - a) + h(i + 1, j + 1) * a) * b
}
/** Where people have built: a soft halo around streets and plots. Red = how close to them, green = yards of industry. */
function builtUp(size: number): Uint8ClampedArray {
    const [c, g] = canvas(size)
    g.fillStyle = '#000'; g.fillRect(-EDGE, -EDGE, EDGE * 2, EDGE * 2)
    g.globalCompositeOperation = 'lighter'
    const lots = getLots()
    for (const [grow, colour] of [[46, '#400000'], [26, '#600000'], [10, '#600000']] as const) {
        g.fillStyle = g.strokeStyle = colour
        const all = new Path2D()
        for (const l of lots) if (l.h) all.addPath(new Path2D(`M${-l.w / 2 - grow} ${-l.d / 2 - grow}h${l.w + grow * 2}v${l.d + grow * 2}h${-l.w - grow * 2}z`), new DOMMatrix().translate(l.x, l.z).rotate(-l.rot * 180 / Math.PI))
        g.fill(all)
    }
    const yards = new Path2D()
    for (const l of lots) if (l.kind === 'warehouse' || l.kind === 'factory') { yards.moveTo(l.x + 62, l.z); yards.arc(l.x, l.z, 62, 0, 7) }
    g.fillStyle = '#00ff00'; g.fill(yards)
    // blur by going small and back up
    const s = document.createElement('canvas'); s.width = s.height = size / 4
    const sg = s.getContext('2d')!; sg.imageSmoothingQuality = 'high'; sg.drawImage(c, 0, 0, size / 4, size / 4)
    const o = document.createElement('canvas'); o.width = o.height = size
    const og = o.getContext('2d')!; og.imageSmoothingQuality = 'high'; og.drawImage(s, 0, 0, size, size)
    return og.getImageData(0, 0, size, size).data
}
/** The colour of the land: soft landscapes that run into each other, and the paved city that thins out into gardens. */
function groundColour(size: number): HTMLCanvasElement {
    const rgb = (hex: string) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)), cell = EDGE * 2 / size
    const land = COUNTRY.map(k => [k, rgb(LANDSCAPE[k])] as const).reverse(), grass = rgb(GRASS), light = rgb(GRASS_LIGHT), paved = rgb(PAVED), garden = rgb(PAVED_GREEN), built = builtUp(size)
    const out = document.createElement('canvas'); out.width = out.height = size
    const g = out.getContext('2d')!, img = g.createImageData(size, size), px = [0, 0, 0]
    const mix = (to: readonly number[], t: number) => { for (let c = 0; c < 3; c++) px[c] += (to[c] - px[c]) * t }
    for (let j = 0, k = 0; j < size; j++) for (let i = 0; i < size; i++, k++) {
        const x = (i + .5) * cell - EDGE, z = (j + .5) * cell - EDGE, n = (field(x / 310, z / 310) - .5) * .7 + (field(x / 105 + 9, z / 105) - .5) * .3
        px[0] = grass[0]; px[1] = grass[1]; px[2] = grass[2]
        mix(light, Math.min(1, Math.max(0, n * 7 + .5)))
        const c = countryAt(x, z)
        for (const [kind, colour] of land) if (c[kind] > 0) mix(colour, c[kind])
        for (let q = 0; q < 3; q++) px[q] *= 1 + n * .07
        const near = built[k * 4] / 255
        if (near > .01) { const u = urban(x, z), centre = Math.min(1, Math.max(0, (u - .28) * 2.6)); mix(garden, near * .75); mix(paved, near * centre) }
        mix(paved, built[k * 4 + 1] / 255 * .85)
        for (let q = 0; q < 3; q++) img.data[k * 4 + q] = px[q]
        img.data[k * 4 + 3] = 255
    }
    g.putImageData(img, 0, 0)
    return out
}

export function paintLand(size: number): { map: THREE.Texture, lights: THREE.Texture } {
    const [c, g] = canvas(size)
    g.fillStyle = '#e9d6a6'; g.fillRect(-EDGE, -EDGE, EDGE * 2, EDGE * 2)
    // land inside a beach rim
    g.save(); coast(g); g.clip()
    g.drawImage(groundColour(1024), -EDGE, -EDGE, EDGE * 2, EDGE * 2)
    coast(g); g.strokeStyle = '#eedcab'; g.lineWidth = 70; g.stroke()
    g.restore()
    for (const [i, [a0, a1, b0, b1]] of [...APRONS, RUNWAY].entries()) { shape(g, [onField(a0, b0), onField(a1, b0), onField(a1, b1), onField(a0, b1)]); g.fillStyle = i < APRONS.length ? '#c9c7bf' : '#8b8f98'; g.fill() }
    g.strokeStyle = '#f0efe8'; g.lineWidth = 4; g.setLineDash([34, 22]); shape(g, [onField(-600, -142), onField(600, -142)], false); g.stroke(); g.setLineDash([])
    g.fillStyle = '#5dbdd0'
    for (const s of STREAMS) for (let i = 0; i + 1 < s.points.length; i++) { const [x, z, , w] = s.points[i], b = s.points[i + 1]; for (let u = 0; u < 1; u += .25) { g.beginPath(); g.arc(x + (b[0] - x) * u, z + (b[1] - z) * u, w / 2 + 3, 0, 7); g.fill() } }
    for (const l of getLots()) if (l.kind === 'park') {
        g.save(); g.translate(l.x, l.z); g.rotate(-l.rot)
        g.fillStyle = '#8fbf6c'; g.fillRect(-l.w / 2, -l.d / 2, l.w, l.d)
        g.strokeStyle = '#efe3c4'; g.lineWidth = 5; g.beginPath(); g.moveTo(-l.w / 2, -l.d / 2); g.lineTo(l.w / 2, l.d / 2); g.moveTo(l.w / 2, -l.d / 2); g.lineTo(-l.w / 2, l.d / 2); g.stroke()
        g.restore()
    }
    const [lc, lg] = canvas(size / 2)
    lg.fillStyle = '#000'; lg.fillRect(-EDGE, -EDGE, EDGE * 2, EDGE * 2)
    const order = ['dirt', 'rural', 'mountain', 'street', 'avenue', 'highway']
    const roads = [...ROADS].sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind))
    for (const r of roads) { shape(g, r.points, false); g.strokeStyle = r.kind === 'dirt' ? '#b98a56' : r.kind === 'street' || r.kind === 'avenue' ? '#e4decf' : '#9aa585'; g.lineWidth = r.width + (r.kind === 'dirt' ? 4 : 13); g.stroke() }
    for (const r of roads) {
        shape(g, r.points, false); g.strokeStyle = r.kind === 'dirt' ? '#cfa06a' : '#8b8f98'; g.lineWidth = r.width + 2; g.stroke()
        shape(lg, r.points, false); lg.strokeStyle = r.kind === 'dirt' ? '#1c1206' : r.kind === 'highway' ? '#d9954c' : r.kind === 'avenue' ? '#8d5f35' : '#33230f'; lg.lineWidth = r.width; lg.stroke()
    }
    return { map: texture(c), lights: texture(lc) }
}

/** Sea colour with bands that follow the coast, like depth lines on a chart. */
export function paintSea(size: number): THREE.Texture {
    const [c, g] = canvas(size)
    g.fillStyle = '#2f8fb4'; g.fillRect(-EDGE, -EDGE, EDGE * 2, EDGE * 2)
    for (const [w, col] of [[760, '#379cbd'], [430, '#45abc6'], [210, '#5dbdd0'], [84, '#8ad3d9'], [40, '#d8f0ea']] as [number, string][]) { coast(g); g.strokeStyle = col; g.lineWidth = w; g.stroke() }
    return texture(c)
}

/** What is built up, in 10 m cells: trees keep off roads and plots. */
export class Mask {
    private n = Math.ceil(EDGE * 2 / 10)
    private bits = new Uint8Array(this.n * this.n)
    private i(v: number): number { return Math.floor((v + EDGE) / 10) }
    disc(x: number, z: number, r: number): void {
        const a = this.i(x - r), b = this.i(x + r), c = this.i(z - r), d = this.i(z + r)
        for (let j = Math.max(0, c); j <= Math.min(this.n - 1, d); j++) for (let i = Math.max(0, a); i <= Math.min(this.n - 1, b); i++) this.bits[j * this.n + i] = 1
    }
    free(x: number, z: number): boolean {
        const i = this.i(x), j = this.i(z)
        return i >= 0 && j >= 0 && i < this.n && j < this.n && !this.bits[j * this.n + i]
    }
}
export function inside(poly: readonly (readonly number[])[], x: number, z: number): boolean {
    let r = false
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
        const a = poly[i], b = poly[j]
        if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) r = !r
    }
    return r
}
