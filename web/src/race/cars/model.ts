// The car on the road: merged body, instanced wheels, panels that come loose, dents, lights, beams and all cosmetics live.
import * as THREE from 'three'
import type { Cosmetics } from '../../shared/types'
import { softBlend } from '../look'
import { getFile } from './assets'
import type { CarFile, CarMeta } from './glb'
import { cloneMerged, mergeParts, type Merged, type PanelId, type Range } from './merge'
import { applyPaint, applyStudio, applyTint, carMaterial, carUniforms, cid, glassMaterial, setClassColor, type CarUniforms, type Cls } from './paint'
import { caliperGeometry, wheelGeometry, type WheelSpec } from './wheels'

export type { PanelId } from './merge'
export type DamageZone = 'front' | 'rear' | 'left' | 'right'
export interface CarPanel { id: PanelId, zone: DamageZone, object: THREE.Object3D }

export interface CarModel {
    /** Origin at ground level under the centre of the car, facing -z. */
    group: THREE.Group
    /** fl, fr, rl, rr: `rotation.x` spins, `rotation.y` steers, `position.y` = suspension. */
    wheels: THREE.Object3D[]
    /** Any change is applied without a hitch: colours are uniforms, parts are swapped from memory. */
    applyCosmetics(c: Cosmetics): void
    /** brake 0..1, headlights on/off, reverse lamp */
    setLights(brake: number, headlights: boolean, reverse?: boolean): void
    /** A car that only stands in the background: always the far level of detail, casts no shadow. */
    setBackground?(on: boolean): void
    dispose(): void
}

export interface RaceCarModel extends CarModel {
    dims: { length: number, width: number, height: number, wheelbase: number, trackWidth: number, wheelRadius: number }
    /** Sprung body: roll, pitch and bounce this. Wheels are not under it. */
    body: THREE.Object3D
    /** Car-local points (ground under the centre, -z forward). */
    anchors: { exhausts: THREE.Vector3[], headlights: THREE.Vector3[], taillights: THREE.Vector3[] }
    /** Panels still attached. `object` marks the panel centre; its mesh exists once it is loosened or detached. */
    panels: CarPanel[]
    /** Turns a panel into its own object that hangs on its hinge under `body`, so it can flap. Null when gone. */
    loosen(id: PanelId): THREE.Object3D | null
    /** Takes a panel off and returns it with its world transform (origin = panel centre); the caller parents it as debris. */
    detach(id: PanelId): THREE.Object3D | null
    /** Bends the body around a car-local point along `dir` by up to `amount` metres. */
    dent(point: THREE.Vector3, dir: THREE.Vector3, amount: number): void
    /** Scratches, bare metal and soot per zone, 0..1. */
    setDamage(zones: Partial<Record<DamageZone, number>>): void
    /** Undoes dents, damage, blown tyres and detached panels. */
    repair(): void
    setTyreBlown(i: number, blown: boolean): void
    /** Fake light cones in front of the head lamps. */
    setBeams(on: boolean): void
}

const ZONE: Record<PanelId, DamageZone> = { bumperF: 'front', bumperR: 'rear', hood: 'front', spoiler: 'rear', mirrorL: 'left', mirrorR: 'right', doorL: 'left', doorR: 'right' }
const PANELS = Object.keys(ZONE) as PanelId[]
const LOD_FAR = 26

const mergedCache = new Map<string, Merged>()
const shoulderOf = (m: CarMeta) => (z: number) => {
    const a = m.shoulder, t = Math.min(a.length - 1.001, Math.max(0, (z / m.length + 0.5) * (a.length - 1))), i = t | 0
    return a[i] + (a[i + 1] - a[i]) * (t - i)
}

function partsFor(file: CarFile, c: Cosmetics): { solid: string[], glass: string[] } {
    const solid: string[] = [], glass: string[] = []
    for (const n of file.parts.keys()) {
        if (n.endsWith('@1')) continue
        if (n.startsWith('glass')) { glass.push(n); continue }
        if (n.startsWith('hood')) { if (n !== 'hood' + (file.parts.has('hood' + c.hood) ? c.hood : 0)) continue }
        else if (n.startsWith('spoiler')) { if (n !== 'spoiler' + c.spoiler) continue }
        else if (n.startsWith('kit')) { if (n !== 'kit' + c.kit) continue }
        solid.push(n)
    }
    return { solid, glass }
}

