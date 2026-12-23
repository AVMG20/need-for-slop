// Camera and input for the map model: drag to move, wheel or pinch to zoom, right drag to turn and tilt.
import * as THREE from 'three'
import type { RaceTime } from '../../shared/types'
import { clamp, damp, reducedMotion, rem } from '../dom'
import { stage, type View } from '../stage/stage'
import { EDGE, S } from './ground'
import { MapModel } from './model'
import { Routes } from './routes'

interface Cam { x: number, z: number, dist: number, yaw: number, tilt: number }
const NEAR = 70, FAR = 1150, LIM = EDGE * S * .92
const HOME: Cam = { x: 0, z: 10, dist: 900, yaw: 0, tilt: .84 }
/** What the opening view has to show, world meters: all of the land and the islands. */
const WHOLE = [[-2950, -2950], [2650, -2950], [-2950, 2350], [1400, 2780], [2720, 2890], [2850, 1300]]

export class MapView implements View {
    readonly model = new MapModel()
    readonly scene = this.model.scene
    readonly routes = new Routes(this.model)
    camera = new THREE.PerspectiveCamera(26, 1, 5, 4000)
    onMove: () => void = () => {}
    onTap: () => void = () => {}
    private cur: Cam = { ...HOME, dist: 1150, tilt: 1.25, yaw: -.12 }
    private goal: Cam = { ...HOME }
    private night = 0
    private nightGoal = 0
    private rate = 3
    private far = FAR
    private ray = new THREE.Raycaster()
    private plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)

    constructor() {
        this.scene.add(this.routes.group)
        void this.model.ready.then(() => stage().invalidate())
    }

    /** 0 = right on top of it .. 1 = the whole bay */
    get far01(): number { return this.cur.dist * 1.15 / this.far }

    setTime(t: RaceTime, instant = false): void {
        this.nightGoal = t === 'night' ? 1 : 0
        if (instant || reducedMotion()) this.night = this.nightGoal - (this.nightGoal ? .001 : -.001)
        stage().invalidate()
    }
    /** The whole bay, as large as it fits between the bar and the cards below. */
    home(): void {
        this.model.focus = null
        const H = stage().height, W = stage().width, r = rem(), cam = this.camera.clone(), g = { ...HOME }
        const box = { l: r * 2, r: W - r * 2, t: r * 6.4, b: H - r * 4.5 }
        cam.clearViewOffset(); cam.aspect = W / H; cam.updateProjectionMatrix()
        let lo = 300, hi = FAR * 3
        for (let i = 0; i < 30; i++) {
            g.dist = (lo + hi) / 2
            this.place(cam, g)
            const p = WHOLE.map(([x, z]) => new THREE.Vector3(x * S, 0, z * S).project(cam)), xs = p.map(v => (v.x + 1) / 2 * W), ys = p.map(v => (1 - v.y) / 2 * H)
            const top = Math.min(...ys), bottom = Math.max(...ys), left = Math.min(...xs), right = Math.max(...xs), unit = g.dist * Math.tan(cam.fov * Math.PI / 360) * 2 / H
            if (right - left > box.r - box.l || bottom - top > box.b - box.t) lo = g.dist; else hi = g.dist
            // slide the camera until the land sits in the middle of the free area
            g.x += ((left + right) / 2 - (box.l + box.r) / 2) * unit * .7
            g.z += ((top + bottom) / 2 - (box.t + box.b) / 2) * unit / Math.sin(g.tilt) * .7
        }
        // the stage shifts its picture for the bar; undo that part here
        const i = stage().getInsets()
        g.z += (i.top - i.bottom) / 2 * g.dist * Math.tan(cam.fov * Math.PI / 360) * 2 / H / Math.sin(g.tilt)
        this.goal = g
        this.far = g.dist * 1.15
        this.rate = 3.2
    }
    private place(cam: THREE.PerspectiveCamera, c: Cam): void {
        const cp = Math.cos(c.tilt), d = c.dist
        cam.position.set(c.x + Math.sin(c.yaw) * cp * d, Math.sin(c.tilt) * d, c.z + Math.cos(c.yaw) * cp * d)
        cam.lookAt(c.x, 0, c.z)
        cam.updateMatrixWorld()
    }
    /** Fly to a race so that all of it fits the free part of the screen. */
    focus(id: string, pin: readonly number[]): void {
        const b = this.routes.bounds(id), i = stage().getInsets(), w = stage().width - i.left - i.right, h = stage().height - i.top - i.bottom
        const f = Math.tan(this.camera.fov * Math.PI / 360) * 2, full = stage().height
        const size = b ? Math.max(b.w * S / (w / full), b.d * S * .92 / (h / full)) : 190
        // a place without a road yet: look at it from a little further inland, so the map fills the picture
        const k = b ? 1 : .72
        this.goal = { x: (b?.x ?? pin[0]) * S * k, z: (b?.z ?? pin[1]) * S * k, dist: clamp(size * 1.38 / f + 40, 190, 1000), yaw: clamp(this.goal.yaw, -.25, .25), tilt: .84 }
        this.rate = 3.4
        this.model.focus = b ? { x: b.x * S, z: b.z * S, r: Math.hypot(b.w, b.d) / 2 * S } : null
    }
    /** Bring a pin into view for keyboard and gamepad players. */
    peek(x: number, z: number): void { this.goal.x += (x * S - this.goal.x) * .35; this.goal.z += (z * S - this.goal.z) * .35; this.rate = 5 }

    private ground(x: number, y: number): THREE.Vector3 | null {
        this.ray.setFromCamera(new THREE.Vector2(x / stage().width * 2 - 1, 1 - y / stage().height * 2), this.camera)
        return this.ray.ray.intersectPlane(this.plane, new THREE.Vector3())
    }
    drag(dx: number, dy: number, button: number): void {
        const g = this.goal
        if (button === 2 || button === 1) { g.yaw -= dx * .005; g.tilt = clamp(g.tilt + dy * .004, .42, 1.5) }
        else {
            const k = g.dist * Math.tan(this.camera.fov * Math.PI / 360) * 2 / stage().height, fy = dy / Math.sin(g.tilt), s = Math.sin(g.yaw), c = Math.cos(g.yaw)
            g.x = clamp(g.x - (dx * c + fy * s) * k, -LIM, LIM); g.z = clamp(g.z - (fy * c - dx * s) * k, -LIM, LIM)
        }
        this.rate = 16
    }
    zoom(f: number, x: number, y: number): void {
        const g = this.goal, before = g.dist, p = this.ground(x, y)
        g.dist = clamp(g.dist / f, NEAR, this.far)
        // keep the point under the cursor in place
        if (p) { const k = 1 - g.dist / before; g.x = clamp(g.x + (p.x - g.x) * k, -LIM, LIM); g.z = clamp(g.z + (p.z - g.z) * k, -LIM, LIM) }
        g.tilt = clamp(g.tilt, .42, 1.5)
        this.rate = 9
    }
    zoomBy(f: number): void { this.goal.dist = clamp(this.goal.dist / f, NEAR, this.far); this.rate = 6 }
    look(x: number, y: number): void { this.drag(-x * 1100, -y * 1100, 0) }
    tap(): void { this.onTap() }

    /** Project a world point (meters, model height) to CSS pixels. */
    project(x: number, z: number, y = this.model.y(x, z)): { x: number, y: number, visible: boolean } {
        const v = new THREE.Vector3(x * S, y, z * S).project(this.camera)
        return { x: (v.x + 1) / 2 * stage().width, y: (1 - v.y) / 2 * stage().height, visible: v.z < 1 && Math.abs(v.x) < 1.1 && Math.abs(v.y) < 1.1 }
    }

    update(dt: number): boolean {
        const k = damp(this.rate, dt), c = this.cur, g = this.goal
        let moving = false
        for (const p of ['x', 'z', 'dist', 'yaw', 'tilt'] as const) {
            const d = g[p] - c[p]
            if (Math.abs(d) > (p === 'yaw' || p === 'tilt' ? .0004 : .02)) { c[p] += d * k; moving = true } else c[p] = g[p]
        }
        if (this.night !== this.nightGoal) {
            const d = this.nightGoal - this.night
            this.night = Math.abs(d) < .01 ? this.nightGoal : this.night + d * damp(5, dt)
            this.model.setNight(this.night); this.routes.setNight(this.night)
            moving = true
        }
        if (this.routes.update(dt)) moving = true
        if (this.model.update(dt)) moving = true
        this.camera.near = Math.max(2, c.dist * .2); this.camera.far = c.dist * 3 + 1200
        this.camera.updateProjectionMatrix()
        this.place(this.camera, c)
        this.routes.px.value = 2 * Math.tan(this.camera.fov * Math.PI / 360) / stage().height
        this.onMove()
        return moving
    }
}
let view: MapView | null = null
export const mapView = (): MapView => view ??= new MapView()
export const dropMapView = (): void => { view = null }
