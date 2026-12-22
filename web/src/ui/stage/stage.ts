// The one 3D canvas behind the menus. Screens put a View on it; frames are only drawn when the view asks for one.
import * as THREE from 'three'
import { createPipeline, type Pipeline } from '../../race/look'
import { settings } from '../settings'

/** Free area for the subject, in CSS pixels cut off each side by panels. */
export interface Insets { left: number, right: number, top: number, bottom: number }

export interface View {
    scene: THREE.Scene
    camera: THREE.PerspectiveCamera
    /** Advance animations; true = draw a frame. */
    update(dt: number, t: number): boolean
    resize?(w: number, h: number): void
    drag?(dx: number, dy: number, button: number): void
    zoom?(factor: number, x: number, y: number): void
    tap?(x: number, y: number): void
    hover?(x: number, y: number): void
    release?(): void
}

export class Stage {
    readonly el: HTMLElement
    pipe: Pipeline
    view: View | null = null
    width = 1
    height = 1
    private dirty = true
    private raf = 0
    private last = 0
    private insets: Insets = { left: 0, right: 0, top: 0, bottom: 0 }
    private target: Insets = { ...this.insets }
    private pointers = new Map<number, { x: number, y: number }>()

    constructor(el: HTMLElement) {
        this.el = el
        this.pipe = createPipeline(el, settings.quality)
        new ResizeObserver(() => this.resize()).observe(el)
        this.bind()
        this.resize()
        this.start()
    }

    /** Quality changed: new renderer. Views must rebuild their GPU state, so the app reloads the current screen after this. */
    rebuild(): void {
        this.pipe.dispose()
        this.pipe = createPipeline(this.el, settings.quality)
        this.resize()
    }

    show(view: View | null): void {
        this.view = view
        view?.resize?.(this.width, this.height)
        this.dirty = true
    }
    invalidate(): void { this.dirty = true }
    setInsets(i: Partial<Insets>, instant = false): void {
        this.target = { left: 0, right: 0, top: 0, bottom: 0, ...i }
        if (instant) this.insets = { ...this.target }
        this.dirty = true
    }
    getInsets(): Insets { return this.target }

    start(): void {
        cancelAnimationFrame(this.raf)
        this.last = performance.now()
        this.dirty = true
        const loop = (now: number) => {
            this.raf = requestAnimationFrame(loop)
            const dt = Math.min(.05, (now - this.last) / 1000)
            this.last = now
            this.frame(dt, now / 1000)
        }
        this.raf = requestAnimationFrame(loop)
    }
    stop(): void { cancelAnimationFrame(this.raf) }

    private frame(dt: number, t: number): void {
        const v = this.view
        if (!v) return
        let moving = false
        const k = 1 - Math.exp(-dt * 9)
        for (const s of ['left', 'right', 'top', 'bottom'] as const) {
            const d = this.target[s] - this.insets[s]
            if (Math.abs(d) > .4) { this.insets[s] += d * k; moving = true } else this.insets[s] = this.target[s]
        }
        const wants = v.update(dt, t)
        if (!wants && !moving && !this.dirty) return
        this.dirty = false
        // centre the subject in the free area without distorting it
        const i = this.insets, w = this.width, h = this.height
        v.camera.setViewOffset(w, h, (i.right - i.left) / 2, (i.bottom - i.top) / 2, w, h)
        this.pipe.render(v.scene, v.camera, dt)
    }

    private resize(): void {
        const w = this.el.clientWidth, h = this.el.clientHeight
        if (!w || !h) return
        this.width = w; this.height = h
        this.pipe.resize()
        if (this.view) { this.view.camera.aspect = w / h; this.view.resize?.(w, h) }
        this.dirty = true
    }

    private bind(): void {
        const el = this.el
        let down = { x: 0, y: 0, t: 0, moved: false, button: 0 }, pinch = 0
        el.addEventListener('contextmenu', e => e.preventDefault())
        el.addEventListener('pointerdown', e => {
            el.setPointerCapture(e.pointerId)
            this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
            down = { x: e.clientX, y: e.clientY, t: performance.now(), moved: false, button: e.button }
            pinch = 0
            el.classList.add('dragging')
            ;(document.activeElement as HTMLElement | null)?.blur?.()
        })
        el.addEventListener('pointermove', e => {
            const p = this.pointers.get(e.pointerId)
            if (!p) { this.view?.hover?.(e.clientX, e.clientY); return }
            const dx = e.clientX - p.x, dy = e.clientY - p.y
            p.x = e.clientX; p.y = e.clientY
            if (Math.hypot(e.clientX - down.x, e.clientY - down.y) > 5) down.moved = true
            if (this.pointers.size === 2) {
                const [a, b] = [...this.pointers.values()], d = Math.hypot(a.x - b.x, a.y - b.y)
                if (pinch) this.view?.zoom?.(d / pinch, (a.x + b.x) / 2, (a.y + b.y) / 2)
                pinch = d; down.moved = true
                this.view?.drag?.(dx / 2, dy / 2, 0)
            } else if (down.moved) this.view?.drag?.(dx, dy, e.shiftKey ? 2 : down.button)
        })
        const up = (e: PointerEvent) => {
            if (!this.pointers.delete(e.pointerId)) return
            if (this.pointers.size) return
            el.classList.remove('dragging')
            this.view?.release?.()
            if (!down.moved && performance.now() - down.t < 500 && e.type === 'pointerup') this.view?.tap?.(e.clientX, e.clientY)
        }
        el.addEventListener('pointerup', up)
        el.addEventListener('pointercancel', up)
        el.addEventListener('wheel', e => { e.preventDefault(); this.view?.zoom?.(Math.exp(-e.deltaY * (e.deltaMode ? .05 : .0016)), e.clientX, e.clientY) }, { passive: false })
    }
}

let stageRef: Stage | null = null
export const setStage = (s: Stage): void => { stageRef = s }
export const stage = (): Stage => stageRef!
