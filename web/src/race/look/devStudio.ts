// look.html?view=studio&tod=noon : materials on simple shapes under a real sky. For tuning light, ink, shadows and post.
import * as THREE from 'three'
import { createPipeline, toonMaterial, applyToon, outlineMaterial, LightField, type Quality } from './index'
import { PALETTES, sunVector, type LookId } from './palettes'
import { createSky } from './sky'
import { createLook } from './scene'

export function runStudio(app: HTMLElement, q: URLSearchParams) {
    const quality = (q.get('quality') as Quality) ?? 'high'
    const pipe = createPipeline(app, quality)
    const scene = new THREE.Scene()
    const P = PALETTES[(q.get('tod') as LookId) ?? 'noon']
    const dir = sunVector(P.sunElev, P.sunAz + Number(q.get('az') ?? 0))
    const lights = new LightField(quality, { minX: -200, maxX: 200, minZ: -200, maxZ: 200 })
    const look = createLook(scene, P, dir, quality, lights, false)
    const sky = createSky(pipe.renderer, { palette: P, sunDir: dir, seed: 3, quality, city: [0.3, -1], citySize: 0.09, hills: 0.06 })
    scene.add(sky.mesh); scene.environment = sky.envMap; scene.environmentIntensity = 0.5

    const add = (g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number) => {
        const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; scene.add(o); return o
    }
    const ground = add(new THREE.PlaneGeometry(1200, 1200).rotateX(-Math.PI / 2), toonMaterial({ color: '#7d8493', ink: 0 }), 0, 0, 0)
    ground.castShadow = false
    const cols = ['#e8553a', '#f3c548', '#4f9d69', '#3c7fc0', '#efe6d6', '#b05c8e']
    for (let i = 0; i < 40; i++) {
        const side = i % 2 ? 1 : -1, h = 8 + (i * 7919 % 23), z = -Math.floor(i / 2) * 24 - 6
        add(new THREE.BoxGeometry(16, h, 18), toonMaterial({ color: cols[i % cols.length] }), side * 24, h / 2, z)
        const pole = add(new THREE.CylinderGeometry(0.09, 0.12, 7, 8), toonMaterial({ color: '#39404d' }), side * 9, 3.5, z + 10)
        pole.castShadow = true
        lights.addLamps([{ x: side * 7.5, y: 0, z: z + 10, radius: 12, color: '#ffb566' }])
        add(new THREE.SphereGeometry(0.2, 12, 8), toonMaterial({ color: '#ffffff', emissive: '#ffd9a0', emissiveIntensity: P.night > 0.5 ? 3 : 0.2 }), side * 8.4, 7, z + 10)
    }
    const car = new THREE.Group()
    const paint = applyToon(new THREE.MeshPhysicalMaterial({ color: '#d8341f', roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.05 }), { hero: true, rim: 0.4 })
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.75, 2.6, 8, 24).rotateX(Math.PI / 2).scale(1.2, 0.75, 1), paint)
    body.position.y = 0.85; body.castShadow = body.receiveShadow = true
    car.add(body, Object.assign(new THREE.Mesh(body.geometry, outlineMaterial()), {}))
    car.children[1].position.copy(body.position)
    car.position.set(1.2, 0, -7)
    scene.add(car)
    add(new THREE.SphereGeometry(1, 32, 20), toonMaterial({ color: '#e9e4da', gloss: 1 }), -3, 1, -9)
    add(new THREE.TorusKnotGeometry(0.7, 0.25, 128, 16), toonMaterial({ color: '#3f8f5c', rim: 0.4 }), -5.5, 1.4, -12)
    const head = lights.addLight({ x: 1.2, y: 0, z: -9, yaw: 0, radius: 40, spread: 9, r: 1, g: 0.95, b: 0.8, intensity: P.night > 0.5 ? 0.9 : 0 })
    const cam = new THREE.PerspectiveCamera(62, app.clientWidth / app.clientHeight, 0.25, 6000)
    cam.position.set(0, 2.4, 2)
    cam.lookAt(0, 1.6, -20)
    window.addEventListener('resize', () => { pipe.resize(); cam.aspect = app.clientWidth / app.clientHeight; cam.updateProjectionMatrix() })
    pipe.setSpeedFx({ speed: Number(q.get('speed') ?? 0), lines: Number(q.get('lines') ?? 0), nitro: Number(q.get('nitro') ?? 0) })
    let t = 0, last = performance.now()
    const loop = () => {
        const n = performance.now(), dt = Math.min(0.05, (n - last) / 1000); last = n; t += dt
        if (q.get('fly')) { cam.position.z -= dt * 40; car.position.z -= dt * 40; head.z = car.position.z - 2; if (cam.position.z < -400) { cam.position.z = 2; car.position.z = -7 } }
        sky.update(t)
        pipe.render(scene, cam, dt)
        requestAnimationFrame(loop)
    }
    loop()
}
