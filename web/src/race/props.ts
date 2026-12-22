// Breakable things along the road: cones, drums, barriers, cardboard boxes, bins. Cars smash through them for a bit of
// speed. `PropField` is the simulation (no meshes, same layout on every client because it only depends on the seed),
// `PropView` draws it.
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { clamp, EDGE, lerp, rng, type Track } from './track'
import type { Vehicle } from './vehicle'
import { dullMaterial } from './fx/material'

export type PropKind = 'cone' | 'barrier' | 'drum' | 'box' | 'bin'
const KINDS: PropKind[] = ['cone', 'barrier', 'drum', 'box', 'bin']
/** r = collision radius, loss = share of a 1500 kg car's speed a hit costs, bounce, chips = colours that fly off */
const SPEC: Record<PropKind, { r: number, loss: number, chips: number[] }> = {
    cone: { r: 0.32, loss: 0.002, chips: [0xff6a1f, 0xf6f3ec] },
    barrier: { r: 1.05, loss: 0.014, chips: [0xe23a2a, 0xf6f3ec] },
    drum: { r: 0.42, loss: 0.007, chips: [0xff8a1f, 0xf6f3ec] },
    box: { r: 0.45, loss: 0.003, chips: [0xc79a62, 0xa87a48, 0xf6f3ec] },
    bin: { r: 0.42, loss: 0.006, chips: [0x4f8f6b, 0xf6f3ec, 0xffc929] },
}

export interface Prop {
    kind: PropKind
    x: number; y: number; z: number
    baseY: number
    q: THREE.Quaternion
    vx: number; vy: number; vz: number
    w: THREE.Vector3
    /** 0 = standing, else seconds since it was hit */
    t: number
    moving: boolean
    changed: boolean
    x0: number; z0: number; yaw0: number
}

export interface PropHit { prop: Prop, car: Vehicle, strength: number, chips: number[] }

const CELL = 8
const cellKey = (x: number, z: number) => (Math.floor(x / CELL) + 2048) * 4096 + (Math.floor(z / CELL) + 2048)
const UP = new THREE.Vector3(0, 1, 0)

export class PropField {
    readonly props: Prop[] = []
    /** changes when props were added, so the view can rebuild */
    version = 0
    private grid = new Map<number, Prop[]>()
    private moving: Prop[] = []
    private fixedCount = 0

    constructor(private track: Track, seed: number) {
        const rnd = rng(seed * 31 + 5)
        this.openEdges(track, 0, track.length, rnd)
        for (const b of track.branches) {
            const bt = b.track
            this.openEdges(bt, b.bFrom, b.bTo, rnd)
            // shortcuts are closed off with boards: you have to want it
            const s = b.bFrom + 14
            const hw = bt.hw[bt.idxAt(s)]
            for (let l = -hw + 1.2; l <= hw - 1.2; l += 2.5) this.place(bt, 'barrier', s, l, Math.PI / 2)
            for (let k = 0; k < 6; k++) for (const side of [-1, 1]) this.place(bt, 'cone', b.bFrom + 4 + k * 3, (bt.hw[bt.idxAt(b.bFrom + 4 + k * 3)] - 0.6) * side, rnd() * 6)
        }
        this.clusters(rnd)
        this.fixedCount = this.props.length
    }

    /** Barrier boards along run-offs. */
    private openEdges(t: Track, from: number, to: number, rnd: () => number) {
        const last = [-99, -99]
        for (let i = 0; i <= t.n; i++) {
            const s = i * t.ds
            if (s < from || s > to || t.gap[i]) continue
            for (const k of [0, 1]) {
                const open = k ? t.edgeR[i] === EDGE.open && !t.openR[i] : t.edgeL[i] === EDGE.open && !t.openL[i]
                if (!open || s - last[k] < 3.4) continue
                last[k] = s
                if (rnd() < 0.12) continue
                this.place(t, rnd() < 0.18 ? 'drum' : 'barrier', s, (t.hw[i] + 0.8) * (k ? 1 : -1), (rnd() - 0.5) * 0.12)
            }
        }
    }

