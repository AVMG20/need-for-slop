// The menus' only door to the car models.
import type { CarVisual, Cosmetics } from '../../shared/types'
import { buildCar, preloadCars, type CarModel } from '../../race/cars'
import { buildCover } from './cover'

export type { CarModel }
export interface CarSpec { carId: string, visual: CarVisual, cosmetics: Cosmetics, /** not out yet: under its cover */ covered?: boolean }

export async function loadCar(s: CarSpec): Promise<CarModel> {
    if (s.covered) return buildCover(s.visual)
    await preloadCars([s.carId])
    return buildCar(s.carId, s.visual, s.cosmetics)
}
