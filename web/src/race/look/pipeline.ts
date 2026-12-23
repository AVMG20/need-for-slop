// Renderer and post chain, used by the race, the garage and every preview.
//   scene (HDR, MSAA) -> ink lines + wet road reflections -> bloom (light sources only) -> motion blur, speed effects, grade
//   -> FXAA (the ink lines) -> screen
// Convention: lit surfaces stay in 0..1; only real light sources go above 1 and those are the only things that glow.
// The alpha channel of the scene buffer carries a surface mask written by the toon materials: 1 ink, 0 none, 2 hero (cars),
// negative = mirror strength of a wet surface.
import * as THREE from 'three'
import { applyLook, defaultLook, neutralGrade, type LookState } from './uniforms'
import { ShadowRig } from './shadows'

export type Quality = 'low' | 'high'

/** Speed effects, all 0..1. Set by the drive code every frame. */
export interface SpeedFx {
    /** motion blur + slight edge stretch */
    speed: number
    /** nitro: stronger stretch and a tint at the screen edges */
    nitro: number
    /** wind streaks at the screen edges */
    lines: number
    /** impact flash */
    flash: number
    /** 0..1 fade to black (countdown, busted) */
    fade: number
    tint: THREE.Color
}

export interface Pipeline {
    renderer: THREE.WebGLRenderer
    canvas: HTMLCanvasElement
    quality: Quality
    fx: SpeedFx
    setSpeedFx(fx: Partial<SpeedFx>): void
    /** Call when the container changed size (also after setScale). */
    resize(): void
    render(scene: THREE.Scene, camera: THREE.Camera, dt: number): void
    /** Compiles every shader the scene needs without freezing the page; await it behind the loading screen, before the first render. */
    prepare(scene: THREE.Scene, camera: THREE.Camera): Promise<void>
    /** Internal resolution factor for adaptive quality, 0.5..1. */
    setScale(s: number): void
    dispose(): void
}

const VERT = /* glsl */`varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`
const DEPTH = /* glsl */`
uniform float uNear, uFar;
float viewZ(float d) { return uNear * uFar / (uFar - d * (uFar - uNear)); }          // positive metres
float invZ(float d) { return (uFar - d * (uFar - uNear)) / (uNear * uFar); }`

