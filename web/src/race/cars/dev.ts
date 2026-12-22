// Car viewer: http://localhost:5173/src/race/cars/dev.html?car=hanzo-pip&view=grid|front|side|rear|chase|...&rims=1&kit=2...
import * as THREE from 'three'
import '@fontsource-variable/archivo/wdth.css'
import type { Cosmetics } from '../../shared/types'
import { createPipeline, toonMaterial, LightField } from '../look'
import { PALETTES, sunVector, type LookId } from '../look/palettes'
import { createLook } from '../look/scene'
import { createSky } from '../look/sky'
import { buildCar, buildPoliceCar, createGarage, parkedCars, preloadCars, type GarageView, type PoliceCar } from './index'
import type { Car } from './model'

const q = new URLSearchParams(location.search)
const app = document.getElementById('app')!
const num = (k: string, d = 0) => q.has(k) ? Number(q.get(k)) : d

const DEFAULTS: Record<string, [string, Cosmetics['finish'], string, number]> = {
    'hanzo-pip': ['#3d7a74', 'gloss', '#9aa0a6', 0], 'vela-sprint': ['#e8e4d8', 'gloss', '#2b2b2b', 0], 'ironside-brawler': ['#1f3f8f', 'gloss', '#c9ced6', 0],
    'kitsune-raiden': ['#d9dde3', 'metallic', '#d4af37', 1], 'valkyr-stiletto': ['#ffb300', 'gloss', '#1c1c1c', 2], 'aurion-phantom': ['#16161d', 'metallic', '#ff2d6f', 3],
}
export function devCosmetics(id: string, over: URLSearchParams = q): Cosmetics {
    const d = DEFAULTS[id] ?? ['#c8452e', 'gloss', '#9aa0a6', 0]
    const n = (k: string, v = 0) => over.has(k) ? Number(over.get(k)) : v
    return {
        paint: over.has('paint') ? '#' + over.get('paint') : d[0], finish: (over.get('finish') as Cosmetics['finish']) ?? d[1], rims: n('rims', d[3]),
        rimColor: over.has('rimColor') ? '#' + over.get('rimColor') : d[2], spoiler: n('spoiler'), kit: n('kit'), hood: n('hood'), tint: n('tint'), livery: n('livery'),
        liveryColor: over.has('lc') ? '#' + over.get('lc') : '#ffffff', underglow: over.has('glow') ? '#' + over.get('glow') : null, nitroColor: '#4fc3ff',
    }
}

const VIEWS: Record<string, [number, number, number, number]> = {
    // azimuth (0 = front, 90 = right side), elevation, distance, fov
    front: [32, 10, 7.4, 28], side: [90, 4, 9, 26], rear: [148, 12, 7.4, 28], chase: [180, 17, 7.0, 50], top: [60, 60, 9, 28], nose: [0, 6, 8, 24], tail: [180, 6, 8, 24], left: [-38, 14, 7.4, 28], low: [25, 2, 6, 32], close: [40, 12, 4.6, 32],
}

