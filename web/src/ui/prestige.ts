// Every map won and a fast enough car: go on to the next round, where all maps come back with faster rivals.
import { api } from '../net/api'
import { fill, fmtCash, h, svg } from './dom'
import { trackEmblem } from './art/posters'
import { icon } from './art/icons'
import { confetti } from './confetti'
import { openDialog, toast } from './dialog'
import { catalog, cupProgress, isCompleted, isUnlocked, me, roundProgress, setMe, suggestedTrack, trackColor } from './state'
import { sfx } from './sfx'

/** The season so far: every map in the order it opens, the ones you won in their own colour. Turns into the way to the next round. */
export function roundCard(onPick: (id: string) => void): { el: HTMLElement, draw(): void } {
    const el = h('div.round-card')
    const draw = () => {
        const p = roundProgress(), c = cupProgress(), ready = me().canPrestige, next = suggestedTrack().id
        el.classList.toggle('ready', ready)
        fill(el, ready ? h('button.prestige', { onclick: openPrestige }, icon('trophy'), h('span', h('b', 'You won every map!'), h('small', 'Prestige: race them all again, faster and for more money')), icon('next')) : null,
            h('p', h('span', me().prestige ? `Round ${me().prestige + 1}, ` : '', h('b', `${p.won} of ${p.all}`), ' maps won'), h('span', h('b', String(c.won)), ` of ${c.all} cups`)),
            h('div.season', catalog().tracks.filter(t => !t.comingSoon).sort((a, b) => a.minPR - b.minPR).map(t => h('button', {
                class: (isCompleted(t) ? 'won' : isUnlocked(t) ? 'open' : 'shut') + (t.id === next ? ' next' : ''), style: { '--track': trackColor(t.id) }, title: `${t.name}${isUnlocked(t) ? '' : `, opens at PR ${t.minPR}`}`, 'aria-label': t.name, onclick: () => onPick(t.id),
            }, h('span.emblem', isUnlocked(t) ? svg(trackEmblem(t.id)) : icon('lock')), h('i', t.levels.map(l => h('b', { class: l.power <= (me().beaten[t.id] ?? 0) ? 'on' : '' })))))),
            p.next && p.won === p.all && !ready ? h('p.dim', `Reach PR ${p.next} to prestige`) : null)
    }
    draw()
    return { el, draw }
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
                h('li', icon('lock'), h('span', h('b', 'Every map locks again.'), ` The first one opens at PR ${next.minPR}, and then you win them all again.`)))),
        footer: [h('button.btn.quiet', { 'data-sfx': 'back', onclick: () => d.close() }, 'Not yet'), btn],
    })
}
