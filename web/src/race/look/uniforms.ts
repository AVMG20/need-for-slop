// Uniforms shared by every toon material. One set of objects for the whole page: `Pipeline.render` copies the state of the
// scene it draws (scene.userData.look, see world.ts) into them right before drawing, so garage and race never mix.
import * as THREE from 'three'
import type { ShadowRig } from './shadows'

/** Everything a scene tells the pipeline and the toon materials about itself. Missing = neutral studio defaults. */
export interface LookState {
    shadows: ShadowRig | null
    /** Aerial perspective: colour near the sun, away from it, and at the ground. */
    fogColor: THREE.Color
    fogSun: THREE.Color
    /** start (m), 1/e distance (m), max amount 0..1, height falloff (1/m) */
    fog: THREE.Vector4
    sunDir: THREE.Vector3
    /** 0 = day, 1 = night. */
    night: number
    /** 0..1 strength of drifting cloud shadows */
    cloudShade: number
    /** 0..1 wetness of the road (screen-space reflections). */
    wet: number
    /** Baked street lamps: texture + world rect (minX, minZ, 1/sizeX, 1/sizeZ). */
    lampMap: THREE.Texture | null
    lampRect: THREE.Vector4
    /** Moving lights (headlights, police, flames): camera-following rect. */
    dynMap: THREE.Texture | null
    dynRect: THREE.Vector4
    ink: { color: THREE.Color, strength: number, fade: number }
    grade: Grade
    beforeRender?: (renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, dt: number) => void
}

/** Final colour grade. Everything is applied in linear light before the shoulder. */
export interface Grade {
    exposure: number
    saturation: number
    contrast: number
    /** Split toning: multiplied into dark / bright areas. */
    shadows: THREE.Color
    highlights: THREE.Color
    bloom: number
}

export const neutralGrade = (): Grade => ({
    exposure: 1, saturation: 1.05, contrast: 1, shadows: new THREE.Color(1, 1, 1), highlights: new THREE.Color(1, 1, 1), bloom: 0.5,
})

export const defaultLook = (): LookState => ({
    shadows: null,
    fogColor: new THREE.Color(0.6, 0.7, 0.85), fogSun: new THREE.Color(0.8, 0.8, 0.8), fog: new THREE.Vector4(1e6, 1, 0, 0),
    sunDir: new THREE.Vector3(0.4, 0.7, 0.3).normalize(), night: 0, cloudShade: 0, wet: 0,
    lampMap: null, lampRect: new THREE.Vector4(), dynMap: null, dynRect: new THREE.Vector4(),
    ink: { color: new THREE.Color(0.03, 0.025, 0.06), strength: 0.75, fade: 90 },
    grade: neutralGrade(),
})

let empty: THREE.DataTexture | null = null, emptyDepth: THREE.DepthTexture | null = null
/** 1x1 transparent black, bound when a scene has no lamps. */
export function emptyTexture(): THREE.DataTexture {
    if (!empty) { empty = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1); empty.needsUpdate = true; empty.userData.shared = true }
    return empty
}

/** 1x1 comparison texture: shadow samplers must never see a colour texture, or the driver drops the draw. */
function emptyShadow(): THREE.DepthTexture {
    if (!emptyDepth) {
        emptyDepth = new THREE.DepthTexture(1, 1, THREE.UnsignedIntType)
        emptyDepth.compareFunction = THREE.LessEqualCompare
        emptyDepth.minFilter = emptyDepth.magFilter = THREE.LinearFilter
        emptyDepth.needsUpdate = true
        emptyDepth.userData.shared = true
    }
    return emptyDepth
}

export const CASCADES = 3

/** Live uniform objects referenced by every patched material. */
export const U = {
    uTime: { value: 0 },
    uMask: { value: 0 },
    uCsm: { value: 0 },
    uCsmMap0: { value: emptyShadow() as THREE.Texture },
    uCsmMap1: { value: emptyShadow() as THREE.Texture },
    uCsmMap2: { value: emptyShadow() as THREE.Texture },
    uCsmMat: { value: [new THREE.Matrix4(), new THREE.Matrix4(), new THREE.Matrix4()] },
    /** world size of one shadow texel per cascade, w = shadow fade-out distance */
    uCsmTexel: { value: new THREE.Vector4(1, 1, 1, 400) },
    uFogC: { value: new THREE.Color() },
    uFogS: { value: new THREE.Color() },
    uFogP: { value: new THREE.Vector4(1e6, 1, 0, 0) },
    uSunDir: { value: new THREE.Vector3(0, 1, 0) },
    uNight: { value: 0 },
    uCloud: { value: 0 },
    uLampMap: { value: emptyTexture() as THREE.Texture },
    uLampRect: { value: new THREE.Vector4() },
    uDynMap: { value: emptyTexture() as THREE.Texture },
    uDynRect: { value: new THREE.Vector4() },
}

export function applyLook(s: LookState, time: number, mask: boolean) {
    U.uTime.value = time
    U.uMask.value = mask ? 1 : 0
    U.uFogC.value.copy(s.fogColor)
    U.uFogS.value.copy(s.fogSun)
    U.uFogP.value.copy(s.fog)
    U.uSunDir.value.copy(s.sunDir)
    U.uNight.value = s.night
    U.uCloud.value = s.cloudShade
    U.uLampMap.value = s.lampMap ?? emptyTexture()
    U.uLampRect.value.copy(s.lampRect)
    U.uDynMap.value = s.dynMap ?? emptyTexture()
    U.uDynRect.value.copy(s.dynRect)
    if (s.shadows) s.shadows.apply()
    else { U.uCsm.value = 0; U.uCsmMap0.value = U.uCsmMap1.value = U.uCsmMap2.value = emptyShadow() }
}
