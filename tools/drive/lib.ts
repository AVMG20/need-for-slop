// Shared by the headless driving scripts: the cars of the running server's catalog at any upgrade stage, and a car park
// (a huge flat field) to measure on. Run with bun; needs the dev server on :8080 for the catalog.
import type { Catalog, CarDef, CarStats, CarVisual } from '../../web/src/shared/types'
import { applyRound } from '../../web/src/shared/rounds'
import { Track } from '../../web/src/race/track'
import { Vehicle, STEP, NO_INPUT, type CarInput } from '../../web/src/race/vehicle'

/** ROUND=1 for the tracks as they are after a prestige. */
export async function catalog(): Promise<Catalog> { const c = await (await fetch((process.env.API ?? 'http://localhost:8080') + '/api/catalog')).json(); applyRound(c, +(process.env.ROUND ?? 0)); return c }
export async function cars(): Promise<CarDef[]> { return (await catalog()).cars.filter(c => !c.comingSoon) }

export function statsAt(c: CarDef, t: number): CarStats {
    const a = c.stockStats, b = c.maxStats
    const out: any = { drive: a.drive }
    for (const k of Object.keys(a) as (keyof CarStats)[]) if (k !== 'drive') out[k] = (a[k] as number) + ((b[k] as number) - (a[k] as number)) * t
    return out
}

export function dims(v: CarVisual) {
    return { length: v.length, width: v.width, height: v.height, wheelbase: v.wheelbase, trackWidth: v.width * 0.84, wheelRadius: v.wheelRadius }
}

export function field(): Track {
    return new Track({ id: 'field', theme: 'airport', closed: false, width: 3000, points: [[0, 0], [0, -4000], [0, -8000]], edge: 'wall', timeOfDay: 'day', day: 'noon', color: '#fff', wet: false, wetNight: false, pin: [0, 0] } as any)
}

export function fresh(c: CarDef, stage: number, track: Track, kmh = 0): Vehicle {
    const v = new Vehicle('t', statsAt(c, stage), dims(c.visual))
    v.placeAt(track, 200, 0, 0)
    v.frozen = false
    v.vel.set(v.forwardX * kmh / 3.6, 0, v.forwardZ * kmh / 3.6)
    v.gear = v.tune.gearFor(kmh / 3.6) + 1
    return v
}

/** Steps until `until` returns true or `max` seconds pass; returns the time. */
export function drive(v: Vehicle, track: Track, input: (t: number, v: Vehicle) => Partial<CarInput>, until: (t: number, v: Vehicle) => boolean, max = 60): number {
    let t = 0
    while (t < max) {
        v.events.length = 0
        v.step({ ...NO_INPUT, ...input(t, v) }, track, STEP)
        t += STEP
        if (until(t, v)) return t
    }
    return NaN
}
export const f1 = (x: number, d = 1) => Number.isFinite(x) ? x.toFixed(d) : '-'
