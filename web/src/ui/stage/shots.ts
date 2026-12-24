// Camera positions around a car. The car stands at the origin and faces -z.
import type { CarVisual, CosmeticSlot, UpgradeSlot } from '../../shared/types'

/** yaw: 0 = behind the car, PI = in front, + = the car's right side; dist in metres at the reference field of view. */
export interface Shot { yaw: number, pitch: number, dist: number, x: number, y: number, z: number }

const PI = Math.PI
/** Where the parts trolley stands, from the middle of the front bumper. */
export const TROLLEY = { x: .75, gap: .95 }
export type ShotName = 'hero' | UpgradeSlot | CosmeticSlot

export function shotFor(name: ShotName, v: CarVisual): Shot {
    const L = v.length, W = v.width, H = v.height, half = L / 2, axle = v.wheelbase / 2, r = v.wheelRadius
    const s = (yaw: number, pitch: number, dist: number, x = 0, y = H * .45, z = 0): Shot => ({ yaw, pitch, dist, x, y, z })
    switch (name) {
        // the part stands on the trolley in front of the car (parts3d.ts), the car right behind it
        case 'engine': case 'turbo': case 'transmission': case 'tires': case 'suspension': case 'brakes': case 'nitro': return s(PI - .5, .2, 2.4, TROLLEY.x, .93, -half - TROLLEY.gap)
        case 'hood': return s(PI - .42, .52, L * .62 + 1.2, 0, H * .52, -half * .62)
        case 'rims': case 'rimColor': return s(PI / 2 + .5, .1, 2.1 + r * 2, W * .4, r * 1.15, -axle)
        case 'nitroColor': return s(.5, .2, L * .6 + 1.3, 0, H * .35, half * .82)
        case 'spoiler': return s(.62, .3, L * .6 + 1.5, 0, H * .62, half * .75)
        case 'kit': return s(PI - .72, .1, L * 1.1 + 1.6, 0, H * .38, -.1)
        case 'tint': return s(PI / 2 + .35, .2, L * .72 + 1.3, 0, H * .66, 0)
        case 'livery': case 'liveryColor': return s(PI - .75, .46, L * 1.25 + 1.9)
        case 'underglow': return s(PI / 2 + .55, .06, L * 1.1 + 1.6, 0, H * .3, 0)
        case 'finish': return s(PI - 1.0, .24, L * 1.1 + 1.7, 0, H * .45, 0)
        default: return s(PI - .68, .15, L * 1.18 + 1.9, 0, H * .42, 0)
    }
}
