// Your car in the workshop. A place with one thing at a time: you walk in and see the car, choose what to do, the camera
// goes there and only that set of tiles is on screen; Back walks out again.
import type { CarDef, CosmeticOption, CosmeticSlot, Cosmetics, OwnedCar, Part, PartOffer, Tier, UpgradeSlot } from '../../shared/types'
import { api } from '../../net/api'
import { fmtCash, h, fill, countUp, plural, svg } from '../dom'
import { icon, type IconName } from '../art/icons'
import { focusFirst } from '../focus'
import { hints } from '../hints'
import { GRADE_COLOR, optionArt } from '../art/parts'
import { classBadge } from '../art/posters'
import { art, pips, powerDial, pr, seg, statBars, STATS, strip, type StatBars } from '../kit'
import { go, type Screen } from '../nav'
import { activeCar, bestBuy, buildName, carDef, catalog, fittedPart, me, setMe, slotsInReach, store, subscribe, TIER_NAMES, TIERS, tradePrice, type Buy } from '../state'
import { trait } from '../traits'
import { buyRow } from '../buyRow'
import { sfx } from '../sfx'
import { confirm, toast } from '../dialog'
import { openGemShop } from '../gemshop'
import { carThumb } from '../stage/thumbs'
import { partPic } from '../stage/partPic'
import type { ShotName } from '../stage/shots'
import { stage } from '../stage/stage'
import { benchInsets, carTitle, carView, className } from './bench'

type Room = 'hub' | 'parts' | 'shelf' | 'style' | 'group' | 'cars'
export interface GarageArg { room?: Room, slot?: UpgradeSlot, /** a part id: walk straight up to it */ part?: string }

const GROUPS: { id: string, name: string, icon: IconName, slots: { slot: CosmeticSlot, name: string, swatch?: boolean }[] }[] = [
    { id: 'paint', name: 'Paint', icon: 'paint', slots: [{ slot: 'paint', name: 'Colour', swatch: true }, { slot: 'finish', name: 'Finish' }] },
    { id: 'wheels', name: 'Wheels', icon: 'wheel', slots: [{ slot: 'rims', name: 'Wheels' }, { slot: 'rimColor', name: 'Wheel colour', swatch: true }] },
    { id: 'body', name: 'Body', icon: 'cars', slots: [{ slot: 'spoiler', name: 'Spoiler' }, { slot: 'kit', name: 'Body kit' }, { slot: 'hood', name: 'Hood' }] },
    { id: 'graphics', name: 'Graphics', icon: 'flag', slots: [{ slot: 'livery', name: 'Livery' }, { slot: 'liveryColor', name: 'Livery colour', swatch: true }] },
    { id: 'extras', name: 'Extras', icon: 'bolt', slots: [{ slot: 'tint', name: 'Windows' }, { slot: 'underglow', name: 'Underglow' }, { slot: 'nitroColor', name: 'Nitro flame' }] },
]

const BUILD_NOTE: Record<string, string> = {
    'Top speed build': 'Give it a long straight and nobody sees you again.', 'Launch build': 'First out of every corner, first off the line.', 'Corner build': 'Brakes late, turns in and stays there.',
    'Drift build': 'Goes everywhere sideways.', 'All-rounder': 'A bit of everything. At home on every map.', 'Factory spec': 'Not one part changed. Yet.',
}

/** shots that show the whole car */
const WIDE = new Set<ShotName>(['hero', 'paint', 'finish', 'kit', 'livery', 'liveryColor', 'underglow'])

