// Arcade car dynamics with weight. One rigid body on the ground plane, integrated at 120 Hz.
//
// Two ways of cornering, blended by `driftAmt`:
//  - grip: the tyres turn the velocity to where the nose points, up to the lateral limit. Ask for more and it runs wide.
//  - drift: a slide controller holds a slip angle. Steering into the turn opens the angle and tightens the line,
//    letting go closes it, throttle keeps it alive. It starts from a handbrake tap, a lift or a brake dab mid-corner,
//    or too much power on a rear-driven car.
// Collisions only change velocity and yaw rate, so both controllers recover from them by themselves.
// Height and pitch follow the track, with free flight over crests and ramp lips.
//
// Conventions: yaw psi, forward = (-sin psi, 0, -cos psi), right = (cos psi, 0, -sin psi); yaw rate > 0 turns left.
// Car-frame velocity: u forward, w right. Slip angle > 0 = moving to the right of the nose (sliding in a left turn).
import * as THREE from 'three'
import type { CarStats } from '../shared/types'
import { clamp, EDGE, lerp, SURF_GRIP, SURF_ROLL, type Projection, type Track, wrapAngle } from './track'

export const G = 9.81
export const STEP = 1 / 120
/** The catalog's g figures are road-car numbers; on a street circuit those feel like wading. */
const GRIP_SCALE = 1.5
const BRAKE_SCALE = 1.45

export interface CarInput {
    throttle: number    // 0..1
    brake: number       // 0..1 (also reverse when stopped)
    steer: number       // -1 (left) .. 1 (right)
    handbrake: boolean
    nitro: boolean
}
export const NO_INPUT: CarInput = { throttle: 0, brake: 0, steer: 0, handbrake: false, nitro: false }

export type Zone = 'front' | 'rear' | 'left' | 'right'

export interface DamageState {
    front: number; rear: number; left: number; right: number   // 0..1
    engine: number                                              // 0 = healthy .. 1 = dead (limp floor applies)
    tyres: [number, number, number, number]                     // health 1..0 (0 = blown)
}

export type VehicleEvent =
    | { type: 'impact', speed: number, point: THREE.Vector3, normal: THREE.Vector3, zone: Zone, local: THREE.Vector3, damage: number, wall: boolean, other?: Vehicle }
    | { type: 'shift', up: boolean }
    | { type: 'blowoff' }
    | { type: 'backfire' }
    | { type: 'tyreBlown', wheel: number }
    | { type: 'nitroStart' }
    | { type: 'driftStart' }
    | { type: 'driftEnd', time: number, boost: number }
    | { type: 'takeoff', speed: number }
    | { type: 'land', speed: number, airTime: number }
    | { type: 'fell' }

/** Torque curve shape over normalized rpm (0..1). */
function torqueCurve(x: number) { return 0.58 + 1.05 * x - 0.72 * x * x }
const TC_POWER_MAX = (() => { let m = 0; for (let x = 0; x <= 1.0001; x += 0.01) m = Math.max(m, torqueCurve(x) * x); return m })()

const GEARS = 6

/** Everything derived from CarStats once per car. */
export class CarTuning {
    readonly mass: number
    readonly power: number          // W at peak
    readonly drag: number           // N per (m/s)^2
    readonly roll = 0.013           // rolling resistance coefficient
    readonly gearTop: number[]      // speed (m/s) at redline per gear (index 0 = 1st)
    readonly shiftTime: number
    readonly redline: number        // rpm
    readonly idle = 900
    readonly latG: number           // m/s^2 the tyres hold sideways, standing still
    readonly longG: number          // m/s^2 of traction
    readonly brakeA: number         // m/s^2 at full brake
    readonly driveF: number         // share of drive force on the front axle
    readonly downforce: number      // fraction of grip added at 70 m/s
    readonly turnRadius: number     // m, tightest turn when crawling
    readonly yawTau: number         // s, how quickly the nose answers
    readonly yawAccel: number       // rad/s^2 the nose can swing with
    readonly settle: number         // s, how long the body takes to follow the nose
    readonly driftMax: number       // rad, widest angle when steering into a slide
    readonly driftGrip: number      // share of the lateral limit that is left while sliding
    readonly driftDelay: number     // s of lift or brake before the rear lets go
    readonly nitroA: number         // m/s^2
    readonly vTop: number

    constructor(readonly stats: CarStats) {
        const m = this.mass = stats.mass
        const h = stats.handling, d = stats.driftiness
        const vTop = this.vTop = stats.topSpeed / 3.6
        this.latG = stats.grip * GRIP_SCALE * G
        this.longG = Math.max(stats.grip, stats.braking) * GRIP_SCALE * 1.05 * G
        this.brakeA = stats.braking * BRAKE_SCALE * G
        this.driveF = stats.drive === 'fwd' ? 1 : stats.drive === 'awd' ? 0.4 : 0
        this.downforce = 0.06 + 0.3 * clamp((stats.topSpeed - 160) / 220, 0, 1)
        this.turnRadius = 6.4 - 1.6 * h
        this.yawTau = clamp(0.215 - 0.155 * h, 0.06, 0.2)
        this.yawAccel = 5.5 + 11 * h
        this.settle = 0.2 - 0.09 * h
        this.driftMax = 0.52 + 0.36 * d
        this.driftGrip = 0.9 + 0.08 * d
        this.driftDelay = 0.3 - 0.24 * d
        this.redline = stats.topSpeed > 300 ? 8800 : stats.topSpeed > 230 ? 7800 : 7000
        const accel = stats.accel
        this.shiftTime = clamp(0.05 + 0.028 * accel, 0.08, 0.26)
        // gears: the top gear reaches past the top speed (nitro and slipstream headroom), geometric-ish spacing
        const vMaxTop = vTop * 1.24
        const v1 = vMaxTop * 0.25
        this.gearTop = []
        for (let g = 0; g < GEARS; g++) this.gearTop.push(v1 * Math.pow(vMaxTop / v1, Math.pow(g / (GEARS - 1), 0.82)))
        // solve power and drag so that the 0-100 time and the top speed come out right
        let power = m * 120, drag = 0.4
        for (let it = 0; it < 4; it++) {
            const fTop = this.engineForceAt(vTop, this.gearFor(vTop), power)
            drag = Math.max(0.05, (fTop - this.roll * m * G) / (vTop * vTop))
            let lo = m * 20, hi = m * 1800
            for (let b = 0; b < 26; b++) {
                const mid = (lo + hi) / 2
                if (this.sim100(mid, drag) > accel) lo = mid; else hi = mid
            }
            power = (lo + hi) / 2
        }
        this.power = power
        this.drag = drag
        this.nitroA = 3.6 + 1.6 * clamp((stats.nitro - 2.5) / 4, 0, 1)
    }

    gearFor(v: number) { let g = 0; while (g < GEARS - 1 && v / this.gearTop[g] > 0.96) g++; return g }

    /** Engine force at the wheels in gear g at speed v (full throttle). */
    engineForceAt(v: number, g: number, power = this.power): number {
        const vMax = this.gearTop[g]
        const x = clamp(Math.max(v / vMax, g === 0 ? 0.5 : 0.18), 0, 1)
        return power / (vMax * TC_POWER_MAX) * torqueCurve(x)
    }

    /** Traction limit for driving off, by driven wheels. */
    get traction() { return this.longG * this.mass * (this.driveF === 1 ? 0.62 : this.driveF === 0 ? 0.68 : 0.96) }

