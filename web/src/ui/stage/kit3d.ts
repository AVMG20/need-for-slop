// Small models from simple solids, merged into one geometry with a colour per part.
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

export class Kit3D {
    private g: THREE.BufferGeometry[] = []
    /** Applied to everything added after it. */
    at = new THREE.Matrix4()
    add(geo: THREE.BufferGeometry, hex: THREE.ColorRepresentation): this {
        const g = geo.index ? geo.toNonIndexed() : geo, c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3)
        for (let i = 0; i < n; i++) c.toArray(a, i * 3)
        g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv')
        this.g.push(g.applyMatrix4(this.at))
        return this
    }
    /** x, z = centre, y = underside */
    box(x: number, y: number, z: number, w: number, h: number, d: number, hex: THREE.ColorRepresentation, tilt = 0): this { return this.add(new THREE.BoxGeometry(w, h, d).rotateZ(tilt).translate(x, y + h / 2, z), hex) }
    cyl(x: number, y: number, z: number, r0: number, r1: number, h: number, hex: THREE.ColorRepresentation, n = 12): this { return this.add(new THREE.CylinderGeometry(r1, r0, h, n).translate(x, y + h / 2, z), hex) }
    /** a cylinder lying along x or z, centred */
    rod(x: number, y: number, z: number, r: number, len: number, axis: 'x' | 'z', hex: THREE.ColorRepresentation, r2 = r, n = 20): this {
        const g = new THREE.CylinderGeometry(r2, r, len, n)
        return this.add((axis === 'x' ? g.rotateZ(-Math.PI / 2) : g.rotateX(Math.PI / 2)).translate(x, y, z), hex)
    }
    dome(x: number, y: number, z: number, r: number, hex: THREE.ColorRepresentation): this { return this.add(new THREE.SphereGeometry(r, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2).translate(x, y, z), hex) }
    done(): THREE.BufferGeometry { return mergeGeometries(this.g)! }
}
