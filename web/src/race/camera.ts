// The race cameras. Chasing means looking where the car is going, not where it points: the picture follows the direction
// of travel through a slow, critically damped filter, so in a slide the car turns in the frame and the world stays put.
// A gentle turn into the corner builds up from how much the path bends, never from the nose or the steering. Shake is
// noise, scaled by the square of how bad it is. Cinematic shots for the grid, takedowns and the finish live here too.
import * as THREE from 'three'
import { clamp, lerp, type Projection, type Track, wrapAngle } from './track'

export type CamMode = 'chase' | 'near' | 'hood' | 'bumper'
export const CAM_MODES: CamMode[] = ['chase', 'near', 'hood', 'bumper']

export interface CamTarget {
    pos: THREE.Vector3        // car on the ground (render-interpolated)
    quat: THREE.Quaternion    // with road pitch and roll
    yaw: number
    travel: number            // heading of the velocity
    speed: number             // m/s
    vTop: number
    ax: number                // forward acceleration (m/s^2)
    nitro: number             // 0..1, smoothed
    draft: number
    airborne: boolean
    rough: number             // 0..1 loose ground
    height: number
    halfL: number
}

/** How far the view leans into a corner: seconds of bend it looks ahead, and the most it turns (rad). */
const LOOK_IN = 0.24, MAX_LOOK = 0.19

const RIG: Record<'chase' | 'near', { dist: number, up: number, look: number, fov: number }> = {
    chase: { dist: 5.6, up: 1.72, look: 1.02, fov: 58 },
    near: { dist: 4.05, up: 1.3, look: 0.92, fov: 62 },
}

/** Smooth 1D noise, -1..1. */
function wobble(t: number, seed: number) {
    const i = Math.floor(t), f = t - i, u = f * f * (3 - 2 * f)
    const h = (n: number) => { const s = Math.sin((n + seed * 57.3) * 127.1) * 43758.5453; return (s - Math.floor(s)) * 2 - 1 }
    return lerp(h(i), h(i + 1), u)
}

export class RaceCamera {
    readonly cam: THREE.PerspectiveCamera
    mode: CamMode = 'chase'
    private yaw = 0
    private yawV = 0
    /** how fast the path turns (rad/s), smoothed twice so it builds and fades like a head turning */
    private bend = 0
    private bendV = 0
    private lastTravel = 0
    private dist = 6
    private y = 0
    private nose = 0
    private roll = 0
    private fov = 60
    private punch = 0
    private trauma = 0
    private t = 0
    private kick = new THREE.Vector3()
    private kickV = new THREE.Vector3()
    private fresh = true
    private look = new THREE.Vector3()
    private want = new THREE.Vector3()
    private p: Projection = { s: 0, lat: 0, idx: -1, y: 0, beyond: 0 }
    /** > 0: somebody was just taken down there, glance at it */
    private glanceT = 0
    private glanceAt = new THREE.Vector3()
    private q = new THREE.Quaternion()
    private e = new THREE.Euler()

    constructor(aspect: number, private track: Track) { this.cam = new THREE.PerspectiveCamera(60, aspect, 0.2, 9000) }

    snap() { this.fresh = true; this.kick.set(0, 0, 0); this.kickV.set(0, 0, 0); this.trauma = 0 }
    /** 0..1, adds up */
    shake(amount: number) { this.trauma = clamp(this.trauma + amount, 0, 1) }
    /** Throws the camera: direction in the world, meters per second. */
    push(x: number, y: number, z: number) { this.kickV.x += x; this.kickV.y += y; this.kickV.z += z }
    /** Short widening of the view (nitro, perfect start). */
    zoom(deg: number) { this.punch = Math.max(this.punch, deg) }
    glance(at: THREE.Vector3, seconds: number) { this.glanceAt.copy(at); this.glanceT = seconds }

