// Screens and the wipe between them. One screen is on at a time; the map is home.
import { h, reducedMotion, sleep } from './dom'
import { focusFirst } from './focus'
import { sfx } from './sfx'

export type ScreenName = 'map' | 'garage' | 'dealership' | 'lobby' | 'results'
export interface Screen {
    name: ScreenName
    el: HTMLElement
    /** put your View on the stage, start listening */
    enter(): void
    destroy(): void
    /** Esc / B. Return true when handled; otherwise it goes to the map. */
    back?(): boolean
    /** right stick: turn or move the camera */
    look?(dx: number, dy: number): void
    /** any other key. Return true when handled. */
    key?(k: string): boolean
    rev?(on: boolean): void
}
type Factory = (arg?: unknown) => Screen

const factories = new Map<ScreenName, Factory>()
const listeners = new Set<(name: ScreenName) => void>()
let host: HTMLElement
let wipe: HTMLElement
let current: Screen | null = null
let seq = 0

export function initNav(root: HTMLElement): void {
    host = root.appendChild(h('main.screens'))
    wipe = root.appendChild(h('div.wipe', { 'aria-hidden': 'true' }))
}
export const registerScreen = (name: ScreenName, f: Factory): void => { factories.set(name, f) }
export const onNav = (f: (name: ScreenName) => void): void => { listeners.add(f) }
export const screen = (): Screen | null => current

/** `cut`: no wipe (first screen, or coming out of a race behind the loading screen). */
export async function go(name: ScreenName, arg?: unknown, cut = false): Promise<void> {
    if (current?.name === name && arg === undefined) return
    const my = ++seq
    const quick = cut || !current || reducedMotion()
    if (!quick) {
        current!.el.classList.add('out')
        sfx.slide()
        wipe.className = 'wipe cover'
        await sleep(210)
        if (my !== seq) return
    }
    current?.destroy()
    current?.el.remove()
    current = factories.get(name)!(arg)
    current.el.classList.add('screen', 'pre')
    host.replaceChildren(current.el)
    listeners.forEach(f => f(name))
    current.enter()
    const el = current.el
    requestAnimationFrame(() => requestAnimationFrame(() => {
        el.classList.remove('pre')
        if (!quick && my === seq) wipe.className = 'wipe reveal'
        if (document.documentElement.dataset.input === 'keys') focusFirst(el)
    }))
}