    private sim100(power: number, drag: number): number {
        const m = this.mass
        const traction = this.traction
        let v = 0, t = 0, g = 0, shift = 0
        const dt = 1 / 60
        while (v < 100 / 3.6 && t < 40) {
            let f = 0
            if (shift > 0) { shift -= dt; f = 0.35 * Math.min(traction, this.engineForceAt(v, g, power)) } else {
                if (v / this.gearTop[g] > 0.965 && g < GEARS - 1) { g++; shift = this.shiftTime }
                f = Math.min(traction, this.engineForceAt(v, g, power))
            }
            v += (f - drag * v * v - this.roll * m * G) / m * dt
            t += dt
        }
        return t
    }
}

export interface CarDims { length: number, width: number, wheelbase: number, trackWidth: number, wheelRadius: number, height: number }

/** Cars come down quicker than on earth: a jump is a moment, not a journey. */
export const AIR_G = 16
const AIR_YAW = 0.22             // rad/s of steering in the air

export class Vehicle {
    readonly tune: CarTuning
    readonly halfL: number
    readonly halfW: number
    /** center to front / rear axle */
    readonly a: number
    readonly b: number
    readonly trackW: number
    readonly wheelR: number
    readonly Iz: number
    readonly invMass: number
    // state (world)
    pos = new THREE.Vector3()
    vel = new THREE.Vector3()          // y unused (always 0), see vy
    yaw = 0
    yawRate = 0
    // previous step (render interpolation)
    prevPos = new THREE.Vector3()
    prevYaw = 0
    // drivetrain
    gear = 1                           // -1 reverse, 1..6
    rpm = 900
    shiftTimer = 0
    limiter = 0
    boost = 0
    throttle = 0
    brake = 0
    /** angle of the front wheels for show (rad, + = left) */
    steer = 0
    handbrake = false
    // nitro
    nitro = 0.35                       // 0..1 tank
    nitroActive = false
    /** 0..1, set by the simulation: how much another car breaks the wind for this one */
    draft = 0
    // dynamics outputs
    ax = 0                             // filtered car-frame accel (forward)
    ay = 0                             // filtered car-frame accel (right)
    speed = 0
    slipAngle = 0
    /** how much of the lateral limit is in use, 0..1+ */
    latUse = 0
    drifting = false
    driftDir = 0                       // +1 sliding in a left turn, -1 in a right turn
    driftTime = 0
    private driftAmt = 0
    private driftAngle = 0             // rad, the angle the controller aims for
    private driftSettle = 0            // s without steering into it
    private liftT = 0                  // s of no throttle (or brake) while cornering hard
    private corneringT = 0
    private spinUpT = 0
    private exitBoost = 0
    wheelSpin = [0, 0, 0, 0]           // rotation angle
    wheelSlip = [0, 0, 0, 0]           // 0..1 for smoke, skid marks and squeal
    wallScrape = 0                     // 0..1, decays
    /** side of the car touching the wall: -1 left, 1 right */
    scrapeSide = 0
    /** > 0: wrecked, no control for this many seconds */
    wreckT = 0
    /** > 0: just landed or got hit, the tyres are still finding grip */
    private unsettled = 0
    // track
    /** projection on the main line (local search; approximate while on a branch) */
    proj: Projection = { s: 0, lat: 0, idx: -1, y: 0, beyond: 0 }
    /** -1 = main line, else index of the shortcut branch being driven */
    path = -1
    /** projection on the nearest/current branch */
    bproj: Projection = { s: 0, lat: 0, idx: -1, y: 0, beyond: 0 }
    private bprojOf = -1
    /** main-line equivalent distance (progress), lateral on the current path */
    mainS = 0
    pathLat = 0
    raceDist = 0                       // continuous distance along the race (can be negative on the grid)
    lastS = 0
    // vertical
    vy = 0
    airborne = false
    airTime = 0
    groundY = 0
    private lastGround = 0
    /** surface code under the car (0 asphalt, 1 dirt, 2 gravel) and fraction of wheels on loose ground */
    surface = 0
    loose = 0
    /** every other STEP in a drift etc.: 0..1 grip factor of the ground and tyres right now */
    groundGrip = 1
    wrongWayTime = 0
    readonly roadNormal = new THREE.Vector3(0, 1, 0)
    // damage
    damage: DamageState = { front: 0, rear: 0, left: 0, right: 0, engine: 0, tyres: [1, 1, 1, 1] }
    damageEnabled = true
    /** Scales how hard impacts bite (police cars are tougher). */
    damageScale = 1
    events: VehicleEvent[] = []
    /** AI pace scaling, 1 = neutral. */
    aiGrip = 1
    aiPower = 1
    /** The drift triggers from lifting and braking; off for AI, which drifts on purpose only. */
    autoDrift = true
    frozen = true                      // before GO
    private lastImpact = 0
    private lastBlow = 0
    time = 0

    constructor(readonly id: string, stats: CarStats, dims: CarDims) {
        this.tune = new CarTuning(stats)
        this.halfL = dims.length / 2
        this.halfW = dims.width / 2
        this.a = this.b = dims.wheelbase / 2
        this.trackW = dims.trackWidth
        this.wheelR = dims.wheelRadius
        this.Iz = stats.mass * (this.halfL * this.halfL + this.halfW * this.halfW) / 3
        this.invMass = 1 / stats.mass
    }

    get forwardX() { return -Math.sin(this.yaw) }
    get forwardZ() { return -Math.cos(this.yaw) }
    get kmh() { return this.speed * 3.6 }
    get rpm01() { return clamp((this.rpm - this.tune.idle) / (this.tune.redline - this.tune.idle), 0, 1) }

    /** Ready for a new race: healthy, full of hope, engine idling. */
    renew(nitro: number) {
        this.damage = { front: 0, rear: 0, left: 0, right: 0, engine: 0, tyres: [1, 1, 1, 1] }
        this.nitro = nitro
        this.nitroActive = false
        this.aiPower = this.aiGrip = 1
        this.boost = this.throttle = this.brake = 0
        this.wreckT = this.unsettled = this.exitBoost = this.draft = 0
        this.events.length = 0
        this.frozen = true
    }

    /** Places the car on the track at (s, lat) facing the driving direction, at rest. */
    placeAt(track: Track, s: number, lat: number, raceDist: number) {
        const f = track.frameAt(s)
        this.pos.set(f.pos.x + f.right.x * lat, f.pos.y, f.pos.z + f.right.z * lat)
        this.yaw = f.yaw
        this.vel.set(0, 0, 0)
        this.yawRate = 0
        this.prevPos.copy(this.pos)
        this.prevYaw = this.yaw
        this.proj = track.project(this.pos.x, this.pos.z, -1)
        this.path = -1
        this.bprojOf = -1
        this.mainS = this.proj.s
        this.lastS = this.proj.s
        this.raceDist = raceDist
        this.vy = 0
        this.airborne = false
        this.airTime = 0
        this.groundY = this.lastGround = this.pos.y
        this.gear = 1
        this.rpm = this.tune.idle
        this.steer = 0
        this.shiftTimer = 0
        this.drifting = false
        this.driftDir = this.driftTime = this.driftAmt = 0
        this.wrongWayTime = 0
        this.speed = this.slipAngle = this.latUse = 0
        this.wheelSlip.fill(0)
    }

