// Everything that lines the road: concrete walls with sponsor boards, guard rails, chain-link fence, tyre walls, kerbs,
// sidewalks, arrow boards and brake markers.
import * as THREE from 'three'
import { toonMaterial, softBlend } from '../look'
import { EDGE, type Track } from '../track'
import type { TrackIndex } from './trackIndex'
import { at, Geo, isJetty, type Part } from './geo'
import { BRANDS, SIGN_GLSL, signUv } from './signs'
import { CURB, SIDEWALK, SIDEWALK_START, type RoadStyle } from './style'

const HALF_OPEN = (t: Track, side: number, i: number) => (side < 0 ? t.openL[i] : t.openR[i]) === 1 || t.gap[i] === 1
const wallOf = (t: Track, side: number, i: number) => side < 0 ? t.wallL[i] : t.wallR[i]
const edgeOf = (t: Track, side: number, i: number) => side < 0 ? t.edgeL[i] : t.edgeR[i]

/** Calls f with every unbroken run of samples where `side` has edge type `type`. */
function runs(p: Part, side: number, type: number, f: (a: number, b: number) => void) {
    let a = -1
    for (let i = p.i0; i <= p.i1 + 1; i++) {
        const on = i <= p.i1 && edgeOf(p.t, side, i) === type && !HALF_OPEN(p.t, side, i)
        if (on && a < 0) a = i
        if (!on && a >= 0) { if (i - 1 > a) f(a, i - 1); a = -1 }
    }
}

/** Extrudes a cross-section [outward distance, height] along the barrier line. aBar = s, height, along section, side. */
function extrude(g: Geo, p: Part, side: number, a: number, b: number, prof: [number, number][], double = false) {
    const t = p.t
    for (let k = 0; k < prof.length - 1; k++) {
        const [d0, h0] = prof[k], [d1, h1] = prof[k + 1]
        const len = Math.hypot(d1 - d0, h1 - h0) || 1
        // outward normal of the segment in (distance, height); facing the road for a profile listed road side first
        const nd = -(h1 - h0) / len, nh = (d1 - d0) / len
        let prev = -1
        for (let i = a; i <= b; i++) {
            const w = wallOf(t, side, i), rx = t.rx[i] * side, rz = t.rz[i] * side, s = i * t.ds, y = t.py[i]
            const base = g.n
            g.v(t.px[i] + rx * (w + d0), y + h0, t.pz[i] + rz * (w + d0), rx * nd, nh, rz * nd, s, h0, d0, side)
            g.v(t.px[i] + rx * (w + d1), y + h1, t.pz[i] + rz * (w + d1), rx * nd, nh, rz * nd, s, h1, d1, side)
            if (prev >= 0) {
                if (side > 0) g.quad(prev, base, base + 1, prev + 1); else g.quad(prev + 1, base + 1, base, prev)
                if (double) { if (side > 0) g.quad(prev + 1, base + 1, base, prev); else g.quad(prev, base, base + 1, prev + 1) }
            }
            prev = base
        }
    }
    // end caps for closed profiles
    for (const i of [a, b]) {
        const w = wallOf(t, side, i), rx = t.rx[i] * side, rz = t.rz[i] * side, s = i * t.ds, f = i === a ? -1 : 1
        const c = g.n
        for (const [d, h] of prof) g.v(t.px[i] + rx * (w + d), t.py[i] + h, t.pz[i] + rz * (w + d), t.tx[i] * f, 0, t.tz[i] * f, s, h, d, side)
        for (let k = 1; k < prof.length - 1; k++) { g.tri(c, c + k, c + k + 1); g.tri(c, c + k + 1, c + k) }
    }
}
const barGeo = () => new Geo({ position: 3, normal: 3, aBar: 4 })

const JERSEY: [number, number][] = [[0, -0.3], [0, 0.10], [0.14, 0.32], [0.22, 0.98], [0.42, 0.98], [0.50, 0.32], [0.62, 0.10], [0.62, -0.5]]

export interface EdgeBuild { objects: THREE.Object3D[], update: ((t: number) => void)[] }

