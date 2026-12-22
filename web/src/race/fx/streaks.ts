// Things that move too fast to have a shape: sparks (hot, glowing, bouncing), water drops and wind lines. Camera-facing
// slivers stretched along their velocity.
import * as THREE from 'three'
import { softBlend, TOON_PARS } from '../look/toon'
import { U } from '../look/uniforms'
import { upload } from './puffs'

const VERT = /* glsl */`
attribute vec3 iPos, iVel;
attribute vec4 iColor;      // rgb, alpha
attribute vec2 iShape;      // width, seconds of travel shown
varying vec2 vUv; varying vec4 vColor; varying vec3 vWorld;
void main() {
    vUv = uv; vColor = iColor; vWorld = iPos;
    vec4 mv = viewMatrix * vec4(iPos, 1.0);
    vec3 v = (viewMatrix * vec4(iVel, 0.0)).xyz * iShape.y;
    vec4 tail = mv - vec4(v, 0.0);
    // screen direction from head to tail, so a streak never folds over
    vec2 a = mv.xy / max(-mv.z, 0.05), b = tail.xy / max(-tail.z, 0.05);
    vec2 d = a - b; float l = length(d);
    vec2 dir = l > 1e-5 ? d / l : vec2(0.0, 1.0);
    float w = max(iShape.x, -mv.z * 0.0011);        // never thinner than about a pixel
    vec4 p = mix(tail, mv, position.y);
    p.xy += vec2(-dir.y, dir.x) * position.x * w + dir * (position.y - 0.5) * w;
    gl_Position = projectionMatrix * p;
}`
const FRAG = /* glsl */`
${TOON_PARS}
varying vec2 vUv; varying vec4 vColor;
uniform float uHot;
void main() {
    float x = abs(vUv.x - 0.5) * 2.0;
    float taper = uHot > 0.5 ? smoothstep(0.0, 0.85, vUv.y) : sin(vUv.y * 3.14159);
    float a = step(x, taper);
    if (a < 0.5) discard;
    vec3 col = vColor.rgb;
    if (uHot > 0.5) col = mix(col, vec3(6.0, 4.6, 2.6), smoothstep(0.55, 0.1, x) * smoothstep(0.4, 1.0, vUv.y) * step(0.45, vColor.a));
    else col = nrFog(col);
    gl_FragColor = vec4(col, vColor.a);
}`

interface Streak { x: number, y: number, z: number, vx: number, vy: number, vz: number, t: number, life: number, w: number, len: number, r: number, g: number, b: number, a: number, grav: number, drag: number, floor: number }

export class StreakSystem {
    readonly mesh: THREE.Mesh
    private live: Streak[] = []
    private pool: Streak[] = []
    private geo = new THREE.InstancedBufferGeometry()
    private attrs: THREE.InstancedBufferAttribute[]

    constructor(readonly max: number, private hot: boolean) {
        this.geo.setIndex([0, 1, 2, 2, 1, 3])
        this.geo.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, -0.5, 1, 0, 0.5, 1, 0], 3))
        this.geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 1, 1], 2))
        this.attrs = [3, 3, 4, 2].map(n => new THREE.InstancedBufferAttribute(new Float32Array(max * n), n).setUsage(THREE.DynamicDrawUsage))
        ;['iPos', 'iVel', 'iColor', 'iShape'].forEach((n, i) => this.geo.setAttribute(n, this.attrs[i]))
        this.geo.instanceCount = 0
        const mat = softBlend(new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { ...U, uHot: { value: hot ? 1 : 0 } }, side: THREE.DoubleSide }), hot)
        this.mesh = new THREE.Mesh(this.geo, mat)
        this.mesh.frustumCulled = false
        this.mesh.renderOrder = hot ? 6 : 5
        this.mesh.name = hot ? 'fx-sparks' : 'fx-streaks'
    }

    /** `len` = seconds of travel the streak covers, `floor` = height it bounces off (sparks). */
    spawn(x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, w: number, len: number, r: number, g: number, b: number, a = 1, grav = 0, drag = 0, floor = -1e9) {
        const p = this.live.length >= this.max ? this.live.shift()! : this.pool.pop() ?? ({} as Streak)
        p.x = x; p.y = y; p.z = z; p.vx = vx; p.vy = vy; p.vz = vz; p.t = 0; p.life = life; p.w = w; p.len = len
        p.r = r; p.g = g; p.b = b; p.a = a; p.grav = grav; p.drag = drag; p.floor = floor + 0.02
        this.live.push(p)
    }

    update(dt: number) {
        let n = 0
        const [pos, vel, col, shape] = this.attrs.map(a => a.array as Float32Array)
        for (const p of this.live) {
            p.t += dt
            if (p.t >= p.life) { this.pool.push(p); continue }
            const f = Math.exp(-p.drag * dt), u = p.t / p.life
            p.vx *= f; p.vz *= f; p.vy = p.vy * f - p.grav * dt
            p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt
            if (p.y < p.floor && p.vy < 0) { p.y = p.floor; p.vy *= -0.42; p.vx *= 0.75; p.vz *= 0.75 }
            this.live[n] = p
            pos[n * 3] = p.x; pos[n * 3 + 1] = p.y; pos[n * 3 + 2] = p.z
            vel[n * 3] = p.vx; vel[n * 3 + 1] = p.vy; vel[n * 3 + 2] = p.vz
            const cool = this.hot ? 1 - u * u : 1
            col[n * 4] = p.r * cool; col[n * 4 + 1] = p.g * cool * (this.hot ? 1 - u * 0.5 : 1); col[n * 4 + 2] = p.b * cool
            col[n * 4 + 3] = p.a * (this.hot ? 1 - u * 0.7 : Math.min(1, u * 8) * (1 - u))
            shape[n * 2] = p.w * (this.hot ? 1 - u * 0.6 : 1); shape[n * 2 + 1] = Math.min(p.len, p.t + 0.01)
            n++
        }
        this.live.length = n
        this.geo.instanceCount = n
        if (n) this.attrs.forEach(a => upload(a, n))
    }

    clear() { this.pool.push(...this.live); this.live.length = 0; this.geo.instanceCount = 0 }
    dispose() { this.geo.dispose(); (this.mesh.material as THREE.Material).dispose() }
}
