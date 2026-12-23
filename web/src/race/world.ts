// Builds the world of one race: sky, light, road, terrain and water, then lets the scenery fill it. OWNER: look.
import * as THREE from 'three'
import { ROADS, WORLD_HALF } from '../shared/world'
import type { RaceTime } from '../shared/types'
import type { Track } from './track'
import { rng } from './track'
import { disposeObject, LightField, type Quality } from './look'
import { PALETTES, sunVector, type LookId, type Palette } from './look/palettes'
import { createLook } from './look/scene'
import { createSky } from './look/sky'
import { TrackIndex } from './road/trackIndex'
import { breathe, parts } from './road/geo'
import { signAtlas } from './road/signs'
import { buildSurface, roadMaterial } from './road/surface'
import { Boxes, buildBarriers, buildKerbs, buildSidewalks, sidewalkMaterial, Signs } from './road/barriers'
import { Decal, Decals } from './road/decals'
import { buildArch, buildForks, buildRamps, type StartLights } from './road/arch'
import { buildTerrain, readLand } from './road/terrain'
import { buildSea } from './road/water'
import { buildStreams } from './road/stream'
import { buildDecks } from './road/bridge'
import { buildSideRoads, crossings, dressJunctions, findSideRoads, sideWalkStrips } from './road/side'
import { SETTINGS } from './road/settings'
import { buildScenery } from './scenery'

export interface WorldOptions {
    quality: Quality
    seed: number
    time: RaceTime
    /** Previews only: force a palette. */
    look?: LookId
}

export interface WorldView {
    root: THREE.Group
    /** 0 = day .. 1 = night: scale for headlights and other lamps. */
    night: number
    palette: Palette
    sunDir: THREE.Vector3
    /** Reflection environment (also scene.environment). */
    envMap: THREE.Texture
    /** Night lights: add headlights, police bars and so on here. */
    lights: LightField
    /** Rendered ground height beside the road. */
    heightAt(x: number, z: number): number
    /** Colours for tyre smoke and dust that fit the light. */
    smoke: THREE.Color
    dust: THREE.Color
    /** Camera far plane the world needs. */
    farPlane: number
    /** Every frame before pipeline.render. */
    update(dt: number, camera: THREE.Camera): void
    /** Start signal: 0..3 red lamps, 'go' = green, 'off'. */
    setStartLights(state: StartLights): void
    dispose(): void
}

