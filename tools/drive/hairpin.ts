// Is sliding worth it? Best time through a corner with and without the handbrake, over many braking points and taps,
// from 110 m before to 110 m after it. bun tools/drive/hairpin.ts
import { Track } from '../../web/src/race/track'
import { NO_INPUT } from '../../web/src/race/vehicle'
import { cars, drive, f1, fresh } from './lib'
const rad = Math.PI / 180
function corner(radius: number, turn: number): Track {
    const pts: number[][] = []
    for (let z = 500; z > 0; z -= 25) pts.push([0, z])
    let x = 0, z = 0, a = 0
    const steps = Math.ceil(turn / 6)
    for (let i = 0; i <= steps; i++) { a = i / steps * turn * rad; x = radius * (1 - Math.cos(a)); z = -radius * Math.sin(a); pts.push([x, z]) }
    for (let d = 25; d < 420; d += 25) pts.push([x + Math.sin(a) * d, z - Math.cos(a) * d])
    return new Track({ id: `c${radius}-${turn}`, theme: 'downtown', closed: false, width: 13, points: pts, edge: 'wall', day: 'noon', color: '#fff', wetNight: false, pin: [0, 0] } as any)
}
const rows: any[] = []
for (const [r, turn] of [[10, 170], [16, 150], [25, 90], [60, 80]]) for (const c of (await cars()).filter(c => ['Pip', 'Sprint', 'Brawler', 'Phantom'].includes(c.name))) {
    const t = corner(r, turn), best = { grip: 1e9, slide: 1e9 }, how: any = {}
    for (const slide of [false, true]) for (const brakeAt of [15, 25, 35, 45, 60, 80]) for (const vIn of [10, 13, 16, 19, 23, 28]) for (const tap of slide ? [0.12, 0.25, 0.4] : [0]) for (const early of slide ? [4, 10, 18] : [0]) {
        const v = fresh(c, 0.4, t, 110)
        v.placeAt(t, 390, -4.2, 0); v.frozen = false; v.vel.set(v.forwardX * 30, 0, v.forwardZ * 30); v.gear = v.tune.gearFor(30) + 1
        let hb = 0, done = false, hits = 0
        const out = 500 + r * turn * rad
        const time = drive(v, t, (_, v) => {
            const s = v.mainS, u = Math.max(1, Math.hypot(v.vel.x, v.vel.z)), inside = s > 490 && s < out - 6
            const look = 5 + u * 0.4, p = t.pointAt(s + look, inside ? 4 : s > out ? -3 : s > 500 - look ? 3.5 : -4.2)
            const dx = p.x - v.pos.x, dz = p.z - v.pos.z, vx = v.vel.x / u, vz = v.vel.z / u
            const right = -dx * vz + dz * vx, want = 2 * right / (dx * dx + dz * dz) * u * u / v.latLimit(u)
            const wide = Math.sign(v.slipAngle) * Math.max(0, Math.abs(v.slipAngle) - 0.45)
            if (slide && !done && s > 500 - early) { hb = tap; done = true }
            if (hb > 0) hb -= 1 / 120
            const braking = s > 500 - brakeAt && s < 500 && u > vIn
            return { ...NO_INPUT, steer: Math.max(-1, Math.min(1, want * 1.1 + (hb > 0 ? 1 : 0) + wide * 1.5)), throttle: braking || (inside && s < (500 + out) / 2 - 4 && u > vIn + 3) ? 0 : 1, brake: braking ? 1 : 0, handbrake: hb > 0 }
        }, (_, v) => { for (const e of v.events) if (e.type === 'impact' && e.speed > 2) hits++; return v.mainS > out + 110 || hits > 0 }, 25)
        if (!hits && time < best[slide ? 'slide' : 'grip']) { best[slide ? 'slide' : 'grip'] = time; how[slide ? 's' : 'g'] = `${brakeAt}/${vIn}${slide ? `/${tap}/${early}` : ''}` }
    }
    rows.push({ corner: `${r} m, ${turn} deg`, car: c.name, grip: f1(best.grip, 2), slide: f1(best.slide, 2), 'slide costs': f1(best.slide - best.grip, 2), how: `${how.g}  ${how.s}` })
}
console.table(rows)
