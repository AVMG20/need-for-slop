// The dealership: a studio with a dark floor. The car stands on a round plate in front of a curved wall in its class colour, with the
// maker's name painted on it.
import * as THREE from 'three'
import type { Tier } from '../../shared/types'
import { toonMaterial } from '../../race/look'
import { PALETTES, sunVector } from '../../race/look/palettes'
import { createLook } from '../../race/look/scene'
import type { CarModel } from './car'

const WALL: Record<Tier, string> = { starter: '#e9b23c', low: '#3f9a78', mid: '#3f7fc0', high: '#e4532f', legend: '#3a3f4c' }
const R = 11, H = 8.5

export interface Showroom { setCar(m: CarModel | null): void, brand(maker: string, tier: Tier): void, update(dt: number): void }

export function createShowroom(scene: THREE.Scene): Showroom {
    const day = PALETTES.noon
    createLook(scene, { ...day, sun: '#fff4e0', sunI: .8, ambSky: '#dfe4f2', ambGround: '#d8cabb', ambI: .62, grade: { ...day.grade, exposure: 1.04, bloom: .2 } }, sunVector(58, 28), 'high', null, false).state.fog.set(1e6, 1, 0, 0)
    const group = new THREE.Group(), plate = new THREE.Group()
    const floor = new THREE.Mesh(new THREE.CircleGeometry(40, 72).rotateX(-Math.PI / 2), toonMaterial({ color: '#4a5160', ink: 0 }))
    floor.position.y = -.14; floor.receiveShadow = true
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(3.7, 3.8, .14, 72).translate(0, -.07, 0), toonMaterial({ color: '#6d7585' }))
    const ringMat = toonMaterial({ color: '#ff4b1f', ink: 0, polygonOffset: -1 })
    const ring = new THREE.Mesh(new THREE.RingGeometry(3.28, 3.46, 90).rotateX(-Math.PI / 2).translate(0, .004, 0), ringMat)
    for (const m of [disc, ring]) m.receiveShadow = true
    disc.castShadow = true
    plate.add(disc, ring)

    // the wall runs around the back; its texture carries colour, a stripe and the letters
    const cv = document.createElement('canvas'); cv.width = 4096; cv.height = 768
    const g = cv.getContext('2d')!, tex = new THREE.CanvasTexture(cv)
    tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8
    const arc = 3.5, wall = new THREE.Mesh(new THREE.CylinderGeometry(R, R, H, 96, 1, true, 0, arc), toonMaterial({ map: tex, side: THREE.BackSide, ink: 0, lamp: 0 }))
    // seen from inside the canvas would be mirrored; centre it behind the car as the hero shot looks at it
    tex.wrapS = THREE.RepeatWrapping; tex.repeat.x = -1
    wall.position.y = H / 2 - .14
    wall.rotation.y = -.68 - arc / 2
    wall.receiveShadow = true
    group.add(floor, plate, wall)
    scene.add(group)
    scene.background = new THREE.Color('#e7e0d2')

    let key = '', car: CarModel | null = null
    return {
        setCar(m) { if (car) plate.remove(car.group); car = m; if (m) plate.add(m.group) },
        brand(maker, tier) {
            if (key === maker + tier) return
            key = maker + tier
            const c = WALL[tier], w = cv.width, h = cv.height
            g.fillStyle = c; g.fillRect(0, 0, w, h)
            g.fillStyle = '#f6f3ec'; g.fillRect(0, h * .965, w, h * .035)
            // big enough to read over the roof of the car, a little to the right of it
            const text = maker.toUpperCase()
            g.textAlign = 'center'; g.textBaseline = 'alphabetic'
            g.fontStretch = 'extra-condensed'
            let size = 330
            const font = () => { g.font = `800 ${size}px 'Archivo Variable'` }
            font()
            while (g.measureText(text).width > w * .26) { size -= 10; font() }
            g.fillStyle = tier === 'legend' ? '#ffc929' : '#f6f3ec'
            g.fillText(text, w / 2 + 330, h * .875)
            tex.needsUpdate = true
            ringMat.color.set(c)
            scene.background = new THREE.Color(c)
        },
        update() { /* nothing moves on its own */ },
    }
}
