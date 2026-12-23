// Ghost cars: the recorded drive behind a best time, played back as a see-through car nobody can touch.
// A recording is 10 samples per second. Bytes (little endian): version, rate, sample count (u16), start x y z in cm (i32),
// then per sample: dx dy dz in cm (i16), rotation x y z (i16, w >= 0), race distance in quarter meters (u16), flags (u16).
import * as THREE from 'three'
import type { Cosmetics } from '../shared/types'
import { softBlend } from './look'
import { buildCar, type RaceCarModel } from './cars'
import { clamp } from './track'

export interface GhostInfo {
    id: string
    name: string
    timeMs: number
    /** your own best time */
    mine: boolean
    /** the best time on the track */
    record: boolean
    carId: string
    cosmetics: Cosmetics
    /** the recording, base64 */
    data: string
}

const VERSION = 1, RATE = 10, HEAD = 16, SAMPLE = 16, MAX_SAMPLES = 9600, BEFORE_LINE = 200
const enum Flag { Nitro = 1, Brake = 2 }

interface Frame { t: number, x: number, y: number, z: number, q: [number, number, number, number], dist: number, flags: number }

/** Writes down where the player is; `encode` turns it into a recording. */
export class GhostRecorder {
    private samples: Frame[] = []
    private last: Frame | null = null

    reset() { this.samples = []; this.last = null }

    /** Call every frame while racing. Frames rarely fall on a sample, so samples are put in between them. */
    add(ms: number, pos: THREE.Vector3, quat: THREE.Quaternion, dist: number, nitro: boolean, brake: boolean) {
        const now: Frame = { t: ms, x: pos.x, y: pos.y, z: pos.z, q: [quat.x, quat.y, quat.z, quat.w], dist, flags: (nitro ? Flag.Nitro : 0) | (brake ? Flag.Brake : 0) }
        const a = this.last ?? { ...now, t: 0 }
        if (ms <= a.t && this.last) return
        while (this.samples.length < MAX_SAMPLES) {
            const t = this.samples.length * 1000 / RATE
            if (t > ms) break
            const k = clamp((t - a.t) / Math.max(1e-6, ms - a.t), 0, 1), mix = (p: number, q: number) => p + (q - p) * k
            const s = a.q[0] * now.q[0] + a.q[1] * now.q[1] + a.q[2] * now.q[2] + a.q[3] * now.q[3] < 0 ? -1 : 1
            this.samples.push({ t, x: mix(a.x, now.x), y: mix(a.y, now.y), z: mix(a.z, now.z), q: a.q.map((v, i) => mix(v, now.q[i] * s)) as Frame['q'], dist: mix(a.dist, now.dist), flags: now.flags })
        }
        this.last = now
    }

    /** null when there is nothing useful, or the race took longer than a recording may. */
    encode(): string | null {
        const all = this.last ? [...this.samples, this.last] : this.samples, n = all.length
        if (n < 20 || this.samples.length >= MAX_SAMPLES) return null
        const buf = new Uint8Array(HEAD + n * SAMPLE), v = new DataView(buf.buffer), cm = (x: number) => Math.round(x * 100), i16 = (x: number) => clamp(Math.round(x), -32767, 32767)
        let x = cm(all[0].x), y = cm(all[0].y), z = cm(all[0].z)
        v.setUint8(0, VERSION); v.setUint8(1, RATE); v.setUint16(2, n, true)
        v.setInt32(4, x, true); v.setInt32(8, y, true); v.setInt32(12, z, true)
        all.forEach((f, i) => {
            const o = HEAD + i * SAMPLE, dx = i16(cm(f.x) - x), dy = i16(cm(f.y) - y), dz = i16(cm(f.z) - z), len = Math.hypot(...f.q) * (f.q[3] < 0 ? -1 : 1) || 1
            x += dx; y += dy; z += dz
            v.setInt16(o, dx, true); v.setInt16(o + 2, dy, true); v.setInt16(o + 4, dz, true)
            for (let k = 0; k < 3; k++) v.setInt16(o + 6 + k * 2, i16(f.q[k] / len * 32767), true)
            v.setUint16(o + 12, clamp(Math.round((f.dist + BEFORE_LINE) * 4), 0, 65535), true)
            v.setUint16(o + 14, f.flags, true)
        })
        let s = ''
        for (let i = 0; i < n * SAMPLE + HEAD; i += 8192) s += String.fromCharCode(...buf.subarray(i, i + 8192))
        return btoa(s)
    }
}

/** A recording, ready to be asked where the car was. */
export class GhostDrive {
    readonly n: number
    private pos: Float32Array
    private rot: Float32Array
    private dist: Float32Array
    private flags: Uint8Array
    private a = new THREE.Quaternion()
    private b = new THREE.Quaternion()

