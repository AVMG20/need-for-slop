// DOM helpers for the HUD. Everything is written once and only touched again when a value changes.
export function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', parent?: Element, text?: string): HTMLElementTagNameMap[K] {
    const e = document.createElement(tag)
    if (cls) e.className = cls
    if (text !== undefined) e.textContent = text
    parent?.appendChild(e)
    return e
}
export function markup(html: string, cls: string, parent: Element): HTMLElement {
    const e = el('span', cls, parent)
    e.innerHTML = html
    return e
}
/** A text that only writes when it changes. */
export class Txt {
    private node: Text
    private v: string
    constructor(parent: Element, init = '') { this.v = init; this.node = parent.appendChild(document.createTextNode(init)) }
    set(s: string): boolean { if (s === this.v) return false; this.v = s; this.node.data = s; return true }
}
/** Style and class writes, skipped when the value is the same as last frame. */
export class Memo {
    private last = new Map<string, string | number | boolean>()
    changed(key: string, v: string | number | boolean): boolean { if (this.last.get(key) === v) return false; this.last.set(key, v); return true }
    toggle(e: Element, cls: string, on: boolean): void { if (this.changed(cls + (e as HTMLElement).className.split(' ')[0], on)) e.classList.toggle(cls, on) }
    /** horizontal fill 0..1 in 1/300 steps */
    fill(key: string, e: HTMLElement, v: number): void { const q = Math.round(Math.max(0, Math.min(1, v)) * 300) / 300; if (this.changed(key, q)) e.style.transform = `scaleX(${q})` }
}
export function clock(ms: number, digits: 1 | 2 = 2): string {
    if (!(ms > 0)) return digits === 1 ? '0:00.0' : '0:00.00'
    const c = Math.floor(ms / (digits === 1 ? 100 : 10)), per = digits === 1 ? 10 : 100
    const s = Math.floor(c / per)
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}.${String(c % per).padStart(digits, '0')}`
}
export function suffix(n: number): string {
    const v = n % 100
    return v >= 11 && v <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'
}
