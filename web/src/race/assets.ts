// The other owners' parts of a race in one place: the world around the track and the car models.
import type * as THREE from 'three'
import type { RaceSetup, RacerSpec } from '../shared/types'
import { buildCar, buildPoliceCar, preloadCars, type PoliceCar, type RaceCarModel } from './cars'
import type { Pipeline } from './look'
import type { CopKind } from './police'
import type { Track } from './track'
import { buildWorld, type WorldView } from './world'

export type { PanelId, PoliceCar, RaceCarModel } from './cars'
export type { WorldView } from './world'

export function carModel(spec: RacerSpec): RaceCarModel { return buildCar(spec.car.carId, spec.car.visual, spec.car.cosmetics) }
export function policeModel(kind: CopKind): PoliceCar { return buildPoliceCar(kind) }

export async function loadWorld(scene: THREE.Scene, pipe: Pipeline, track: Track, setup: RaceSetup, quality: 'low' | 'high'): Promise<WorldView> {
    return buildWorld(scene, pipe.renderer, track, { quality, seed: setup.seed, time: setup.time ?? 'day' })
}

export async function preload(setup: RaceSetup, more: string[] = []): Promise<void> {
    await preloadCars([...[setup.you, ...setup.opponents, ...setup.remotes].map(r => r.car.carId), ...more], { police: (setup.heat ?? 0) > 0 })
}