    /** Reset onto the centerline facing the right way (R key / AI recovery). Keeps race distance. */
    resetOnTrack(track: Track, atMainS?: number) {
        const rd = this.raceDist
        if (atMainS === undefined && this.path >= 0) {
            // back onto the shortcut's centerline
            const b = track.branches[this.path]
            const bt = b.track
            const s = clamp(this.bproj.s, b.bFrom + 2, b.bTo - 2)
            const f = bt.frameAt(s)
            const lat = clamp(this.bproj.lat, -bt.hw[bt.idxAt(s)] * 0.4, bt.hw[bt.idxAt(s)] * 0.4)
            this.placeAt(track, this.proj.s, 0, rd)
            this.pos.set(f.pos.x + f.right.x * lat, f.pos.y, f.pos.z + f.right.z * lat)
            this.yaw = f.yaw
            this.prevPos.copy(this.pos); this.prevYaw = this.yaw
            this.path = b.index
            this.bproj = bt.project(this.pos.x, this.pos.z, -1)
            this.bprojOf = b.index
            this.mainS = track.branchToMain(b, this.bproj.s)
            this.lastS = this.mainS
            this.groundY = this.lastGround = this.pos.y
        } else {
            let s = atMainS ?? this.mainS
            // never respawn on a ramp or in a chasm
            for (const j of track.jumps) {
                const d = track.deltaS(j.startS - 10, s)
                if (d > 0 && d < j.lipS - j.startS + j.gap + 18) s = j.gapEnd + 12
            }
            const hw = track.hw[track.idxAt(s)]
            const lat = atMainS !== undefined ? 0 : clamp(this.proj.lat, -hw * 0.4, hw * 0.4)
            this.placeAt(track, s, lat, rd + track.deltaS(this.mainS, s))
        }
        this.nitroActive = false
        this.wreckT = 0
    }

    /** Damage-dependent power multiplier with a limp floor. */
    get powerFactor() { return 1 - 0.38 * this.damage.engine }
    get overallDamage() {
        const d = this.damage
        const tyres = d.tyres.reduce((s, t) => s + (1 - t), 0) / 4
        return clamp((d.front + d.rear + d.left + d.right) / 4 * 0.5 + d.engine * 0.35 + tyres * 0.15, 0, 1)
    }

    /** Lateral limit in m/s^2 at speed v on clean, healthy asphalt. */
    latLimit(v: number) { return this.tune.latG * (1 + this.tune.downforce * Math.min(1.7, (v / 70) ** 2)) * this.aiGrip }

    /** Yaw rate (rad/s) at full lock right now. */
    yawLimit(): number {
        const v = Math.max(this.speed, 1)
        const geo = v / this.tune.turnRadius, grip = this.latLimit(v) * this.groundGrip / v
        return geo * grip / Math.cbrt(geo ** 3 + grip ** 3)
    }

    step(input: CarInput, track: Track, dt = STEP) {
        this.time += dt
        this.prevPos.copy(this.pos)
        this.prevYaw = this.yaw
        this.wallScrape = Math.max(0, this.wallScrape - dt * 6)
        if (this.frozen) { this.revOnGrid(input, dt); this.updateTrack(track, dt); return }

        const tn = this.tune, m = tn.mass
        const fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw)
        const rx = -fz, rz = fx
        const u = this.vel.x * fx + this.vel.z * fz
        const w = this.vel.x * rx + this.vel.z * rz
        const speed = this.speed = Math.hypot(u, w)
        const beta = this.slipAngle = speed > 2.5 && u > -1 ? Math.atan2(w, Math.max(u, 0.01)) : 0

        const wrecked = this.wreckT > 0
        if (wrecked) { this.wreckT -= dt; input = NO_INPUT }
        this.throttle += (input.throttle - this.throttle) * Math.min(1, dt * 16)
        this.brake += (input.brake - this.brake) * Math.min(1, dt * 20)
        this.handbrake = input.handbrake
        const s = -clamp(input.steer, -1, 1)      // + = left

        const slope = this.readGround(track, fx, fz)
        const drive = this.drivetrain(input, u, speed, dt)
        const nitroA = this.updateNitro(input, u, dt)

        // ---- how much the tyres can do right now ----------------------------------------------------
        this.unsettled = Math.max(0, this.unsettled - dt * 3)
        const grip = this.groundGrip * (1 - 0.45 * this.unsettled)
        const latMax = this.latLimit(speed) * grip
        const reversing = this.gear === -1
        const brakeAmt = reversing ? input.throttle : this.brake
        const longMax = tn.longG * grip
        let driveA = drive / m
        const traction = tn.traction / m * grip * (1 + 0.25 * clamp(speed / 40, 0, 1))
        const push = driveA / traction
        const spinUp = clamp(push - 1, 0, 1)
        driveA = clamp(driveA, -traction, traction) + nitroA
        const brakeA = Math.min(brakeAmt * tn.brakeA * grip, longMax)
        // tyres that brake or push hard have less left for turning
        const longUse = clamp((brakeA + Math.max(0, driveA) * 0.45) / longMax, 0, 1)
        const latCap = latMax * Math.sqrt(1 - 0.42 * longUse * longUse)

        this.updateDrift(input, s, u, speed, beta, push, latMax, dt)