function merged(name: string, file: CarFile, c: Cosmetics, glass: boolean, lod: 0 | 1): Merged {
    const key = glass ? `${name}|g|${lod}` : `${name}|${c.hood}|${c.spoiler}|${c.kit}|${lod}`
    let m = mergedCache.get(key)
    if (!m) {
        const p = partsFor(file, c)
        m = mergeParts(file, glass ? p.glass : p.solid, lod, shoulderOf(file.meta))
        m.geo.userData.shared = true
        mergedCache.set(key, m)
    }
    return m
}

// ---------------------------------------------------------------------------------------------------- light effects
const beamGeo = new THREE.CylinderGeometry(0.09, 1.7, 9, 18, 1, true).translate(0, -4.5, 0).rotateX(Math.PI / 2)
beamGeo.userData.shared = true
let beamMat: THREE.ShaderMaterial | null = null
function beamMaterial() {
    if (beamMat) return beamMat
    beamMat = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, side: THREE.DoubleSide,
        vertexShader: 'varying float vD; varying float vF; void main(){ vD = -position.z / 9.0; vec4 p = modelViewMatrix * vec4(position, 1.0); vec3 n = normalize(normalMatrix * normal); vF = abs(dot(n, normalize(-p.xyz))); gl_Position = projectionMatrix * p; }',
        fragmentShader: 'varying float vD; varying float vF; void main(){ float a = pow(1.0 - clamp(vD, 0.0, 1.0), 2.2) * smoothstep(0.0, 0.7, vF) * 0.17; gl_FragColor = vec4(vec3(1.0, 0.94, 0.78), a); }',
    })
    softBlend(beamMat, true)
    beamMat.userData.shared = true
    return beamMat
}
const glowGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2); glowGeo.userData.shared = true
function underglowMaterial() {
    const m = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, uniforms: { uC: { value: new THREE.Color() } }, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
        vertexShader: 'varying vec2 vP; void main(){ vP = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: 'varying vec2 vP; uniform vec3 uC; void main(){ vec2 q = max(abs(vP) - vec2(0.50, 0.68), 0.0) / vec2(0.50, 0.32); float d = length(q); float a = pow(1.0 - clamp(d, 0.0, 1.0), 2.0); gl_FragColor = vec4(uC * 1.15, a * 0.85); }',
    })
    return softBlend(m, true)
}

const hash3 = (x: number, y: number, z: number) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s) }
/** Creased value noise: gives dents the folds of bent sheet metal. */
function crumple(x: number, y: number, z: number) {
    const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), fx = x - xi, fy = y - yi, fz = z - zi
    const l = (a: number, b: number, t: number) => a + (b - a) * t
    const c = (dx: number, dy: number, dz: number) => hash3(xi + dx, yi + dy, zi + dz)
    const v = l(l(l(c(0, 0, 0), c(1, 0, 0), fx), l(c(0, 1, 0), c(1, 1, 0), fx), fy), l(l(c(0, 0, 1), c(1, 0, 1), fx), l(c(0, 1, 1), c(1, 1, 1), fx), fy), fz)
    return Math.abs(v * 2 - 1)
}

interface Level { solid: Merged, glass: Merged, own: boolean, mesh: THREE.Mesh, glassMesh: THREE.Mesh, index: Map<string, THREE.BufferAttribute> }

export interface CarOptions {
    /** name of the GLB */
    file: string
}

export class Car implements RaceCarModel {
    group = new THREE.Group()
    body: THREE.Object3D = new THREE.Group()
    wheels: THREE.Object3D[] = []
    dims: RaceCarModel['dims']
    anchors: RaceCarModel['anchors']
    panels: CarPanel[] = []
    readonly meta: CarMeta
    readonly uniforms: CarUniforms

