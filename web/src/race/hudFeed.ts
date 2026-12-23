// Turns the simulation into what the HUD shows.
import type { FinishInfo, HudState } from './hud/state'
import type { RaceSim, Racer } from './sim'
import { clamp } from './track'
import type { CarView } from './carView'
import { ghostColor, type GhostCar } from './ghost'

const kindOf = (r: Racer) => r.cop ? 'police' : r.kind === 'player' ? 'player' : r.spec.isAI ? 'rival' : 'friend'

export function hudState(sim: RaceSim, phase: HudState['phase'], views: Map<Racer, CarView>, bestLapMs: number, ghosts: GhostCar[]): HudState {
    const p = sim.player, v = p.veh, rank = sim.ranking(), t = sim.track, laps = sim.setup.laps
    const pace = Math.max(15, v.speed)
    const racing = phase === 'race' || phase === 'finished'
    const b = sim.roadblock
    const ahead = b ? t.deltaS(v.mainS, b.s) : -1
    return {
        phase, speedKmh: v.kmh, rpm: v.rpm, rpm01: v.rpm01, gear: v.gear,
        nitro: v.nitro, nitroActive: v.nitroActive, slipstream: v.draft, driftDeg: v.drifting ? v.slipAngle * 57.3 : 0,
        launch: racing ? null : { rev: v.rpm01, zone: sim.revZone },
        place: rank.indexOf(p) + 1, total: sim.racers.length,
        lap: clamp(t.closed ? Math.floor(Math.max(0, v.raceDist) / t.length) + 1 : 1, 1, laps), laps,
        raceTimeMs: racing ? (p.finished ? p.finishMs : sim.raceMs) : 0,
        lapTimesMs: p.lapTimes, currentLapMs: phase === 'race' ? sim.raceMs - p.lapStartMs : 0, bestLapMs,
        distanceLeftM: Math.max(0, sim.raceLength - Math.max(0, v.raceDist)), progress: clamp(v.raceDist / sim.raceLength, 0, 1),
        damage: { front: v.damage.front, rear: v.damage.rear, left: v.damage.left, right: v.damage.right, engine: v.damage.engine, tyres: [...v.damage.tyres] },
        cars: sim.all.filter(r => !r.cop || (r.cop.mode !== 'off' && Math.abs(r.veh.raceDist - v.raceDist) < 450)).map(r => ({
            id: r.spec.id, x: r.veh.pos.x, z: r.veh.pos.z, yaw: r.veh.yaw, color: '#' + (views.get(r)?.paint.getHexString() ?? 'ffffff'),
            kind: kindOf(r) as HudState['cars'][number]['kind'], finished: r.finished,
        })).concat(ghosts.map(g => ({ id: g.info.id, x: g.model.group.position.x, z: g.model.group.position.z, yaw: 0, color: ghostColor(g.info), kind: 'ghost', finished: !g.model.group.visible }))),
        ghosts: phase === 'race' && sim.raceMs > 2500 ? ghosts.map(g => ({ name: g.info.mine ? g.info.record ? 'Your record' : 'Your best' : g.info.name, color: ghostColor(g.info), deltaMs: sim.raceMs - g.drive.timeAt(v.raceDist) })) : [],
        standings: rank.map(r => ({
            id: r.spec.id, name: r.spec.name, isPlayer: r === p, finished: r.finished, wrecked: r.veh.wreckT > 0, out: r.out,
            gapMs: r === p ? 0 : r.out ? null : r.finished && p.finished ? r.finishMs - p.finishMs : (v.raceDist - r.veh.raceDist) / pace * 1000,
        })),
        wrongWay: phase === 'race' && v.wrongWayTime > 1,
        combo: sim.style.combo, style: Math.round(sim.style.totals.score),
        police: {
            heat: sim.setup.heat ?? 0, busted: sim.busted, chasing: sim.cops.filter(c => c.cop!.mode === 'chase' && c.cop!.target === p.spec.id).length,
            roadblock: b && ahead > 0 && ahead < 420 ? { distance: ahead, gap: clamp(b.gap / t.hw[t.idxAt(b.s)], -1, 1), spikes: b.spikes } : null,
        },
    }
}

/** The result list: the server's when it is there, else finished cars and the expected order of the rest. */
export function finishInfo(sim: RaceSim, bestLapMs: number, style: number, busted: boolean, server: { id: string, name: string, timeMs: number | null, place: number }[] | null, mp: boolean): FinishInfo {
    const me = sim.player
    const results: FinishInfo['results'] = server
        ? server.map(s => ({ name: s.name, place: s.place, timeMs: s.timeMs, isPlayer: s.id === me.spec.id, out: s.timeMs === null }))
        : sim.estimate().map((e, i) => ({ name: e.r.spec.name, place: i + 1, timeMs: e.finished || (!mp && Number.isFinite(e.ms)) ? Math.round(e.ms) : null, isPlayer: e.r === me, out: e.r.out }))
    return {
        place: results.find(r => r.isPlayer)?.place || sim.ranking().indexOf(me) + 1, total: results.length, timeMs: Math.round(me.finished ? me.finishMs : sim.raceMs), bestLapMs,
        results, pending: !server && mp && sim.racers.some(r => !r.finished && !r.out), busted, style,
    }
}
