// Time for the whole race distance, alone on the road: every car stock and maxed, and what driving skill is worth.
// bun tools/drive/laps.ts
import { TRACKS } from '../../web/src/shared/world'
import { getTrack } from '../../web/src/race/track'
import { RaceSim } from '../../web/src/race/sim'
import { NO_INPUT } from '../../web/src/race/vehicle'
import { catalog, f1, statsAt } from './lib'
const cat = await catalog(), cars = cat.cars.filter(c => !c.comingSoon)
export function alone(trackId: string, laps: number, car: any, stage: number, skill: number) {
    const track = getTrack(TRACKS.find(t => t.id === trackId)!)
    const you: any = { id: 'me', name: 'me', isAI: false, grid: 0, car: { carId: car.id, visual: car.visual, cosmetics: car.defaultCosmetics, stats: statsAt(car, stage), pr: 100 } }
    const sim = new RaceSim({ raceId: 'x', trackId, laps, power: 100, mode: 'solo', time: 'day', heat: 0, seed: 1, you, opponents: [], remotes: [] }, track, { host: true, playerId: 'me', autodrive: skill })
    sim.go()
    sim.player.veh.aiPower = 0.87 + 0.13 * skill
    let top = 0
    while (!sim.player.finished && sim.raceMs < 900000) { sim.step(NO_INPUT); sim.events.length = 0; top = Math.max(top, sim.player.veh.kmh) }
    return { s: sim.player.finished ? sim.raceMs / 1000 : NaN, top }
}
const tracks = cat.tracks.filter(t => !t.comingSoon)
if (import.meta.main) console.table(cars.flatMap(c => [0, 1].map(st => ({ car: c.name, stage: st ? 'maxed' : 'stock', ...Object.fromEntries(tracks.map(t => { const r = alone(t.id, t.laps, c, st, 0.95); return [t.id, `${f1(r.s)} (${f1(r.top, 0)})`] })) }))))
if (import.meta.main) console.table([0.5, 0.6, 0.7, 0.8, 0.9, 1].map(k => ({ skill: k, ...Object.fromEntries(tracks.map(t => [t.id, f1(alone(t.id, t.laps, cars[2], 0.5, k).s)])) })))
