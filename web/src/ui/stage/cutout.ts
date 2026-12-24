// Small see-through pictures of 3D models, made on the menu renderer: cars (thumbs.ts) and parts (partPic.ts).
import * as THREE from 'three'
import { applyLook, defaultLook } from '../../race/look'
import { stage } from './stage'

let studio: { scene: THREE.Scene, rt: THREE.WebGLRenderTarget, out: THREE.WebGLRenderTarget, qs: THREE.Scene, qc: THREE.Camera, look: ReturnType<typeof defaultLook> } | null = null
let chain: Promise<unknown> = Promise.resolve()

function build() {
    const scene = new THREE.Scene(), look = defaultLook()
    look.sunDir.set(-.35, .85, -.6).normalize()
    const sun = new THREE.DirectionalLight(0xfff4e2, 2.8)
    sun.position.copy(look.sunDir).multiplyScalar(10)
    scene.add(sun, new THREE.HemisphereLight(0xdfe8fa, 0xb8a48c, 1.9))
    const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 })
    const out = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false })
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
        depthTest: false, depthWrite: false, blending: THREE.NoBlending, uniforms: { t: { value: rt.texture } },
        vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }',
        fragmentShader: 'uniform sampler2D t; varying vec2 v; void main(){ vec4 c = texture2D(t, vec2(v.x, 1. - v.y)); vec3 l = clamp(c.rgb / max(c.a, .001), 0., 1.); gl_FragColor = vec4(mix(l * 12.92, 1.055 * pow(l, vec3(1. / 2.4)) - .055, step(.0031308, l)), c.a); }',
    }))
    const qs = new THREE.Scene(); qs.add(quad)
    return studio = { scene, rt, out, qs, qc: new THREE.Camera(), look }
}

/** Runs one job at a time with a frame between them, so the menu keeps moving. */
export function queued<T>(job: () => Promise<T>): Promise<T> {
    const p = chain.then(() => new Promise(requestAnimationFrame)).then(job)
    chain = p.catch(() => {})
    return p
}

/** Draws `model` and returns the address of the picture. The model can be thrown away afterwards. */
export async function cutout(model: THREE.Object3D, camera: THREE.PerspectiveCamera, w: number, h: number): Promise<string> {
    const s = studio ?? build(), r = stage().pipe.renderer
    s.scene.add(model)
    const prev = r.getRenderTarget(), clear = r.getClearColor(new THREE.Color()), alpha = r.getClearAlpha(), auto = r.autoClear
    let px: Promise<Uint8Array>
    try {
        r.setRenderTarget(s.rt)
        const ready = r.compileAsync(s.scene, camera)       // no hitch for a shader that is new
        r.setRenderTarget(prev)
        await ready
        s.rt.setSize(w, h); s.out.setSize(w, h)
        applyLook(s.look, 0, false)
        r.autoClear = true
        r.setClearColor(0, 0)
        r.setRenderTarget(s.rt); r.render(s.scene, camera)
        r.setRenderTarget(s.out); r.render(s.qs, s.qc)
        px = r.readRenderTargetPixelsAsync(s.out, 0, 0, w, h, new Uint8Array(w * h * 4)) as Promise<Uint8Array>
    } finally {
        r.setRenderTarget(prev); r.setClearColor(clear, alpha); r.autoClear = auto
        s.scene.remove(model)
    }
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h
    cv.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray((await px).buffer as ArrayBuffer), w, h), 0, 0)
    return new Promise((ok, no) => cv.toBlob(b => b ? ok(URL.createObjectURL(b)) : no(new Error('no picture')), 'image/webp', .92))
}
/** New renderer: GPU objects of the old one are gone, the pictures stay. */
export function resetCutouts(): void { studio = null; chain = Promise.resolve() }
