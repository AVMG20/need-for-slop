// Every map won and a fast enough car: go on to the next round, where all maps come back with faster rivals.
import { api } from '../net/api'
import { fill, fmtCash, h } from './dom'
import { icon } from './art/icons'
import { confetti } from './confetti'
import { openDialog, toast } from './dialog'
import { catalog, me, roundProgress, setMe } from './state'
import { sfx } from './sfx'

/** How far you are in this round; turns into the way to the next one. */
export function roundCard(): HTMLElement {
    const box = h('div.round-card')
    draw(box)
    return box
}
export function draw(box: HTMLElement): void {
    const p = roundProgress(), ready = me().canPrestige
    box.className = 'round-card' + (ready ? ' ready' : '')
    if (ready) { fill(box, h('button.prestige', { onclick: openPrestige }, icon('trophy'), h('span', h('b', 'You won every map!'), h('small', 'Prestige: race them all again, faster and for more money')), icon('next'))); return }
    fill(box, icon('trophy'), h('span', me().prestige ? `Round ${me().prestige + 1}: ` : '', h('b', `${p.won} of ${p.all}`), ' maps won'),
        p.next && p.won === p.all ? h('span.dim', `Reach PR ${p.next} to prestige`) : null)
}

function openPrestige(): void {
    const p = roundProgress(), first = catalog().tracks.find(t => t.id === 'harbor-loop')!, next = first.rounds[me().prestige + 1]
    const btn = h('button.btn.lg.hot', { 'data-first': true, onclick: async () => {
        btn.classList.add('busy')
        try {
            const now = await api.prestige(), got = fmtCash((await api.quote(first.id, next.levels![1].power, 'day')).payouts[0])
            d.close()
            setMe(now)
            sfx.star()
            confetti(document.getElementById('app')!)
            toast(`Round ${now.prestige + 1}! Harbor Loop now pays ${got} for a win.`)
        } catch { btn.classList.remove('busy') }
    } }, icon('trophy'), 'Prestige')
    const d = openDialog({
        title: `You won all ${p.all} maps`, cls: 'prestige-dialog',
        body: h('div', h('p', 'Your car has outgrown them. Prestige brings every map back with much faster rivals and bigger prizes.'),
            h('ul.prestige-list',
                h('li.keep', icon('check'), h('span', h('b', 'You keep'), ' your cars, upgrades, looks, cash, stars and best times.')),
                h('li', icon('lock'), h('span', h('b', 'Every map locks again.'), ` The first one opens at PR ${next.minPR}, and you win them all a second time.`)))),
        footer: [h('button.btn.quiet', { 'data-sfx': 'back', onclick: () => d.close() }, 'Not yet'), btn],
    })
}
