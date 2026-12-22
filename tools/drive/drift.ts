// How a slide feels, in numbers: slip angle (deg) / yaw rate (deg/s) / speed (km/h) every 0.2 s, through the keyboard
// shaping of the game, and what the chase camera does meanwhile (turn rate, jerk, turns back and forth). bun tools/drive/drift.ts [car|all] [scenario|all] [kmh list, e.g. 60,110,160]
import { cars, drive, field, fresh } from './lib'
import { clamp, lerp } from '../../web/src/race/track'
import { RaceCamera, type CamTarget } from '../../web/src/race/camera'
import type { Vehicle } from '../../web/src/race/vehicle'

/** W throttle, S brake, A/D steer, _ handbrake, as [keys, seconds] */
const SCENARIOS: Record<string, string> = {
    tap: 'WD:0.35 WD_:0.25 WD:2.6',
    'tap, half throttle': 'WD:0.35 WD_:0.25 D:0.35 WD:0.25 D:0.35 WD:0.25 D:0.35 WD:1',
    'tap, corrected': 'WD:0.35 WD_:0.25 WD:0.5 W:0.25 WD:0.3 W:0.25 WD:0.3 W:0.25 WD:0.3 W:0.6',
    hold: 'D:0.35 D_:3.4',
    'change of sides': 'WD:0.35 WD_:0.25 WD:0.6 WA:0.5 WA_:0.2 WA:1.6',
    'good release': 'WD:0.35 WD_:0.25 WD:0.6 WA:0.25 W:1.8',
    'late release': 'WD:0.35 WD_:0.25 WD:0.9 W:2',
    lift: 'WD:0.7 D:0.6 WD:1.8',
    brake: 'WD:0.7 SD:0.4 WD:1.8',
    power: 'WD:3',
}
const [who = 'all', what = 'all', speeds = '60,110,160'] = process.argv.slice(2)
const track = field()

/** Same shaping as input.ts. */
export function keys(script: string) {
    const plan = script.split(' ').map(x => { const [k, t] = x.split(':'); return { k, t: +t } })
    let steer = 0, gas = 0, left = plan[0].t, i = 0
    return (dt: number, v: Vehicle) => {
        left -= dt
        if (left <= 0 && i < plan.length - 1) { i++; left += plan[i].t }
        const k = plan[i].k, want = (k.includes('D') ? 1 : 0) - (k.includes('A') ? 1 : 0)
        const calm = clamp((v.kmh - 40) / 220, 0, 1), rate = want === 0 || want * steer < 0 ? lerp(9.5 - 1.5 * calm, 5, v.slide) : lerp(7.5 - 4.3 * calm, 3.4, v.slide)
        steer += clamp(want - steer, -rate * dt, rate * dt)
        gas += clamp((k.includes('W') ? 1 : 0) - gas, -12 * dt, 7 * dt)
        return { steer, throttle: gas, brake: k.includes('S') ? 1 : 0, handbrake: k.includes('_') }
    }
}
export const length = (script: string) => script.split(' ').reduce((a, x) => a + +x.split(':')[1], 0)

/** The chase camera of the game on a car, sampled at 60 frames per second. */
export function watch(v: Vehicle) {
    const cam = new RaceCamera(1.6, track), t: CamTarget = { pos: v.pos.clone(), quat: cam.cam.quaternion.clone(), yaw: 0, travel: 0, speed: 0, vTop: v.tune.vTop, ax: 0, nitro: 0, draft: 0, airborne: false, rough: 0, height: 1.35, halfL: v.halfL }
    let last = NaN, lastRate = 0, turnSign = 0, slipSign = 0, turned = false
    const r = { rate: 0, jerk: 0, turns: 0, back: 0, look: 0, rates: [] as number[] }
    return {
        r, frame() {
            Object.assign(t, { yaw: v.yaw, travel: Math.atan2(-v.vel.x, -v.vel.z), speed: v.speed, ax: v.ax }); t.pos.copy(v.pos)
            cam.update(1 / 60, t, false)
            const e = cam.cam.matrixWorld; cam.cam.updateMatrixWorld()
            const yaw = Math.atan2(e.elements[8], e.elements[10]) * 57.3
            if (Number.isFinite(last)) {
                const rate = ((yaw - last + 540) % 360 - 180) * 60
                r.rate = Math.max(r.rate, Math.abs(rate)); r.jerk = Math.max(r.jerk, Math.abs(rate - lastRate) * 60); r.rates.push(rate)
                // a new slide in the other direction may turn the view, anything else may not
                const slip = Math.abs(v.slipAngle) > 0.12 ? Math.sign(v.slipAngle) : slipSign
                if (slip !== slipSign) { slipSign = slip; turnSign = 0; turned = false }
                if (Math.abs(rate) > 1) { if (turnSign && Math.sign(rate) !== turnSign) { r.back += Math.abs(rate) / 60; if (!turned && Math.abs(v.slipAngle) > 0.12) { r.turns++; turned = true } } else { turnSign = Math.sign(rate); turned = false } }
                r.look = Math.max(r.look, Math.abs(((yaw - t.travel * 57.3 + 540) % 360) - 180))
                lastRate = rate
            }
            last = yaw
        },
    }
}

if (import.meta.main) for (const [name, script] of Object.entries(SCENARIOS).filter(([n]) => what === 'all' || n === what)) {
    console.log(`\n== ${name}: ${script}`)
    for (const c of (await cars()).filter(c => who === 'all' || c.name === who)) for (const kmh of speeds.split(',').map(Number)) {
        const v = fresh(c, 0.4, track, kmh), read = keys(script), out: string[] = []
        const cam = watch(v)
        let n = 0, peakYaw = 0, peakSlip = 0
        drive(v, track, () => read(1 / 120, v), (_, v) => {
            peakYaw = Math.max(peakYaw, Math.abs(v.yawRate) * 57.3); peakSlip = Math.max(peakSlip, Math.abs(v.slipAngle) * 57.3)
            if (n % 2 === 0) cam.frame()
            if (n++ % 24 === 0) out.push(`${Math.round(-v.slipAngle * 57.3)}/${Math.round(-v.yawRate * 57.3)}/${Math.round(v.kmh)}`)
            return false
        }, length(script))
        console.log(`${c.name.padEnd(9)}${String(kmh).padStart(4)}  peak ${Math.round(peakSlip)}deg ${Math.round(peakYaw)}deg/s | camera ${Math.round(cam.r.rate)}deg/s ${Math.round(cam.r.jerk)}deg/s2 off travel ${Math.round(cam.r.look)}deg turns back ${cam.r.turns}x ${cam.r.back.toFixed(1)}deg | `, out.join(' '))
    }
}
