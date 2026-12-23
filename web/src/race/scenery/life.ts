// Things that move: trains, boats, birds, balloons, smoke, the big wheel, the helicopter.
import * as THREE from 'three'
import type { Placer } from './place'

const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), e3 = new THREE.Euler(), v3 = new THREE.Vector3(), s3 = new THREE.Vector3(1, 1, 1)
const pose = (x: number, y: number, z: number, ry: number, rx = 0, rz = 0, s = 1) => m4.compose(v3.set(x, y, z), q4.setFromEuler(e3.set(rx, ry, rz, 'YXZ')), s3.set(s, s, s))

/** Polyline with distances. */
export class Rail {
    readonly len: number
    private d: number[] = [0]
    constructor(readonly pts: THREE.Vector3[]) { for (let i = 1; i < pts.length; i++) this.d.push(this.d[i - 1] + pts[i].distanceTo(pts[i - 1])); this.len = this.d[this.d.length - 1] }
    at(s: number, out: THREE.Vector3): THREE.Vector3 {
        if (s <= 0) return out.copy(this.pts[0]); if (s >= this.len) return out.copy(this.pts[this.pts.length - 1])
        let lo = 0, hi = this.d.length - 1
        while (hi - lo > 1) { const k = (lo + hi) >> 1; if (this.d[k] <= s) lo = k; else hi = k }
        return out.lerpVectors(this.pts[lo], this.pts[hi], (s - this.d[lo]) / (this.d[hi] - this.d[lo]))
    }
}

/** Train that runs back and forth past the track. Cars are drawn along +x. */
export function train(p: Placer, rail: Rail, cars: { name: string, tint?: string, accent?: string }[], speed: number, o: { start?: number, pause?: number } = {}) {
    const lens = cars.map(c => (p.pool.asset(c.name).meta.len as number) + 0.6), total = lens.reduce((a, b) => a + b, 0)
    const hs = cars.map(c => p.pool.put(c.name, rail.pts[0].x, rail.pts[0].y - 50, rail.pts[0].z, c))
    const a = new THREE.Vector3(), b = new THREE.Vector3(), cycle = rail.len + total + (o.pause ?? 60)
    p.anims.push(t => {
        let s = (t * speed + (o.start ?? 0)) % cycle
        for (let i = 0; i < hs.length; i++) {
            const L = lens[i]; rail.at(s - L * 0.15, a); rail.at(s - L * 0.85, b)
            const hidden = s - L > rail.len - 0.5 || s < 1
            const dx = a.x - b.x, dy = a.y - b.y, dz = a.z - b.z, h = Math.hypot(dx, dz) || 1
            const last = i === hs.length - 1 && hs.length > 2 && cars[i].name === cars[0].name
            pose((a.x + b.x) / 2, (a.y + b.y) / 2 - (hidden ? 500 : 0), (a.z + b.z) / 2, Math.atan2(-dz, dx) + (last ? Math.PI : 0), 0, Math.atan2(dy, h) * (last ? -1 : 1))
            p.pool.set(hs[i], m4); s -= L
        }
    })
}

export function boat(p: Placer, name: string, x: number, z: number, ry: number, o: { tint?: string, accent?: string, speed?: number, s?: number, range?: number, y?: number } = {}) {
    const y = (p.ctx.waterY ?? 0) + (o.y ?? 0), h = p.pool.put(name, x, y, z, { ry, accent: o.accent, tint: o.tint, s: o.s ?? 1 }), ph = p.rnd() * 9, v = o.speed ?? 0, R = o.range ?? 160
    p.anims.push(t => {
        // sails out and back; boats are drawn along +x
        const u = v ? Math.sin(t * v / R + ph) : 0, back = v && Math.cos(t * v / R + ph) < 0 ? Math.PI : 0
        pose(x + Math.cos(ry) * u * R, y + Math.sin(t * 0.9 + ph) * 0.12, z - Math.sin(ry) * u * R, ry + back, Math.sin(t * 0.7 + ph) * 0.03, Math.sin(t * 0.55 + ph) * 0.02, o.s ?? 1); p.pool.set(h, m4)
    })
}

export function gulls(p: Placer, x: number, y: number, z: number, n = 7, r = 26) {
    for (let i = 0; i < n; i++) {
        const h = p.pool.put('gull', x, y, z, { s: 1.3 }), ph = p.rnd() * 6.3, R = r * p.range(0.5, 1.2), w = p.range(0.25, 0.42) * (p.chance(0.8) ? 1 : -1), dy = p.range(-5, 6)
        p.anims.push(t => { const a = t * w + ph; pose(x + Math.cos(a) * R, y + dy + Math.sin(t * 0.6 + ph) * 1.6, z + Math.sin(a) * R * 0.8, Math.atan2(-Math.sin(a), Math.cos(a) * 0.8) + (w < 0 ? Math.PI : 0), 0, w > 0 ? 0.35 : -0.35, 1.3); p.pool.set(h, m4) })
    }
}

