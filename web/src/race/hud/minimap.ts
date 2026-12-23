// The minimap: the road ahead, heading up, with everybody on it. Drawn at 30 Hz on a small canvas.
import type { Track } from '../track'
import type { HudCar } from './state'

const VIEW = 230            // meters from your car to the edge
const COLORS = { rival: '#14171c', friend: '#178a4c', police: '#2f6fe0' }

export class Minimap {
    readonly el: HTMLCanvasElement
    private g: CanvasRenderingContext2D
    private road = new Path2D()
    private cuts = new Path2D()
    private last = 0
    private width: number

    constructor(private track: Track, parent: Element) {
        const c = this.el = document.createElement('canvas')
        c.className = 'hud-map'
        parent.appendChild(c)
        this.g = c.getContext('2d')!
        this.width = Math.max(22, track.width * 1.7)
        const trace = (p: Path2D, t: Track) => {
            p.moveTo(t.px[0], t.pz[0])
            for (let i = 2; i < t.n; i += 2) p.lineTo(t.px[i], t.pz[i])
            if (t.closed) p.closePath(); else p.lineTo(t.px[t.n - 1], t.pz[t.n - 1])
        }
        trace(this.road, track)
        for (const b of track.branches) trace(this.cuts, b.track)
    }
    resize(): void {
        const s = Math.round((this.el.clientWidth || 200) * Math.min(2, window.devicePixelRatio || 1))
        if (this.el.width !== s) this.el.width = this.el.height = s
    }
    draw(cars: HudCar[], now: number): void {
        if (now - this.last < 33) return
        this.last = now
        this.resize()
        const g = this.g, S = this.el.width, me = cars.find(c => c.kind === 'player')
        if (!me || !S) return
        const k = S / 2 / VIEW, cx = S / 2, cy = S * .66, cos = Math.cos(me.yaw), sin = Math.sin(me.yaw)
        const at = (x: number, z: number): [number, number] => { const dx = x - me.x, dz = z - me.z; return [cx + (cos * dx - sin * dz) * k, cy + (sin * dx + cos * dz) * k] }
        g.setTransform(1, 0, 0, 1, 0, 0)
        g.clearRect(0, 0, S, S)
        g.lineJoin = g.lineCap = 'round'
        g.setTransform(k * cos, k * sin, -k * sin, k * cos, cx - k * (cos * me.x - sin * me.z), cy - k * (sin * me.x + cos * me.z))
        g.strokeStyle = '#14171c'
        g.lineWidth = this.width * .7 + 4 / k; g.stroke(this.cuts); g.lineWidth = this.width + 5 / k; g.stroke(this.road)
        g.strokeStyle = '#d6cfbf'; g.lineWidth = this.width * .7; g.stroke(this.cuts)
        g.strokeStyle = '#f6f3ec'; g.lineWidth = this.width; g.stroke(this.road)
        const f = this.track.frameAt(this.track.closed ? this.track.startS : this.track.finishS), w = this.width * .75
        g.lineCap = 'butt'
        for (const [col, dash] of [['#14171c', []], ['#ffffff', [w / 4, w / 4]]] as [string, number[]][]) {
            g.setLineDash(dash); g.strokeStyle = col; g.lineWidth = 11
            g.beginPath(); g.moveTo(f.pos.x - f.right.x * w, f.pos.z - f.right.z * w); g.lineTo(f.pos.x + f.right.x * w, f.pos.z + f.right.z * w); g.stroke()
        }
        g.setLineDash([]); g.setTransform(1, 0, 0, 1, 0, 0)
        const u = S / 200
        for (const c of cars) {
            if (c === me || c.finished) continue
            let [x, y] = at(c.x, c.z)
            const m = 7 * u, out = x < m || y < m || x > S - m || y > S - m
            if (out && c.kind !== 'police') continue
            if (c.kind === 'ghost') { g.strokeStyle = '#14171c'; g.lineWidth = 5 * u; g.beginPath(); g.arc(x, y, 4.4 * u, 0, 7); g.stroke(); g.strokeStyle = c.color; g.lineWidth = 2.6 * u; g.stroke(); continue }
            x = Math.max(m, Math.min(S - m, x)); y = Math.max(m, Math.min(S - m, y))
            const flash = c.kind === 'police' && Math.floor(now / 180) % 2
            g.fillStyle = flash ? '#ff3b2f' : COLORS[c.kind as keyof typeof COLORS] ?? c.color
            g.strokeStyle = '#fff'; g.lineWidth = 2 * u
            g.beginPath(); if (c.kind === 'police') g.rect(x - 5 * u, y - 5 * u, 10 * u, 10 * u); else g.arc(x, y, 5.2 * u, 0, 7)
            g.fill(); g.stroke()
        }
        g.beginPath(); g.moveTo(cx, cy - 12 * u); g.lineTo(cx + 9 * u, cy + 9 * u); g.lineTo(cx, cy + 4.5 * u); g.lineTo(cx - 9 * u, cy + 9 * u); g.closePath()
        g.lineJoin = 'round'; g.strokeStyle = '#fff'; g.lineWidth = 5 * u; g.stroke(); g.fillStyle = '#ff4b1f'; g.fill()
    }
}
