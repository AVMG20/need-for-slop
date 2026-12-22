// The line at the bottom that says which button does what, for the device in your hands.
import { h } from './dom'
import { icon } from './art/icons'

export type Hint = 'select' | 'back' | 'look' | 'rev'
const ALL: Record<Hint, [key: string, pad: string, text: string]> = {
    select: ['Enter', 'A', 'Select'], back: ['Esc', 'B', 'Back'], look: ['Drag', 'R', 'Look around'], rev: ['R', 'RT', 'Rev the engine'],
}
/** `on` makes a hint clickable (Back) or holdable (Rev). */
export function hints(list: Hint[], on: { back?: () => void, rev?: (on: boolean) => void } = {}): HTMLElement {
    return h('footer.hints', list.map(id => {
        const [key, pad, text] = ALL[id], body = [h('span.key.k', key), h('span.key.p', { class: pad.length > 1 ? 'wide' : '' }, pad), text]
        if (id === 'back' && on.back) return h('button', { tabindex: -1, 'data-sfx': 'back', onclick: on.back }, body)
        if (id === 'rev' && on.rev) return h('button', { tabindex: -1, 'data-sfx': 'none', onpointerdown: (e: PointerEvent) => { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); on.rev!(true) }, onpointerup: () => on.rev!(false), onpointercancel: () => on.rev!(false) }, icon('speed'), body)
        return h('span', body)
    }))
}
