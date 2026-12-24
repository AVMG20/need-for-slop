// Cut-out pictures of cars for lists and cards, rendered once per look and cached.
import * as THREE from 'three'
import { h } from '../dom'
import { loadCar, type CarSpec } from './car'
import { cutout, queued } from './cutout'

export { resetCutouts as resetThumbs } from './cutout'

const W = 480, H = 260
const cache = new Map<string, Promise<string>>()

async function render(spec: CarSpec): Promise<string> {
    const car = await loadCar(spec), v = spec.visual, camera = new THREE.PerspectiveCamera(22, W / H, .1, 100)
    car.setLights(0, false)
    const d = v.length * 1.62 + 1.9, yaw = Math.PI - .82, y = v.height * .43
    camera.position.set(Math.sin(yaw) * d, y + d * .17, Math.cos(yaw) * d)
    camera.lookAt(0, y, 0)
    try { return await cutout(car.group, camera, W, H) } finally { car.dispose() }
}

/** An <img> that fills itself in when the picture is ready. */
export function carThumb(spec: CarSpec): HTMLImageElement {
    const img = h<HTMLImageElement>('img.thumb', { alt: '', width: W, height: H, draggable: 'false' })
    const key = spec.covered ? spec.carId + '|cover' : spec.carId + JSON.stringify(spec.cosmetics)
    let job = cache.get(key)
    if (!job) {
        cache.set(key, job = queued(() => render(spec)))
        job.catch(e => { console.warn('thumbnail failed', e); cache.delete(key) })
    }
    job.then(url => { img.src = url; img.classList.add('ready') }, () => {})
    return img
}