    protected cos: Cosmetics
    private file: CarFile
    private levels: Level[] = []
    private lod = new THREE.LOD()
    private wlod = new THREE.LOD()
    private mat: THREE.Material
    private wheelMat: THREE.Material
    private glassMat = glassMaterial()
    private glowMat: ReturnType<typeof underglowMaterial> | null = null
    private glow: THREE.Mesh | null = null
    private beams: THREE.Mesh[] = []
    private beamsOn = false
    private gone = new Map<PanelId, THREE.Object3D>()
    private loose = new Map<PanelId, THREE.Object3D>()
    private wheelMesh: THREE.InstancedMesh[] = []
    private calMesh!: THREE.InstancedMesh
    private blown = new THREE.InstancedBufferAttribute(new Float32Array(4), 1)
    private head = false
    private popT = 0
    private lastT = 0

    constructor(opts: CarOptions, cosmetics: Cosmetics) {
        this.file = getFile(opts.file)
        this.name = opts.file
        const m = this.meta = this.file.meta
        this.cos = { ...cosmetics }
        const u = this.uniforms = carUniforms()
        for (const [k, v] of Object.entries(m.colors ?? {})) setClassColor(u, k as Cls, v)
        u.uBox.value.set(m.width / 2, m.length / 2, m.height, m.hoodEnd ?? -m.length * 0.12)
        if (m.roundel) u.uRound.value.set(m.roundel[0], m.roundel[1], m.roundel[2], m.roofZ ?? 0.4)
        if (m.plate) u.uPlate.value.set(m.plate[0], m.plate[1], 0, 0)
        u.uBlowR.value = m.wheelRadius
        this.mat = carMaterial(u)
        this.wheelMat = carMaterial(u, 'wheel')
        const V = (l: [number, number, number][]) => l.map(p => new THREE.Vector3(...p))
        this.anchors = { exhausts: V(m.anchors.exhausts), headlights: V(m.anchors.headlights), taillights: V(m.anchors.taillights) }
        this.dims = { length: m.length, width: m.width, height: m.height, wheelbase: m.wheelbase, trackWidth: m.track[0], wheelRadius: m.wheelRadius }
        this.group.name = 'car'; this.body.name = 'carBody'
        this.group.add(this.body)
        this.body.add(this.lod)
        this.group.add(this.wlod)
        for (let i = 0; i < 4; i++) {
            const w = new THREE.Object3D()
            w.rotation.order = 'YXZ'
            w.scale.setScalar(i < 2 ? 1 : m.rearWheel ?? 1)
            w.position.set(0, m.wheelRadius * w.scale.y, (i < 2 ? -1 : 1) * m.wheelbase / 2)
            this.wheels.push(w); this.group.add(w)
        }
        this.buildBody()
        this.buildWheels()
        applyPaint(u, this.cos); applyTint(this.glassMat, this.cos.tint)
        this.applyGlow()
        this.setLights(0, false)
    }

    private name: string

    // ------------------------------------------------------------------------------------------------ building
    private buildBody() {
        for (const l of this.levels) { this.lod.remove(l.mesh.parent!); if (l.own) { l.solid.geo.dispose(); l.glass.geo.dispose() } }
        this.lod.levels.length = 0
        this.lod.clear()
        this.levels = []
        for (const lod of [0, 1] as const) {
            const solid = merged(this.name, this.file, this.cos, false, lod), glass = merged(this.name, this.file, this.cos, true, lod)
            const g = new THREE.Group()
            const mesh = new THREE.Mesh(solid.geo, this.mat), glassMesh = new THREE.Mesh(glass.geo, this.glassMat)
            mesh.castShadow = mesh.receiveShadow = true
            mesh.name = 'shell'; glassMesh.name = 'glass'
            glassMesh.renderOrder = 1
            g.add(mesh, glassMesh)
            this.levels.push({ solid, glass, own: false, mesh, glassMesh, index: new Map() })
            this.lod.addLevel(g, lod ? LOD_FAR : 0, 0.05)
        }
        for (const l of this.levels) l.mesh.onBeforeRender = (_r, scene) => { applyStudio(this.uniforms, this.glassMat, scene.userData.studio); this.animate() }
        if (this.background) this.setBackground(true)
        this.panels = []
        for (const id of PANELS) {
            const r = this.levels[0].solid.ranges.get(id)
            if (!r) continue
            const o = new THREE.Object3D()
            o.name = id
            this.centre(this.levels[0].solid, r, o.position)
            this.body.add(o)
            this.panels.push({ id, zone: ZONE[id], object: o })
        }
    }

