// Dialogs and toasts.
import { h, type Child } from './dom'
import { icon, type IconName } from './art/icons'
import { focusFirst } from './focus'
import { sfx } from './sfx'

export interface Dialog { el: HTMLElement, body: HTMLElement, close(): void }
interface Open extends Dialog { dismiss(): void }
const stack: Open[] = []

export function openDialog(o: { title: string, body: Child, footer?: Child, wide?: boolean, cls?: string, onClose?: () => void, dismissable?: boolean }): Dialog {
    const back = document.activeElement as HTMLElement | null
    const body = h('div.body.scroll', {}, o.body)
    const el = h('div.scrim', { class: o.cls },
        h('div.dialog', { class: o.wide ? 'wide' : '', role: 'dialog', 'aria-modal': 'true', 'aria-label': o.title },
            h('header', h('h2.d3', o.title), o.dismissable === false ? null : h('button.btn.quiet.sq', { 'aria-label': 'Close', 'data-sfx': 'back', onclick: () => d.close() }, icon('close'))),
            body, o.footer ? h('footer', o.footer) : null))
    let closed = false
    const d: Open = {
        el, body,
        close() {
            if (closed) return
            closed = true
            stack.splice(stack.indexOf(d), 1)
            el.classList.add('out')
            setTimeout(() => el.remove(), 160)
            o.onClose?.()
            back?.focus?.({ preventScroll: true })
        },
        dismiss() { if (o.dismissable !== false) { sfx.back(); d.close() } },
    }
    el.addEventListener('pointerdown', e => { if (e.target === el) d.dismiss() })
    stack.push(d)
    document.body.append(el)
    focusFirst(el.querySelector('footer') ?? body)
    return d
}
/** Esc / B: close the top dialog. False when there is none. */
export function dismissTop(): boolean {
    const d = stack[stack.length - 1]
    d?.dismiss()
    return !!d
}
export const dialogOpen = (): boolean => stack.length > 0
export const closeDialogs = (): void => { [...stack].forEach(d => d.close()) }

export function confirm(o: { title: string, text: Child, yes: Child, no?: string, tone?: 'hot' | 'gem' }): Promise<boolean> {
    return new Promise(resolve => {
        let answer = false
        const d = openDialog({
            title: o.title, body: o.text, onClose: () => resolve(answer),
            footer: [
                h('button.btn.soft', { 'data-sfx': 'back', onclick: () => d.close() }, o.no ?? 'Cancel'),
                h('button.btn', { class: o.tone ?? 'hot', 'data-first': true, onclick: () => { answer = true; d.close() } }, o.yes),
            ],
        })
    })
}

let host: HTMLElement | null = null
export function toast(text: string, kind: 'info' | 'error' | 'good' = 'info', ic: IconName = kind === 'error' ? 'warn' : kind === 'good' ? 'check' : 'info'): void {
    host ??= document.body.appendChild(h('div.toasts', { role: 'status', 'aria-live': 'polite' }))
    if ([...host.children].some(c => c.textContent === text)) return
    if (kind === 'error') sfx.error()
    const el = h('div.toast', { class: kind }, icon(ic), h('span', text))
    host.append(el)
    while (host.children.length > 3) host.firstElementChild!.remove()
    setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 220) }, kind === 'error' ? 4600 : 3200)
}
