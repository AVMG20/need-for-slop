// The races on the map: a coloured band on the road itself. The selected one lights up, with arrows running along it and
// markers for start, finish, jumps and shortcuts.
import * as THREE from 'three'
import { TRACKS, type TrackGeo } from '../../shared/world'
import { trackLine } from '../route'
import { S } from './ground'
import type { MapModel } from './model'

interface Route { geo: TrackGeo, mesh: THREE.Mesh, mat: THREE.ShaderMaterial, ghost: THREE.Mesh, extra: THREE.Group, level: number, target: number, line: [number, number, number][] }

export class Routes {
    readonly group = new THREE.Group()
    private routes = new Map<string, Route>()
    private selected: string | null = null
    /** world units per CSS pixel at distance 1 */
    readonly px = { value: .001 }

    constructor(private model: MapModel) {
        for (const geo of TRACKS) if (geo.points.length > 1) this.add(geo)
    }

    /** A centre line with a direction to each side; the shader gives it its width. */
    private ribbon(line: [number, number, number][], closed: boolean): THREE.BufferGeometry {
        const pts = closed ? [...line, line[0]] : line, p: number[] = [], n: number[] = [], u: number[] = [], idx: number[] = []
        let s = 0
        for (let i = 0; i < pts.length; i++) {
            const a = pts[i ? i - 1 : closed ? pts.length - 2 : 0], b = pts[i < pts.length - 1 ? i + 1 : closed ? 1 : i], c = pts[i]
            const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz) || 1, y = Math.max(this.model.y(c[0], c[1]), c[2] * S) + .15
            if (i) s += Math.hypot(c[0] - pts[i - 1][0], c[1] - pts[i - 1][1])
            for (const k of [-1, 1]) { p.push(c[0] * S, y, c[1] * S); n.push(-dz / L, 0, dx / L); u.push(s, k) }
            if (i) { const q = i * 2; idx.push(q - 2, q - 1, q, q - 1, q + 1, q) }
        }
        const g = new THREE.BufferGeometry()
        g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('side', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(idx)
        return g
    }

    private add(geo: TrackGeo): void {
        const line = trackLine(geo), g = this.ribbon(line, geo.closed)
        const mat = new THREE.ShaderMaterial({
            transparent: true, depthWrite: false, side: THREE.DoubleSide,
            uniforms: { c: { value: new THREE.Color(geo.color) }, l: { value: 0 }, t: { value: 0 }, n: { value: 0 }, o: { value: 1 }, w: { value: 1.5 }, q: { value: 1 }, px: this.px },
            // never thinner than a few pixels, whatever the zoom; pulled towards the camera so kerbs and low houses do not cut it up
            vertexShader: `attribute vec3 side; varying vec2 v; varying float vK; uniform float l, w, px, q;
                void main(){ v = uv; vec4 c = modelViewMatrix * vec4(position, 1.);
                    float half_ = max(w, mix(mix(1.7, 3.1, q), 5.6, l) * -c.z * px); vK = half_ / w;
                    vec4 m = modelViewMatrix * vec4(position + side * half_ * uv.y, 1.); m.xyz *= 1. - 3.2 / length(m.xyz);
                    gl_Position = projectionMatrix * m; }`,
            // the race's colour in a white casing; lit: arrows running along it
            fragmentShader: `varying vec2 v; varying float vK; uniform vec3 c; uniform float l, t, n, o, q;
                void main(){ float e = abs(v.y), aa = fwidth(v.y);
                    vec3 lc = mix(mix(vec3(dot(c, vec3(.33))), c, .35), c, max(q, l));
                    vec3 col = mix(lc, vec3(1.), smoothstep(.70 - aa * .5, .70 + aa * .5, e));
                    float a = fract((v.x / vK - e * 17. * .9) / 130. - t);
                    col = mix(col, vec3(1.), l * step(a, .13) * step(e, .6));
                    gl_FragColor = vec4(col * (1. - .14 * n * (1. - l)), (1. - smoothstep(1. - aa, 1., e)) * mix(mix(.55, 1., q), 1., l) * o); }`,
        })
        const mesh = new THREE.Mesh(g, mat), extra = new THREE.Group()
        mesh.renderOrder = 4; mesh.visible = false; extra.visible = false
        for (const b of geo.branches ?? []) if (b.points.length > 1) {
            const m = mat.clone()
            m.uniforms = { ...mat.uniforms, w: { value: .9 }, o: { value: .8 } }
            const cut = new THREE.Mesh(this.ribbon(b.points.map(p => [p[0], p[1], p[2] ?? 0]), false), m); cut.renderOrder = 3
            extra.add(cut)
        }
        // the race stays readable where tall buildings stand in front of it
        const gm = mat.clone()
        gm.depthTest = false
        gm.uniforms = { ...mat.uniforms, o: { value: .7 } }
        const ghost = new THREE.Mesh(g, gm)
        ghost.renderOrder = 5; ghost.visible = false
        for (const m of [mesh, ghost]) m.frustumCulled = false
        this.group.add(mesh, ghost, extra)
        this.routes.set(geo.id, { geo, mesh, mat, ghost, extra, level: 0, target: 0, line })
    }

    /** All races show in their own colour, the open ones stronger; with one selected only that one is there, lit. */
    set(open: Set<string>, selected: string | null): void {
        this.selected = selected
        for (const [id, r] of this.routes) {
            const on = id === selected
            r.target = on ? 1 : 0; r.mat.uniforms.q.value = open.has(id) ? 1 : 0
            r.mesh.visible = on || !selected; r.extra.visible = on; r.ghost.visible = on || !selected && open.has(id)
        }
    }
    setNight(k: number): void { for (const r of this.routes.values()) r.mat.uniforms.n.value = k }

    update(dt: number): boolean {
        let moving = false
        for (const [id, r] of this.routes) {
            const d = r.target - r.level
            if (Math.abs(d) > .003) { r.level += d * (1 - Math.exp(-dt * 8)); moving = true } else r.level = r.target
            r.mat.uniforms.l.value = r.level
            if (id === this.selected) { r.mat.uniforms.t.value = (r.mat.uniforms.t.value + dt * .55) % 1; moving = true }
        }
        return moving
    }

    /** Where a race begins; its pin stands there. */
    start(id: string): [number, number] | null { const l = this.routes.get(id)?.line[0]; return l ? [l[0], l[1]] : null }
    /** Bounds of a race in world meters. */
    bounds(id: string): { x: number, z: number, w: number, d: number } | null {
        const r = this.routes.get(id)
        if (!r) return null
        const xs = r.line.map(p => p[0]), zs = r.line.map(p => p[1])
        const x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs)
        return { x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: x1 - x0, d: z1 - z0 }
    }
    /** Points worth a flag on the selected race. */
    marks(id: string): { x: number, z: number, y: number, kind: 'start' | 'finish' | 'jump' }[] {
        const r = this.routes.get(id)
        if (!r) return []
        const at = (i: number) => { const n = r.geo.points.length, p = r.geo.points[Math.min(n - 1, Math.max(0, Math.round(i)))]; return { x: p[0], z: p[1], y: Math.max(this.model.y(p[0], p[1]), (p[2] ?? 0) * S) } }
        const out: { x: number, z: number, y: number, kind: 'start' | 'finish' | 'jump' }[] = [{ ...at(0), kind: 'start' }]
        if (!r.geo.closed) out.push({ ...at(r.geo.points.length - 1), kind: 'finish' })
        for (const j of r.geo.jumps ?? []) out.push({ ...at(j.at), kind: 'jump' })
        return out
    }
}
