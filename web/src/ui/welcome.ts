// First launch: your car on the grid, one sentence, one button. The first race is a click away.
import { h, svg } from './dom'
import { wordmarkBig } from './art/logo'
import { icon } from './art/icons'
import { go, screen } from './nav'
import { activeCar, carDef, fairPower, me, suggestedTrack } from './state'
import { startSolo } from './raceFlow'
import { gridView } from './stage/gridView'
import { stage } from './stage/stage'

export async function welcome(): Promise<void> {
    const car = activeCar(), def = carDef(car.carId)!, t = suggestedTrack(), view = gridView()
    const btn = h('button.btn.lg.hot', { 'data-first': true, onclick: async () => { await startSolo(t.id, fairPower(t), 'day', btn); if (screen()) el.remove() } }, icon('flag'), 'Start your first race')
    const el = h('section.welcome',
        h('div.w-logo', svg(wordmarkBig())),
        h('div.w-text',
            h('h1.d1', `Welcome to Solara Bay, ${me().player.name}`),
            h('p.t1', `This ${def.name} is yours. It is slow, it rattles, and it is all you need: win races, earn cash, and build it into something fast.`),
            h('div.w-actions', btn, h('button.btn.lg.soft', { onclick: () => { el.remove(); void go('map', {}, true) } }, icon('map'), 'Look around'))))
    document.getElementById('app')!.append(el)
    await view.setCars([{ carId: def.id, visual: def.visual, cosmetics: car.cosmetics }], 'day')
    view.podium()
    stage().show(view)
    stage().setInsets({ left: stage().width * .42 }, true)
    btn.focus({ preventScroll: true })
}