/** One painted quad on a sign: centre, right vector, up vector (half sizes included). */
export class Signs {
    private g = new Geo({ position: 3, normal: 3, uv: 2, aBg: 3, aFg: 3, aAc: 3 })
    private c = [new THREE.Color(), new THREE.Color(), new THREE.Color()]
    constructor(private signs: THREE.Texture) {}
    get empty() { return this.g.empty }
    /** corners: bottom-left, bottom-right, top-right, top-left as seen from the front */
    quad(p: THREE.Vector3[], cell: string, bg: string, fg: string, accent: string, crop: [number, number, number, number] = [0, 0, 1, 1]) {
        const n = _a.subVectors(p[1], p[0]).cross(_b.subVectors(p[3], p[0])).normalize()
        const u = signUv(cell), [A, B, C] = this.c
        A.set(bg); B.set(fg); C.set(accent)
        const uv: [number, number][] = [[crop[0], crop[1]], [crop[2], crop[1]], [crop[2], crop[3]], [crop[0], crop[3]]]
        const base = this.g.n
        p.forEach((q, i) => this.g.v(q.x, q.y, q.z, n.x, n.y, n.z, u[0] + (u[2] - u[0]) * uv[i][0], u[1] + (u[3] - u[1]) * uv[i][1], A.r, A.g, A.b, B.r, B.g, B.b, C.r, C.g, C.b))
        this.g.quad(base, base + 1, base + 2, base + 3)
    }
    /** Upright board: centre bottom, heading it faces (yaw: facing direction = (-sin, -cos)), size. */
    board(x: number, y: number, z: number, yaw: number, w: number, h: number, cell: string, bg: string, fg: string, accent: string) {
        const rx = -Math.cos(yaw), rz = Math.sin(yaw)     // right as seen by the reader
        const L = (k: number, up: number) => new THREE.Vector3(x + rx * w / 2 * k, y + up, z + rz * w / 2 * k)
        this.quad([L(-1, 0), L(1, 0), L(1, h), L(-1, h)], cell, bg, fg, accent)
    }
    build(night: number): THREE.Mesh {
        const m = toonMaterial({
            ink: 0.4, name: 'signs', polygonOffset: -1,
            glsl: {
                key: 'signs', uniforms: { uSigns: { value: this.signs }, uGlowS: { value: 0.10 * night } }, pars: 'varying vec2 vSg; varying vec3 vBg, vFg, vAc;',
                parsVertex: 'attribute vec3 aBg, aFg, aAc;', parsFragment: SIGN_GLSL + 'uniform float uGlowS;', vertex: 'vSg = uv; vBg = aBg; vFg = aFg; vAc = aAc;',
                albedo: 'vec2 sg = signAt(vSg); diffuseColor.rgb = mix(mix(vBg, vAc, sg.y), vFg, sg.x);', emissive: 'totalEmissiveRadiance += diffuseColor.rgb * uGlowS;',
            },
        })
        const o = new THREE.Mesh(this.g.build(), m)
        o.receiveShadow = true
        return o
    }
}
const _a = new THREE.Vector3(), _b = new THREE.Vector3()

/** Boxes (posts, plates, trusses) merged into one mesh with vertex colours. */
export class Boxes {
    private g = new Geo({ position: 3, normal: 3, color: 3 })
    private c = new THREE.Color()
    private m = new THREE.Matrix4()
    private v = new THREE.Vector3()
    private nrm = new THREE.Vector3()
    get empty() { return this.g.empty }
    /** centre, size, yaw (and optional full matrix) */
    box(x: number, y: number, z: number, sx: number, sy: number, sz: number, yaw: number, color: string, tilt = 0) {
        this.m.makeRotationFromEuler(new THREE.Euler(tilt, yaw, 0, 'YXZ')).setPosition(x, y, z)
        this.c.set(color)
        for (let f = 0; f < 6; f++) {
            const ax = f >> 1, sg = f & 1 ? 1 : -1, u = (ax + 1) % 3, w = (ax + 2) % 3, base = this.g.n
            const n = [0, 0, 0]; n[ax] = sg
            this.nrm.set(n[0], n[1], n[2]).transformDirection(this.m)
            for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
                const p = [0, 0, 0]; p[ax] = sg; p[u] = a * sg; p[w] = b
                this.v.set(p[0] * sx / 2, p[1] * sy / 2, p[2] * sz / 2).applyMatrix4(this.m)
                this.g.v(this.v.x, this.v.y, this.v.z, this.nrm.x, this.nrm.y, this.nrm.z, this.c.r, this.c.g, this.c.b)
            }
            this.g.quad(base, base + 1, base + 2, base + 3)
        }
    }
    /** Beam between two points. */
    beam(a: THREE.Vector3, b: THREE.Vector3, w: number, color: string) {
        const d = _a.subVectors(b, a), len = d.length()
        const yaw = Math.atan2(d.x, d.z), pitch = -Math.asin(d.y / len)
        this.box((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2, w, w, len, yaw, color, pitch)
    }
    build(ink = 1): THREE.Mesh {
        const o = new THREE.Mesh(this.g.build(), toonMaterial({ vertexColors: true, ink, name: 'boxes' }))
        o.castShadow = o.receiveShadow = true
        return o
    }
}

