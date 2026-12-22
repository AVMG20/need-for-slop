import * as THREE from 'three'

/** Disposes every geometry, material and texture below `root` (skips anything flagged userData.shared). */
export function disposeObject(root: THREE.Object3D) {
    const mats = new Set<THREE.Material>(), geos = new Set<THREE.BufferGeometry>()
    root.traverse(o => {
        if (o.userData.shared) return
        const m = o as THREE.InstancedMesh
        if (m.geometry && !m.geometry.userData.shared) geos.add(m.geometry)
        for (const x of ([] as THREE.Material[]).concat(m.material ?? [])) if (!x.userData.shared) mats.add(x)
        if (m.isInstancedMesh) m.dispose()
    })
    geos.forEach(g => g.dispose())
    mats.forEach(disposeMaterial)
}

export function disposeMaterial(m: THREE.Material) {
    for (const k of Object.keys(m)) {
        const v = (m as unknown as Record<string, unknown>)[k] as THREE.Texture | null
        if (v && (v as THREE.Texture).isTexture && !v.userData?.shared) v.dispose()
    }
    m.dispose()
}
