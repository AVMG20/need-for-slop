// Tiny DOM toolkit for the menus (no framework).

export type Child = Node | string | number | null | undefined | false | Child[]
export type Attrs = Record<string, unknown>

/** h('button.btn.hot', { onclick, disabled: true }, 'Go') */
export function h<T extends HTMLElement = HTMLElement>(sel: string, attrs?: Attrs | Child, ...children: Child[]): T {
    const [tag, ...classes] = sel.split('.')
    const el = document.createElement(tag || 'div') as T
    if (classes.length) el.className = classes.join(' ')
    if (attrs === undefined || attrs === null || typeof attrs !== 'object' || attrs instanceof Node || Array.isArray(attrs)) {
        children.unshift(attrs as Child)
    } else {
        for (const [k, v] of Object.entries(attrs)) {
            if (k.startsWith('aria-') && typeof v === 'boolean') { el.setAttribute(k, String(v)); continue }
            if (v === undefined || v === null || v === false) continue
            if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v as EventListener)
            else if (k === 'class') el.className = [el.className, v].filter(Boolean).join(' ')
            else if (k === 'style' && typeof v === 'object') for (const [sk, sv] of Object.entries(v as Record<string, string>)) el.style.setProperty(sk, sv)
            else if (k === 'dataset') Object.assign(el.dataset, v)
            else el.setAttribute(k, v === true ? '' : String(v))
        }
    }
    append(el, children)
    return el
}

export function append(el: Node, children: Child[]): void {
    for (const c of children) {
        if (c === null || c === undefined || c === false) continue
        if (Array.isArray(c)) append(el, c)
        else el.appendChild(c instanceof Node ? c : document.createTextNode(String(c)))
    }
}

export function fill(el: Element, ...children: Child[]): void {
    el.replaceChildren()
    append(el, children)
}

/** Parse a trusted SVG string into an element. */
export function svg(markup: string, cls = ''): SVGSVGElement {
    const t = document.createElement('template')
    t.innerHTML = markup.trim()
    const el = t.content.firstElementChild as SVGSVGElement
    if (cls) el.classList.add(...cls.split(' '))
    return el
}

export const fmtCash = (n: number): string => '$' + Math.round(n).toLocaleString('en-US')
export const fmtNum = (n: number): string => Math.round(n).toLocaleString('en-US')
export function fmtTime(ms: number | null | undefined): string {
    if (ms === null || ms === undefined || !isFinite(ms) || ms <= 0) return '–'
    const m = Math.floor(ms / 60000), s = Math.floor((ms % 60000) / 1000), c = Math.floor((ms % 1000) / 10)
    return `${m}:${String(s).padStart(2, '0')}.${String(c).padStart(2, '0')}`
}
/** A gap on a timing sheet: +1.23, −0.40, +1:02.3 */
export const fmtGap = (ms: number): string => `${ms < 0 ? '−' : '+'}${Math.abs(ms) < 60_000 ? (Math.abs(ms) / 1000).toFixed(2) : fmtTime(Math.abs(ms))}`
export const fmtKm = (m: number): string => (m / 1000).toFixed(1) + ' km'
export function ordSuffix(n: number): string {
    const v = n % 100
    if (v >= 11 && v <= 13) return 'th'
    return ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'
}
export const plural = (n: number, one: string, many = one + 's'): string => `${n} ${n === 1 ? one : many}`

export const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v))
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t
/** Frame-rate independent smoothing factor. */
export const damp = (rate: number, dt: number): number => 1 - Math.exp(-rate * dt)
export const sleep = (ms: number) => new Promise<void>(r => setTimeout(r, ms))
export const rem = (): number => parseFloat(getComputedStyle(document.documentElement).fontSize) || 16

/** Animate a number in an element. Returns a cancel function. */
export function countUp(el: HTMLElement, from: number, to: number, ms: number, fmt: (n: number) => string, onTick?: () => void): () => void {
    const t0 = performance.now()
    let raf = 0, lastTick = 0
    const step = (now: number) => {
        const k = clamp((now - t0) / ms, 0, 1)
        el.textContent = fmt(from + (to - from) * (1 - Math.pow(1 - k, 3)))
        if (onTick && now - lastTick > 55 && k < 1) { lastTick = now; onTick() }
        if (k < 1) raf = requestAnimationFrame(step)
    }
    el.textContent = fmt(from)
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
}

export function storageGet(key: string): string | null {
    try { return localStorage.getItem(key) } catch { return null }
}
export function storageSet(key: string, value: string): void {
    try { localStorage.setItem(key, value) } catch { /* sandboxed or private mode */ }
}

export const reducedMotion = (): boolean => {
    try { return matchMedia('(prefers-reduced-motion: reduce)').matches } catch { return false }
}
