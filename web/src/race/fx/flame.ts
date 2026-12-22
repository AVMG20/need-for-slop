// Exhaust fire: the nitro jet (a hard-edged flame with a chain of shock diamonds) and the short pops when shifting or
// lifting. One mesh per tail pipe, shaped in the vertex shader, drawn in flat colour bands.
import * as THREE from 'three'
import { softBlend } from '../look'

const VERT = /* glsl */`
uniform float uTime, uPower, uSeed;
varying float vT; varying vec3 vN, vV;
void main() {
    float t = position.z;                                   // 0 at the pipe .. 1 at the tip
    vT = t;
    float wob = sin(uTime * 47.0 + uSeed - t * 9.0) * 0.12 + sin(uTime * 83.0 + uSeed * 2.0 - t * 17.0) * 0.07;
    float body = pow(1.0 - t, 0.75) * (0.75 + 0.55 * smoothstep(0.0, 0.18, t));
    float diamonds = 1.0 + 0.26 * cos(t * 26.0 - 0.4) * (1.0 - t);
    float r = 0.085 * body * diamonds * (0.55 + 0.75 * uPower);
    vec3 p = vec3(position.xy * r, 0.0);
    float len = 0.25 + 1.55 * uPower * (1.0 + 0.10 * sin(uTime * 61.0 + uSeed));
    p.z = t * len;
    p.x += wob * t * t * 0.16; p.y += (wob * 0.10 + 0.05) * t * t;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    vN = normalMatrix * vec3(position.xy, 0.25); vV = -mv.xyz;
    gl_Position = projectionMatrix * mv;
}`
const FRAG = /* glsl */`
uniform vec3 uColor; uniform float uPower, uPop;
varying float vT; varying vec3 vN, vV;
void main() {
    float f = abs(dot(normalize(vN), normalize(vV)));       // 1 in the middle of the jet, 0 at its outline
    float d = 0.5 + 0.5 * cos(vT * 26.0 - 0.4);             // the diamonds
    float heat = f * (1.15 - vT) + d * (1.0 - vT) * 0.42;
    vec3 outer = mix(uColor * 1.5, vec3(2.6, 0.75, 0.12), uPop);
    vec3 inner = mix(uColor * 2.6 + 0.8, vec3(3.4, 1.9, 0.5), uPop);
    vec3 col = heat > 0.92 ? vec3(4.4, 4.3, 4.0) : heat > 0.52 ? inner : outer;
    if (heat < 0.16) discard;
    gl_FragColor = vec4(col, heat > 0.52 ? 1.0 : 0.82);
}`

let geo: THREE.BufferGeometry | null = null
function jetGeometry() {
    if (geo) return geo
    const SEG = 10, ROWS = 26, pos: number[] = [], idx: number[] = []
    for (let i = 0; i <= ROWS; i++) for (let k = 0; k <= SEG; k++) { const a = k / SEG * Math.PI * 2; pos.push(Math.cos(a), Math.sin(a), i / ROWS) }
    for (let i = 0; i < ROWS; i++) for (let k = 0; k < SEG; k++) { const a = i * (SEG + 1) + k, b = a + SEG + 1; idx.push(a, b, a + 1, a + 1, b, b + 1) }
    geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    geo.setIndex(idx)
    return geo
}

export class ExhaustFlame {
    readonly group = new THREE.Group()
    /** how bright it is right now, 0..1 (for light on the road) */
    power = 0
    private pop = 0
    private mats: THREE.ShaderMaterial[] = []
    constructor(pipes: THREE.Vector3[], color: string) {
        for (const p of pipes.slice(0, 4)) {
            const mat = softBlend(new THREE.ShaderMaterial({
                vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide,
                uniforms: { uTime: { value: 0 }, uPower: { value: 0 }, uPop: { value: 0 }, uSeed: { value: Math.random() * 50 }, uColor: { value: new THREE.Color(color) } },
            }))
            const m = new THREE.Mesh(jetGeometry(), mat)
            m.position.copy(p)
            m.frustumCulled = false
            m.renderOrder = 6
            this.mats.push(mat)
            this.group.add(m)
        }
        this.group.visible = false
    }
    /** One bang out of the exhaust. */
    bang(strength: number) { this.pop = Math.max(this.pop, strength) }
    update(dt: number, nitro: boolean, time: number) {
        this.pop = Math.max(0, this.pop - dt * 7)
        const target = nitro ? 1 : this.pop * 0.55
        this.power += (target - this.power) * Math.min(1, dt * (target > this.power ? 40 : 14))
        this.group.visible = this.power > 0.03
        if (!this.group.visible) return
        for (const m of this.mats) { m.uniforms.uTime.value = time; m.uniforms.uPower.value = this.power; m.uniforms.uPop.value = nitro ? 0 : 1 }
    }
    dispose() { this.group.removeFromParent(); this.mats.forEach(m => m.dispose()) }
}
