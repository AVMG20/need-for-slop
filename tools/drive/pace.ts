// Did this change make the cars faster? Then best times have to start over: raise TimesSeason in internal/game/season.go.
// A tireless driver laps every open track alone, in every car, stock and tuned to the limit, and a keyboard script measures
// how much a slide turns the car. bun tools/drive/pace.ts compares with pace.json; --save after a new season stores it.
import { TRACKS } from '../../web/src/shared/world'
import type { CarDef, CarStats, RacerSpec } from '../../web/src/shared/types'
import { getTrack } from '../../web/src/race/track'
import { RaceSim } from '../../web/src/race/sim'
import { NO_INPUT, STEP } from '../../web/src/race/vehicle'
import { catalog, drive, field, fresh, statsAt } from './lib'
import { fitted } from './tilt'

// the same luck every time, so only a real change shows
let luck = 1
const reseed = () => { luck = 1 }
Math.random = () => { luck = (luck * 16807) % 2147483647; return luck / 2147483647 }

const file = new URL('./pace.json', import.meta.url).pathname, season = +(/TimesSeason = (\d+)/.exec(await Bun.file(new URL('../../internal/game/season.go', import.meta.url).pathname).text())![1])
const cat = await catalog(), cars = cat.cars.filter(c => !c.comingSoon), flat = field(), now: Record<string, number> = {}

/** Elite builds that suit different tracks: the best one counts. */
const BUILDS = [['big', 'giant', 'long', 'hard', 'track', 'ceramic', 'burn'], ['big', 'quick', 'short', 'slick', 'track', 'ceramic', 'burn'], ['light', 'giant', 'long', 'slick', 'track', 'disc', 'burn'], ['big', 'quick', 'long', 'slick', 'track', 'disc', 'burn']]
    .map(kinds => cat.upgradeSlots.map(s => s.parts.find(p => p.grade === 4 && kinds.includes(p.kind))!.tilt))

function lap(trackId: string, laps: number, c: CarDef, stats: CarStats, pace: { corner: number, brake: number }): number {
    reseed()
    const you: RacerSpec = { id: 'me', name: 'me', isAI: false, grid: 0, car: { carId: c.id, visual: c.visual, cosmetics: c.defaultCosmetics, stats, pr: 0 } }
    const sim = new RaceSim({ raceId: 'x', trackId, laps, power: 100, mode: 'solo', time: 'day', heat: 0, seed: 1, you, remotes: [], opponents: [] }, getTrack(TRACKS.find(t => t.id === trackId)!), { host: true, playerId: 'me', autodrive: 1, autopace: pace })
    Object.assign(sim.player.ai!, { char: { nerve: 0.7, calm: 1, show: 0, temper: 0 }, steady: true })
    sim.go()
    while (!sim.player.finished && sim.raceMs < 9e5) {
        sim.step(NO_INPUT)
        sim.events.length = 0
        const v = sim.player.veh
        if (!v.nitroActive) v.nitro = Math.min(1, v.nitro + 0.08 * STEP)
    }
    return sim.raceMs / 1000
}
for (const t of cat.tracks.filter(t => !t.comingSoon)) for (const c of cars) for (const stage of [0, 1]) {
    // the best of a few driving styles, so a change in handling cannot hide behind one of them
    now[`${t.id} ${c.name} ${stage ? 'tuned' : 'stock'}`] = Math.min(...(stage ? BUILDS.map(b => fitted(statsAt(c, 1), b)) : [statsAt(c, 0)]).flatMap(st => [0.9, 0.97, 1.04].map(corner => lap(t.id, t.laps, c, st, { corner, brake: 1 }))))
}
/** Seconds a handbrake tap takes to turn the way the car goes by 60 degrees, counting lost speed as lost time. */
for (const c of cars) {
    const v = fresh(c, 0.3, flat, 100)
    let turned = 0, last = Math.atan2(-v.vel.x, -v.vel.z)
    const t = drive(v, flat, t => ({ steer: 1, throttle: 1, handbrake: t > 0.2 && t < 0.45 }), (_, v) => { const h = Math.atan2(-v.vel.x, -v.vel.z); turned += Math.abs(((h - last + 9.42477) % 6.28318) - 3.14159); last = h; return turned > Math.PI / 3 }, 8)
    now[`slide ${c.name}`] = t * 100 / v.kmh
}
if (process.argv.includes('--save')) {
    await Bun.write(file, JSON.stringify({ season, times: Object.fromEntries(Object.entries(now).map(([k, v]) => [k, +v.toFixed(3)])) }, null, 1) + '\n')
    console.log(`saved as season ${season}`)
    process.exit()
}
const old: { season: number, times: Record<string, number> } = await Bun.file(file).json()
const diff = Object.entries(now).filter(([k]) => old.times[k]).map(([k, v]) => ({ what: k, before: old.times[k], now: +v.toFixed(2), change: +((v / old.times[k] - 1) * 100).toFixed(2) })).sort((a, b) => a.change - b.change)
const faster = diff.filter(d => d.change < -0.4)
console.table((faster.length ? faster : diff).slice(0, 12))
if (season > old.season) console.log(`Season ${season} is new: run this with --save.`)
else if (faster.length) { console.log(`FASTER in ${faster.length} of ${diff.length} cases: raise TimesSeason, then run this with --save.`); process.exitCode = 1 }
else console.log('Not faster: best times and ghosts can stay.')
