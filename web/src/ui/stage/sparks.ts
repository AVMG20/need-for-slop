// A handful of sparks where a new part goes in.
import * as THREE from 'three'

const N = 46
export class Sparks {
    readonly mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(.012, .012, .09), new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 1.9, .7) }), N)
    private p = Array.from({ length: N }, () => ({ x: new THREE.Vector3(), v: new THREE.Vector3(), t: 9, life: 1 }))
    private m = new THREE.Matrix4(); private q = new THREE.Quaternion(); private s = new THREE.Vector3(); private z = new THREE.Vector3(0, 0, 1); private d = new THREE.Vector3()
    constructor() { this.mesh.frustumCulled = false; this.mesh.visible = false }
    burst(at: THREE.Vector3): void {
        for (const p of this.p) {
            p.x.copy(at); p.t = 0; p.life = .35 + Math.random() * .6
            const a = Math.random() * Math.PI * 2, v = 1.2 + Math.random() * 3.4
            p.v.set(Math.cos(a) * v, .6 + Math.random() * 3, Math.sin(a) * v)
        }
        this.mesh.visible = true
    }
    update(dt: number): void {
        if (!this.mesh.visible) return
        let alive = false
        this.p.forEach((p, i) => {
            p.t += dt; p.v.y -= 9.8 * dt; p.x.addScaledVector(p.v, dt)
            if (p.x.y < .02 && p.v.y < 0) { p.x.y = .02; p.v.y *= -.4; p.v.x *= .6; p.v.z *= .6 }
            const k = Math.max(0, 1 - p.t / p.life)
            if (k > 0) alive = true
            this.q.setFromUnitVectors(this.z, this.d.copy(p.v).normalize())
            this.mesh.setMatrixAt(i, this.m.compose(p.x, this.q, this.s.set(k, k, k * (.4 + p.v.length() * .3))))
        })
        this.mesh.instanceMatrix.needsUpdate = true
        this.mesh.visible = alive
    }
}