export function buildBarriers(ps: Part[], st: RoadStyle, index: TrackIndex, signTex: THREE.Texture, quality: 'low' | 'high', night: number, rnd: () => number): THREE.Object3D[] {
    const out: THREE.Object3D[] = []
    const conc = barGeo(), rail = barGeo(), mesh = barGeo(), foot = barGeo(), belt = barGeo(), core = barGeo(), logs = barGeo()
    const posts = new Boxes(), signs = new Signs(signTex)
    const tyres: THREE.Matrix4[] = []
    const refl: THREE.Matrix4[] = []
    const P = new THREE.Vector3(), M = new THREE.Matrix4()
    let brandAt = Math.floor(rnd() * st.brands.length)

    for (const p of ps) for (const side of [-1, 1]) {
        const t = p.t, L = t.ds, timber = st.timber || isJetty(p)
        const pos = (i: number, d: number, h: number) => P.set(t.px[i] + t.rx[i] * side * (wallOf(t, side, i) + d), t.py[i] + h, t.pz[i] + t.rz[i] * side * (wallOf(t, side, i) + d)).clone()
        // ---- concrete with boards
        runs(p, side, EDGE.wall, (a, b) => {
            extrude(conc, p, side, a, b, JERSEY)
            // boards in groups of the same sponsor on the straighter parts
            const step = 2, group = 5
            for (let i = a + 3; i + step * group < b - 2;) {
                const brand = BRANDS[st.brands[brandAt++ % st.brands.length]]
                for (let k = 0; k < group; k++, i += step) {
                    const q = (j: number, h: number) => pos(j, 0.14 + (h - 0.32) / 0.66 * 0.08 - 0.012, h)
                    const m = i + 1
                    // two quads so boards bend with the wall
                    const c0 = side < 0 ? [q(i, 0.36), q(m, 0.36), q(m, 0.88), q(i, 0.88)] : [q(i + step, 0.36), q(m, 0.36), q(m, 0.88), q(i + step, 0.88)]
                    const c1 = side < 0 ? [q(m, 0.36), q(i + step, 0.36), q(i + step, 0.88), q(m, 0.88)] : [q(m, 0.36), q(i, 0.36), q(i, 0.88), q(m, 0.88)]
                    signs.quad(c0, brand.cell, brand.bg, brand.fg, brand.accent, [0, 0, 0.5, 1]); signs.quad(c1, brand.cell, brand.bg, brand.fg, brand.accent, [0.5, 0, 1, 1])
                }
                i += Math.round((8 + rnd() * 18) / L)
            }
        })
        // ---- guard rail: W beam on posts
        runs(p, side, EDGE.rail, (a, b) => {
            const beam = (h: number): [number, number][] => [[0.07, h - 0.17], [0.0, h - 0.11], [0.0, h - 0.07], [0.06, h - 0.01], [0.06, h + 0.01], [0.0, h + 0.07], [0.0, h + 0.11], [0.07, h + 0.17]]
            if (timber) {
                for (const h of [0.42, 0.84]) extrude(logs, p, side, a, b, [[0.04, h - 0.15], [-0.02, h - 0.07], [-0.02, h + 0.05], [0.05, h + 0.13], [0.16, h + 0.13], [0.22, h], [0.16, h - 0.15], [0.04, h - 0.15]])
                for (let i = a; i <= b; i += 2) { const q = pos(i, 0.32, 0.45); posts.box(q.x, q.y, q.z, 0.24, 1.3, 0.22, t.yaw[i], '#6b4c38') }
            } else {
                extrude(rail, p, side, a, b, beam(0.62), true)
                for (let i = a; i <= b; i += 2) { const q = pos(i, 0.16, 0.38); posts.box(q.x, q.y, q.z, 0.13, 0.98, 0.10, t.yaw[i], '#8d939e') }
            }
            for (let i = a; i <= b; i += 4) { const q = pos(i, 0.05, 0.86); refl.push(new THREE.Matrix4().makeRotationY(t.yaw[i]).setPosition(q)) }
            // buried ends
            if (!timber) for (const i of [a, b]) { const q = pos(i, 0.05, 0.62); posts.box(q.x, q.y, q.z, 0.16, 0.42, 0.30, t.yaw[i], '#f4b52c') }
        })
        // ---- chain-link fence on a concrete foot
        runs(p, side, EDGE.fence, (a, b) => {
            extrude(foot, p, side, a, b, [[0, -0.3], [0, 0.50], [0.05, 0.56], [0.29, 0.56], [0.34, 0.50], [0.34, -0.5]])
            extrude(mesh, p, side, a, b, [[0.17, 0.56], [0.17, 2.75]], false)
            const tube = '#8f98a6'
            for (let i = a; i <= b; i += 2) { const q = pos(i, 0.17, 1.65); posts.box(q.x, q.y, q.z, 0.075, 2.25, 0.075, t.yaw[i], tube) }
            for (let i = a; i < b; i++) posts.beam(pos(i, 0.17, 2.76), pos(i + 1, 0.17, 2.76), 0.06, tube)
        })
        // ---- tyre walls, also behind gravel run-offs
        for (const type of [EDGE.tyres, EDGE.open]) runs(p, side, type, (a, b) => {
            const s0 = a * L, s1 = b * L, W = 0.66
            const n = Math.floor((s1 - s0) / W)
            for (let k = 0; k <= n; k++) {
                const s = s0 + k * W, i = Math.min(t.n, Math.round(s / L))
                at(t, s, side * (wallOf(t, side, i) + 0.36), 0, P)
                M.makeRotationY(k * 2.4).setPosition(P)
                // colour bands of six stacks travel in the matrix' unused slot
                M.elements[3] = 0; tyres.push(M.clone()); tyres[tyres.length - 1].elements[7] = Math.floor(k / 5) % 3
            }
            extrude(belt, p, side, a, b, [[0.02, 0.24], [0.0, 0.26], [0.0, 0.62], [0.02, 0.64]])
            // dark core: closes the gaps between the stacks and throws the shadow for all of them
            extrude(core, p, side, a, b, [[0.14, -0.2], [0.14, 0.86], [0.58, 0.86], [0.58, -0.2]])
        })
    }

    const wallC = { uWall: { value: new THREE.Color(st.wall) }, uStripe: { value: new THREE.Color(st.wallStripe) }, uKA: { value: new THREE.Color(st.kerbA) }, uKB: { value: new THREE.Color(st.kerbB) } }
    const BAR_V = { pars: 'varying vec4 vBar;', parsVertex: 'attribute vec4 aBar;', vertex: 'vBar = aBar;' }
    const add = (g: Geo, m: THREE.Material, cast = true) => { if (g.empty) return; const o = new THREE.Mesh(g.build(), m); o.castShadow = cast; o.receiveShadow = true; out.push(o); return o }
    const concGlsl = {
        ...BAR_V, key: 'concrete', uniforms: wallC, parsFragment: 'uniform vec3 uWall, uStripe, uKA, uKB;',
        albedo: /* glsl */`
            float s = vBar.x, h = vBar.y, fs = max(fwidth(s), 1e-4), fh = max(fwidth(h), 1e-4);
            float seg = floor(s / 4.0), x = fract(s / 4.0) * 4.0;
            vec3 c = uWall * (0.95 + 0.07 * nrHash(vec2(seg, vBar.w)));
            // painted top edge, scuffs at tyre height, dark joints
            c = mix(c, uStripe, smoothstep(0.90 - fh, 0.90 + fh, h) * step(h, 1.5) * 0.92);
            float sc = nrNoise(vec2(s * 0.55, h * 9.0)) * 0.6 + nrNoise(vec2(s * 2.1, h * 30.0)) * 0.4;
            c *= 1.0 - 0.28 * smoothstep(0.60, 0.66, sc) * (1.0 - smoothstep(0.22, 0.50, h)) * (1.0 - smoothstep(0.2, 0.9, fs));
            c *= 1.0 - 0.16 * smoothstep(0.16, 0.02, h);
            float j = min(x, 4.0 - x);
            c *= 1.0 - 0.45 * (1.0 - smoothstep(0.03, 0.03 + fs, j)) * min(1.0, 0.09 / fs);
            diffuseColor.rgb = c;`,
    }
    add(conc, toonMaterial({ name: 'concrete', glsl: concGlsl }))
    add(foot, toonMaterial({ name: 'fence-foot', glsl: { ...concGlsl, key: 'concfoot', albedo: concGlsl.albedo.replace('smoothstep(0.90 - fh, 0.90 + fh, h) * step(h, 1.5) * 0.92', 'smoothstep(0.47 - fh, 0.47 + fh, h) * step(h, 1.5) * (0.4 + 0.6 * step(0.5, fract(s / 8.0)))') } }))
    add(rail, toonMaterial({
        name: 'rail', gloss: 0.5, glossSize: 0.3,
        glsl: { ...BAR_V, key: 'rail', albedo: /* glsl */`
            float s = vBar.x, fs = max(fwidth(s), 1e-4), x = fract(s / 4.0) * 4.0;
            vec3 c = vec3(0.60, 0.64, 0.70) * (0.97 + 0.05 * nrHash(vec2(floor(s / 4.0), vBar.w)));
            c *= 1.0 - 0.14 * step(0.03, vBar.z);
            float sm = nrNoise(vec2(s * 0.35, vBar.y * 14.0)); c = mix(c, vec3(0.42, 0.30, 0.24), 0.45 * smoothstep(0.80, 0.84, sm) * (1.0 - smoothstep(0.2, 1.0, fs)));
            c *= 1.0 - 0.35 * (1.0 - smoothstep(0.02, 0.02 + fs, min(x, 4.0 - x))) * min(1.0, 0.06 / fs);
            diffuseColor.rgb = c;` },
    }))
    add(logs, toonMaterial({
        name: 'logs', glsl: { ...BAR_V, key: 'logs', albedo: /* glsl */`
            // split logs of 4 m, pale where they were cut, darker in the joints
            float s = vBar.x, fs = max(fwidth(s), 1e-4), x = fract(s / 4.0) * 4.0, id = nrHash(vec2(floor(s / 4.0), vBar.w + floor(vBar.y * 2.0)));
            vec3 c = mix(vec3(0.33, 0.185, 0.105), vec3(0.43, 0.27, 0.16), id);
            c *= 1.0 - 0.16 * step(0.58, nrNoise(vec2(s * 0.5, vBar.y * 26.0 + vBar.z * 20.0))) * (1.0 - smoothstep(0.2, 1.0, fs));
            c *= 1.0 - 0.5 * (1.0 - smoothstep(0.04, 0.04 + fs, min(x, 4.0 - x))) * min(1.0, 0.1 / fs);
            diffuseColor.rgb = c;` },
    }))
    const net = add(mesh, softBlend(toonMaterial({
        name: 'net', side: THREE.DoubleSide, transparent: true, ink: 0,
        glsl: { ...BAR_V, key: 'net', albedo: /* glsl */`
            // diamond mesh; far away it turns into an even veil instead of shimmering
            vec2 q = vec2(vBar.x + vBar.y, vBar.x - vBar.y) / 0.125; vec2 f = max(fwidth(q), vec2(1e-4));
            vec2 d = abs(fract(q) - 0.5);
            vec2 l = clamp((d - (0.5 - 0.055)) / f + 0.5, 0.0, 1.0); float a = max(l.x, l.y);
            a = mix(a, 0.20, smoothstep(0.35, 0.9, max(f.x, f.y)));
            diffuseColor = vec4(0.60, 0.65, 0.72, a * 0.9);` },
    })), false)
    if (net) net.renderOrder = 5
    add(belt, toonMaterial({ name: 'belt', glsl: { ...BAR_V, key: 'belt', uniforms: wallC, parsFragment: 'uniform vec3 uWall, uStripe, uKA, uKB;', albedo: /* glsl */`
        float s = vBar.x, fs = max(fwidth(s), 1e-4); float k = clamp((abs(fract(s / 6.0) - 0.5) - 0.25) * 6.0 / fs + 0.5, 0.0, 1.0); diffuseColor.rgb = mix(uKA, uKB, k);` } }), false)
    add(core, toonMaterial({ name: 'tyre-core', color: '#262833', ink: 0 }))
    if (tyres.length) out.push(...tyreWalls(tyres, quality))
    if (!posts.empty) out.push(posts.build(0.7))
    if (refl.length) {
        const g = new THREE.BoxGeometry(0.03, 0.12, 0.09)
        const m = new THREE.InstancedMesh(g, toonMaterial({ color: '#ffb03a', emissive: '#ff9a2a', emissiveIntensity: 0.15 + 0.75 * night, ink: 0 }), refl.length)
        refl.forEach((x, i) => m.setMatrixAt(i, x)); m.computeBoundingSphere()
        out.push(m)
    }
    buildCorners(ps, st, index, signs, posts)
    if (!signs.empty) out.push(signs.build(night))
    return out
}