export async function buildWorld(scene: THREE.Scene, renderer: THREE.WebGLRenderer, track: Track, opts: WorldOptions): Promise<WorldView> {
    const set = SETTINGS[track.geo.id] ?? SETTINGS['downtown-dash']
    const { quality, seed } = opts
    const geo = track.geo, accent = geo.color, id: LookId = opts.look ?? (opts.time === 'night' ? 'night' : geo.day)
    const P: Palette = { ...PALETTES[id], ...(id === 'night' ? set.night : id === geo.day ? set.day : {}) }, st = set.road, isNight = P.night > 0.5
    const wet = isNight && geo.wetNight, water = wet ? 1 : isNight ? 0 : set.damp ?? 0
    const rnd = rng(seed * 7919 + 13)
    const signTex = await signAtlas()

    const root = new THREE.Group()
    root.name = 'nr-world'
    const sunDir = sunVector(P.sunElev, P.sunAz + set.sunTurn)
    const lights = new LightField(quality, track.bounds)
    const look = createLook(scene, P, sunDir, quality, lights, water > 0)
    const b = track.bounds, cx = (b.minX + b.maxX) / 2, cz = (b.minZ + b.maxZ) / 2
    const toCity: [number, number] = [-cx, -cz], cd = Math.hypot(...toCity)
    const sky = createSky(renderer, {
        palette: P, sunDir, seed: hash(track.geo.id), quality,
        city: cd > 700 ? [toCity[0] / cd, toCity[1] / cd] : set.skyline ?? null, citySize: cd > 700 ? Math.min(0.11, 130 / cd) : 0.10,
        hills: set.hills, sea: set.sea ?? null,
    })
    root.add(sky.mesh)
    scene.environment = sky.envMap
    scene.environmentIntensity = isNight ? 0.55 : 0.6
    scene.background = null

    // ---- road
    const index = new TrackIndex(track), ps = parts(track)
    await breathe()
    const land = await readLand()
    const runs = findSideRoads(track, index, ROADS), cross = crossings(track, runs)
    for (const r of runs) index.addSide(Array.from(r.x, (x, i) => ({ x, z: r.z[i], y: r.y[i], hw: r.hw[i] + 1, run: r })))
    await breathe()
    const main = new THREE.Mesh(buildSurface(ps[0], index, cross), roadMaterial(st, water, false))
    main.receiveShadow = true
    root.add(main)
    if (ps.length > 1) {
        const m = roadMaterial(st, water, true)
        for (const p of ps.slice(1)) { const o = new THREE.Mesh(buildSurface(p, index), m); o.receiveShadow = true; root.add(o) }
    }
    await breathe()
    const side = buildSideRoads(runs, st.sidewalk)
    if (side) { const o = new THREE.Mesh(side, roadMaterial({ ...st, lanes: 2, kerbs: false, kind: st.kind === 'circuit' ? 'rural' : st.kind, centreStyle: 1 }, 0, true)); o.receiveShadow = true; root.add(o) }
    await breathe()
    for (const o of buildBarriers(ps, st, index, signTex, quality, P.night, rnd)) root.add(o)
    const kerbs = buildKerbs(ps, st); if (kerbs) root.add(kerbs)
    await breathe()
    const walks = buildSidewalks(ps, st, index); if (walks) root.add(walks)
    for (const o of buildDecks(ps, st)) root.add(o)
    const strips = st.sidewalk ? sideWalkStrips(runs, (x, z, m, skip) => index.sideAt(x, z, m, skip) !== null || index.onTrack(x, z, 1)) : null
    if (strips) { const o = new THREE.Mesh(strips, sidewalkMaterial(st)); o.receiveShadow = true; root.add(o) }

    await breathe()
    const signs = new Signs(signTex), boxes = new Boxes(), paint = new Decals(signTex, water)
    const arch = buildArch(track, track.startS, 'start', accent, signs, boxes, true)
    for (const o of arch.objects) root.add(o)
    if (!track.closed) buildArch(track, track.finishS, 'finish', accent, signs, boxes, false)
    buildForks(track, signs, boxes, paint)
    const ramps = buildRamps(ps, accent, boxes); if (ramps) root.add(ramps)
    paintRoad(track, paint, st.line)
    set.paint?.(track, paint)
    dressJunctions(track, runs, cross, st, paint, signs, boxes)
    await breathe()
    root.add(boxes.build())
    const sg = signs.build(P.night); sg.castShadow = false; root.add(sg)
    const dec = paint.build(); if (dec) root.add(dec)

    // ---- ground
    const terrain = await buildTerrain({ index, land, half: WORLD_HALF, sidewalk: st.sidewalk, grid: set.grid, quality, waterY: 0 })
    root.add(...terrain.objects)
    await breathe()
    const sea = buildSea(b, land.height, isNight ? set.nightWater ?? { deep: '#1b3a6e', mid: '#24528a', shallow: '#3a7ba6' } : set.water, P); if (sea) root.add(sea)
    for (const o of buildStreams(b, P)) root.add(o)
    scene.add(root)

    await breathe()
    // ---- scenery
    const scenery = await buildScenery({ root, track, index, heightAt: terrain.heightAt, waterY: 0, time: opts.time, palette: P, sunDir, quality, seed, lights })

    let t = 0
    return {
        root, night: P.night, palette: P, sunDir, envMap: sky.envMap, lights, heightAt: terrain.heightAt,
        smoke: new THREE.Color(P.smoke), dust: new THREE.Color(P.dust), farPlane: 9000,
        update(dt, camera) { t += dt; sky.update(t); scenery.update(dt, camera) },
        setStartLights: s => arch.setLights(s),
        dispose() {
            scenery.dispose()
            scene.remove(root)
            root.remove(sky.mesh)
            disposeObject(root)
            sky.dispose(); look.dispose(); lights.dispose()
            if (scene.environment === sky.envMap) scene.environment = null
        },
    }
}

/** Start grid, start and finish line, turn arrows before junction-like corners, crosswalks in town. */
function paintRoad(t: Track, d: Decals, white: string) {
    const line = (s: number) => { const hw = t.halfWidthAt(s); d.add(t, Decal.Checker, s - 1.65, s + 1.65, -hw, hw, white) }
    line(t.startS)
    if (!t.closed) line(t.finishS)
    for (let k = 0; k < 8; k++) {
        const { s, lat } = t.gridSlot(k)
        d.add(t, Decal.Grid, s - 2.4, s + 2.6, lat - 1.35, lat + 1.35, white)
        d.add(t, Decal.Atlas, s + 1.05, s + 2.15, lat - 0.5, lat + 0.5, white, 'n' + (k + 1))
    }
    const hw0 = t.halfWidthAt(t.startS + 40)
    d.add(t, Decal.Atlas, t.startS + 34, t.startS + 40, -hw0 * 0.8, hw0 * 0.8, white, 'logo')
}

function hash(s: string) { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h % 1000 }
