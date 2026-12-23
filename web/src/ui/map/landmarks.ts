// A few oversized models that make each corner of the map recognisable: cranes, chimneys, a lighthouse, a mast...
import * as THREE from 'three'
import { TRACKS } from '../../shared/world'
import { toonMaterial } from '../../race/look'
import { Kit3D as Kit } from '../stage/kit3d'
import { S, type Mask } from './ground'

const RED = 0xff4b1f, WHITE = 0xf6f3ec, INK = 0x3a4350, STEEL = 0x8fa3ad
const crane = (k: Kit, x: number, z: number, c: number): Kit => k
    .box(x - 1.6, 0, z - 1.2, .4, 7, .4, c).box(x + 1.6, 0, z - 1.2, .4, 7, .4, c).box(x - 1.6, 0, z + 1.2, .4, 7, .4, c).box(x + 1.6, 0, z + 1.2, .4, 7, .4, c)
    .box(x, 6.800, z, 4, .6, 3, c).box(x + 3.500, 7.400, z, 13, .5, .7, c).box(x, 7.400, z, .5, 3, .5, c).box(x + 6.500, 5.200, z, 1.400, .8, .9, WHITE).box(x + 6.500, 6, z, .1, 1.500, .1, INK)

const MODELS: Record<string, () => THREE.BufferGeometry> = {
    'harbor-loop': () => { const k = crane(crane(new Kit(), 0, -3.500, RED), 1, 3.500, 0x2f6f8f); for (let i = 0; i < 9; i++) k.box(-6 + (i % 3) * 2.600, Math.floor(i / 6) * .9, -4 + Math.floor((i % 6) / 3) * 1.400, 2.400, .9, 1, [RED, 0x2f6f8f, 0xf2a93b, WHITE][i * 5 % 4]); return k.done() },
    'foundry-circuit': () => { const k = new Kit().box(0, 0, 0, 9, 3, 5, 0x8b5346).box(-3, 3, 0, 2.600, 1.200, 5, 0xa8644f, .25).box(0, 3, 0, 2.600, 1.200, 5, 0xa8644f, .25).box(3, 3, 0, 2.600, 1.200, 5, 0xa8644f, .25); for (const [x, h] of [[-5.500, 11], [-7.500, 8.500], [6, 9.500]]) k.cyl(x, 0, -.5, .9, .6, h, 0xc9a88d).cyl(x, h - 1.600, -.5, .68, .64, .8, RED); return k.done() },
    'coastal-highway': () => new Kit().cyl(0, 0, 0, 1.500, 1, 3, WHITE).cyl(0, 3, 0, 1, .85, 2, RED).cyl(0, 5, 0, .85, .7, 2, WHITE).cyl(0, 7, 0, 1, 1, .3, INK).cyl(0, 7.300, 0, .55, .55, 1, 0xffd97a).cyl(0, 8.300, 0, .8, .05, .8, RED).box(2.600, 0, .6, 2.600, 1.500, 2, WHITE).done(),
    'summit-pass': () => { const k = new Kit().box(0, 0, 0, 1.800, 1.200, 1.800, WHITE); for (let i = 0; i < 6; i++) k.cyl(0, 1.200 + i * 1.500, 0, .42 - i * .06, .36 - i * .06, 1.500, i % 2 ? WHITE : RED, 4); return k.dome(1.100, 3.500, 0, .5, WHITE).done() },
    'pinewood-trail': () => {
        const k = new Kit().box(0, 0, 0, 7, 2.600, 4.200, 0xa8553c).box(-1.850, 3, 0, 4.300, .3, 4.800, 0x4c5a52, .5).box(1.850, 3, 0, 4.300, .3, 4.800, 0x4c5a52, -.5).box(0, .1, 2.120, 1.800, 1.900, .1, WHITE)
        k.cyl(6.200, 0, -1, 2, 1, 5, 0xb8694a, 14).dome(6.200, 5, -1, 1, INK)
        for (let i = 0; i < 9; i++) k.rod(-7, .5 + Math.floor(i / 3) * .85, -1 + (i % 3) * .95 + Math.floor(i / 3) * .1, .46, 4.200, 'x', i % 2 ? 0x7a5742 : 0x93694a, .46, 9)
        return k.done()
    },
    'midnight-ring': () => { const k = new Kit().cyl(0, 0, 0, 6.500, 7, 2, 0xe7dccb, 28).cyl(0, 2, 0, 7, 7, .5, WHITE, 28).cyl(0, 2.050, 0, 5.300, 5.300, .5, 0x6fa657, 28); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + .6; k.box(Math.cos(a) * 7.600, 0, Math.sin(a) * 7.600, .35, 5.500, .35, STEEL).box(Math.cos(a) * 7.600, 5.300, Math.sin(a) * 7.600, 1.500, .8, .4, WHITE) } return k.done() },
    'runway-rush': () => {
        const k = new Kit().cyl(6, 0, 1, .8, .55, 5.500, WHITE).cyl(6, 5.500, 1, .9, 1.400, 1.200, 0x4f8fa5).cyl(6, 6.700, 1, 1.550, 1.450, .3, RED).box(6, 0, 1, 3, 1, 2.400, 0xe5dccb)
        for (const [x, c] of [[-6.500, 0x4f7488], [-1, 0xa8553c]] as const) k.add(new THREE.CylinderGeometry(2.500, 2.500, 4, 18, 1, false, Math.PI / 2, Math.PI).rotateX(Math.PI / 2).scale(1, .9, 1).translate(x, 0, 1), c).box(x, 0, 3.020, 3.800, 1.500, .1, WHITE)
        return k.rod(-1, 1.050, 7, .62, 9, 'x', WHITE).rod(4.100, 1, 7, .6, 1.300, 'x', WHITE, .15).box(-1.200, .9, 7, 1.900, .18, 9.500, 0xd5dadd).box(-5, 1.200, 7, 1.300, 2.400, .2, RED, .35).box(-5.200, 1.500, 7, .9, .14, 3.400, 0xd5dadd).rod(-.4, .7, 9.300, .34, 1.500, 'x', RED).rod(-.4, .7, 4.700, .34, 1.500, 'x', RED).done()
    },
    'island-bridge': () => { const k = new Kit().cyl(0, 0, 0, 1.500, 1, 6.500, 0xe9e2d8, 8).cyl(0, 6.500, 0, 1.300, 1.300, .3, INK, 8).cyl(0, 6.800, 0, .65, .65, 1, 0xffd97a, 8).cyl(0, 7.800, 0, .95, .05, .9, INK, 8); for (const [x, z, c] of [[-3, 1, 0xb5432f], [-4.200, -1.600, 0xe9dfc8], [3, 1.600, 0x5f8a9a]] as const) k.box(x, 0, z, 1.700, 1.200, 2.200, c).box(x - .45, 1.200, z, 1.200, .16, 2.500, INK, .7).box(x + .45, 1.200, z, 1.200, .16, 2.500, INK, -.7); return k.done() },
    'observatory-climb': () => new Kit().cyl(0, 0, 0, 2.600, 2.600, 1.800, WHITE, 20).dome(0, 1.800, 0, 2.400, 0xb9c6cc).box(.9, 3.200, -.6, .5, 1.200, 1.200, INK, -.5).box(3.600, 0, .8, 3, 1.100, 2, 0xe0c9a6).done(),
    'container-docks': () => { const k = crane(new Kit(), 0, 0, 0xf2a93b); for (let i = 0; i < 12; i++) k.box(-7 + (i % 4) * 2.600, Math.floor(i / 8) * .9, 3.500 + Math.floor((i % 8) / 4) * 1.400, 2.400, .9, 1, [RED, 0x2f6f8f, 0xf2a93b, WHITE, STEEL][i * 3 % 5]); return k.done() },
}

