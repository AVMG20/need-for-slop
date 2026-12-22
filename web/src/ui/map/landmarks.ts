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
    'midnight-ring': () => { const k = new Kit().cyl(0, 0, 0, 6.500, 7, 2, 0xe7dccb, 28).cyl(0, 2, 0, 7, 7, .5, WHITE, 28).cyl(0, 2.050, 0, 5.300, 5.300, .5, 0x6fa657, 28); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + .6; k.box(Math.cos(a) * 7.600, 0, Math.sin(a) * 7.600, .35, 5.500, .35, STEEL).box(Math.cos(a) * 7.600, 5.300, Math.sin(a) * 7.600, 1.500, .8, .4, WHITE) } return k.done() },
    'runway-rush': () => new Kit().box(0, .02, 0, 34, .08, 3.200, 0x6a6e7a).box(-9, .1, 0, 5, .03, .2, WHITE).box(0, .1, 0, 5, .03, .2, WHITE).box(9, .1, 0, 5, .03, .2, WHITE).cyl(3, 0, -6, .8, .6, 5, WHITE).cyl(3, 5, -6, 1, 1.500, 1.200, 0x4f8fa5).cyl(3, 6.200, -6, 1.600, 1.600, .2, WHITE).box(-4, 0, -6, 9, 1.700, 3.400, 0xe5dccb).done(),
    'observatory-climb': () => new Kit().cyl(0, 0, 0, 2.600, 2.600, 1.800, WHITE, 20).dome(0, 1.800, 0, 2.400, 0xb9c6cc).box(.9, 3.200, -.6, .5, 1.200, 1.200, INK, -.5).box(3.600, 0, .8, 3, 1.100, 2, 0xe0c9a6).done(),
    'container-docks': () => { const k = crane(new Kit(), 0, 0, 0xf2a93b); for (let i = 0; i < 12; i++) k.box(-7 + (i % 4) * 2.600, Math.floor(i / 8) * .9, 3.500 + Math.floor((i % 8) / 4) * 1.400, 2.400, .9, 1, [RED, 0x2f6f8f, 0xf2a93b, WHITE, STEEL][i * 3 % 5]); return k.done() },
}

export function landmarks(y: (x: number, z: number) => number, mask: Mask): THREE.Mesh[] {
    const mat = toonMaterial({ vertexColors: true, ink: .6, lamp: 0 }), out: THREE.Mesh[] = []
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