const INK = /* glsl */`
varying vec2 vUv;
uniform sampler2D tScene, tDepth;
uniform vec2 uTexel;
uniform vec3 uInk; uniform vec2 uInkP; uniform float uPx;
uniform mat4 uProj, uInvProj, uView, uInvView;
uniform vec3 uFogC; uniform float uMiss;
uniform float uTime;
${DEPTH}
float iz(vec2 uv) { return invZ(texture2D(tDepth, uv).r); }
vec3 viewPos(vec2 uv, float d) { vec4 p = uInvProj * vec4(vec3(uv, d) * 2.0 - 1.0, 1.0); return p.xyz / p.w; }
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float noise(vec2 p) { vec2 i = floor(p), g = fract(p); g = g * g * (3.0 - 2.0 * g);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), g.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), g.x), g.y); }
void main() {
    vec4 s = texture2D(tScene, vUv);
    vec3 col = s.rgb;
    if (!(col.r >= 0.0 && col.g >= 0.0 && col.b >= 0.0)) col = max(vec3(0.0), vec3(col.r >= 0.0 ? col.r : 0.0, col.g >= 0.0 ? col.g : 0.0, col.b >= 0.0 ? col.b : 0.0));
    col = min(col, vec3(24.0));
    float d = texture2D(tDepth, vUv).r;
#ifdef SSR
    if (s.a < -0.02 && d < 1.0) {
        vec3 p = viewPos(vUv, d);
        vec3 wp = (uInvView * vec4(p, 1.0)).xyz;
        // long soft ripples stretch the reflections towards the viewer
        vec2 w = vec2(noise(wp.xz * vec2(2.3, 2.1)) - 0.5, noise(wp.zx * vec2(1.9, 2.6) + 7.0) - 0.5) * 0.035 + (hash(gl_FragCoord.xy + fract(uTime) * 61.0) - 0.5) * 0.006;
        vec3 n = normalize((uView * vec4(w.x, 1.0, w.y, 0.0)).xyz);
        vec3 v = normalize(p), r = reflect(v, n);
        vec3 refl = uFogC * uMiss; float hit = 0.0;
        float dt = 0.10 + -p.z * 0.012, t = 0.12 + -p.z * 0.010;
        vec2 uv = vUv; vec3 q = p;
        for (int i = 0; i < 34; i++) {
            q = p + r * t;
            if (q.z > -0.2) break;
            vec4 c = uProj * vec4(q, 1.0); uv = c.xy / c.w * 0.5 + 0.5;
            if (uv.x < 0.0 || uv.x > 1.0 || uv.y > 1.0 || uv.y < 0.0) break;
            float sd = texture2D(tDepth, uv).r, sz = viewZ(sd), dz = -q.z - sz;
            if (dz > 0.0 && dz < dt * 1.6 + 0.6 && sd < 1.0) { hit = 1.0; break; }
            t += dt; dt *= 1.14;
        }
        if (hit > 0.5) {
            float lo = t - dt, hi = t;
            for (int i = 0; i < 5; i++) {
                float m = (lo + hi) * 0.5; q = p + r * m;
                vec4 c = uProj * vec4(q, 1.0); vec2 u2 = c.xy / c.w * 0.5 + 0.5;
                if (-q.z > viewZ(texture2D(tDepth, u2).r)) { hi = m; uv = u2; } else lo = m;
            }
            vec4 h = texture2D(tScene, uv);
            float e = smoothstep(0.0, 0.08, uv.x) * smoothstep(1.0, 0.92, uv.x) * smoothstep(1.0, 0.9, uv.y);
            refl = mix(refl, min(max(h.rgb, 0.0), vec3(5.0)), e * step(-0.02, h.a));
        }
        float fr = 0.12 + 0.88 * pow(1.0 - max(0.0, dot(-v, n)), 3.0);
        col = mix(col, refl, clamp(-s.a, 0.0, 1.0) * fr);
    }
#endif
    float ic = invZ(d), z = 1.0 / max(ic, 1e-6);
    float amt = clamp(s.a, 0.0, 1.0) * (1.0 - smoothstep(uInkP.y * 0.3, uInkP.y, z)) * uInkP.x;
    if (amt > 0.01) {
        vec2 o = uTexel * uPx * mix(1.35, 1.0, smoothstep(6.0, 30.0, z));
        float l = iz(vUv - vec2(o.x, 0.0)), r = iz(vUv + vec2(o.x, 0.0)), b = iz(vUv - vec2(0.0, o.y)), t = iz(vUv + vec2(0.0, o.y));
        // inverse depth is linear across flat faces, so its second difference is zero on them at any angle
        float hx = max(0.0, 2.0 * ic - l - r), hy = max(0.0, 2.0 * ic - b - t);
        float e = max(hx, hy) / max(ic, 1e-6);
        float edge = smoothstep(0.03, 0.10, e) * amt;
        col = mix(col, col * 0.16 + uInk, edge);
    }
    gl_FragColor = vec4(col, 1.0);
}`

const BRIGHT = /* glsl */`
varying vec2 vUv; uniform sampler2D tMap; uniform vec2 uTexel;
vec3 b(vec2 o) { vec3 c = texture2D(tMap, vUv + o * uTexel).rgb; float m = max(max(c.r, c.g), c.b); c *= smoothstep(1.0, 1.7, m); return c / (1.0 + m * 0.35); }
void main() { gl_FragColor = vec4((b(vec2(-0.5, -0.5)) + b(vec2(0.5, -0.5)) + b(vec2(-0.5, 0.5)) + b(vec2(0.5, 0.5)) ) * 0.25, 1.0); }`
const DOWN = /* glsl */`
varying vec2 vUv; uniform sampler2D tMap; uniform vec2 uTexel;
vec3 s(float x, float y) { return texture2D(tMap, vUv + vec2(x, y) * uTexel).rgb; }
void main() { gl_FragColor = vec4(s(0., 0.) * 0.25 + (s(-1., -1.) + s(1., -1.) + s(-1., 1.) + s(1., 1.)) * 0.125 + (s(-2., 0.) + s(2., 0.) + s(0., 2.) + s(0., -2.)) * 0.0625, 1.0); }`
const UP = /* glsl */`
varying vec2 vUv; uniform sampler2D tMap; uniform vec2 uTexel; uniform float uGain;
vec3 s(float x, float y) { return texture2D(tMap, vUv + vec2(x, y) * uTexel).rgb; }
void main() { gl_FragColor = vec4((s(0., 0.) * 4.0 + (s(-1., 0.) + s(1., 0.) + s(0., -1.) + s(0., 1.)) * 2.0 + s(-1., -1.) + s(1., -1.) + s(-1., 1.) + s(1., 1.)) / 16.0 * uGain, 1.0); }`

