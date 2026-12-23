// Is every part worth having? Laps alone on every track with each kind of part at Elite against a car of the same grade
// without a character, and a few whole builds. A kind should win somewhere and lose somewhere, and be close to 0 on
// average; if one is best everywhere there is no choice. bun tools/drive/parts.ts [car=hanzo-pip,kitsune-raiden,aurion-phantom]
import { TRACKS } from '../../web/src/shared/world'
import type { CarDef, CarStats, RacerSpec } from '../../web/src/shared/types'
import { getTrack } from '../../web/src/race/track'
import { RaceSim } from '../../web/src/race/sim'
import { NO_INPUT, STEP } from '../../web/src/race/vehicle'
import { catalog, statsAt } from './lib'
import { fitted, type Tilt } from './tilt'

const cat = await catalog(), tracks = cat.tracks.filter(t => !t.comingSoon), only = (process.argv[2] ?? 'hanzo-pip,kitsune-raiden,aurion-phantom').split(',')
let luck = 1
Math.random = () => { luck = (luck * 16807) % 2147483647; return luck / 2147483647 }

export function lap(trackId: string, laps: number, c: CarDef, stats: CarStats): number {
    let best = Infinity
    for (const corner of [0.86, 0.9, 0.94, 0.98]) {
        luck = 1
        const you: RacerSpec = { id: 'me', name: 'me', isAI: false, grid: 0, car: { carId: c.id, visual: c.visual, cosmetics: c.defaultCosmetics, stats, pr: 0 } }
        const sim = new RaceSim({ raceId: 'x', trackId, laps, power: 100, mode: 'solo', time: 'day', heat: 0, seed: 1, you, remotes: [], opponents: [] }, getTrack(TRACKS.find(t => t.id === trackId)!), { host: true, playerId: 'me', autodrive: 1, autopace: { corner, brake: 1 } })
        Object.assign(sim.player.ai!, { char: { nerve: 0.7, calm: 1, show: 0, temper: 0 }, steady: true })
        sim.go()
        while (!sim.player.finished && sim.raceMs < 9e5) {
            sim.step(NO_INPUT); sim.events.length = 0
            const v = sim.player.veh
            if (!v.nitroActive) v.nitro = Math.min(1, v.nitro + 0.06 * STEP)
        }
        best = Math.min(best, sim.raceMs / 1000)
    }
    return best
}
const elite = cat.upgradeSlots.flatMap(s => s.parts.filter(p => p.grade === 4))
const pick = (...kinds: string[]): Tilt[] => cat.upgradeSlots.map(s => s.parts.find(p => p.grade === 4 && kinds.includes(p.kind))!.tilt)
const builds: Record<string, Tilt[]> = {
    ...Object.fromEntries(elite.map(p => [`${p.name}`, [p.tilt]])),
    '= top speed': pick('big', 'giant', 'long', 'hard', 'track', 'ceramic', 'burn'),
    '= launch': pick('big', 'quick', 'short', 'slick', 'track', 'ceramic', 'shot'),
    '= corners': pick('light', 'quick', 'short', 'slick', 'track', 'disc', 'shot'),
    '= drift': pick('big', 'quick', 'long', 'slick', 'drift', 'disc', 'burn'),
    '= old saves': pick('big', 'quick', 'long', 'slick', 'track', 'disc', 'burn'),
}
for (const c of cat.cars.filter(c => only.includes(c.id))) {
    const even = statsAt(c, 1), base = tracks.map(t => lap(t.id, t.laps, c, even))
    console.log(c.name, 'percent faster (+) or slower (-) than an even car')
    console.table(Object.fromEntries(Object.entries(builds).map(([name, tilts]) => {
        const st = fitted(even, tilts), d = tracks.map((t, i) => +((1 - lap(t.id, t.laps, c, st) / base[i]) * 100).toFixed(1))
        return [name, { ...Object.fromEntries(tracks.map((t, i) => [t.id.split('-')[0], d[i]])), average: +(d.reduce((a, b) => a + b) / d.length).toFixed(2), kmh: Math.round(st.topSpeed), to100: +st.accel.toFixed(2) }]
    })))
}