async function main() {
    if (q.get('set') === 'garage') return garage()
    const ids = (q.get('car') ?? 'hanzo-pip').split(',')
    await preloadCars(ids, { police: ids.some(i => i.startsWith('police')) })
    const pipe = createPipeline(app, 'high')
    const scene = new THREE.Scene()
    const P = PALETTES[(q.get('tod') as LookId) ?? 'noon']
    const dir = sunVector(P.sunElev, num('az', 130))
    const lights = new LightField('high', { minX: -100, maxX: 100, minZ: -100, maxZ: 100 })
    createLook(scene, P, dir, 'high', lights, false)
    const sky = createSky(pipe.renderer, { palette: P, sunDir: dir, seed: 3, quality: 'high', city: [0.3, -1], citySize: 0.09, hills: 0.06 })
    scene.add(sky.mesh)
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(900, 900).rotateX(-Math.PI / 2), toonMaterial({ color: '#8b909c', ink: 0 }))
    ground.receiveShadow = true
    scene.add(ground)
    const cars: Car[] = []
    const gap = num('gap', 2.6)
    ids.forEach((id, i) => {
        const c = (id.startsWith('police') ? buildPoliceCar(id.slice(7) as 'patrol') : buildCar(id, null as never, devCosmetics(id))) as Car
        c.group.position.x = (i - (ids.length - 1) / 2) * gap
        c.setLights(num('brake'), q.has('lights') || P.night > 0.5, q.has('reverse'))
        if (P.night > 0.5) c.setBeams(true)
        scene.add(c.group); cars.push(c)
    })
    if (q.has('parked')) (await parkedCars()).forEach((p, i) => {
        const m = new THREE.InstancedMesh(p.geometry, p.material, 1)
        m.setMatrixAt(0, new THREE.Matrix4().setPosition((i % 4 - 1.5) * 3.2, 0, 6 + (i >> 2) * 7.5)); m.setColorAt(0, new THREE.Color(p.colors[i % p.colors.length]))
        m.castShadow = m.receiveShadow = true
        scene.add(m)
    })
    const c = cars[0]
    c.wheels.forEach((w, i) => { w.rotation.x = 0.35 * i; if (i < 2) w.rotation.y = num('steer') })
    if (q.has('dent')) {
        c.dent(new THREE.Vector3(0.5, 0.55, -c.dims.length / 2), new THREE.Vector3(-0.2, 0.1, 1).normalize(), num('dent'))
        c.dent(new THREE.Vector3(c.dims.width / 2, 0.6, 0.3), new THREE.Vector3(-1, 0, 0), num('dent') * 0.7)
        c.setDamage({ front: num('dmg', 0.5), right: num('dmg', 0.5) * 0.7 })
    }
    if (q.has('blown')) c.setTyreBlown(1, true)
    for (const id of (q.get('loose') ?? '').split(',').filter(Boolean)) { const o = c.loosen(id as never); if (o) o.rotation.set(id === 'hood' ? 0.9 : 0, id === 'doorR' ? 0.9 : id === 'doorL' ? -0.9 : 0, 0) }
    for (const id of (q.get('off') ?? '').split(',').filter(Boolean)) { const o = c.detach(id as never); if (o) { o.position.x += 2; o.position.z -= 0.5; scene.add(o) } }
    const w = window as unknown as Record<string, unknown>
    w.cars = cars; w.pipe = pipe
    w.stats = () => ({ near: c.stats(0), far: c.stats(1) })
    const names = (q.get('view') ?? 'front').split(',')
    const cam = new THREE.PerspectiveCamera(28, 1, 0.2, 4000)
    const target = new THREE.Vector3(num('tx'), num('ty', 0.55), num('tz'))
    const place = (name: string) => {
        const v = VIEWS[name] ?? VIEWS.front
        const a = (num('yaw', v[0])) * Math.PI / 180, e = num('el', v[1]) * Math.PI / 180, d = num('d', v[2]) * num('zoom', 1)
        cam.fov = num('fov', v[3])
        cam.position.set(Math.sin(a) * Math.cos(e) * d, Math.sin(e) * d + 0.5, -Math.cos(a) * Math.cos(e) * d)
        cam.position.x += target.x; cam.position.z += target.z
        cam.lookAt(name === 'chase' ? new THREE.Vector3(0, 0.9, -2) : target)
        cam.aspect = app.clientWidth / app.clientHeight
        cam.updateProjectionMatrix()
    }
    place(names[0])
    w.view = place
    window.addEventListener('resize', () => { pipe.resize(); place(names[0]) })
    // bench(): average ms per frame over n synchronous frames, GPU included; also draw calls and triangles
    w.bench = (n = 60) => {
        const gl = pipe.renderer.getContext(), px = new Uint8Array(4)
        pipe.renderer.info.autoReset = false
        const t0 = performance.now()
        for (let i = 0; i < n; i++) { pipe.renderer.info.reset(); for (const k of cars) k.wheels[0].rotation.x += 0.1; pipe.render(scene, cam, 1 / 60); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px) }
        return { ms: (performance.now() - t0) / n, calls: pipe.renderer.info.render.calls, tris: pipe.renderer.info.render.triangles }
    }
    let last = performance.now(), t = 0
    const loop = () => {
        const n = performance.now(), dt = Math.min(0.05, (n - last) / 1000); last = n; t += dt
        if (q.has('spin')) scene.traverse(o => { if (cars.some(k => k.group === o)) o.rotation.y = t * 0.5 })
        for (const k of cars) if ('setSiren' in k) (k as unknown as PoliceCar).setSiren(q.has('siren'), q.has('st') ? num('st') : t)
        sky.update(t)
        pipe.render(scene, cam, dt)
        requestAnimationFrame(loop)
    }
    loop()
    w.ready = true
}
/** ?set=garage&car=...&others=a,b,c&view=overview|front|side|rear|wheel|hood|spoiler|interior, or yaw/pitch/dist like the menus */
async function garage() {
    const id = q.get('car') ?? 'hanzo-pip'
    const more = (q.get('others') ?? '').split(',').filter(Boolean)
    await preloadCars([id, ...more], { police: false })
    const pipe = createPipeline(app, 'high'), scene = new THREE.Scene()
    const set = await createGarage(pipe.renderer, scene)
    const c = buildCar(id, null as never, devCosmetics(id))
    c.setLights(0, q.has('lights'))
    set.setCar(c)
    set.setOthers(more.map(o => buildCar(o, null as never, devCosmetics(o))))
    const cam = new THREE.PerspectiveCamera(36, 1, 0.2, 400)
    const w = window as unknown as Record<string, unknown>
    const view = (v: string) => {
        let s = set.anchors[v as GarageView] ?? set.anchors.overview
        if (v.includes(':')) {        // yaw:pitch:dist, the polar shots of ui/stage/shots.ts
            const [y, p, d] = v.split(':').map(Number), t = new THREE.Vector3(0, .55, 0)
            s = { pos: new THREE.Vector3(Math.sin(y) * Math.cos(p) * d, t.y + Math.sin(p) * d, Math.cos(y) * Math.cos(p) * d), target: t, fov: 30 }
        }
        cam.position.copy(s.pos); cam.fov = s.fov; cam.aspect = app.clientWidth / app.clientHeight; cam.updateProjectionMatrix(); cam.lookAt(s.target)
    }
    view(q.get('view') ?? 'overview')
    w.view = view; w.car = c
    w.stats = () => { const i = pipe.renderer.info; i.autoReset = false; const t0 = performance.now(); for (let k = 0; k < 30; k++) { i.reset(); set.update(1 / 60); pipe.render(scene, cam, 1 / 60) } const px = new Uint8Array(4), gl = pipe.renderer.getContext(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); const r = { calls: i.render.calls, tris: i.render.triangles, ms: (performance.now() - t0) / 30 }; i.autoReset = true; return r }
    const loop = () => { if (!q.has('still')) set.update(1 / 60); pipe.render(scene, cam, 1 / 60); requestAnimationFrame(loop) }
    loop()
}

void main()