    private centre(m: Merged, rs: Range[], out: THREE.Vector3) {
        const a = m.geo.getAttribute('position').array as Float32Array
        const lo = new THREE.Vector3(1e9, 1e9, 1e9), hi = lo.clone().negate(), v = new THREE.Vector3()
        for (const r of rs) for (let i = r.v0; i < r.v0 + r.vn; i++) { v.fromArray(a, i * 3); lo.min(v); hi.max(v) }
        return out.copy(lo).add(hi).multiplyScalar(0.5)
    }

    private spec(): WheelSpec {
        const wide = this.cos.kit === 2
        return { rims: this.cos.rims, stock: this.meta.stockRim, radius: this.meta.wheelRadius, width: this.meta.tyre * (wide ? 1.18 : 1), low: !!this.meta.lowTyre }
    }

    private buildWheels() {
        for (const m of this.wheelMesh) m.dispose()
        this.calMesh?.dispose()
        this.wlod.clear(); this.wlod.levels.length = 0
        this.wheelMesh = []
        const s = this.spec()
        const track = this.cos.kit === 2 ? this.meta.trackWide : this.meta.track
        this.dims.trackWidth = track[0]
        this.wheels.forEach((w, i) => { w.position.x = (i % 2 ? 1 : -1) * track[i < 2 ? 0 : 1] / 2 })
        const make = (shared: THREE.BufferGeometry) => {
            const g = new THREE.BufferGeometry()
            for (const k in shared.attributes) g.setAttribute(k, shared.attributes[k])
            g.setIndex(shared.index); g.setAttribute('aBlow', this.blown)
            const m = new THREE.InstancedMesh(g, this.wheelMat, 4)
            m.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
            m.castShadow = m.receiveShadow = true
            m.frustumCulled = false
            const upd = m.updateMatrixWorld.bind(m)
            m.updateMatrixWorld = (f?: boolean) => { this.poseWheels(); upd(f) }
            return m
        }
        const near = new THREE.Group(), n = make(wheelGeometry(s, 0))
        this.calMesh = make(caliperGeometry(s))
        near.add(n, this.calMesh)
        const f = make(wheelGeometry(s, 1))
        this.wlod.addLevel(near, 0); this.wlod.addLevel(f, LOD_FAR, 0.05)
        this.wheelMesh = [n, f]
        this.poseWheels()
    }

    private static M = new THREE.Matrix4()
    private static F = new THREE.Matrix4().makeRotationY(Math.PI)
    private static E = new THREE.Object3D()
    private poseWheels() {
        const M = Car.M, E = Car.E
        E.rotation.order = 'YXZ'
        for (let i = 0; i < 4; i++) {
            const w = this.wheels[i]
            w.updateMatrix()
            M.copy(w.matrix)
            if (i % 2 === 0) M.multiply(Car.F)
            for (const m of this.wheelMesh) m.setMatrixAt(i, M)
            E.position.copy(w.position); E.rotation.set(0, w.rotation.y, 0); E.scale.copy(w.scale)
            E.updateMatrix()
            M.copy(E.matrix)
            // the caliper hangs behind the axle at the front and in front of it at the rear
            if (i % 2 === 0) M.multiply(Car.F)
            this.calMesh.setMatrixAt(i, M)
        }
        for (const m of this.wheelMesh) m.instanceMatrix.needsUpdate = true
        this.calMesh.instanceMatrix.needsUpdate = true
    }

    // ---------------------------------------------------------------------------------------------- cosmetics
    applyCosmetics(c: Cosmetics): void {
        const p = this.cos
        this.cos = { ...c }
        applyPaint(this.uniforms, c)
        applyTint(this.glassMat, c.tint)
        if (p.kit !== c.kit || p.spoiler !== c.spoiler || p.hood !== c.hood) { this.clearPanels(); this.buildBody() }
        if (p.rims !== c.rims || p.kit !== c.kit) this.buildWheels()
        this.applyGlow()
    }

