// Cars of Need for Slop: player and AI cars, police, parked cars and the garage set. OWNER: cars.
// Models are built by tools/blender/cars and drawn with one shader (paint.ts); see model.ts for what a car can do.
import type { CarVisual, Cosmetics } from '../../shared/types'
import { FALLBACK, hasCar, loadFile } from './assets'
import { Car, type RaceCarModel } from './model'
import { newPoliceCar, policeFile, type PoliceCar, type PoliceKind } from './police'
import { WHEELS } from './wheels'

export type { CarModel, CarPanel, DamageZone, PanelId, RaceCarModel } from './model'
export type { PoliceCar, PoliceKind } from './police'
export { parkedCars, type ParkedCarSource } from './parked'
export { createGarage, type GarageSet, type GarageShot, type GarageView } from './garage'

const fileFor = (carId: string) => hasCar(carId) ? carId : FALLBACK

/** Loads everything the given catalog cars need, cached. A grid (more than one car) brings the police along unless told otherwise. */
export async function preloadCars(carIds: string[], opts: { police?: boolean } = {}): Promise<void> {
    const police = opts.police ?? carIds.length > 1
    const files = new Set([WHEELS, ...carIds.map(fileFor), ...(police ? [policeFile('patrol'), policeFile('interceptor')] : [])])
    await Promise.all([...files].map(loadFile))
}

/** Sync after `preloadCars`. The size comes from the model itself (`dims`); `visual` is accepted for the contract. */
export function buildCar(carId: string, _visual: CarVisual, cosmetics: Cosmetics): RaceCarModel {
    return new Car({ file: fileFor(carId) }, cosmetics)
}

/** Sync after `preloadCars([], { police: true })`. */
export function buildPoliceCar(kind: PoliceKind): PoliceCar { return newPoliceCar(kind) }
