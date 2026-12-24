// Keyboard and gamepad navigation for the menus: arrows / d-pad / left stick move the focus to the nearest control in
// that direction, Enter / A activates, Esc / B goes back, Q E / LB RB switch the main tabs, right stick moves the camera.

import { sfx } from './sfx'

type Dir = 'up' | 'down' | 'left' | 'right'
const KEY_DIR: Record<string, Dir> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' }
const FOCUSABLE = 'button:not(:disabled), input, [data-focus]'

function scope(): HTMLElement {
    const dialogs = document.querySelectorAll<HTMLElement>('.scrim:not(.out)')
    return dialogs[dialogs.length - 1] ?? document.getElementById('app')!
}
function candidates(root: HTMLElement): HTMLElement[] {
    return [...root.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(e => {
        if (e.closest('[inert]') || e.tabIndex < 0) return false
        const r = e.getBoundingClientRect()
        return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'
    })
}

/** `input` decides whether focus is shown, `device` which button names the hints use. */
export function setInput(kind: 'keys' | 'mouse', device: 'keys' | 'pad' = 'keys'): void { document.documentElement.dataset.input = kind; document.documentElement.dataset.device = device }

/** Focus the element marked [data-first] inside `root`, or its first control. */
export function focusFirst(root: HTMLElement): void {
    const el = root.querySelector<HTMLElement>('[data-first]:not(:disabled)') ?? candidates(root)[0]
    el?.focus({ preventScroll: true })
}

function move(dir: Dir): void {
    const root = scope(), all = candidates(root)
    const cur = document.activeElement as HTMLElement | null
    if (!cur || cur === document.body || !root.contains(cur)) { focusFirst(root); return }
    const a = cur.getBoundingClientRect()
    const horizontal = dir === 'left' || dir === 'right'
    const sign = dir === 'left' || dir === 'up' ? -1 : 1
    let best: HTMLElement | null = null, score = Infinity
    for (const e of all) {
        if (e === cur) continue
        const b = e.getBoundingClientRect()
        const main = horizontal ? (sign > 0 ? b.left - a.right : a.left - b.right) : (sign > 0 ? b.top - a.bottom : a.top - b.bottom)
        const centre = horizontal ? sign * ((b.left + b.right) - (a.left + a.right)) / 2 : sign * ((b.top + b.bottom) - (a.top + a.bottom)) / 2
        if (centre <= 1 || main < -Math.min(horizontal ? a.width : a.height, horizontal ? b.width : b.height) * .6) continue
        // sideways distance: none while the two overlap on the other axis
        const gap = horizontal ? Math.max(0, b.top - a.bottom, a.top - b.bottom) : Math.max(0, b.left - a.right, a.left - b.right)
        const skew = horizontal ? Math.abs((b.top + b.bottom) - (a.top + a.bottom)) / 2 : Math.abs((b.left + b.right) - (a.left + a.right)) / 2
        const s = Math.max(0, main) + gap * 3 + skew * .35
        if (s < score) { score = s; best = e }
    }
    if (!best) return
    best.focus({ preventScroll: true })
    sfx.tick()
    best.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' })
}

const idle = (): boolean => !document.activeElement || document.activeElement === document.body || document.activeElement.id === 'stage'
/** Enter or A with nothing focused presses the main button of the screen. */
function primary(): void {
    const el = scope().querySelector<HTMLElement>('[data-first]:not(:disabled)')
    el?.focus({ preventScroll: true }); el?.click()
}

export interface FocusHooks {
    enabled(): boolean
    back(): void
    tab(step: 1 | -1): void
    look(dx: number, dy: number): void
    key(k: string): boolean
    /** hold to rev: R or the right trigger */
    rev(on: boolean): void
}

export function installFocus(hooks: FocusHooks): void {
    setInput('mouse')
    window.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' && (e.movementX || e.movementY)) setInput('mouse') })
    window.addEventListener('pointerdown', () => setInput('mouse'))
    window.addEventListener('keydown', e => {
        if (!hooks.enabled() || e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return
        const typing = e.target instanceof HTMLInputElement
        if (e.key === 'Escape') { e.preventDefault(); hooks.back(); return }
        if (typing) return
        const dir = KEY_DIR[e.key], from = e.isTrusted ? 'keys' : 'pad'        // the gamepad sends keys of its own
        if (dir) { setInput('keys', from); e.preventDefault(); move(dir) }
        else if (e.key === 'Tab') setInput('keys', from)
        else if (e.key === 'Enter') { setInput('keys', from); if (idle()) { e.preventDefault(); primary() } }
        else if (e.key === 'q' || e.key === 'Q') hooks.tab(-1)
        else if (e.key === 'e' || e.key === 'E') hooks.tab(1)
        else if (e.code === 'KeyR') { if (!e.repeat) hooks.rev(true) }
        else if (hooks.key(e.key)) e.preventDefault()
    })

    window.addEventListener('keyup', e => { if (e.code === 'KeyR') hooks.rev(false) })
    window.addEventListener('blur', () => hooks.rev(false))

    // ---- gamepad: turned into the same keys, so every control works the same way
    const held = new Map<string, number>()
    let last = performance.now(), pulled = false
    const press = (key: string) => {
        setInput('keys', 'pad')
        const target = document.activeElement && document.activeElement !== document.body ? document.activeElement : document.body
        target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
    }
    const poll = (now: number) => {
        requestAnimationFrame(poll)
        const dt = Math.min(.05, (now - last) / 1000); last = now
        const pad = [...navigator.getGamepads?.() ?? []].find(p => p?.connected)
        if (!pad) return
        const on = hooks.enabled()
        const b = (i: number) => !!pad.buttons[i]?.pressed, x = pad.axes[0] ?? 0, y = pad.axes[1] ?? 0
        const state: Record<string, boolean> = {
            ArrowUp: b(12) || y < -.6, ArrowDown: b(13) || y > .6, ArrowLeft: b(14) || x < -.6, ArrowRight: b(15) || x > .6,
            A: b(0), B: b(1), LB: b(4), RB: b(5),
        }
        for (const k in state) {
            if (!state[k]) { held.delete(k); continue }
            const next = held.get(k)
            if (next !== undefined && now < next) continue
            held.set(k, now + (next === undefined ? 380 : 120))
            if (!on || (next !== undefined && !k.startsWith('Arrow'))) continue
            if (k === 'A') { setInput('keys', 'pad'); if (idle()) primary(); else (document.activeElement as HTMLElement).click() }
            else if (k === 'B') press('Escape')
            else if (k === 'LB') hooks.tab(-1)
            else if (k === 'RB') hooks.tab(1)
            else press(k)
        }
        const pull = on && (pad.buttons[7]?.value ?? 0) > .25
        if (pull !== pulled) { pulled = pull; hooks.rev(pull) }
        const rx = pad.axes[2] ?? 0, ry = pad.axes[3] ?? 0
        if (on && Math.hypot(rx, ry) > .18) hooks.look(rx * dt, ry * dt)
    }
    requestAnimationFrame(poll)
}
