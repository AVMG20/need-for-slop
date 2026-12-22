// Your car in the workshop. A place with one thing at a time: you walk in and see the car, choose what to do, the camera
// goes there and only that set of tiles is on screen; Back walks out again.
import type { CarDef, CosmeticOption, CosmeticSlot, Cosmetics, OwnedCar, UpgradeSlot } from '../../shared/types'
import { UPGRADE_SLOTS } from '../../shared/types'
import { api } from '../../net/api'
import { fmtCash, h, fill, countUp, plural, svg } from '../dom'
import { icon, type IconName } from '../art/icons'
import { focusFirst } from '../focus'
import { hints } from '../hints'
import { optionArt, PART_ART } from '../art/parts'
import { art, pips, pr, statBars } from '../kit'
import { go, type Screen } from '../nav'
import { activeCar, carDef, catalog, me, setMe, store, subscribe } from '../state'
import { sfx } from '../sfx'
import { toast } from '../dialog'
import { openGemShop } from '../gemshop'
import { carThumb } from '../stage/thumbs'
import type { ShotName } from '../stage/shots'
import { stage } from '../stage/stage'
import { benchInsets, carTitle, carView, className } from './bench'

type Room = 'hub' | 'parts' | 'style' | 'group' | 'cars'
export interface GarageArg { room?: Room, slot?: UpgradeSlot }

const LEVELS = ['Stock', 'Street', 'Sport', 'Race', 'Pro', 'Elite']
const GROUPS: { id: string, name: string, icon: IconName, slots: { slot: CosmeticSlot, name: string, swatch?: boolean }[] }[] = [
    { id: 'paint', name: 'Paint', icon: 'paint', slots: [{ slot: 'paint', name: 'Colour', swatch: true }, { slot: 'finish', name: 'Finish' }] },
    { id: 'wheels', name: 'Wheels', icon: 'wheel', slots: [{ slot: 'rims', name: 'Wheels' }, { slot: 'rimColor', name: 'Wheel colour', swatch: true }] },
    { id: 'body', name: 'Body', icon: 'cars', slots: [{ slot: 'spoiler', name: 'Spoiler' }, { slot: 'kit', name: 'Body kit' }, { slot: 'hood', name: 'Hood' }] },
    { id: 'graphics', name: 'Graphics', icon: 'flag', slots: [{ slot: 'livery', name: 'Livery' }, { slot: 'liveryColor', name: 'Livery colour', swatch: true }] },
    { id: 'extras', name: 'Extras', icon: 'bolt', slots: [{ slot: 'tint', name: 'Windows' }, { slot: 'underglow', name: 'Underglow' }, { slot: 'nitroColor', name: 'Nitro flame' }] },
]

/** shots that show the whole car */
const WIDE = new Set<ShotName>(['hero', 'paint', 'finish', 'kit', 'livery', 'liveryColor', 'underglow'])