/** Stacks of four tyres, instanced in groups so far ones are culled. */
function tyreWalls(ms: THREE.Matrix4[], quality: 'low' | 'high'): THREE.Object3D[] {
    const g = new Geo({ position: 3, normal: 3, aTy: 2 })
    const R = quality === 'high' ? 10 : 7
    // profile of one tyre: outside bulge, shoulder, hole
    const prof: [number, number][] = [[0.285, 0.005], [0.335, 0.115], [0.285, 0.225]]
    for (let k = 0; k < 4; k++) for (let j = 0; j < R; j++) {
        const a0 = j / R * 6.28318, a1 = (j + 1) / R * 6.28318
        for (let q = 0; q < prof.length - 1; q++) {
            const [r0, h0] = prof[q], [r1, h1] = prof[q + 1], b = g.n, nr = h1 - h0, nh = r0 - r1, l = Math.hypot(nr, nh)
            for (const [a, r, h] of [[a0, r0, h0], [a1, r0, h0], [a1, r1, h1], [a0, r1, h1]]) g.v(Math.cos(a) * r, h + k * 0.23, Math.sin(a) * r, Math.cos(a) * nr / l, nh / l, Math.sin(a) * nr / l, k, 0)
            g.quad(b, b + 3, b + 2, b + 1)
        }
        if (k === 3) {
            const b = g.n
            for (const [a, r, h] of [[a0, 0.29, 0.22], [a1, 0.29, 0.22], [a1, 0.17, 0.20], [a0, 0.17, 0.20]]) g.v(Math.cos(a) * r, h + k * 0.23, Math.sin(a) * r, 0, 1, 0, k, 0)
            g.quad(b, b + 3, b + 2, b + 1)
        }
    }
    const geo = g.build()
    const mat = toonMaterial({
        name: 'tyres', glsl: {
            key: 'tyres', pars: 'varying vec2 vTy;', parsVertex: 'attribute vec2 aTy; attribute float iBand;', vertex: 'vTy = vec2(aTy.x, iBand);',
            albedo: /* glsl */`
                vec3 rub = vec3(0.030, 0.032, 0.042);
                vec3 band = vTy.y < 0.5 ? vec3(0.62, 0.05, 0.035) : vTy.y < 1.5 ? vec3(0.80, 0.78, 0.72) : rub;
                diffuseColor.rgb = (vTy.x > 1.5 && vTy.x < 3.5) || vTy.y > 1.5 ? mix(rub, band, 0.92) : rub;`,
        },
    })
    const out: THREE.Object3D[] = [], G = 90
    for (let a = 0; a < ms.length; a += G) {
        const part = ms.slice(a, a + G), gi = new THREE.InstancedBufferGeometry()
        gi.index = geo.index
        for (const k in geo.attributes) gi.setAttribute(k, geo.attributes[k])
        gi.setAttribute('iBand', new THREE.InstancedBufferAttribute(new Float32Array(part.map(m => m.elements[7])), 1))
        const im = new THREE.InstancedMesh(gi, mat, part.length)
        part.forEach((m, i) => { m.elements[7] = 0; im.setMatrixAt(i, m) })
        gi.boundingSphere = geo.boundingSphere
        im.computeBoundingSphere()
        im.receiveShadow = true
        out.push(im)
    }
    return out
}

