// Everything the cars stir up. The session feeds it the views every frame and the events as they happen; amounts scale
// with distance and quality so eight cars and the police fit in the budget.
import * as THREE from 'three'
import type { CarView } from '../carView'
import type { PropHit } from '../props'
import { clamp, type Track } from '../track'
import type { VehicleEvent } from '../vehicle'
import { ChipSystem, type ChipKind } from './chips'
import { Debris } from './debris'
import { FlashSystem } from './flash'
import { PuffSystem } from './puffs'
import { SkidMarks } from './skids'
import { StreakSystem } from './streaks'

export interface GroundLook {
    /** tyre smoke, fitted to the light */
    smoke: THREE.Color
    /** dust colours by surface code (track.ts SURF): asphalt, dirt, gravel */
    dust: [THREE.Color, THREE.Color, THREE.Color]
    leaves: THREE.Color[]
    /** paper and leaflets lie around (city), only leaves elsewhere */
    city: boolean
    wet: boolean
}

const R = () => Math.random() - 0.5
const RUBBER = new THREE.Color(0.03, 0.03, 0.035)
/** what comes off a wet timber deck */
const PLANK = new THREE.Color('#c3cdd0')
const GLASS = new THREE.Color(0.62, 0.8, 0.84)
const CONFETTI = ['#ff4b1f', '#ffc929', '#f6f3ec', '#2f7de1', '#35b26a'].map(c => new THREE.Color(c))

interface Acc { smoke: number, dust: number, spray: number, litter: number, engine: number, scrape: number }

export class RaceFx {
    readonly group = new THREE.Group()
    readonly puffs: PuffSystem
    readonly chips: ChipSystem
    readonly sparks: StreakSystem
    readonly lines: StreakSystem
    readonly flash = new FlashSystem()
    readonly skids: SkidMarks
    readonly debris: Debris
    private wind = new THREE.Vector3(0.8, 0, 0.5)
    private acc = new Map<CarView, Acc>()
    private k: number                       // quality factor for amounts
    private lineAcc = 0
    private tmp = new THREE.Vector3()
    private fwd = new THREE.Vector3()
    private hint = -1

    constructor(scene: THREE.Scene, private track: Track, private ground: GroundLook, quality: 'low' | 'high') {
        const high = quality === 'high'
        this.k = high ? 1 : 0.5
        this.puffs = new PuffSystem(high ? 460 : 180, quality)
        this.chips = new ChipSystem(high ? 700 : 260)
        this.sparks = new StreakSystem(high ? 900 : 350, true)
        this.lines = new StreakSystem(high ? 500 : 200, false)
        this.skids = new SkidMarks(high ? 6000 : 2500)
        this.debris = new Debris(scene, track)
        this.debris.onScrape = (p, v, speed) => { if (speed > 6 && this.near(p) > 0.3) this.sparkBurst(p.x, p.y, p.z, v.x * 0.6, 0.5, v.z * 0.6, 3, 0.25) }
        this.group.add(this.skids.mesh, this.puffs.mesh, this.chips.mesh, this.lines.mesh, this.sparks.mesh, this.flash.mesh)
        scene.add(this.group)
    }

    private cam = new THREE.Vector3()
    /** 1 near the camera .. 0 far away: how much is worth drawing. */
    private near(p: { x: number, y: number, z: number }) {
        const d = Math.hypot(p.x - this.cam.x, p.y - this.cam.y, p.z - this.cam.z)
        return clamp(1.25 - d / 110, 0, 1)
    }
    /** On the timber deck of a jetty or a forest bridge. */
    private planks(v: CarView['racer']['veh']): boolean {
        if (v.path >= 0) { const t = this.track.branches[v.path].track; return !!t.bridge[Math.max(0, v.bproj.idx)] }
        return this.track.geo.theme === 'forest' && !!this.track.bridge[Math.max(0, v.proj.idx)]
    }
    private floorAt(x: number, z: number, y: number) {
        const p = this.track.project(x, z, this.hint)
        this.hint = p.idx
        return Math.abs(p.y - y) < 4 ? p.y : y - 0.5
    }

