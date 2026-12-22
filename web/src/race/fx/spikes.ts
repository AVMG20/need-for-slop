// The spike strip police throw across the road, on a black mat so you can see it coming.
import * as THREE from 'three'
import type { SpikeStrip } from '../police'
import type { Track } from '../track'
import { toonMaterial } from '../look'

export class SpikeView {
    readonly group = new THREE.Group()
    private shown = new Map<number, THREE.Object3D>()
    private mat = toonMaterial({ color: 0x23262e, name: 'spikemat' })
    private metal = toonMaterial({ color: 0xc9ced6, gloss: 1, name: 'spikes' })
    private band = toonMaterial({ color: 0xffc929, name: 'spikeband' })
    private mats = [this.mat, this.metal, this.band]
    private boxGeo = new THREE.BoxGeometry(1, 1, 1)
    private pin = new THREE.ConeGeometry(0.035, 0.16, 5).translate(0, 0.08, 0)
    constructor(private track: Track) {}

    sync(list: SpikeStrip[]) {
        for (const s of list) if (!this.shown.has(s.id)) this.shown.set(s.id, this.build(s))
        for (const [id, o] of this.shown) if (!list.some(s => s.id === id)) { this.group.remove(o); this.shown.delete(id) }
    }
    private build(s: SpikeStrip) {
        const g = new THREE.Group(), w = s.lat1 - s.lat0
        const f = this.track.frameAt(s.s)
        g.position.copy(this.track.pointAt(s.s, (s.lat0 + s.lat1) / 2, new THREE.Vector3(), 0.02))
        g.rotation.y = f.yaw
        const base = new THREE.Mesh(this.boxGeo, this.mat); base.scale.set(w, 0.05, 0.62); base.position.y = 0.025
        g.add(base)
        for (const z of [-0.27, 0.27]) { const b = new THREE.Mesh(this.boxGeo, this.band); b.scale.set(w, 0.056, 0.06); b.position.set(0, 0.027, z); g.add(b) }
        const n = Math.floor(w / 0.22) * 3
        const pins = new THREE.InstancedMesh(this.pin, this.metal, n), m = new THREE.Matrix4()
        for (let i = 0; i < n; i++) pins.setMatrixAt(i, m.makeTranslation(-w / 2 + 0.1 + Math.floor(i / 3) * 0.22 + (i % 3 === 1 ? 0.11 : 0), 0.045, (i % 3 - 1) * 0.17))
        pins.frustumCulled = false
        g.add(pins)
        this.group.add(g)
        return g
    }
    dispose() { this.group.removeFromParent(); this.mats.forEach(m => m.dispose()); this.boxGeo.dispose(); this.pin.dispose() }
}