/** The great bridge stands where the race crosses it, its pylons a little taller than life; the village lines the road round the cove. */
function bridge(): THREE.BufferGeometry {
    const t = TRACKS.find(t => t.id === 'island-bridge')!, { from, to } = t.sections!.find(s => s.bridge)!, k = new Kit(), GREEN = 0x5f9c8c
    const p = t.points.slice(Math.ceil(from), Math.floor(to) + 1).map(q => new THREE.Vector3(q[0] * S, q[2]! * S, q[1] * S))
    const bar = (a: THREE.Vector3, b: THREE.Vector3, w: number, h: number, c: number) => {
        const d = b.clone().sub(a), m = new THREE.Matrix4().lookAt(a, b, new THREE.Vector3(0, 1, 0)).setPosition(a.clone().add(b).multiplyScalar(.5))
        k.add(new THREE.BoxGeometry(w, h, d.length() + .05).applyMatrix4(m), c)
    }
    p.slice(1).forEach((q, i) => bar(p[i], q, 2.3, .45, 0xb9bfbc))
    // the straight between the anchorages
    const a = p.reduce((m, q) => q.distanceTo(new THREE.Vector3(208, 2.1, 147)) < m.distanceTo(new THREE.Vector3(208, 2.1, 147)) ? q : m), b = p[p.length - 1], side = new THREE.Vector3(a.z - b.z, 0, b.x - a.x).normalize()
    const top = 12.5, at = (u: number, s: number, y: number) => new THREE.Vector3(a.x + (b.x - a.x) * u, y, a.z + (b.z - a.z) * u).addScaledVector(side, s * 1.3)
    const y = (u: number) => u < .2 ? 3 + (top - 3) * (u / .2) ** 1.25 : u > .8 ? 3 + (top - 3) * ((1 - u) / .2) ** 1.25 : 3.9 + (top - 3.9) * ((u - .5) / .3) ** 2
    for (const s of [-1, 1]) {
        for (let i = 0; i < 40; i++) { bar(at(i / 40, s, y(i / 40)), at((i + 1) / 40, s, y((i + 1) / 40)), .22, .22, GREEN); if (i % 2) bar(at(i / 40, s, 2.8), at(i / 40 + .0004, s, y(i / 40)), .1, .1, GREEN) }
        for (const u of [.2, .8]) bar(at(u, s * 1.15, -1), at(u + .0004, s, top + .5), .75, .75, GREEN)
    }
    for (const u of [.2, .8]) for (const h of [2.2, 7.5, 11.8]) bar(at(u, -1.1, h), at(u, 1.1, h), .5, .7, GREEN)
    t.points.forEach((q, i) => {
        if (Math.hypot(q[0] - 2330, q[1] - 2720) > 135 || q[1] > 2790) return
        const n = t.points[i + 1], L = Math.hypot(n[0] - q[0], n[1] - q[1]), out = i % 4 === 1 ? -19 : 19
        k.at = new THREE.Matrix4().makeRotationY(Math.atan2(n[0] - q[0], n[1] - q[1])).setPosition((q[0] - (n[1] - q[1]) / L * out) * S, q[2]! * S, (q[1] + (n[0] - q[0]) / L * out) * S)
        const c = [0xb5432f, 0xe9dfc8, 0x5f8a9a, 0xc98f3c][i % 4]
        k.box(0, 0, 0, 1.05, .8, .85, c).add(new THREE.CylinderGeometry(.62, .62, 1.1, 3).rotateZ(Math.PI / 2).rotateX(Math.PI / 2 * 3).scale(1, .75, 1).translate(0, .95, 0), 0x94695a)
    })
    return k.done()
}