    private sparkBurst(x: number, y: number, z: number, vx: number, vy: number, vz: number, n: number, life = 0.45, spread = 5) {
        const floor = this.floorAt(x, z, y)
        for (let i = 0; i < n; i++) {
            const hot = Math.random()
            this.sparks.spawn(x + R() * 0.2, y + R() * 0.15, z + R() * 0.2, vx * (0.5 + Math.random() * 0.6) + R() * spread, vy + Math.random() * spread * 0.8, vz * (0.5 + Math.random() * 0.6) + R() * spread,
                life * (0.4 + Math.random()), 0.012 + 0.018 * hot, 0.035 + 0.03 * hot, 4.2, 1.7 + hot * 1.2, 0.35, 1, 12, 0.6, floor)
        }
    }
    private chipBurst(kind: ChipKind, x: number, y: number, z: number, vx: number, vz: number, n: number, color: THREE.Color, speed: number, size = 1) {
        const floor = this.floorAt(x, z, y)
        for (let i = 0; i < n; i++) this.chips.spawn(kind, x + R() * 0.4, y + R() * 0.3, z + R() * 0.4, vx * (0.6 + Math.random() * 0.5) + R() * speed, 1 + Math.random() * speed * 0.7, vz * (0.6 + Math.random() * 0.5) + R() * speed, color, floor, size)
    }

    // ---- events ------------------------------------------------------------------------------------------

    impact(view: CarView, e: Extract<VehicleEvent, { type: 'impact' }>) {
        const v = view.racer.veh
        const n = this.near(e.point) * this.k
        if (n > 0 && e.speed > 2.5) {
            const s = clamp(e.speed / 18, 0.12, 1.3), P = e.point
            // along the wall or the other car, a bit off it
            const tx = -e.normal.z, tz = e.normal.x, vt = v.vel.x * tx + v.vel.z * tz
            const vx = tx * vt * 0.55 + e.normal.x * 3, vz = tz * vt * 0.55 + e.normal.z * 3
            this.sparkBurst(P.x, P.y, P.z, vx, 1.5, vz, Math.round((6 + 34 * s) * n), 0.5, 5 + 7 * s)
            this.chipBurst('paint', P.x, P.y, P.z, vx, vz, Math.round(12 * s * n), view.paint, 5)
            if (e.speed > 5) this.flash.star(P.x + e.normal.x * 0.3, P.y + 0.15, P.z + e.normal.z * 0.3, 0.9 + 2.1 * s)
            if (e.speed > 7 && (e.zone === 'front' || e.zone === 'rear')) this.chipBurst('glass', P.x, P.y + 0.25, P.z, vx, vz, Math.round(22 * s * n), GLASS, 5)
            if (e.speed > 9) {
                this.flash.ring(P.x, P.y + 0.1, P.z, 2 + 2 * s, 0.22)
                for (let i = 0; i < 7 * n; i++) this.puffs.spawn({ x: P.x, y: P.y - 0.2, z: P.z, vx: vx * 0.4 + R() * 6, vy: 0.5 + Math.random() * 2, vz: vz * 0.4 + R() * 6, life: 0.8 + Math.random() * 0.5, from: 0.2, to: 1 + 0.5 * s, r: 0.62, g: 0.6, b: 0.6, drag: 3, hold: 0.2 })
            }
        }
        view.hurt(e, this.debris)
    }

