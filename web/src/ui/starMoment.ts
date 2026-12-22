// A new star level: a card at the bottom left, wherever you are.
import { h } from './dom'
import { icon } from './art/icons'
import { catalog } from './state'
import { sfx } from './sfx'

export function starMoment(stars: number, bounty = 0): void {
    const def = catalog().stars[stars - 1]
    const el = h('div.star-up', { role: 'status', onclick: () => el.remove() },
        h('div.star-row', catalog().stars.map((_, i) => icon('star', i < stars - 1 ? 'on' : i === stars - 1 ? 'on new' : ''))),
        h('div', h('b.d3', def?.name ?? `Star ${stars}`), h('p', def?.description), bounty ? h('p.t2', `+${bounty} ${bounty === 1 ? 'gem' : 'gems'} from Polynux`) : null))
    document.getElementById('app')!.append(el)
    sfx.star()
    setTimeout(() => el.remove(), 6500)
}
