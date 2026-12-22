// The mechanic: five rigid pieces in one mesh, moved by small matrices. She reads her tablet, looks up at the car, shifts her weight.
import * as THREE from 'three'
import { toonMaterial } from '../look'

const PIECES = ['Legs', 'Torso', 'Head', 'ArmA', 'ArmB'] as const
export interface Mechanic { mesh: THREE.Mesh, update(t: number): void, dispose(): void }

/** `piece` returns the coloured geometry of a part of garage.glb. */
export function createMechanic(piece: (name: string) => THREE.BufferGeometry): Mechanic {
    const parts = PIECES.map(p => piece('mech' + p))
    const n = parts.reduce((a, g) => a + g.getAttribute('position').count, 0)
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3), bone = new Float32Array(n), idx: number[] = []
    let o = 0
    parts.forEach((g, k) => {
        const c = g.getAttribute('position').count
        pos.set(g.getAttribute('position').array, o * 3); nor.set(g.getAttribute('normal').array, o * 3); col.set(g.getAttribute('color').array, o * 3); bone.fill(k, o, o + c)
        for (const i of g.index!.array) idx.push(i + o)
        o += c; g.dispose()
    })
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3))
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.setAttribute('aBone', new THREE.BufferAttribute(bone, 1)); geo.setIndex(idx)
    const M = PIECES.map(() => new THREE.Matrix4())
    const mat = toonMaterial({
        vertexColors: true, ink: 1, rim: 0.3, soft: 0.05, name: 'mechanic',
        glsl: {
            key: 'mechanic', uniforms: { uBone: { value: M } }, parsVertex: 'attribute float aBone; uniform mat4 uBone[5];',
            vertex: 'mat4 nrB = uBone[int(aBone + 0.5)]; transformed = (nrB * vec4(transformed, 1.0)).xyz; vNormal = normalize(normalMatrix * (mat3(nrB) * objectNormal));',
        },
    })
    const mesh = new THREE.Mesh(geo, mat)
    mesh.receiveShadow = true; mesh.frustumCulled = false
    const T = new THREE.Matrix4(), E = new THREE.Euler(), Q = new THREE.Quaternion()
    /** Rotation around a pivot. */
    const turn = (out: THREE.Matrix4, y: number, x: number, rx: number, ry: number, rz: number) => {
        out.makeRotationFromQuaternion(Q.setFromEuler(E.set(rx, ry, rz)))
        return out.premultiply(T.makeTranslation(x, y, 0)).multiply(T.makeTranslation(-x, -y, 0))
    }
    /** 0..1 plateau: up between a and b of the period p. */
    const hold = (t: number, p: number, a: number, b: number) => { const q = (t % p) / p; return THREE.MathUtils.smoothstep(q, a, a + 0.07) * (1 - THREE.MathUtils.smoothstep(q, b, b + 0.07)) }
    return {
        mesh,
        update(t) {
            const breath = Math.sin(t * 1.7), sway = Math.sin(t * 0.45), look = hold(t, 11, 0.30, 0.72), nod = hold(t, 11, 0.44, 0.50)
            turn(M[1], 0.92, 0, 0.012 + breath * 0.006, sway * 0.035, sway * 0.014)
            turn(M[2], 1.50, 0, -0.34 * (1 - look) + 0.02 * look - nod * 0.10, look * 0.30 + sway * 0.05, -0.05 * look).premultiply(M[1])
            turn(M[3], 1.35, 0.185, 0.02 * breath + look * 0.10, 0, 0).premultiply(M[1])
            turn(M[4], 1.35, -0.185, 0.008 * breath, 0, 0.008 * breath).premultiply(M[1])
        },
        dispose() { geo.dispose(); mat.dispose() },
    }
}
