// Police cars: patrol sedan and interceptor with a light bar.
import type { Cosmetics } from '../../shared/types'
import { Car, type RaceCarModel } from './model'
import { cid } from './paint'

export type PoliceKind = 'patrol' | 'interceptor'
export interface PoliceCar extends RaceCarModel {
    /** Runs the light bar; `t` = seconds. Returns nothing, read `sirenColor` for the light on the road. */
    setSiren(on: boolean, t: number): void
    /** Colour and strength the bar throws on its surroundings right now (r, g, b, 0..1 each). */
    sirenColor: [number, number, number]
}
export const policeFile = (k: PoliceKind) => 'police-' + k

const LOOK: Record<PoliceKind, Partial<Cosmetics>> = {
    patrol: { paint: '#1d3568', rimColor: '#aeb4bc', rims: 0 },
    interceptor: { paint: '#16181f', rimColor: '#2b2e36', rims: 1 },
}

class Cop extends Car implements PoliceCar {
    sirenColor: [number, number, number] = [0, 0, 0]
    constructor(kind: PoliceKind) {
        super({ file: policeFile(kind) }, {
            paint: '#1d3568', finish: 'gloss', rims: 0, rimColor: '#aeb4bc', spoiler: 0, kit: 0, hood: 0, tint: 1, livery: 5, liveryColor: '#f5f4ee', underglow: null, nitroColor: '#4fc3ff', ...LOOK[kind],
        })
    }
    setSiren(on: boolean, t: number): void {
        const e = this.uniforms.uEmi.value
        // red: two quick flashes, then blue: two quick flashes
        const p = (t * 1.9) % 1, flash = (q: number) => q >= 0 && q < 0.5 && (q % 0.2) < 0.13 ? 1 : 0
        const r = on ? flash(p) : 0, b = on ? flash(p - 0.5) : 0
        e[cid.sirenR] = on ? 0.25 + r * 3.6 : 0.1
        e[cid.sirenB] = on ? 0.25 + b * 3.6 : 0.1
        this.sirenColor[0] = r; this.sirenColor[1] = 0.08 * (r + b); this.sirenColor[2] = b
    }
}

export const newPoliceCar = (kind: PoliceKind): PoliceCar => new Cop(kind)
