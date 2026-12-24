// Race HUD: a DOM layer over the race. Big numbers in the corners, small plates where text has to be read, nothing in the
// middle except what needs a reaction. update() runs every frame and only touches the DOM when a value changed.
import { icon, iconMarkup, type IconName } from '../../ui/art/icons'
import { arc, blocks } from '../../ui/art/dial'
import { heatArt } from '../../ui/art/posters'
import { clock, el, markup, Memo, suffix, Txt } from './dom'
import { Minimap } from './minimap'
import { finishCard, introCard, pauseMenu } from './overlays'
import { last } from './last'
import type { FinishInfo, HudDamage, HudEvent, HudOptions, HudStanding, HudState, PauseHandlers, RaceHud, StyleKind } from './state'
import './hud.css'

const REVS = 40, RED = 5                     // blocks on the rev counter, and how many of them are red
const LAUNCH = 32                            // blocks on the launch bar
const NITRO_R = 70, NITRO_LEN = 2 * Math.PI * NITRO_R * .75
const DIAL = `<svg viewBox="0 0 200 200"><circle class="face" cx="100" cy="100" r="99"/>${blocks(REVS, 80, 95, .28).map((d, i) => `<path class="rev${i >= REVS - RED ? ' red' : ''}" d="${d}"/>`).join('')}
    <path class="tank" d="${arc(NITRO_R, 0, 1)}"/><path class="fuel" d="${arc(NITRO_R, 0, 1)}" stroke-dasharray="${NITRO_LEN} ${NITRO_LEN * 2}"/></svg>`
/** When the key turns, the needle runs up and falls back. */
const SWEEP_MS = 900
const KIND_ICON: Record<StyleKind, IconName> = { drift: 'drift', air: 'air', nearMiss: 'near', takedown: 'crash', slipstream: 'draft', topSpeed: 'speed', launch: 'bolt', smash: 'crash', cleanLap: 'check' }
const LIVE: Record<StyleKind, (n: number) => string> = {
    drift: n => `Drift ${Math.round(n)} m`, air: n => `Air ${n.toFixed(1)} s`, slipstream: n => `Slipstream ${n.toFixed(1)} s`,
    nearMiss: () => 'Near miss', takedown: () => 'Takedown', topSpeed: () => 'Flat out', launch: () => 'Perfect start', smash: () => 'Smash', cleanLap: () => 'Clean lap',
}
const DAMAGE_SVG = `<svg viewBox="0 0 48 84"><path class="shell" d="M13 5q11-5 22 0l4 14v46l-4 14q-11 5-22 0L9 65V19z"/>
    <path data-z="front" d="M14 6q10-4 20 0l3.500 12q-13.500-4-27 0z"/><path data-z="rear" d="M10.500 67q13.500 3 27 0L34 78q-10 4-20 0z"/>
    <path data-z="left" d="M9 21l4.500 1v40L9 64z"/><path data-z="right" d="M39 21l-4.500 1v40l4.500 2z"/><path data-z="engine" d="M16 22h16v11H16z"/>
    <path data-t="0" d="M3 12h6v15H3z"/><path data-t="1" d="M39 12h6v15h-6z"/><path data-t="2" d="M3 57h6v15H3z"/><path data-t="3" d="M39 57h6v15h-6z"/></svg>`
const tone = (d: number): string => d < .12 ? '#f6f3ec' : d < .4 ? '#ffc929' : d < .75 ? '#ff8a1f' : '#ff3b2f'

