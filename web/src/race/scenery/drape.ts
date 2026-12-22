// Ground pieces that follow the terrain: lawns, paths, yards. One mesh per colour group.
import * as THREE from 'three'
import { toonMaterial } from '../look'
import type { Placer } from './place'

export class Drape {
    private pos: number[] = []
    private col: number[] = []
    private idx: number[] = []
    private c = new THREE.Color()
    constructor(readonly p: Placer) {}

    /** Rectangle around (x, z), split in cells of about `step` metres; cells on the race corridor are left out. */
    rect(x: number, z: number, ry: number, w: number, d: number, color: string, lift = 0.06, step = 3) {
        const nu = Math.ceil(w / step), nv = Math.ceil(d / step), c = Math.cos(ry), s = Math.sin(ry)
        this.grid(nu, nv, (i, j) => { const u = (i / nu - 0.5) * w, v = (j / nv - 0.5) * d; return [x + u * c + v * s, z - u * s + v * c] }, color, lift)
    }
    /** Path along points. */
    path(pts: [number, number][], width: number, color: string, lift = 0.1) {
        const P: [number, number][] = []
        for (let i = 0; i + 1 < pts.length; i++) { const [ax, az] = pts[i], [bx, bz] = pts[i + 1], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 3)); for (let k = 0; k < n; k++) P.push([ax + (bx - ax) * k / n, az + (bz - az) * k / n]) }
        P.push(pts[pts.length - 1])
        this.grid(2, P.length - 1, (i, j) => {
            const a = P[Math.max(0, j - 1)], b = P[Math.min(P.length - 1, j + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, o = (i / 2 - 0.5) * width
            return [P[j][0] + (b[1] - a[1]) / l * o, P[j][1] - (b[0] - a[0]) / l * o]
        }, color, lift)
    }
    private grid(nu: number, nv: number, at: (i: number, j: number) => [number, number], color: string, lift: number) {
        const base = this.pos.length / 3
        this.c.set(color)
        const ok: boolean[] = []
        for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
            const [x, z] = at(i, j)
            this.pos.push(x, this.p.ground(x, z) + lift, z); this.col.push(this.c.r, this.c.g, this.c.b)
            ok.push(!this.p.ctx.index.onTrack(x, z, 0.5) && !this.p.ctx.index.sideAt(x, z, 0.8))
        }
        for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
            const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1
            if (!(ok[a] && ok[b] && ok[c] && ok[d])) continue
            this.tri(base + a, base + c, base + b); this.tri(base + b, base + c, base + d)
        }
    }
    private tri(a: number, b: number, c: number) {
        const P = this.pos, up = (P[b * 3] - P[a * 3]) * (P[c * 3 + 2] - P[a * 3 + 2]) - (P[b * 3 + 2] - P[a * 3 + 2]) * (P[c * 3] - P[a * 3])
        if (up < 0) this.idx.push(a, b, c); else this.idx.push(a, c, b)
    }
    build(parent: THREE.Object3D): (() => void) | null {
        if (!this.idx.length) return null
        const g = new THREE.BufferGeometry()
        g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3)); g.setIndex(this.idx)
        g.computeVertexNormals()
        const m = toonMaterial({ vertexColors: true, ink: 0, soft: 0.1, polygonOffset: -1, name: 'drape' }), o = new THREE.Mesh(g, m)
        o.receiveShadow = true; o.name = 'drape'
        parent.add(o)
        return () => { o.removeFromParent(); g.dispose(); m.dispose() }
    }
}