    private applyGlow() {
        const c = this.cos.underglow
        if (c && !this.glow) {
            this.glowMat = underglowMaterial() as ReturnType<typeof underglowMaterial>
            this.glow = new THREE.Mesh(glowGeo, this.glowMat!)
            this.glow.scale.set(this.meta.width * 1.95, 1, this.meta.length * 1.42)
            this.glow.position.y = 0.02
            this.glow.renderOrder = 1
            this.group.add(this.glow)
        }
        if (this.glow) { this.glow.visible = !!c; if (c) (this.glowMat as THREE.ShaderMaterial).uniforms.uC.value.set(c) }
    }

    // ------------------------------------------------------------------------------------------------- lights
    setLights(brake: number, headlights: boolean, reverse = false): void {
        const e = this.uniforms.uEmi.value, b = Math.max(0, Math.min(1, brake))
        this.head = headlights
        e[cid.head] = headlights ? 2.4 : 0.05
        e[cid.drl] = headlights ? 1.6 : 0.75
        e[cid.tail] = b > 0.02 ? 1.2 + b * 2.6 : headlights ? 1.15 : 0.12
        e[cid.taildark] = b > 0.02 ? 0.9 : headlights ? 0.35 : 0
        e[cid.reverse] = reverse ? 1.8 : 0
    }

    /** Runs while the car is on screen: pop-up lamps swing up and down. */
    private animate() {
        const p = this.meta.popups
        if (!p) return
        const now = performance.now(), dt = this.lastT ? Math.min(0.05, (now - this.lastT) / 1000) : 1
        this.lastT = now
        this.popT = Math.max(0, Math.min(1, this.popT + (this.head ? dt : -dt) / 0.45))
        const t = this.popT * this.popT * (3 - 2 * this.popT)
        this.uniforms.uPop.value.set(p[0], p[1], p[2] * t)
    }

    setBeams(on: boolean): void {
        this.beamsOn = on
        if (on && !this.beams.length) {
            for (const h of this.anchors.headlights) {
                if (this.beams.some(b => Math.abs(b.position.x - h.x) < 0.4)) continue
                const b = new THREE.Mesh(beamGeo, beamMaterial())
                b.position.copy(h); b.rotation.x = -0.035; b.renderOrder = 3
                this.body.add(b); this.beams.push(b)
            }
        }
        for (const b of this.beams) b.visible = this.beamsOn
    }

    // ------------------------------------------------------------------------------------------------- damage
    private background = false
    setBackground(on: boolean): void {
        this.background = on
        for (const l of [this.lod, this.wlod]) {
            l.autoUpdate = !on
            if (on) l.levels.forEach((v, i) => { v.object.visible = i === 1 })
        }
        this.group.traverse(o => { if ((o as THREE.Mesh).isMesh && o.receiveShadow) o.castShadow = !on })
    }

    setTyreBlown(i: number, blown: boolean): void { if (i >= 0 && i < 4) { this.blown.setX(i, blown ? 1 : 0); this.blown.needsUpdate = true } }

    setDamage(z: Partial<Record<DamageZone, number>>): void {
        const d = this.uniforms.uDmg.value
        d.set(z.front ?? d.x, z.rear ?? d.y, z.left ?? d.z, z.right ?? d.w)
    }

    /** Own copy of the buffers before anything is changed. */
    private own(l: Level) {
        if (l.own) return
        l.own = true
        l.solid = cloneMerged(l.solid); l.glass = cloneMerged(l.glass)
        l.mesh.geometry = l.solid.geo; l.glassMesh.geometry = l.glass.geo
    }

    private static hinge: Record<PanelId, [number, number, number]> = {
        bumperF: [0, 1, 1], bumperR: [0, 1, -1], hood: [0, 0, 1], spoiler: [0, -1, 0], mirrorL: [1, 0, -1], mirrorR: [-1, 0, -1], doorL: [0, 0, -1], doorR: [0, 0, -1],
    }

