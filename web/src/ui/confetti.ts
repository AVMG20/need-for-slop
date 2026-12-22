// A short burst of paper, thrown from both sides. Canvas, removes itself.
import { h, reducedMotion } from './dom'

const COLORS = ['#ff4b1f', '#f6f3ec', '#ffc929', '#14171c']
export function confetti(host: HTMLElement): void {
    if (reducedMotion()) return
    const cv = h<HTMLCanvasElement>('canvas.confetti')
    host.append(cv)
    const w = cv.width = cv.clientWidth, H = cv.height = cv.clientHeight, g = cv.getContext('2d')!, u = H / 720
    const bits = Array.from({ length: 130 }, (_, i) => {
        const left = i % 2 === 0, a = (left ? -1 : -2.14) + (Math.random() - .5) * .9, v = (620 + Math.random() * 620) * u
        return { x: left ? 0 : w, y: H * .72, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: Math.random() * 6, vr: (Math.random() - .5) * 14, s: (6 + Math.random() * 8) * u, c: COLORS[i % 4], t: Math.random() * 6 }
    })
    const t0 = performance.now(); let last = t0
    const step = (now: number) => {
        const dt = Math.min(.04, (now - last) / 1000), age = (now - t0) / 1000; last = now
        g.clearRect(0, 0, w, H)
        for (const b of bits) {
            b.vy += 900 * u * dt; b.vx *= 1 - 1.3 * dt; b.vy *= 1 - 1.1 * dt
            b.x += b.vx * dt; b.y += b.vy * dt; b.r += b.vr * dt
            g.save(); g.translate(b.x, b.y); g.rotate(b.r); g.scale(1, Math.cos(age * 7 + b.t)); g.fillStyle = b.c; g.fillRect(-b.s / 2, -b.s * .32, b.s, b.s * .64); g.restore()
        }
        if (age < 3.4) requestAnimationFrame(step); else cv.remove()
    }
    requestAnimationFrame(step)
}
