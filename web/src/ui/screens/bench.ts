// The layout garage and dealership share: car name top left, details right, everything to pick from in the dock below.
import type { CarDef } from '../../shared/types'
import { h, rem, type Child } from '../dom'
import { art, pr } from '../kit'
import { classBadge } from '../art/posters'
import { TIER_NAMES } from '../state'
import { CarView } from '../stage/carView'
import { stage } from '../stage/stage'

const views = new Map<string, CarView>()
export function carView(place: 'garage' | 'showroom'): CarView {
    let v = views.get(place)
    if (!v) views.set(place, v = new CarView(place))
    return v
}
export const dropCarViews = (): void => { views.clear() }

export function carTitle(c: CarDef, prNow: number, extra?: Child): HTMLElement {
    return h('div.car-title',
        h('div.car-class', art(classBadge(c.tier)), h('span', c.maker)),
        h('h1.d2', h('span', c.name)),
        h('div.car-tags', pr(prNow), extra))
}

/** Tell the stage which part of the screen the car may use. */
export function benchInsets(side: HTMLElement, dock: HTMLElement): void {
    stage().setInsets({ top: 7 * rem(), right: side.offsetWidth, bottom: dock.offsetHeight })
}
export const className = (c: CarDef): string => TIER_NAMES[c.tier]