    /** Cuts a panel out of the merged mesh and returns it as its own object with the given origin in body space. */
    private cut(id: PanelId, origin: THREE.Vector3): THREE.Object3D {
        const root = new THREE.Group()
        root.name = id
        root.position.copy(origin)
        this.levels.forEach((l, li) => {
            this.own(l)
            for (const [m, mat] of [[l.solid, this.mat], [l.glass, this.glassMat]] as const) {
                const rs = m.ranges.get(id)
                if (!rs) continue
                const ix = m.geo.index!
                if (li === 0) {
                    const n = rs.reduce((a, r) => a + r.in, 0), part = new (ix.array.constructor as Uint16ArrayConstructor)(n)
                    let o = 0
                    for (const r of rs) { part.set((ix.array as Uint16Array).subarray(r.i0, r.i0 + r.in), o); o += r.in }
                    const g = new THREE.BufferGeometry()
                    for (const k of ['position', 'normal', 'aRest', 'aCls']) g.setAttribute(k, m.geo.getAttribute(k))
                    g.setIndex(new THREE.BufferAttribute(part, 1))
                    g.boundingSphere = new THREE.Sphere(origin.clone(), 1.6)
                    const mesh = new THREE.Mesh(g, mat)
                    mesh.position.copy(origin).negate()
                    mesh.castShadow = mesh.receiveShadow = mat === this.mat
                    root.add(mesh)
                }
                for (const r of rs) (ix.array as Uint16Array).fill(0, r.i0, r.i0 + r.in)
                ix.needsUpdate = true
            }
        })
        return root
    }

    loosen(id: PanelId): THREE.Object3D | null {
        const had = this.loose.get(id)
        if (had) return had
        const p = this.panels.find(q => q.id === id)
        if (!p) return null
        const rs = this.levels[0].solid.ranges.get(id)!
        const a = this.levels[0].solid.geo.getAttribute('position').array as Float32Array
        const lo = new THREE.Vector3(1e9, 1e9, 1e9), hi = lo.clone().negate(), v = new THREE.Vector3()
        for (const r of rs) for (let i = r.v0; i < r.v0 + r.vn; i++) { v.fromArray(a, i * 3); lo.min(v); hi.max(v) }
        const h = Car.hinge[id]
        const o = new THREE.Vector3((lo.x + hi.x) / 2 + h[0] * (hi.x - lo.x) / 2, (lo.y + hi.y) / 2 + h[1] * (hi.y - lo.y) / 2, (lo.z + hi.z) / 2 + h[2] * (hi.z - lo.z) / 2)
        if (id === 'doorL') o.x = lo.x; else if (id === 'doorR') o.x = hi.x
        const obj = this.cut(id, o)
        p.object.removeFromParent()
        p.object = obj
        this.body.add(obj)
        this.loose.set(id, obj)
        return obj
    }

    detach(id: PanelId): THREE.Object3D | null {
        const i = this.panels.findIndex(p => p.id === id)
        if (i < 0) return null
        const p = this.panels[i]
        this.panels.splice(i, 1)
        let obj = this.loose.get(id)
        if (!obj) { p.object.removeFromParent(); obj = this.cut(id, p.object.position); this.body.add(obj) }
        this.loose.delete(id)
        obj.updateWorldMatrix(true, false)
        const m = obj.matrixWorld.clone()
        obj.removeFromParent()
        m.decompose(obj.position, obj.quaternion, obj.scale)
        obj.updateMatrix()
        this.gone.set(id, obj)
        return obj
    }

    private clearPanels() {
        for (const m of [this.gone, this.loose]) {
            for (const o of m.values()) { o.removeFromParent(); o.traverse(c => { if ((c as THREE.Mesh).isMesh) (c as THREE.Mesh).geometry.dispose() }) }
            m.clear()
        }
        for (const p of this.panels) p.object.removeFromParent()
        this.panels = []
    }