    land(view: CarView, speed: number) {
        view.kick(Math.min(2.4, speed * 0.2))
        const n = this.near(view.pos) * this.k
        if (n <= 0 || speed < 3) return
        const v = view.racer.veh, c = this.planks(v) ? PLANK : this.ground.dust[v.surface], P = view.pos
        const puffs = Math.round(clamp(speed, 4, 14) * 1.3 * n)
        for (let i = 0; i < puffs; i++) {
            const a = i / puffs * 6.28
            this.puffs.spawn({ x: P.x + Math.cos(a) * 1.1, y: P.y + 0.15, z: P.z + Math.sin(a) * 1.6, vx: v.vel.x * 0.35 + Math.cos(a) * 5, vy: 0.4 + Math.random(), vz: v.vel.z * 0.35 + Math.sin(a) * 5, life: 0.6 + Math.random() * 0.35, from: 0.16, to: 0.7, r: c.r, g: c.g, b: c.b, drag: 2.6, hold: 0.25, flat: 0.3 })
        }
        if (speed > 5) for (const z of [-1, 1]) { const p = view.at(R(), 0.08, z * v.halfL * 0.8); this.sparkBurst(p.x, p.y, p.z, v.vel.x * 0.7, 0.8, v.vel.z * 0.7, Math.round(speed * 2 * n), 0.4, 4) }
    }

    tyreBlown(view: CarView, wheel: number) {
        const p = this.wheelPos(view, wheel), v = view.racer.veh
        this.chipBurst('rubber', p.x, p.y + 0.25, p.z, v.vel.x * 0.7, v.vel.z * 0.7, 14, RUBBER, 6)
        this.flash.star(p.x, p.y + 0.3, p.z, 1.3)
        for (let i = 0; i < 6 * this.k; i++) this.puffs.spawn({ x: p.x, y: p.y + 0.3, z: p.z, vx: v.vel.x * 0.5 + R() * 5, vy: 1, vz: v.vel.z * 0.5 + R() * 5, life: 0.7, from: 0.2, to: 0.9, r: 0.35, g: 0.35, b: 0.37 })
        view.model.setTyreBlown(wheel, true)
    }

    propHit(h: PropHit) {
        const p = h.prop, n = this.near(p) * this.k
        if (n <= 0) return
        const c = new THREE.Color()
        const kind: ChipKind = p.kind === 'box' ? 'paper' : 'paint'
        for (const hex of h.chips) this.chipBurst(kind, p.x, p.y + 0.5, p.z, h.car.vel.x * 0.6, h.car.vel.z * 0.6, Math.round(7 * n * (0.5 + h.strength)), c.setHex(hex), 6, p.kind === 'box' ? 0.8 : 1.3)
        if (h.strength > 0.35) this.flash.star(p.x, p.y + 0.5, p.z, 0.7 + h.strength, 0, 0.08)
    }

    wreck(view: CarView) {
        const P = view.pos, v = view.racer.veh
        this.flash.star(P.x, P.y + 0.9, P.z, 4.2, 0, 0.14)
        this.flash.ring(P.x, P.y + 0.7, P.z, 6.5, 0.35)
        this.sparkBurst(P.x, P.y + 0.6, P.z, v.vel.x * 0.5, 3, v.vel.z * 0.5, Math.round(80 * this.k), 0.8, 14)
        this.chipBurst('glass', P.x, P.y + 1, P.z, v.vel.x * 0.6, v.vel.z * 0.6, 36, GLASS, 8, 1.2)
        this.chipBurst('paint', P.x, P.y + 0.6, P.z, v.vel.x * 0.6, v.vel.z * 0.6, 30, view.paint, 8, 1.4)
        for (let i = 0; i < 16 * this.k; i++) this.puffs.spawn({ x: P.x + R(), y: P.y + 0.6, z: P.z + R(), vx: v.vel.x * 0.4 + R() * 8, vy: 1 + Math.random() * 3, vz: v.vel.z * 0.4 + R() * 8, life: 1.2 + Math.random(), from: 0.35, to: 1.7, r: 0.4, g: 0.39, b: 0.41, drag: 2.2 })
    }

    /** Cannons on both sides of the line. */
    confetti() {
        const t = this.track, s = t.closed ? t.startS : t.finishS, hw = t.hw[t.idxAt(s)]
        const f = t.frameAt(s), fx = f.tan.x, fz = f.tan.z
        for (const side of [-1, 1]) {
            const p = t.pointAt(s + 14, side * hw, new THREE.Vector3(), 1.2)
            for (let i = 0; i < 170 * this.k; i++) {
                const up = 6 + Math.random() * 9, inn = (2 + Math.random() * 8) * -side
                this.chips.spawn('confetti', p.x, p.y, p.z, f.right.x * inn + fx * R() * 14 + fx * 6, up, f.right.z * inn + fz * R() * 14 + fz * 6, CONFETTI[i % CONFETTI.length], p.y - 1.2, 1.3)
            }
        }
    }

