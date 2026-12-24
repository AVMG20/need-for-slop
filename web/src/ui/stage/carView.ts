// The car in the workshop or in the showroom: camera flies between shots, drag to look around, live re-skin.
import * as THREE from 'three'
import { createGarage, type GarageSet, type RaceCarModel } from '../../race/cars'
import { ExhaustFlame } from '../../race/fx/flame'
import { UPGRADE_SLOTS, type Part, type Tier, type UpgradeSlot } from '../../shared/types'
import { clamp, damp } from '../dom'
import { loadCar, type CarModel, type CarSpec } from './car'
import { PartProp } from './parts3d'
import { shotFor, TROLLEY, type Shot, type ShotName } from './shots'
import { createShowroom, type Showroom } from './showroom'
import { Rev } from './rev'
import { Sparks } from './sparks'
import { stage, type View } from './stage'

/** The showroom, where the camera may be. The workshop brings its own box. */
const HALL = new THREE.Box3(new THREE.Vector3(-9.5, .15, -30), new THREE.Vector3(9.5, 7, 9.5))
const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a))

export class CarView implements View {
    scene = new THREE.Scene()
    camera = new THREE.PerspectiveCamera(30, 1, .1, 200)
    private model: CarModel | null = null
    private spec: CarSpec | null = null
    private set: Pick<GarageSet, 'setCar' | 'update'> | null = null
    private garage: GarageSet | null = null
    private showroom: Showroom | null = null
    private part: PartProp | null = null
    private wanted: { slot: UpgradeSlot, part: Pick<Part, 'kind' | 'grade'> } | null = null
    private others: CarModel[] = []
    private sparks = new Sparks()
    private flame: ExhaustFlame | null = null
    readonly rev = new Rev()
    private kick = 0
    private ready: Promise<void>
    private name: ShotName = 'hero'
    private cur: Shot = { yaw: Math.PI - 1.3, pitch: .3, dist: 9, x: 0, y: .6, z: 0 }
    private goal: Shot = { ...this.cur }
    /** the player's own look around, on top of the shot */
    private user = { yaw: 0, pitch: 0, zoom: 1 }
    private touched = -1e9
    private enter = 1
    private bump = 0
    private seq = 0
    private speed = 4.2

    constructor(place: 'garage' | 'showroom') {
        if (place === 'showroom') { this.set = this.showroom = createShowroom(this.scene); this.scene.add(this.sparks.mesh); this.ready = Promise.resolve(); return }
        this.scene.add((this.part = new PartProp()).group, this.sparks.mesh)
        this.scene.background = new THREE.Color(0xd9d2c2)
        this.ready = createGarage(stage().pipe.renderer, this.scene).then(set => { this.garage = this.set = set; this.part!.warm(stage().pipe.renderer, this.scene, this.camera) })
    }

    /** Put a car on the floor. Resolves when it stands there. */
    async setCar(spec: CarSpec, opts: { quiet?: boolean } = {}): Promise<void> {
        const seq = ++this.seq
        const [next] = await Promise.all([loadCar(spec), this.ready])
        if (seq !== this.seq) { next.dispose(); return }
        this.clear()
        this.model = next
        this.spec = spec
        next.group.traverse(o => {
            const m = o as THREE.Mesh
            if (!m.isMesh) return
            m.castShadow = m.receiveShadow = true
        })
        next.setLights(0, false)
        this.set!.setCar(next)
        if ('body' in next) {
            const car = next as RaceCarModel
            car.body.add((this.flame = new ExhaustFlame(car.anchors.exhausts, spec.cosmetics.nitroColor)).group)
            this.rev.prepare(spec.visual.body)
        }
        this.goal = shotFor(this.name, spec.visual)
        this.part?.group.position.set(TROLLEY.x, 0, -spec.visual.length / 2 - TROLLEY.gap)
        this.layPart()
        if (!opts.quiet) this.enter = 0
        stage().invalidate()
    }
    preview(spec: CarSpec): void {
        this.model?.applyCosmetics(spec.cosmetics)
        this.spec = spec
        this.bump = Math.max(this.bump, .35)
        stage().invalidate()
    }
    /** Something was bolted on: sparks, a kick of the camera, and the car settles on its springs. */
    fit(): void {
        this.bump = this.kick = 1
        const p = this.part?.group.visible ? this.part.group.position : null
        this.sparks.burst(p ? new THREE.Vector3(p.x, 1.05, p.z) : new THREE.Vector3(this.goal.x, Math.max(.25, this.goal.y), this.goal.z))
    }
    /** Your other cars, parked at the back of the workshop. */
    async setOthers(specs: CarSpec[]): Promise<void> {
        await this.ready
        if (!this.garage) return
        const next = await Promise.all(specs.map(loadCar))
        next.forEach(m => { m.setLights(0, false); m.group.traverse(o => { if ((o as THREE.Mesh).isMesh) o.castShadow = o.receiveShadow = true }) })
        this.garage.setOthers(next)
        this.others.forEach(m => m.dispose())
        this.others = next
        stage().invalidate()
    }

