// The one lit material the driving side needs: flat vertex colours, no gloss.
import * as THREE from 'three'
import { toonMaterial } from '../look'

export function dullMaterial(opts: { doubleSide?: boolean, gloss?: number } = {}): THREE.Material {
    return toonMaterial({ vertexColors: true, gloss: opts.gloss ?? 0, side: opts.doubleSide ? THREE.DoubleSide : THREE.FrontSide, name: 'props' })
}