    /** Little piles on the shoulder and rows of cones on the outside of corners. */
    private clusters(rnd: () => number) {
        const t = this.track
        for (let s = t.startS + 60; s < (t.closed ? t.length - 60 : t.finishS - 20); s += 55 + rnd() * 90) {
            const i = t.idxAt(s)
            if (t.gap[i] || t.jumps.some(j => Math.abs(t.deltaS(j.lipS, s)) < 60 + j.gap)) continue
            const k = t.curv[i]
            const side = Math.abs(k) > 0.006 ? Math.sign(k) : rnd() < 0.5 ? -1 : 1     // outside of the corner
            if (side > 0 ? t.openR[i] : t.openL[i]) continue
            const edge = t.hw[i] + 0.45
            if (Math.abs(k) > 0.012) {
                for (let c = 0; c < 5; c++) this.place(t, 'cone', s + c * 3, edge * side, rnd() * 6)
                continue
            }
            const kind: PropKind = rnd() < 0.45 ? 'box' : rnd() < 0.55 ? 'bin' : 'drum'
            const n = 2 + Math.floor(rnd() * 3)
            for (let c = 0; c < n; c++) this.place(t, kind, s + c * (0.95 + rnd() * 0.3), (edge + rnd() * 0.35) * side, rnd() * 6)
        }
    }

    private place(t: Track, kind: PropKind, s: number, lat: number, turn: number) {
        const p = t.pointAt(s, lat)
        this.add(kind, p.x, p.y, p.z, t.frameAt(s).yaw + turn)
    }

    /** Adds one prop (police use it for roadblocks). */
    add(kind: PropKind, x: number, y: number, z: number, yaw: number): Prop {
        const p: Prop = {
            kind, x, y, z, baseY: y, q: new THREE.Quaternion().setFromAxisAngle(UP, yaw),
            vx: 0, vy: 0, vz: 0, w: new THREE.Vector3(), t: 0, moving: false, changed: true, x0: x, z0: z, yaw0: yaw,
        }
        this.props.push(p)
        const key = cellKey(x, z)
        const c = this.grid.get(key)
        if (c) c.push(p); else this.grid.set(key, [p])
        this.version++
        return p
    }

    /** Takes roadblock props away again. */
    removeExtras(list: Prop[]) {
        if (!list.length) return
        const gone = new Set(list)
        const keep = (p: Prop) => !gone.has(p)
        this.props.splice(0, this.props.length, ...this.props.filter(keep))
        this.moving = this.moving.filter(keep)
        for (const p of list) { const k = cellKey(p.x0, p.z0); this.grid.set(k, (this.grid.get(k) ?? []).filter(keep)) }
        this.version++
    }

    collide(car: Vehicle, hits: PropHit[]) {
        if (car.speed < 1.5) return
        const cx = car.pos.x, cz = car.pos.z
        for (let gx = -1; gx <= 1; gx++) for (let gz = -1; gz <= 1; gz++) {
            const cell = this.grid.get(cellKey(cx + gx * CELL, cz + gz * CELL))
            if (!cell) continue
            for (const p of cell) {
                if (p.t > 0) continue
                const dx = p.x - cx, dz = p.z - cz
                const spec = SPEC[p.kind]
                const fx = car.forwardX, fz = car.forwardZ
                const lf = dx * fx + dz * fz, lr = -dx * fz + dz * fx
                if (Math.abs(lf) > car.halfL + spec.r * 0.7 || Math.abs(lr) > car.halfW + spec.r * 0.7 || Math.abs(p.y - car.pos.y) > 1.3) continue
                const sp = car.speed, light = p.kind === 'box' ? 1.25 : 1
                p.t = 0.0001
                p.moving = true
                const kick = (1.02 + Math.random() * 0.25) * light
                p.vx = car.vel.x * kick + dx * 1.6
                p.vz = car.vel.z * kick + dz * 1.6
                p.vy = 1.6 + sp * (0.07 + Math.random() * 0.11) * light
                p.w.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(6 + sp * 0.35)
                this.moving.push(p)
                const keep = 1 - spec.loss * 1500 / car.tune.mass
                car.vel.x *= keep; car.vel.z *= keep
                hits.push({ prop: p, car, strength: clamp(sp / 40, 0.1, 1) * (p.kind === 'cone' || p.kind === 'box' ? 0.45 : 1), chips: spec.chips })
            }
        }
    }

