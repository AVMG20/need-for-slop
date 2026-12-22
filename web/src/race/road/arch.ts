// Start / finish arch, jump ramps, crash cushions at shortcut entrances and road closures.
import * as THREE from 'three'
import { toonMaterial } from '../look'
import { type Track } from '../track'
import { at, Geo, type Part } from './geo'
import { Boxes, Signs } from './barriers'
import { Decal, type Decals } from './decals'

export type StartLights = 0 | 1 | 2 | 3 | 'go' | 'off'

export interface Arch { objects: THREE.Object3D[], setLights(s: StartLights): void }

/** Arch across the road at distance s, facing the grid. `lights` adds the three-stage start signal. */
export function buildArch(t: Track, s: number, word: 'start' | 'finish', accent: string, signs: Signs, boxes: Boxes, lights: boolean): Arch {
    const f = t.frameAt(s), i = t.idxAt(s), yaw = f.yaw
    const pos = f.pos.clone(), R = f.right.clone(), F = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw))
    const wl = t.wallL[i] + 1.35, wr = t.wallR[i] + 1.35, H = 6.6, BH = 1.9
    const P = (lat: number, up: number, fw = 0) => pos.clone().addScaledVector(R, lat).addScaledVector(F, fw).add(new THREE.Vector3(0, up, 0))
    const ink = '#1d2029', white = '#f6f3ec', steel = '#aab0bb'
    // towers: four-legged trusses on a weight, wrapped in a coloured sail
    for (const [side, w] of [[-1, wl], [1, wr]] as const) {
        const c = side * w
        for (const dx of [-0.45, 0.45]) for (const dz of [-0.45, 0.45]) boxes.beam(P(c + dx, -0.2, dz), P(c + dx, H + BH + 0.25, dz), 0.10, steel)
        for (let k = 0; k < 7; k++) {
            const y0 = 0.5 + k * 1.12, y1 = y0 + 1.12, q = k % 2 ? 1 : -1
            for (const d of [-0.45, 0.45]) { boxes.beam(P(c - 0.45 * q, y0, d), P(c + 0.45 * q, y1, d), 0.05, steel); boxes.beam(P(c + d, y0, -0.45 * q), P(c + d, y1, 0.45 * q), 0.05, steel) }
        }
        const b = P(c, 0.28); boxes.box(b.x, b.y, b.z, 1.9, 0.62, 1.9, yaw, ink)
        const cap = P(c, H + BH + 0.35); boxes.box(cap.x, cap.y, cap.z, 1.15, 0.2, 1.15, yaw, ink)
        const z = P(c, 0, -0.60)
        // vertical sail with the logo, facing the grid
        const by = yaw + Math.PI, sw = 1.5
        signs.quad(vert(z.x, z.y + 1.2, z.z, by, sw, 5.0), 'logo', accent, white, ink)
    }
    // header
    const span = wl + wr, mid = (wr - wl) / 2
    const c = P(mid, H + BH / 2); boxes.box(c.x, c.y, c.z, span + 0.4, BH, 0.7, yaw, ink)
    const lip = P(mid, H - 0.06); boxes.box(lip.x, lip.y, lip.z, span + 0.4, 0.12, 0.84, yaw, accent)
    const lip2 = P(mid, H + BH + 0.06); boxes.box(lip2.x, lip2.y, lip2.z, span + 0.4, 0.12, 0.84, yaw, accent)
    for (const back of [false, true]) {
        const y = back ? yaw : yaw + Math.PI, fw = back ? 0.37 : -0.37
        const title = Math.min(span * 0.42, 9.5), th = title / 4
        const m = P(mid, H + (BH - Math.min(BH - 0.3, th)) / 2, fw)
        const hh = Math.min(BH - 0.3, th)
        signs.board(m.x, m.y, m.z, y, hh * 4, hh, word, ink, white, accent)
        const sideW = (span - hh * 4) / 2 - 0.3
        if (sideW > 2.4) for (const d of [-1, 1]) {
            const w4 = Math.min(sideW, (BH - 0.5) * 4), q = P(mid + d * (hh * 2 + 0.2 + sideW / 2), H + (BH - w4 / 4) / 2, fw)
            signs.board(q.x, q.y, q.z, y, w4, w4 / 4, 'logo', accent, white, ink)
        }
    }
    // floodlights under the header
    for (let k = 0; k < 4; k++) { const q = P(mid + (k - 1.5) * span * 0.24, H - 0.2, -0.3); boxes.box(q.x, q.y, q.z, 0.5, 0.22, 0.3, yaw, '#e9e6de') }

    const objects: THREE.Object3D[] = []
    const lamps: THREE.MeshLambertMaterial[] = []
    if (lights) {
        const box = P(mid, H - 0.85, -0.2); boxes.box(box.x, box.y, box.z, 4.6, 1.15, 0.4, yaw, ink)
        for (const d of [-1.7, 1.7]) boxes.beam(P(mid + d, H - 0.3, -0.2), P(mid + d, H, -0.2), 0.1, steel)
        const geo = new THREE.CylinderGeometry(0.42, 0.42, 0.1, 28).rotateX(Math.PI / 2)
        for (let k = 0; k < 3; k++) {
            const m = toonMaterial({ color: '#33262a', emissive: '#000000', ink: 0.3 })
            for (const z of [-0.42, 0.02]) {
                const o = new THREE.Mesh(geo, m); o.position.copy(P(mid + (k - 1) * 1.4, H - 0.85, z)); o.rotation.y = yaw
                objects.push(o)
            }
            lamps.push(m)
        }
    }
    return {
        objects,
        setLights(st) {
            lamps.forEach((m, k) => {
                const on = st === 'go' || (typeof st === 'number' && k < st)
                m.emissive.set(st === 'go' ? '#2bff7a' : '#ff2a1c'); m.emissiveIntensity = on ? 3.2 : 0
                m.color.set(on ? '#000000' : '#3a2a2e')
            })
        },
    }
}
/** Board corners for a sail that is taller than wide: the atlas cell runs upwards. */
function vert(x: number, y: number, z: number, yaw: number, w: number, h: number): THREE.Vector3[] {
    const rx = -Math.cos(yaw), rz = Math.sin(yaw), L = (k: number, u: number) => new THREE.Vector3(x + rx * w / 2 * k, y + u, z + rz * w / 2 * k)
    return [L(1, 0), L(1, h), L(-1, h), L(-1, 0)]
}

