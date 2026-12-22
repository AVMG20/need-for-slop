// Whole races without a screen: bun tools/drive/races.ts [seeds=6] [track|all] [heat=0]
// Reports per track and power: winning time, how close the field is, resets, cars off the road, laps of the reference
// driver (an AI with skill `ref` in the player's car, standing in for a good human).
import { TRACKS } from '../../web/src/shared/world'
import type { CarDef, RaceSetup, RacerSpec } from '../../web/src/shared/types'
import { getTrack } from '../../web/src/race/track'
import { RaceSim } from '../../web/src/race/sim'
import { NO_INPUT, STEP } from '../../web/src/race/vehicle'
import { catalog, f1, statsAt } from './lib'

const [seedsArg = '6', trackArg = 'all', heatArg = '0', refArg = '0.95'] = process.argv.slice(2)
const cat = await catalog()
const cars = cat.cars.filter(c => !c.comingSoon)
const seeds = +seedsArg, heat = +heatArg as 0, ref = +refArg

const atPower = (c: CarDef, pr: number) => Math.max(0, Math.min(1, (pr - c.basePR) / (c.maxPR - c.basePR)))
function racer(id: string, power: number, grid: number, pick: number, skill?: number): RacerSpec {
    const fit = cars.filter(c => power >= c.basePR - 8 && power <= c.maxPR + 8)
    const c = fit[pick % fit.length] ?? cars[cars.length - 1]
    return { id, name: id, isAI: skill !== undefined, grid, skill, car: { carId: c.id, visual: c.visual, cosmetics: c.defaultCosmetics, stats: statsAt(c, atPower(c, power)), pr: power } }
}

const rows: any[] = []
let problems = 0
for (const meta of cat.tracks.filter(t => !t.comingSoon && (trackArg === 'all' || t.id === trackArg))) {
    const geo = TRACKS.find(t => t.id === meta.id)
    if (!geo || geo.points.length < 3) { console.log('no geometry for', meta.id); continue }
    const track = getTrack(geo)
    for (const power of [meta.minPR, Math.min(500, meta.minPR + 90)]) {
        const agg = { win: 0, place: 0, time: 0, spread: 0, gap2: 0, resets: 0, offroad: 0, dnf: 0, wrecks: 0, dmg: 0, nitro: 0, drift: 0, passes: 0, blown: 0, busted: 0, top: 0, chase: 0, cpu: 0, style: 0 }
        for (let seed = 1; seed <= seeds; seed++) {
            const skill = 0.55 + 0.35 * (power - 100) / 400
            const setup: RaceSetup = {
                raceId: 'x', trackId: geo.id, laps: meta.laps, power, mode: 'solo', time: heat ? 'night' : 'day', heat, seed,
                you: racer('me', power, 7, seed), remotes: [],
                opponents: Array.from({ length: 7 }, (_, i) => racer(`ai-${i + 1}`, power, i, seed + i, Math.min(0.9, skill + (((seed * 7 + i * 3) % 10) / 10 - 0.5) * 0.1))),
            }
            const sim = new RaceSim(setup, track, { host: true, playerId: 'me', autodrive: ref })
            // a clean, experienced driver: no mistakes, no temper
            sim.player.ai!.char = { nerve: 0.7, calm: 1, show: 0.3, temper: 0 }
            sim.player.ai!.steady = true
            for (let i = 0; i < 3 / STEP; i++) sim.step(NO_INPUT)
            sim.go()
            const still = new Map<string, number>()
            let order = '', t0 = performance.now()
            const max = track.length * meta.laps / 12
            while (sim.raceMs / 1000 < max && sim.racers.some(r => !r.finished && !r.out)) {
                sim.step(NO_INPUT)
                for (const e of sim.events) {
                    if (e.type === 'respawn') agg.resets++
                    else if (e.type === 'wreck') agg.wrecks++
                    else if (e.type === 'busted') agg.busted++
                    else if (e.type === 'car' && e.e.type === 'tyreBlown') agg.blown++
                    else if (e.type === 'car' && e.e.type === 'nitroStart') agg.nitro++
                    else if (e.type === 'car' && e.e.type === 'driftStart' && !e.racer.cop) agg.drift++
                }
                sim.events.length = 0
                if (Math.round(sim.time / STEP) % 60 === 0) {
                    const o = sim.ranking().slice(0, 4).map(r => r.spec.id).join()
                    if (order && o !== order) agg.passes++
                    order = o
                    agg.chase += sim.cops.filter(c => c.cop!.mode === 'chase').length > 0 ? 0.5 : 0
                    for (const r of sim.racers) {
                        const v = r.veh, i = v.proj.idx
                        agg.top = Math.max(agg.top, v.kmh)
                        if (!Number.isFinite(v.pos.x + v.pos.y + v.yaw)) { console.log('NaN', geo.id, seed, r.spec.id); problems++; sim.racers.length = 0; break }
                        if (v.path < 0 && !track.branches.length && Math.max(v.proj.lat - track.wallR[i], -v.proj.lat - track.wallL[i]) > 0.5) agg.offroad++
                        still.set(r.spec.id, !r.finished && !r.out && v.speed < 2 ? (still.get(r.spec.id) ?? 0) + 0.5 : 0)
                        if (still.get(r.spec.id)! > 9) { problems++; console.log('STUCK', geo.id, 'seed', seed, r.spec.id, 'at', Math.round(v.mainS), 'path', v.path); still.set(r.spec.id, 0) }
                    }
                }
            }
            agg.cpu += (performance.now() - t0) / (sim.raceMs / 1000) / 60
            const done = sim.ranking()
            agg.dnf += sim.racers.filter(r => !r.finished).length
            const fin = done.filter(r => r.finished)
            agg.place += done.indexOf(sim.player) + 1
            agg.win += done[0] === sim.player ? 1 : 0
            agg.time += fin[0]?.finishMs ?? 0
            agg.gap2 += (fin[1]?.finishMs ?? 0) - (fin[0]?.finishMs ?? 0)
            agg.spread += (fin[fin.length - 1]?.finishMs ?? 0) - (fin[0]?.finishMs ?? 0)
            agg.style += sim.style.result(sim.player.veh).score
            agg.dmg += sim.racers.reduce((s, r) => s + r.veh.overallDamage, 0) / sim.racers.length
        }
        const n = seeds
        rows.push({
            track: geo.id, km: f1(track.length * meta.laps / 1000), power, winner: f1(agg.time / n / 1000) + 's', '2nd': '+' + f1(agg.gap2 / n / 1000), last: '+' + f1(agg.spread / n / 1000),
            refWin: `${agg.win}/${n}`, refPlace: f1(agg.place / n), swaps: f1(agg.passes / n, 0), top: f1(agg.top, 0), resets: agg.resets, wrecks: agg.wrecks, off: agg.offroad, dnf: agg.dnf, dmg: f1(agg.dmg / n * 100, 0) + '%', n2o: f1(agg.nitro / n / 8), drifts: f1(agg.drift / n / 8), blown: agg.blown, busted: agg.busted, style: f1(agg.style / n, 0), chase: f1(agg.chase / n, 0) + 's', 'ms/frame': f1(agg.cpu / n, 2),
        })
    }
}
if (process.argv[6] === 'short') console.table(rows.map(({ track, power, winner, '2nd': second, last, refWin, refPlace, swaps, wrecks, dmg }) => ({ track, power, winner, second, last, refWin, refPlace, swaps, wrecks, dmg })))
else console.table(rows)
console.log('problems:', problems)