export function garageScreen(arg?: unknown): Screen {
    const a = (arg ?? {}) as GarageArg
    let room: Room = a.room ?? 'hub'
    let slot: UpgradeSlot = a.slot ?? slotsInReach()[0] ?? 'engine'
    let chosen: Part | null = null             // shelf: the part you clicked, else the fitted one
    let hovered: Part | null = null            // shelf: the part under the mouse
    let group = GROUPS[0]
    let trying: CosmeticOption | null = null
    let looking: string | null = null          // collection: the car on show
    let tier: Tier | 'all' = 'all'             // collection: the class on show
    let busy = false
    let shownPR = activeCar().pr
    let stopCount = () => {}, swapped = 0

    const car = (): OwnedCar => activeCar()
    const def = (): CarDef => carDef(car().carId)!
    const view = carView('garage')

    const title = h('div.title-box'), side = h('aside.side'), row = h('div.row.scroll-x'), crumb = h('div.crumb')
    const dock = h('div.dock', crumb, strip(row), hints(['select', 'back', 'look', 'rev'], { back: () => leave(), rev: on => view.rev.hold(on) }))
    const el = h('section.bench.garage', title, side, dock)
    row.addEventListener('pointerleave', () => { if (room === 'shelf' && hovered) { hovered = null; shelfSide() } })

    // ---------------------------------------------------------------- the way in
    function hubCards(): HTMLElement[] {
        const buy = bestBuy(), mine = car(), def0 = def(), cos = mine.cosmetics
        const forSale = catalog().cars.filter(c => !c.comingSoon && !me().cars.some(o => o.carId === c.id)).sort((x, y) => x.price - y.price)
        const next = forSale.filter(c => c.price <= me().cash).pop() ?? forSale[0], other = [...me().cars].sort((x, y) => y.pr - x.pr).find(c => c !== mine) ?? mine
        const soon = catalog().cars.find(c => c.comingSoon) ?? def0
        const card = (id: string, pic: HTMLElement, name: string, note: string, act: () => void, hot = false) =>
            h('button.card.place', { 'data-sfx': 'none', 'data-first': id === 'parts', onclick: () => { sfx.slide(); act() } }, h('span.place-pic', { class: id }, pic), h('b.d3', name), h('span.note', { class: hot ? 'hot' : '' }, note))
        const thumb = (id: string, c: Cosmetics) => carThumb({ carId: id, visual: carDef(id)!.visual, cosmetics: c })
        return [
            card('parts', partPic(buy?.slot ?? 'engine', buy?.part ?? fittedPart('engine'), def0), 'Tune', !buy ? 'Elite parts everywhere' : buy.can ? `Up to ${plural(buy.gain, 'PR', 'PR')} more, right now` : `Next part from ${fmtCash(buy.cost)}`, () => enter('parts'), !!buy?.can),
            card('style', h('span.kit-pic', { style: { '--paint': cos.paint } }, svg(optionArt('rims', cos.rims, cos.paint, cos.rimColor))), 'Style', 'Paint, wheels, body kits', () => enter('style')),
            card('cars', thumb(other.carId, other.cosmetics), 'Your cars', plural(me().cars.length, 'car'), () => enter('cars')),
            card('shop', next ? thumb(next.id, next.defaultCosmetics) : carThumb({ carId: soon.id, visual: soon.visual, cosmetics: soon.defaultCosmetics, covered: true }), 'Dealership', next ? `${next.name}, ${fmtCash(next.price)}` : 'You own them all', () => void go('dealership', next?.id), !!next && next.price <= me().cash),
        ]
    }
    const dial = powerDial()
    function hubSide(): void {
        const s = car().stats, fig = (i: number) => { const d = STATS[i], [n, unit] = d.fmt(d.get(s)).split(' '); return h('div', h('b', n, unit ? h('small', unit) : null), h('span.dim', d.name)) }
        fill(side, dial.el, h('div.build', h('h2.d3', buildName()), h('p.dim.side-text', BUILD_NOTE[buildName()])), h('div.figures', [0, 1, 2, 3].map(fig)), nextPart(bestBuy(), 'Next part'))
        dial.set(car().pr, def().maxPR)
    }
    /** What to buy next, one click away. */
    const nextPart = (b: Buy | null, label: string) => b && buyRow(b, label, () => { sfx.slide(); slot = b.slot; enter('shelf'); chosen = b.part; render() })
    function groupCards(): HTMLElement[] {
        return GROUPS.map(g => h('button.card.place.small', { 'data-sfx': 'none', 'data-first': g === group, onpointerenter: () => { if (room === 'style') look(g.slots[0].slot) }, onfocus: () => look(g.slots[0].slot), onclick: () => { sfx.click(); group = g; enter('group') } },
            h('span.place-pic', { class: g.id }, groupArt(g)), h('b.d4', g.name)))
    }
    /** what the car wears now, one drawing per group */
    function groupArt(g: typeof GROUPS[number]): Node {
        const c = car().cosmetics, s = g.slots[0].slot
        return g.id === 'paint' ? h('i.big-swatch', { style: { '--c': c.paint } }) : svg(g.id === 'extras' ? optionArt('nitroColor', c.nitroColor, c.paint, c.rimColor) : optionArt(s, c[s], c.paint, c.rimColor))
    }
    function enter(r: Room): void {
        if (trying) undo()
        room = r
        looking = null
        chosen = hovered = null
        el.classList.remove('swap'); void el.offsetWidth; el.classList.add('swap')
        clearTimeout(swapped); swapped = window.setTimeout(() => el.classList.remove('swap'), 600)   // only the way in moves, not every redraw
        render(true)
        if (document.documentElement.dataset.input === 'keys') focusFirst(row)
    }
    /** One step back out. False at the door. */
    function leave(): boolean {
        if (trying) { undo(); return true }
        if (looking && looking !== me().activeCarId) { const c = activeCar(); show(c); looking = null }
        if (room === 'hub') { if (store.myLobby) void go('lobby'); else void go('map', {}); return true }
        sfx.back()
        enter(room === 'group' ? 'style' : room === 'shelf' ? 'parts' : 'hub')
        return true
    }

    // ---------------------------------------------------------------- performance
    const slotInfo = () => catalog().upgradeSlots.find(x => x.slot === slot)!
    const offer = (p: Part): PartOffer => car().shop![p.id]
    const isFitted = (p: Part) => car().fitted[slot] === p.id

    /** Tune: what is on the car now. Pick a slot to see what else there is. */
    function partCards(): HTMLElement[] {
        const best = bestBuy()?.slot
        return catalog().upgradeSlots.map(u => {
            const p = fittedPart(u.slot), buy = bestBuy(u.slot), show = () => { if (room === 'parts' && slot !== u.slot) { slot = u.slot; look(slot); partSide() } }
            return h('button.card.part', { 'data-sfx': 'none', 'data-first': u.slot === slot, style: { '--a': GRADE_COLOR[p.grade] }, onpointerenter: show, onfocus: show, onclick: () => { slot = u.slot; sfx.slide(); enter('shelf') } },
                h('span.tile-pic', partPic(u.slot, p, def())), u.slot === best && buy?.can ? h('span.tag.money.in-use', 'Best buy') : null,
                h('span.card-name', u.name), pips(p.grade, !!buy?.can),
                h('span.card-sub', p.grade ? p.gradeName : 'Factory'))
        })
    }
    /** The slot you point at, and what the best part you can pay for would do to this car. */
    function partSide(): void {
        const u = slotInfo(), p = fittedPart(slot), buy = bestBuy(slot), bars = barsFor()
        bars.set(car().stats, buy ? offer(buy.part).stats : null)
        fill(side, h('header.side-head', h('h2.d3', u.name), h('p.levels', h('span', p.grade ? `${p.gradeName} ${p.name}` : p.name))), h('p.dim.side-text', p.grade ? p.description : u.description), bars.el,
            buy ? h('p.side-note.small', 'What the part below does to your car.') : h('p.using', icon('check'), 'As good as it gets'), nextPart(buy, buy?.can ? 'Best you can pay for' : 'Save up for'))
    }

    /** The shelf: every part for one slot. Hovering shows what it does to this car. */
    const list = (words: string[] | null, dir: string) => words?.length ? h('span', { class: dir }, words.map((w, i) => i ? w.toLowerCase() : w).join(', ')) : null
    function shelfCards(): HTMLElement[] {
        const parts = slotInfo().parts, sel = chosen ?? fittedPart(slot)
        const tile = (p: Part) => {
            const o = offer(p), on = isFitted(p)
            const point = () => { if (hovered !== p) { hovered = p; shelfSide() } }
            return h('button.card.shelf', {
                class: p.grade < 2 ? 'plain' : '', 'aria-pressed': p === sel, 'data-sfx': 'none', 'data-first': on, style: { '--a': GRADE_COLOR[p.grade] }, 'aria-label': `${p.gradeName} ${p.name}`,
                onpointerenter: point, onfocus: () => { if (document.documentElement.dataset.input === 'keys') point() }, onclick: () => void choosePart(p),
            },
                h('span.tile-pic', partPic(slot, p, def())), on ? h('span.tag.hot.in-use', 'Fitted') : o.owned && p.grade ? h('span.tag.light.in-use', 'Yours') : null,
                h('span.card-name', p.name), h('span.traits', p.grade < 2 ? h('span.plain', p.grade ? 'All-round' : 'Stock') : [list(p.good, 'up'), list(p.bad, 'down')]))
        }
        // both kinds of a grade cost the same and give the same PR, so that stands above them once
        return [0, 1, 2, 3, 4].map(g => {
            const kinds = parts.filter(p => p.grade === g), o = offer(kinds[0]), gain = o.pr - car().pr
            return h('div.rack', { class: `g${g}`, style: { '--a': GRADE_COLOR[g] } },
                h('header', h('b', g ? kinds[0].gradeName : 'Factory'), gain ? h('span', { class: gain > 0 ? 'up' : 'down' }, `${gain > 0 ? '+' : '−'}${Math.abs(gain)}`, h('i', ' PR')) : null, g ? h('span.cost', { class: o.price > me().cash ? 'short' : '' }, fmtCash(o.price)) : null),
                h('div.rack-tiles', kinds.map(tile)))
        })
    }
    let shelfBars = { slot: '' as UpgradeSlot | '', bars: statBars() }
    /** Only the stats the parts of this slot can change. */
    function barsFor(): StatBars {
        if (shelfBars.slot !== slot) {
            const all = slotInfo().parts.map(p => offer(p).stats)
            shelfBars = { slot, bars: statBars(d => STATS.includes(d) && new Set(all.map(s => d.fmt(d.get(s)))).size > 1) }
        }
        return shelfBars.bars
    }
    function shelfSide(): void {
        const now = fittedPart(slot), p = hovered ?? chosen ?? now, o = offer(p), on = p === now, bars = barsFor(), swap = tradePrice(slot, p.id)
        view.showPart(slot, p)
        bars.set(car().stats, on ? null : o.stats)
        const cash = me().cash, sell = (x: Part, cls = '') => h('button.btn.quiet.wide', { class: cls, 'data-sfx': 'none', onclick: () => void sellPart(x) }, isFitted(x) ? 'Take off and sell' : 'Sell', h('span.price', `+${fmtCash(offer(x).sell)}`))
        fill(side,
            h('header.side-head', h('h2.d3', p.name), h('p.levels', { style: { '--a': GRADE_COLOR[p.grade] } }, p.grade > 1 ? h('b.grade', p.gradeName) : null)),
            h('p.dim.side-text', p.description),
            bars.el,
            on ? null : h('div.pr-step', pr(car().pr), icon('next'), pr(o.pr, o.pr > car().pr ? 'up' : o.pr < car().pr ? 'down' : ''),
                o.pr === car().pr ? h('span.dim.same', 'Same PR, other character') : h('b.by', { class: o.pr > car().pr ? 'up' : 'down' }, `${o.pr > car().pr ? '+' : '−'}${Math.abs(o.pr - car().pr)}`)),
            h('div.grow'),
            on ? [h('p.using', icon('check'), 'On your car'), p.grade ? sell(p) : null]
                : o.owned ? [h('button.btn.lg.hot.wide', { 'data-sfx': 'none', 'data-buy': true, onclick: () => void fit(p) }, p.grade ? 'Fit it' : 'Back to factory'), p.grade ? sell(p) : null]
                    : o.price > cash && swap > cash
                        ? h('button.btn.lg.hot.wide', { onclick: () => void go('map', {}) }, h('span', 'Race for cash', h('span.sub', `You need ${fmtCash(swap - cash)} more`)))
                        : [o.price > cash ? h('p.short-note', `${fmtCash(o.price - cash)} short to keep both.`) : null,
                            h('div', { class: now.grade && o.price <= cash ? 'pair' : '' },
                                o.price <= cash ? h('button.btn.lg.hot.wide', { 'data-sfx': 'none', 'data-buy': true, onclick: () => void fit(p) }, 'Buy', h('span.price', fmtCash(o.price))) : null,
                                now.grade && swap <= cash ? h('button.btn.lg.wide', { class: o.price <= cash ? 'soft' : 'hot', 'data-sfx': 'none', title: `Sells your ${now.gradeName} ${now.name} for ${fmtCash(offer(now).sell)}`, onclick: () => void fit(p, true) }, 'Trade in', h('span.price', swap >= 0 ? fmtCash(swap) : `+${fmtCash(-swap)}`)) : null)])
        requestAnimationFrame(() => benchInsets(side, dock))
    }
    async function choosePart(p: Part): Promise<void> {
        const again = chosen === p && document.documentElement.dataset.input === 'keys'
        if (offer(p).owned && !isFitted(p)) return fit(p)
        if (again && !offer(p).owned && offer(p).price <= me().cash) return fit(p)
        sfx.click()
        chosen = p
        hovered = null
        render()
    }
    /** Buys it if needed and puts it on the car. */
    async function fit(p: Part, tradeIn = false): Promise<void> {
        if (busy) return
        busy = true
        side.querySelector('.btn')?.classList.add('busy')
        try {
            setMe(await api.fitPart(car().carId, p.id, tradeIn))
            sfx.fit(); view.fit()
            chosen = null
            side.classList.remove('pulse'); void side.offsetWidth; side.classList.add('pulse')
        } catch { /* toast shown */ }
        busy = false
        shelfBars.slot = ''
        render()
    }
    async function sellPart(p: Part): Promise<void> {
        const o = offer(p), on = isFitted(p)
        if (busy || !await confirm({ title: `Sell the ${p.name}?`, yes: [`Sell for ${fmtCash(o.sell)}`], text: h('p', `You paid ${fmtCash(o.price)}. ${on ? `Your car goes back to its factory part, and to PR\u00a0${offer(slotInfo().parts[0]).pr}.` : 'It is not on your car, so nothing changes there.'}`) })) return
        busy = true
        try { setMe(await api.sellPart(car().carId, p.id)); sfx.cash(); toast(`Sold for ${fmtCash(o.sell)}`, 'good') } catch { /* toast shown */ }
        busy = false
        chosen = hovered = null
        shelfBars.slot = ''
        render()
    }

    // ---------------------------------------------------------------- styling
    const same = (o: CosmeticOption, c: Cosmetics) => (c[o.slot] ?? null) === (o.value ?? null) || (typeof o.value === 'string' && String(c[o.slot]).toLowerCase() === o.value.toLowerCase())
    const key = (o: CosmeticOption) => `${o.slot}:${o.value}`
    const isFree = (o: CosmeticOption) => (!o.cash && !o.gems) || same(o, def().defaultCosmetics) || car().ownedCosmetics.includes(key(o)) || (o.gems > 0 && me().unlockedCosmetics.includes(key(o)))
    const spec = (c: Cosmetics) => ({ carId: car().carId, visual: def().visual, cosmetics: c })
    const withOpt = (o: CosmeticOption): Cosmetics => ({ ...car().cosmetics, [o.slot]: o.value })

    /** liveries are drawn in the colour they will get */
    const tint = (o: CosmeticOption) => o.slot === 'livery' ? { style: { '--a': car().cosmetics.liveryColor } } : {}

    function options(s: CosmeticSlot): CosmeticOption[] {
        const list = catalog().cosmetics.filter(o => o.slot === s), d = def().defaultCosmetics
        // the factory look is always available, also when it is not in the catalog
        if ((s === 'paint' || s === 'rimColor') && !list.some(o => same(o, d))) list.unshift({ slot: s, value: d[s], name: 'Factory', cash: 0, gems: 0 })
        return list
    }
    function styleRow(): HTMLElement[] {
        return group.slots.map(g => h('div.opt-group',
            h('h3.small.dim', g.name),
            h('div.opts', { class: g.swatch ? 'swatches' : '' }, options(g.slot).map(o => {
                const on = same(o, car().cosmetics), tried = trying === o, free = isFree(o)
                const attrs = { 'aria-label': o.name, title: o.name, 'aria-pressed': on, class: (tried ? 'tried ' : '') + (free ? '' : 'locked'), 'data-sfx': 'none', 'data-first': on, onclick: () => void tryOption(o) }
                return g.swatch
                    ? h('button.swatch', { ...attrs, style: { '--c': String(o.value) } }, on ? icon('check') : !free ? h('i.dot') : null)
                    : h('button.card.opt', { ...attrs, ...tint(o) }, svg(optionArt(o.slot, o.value, car().cosmetics.paint, car().cosmetics.rimColor)), h('span.card-name', o.name),
                        h('span.card-price', on ? 'Fitted' : free ? (o.cash || o.gems ? 'Yours' : 'Free') : o.gems ? [icon('gem'), o.gems] : fmtCash(o.cash)))
            }))))
    }
    async function tryOption(o: CosmeticOption): Promise<void> {
        if (busy) return
        look(o.slot)
        if (same(o, car().cosmetics)) { if (trying) undo(); sfx.click(); return }
        sfx.spray()
        trying = o
        view.preview(spec(withOpt(o)))
        if (isFree(o)) await fitOption()
        else render()
    }
    function undo(): void {
        if (trying) view.preview(spec(car().cosmetics))
        trying = null
        render()
    }
    async function fitOption(): Promise<void> {
        const o = trying
        if (!o || busy) return
        busy = true
        const paid = !isFree(o)
        try {
            setMe(await api.cosmetic(car().carId, o.slot, o.value))
            trying = null
            if (paid) { sfx.fit(); view.fit() }
        } catch {
            trying = null
            view.preview(spec(car().cosmetics))
        }
        busy = false
        render()
    }
    function styleSide(): void {
        const o = trying
        if (!o) { fill(side); return }
        const afford = o.cash <= me().cash, slotName = group.slots.find(g => g.slot === o.slot)?.name ?? ''
        fill(side,
            h('header.side-head', h('h2.d3', o.name), h('p.levels', h('span', slotName))),
            h('div.try-art', tint(o), o.slot === 'rimColor' || o.slot === 'paint' || o.slot === 'liveryColor' ? h('i.big-swatch', { style: { '--c': String(o.value) } }) : svg(optionArt(o.slot, o.value, car().cosmetics.paint, car().cosmetics.rimColor))),
            o.gems ? h('p.dim.side-text', 'A Polynux extra. Unlock it once and use it on every car you own.') : null,
            !o.gems && !afford ? h('p.short-note', `You need ${fmtCash(o.cash - me().cash)} more.`) : null,
            o.gems
                ? h('button.btn.lg.gem.wide', { onclick: () => openGemShop(o.gemOfferId) }, 'Unlock', h('span.price', icon('gem'), o.gems))
                : h('button.btn.lg.hot.wide', { 'data-sfx': 'none', 'data-buy': true, disabled: !afford, onclick: () => void fitOption() }, 'Keep it', h('span.price', fmtCash(o.cash))),
            h('button.btn.quiet.wide', { 'data-sfx': 'back', onclick: undo }, 'Put it back'))
    }

    // ---------------------------------------------------------------- collection
    const classes = seg<Tier | 'all'>([{ id: 'all', label: 'All' }, ...TIERS.map(t => ({ id: t, label: [art(classBadge(t), 'art badge'), TIER_NAMES[t]] }))], 'all', t => { tier = t; render(); row.scrollLeft = 0 })
    function carCards(): HTMLElement[] {
        // the fastest in front
        const list = me().cars.filter(c => tier === 'all' || carDef(c.carId)!.tier === tier).sort((a, b) => b.pr - a.pr)
        return [
            ...list.map(c => {
                const d = carDef(c.carId)!, on = c.carId === me().activeCarId, t = trait(d)
                return h('button.card.owned', { 'aria-pressed': (looking ?? me().activeCarId) === c.carId, 'data-first': on, onclick: () => { if (looking === c.carId && document.documentElement.dataset.input === 'keys' && !on) side.querySelector<HTMLElement>('[data-buy]')?.focus({ preventScroll: true }); else show(c) } },
                    carThumb({ carId: c.carId, visual: d.visual, cosmetics: c.cosmetics }), h('span.card-name', d.name), pr(c.pr), h('span.card-trait', icon(t.icon), t.name), on ? h('span.tag.hot.in-use', 'Racing') : null)
            }),
            h('button.card.owned.more', { onclick: () => void go('dealership') }, icon('plus'), h('span.card-name', 'Buy a car')),
        ]
    }
    function show(c: OwnedCar): void {
        looking = c.carId
        const d = carDef(c.carId)!
        look('hero')
        void view.setCar({ carId: c.carId, visual: d.visual, cosmetics: c.cosmetics })
        render()
    }
    function carSide(): void {
        const id = looking ?? me().activeCarId, c = me().cars.find(x => x.carId === id)!, d = carDef(id)!, on = id === me().activeCarId
        const bars = statBars(x => !x.name.startsWith('Nitro'))
        bars.set(c.stats, null, on ? null : activeCar().stats)
        fill(side,
            h('header.side-head', h('h2.d3', `${className(d)} class`), h('p.levels', h('span', `up to PR ${d.maxPR}`))),
            h('p.side-line', trait(d).line), bars.el, on ? null : h('p.small.legend', h('i'), `Your ${def().name}, PR ${car().pr}`), h('div.grow'),
            on ? h('p.using', icon('check'), 'This is the car you race') : h('button.btn.lg.hot.wide', { 'data-buy': true, onclick: () => void choose(id) }, 'Race this car'))
    }
    async function choose(id: string): Promise<void> {
        if (busy) return
        busy = true
        try { setMe(await api.select(id)); looking = null; sfx.engine(); toast(`You now race the ${carDef(id)!.name}`, 'good') } catch { /* toast shown */ }
        busy = false
        render()
    }

    // ---------------------------------------------------------------- render
    /** Fly the camera; close-ups fold the name into one line so it never covers the car. */
    function look(name: ShotName): void {
        view.shot(name)
        view.showPart(room === 'parts' || room === 'shelf' ? name : null, fittedPart(slot))
        el.classList.toggle('closeup', !WIDE.has(name))
    }
    let titled = ''
    function render(moved = false): void {
        const keep = document.activeElement instanceof HTMLElement && row.contains(document.activeElement) ? [...row.querySelectorAll('button')].indexOf(document.activeElement as HTMLButtonElement) : -1
        const scroll = moved ? 0 : row.scrollLeft
        const id = room === 'cars' && looking ? looking : car().carId, d = carDef(id)!, now = me().cars.find(c => c.carId === id)!.pr
        if (titled !== id + now) { fill(title, carTitle(d, now)); if (!titled.startsWith(id)) title.classList.add('land'); else title.classList.remove('land'); titled = id + now }
        if (now !== shownPR && id === car().carId) {
            stopCount()
            const plate = title.querySelector<HTMLElement>('.pr')!
            plate.classList.add('jump')
            stopCount = countUp(plate.querySelector('b')!, shownPR, now, 700, n => String(Math.round(n)))
        }
        if (id === car().carId) shownPR = now
        el.dataset.room = room
        const name = { hub: '', parts: 'Tune', shelf: slotInfo().name, style: 'Style', group: group.name, cars: 'Your cars' }[room]
        fill(crumb, name ? [h('button', { 'data-sfx': 'none', onclick: () => leave() }, icon('back'), h('b.d4', name)), room === 'cars' && me().cars.length > 8 ? classes : null] : null)
        if (room === 'hub') { fill(row, hubCards()); hubSide(); if (moved) look('hero') }
        else if (room === 'parts') { fill(row, partCards()); partSide(); if (moved) look(slot) }
        else if (room === 'shelf') { fill(row, shelfCards()); shelfSide(); if (moved) look(slot) }
        else if (room === 'style') { fill(row, groupCards()); fill(side); if (moved) look('paint') }
        else if (room === 'group') { fill(row, styleRow()); styleSide(); if (moved) look(group.slots[0].slot) }
        else { fill(row, carCards()); carSide(); if (moved) look('hero') }
        row.scrollLeft = scroll
        side.classList.toggle('empty', !side.childElementCount)
        if (keep >= 0 && !moved) row.querySelectorAll('button')[keep]?.focus({ preventScroll: true })
        requestAnimationFrame(() => benchInsets(side, dock))
    }
    const off = subscribe('me', () => { if (!busy) render() })
    return {
        name: 'garage', el,
        enter() {
            view.shot('hero'); view.showPart(null)
            void view.setCar(spec(car().cosmetics), { quiet: true })
            void view.setOthers(me().cars.filter(c => c.carId !== car().carId).map(c => ({ carId: c.carId, visual: carDef(c.carId)!.visual, cosmetics: c.cosmetics })))
            view.arrive()
            stage().show(view)
            render(true)
            if (a.part) { chosen = slotInfo().parts.find(p => p.id === a.part) ?? null; render() }
        },
        back: leave,
        rev: on => view.rev.hold(on),
        look: (x, y) => view.drag(x * 900, y * 900),
        destroy: () => { off(); stopCount(); view.rev.stop() },
    }
}
