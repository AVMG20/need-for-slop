// Loads the kit GLBs made by tools/blender/scenery and turns every asset into one plain BufferGeometry.
import * as THREE from 'three'
import { breathe } from '../road/geo'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'

const FILES = import.meta.glob('../../assets/models/scenery/*.glb', { query: '?url', import: 'default', eager: true }) as Record<string, string>

export interface Asset {
    name: string
    geo: THREE.BufferGeometry
    /** simple version for the distance */
    far: THREE.BufferGeometry | null
    size: THREE.Vector3
    min: THREE.Vector3
    max: THREE.Vector3
    center: THREE.Vector3
    radius: number
    tris: number
    /** numbers written by the Blender script (footprint, storey height, view distance ...) */
    meta: Record<string, any>
    /** set for models of other owners: drawn with their own material and instanceColor, `far` still uses the kit material */
    material?: THREE.Material
}
export type Kit = Map<string, Asset>

const srgb = new Uint16Array(256).map((_, i) => { const c = i / 255; return Math.round((c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4) * 65535) })

function convert(mesh: THREE.Mesh): THREE.BufferGeometry {
    const g = mesh.geometry, out = new THREE.BufferGeometry()
    mesh.updateMatrixWorld(true)
    const src = g.attributes.position, n = src.count, pos = new Float32Array(n * 3), v = new THREE.Vector3()
    for (let i = 0; i < n; i++) v.fromBufferAttribute(src as THREE.BufferAttribute, i).applyMatrix4(mesh.matrixWorld).toArray(pos, i * 3)
    const nor = new Int8Array(n * 4), col = new Uint16Array(n * 4), uv = new Uint16Array(n * 2), fx = new Uint8Array(n * 4)
    const N = g.attributes.normal, C = g.attributes.color, U = g.attributes.uv, X = (g.attributes._fx ?? g.attributes._FX)
    for (let i = 0; i < n; i++) {
        nor[i * 4] = Math.round(N.getX(i) * 127); nor[i * 4 + 1] = Math.round(N.getY(i) * 127); nor[i * 4 + 2] = Math.round(N.getZ(i) * 127)
        col[i * 4] = srgb[Math.round(C.getX(i) * 255)]; col[i * 4 + 1] = srgb[Math.round(C.getY(i) * 255)]; col[i * 4 + 2] = srgb[Math.round(C.getZ(i) * 255)]; col[i * 4 + 3] = 65535
        uv[i * 2] = Math.round(U.getX(i) * 65535); uv[i * 2 + 1] = Math.round(U.getY(i) * 65535)
        fx[i * 4] = X.getX(i); fx[i * 4 + 1] = X.getY(i); fx[i * 4 + 2] = X.getZ(i); fx[i * 4 + 3] = X.getW(i)
    }
    out.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    const na = new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(nor, 4), 3, 0, true)
    out.setAttribute('normal', na)
    out.setAttribute('color', new THREE.BufferAttribute(col, 4, true))
    out.setAttribute('uv', new THREE.BufferAttribute(uv, 2, true))
    out.setAttribute('fx', new THREE.BufferAttribute(fx, 4, false))
    out.setIndex(g.index)
    out.computeBoundingBox(); out.computeBoundingSphere()
    return out
}

/** What every track loads; the other files are for the tracks that ask for them. */
const BASE = ['city', 'industry', 'low', 'nature', 'race', 'special', 'street']
export const EXTRA = Object.keys(FILES).map(f => /(\w+)\.glb$/.exec(f)![1]).filter(g => !BASE.includes(g))
const loaded = new Map<string, Promise<Asset[]>>()

async function loadGroup(group: string): Promise<Asset[]> {
    const file = await new GLTFLoader().loadAsync(FILES[`../../assets/models/scenery/${group}.glb`]), out: Asset[] = [], fars = new Map<string, THREE.BufferGeometry>(), meshes: THREE.Mesh[] = []
    file.scene.traverse(o => { if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh) })
    for (const m of meshes) {
        await breathe()
        const geo = convert(m)
        const far = /^(.*)_far$/.exec(m.name)
        if (far) { fars.set(far[1], geo); continue }
        const bb = geo.boundingBox!, bs = geo.boundingSphere!
        out.push({
            name: m.name, geo, far: null, size: bb.getSize(new THREE.Vector3()), min: bb.min, max: bb.max, center: bs.center, radius: bs.radius,
            tris: geo.index!.count / 3, meta: m.userData,
        })
    }
    for (const a of out) a.far = fars.get(a.name) ?? null
    return out
}

export async function loadKit(extra: string[] = []): Promise<Kit> {
    const groups = await Promise.all([...BASE, ...extra].map(g => { let l = loaded.get(g); if (!l) loaded.set(g, l = loadGroup(g)); return l }))
    return new Map(groups.flat().map(a => [a.name, a]))
}