        let aF: number, aR: number      // acceleration in the car frame: forward, right
        let yawTarget: number, yawTau = tn.yawTau, yawAccel = tn.yawAccel
        if (this.airborne) {
            // a quiet helping hand: the flight bends along with the road
            const t = this.path >= 0 ? track.branches[this.path].track : track
            aF = nitroA * 0.5; aR = -0.6 * speed * u * t.curv[Math.max(0, this.path >= 0 ? this.bproj.idx : this.proj.idx)]
            // the nose drifts back to where the car is flying, so it lands straight
            yawTarget = -beta * 2.2 + s * AIR_YAW
            yawAccel = 4
        } else {
            // ---- grip -----------------------------------------------------------------------------------
            const va = Math.max(Math.abs(u), 0.1)
            // full lock asks for as much as the tyres give; when crawling, the steering geometry is the limit
            const wGeo = va / tn.turnRadius
            const understeer = 1 - 0.07 * tn.driveF * this.throttle * clamp(speed / 20, 0, 1)
            const wGrip = latCap * understeer / va
            const wMax = wGeo * wGrip / Math.cbrt(wGeo ** 3 + wGrip ** 3)
            let gYaw = s * wMax * (u < 0 ? -1 : 1)
            // a car that got pushed out of line swings its nose back to where it is going
            const loose = Math.abs(beta) - 0.1
            if (loose > 0 && speed > 4) gYaw -= Math.sign(beta) * Math.min(loose, 0.9) * 3.2
            const pull = this.steeringPull()
            gYaw += pull * wMax
            const wDes = u * (0.03 + 0.05 * tn.stats.driftiness) * clamp(this.yawRate * u / (latMax + 0.01), -1, 1)
            const gR = clamp(-u * this.yawRate + (wDes - w) / tn.settle, -latCap, latCap)
            this.latUse += (Math.abs(gR) / latMax - this.latUse) * Math.min(1, dt * 12)
            // cornering at the limit costs speed
            const scrub = 0.075 * G * clamp(Math.abs(gR) / latMax, 0, 1) ** 3 * clamp(speed / 12, 0, 1)
            const hbA = this.handbrake && !reversing ? longMax * 0.42 : 0
            const dir = u > 0.25 ? 1 : u < -0.25 ? -1 : 0
            let gF = driveA - dir * (brakeA + hbA + scrub)
            if (dir === 0 && brakeAmt > 0.1 && !reversing) gF = -u * 10

            // ---- drift ----------------------------------------------------------------------------------
            const k = this.driftAmt
            if (k > 0.001) {
                const d = this.driftDir
                const into = s * d
                const bd = beta * d
                // the line follows the steering: into the turn tightens, letting go runs wide
                const hold = clamp(0.6 + 0.42 * into, 0.12, 1.02)
                const aPerp = d * latMax * tn.driftGrip * hold
                const sinB = Math.sin(clamp(bd, 0, 1.2)), cosB = Math.cos(clamp(bd, -1.2, 1.2))
                let aAlong = driveA * cosB - 0.4 * G * sinB - brakeA * 0.75 - (this.handbrake ? longMax * 0.4 : 0)
                // on the throttle a slide keeps its speed, that is the whole point
                if (this.throttle > 0.3 && !this.handbrake && brakeAmt < 0.1) aAlong = Math.max(aAlong, -1.3 + 1.1 * this.throttle)
                // path frame -> car frame (velocity direction is `beta` to the right of the nose)
                const cb = Math.cos(beta), sb = Math.sin(beta)
                // perpendicular-left of the velocity, in car frame: (f, r) = (sin b, -cos b)
                const dF = aAlong * cb + aPerp * sb
                const dR = aAlong * sb - aPerp * cb
                const dYaw = aPerp / Math.max(speed, 6) + d * (this.driftAngle - bd) * (4.2 + 2.4 * tn.stats.handling)
                aF = lerp(gF, dF, k); aR = lerp(gR, dR, k)
                yawTarget = lerp(gYaw, dYaw, k)
                yawTau = lerp(yawTau, 0.07, k); yawAccel = lerp(yawAccel, 17, k)
            } else { aF = gF; aR = gR; yawTarget = gYaw }
            if (wrecked) {
                // sliding metal: constant friction against the motion, the spin dies slowly
                const f = Math.min(7.5, speed / dt)
                aF = speed > 0.1 ? -f * u / speed : 0
                aR = speed > 0.1 ? -f * w / speed : 0
                yawTarget = this.yawRate * 0.2; yawAccel = 2.5
            }
            if (this.exitBoost > 0) { this.exitBoost -= dt; aF += 2.6 * this.throttle }
            // hills, rolling resistance
            aF -= G * slope
            aF -= (tn.roll + SURF_ROLL[this.surface] * this.loose) * G * clamp(u, -1, 1)
        }
        const flat = this.damage.tyres.reduce((n, t) => n + (t <= 0 ? 1 : 0), 0)
        const dragK = tn.drag / m * (1 - 0.34 * this.draft) * (1 + 0.12 * this.damage.front + 0.1 * flat)
        aF -= dragK * speed * u; aR -= dragK * speed * w
        aF += this.draft * 0.35

        // ---- integrate ---------------------------------------------------------------------------------
        const dy = clamp((yawTarget - this.yawRate) * Math.min(1, dt / yawTau), -yawAccel * dt, yawAccel * dt)
        this.yawRate = clamp(this.yawRate + dy, -3.4, 3.4)
        let nu = u + aF * dt, nw = w + aR * dt
        if (!this.airborne) {
            if (u > 0 && nu < 0 && !reversing) nu = 0      // brakes stop the car, they don't reverse it
            if (speed < 5 && !wrecked) {
                // walking pace: no sliding, no pirouettes
                const kin = 1 - speed / 5
                nw *= 1 - kin * Math.min(1, dt * 14)
                this.yawRate += (nu * s / tn.turnRadius - this.yawRate) * kin * Math.min(1, dt * 20)
                if (input.throttle < 0.05 && Math.abs(nu) < 0.3 && input.brake < 0.5) nu *= 0.9
            }
        }
        this.vel.x = nu * fx + nw * rx
        this.vel.z = nu * fz + nw * rz
        this.yaw = wrapAngle(this.yaw + this.yawRate * dt)
        this.pos.x += this.vel.x * dt
        this.pos.z += this.vel.z * dt
        this.ax += (clamp((nu - u) / dt, -25, 25) - this.ax) * Math.min(1, dt * 9)
        this.ay += (clamp(aR, -30, 30) - this.ay) * Math.min(1, dt * 9)