    constructor(data: string, readonly timeMs: number) {
        const raw = Uint8Array.from(atob(data), c => c.charCodeAt(0)), v = new DataView(raw.buffer)
        const n = this.n = raw.length >= HEAD ? v.getUint16(2, true) : 0
        if (n < 2 || v.getUint8(0) !== VERSION || v.getUint8(1) !== RATE || raw.length !== HEAD + n * SAMPLE) throw new Error('unreadable ghost')
        this.pos = new Float32Array(n * 3); this.rot = new Float32Array(n * 4); this.dist = new Float32Array(n); this.flags = new Uint8Array(n)
        let x = v.getInt32(4, true), y = v.getInt32(8, true), z = v.getInt32(12, true)
        for (let i = 0; i < n; i++) {
            const o = HEAD + i * SAMPLE, q = [0, 1, 2].map(k => v.getInt16(o + 6 + k * 2, true) / 32767)
            x += v.getInt16(o, true); y += v.getInt16(o + 2, true); z += v.getInt16(o + 4, true)
            this.pos.set([x / 100, y / 100, z / 100], i * 3)
            this.rot.set([q[0], q[1], q[2], Math.sqrt(Math.max(0, 1 - q[0] ** 2 - q[1] ** 2 - q[2] ** 2))], i * 4)
            this.dist[i] = v.getUint16(o + 12, true) / 4 - BEFORE_LINE
            this.flags[i] = v.getUint8(o + 14)
        }
    }

    /** The last sample is the moment it crossed the line, which is not on the beat. */
    private time(i: number) { return i === this.n - 1 ? Math.max(this.timeMs, (i - 1) * 1000 / RATE + 1) : i * 1000 / RATE }
    private index(ms: number) { return clamp(Math.floor(ms * RATE / 1000), 0, this.n - 2) }

    at(ms: number, pos: THREE.Vector3, quat: THREE.Quaternion): { nitro: boolean, brake: boolean, dist: number, speed: number } {
        const i = this.index(ms), t0 = this.time(i), t1 = this.time(i + 1), k = clamp((ms - t0) / (t1 - t0), 0, 1), P = this.pos
        // a smooth curve through the samples, except where it was put back on the road
        const p0 = Math.max(0, i - 1), p3 = Math.min(this.n - 1, i + 2), jump = (a: number, b: number) => Math.hypot(P[a * 3] - P[b * 3], P[a * 3 + 2] - P[b * 3 + 2]) > 16
        const c = (o: number) => {
            const a = P[i * 3 + o], b = P[(i + 1) * 3 + o]
            if (jump(i, i + 1)) return k < 0.5 ? a : b
            const m0 = jump(p0, i) ? b - a : (b - P[p0 * 3 + o]) / 2, m1 = jump(i + 1, p3) || p3 >= this.n - 1 ? b - a : (P[p3 * 3 + o] - a) / 2, k2 = k * k, k3 = k2 * k
            return (2 * k3 - 3 * k2 + 1) * a + (k3 - 2 * k2 + k) * m0 + (3 * k2 - 2 * k3) * b + (k3 - k2) * m1
        }
        pos.set(c(0), c(1), c(2))
        this.a.fromArray(this.rot, i * 4).normalize(); this.b.fromArray(this.rot, (i + 1) * 4).normalize()
        quat.copy(this.a).slerp(this.b, k)
        const d = this.dist[i + 1] - this.dist[i]
        return { nitro: !!(this.flags[i] & Flag.Nitro), brake: !!(this.flags[i] & Flag.Brake), dist: this.dist[i] + d * k, speed: d / (t1 - t0) * 1000 }
    }

    /** When it passed this point of the race (ms). */
    private hint = 0
    timeAt(dist: number): number {
        let i = this.hint
        if (this.dist[i] > dist) i = 0
        while (i < this.n - 2 && this.dist[i + 1] < dist) i++
        this.hint = i
        const d = this.dist[i + 1] - this.dist[i]
        return this.time(i) + (d > 0.01 ? clamp((dist - this.dist[i]) / d, 0, 1) : 0) * (this.time(i + 1) - this.time(i))
    }
}

/** Purple is the best time on the track, whoever drove it; blue is your own; white is the runner-up when the record is yours. */
export const ghostColor = (g: GhostInfo) => g.record ? '#b06bff' : g.mine ? '#3fa9ff' : '#dfe6ee'

