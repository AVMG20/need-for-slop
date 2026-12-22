// look.html?track=<id>&time=day|night&look=<palette>&s=<m>&lat=<m>&h=<m>&speed=0..1&fly=1&quality=low|high&yaw=<deg>&car=1
// Drives a camera along a track at chase height and reports fps, draw calls and triangles in window.__dbg.
import * as THREE from 'three'
import { TRACKS } from '../../shared/world'
import type { RaceTime } from '../../shared/types'
import { getTrack } from '../track'
import { buildWorld } from '../world'
import { createPipeline, toonMaterial, type Quality } from './index'
import type { LookId } from './palettes'

export async function runWorld(app: HTMLElement, q: URLSearchParams) {
    const quality = (q.get('quality') as Quality) ?? 'high', time = (q.get('time') as RaceTime) ?? 'day'
    const track = getTrack(TRACKS.find(t => t.id === q.get('track')) ?? TRACKS[0])
    const pipe = createPipeline(app, quality), scene = new THREE.Scene()
    const long: number[] = []
    new PerformanceObserver(l => l.getEntries().forEach(e => long.push(Math.round(e.duration)))).observe({ entryTypes: ['longtask'] })
    const t0 = performance.now()
    const world = await buildWorld(scene, pipe.renderer, track, { quality, time, seed: 7, look: (q.get('look') as LookId) ?? undefined })
    const buildMs = Math.round(performance.now() - t0)
    let prepMs = 0
    const cam = new THREE.PerspectiveCamera(Number(q.get('fov') ?? 62), 1, 0.25, world.farPlane)
    const size = () => { pipe.resize(); cam.aspect = app.clientWidth / Math.max(1, app.clientHeight); cam.updateProjectionMatrix() }
    size(); window.addEventListener('resize', size)
    let s = Number(q.get('s') ?? track.startS - 14)
    // at=fork|jump|finish|corner : stand a bit before that feature (n = which one)
    const nth = Number(q.get('n') ?? 0), at = q.get('at')
    if (at === 'fork' && track.branches[nth]) s = track.branches[nth].mainFrom - Number(q.get('d') ?? 45)
    if (at === 'join' && track.branches[nth]) s = track.branches[nth].mainTo - Number(q.get('d') ?? 45)
    if (at === 'jump' && track.jumps[nth]) s = track.jumps[nth].startS - 35
    if (at === 'finish') s = track.finishS - 40
    if (at === 'corner') { let k = 0; for (let i = 40; i < track.n; i++) if (Math.abs(track.curv[i]) > 1 / 60 && Math.abs(track.curv[i - 1]) <= 1 / 60 && k++ === nth) { s = i * track.ds - 40; break } }
    s = track.wrapS(s)
    const h = Number(q.get('h') ?? 2.3), lat = Number(q.get('lat') ?? 0), fly = q.get('fly') === '1', back = Number(q.get('back') ?? 6.5)
    world.setStartLights(3)
    // stand-in car: correct size for judging scale, light and shadow
    const car = new THREE.Group()
    if (q.get('car') !== '0') {
        const paint = toonMaterial({ color: '#e8431f', hero: true, rim: 0.4, gloss: 0.8 }), dark = toonMaterial({ color: '#1b1e29', hero: true, gloss: 0.6 }), red = toonMaterial({ color: '#400', emissive: '#ff2a18', emissiveIntensity: world.night > 0.5 ? 2.4 : 0.5, hero: true })
        const box = (m: THREE.Material, w: number, hh: number, l: number, y: number, z: number, x = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, hh, l), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; car.add(o) }
        box(paint, 1.84, 0.55, 4.3, 0.62, 0); box(dark, 1.5, 0.45, 2.0, 1.1, 0.2); box(paint, 1.4, 0.05, 1.5, 1.34, 0.25)
        for (const x of [-0.65, 0.65]) box(red, 0.4, 0.12, 0.04, 0.72, 2.16, x)
        for (const x of [-0.85, 0.85]) for (const z of [-1.35, 1.35]) { const o = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.26, 20).rotateZ(Math.PI / 2), dark); o.position.set(x, 0.33, z); o.castShadow = true; car.add(o) }
        scene.add(car)
    }
    const head = world.lights.addLight({ radius: 42, spread: 9, r: 1, g: 0.93, b: 0.78, intensity: 0.95 * world.night, on: world.night > 0.4 })
    const tail = world.lights.addLight({ radius: 3, spread: 0, r: 1, g: 0.08, b: 0.05, intensity: 0.35 * world.night, on: world.night > 0.4 })
    const pos = new THREE.Vector3(), aim = new THREE.Vector3(), yaw = Number(q.get('yaw') ?? 0) * Math.PI / 180, look = Number(q.get('ahead') ?? 22)
    const t1 = performance.now(); await pipe.prepare(scene, cam); prepMs = Math.round(performance.now() - t1)
    let last = performance.now(), n = 0, acc = 0, cnt = 0
    const loop = () => {
        const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); acc += now - last; last = now
        if (fly) s = track.wrapS(s + dt * Number(q.get('v') ?? 45))
        const f = track.frameAt(s)
        car.position.set(f.pos.x + f.right.x * lat, f.pos.y, f.pos.z + f.right.z * lat)
        car.rotation.set(Math.asin(f.tan.y), f.yaw, 0, 'YXZ')
        head.x = car.position.x - Math.sin(f.yaw) * 2; head.z = car.position.z - Math.cos(f.yaw) * 2; head.y = f.pos.y; head.yaw = f.yaw
        tail.x = car.position.x + Math.sin(f.yaw) * 3; tail.z = car.position.z + Math.cos(f.yaw) * 3; tail.y = f.pos.y
        track.pointAt(s - back, lat, pos, h); track.pointAt(s + look, lat * 0.6, aim, 1.0)
        cam.position.copy(pos); cam.lookAt(aim); cam.rotateY(yaw)
        if (q.get('pitch')) cam.rotateX(Number(q.get('pitch')) * Math.PI / 180)
        world.update(dt, cam)
        pipe.setSpeedFx({ speed: Number(q.get('speed') ?? (fly ? 0.8 : 0)), lines: Number(q.get('lines') ?? 0), nitro: Number(q.get('nitro') ?? 0) })
        pipe.render(scene, cam, dt)
        cnt++
        if (++n === 10 || n % 60 === 0) {
            const i = pipe.renderer.info
            ;(window as unknown as Record<string, unknown>).__dbg = { ready: true, buildMs, prepMs, long: long.join(' '), fps: Math.round(cnt * 1000 / acc), calls: i.render.calls, tris: i.render.triangles, geos: i.memory.geometries, tex: i.memory.textures, len: Math.round(track.length) }
            acc = 0; cnt = 0
        }
        requestAnimationFrame(loop)
    }
    loop()
    // average milliseconds per frame including the GPU, without vsync
    const bench = (k = 60) => {
        const gl = pipe.renderer.getContext() as WebGL2RenderingContext, px = new Uint8Array(4), run = (m: number) => { const a = performance.now(); for (let i = 0; i < m; i++) { s = track.wrapS(s + 0.6); world.update(1 / 60, cam); pipe.render(scene, cam, 1 / 60) } gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return (performance.now() - a) / m }
        run(5); return Math.round(run(k) * 100) / 100
    }
    // builds and disposes the world a few times; the counts must not grow
    const leak = async () => {
        const out: string[] = []
        for (let i = 0; i < 4; i++) {
            const sc = new THREE.Scene(), w = await buildWorld(sc, pipe.renderer, track, { quality, time, seed: 7 })
            w.update(0.016, cam); pipe.render(sc, cam, 0.016); w.dispose()
            const m = pipe.renderer.info; out.push(`${m.memory.geometries}/${m.memory.textures}/${m.programs?.length}`)
        }
        return out.join(' ')
    }
    Object.assign(window, { __leak: leak, __bench: bench, __world: { world, scene, pipe, track, cam, set: (v: number) => { s = v } } })
}