        this.wheelShow(s, u, beta, spinUp, brakeAmt, longMax, dt)
        this.collideWalls(track)
        this.updateTrack(track, dt)
    }

    // ---- pieces of the step -----------------------------------------------------------------------------

    /** On the grid: the engine revs freely, the car is held. */
    private revOnGrid(input: CarInput, dt: number) {
        const tn = this.tune
        this.throttle = input.throttle
        const target = tn.idle + (tn.redline * 0.97 - tn.idle) * input.throttle
        this.rpm += (target - this.rpm) * Math.min(1, dt * (input.throttle > this.rpm01 ? 2.6 : 2.2))
        if (this.rpm > tn.redline * 0.93) this.rpm -= tn.redline * 0.05
        this.boost += ((input.throttle > 0.5 ? 0.6 : 0) - this.boost) * dt * 2
        this.vel.set(0, 0, 0)
        this.yawRate = 0
        this.wheelSlip.fill(0)
    }

    /** Ground under the four wheels: sets loose, surface and groundGrip, returns the slope along the car. */
    private readGround(track: Track, fx: number, fz: number): number {
        const t = this.path >= 0 ? track.branches[this.path].track : track
        const p = this.path >= 0 ? this.bproj : this.proj
        const i = Math.max(0, p.idx)
        const trx = t.rx[i], trz = t.rz[i], hw = t.hw[i]
        const side = Math.abs(fx * trx + fz * trz) * this.a + Math.abs(-fz * trx + fx * trz) * this.trackW / 2
        let loose = 0, grip = 0
        for (let k = -1; k <= 1; k += 2) {
            const lat = p.lat + k * side
            let sc = t.surf[i]
            if (Math.abs(lat) > hw + 0.3 && (lat > 0 ? t.edgeR[i] : t.edgeL[i]) === EDGE.open) sc = 2
            grip += SURF_GRIP[sc] / 2
            if (sc > 0) loose += 0.5
        }
        this.loose = loose
        this.surface = loose > 0.5 ? t.surf[i] || 2 : t.surf[i]
        const ty = this.damage.tyres
        const flats = (ty[0] <= 0 ? 0.16 : 0) + (ty[1] <= 0 ? 0.16 : 0) + (ty[2] <= 0 ? 0.1 : 0) + (ty[3] <= 0 ? 0.1 : 0)
        const worn = (4 - ty[0] - ty[1] - ty[2] - ty[3]) * 0.02
        this.groundGrip = grip * (1 - Math.min(0.38, flats + worn))
        if (this.airborne) return 0
        const along = (fx * t.tx[i] + fz * t.tz[i]) / Math.max(0.2, Math.hypot(t.tx[i], t.tz[i]))
        return (t.ty[i] + t.rampSlope[i]) * along
    }

    /** A flat front tyre or a bent corner pulls the car to one side (share of full lock, + = left). */
    private steeringPull(): number {
        const d = this.damage, ty = d.tyres
        return clamp((ty[0] <= 0 ? 0.13 : 0) - (ty[1] <= 0 ? 0.13 : 0) + (ty[2] <= 0 ? 0.05 : 0) - (ty[3] <= 0 ? 0.05 : 0)
            + clamp(d.left - d.right, -1, 1) * 0.07, -0.18, 0.18)
    }

    /** Engine, gearbox and turbo. Returns the force at the wheels. */
    private drivetrain(input: CarInput, u: number, speed: number, dt: number): number {
        const tn = this.tune, m = tn.mass
        if (this.gear !== -1 && input.brake > 0.5 && input.throttle < 0.1 && speed < 1.2 && u < 0.8) this.gear = -1
        else if (this.gear === -1 && input.throttle > 0.1 && u > -1) this.gear = 1
        if (this.gear === -1) {
            const vr = Math.max(0, -u)
            this.rpm = tn.idle + clamp(vr / 11, 0, 1) * (tn.redline - tn.idle) * 0.7
            this.boost *= 1 - dt * 6
            return vr < 11 ? -input.brake * Math.min(tn.engineForceAt(vr, 0) * 0.7, m * 5) : 0
        }
        let force = 0
        const throttle = this.throttle
        const g = this.gear - 1
        const vMax = tn.gearTop[g]
        const v = Math.max(0, u)
        const r01 = v / vMax
        // the clutch slips when driving off, which keeps the revs up
        const x = g === 0 ? Math.max(r01, 0.15 + 0.5 * throttle * clamp(1 - v / (vMax * 0.5), 0, 1)) : r01
        const targetRpm = tn.idle + clamp(x + this.wheelSlip[2] * 0.08 * throttle, 0, 1.02) * (tn.redline - tn.idle)
        if (this.shiftTimer > 0) {
            this.shiftTimer -= dt
            this.rpm += (targetRpm - this.rpm) * Math.min(1, dt * 16)
            force = 0.35 * throttle * tn.engineForceAt(v, g) * this.powerFactor * this.aiPower
        } else {
            this.rpm += (targetRpm - this.rpm) * Math.min(1, dt * 28)
            if (r01 > 0.965 && g < GEARS - 1 && throttle > 0.2 && !this.airborne) {
                this.gear++; this.shiftTimer = tn.shiftTime
                this.events.push({ type: 'shift', up: true })
                if (this.boost > 0.5) this.blowOff()
            } else if (g > 0 && v < tn.gearTop[g - 1] * (throttle > 0.5 ? 0.84 : 0.62)) {
                this.gear--; this.shiftTimer = tn.shiftTime * 0.6
                this.events.push({ type: 'shift', up: false })
                if (throttle < 0.2 && Math.random() < 0.5) this.events.push({ type: 'backfire' })
            }
            if (r01 >= 1) { this.limiter += dt; this.rpm -= Math.random() * 500 } else {
                this.limiter = 0
                force = throttle * tn.engineForceAt(v, g) * this.powerFactor * this.aiPower
                if (throttle < 0.05 && u > 1) force -= m * 0.07 * G * (0.4 + 0.6 * this.rpm01)
            }
        }
        this.rpm = clamp(this.rpm, tn.idle * 0.9, tn.redline * 1.01)
        const target = clamp(throttle * (0.3 + this.rpm01), 0, 1)
        if (this.boost > 0.6 && input.throttle < 0.1) this.blowOff()
        this.boost += (target - this.boost) * dt * (target > this.boost ? 1.6 : 6)
        this.lastBlow -= dt
        return force
    }

    private blowOff() { if (this.lastBlow <= 0) { this.events.push({ type: 'blowoff' }); this.lastBlow = 0.9 } }

    /** Burns the tank; returns the extra acceleration. */
    private updateNitro(input: CarInput, u: number, dt: number): number {
        const tn = this.tune
        const wants = input.nitro && this.nitro > 0.005 && this.gear > 0 && u > 2 && this.wreckT <= 0
        if (wants && !this.nitroActive && this.nitro > 0.06) { this.nitroActive = true; this.events.push({ type: 'nitroStart' }) }
        if (!wants) this.nitroActive = false
        if (!this.nitroActive) { this.nitro = Math.min(1, this.nitro + dt * 0.012); return 0 }
        this.nitro = Math.max(0, this.nitro - dt / Math.max(1, tn.stats.nitro))
        return tn.nitroA * clamp(1.7 - 1.45 * u / (tn.vTop * 1.18), 0.12, 1) * (0.75 + 0.25 * this.powerFactor)
    }

    private updateDrift(input: CarInput, s: number, u: number, speed: number, beta: number, push: number, latMax: number, dt: number) {
        const tn = this.tune, d = tn.stats.driftiness
        const steering = Math.abs(s)
        if (this.driftDir === 0) {
            const cornering = steering > 0.7 && Math.abs(this.yawRate * u) > latMax * 0.6 && u > 14
            this.corneringT = cornering ? this.corneringT + dt : 0
            const easing = input.throttle < 0.15 || input.brake > 0.35
            // the lift has to come while already cornering; braking first and turning in after it stays on the grip side
            this.liftT = cornering && easing && (this.liftT > 0 || this.corneringT > 0.16) ? this.liftT + dt * (input.brake > 0.35 ? 1.5 : 1) : 0
            this.spinUpT = tn.driveF === 0 && push > 0.98 - 0.35 * d && steering > 0.85 && speed > 5 ? this.spinUpT + dt : 0
            let dir = 0
            if (input.handbrake && steering > 0.2 && u > 9) dir = Math.sign(s)
            else if (this.autoDrift && (this.liftT > tn.driftDelay || this.spinUpT > 0.45)) dir = Math.sign(s)
            else if (Math.abs(beta) > 0.3 && u > 10 && this.wreckT <= 0 && steering > 0.3 && Math.sign(beta) === Math.sign(s)) dir = Math.sign(beta)
            if (dir !== 0 && !this.airborne) {
                this.driftDir = dir
                this.driftTime = 0
                this.driftSettle = 0
                this.driftAngle = Math.max(0.12, beta * dir)
                this.liftT = this.spinUpT = 0
            }
        }
        const dir = this.driftDir
        if (dir !== 0) {
            this.driftTime += dt
            const into = s * dir
            const alive = input.throttle > 0.2 || input.handbrake || (input.brake > 0.3 && this.driftTime < 0.7)
            // steering into it opens the slide, neutral lets it settle and close, countersteer snaps it shut
            const fast = 1 / (1 + (speed / 95) ** 2)
            const wide = (0.3 + (tn.driftMax - 0.3) * clamp(into, 0, 1) + (input.handbrake ? 0.14 : 0)) * (0.35 + 0.65 * fast)
            this.driftSettle = into > 0.25 || input.handbrake ? 0 : this.driftSettle + dt
            let target = wide
            if (into < -0.2) target = 0
            else if (this.driftSettle > 0.12) target = wide * clamp(1 - (this.driftSettle - 0.12) / 0.55, 0, 1)
            if (!alive) target *= 0.35
            const rate = target > this.driftAngle ? 1.15 + 0.7 * d + (input.handbrake ? 0.7 : 0) : into < -0.2 ? 2.6 : 1.5
            this.driftAngle += clamp(target - this.driftAngle, -rate * dt, rate * dt)
            const bd = beta * dir
            const done = this.driftTime > 0.3 && ((bd < 0.09 && this.driftAngle < 0.12) || (this.driftSettle > 0.75 && bd < 0.2))
            if (done || speed < 7 || u < 0 || this.airborne || this.wreckT > 0) this.endDrift(!this.airborne && done && input.throttle > 0.5)
        }
        this.driftAmt = clamp(this.driftAmt + dt * (this.driftDir ? 1 / 0.1 : -1 / 0.22), 0, 1)
        const was = this.drifting
        this.drifting = this.driftDir !== 0 && Math.abs(beta) > 0.13 && !this.airborne
        if (this.drifting) this.nitro = Math.min(1, this.nitro + dt * 0.12 * clamp(Math.abs(beta) / 0.45, 0.3, 1) * clamp(speed / 25, 0.3, 1.2))
        if (this.drifting && !was && this.driftTime < 1) this.events.push({ type: 'driftStart' })
    }

    /** The slide is over; a good one shoots you out of the corner. */
    private endDrift(clean: boolean) {
        const time = this.driftTime
        const boost = clean && time > 0.8 ? clamp(time / 2.6, 0.3, 1) : 0
        this.exitBoost = boost * 0.8
        this.events.push({ type: 'driftEnd', time, boost })
        this.driftDir = 0
        this.driftTime = 0
        this.corneringT = 0
    }

    /** What the wheels show: steering angle, rotation, and slip for smoke, marks and squeal. */
    private wheelShow(s: number, u: number, beta: number, spinUp: number, brakeAmt: number, longMax: number, dt: number) {
        const speed = this.speed
        const lock = 0.52 / (1 + (speed / 26) ** 1.5)
        const angle = this.driftDir ? clamp(-beta * 0.9 + s * 0.16, -0.6, 0.6) : s * Math.max(lock, 0.07)
        this.steer += (angle - this.steer) * Math.min(1, dt * 16)
        const fast = clamp(speed / 10, 0, 1)
        const slide = this.driftAmt * clamp(Math.abs(beta) / 0.3, 0, 1)
        const limit = clamp((this.latUse - 0.94) / 0.3, 0, 0.3) * fast
        const abs = brakeAmt * this.tune.brakeA > longMax * 0.9 ? 0.32 * fast : 0
        const knocked = clamp((Math.abs(beta) - 0.15) / 0.3, 0, 1) * fast
        for (let i = 0; i < 4; i++) {
            const front = i < 2
            const driven = front ? this.tune.driveF > 0 : this.tune.driveF < 1
            let slip = Math.max(limit * (front ? 1 : 0.8), abs, slide * (front ? 0.35 : 1), knocked * (front ? 0.7 : 0.9))
            if (driven) slip = Math.max(slip, spinUp * clamp(1.5 - speed / 14, 0, 1))
            if (!front && this.handbrake && speed > 3) slip = Math.max(slip, 0.85)
            if (this.wreckT > 0) slip = fast
            if (this.airborne) slip = 0
            this.wheelSlip[i] = slip
            const locked = !front && this.handbrake
            this.wheelSpin[i] += (locked ? 0 : u / this.wheelR) * dt * (1 + (driven ? spinUp * 2 + slide * 0.5 : 0))
        }
    }

    // ---- walls -----------------------------------------------------------------------------------------

    /**
     * Barriers: the drivable area is the main corridor plus any shortcut corridor. The deepest corner decides.
     * Meant to be forgiving: a shallow hit scrapes, straightens the car along the wall and costs little; only what
     * goes straight into the wall is lost.
     */
    private collideWalls(track: Track) {
        const p = track.project(this.pos.x, this.pos.z, this.proj.idx, this.tmpP, this.path >= 0)
        const reach = this.halfL + this.halfW
        const i = p.idx
        const br = this.nearBranch(track)
        const free = Math.min(track.wallR[i] - p.lat, track.wallL[i] + p.lat)
        if (free > reach && !br && (track.closed || (p.s > 8 && p.s < track.length - 8))) return
        const fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw)
        const rx = -fz, rz = fx
        let bp: Projection | null = null
        if (br) bp = br.track.project(this.pos.x, this.pos.z, this.bprojOf === br.index ? this.bproj.idx : -1, this.tmpB)
        let pen = 0, cx = 0, cz = 0, nx = 0, nz = 0, side = 0
        for (let c = 0; c < 4; c++) {
            const sl = c < 2 ? this.halfL : -this.halfL
            const sw = c % 2 === 0 ? -this.halfW : this.halfW
            const ox = fx * sl + rx * sw, oz = fz * sl + rz * sw
            const lat = p.lat + ox * track.rx[i] + oz * track.rz[i]
            let d = 0, ux = 0, uz = 0
            if (lat > track.wallR[i]) { d = lat - track.wallR[i]; ux = -track.rx[i]; uz = -track.rz[i] }
            else if (-lat > track.wallL[i]) { d = -lat - track.wallL[i]; ux = track.rx[i]; uz = track.rz[i] }
            if (!track.closed) {
                const h = Math.hypot(track.tx[i], track.tz[i]) || 1
                const along = p.s + ox * track.tx[i] + oz * track.tz[i]
                if (0.6 - along > d) { d = 0.6 - along; ux = track.tx[i] / h; uz = track.tz[i] / h }
                else if (along - (track.length - 0.6) > d) { d = along - (track.length - 0.6); ux = -track.tx[i] / h; uz = -track.tz[i] / h }
            }
            if (d > 0 && br && bp) {
                const bt = br.track, j = bp.idx
                const latB = bp.lat + ox * bt.rx[j] + oz * bt.rz[j]
                const alongB = bp.s + ox * bt.tx[j] + oz * bt.tz[j]
                if (alongB > br.bFrom - 1 && alongB < br.bTo + 1) {
                    let dB = 0, vx = 0, vz = 0
                    if (latB > bt.wallR[j]) { dB = latB - bt.wallR[j]; vx = -bt.rx[j]; vz = -bt.rz[j] }
                    else if (-latB > bt.wallL[j]) { dB = -latB - bt.wallL[j]; vx = bt.rx[j]; vz = bt.rz[j] }
                    if (dB < d) { d = dB; ux = vx; uz = vz }
                }
            }
            if (d > pen) { pen = d; cx = ox; cz = oz; nx = ux; nz = uz; side = sw > 0 ? 1 : -1 }
        }
        if (pen <= 0) return
        this.pos.x += nx * pen
        this.pos.z += nz * pen
        const vn = this.vel.x * nx + this.vel.z * nz                 // of the whole car, < 0 = into the wall
        const vnC = vn + this.yawRate * (cz * nx - cx * nz)          // of the corner that touches
        if (vnC >= 0) return
        const speed = Math.hypot(this.vel.x, this.vel.z)
        const hit = Math.max(0, -vn)
        const tx = -nz, tz = nx
        const vt = this.vel.x * tx + this.vel.z * tz
        if (hit > 0) {
            // normal part: a little bounce; along the wall: friction proportional to how hard it was pressed
            const out = Math.min(0.22 * hit, 3)
            const loss = Math.min(Math.abs(vt), hit * 0.2 + 0.012)
            this.vel.x += nx * (hit + out) - tx * Math.sign(vt) * loss
            this.vel.z += nz * (hit + out) - tz * Math.sign(vt) * loss
        }
        // straighten along the wall in the direction of travel
        const along = speed < 4 ? tx * track.tx[i] + tz * track.tz[i] : vt
        const wallYaw = Math.atan2(-tx * (Math.sign(along) || 1), -tz * (Math.sign(along) || 1))
        const err = wrapAngle(wallYaw - this.yaw)
        const press = clamp(-vnC / 4, 0, 1)
        if (speed < 4 && this.throttle > 0.3 && Math.abs(err) > 0.25) {
            // stopped nose first and still on the throttle: the car works itself round, nobody has to find reverse
            this.yaw = wrapAngle(this.yaw + Math.sign(err) * 1.8 * STEP)
        } else if (Math.abs(err) < 1.25) {
            // only ever rotate the nose away from the wall, never against somebody steering off it
            const want = err * 6
            if (Math.sign(want) !== Math.sign(this.yawRate) || Math.abs(want) > Math.abs(this.yawRate)) this.yawRate += (want - this.yawRate) * (0.12 + 0.5 * press)
        } else this.yawRate = clamp(this.yawRate * 0.4 + Math.sign(err) * hit * 0.13, -2.4, 2.4)
        if (hit > 7 && this.driftDir) this.endDrift(false)
        if (hit > 4) this.unsettled = Math.max(this.unsettled, clamp(hit / 22, 0, 0.7))
        this.wallScrape = Math.max(this.wallScrape, clamp(Math.abs(vt) / 28, 0, 1) * clamp(hit * 0.5 + 0.35, 0, 1))
        this.scrapeSide = side
        if (hit > 2.2 && this.time - this.lastImpact > 0.15 && speed > 2) {
            this.lastImpact = this.time
            this.applyImpact(hit, new THREE.Vector3(this.pos.x + cx, this.pos.y + 0.5, this.pos.z + cz), new THREE.Vector3(nx, 0, nz), true)
        }
    }
    private tmpP: Projection = { s: 0, lat: 0, idx: 0, y: 0, beyond: 0 }
    private tmpB: Projection = { s: 0, lat: 0, idx: 0, y: 0, beyond: 0 }

    /** The shortcut branch whose zone contains the car (or the one being driven). */
    private nearBranch(track: Track) {
        if (!track.branches.length) return null
        if (this.path >= 0) return track.branches[this.path]
        for (const b of track.branches) {
            const span = track.deltaS(b.mainFrom, b.mainTo)
            const d = track.deltaS(b.mainFrom - 30, this.mainS)
            if (d >= 0 && d <= (span < 0 ? span + track.length : span) + 60) return b
        }
        return null
    }

    /** Car-local point (x right, z back) of a world point. */
    toLocal(wx: number, wz: number, out = new THREE.Vector3()) {
        const dx = wx - this.pos.x, dz = wz - this.pos.z
        const fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw)
        return out.set(-dx * fz + dz * fx, 0, -(dx * fx + dz * fz))
    }

    /** Damage from an impact (walls, cars, remote `hit` messages) and the event the effects react to. */
    applyImpact(speed: number, point: THREE.Vector3, normal: THREE.Vector3, wall: boolean, other?: Vehicle) {
        const local = this.toLocal(point.x, point.z)
        local.y = 0.5
        const zl = -local.z / this.halfL, xl = local.x / this.halfW
        const zone: Zone = Math.abs(zl) > Math.abs(xl) * 0.9 ? (zl > 0 ? 'front' : 'rear') : (xl > 0 ? 'right' : 'left')
        const dmg = this.damageEnabled ? Math.pow(Math.max(0, speed - 4), 1.25) * 0.0095 * (wall ? 1 : 0.9) * this.damageScale : 0
        if (dmg > 0) {
            const d = this.damage
            d[zone] = clamp(d[zone] + dmg, 0, 1)
            d.engine = clamp(d.engine + dmg * (zone === 'front' ? 0.5 : 0.14), 0, 1)
            const near = zone === 'front' ? [0, 1] : zone === 'rear' ? [2, 3] : zone === 'left' ? [0, 2] : [1, 3]
            for (const i of near) this.hurtTyre(i, dmg * 0.55 * (0.5 + Math.random()))
        }
        this.events.push({ type: 'impact', speed, point, normal, zone, local, damage: dmg, wall, other })
    }

    /** Wears a tyre down; at zero it blows. */
    hurtTyre(i: number, amount: number) {
        const t = this.damage.tyres
        if (t[i] <= 0) return
        t[i] = Math.max(0, t[i] - amount)
        if (t[i] < 0.04) { t[i] = 0; this.events.push({ type: 'tyreBlown', wheel: i }) }
    }

    /** Knocks the car out: it slides and spins without control until the simulation puts it back. */
    wreck(seconds: number) {
        this.wreckT = seconds
        this.nitroActive = false
        if (this.driftDir) this.endDrift(false)
        const spin = Math.sign(this.yawRate) || (Math.random() < 0.5 ? -1 : 1)
        this.yawRate = clamp(this.yawRate + spin * (1.6 + Math.random()), -3.2, 3.2)
    }

    private updateTrack(track: Track, dt: number) {
        const p = track.project(this.pos.x, this.pos.z, this.proj.idx, this.proj, this.path >= 0)
        // shortcut handling: enter when inside the branch road but outside the main road; leave on rejoin
        const br = this.nearBranch(track)
        if (br) {
            const bt = br.track
            const bp = bt.project(this.pos.x, this.pos.z, this.bprojOf === br.index ? this.bproj.idx : -1, this.bproj)
            this.bprojOf = br.index
            const inB = bp.s > br.bFrom && bp.s < br.bTo && Math.abs(bp.lat) <= bt.hw[bp.idx] + 0.6
            const inMain = Math.abs(p.lat) <= track.hw[p.idx] + 0.6 && p.idx >= 0
            const mainFar = Math.abs(p.lat) > track.wallOffset + 40
            if (this.path === br.index) {
                if ((!inB && inMain) || bp.s >= br.bTo - 0.5) this.path = -1
            } else if (inB && (!inMain || mainFar)) this.path = br.index
        } else this.path = -1
        let mainS: number
        let pathTrack: Track = track, pp = p
        if (this.path >= 0) {
            const b = track.branches[this.path]
            mainS = track.branchToMain(b, this.bproj.s)
            pathTrack = b.track; pp = this.bproj
            // keep the main projection near the equivalent spot (cheap local searches)
            this.proj.idx = track.idxAt(mainS)
        } else mainS = p.s
        let ds = track.deltaS(this.lastS, mainS)
        if (Math.abs(ds) > 60) ds = 0     // teleport guard
        this.raceDist += ds
        this.lastS = mainS
        this.mainS = mainS
        this.pathLat = pp.lat
        // ground height (chasm: no road)
        const i = pp.idx
        let ground = pp.y
        if (this.path < 0 && track.gap[i] && Math.abs(p.lat) < track.wallOffset + 2) ground = pp.y - 40
        this.groundY = ground
        // vertical motion: stick to the road unless it falls away faster than gravity (crests, ramp lips)
        const roadVy = clamp((ground - this.lastGround) / dt, -30, 30)
        if (!this.airborne) {
            const predicted = this.pos.y + this.vy * dt - AIR_G * dt * dt
            if (ground < predicted - 0.04 && this.speed > 6) {
                this.airborne = true
                this.airTime = 0
                this.events.push({ type: 'takeoff', speed: this.speed })
                this.vy -= AIR_G * dt
                this.pos.y = predicted
            } else {
                this.vy = roadVy
                this.pos.y = ground
            }
        } else {
            this.airTime += dt
            this.vy -= AIR_G * dt
            this.pos.y += this.vy * dt
            if (this.pos.y <= ground) {
                const impact = Math.max(0, roadVy - this.vy)
                this.airborne = false
                this.pos.y = ground
                this.vy = roadVy
                if (this.airTime > 0.15) {
                    this.events.push({ type: 'land', speed: impact, airTime: this.airTime })
                    // soft suspension: a moment of light tyres, no lost speed, scratches only after a real drop
                    this.unsettled = Math.max(this.unsettled, clamp(impact / 14, 0, 0.6))
                    if (impact > 11 && this.damageEnabled) {
                        const d = (impact - 11) * 0.015 * this.damageScale
                        this.damage.front = clamp(this.damage.front + d, 0, 1)
                        this.damage.rear = clamp(this.damage.rear + d, 0, 1)
                    }
                }
            }
            // fell into a chasm: respawn after the gap
            if (this.pos.y < pp.y - 7) {
                const j = track.jumpGapAt(mainS) ?? track.jumps.find(jj => Math.abs(track.deltaS(jj.lipS, mainS)) < jj.gap + 30)
                this.events.push({ type: 'fell' })
                this.resetOnTrack(track, j ? j.gapEnd + 12 : mainS)
                return
            }
        }
        this.lastGround = ground
        // road orientation of the current path
        const tx = pathTrack.tx[i], ty = pathTrack.ty[i] + pathTrack.rampSlope[i], tz = pathTrack.tz[i]
        const rx = pathTrack.rx[i], rz = pathTrack.rz[i]
        this.roadNormal.set(-rz * ty, rz * tx - rx * tz, rx * ty).normalize()
        // wrong way: heading vs path direction
        const fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw)
        const dot = fx * tx + fz * tz
        const movingBack = (this.vel.x * tx + this.vel.z * tz) < -2
        if (dot < -0.3 && movingBack) this.wrongWayTime += dt
        else this.wrongWayTime = Math.max(0, this.wrongWayTime - dt * 2)
    }
    /** Pose for rendering (interpolated between the last two steps). */
    renderPose(alpha: number, outPos: THREE.Vector3): number {
        outPos.lerpVectors(this.prevPos, this.pos, alpha)
        return this.prevYaw + wrapAngle(this.yaw - this.prevYaw) * alpha
    }
}

