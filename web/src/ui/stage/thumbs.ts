// Cut-out pictures of cars for lists and cards, rendered once per look on the menu renderer and cached.
import * as THREE from 'three'
import { applyLook, defaultLook } from '../../race/look'
import { h } from '../dom'
import { loadCar, type CarSpec } from './car'
import { stage } from './stage'

const W = 480, H = 260
const cache = new Map<string, Promise<string>>()
let studio: { scene: THREE.Scene, camera: THREE.PerspectiveCamera, rt: THREE.WebGLRenderTarget, out: THREE.WebGLRenderTarget, quad: THREE.Mesh, qs: THREE.Scene, qc: THREE.Camera, look: ReturnType<typeof defaultLook> } | null = null
let chain: Promise<unknown> = Promise.resolve()

function build() {
    const scene = new THREE.Scene(), look = defaultLook()
    look.sunDir.set(-.35, .85, -.6).normalize()
    const sun = new THREE.DirectionalLight(0xfff4e2, 2.8)
    sun.position.copy(look.sunDir).multiplyScalar(10)
    scene.add(sun, new THREE.HemisphereLight(0xdfe8fa, 0xb8a48c, 1.9))
    const rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4 })
    const out = new THREE.WebGLRenderTarget(W, H, { depthBuffer: false })
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
        depthTest: false, depthWrite: false, blending: THREE.NoBlending, uniforms: { t: { value: rt.texture } },
        vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }',
        fragmentShader: 'uniform sampler2D t; varying vec2 v; void main(){ vec4 c = texture2D(t, vec2(v.x, 1. - v.y)); vec3 l = clamp(c.rgb / max(c.a, .001), 0., 1.); gl_FragColor = vec4(mix(l * 12.92, 1.055 * pow(l, vec3(1. / 2.4)) - .055, step(.0031308, l)), c.a); }',
    }))
    const qs = new THREE.Scene(); qs.add(quad)
    return studio = { scene, camera: new THREE.PerspectiveCamera(22, W / H, .1, 100), rt, out, quad, qs, qc: new THREE.Camera(), look }
}

async function render(spec: CarSpec): Promise<string> {
    const s = studio ?? build(), r = stage().pipe.renderer
    const car = await loadCar(spec)
    const v = spec.visual
    car.setLights(0, false)
    s.scene.add(car.group)
    const d = v.length * 1.62 + 1.9, yaw = Math.PI - .82, y = v.height * .43
    s.camera.position.set(Math.sin(yaw) * d, y + d * .17, Math.cos(yaw) * d)
    s.camera.lookAt(0, y, 0)
    const prev = r.getRenderTarget(), clear = r.getClearColor(new THREE.Color()), alpha = r.getClearAlpha(), auto = r.autoClear
    applyLook(s.look, 0, false)
    s.scene.updateMatrixWorld()
    r.autoClear = true
    r.setClearColor(0, 0)
    r.setRenderTarget(s.rt); r.render(s.scene, s.camera)
    r.setRenderTarget(s.out); r.render(s.qs, s.qc)
    const px = new Uint8Array(W * H * 4)
    r.readRenderTargetPixels(s.out, 0, 0, W, H, px)
    r.setRenderTarget(prev); r.setClearColor(clear, alpha); r.autoClear = auto
    s.scene.remove(car.group)
    car.dispose()
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H
    cv.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(px.buffer), W, H), 0, 0)
    return cv.toDataURL('image/webp', .92)
}

/** An <img> that fills itself in when the picture is ready. */
export function carThumb(spec: CarSpec): HTMLImageElement {
    const img = h<HTMLImageElement>('img.thumb', { alt: '', width: W, height: H, draggable: 'false' })
    const key = spec.covered ? spec.carId + '|cover' : spec.carId + JSON.stringify(spec.cosmetics)
    let job = cache.get(key)
    if (!job) {
        // one at a time with a frame between, so the menu keeps moving
        job = chain.then(() => new Promise(requestAnimationFrame)).then(() => render(spec))
        chain = job.catch(e => { console.warn('thumbnail failed', e); cache.delete(key) })
        cache.set(key, job)
    }
    job.then(url => { img.src = url; img.classList.add('ready') }, () => {})
    return img
}
/** New renderer: GPU objects of the old one are gone, the pictures stay. */
export function resetThumbs(): void { studio = null }
