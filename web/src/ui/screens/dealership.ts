// The dealership: every car in the game, class by class and cheapest first; the ones that are not out yet stand under a cover.
import { openGemShop } from '../gemshop'
import type { CarDef, Tier } from '../../shared/types'
import { api } from '../../net/api'
import { fill, fmtCash, h, rem, sleep } from '../dom'
import { icon } from '../art/icons'
import { classBadge } from '../art/posters'
import { art, pr, seg, statBars, strip } from '../kit'
import { go, type Screen } from '../nav'
import { activeCar, carDef, carName, catalog, me, owned, setMe, subscribe, TIER_NAMES, TIERS } from '../state'
import { sfx } from '../sfx'
import { carThumb } from '../stage/thumbs'
import { stage } from '../stage/stage'
import { benchInsets, carTitle, carView, className } from './bench'
import { confetti } from '../confetti'
import { hints } from '../hints'
import { trait } from '../traits'

const DRIVE = { fwd: 'Front-wheel drive', rwd: 'Rear-wheel drive', awd: 'All-wheel drive' }

export function dealershipScreen(arg?: unknown): Screen {
    // for sale first inside each class, cheapest first
    const cars = [...catalog().cars].sort((a, b) => TIERS.indexOf(a.tier) - TIERS.indexOf(b.tier) || +a.comingSoon - +b.comingSoon || a.price - b.price)
    const suggested = cars.find(c => !c.comingSoon && !owned(c.id)) ?? cars[0]
    let sel: CarDef = carDef(String(arg ?? '')) ?? suggested
    let busy = false
    const view = carView('showroom')

    const title = h('div.title-box'), side = h('aside.side'), row = h('div.row.scroll-x')
    const classes = seg<Tier>(TIERS.map(t => ({ id: t, label: [art(classBadge(t), 'art badge'), TIER_NAMES[t]] })), sel.tier, t => { const c = shown().find(x => x.tier === t); if (c) { scrollTo(t); pick(c) } else classes.set(sel.tier) })
    type Show = 'all' | 'can' | 'new'
    let show: Show = 'all'
    const which = seg<Show>([{ id: 'all', label: 'All cars' }, { id: 'can', label: 'Within budget' }, { id: 'new', label: 'Not yours yet' }], 'all', v => { show = v; filterCars() })
    const fits = (c: CarDef): boolean => show === 'all' || !c.comingSoon && !owned(c.id) && (show === 'new' || c.price <= me().cash)
    const shown = () => cars.filter(fits)
    const el = h('section.bench.dealer', title, side, h('div.dock', h('div.dock-head', classes, which, h('div.dock-end', h('button.btn.sm.soft', { onclick: () => openGemShop() }, icon('gem'), 'Gem shop'))), strip(row), hints(['select', 'back', 'look'], { back: () => void go('map', {}) })))

    const cards = new Map<string, HTMLElement>(), marks = new Map<Tier, HTMLElement>()
    for (const c of cars) {
        if (!marks.has(c.tier)) { const m = h('span.divide', art(classBadge(c.tier)), h('b', TIER_NAMES[c.tier])); marks.set(c.tier, m); row.append(m) }
        const t = trait(c), keys = () => document.documentElement.dataset.input === 'keys'
        // Enter or A on the car you are looking at goes on to its button, so money is only spent on purpose
        const el = h('button.card.owned.forsale', { class: c.comingSoon ? 'soon' : '', onclick: () => { if (c === sel && keys()) side.querySelector<HTMLElement>('.btn')?.focus({ preventScroll: true }); else pick(c) }, onfocus: () => { if (keys()) pick(c) } },
            carThumb({ carId: c.id, visual: c.visual, cosmetics: c.defaultCosmetics, covered: c.comingSoon }),
            h('span.card-name', c.name), h('span.card-tail'), h('span.card-trait', c.comingSoon ? 'Coming soon' : [icon(t.icon), t.name]))
        cards.set(c.id, el)
        row.append(el)
    }
    const none = h('p.none-left.dim')
    row.append(none)
    function scrollTo(t: Tier): void {
        row.scrollTo({ left: marks.get(t)!.offsetLeft - parseFloat(getComputedStyle(row).paddingLeft), behavior: 'smooth' })
    }
    function filterCars(): void {
        const list = shown()
        for (const [id, c] of cards) c.hidden = !list.some(x => x.id === id)
        for (const [t, m] of marks) m.hidden = !list.some(x => x.tier === t)
        none.hidden = list.length > 0
        none.textContent = show === 'new' ? 'You own every car there is.' : 'Nothing for this money. Win a race and look again.'
        row.scrollLeft = 0
        if (list.length && !list.includes(sel)) pick(list[show === 'can' ? list.length - 1 : 0])
    }

    function pick(c: CarDef): void {
        if (c === sel) return
        sel = c
        void view.setCar({ carId: c.id, visual: c.visual, cosmetics: owned(c.id)?.cosmetics ?? c.defaultCosmetics, covered: c.comingSoon })
        view.shot('hero')
        render()
        cards.get(c.id)!.scrollIntoView({ inline: 'nearest', block: 'nearest', behavior: 'smooth' })
    }

    let named = ''
    function render(): void {
        view.brand(sel.maker, sel.tier)
        const c = sel, mine = owned(c.id), my = activeCar(), myDef = carDef(my.carId)!
        classes.set(c.tier)
        if (named !== c.id) { title.classList.remove('land'); void title.offsetWidth; title.classList.add('land'); named = c.id }
        fill(title, c.comingSoon
            ? h('div.car-title.soon', h('div.car-class', art(classBadge(c.tier)), h('span', c.maker)), h('h1.d2', h('span', c.name)), h('div.car-tags', h('span.tag', icon('lock'), 'Coming soon')))
            : carTitle(c, mine?.pr ?? c.basePR, h('span.tag', `up to ${c.maxPR}`)))
        for (const x of cars) {
            const card = cards.get(x.id)!, tail = card.querySelector('.card-tail')!
            card.setAttribute('aria-pressed', String(x === c))
            if (x === c) card.dataset.first = ''; else delete card.dataset.first
            fill(tail, x.comingSoon ? icon('lock') : owned(x.id) ? h('span.tag.go', 'Yours') : h('span.card-price', { class: x.price > me().cash ? 'short' : '' }, fmtCash(x.price)), x.comingSoon ? null : pr(owned(x.id)?.pr ?? x.basePR, 'dark'))
        }

        if (c.comingSoon) {
            fill(side, h('header.side-head', h('h2.d3', 'On its way')), h('p.dim.side-text', c.description),
                h('ul.fitted', h('li', h('span.dim', 'Class'), h('b', className(c))), h('li', h('span.dim', 'Power rating'), h('b', `${c.basePR} to ${c.maxPR}`)), h('li', h('span.dim', 'Drive'), h('b', DRIVE[c.stockStats.drive]))),
                h('div.grow'), h('p.dim', 'Not for sale yet. It will show up here when it lands in Solara Bay.'))
        } else {
            const bars = statBars(d => !d.name.startsWith('Nitro')), same = c.id === my.carId, now = mine?.stats ?? c.stockStats
            bars.set(now, null, same ? null : my.stats)
            const short = c.price - me().cash
            fill(side, h('header.side-head', h('h2.d3', mine ? 'Yours' : fmtCash(c.price)), h('p.levels', h('span', DRIVE[c.stockStats.drive]))),
                h('p.side-line', trait(c).line), h('p.dim.side-text', c.description),
                same ? null : h('p.small.legend', h('i'), `Against your ${myDef.name}, PR ${my.pr}`), bars.el,
                h('div.grow'),
                mine ? (same ? h('p.using', icon('check'), 'This is the car you race') : h('button.btn.lg.hot.wide', { onclick: () => void drive() }, 'Race this car'))
                    : short > 0
                        ? h('button.btn.lg.hot.wide', { onclick: () => void go('map') }, h('span', 'Race for cash', h('span.sub', `${fmtCash(short)} to go`)))
                        : h('button.btn.lg.hot.wide', { 'data-sfx': 'none', onclick: () => void buy() }, 'Buy it'))
        }
        requestAnimationFrame(() => { if (!el.classList.contains('party')) benchInsets(side, el.querySelector('.dock')!) })
    }
    async function drive(): Promise<void> {
        try { setMe(await api.select(sel.id)); sfx.engine() } catch { /* toast shown */ }
    }
    async function buy(): Promise<void> {
        if (busy) return
        busy = true
        const c = sel
        side.querySelector('.btn')?.classList.add('busy')
        try {
            const m = await api.buyCar(c.id)
            sfx.cash()
            await celebrate(c, () => setMe(m))
        } catch { busy = false; render(); return }
        busy = false
    }
    /** The curtain drops, the engine starts, the car is yours. */
    async function celebrate(c: CarDef, apply: () => void): Promise<void> {
        el.classList.add('party')
        stage().setInsets({ top: 4 * rem(), bottom: 9 * rem() })
        view.shot('hero', 1.6)
        await sleep(280)
        sfx.engine(); view.fit(); confetti(el)
        const box = h('div.new-car', h('div', h('p.t1', 'New in your garage'), h('h1.d1', carName(c))),
            h('div.new-actions',
                h('button.btn.lg.hot', { 'data-first': true, onclick: async () => { await drive(); void go('garage') } }, 'Take it to the garage'),
                h('button.btn.lg.soft', { onclick: async () => { await drive(); void go('map', {}) } }, icon('flag'), 'Race it')))
        el.append(box)
        apply()
        box.querySelector('button')!.focus({ preventScroll: true })
    }

    const off = subscribe('me', render)
    return {
        name: 'dealership', el,
        enter() {
            view.shot('hero')
            void view.setCar({ carId: sel.id, visual: sel.visual, cosmetics: owned(sel.id)?.cosmetics ?? sel.defaultCosmetics, covered: sel.comingSoon }, { quiet: true })
            view.arrive()
            stage().show(view)
            render()
            filterCars()
            const card = cards.get(sel.id)!
            requestAnimationFrame(() => { row.scrollLeft = Math.max(0, card.offsetLeft - row.clientWidth * .3); benchInsets(side, el.querySelector('.dock')!) })
        },
        look: (x, y) => view.drag(x * 900, y * 900),
        destroy: off,
    }
}
