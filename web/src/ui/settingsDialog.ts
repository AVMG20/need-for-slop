import { h } from './dom'
import { icon, type IconName } from './art/icons'
import { seg, slider } from './kit'
import { settings, updateSettings } from './settings'
import { openDialog } from './dialog'
import { sfx } from './sfx'

const CONTROLS: { name: string, keys: string[], pad: string }[] = [
    { name: 'Throttle', keys: ['W', '↑'], pad: 'RT' }, { name: 'Brake, reverse', keys: ['S', '↓'], pad: 'LT' },
    { name: 'Steer', keys: ['A', 'D'], pad: 'Left stick' }, { name: 'Handbrake, drift', keys: ['Space'], pad: 'A' },
    { name: 'Nitro', keys: ['Shift'], pad: 'X' }, { name: 'Camera', keys: ['C'], pad: 'Y' },
    { name: 'Look back', keys: ['Q'], pad: 'LB' }, { name: 'Back on the road', keys: ['R'], pad: 'Back' }, { name: 'Pause', keys: ['Esc'], pad: 'Start' },
]
export function controlsTable(): HTMLElement {
    return h('table.controls', h('thead', h('tr', h('th'), h('th', icon('keys')), h('th', icon('pad')))),
        h('tbody', CONTROLS.map(c => h('tr', h('td', c.name), h('td', c.keys.map(k => h('span.key', k))), h('td.dim', c.pad)))))
}
const volume = (name: string, ic: IconName, key: 'sfx' | 'music'): HTMLElement => h('div.set-row', h('span.t2', icon(ic), name),
    slider({ min: 0, max: 1, step: .05, value: settings[key], label: name, onInput: v => { updateSettings({ [key]: v }); if (key === 'sfx') sfx.click() }, tick: false }))

export function openSettings(): void {
    openDialog({
        title: 'Settings', wide: true, cls: 'settings',
        body: h('div.set-grid',
            h('div.set-col',
                h('div.set-row', h('span.t2', 'Graphics'),
                    seg([{ id: 'high', label: 'High' }, { id: 'low', label: 'Fast' }], settings.quality, q => updateSettings({ quality: q }))),
                h('p.small.dim', 'High has sharper edges, softer light and longer shadows. Choose Fast when the game stutters.'),
                h('div.set-row', h('span.t2', 'Ghost cars'),
                    seg([{ id: 'on', label: 'On' }, { id: 'off', label: 'Off' }], settings.ghosts ? 'on' : 'off', g => updateSettings({ ghosts: g === 'on' }))),
                h('p.small.dim', 'Race against your own best time and the best of the other players. You drive right through them.'),
                volume('Effects', 'volume', 'sfx'), volume('Music', 'music', 'music')),
            h('div.set-col', h('h3.t1', 'Controls'), controlsTable())),
    })
}