    backfire(view: CarView, strength: number) {
        view.flame.bang(strength)
        if (this.near(view.pos) < 0.4) return
        const v = view.racer.veh
        for (const a of view.model.anchors.exhausts.slice(0, 2)) {
            const p = view.at(a.x, a.y, a.z + 0.15)
            this.sparkBurst(p.x, p.y, p.z, v.vel.x * 0.85, 0.6, v.vel.z * 0.85, 2, 0.16, 1.6)
        }
    }

    // ---- every frame ---------------------------------------------------------------------------------------

    private wheelPos(view: CarView, i: number) {
        const v = view.racer.veh
        return view.at((i % 2 ? 1 : -1) * v.trackW / 2, 0, i < 2 ? -v.a : v.b, this.tmp)
    }

    private car(view: CarView, key: number, dt: number, time: number, mine: boolean) {
        const v = view.racer.veh
        const near = this.near(view.pos)
        if (!view.visible || near <= 0) { for (let i = 0; i < 4; i++) this.skids.add(key + i, 0, 0, 0, 1, 0, 0, false, 0, 0); return }
        let acc = this.acc.get(view)
        if (!acc) this.acc.set(view, acc = { smoke: 0, dust: 0, spray: 0, litter: 0, engine: 0, scrape: 0 })
        const S = this.ground.smoke, amount = near * this.k, wet = this.ground.wet && v.loose < 0.5
        const vx = v.vel.x, vz = v.vel.z, sp = v.speed
        const ground = !v.airborne, soft = v.loose > 0.5 && !this.planks(v)
        for (let i = 0; i < 4; i++) {
            const slip = v.wheelSlip[i], flat = v.damage.tyres[i] <= 0
            const p = this.wheelPos(view, i)
            const mark = !ground || sp < 2 ? 0 : flat ? 0.7 : slip > 0.28 ? slip : soft && sp > 5 ? 0.35 : 0
            this.skids.add(key + i, p.x, p.y, p.z, vx, vz, mark * (wet ? 0.4 : 1), soft, time, flat ? 0.12 : 0.23)
            if (!ground) continue
            const burn = clamp((slip - 0.42) / 0.5, 0, 1)
            if (burn > 0 && v.loose < 0.5) {
                // only a real slide or a burnout makes clouds; they swell, hang for a moment and tear apart
                acc.smoke += dt * (3 + 21 * burn) * (wet ? 0.35 : 1) * amount * (mine ? 1 : 0.55) * clamp(0.4 + sp / 26, 0.5, 1.2)
                while (acc.smoke > 1) {
                    acc.smoke--
                    const g = 0.92 + Math.random() * 0.12
                    this.puffs.spawn({
                        x: p.x + R() * 0.25, y: p.y + 0.14, z: p.z + R() * 0.25, vx: vx * 0.2 + R() * 1.8, vy: 0.4 + Math.random() * 0.7, vz: vz * 0.2 + R() * 1.8,
                        life: 0.55 + 0.35 * burn + Math.random() * 0.45, from: 0.13, to: (0.35 + 0.62 * burn + Math.random() * 0.25) * (mine ? 1 : 0.85), r: S.r * g, g: S.g * g, b: S.b * g, drag: 1.8, lift: 0.8, hold: 0.18,
                    })
                }
            }
            if (flat && sp > 5 && Math.random() < dt * 45 * amount) {
                this.sparkBurst(p.x, p.y + 0.04, p.z, vx * 0.6, 0.6, vz * 0.6, 2, 0.3, 3)
                if (Math.random() < 0.06) this.chipBurst('rubber', p.x, p.y + 0.1, p.z, vx * 0.5, vz * 0.5, 1, RUBBER, 3)
            }
        }
        if (ground && v.loose > 0.2 && sp > 3) {
            const slip = Math.max(v.wheelSlip[2], v.wheelSlip[3]), wood = this.planks(v), c = wood ? PLANK : this.ground.dust[v.surface || 1], gravel = v.surface === 2 && !wood
            // planks are damp and clean: a thin pale spray, no earth
            acc.dust += dt * v.loose * (4 + sp * 0.32 + slip * 14) * amount * (mine ? 1 : 0.55) * (wood ? 0.35 : 1)
            while (acc.dust > 1) {
                acc.dust--
                const p = this.wheelPos(view, 2 + (Math.random() < 0.5 ? 0 : 1)), g = 0.9 + Math.random() * 0.2
                this.puffs.spawn({ x: p.x + R() * 0.3, y: p.y + 0.15, z: p.z + R() * 0.3, vx: vx * 0.28 + R() * 2.4, vy: 0.5 + Math.random() * (1 + slip), vz: vz * 0.28 + R() * 2.4, life: 0.55 + Math.random() * 0.6, from: 0.14, to: (gravel ? 0.5 : wood ? 0.35 : 0.7) + sp * 0.005 + slip * 0.35, r: c.r * g, g: c.g * g, b: c.b * g, drag: 1.7, lift: 0.4, hold: 0.12, flat: 0.25 })
                for (let i = 0; i < (gravel ? 3 : wood ? 0 : 1); i++) this.chips.spawn('stone', p.x, p.y + 0.1, p.z, vx * 0.45 + R() * 5, 1.5 + Math.random() * (2 + sp * 0.07), vz * 0.45 + R() * 5, c, p.y, 0.7 + Math.random() * 0.8)
            }
        }
        if (wet && ground && sp > 12) {
            acc.spray += dt * (sp - 10) * 0.6 * amount * (mine ? 1 : 0.6)
            while (acc.spray > 1) {
                acc.spray--
                const p = this.wheelPos(view, 2 + (Math.random() < 0.5 ? 0 : 1)), h = clamp(sp / 45, 0.3, 1.2)
                this.puffs.spawn({ x: p.x, y: p.y + 0.12, z: p.z, vx: vx * 0.5 + R() * 2, vy: 1.4 * h + Math.random(), vz: vz * 0.5 + R() * 2, life: 0.2 + Math.random() * 0.16, from: 0.07, to: 0.2 + 0.18 * h, r: 0.6, g: 0.69, b: 0.78, drag: 2.2, lift: -3, hold: 0.02 })
                for (let i = 0; i < 3; i++) this.lines.spawn(p.x, p.y + 0.08, p.z, vx * 0.55 + R() * 4, 1 + Math.random() * 4 * h, vz * 0.55 + R() * 4, 0.3 + Math.random() * 0.25, 0.016, 0.022, 0.66, 0.76, 0.86, 0.55, 9.8)
            }
        }
        // litter and leaves get sucked up behind a fast car
        if (ground && sp > 16) {
            acc.litter += dt * (sp / 40) * 1.7 * amount
            while (acc.litter > 1) {
                acc.litter--
                const p = view.at(R() * 3.4, 0.1, v.halfL + Math.random() * 1.5)
                const paper = this.ground.city && Math.random() < 0.18
                const c = paper ? CONFETTI[2] : this.ground.leaves[Math.floor(Math.random() * this.ground.leaves.length)]
                const n = paper ? 1 : 1 + Math.floor(Math.random() * 3)
                for (let i = 0; i < n; i++) this.chips.spawn(paper ? 'paper' : 'leaf', p.x + R(), p.y, p.z + R(), vx * (0.3 + Math.random() * 0.35) + R() * 4, 1.8 + Math.random() * 2.6, vz * (0.3 + Math.random() * 0.35) + R() * 4, c, p.y - 0.1)
            }
        }
        const hurt = v.damage.engine
        if (hurt > 0.3 || v.wreckT > 0) {
            acc.engine += dt * (v.wreckT > 0 ? 16 : 3 + hurt * 13) * amount
            while (acc.engine > 1) {
                acc.engine--
                const p = view.at(R() * 0.7, view.model.dims.height * 0.62, -view.model.dims.length * 0.34)
                const g = 0.5 - 0.42 * hurt
                this.puffs.spawn({ x: p.x, y: p.y, z: p.z, vx: vx * 0.55 + R(), vy: 1.2 + Math.random(), vz: vz * 0.55 + R(), life: 0.9 + hurt * 0.8, from: 0.14, to: 0.6 + hurt * 0.6, r: g, g, b: g * 1.06, drag: 1.6, lift: 1.2, hold: 0.2 })
                if (hurt > 0.8 && Math.random() < 0.5) this.sparkBurst(p.x, p.y, p.z, vx * 0.7, 2, vz * 0.7, 3, 0.35, 2)
            }
        }
        if (v.wallScrape > 0.08) {
            acc.scrape += dt * v.wallScrape * 90 * amount
            const side = v.scrapeSide
            while (acc.scrape > 1) {
                acc.scrape--
                const z = R() * v.halfL * 1.7, p = view.at(side * (v.halfW + 0.02), 0.25 + Math.random() * 0.45, z)
                this.sparkBurst(p.x, p.y, p.z, vx * 0.75, 0.4, vz * 0.75, 1, 0.45, 3.4)
                if (Math.random() < 0.08) this.chipBurst('paint', p.x, p.y, p.z, vx * 0.5, vz * 0.5, 1, view.paint, 3)
            }
        }
    }