export function garageScreen(arg?: unknown): Screen {
    const a = (arg ?? {}) as GarageArg
    let room: Room = a.room ?? 'hub'
    let slot: UpgradeSlot = a.slot ?? cheapest() ?? 'engine'
    let group = GROUPS[0]
    let trying: CosmeticOption | null = null
    let looking: string | null = null          // collection: the car on show
    let busy = false
    let shownPR = activeCar().pr
    let stopCount = () => {}

    const car = (): OwnedCar => activeCar()
    const def = (): CarDef => carDef(car().carId)!
    const view = carView('garage')

    const title = h('div.title-box'), side = h('aside.side'), row = h('div.row.scroll-x'), crumb = h('div.crumb')
    const dock = h('div.dock', crumb, row, hints(['select', 'back', 'look', 'rev'], { back: () => leave(), rev: on => view.rev.hold(on) }))
    const el = h('section.bench.garage', title, side, dock)
    row.addEventListener('wheel', e => { if (!e.deltaX) row.scrollLeft += e.deltaY }, { passive: true })

    // ---------------------------------------------------------------- the way in
    function hubCards(): HTMLElement[] {
        const can = UPGRADE_SLOTS.filter(s => car().next[s] && car().next[s]!.cost <= me().cash).length, left = UPGRADE_SLOTS.filter(s => car().next[s]).length
        const forSale = catalog().cars.filter(c => !c.comingSoon && !me().cars.some(o => o.carId === c.id)).sort((x, y) => x.price - y.price)[0]
        const card = (id: string, ic: IconName, name: string, note: string, act: () => void, hot = false) =>
            h('button.card.big', { 'data-sfx': 'none', 'data-first': id === 'parts', onclick: () => { sfx.slide(); act() } }, icon(ic), h('b.d4', name), h('span.note', { class: hot ? 'hot' : '' }, note))
        return [
            card('parts', 'tune', 'Tune', can ? `${plural(can, 'upgrade')} you can afford` : left ? 'Save up for the next part' : 'Fully upgraded', () => enter('parts'), can > 0),
            card('style', 'paint', 'Style', 'Paint, wheels, body kits', () => enter('style')),
            card('cars', 'cars', 'Your cars', plural(me().cars.length, 'car'), () => enter('cars')),
            card('shop', 'dealer', 'Dealership', forSale ? `${forSale.name}, ${fmtCash(forSale.price)}` : 'You own them all', () => void go('dealership')),
        ]
    }
    function hubSide(): void {
        const bars = statBars()
        bars.set(car().stats)
        fill(side, bars.el)
    }
    function groupCards(): HTMLElement[] {
        return GROUPS.map(g => h('button.card.big.small', { 'data-sfx': 'none', 'data-first': g === group, onpointerenter: () => { if (room === 'style') look(g.slots[0].slot) }, onfocus: () => look(g.slots[0].slot), onclick: () => { sfx.click(); group = g; enter('group') } },
            icon(g.icon), h('b.d4', g.name)))
    }
    function enter(r: Room): void {
        if (trying) undo()
        room = r
        looking = null
        el.classList.remove('swap'); void el.offsetWidth; el.classList.add('swap')
        render(true)
        if (document.documentElement.dataset.input === 'keys') focusFirst(row)
    }
    /** One step back out. False at the door. */
    function leave(): boolean {
        if (trying) { undo(); return true }
        if (looking && looking !== me().activeCarId) { const c = activeCar(); show(c); looking = null }
        if (room === 'hub') { if (store.myLobby) void go('lobby'); else void go('map', {}); return true }
        sfx.back()
        enter(room === 'group' ? 'style' : 'hub')
        return true
    }

    // ---------------------------------------------------------------- performance
    function cheapest(): UpgradeSlot | null {
        const o = UPGRADE_SLOTS.filter(s => activeCar().next[s]).sort((x, y) => activeCar().next[x]!.cost - activeCar().next[y]!.cost)
        return o[0] ?? null
    }
    function partCards(): HTMLElement[] {
        return catalog().upgradeSlots.map(u => {
            const level = car().upgrades[u.slot], next = car().next[u.slot]
            return h('button.card.part', { 'aria-pressed': u.slot === slot, 'data-sfx': 'none', 'data-first': u.slot === slot, onclick: () => { slot = u.slot; sfx.click(); look(slot); render() }, onfocus: () => pickByKeys(() => { slot = u.slot }) },
                art(PART_ART[u.slot]),
                h('span.card-name', u.name), pips(level, !!next),
                h('span.card-price', { class: next && next.cost > me().cash ? 'short' : '' }, next ? fmtCash(next.cost) : 'Maxed'))
        })
    }
    /** One set of bars for all parts, so they slide from part to part and jump when you buy. */
    const partBars = statBars()
    function partSide(): void {
        const u = catalog().upgradeSlots.find(x => x.slot === slot)!, level = car().upgrades[slot], next = car().next[slot]
        const bars = partBars
        bars.set(car().stats, next?.statsAfter)
        const short = next ? next.cost - me().cash : 0
        fill(side,
            h('header.side-head', h('h2.d3', u.name), h('p.levels', h('span', LEVELS[level]), next ? [icon('next'), h('b', next.name)] : null)),
            h('p.dim.side-text', next ? u.description : 'The best there is. Nothing left to bolt on.'),
            bars.el,
            next ? h('div.pr-step', pr(car().pr), icon('next'), pr(next.prAfter, 'up')) : null,
            h('div.grow'),
            next ? (short > 0
                ? [h('p.short-note', `You need ${fmtCash(short)} more.`), h('button.btn.lg.hot.wide', { onclick: () => void go('map', {}) }, icon('flag'), 'Race for cash')]
                : h('button.btn.lg.hot.wide', { 'data-sfx': 'none', 'data-buy': true, onclick: buyPart }, 'Fit part', h('span.price', fmtCash(next.cost)))) : null)
    }
    async function buyPart(e: Event): Promise<void> {
        if (busy) return
        busy = true
        ;(e.currentTarget as HTMLElement).classList.add('busy')
        try {
            setMe(await api.upgrade(car().carId, slot))
            sfx.fit(); view.fit()
            side.classList.remove('pulse'); void side.offsetWidth; side.classList.add('pulse')
        } catch { /* toast shown */ }
        busy = false
        render()
        side.querySelector<HTMLElement>('[data-buy]')?.focus({ preventScroll: true })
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
    function carCards(): HTMLElement[] {
        return [
            ...me().cars.map(c => {
                const d = carDef(c.carId)!, on = c.carId === me().activeCarId
                return h('button.card.owned', { 'aria-pressed': (looking ?? me().activeCarId) === c.carId, 'data-first': on, onclick: () => show(c) },
                    carThumb({ carId: c.carId, visual: d.visual, cosmetics: c.cosmetics }), h('span.card-name', d.name), pr(c.pr), on ? h('span.tag.hot.in-use', 'Racing') : null)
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
        const bars = statBars()
        bars.set(on ? c.stats : activeCar().stats, on ? null : c.stats)
        const done = UPGRADE_SLOTS.reduce((n, s) => n + c.upgrades[s], 0)
        fill(side,
            h('header.side-head', h('h2.d3', d.name), h('p.levels', h('span', `${className(d)} class, ${done} of 35 upgrades`))),
            h('p.dim.side-text', on ? d.description : `Compared with your ${def().name}:`), bars.el, h('div.grow'),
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
        view.showPart(room === 'parts' ? name : null, car().upgrades[name as UpgradeSlot] + 1)
        el.classList.toggle('closeup', !WIDE.has(name))
    }
    function pickByKeys(f: () => void): void {
        if (document.documentElement.dataset.input !== 'keys') return
        const before = slot
        f()
        if (slot !== before) { look(slot); partSide(); row.querySelectorAll('.part').forEach((c, i) => c.setAttribute('aria-pressed', String(catalog().upgradeSlots[i].slot === slot))) }
    }
    function render(moved = false): void {
        const keep = document.activeElement instanceof HTMLElement && row.contains(document.activeElement) ? [...row.querySelectorAll('button')].indexOf(document.activeElement as HTMLButtonElement) : -1
        const scroll = moved ? 0 : row.scrollLeft
        const id = room === 'cars' && looking ? looking : car().carId, d = carDef(id)!, now = me().cars.find(c => c.carId === id)!.pr
        fill(title, carTitle(d, now))
        if (now !== shownPR && id === car().carId) {
            stopCount()
            const plate = title.querySelector<HTMLElement>('.pr')!
            plate.classList.add('jump')
            stopCount = countUp(plate.querySelector('b')!, shownPR, now, 700, n => String(Math.round(n)))
        }
        if (id === car().carId) shownPR = now
        el.dataset.room = room
        const name = { hub: '', parts: 'Tune', style: 'Style', group: group.name, cars: 'Your cars' }[room]
        fill(crumb, name ? h('button', { 'data-sfx': 'none', onclick: () => leave() }, icon('back'), h('b.d4', name)) : null)
        if (room === 'hub') { fill(row, hubCards()); hubSide(); if (moved) look('hero') }
        else if (room === 'parts') { fill(row, partCards()); partSide(); if (moved) look(slot) }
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
        },
        back: leave,
        rev: on => view.rev.hold(on),
        look: (x, y) => view.drag(x * 900, y * 900),
        destroy: () => { off(); stopCount(); view.rev.stop() },
    }
}