export class Hud implements RaceHud {
    private root: HTMLElement
    private play: HTMLElement
    private memo = new Memo()
    private timers = new Set<number>()
    private map: Minimap
    private stopPause: (() => void) | null = null
    private spotted = false
    // corners
    private posBox: HTMLElement; private pos: Txt; private posSuffix: Txt; private total: Txt
    private lap: Txt; private bar: HTMLElement
    private time: Txt; private best: Txt; private bestBox: HTMLElement
    private gaps: { root: HTMLElement, place: Txt, name: Txt, gap: Txt }[]
    private ghosts: { root: HTMLElement, name: Txt, gap: Txt }[]
    private speed: Txt; private gear: Txt; private revs: SVGElement[]; private lit = 0; private dash: HTMLElement; private fuel: SVGElement; private keyAt = 0
    private dmg: HTMLElement; private zones: Record<string, SVGElement> = {}; private tyres: SVGElement[]
    // centre
    private combo: HTMLElement; private comboText: Txt; private comboPts: Txt; private comboX: Txt; private comboTimer: HTMLElement; private comboIcon: HTMLElement
    private feed: HTMLElement; private split: HTMLElement; private quarter = 0; private passed: { from: number, to: number } | null = null;
    private banner: HTMLElement; private lights: HTMLElement; private wrong: HTMLElement; private draft: HTMLElement
    private launch: HTMLElement; private launchBlocks: HTMLElement[]
    private police: HTMLElement | null = null; private chasing: Txt | null = null; private bust: HTMLElement; private bustFill: HTMLElement; private block: HTMLElement; private blockDist: Txt; private blockText: Txt
    private intro: HTMLElement; private pauseEl: HTMLElement; private finishEl: HTMLElement

    constructor(container: HTMLElement, private opts: HudOptions) {
        const root = this.root = el('div', 'hud', container), play = this.play = el('div', 'hud-play', root)

        // ---- top left: place, lap or distance, the car ahead and behind
        const tl = el('div', 'hud-tl', play)
        this.posBox = el('div', 'hud-pos', tl)
        this.pos = new Txt(el('b', '', this.posBox), '–')
        const p2 = el('span', '', this.posBox); this.posSuffix = new Txt(el('i', '', p2)); this.total = new Txt(el('small', '', p2))
        const prog = el('div', 'hud-lap', tl)
        this.lap = new Txt(el('b', '', prog)); this.bar = el('i', '', el('span', 'hud-prog', prog))
        const list = el('div', 'hud-gaps', tl)
        this.gaps = [0, 1, 2].map(() => { const r = el('div', '', list); return { root: r, place: new Txt(el('b', '', r)), name: new Txt(el('span', '', r)), gap: new Txt(el('i', '', r)) } })

        const gl = el('div', 'hud-ghosts', tl)
        this.ghosts = [0, 1].map(() => { const r = el('div', 'none', gl); return { root: r, name: new Txt(el('span', '', r)), gap: new Txt(el('i', '', r)) } })

        // ---- top right: time
        const tr = el('div', 'hud-tr', play)
        this.time = new Txt(el('b', '', tr), '0:00.0')
        this.bestBox = el('span', '', tr); this.best = new Txt(this.bestBox)
        this.split = el('div', 'hud-split', tr)

        // ---- bottom left: map, damage
        const bl = el('div', 'hud-bl', play)
        this.map = new Minimap(opts.track, bl)
        this.dmg = markup(DAMAGE_SVG, 'hud-dmg', bl)
        this.dmg.querySelectorAll<SVGElement>('[data-z]').forEach(z => { this.zones[z.dataset.z!] = z })
        this.tyres = [...this.dmg.querySelectorAll<SVGElement>('[data-t]')]

        // ---- bottom right: one round instrument. Revs outside, nitro inside, speed and gear in the middle
        this.dash = el('div', 'hud-dash', play); this.dash.innerHTML = DIAL
        this.revs = [...this.dash.querySelectorAll<SVGElement>('.rev')]; this.fuel = this.dash.querySelector('.fuel')!
        this.speed = new Txt(el('b', 'hud-kmh', this.dash), '0'); el('small', '', this.dash, 'km/h')
        this.gear = new Txt(el('b', 'hud-gear', this.dash), 'N')
        markup(`<svg viewBox="0 0 24 24">${iconMarkup('bolt')}</svg>`, 'ico', this.dash)

        // ---- centre
        this.draft = el('div', 'hud-draft', play); this.draft.innerHTML = '<i></i><i></i><i></i>'; el('span', '', this.draft, 'Slipstream')
        this.combo = el('div', 'hud-combo', play)
        const line = el('div', 'hud-combo-line', this.combo)
        this.comboIcon = el('span', 'ico', line); this.comboText = new Txt(el('span', '', line))
        const pts = el('div', 'hud-combo-pts', this.combo)
        this.comboPts = new Txt(el('b', '', pts)); this.comboX = new Txt(el('i', '', pts))
        this.comboTimer = el('i', '', el('span', 'hud-combo-timer', this.combo))
        this.feed = el('div', 'hud-feed', play)
        this.banner = el('div', 'hud-banner', root)
        this.wrong = el('div', 'hud-wrong', play); this.wrong.append(icon('retry')); el('b', '', this.wrong, 'Wrong way')
        this.block = el('div', 'hud-block', play)
        el('i', 'arrow', this.block); this.blockText = new Txt(el('b', '', this.block)); this.blockDist = new Txt(el('span', '', this.block))
        this.bust = el('div', 'hud-bust', play); el('b', '', this.bust, 'Busted'); this.bustFill = el('i', '', el('span', '', this.bust))
        if (opts.heat > 0) {
            this.police = el('div', 'hud-police', play)
            markup(heatArt(opts.heat), 'heat', this.police)
            this.chasing = new Txt(el('span', '', this.police))
        }

        // ---- start
        this.lights = el('div', 'hud-lights', root)
        this.lights.innerHTML = '<span><i></i><i></i><i></i></span><b></b>'
        this.launch = el('div', 'hud-launch', root)
        el('span', '', this.launch, 'Hold the revs in the green')
        const gauge = el('div', '', this.launch); this.launchBlocks = Array.from({ length: LAUNCH }, () => el('i', '', gauge))

        this.intro = el('div', 'hud-intro', root)
        this.finishEl = el('div', 'hud-finish', root)
        this.pauseEl = el('div', 'hud-pause', root)
    }

