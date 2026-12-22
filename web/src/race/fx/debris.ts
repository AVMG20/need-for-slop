// Panels that came off a car: they tumble, scrape sparks, bounce off the barriers and come to rest on the road.
import * as THREE from 'three'
import type { Track } from '../track'

interface Panel { obj: THREE.Object3D, vel: THREE.Vector3, axis: THREE.Vector3, spin: number, t: number, rest: boolean, idx: number, half: number, away: () => void }

export class Debris {
    private items: Panel[] = []
    private q = new THREE.Quaternion()
    private up = new THREE.Vector3()
    /** a panel hit the road at this speed */
    onScrape: ((pos: THREE.Vector3, vel: THREE.Vector3, speed: number) => void) | null = null
    constructor(private scene: THREE.Scene, private track: Track, private max = 20) {}

    /** Takes over an object with its world transform set. `away` is called once when it is removed. */
    add(obj: THREE.Object3D, vel: THREE.Vector3, up: number, away: () => void = () => {}) {
        this.scene.add(obj)
        const box = new THREE.Box3().setFromObject(obj), size = box.getSize(new THREE.Vector3())
        // it was modelled around the car: turn it around its own middle instead
        const mid = box.getCenter(new THREE.Vector3())
        const pivot = new THREE.Group()
        pivot.position.copy(mid)
        this.scene.add(pivot)
        pivot.attach(obj)
        this.items.push({
            obj: pivot, vel: vel.clone().add(new THREE.Vector3((Math.random() - 0.5) * 4, up + Math.random() * 2, (Math.random() - 0.5) * 4)),
            axis: new THREE.Vector3(Math.random() - 0.5, (Math.random() - 0.5) * 0.4, Math.random() - 0.5).normalize(), spin: 5 + Math.random() * 9,
            t: 0, rest: false, idx: -1, half: Math.min(size.x, size.y, size.z) / 2, away,
        })
        if (this.items.length > this.max) this.remove(this.items[0])
    }
    private remove(d: Panel) { this.scene.remove(d.obj); this.items.splice(this.items.indexOf(d), 1); d.away() }

    update(dt: number) {
        const t = this.track
        for (let i = this.items.length - 1; i >= 0; i--) {
            const d = this.items[i]
            d.t += dt
            if (d.t > 22) { this.remove(d); continue }
            if (d.t > 21) d.obj.scale.setScalar(Math.max(0.01, 22 - d.t))
            if (d.rest) continue
            d.vel.y -= 9.81 * dt
            d.obj.position.addScaledVector(d.vel, dt)
            d.obj.quaternion.premultiply(this.q.setFromAxisAngle(d.axis, d.spin * dt))
            const p = t.project(d.obj.position.x, d.obj.position.z, d.idx)
            d.idx = p.idx
            const lim = p.lat > 0 ? t.wallR[p.idx] : t.wallL[p.idx]
            const over = Math.abs(p.lat) - lim + 0.4
            if (over > 0 && over < 4) {
                const s = Math.sign(p.lat), rx = t.rx[p.idx] * s, rz = t.rz[p.idx] * s
                const vn = d.vel.x * rx + d.vel.z * rz
                if (vn > 0) { d.vel.x -= rx * vn * 1.4; d.vel.z -= rz * vn * 1.4 }
                d.obj.position.x -= rx * over; d.obj.position.z -= rz * over
            }
            const floor = p.y + d.half + 0.03
            if (d.obj.position.y < floor) {
                d.obj.position.y = floor
                const speed = Math.hypot(d.vel.x, d.vel.z)
                if (d.vel.y < -1 || speed > 4) this.onScrape?.(d.obj.position, d.vel, speed - d.vel.y)
                d.vel.y = Math.abs(d.vel.y) * 0.32
                const f = d.vel.y > 0.6 ? 0.7 : Math.exp(-2.2 * dt)
                d.vel.x *= f; d.vel.z *= f
                d.spin *= d.vel.y > 0.6 ? 0.6 : Math.exp(-5 * dt)
                if (speed < 0.5 && d.vel.y < 0.6) {
                    // lie down flat on the largest side
                    d.rest = true
                    this.up.set(0, 1, 0).applyQuaternion(d.obj.quaternion)
                    d.obj.quaternion.premultiply(this.q.setFromUnitVectors(this.up, new THREE.Vector3(0, Math.sign(this.up.y) || 1, 0)))
                }
            }
        }
    }
    clear() { for (const d of [...this.items]) this.remove(d) }
}