const FINAL = /* glsl */`
varying vec2 vUv;
uniform sampler2D tMap, tScene, tDepth, tBloom;
uniform mat4 uReproj;
uniform vec4 uFx; uniform float uFlash, uFade, uTime, uAspect, uBlur;
uniform vec3 uTint, uShadows, uHighlights; uniform vec4 uGrade;     // exposure, saturation, contrast, bloom
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
void main() {
    vec2 c = vUv - vec2(0.5, 0.54);
    vec2 ca = vec2(c.x * uAspect, c.y);
    float r = length(ca);
    vec3 col = texture2D(tMap, vUv).rgb;
#ifdef BLUR
    float self = texture2D(tScene, vUv).a;
    if (self < 1.5) {
        // camera motion blur for the world; cars stay sharp
        float d = min(texture2D(tDepth, vUv).r, 0.99995);
        vec4 pv = uReproj * vec4(vec3(vUv, d) * 2.0 - 1.0, 1.0);
        vec2 vel = (vUv - (pv.xy / pv.w * 0.5 + 0.5)) * uBlur;
        vel += c * (uFx.x * 0.006 + uFx.y * 0.022) * smoothstep(0.35, 1.0, r);
        float L = length(vel * vec2(uAspect, 1.0));
        vel *= min(1.0, 0.018 / max(L, 1e-5));
        if (L > 0.0012) {
            float j = hash(gl_FragCoord.xy + fract(uTime) * 91.0) - 0.5, w = 1.0;
            for (int i = 1; i < 7; i++) {
                vec2 u = vUv - vel * (float(i) + j) / 6.5;
                float k = step(texture2D(tScene, u).a, 1.5);
                col += texture2D(tMap, u).rgb * k; w += k;
            }
            col /= w;
        }
    }
#endif
#ifdef BLOOM
    col += texture2D(tBloom, vUv).rgb * uGrade.w;
#endif
    // wind streaks: thin, soft, rushing outwards
    if (uFx.z > 0.01) {
        float a = atan(ca.y, ca.x) / 6.2831853 + 0.5;
        for (int k = 0; k < 2; k++) {
            float N = k == 0 ? 210.0 : 140.0, id = floor(a * N), h = hash(vec2(id, 3.0 + float(k)));
            float ph = fract(uTime * (1.4 + h * 1.2) + h * 17.0);
            float on = step(0.80, hash(vec2(id, floor(uTime * (1.4 + h * 1.2) + h * 17.0))));
            float prof = 1.0 - abs(fract(a * N) - 0.5) * 2.0;
            float head = mix(0.45, 1.5, ph);
            float seg = smoothstep(head - 0.45, head, r) * (1.0 - smoothstep(head, head + 0.03, r));
            col += mix(vec3(1.0), uTint * 1.5, uFx.y * 0.7) * on * smoothstep(0.55, 1.0, prof) * seg * smoothstep(0.5, 0.9, r) * uFx.z * 0.22;
        }
    }
    col += uTint * uFx.y * 0.16 * smoothstep(0.55, 1.15, r);
    col += vec3(1.0, 0.94, 0.86) * uFlash * 0.4;
    // grade
    col *= uGrade.x;
    float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
    col *= mix(uShadows, uHighlights, smoothstep(0.04, 0.55, l));
    col = max(vec3(0.0), mix(vec3(l), col, uGrade.y));
    col = pow(col / 0.35, vec3(uGrade.z)) * 0.35;
    // shoulder on the brightest channel keeps the hue; only real light sources bleach to white
    float m = max(max(col.r, col.g), col.b), a0 = 0.78;
    if (m > a0) {
        float t = a0 + (1.0 - a0) * (1.0 - exp(-(m - a0) / (1.0 - a0) * 0.8));
        col = mix(col * t / m, vec3(t), smoothstep(1.3, 7.0, m) * 0.75);
    }
    col *= 1.0 - uFade;
    col = mix(col * 12.92, 1.055 * pow(max(col, vec3(0.0)), vec3(0.4166667)) - 0.055, step(0.0031308, col));
    col += (hash(gl_FragCoord.xy) - 0.5) / 255.0;
    gl_FragColor = vec4(col, 1.0);
}`