    update(dt: number, t: CamTarget, lookBack: boolean) {
        const fast = clamp(t.speed / Math.max(38, t.vTop), 0, 1.25)
        this.t += dt
        this.springs(dt)
        this.follow(dt, t)
        const cam = this.cam
        let base: number
        if (this.mode === 'chase' || this.mode === 'near' || lookBack) {
            const rig = RIG[this.mode === 'near' ? 'near' : 'chase']
            const goal = wrapAngle(this.path + clamp(this.bend * LOOK_IN, -MAX_LOOK, MAX_LOOK))
            if (this.fresh) { this.yaw = goal; this.yawV = 0; this.dist = rig.dist; this.roll = 0 }
            const w = 5.2 + 1.2 * fast
            // the bend pulls the filter along, so a long corner does not leave the view behind
            this.yawV += (wrapAngle(goal - this.yaw) * w * w - 2 * w * (this.yawV - this.bend * 0.6)) * dt
            this.yawV = clamp(this.yawV, -1.5, 1.5)
            this.yaw = wrapAngle(this.yaw + this.yawV * dt)
            const ease = (r: number) => 1 - Math.exp(-dt * r)
            const dist = rig.dist + 0.75 * fast + clamp(t.ax, -9, 9) * 0.03 + t.nitro * 0.55
            this.dist += (dist - this.dist) * ease(2.5)
            this.roll += (clamp(-this.bend * t.speed * 0.0011, -0.025, 0.025) - this.roll) * ease(3)
            const yaw = lookBack ? t.yaw + Math.PI : this.yaw
            const bx = Math.sin(yaw), bz = Math.cos(yaw)
            // height follows softly: over a crest the car lifts out of the frame a bit and drops back in
            if (this.fresh) this.y = t.pos.y
            this.y += (t.pos.y - this.y) * ease(t.airborne ? 5 : 13)
            this.y = clamp(this.y, t.pos.y - 1.6, t.pos.y + 0.9)
            const up = rig.up + t.height * 0.2 - 0.22 * fast
            this.want.set(t.pos.x + bx * this.dist, this.y + up, t.pos.z + bz * this.dist)
            this.keepInside(this.want)
            cam.position.copy(this.want).add(this.kick)
            const ahead = 5 + 5 * fast
            this.look.set(t.pos.x - Math.sin(yaw) * ahead, this.y + rig.look + t.height * 0.12 + (t.airborne ? 0.15 : 0), t.pos.z - Math.cos(yaw) * ahead)
            if (this.glanceT > 0) {
                this.glanceT -= dt
                this.look.lerp(this.glanceAt, 0.35 * clamp(this.glanceT * 2, 0, 1))
            }
            cam.up.set(0, 1, 0)
            cam.lookAt(this.look)
            cam.rotateZ(this.roll)
            base = rig.fov
            this.fresh = false
        } else {
            const hood = this.mode === 'hood'
            // on the car itself, a third of its pitch and roll taken out so the horizon stays calm
            const at = this.want.set(0, hood ? t.height * 0.8 : 0.52, hood ? -t.halfL * 0.62 : -t.halfL - 0.12).applyQuaternion(t.quat).add(t.pos)
            cam.position.copy(at).addScaledVector(this.kick, 0.35)
            this.e.setFromQuaternion(this.q.copy(t.quat), 'YXZ')
            // bolted to the car, but the eyes drift a little towards where it slides
            this.nose += (clamp(wrapAngle(this.path - t.yaw) * 0.35, -0.22, 0.22) - this.nose) * (1 - Math.exp(-dt * 4))
            cam.quaternion.setFromEuler(this.e.set(this.e.x * 0.7 - (hood ? 0.05 : 0.015), this.e.y + this.nose, this.e.z * 0.7, 'YXZ'))
            base = hood ? 68 : 72
            this.fresh = true
        }
        // speed opens the lens; the curve starts late so slow driving looks calm
        const goal = base + 17 * Math.pow(fast, 1.7) + 7 * t.nitro + 3 * t.draft + this.punch
        this.fov += (goal - this.fov) * (1 - Math.exp(-dt * (goal > this.fov ? 5 : 3)))
        cam.fov = this.fov
        cam.updateProjectionMatrix()
        this.applyShake(fast, t)
    }

    /** Direction of travel (the nose when nearly standing still) and how fast it turns. */
    private path = 0
    private follow(dt: number, t: CamTarget) {
        const rolling = clamp((t.speed - 2) / 5, 0, 1)
        this.path = wrapAngle(t.yaw + wrapAngle(t.travel - t.yaw) * (Math.abs(wrapAngle(t.travel - t.yaw)) > 2.2 && t.speed < 14 ? 0 : rolling))
        if (this.fresh) { this.bend = this.bendV = 0; this.lastTravel = this.path }
        const rate = dt > 0 ? clamp(wrapAngle(this.path - this.lastTravel) / dt, -1.2, 1.2) : 0
        this.lastTravel = this.path
        const w = 4
        this.bendV += ((rate - this.bend) * w * w - 2 * w * this.bendV) * dt
        this.bend += this.bendV * dt
    }

    private springs(dt: number) {
        const h = Math.min(dt, 1 / 30)
        for (const k of ['x', 'y', 'z'] as const) {
            this.kickV[k] += (-this.kick[k] * 170 - this.kickV[k] * 17) * h
            this.kick[k] = clamp(this.kick[k] + this.kickV[k] * h, -0.8, 0.8)
        }
        this.trauma = Math.max(0, this.trauma - dt * 1.7)
        this.punch *= Math.exp(-dt * 5)
    }

    private applyShake(fast: number, t: CamTarget) {
        const a = this.trauma * this.trauma
        const hum = 0.0016 * Math.max(0, fast - 0.55) + 0.0022 * t.rough * Math.min(1, t.speed / 20) + 0.0022 * t.nitro
        const s = this.t
        this.cam.rotateX(wobble(s * 23, 1) * 0.035 * a + wobble(s * 31, 4) * hum)
        this.cam.rotateY(wobble(s * 21, 2) * 0.035 * a + wobble(s * 27, 5) * hum)
        this.cam.rotateZ(wobble(s * 17, 3) * 0.05 * a)
    }

