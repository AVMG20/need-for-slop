// Instanced soft discs / cones for the light field textures.
import * as THREE from 'three'

export class CustomQuads {
    readonly mesh: THREE.Mesh
    private a!: THREE.InstancedBufferAttribute      // u, v, ru, rv
    private b!: THREE.InstancedBufferAttribute      // yaw, spread, y, -
    private c!: THREE.InstancedBufferAttribute      // rgb
    private n = 0
    private cap = 0
    private geo = new THREE.InstancedBufferGeometry()

    constructor() {
        this.geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3))
        this.geo.setIndex([0, 1, 2, 0, 2, 3])
        this.mesh = new THREE.Mesh(this.geo, new THREE.ShaderMaterial({
            vertexShader: /* glsl */`
                attribute vec4 iA, iB; attribute vec3 iC;
                varying vec2 vP; varying vec3 vC; varying vec2 vS;
                void main() {
                    vP = position.xy; vC = iC; vS = iB.yz;
                    vec2 q = position.xy;
                    if (iB.y > 0.0) {
                        // cone: x across, y forward 0..1; heading forward = (-sin, -cos)
                        vec2 f = vec2(-sin(iB.x), -cos(iB.x)), r = vec2(cos(iB.x), -sin(iB.x));
                        q = f * (position.y * 0.5 + 0.5) + r * position.x * (iB.y + 0.06);
                    }
                    gl_Position = vec4((iA.xy + q * iA.zw) * 2.0 - 1.0, 0.0, 1.0);
                }`,
            fragmentShader: /* glsl */`
                varying vec2 vP; varying vec3 vC; varying vec2 vS;
                void main() {
                    float k;
                    if (vS.x > 0.0) {
                        // two overlapping beams with a flat cut-off
                        float t = vP.y * 0.5 + 0.5, k0 = 0.0;
                        for (int i = -1; i <= 1; i += 2) {
                            float x = vP.x - float(i) * mix(0.075, 0.24, smoothstep(0.0, 0.30, t)), w = mix(0.045, 0.70, pow(t, 0.72));
                            k0 += 1.0 - smoothstep(w * 0.62, w, abs(x));
                        }
                        k = min(1.25, k0 * 0.75) * smoothstep(0.0, 0.10, t) * mix(1.15, 0.0, smoothstep(0.05, 1.0, t)) ;
                    } else {
                        float r = length(vP);
                        k = pow(max(0.0, 1.0 - r * r), 1.6);
                    }
                    vec3 c = vC * k;
                    gl_FragColor = vec4(c, dot(c, vec3(0.3333)) * vS.y);
                }`,
            blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor,
            transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide,
        }))
        this.mesh.frustumCulled = false
    }

    begin(capacity: number) {
        if (capacity > this.cap) {
            this.cap = Math.max(capacity, 16)
            this.a = new THREE.InstancedBufferAttribute(new Float32Array(this.cap * 4), 4)
            this.b = new THREE.InstancedBufferAttribute(new Float32Array(this.cap * 4), 4)
            this.c = new THREE.InstancedBufferAttribute(new Float32Array(this.cap * 3), 3)
            for (const x of [this.a, this.b, this.c]) x.setUsage(THREE.DynamicDrawUsage)
            this.geo.dispose()
            this.geo.setAttribute('iA', this.a); this.geo.setAttribute('iB', this.b); this.geo.setAttribute('iC', this.c)
        }
        this.n = 0
    }
    add(u: number, v: number, ru: number, rv: number, yaw: number, spread: number, r: number, g: number, b: number, y: number) {
        if (this.n >= this.cap) return
        const i = this.n++
        this.a.setXYZW(i, u, v, ru, rv); this.b.setXYZW(i, yaw, spread, y, 0); this.c.setXYZ(i, r, g, b)
    }
    end() {
        this.geo.instanceCount = this.n
        this.a.needsUpdate = this.b.needsUpdate = this.c.needsUpdate = true
    }
    dispose() { this.geo.dispose(); (this.mesh.material as THREE.Material).dispose() }
}
