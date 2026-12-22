// A car that is not out yet: its shape under a cloth cover, made from the catalog's body measurements.
import * as THREE from 'three'
import type { CarVisual } from '../../shared/types'
import { toonMaterial } from '../../race/look'
import { clamp, lerp } from '../dom'
import type { CarModel } from './car'

const ease = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) }

/** Height of the car over its length, u = 0 at the nose, 1 at the tail. */
function top(v: CarVisual, u: number): number {
    const H = v.height, belt = H * (1 - v.roofHeight * .92), a = (1 - v.cabinPos) * (1 - v.cabinLength), b = a + v.cabinLength
    const nose = belt * lerp(.86, .62, v.noseSlope)
    const hood = lerp(nose, belt, ease(0, a, u))
    const rise = ease(a - .02, a + .15, u)
    const fall = v.body === 'pickup' ? ease(b - .03, b + .02, u)
        : v.tailStyle === 'hatch' ? ease(.9, 1.04, u) * .5
        : v.tailStyle === 'fastback' ? ease(b - .14, 1.06, u)
        : v.tailStyle === 'kamm' ? (v.body === 'wagon' ? ease(.93, 1.05, u) * .4 : ease(b - .12, b + .24, u))
        : ease(b - .05, b + .13, u)
    const deck = belt * (v.body === 'super' || v.body === 'sports' ? 1.02 : .98)
    const cabin = lerp(hood, H, rise)
    const h = u > a ? lerp(cabin, deck, fall) : lerp(hood, cabin, rise)
    // round off both ends
    return h * (1 - Math.pow(1 - ease(-.02, .05, u), 3) * .45) * (1 - Math.pow(1 - ease(-.02, .04, 1 - u), 3) * .3)
}

export function buildCover(v: CarVisual): CarModel {
    const N = 64, M = 28, pos: number[] = [], idx: number[] = []
    const belt = v.height * (1 - v.roofHeight * .92)
    /** the cloth lies over the wheel arches, also on cars with a very low nose */
    const arch = (z: number) => (v.wheelRadius * 2 + .1) * Math.max(...[-1, 1].map(s => 1 - ease(v.wheelRadius * .9, v.wheelRadius * 2.6, Math.abs(z - s * v.wheelbase / 2))))
    const CAP = 5                                            // extra rings that round off nose and tail
    for (let i = -CAP; i <= N + CAP; i++) {
        const u = clamp(i / N, 0, 1), over = i < 0 ? -i / CAP : i > N ? (i - N) / CAP : 0, shrink = Math.sqrt(1 - over * over * .98)
        const z = (u - .5) * v.length * 1.015 + (i < 0 ? -1 : 1) * Math.sin(over * Math.PI / 2) * .09, t = Math.max(top(v, u) + .02, arch(z)) * lerp(shrink, 1, .35)
        const w = v.width / 2 * (1.02 - .13 * Math.pow(Math.abs(u - .5) * 2, 5) - .05 * v.noseSlope * (1 - ease(0, .3, u)))
        for (let j = 0; j <= M; j++) {
            const th = Math.PI * j / M, c = Math.cos(th), s = Math.sin(th)
            let x = Math.sign(c) * Math.pow(Math.abs(c), .42) * w
            const y = Math.pow(s, .5) * t
            x *= 1 - .2 * ease(belt * .92, v.height, y)
            const hem = 1 - ease(0, belt * .8, y)
            x *= lerp(shrink, 1, .3)
            x += Math.sign(c) * (Math.sin(z * 7 + Math.sin(z * 3) * 2) * .022 + .012) * hem
            pos.push(x, .1 + Math.max(0, y - .1) + (y < .1 ? Math.sin(z * 9) * .012 : 0), z)
            if (i < N + CAP && j < M) { const p = (i + CAP) * (M + 1) + j, q = p + M + 1; idx.push(p, p + 1, q, p + 1, q + 1, q) }
        }
    }
    for (const [i, flip] of [[0, false], [N + CAP * 2, true]] as const) for (let j = 1; j < M; j++) { const o = i * (M + 1); idx.push(...(flip ? [o, o + j + 1, o + j] : [o, o + j, o + j + 1])) }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals()
    const mat = toonMaterial({ color: 0x69737f, side: THREE.DoubleSide, hero: true, rim: .25, soft: .05, glsl: {
        key: 'cover', parsVertex: 'varying vec3 vO;', vertex: 'vO = position;', parsFragment: 'varying vec3 vO;',
        albedo: 'float bx = abs(vO.x), bw = fwidth(vO.x); diffuseColor.rgb = mix(vec3(1., .072, .014), diffuseColor.rgb, smoothstep(.15 - bw, .15 + bw, bx));',
    } }), tyre = toonMaterial({ color: 0x1b1e24, hero: true })
    const group = new THREE.Group(), body = new THREE.Mesh(g, mat), wheel = new THREE.CylinderGeometry(v.wheelRadius, v.wheelRadius, .2, 24).rotateZ(Math.PI / 2)
    group.add(body)
    for (const x of [-1, 1]) for (const z of [-1, 1]) { const m = new THREE.Mesh(wheel, tyre); m.position.set(x * (v.width / 2 - .24), v.wheelRadius, z * v.wheelbase / 2); group.add(m) }
    return { group, wheels: [], applyCosmetics() {}, setLights() {}, dispose() { g.dispose(); wheel.dispose(); mat.dispose(); tyre.dispose() } }
}