// FXAA 3.11 style edge search on perceptual luma
const AA = /* glsl */`
varying vec2 vUv; uniform sampler2D tMap; uniform vec2 uTexel;
float L(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
float T(vec2 u) { return L(texture2D(tMap, u).rgb); }
void main() {
    vec3 cM = texture2D(tMap, vUv).rgb;
    float m = L(cM), n = T(vUv + vec2(0., uTexel.y)), s = T(vUv - vec2(0., uTexel.y)), e = T(vUv + vec2(uTexel.x, 0.)), w = T(vUv - vec2(uTexel.x, 0.));
    float hi = max(m, max(max(n, s), max(e, w))), lo = min(m, min(min(n, s), min(e, w))), rng = hi - lo;
    if (rng < max(0.035, hi * 0.11)) { gl_FragColor = vec4(cM, 1.0); return; }
    float nw = T(vUv + vec2(-uTexel.x, uTexel.y)), ne = T(vUv + uTexel), sw = T(vUv - uTexel), se = T(vUv + vec2(uTexel.x, -uTexel.y));
    float eH = abs(nw + sw - 2. * w) + abs(n + s - 2. * m) * 2. + abs(ne + se - 2. * e), eV = abs(nw + ne - 2. * n) + abs(w + e - 2. * m) * 2. + abs(sw + se - 2. * s);
    bool hz = eH >= eV;
    float l1 = hz ? s : w, l2 = hz ? n : e, g1 = abs(l1 - m), g2 = abs(l2 - m);
    float step1 = hz ? uTexel.y : uTexel.x, la;
    if (g1 >= g2) { step1 = -step1; la = 0.5 * (l1 + m); } else la = 0.5 * (l2 + m);
    float g = 0.25 * max(g1, g2);
    vec2 uv = vUv; if (hz) uv.y += step1 * 0.5; else uv.x += step1 * 0.5;
    vec2 off = hz ? vec2(uTexel.x, 0.) : vec2(0., uTexel.y);
    vec2 u1 = uv - off, u2 = uv + off; float d1 = T(u1) - la, d2 = T(u2) - la; bool r1 = abs(d1) >= g, r2 = abs(d2) >= g;
    for (int i = 0; i < 9; i++) {
        float q = i < 4 ? 1.0 : i < 7 ? 2.0 : 5.0;
        if (!r1) { u1 -= off * q; d1 = T(u1) - la; r1 = abs(d1) >= g; }
        if (!r2) { u2 += off * q; d2 = T(u2) - la; r2 = abs(d2) >= g; }
        if (r1 && r2) break;
    }
    float a = hz ? vUv.x - u1.x : vUv.y - u1.y, b = hz ? u2.x - vUv.x : u2.y - vUv.y;
    float len = a + b, dm = min(a, b); bool less = m < la;
    float po = ((a < b ? d1 : d2) < 0.0) != less ? 0.5 - dm / len : 0.0;
    float sub = clamp(abs((2. * (n + s + e + w) + nw + ne + sw + se) / 12. - m) / rng, 0., 1.); sub = smoothstep(0., 1., sub); sub = sub * sub * 0.55;
    po = max(po, sub);
    uv = vUv; if (hz) uv.y += po * step1; else uv.x += po * step1;
    gl_FragColor = vec4(texture2D(tMap, uv).rgb, 1.0);
}`

class Quad {
    private mesh: THREE.Mesh
    private cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
    constructor() {
        const g = new THREE.BufferGeometry()
        g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3))
        g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 2, 0, 0, 2]), 2))
        this.mesh = new THREE.Mesh(g)
        this.mesh.frustumCulled = false
    }
    draw(r: THREE.WebGLRenderer, m: THREE.ShaderMaterial, target: THREE.WebGLRenderTarget | null) {
        this.mesh.material = m
        r.setRenderTarget(target)
        r.render(this.mesh, this.cam)
    }
    dispose() { this.mesh.geometry.dispose() }
}

const pass = (frag: string, uniforms: Record<string, THREE.IUniform>, defines: Record<string, string> = {}, add = false) => new THREE.ShaderMaterial({
    vertexShader: VERT, fragmentShader: frag, uniforms, defines, depthTest: false, depthWrite: false, toneMapped: false,
    blending: add ? THREE.CustomBlending : THREE.NoBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: add,
})
const v = <T>(value: T) => ({ value })

