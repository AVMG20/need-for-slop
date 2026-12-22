// The start grid on a city street: cars in painted boxes, by day or by night. Used for the lobby and the results.
import * as THREE from 'three'
import type { RaceTime } from '../../shared/types'
import { damp } from '../dom'
import { loadCar, type CarModel, type CarSpec } from './car'
import { stage, type View } from './stage'
import { buildStreet, type Street } from './street'

/** Staggered boxes, pole first. Cars face -z, towards the start line. */
const SLOTS: [number, number][] = [[-2.6, 0], [2.6, 2.6], [-2.6, 7.4], [2.6, 10], [-2.6, 14.8], [2.6, 17.4]]

export class GridView implements View {
    scene = new THREE.Scene()
    camera = new THREE.PerspectiveCamera(30, 1, .25, 900)
    private cars: ({ key: string, model: CarModel, group: THREE.Group, in: number } | null)[] = []
    private seq = 0
    private street: Street | null = null
    private building: Promise<void> | null = null
    private time: RaceTime | null = null
    private mode: 'lobby' | 'podium' = 'lobby'
    private a = 0
    private yaw = 0
    private onMove: (() => void) | null = null

    /** The street for this time of day; the old one stays until the new one is there. */
    private light(time: RaceTime): Promise<void> {
        if (time === this.time && this.building) return this.building
        this.time = time
        return this.building = buildStreet(this.scene, time, SLOTS).then(next => {
            if (time !== this.time) { next.dispose(); return }
            this.street?.dispose()
            this.street = next
            this.cars.forEach(c => c?.model.setLights(0, time === 'night'))
        })
    }

    /** One spec per grid box, null = empty box. Cars that stay are not rebuilt. */
    async setCars(specs: (CarSpec | null)[], time: RaceTime): Promise<void> {
        const seq = ++this.seq
        const street = this.light(time)
        for (let i = 0; i < SLOTS.length; i++) {
            const s = specs[i] ?? null, key = s ? s.carId + JSON.stringify(s.cosmetics) : '', had = this.cars[i]
            if (had?.key === key) continue
            if (had) { this.scene.remove(had.group); had.model.dispose(); this.cars[i] = null }
            if (!s) continue
            const model = await loadCar(s)
            if (seq !== this.seq) { model.dispose(); return }
            const group = new THREE.Group()
            group.position.set(SLOTS[i][0], 0, SLOTS[i][1])
            group.add(model.group)
            model.group.traverse(o => { if ((o as THREE.Mesh).isMesh) { o.castShadow = true; o.receiveShadow = true } })
            model.setLights(0, time === 'night')
            this.scene.add(group)
            this.cars[i] = { key, model, group, in: 0 }
        }
        await street
        stage().invalidate()
    }
    lobby(onMove: () => void): void { this.mode = 'lobby'; this.onMove = onMove; this.a = 0; this.yaw = 0 }
    podium(): void { this.mode = 'podium'; this.onMove = null; this.a = 0; this.yaw = 0 }

    /** Screen position (CSS px on the stage) just above the car in a box. */
    anchor(i: number): { x: number, y: number } {
        const v = new THREE.Vector3(SLOTS[i][0], 1.75, SLOTS[i][1]).project(this.camera)
        return { x: (v.x + 1) / 2 * stage().width, y: (1 - v.y) / 2 * stage().height }
    }

    drag(dx: number): void { this.yaw = Math.max(-.7, Math.min(.7, this.yaw - dx * .004)) }

    update(dt: number, t: number): boolean {
        this.a += (1 - this.a) * damp(2.2, dt)
        for (const c of this.cars) if (c && c.in < 1) { c.in = Math.min(1, c.in + dt * 1.6); c.group.position.z = SLOTS[this.cars.indexOf(c)][1] + Math.pow(1 - c.in, 3) * 9 }
        const s = stage(), i = s.getInsets(), free = (s.width - i.left - i.right) / Math.max(1, s.height - i.top - i.bottom), sway = Math.sin(t * .22) * .025
        if (this.mode === 'podium') {
            const yaw = Math.PI - .62 + this.yaw + sway + (1 - this.a) * .5, d = (9.4 + (1 - this.a) * 3) * Math.max(1, 1.25 / free)
            this.camera.position.set(-2.6 + Math.sin(yaw) * d, .95 + (1 - this.a) * 1.2, Math.cos(yaw) * d)
            this.camera.lookAt(-2.6, .8, 0)
        } else {
            const yaw = Math.PI - .36 + this.yaw + sway * .6, d = (27.5 + (1 - this.a) * 5) * Math.max(1, 1.45 / free)
            this.camera.position.set(Math.sin(yaw) * d * .92, d * .36, 6 + Math.cos(yaw) * d)
            this.camera.lookAt(0, .2, 6.9)
        }
        this.camera.updateMatrixWorld()
        this.street?.update(t, this.camera)
        this.onMove?.()
        return true
    }
}
let view: GridView | null = null
export const gridView = (): GridView => view ??= new GridView()
export const dropGridView = (): void => { view = null }