export function balloon(p: Placer, x: number, y: number, z: number, accent: string, s = 1, tint = '#f3c548') {
    // at night the burners light the envelope from inside
    const lit = (c: string) => new THREE.Color(c).multiplyScalar(p.night ? 3.4 : 1), h = p.pool.put('balloon', x, y, z, { accent: lit(accent), tint: lit(tint), s }), ph = p.rnd() * 9
    p.anims.push(t => { pose(x + Math.sin(t * 0.03 + ph) * 30, y + Math.sin(t * 0.18 + ph) * 3, z + Math.cos(t * 0.027 + ph) * 24, ph, Math.sin(t * 0.4 + ph) * 0.015, 0, s); p.pool.set(h, m4) })
}

/** Column of drifting cartoon smoke. */
export function smoke(p: Placer, x: number, y: number, z: number, o: { r?: number, color?: string, n?: number, wind?: [number, number], rise?: number } = {}) {
    const n = Math.round((o.n ?? 9) * (p.high ? 1 : 0.6)), r = o.r ?? 1.6, w = o.wind ?? [4.2, 1.2], rise = o.rise ?? 3.6, T = 9
    for (let i = 0; i < n; i++) {
        const h = p.pool.put('puff', x, y, z, { tint: o.color ?? '#e9e6e2' }), ry = p.rnd() * 6.3
        p.anims.push(t => { const u = ((t / T + i / n) % 1), k = r * (0.7 + 3.4 * Math.sqrt(u)) * (u > 0.86 ? (1 - u) / 0.14 : 1), g = u * T; pose(x + w[0] * g * (0.4 + u * 0.6), y + rise * g * (1 - 0.35 * u), z + w[1] * g * (0.4 + u * 0.6), ry + u * 1.2, 0, 0, Math.max(0.01, k)); p.pool.set(h, m4) })
    }
}

export function spinner(p: Placer, name: string, x: number, y: number, z: number, ry: number, speed: number, axis: 'y' | 'z' = 'z', o: { accent?: string, s?: number, ph?: number } = {}) {
    const h = p.pool.put(name, x, y, z, { ry, accent: o.accent, s: o.s ?? 1 })
    p.anims.push(t => { const a = t * speed + (o.ph ?? 0); pose(x, y, z, axis === 'y' ? a : ry, 0, axis === 'z' ? a : 0, o.s ?? 1); p.pool.set(h, m4) })
}

export function windTurbine(p: Placer, x: number, z: number, ry: number, s = 1) {
    const y = p.ground(x, z)
    if (!p.dry(x, z)) return
    p.pool.put('turbine_tower', x, y, z, { ry, s }); p.reserve(x, z, 0, 6, 6)
    spinner(p, 'turbine_rotor', x + Math.sin(ry) * 4 * s, y + 53 * s, z + Math.cos(ry) * 4 * s, ry, 0.55 + p.rnd() * 0.2, 'z', { s, ph: p.rnd() * 6 })
}

export function ferrisWheel(p: Placer, x: number, y: number, z: number, ry: number, accent: string) {
    p.pool.put('ferris_legs', x, y, z, { ry, accent })
    const w = p.pool.put('ferris_wheel', x, y + 19, z, { ry }), meta = p.pool.asset('ferris_wheel').meta, N = meta.n as number, R = meta.R as number
    const cab = Array.from({ length: N }, (_, i) => p.pool.put('ferris_cabin', x, y, z, { ry, accent: ['#e2452f', '#f3c548', '#3c8fb0', '#4f9d7a'][i % 4] }))
    p.anims.push(t => {
        const a = t * 0.07; pose(x, y + 19, z, ry, 0, a); p.pool.set(w, m4)
        for (let i = 0; i < N; i++) { const b = a + i / N * Math.PI * 2, u = Math.cos(b) * R; pose(x + Math.cos(ry) * u, y + 19 + Math.sin(b) * R, z - Math.sin(ry) * u, ry); p.pool.set(cab[i], m4) }
    })
}

/** Airship on a slow circle. */
export function blimp(p: Placer, x: number, y: number, z: number, r: number, accent: string) {
    const h = p.pool.put('blimp', x, y, z, { accent }), ph = p.rnd() * 6
    p.anims.push(t => { const a = t * 0.018 + ph; pose(x + Math.cos(a) * r, y + Math.sin(t * 0.2) * 1.5, z + Math.sin(a) * r, -a, 0, 0, 1.25); p.pool.set(h, m4) })
}

