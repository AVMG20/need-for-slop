// "Buy this next": a part with its picture, what it brings and what it costs. The workshop and the results show it.
import { fmtCash, h } from './dom'
import { icon } from './art/icons'
import { GRADE_COLOR } from './art/parts'
import { partPic } from './stage/partPic'
import { activeCar, carDef, catalog, type Buy } from './state'

export function buyRow(b: Buy, label: string, onPick: () => void): HTMLElement {
    const { part, slot } = b
    return h('button.buy-row', { 'data-sfx': 'none', style: { '--a': GRADE_COLOR[part.grade] }, onclick: onPick },
        h('span.buy-pic', partPic(slot, part, carDef(activeCar().carId)!)),
        h('span.buy-what', h('small.dim', label), h('b', `${part.gradeName} ${catalog().upgradeSlots.find(u => u.slot === slot)!.name.toLowerCase()}`),
            h('span', h('span.up', `+${b.gain} PR`), h('span', { class: b.can ? 'cost' : 'cost short' }, b.cost > 0 ? fmtCash(b.cost) : 'Yours already'))), icon('next'))
}
