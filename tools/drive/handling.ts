// Handling numbers per car and upgrade stage: bun tools/drive/handling.ts
import { cars, drive, f1, field, fresh } from './lib'

const track = field()
const rows: any[] = []
for (const c of await cars()) for (const stage of [0, 0.5, 1]) {
    const row: any = { car: c.name, stage }
    let v = fresh(c, stage, track)
    row['0-100'] = f1(drive(v, track, () => ({ throttle: 1 }), (_, v) => v.kmh >= 100), 2)
    v = fresh(c, stage, track)
    drive(v, track, () => ({ throttle: 1 }), () => false, 45)
    row.top = f1(v.kmh, 0)
    v.nitro = 1
    v.pos.z = -300; v.proj.idx = -1
    drive(v, track, () => ({ throttle: 1, nitro: true }), (_, v) => !v.nitroActive && v.nitro < 0.05, 12)
    row['+n2o'] = f1(v.kmh, 0)
    v = fresh(c, stage, track, 100)
    const z = v.pos.z
    drive(v, track, () => ({ brake: 1 }), (_, v) => v.speed < 0.6)
    row['100-0 m'] = f1(Math.abs(v.pos.z - z))
    // steady cornering at 100 km/h, throttle to hold the speed
    v = fresh(c, stage, track, 100)
    let r = 0, tHalf = 0
    drive(v, track, (_, v) => ({ steer: 1, throttle: v.kmh < 100 ? 0.8 : 0.3 }), (t, v) => { if (!tHalf && Math.abs(v.yawRate * v.speed) > 0.6 * v.tune.latG) tHalf = t; r = v.speed / Math.abs(v.yawRate); return t > 2.5 }, 3)
    row['g@100'] = f1(v.speed * v.speed / r / 9.81, 2); row['r@100'] = f1(r); row.answer = f1(tHalf * 1000, 0) + 'ms'
    // handbrake drift from 90 km/h: tap 0.25 s, keep steering in with full throttle
    v = fresh(c, stage, track, 90)
    let tIn = 0, max = 0, sum = 0, n = 0, min = 99
    drive(v, track, t => ({ steer: 1, throttle: 1, handbrake: t > 0.15 && t < 0.4 }), (t, v) => {
        if (!tIn && v.drifting) tIn = t - 0.15
        if (t > 1.5) { const b = Math.abs(v.slipAngle) * 57.3; max = Math.max(max, b); min = Math.min(min, b); sum += b; n++ }
        return t > 4
    }, 5)
    row.drift = f1(tIn * 1000, 0) + 'ms'; row.angle = `${f1(min, 0)}-${f1(max, 0)}`; row.vHold = f1(v.kmh, 0)
    const vIn = v.kmh
    const tOut = drive(v, track, () => ({ steer: 0, throttle: 1 }), (_, v) => v.driftDir === 0 && Math.abs(v.slipAngle) < 0.05, 4)
    row.exit = f1(tOut * 1000, 0) + 'ms'
    drive(v, track, () => ({ throttle: 1 }), () => false, 1)
    row['+1s'] = f1(v.kmh - vIn, 0)
    // which triggers work
    const trig = (name: string, inp: (t: number) => any, kmh = 90) => {
        const v = fresh(c, stage, track, kmh)
        const t = drive(v, track, inp, (_, v) => v.driftDir !== 0 && v.drifting, 1.8)
        return Number.isFinite(t) ? name : ''
    }
    row.starts = [trig('lift', t => ({ steer: 1, throttle: t < 0.6 ? 1 : 0 })), trig('brake', t => ({ steer: 1, throttle: t < 0.6 ? 1 : 0, brake: t < 0.6 ? 0 : t < 0.9 ? 1 : 0 })), trig('power', () => ({ steer: 1, throttle: 1 }), 30), trig('GRIPSLIP!', () => ({ steer: 1, throttle: 1 }), 110)].filter(Boolean).join(' ')
    rows.push(row)
}
console.table(rows)

// high speed: a 0.3 s full tap, how far does the car wander and does it settle?
console.log('\nlane change: 0.3 s full lock at 90% top speed')
for (const c of await cars()) {
    const v = fresh(c, 1, track, c.maxStats.topSpeed * 0.9)
    const x0 = v.pos.x
    let maxB = 0
    drive(v, track, t => ({ throttle: 1, steer: t < 0.3 ? 1 : 0 }), (_, v) => { maxB = Math.max(maxB, Math.abs(v.slipAngle)); return false }, 1.5)
    console.log(c.name.padEnd(10), 'km/h', f1(v.kmh, 0), 'sideways', f1(v.pos.x - x0), 'm  heading', f1(-v.yaw * 57.3), 'deg  yaw rate left', f1(v.yawRate, 3), ' max slip', f1(maxB * 57.3))
}
