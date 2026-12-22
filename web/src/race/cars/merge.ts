// Joins the parts of a car into two draw calls (solid, glass) per level of detail and keeps track of where each panel sits.
import * as THREE from 'three'
import type { CarFile, Part } from './glb'

export type PanelId = 'bumperF' | 'bumperR' | 'hood' | 'spoiler' | 'mirrorL' | 'mirrorR' | 'doorL' | 'doorR'

export interface Range { v0: number, vn: number, i0: number, in: number }
export interface Merged {
    geo: THREE.BufferGeometry
    /** vertex and index range per panel; 'cabin' marks the part that never dents */
    ranges: Map<string, Range[]>
    tris: number
}

/** File part -> panel it belongs to ('' = body). */
function panelOf(name: string): string {
    if (name === 'bumperF' || name === 'bumperR' || name.startsWith('mirror') || name.startsWith('door')) return name
    if (name.startsWith('hood')) return 'hood'
    if (name.startsWith('spoiler')) return 'spoiler'
    if (name === 'glassdoorL') return 'doorL'
    if (name === 'glassdoorR') return 'doorR'
    if (name === 'cabin') return 'cabin'
    return ''
}

export function mergeParts(file: CarFile, names: string[], lod: 0 | 1, station: (z: number) => number): Merged {
    const list: [string, Part][] = []
    for (const n of names) { const p = file.parts.get(lod ? n + '@1' : n); if (p) list.push([n, p]) }
    let vn = 0, inn = 0
    for (const [, p] of list) { vn += p.pos.length / 3; inn += p.idx.length }
    const pos = new Float32Array(vn * 3), rest = new Float32Array(vn * 4), nor = new Float32Array(vn * 3), cls = new Uint8Array(vn * 4)
    const idx = vn > 65535 ? new Uint32Array(inn) : new Uint16Array(inn)
    const ranges = new Map<string, Range[]>()
    let v = 0, i = 0
    for (const [n, p] of list) {
        const c = p.pos.length / 3
        pos.set(p.pos, v * 3)
        nor.set(p.nor, v * 3)
        cls.set(p.cls, v * 4)
        for (let k = 0; k < c; k++) {
            const x = p.pos[k * 3], y = p.pos[k * 3 + 1], z = p.pos[k * 3 + 2], o = v + k
            rest[o * 4] = x; rest[o * 4 + 1] = y; rest[o * 4 + 2] = z; rest[o * 4 + 3] = y - station(z)
        }
        for (let k = 0; k < p.idx.length; k++) idx[i + k] = p.idx[k] + v
        if (n.startsWith('pop')) for (let k = v; k < v + c; k++) cls[k * 4 + 3] = 1
        const id = panelOf(n), r = { v0: v, vn: c, i0: i, in: p.idx.length }
        const l = ranges.get(id); if (l) l.push(r); else ranges.set(id, [r])
        v += c; i += p.idx.length
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3))
    geo.setAttribute('aRest', new THREE.BufferAttribute(rest, 4))
    geo.setAttribute('aCls', new THREE.BufferAttribute(cls, 4))
    geo.setIndex(new THREE.BufferAttribute(idx, 1))
    geo.computeBoundingSphere(); geo.computeBoundingBox()
    return { geo, ranges, tris: inn / 3 }
}

/** Deep copy, so one car can be dented without touching its twins. */
export function cloneMerged(m: Merged): Merged { return { geo: m.geo.clone(), ranges: m.ranges, tris: m.tris } }