    private inv = new THREE.Matrix4()
    dent(point: THREE.Vector3, dir: THREE.Vector3, amount: number): void {
        if (amount <= 0) return
        this.body.updateMatrix()
        this.inv.copy(this.body.matrix).invert()
        const p = point.clone().applyMatrix4(this.inv), d = dir.clone().transformDirection(this.inv)
        const amt = Math.min(amount, 0.2), R = Math.min(0.85, 0.36 + amt * 2.4), F = 7.5, seed = hash3(p.x, p.y, p.z) * 50
        const field = (x: number, y: number, z: number) => {
            const q = Math.sqrt((x - p.x) ** 2 + (y - p.y) ** 2 + (z - p.z) ** 2) / R
            if (q >= 1) return 0
            const f = (1 - q * q) * (1 - q * q)
            return amt * f * (0.62 + 0.75 * crumple(x * F + seed, y * F, z * F) * Math.min(1, amt * 9))
        }
        const e = 0.012
        for (const l of this.levels) {
            this.own(l)
            for (const m of [l.solid, l.glass]) {
                const P = m.geo.getAttribute('position') as THREE.BufferAttribute, N = m.geo.getAttribute('normal') as THREE.BufferAttribute
                const C = m.geo.getAttribute('aCls') as THREE.BufferAttribute
                const a = P.array as Float32Array, n = N.array as Float32Array, c = C.array as Uint8Array, rest = m.geo.getAttribute('aRest').array as Float32Array
                const skip = m.ranges.get('cabin')?.[0]
                let hit = false
                for (let i = 0; i < P.count; i++) {
                    if (skip && i === skip.v0) { i += skip.vn - 1; continue }
                    const x = a[i * 3], y = a[i * 3 + 1], z = a[i * 3 + 2]
                    if (Math.abs(x - p.x) > R || Math.abs(y - p.y) > R || Math.abs(z - p.z) > R) continue
                    let k = field(x, y, z)
                    if (k < 1e-4) continue
                    hit = true
                    // total travel is limited so nothing turns inside out
                    const ox = x - rest[i * 4], oy = y - rest[i * 4 + 1], oz = z - rest[i * 4 + 2]
                    const left = Math.max(0, 0.26 - Math.hypot(ox, oy, oz)) / 0.26
                    k *= left
                    const gx = (field(x + e, y, z) - field(x - e, y, z)) / (2 * e) * left, gy = (field(x, y + e, z) - field(x, y - e, z)) / (2 * e) * left, gz = (field(x, y, z + e) - field(x, y, z - e)) / (2 * e) * left
                    a[i * 3] = x + d.x * k; a[i * 3 + 1] = Math.max(0.05, y + d.y * k); a[i * 3 + 2] = z + d.z * k
                    const nx = n[i * 3], ny = n[i * 3 + 1], nz = n[i * 3 + 2], dn = d.x * nx + d.y * ny + d.z * nz
                    const s = dn / Math.max(0.35, 1 + d.x * gx + d.y * gy + d.z * gz)
                    const bx = nx - gx * s, by = ny - gy * s, bz = nz - gz * s, bl = Math.hypot(bx, by, bz) || 1
                    n[i * 3] = bx / bl; n[i * 3 + 1] = by / bl; n[i * 3 + 2] = bz / bl
                    c[i * 4 + 2] = Math.min(255, c[i * 4 + 2] + k * 1900)
                }
                if (hit) P.needsUpdate = N.needsUpdate = C.needsUpdate = true
            }
        }
    }

    repair(): void {
        this.clearPanels()
        this.buildBody()
        this.uniforms.uDmg.value.set(0, 0, 0, 0)
        for (let i = 0; i < 4; i++) this.setTyreBlown(i, false)
    }

    dispose(): void {
        this.clearPanels()
        for (const l of this.levels) if (l.own) { l.solid.geo.dispose(); l.glass.geo.dispose() }
        for (const m of this.wheelMesh) m.dispose()
        this.calMesh.dispose()
        this.mat.dispose(); this.wheelMat.dispose(); this.glassMat.dispose(); this.glowMat?.dispose()
        this.group.removeFromParent()
        this.group.clear()
    }

    /** Triangles and draw calls of the visible level, for tuning. */
    stats(lod: 0 | 1 = 0) {
        const l = this.levels[lod], w = this.wheelMesh[lod].geometry.index!.count / 3 * 4 + (lod ? 0 : this.calMesh.geometry.index!.count / 3 * 4)
        return { body: l.solid.tris, glass: l.glass.tris, wheels: w, total: l.solid.tris + l.glass.tris + w, calls: lod ? 3 : 4 }
    }
}