    private turn = new THREE.Quaternion()
    private axis = new THREE.Vector3()
    update(dt: number) {
        const drag = Math.exp(-0.5 * dt)
        for (let i = this.moving.length - 1; i >= 0; i--) {
            const p = this.moving[i]
            p.t += dt
            p.changed = true
            p.vy -= 9.81 * dt
            p.vx *= drag; p.vz *= drag
            p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt
            const spin = p.w.length()
            if (spin > 0.05) p.q.premultiply(this.turn.setFromAxisAngle(this.axis.copy(p.w).divideScalar(spin), spin * dt))
            if (p.y < p.baseY + 0.1 && p.vy < 0) {
                p.y = p.baseY + 0.1
                p.vy = -p.vy * 0.36
                p.vx *= 0.62; p.vz *= 0.62
                p.w.multiplyScalar(0.6)
                if (p.vy < 0.7 && p.vx * p.vx + p.vz * p.vz < 0.5) { p.moving = false; this.moving.splice(i, 1); continue }
            }
            if (p.t > 7) { p.moving = false; this.moving.splice(i, 1) }
        }
    }

    reset() {
        this.removeExtras(this.props.slice(this.fixedCount))
        this.moving.length = 0
        for (const p of this.props) {
            p.t = 0; p.moving = false; p.changed = true
            p.x = p.x0; p.y = p.baseY; p.z = p.z0
            p.vx = p.vy = p.vz = 0
            p.q.setFromAxisAngle(UP, p.yaw0)
        }
        this.version++
    }
}

// ---- drawing ---------------------------------------------------------------------------------------------------

export class PropView {
    readonly group = new THREE.Group()
    private meshes = new Map<PropKind, THREE.InstancedMesh>()
    private mat = dullMaterial()
    private version = -1
    private m = new THREE.Matrix4()
    private v = new THREE.Vector3()
    private one = new THREE.Vector3(1, 1, 1)
    private slots = new Map<PropKind, Prop[]>()

    constructor(private field: PropField) {
        for (const k of KINDS) {
            const n = field.props.filter(p => p.kind === k).length + 40
            const mesh = new THREE.InstancedMesh(propGeometry(k), this.mat, n)
            mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
            mesh.castShadow = true
            mesh.receiveShadow = true
            mesh.frustumCulled = false
            this.meshes.set(k, mesh)
            this.group.add(mesh)
        }
    }

    sync() {
        if (this.version !== this.field.version) {
            this.version = this.field.version
            for (const k of KINDS) {
                const mesh = this.meshes.get(k)!
                const list = this.field.props.filter(p => p.kind === k).slice(0, mesh.instanceMatrix.count)
                this.slots.set(k, list)
                mesh.count = list.length
                for (const p of list) p.changed = true
            }
        }
        for (const k of KINDS) {
            const mesh = this.meshes.get(k)!
            let dirty = false
            const list = this.slots.get(k)!
            for (let i = 0; i < list.length; i++) {
                const p = list[i]
                if (!p.changed) continue
                p.changed = false
                mesh.setMatrixAt(i, this.m.compose(this.v.set(p.x, p.y, p.z), p.q, this.one))
                dirty = true
            }
            if (dirty) mesh.instanceMatrix.needsUpdate = true
        }
    }

    dispose() {
        this.group.removeFromParent()
        for (const m of this.meshes.values()) { m.geometry.dispose(); m.dispose() }
        this.mat.dispose()
    }
}

