// Drawn impact flashes: a hot jagged star for a couple of frames and a ring that runs outwards. This is what makes a hit
// read as a hit.
import * as THREE from 'three'
import { softBlend } from '../look'
import { upload } from './puffs'

const VERT = /* glsl */`
attribute vec4 iPos;        // xyz, size
attribute vec4 iLook;       // progress 0..1, kind (0 star, 1 ring), seed, tint
varying vec2 vUv; varying vec4 vLook;
void main() {
    vUv = position.xy * 2.0; vLook = iLook;
    vec4 mv = viewMatrix * vec4(iPos.xyz, 1.0);
    float c = cos(iLook.z), s = sin(iLook.z);
    mv.xy += mat2(c, s, -s, c) * position.xy * iPos.w;
    mv.z += 0.6;
    gl_Position = projectionMatrix * mv;
}`
const FRAG = /* glsl */`
varying vec2 vUv; varying vec4 vLook;
float h(float n) { return fract(sin(n * 91.7 + vLook.z * 13.1) * 43758.5); }
void main() {
    float r = length(vUv), u = vLook.x;
    if (vLook.y < 0.5) {
        float a = atan(vUv.y, vUv.x) / 6.2831853 + 0.5, n = 11.0;
        float i = floor(a * n), f = abs(fract(a * n) - 0.5) * 2.0;
        // every ray has its own length, and they are pulled back in as it dies
        float ray = mix(0.30, 0.55 + 0.45 * h(i), pow(1.0 - f, 1.6)) * (1.0 - u * u);
        if (r > ray) discard;
        vec3 col = r < ray * 0.55 ? vec3(4.0, 3.7, 3.0) : mix(vec3(3.2, 1.5, 0.35), vec3(1.7, 2.3, 3.2), vLook.w);
        gl_FragColor = vec4(col, 1.0);
    } else {
        float w = 0.022 * (1.0 - u), R = 0.3 + 0.7 * (1.0 - pow(1.0 - u, 2.5));
        if (abs(r - R + w) > w) discard;
        gl_FragColor = vec4(vec3(1.0, 0.98, 0.93), 0.7);
    }
}`

interface Flash { x: number, y: number, z: number, size: number, t: number, life: number, kind: number, seed: number, tint: number }

export class FlashSystem {
    readonly mesh: THREE.Mesh
    private live: Flash[] = []
    private geo = new THREE.InstancedBufferGeometry()
    private pos: THREE.InstancedBufferAttribute
    private look: THREE.InstancedBufferAttribute
    constructor(private max = 40) {
        const q = new THREE.PlaneGeometry(1, 1)
        this.geo.index = q.index
        this.geo.setAttribute('position', q.getAttribute('position'))
        this.pos = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage)
        this.look = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage)
        this.geo.setAttribute('iPos', this.pos); this.geo.setAttribute('iLook', this.look)
        this.geo.instanceCount = 0
        this.mesh = new THREE.Mesh(this.geo, softBlend(new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG })))
        this.mesh.frustumCulled = false
        this.mesh.renderOrder = 7
        this.mesh.name = 'fx-flash'
    }
    star(x: number, y: number, z: number, size: number, tint = 0, life = 0.11) { this.add({ x, y, z, size, t: 0, life, kind: 0, seed: Math.random() * 6.28, tint }) }
    ring(x: number, y: number, z: number, size: number, life = 0.32) { this.add({ x, y, z, size, t: 0, life, kind: 1, seed: 0, tint: 0 }) }
    private add(f: Flash) { if (this.live.length >= this.max) this.live.shift(); this.live.push(f) }
    update(dt: number) {
        let n = 0
        const p = this.pos.array as Float32Array, l = this.look.array as Float32Array
        for (const f of this.live) {
            // shown for at least one frame, whatever the frame rate
            if (f.t >= f.life) continue
            this.live[n] = f
            p.set([f.x, f.y, f.z, f.size], n * 4); l.set([f.t / f.life, f.kind, f.seed, f.tint], n * 4)
            f.t += dt
            n++
        }
        this.live.length = n
        this.geo.instanceCount = n
        if (n) { upload(this.pos, n); upload(this.look, n) }
    }
    clear() { this.live.length = 0; this.geo.instanceCount = 0 }
    dispose() { this.geo.dispose(); (this.mesh.material as THREE.Material).dispose() }
}