/** Arrow boards on the outside of sharp corners, brake markers before them, and a warning sign. */
function buildCorners(ps: Part[], st: RoadStyle, index: TrackIndex, signs: Signs, posts: Boxes) {
    for (const p of ps) {
        const t = p.t, L = t.ds
        for (let i = p.i0; i <= p.i1; i++) {
            const c = t.curv[i]
            if (Math.abs(c) < 1 / 75) continue
            // extent of this corner
            const sg = Math.sign(c); let j = i, peak = 0, turn = 0
            while (j <= p.i1 && t.curv[j] * sg > 1 / 130) { peak = Math.max(peak, Math.abs(t.curv[j])); turn += Math.abs(t.curv[j]) * L; j++ }
            if (turn > 0.55 && peak > 1 / 62) {
                const side = sg > 0 ? 1 : -1     // curv + = left turn, so the outside is on the right
                const cell = sg > 0 ? 'chevL' : 'chevR'
                const n = Math.min(9, Math.max(3, Math.round((j - i) * L / 9))), a = i + (j - i) * 0.12, b = i + (j - i) * 0.95
                for (let k = 0; k < n; k++) {
                    const q = Math.round(a + (b - a) * k / (n - 1))
                    if (q > p.i1 || HALF_OPEN(t, side, q)) continue
                    const wall = wallOf(t, side, q), open = edgeOf(t, side, q) === EDGE.fence ? 0.5 : 0.9
                    const x = t.px[q] + t.rx[q] * side * (wall + open), z = t.pz[q] + t.rz[q] * side * (wall + open)
                    const near = index.nearest(x, z, 40)
                    if (near.t && near.dist < near.wall + 0.3) continue
                    const lift = edgeOf(t, side, q) === EDGE.fence ? 1.15 : 1.05
                    // face the driver: against his heading, turned a little towards the road
                    const yaw = t.yaw[q] + Math.PI + side * 0.42
                    signs.board(x, t.py[q] + lift, z, yaw, 1.5, 1.5, cell, st.kind === 'circuit' ? '#d8262c' : '#ffc929', st.kind === 'circuit' ? '#ffffff' : '#17181f', '#ffffff')
                    const bx = x + Math.sin(yaw) * 0.05, bz = z + Math.cos(yaw) * 0.05
                    posts.box(bx, t.py[q] + lift + 0.75, bz, 1.6, 1.6, 0.06, yaw, '#3c414d')
                    posts.box(bx + Math.sin(yaw) * 0.06, t.py[q] + lift * 0.5, bz + Math.cos(yaw) * 0.06, 0.09, lift + 0.3, 0.09, yaw, '#8d939e')
                }
                if (!p.branch && peak > 1 / 45) {
                    for (const [d, cellN] of [[50, 'd50'], [100, 'd100'], [150, 'd150']] as const) {
                        const s = i * L - d
                        if (!t.closed && s < t.startS + 40) continue
                        const q = t.idxAt(s)
                        if (Math.abs(t.curv[q]) > 1 / 90 || HALF_OPEN(t, side, q)) continue
                        const w = wallOf(t, side, q) + (edgeOf(t, side, q) === EDGE.fence ? 0.6 : 0.95), x = t.px[q] + t.rx[q] * side * w, z = t.pz[q] + t.rz[q] * side * w, yaw = t.yaw[q] + Math.PI
                        if (st.kind !== 'circuit' && d !== 100) continue
                        const y = t.py[q] + 1.15
                        if (st.kind === 'circuit') signs.board(x, y, z, yaw, 0.8, 0.8, cellN, '#f6f3ec', '#17181f', '#d8262c')
                        else signs.board(x, y, z, yaw, 1.5, 1.5, 'curve', '#8d939e', '#17181f', '#ffc929')
                        posts.box(x + Math.sin(yaw) * 0.06, y - 0.2, z + Math.cos(yaw) * 0.06, 0.09, 1.9, 0.09, yaw, '#8d939e')
                    }
                }
            }
            i = j
        }
    }
}

