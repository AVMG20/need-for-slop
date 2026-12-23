// Everything that stands beside the road: buildings, trees, rocks, street furniture, crowds, landmarks and things that move.
import * as THREE from 'three'
import type { LightField } from '../look'
import type { Palette } from '../look/palettes'
import type { TrackIndex } from '../road/trackIndex'
import type { Track } from '../track'
import { parkedCars } from '../cars'
import { loadKit } from './kit'
import { makeKitMaterial } from './material'
import { Placer } from './place'
import { Pool } from './pool'
import { parkedPool } from './town'
import { island } from './island'
import { pinewood } from './pinewood'
import { airfield } from './airfield'
import { DRESS, type Dress } from './tracks'

/** Tracks in files of their own, with the asset groups that only they load. */
const OWN: Record<string, { dress: Dress, kit: string[] }> = {
    'pinewood-trail': { dress: pinewood, kit: ['forest'] },
    'runway-rush': { dress: airfield, kit: ['airfield'] },
    'island-bridge': { dress: island, kit: ['island'] },
}

export interface SceneryCtx {
    root: THREE.Object3D
    track: Track
    index: TrackIndex
    /** rendered ground beside the road */
    heightAt(x: number, z: number): number
    waterY: number | null
    time: 'day' | 'night'
    palette: Palette
    sunDir: THREE.Vector3
    quality: 'low' | 'high'
    seed: number
    lights: LightField
}
export interface SceneryView {
    update(dt: number, camera: THREE.Camera): void
    dispose(): void
    readonly stats: { instances: number, visible: number, tris: number, calls: number }
}

/** View distance of ground clutter is short, so the pool stays small per frame. */
export async function buildScenery(ctx: SceneryCtx): Promise<SceneryView> {
    const own = OWN[ctx.track.geo.id]
    const [kit, mat, cars] = await Promise.all([loadKit(own?.kit), makeKitMaterial(ctx.palette), parkedCars().catch(() => [])])
    mat.uniforms.uDepot.value = { 'foundry-circuit': 25, 'runway-rush': 9 }[ctx.track.geo.id as string] ?? 24
    const pool = new Pool(kit, mat.material, ctx.quality), p = new Placer(ctx, pool)
    parkedPool(p, cars)
    await (own?.dress ?? DRESS[ctx.track.geo.id])?.(p)
    await pool.build()
    pool.group.userData.pool = pool
    ctx.root.add(pool.group)
    let t = 40
    return {
        stats: pool.stats,
        update(dt, camera) {
            t += dt
            for (const f of p.anims) f(t, dt, camera)
            pool.update(camera)
        },
        dispose() { for (const f of p.cleanup) f(); pool.dispose(); mat.dispose() },
    }
}
