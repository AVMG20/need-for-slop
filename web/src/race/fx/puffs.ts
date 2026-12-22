// Cartoon smoke with real volume: every puff is a little lumpy cloud mesh, lit by the sun like everything else, so a
// trail of them melts into one cloud with a bright and a shaded side. Puffs swell, tumble, rise and are eaten away by a
// noise pattern from the edges in; nothing is see-through, so there is no sorting and no milky overlap.
import * as THREE from 'three'
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { toonMaterial } from '../look'

/** A cumulus: the outline of a few overlapping balls, with the creases kept in the normals. */
function cloudGeometry(detail: number): THREE.BufferGeometry {
    const src = new THREE.IcosahedronGeometry(1, detail)
    src.deleteAttribute('normal'); src.deleteAttribute('uv')
    const geo = mergeVertices(src)
    src.dispose()
    const balls: [THREE.Vector3, number][] = [[new THREE.Vector3(0, 0, 0), 0.66]]
    const N = 13
    for (let i = 0; i < N; i++) {
        const y = 1 - (i + 0.5) / N * 2, a = i * 2.39996 + 0.4, r = Math.sqrt(1 - y * y)
        const size = 0.33 + 0.13 * Math.abs(Math.sin(i * 12.9))
        balls.push([new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r).multiplyScalar(0.98 - size), size])
    }
    const p = geo.getAttribute('position')
    const nor = new Float32Array(p.count * 3)
    const d = new THREE.Vector3(), n = new THREE.Vector3(), best = new THREE.Vector3()
    for (let i = 0; i < p.count; i++) {
        d.fromBufferAttribute(p, i).normalize()
        let far = 0
        for (const [c, r] of balls) {
            const b = d.dot(c), q = b * b - c.lengthSq() + r * r
            if (q < 0) continue
            const t = b + Math.sqrt(q)
            if (t > far) { far = t; best.copy(d).multiplyScalar(t); n.copy(best).sub(c) }
        }
        p.setXYZ(i, d.x * far, d.y * far, d.z * far)
        // mostly the ball it belongs to, a bit of the whole cloud: soft lumps, one clear shadow side
        n.normalize().lerp(d, 0.45).normalize()
        nor.set([n.x, n.y, n.z], i * 3)
    }
    geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3))
    return geo
}

export interface PuffSpec {
    x: number; y: number; z: number
    vx: number; vy: number; vz: number
    /** seconds */
    life: number
    /** radius at birth and at the end */
    from: number; to: number
    r: number; g: number; b: number
    /** how fast it loses its speed */
    drag?: number
    /** upward pull (m/s^2), negative = falls */
    lift?: number
    /** share of its life after which it starts to dissolve (default 0.35) */
    hold?: number
    /** flatter than round, 0..1 */
    flat?: number
}

interface Puff extends Required<PuffSpec> { t: number; q: THREE.Quaternion; ax: THREE.Vector3; spin: number }

export class PuffSystem {
    readonly mesh: THREE.InstancedMesh
    private live: Puff[] = []
    private pool: Puff[] = []
    private erode: THREE.InstancedBufferAttribute
    private m = new THREE.Matrix4()
    private p = new THREE.Vector3()
    private s = new THREE.Vector3()
    private c = new THREE.Color()
    private turn = new THREE.Quaternion()

