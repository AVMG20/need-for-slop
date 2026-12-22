// Wheels: rim + tyre + disc merged per style, four of them drawn as one instanced mesh; calipers are a second one that only steers.
import * as THREE from 'three'
import { getFile } from './assets'
import type { Part } from './glb'

export const WHEELS = 'wheels'
const cache = new Map<string, THREE.BufferGeometry>()

function join(list: [Part, (p: THREE.Vector3) => void][]): THREE.BufferGeometry {
    let vn = 0, inn = 0
    for (const [p] of list) { vn += p.pos.length / 3; inn += p.idx.length }
    const pos = new Float32Array(vn * 3), nor = new Float32Array(vn * 3), cls = new Uint8Array(vn * 4), rest = new Float32Array(vn * 4), idx = new Uint16Array(inn)
    const v = new THREE.Vector3()
    let o = 0, i = 0
    for (const [p, fn] of list) {
        const c = p.pos.length / 3
        for (let k = 0; k < c; k++) {
            fn(v.set(p.pos[k * 3], p.pos[k * 3 + 1], p.pos[k * 3 + 2]))
            v.toArray(pos, (o + k) * 3)
            rest[(o + k) * 4] = v.x; rest[(o + k) * 4 + 1] = v.y; rest[(o + k) * 4 + 2] = v.z; rest[(o + k) * 4 + 3] = -9
        }
        nor.set(p.nor, o * 3)
        cls.set(p.cls, o * 4)
        for (let k = 0; k < p.idx.length; k++) idx[i + k] = p.idx[k] + o
        o += c; i += p.idx.length
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3))
    g.setAttribute('aCls', new THREE.BufferAttribute(cls, 4))
    g.setAttribute('aRest', new THREE.BufferAttribute(rest, 4))
    g.setIndex(new THREE.BufferAttribute(idx, 1))
    g.computeBoundingSphere()
    g.userData.shared = true
    return g
}

export interface WheelSpec { rims: number, stock: number, radius: number, width: number, low: boolean }

/** Real size wheel for the right side (face at +x). */
export function wheelGeometry(s: WheelSpec, lod: 0 | 1): THREE.BufferGeometry {
    const key = `${s.rims}|${s.stock}|${s.radius}|${s.width}|${s.low}|${lod}`
    let g = cache.get(key)
    if (g) return g
    const f = getFile(WHEELS), sfx = lod ? '@1' : ''
    const rim = f.parts.get((s.rims ? `rim${s.rims}` : 'rim0' + 'abcd'[s.stock & 3]) + sfx)!
    const tyre = f.parts.get((s.low ? 'tyreB' : 'tyreA') + sfx)!
    const brake = f.parts.get('brake' + sfx)!
    const rr = (s.low ? 0.76 : 0.68) * s.radius
    const fr = (p: THREE.Vector3) => { p.x *= s.width * 0.94; p.y *= rr; p.z *= rr }
    g = join([[rim, fr], [tyre, p => { p.x *= s.width; p.y *= s.radius; p.z *= s.radius }], [brake, p => { p.x = p.x * s.width * 0.9 - 0.01; p.y *= rr; p.z *= rr }]])
    cache.set(key, g)
    return g
}

/** Deep dish rims leave less room, so their calipers sit further in. */
export function caliperGeometry(s: WheelSpec): THREE.BufferGeometry {
    const deep = s.rims === 4 || (s.rims === 0 && s.stock === 2) ? 0.17 : 0
    const key = `cal|${s.radius}|${s.width}|${s.low}|${deep}`
    let g = cache.get(key)
    if (g) return g
    const rr = (s.low ? 0.76 : 0.68) * s.radius
    g = join([[getFile(WHEELS).parts.get('caliper')!, p => { p.x = (p.x - deep) * s.width * 0.9 - 0.01; p.y *= rr; p.z *= rr }]])
    cache.set(key, g)
    return g
}