    // ------------------------------------------------------------------ every frame
    update(s: HudState): void {
        const m = this.memo
        if (this.pos.set(String(s.place))) { this.posSuffix.set(suffix(s.place)); m.toggle(this.posBox, 'lead', s.place === 1) }
        this.total.set(`of ${s.total}`)
        if (this.opts.sprint) this.lap.set(s.distanceLeftM >= 1000 ? `${(s.distanceLeftM / 1000).toFixed(1)} km to go` : `${Math.round(s.distanceLeftM / 10) * 10} m to go`)
        else this.lap.set(`Lap ${s.lap} of ${s.laps}`)
        m.fill('prog', this.bar, s.progress)
        const end = this.opts.sprint ? s.distanceLeftM < 500 : s.lap === s.laps && s.laps > 1
        m.toggle(this.bar.parentElement!, 'end', end && s.phase === 'race')
        this.time.set(clock(s.raceTimeMs, 1))
        if (!this.opts.sprint && this.best.set(s.bestLapMs > 0 && s.lapTimesMs.length ? `Best lap ${clock(s.bestLapMs)}` : '')) this.bestBox.classList.toggle('on', s.lapTimesMs.length > 0)
        this.drawGaps(s)
        if (this.passed) this.sayPass(s.standings)
        if (this.opts.sprint) this.drawSplit(s)
        this.ghosts.forEach((g, i) => {
            const o = s.ghosts[i]
            const look = !o ? 'none' : o.deltaMs < 0 ? 'ahead' : ''
            if (this.memo.changed('gh' + i, look)) g.root.className = look
            if (!o) return
            if (this.memo.changed('gc' + i, o.color)) g.root.style.setProperty('--ghost', o.color)
            g.name.set(o.name)
            const d = o.deltaMs / 1000
            g.gap.set(`${d < 0 ? '−' : '+'}${Math.abs(d).toFixed(1)}`)
        })

        // ---- dash
        this.speed.set(String(Math.max(0, Math.round(s.speedKmh))))
        this.gear.set(s.gear < 0 ? 'R' : s.gear === 0 ? 'N' : String(s.gear))
        if (s.phase === 'countdown' && !this.keyAt) this.keyAt = performance.now()
        const key = s.phase === 'countdown' ? Math.sin(Math.min(1, (performance.now() - this.keyAt) / SWEEP_MS) * Math.PI) : 0
        const lit = Math.round(Math.max(0, Math.min(1, Math.max(s.rpm01, key))) * REVS)
        for (; this.lit < lit; this.lit++) this.revs[this.lit].classList.add('on')
        for (; this.lit > lit; this.lit--) this.revs[this.lit - 1].classList.remove('on')
        m.toggle(this.dash, 'shift', s.rpm01 > .95 && s.phase === 'race')
        const fuel = Math.round(Math.min(1, Math.max(s.nitro, key)) * 200) / 200
        if (m.changed('fuel', fuel)) this.fuel.style.strokeDashoffset = String((NITRO_LEN * (1 - fuel)).toFixed(1))
        m.toggle(this.dash, 'burn', s.nitroActive); m.toggle(this.dash, 'full', s.nitro > .985)

        this.drawDamage(s.damage)
        m.toggle(this.draft, 'on', s.slipstream > .25 && s.phase === 'race')
        if (m.changed('draft', Math.ceil(s.slipstream * 3))) this.draft.dataset.n = String(Math.ceil(s.slipstream * 3))
        m.toggle(this.wrong, 'on', s.wrongWay)
        this.drawCombo(s)
        this.drawPolice(s)

        const l = s.launch
        m.toggle(this.launch, 'on', !!l && s.phase === 'countdown')
        if (l) {
            const rev = Math.round(l.rev * LAUNCH)
            if (m.changed('launch', rev + l.zone.join())) this.launchBlocks.forEach((b, i) => { const c = `${(i + .5) / LAUNCH >= l.zone[0] && (i + .5) / LAUNCH <= l.zone[1] ? 'zone' : ''}${i < rev ? ' on' : ''}`; if (b.className !== c) b.className = c })
            m.toggle(this.launch, 'good', l.rev >= l.zone[0] && l.rev <= l.zone[1])
        }
        this.map.draw(s.cars, performance.now())
    }

