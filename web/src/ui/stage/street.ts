// The street behind the start grid, made from the same buildings, trees and lamps as the races.
import * as THREE from 'three'
import type { RaceTime } from '../../shared/types'
import { LightField, toonMaterial } from '../../race/look'
import { PALETTES, sunVector } from '../../race/look/palettes'
import { createLook } from '../../race/look/scene'
import { createSky } from '../../race/look/sky'
import { stackBuilding } from '../../race/scenery/buildings'
import { loadKit } from '../../race/scenery/kit'
import { makeKitMaterial } from '../../race/scenery/material'
import { Pool } from '../../race/scenery/pool'
import { settings } from '../settings'
import { Kit3D } from './kit3d'
import { stage } from './stage'

export interface Street { group: THREE.Group, update(t: number, camera: THREE.Camera): void, dispose(): void }

/** `boxes`: where the cars stand. They look towards -z, the start line is at z = -5. */
export async function buildStreet(scene: THREE.Scene, time: RaceTime, boxes: readonly (readonly number[])[]): Promise<Street> {
    const night = time === 'night', q = settings.quality, P = PALETTES[night ? 'night' : 'morning'], sun = night ? sunVector(48, 40) : sunVector(44, 32)
    const [kit, mat] = await Promise.all([loadKit(), makeKitMaterial(P)])
    const lights = new LightField(q, { minX: -60, maxX: 60, minZ: -60, maxZ: 200 }), look = createLook(scene, P, sun, q, lights, false)
    const sky = createSky(stage().pipe.renderer, { palette: P, sunDir: sun, seed: 4, quality: q } as Parameters<typeof createSky>[1])
    const group = new THREE.Group(), pool = new Pool(kit, mat.material, q)
    group.add(sky.mesh, pool.group)

    // ---- ground: asphalt, kerbs, pavement, paint
    const k = new Kit3D().box(0, -.5, 60, 17, .5, 420, '#6b6e7a')
    for (const s of [-1, 1]) k.box(s * 8.65, -.5, 60, .3, .66, 420, '#e6e0d2').box(s * 28.8, -.5, 60, 40, .64, 420, '#cfc7b7')
    for (let i = 0; i < 24; i++) for (let j = 0; j < 2; j++) k.box(-6.9 + i * .6, 0, -5.2 + j * .6, .6, .008, .6, (i + j) % 2 ? '#f6f3ec' : '#2a2e37')
    for (const [x, z] of boxes) { k.box(x, 0, z - 2.75, 3.1, .008, .14, '#f6f3ec'); for (const s of [-1, 1]) k.box(x + s * 1.48, 0, z - 1.9, .14, .008, 1.8, '#f6f3ec') }
    for (let z = 26; z < 220; z += 9) k.box(0, 0, z, .16, .008, 4, '#e9e3d5')
    const ground = new THREE.Mesh(k.done(), toonMaterial({ vertexColors: true, ink: .35, polygonOffset: 1 }))
    ground.receiveShadow = true
    group.add(ground)

    // ---- houses on both sides, towers where the street ends
    const row = (side: -1 | 1, list: [style: string, w: number, h: number][], z: number) => list.forEach(([style, w, h], i) => {
        const seed = (i * .37 + (side > 0 ? .13 : .55)) % 1, ry = -side * Math.PI / 2
        if (kit.has(style)) { const a = kit.get(style)!; pool.put(style, side * (13.6 + a.size.z / 2), .14, z + w / 2, { ry, tint: ['#e8c48c', '#d98f6a', '#e7d9bd'][i % 3], accent: ['#c8372b', '#2b6f5c', '#e0a02c'][i % 3], seed }) }
        else stackBuilding(pool, { style, x: side * 22.4, y: .14, z: z + w / 2, ry, w, d: 17, h, seed })
        z += w + .3
    })
    row(-1, [['balc_b', 21, 15], ['shop_row', 18, 7], ['brick_a', 23, 19], ['cafe', 12, 5], ['balc_a', 24, 20], ['office_a', 26, 26], ['brick_c', 30, 22], ['office_b', 30, 34]], -30)
    row(1, [['brick_b', 17, 16], ['balc_a', 24, 17], ['shop_corner', 16, 6], ['brick_c', 30, 19], ['balc_b', 21, 21], ['office_b', 30, 27], ['brick_a', 23, 24]], -24)
    for (const [style, x, z, h] of [['tower_a', -34, 176, 95], ['tower_b', 4, 214, 120], ['tower_c', 38, 184, 80], ['office_a', -8, 188, 40], ['tower_c', -66, 200, 70]] as const) stackBuilding(pool, { style, x, y: 0, z, ry: Math.PI, w: 27, d: 26, h, seed: Math.abs(x % 7) / 7 })

    // ---- the pavement
    const put = (name: string, x: number, z: number, ry = 0, tint?: string, accent?: string) => pool.put(name, x, .14, z, { ry, tint, accent, seed: Math.abs(Math.sin(x * 3 + z)) })
    for (const s of [-1, 1] as const) {
        const face = -s * Math.PI / 2
        const near = (z: number) => s > 0 && z < 16             // the cameras stand on this corner
        for (let z = -22; z < 170; z += 13) if (!near(z)) { put('tree_street', s * 10.3, z, z); put('tree_grate', s * 10.3, z) }
        for (let z = -16; z < 170; z += 26) {
            if (!near(z)) put('lamp_city', s * 9.1, z, face)
            if (night) lights.addLamps([{ x: s * 6.6, y: 0, z, radius: 12, color: '#ffb566' }])
        }
    }
    if (night) lights.addLamps([{ x: -2, y: 0, z: -2, radius: 11, color: '#ffc58a', intensity: .8 }])
    put('crowd_a', -10.6, 3, Math.PI / 2); put('crowd_b', -10.6, 14, Math.PI / 2); put('crowd_c', 10.8, 8, -Math.PI / 2); put('people_a', 11, 20, -1.2); put('people_c', -11.4, -8.5, 1.9)
    put('bench', -11.8, 24, Math.PI / 2); put('food_truck', 11.6, 31, -Math.PI / 2, '#e8c48c', '#c8372b'); put('bus_stop', -10.8, 37, Math.PI / 2); put('mailbox', -9.4, -14, Math.PI / 2); put('planter', -11.9, 8.5, Math.PI / 2); put('blade_sign', -13.3, 17, Math.PI / 2, undefined, '#c8372b')
    for (const [x, z] of [[-9, -5], [-9, 19], [9, 19]]) put('flag_feather', x, z, .4, undefined, '#ff4b1f')
    for (const z of [30, 52]) put('bunting', 0, z)
    await pool.build()
    scene.add(group)
    return {
        group,
        update(t, camera) { sky.update(t); pool.update(camera) },
        dispose() { scene.remove(group); look.dispose(); sky.dispose(); pool.dispose(); mat.dispose(); lights.dispose() },
    }
}