    shot(name: ShotName, speed = 4.2): void {
        this.name = name
        this.speed = speed
        this.user = { yaw: 0, pitch: 0, zoom: 1 }
        this.touched = -1e9
        if (this.spec) this.goal = shotFor(name, this.spec.visual)
    }
    /** The part on the trolley, or null for no trolley. Anything that is not an upgrade slot counts as nothing. */
    showPart(slot: string | null, part?: Pick<Part, 'kind' | 'grade'>): void {
        this.wanted = part && UPGRADE_SLOTS.includes(slot as UpgradeSlot) ? { slot: slot as UpgradeSlot, part } : null
        this.layPart()
    }
    private layPart(): void { this.part?.show(this.wanted, this.spec && { id: this.spec.carId, body: this.spec.visual.body }) }
    /** The wall of the showroom. */
    brand(maker: string, tier: Tier): void { this.showroom?.brand(maker, tier) }
    /** Start the next entrance from the side, so arriving on the screen is a camera move. */
    arrive(): void {
        const g = this.goal
        this.cur = { ...g, yaw: g.yaw + .5, pitch: g.pitch + .12, dist: g.dist * 1.25 }
    }

    drag(dx: number, dy: number): void {
        this.user.yaw = wrap(this.user.yaw - dx * .0065)
        this.user.pitch = clamp(this.user.pitch + dy * .004, -this.goal.pitch + .02, 1.1 - this.goal.pitch)
        this.touched = performance.now()
        this.speed = 12
    }
    zoom(f: number): void { this.user.zoom = clamp(this.user.zoom / f, .6, 1.5); this.touched = performance.now(); this.speed = 9 }

    update(dt: number, t: number): boolean {
        const idle = performance.now() - this.touched > 5000
        if (idle && this.name === 'hero') this.user.yaw += Math.cos(t * .16) * dt * .035       // breathing, never spinning
        const g = this.goal, u = this.user, c = this.cur, k = damp(this.speed, dt)
        c.yaw += wrap(g.yaw + u.yaw - c.yaw) * k
        c.pitch += (g.pitch + u.pitch - c.pitch) * k
        c.dist += (g.dist * u.zoom - c.dist) * k
        c.x += (g.x - c.x) * k; c.y += (g.y - c.y) * k; c.z += (g.z - c.z) * k

        if (this.enter < 1) this.enter = Math.min(1, this.enter + dt * 1.9)
        this.bump = Math.max(0, this.bump - dt * 1.7)
        const e = 1 - Math.pow(1 - this.enter, 3)
        if (this.model) {
            const m = this.model.group
            m.position.z = (1 - e) * 2.2
            m.position.y = this.bump > 0 ? -Math.sin(this.bump * 17) * this.bump * this.bump * .035 : 0
        }
        this.set?.update(dt)
        this.sparks.update(dt)
        const revving = this.rev.update(dt), r = this.rev.rpm01
        this.part?.update(dt, r)
        if (this.flame && this.model) {
            if (this.rev.bang) { this.flame.bang(1); this.rev.bang = 0 }
            this.flame.update(dt, false, t)
            // the engine rocks the body on its springs, more with the revs
            const body = (this.model as RaceCarModel).body
            body.rotation.z = revving ? Math.sin(t * 71) * .0016 * (1 + r * 1.6) + r * .012 : 0
            body.position.y = revving ? Math.sin(t * 97) * .0012 * (1 + r) : 0
        }
        this.kick = Math.max(0, this.kick - dt * 3.2)

        // wider free area = closer car: keep the framing the same for every window shape
        const i = stage().getInsets()
        const w = Math.max(200, stage().width - i.left - i.right), h = Math.max(200, stage().height - i.top - i.bottom)
        let d = c.dist * Math.max(1, 1.7 / (w / h)) * stage().height / h * .9
        // the room is only so big: past its walls the lens gets wider instead
        const far = Math.min(this.reach(c), 10), lens = Math.tan(Math.PI / 12)
        this.camera.fov = d > far ? Math.atan(d * lens / far) * 360 / Math.PI : 30
        d = Math.min(d, far)
        const cp = Math.cos(c.pitch)
        this.camera.position.set(c.x + Math.sin(c.yaw) * cp * d, Math.max(.18, c.y + Math.sin(c.pitch) * d), c.z + Math.cos(c.yaw) * cp * d)
        this.camera.lookAt(c.x, c.y, c.z)
        const j = this.kick * this.kick * .05 + r * r * .0035
        if (j > .0002) { this.camera.position.x += Math.sin(t * 83) * j * .4; this.camera.position.y += Math.sin(t * 67) * j * .4; this.camera.rotateZ(Math.sin(t * 59) * j * .35); this.camera.fov *= 1 - this.kick * this.kick * .05 }
        return true
    }

    /** Distance to the wall in the direction the camera looks from. */
    private reach(c: Shot): number {
        const { min, max } = this.garage?.room ?? HALL, cp = Math.cos(c.pitch), x = Math.sin(c.yaw) * cp, y = Math.sin(c.pitch), z = Math.cos(c.yaw) * cp
        const to = (d: number, p: number, lo: number, hi: number) => d > 1e-3 ? (hi - p) / d : d < -1e-3 ? (lo - p) / d : 99
        return Math.max(1, Math.min(to(x, c.x, min.x, max.x), y > 0 ? to(y, c.y, min.y, max.y) : 99, to(z, c.z, min.z, max.z)))
    }

    private clear(): void {
        if (!this.model) return
        this.set?.setCar(null)
        this.flame?.dispose(); this.flame = null
        this.model.dispose()
        this.model = null
    }
}
