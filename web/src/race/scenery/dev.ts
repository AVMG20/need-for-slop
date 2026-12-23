// Scenery kit page: http://localhost:5173/src/race/scenery/kit.html
// ?q=<text or a,b,c> filters assets, &yaw= &pitch= &zoom= camera, &tod=<palette> or &night=1, &far=1 shows the distance versions,
// &stack=<style>:<storeys> shows a complete building.
import * as THREE from 'three'
import { EXTRA, loadKit, type Asset } from './kit'
import { makeKitMaterial } from './material'
import { Pool } from './pool'
import { createPipeline, LightField, toonMaterial } from '../look'
import { PALETTES, sunVector, type LookId } from '../look/palettes'
import { createLook } from '../look/scene'
import { createSky } from '../look/sky'

const P = new URLSearchParams(location.search), app = document.getElementById('app')!
const num = (k: string, d: number) => Number(P.get(k) ?? d)

async function main() {
    const tod = (P.get('tod') ?? (P.get('night') === '1' ? 'night' : 'morning')) as LookId, pal = PALETTES[tod]
    const pipe = createPipeline(app, 'high'), scene = new THREE.Scene()
    const dir = sunVector(Math.max(pal.sunElev, 30), num('sun', 325) + 180)
    const lights = new LightField('high', { minX: -300, maxX: 300, minZ: -300, maxZ: 300 })
    createLook(scene, pal, dir, 'high', lights, false).state.fog.set(1e6, 1, 0, 0)
    const sky = createSky(pipe.renderer, { palette: pal, sunDir: dir, seed: 3, quality: 'high' } as Parameters<typeof createSky>[1])
    scene.add(sky.mesh)
    const kit = await loadKit(EXTRA), mat = await makeKitMaterial(pal)
    const pool = new Pool(kit, mat.material, 'high')
    scene.add(pool.group)
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000).rotateX(-Math.PI / 2), toonMaterial({ color: P.get('ground') ?? '#a9a59c', ink: 0 }))
    ground.receiveShadow = true
    scene.add(ground)

    const tints = ['#c8674a', '#e8c48c', '#d9dfe2', '#b98a6a', '#e7d9bd', '#9fb4bd', '#cf9d7c'], accents = ['#c8372b', '#2b6f5c', '#27507d', '#e0a02c', '#7d2d4c']
    const labels: { el: HTMLElement, p: THREE.Vector3 }[] = []
    const q = (P.get('q') ?? '').split(',').filter(Boolean), far = P.get('far') === '1'
    const list: Asset[] = [...kit.values()].filter(a => !q.length || q.some(t => a.name.includes(t)))
    if (far) for (const a of list) if (a.far) a.geo = a.far
    let maxR = 0, x = 0, z = 0, rowH = 0
    const box = new THREE.Box3()
    const label = (t: string, p: THREE.Vector3) => { const el = document.createElement('div'); el.className = 'tag'; el.textContent = t; document.body.appendChild(el); labels.push({ el, p }) }
    const stack = P.get('stack')
    if (stack) {
        const { stackBuilding } = await import('./buildings')
        stack.split(',').forEach((s, i) => {
            const [style, n] = s.split(':')
            const r = stackBuilding(pool, { style, x, y: 0, z: 0, ry: 0, w: 0, d: 0, h: Number(n), seed: (i * 0.37 + 0.11) % 1 })
            box.expandByPoint(new THREE.Vector3(x - r.w / 2, 0, -r.d / 2)); box.expandByPoint(new THREE.Vector3(x + r.w / 2, r.h, r.d / 2))
            x += r.w + 6
        })
    } else {
        const rowW = num('row', Math.max(6, Math.sqrt(list.reduce((s, a) => s + (a.size.x + 2) * (a.size.z + 3), 0)) * 1.7))
        list.sort((a, b) => b.radius - a.radius)
        list.forEach((a, i) => {
            const gap = 1 + a.radius * 0.15
            if (x + a.size.x > rowW && x > 0) { x = 0; z += rowH + gap; rowH = 0 }
            const px = x - a.min.x, pz = z - a.min.z
            pool.put(a.name, px, Math.max(0, a.min.y < -0.5 ? 0 : -a.min.y), pz, { tint: /^(tree|shrub|rock|mesa|grass|reed|hedge|agave|cactus|butte|spire|hoodoo|cliff)/.test(a.name) ? '#ffffff' : tints[i % tints.length], accent: accents[i % accents.length], seed: (i * 0.377) % 1, far: 1e5 })
            label(`${a.name} · ${a.tris}${a.far ? ' / ' + a.far.index!.count / 3 : ''}`, new THREE.Vector3(px + a.center.x, 0, z + a.size.z + 0.3))
            box.expandByPoint(new THREE.Vector3(x, 0, z)); box.expandByPoint(new THREE.Vector3(x + a.size.x, a.size.y, z + a.size.z))
            x += a.size.x + gap; rowH = Math.max(rowH, a.size.z)
        })
    }
    await pool.build()
    const c = box.getCenter(new THREE.Vector3()), sz = box.getSize(new THREE.Vector3())
    maxR = sz.length() / 2
    const cam = new THREE.PerspectiveCamera(num('fov', 30), innerWidth / innerHeight, 0.25, 6000)
    const yaw = num('yaw', 30) * Math.PI / 180, pitch = num('pitch', 24) * Math.PI / 180, dist = maxR * 0.78 / Math.sin(cam.fov * Math.PI / 360) / num('zoom', 1.15)
    c.x += num('dx', 0); c.y += num('dy', 0); c.z += num('dz', 0)
    cam.position.set(c.x + Math.sin(yaw) * Math.cos(pitch) * dist, c.y + Math.sin(pitch) * dist, c.z + Math.cos(yaw) * Math.cos(pitch) * dist)
    cam.lookAt(c)
    if (pal.night > 0.5) for (let i = -8; i <= 8; i++) lights.addLamps([{ x: c.x + i * 22, y: 0, z: box.max.z + 4, radius: 13, color: '#ffb566' }])
    const t0 = performance.now(), v = new THREE.Vector3()
    ;(pool as any).buckets.forEach((b: any) => { b.lodDist = far ? 0 : 1e5 })
    const loop = () => {
        pool.update(cam)
        sky.update((performance.now() - t0) / 1000)
        pipe.render(scene, cam, 1 / 60)
        for (const l of labels) { v.copy(l.p).project(cam); l.el.style.left = (v.x * 0.5 + 0.5) * innerWidth + 'px'; l.el.style.top = (-v.y * 0.5 + 0.5) * innerHeight + 'px' }
        requestAnimationFrame(loop)
    }
    loop()
    ;(window as any).__dbg = { ready: true, stats: pool.stats }
}
void main()