/** Helicopter that shadows the race; at night its searchlight sweeps the road ahead. */
export function helicopter(p: Placer, accent: string, height = 34) {
    const body = p.pool.put('helicopter', 0, 500, 0, { accent }), rot = p.pool.put('rotor', 0, 500, 0, {}), pos = new THREE.Vector3(), tgt = new THREE.Vector3(), dir = new THREE.Vector3(), prev = new THREE.Vector3()
    const light = p.night ? p.ctx.lights.addLight({ radius: 9, spread: 0, r: 0.9, g: 0.95, b: 1, intensity: 0.8 }) : null
    let init = false, yaw = 0, bank = 0
    p.anims.push((t, dt, cam) => {
        cam.getWorldDirection(dir)
        const a = Math.sin(t * 0.13) * 0.9, c = Math.cos(a), s = Math.sin(a), l = Math.hypot(dir.x, dir.z) || 1, fx = (dir.x * c - dir.z * s) / l, fz = (dir.x * s + dir.z * c) / l
        const e = cam.matrixWorld.elements
        tgt.set(e[12] + fx * 95, e[13] + height + Math.sin(t * 0.31) * 5, e[14] + fz * 95)
        if (!init || pos.distanceTo(tgt) > 600) { pos.copy(tgt); init = true }
        prev.copy(pos); pos.lerp(tgt, Math.min(1, dt * 0.9))
        const vx = pos.x - prev.x, vz = pos.z - prev.z
        if (Math.hypot(vx, vz) > 0.02) { const want = Math.atan2(vx, vz); let d = want - yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); yaw += d * Math.min(1, dt * 1.6); bank += (Math.max(-0.4, Math.min(0.4, -d)) - bank) * Math.min(1, dt * 2) }
        pose(pos.x, pos.y, pos.z, yaw, 0.12, bank); p.pool.set(body, m4)
        pose(pos.x, pos.y + 2.05, pos.z, t * 26, 0, 0); p.pool.set(rot, m4)
        if (light) { light.x = pos.x - fx * 38 + Math.sin(t * 0.9) * 7; light.z = pos.z - fz * 38 + Math.cos(t * 0.7) * 7; light.y = p.t.py[p.t.project(light.x, light.z, -1).idx] }
    })
}

/** Cable car between two hill stations, crossing the road high above. */
export function gondolas(p: Placer, a: [number, number], b: [number, number], towers: number, accent: string, wire: (a: THREE.Vector3, b: THREE.Vector3, sag: number) => void) {
    const pts: THREE.Vector3[] = [], ry = Math.atan2(b[0] - a[0], b[1] - a[1])
    for (let i = 0; i <= towers; i++) {
        const u = i / towers, x = a[0] + (b[0] - a[0]) * u, z = a[1] + (b[1] - a[1]) * u, y = p.ground(x, z)
        if (p.ctx.index.clear(x, z, 1.2, 1)) { p.pool.put('gondola_tower', x, y, z, { ry, accent, far: 1500 }); p.reserve(x, z, 0, 3, 3) }
        pts.push(new THREE.Vector3(x, y + 17.8, z))
    }
    const sx = Math.cos(ry) * 3, sz = -Math.sin(ry) * 3
    for (const k of [-1, 1]) {
        const line = pts.map(v => new THREE.Vector3(v.x + sx * k, v.y, v.z + sz * k)), rail = new Rail(line), n = Math.round(rail.len / 85), q = new THREE.Vector3()
        for (let i = 0; i + 1 < line.length; i++) wire(line[i], line[i + 1], line[i].distanceTo(line[i + 1]) * 0.03)
        for (let i = 0; i < n; i++) {
            const h = p.pool.put('gondola', 0, 0, 0, { accent: i % 3 ? accent : '#f3c548', far: 900 })
            p.anims.push(t => { let s = ((t * 5 + i * rail.len / n) % rail.len); if (k < 0) s = rail.len - s; rail.at(s, q); const seg = Math.min(line.length - 2, Math.max(0, line.findIndex((_, j) => j + 1 < line.length && s <= rail.len * (j + 1) / (line.length - 1)))), L = line[seg].distanceTo(line[seg + 1]), u = Math.max(0, Math.min(1, q.distanceTo(line[seg]) / L)); pose(q.x, q.y - 4 * u * (1 - u) * L * 0.03, q.z, ry, 0, Math.sin(t * 0.8 + i) * 0.03); p.pool.set(h, m4) })
        }
    }
}