    private drawGaps(s: HudState): void {
        // the two nearest rivals, and you between them
        const me = s.standings.findIndex(r => r.isPlayer)
        const from = Math.max(0, Math.min(s.standings.length - 3, me - 1))
        this.gaps.forEach((g, i) => {
            const r = s.standings[from + i], show = !!r && s.phase !== 'intro'
            if (this.memo.changed('g' + i, show ? r.isPlayer ? 'me' : r.wrecked || r.out ? 'off' : 'on' : 'none')) g.root.className = show ? r.isPlayer ? 'me' : r.wrecked || r.out ? 'off' : '' : 'none'
            if (!show) return
            g.place.set(String(from + i + 1)); g.name.set(r.isPlayer ? 'You' : r.name)
            const a = r.gapMs === null ? null : Math.abs(r.gapMs) / 1000
            g.gap.set(r.isPlayer ? '' : r.out ? 'Out' : r.wrecked ? 'Wrecked' : a === null ? '' : `${r.gapMs! < 0 ? '−' : '+'}${a < 10 ? a.toFixed(1) : Math.round(a)}`)
        })
    }
    /** Who it was, once the new order is known. */
    private sayPass(order: HudStanding[]): void {
        const { from, to } = this.passed!, me = order.findIndex(r => r.isPlayer), up = to < from, other = order[up ? me + 1 : me - 1]
        this.passed = null
        if (Math.abs(to - from) === 1 && other) this.pop(up ? `Passed ${other.name}` : `${other.name} got you`, 'up', up ? 'pass' : 'lost')
        else this.pop(`${up ? 'Up' : 'Down'} ${Math.abs(to - from)} places`, 'up', up ? 'pass' : 'lost')
    }
    /** A sprint has no laps: how you do against the best time, at every quarter. */
    private drawSplit(s: HudState): void {
        const q = Math.floor(s.progress * 4)
        if (q === this.quarter) return
        this.quarter = q
        const g = s.ghosts[0]
        if (g && q > 0 && q < 4 && s.phase === 'race') this.showSplit(['', 'First quarter', 'Halfway', 'Last quarter'][q], s.raceTimeMs, g.deltaMs)
    }
    /** The split board under the clock: what, the time, and the difference in green or red. */
    private showSplit(what: string, ms: number, delta: number | null, best = false): void {
        const box = this.split
        box.replaceChildren(); box.className = 'hud-split'; void box.offsetWidth
        el('span', '', box, what); el('b', '', box, clock(ms))
        if (delta) el('i', delta < 0 ? 'up' : 'down', box, `${delta < 0 ? '−' : '+'}${Math.abs(delta / 1000).toFixed(2)}`)
        box.classList.add('on'); box.classList.toggle('best', best)
        const mine = box.firstElementChild
        this.later(() => { if (box.firstElementChild === mine) box.classList.remove('on') }, 4200)
    }
    private drawDamage(d: HudDamage): void {
        const worst = Math.max(d.front, d.rear, d.left, d.right, d.engine, ...d.tyres.map(t => 1 - t))
        this.memo.toggle(this.dmg, 'on', worst > .12)
        for (const z of ['front', 'rear', 'left', 'right', 'engine'] as const) { const c = z === 'engine' && d.engine < .12 ? 'transparent' : tone(d[z]); if (this.memo.changed('z' + z, c)) this.zones[z].style.fill = c }
        d.tyres.forEach((t, i) => { const c = tone(1 - t); if (this.memo.changed('t' + i, c)) this.tyres[i].style.fill = c })
    }
    private drawCombo(s: HudState): void {
        const c = s.combo, m = this.memo
        m.toggle(this.combo, 'on', !!c)
        if (!c) return
        if (c.kind) {
            this.comboText.set(LIVE[c.kind](c.amount))
            if (m.changed('ck', c.kind)) this.comboIcon.innerHTML = `<svg viewBox="0 0 24 24">${iconMarkup(KIND_ICON[c.kind])}</svg>`
        }
        this.comboPts.set(`+${Math.round(c.points / 5) * 5}`)
        this.comboX.set(c.multiplier > 1.01 ? `x${c.multiplier % 1 ? c.multiplier.toFixed(1) : c.multiplier}` : '')
        m.fill('ct', this.comboTimer, c.timer)
    }
    private drawPolice(s: HudState): void {
        const p = s.police, m = this.memo
        if (this.police) {
            // nothing announces them: the plate is there while they are
            m.toggle(this.police, 'on', p.chasing > 0 || !!p.roadblock)
            if (p.chasing) this.chasing!.set(p.chasing === 1 ? '1 on your tail' : `${p.chasing} on your tail`)
            else if (p.roadblock) this.chasing!.set('Police')
        }
        m.toggle(this.bust, 'on', p.busted > .02); m.fill('bust', this.bustFill, p.busted)
        const b = p.roadblock
        m.toggle(this.block, 'on', !!b)
        if (b) {
            const side = b.gap < -.25 ? 'left' : b.gap > .25 ? 'right' : 'mid'
            if (m.changed('side', side)) this.block.dataset.side = side
            this.blockText.set(b.spikes ? 'Spikes' : 'Roadblock'); this.blockDist.set(`${Math.round(b.distance / 10) * 10} m`)
        }
    }