    /** Lines of wind around the camera: from about 70% of top speed, a lot with nitro, and in somebody's slipstream. */
    private windLines(cam: THREE.PerspectiveCamera, me: CarView, dt: number) {
        const v = me.racer.veh
        const fast = clamp((v.speed / v.tune.vTop - 0.62) / 0.38, 0, 1.2)
        this.lineAcc += dt * (fast * 34 + (v.nitroActive ? 60 : 0) + v.draft * 55) * this.k
        this.fwd.set(0, 0, -1).applyQuaternion(cam.quaternion)
        while (this.lineAcc > 1) {
            this.lineAcc--
            const tight = v.draft > 0.3 && Math.random() < 0.7
            const a = Math.random() * 6.28, r = tight ? 1.3 + Math.random() * 0.5 : 2.6 + Math.random() * 5, d = 9 + Math.random() * 24
            const rx = -this.fwd.z, rz = this.fwd.x
            const x = cam.position.x + this.fwd.x * d + rx * Math.cos(a) * r, z = cam.position.z + this.fwd.z * d + rz * Math.cos(a) * r
            const y = cam.position.y - (tight ? 0.7 : 0.2) + Math.sin(a) * r * 0.55
            if (y < me.pos.y + 0.15) continue
            this.lines.spawn(x, y, z, -v.vel.x * 0.22, 0, -v.vel.z * 0.22, 0.32 + Math.random() * 0.2, 0.012, 0.16 + Math.random() * 0.2, 1, 1, 1, tight ? 0.4 : 0.3)
        }
    }

    update(dt: number, time: number, cam: THREE.PerspectiveCamera, views: CarView[], me: CarView, racing: boolean) {
        this.skids.flushed()
        this.cam.copy(cam.position)
        this.hint = me.racer.veh.proj.idx
        if (dt > 0) {
            views.forEach((v, i) => this.car(v, i * 4, dt, time, v === me))
            if (racing) this.windLines(cam, me, dt)
        }
        this.puffs.update(dt, this.wind, this.cam)
        this.chips.update(dt, this.wind)
        this.sparks.update(dt)
        this.lines.update(dt)
        this.flash.update(dt)
        this.debris.update(dt)
        this.skids.setTime(time)
    }

    clear() { this.puffs.clear(); this.chips.clear(); this.sparks.clear(); this.lines.clear(); this.flash.clear(); this.skids.clear(); this.debris.clear(); this.acc.clear() }

    dispose() {
        this.clear()
        this.group.removeFromParent()
        for (const s of [this.puffs, this.chips, this.sparks, this.lines, this.flash, this.skids]) s.dispose()
    }
}