/** Jump ramps: timber deck with painted arrows, coloured side panels, and the far edge of the gap. */
export function buildRamps(ps: Part[], accent: string, boxes: Boxes): THREE.Object3D | null {
    const g = new Geo({ position: 3, normal: 3, aR: 4 })
    for (const { t } of ps) for (const j of t.jumps) {
        const len = t.deltaS(j.startS, j.lipS), n = 12, P = new THREE.Vector3()
        let prev = -1
        for (let k = 0; k <= n; k++) {
            const s = j.startS + len * k / n, i = t.idxAt(s), u = k / n
            const hw = t.hw[i] + 0.9, base = g.n
            // true ramp height, sampled exactly so the lip is sharp
            const y0 = t.heightAtS(s) + 0.03
            const sl = t.rampSlope[i], l = Math.hypot(sl, 1)
            for (const x of [-hw, hw]) { at(t, s, x, 0, P); g.v(P.x, y0, P.z, -t.tx[i] * sl / l, 1 / l, -t.tz[i] * sl / l, x, len * u, hw, len) }
            // side skirts
            for (const x of [-hw, hw]) { at(t, s, x, 0, P); const sd = Math.sign(x); g.v(P.x, y0, P.z, t.rx[i] * sd, 0, t.rz[i] * sd, x, len * u, -1, len); g.v(P.x, y0 - j.height * u * u - 0.6, P.z, t.rx[i] * sd, 0, t.rz[i] * sd, x, len * u, -1, len) }
            if (prev >= 0) {
                g.quad(prev, prev + 1, base + 1, base)
                g.quad(prev + 3, prev + 2, base + 2, base + 3)
                g.quad(prev + 4, prev + 5, base + 5, base + 4)
            }
            prev = base
        }
        // back face below the lip
        const i = t.idxAt(j.lipS), hw = t.hw[i] + 0.9, b = g.n, y = t.heightAtS(j.lipS) + 0.03, drop = j.gap > 0 ? 14 : j.height + 0.6
        for (const [x, d] of [[-hw, 0], [hw, 0], [hw, drop], [-hw, drop]]) { at(t, j.lipS + 0.02, x, 0, P); g.v(P.x, y - d, P.z, t.tx[i], 0, t.tz[i], x, 0, -1, len) }
        g.quad(b, b + 3, b + 2, b + 1); g.quad(b, b + 1, b + 2, b + 3)
        if (j.gap > 0) {
            const e = t.idxAt(j.gapEnd + 1), h2 = t.hw[e] + 1.2, c = g.n, ye = t.py[e] - 0.02
            for (const [x, d] of [[-h2, 0], [h2, 0], [h2, 14], [-h2, 14]]) { at(t, j.gapEnd, x, 0, P); g.v(P.x, ye - d, P.z, -t.tx[e], 0, -t.tz[e], x, 0, -1, len) }
            g.quad(c, c + 1, c + 2, c + 3); g.quad(c, c + 3, c + 2, c + 1)
        }
        // marker posts left and right of the lip
        for (const sd of [-1, 1]) for (const q of [0, 1]) {
            const a = at(t, j.startS + (j.lipS - j.startS) * q, sd * (hw + 0.25), 0)
            for (let k = 0; k < 4; k++) boxes.box(a.x, a.y + 0.3 + k * 0.6, a.z, 0.22, 0.6, 0.22, t.yaw[i], k % 2 ? '#f6f3ec' : accent)
        }
    }
    if (g.empty) return null
    const o = new THREE.Mesh(g.build(), toonMaterial({
        name: 'ramp', polygonOffset: -2, glsl: {
            key: 'ramp', pars: 'varying vec4 vR;', parsVertex: 'attribute vec4 aR;', vertex: 'vR = aR;', uniforms: { uAcc: { value: new THREE.Color(accent) } }, parsFragment: 'uniform vec3 uAcc;',
            albedo: /* glsl */`
                float fs = max(fwidth(vR.y), 1e-4), fx = max(fwidth(vR.x), 1e-4);
                vec3 c = uAcc * 0.92;
                if (vR.z > 0.0) {
                    float pl = floor(vR.y / 0.55); c = vec3(0.50, 0.33, 0.20) * (0.90 + 0.18 * nrHash(vec2(pl, 3.0)));
                    c *= 1.0 - 0.45 * (1.0 - smoothstep(0.012, 0.012 + fs, abs(fract(vR.y / 0.55 + 0.5) - 0.5) * 0.55)) * min(1.0, 0.04 / fs);
                    // three big arrows pointing at the lip
                    float w = vR.z * 0.62, v = fract((vR.y - abs(vR.x) * 0.55 + 20.0 * vR.w) / vR.w * 3.0) * vR.w / 3.0, m = vR.w / 3.0;
                    float ar = smoothstep(0.0, fs * 1.5, v) * smoothstep(m * 0.5 + fs * 1.5, m * 0.5, v) * smoothstep(w + fx, w - fx, abs(vR.x));
                    c = mix(c, vec3(0.90, 0.88, 0.82), ar * 0.95);
                    c = mix(c, uAcc, smoothstep(vR.z - 0.42 - fx, vR.z - 0.42 + fx, abs(vR.x)));
                }
                diffuseColor.rgb = c;`,
        },
    }))
    o.castShadow = o.receiveShadow = true
    return o
}

