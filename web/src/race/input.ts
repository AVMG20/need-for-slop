// Keyboard and gamepad. Keys are on or off, so steering is ramped here: quick at low speed, gentler at high speed where
// a tap has to be a small correction, and always quick to let go or change sides.
import type { CarInput } from './vehicle'
import { clamp, lerp } from './track'

export interface Actions { reset: boolean, camera: boolean, pause: boolean, restart: boolean, lookBack: boolean, any: boolean }

const DRIVE_KEYS = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space']

export class InputManager {
    private keys = new Set<string>()
    private pressed = new Set<string>()
    private padPrev: boolean[] = []
    private steer = 0
    private gas = 0
    /** Called on any key/button (audio unlock). */
    onAnyInput: (() => void) | null = null
    lastDevice: 'kb' | 'pad' = 'kb'
    private rumbleUntil = 0

    private onDown = (e: KeyboardEvent) => {
        if (DRIVE_KEYS.includes(e.code)) e.preventDefault()
        if (!this.keys.has(e.code) && !e.repeat) this.pressed.add(e.code)
        this.keys.add(e.code)
        this.lastDevice = 'kb'
        this.onAnyInput?.()
    }
    private onUp = (e: KeyboardEvent) => { this.keys.delete(e.code) }
    private onBlur = () => { this.keys.clear() }
    private onPointer = () => { this.onAnyInput?.() }

    constructor() {
        window.addEventListener('keydown', this.onDown)
        window.addEventListener('keyup', this.onUp)
        window.addEventListener('blur', this.onBlur)
        window.addEventListener('pointerdown', this.onPointer)
    }

    private held(...codes: string[]) { return codes.some(c => this.keys.has(c)) }
    private edge(...codes: string[]) { return codes.some(c => this.pressed.has(c)) }
    private pad(): Gamepad | null {
        for (const p of navigator.getGamepads?.() ?? []) if (p && p.connected && p.buttons.length > 7) return p
        return null
    }

    read(dt: number, speedKmh: number, slide: number): { car: CarInput, actions: Actions } {
        // ---- keyboard
        const target = (this.held('KeyD', 'ArrowRight') ? 1 : 0) - (this.held('KeyA', 'ArrowLeft') ? 1 : 0)
        const calm = clamp((speedKmh - 40) / 220, 0, 1)
        // in a slide a short press has to be a small correction, so everything goes a bit slower there
        // and right after the start, where a full turn of the wheel is a lot
        const turnIn = lerp(lerp(3.6, 7.5 - 4.3 * calm, clamp((speedKmh - 15) / 40, 0, 1)), 3.4, slide)
        const back = lerp(9.5 - 1.5 * calm, 5, slide)
        const releasing = target === 0 || target * this.steer < 0
        this.steer += clamp(target - this.steer, -(releasing ? back : turnIn) * dt, (releasing ? back : turnIn) * dt)
        const gas = this.held('KeyW', 'ArrowUp') ? 1 : 0
        this.gas += clamp(gas - this.gas, -12 * dt, 7 * dt)
        const car: CarInput = {
            throttle: this.gas, brake: this.held('KeyS', 'ArrowDown') ? 1 : 0, steer: this.steer,
            handbrake: this.held('Space'), nitro: this.held('ShiftLeft', 'ShiftRight', 'KeyE'),
        }
        const actions: Actions = {
            reset: this.edge('KeyR'), camera: this.edge('KeyC'), pause: this.edge('Escape', 'KeyP'), restart: this.edge('Backspace', 'KeyT'),
            lookBack: this.held('KeyQ'), any: this.pressed.size > 0,
        }
        // ---- gamepad (standard mapping)
        const p = this.pad()
        if (p) {
            const on = (i: number) => p.buttons[i]?.pressed ?? false
            const val = (i: number) => p.buttons[i]?.value ?? 0
            const hit = (i: number) => on(i) && !this.padPrev[i]
            const x = p.axes[0] ?? 0, dead = 0.1
            const s = Math.abs(x) < dead ? 0 : Math.sign(x) * (Math.abs(x) - dead) / (1 - dead)
            const stick = Math.sign(s) * Math.pow(Math.abs(s), 1.4 + 0.4 * calm)
            const dpad = (on(15) ? 1 : 0) - (on(14) ? 1 : 0)
            const press = p.buttons.some((b, i) => b.pressed && !this.padPrev[i])
            if (press || Math.abs(s) > 0.05 || val(7) > 0.05 || val(6) > 0.05) { this.lastDevice = 'pad'; this.onAnyInput?.() }
            if (Math.abs(stick) > Math.abs(car.steer)) car.steer = stick
            if (dpad && !stick) car.steer = dpad
            car.throttle = Math.max(car.throttle, val(7))
            car.brake = Math.max(car.brake, val(6))
            car.handbrake ||= on(0) || on(5)            // A, RB
            car.nitro ||= on(2) || on(1)                // X, B
            actions.camera ||= hit(3)                   // Y
            actions.pause ||= hit(9)
            actions.reset ||= hit(8)
            actions.lookBack ||= on(4) || on(11)        // LB, right stick
            actions.any ||= press
            this.padPrev = p.buttons.map(b => b.pressed)
        }
        this.pressed.clear()
        return { car, actions }
    }

    /** Short kick in the hands; strong = low motor, weak = high motor. */
    rumble(strong: number, weak: number, ms: number) {
        if (this.lastDevice !== 'pad') return
        const now = performance.now()
        // a continuous hum never cuts off a real hit
        if (now < this.rumbleUntil && strong < 0.25) return
        const act = (this.pad() as (Gamepad & { vibrationActuator?: { playEffect(t: string, o: object): Promise<unknown> } }) | null)?.vibrationActuator
        if (!act) return
        if (strong >= 0.25) this.rumbleUntil = now + ms
        act.playEffect('dual-rumble', { duration: ms, strongMagnitude: clamp(strong, 0, 1), weakMagnitude: clamp(weak, 0, 1) }).catch(() => {})
    }

    dispose() {
        window.removeEventListener('keydown', this.onDown)
        window.removeEventListener('keyup', this.onUp)
        window.removeEventListener('blur', this.onBlur)
        window.removeEventListener('pointerdown', this.onPointer)
    }
}
