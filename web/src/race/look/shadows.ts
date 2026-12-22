// Cascaded sun shadows rendered by three's own shadow pass (castShadow flags, instancing and custom depth materials all work)
// into depth textures with hardware comparison. Cascades are snapped to texels, so edges do not crawl while driving; the far
// ones are only redrawn when needed.
import * as THREE from 'three'
import { CASCADES, U } from './uniforms'

/** radius (m) of each cascade around the point ahead of the camera */
const RADII = { high: [24, 82, 330], low: [40, 180, 0] }
const SIZES = { high: [2048, 2048, 2048], low: [1024, 1024, 0] }

interface Cascade { light: THREE.DirectionalLight, radius: number, size: number, center: THREE.Vector3, valid: boolean, texel: number }

export class ShadowRig {
    private cascades: Cascade[] = []
    private right = new THREE.Vector3()
    private up = new THREE.Vector3()
    private frame = 0
    private camPos = new THREE.Vector3()
    private camDir = new THREE.Vector3()
    private tmp = new THREE.Vector3()
    enabled = true

    constructor(readonly dir: THREE.Vector3, quality: 'low' | 'high') {
        for (let i = 0; i < CASCADES; i++) {
            const radius = RADII[quality][i], size = SIZES[quality][i]
            if (!radius) continue
            const light = new THREE.DirectionalLight(0xffffff, 0)
            light.castShadow = true
            const c = light.shadow.camera
            c.left = -radius; c.right = radius; c.top = radius; c.bottom = -radius
            c.near = 1; c.far = 900 + radius * 2
            c.updateProjectionMatrix()
            light.shadow.mapSize.set(size, size)
            light.shadow.autoUpdate = false
            const depth = new THREE.DepthTexture(size, size, THREE.UnsignedIntType)
            depth.compareFunction = THREE.LessEqualCompare
            depth.minFilter = depth.magFilter = THREE.LinearFilter
            const rt = new THREE.WebGLRenderTarget(size, size, { depthTexture: depth, format: THREE.RGBAFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter })
            light.shadow.map = rt as unknown as THREE.WebGLRenderTarget
            this.cascades.push({ light, radius, size, center: new THREE.Vector3(1e9, 0, 0), valid: false, texel: radius * 2 / size })
        }
        this.right.crossVectors(Math.abs(dir.y) > 0.98 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0), dir).normalize()
        this.up.crossVectors(dir, this.right).normalize()
    }

    /** Hooks the cascades into the renderer's shadow pass. Call once per renderer; returns nothing to clean up. */
    static install(renderer: THREE.WebGLRenderer, active: () => ShadowRig | null) {
        const sm = renderer.shadowMap as any
        if (sm.nrPatched) { sm.nrPatched = active; return }
        const orig = sm.render
        sm.nrPatched = active
        sm.render = (lights: THREE.Light[], scene: THREE.Scene, camera: THREE.Camera) => {
            const rig: ShadowRig | null = sm.nrPatched()
            const own = rig?.enabled ? rig.cascades.filter(c => c.light.shadow.needsUpdate).map(c => c.light) : []
            orig.call(sm, own.length ? [...lights, ...own] : lights, scene, camera)
        }
    }

    /** Forces all cascades to redraw on the next frame (after the static scene changed). */
    invalidate() { for (const c of this.cascades) c.valid = false }

    update(camera: THREE.Camera) {
        this.frame++
        camera.getWorldPosition(this.camPos)
        camera.getWorldDirection(this.camDir)
        this.camDir.y = 0
        if (this.camDir.lengthSq() < 1e-4) this.camDir.set(0, 0, -1)
        this.camDir.normalize()
        this.cascades.forEach((c, i) => {
            const last = i === this.cascades.length - 1 && i > 0
            // the car sits ~6 m ahead of the camera; bigger cascades reach further forward
            const p = this.tmp.copy(this.camPos).addScaledVector(this.camDir, c.radius * (i === 0 ? 0.62 : 0.72))
            // the last cascade only holds scenery: redraw it when the camera moved a fair bit
            if (last && c.valid && p.distanceTo(c.center) < c.radius * 0.07) return
            // middle cascade: every second frame
            if (i === 1 && !last && c.valid && this.frame % 2 && p.distanceTo(c.center) < c.radius * 0.1) return
            const x = Math.round(p.dot(this.right) / c.texel) * c.texel
            const y = Math.round(p.dot(this.up) / c.texel) * c.texel
            const z = p.dot(this.dir)
            const l = c.light
            l.target.position.set(0, 0, 0).addScaledVector(this.right, x).addScaledVector(this.up, y).addScaledVector(this.dir, z)
            l.position.copy(l.target.position).addScaledVector(this.dir, 500 + c.radius)
            l.updateMatrixWorld(); l.target.updateMatrixWorld()
            l.shadow.updateMatrices(l)
            l.shadow.needsUpdate = true
            c.center.copy(p); c.valid = true
        })
    }

    apply() {
        const c = this.cascades
        const maps = [U.uCsmMap0, U.uCsmMap1, U.uCsmMap2]
        for (let i = 0; i < CASCADES; i++) {
            const k = c[Math.min(i, c.length - 1)]
            maps[i].value = k.light.shadow.map!.depthTexture!
            U.uCsmMat.value[i].copy(k.light.shadow.matrix)
        }
        U.uCsm.value = this.enabled ? 1 : 0
        const last = c[c.length - 1]
        U.uCsmTexel.value.set(c[0].texel, c[Math.min(1, c.length - 1)].texel, last.texel, last.radius * 1.6)
    }

    dispose() {
        for (const c of this.cascades) { (c.light.shadow.map as THREE.WebGLRenderTarget)?.depthTexture?.dispose(); c.light.shadow.dispose(); c.light.dispose() }
        this.cascades.length = 0
    }
}