/** Painted kerbs, slightly raised, on the inside of corners and at their exit. */
export function buildKerbs(ps: Part[], st: RoadStyle): THREE.Object3D | null {
    if (!st.kerbs) return null
    const g = barGeo()
    for (const { t, i0, i1 } of ps) for (const side of [-1, 1]) {
        const want: boolean[] = []
        for (let i = i0; i <= i1; i++) {
            const c = t.curv[i], inside = side < 0 ? c > 1 / 150 : c < -1 / 150
            // exit kerb: outside, shortly after the corner
            const e = t.curv[t.wrapIdx(i - 9)], exit = side < 0 ? e < -1 / 110 && c > e * 0.75 : e > 1 / 110 && c < e * 0.75
            want.push((inside || exit) && !HALF_OPEN(t, side, i))
        }
        let prev = -1
        for (let i = i0; i <= i1; i++) {
            const k = i - i0, on = want[k] || want[k - 1] || want[k + 1]
            if (!on) { prev = -1; continue }
            const h = want[k] && want[k - 1] !== false && want[k + 1] !== false ? 1 : 0.05
            const hw = t.hw[i], w = Math.min(1.05, wallOf(t, side, i) - hw - 0.05), base = g.n
            const prof: [number, number, number, number][] = [[-0.12, 0.004, 0.2, 1], [w * 0.45, 0.055 * h, 0, 1], [w * 0.8, 0.085 * h, 0, 1], [w, 0.0, -0.9, 0.4]]
            for (const [d, y, nd, ny] of prof) g.v(t.px[i] + t.rx[i] * side * (hw + d), t.py[i] + y + 0.006, t.pz[i] + t.rz[i] * side * (hw + d), t.rx[i] * side * -nd, ny, t.rz[i] * side * -nd, i * t.ds, y, d, side)
            if (prev >= 0) for (let q = 0; q < prof.length - 1; q++) { if (side > 0) g.quad(prev + q, prev + q + 1, base + q + 1, base + q); else g.quad(prev + q + 1, prev + q, base + q, base + q + 1) }
            prev = base
        }
    }
    if (g.empty) return null
    const m = toonMaterial({
        name: 'kerb', ink: 0, polygonOffset: -1, glsl: {
            key: 'kerb', pars: 'varying vec4 vBar;', parsVertex: 'attribute vec4 aBar;', vertex: 'vBar = aBar;', uniforms: { uKA: { value: new THREE.Color(st.kerbA) }, uKB: { value: new THREE.Color(st.kerbB) } }, parsFragment: 'uniform vec3 uKA, uKB;',
            albedo: 'float fs = max(fwidth(vBar.x), 1e-4); float k = clamp((abs(fract(vBar.x / 2.4) - 0.5) - 0.25) * 2.4 / fs + 0.5, 0.0, 1.0); k = mix(k, 0.5, smoothstep(1.2, 3.0, fs)); diffuseColor.rgb = mix(uKA, uKB, k) * (1.0 - 0.10 * nrNoise(vWorld.xz * vec2(1.3)));',
        },
    })
    const o = new THREE.Mesh(g.build(), m)
    o.receiveShadow = true
    return o
}