export function createPipeline(container: HTMLElement, quality: Quality): Pipeline {
    const high = quality === 'high'
    const renderer = new THREE.WebGLRenderer({ antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' })
    renderer.outputColorSpace = THREE.SRGBColorSpace
    renderer.toneMapping = THREE.NoToneMapping
    renderer.shadowMap.enabled = true
    renderer.info.autoReset = false     // render() resets it, so info.render covers the whole frame
    renderer.shadowMap.type = THREE.PCFSoftShadowMap
    const canvas = renderer.domElement
    canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block'
    container.appendChild(canvas)

    const fallback = defaultLook()
    fallback.grade = neutralGrade()
    let look: LookState = fallback
    ShadowRig.install(renderer, () => look.shadows)

    const basePR = Math.min(window.devicePixelRatio || 1, high ? 1.5 : 1)
    let scale = 1, W = 1, H = 1
    const fx: SpeedFx = { speed: 0, nitro: 0, lines: 0, flash: 0, fade: 0, tint: new THREE.Color(0.35, 0.75, 1) }

    const hdr = (w: number, h: number) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false })
    const sceneRT = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: high ? 4 : 0, depthTexture: new THREE.DepthTexture(1, 1, THREE.UnsignedIntType) })
    const inkRT = hdr(1, 1)
    const ldrRT = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false })
    const LEVELS = high ? 6 : 4
    const down = Array.from({ length: LEVELS }, () => hdr(1, 1))

    const texel = v(new THREE.Vector2())
    const near = v(0.1), far = v(1000), time = v(0)
    const proj = v(new THREE.Matrix4()), invProj = v(new THREE.Matrix4()), view = v(new THREE.Matrix4()), invView = v(new THREE.Matrix4())
    const inkU = {
        tScene: v(sceneRT.texture), tDepth: v(sceneRT.depthTexture), uTexel: texel, uNear: near, uFar: far, uTime: time,
        uInk: v(new THREE.Color()), uInkP: v(new THREE.Vector2()), uPx: v(1), uProj: proj, uInvProj: invProj, uView: view, uInvView: invView, uFogC: v(new THREE.Color()), uMiss: v(0.55),
    }
    const inkMat = pass(INK, inkU), inkWetMat = pass(INK, inkU, { SSR: '1' })
    const stepU = { tMap: v(null as THREE.Texture | null), uTexel: v(new THREE.Vector2()), uGain: v(1) }
    const brightMat = pass(BRIGHT, stepU), downMat = pass(DOWN, stepU), upMat = pass(UP, stepU, {}, true)
    const reproj = v(new THREE.Matrix4())
    const finU = {
        tMap: v(inkRT.texture), tScene: v(sceneRT.texture), tDepth: v(sceneRT.depthTexture), tBloom: v(down[0].texture), uReproj: reproj,
        uFx: v(new THREE.Vector4()), uFlash: v(0), uFade: v(0), uTime: time, uAspect: v(1), uBlur: v(0),
        uTint: v(fx.tint), uShadows: v(new THREE.Color()), uHighlights: v(new THREE.Color()), uGrade: v(new THREE.Vector4()),
    }
    const finalMat = pass(FINAL, finU, high ? { BLOOM: '1', BLUR: '1' } : { BLOOM: '1' })
    const aaMat = pass(AA, { tMap: v(ldrRT.texture), uTexel: texel })
    const quad = new Quad()

    const resize = () => {
        const w = Math.max(1, container.clientWidth || window.innerWidth), h = Math.max(1, container.clientHeight || window.innerHeight)
        const pr = basePR * scale
        renderer.setPixelRatio(pr)
        renderer.setSize(w, h, false)
        W = Math.max(1, Math.floor(w * pr)); H = Math.max(1, Math.floor(h * pr))
        sceneRT.setSize(W, H); inkRT.setSize(W, H); ldrRT.setSize(W, H)
        down.forEach((t, i) => t.setSize(Math.max(2, W >> (i + 1)), Math.max(2, H >> (i + 1))))
        texel.value.set(1 / W, 1 / H)
        finU.uAspect.value = w / h
        inkU.uPx.value = Math.max(0.8, H / 1000)
    }
    resize()

    const vp = new THREE.Matrix4(), prevVp = new THREE.Matrix4()
    let lastCam: THREE.Camera | null = null
    let t = 0
    const pos = new THREE.Vector3(), lastPos = new THREE.Vector3()

    const bloom = (gain: number) => {
        if (gain <= 0) return
        const st = (m: THREE.ShaderMaterial, src: THREE.WebGLRenderTarget, dst: THREE.WebGLRenderTarget) => {
            stepU.tMap.value = src.texture
            stepU.uTexel.value.set(1 / src.width, 1 / src.height)
            quad.draw(renderer, m, dst)
        }
        st(brightMat, inkRT, down[0])
        for (let i = 1; i < LEVELS; i++) st(downMat, down[i - 1], down[i])
        for (let i = LEVELS - 1; i > 0; i--) { stepU.uGain.value = 0.85; st(upMat, down[i], down[i - 1]) }
    }

    return {
        renderer, canvas, quality, fx, resize,
        setSpeedFx(p) { const { tint, ...rest } = p; Object.assign(fx, rest); if (tint) fx.tint.copy(tint) },
        setScale(s) {
            s = Math.max(0.5, Math.min(1, s))
            if (Math.abs(s - scale) < 0.01) return
            scale = s
            resize()
        },
        async prepare(scene, camera) {
            look = (scene.userData.look as LookState | undefined) ?? fallback
            // shader variants depend on the target's colour space
            renderer.setRenderTarget(sceneRT)
            const done = renderer.compileAsync(scene, camera)
            renderer.setRenderTarget(null)
            await done
        },
        render(scene, camera, dt) {
            renderer.info.reset()
            t += dt
            time.value = t % 1000
            look = (scene.userData.look as LookState | undefined) ?? fallback
            scene.updateMatrixWorld()
            if (camera.parent === null) camera.updateMatrixWorld()
            look.beforeRender?.(renderer, scene, camera, dt)
            look.shadows?.update(camera)
            applyLook(look, t % 1000, true)
            const auto = renderer.autoClear
            renderer.autoClear = true
            renderer.setRenderTarget(sceneRT)
            renderer.render(scene, camera)
            renderer.autoClear = false

            const cam = camera as THREE.PerspectiveCamera
            near.value = cam.near; far.value = cam.far
            proj.value.copy(cam.projectionMatrix); invProj.value.copy(cam.projectionMatrixInverse)
            view.value.copy(cam.matrixWorldInverse); invView.value.copy(cam.matrixWorld)
            inkU.uInk.value.copy(look.ink.color); inkU.uInkP.value.set(look.ink.strength, look.ink.fade)
            inkU.uFogC.value.copy(look.fogColor)
            inkU.uMiss.value = look.night > 0.5 ? 0.55 : 1.1          // by day a puddle that shows nothing else shows the bright sky
            quad.draw(renderer, high && look.wet > 0 ? inkWetMat : inkMat, inkRT)

            const g = look.grade
            bloom(g.bloom)

            vp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)
            camera.getWorldPosition(pos)
            // no blur across camera cuts
            const cut = lastCam !== camera || pos.distanceTo(lastPos) > 12
            lastPos.copy(pos); lastCam = camera
            if (cut) prevVp.copy(vp)
            reproj.value.copy(vp).invert().premultiply(prevVp)
            prevVp.copy(vp)
            // blur is defined per 1/60 s so it does not grow when frames get slow
            finU.uBlur.value = dt > 0 ? Math.min(1, 1 / 60 / dt) * (0.30 * fx.speed + 0.25 * fx.nitro) : 0
            finU.uFx.value.set(fx.speed, fx.nitro, fx.lines, 0)
            finU.uFlash.value = fx.flash; finU.uFade.value = fx.fade
            finU.uShadows.value.copy(g.shadows); finU.uHighlights.value.copy(g.highlights)
            finU.uGrade.value.set(g.exposure, g.saturation, g.contrast, g.bloom)
            quad.draw(renderer, finalMat, ldrRT)
            quad.draw(renderer, aaMat, null)
            renderer.autoClear = auto
        },
        dispose() {
            for (const m of [inkMat, inkWetMat, brightMat, downMat, upMat, finalMat, aaMat]) m.dispose()
            sceneRT.depthTexture?.dispose()
            for (const r of [sceneRT, inkRT, ldrRT, ...down]) r.dispose()
            quad.dispose()
            renderer.dispose()
            renderer.forceContextLoss()
            canvas.remove()
        },
    }
}