export function landmarks(y: (x: number, z: number) => number, mask: Mask): THREE.Mesh[] {
    const mat = toonMaterial({ vertexColors: true, ink: .6, lamp: 0 }), out: THREE.Mesh[] = [new THREE.Mesh(bridge(), mat)]
    out[0].castShadow = out[0].receiveShadow = true
    for (const t of TRACKS) {
        const make = MODELS[t.id]
        if (!make) continue
        const geo = make()
        geo.computeBoundingSphere()
        const r = geo.boundingSphere!.radius / S * .95
        // the closest free ground near the pin
        let spot: [number, number] | null = null
        for (let d = r * .6; d < 620 && !spot; d += 30) for (let a = 0; a < 16 && !spot; a++) {
            const x = t.pin[0] + Math.cos(a * Math.PI / 8 + .5) * d, z = t.pin[1] + Math.sin(a * Math.PI / 8 + .5) * d
            const ring = [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r], [r * .7, r * .7], [-r * .7, r * .7], [r * .7, -r * .7], [-r * .7, -r * .7]]
            const h = y(x, z)
            if (ring.every(([i, j]) => mask.free(x + i, z + j) && Math.abs(y(x + i, z + j) - h) < 1.4) && h > .15) spot = [x, z]
        }
        if (!spot) { geo.dispose(); continue }
        const m = new THREE.Mesh(geo, mat)
        m.scale.setScalar(1.35)
        m.position.set(spot[0] * S, y(...spot) - .1, spot[1] * S)
        m.castShadow = m.receiveShadow = true
        mask.disc(spot[0], spot[1], r)
        out.push(m)
    }
    return out
}
