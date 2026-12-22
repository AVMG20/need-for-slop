// A keyboard player as a stand-in for a human: keys are only down or up, it looks 15 times a second and reacts 0.18 s
// late, brakes by eye, drifts tight corners with the handbrake and uses nitro on straights. Runs through the game's own
// key shaping (input.ts). bun tools/drive/keyboard.ts [seeds=8] [track]
const listeners: Record<string, ((e: any) => void)[]> = {}
;(globalThis as any).window = { addEventListener: (t: string, f: any) => (listeners[t] ??= []).push(f), removeEventListener() {} }
Object.defineProperty(globalThis, 'navigator', { value: { getGamepads: () => [] }, configurable: true })
import { TRACKS } from '../../web/src/shared/world'
import type { CarDef, RacerSpec } from '../../web/src/shared/types'
import { InputManager } from '../../web/src/race/input'
import { getTrack } from '../../web/src/race/track'
import { RaceSim } from '../../web/src/race/sim'
import { catalog, f1, statsAt } from './lib'
const seeds = +(process.argv[2] ?? 8), cat = await catalog(), cars = cat.cars.filter(c => !c.comingSoon)
const spec = (id: string, power: number, grid: number, pick: number, skill?: number): RacerSpec => {
    const fit = cars.filter(c => power >= c.basePR - 8 && power <= c.maxPR + 8), c: CarDef = fit[pick % fit.length]
    return { id, name: id, isAI: skill !== undefined, grid, skill, car: { carId: c.id, visual: c.visual, cosmetics: c.defaultCosmetics, stats: statsAt(c, Math.max(0, Math.min(1, (power - c.basePR) / (c.maxPR - c.basePR)))), pr: power } }
}
const only = process.argv[3], rows: any[] = []
for (const t of cat.tracks.filter(t => !t.comingSoon && (!only || t.id === only))) for (const power of [t.minPR, Math.min(490, t.minPR + 90)]) {
    const track = getTrack(TRACKS.find(x => x.id === t.id)!), a = { win: 0, pod: 0, place: 0, hits: 0, hard: 0, drift: 0, style: 0, n2o: 0, s: 0, gap: 0, dmg: 0, wrong: 0 }
    for (let seed = 1; seed <= seeds; seed++) {
        const skill = 0.55 + 0.35 * (power - 100) / 400
        const sim = new RaceSim({ raceId: 'x', trackId: t.id, laps: t.laps, power, mode: 'solo', time: 'day', heat: 0, seed, you: spec('me', power, 7, seed), remotes: [], opponents: Array.from({ length: 7 }, (_, i) => spec('ai-' + (i + 1), power, i, seed + i, skill)) }, track, { host: true, playerId: 'me' })
        const v = sim.player.veh, im = new InputManager(), down = new Set<string>(), queue: [number, Set<string>][] = []
        const press = (want: Set<string>) => {
            for (const c of down) if (!want.has(c)) { listeners.keyup.at(-1)!({ code: c }); down.delete(c) }
            for (const c of want) if (!down.has(c)) { listeners.keydown.at(-1)!({ code: c, preventDefault() {} }); down.add(c) }
        }
        let frame = 0, hb = 0, wasNitro = false
        sim.go()
        while (!sim.player.finished && sim.raceMs < 9e5) {
            if (frame % 4 === 0) {
                // look: where does the road go, and is somebody in the way?
                const want = new Set<string>(), u = v.speed, i = v.proj.idx, near = sim.racers.filter(r => r !== sim.player && r.veh.raceDist > v.raceDist && r.veh.raceDist - v.raceDist < 16)
                const look = 7 + u * 0.62, k = track.curvatureAt(v.mainS + look * 1.2)
                let lat = -Math.max(-1, Math.min(1, k * 45)) * (track.halfWidthAt(v.mainS) - 2.6)      // the inside of the bend
                for (const r of near) if (Math.abs(r.veh.pathLat - v.pathLat) < 2.2) lat = r.veh.pathLat + (r.veh.pathLat > 0 ? -3.2 : 3.2)
                // like anybody who has driven for five minutes it steers for where the car will be when the key arrives
                const T = 0.2, turn = v.yawRate * T, c = Math.cos(turn), n = Math.sin(turn), wx = u > 5 ? v.vel.x / u : v.forwardX, wz = u > 5 ? v.vel.z / u : v.forwardZ
                const vx = wx * c + wz * n, vz = wz * c - wx * n
                const p = track.pointAt(v.mainS + look + u * T, lat), dx = p.x - v.pos.x - v.vel.x * T, dz = p.z - v.pos.z - v.vel.z * T
                const err = Math.atan2(-dx * vz + dz * vx, dx * vx + dz * vz)          // + = target is to the right of where we go
                const bend = track.maxCurvAhead(v.mainS + 4, 10 + u * u / 26), safe = Math.sqrt(v.tune.latG * 0.86 / Math.max(bend, 1e-4))
                if (Math.abs(err) > (v.drifting ? 0.03 : 0.045 + 0.02 * Math.random())) want.add(err > 0 ? 'KeyD' : 'KeyA')
                if (u > safe + 3) want.add('KeyS'); else if (u < safe + 1) want.add('KeyW')
                if (!process.env.NODRIFT && hb <= 0 && !v.drifting && Math.abs(track.curvatureAt(v.mainS + 6)) > 1 / 60 && u > 16 && u < safe + 4 && Math.abs(err) > 0.12) hb = 4
                if (hb-- > 0) { want.add('Space'); want.add('KeyW') }
                if (v.nitro > (wasNitro ? 0.03 : 0.5) && track.maxCurvAhead(v.mainS, 70 + u) < 0.006 && u > 12) { want.add('ShiftLeft'); wasNitro = true } else wasNitro = false
                queue.push([sim.time + 0.18, want]); void i
            }
            while (queue.length && queue[0][0] <= sim.time) press(queue.shift()![1])
            const inp = im.read(1 / 60, v.kmh, v.slide).car
            sim.step(inp); sim.step(inp); frame++
            for (const e of sim.events) if (e.type === 'car' && e.racer === sim.player) {
                if (e.e.type === 'impact' && e.e.wall) { a.hits++; if (e.e.speed > 7) a.hard++ }
                if (e.e.type === 'driftEnd' && e.e.time > 0.6) a.drift++
                if (e.e.type === 'nitroStart') a.n2o++
            }
            sim.events.length = 0
        }
        const place = sim.ranking().indexOf(sim.player) + 1
        a.gap += place === 1 ? v.raceDist - Math.max(...sim.racers.filter(r => r !== sim.player).map(r => r.veh.raceDist)) : 0; a.place += place; a.win += place === 1 ? 1 : 0; a.pod += place <= 3 ? 1 : 0; a.style += sim.style.result(v).score; a.s += sim.raceMs / 1000; a.dmg += v.overallDamage
    }
    const m = (x: number, d = 1) => f1(x / seeds, d)
    rows.push({ track: t.id, power, time: m(a.s), wins: `${a.win}/${seeds}`, podium: `${a.pod}/${seeds}`, place: m(a.place), 'lead (m)': f1(a.gap / Math.max(1, a.win), 0), 'wall touches': m(a.hits), 'hard hits': m(a.hard), drifts: m(a.drift), nitro: m(a.n2o), damage: m(a.dmg * 100, 0) + '%', style: m(a.style, 0) })
}
console.table(rows)
