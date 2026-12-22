// Who hits what, and how hard, in one race: bun tools/drive/impacts.ts <track> [seed] [heat]
import { TRACKS } from '../../web/src/shared/world'
import { getTrack } from '../../web/src/race/track'
import { RaceSim } from '../../web/src/race/sim'
import { NO_INPUT, STEP } from '../../web/src/race/vehicle'
import { catalog, statsAt } from './lib'
const [id = 'canyon-run', seedArg = '1', heatArg = '0'] = process.argv.slice(2)
const seed = +seedArg
const cat = await catalog(), meta = cat.tracks.find(t => t.id === id)!
const track = getTrack(TRACKS.find(t => t.id === id)!)
const pw = +(process.env.PW ?? meta.minPR)
const racer = (n: string, grid: number, pick: number, skill?: number): any => {
    const fit = cat.cars.filter(c => !c.comingSoon && pw >= c.basePR - 8 && pw <= c.maxPR + 8), c = fit[pick % fit.length]
    return { id: n, name: n, isAI: skill !== undefined, grid, skill, car: { carId: c.id, visual: c.visual, cosmetics: c.defaultCosmetics, stats: statsAt(c, Math.max(0, Math.min(1, (pw - c.basePR) / (c.maxPR - c.basePR)))), pr: pw } }
}
const sim = new RaceSim({ raceId: 'x', trackId: id, laps: meta.laps, power: pw, mode: 'solo', time: 'day', heat: +heatArg as any, seed, you: racer('me', 7, seed), remotes: [], opponents: Array.from({ length: 7 }, (_, i) => racer('ai-' + (i + 1), i, seed + i, 0.55 + 0.35 * (pw - 100) / 400)) }, track, { host: true, playerId: 'me', autodrive: 0.8 })
sim.go()
const hot = new Map<number, { n: number, sum: number }>()
let walls = 0, wallHard = 0, carsN = 0, carsHard = 0
while (sim.raceMs < 400000 && sim.racers.some(r => !r.finished)) {
    sim.step(NO_INPUT)
    for (const e of sim.events) {
        if (e.type === 'car' && e.e.type === 'impact') {
            if (e.e.wall) { walls++; if (e.e.speed > 6) wallHard++ } else { carsN++; if (e.e.speed > 6) carsHard++ }
            if (e.e.damage > 0.02) { const k = Math.round(e.racer.veh.mainS / 40) * 40; const h = hot.get(k) ?? { n: 0, sum: 0 }; h.n++; h.sum += e.e.damage; hot.set(k, h) }
            if (process.argv[5] && e.e.speed > 5) console.log((sim.raceMs / 1000).toFixed(1), e.racer.spec.id, e.e.wall ? 'WALL' : 'car', e.e.speed.toFixed(1), 's', Math.round(e.racer.veh.mainS), 'lat', e.racer.veh.pathLat.toFixed(1), 'kmh', Math.round(e.racer.veh.kmh), 'curv', track.curv[e.racer.veh.proj.idx].toFixed(3), 'hw', track.hw[e.racer.veh.proj.idx])
        } else if (e.type === 'wreck') console.log((sim.raceMs / 1000).toFixed(1), 'WRECK', e.racer.spec.id, 'by', e.by?.spec.id, 's', Math.round(e.racer.veh.mainS))
    }
    sim.events.length = 0
}
console.log({ walls, wallHard, carsN, carsHard })
console.log([...hot].sort((a, b) => b[1].sum - a[1].sum).slice(0, 8).map(([s, h]) => `s=${s}: ${h.n}x ${h.sum.toFixed(2)} curv ${track.curv[track.idxAt(s)].toFixed(3)} hw ${track.hw[track.idxAt(s)].toFixed(1)}`).join('\n'))