    // ------------------------------------------------------------------ events
    event(e: HudEvent): void {
        switch (e.type) {
            case 'style': if (e.kind !== 'smash') this.pop(e.text, KIND_ICON[e.kind], e.kind === 'takedown' || e.kind === 'launch' ? 'big' : ''); break
            case 'combo':
                this.combo.classList.remove('bank', 'lost'); void this.combo.offsetWidth
                this.combo.classList.add(e.lost ? 'lost' : 'bank')
                break
            case 'takedown': this.shout('Takedown', e.victim, 'hot', 2000); break
            case 'place': this.passed = { from: e.from, to: e.to }; this.posBox.classList.remove('gain', 'lose'); void this.posBox.offsetWidth; this.posBox.classList.add(e.to < e.from ? 'gain' : 'lose'); break
            case 'lap': this.showSplit(e.best ? 'Best lap' : `Lap ${e.lap}`, e.lapMs, e.lap > 1 ? e.deltaMs : null, e.best); break
            case 'finalLap': this.shout('Final lap', '', 'ink', 1900); break
            case 'police': {
                const text = { spotted: 'Police', interceptor: 'Interceptor', roadblock: '', spikes: '', escaped: 'You lost them', wrecked: '' }[e.what]
                // the first patrol car is news, the next ones are a line in the feed
                if (e.what === 'spotted' && this.spotted) this.pop('Another patrol car', 'siren', 'bad')
                else if (text) this.shout(text, e.what === 'spotted' ? 'Do not stop' : e.what === 'interceptor' ? 'Faster than you' : '', e.what === 'escaped' ? 'go' : 'cop', 1900)
                if (e.what === 'spotted') this.spotted = true
                break
            }
            case 'tyreBlown': this.pop('Tyre blown', 'warn', 'bad'); break
            case 'respawn': this.pop('Back on the road', 'retry'); break
            case 'rivalFinished': this.pop(`${e.name} finished ${e.place}${suffix(e.place)}`, 'flag'); break
            case 'hosting': this.pop('You host the race now', 'users'); break
            case 'busted': break
        }
    }
    notify(text: string, kind: 'info' | 'warn' | 'good' | 'record' = 'info', ms = 2000): void { this.pop(text, kind === 'warn' ? 'warn' : kind === 'info' ? 'info' : 'check', kind === 'warn' ? 'bad' : '', ms) }

