// What the police cost: the same races with and without them. bun tools/drive/police.ts [seeds=6]
// `careful` = a driver who swings wide around patrols it has been warned about, the other one just drives on.
import { TRACKS } from '../../web/src/shared/world'
import type { CarDef, RacerSpec } from '../../web/src/shared/types'
import { getTrack } from '../../web/src/race/track'
import { RaceSim } from '../../web/src/race/sim'
import { NO_INPUT } from '../../web/src/race/vehicle'
import { catalog, f1, statsAt } from './lib'
const seeds = +(process.argv[2] ?? 6), cat = await catalog(), cars = cat.cars.filter(c => !c.comingSoon), rows: any[] = []
const spec = (id: string, power: number, grid: number, pick: number, skill?: number): RacerSpec => {
    const fit = cars.filter(c => power >= c.basePR - 8 && power <= c.maxPR + 8), c: CarDef = fit[pick % fit.length]
    return { id, name: id, isAI: skill !== undefined, grid, skill, car: { carId: c.id, visual: c.visual, cosmetics: c.defaultCosmetics, stats: statsAt(c, Math.max(0, Math.min(1, (power - c.basePR) / (c.maxPR - c.basePR)))), pr: power } }
}
function race(id: string, laps: number, power: number, heat: any, seed: number, careful: boolean) {
    const track = getTrack(TRACKS.find(t => t.id === id)!), skill = 0.55 + 0.35 * (power - 100) / 400
    const sim = new RaceSim({ raceId: 'x', trackId: id, laps, power, mode: 'solo', time: 'night', heat, seed, you: spec('me', power, 7, seed), remotes: [], opponents: Array.from({ length: 7 }, (_, i) => spec('ai-' + (i + 1), power, i, seed + i, skill)) }, track, { host: true, playerId: 'me', autodrive: 0.75 })
    const o = { s: 0, place: 0, ahead: 0, me: 0, rivals: 0, chased: 0, busted: 0, wrecks: 0, block: 0, spiked: 0 }
    const was = new Map<string, string>()
    sim.go()
    const ai = sim.player.ai!
    ai.steady = true
    while (!sim.player.finished && !sim.player.out && sim.raceMs < 9e5) {
        const p = sim.player.veh
        const near = careful ? sim.cops.find(c => (c.cop!.mode === 'parked' || c.cop!.mode === 'cruise') && c.veh.raceDist > p.raceDist - 6 && c.veh.raceDist - p.raceDist < 90) : null
        ai.order = near ? { lat: -near.cop!.side * (track.halfWidthAt(p.mainS) - 1.8), speed: 999 } : null
        sim.step(NO_INPUT)
        for (const e of sim.events) {
            if (e.type === 'police') { if (e.what === 'ahead') o.ahead++; if (e.what === 'spotted' || e.what === 'interceptor') o.me++; if (e.what === 'roadblock' || e.what === 'spikes') o.block++ }
            if (e.type === 'busted') o.busted++
            if (e.type === 'wreck' && e.racer.cop) o.wrecks++
            if (e.type === 'car' && e.e.type === 'tyreBlown' && e.racer === sim.player) o.spiked++
        }
        sim.events.length = 0
        if (sim.hunted) o.chased += 1 / 120
        for (const c of sim.cops) { const t = c.cop!.mode === 'chase' ? c.cop!.target : ''; if (t && t !== was.get(c.spec.id) && t !== 'me') o.rivals++; was.set(c.spec.id, t) }
    }
    o.s = sim.raceMs / 1000; o.place = sim.ranking().indexOf(sim.player) + 1
    return o
}
for (const t of cat.tracks.filter(t => !t.comingSoon)) for (const heat of [1, 2, 3]) {
    const power = Math.max(t.minPR, heat === 1 ? 100 : heat === 2 ? 190 : 320)
    if (heat < 3 && power > (heat === 1 ? 189 : 319)) continue
    if (heat === 3 && t.minPR < 250) continue
    const a: any = { n: 0 }, sum = (k: string, v: number) => { a[k] = (a[k] ?? 0) + v }
    const lost: number[] = []
    for (let s = 1; s <= seeds; s++) {
        const base = race(t.id, t.laps, power, 0, s, false), bold = race(t.id, t.laps, power, heat, s, false), care = race(t.id, t.laps, power, heat, s, true)
        lost.push(bold.s - base.s); sum('care', care.s - base.s); sum('careMe', care.me)
        for (const k of ['ahead', 'me', 'rivals', 'chased', 'busted', 'wrecks', 'block', 'spiked'] as const) sum(k, bold[k])
        sum('p0', base.place); sum('p1', bold.place)
    }
    const m = (k: string) => f1(a[k] / seeds)
    lost.sort((x, y) => x - y)
    rows.push({ track: t.id, power, heat, warned: m('ahead'), 'chases you': m('me'), 'if careful': m('careMe'), 'chases rivals': m('rivals'), 'hunted s': m('chased'), 'lost s (avg)': f1(lost.reduce((x, y) => x + y) / seeds), worst: f1(lost[lost.length - 1]), 'careful lost': m('care'), place: `${m('p0')} -> ${m('p1')}`, roadblocks: m('block'), blown: m('spiked'), 'cops wrecked': m('wrecks'), busted: a.busted })
}
console.table(rows)
