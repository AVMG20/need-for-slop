// The part you are about to buy, on a trolley in front of the car. Better grades have more colour, and the two kinds of a slot
// have their own shape.
import * as THREE from 'three'
import type { UpgradeSlot } from '../../shared/types'
import { toonMaterial } from '../../race/look'
import { GRADE_COLOR } from '../art/parts'
import { Kit3D } from './kit3d'

const STEEL = '#b4bcc4', DARK = '#3b424d', BLACK = '#23272e'
export const ON_TROLLEY = new Set<string>(['engine', 'turbo', 'transmission', 'nitro'])
export const TROLLEY_H = .72

function trolley(): THREE.BufferGeometry {
    const k = new Kit3D().box(0, TROLLEY_H - .05, 0, 1.15, .05, .72, '#d8402a').box(0, .2, 0, 1.05, .04, .62, '#d8402a')
    for (const x of [-.52, .52]) for (const z of [-.3, .3]) k.box(x, .1, z, .05, .6, .05, DARK).rod(x, .06, z, .06, .04, 'x', BLACK)
    return k.done()
}

const MODEL: Record<string, (a: string, kind: string) => THREE.BufferGeometry> = {
    engine(a, kind) {
        const k = new Kit3D().box(0, 0, 0, .5, .1, .56, DARK).box(0, .1, 0, .4, .24, .66, STEEL)
        for (const s of [-1, 1]) {
            k.at = new THREE.Matrix4().makeRotationZ(-s * .62).setPosition(s * .13, .24, 0)
            k.box(0, 0, 0, .24, .2, .64, STEEL).box(0, .2, 0, .2, .07, .6, a)
            for (let i = 0; i < 4; i++) k.cyl(0, .27, -.225 + i * .15, .022, .022, .035, BLACK)
            k.at = new THREE.Matrix4()
            for (let i = 0; i < 4; i++) k.rod(s * .34, .2 - Math.abs(i - 1.5) * .012, -.225 + i * .15, .03, .16, 'x', '#c98a5a')
            k.rod(s * .42, .17, 0, .04, .6, 'z', '#b87446')
        }
        k.box(0, .4, 0, .16, .08, .5, DARK)
        // a blower with a scoop on the big one, a bare plastic cover on the light one, four trumpets otherwise
        if (kind === 'big') k.box(0, .48, 0, .26, .16, .44, STEEL).box(0, .64, -.02, .3, .13, .3, a).box(0, .665, -.175, .25, .08, .02, BLACK).rod(0, .56, -.27, .07, .06, 'z', DARK)
        else if (kind === 'light') k.box(0, .47, 0, .34, .05, .5, a).box(0, .52, 0, .2, .02, .36, BLACK)
        else for (let i = 0; i < 4; i++) k.cyl(0, .48, -.18 + i * .12, .045, .055, .09, a, 14)
        k.rod(0, .16, -.37, .12, .05, 'z', DARK).rod(.14, .34, -.37, .07, .05, 'z', a).rod(-.14, .34, -.37, .07, .05, 'z', DARK)
        return k.done()
    },
    turbo(a) {
        const k = new Kit3D()
        k.add(new THREE.TorusGeometry(.2, .1, 14, 30).translate(0, .32, .12), STEEL).rod(.18, .5, .12, .085, .34, 'x', STEEL).rod(.36, .5, .12, .11, .04, 'x', a)
        k.rod(0, .32, .02, .19, .06, 'z', a, .12).rod(0, .32, -.08, .1, .22, 'z', DARK)
        k.add(new THREE.TorusGeometry(.16, .095, 14, 30).translate(0, .32, -.24), '#a86a48').rod(-.16, .18, -.24, .07, .26, 'x', '#a86a48')
        k.rod(0, .32, .25, .13, .1, 'z', a, .16)
        for (let i = 0; i < 9; i++) { const b = i * Math.PI * 2 / 9; k.add(new THREE.BoxGeometry(.02, .1, .05).rotateZ(b + .5).translate(Math.sin(-b) * .06, .32 + Math.cos(b) * .06, .3), '#eef1f3') }
        return k.box(0, 0, 0, .34, .08, .34, DARK).done()
    },
    transmission(a) {
        const k = new Kit3D().rod(0, .27, -.32, .27, .16, 'z', STEEL, .22).rod(0, .27, -.06, .22, .36, 'z', STEEL, .17).rod(0, .25, .27, .15, .3, 'z', DARK, .11).rod(0, .25, .46, .06, .12, 'z', STEEL).rod(0, .25, .52, .1, .03, 'z', a)
        for (let i = 0; i < 6; i++) k.box(0, .04, -.2 + i * .09, .44 - i * .02, .03, .025, DARK)
        for (let i = 0; i < 8; i++) { const b = i * Math.PI / 4; k.rod(Math.cos(b) * .235, .27 + Math.sin(b) * .235, -.42, .022, .04, 'z', a) }
        return k.box(0, .4, .16, .12, .06, .16, a).add(new THREE.CylinderGeometry(.014, .018, .26, 10).rotateX(.25).translate(0, .58, .2), STEEL).add(new THREE.SphereGeometry(.05, 16, 12).translate(0, .72, .235), a).box(0, 0, 0, .3, .05, .5, DARK).done()
    },
    nitro(a, kind) {
        const k = new Kit3D()
        if (kind === 'shot') return k.cyl(0, .03, 0, .23, .23, .42, a, 28).add(new THREE.SphereGeometry(.23, 28, 12, 0, 7, 0, Math.PI / 2).translate(0, .45, 0), a).cyl(0, .16, 0, .234, .234, .18, '#f6f3ec', 28).cyl(0, .66, 0, .07, .06, .08, STEEL).box(0, .73, 0, .26, .045, .07, BLACK).rod(.2, .7, 0, .025, .2, 'x', '#c98a5a').box(0, 0, 0, .56, .05, .5, DARK).done()
        for (const x of [-.18, .18]) k.cyl(x, .03, 0, .145, .145, .5, a, 24).add(new THREE.SphereGeometry(.145, 24, 10, 0, 7, 0, Math.PI / 2).translate(x, .53, 0), a).cyl(x, .2, 0, .148, .148, .16, '#f6f3ec', 24).cyl(x, .67, 0, .045, .04, .07, STEEL).box(x, .73, 0, .15, .035, .05, BLACK)
        return k.rod(0, .77, 0, .018, .4, 'x', '#c98a5a').box(0, 0, 0, .74, .05, .36, DARK).box(0, .34, .15, .74, .05, .02, DARK).done()
    },
}