    /** Never through a barrier or into the road. */
    private keepInside(p: THREE.Vector3) {
        const t = this.track
        t.project(p.x, p.z, this.p.idx, this.p)
        const i = this.p.idx, lat = this.p.lat
        const lim = (lat > 0 ? t.wallR[i] : t.wallL[i]) - 0.45
        const open = lat > 0 ? t.openR[i] : t.openL[i]
        const over = Math.abs(lat) - lim
        if (over > 0 && over < 9 && !open) { const k = over * Math.sign(lat); p.x -= t.rx[i] * k; p.z -= t.rz[i] * k }
        if (Math.abs(this.p.y - p.y) < 6) p.y = Math.max(p.y, this.p.y + 0.55)
    }

    // ---- cinematic shots ----------------------------------------------------------------------------------

    private shot(pos: THREE.Vector3, look: THREE.Vector3, fov: number, roll = 0) {
        this.cam.position.copy(pos)
        this.cam.up.set(0, 1, 0)
        this.cam.lookAt(look)
        if (roll) this.cam.rotateZ(roll)
        this.cam.fov = this.fov = fov
        this.cam.updateProjectionMatrix()
        this.fresh = true
    }
    /** Point relative to a car: right, up, forward. */
    private rel(t: CamTarget, r: number, u: number, f: number, out: THREE.Vector3) {
        const fx = -Math.sin(t.yaw), fz = -Math.cos(t.yaw)
        return out.set(t.pos.x - fz * r + fx * f, t.pos.y + u, t.pos.z + fx * r + fz * f)
    }

    /**
     * The grid, u = 0..1: low along the row of cars, a slow push onto your own car, then up and round behind it.
     * `side` = the side of the road your car stands on (so the shots look in from the open side).
     */
    intro(u: number, t: CamTarget, front: THREE.Vector3, side: number) {
        const a = this.want, b = this.look
        const ease = (x: number) => x * x * (3 - 2 * x)
        const inner = -side
        if (u < 0.36) {
            const k = u / 0.36
            const f = this.track.frameAt(this.track.closed ? this.track.startS : this.track.startS)
            const along = lerp(7.5, 1.5, ease(k))
            a.copy(front).addScaledVector(f.tan, along).addScaledVector(f.right, inner * lerp(3.4, 2.2, k)); a.y = front.y + lerp(0.55, 0.95, k)
            b.copy(front).addScaledVector(f.tan, along - 9).addScaledVector(f.right, -inner * 0.6); b.y = front.y + 0.8
            this.shot(a, b, lerp(38, 44, k), 0.012 * inner)
        } else if (u < 0.68) {
            const k = (u - 0.36) / 0.32
            this.rel(t, inner * lerp(2.9, 2.35, k), lerp(0.42, 0.62, k), lerp(3.5, 2.6, k), a)
            this.rel(t, inner * 0.2, 0.62, 0.35, b)
            this.shot(a, b, lerp(40, 36, k), -0.014 * inner)
        } else {
            const k = ease((u - 0.68) / 0.32)
            const ang = lerp(0.62 * Math.PI, Math.PI, k) * inner
            const r = lerp(4.2, RIG.chase.dist, k)
            this.rel(t, Math.sin(ang) * r, lerp(0.95, RIG.chase.up + t.height * 0.2, k), Math.cos(ang) * r, a)
            this.rel(t, 0, lerp(0.65, RIG.chase.look + t.height * 0.12, k), lerp(0, 5, k), b)
            this.shot(a, b, lerp(46, RIG.chase.fov, k))
        }
    }

    /** After the line: a camera on the roadside lets you go by, then a slow circle around the car. */
    finish(time: number, dt: number, t: CamTarget, line: THREE.Vector3, right: THREE.Vector3, side: number) {
        if (time < 1.5) {
            const a = this.want.copy(line).addScaledVector(right, side)
            a.y = line.y + 1.1
            this.look.copy(t.pos); this.look.y += 0.75
            const d = a.distanceTo(t.pos)
            this.shot(a, this.look, clamp(2 * Math.atan(3.4 / Math.max(4, d)) * 57.3, 14, 62), 0.02)
            return
        }
        const ang = t.yaw + 2.5 + (time - 1.5) * 0.3
        const a = this.want.set(t.pos.x + Math.sin(ang) * 6.6, t.pos.y + 1.25 + Math.sin(time * 0.35) * 0.25, t.pos.z + Math.cos(ang) * 6.6)
        this.keepInside(a)
        this.look.set(t.pos.x, t.pos.y + 0.72, t.pos.z)
        this.shot(a, this.look, 44)
        void dt
    }
}