/** Where a shortcut leaves the main road: striped crash cushion on the nose, big arrow boards, flags. */
export function buildForks(track: Track, signs: Signs, boxes: Boxes, paint: Decals) {
    for (const b of track.branches) {
        const t = b.track
        for (const end of [0, 1]) {
            // the first sample where both routes have their own barrier again = the nose
            let nose = -1, side = 0
            const step = end ? -1 : 1
            for (let i = Math.round((end ? b.bTo : b.bFrom) / t.ds); i > 0 && i < t.n; i += step) {
                const pr = track.project(t.px[i], t.pz[i], -1)
                const sd = pr.lat > 0 ? 1 : -1
                const open = sd > 0 ? t.openL[i] : t.openR[i]
                if (Math.abs(pr.lat) > track.hw[pr.idx] && !open) { nose = i; side = sd; break }
            }
            if (nose < 0) continue
            const w = side > 0 ? t.wallL[nose] : t.wallR[nose], yaw = t.yaw[nose]
            const p = at(t, nose * t.ds, -side * (w + 0.5), 0)
            for (let k = 0; k < 5; k++) boxes.box(p.x, p.y + 0.15 + k * 0.26, p.z, 1.3, 0.26, 1.3, yaw, k % 2 ? '#17181f' : '#ffc929')
            if (end === 0) {
                // paint that pulls the eye over: lettering and arrows in the lane that leaves, a yellow lane into the shortcut
                const lane = (s: number) => side * track.halfWidthAt(s) * 0.55
                for (const [d, cell, w, h] of [[78, 'shortcut', 3.0, 5.5], [58, side > 0 ? 'arrowR' : 'arrowL', 1.4, 6], [40, side > 0 ? 'arrowR' : 'arrowL', 1.4, 6], [22, side > 0 ? 'arrowR' : 'arrowL', 1.4, 6]] as const) {
                    const s = b.mainFrom - d
                    if (!track.closed && s < track.startS + 20) continue
                    paint.add(track, Decal.Atlas, s, s + h, lane(s) - w, lane(s) + w, '#ffc929', cell)
                }
                const s0 = nose * t.ds, s1 = Math.min(b.bTo - 10, s0 + 46)
                for (const e of [-1, 1]) { const o = e * (t.hw[nose] - 0.45); paint.add(t, Decal.Dashes, s0 - 14, s1, o - 0.14, o + 0.14, '#ffc929') }
                // tall feather flags on both sides of the mouth
                for (const [q, e] of [[nose, -side], [nose + 4, side], [nose + 10, -side], [nose + 14, side]] as const) {
                    const w1 = e < 0 ? t.wallL[q] : t.wallR[q], f = at(t, q * t.ds, e * (w1 + 1.1), 0)
                    boxes.box(f.x, f.y + 2.5, f.z, 0.07, 5.0, 0.07, t.yaw[q], '#e8e6df')
                    boxes.box(f.x + Math.cos(t.yaw[q]) * 0.45, f.y + 3.5, f.z - Math.sin(t.yaw[q]) * 0.45, 0.85, 2.9, 0.03, t.yaw[q], '#ffc929')
                    boxes.box(f.x + Math.cos(t.yaw[q]) * 0.45, f.y + 2.3, f.z - Math.sin(t.yaw[q]) * 0.45, 0.86, 0.5, 0.032, t.yaw[q], '#17181f')
                }
                signs.board(p.x + Math.sin(yaw) * 0.75, p.y + 1.55, p.z + Math.cos(yaw) * 0.75, yaw + Math.PI, 5, 1.25, 'shortcut', '#ffc929', '#17181f', '#ff4b1f')
                signs.board(p.x + Math.sin(yaw) * 0.75, p.y + 2.9, p.z + Math.cos(yaw) * 0.75, yaw + Math.PI, 1.7, 1.7, side > 0 ? 'chevR' : 'chevL', '#17181f', '#ffc929', '#ff4b1f')
                boxes.box(p.x, p.y + 3.1, p.z, 5.2, 3.2, 0.12, yaw, '#2a2d38')
                for (const d of [-2.2, 2.2]) { const q = new THREE.Vector3(p.x + Math.cos(yaw) * d, p.y + 1.4, p.z - Math.sin(yaw) * d); boxes.box(q.x, q.y, q.z, 0.14, 3.2, 0.14, yaw, '#8d939e') }
            }
        }
    }
}