/** Width, height and length of the kinds that share a shape. */
const SIZE: Record<string, [number, number, number]> = { light: [.86, .86, .8], big: [1.1, 1.05, 1.08], quick: [.74, .74, .74], giant: [1.24, 1.24, 1.24], short: [1.08, 1.05, .76], long: [.95, .95, 1.22], burn: [.92, 1.2, .92] }

export class PartProp {
    readonly group = new THREE.Group()
    private mat = toonMaterial({ vertexColors: true, hero: true, gloss: .5, glossSize: .5, rim: .3, soft: .04 })
    private part = new THREE.Mesh(new THREE.BufferGeometry(), this.mat)
    private key = ''
    private drop = 1
    constructor() {
        const t = new THREE.Mesh(trolley(), this.mat)
        this.part.position.y = TROLLEY_H
        this.part.scale.setScalar(1.12)
        for (const m of [t, this.part]) { m.castShadow = m.receiveShadow = true; this.group.add(m) }
        this.group.visible = false
    }
    /** Show this part of a slot, or nothing. */
    show(slot: string | null, kind: string, grade: number): void {
        const on = !!slot && ON_TROLLEY.has(slot)
        this.group.visible = on
        const key = on ? slot + kind + grade : ''
        if (key === this.key) return
        this.key = key
        if (!on) return
        this.part.geometry.dispose()
        this.part.geometry = MODEL[slot as UpgradeSlot](GRADE_COLOR[grade], kind)
        const s = SIZE[kind] ?? [1, 1, 1]
        this.part.geometry.scale(s[0], s[1], s[2])
        // show the interesting side: the blades of the turbo, the lever of the gearbox
        if (slot === 'turbo' || slot === 'transmission') this.part.geometry.rotateY(slot === 'turbo' ? Math.PI : Math.PI * .62)
        this.drop = 0
    }
    update(dt: number): void {
        this.drop = Math.min(1, this.drop + dt * 3)
        const u = 1 - this.drop
        this.part.position.y = TROLLEY_H + u * u * .5
        this.part.rotation.y = -.35 + u * u * .8
    }
}
