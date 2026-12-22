// One car as you see it: the model on the road, body weight on its springs, wheels, lights, flames, and what is left of
// it after a crash.
import * as THREE from 'three'
import { ExhaustFlame } from './fx/flame'
import type { Debris } from './fx/debris'
import type { DynLight, LightField } from './look'
import { carModel, policeModel, type PanelId, type PoliceCar, type RaceCarModel } from './assets'
import type { Racer } from './sim'
import { clamp, wrapAngle } from './track'
import type { VehicleEvent } from './vehicle'

/** Damage at which a panel lets go. */
const PANELS: { id: PanelId, zone: 'front' | 'rear' | 'left' | 'right', at: number }[] = [
    { id: 'mirrorL', zone: 'left', at: 0.16 }, { id: 'mirrorR', zone: 'right', at: 0.16 },
    { id: 'bumperF', zone: 'front', at: 0.32 }, { id: 'bumperR', zone: 'rear', at: 0.32 },
    { id: 'spoiler', zone: 'rear', at: 0.55 }, { id: 'hood', zone: 'front', at: 0.6 },
    { id: 'doorL', zone: 'left', at: 0.7 }, { id: 'doorR', zone: 'right', at: 0.7 },
]

export class CarView {
    readonly model: RaceCarModel
    readonly flame: ExhaustFlame
    readonly paint: THREE.Color
    readonly flameColor: THREE.Color
    /** set for cars of other players: orientation from the network */
    netQuat: THREE.Quaternion | null = null
    netBrake = 0
    netNitro = false
    private roll = 0; private rollV = 0
    private pitch = 0; private pitchV = 0
    private bounce = 0; private bounceV = 0
    private normal = new THREE.Vector3(0, 1, 0)
    private gone = new Set<PanelId>()
    /** hanging by its last bolts */
    private loose = new Map<PanelId, THREE.Object3D>()
    private beam: DynLight | null = null
    private glow: DynLight | null = null
    private bar: DynLight | null = null
    private v1 = new THREE.Vector3(); private v2 = new THREE.Vector3(); private v3 = new THREE.Vector3()
    private m = new THREE.Matrix4()

    constructor(readonly racer: Racer, private scene: THREE.Scene, private lights: LightField, private night: number) {
        const spec = racer.spec
        this.model = racer.cop ? policeModel(racer.cop.kind) : carModel(spec)
        this.paint = new THREE.Color(racer.cop ? '#f4f4f0' : spec.car.cosmetics.paint)
        this.flameColor = new THREE.Color(spec.car.cosmetics.nitroColor || '#4fc3ff')
        scene.add(this.model.group)
        this.flame = new ExhaustFlame(this.model.anchors.exhausts, spec.car.cosmetics.nitroColor || '#4fc3ff')
        this.model.group.add(this.flame.group)
        if (lights) {
            if (night > 0.3) this.beam = lights.addLight({ radius: 40, spread: 9, r: 1, g: 0.92, b: 0.76, intensity: (racer.kind === 'player' ? 0.75 : 0.42) * night })
            this.glow = lights.addLight({ radius: 5, spread: 0, intensity: 0, on: false })
            Object.assign(this.glow, { r: this.flameColor.r, g: this.flameColor.g, b: this.flameColor.b })
            if (racer.cop) this.bar = lights.addLight({ radius: 14, spread: 0, intensity: 1, on: false })
        }
        this.model.setLights(0, night > 0.3)
        this.model.setBeams(night > 0.3)
    }

    get pos() { return this.model.group.position }
    get visible() { return this.model.group.visible }

    /** Undo everything that happened to it. */
    renew() {
        this.gone.clear()
        this.loose.clear()
        this.model.repair()
        for (let i = 0; i < 4; i++) this.model.setTyreBlown(i, false)
        this.roll = this.rollV = this.pitch = this.pitchV = this.bounce = this.bounceV = 0
        this.normal.set(0, 1, 0)
    }

    /** Car-local point (x right, y up, z back) in the world. */
    at(x: number, y: number, z: number, out = this.v3): THREE.Vector3 {
        return out.set(x, y, z).applyQuaternion(this.model.group.quaternion).add(this.model.group.position)
    }

