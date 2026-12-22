// Parked cars and traffic: light merged meshes (about 2.8k triangles, dark glass) that share one instanced material.
import * as THREE from 'three'
import { getFile, loadFile } from './assets'
import { carMaterial, carUniforms, setClassColor } from './paint'

export interface ParkedCarSource {
    name: 'city' | 'hatch' | 'saloon' | 'taxi' | 'estate' | 'pickup' | 'van' | 'truck'
    /** Origin on the ground under the centre, nose towards -z. Shared: do not dispose. */
    geometry: THREE.BufferGeometry
    /** One material for all of them. Use an InstancedMesh and give every instance a colour with setColorAt. Shared. */
    material: THREE.Material
    /** Paint colours that suit the car; pick one per instance. */
    colors: string[]
    length: number
    width: number
    height: number
}

export const TRAFFIC = 'traffic'
const COMMON = ['#d9dce0', '#f0ede4', '#3a3f49', '#5c7d99', '#a63a2c', '#3f6b57', '#c8a15a', '#23405f', '#8b8f96', '#7a4b3a']
const PAINT: Partial<Record<ParkedCarSource['name'], string[]>> = {
    taxi: ['#f5b820'], van: ['#f1efe8', '#f1efe8', '#3f6f9e', '#d8562f', '#5b6068'], truck: ['#f1efe8', '#3f6f9e', '#c9402b', '#e0a92e'],
    city: ['#e9c04a', '#d8583a', '#8fc0c9', '#f0ede4', '#5f8a6a', '#3a3f49'],
}

let cached: Promise<ParkedCarSource[]> | null = null

export function parkedCars(): Promise<ParkedCarSource[]> {
    return cached ??= loadFile(TRAFFIC).then(() => {
        const f = getFile(TRAFFIC), dims = (f.meta as unknown as { cars: Record<string, { length: number, width: number, height: number }> }).cars
        const u = carUniforms()
        setClassColor(u, 'glass', '#22303d'); setClassColor(u, 'rim', '#a9afb8')
        u.uFin.value.set(0, 0, 0, 0)
        const material = carMaterial(u, 'parked')
        material.userData.shared = true
        return Object.keys(dims).map(name => {
            const p = f.parts.get(name)!, n = p.pos.length / 3
            const rest = new Float32Array(n * 4)
            for (let i = 0; i < n; i++) { rest[i * 4] = p.pos[i * 3]; rest[i * 4 + 1] = p.pos[i * 3 + 1]; rest[i * 4 + 2] = p.pos[i * 3 + 2]; rest[i * 4 + 3] = -9 }
            const g = new THREE.BufferGeometry()
            g.setAttribute('position', new THREE.BufferAttribute(p.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(p.nor, 3))
            g.setAttribute('aRest', new THREE.BufferAttribute(rest, 4)); g.setAttribute('aCls', new THREE.BufferAttribute(p.cls, 4))
            g.setIndex(new THREE.BufferAttribute(p.idx, 1))
            g.computeBoundingSphere(); g.computeBoundingBox()
            g.userData.shared = true
            const key = name as ParkedCarSource['name']
            return { name: key, geometry: g, material, colors: PAINT[key] ?? COMMON, ...dims[name] }
        })
    })
}
