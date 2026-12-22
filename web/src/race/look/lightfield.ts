// Unlimited cheap night lights. Lamps, headlights, police bars and flames are drawn as soft discs and cones into two
// top-down light textures that every toon material samples by world position: one baked for all street lamps of the track,
// one small texture that follows the camera for everything that moves. No three.js lights, no extra shader variants.
import * as THREE from 'three'
import { CustomQuads } from './quads'

export interface LampSpec {
    x: number
    /** ground height below the lamp */
    y: number
    z: number
    /** pool radius in metres (street lamp about 11) */
    radius: number
    color: THREE.ColorRepresentation
    /** 1 = normal street lamp */
    intensity?: number
}

/** A light that moves. Change the fields any time; `on` false hides it. */
export interface DynLight {
    x: number, y: number, z: number
    /** heading in radians, forward = (-sin, -cos); only used by cones */
    yaw: number
    /** disc radius, or cone length */
    radius: number
    /** cone half width at its far end in metres; 0 = disc */
    spread: number
    r: number, g: number, b: number
    intensity: number
    on: boolean
}

const DYN_SIZE = 150
const MAX_DYN = 128

export class LightField {
    readonly lampRect = new THREE.Vector4()
    readonly dynRect = new THREE.Vector4()
    private lamps: LampSpec[] = []
    private dyn = new Set<DynLight>()
    private lampRT: THREE.WebGLRenderTarget | null = null
    private dynRT: THREE.WebGLRenderTarget
    private quads: CustomQuads
    private cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
    private dirty = false
    private size: number
    private bounds = { minX: 0, minZ: 0, w: 1, d: 1 }
    private dir = new THREE.Vector3()
    private pos = new THREE.Vector3()

    constructor(quality: 'low' | 'high', bounds: { minX: number, maxX: number, minZ: number, maxZ: number }) {
        this.size = quality === 'high' ? 2048 : 1024
        const pad = 60
        this.bounds = { minX: bounds.minX - pad, minZ: bounds.minZ - pad, w: bounds.maxX - bounds.minX + pad * 2, d: bounds.maxZ - bounds.minZ + pad * 2 }
        this.lampRect.set(this.bounds.minX, this.bounds.minZ, 1 / this.bounds.w, 1 / this.bounds.d)
        this.dynRT = new THREE.WebGLRenderTarget(quality === 'high' ? 1024 : 384, quality === 'high' ? 1024 : 384, { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: false })
        this.quads = new CustomQuads()
    }

    /** Adds fixed lamps; baked on the next frame. */
    addLamps(lamps: LampSpec[]) { this.lamps.push(...lamps); this.dirty = true }

    /** Adds a moving light. */
    addLight(init: Partial<DynLight> = {}): DynLight {
        const l: DynLight = { x: 0, y: 0, z: 0, yaw: 0, radius: 10, spread: 0, r: 1, g: 1, b: 1, intensity: 1, on: true, ...init }
        this.dyn.add(l)
        return l
    }
    removeLight(l: DynLight) { this.dyn.delete(l) }

    get lampMap() { return this.lampRT?.texture ?? null }
    get dynMap() { return this.dynRT.texture }

    update(renderer: THREE.WebGLRenderer, camera: THREE.Camera) {
        const q = this.quads
        if (this.dirty) {
            this.dirty = false
            const asp = this.bounds.w / this.bounds.d
            const w = asp >= 1 ? this.size : Math.max(256, Math.round(this.size * asp)), h = asp >= 1 ? Math.max(256, Math.round(this.size / asp)) : this.size
            this.lampRT ??= new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: false })
            const c = new THREE.Color()
            q.begin(this.lamps.length)
            for (const l of this.lamps) {
                c.set(l.color)
                const k = l.intensity ?? 1
                q.add((l.x - this.bounds.minX) / this.bounds.w, (l.z - this.bounds.minZ) / this.bounds.d, l.radius / this.bounds.w, l.radius / this.bounds.d, 0, 0, c.r * k, c.g * k, c.b * k, l.y)
            }
            this.draw(renderer, this.lampRT)
        }
        camera.getWorldPosition(this.pos)
        camera.getWorldDirection(this.dir)
        const res = this.dynRT.width, step = DYN_SIZE / res
        const cx = Math.round((this.pos.x + this.dir.x * DYN_SIZE * 0.36) / step) * step, cz = Math.round((this.pos.z + this.dir.z * DYN_SIZE * 0.36) / step) * step
        const x0 = cx - DYN_SIZE / 2, z0 = cz - DYN_SIZE / 2
        this.dynRect.set(x0, z0, 1 / DYN_SIZE, 1 / DYN_SIZE)
        q.begin(MAX_DYN)
        let n = 0
        for (const l of this.dyn) {
            if (!l.on || l.intensity <= 0 || n >= MAX_DYN) continue
            const u = (l.x - x0) / DYN_SIZE, v = (l.z - z0) / DYN_SIZE, r = l.radius / DYN_SIZE
            if (u < -r || v < -r || u > 1 + r || v > 1 + r) continue
            q.add(u, v, r, r, l.yaw, l.spread / Math.max(0.01, l.radius), l.r * l.intensity, l.g * l.intensity, l.b * l.intensity, l.y)
            n++
        }
        this.draw(renderer, this.dynRT)
    }

    private draw(renderer: THREE.WebGLRenderer, rt: THREE.WebGLRenderTarget) {
        const prev = renderer.getRenderTarget()
        const col = renderer.getClearColor(new THREE.Color()), a = renderer.getClearAlpha(), auto = renderer.autoClear
        renderer.setRenderTarget(rt)
        renderer.setClearColor(0x000000, 0)
        renderer.clear(true, false, false)
        renderer.autoClear = false
        this.quads.end()
        renderer.render(this.quads.mesh, this.cam)
        renderer.autoClear = auto
        renderer.setClearColor(col, a)
        renderer.setRenderTarget(prev)
    }

    dispose() { this.lampRT?.dispose(); this.dynRT.dispose(); this.quads.dispose(); this.lamps.length = 0; this.dyn.clear() }
}