/** Washes a car material in one colour: light and dark stay, so the shape, the stripes and the parts can still be made out. */
function tint(mat: THREE.Material, color: THREE.Color) {
    const compile = mat.onBeforeCompile, key = mat.customProgramCacheKey()
    mat.onBeforeCompile = (s, r) => {
        compile.call(mat, s, r)
        s.uniforms.uGhost = { value: color }
        s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform vec3 uGhost;\nvoid main() {')
            .replace('#include <dithering_fragment>', '#include <dithering_fragment>\n gl_FragColor.rgb = mix(gl_FragColor.rgb, uGhost * (0.30 + 1.15 * dot(gl_FragColor.rgb, vec3(0.3, 0.55, 0.15))), 0.8);')
    }
    mat.customProgramCacheKey = () => key + '|ghost'
}

/** Name and time above the car. */
function label(g: GhostInfo): THREE.Sprite {
    const c = document.createElement('canvas'), x = c.getContext('2d')!, name = g.mine ? g.record ? 'Your record' : 'Your best' : g.name.slice(0, 18)
    c.width = 512; c.height = 96
    const font = (w: number) => `${w} 50px "Archivo Variable", "Arial Narrow", sans-serif`
    x.font = font(760)
    const w = Math.min(500, x.measureText(name).width + 44)
    x.fillStyle = 'rgba(20, 23, 28, .82)'; x.beginPath(); x.roundRect(256 - w / 2, 10, w, 72, 12); x.fill()
    x.fillStyle = ghostColor(g); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(name, 256, 49, 460)
    const map = new THREE.CanvasTexture(c)
    map.colorSpace = THREE.SRGBColorSpace
    const s = new THREE.Sprite(softBlend(new THREE.SpriteMaterial({ map, fog: false })))
    s.scale.set(3.7, 0.69, 1)
    s.renderOrder = 8
    return s
}

/** The car as it was then, with its own parts and stripes, see-through and washed in the colour that says whose it is. */
export class GhostCar {
    readonly drive: GhostDrive
    readonly model: RaceCarModel
    private solid: THREE.Material[] = []
    private tag: THREE.Sprite
    private glow: { value: THREE.Color } | null = null
    private color: THREE.Color
    private spin = 0
    private shown = 0
    dist = 0

    constructor(readonly info: GhostInfo, private scene: THREE.Scene) {
        this.drive = new GhostDrive(info.data, info.timeMs)
        this.model = buildCar(info.carId, undefined as never, { ...info.cosmetics, underglow: ghostColor(info) })
        this.color = new THREE.Color(ghostColor(info))
        this.model.setLights(0, false)
        this.seeThrough()
        this.tag = label(info)
        scene.add(this.model.group, this.tag)
        this.model.group.visible = this.tag.visible = false
    }

    private seeThrough() {
        const seen = new Set<THREE.Material>(), hide = new THREE.MeshBasicMaterial({ colorWrite: false, transparent: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 8 }), meshes: THREE.Mesh[] = []
        this.model.group.traverse(o => { if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh) })
        for (const m of meshes) {
            m.castShadow = m.receiveShadow = false
            const mat = m.material as THREE.Material
            if (mat instanceof THREE.ShaderMaterial && mat.uniforms.uC) this.glow = mat.uniforms.uC as { value: THREE.Color }
            if (mat.name === 'carGlass' || mat.name === 'car') {
                if (!seen.has(mat)) { seen.add(mat); softBlend(mat); tint(mat, this.color); this.solid.push(mat) }
                m.renderOrder = 6
                if (mat.name === 'carGlass') continue
                // first only its depth, so the seats and the far side do not shine through the doors
                const depth = m instanceof THREE.InstancedMesh ? new THREE.InstancedMesh(m.geometry, hide, m.count) : new THREE.Mesh(m.geometry, hide)
                if (depth instanceof THREE.InstancedMesh) depth.instanceMatrix = (m as THREE.InstancedMesh).instanceMatrix
                depth.frustumCulled = m.frustumCulled
                depth.renderOrder = 5
                m.add(depth)
            }
        }
    }

    /** `near` = how far the player is; right next to you it fades so it never blocks the view. */
    update(dt: number, ms: number, racing: boolean, player: THREE.Vector3, eye: THREE.Vector3) {
        const g = this.model.group, left = this.drive.timeMs - ms
        const s = this.drive.at(Math.max(0, ms), g.position, g.quaternion)
        this.dist = s.dist
        const near = Math.min(g.position.distanceTo(player), g.position.distanceTo(eye))
        const goal = !racing || left < -400 ? 0 : 0.15 + 0.5 * clamp((near - 2.5) / 6, 0, 1)
        this.shown += (goal - this.shown) * Math.min(1, dt * 5)
        g.visible = this.shown > 0.02
        this.tag.visible = g.visible && near > 9 && near < 220
        for (const m of this.solid) m.opacity = this.shown
        // the glow on the road only from a distance, where it helps to find the car
        this.glow?.value.copy(this.color).multiplyScalar(this.shown * 0.8 * clamp((near - 5) / 14, 0, 1))
        this.spin -= s.speed / this.model.dims.wheelRadius * dt
        for (const w of this.model.wheels) w.rotation.x = this.spin
        this.model.setLights(s.brake ? 1 : 0, false)
        this.tag.position.copy(g.position); this.tag.position.y += this.model.dims.height + 1.1
        // readable from a distance, never huge up close
        this.tag.scale.set(3.7, 0.69, 1).multiplyScalar(clamp(near / 20, 0.6, 4))
        ;(this.tag.material as THREE.SpriteMaterial).opacity = clamp(this.shown * 1.7, 0, 1)
    }

    dispose() {
        this.scene.remove(this.model.group, this.tag)
        this.model.dispose()
        ;(this.tag.material as THREE.SpriteMaterial).map?.dispose()
        this.tag.material.dispose()
    }
}