// ---------------------------------------------------------------------------------------------------------
// Car vs car: 2D oriented boxes (SAT), then an impulse at the contact with rotation and rubbing.

const _box = [0, 0, 0, 0, 0, 0, 0, 0]
function boxCorners(V: Vehicle) {
    const fx = -Math.sin(V.yaw), fz = -Math.cos(V.yaw), rx = -fz, rz = fx
    for (let c = 0; c < 4; c++) {
        const sl = c < 2 ? V.halfL : -V.halfL, sw = c % 2 ? V.halfW : -V.halfW
        _box[c * 2] = V.pos.x + fx * sl + rx * sw
        _box[c * 2 + 1] = V.pos.z + fz * sl + rz * sw
    }
    return _box
}

export interface CarHit { impulse: THREE.Vector3, point: THREE.Vector3, speed: number, normal: THREE.Vector3 }

/** `pushOnlyA`: B is somebody else's car, only A moves here; the impulse is sent to B's owner. */
export function collideCars(A: Vehicle, B: Vehicle, pushOnlyA = false): CarHit | null {
    const dx = B.pos.x - A.pos.x, dz = B.pos.z - A.pos.z
    const reach = Math.hypot(A.halfL, A.halfW) + Math.hypot(B.halfL, B.halfW)
    if (dx * dx + dz * dz > reach * reach || Math.abs(A.pos.y - B.pos.y) > 1.6) return null
    const afx = -Math.sin(A.yaw), afz = -Math.cos(A.yaw), bfx = -Math.sin(B.yaw), bfz = -Math.cos(B.yaw)
    let depth = Infinity, nx = 0, nz = 0, axis = 0
    for (let k = 0; k < 4; k++) {
        const ax = k === 0 ? afx : k === 1 ? -afz : k === 2 ? bfx : -bfz
        const az = k === 0 ? afz : k === 1 ? afx : k === 2 ? bfz : bfx
        const pa = A.halfL * Math.abs(afx * ax + afz * az) + A.halfW * Math.abs(-afz * ax + afx * az)
        const pb = B.halfL * Math.abs(bfx * ax + bfz * az) + B.halfW * Math.abs(-bfz * ax + bfx * az)
        const d = dx * ax + dz * az
        const o = pa + pb - Math.abs(d)
        if (o <= 0) return null
        if (o < depth) { depth = o; const s = d < 0 ? -1 : 1; nx = ax * s; nz = az * s; axis = k }
    }
    // contact point: deepest corner of the other box
    const other = axis < 2 ? boxCorners(B) : boxCorners(A)
    const sign = axis < 2 ? 1 : -1
    let px = 0, pz = 0, best = Infinity
    for (let c = 0; c < 4; c++) {
        const pr = (other[c * 2] * nx + other[c * 2 + 1] * nz) * sign
        if (pr < best) { best = pr; px = other[c * 2]; pz = other[c * 2 + 1] }
    }
    const mA = A.invMass, mB = B.invMass
    const corr = Math.max(0, depth - 0.01) * 0.8
    const shareA = pushOnlyA ? 0.6 : mA / (mA + mB)
    A.pos.x -= nx * corr * shareA; A.pos.z -= nz * corr * shareA
    if (!pushOnlyA) { B.pos.x += nx * corr * (1 - shareA); B.pos.z += nz * corr * (1 - shareA) }
    const ax = px - A.pos.x, az = pz - A.pos.z, bx = px - B.pos.x, bz = pz - B.pos.z
    const rvx = B.vel.x + B.yawRate * bz - A.vel.x - A.yawRate * az
    const rvz = B.vel.z - B.yawRate * bx - A.vel.z + A.yawRate * ax
    const vn = rvx * nx + rvz * nz
    if (vn >= 0) return null
    // tyres resist being spun, so cars turn less than free boxes would
    const IA = A.Iz * 2.6, IB = B.Iz * 2.6
    const raN = az * nx - ax * nz, rbN = bz * nx - bx * nz
    const inv = mA + mB + raN * raN / IA + rbN * rbN / IB
    const j = -(1 + 0.22) * vn / inv
    const tx = -nz, tz = nx
    const jt = clamp(-(rvx * tx + rvz * tz) / inv, -0.12 * j, 0.12 * j)
    const Jx = nx * j + tx * jt, Jz = nz * j + tz * jt
    A.vel.x -= Jx * mA; A.vel.z -= Jz * mA
    A.yawRate = clamp(A.yawRate - (az * Jx - ax * Jz) / IA, -2.8, 2.8)
    if (!pushOnlyA) {
        B.vel.x += Jx * mB; B.vel.z += Jz * mB
        B.yawRate = clamp(B.yawRate + (bz * Jx - bx * Jz) / IB, -2.8, 2.8)
    }
    const speed = -vn
    const point = new THREE.Vector3(px, (A.pos.y + B.pos.y) / 2 + 0.5, pz)
    if (speed > 2) {
        A.applyImpact(speed * 2 * mA / (mA + mB), point, new THREE.Vector3(-nx, 0, -nz), false, B)
        if (!pushOnlyA) B.applyImpact(speed * 2 * mB / (mA + mB), point, new THREE.Vector3(nx, 0, nz), false, A)
    }
    return { impulse: new THREE.Vector3(Jx, 0, Jz), point, speed, normal: new THREE.Vector3(nx, 0, nz) }
}