    /** Is this point inside the car (with some margin)? The camera must not look out of somebody's boot. */
    private contains(p: THREE.Vector3, margin: number) {
        const v = this.racer.veh, dx = p.x - this.pos.x, dz = p.z - this.pos.z
        const f = dx * v.forwardX + dz * v.forwardZ, r = -dx * v.forwardZ + dz * v.forwardX
        return Math.abs(f) < v.halfL + margin && Math.abs(r) < v.halfW + margin && Math.abs(p.y - this.pos.y - 0.9) < 1.2 + margin
    }

    /** `eye` = where the camera was last frame; other cars that swallow it are not drawn. */
    update(alpha: number, dt: number, time: number, eye: THREE.Vector3 | null) {
        const r = this.racer, v = r.veh, g = this.model.group
        const off = r.cop ? r.cop.mode === 'off' : r.out && r.kind === 'remote'
        g.visible = !off
        if (off) { this.lightsOff(); return }
        if (this.netQuat) { g.position.copy(v.pos); g.quaternion.copy(this.netQuat) } else this.place(alpha, dt)
        if (eye) g.visible = !this.contains(eye, 0.75)
        this.springs(dt)
        const body = this.model.body
        body.rotation.set(this.pitch, 0, this.roll)
        const shake = Math.min(1, v.speed / 30) * (0.0025 + v.loose * 0.014)
        body.position.y = clamp(this.bounce, -0.12, 0.09) + Math.sin(time * 31 + r.spec.grid) * shake + (v.frozen && v.throttle > 0.3 ? Math.sin(time * 70) * 0.004 : 0)
        this.model.wheels.forEach((w, i) => {
            w.rotation.x = -v.wheelSpin[i]
            w.rotation.y = i < 2 ? v.steer : 0
            w.rotation.z = v.damage.tyres[i] <= 0 ? Math.sin(v.wheelSpin[i]) * 0.08 : 0
        })
        for (const [id, o] of this.loose) {
            const flap = Math.min(1, v.speed / 35), s = Math.sin(time * (17 + id.length) + r.spec.grid)
            if (id === 'hood') o.rotation.x = flap * (0.16 + 0.1 * s)
            else if (id === 'doorL' || id === 'doorR') o.rotation.y = (id === 'doorL' ? -1 : 1) * flap * (0.12 + 0.1 * s)
            else o.rotation.z = (id.length % 2 ? 1 : -1) * (0.09 + flap * 0.05 * s)
        }
        const braking = this.netQuat ? this.netBrake : v.gear === -1 ? 0.6 : Math.max(v.brake, v.handbrake ? 0.8 : 0)
        this.model.setLights(clamp(braking, 0, 1), this.night > 0.3 && v.wreckT <= 0, v.gear === -1 && v.speed > 0.3)
        this.flame.update(dt, this.netQuat ? this.netNitro : v.nitroActive, time)
        if (r.cop) (this.model as PoliceCar).setSiren(r.cop.siren, time + r.spec.grid * 0.37)
        this.lamps(time)
    }

    private place(alpha: number, dt: number) {
        const v = this.racer.veh, g = this.model.group
        const yaw = v.renderPose(alpha, g.position)
        const fx = -Math.sin(yaw), fz = -Math.cos(yaw)
        const up = this.v3
        if (v.airborne) {
            // nose follows the flight, but a car keeps most of its attitude from the lip
            const p = clamp(Math.atan2(v.vy, Math.max(6, v.speed)) * 0.75, -0.3, 0.42)
            up.set(-fx * Math.sin(p), Math.cos(p), -fz * Math.sin(p))
        } else up.copy(v.roadNormal)
        if (dt === 0) this.normal.copy(up)
        else this.normal.lerp(up, 1 - Math.exp(-dt * (v.airborne ? 3.5 : 20))).normalize()
        const n = this.normal
        const f = this.v1.set(fx, 0, fz)
        f.addScaledVector(n, -f.dot(n)).normalize()
        const right = this.v2.crossVectors(f, n).normalize()
        g.quaternion.setFromRotationMatrix(this.m.makeBasis(right, n, f.negate()))
    }