/** Raised sidewalk with a curb stone behind city barriers. Leaves out everything that would cross another road. */
export function buildSidewalks(ps: Part[], st: RoadStyle, index: TrackIndex): THREE.Object3D | null {
    if (!st.sidewalk) return null
    const g = barGeo()
    const prof: [number, number, number, number][] = [[0, -0.2, -1, 0], [0, CURB, -1, 0], [0, CURB, 0, 1], [0.32, CURB, 0, 1], [SIDEWALK, CURB, 0, 1], [SIDEWALK, CURB, 1, 0], [SIDEWALK, -0.4, 1, 0]]
    for (const p of ps) for (const side of [-1, 1]) {
        const t = p.t
        let prev = -1
        for (let i = p.i0; i <= p.i1; i++) {
            const w0 = wallOf(t, side, i) + SIDEWALK_START
            let ok = !HALF_OPEN(t, side, i)
            // no fold-over on the inside of tight corners, no slab across another road
            const c = t.curv[i] * -side
            if (c > 0 && 1 / Math.max(1e-4, c) < w0 + SIDEWALK + 1) ok = false
            for (const d of [0.5, SIDEWALK]) {
                const x = t.px[i] + t.rx[i] * side * (w0 + d), z = t.pz[i] + t.rz[i] * side * (w0 + d), n = index.nearest(x, z, 60)
                if (n.t && n.dist < n.wall + 0.45) ok = false
                if (index.sideAt(x, z, 1.0)) ok = false
            }
            if (!ok) { prev = -1; continue }
            const base = g.n
            for (const [d, y, nd, ny] of prof) g.v(t.px[i] + t.rx[i] * side * (w0 + d), t.py[i] + y, t.pz[i] + t.rz[i] * side * (w0 + d), t.rx[i] * side * nd, ny, t.rz[i] * side * nd, i * t.ds, y, d, side)
            if (prev >= 0) for (const q of [0, 2, 3, 5]) { if (side > 0) g.quad(prev + q, prev + q + 1, base + q + 1, base + q); else g.quad(prev + q + 1, prev + q, base + q, base + q + 1) }
            prev = base
        }
    }
    if (g.empty) return null
    const o = new THREE.Mesh(g.build(), sidewalkMaterial(st))
    o.receiveShadow = true
    return o
}

