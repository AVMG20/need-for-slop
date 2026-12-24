// The screens on top of a race: track card, pause menu, finish list.
import { icon } from '../../ui/art/icons'
import { medal } from '../../ui/art/posters'
import { routeArt } from '../../ui/art/route'
import { controlsTable } from '../../ui/settingsDialog'
import { slider } from '../../ui/kit'
import { clock, el, suffix } from './dom'
import type { FinishInfo, HudOptions, PauseHandlers } from './state'

export function introCard(parent: Element, o: HudOptions, title: string, sub: string): void {
    parent.replaceChildren()
    const r = el('span', 'hud-intro-route', parent)
    r.innerHTML = routeArt(o.track.geo, 100, 100, 9, 6)
    if (o.track.geo.color) parent.setAttribute('style', `--track:${o.track.geo.color}`)
    const t = el('div', '', parent)
    el('b', 'd2', t, title)
    const p = el('p', 't1', t, sub.replaceAll(' · ', ', '))
    p.prepend(icon(o.night ? 'moon' : 'sun'))
}

/** Pause menu with its own keyboard and gamepad handling: the menus' focus code is off during a race. */
export function pauseMenu(parent: Element, h: PauseHandlers, done: () => void): () => void {
    parent.replaceChildren()
    const box = el('div', 'hud-pause-box', parent)
    el('h2', 'd1', box, 'Paused')
    const cols = el('div', 'hud-pause-cols', box), left = el('div', 'hud-pause-menu', cols)
    let over = false
    const act = (fn: () => void) => () => { if (over) return; over = true; done(); fn() }
    const button = (cls: string, label: string, ic: Parameters<typeof icon>[0], fn: () => void) => { const b = el('button', 'btn lg ' + cls, left); b.append(icon(ic), label); b.addEventListener('click', act(fn)); return b }
    const items: HTMLElement[] = [button('hot', 'Resume', 'play', h.onResume)]
    if (h.canRestart) items.push(button('soft', 'Restart', 'retry', h.onRestart))
    items.push(button('soft', 'Leave race', 'exit', h.onQuit))
    const levels = { ...h.levels }
    for (const [key, name, ic] of [['sfx', 'Effects', 'volume'], ['music', 'Music', 'music']] as const) {
        const row = el('div', 'hud-volume', left)
        row.append(icon(ic))
        const s = slider({ min: 0, max: 1, step: .1, value: levels[key], label: name, tick: false, onInput: v => { levels[key] = v; h.onLevels({ ...levels }) } })
        row.append(s)
        items.push(s)
    }
    const right = el('div', 'hud-pause-keys', cols)
    right.append(controlsTable())
    if (!h.canRestart) el('p', 'dim', left, 'Friends keep racing while you are here.')

    let at = 0
    const focus = (i: number) => { at = (i + items.length) % items.length; items[at].focus({ preventScroll: true }) }
    const key = (k: string): boolean => {
        if (k === 'ArrowUp' || k === 'w') focus(at - 1)
        else if (k === 'ArrowDown' || k === 's') focus(at + 1)
        else return false
        return true
    }
    const onKey = (e: KeyboardEvent) => { document.documentElement.dataset.input = 'keys'; if (key(e.key)) e.preventDefault() }
    const onMove = () => { document.documentElement.dataset.input = 'mouse' }
    window.addEventListener('keydown', onKey)
    parent.addEventListener('pointermove', onMove)
    let raf = 0, held = new Set<string>(['a', 'b', 'up', 'down', 'left', 'right'])
    const poll = () => {
        raf = requestAnimationFrame(poll)
        const now = new Set<string>()
        for (const p of navigator.getGamepads?.() ?? []) {
            if (!p) continue
            const y = p.axes[1] ?? 0, x = p.axes[0] ?? 0, b = (i: number) => p.buttons[i]?.pressed
            if (b(12) || y < -.6) now.add('up'); if (b(13) || y > .6) now.add('down'); if (b(14) || x < -.6) now.add('left'); if (b(15) || x > .6) now.add('right')
            if (b(0)) now.add('a'); if (b(1)) now.add('b')
        }
        for (const k of now) if (!held.has(k)) {
            document.documentElement.dataset.input = 'keys'
            if (k === 'up') key('ArrowUp'); else if (k === 'down') key('ArrowDown')
            else if (k === 'a') items[at].click(); else if (k === 'b') items[0].click()
            else items[at].dispatchEvent(new KeyboardEvent('keydown', { key: k === 'left' ? 'ArrowLeft' : 'ArrowRight', bubbles: true, cancelable: true }))
        }
        held = now
    }
    raf = requestAnimationFrame(poll)
    focus(0)
    return () => { window.removeEventListener('keydown', onKey); parent.removeEventListener('pointermove', onMove); cancelAnimationFrame(raf) }
}

export function finishCard(parent: Element, f: FinishInfo, sprint: boolean): void {
    parent.replaceChildren()
    const place = el('div', 'hud-fin-place', parent)
    if (f.busted) { el('b', 'busted', place, 'Busted'); return }
    el('b', '', place, String(f.place)); el('i', '', place, suffix(f.place))
    if (f.place <= 3) { const m = el('span', 'medal', place); m.innerHTML = medal(f.place) }
    const side = el('div', 'hud-fin-list', parent), head = el('p', 't1', side, clock(f.timeMs))
    if (!sprint && f.bestLapMs > 0) el('span', 'dim', head, `Best lap ${clock(f.bestLapMs)}`)
    const list = el('ol', 'sheet', side), first = f.results.find(r => r.place === 1)?.timeMs ?? null
    for (const r of [...f.results].sort((a, b) => a.place - b.place)) {
        const li = el('li', r.isPlayer ? 'me' : '', list)
        el('b', 'n', li, String(r.place)); el('b', '', li, r.isPlayer ? 'You' : r.name)
        el('span', 't', li, r.out ? 'Out' : r.timeMs === null ? 'On track' : first !== null && r.place > 1 ? `+${((r.timeMs - first) / 1000).toFixed(2)}` : clock(r.timeMs))
    }
    if (f.pending) el('p', 'dim', side, 'Waiting for the others to finish')
}
