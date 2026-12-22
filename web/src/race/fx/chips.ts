// Everything small and solid that flies: paint and glass chips, gravel, rubber shreds, leaves, paper, confetti.
// One instanced mesh of folded flakes, lit like the world, tumbling with their own drag and flutter.
import * as THREE from 'three'
import { toonMaterial } from '../look'
import { upload } from './puffs'

export type ChipKind = 'paint' | 'glass' | 'stone' | 'rubber' | 'leaf' | 'paper' | 'confetti'

interface KindSpec { w: number, h: number, thick: number, grav: number, drag: number, flutter: number, bounce: number, life: number, spin: number }
const SPEC: Record<ChipKind, KindSpec> = {
    paint: { w: 0.09, h: 0.13, thick: 0.15, grav: 9.8, drag: 0.5, flutter: 0, bounce: 0.35, life: 1.8, spin: 16 },
    glass: { w: 0.05, h: 0.07, thick: 0.1, grav: 9.8, drag: 0.4, flutter: 0, bounce: 0.4, life: 1.7, spin: 20 },
    stone: { w: 0.06, h: 0.07, thick: 0.9, grav: 11, drag: 0.35, flutter: 0, bounce: 0.35, life: 1.1, spin: 12 },
    rubber: { w: 0.09, h: 0.3, thick: 0.3, grav: 9.8, drag: 0.6, flutter: 0, bounce: 0.3, life: 3, spin: 12 },
    leaf: { w: 0.075, h: 0.12, thick: 0.3, grav: 1.6, drag: 2.2, flutter: 2.4, bounce: 0, life: 3.4, spin: 5 },
    paper: { w: 0.17, h: 0.23, thick: 0.1, grav: 1.4, drag: 2.0, flutter: 2.8, bounce: 0, life: 3.8, spin: 4 },
    confetti: { w: 0.07, h: 0.12, thick: 0.2, grav: 2.4, drag: 2.1, flutter: 3, bounce: 0, life: 6, spin: 9 },
}

interface Chip { x: number, y: number, z: number, vx: number, vy: number, vz: number, t: number, life: number, size: number, k: KindSpec, r: number, g: number, b: number, q: THREE.Quaternion, w: THREE.Vector3, phase: number, floor: number, still: boolean }

export class ChipSystem {
    readonly mesh: THREE.InstancedMesh
    private live: Chip[] = []
    private pool: Chip[] = []
    private m = new THREE.Matrix4()
    private p = new THREE.Vector3()
    private s = new THREE.Vector3()
    private c = new THREE.Color()
    private turn = new THREE.Quaternion()
    private axis = new THREE.Vector3()

    constructor(readonly max: number) {
        // a flake folded along its length: two faces that catch the light differently
        const g = new THREE.BufferGeometry()
        const a = [-0.5, 0, -0.5], b = [0.5, 0, -0.5], c = [-0.5, 0, 0.5], d = [0.5, 0, 0.5], m = [0, 0.5, -0.5], n = [0, 0.5, 0.5]
        g.setAttribute('position', new THREE.Float32BufferAttribute([a, c, m, c, n, m, m, n, b, n, d, b].flat(), 3))
        g.computeVertexNormals()
        const mat = toonMaterial({ name: 'chips', side: THREE.DoubleSide, ink: 0, gloss: 0.8, glossSize: 0.3 })
        this.mesh = new THREE.InstancedMesh(g, mat, max)
        this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
        this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3).setUsage(THREE.DynamicDrawUsage)
        this.mesh.frustumCulled = false
        this.mesh.count = 0
        this.mesh.name = 'fx-chips'
    }

    /** `floor` = ground height where it will land; `size` scales the kind's own size. */
    spawn(kind: ChipKind, x: number, y: number, z: number, vx: number, vy: number, vz: number, color: THREE.Color, floor: number, size = 1) {
        const k = SPEC[kind]
        const p = this.live.length >= this.max ? this.live.shift()! : this.pool.pop() ?? ({ q: new THREE.Quaternion(), w: new THREE.Vector3() } as Chip)
        p.x = x; p.y = y; p.z = z; p.vx = vx; p.vy = vy; p.vz = vz
        p.t = 0; p.life = k.life * (0.7 + Math.random() * 0.6); p.size = size * (0.7 + Math.random() * 0.7); p.k = k
        const v = 0.88 + Math.random() * 0.24
        p.r = color.r * v; p.g = color.g * v; p.b = color.b * v
        p.q.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize()
        p.w.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(k.spin * 2)
        p.phase = Math.random() * 6.28; p.floor = floor + 0.03; p.still = false
        this.live.push(p)
    }

    update(dt: number, wind: THREE.Vector3) {
        let n = 0
        for (const p of this.live) {
            p.t += dt
            if (p.t >= p.life) { this.pool.push(p); continue }
            const k = p.k
            if (!p.still) {
                const f = Math.exp(-k.drag * dt)
                p.vx *= f; p.vz *= f
                p.vy = p.vy * f - k.grav * dt
                if (k.flutter) {
                    p.vx += (wind.x + Math.sin(p.t * 5 + p.phase) * k.flutter) * dt * 2
                    p.vz += (wind.z + Math.cos(p.t * 4.3 + p.phase) * k.flutter) * dt * 2
                }
                p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt
                const spin = p.w.length()
                if (spin > 0.05) p.q.premultiply(this.turn.setFromAxisAngle(this.axis.copy(p.w).divideScalar(spin), spin * dt))
                if (p.y < p.floor && p.vy < 0) {
                    p.y = p.floor
                    p.vy *= -k.bounce; p.vx *= 0.6; p.vz *= 0.6
                    p.w.multiplyScalar(0.55)
                    if (p.vy < 0.4) { p.still = true; p.w.set(0, 0, 0) }
                }
            }
            const u = p.t / p.life, r = p.size * (u > 0.82 ? (1 - u) / 0.18 : 1)
            this.live[n] = p
            this.mesh.setMatrixAt(n, this.m.compose(this.p.set(p.x, p.y, p.z), p.q, this.s.set(k.w * r, k.thick * k.w * r, k.h * r)))
            this.mesh.setColorAt(n, this.c.setRGB(p.r, p.g, p.b))
            n++
        }
        this.live.length = n
        this.mesh.count = n
        if (!n) return
        upload(this.mesh.instanceMatrix, n); upload(this.mesh.instanceColor!, n)
    }

    clear() { this.pool.push(...this.live); this.live.length = 0; this.mesh.count = 0 }
    dispose() { this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); this.mesh.dispose() }
}
