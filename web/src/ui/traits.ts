// What a car is good and bad at, in plain words. Every car is measured against the cars of about the same power, so a slow
// car can still be a corner car.
import type { CarDef, CarStats } from '../shared/types'
import type { IconName } from './art/icons'
import { catalog } from './state'

type Skill = 'speed' | 'launch' | 'corners' | 'brakes' | 'drift'
const SKILLS: Record<Skill, { weight: number, of: (s: CarStats) => number, icon: IconName, name: string, good: string, bad: string }> = {
    speed: { weight: 1, of: s => s.topSpeed, icon: 'speed', name: 'Top speed', good: 'Flies on the straight', bad: 'runs out of top speed' },
    launch: { weight: 1, of: s => -Math.log(s.accel), icon: 'bolt', name: 'Launch', good: 'First off the line', bad: 'slow off the line' },
    corners: { weight: 1, of: s => s.handling * .5 + s.grip * .5, icon: 'corner', name: 'Corners', good: 'Sticks to the road in corners', bad: 'runs wide in corners' },
    brakes: { weight: .75, of: s => s.braking, icon: 'brake', name: 'Brakes', good: 'Brakes later than anybody', bad: 'needs room to stop' },
    drift: { weight: .9, of: s => s.driftiness, icon: 'drift', name: 'Drift', good: 'Happiest sideways', bad: 'hates going sideways' },
}
export interface Trait { icon: IconName, name: string, line: string }
let cached: Map<string, Trait> | null = null

export function trait(c: CarDef): Trait {
    cached ??= new Map(catalog().cars.map(x => [x.id, measure(x)]))
    return cached.get(c.id)!
}

function measure(c: CarDef): Trait {
    const near = catalog().cars.filter(x => !x.comingSoon || x === c).sort((a, b) => Math.abs(a.basePR - c.basePR) - Math.abs(b.basePR - c.basePR)).slice(0, 9)
    const score = (Object.keys(SKILLS) as Skill[]).map(k => {
        // how far it is off the line through its neighbours: more power makes everything better
        const xs = near.map(n => n.basePR), ys = near.map(n => SKILLS[k].of(n.stockStats)), mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length
        const mx = mean(xs), my = mean(ys), slope = xs.reduce((s, x, i) => s + (x - mx) * (ys[i] - my), 0) / Math.max(1, xs.reduce((s, x) => s + (x - mx) ** 2, 0))
        const off = (n: number, y: number) => y - my - slope * (n - mx), spread = Math.sqrt(mean(xs.map((x, i) => off(x, ys[i]) ** 2))) || 1
        return { k, z: off(c.basePR, SKILLS[k].of(c.stockStats)) / spread * SKILLS[k].weight }
    }).sort((a, b) => b.z - a.z)
    // "slow" is only said of cars that are: not of one of the five quickest in the game
    const rank = (k: Skill) => catalog().cars.filter(x => SKILLS[k].of(x.stockStats) > SKILLS[k].of(c.stockStats)).length
    const best = score[0], worst = score[score.length - 1], s = SKILLS[best.k], w = SKILLS[worst.k], weak = rank(worst.k) >= 5
    if (best.z < .7) return { icon: 'check', name: 'All-round', line: weak && worst.z < -.9 ? `Good at most things, but ${w.bad}.` : rank('speed') < 5 ? 'The best of everything.' : 'Does a bit of everything.' }
    return { icon: s.icon, name: s.name, line: weak && worst.z < -.7 ? `${s.good}, but ${w.bad}.` : `${s.good}.` }
}