    /** Weight you can see: roll in corners, dive under braking, squat on the throttle, a bounce on landing. */
    private springs(dt: number) {
        if (dt <= 0) return
        const v = this.racer.veh
        dt = Math.min(dt, 1 / 40)
        const soft = 1.25 - 0.5 * v.tune.stats.handling
        const roll = v.airborne ? 0 : clamp(v.ay * 0.0058 * soft, -0.105, 0.105)
        const pitch = v.airborne ? 0 : clamp(v.ax * 0.0046 * soft, -0.062, 0.055)
        this.rollV += ((roll - this.roll) * 95 - this.rollV * 11) * dt
        this.roll += this.rollV * dt
        this.pitchV += ((pitch - this.pitch) * 95 - this.pitchV * 10) * dt
        this.pitch += this.pitchV * dt
        this.bounceV += ((v.airborne ? 0.05 : 0) * 120 - this.bounce * 150 - this.bounceV * 9) * dt
        this.bounce += this.bounceV * dt
    }
    kick(down: number) { this.bounceV -= down }
    /** Rock the body from a hit; local = where it was hit. */
    rock(local: THREE.Vector3, strength: number) {
        this.rollV += Math.sign(local.x) * Math.min(1, Math.abs(local.x)) * strength * 0.09
        this.pitchV += Math.sign(local.z) * Math.min(1, Math.abs(local.z) / 2) * strength * 0.06
    }

    private lamps(time: number) {
        const v = this.racer.veh, p = this.pos, yaw = wrapAngle(v.yaw)
        const fx = -Math.sin(yaw), fz = -Math.cos(yaw), L = this.model.dims.length / 2
        if (this.beam) Object.assign(this.beam, { x: p.x + fx * L, y: p.y, z: p.z + fz * L, yaw, on: v.wreckT <= 0 })
        if (this.glow) {
            const k = this.flame.power
            Object.assign(this.glow, { x: p.x - fx * (L + 1), y: p.y, z: p.z - fz * (L + 1), on: k > 0.05, intensity: k * (0.4 + 0.9 * this.night) * (0.85 + 0.15 * Math.sin(time * 60)) })
        }
        if (this.bar) {
            const [r, g, b] = (this.model as PoliceCar).sirenColor
            Object.assign(this.bar, { x: p.x, y: p.y, z: p.z, on: this.racer.cop!.siren, r, g, b, intensity: 0.9 })
        }
    }
    private lightsOff() { for (const l of [this.beam, this.glow, this.bar]) if (l) l.on = false }

    /** Dents and panels for an impact. Returns the panels that came off. */
    hurt(e: Extract<VehicleEvent, { type: 'impact' }>, debris: Debris): number {
        this.rock(e.local, e.speed)
        const v = this.racer.veh
        if (e.speed > 3.5) {
            const p = e.local.clone().setY(0.42 + Math.random() * 0.3)
            const dir = e.zone === 'front' ? this.v1.set(0, -0.12, 1) : e.zone === 'rear' ? this.v1.set(0, -0.12, -1) : this.v1.set(-Math.sign(e.local.x), -0.05, 0)
            this.model.dent(p, dir.normalize().clone(), Math.min(0.2, 0.02 + (e.speed - 3) * 0.011))
        }
        this.model.setDamage(v.damage)
        let n = 0
        for (const rule of PANELS) {
            if (this.gone.has(rule.id) || rule.zone !== e.zone) continue
            if (v.damage[rule.zone] < rule.at) {
                if (v.damage[rule.zone] > rule.at * 0.6 && !this.loose.has(rule.id)) { const o = this.model.loosen(rule.id); if (o) this.loose.set(rule.id, o) }
                continue
            }
            this.gone.add(rule.id)
            this.loose.delete(rule.id)
            const obj = this.model.detach(rule.id)
            if (!obj) continue
            debris.add(obj, new THREE.Vector3(v.vel.x * 0.75 + e.normal.x * 4, 0, v.vel.z * 0.75 + e.normal.z * 4), 2.5 + e.speed * 0.15)
            if (++n >= 2) break
        }
        return n
    }

    dispose() {
        for (const l of [this.beam, this.glow, this.bar]) if (l) this.lights?.removeLight(l)
        this.flame.dispose()
        this.scene.remove(this.model.group)
        this.model.dispose()
    }
}