    constructor(readonly max: number, quality: 'low' | 'high') {
        const geo = cloudGeometry(quality === 'high' ? 5 : 3)
        this.erode = new THREE.InstancedBufferAttribute(new Float32Array(max * 2), 2).setUsage(THREE.DynamicDrawUsage)
        geo.setAttribute('aErode', this.erode)
        const mat = toonMaterial({
            name: 'puffs', ink: 0, soft: 0.05, wrap: 0.12, rim: 0.25, lamp: 0.55,
            glsl: {
                key: 'puff',
                parsVertex: 'attribute vec2 aErode; varying vec2 vErode; varying vec3 vLocal;',
                vertex: 'vErode = aErode; vLocal = position;',
                parsFragment: /* glsl */`
                    varying vec2 vErode; varying vec3 vLocal;
                    float puffNoise(vec3 p) { return nrNoise(p.xy * 1.9 + p.z * 2.3) * 0.62 + nrNoise(p.zy * 4.1 - p.x * 3.7) * 0.38; }`,
                albedo: /* glsl */`
                    {
                        // eaten from the rim inwards
                        float n = puffNoise(vLocal * 1.15 + vErode.y);
                        float cut = vErode.x;
                        float k = n * 0.86 + 0.09 - cut;
                        if (k < 0.0) discard;
                        diffuseColor.rgb *= 1.0 + 0.16 * step(k, 0.045) * step(0.02, cut);
                    }`,
            },
        })
        this.mesh = new THREE.InstancedMesh(geo, mat, max)
        this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
        this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3).setUsage(THREE.DynamicDrawUsage)
        this.mesh.frustumCulled = false
        this.mesh.count = 0
        this.mesh.name = 'fx-puffs'
        this.mesh.receiveShadow = true
    }

    get count() { return this.live.length }

    spawn(o: PuffSpec) {
        const p = this.live.length >= this.max ? this.live.shift()! : this.pool.pop() ?? ({ q: new THREE.Quaternion(), ax: new THREE.Vector3() } as Puff)
        p.x = o.x; p.y = o.y; p.z = o.z; p.vx = o.vx; p.vy = o.vy; p.vz = o.vz
        p.life = o.life; p.from = o.from; p.to = o.to; p.r = o.r; p.g = o.g; p.b = o.b
        p.drag = o.drag ?? 1.4; p.lift = o.lift ?? 0.4; p.hold = o.hold ?? 0.35; p.flat = o.flat ?? 0.12
        p.t = 0
        p.q.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize()
        p.ax.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize()
        p.spin = (Math.random() - 0.5) * 1.6
        this.live.push(p)
    }

    /** Puffs close to `eye` shrink away: smoke may pass the camera, not fill it. */
    update(dt: number, wind: THREE.Vector3, eye: THREE.Vector3) {
        let n = 0
        const e = this.erode.array as Float32Array
        for (const p of this.live) {
            p.t += dt
            if (p.t >= p.life) { this.pool.push(p); continue }
            const k = Math.exp(-p.drag * dt), u = p.t / p.life
            p.vx = p.vx * k + wind.x * (1 - k); p.vz = p.vz * k + wind.z * (1 - k)
            p.vy = p.vy * k + p.lift * dt
            p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt
            p.q.premultiply(this.turn.setFromAxisAngle(p.ax, p.spin * dt))
            // swells quickly, then slowly
            const d2 = Math.hypot(p.x - eye.x, p.y - eye.y, p.z - eye.z), near = Math.min(1, Math.max(0, (d2 - 1.2) / 4.3))
            const r = (p.from + (p.to - p.from) * (1 - (1 - u) ** 2.4)) * (0.15 + 0.85 * near)
            const squash = 1 - p.flat
            this.live[n] = p
            this.mesh.setMatrixAt(n, this.m.compose(this.p.set(p.x, p.y, p.z), p.q, this.s.set(r, r * squash, r)))
            this.mesh.setColorAt(n, this.c.setRGB(p.r, p.g, p.b))
            const d = Math.max(0, (u - p.hold) / (1 - p.hold))
            e[n * 2] = d * d * (3 - 2 * d) * 0.98
            e[n * 2 + 1] = p.spin * 40
            n++
        }
        this.live.length = n
        this.mesh.count = n
        if (!n) return
        upload(this.mesh.instanceMatrix, n); upload(this.mesh.instanceColor!, n); upload(this.erode, n)
    }

    clear() { this.pool.push(...this.live); this.live.length = 0; this.mesh.count = 0 }
    dispose() { this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); this.mesh.dispose() }
}

/** Marks only the used part of an instanced attribute for upload. */
export function upload(a: THREE.BufferAttribute, n: number) {
    a.clearUpdateRanges()
    a.addUpdateRange(0, n * a.itemSize)
    a.needsUpdate = true
}
