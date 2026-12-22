// Tyre marks on the road: a ring buffer of quads with a tread pattern, dark on asphalt, earth-coloured on loose ground.
import * as THREE from 'three'
import { softBlend, TOON_PARS } from '../look/toon'
import { U } from '../look/uniforms'

const VERT = /* glsl */`
attribute vec2 aInfo;       // birth time, strength (negative = furrow in loose ground)
varying vec2 vUv; varying float vA; varying vec3 vWorld; varying float vLoose;
uniform float uNow;
void main() {
    vUv = uv; vWorld = position;
    vLoose = step(aInfo.y, 0.0);
    vA = abs(aInfo.y) * clamp((55.0 - (uNow - aInfo.x)) / 12.0, 0.0, 1.0);
    gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
}`
const FRAG = /* glsl */`
${TOON_PARS}
varying vec2 vUv; varying float vA; varying float vLoose;
void main() {
    float x = abs(vUv.x - 0.5) * 2.0;
    float edge = 1.0 - smoothstep(0.72, 1.0, x);
    // two shoulders and a few broken lines, like a real black stripe
    float ribs = 0.72 + 0.28 * step(0.25, abs(fract(vUv.x * 4.0) - 0.5) * 2.0);
    float worn = smoothstep(0.12, 0.4, nrNoise(vWorld.xz * 5.0) + vA * 0.6);
    float a = vA * edge * ribs * worn;
    if (a < 0.02) discard;
    vec3 col = mix(vec3(0.018, 0.018, 0.024), vec3(0.10, 0.065, 0.04), vLoose);
    gl_FragColor = vec4(nrFog(col), a);
}`

interface End { x: number, y: number, z: number, rx: number, rz: number, v: number }

export class SkidMarks {
    readonly mesh: THREE.Mesh
    private pos: THREE.BufferAttribute
    private uv: THREE.BufferAttribute
    private info: THREE.BufferAttribute
    private mat: THREE.ShaderMaterial
    private next = 0
    private last: (End | null)[] = []
    constructor(private max: number) {
        const g = new THREE.BufferGeometry()
        const idx = new Uint32Array(max * 6)
        for (let q = 0; q < max; q++) { const v = q * 4; idx.set([v, v + 2, v + 1, v + 1, v + 2, v + 3], q * 6) }
        g.setIndex(new THREE.BufferAttribute(idx, 1))
        this.pos = new THREE.BufferAttribute(new Float32Array(max * 12), 3).setUsage(THREE.DynamicDrawUsage)
        this.uv = new THREE.BufferAttribute(new Float32Array(max * 8), 2).setUsage(THREE.DynamicDrawUsage)
        this.info = new THREE.BufferAttribute(new Float32Array(max * 8).fill(-1e6), 2).setUsage(THREE.DynamicDrawUsage)
        g.setAttribute('position', this.pos); g.setAttribute('uv', this.uv); g.setAttribute('aInfo', this.info)
        this.mat = softBlend(new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { ...U, uNow: { value: 0 } }, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 }))
        this.mesh = new THREE.Mesh(g, this.mat)
        this.mesh.frustumCulled = false
        this.mesh.renderOrder = 1
        this.mesh.name = 'fx-skids'
    }

    /** Continues (or starts) the mark of `key`; strength 0 lifts the pen. */
    add(key: number, x: number, y: number, z: number, dx: number, dz: number, strength: number, loose: boolean, time: number, width: number) {
        const prev = this.last[key]
        if (strength <= 0.06) { this.last[key] = null; return }
        const h = Math.hypot(dx, dz) || 1
        const cur: End = { x, y: y + 0.02, z, rx: -dz / h * width / 2, rz: dx / h * width / 2, v: prev?.v ?? 0 }
        if (!prev) { this.last[key] = cur; return }
        const d2 = (x - prev.x) ** 2 + (z - prev.z) ** 2
        if (d2 < 0.2) return
        if (d2 > 16) { this.last[key] = cur; return }
        cur.v = prev.v + Math.sqrt(d2)
        const q = this.next
        this.next = (q + 1) % this.max
        ;(this.pos.array as Float32Array).set([prev.x - prev.rx, prev.y, prev.z - prev.rz, prev.x + prev.rx, prev.y, prev.z + prev.rz, x - cur.rx, cur.y, z - cur.rz, x + cur.rx, cur.y, z + cur.rz], q * 12)
        ;(this.uv.array as Float32Array).set([0, prev.v, 1, prev.v, 0, cur.v, 1, cur.v], q * 8)
        const s = Math.min(0.78, strength * 0.85) * (loose ? -1 : 1)
        ;(this.info.array as Float32Array).set([time, s, time, s, time, s, time, s], q * 8)
        this.pos.addUpdateRange(q * 12, 12); this.uv.addUpdateRange(q * 8, 8); this.info.addUpdateRange(q * 8, 8)
        this.pos.needsUpdate = this.uv.needsUpdate = this.info.needsUpdate = true
        this.last[key] = cur
    }

    setTime(t: number) {
        this.mat.uniforms.uNow.value = t
    }
    /** Call once per frame after rendering: forgets what was uploaded. */
    flushed() { this.pos.clearUpdateRanges(); this.uv.clearUpdateRanges(); this.info.clearUpdateRanges() }
    clear() { (this.info.array as Float32Array).fill(-1e6); this.info.clearUpdateRanges(); this.info.needsUpdate = true; this.last.length = 0 }
    dispose() { this.mesh.geometry.dispose(); this.mat.dispose() }
}
