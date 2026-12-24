// The picture of a part on a tile: the model that stands on the trolley, cut out and cropped to its outline.
import * as THREE from 'three'
import type { CarDef, Part, UpgradeSlot } from '../../shared/types'
import { partArt } from '../art/parts'
import { h } from '../dom'
import { cutout, queued } from './cutout'
import { loadPart, modelOf, partMaterial, type PartMaterial } from './partModel'

const SIZE = 320                    // longest side in pixels
const cache = new Map<string, Promise<string>>(), done = new Map<string, string>()
let mat: PartMaterial | null = null

async function render(file: string, name: string, grade: number): Promise<string> {
    const m = await loadPart(file, name), g = new THREE.Group(), camera = new THREE.PerspectiveCamera(16, 1, .1, 20)
    mat ??= partMaterial(true)
    mat.grade(grade)
    g.add(new THREE.Mesh(m.still, mat))
    for (const t of m.turning) { const o = new THREE.Mesh(t.geo, mat); o.position.copy(t.at); g.add(o) }
    g.rotation.y = m.yaw
    g.updateMatrixWorld(true)
    const c = m.box.getCenter(new THREE.Vector3()), yaw = Math.PI - .5, pitch = .24, d = 5
    camera.position.set(Math.sin(yaw) * Math.cos(pitch) * d, c.y + Math.sin(pitch) * d, Math.cos(yaw) * Math.cos(pitch) * d)
    camera.lookAt(0, c.y, 0)
    camera.updateMatrixWorld()
    // where its outline lies in the picture, so nothing is wasted on air
    const lo = new THREE.Vector2(9, 9), hi = new THREE.Vector2(-9, -9), v = new THREE.Vector3(), toView = new THREE.Matrix4()
    for (const o of g.children as THREE.Mesh[]) {
        toView.multiplyMatrices(camera.matrixWorldInverse, o.matrixWorld).premultiply(camera.projectionMatrix)
        const p = o.geometry.attributes.position
        for (let i = 0; i < p.count; i += 3) { v.fromBufferAttribute(p, i).applyMatrix4(toView); lo.min(v as unknown as THREE.Vector2); hi.max(v as unknown as THREE.Vector2) }
    }
    const pad = .02 * Math.max(hi.x - lo.x, hi.y - lo.y)
    lo.subScalar(pad); hi.addScalar(pad)
    const k = SIZE / Math.max(hi.x - lo.x, hi.y - lo.y), w = Math.round((hi.x - lo.x) * k), hh = Math.round((hi.y - lo.y) * k)
    camera.setViewOffset(2 * k, 2 * k, (lo.x + 1) * k, (1 - hi.y) * k, w, hh)
    try { return await cutout(g, camera, w, hh) } finally { m.dispose() }
}

/** An element that fills its box with a picture of this part, as it looks on this car. */
export function partPic(slot: UpgradeSlot, part: Pick<Part, 'kind' | 'grade'>, car: CarDef): HTMLElement {
    const [file, name] = modelOf(slot, part, { id: car.id, body: car.visual.body }), key = `${file} ${name}`
    const el = h('span.part-pic', { style: { display: 'grid', width: '100%', height: '100%', 'min-width': '0', 'min-height': '0' } })
    const show = (src: string) => el.replaceChildren(h('img', { src, alt: '', draggable: 'false', style: { width: '100%', height: '100%', 'object-fit': 'contain', 'min-width': '0', 'min-height': '0' } }))
    const ready = done.get(key)
    if (ready) { show(ready); return el }
    let job = cache.get(key)
    if (!job) {
        cache.set(key, job = queued(() => render(file, name, part.grade)))
        job.then(url => done.set(key, url), e => { console.warn('part picture failed', key, e); cache.delete(key) })
    }
    job.then(show, () => { el.innerHTML = partArt(slot, part.kind) })
    return el
}
