// Can people win this? Three drivers as quick as real players, against the field: bun tools/drive/people.ts [races=20] [track|all] [car PR above the rivals=0] [level name|all]
// Calibrated on results from the live game (stock Pip, power 100; look at races.time_ms and players.name in the database):
// two newcomers did Harbor Loop in 165.8 s, somebody just messing about 175 s; Downtown Dash 87.6 s.
//   strong  about 167 s and 87 s        good  about 174 s and 91 s        average  about 182 s and 95 s
// Every level against a car of its own power: Easy is for everybody, Medium takes good driving, Hard very good driving and
// Brutal only the best one in ten. 20 to 30 PR more has to turn a loss into a win, or upgrades mean nothing. ROUND=1 for the
// second round. keyboard.ts and races.ts are much slower than people: use those for handling.
import { TRACKS } from '../../web/src/shared/world'
import type { CarDef, RacerSpec } from '../../web/src/shared/types'
import { getTrack } from '../../web/src/race/track'
import { RaceSim } from '../../web/src/race/sim'
import { NO_INPUT, STEP } from '../../web/src/race/vehicle'
import { catalog, f1, statsAt } from './lib'

// `nitro`: tanks per second from drifts, near misses, launches and clean laps, which this driver does not do itself
const PEOPLE = {
    strong: { corner: 0.97, brake: 1, nitro: 0.08, grid: 0 },
    good: { corner: 0.93, brake: 1, nitro: 0.04, grid: 5 },
    average: { corner: 0.85, brake: 0.95, nitro: 0.015, grid: 5 },
}
const [racesArg = '20', only = 'all', extraArg = '0', levelArg = 'all'] = process.argv.slice(2), races = +racesArg, extra = +extraArg
const cat = await catalog(), cars = cat.cars.filter(c => !c.comingSoon)
const racer = (id: string, pr: number, grid: number, pick: number, skill?: number): RacerSpec => {
    const fit = cars.filter(c => pr >= c.basePR && pr <= c.maxPR), c: CarDef = fit[pick % fit.length] ?? cars[pr < 100 ? 0 : cars.length - 1]
    return { id, name: id, isAI: skill !== undefined, grid, skill, car: { carId: c.id, visual: c.visual, cosmetics: c.defaultCosmetics, stats: statsAt(c, Math.max(0, Math.min(1, (pr - c.basePR) / (c.maxPR - c.basePR)))), pr } }
}
const rows: any[] = []
for (const t of cat.tracks.filter(t => !t.comingSoon && (only === 'all' || t.id === only))) for (const { name: level, power, skill } of t.levels.filter(l => levelArg === 'all' || l.name.toLowerCase() === levelArg.toLowerCase())) {
    const track = getTrack(TRACKS.find(x => x.id === t.id)!)
    for (const [name, how] of Object.entries(PEOPLE)) {
        let wins = 0, podiums = 0, places = 0, time = 0, gap = 0, early = 0, mine = 0, theirs = 0
        for (let seed = 1; seed <= races; seed++) {
            const sim = new RaceSim({
                raceId: 'x', trackId: t.id, laps: t.laps, power, mode: 'solo', time: 'day', heat: 0, seed, remotes: [], you: racer('me', Math.max(100, power + extra), how.grid, power + extra < 125 ? 0 : seed),
                opponents: Array.from({ length: 7 }, (_, i) => racer(`ai-${i + 1}`, power, i < how.grid ? i : i + 1, seed + i, skill + (((seed * 7 + i * 3) % 10) / 10 - 0.5) * 0.06)),
            }, track, { host: true, playerId: 'me', autodrive: 1, autopace: how })
            const me = sim.player, lead = () => me.veh.raceDist - Math.max(...sim.racers.filter(r => r !== me).map(r => r.veh.raceDist))
            Object.assign(me.ai!, { char: { nerve: 0.7, calm: 1, show: 0.3, temper: 0 }, steady: true })
            sim.go()
            let third = false
            while (!me.finished && sim.raceMs < 9e5) {
                sim.step(NO_INPUT)
                sim.events.length = 0
                if (!me.veh.nitroActive) me.veh.nitro = Math.min(1, me.veh.nitro + how.nitro * STEP)
                for (const r of sim.racers) if (r.veh.nitroActive) { if (r === me) mine += STEP; else theirs += STEP / 7 }
                if (!third && me.veh.raceDist > sim.raceLength / 3) { third = true; early += lead() }
            }
            const place = sim.ranking().indexOf(me) + 1
            wins += +(place === 1); podiums += +(place <= 3); places += place; time += sim.raceMs / 1000; gap += lead()
        }
        rows.push({ track: t.id, level: `${level} ${power}`, driver: name, wins: `${Math.round(wins / races * 100)}%`, podium: `${Math.round(podiums / races * 100)}%`, place: f1(places / races), time: f1(time / races), 'lead at 1/3 (m)': f1(early / races, 0), 'at the finish': f1(gap / races, 0), 'nitro (s)': f1(mine / races, 0), 'rivals nitro': f1(theirs / races, 0) })
    }
}
console.table(rows)
