// The trolley in front of the car with the part you are about to buy on it.
import * as THREE from 'three'
import type { Part, UpgradeSlot } from '../../shared/types'
import { loadPart, modelOf, partMaterial, preloadParts, type PartCar, type PartModel } from './partModel'

/** Height of the top of the trolley. */
export const TROLLEY_H = .62

export class PartProp {
    readonly group = new THREE.Group()
    private mat = partMaterial()
    private paint = partMaterial()
    /** the part: falls onto the trolley, then turns a little from side to side */
    private stand = new THREE.Group()
    private model: PartModel | null = null
    private wheels: { o: THREE.Object3D, t: PartModel['turning'][number] }[] = []
    private key = ''
    private seq = 0
    private drop = 1
    private time = 0
    private spin = 0

    constructor() {
        this.group.visible = false
        this.group.add(this.stand)
        this.stand.position.y = TROLLEY_H
        void loadPart('trolley', 'trolley').then(m => {
            this.group.add(this.mesh(m.still, this.paint))
        }).catch(e => console.warn('trolley', e))
        void preloadParts().catch(() => { /* asked for again when it is needed */ })
    }
    private mesh(g: THREE.BufferGeometry, m: THREE.Material): THREE.Mesh {
        const o = new THREE.Mesh(g, m)
        o.castShadow = o.receiveShadow = true
        return o
    }
    /** Prepares the shader for this scene, so the trolley does not come in with a hitch. */
    warm(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera): void {
        const probe = new THREE.Mesh(new THREE.BufferGeometry(), this.mat), rt = new THREE.WebGLRenderTarget(1, 1), prev = renderer.getRenderTarget()
        probe.receiveShadow = true
        renderer.setRenderTarget(rt)
        void renderer.compileAsync(probe, camera, scene).catch(() => {}).then(() => rt.dispose())
        renderer.setRenderTarget(prev)
    }
    /** Show this part of a slot, or nothing. */
    show(what: { slot: UpgradeSlot, part: Pick<Part, 'kind' | 'grade'> } | null, car: PartCar | null): void {
        this.group.visible = !!what && !!car
        if (!what || !car) return
        const { slot, part } = what, [file, name] = modelOf(slot, part, car), key = `${file} ${name}`
        if (key === this.key) return
        this.key = key
        const job = ++this.seq
        loadPart(file, name).then(m => {
            if (job !== this.seq) { m.dispose(); return }
            this.clear()
            this.model = m
            this.mat.grade(part.grade)
            this.stand.add(this.mesh(m.still, this.mat))
            for (const t of m.turning) {
                const o = this.mesh(t.geo, this.mat)
                o.position.copy(t.at)
                this.stand.add(o); this.wheels.push({ o, t })
            }
            this.drop = 0; this.time = 0
        }).catch(e => { if (job === this.seq) { this.key = ''; this.clear() } console.warn('part', key, e) })
    }
    private clear(): void {
        this.stand.clear()
        this.wheels = []
        this.model?.dispose()
        this.model = null
    }
    /** rev: 0..1 of the redline */
    update(dt: number, rev = 0): void {
        if (!this.group.visible || !this.model) return
        this.drop = Math.min(1, this.drop + dt * 3)
        this.time += dt
        this.spin += dt * (rev > 0 ? 6 + rev * 60 : 0)
        const u = 1 - this.drop
        this.stand.position.y = TROLLEY_H + u * u * .5
        this.stand.rotation.y = this.model.yaw + u * u * .8 + Math.sin(this.time * .45) * .16
        for (const { o, t } of this.wheels) o.quaternion.setFromAxisAngle(t.axis, (this.spin + (t.idle ? this.time * 1.6 : 0)) * t.speed)
    }
}