    /** A line in the feed on the right. */
    private pop(text: string, ic: IconName, cls = '', ms = 1700): void {
        const e = el('div', cls, this.feed)
        e.append(icon(ic)); el('span', '', e, text)
        while (this.feed.children.length > 4) this.feed.firstElementChild!.remove()
        this.later(() => { e.classList.add('out'); this.later(() => e.remove(), 260) }, ms)
    }
    /** One big line across the upper middle. */
    private shout(text: string, sub: string, cls: string, ms: number): void {
        if (this.finishEl.classList.contains('on')) return
        this.banner.replaceChildren()
        this.banner.className = 'hud-banner'; void this.banner.offsetWidth
        el('b', '', this.banner, text); if (sub) el('span', '', this.banner, sub)
        this.banner.classList.add('on', cls)
        const mine = this.banner.firstElementChild
        this.later(() => { if (this.banner.firstElementChild === mine) this.banner.classList.remove('on') }, ms)
    }
    private later(fn: () => void, ms: number): void { const id = window.setTimeout(() => { this.timers.delete(id); fn() }, ms); this.timers.add(id) }

    /** One light and one number a second, then all green. */
    countdown(n: number): void {
        const l = this.lights
        l.classList.add('on'); l.classList.toggle('go', n === 0)
        l.querySelectorAll('i').forEach((x, i) => x.classList.toggle('on', n === 0 || i < 4 - n))
        const b = l.querySelector('b')!
        b.textContent = n === 0 ? 'Go!' : n > 0 ? String(n) : ''
        b.classList.remove('hit'); void b.offsetWidth; b.classList.add('hit')
        if (n <= 0) this.later(() => l.classList.remove('on', 'go'), n < 0 ? 0 : 900)
    }

    // ------------------------------------------------------------------ overlays
    showIntro(title: string, subtitle: string): void { introCard(this.intro, this.opts, title, subtitle); this.intro.classList.add('on') }
    hideIntro(): void { this.intro.classList.remove('on') }
    showPause(h: PauseHandlers): void { this.hidePause(); this.pauseEl.classList.add('on'); this.stopPause = pauseMenu(this.pauseEl, h, () => this.hidePause()) }
    hidePause(): void { this.stopPause?.(); this.stopPause = null; this.pauseEl.classList.remove('on'); this.pauseEl.replaceChildren() }
    showFinish(f: FinishInfo): void {
        last.results = f.results
        const key = JSON.stringify(f.results.map(r => [r.place, r.name, r.timeMs === null, r.out])) + f.pending
        if (this.memo.changed('fin', key)) finishCard(this.finishEl, f, this.opts.sprint)
        if (!this.finishEl.classList.contains('on')) { this.finishEl.className = `hud-finish on${f.place === 1 && !f.busted ? ' win' : ''}${f.busted ? ' bust' : ''}`; this.play.classList.add('off'); this.banner.classList.remove('on') }
    }
    hideFinish(): void { this.spotted = false; this.quarter = this.keyAt = 0; this.finishEl.className = 'hud-finish'; this.memo.changed('fin', ''); this.play.classList.remove('off') }
    setVisible(v: boolean): void { if (this.memo.changed('vis', v)) this.play.classList.toggle('hide', !v) }
    dispose(): void {
        this.hidePause()
        this.timers.forEach(clearTimeout); this.timers.clear()
        this.root.remove()
    }
}