export function sidewalkMaterial(st: RoadStyle): THREE.Material {
    return toonMaterial({
        name: 'sidewalk', ink: 0.25, glsl: {
            key: 'sidewalk', pars: 'varying vec4 vBar;', parsVertex: 'attribute vec4 aBar;', vertex: 'vBar = aBar;', uniforms: { uC: { value: new THREE.Color(st.verge) } }, parsFragment: 'uniform vec3 uC;',
            albedo: /* glsl */`
                float s = vBar.x, d = vBar.z; float fs = max(fwidth(s), 1e-4), fd = max(fwidth(d), 1e-4);
                vec2 sl = vec2(floor(s / 1.5), floor((d - 0.32) / 1.43));
                vec3 c = uC * (1.05 + 0.05 * step(0.7, nrHash(sl)) - 0.05 * step(nrHash(sl + 5.0), 0.16));
                float ls = abs(fract(s / 1.5 + 0.5) - 0.5) * 1.5, ld = abs(fract((d - 0.32) / 1.43 + 0.5) - 0.5) * 1.43;
                float l = max((1.0 - smoothstep(0.012, 0.012 + fs, ls)) * min(1.0, 0.035 / fs), (1.0 - smoothstep(0.012, 0.012 + fd, ld)) * min(1.0, 0.035 / fd));
                c *= 1.0 - 0.22 * l;
                float curb = 1.0 - smoothstep(0.30 - fd, 0.30 + fd, d);
                c = mix(c, uC * 1.22 * (1.0 - 0.2 * (1.0 - smoothstep(0.02, 0.02 + fs, abs(fract(s / 1.0) - 0.5) * 1.0)) * min(1.0, 0.05 / fs)), curb);
                diffuseColor.rgb = c;`,
        },
    })
}