/** Geometry with flat vertex colours; `color` gets the vertex position. */
function painted(geo: THREE.BufferGeometry, color: (x: number, y: number, z: number) => number): THREE.BufferGeometry {
    const g = geo.index ? geo.toNonIndexed() : geo
    const p = g.getAttribute('position')
    const col = new Float32Array(p.count * 3)
    const c = new THREE.Color()
    for (let i = 0; i < p.count; i += 3) {
        // one colour per face, so painted stripes stay crisp
        c.setHex(color((p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3, (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3, (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3))
        for (let k = 0; k < 3; k++) col.set([c.r, c.g, c.b], (i + k) * 3)
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3))
    g.deleteAttribute('uv')
    return g
}

function propGeometry(kind: PropKind): THREE.BufferGeometry {
    const parts: THREE.BufferGeometry[] = []
    const box = (w: number, h: number, d: number, x: number, y: number, z: number, color: number | ((x: number, y: number, z: number) => number), sx = 1) =>
        parts.push(painted(new THREE.BoxGeometry(w, h, d, sx).translate(x, y, z), typeof color === 'number' ? () => color : color))
    const can = (r0: number, r1: number, h: number, y: number, color: number, seg = 14, open = false) =>
        parts.push(painted(new THREE.CylinderGeometry(r1, r0, h, seg, 1, open).translate(0, y + h / 2, 0), () => color))
    if (kind === 'cone') {
        box(0.44, 0.05, 0.44, 0, 0.025, 0, 0x2b2f38)
        const w = (y: number) => lerp(0.17, 0.035, y / 0.62)
        for (const [y0, y1, c] of [[0, 0.24, 0xff6a1f], [0.24, 0.4, 0xf6f3ec], [0.4, 0.62, 0xff6a1f]] as const) can(w(y0), w(y1), y1 - y0, y0 + 0.05, c)
    } else if (kind === 'barrier') {
        // street works board: two feet, two posts, a board with slanted stripes
        for (const x of [-0.85, 0.85]) { box(0.12, 0.08, 0.62, x, 0.04, 0, 0x2b2f38); box(0.07, 0.95, 0.07, x, 0.5, 0, 0xd8d3c8) }
        const n = 7, W = 2.05
        for (let i = 0; i < n; i++) {
            const g = new THREE.BoxGeometry(W / n, 0.34, 0.06).translate((i + 0.5) * W / n - W / 2, 0.74, 0)
            parts.push(painted(g, () => (i % 2 ? 0xf6f3ec : 0xe23a2a)))
        }
        box(1.7, 0.1, 0.05, 0, 0.36, 0, 0xf6f3ec)
    } else if (kind === 'drum') {
        const ring = [0xff8a1f, 0xf6f3ec, 0xff8a1f, 0xf6f3ec, 0xff8a1f]
        ring.forEach((c, i) => can(0.33 - i * 0.012, 0.32 - i * 0.012, 0.19, 0.06 + i * 0.19, c, 16))
        can(0.4, 0.36, 0.06, 0, 0x2b2f38, 16)
        can(0.2, 0.17, 0.05, 1.01, 0xd66f12, 12)
    } else if (kind === 'box') {
        box(0.78, 0.6, 0.62, 0, 0.3, 0, (_x, y) => (y > 0.59 ? 0xd3a870 : 0xc0925a))
        box(0.12, 0.012, 0.63, 0, 0.604, 0, 0xe9d2a6)
        box(0.12, 0.2, 0.632, 0, 0.5, 0, 0xe9d2a6)
        box(0.24, 0.16, 0.012, 0.2, 0.2, 0.315, 0xf6f3ec)
    } else {
        can(0.3, 0.36, 0.82, 0.02, 0x4f8f6b, 14)
        can(0.39, 0.39, 0.07, 0.84, 0x3c7255, 14)
        can(0.37, 0.12, 0.14, 0.91, 0x5da37b, 14)
        box(0.26, 0.2, 0.02, 0, 0.5, 0.335, 0xf6f3ec)
    }
    const out = mergeGeometries(parts)
    parts.forEach(g => g.dispose())
    return out
}
