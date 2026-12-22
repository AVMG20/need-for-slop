// Puts a palette into a scene: sun, ambient, fog, shadows, night lights and the grade the pipeline picks up from userData.look.
import * as THREE from 'three'
import type { Palette } from './palettes'
import type { LightField } from './lightfield'
import { defaultLook, type LookState } from './uniforms'
import { ShadowRig } from './shadows'

export interface SceneLook {
    state: LookState
    sun: THREE.DirectionalLight
    hemi: THREE.HemisphereLight
    dispose(): void
}

export function createLook(scene: THREE.Scene, P: Palette, sunDir: THREE.Vector3, quality: 'low' | 'high', lights: LightField | null, wet: boolean): SceneLook {
    const sun = new THREE.DirectionalLight(P.sun, P.sunI * Math.PI)
    sun.position.copy(sunDir).multiplyScalar(100)
    const hemi = new THREE.HemisphereLight(P.ambSky, P.ambGround, P.ambI * Math.PI)
    scene.add(sun, sun.target, hemi)
    // only here so materials get the fog define; the toon shader computes its own aerial perspective
    scene.fog = new THREE.Fog(P.fog, P.fogStart, P.fogStart + P.fogDist * 2.5)
    const s: LookState = defaultLook()
    s.shadows = new ShadowRig(sunDir, quality)
    s.fogColor.set(P.fog); s.fogSun.set(P.fogSun)
    s.fog.set(P.fogStart, P.fogDist, P.fogMax, 0.0016)
    s.sunDir.copy(sunDir)
    s.night = P.night
    s.wet = wet ? 1 : 0
    s.cloudShade = P.night > 0.2 || P.id === 'overcast' ? 0 : 0.45
    s.ink.color.set(P.ink)
    s.ink.strength = P.night > 0.5 ? 0.7 : 0.8
    s.ink.fade = 130
    s.grade = { ...P.grade, shadows: new THREE.Color(P.grade.shadows), highlights: new THREE.Color(P.grade.highlights) }
    s.beforeRender = (renderer, _scene, camera) => {
        if (!lights) return
        lights.update(renderer, camera)
        s.lampMap = lights.lampMap; s.lampRect.copy(lights.lampRect)
        s.dynMap = lights.dynMap; s.dynRect.copy(lights.dynRect)
    }
    scene.userData.look = s
    return {
        state: s, sun, hemi,
        dispose() {
            scene.remove(sun, sun.target, hemi)
            sun.dispose(); hemi.dispose(); s.shadows?.dispose()
            if (scene.userData.look === s) delete scene.userData.look
            scene.fog = null
        },
    }
}
