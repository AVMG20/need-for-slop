// What carries the road where it leaves the ground: edge beams, a closed underside with cross beams and, on timber bridges,
// a plank deck. Piers, towers and roofs belong to the scenery.
import * as THREE from 'three'
import { toonMaterial } from '../look'
import { Boxes } from './barriers'
import { at, Geo, isJetty, type Part } from './geo'
import type { RoadStyle } from './style'

export function buildDecks(ps: Part[], st: RoadStyle): THREE.Object3D[] {
    const beams = new Boxes(), under = new Geo({ position: 3, normal: 3 }), deck = new Geo({ position: 3, normal: 3, aP: 2 }), P = new THREE.Vector3()
    const dark = st.timber ? '#5a3d2b' : '#8f8d88'
    for (const p of ps) {
        const { t, i0, i1 } = p, timber = st.timber || isJetty(p), depth = timber ? 0.7 : 1.5, side = timber ? '#7a5439' : '#d5d2c9'
        let u = -1, d = -1
        for (let i = i0; i <= i1; i++) {
            if (!t.bridge[i]) { u = d = -1; continue }
            const l = -t.wallL[i] - 0.5, r = t.wallR[i] + 0.5, s = i * t.ds, base = under.n
            for (const x of [l, r]) { at(t, s, x, -depth, P); under.v(P.x, P.y, P.z, 0, -1, 0) }
            if (u >= 0) {
                under.quad(u + 1, u, base, base + 1)
                for (const x of [l, r]) beams.beam(at(t, s - t.ds, x, -depth / 2 + 0.12), at(t, s, x, -depth / 2 + 0.12), depth + 0.1, side)
            }
            u = base
            if (i % 2 === 0) beams.beam(at(t, s, l + 0.3, -depth - 0.12), at(t, s, r - 0.3, -depth - 0.12), 0.35, dark)
            if (!timber) continue
            const b = deck.n
            for (const x of [l + 0.4, r - 0.4]) { at(t, s, x, 0.015, P); deck.v(P.x, P.y, P.z, 0, 1, 0, x, s) }
            if (d >= 0) deck.quad(d, d + 1, b + 1, b)
            d = b
        }
    }
    const out: THREE.Object3D[] = []
    if (!beams.empty) {
        const o = new THREE.Mesh(under.build(), toonMaterial({ color: dark, ink: 0, name: 'deck-under' }))
        out.push(beams.build(0.7), o)
    }
    if (!deck.empty) {
        const o = new THREE.Mesh(deck.build(), toonMaterial({
            name: 'planks', ink: 0, polygonOffset: -1, glsl: {
                key: 'planks', pars: 'varying vec2 vP;', parsVertex: 'attribute vec2 aP;', vertex: 'vP = aP;',
                albedo: /* glsl */`
                    float fs = max(fwidth(vP.y), 1e-4), y = vP.y / 0.34, id = floor(y), h = nrHash(vec2(id, 3.0));
                    vec3 c = mix(vec3(0.30, 0.185, 0.115), vec3(0.44, 0.30, 0.19), h);
                    c *= 1.0 - 0.14 * step(0.6, nrNoise(vec2(vP.x * 0.9 + id * 7.0, vP.y * 9.0))) * (1.0 - smoothstep(0.05, 0.3, fs));
                    c *= 1.0 - 0.55 * (1.0 - smoothstep(0.012, 0.012 + fs, abs(fract(y + 0.5) - 0.5) * 0.34)) * min(1.0, 0.03 / fs);
                    // two tracks worn pale by the wheels
                    c *= 1.0 + 0.16 * smoothstep(0.75, 0.45, abs(abs(vP.x) - 1.6));
                    diffuseColor.rgb = c;`,
            },
        }))
        o.receiveShadow = true
        out.push(o)
    }
    return out
}
