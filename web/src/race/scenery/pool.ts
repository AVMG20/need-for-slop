// Every repeated thing in the scenery is an instance in this pool. Each frame the visible ones are packed into one
// InstancedMesh per asset and level of detail, so the draw calls stay at "number of different assets in view".
import * as THREE from 'three'
import { breathe } from '../road/geo'
import type { Asset, Kit } from './kit'

export interface PutOpts {
    ry?: number
    s?: number | [number, number, number]
    /** wall colour */
    tint?: THREE.ColorRepresentation
    /** second colour: awnings, doors, flags */
    accent?: THREE.ColorRepresentation
    seed?: number
    /** height of the piece above the street (storeys of a building) */
    base?: number
    /** extra tilt */
    rx?: number
    rz?: number
    /** view distance override */
    far?: number
}

const _c = new THREE.Color(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _v = new THREE.Vector3()

class Bucket {
    n = 0
    cap = 32
    m = new Float32Array(32 * 16)
    t = new Float32Array(32 * 4)
    a = new Float32Array(32 * 4)
    /** bounding sphere + view distance */
    b = new Float32Array(32 * 5)
    near!: THREE.InstancedMesh
    far: THREE.InstancedMesh | null = null
    lodDist = 0
    /** shadow stand-in and how many instances each cascade needs */
    shade: THREE.InstancedMesh | null = null
    close: THREE.InstancedMesh | null = null
    ring0 = 0
    ring1 = 0
    ring2 = 0
    constructor(readonly asset: Asset) {}
    grow() {
        this.cap *= 2
        const g = (o: Float32Array, k: number) => { const x = new Float32Array(this.cap * k); x.set(o); return x }
        this.m = g(this.m, 16); this.t = g(this.t, 4); this.a = g(this.a, 4); this.b = g(this.b, 5)
    }
}

/** the innermost shadow cascade is smaller than this (m) */
const NEAR_CASCADE = 60
/** how far away something can stand and still throw a shadow into the first, second and last cascade */
const RING = [58, 165, 400]

export interface PoolStats { instances: number, visible: number, tris: number, calls: number }

export class Pool {
    readonly group = new THREE.Group()
    readonly stats: PoolStats = { instances: 0, visible: 0, tris: 0, calls: 0 }
    private buckets = new Map<string, Bucket>()
    private last = new THREE.Matrix4()
    private frustum = new THREE.Frustum()
    private dirty = true
    private missing = new Set<string>()

    constructor(readonly kit: Kit, readonly material: THREE.Material, readonly quality: 'low' | 'high', readonly shadows = true) { this.group.name = 'scenery-pool' }

    /** Adds a model that is not part of the kit. */
    register(name: string, geo: THREE.BufferGeometry, material: THREE.Material, far: THREE.BufferGeometry | null, meta: Record<string, any>) {
        geo.boundingBox ?? geo.computeBoundingBox(); geo.boundingSphere ?? geo.computeBoundingSphere()
        const bb = geo.boundingBox!, bs = geo.boundingSphere!
        this.own.set(name, { name, geo, far, material, meta, size: bb.getSize(new THREE.Vector3()), min: bb.min, max: bb.max, center: bs.center, radius: bs.radius, tris: geo.index!.count / 3 })
    }
    private own = new Map<string, Asset>()
    private find(name: string) { return this.own.get(name) ?? this.kit.get(name) }
    has(name: string) { return this.find(name) !== undefined }

    asset(name: string): Asset {
        const a = this.find(name)
        if (!a) throw new Error(`scenery kit has no "${name}"`)
        return a
    }

    /** Places one asset. y is the ground height. Returns a handle for set(). */
    put(name: string, x: number, y: number, z: number, o: PutOpts = {}): { name: string, i: number } {
        const s = o.s ?? 1
        if (typeof s === 'number') _s.set(s, s, s); else _s.set(s[0], s[1], s[2])
        _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(o.rx ?? 0, o.ry ?? 0, o.rz ?? 0, 'YXZ')), _s)
        return this.putMatrix(name, _m, o)
    }

    putMatrix(name: string, m: THREE.Matrix4, o: PutOpts = {}): { name: string, i: number } {
        let b = this.buckets.get(name)
        if (!b) {
            const a = this.find(name)
            if (!a) { if (!this.missing.has(name)) { this.missing.add(name); console.warn('scenery: no asset', name) } return { name, i: -1 } }
            this.buckets.set(name, b = new Bucket(a))
        }
        if (b.n === b.cap) b.grow()
        const i = b.n++
        m.toArray(b.m, i * 16)
        const seed = o.seed ?? Math.abs(Math.sin(m.elements[12] * 12.9898 + m.elements[14] * 78.233) * 43758.5453) % 1
        _c.set(o.tint ?? '#ffffff'); b.t.set([_c.r, _c.g, _c.b, seed], i * 4)
        _c.set(o.accent ?? '#ffffff'); b.a.set([_c.r, _c.g, _c.b, o.base ?? 0], i * 4)
        this.bounds(b, i, m, o.far)
        this.dirty = true
        this.stats.instances++
        return { name, i }
    }

    private bounds(b: Bucket, i: number, m: THREE.Matrix4, far?: number) {
        _v.copy(b.asset.center).applyMatrix4(m)
        const sc = m.getMaxScaleOnAxis(), r = b.asset.radius * sc
        const lim = far ?? b.asset.meta.view * sc
        b.b.set([_v.x, _v.y, _v.z, r, (Number.isFinite(lim) ? lim : Math.max(140, r * 160)) * (this.quality === 'low' ? 0.65 : 1)], i * 5)
    }

    /** Moves an instance (moving things: train, helicopter, wheel). */
    set(h: { name: string, i: number }, m: THREE.Matrix4) {
        const b = this.buckets.get(h.name)
        if (!b || h.i < 0) return
        m.toArray(b.m, h.i * 16)
        this.bounds(b, h.i, m)
        this.dirty = true
    }

    async build() {
        for (const b of this.buckets.values()) {
            await breathe()
            const mk = (geo: THREE.BufferGeometry, material = this.material) => {
                const g = new THREE.BufferGeometry()
                for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k])
                g.setIndex(geo.index)
                g.setAttribute('iTint', new THREE.InstancedBufferAttribute(new Float32Array(b.n * 4), 4).setUsage(THREE.DynamicDrawUsage))
                g.setAttribute('iAcc', new THREE.InstancedBufferAttribute(new Float32Array(b.n * 4), 4).setUsage(THREE.DynamicDrawUsage))
                const mesh = new THREE.InstancedMesh(g, material, b.n)
                if (material !== this.material) mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(b.n * 3), 3).setUsage(THREE.DynamicDrawUsage)
                mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
                mesh.frustumCulled = false
                mesh.receiveShadow = true
                mesh.matrixAutoUpdate = false
                mesh.name = b.asset.name
                mesh.count = 0
                this.group.add(mesh)
                return mesh
            }
            b.near = mk(b.asset.geo, b.asset.material)
            b.far = b.asset.far ? mk(b.asset.far) : null
            b.lodDist = (b.asset.meta.lod ?? Math.max(35, Math.min(120, b.asset.radius * 6))) * 0.72 * (this.quality === 'low' ? 0.55 : 1)
            if (!this.shadows || b.asset.meta.shadow === 0) continue
            // Shadows are drawn by stand-ins with their own lists, so what is visible and what throws a shadow never mix: the
            // sharp cascade around the car gets the detailed model, the wide ones the simple one, without the small stuff.
            const R = b.asset.radius, close = b.close = mk(b.asset.geo, b.asset.material), wide = R < 1.3 ? null : b.shade = mk(b.asset.far ?? b.asset.geo)
            const only = (m: THREE.InstancedMesh, count: (radius: number) => number) => {
                m.castShadow = true; m.receiveShadow = false
                m.onBeforeShadow = (_r, _o, _c, sc) => { m.count = count((sc as THREE.OrthographicCamera).right) }
                m.onAfterShadow = () => { m.count = 0 }
            }
            only(close, r => r < NEAR_CASCADE ? b.ring0 : 0)
            if (wide) only(wide, r => r < NEAR_CASCADE ? 0 : r < 200 ? b.ring1 : R < 4 ? 0 : b.ring2)
        }
    }

    update(cam: THREE.Camera) {
        cam.updateMatrixWorld()
        const e = cam.matrixWorld.elements, l = this.last.elements
        const moved = Math.hypot(e[12] - l[12], e[13] - l[13], e[14] - l[14]), turned = Math.hypot(e[8] - l[8], e[9] - l[9], e[10] - l[10])
        if (!this.dirty && moved < 1 && turned < 0.012) return
        this.dirty = false
        this.last.copy(cam.matrixWorld)
        this.frustum.setFromProjectionMatrix(_m.multiplyMatrices((cam as THREE.PerspectiveCamera).projectionMatrix, cam.matrixWorldInverse))
        const P = this.frustum.planes, cx = e[12], cy = e[13], cz = e[14]
        let vis = 0, tris = 0, calls = 0
        for (const b of this.buckets.values()) {
            const N = b.near, F = b.far, lod = b.lodDist
            const nm = N.instanceMatrix.array as Float32Array, nt = N.geometry.attributes.iTint.array as Float32Array, na = N.geometry.attributes.iAcc.array as Float32Array
            const fm = F?.instanceMatrix.array as Float32Array, ft = F?.geometry.attributes.iTint.array as Float32Array, fa = F?.geometry.attributes.iAcc.array as Float32Array
            const S = b.shade, sm = S?.instanceMatrix.array as Float32Array, D = b.close, dm = D?.instanceMatrix.array as Float32Array
            let cn = 0, cf = 0, cs = 0, cd = 0
            // nearest instances first, so every shadow cascade can take a prefix of the list
            for (let ring = 0; ring < 4; ring++) {
            for (let i = 0; i < b.n; i++) {
                const k = i * 5, x = b.b[k], y = b.b[k + 1], z = b.b[k + 2], r = b.b[k + 3]
                const d = Math.sqrt((x - cx) ** 2 + (y - cy) ** 2 + (z - cz) ** 2) - r
                if ((d < RING[0] ? 0 : d < RING[1] ? 1 : d < RING[2] ? 2 : 3) !== ring) continue
                if (d > b.b[k + 4]) continue
                if (D && ring === 0) { const o = cd++ * 16, q = i * 16; for (let c = 0; c < 16; c++) dm[o + c] = b.m[q + c] }
                if (S && ring < 3) { const o = cs++ * 16, q = i * 16; for (let c = 0; c < 16; c++) sm[o + c] = b.m[q + c] }
                let out = false
                for (let p = 0; p < 6; p++) { const q = P[p]; if (q.normal.x * x + q.normal.y * y + q.normal.z * z + q.constant < -r - 3) { out = true; break } }
                if (out) continue
                const f = F !== null && d > lod
                const j = f ? cf++ : cn++
                const M = f ? fm : nm, T = f ? ft : nt, A = f ? fa : na
                const s = i * 16, o = j * 16
                for (let c = 0; c < 16; c++) M[o + c] = b.m[s + c]
                const s4 = i * 4, o4 = j * 4
                for (let c = 0; c < 4; c++) { T[o4 + c] = b.t[s4 + c]; A[o4 + c] = b.a[s4 + c] }
            }
            if (ring === 0) { b.ring0 = cd; b.ring1 = cs } else if (ring === 1) b.ring1 = cs; else if (ring === 2) b.ring2 = cs
            }
            for (const [m, c] of [[S, cs], [D, cd]] as const) if (m) { m.visible = c > 0; const at = m.instanceMatrix; at.clearUpdateRanges(); at.addUpdateRange(0, c * 16); at.needsUpdate = c > 0 }
            for (const [mesh, c] of [[N, cn], [F, cf]] as const) {
                if (!mesh) continue
                mesh.count = c
                mesh.visible = c > 0
                if (!c) continue
                if (mesh.instanceColor) {
                    const src = mesh.geometry.attributes.iTint.array, dst = mesh.instanceColor.array
                    for (let i = 0; i < c; i++) { dst[i * 3] = src[i * 4]; dst[i * 3 + 1] = src[i * 4 + 1]; dst[i * 3 + 2] = src[i * 4 + 2] }
                    mesh.instanceColor.needsUpdate = true
                }
                calls++; vis += c; tris += c * mesh.geometry.index!.count / 3
                for (const at of [mesh.instanceMatrix, mesh.geometry.attributes.iTint, mesh.geometry.attributes.iAcc] as THREE.InstancedBufferAttribute[]) {
                    at.clearUpdateRanges(); at.addUpdateRange(0, c * at.itemSize); at.needsUpdate = true
                }
            }
        }
        this.stats.visible = vis; this.stats.tris = tris; this.stats.calls = calls
    }

    /** Triangles per asset in view, heaviest first (for tuning). */
    report(): string[] {
        return [...this.buckets.values()].map(b => ({ n: b.asset.name, t: b.near.count * b.near.geometry.index!.count / 3 + (b.far ? b.far.count * b.far.geometry.index!.count / 3 : 0), c: b.near.count + '/' + (b.far?.count ?? 0) })).sort((a, b) => b.t - a.t).slice(0, 14).map(o => `${o.n} ${Math.round(o.t / 1000)}k ${o.c}`)
    }

    dispose() {
        this.group.removeFromParent()
        for (const b of this.buckets.values()) for (const m of [b.near, b.far, b.shade, b.close]) if (m) { m.geometry.dispose(); m.dispose(); m.geometry = new THREE.BufferGeometry() }
        this.buckets.clear()
    }
}
