// The one lighting model of the game: two-tone cel light. Lit side = albedo x sun, shadow side = albedo x coloured ambient,
// one crisp terminator that merges with the cast shadow, an optional hard highlight band, warm lamp pools from the light
// field at night, and aerial perspective. Works on instanced, batched and skinned meshes.
//
// Everything lit in the game uses one of:
//   toonMaterial(opts)          flat painted surfaces (world, props). Cheap.
//   applyToon(standardMat, o)   keeps the PBR extras (env reflections, clearcoat) for car paint and glass.
//   outlineMaterial(color, w)   inverted hull ink line.
import * as THREE from 'three'
import { U } from './uniforms'

/** GLSL injection for materials that paint themselves (facades, road, terrain, water). */
export interface ToonGlsl {
    /** Unique name; part of the program cache key. */
    key: string
    uniforms?: Record<string, THREE.IUniform>
    /** Global scope, both stages: varyings, uniforms, functions. */
    pars?: string
    parsVertex?: string
    parsFragment?: string
    /** Vertex: may change `transformed` (object space). `vWorld` is not set yet; instanceMatrix is available when instanced. */
    vertex?: string
    /** Vertex, after projection: `vWorld` (vec3 world position) is set. */
    vertexEnd?: string
    /** Fragment: change `diffuseColor.rgb` (linear). `vWorld` and `vViewPosition` are available. */
    albedo?: string
    /** Fragment: add to `totalEmissiveRadiance`, may change `normal` (view space). Runs right before lighting. */
    emissive?: string
    /** Fragment: last word on `outgoingLight` (before fog). */
    final?: string
}

export interface ToonOptions {
    /** Hard highlight band 0..1 (default 0 for toonMaterial, 1 for applyToon). */
    gloss?: number
    /** Highlight tightness: 0 broad .. 1 small (default 0.6). applyToon derives it from roughness when omitted. */
    glossSize?: number
    /** Bright edge on the sun side, 0..1 (default 0; 0.3-0.5 suits cars and hero props). */
    rim?: number
    /** Ink lines of the post pass on this surface, 0..1 (default 1). Use 0 for foliage and flat ground. */
    ink?: number
    /** Things that move with the camera (cars): full ink and excluded from motion blur. */
    hero?: boolean
    /** How much lamp / headlight light it takes, 0..1 (default 1). */
    lamp?: number
    /** Softness of the light terminator, 0 = razor (default 0.03). Foliage and round shapes look better around 0.1. */
    soft?: number
    /** Light wraps past the terminator, -0.2..0.5 (default 0). */
    wrap?: number
    glsl?: ToonGlsl
}

export interface ToonMaterialOptions extends ToonOptions {
    color?: THREE.ColorRepresentation
    map?: THREE.Texture | null
    alphaMap?: THREE.Texture | null
    alphaTest?: number
    vertexColors?: boolean
    flatShading?: boolean
    emissive?: THREE.ColorRepresentation
    emissiveMap?: THREE.Texture | null
    emissiveIntensity?: number
    side?: THREE.Side
    transparent?: boolean
    opacity?: number
    depthWrite?: boolean
    polygonOffset?: number
    /** Sways in the wind: metres of movement per metre above the object's own origin (try 0.02). */
    wind?: number
    name?: string
}

const f = (x: number) => x.toFixed(4)

const PARS_VERTEX = /* glsl */`
varying vec3 vWorld;
uniform float uTime;
`

const PARS = /* glsl */`
varying vec3 vWorld;
uniform float uTime, uMask, uCsm, uNight, uCloud;
uniform highp sampler2DShadow uCsmMap0;
uniform highp sampler2DShadow uCsmMap1;
uniform highp sampler2DShadow uCsmMap2;
uniform mat4 uCsmMat[3];
uniform vec4 uCsmTexel;
uniform vec3 uFogC, uFogS, uSunDir;
uniform vec4 uFogP, uLampRect, uDynRect;
uniform sampler2D uLampMap, uDynMap;

float nrTap(highp sampler2DShadow m, vec3 c, float r) {
    // wide tent of bilinear taps hides the texel staircase; sharpened afterwards into one clean graphic edge
    vec2 t = r / vec2(textureSize(m, 0));
    float s = texture(m, c) * 0.25;
    s += (texture(m, vec3(c.xy + vec2(t.x, 0.0), c.z)) + texture(m, vec3(c.xy - vec2(t.x, 0.0), c.z)) + texture(m, vec3(c.xy + vec2(0.0, t.y), c.z)) + texture(m, vec3(c.xy - vec2(0.0, t.y), c.z))) * 0.125;
    s += (texture(m, vec3(c.xy + t, c.z)) + texture(m, vec3(c.xy - t, c.z)) + texture(m, vec3(c.xy + vec2(t.x, -t.y), c.z)) + texture(m, vec3(c.xy + vec2(-t.x, t.y), c.z))) * 0.0625;
    return smoothstep(0.30, 0.70, s);
}
float nrShadow(vec3 n) {
    if (uCsm < 0.5) return 1.0;
    float d = length(vWorld - cameraPosition);
    float slope = 1.6 - max(0.0, dot(n, uSunDir));
    vec3 c = (uCsmMat[0] * vec4(vWorld + n * uCsmTexel.x * 1.5 * slope, 1.0)).xyz;
    vec2 e = abs(c.xy - 0.5);
    if (max(e.x, e.y) < 0.49) return nrTap(uCsmMap0, c, 1.9);
    c = (uCsmMat[1] * vec4(vWorld + n * uCsmTexel.y * 1.5 * slope, 1.0)).xyz;
    e = abs(c.xy - 0.5);
    if (max(e.x, e.y) < 0.49) return nrTap(uCsmMap1, c, 1.5);
    c = (uCsmMat[2] * vec4(vWorld + n * uCsmTexel.z * 1.5 * slope, 1.0)).xyz;
    e = abs(c.xy - 0.5);
    if (max(e.x, e.y) < 0.49) return mix(nrTap(uCsmMap2, c, 0.9), 1.0, smoothstep(uCsmTexel.w * 0.8, uCsmTexel.w, d));
    return 1.0;
}
/** Slow cloud shadows drifting over the land. */
float nrClouds() {
    if (uCloud < 0.01) return 1.0;
    vec2 p = vWorld.xz * 0.0042 + vWorld.y * uSunDir.xz / max(0.2, uSunDir.y) * -0.0042 + vec2(uTime * 0.0045, uTime * 0.0021);
    vec2 i = floor(p), g = fract(p); g = g * g * (3.0 - 2.0 * g);
    #define NRH(v) fract(sin(dot(v, vec2(127.1, 311.7))) * 43758.5453)
    float n = mix(mix(NRH(i), NRH(i + vec2(1, 0)), g.x), mix(NRH(i + vec2(0, 1)), NRH(i + vec2(1, 1)), g.x), g.y);
    n += 0.10 * sin(p.x * 9.0 + sin(p.y * 7.0)) * sin(p.y * 8.0 + 1.3);
    return 1.0 - uCloud * smoothstep(0.70, 0.745, n);
}
vec3 nrField(sampler2D m, vec4 r, vec3 n) {
    vec2 uv = (vWorld.xz + n.xz * 0.6 - r.xy) * r.zw;
    if (uv.x <= 0.0 || uv.y <= 0.0 || uv.x >= 1.0 || uv.y >= 1.0) return vec3(0.0);
    vec4 t = texture2D(m, uv);
    float l = dot(t.rgb, vec3(0.3333));
    if (l < 0.002) return vec3(0.0);
    float h = vWorld.y - t.a / l;                       // height above the ground the light stands on
    float up = 1.0 - smoothstep(2.5, 8.5, h);
    return t.rgb * up * smoothstep(-6.0, -1.0, h) * (0.62 + 0.38 * n.y);
}
/** Lamp light, gently stepped so pools read as shapes. */
vec3 nrLamps(vec3 n) {
    vec3 c = nrField(uLampMap, uLampRect, n);
    float l = max(max(c.r, c.g), c.b);
    if (l > 0.001) {
        float q = 0.45 * smoothstep(0.10, 0.15, l) + 0.55 * smoothstep(0.42, 0.50, l);
        c *= mix(1.0, q * 0.95 / l, 0.55) * smoothstep(0.0, 0.05, l);
    }
    return c + nrField(uDynMap, uDynRect, n);
}
vec3 nrFog(vec3 col) {
    vec3 v = vWorld - cameraPosition;
    float d = length(v);
    float a = 1.0 - exp(-max(0.0, d - uFogP.x) / uFogP.y);
    a *= uFogP.z * exp(-max(0.0, vWorld.y) * uFogP.w);
#ifdef NR_FOG
    a *= NR_FOG;
#endif
    vec3 dir = v / max(d, 0.001);
    float s = pow(max(0.0, dot(normalize(vec3(dir.x, 0.0, dir.z) + 1e-5), normalize(vec3(uSunDir.x, 0.0, uSunDir.z) + 1e-5)) * 0.5 + 0.5), 3.0);
    return mix(col, mix(uFogC, uFogS, s), a);
}
float nrHash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float nrNoise(vec2 p) {
    vec2 i = floor(p), g = fract(p); g = g * g * (3.0 - 2.0 * g);
    return mix(mix(nrHash(i), nrHash(i + vec2(1, 0)), g.x), mix(nrHash(i + vec2(0, 1)), nrHash(i + vec2(1, 1)), g.x), g.y);
}
`

// Replaces the direct light loops of three's lights_fragment_begin; ambient and env light stay three's.
function lightsBlock(o: Required<Pick<ToonOptions, 'gloss' | 'rim' | 'lamp' | 'soft' | 'wrap'>>, glossSize: number | null, standard: boolean) {
    const size = glossSize == null ? '1.0 - material.roughness' : f(glossSize)
    const chunk = THREE.ShaderChunk.lights_fragment_begin
    const headEnd = chunk.indexOf('IncidentLight directLight;')
    const tailStart = chunk.indexOf('#if defined( RE_IndirectDiffuse )')
    return /* glsl */`
${chunk.slice(0, headEnd)}
IncidentLight directLight;
vec3 nrN = inverseTransformDirection(normal, viewMatrix);
vec3 nrDiff = vec3(0.0), nrSpec = vec3(0.0);
float nrSize = clamp(${size}, 0.0, 1.0);
{
    vec3 V = geometryViewDir;
    float sh, nl, lit, nh, aa;
    float fw = clamp(fwidth(dot(normal, V)) * 0.75, 0.0, 0.5);
#define NR_LIGHT(isSun) \\
    nl = dot(normal, directLight.direction) + ${f(o.wrap)}; \\
    lit = smoothstep(0.06 - ${f(o.soft)} - fw, 0.06 + ${f(o.soft)} + fw, nl) * sh; \\
    nrDiff += directLight.color * lit * mix(0.80, 1.0, smoothstep(0.05, 0.75, nl)); \\
    ${o.gloss > 0 ? /* glsl */`nh = saturate(dot(nrGlossN, normalize(directLight.direction + V))); \\
    aa = max(fwidth(nh), 1e-4); \\
    nrSpec += directLight.color * lit * smoothstep(nrT - aa, nrT + aa + (1.0 - nrT) * 0.25, nh) * ${f(o.gloss)};` : ''}
    vec3 nrGlossN = normal;
#ifdef USE_CLEARCOAT
    nrGlossN = clearcoatNormal;
#endif
    float nrT = mix(0.90, 0.9985, sqrt(nrSize));
#if NUM_POINT_LIGHTS > 0
    PointLight pointLight;
    #pragma unroll_loop_start
    for ( int i = 0; i < NUM_POINT_LIGHTS; i ++ ) {
        pointLight = pointLights[ i ];
        getPointLightInfo( pointLight, geometryPosition, directLight );
        sh = 1.0;
        NR_LIGHT(0)
    }
    #pragma unroll_loop_end
#endif
#if NUM_SPOT_LIGHTS > 0
    SpotLight spotLight;
    #if defined( USE_SHADOWMAP ) && NUM_SPOT_LIGHT_SHADOWS > 0
    SpotLightShadow spotLightShadow;
    #endif
    #pragma unroll_loop_start
    for ( int i = 0; i < NUM_SPOT_LIGHTS; i ++ ) {
        spotLight = spotLights[ i ];
        getSpotLightInfo( spotLight, geometryPosition, directLight );
        sh = 1.0;
        #if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
        spotLightShadow = spotLightShadows[ i ];
        sh = ( directLight.visible && receiveShadow ) ? getShadow( spotShadowMap[ i ], spotLightShadow.shadowMapSize, spotLightShadow.shadowIntensity, spotLightShadow.shadowBias, spotLightShadow.shadowRadius, vSpotLightCoord[ i ] ) : 1.0;
        #endif
        NR_LIGHT(0)
    }
    #pragma unroll_loop_end
#endif
#if NUM_DIR_LIGHTS > 0
    DirectionalLight directionalLight;
    #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
    DirectionalLightShadow directionalLightShadow;
    #endif
    #pragma unroll_loop_start
    for ( int i = 0; i < NUM_DIR_LIGHTS; i ++ ) {
        directionalLight = directionalLights[ i ];
        getDirectionalLightInfo( directionalLight, directLight );
        sh = 1.0;
        #if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_DIR_LIGHT_SHADOWS )
        directionalLightShadow = directionalLightShadows[ i ];
        sh = ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;
        #endif
        #if UNROLLED_LOOP_INDEX == 0
        if (receiveShadow) sh *= nrShadow(nrN) * nrClouds();
        #endif
        NR_LIGHT(1)
    }
    #pragma unroll_loop_end
#endif
#undef NR_LIGHT
${o.lamp > 0 ? `    nrDiff += nrLamps(nrN) * PI * ${f(o.lamp)};` : ''}
${o.rim > 0 ? /* glsl */`
    float nrRim = 1.0 - saturate(dot(normal, V));
    vec3 nrL = normalize((viewMatrix * vec4(uSunDir, 0.0)).xyz);
    nrDiff += smoothstep(0.62 - fw, 0.68 + fw, nrRim) * smoothstep(-0.1, 0.5, dot(normal, nrL)) * ${f(o.rim)} * vec3(1.4);` : ''}
}
// shade never drops to black: deep colours keep a little of the coloured ambient on top of their own
vec3 nrVeil = vec3(0.045);
reflectedLight.directDiffuse += nrDiff * BRDF_Lambert( diffuseColor.rgb${standard ? ' * ( 1.0 - metalnessFactor )' : ''} );
${standard ? 'reflectedLight.directSpecular' : 'totalEmissiveRadiance'} += nrSpec * ${standard ? '0.34' : '0.30'};
${chunk.slice(tailStart).replace('#if defined( RE_IndirectSpecular )', /* glsl */`
#if defined( RE_IndirectDiffuse )
    // a little direction in the ambient keeps box corners readable in the shade and at night
    irradiance *= 0.93 + 0.10 * dot(nrN, vec3(0.62, 0.20, -0.46));
    reflectedLight.indirectDiffuse += irradiance * nrVeil * RECIPROCAL_PI;
#endif
#if defined( RE_IndirectSpecular )`)}
`
}

function patch(mat: THREE.Material, opts: ToonOptions, standard: boolean, wind = 0) {
    const o = {
        gloss: opts.gloss ?? (standard ? 1 : 0), rim: opts.rim ?? 0, lamp: opts.lamp ?? 1, soft: opts.soft ?? 0.03, wrap: opts.wrap ?? 0,
    }
    const glossSize = opts.glossSize ?? (standard ? null : 0.6)
    const mask = opts.hero ? 2 : opts.ink ?? 1
    const g = opts.glsl
    const block = lightsBlock(o, glossSize, standard)
    const prev = mat.onBeforeCompile
    mat.onBeforeCompile = (shader, renderer) => {
        prev?.call(mat, shader, renderer)
        Object.assign(shader.uniforms, U, g?.uniforms)
        shader.vertexShader = shader.vertexShader
            .replace('#include <common>', `#include <common>\n${PARS_VERTEX}${g?.pars ?? ''}\n${g?.parsVertex ?? ''}`)
            .replace('#include <project_vertex>', /* glsl */`
${g?.vertex ?? ''}
vec4 nrW = vec4(transformed, 1.0);
#ifdef USE_BATCHING
nrW = batchingMatrix * nrW;
#endif
#ifdef USE_INSTANCING
nrW = instanceMatrix * nrW;
#endif
nrW = modelMatrix * nrW;
${wind > 0 ? /* glsl */`
#ifdef USE_INSTANCING
float nrPh = dot(instanceMatrix[3].xz, vec2(0.13, 0.17));
#else
float nrPh = dot(modelMatrix[3].xz, vec2(0.13, 0.17));
#endif
nrW.xz += vec2(sin(uTime * 1.3 + nrPh + nrW.y * 0.25), cos(uTime * 1.05 + nrPh * 1.7)) * max(0.0, transformed.y) * ${f(wind)};` : ''}
vWorld = nrW.xyz;
vec4 mvPosition = viewMatrix * nrW;
gl_Position = projectionMatrix * mvPosition;
${g?.vertexEnd ?? ''}`)
        shader.fragmentShader = shader.fragmentShader
            .replace('#include <shadowmap_pars_fragment>', `#include <shadowmap_pars_fragment>\n${PARS}\n${g?.pars ?? ''}\n${g?.parsFragment ?? ''}`)
            .replace('#include <alphatest_fragment>', `${g?.albedo ?? ''}\n#include <alphatest_fragment>`)
            .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${g?.emissive ?? ''}`)
            .replace('#include <lights_fragment_begin>', block)
            .replace('#include <opaque_fragment>', `${g?.final ?? ''}\n#include <opaque_fragment>`)
            .replace('#include <fog_fragment>', `#ifdef USE_FOG\n gl_FragColor.rgb = nrFog(gl_FragColor.rgb);\n#endif`)
            .replace('#include <dithering_fragment>', `#include <dithering_fragment>\n#ifdef OPAQUE\n float nrMask = ${f(mask)};\n#ifdef NR_MASK\n nrMask = NR_MASK;\n#endif\n if (uMask > 0.5) gl_FragColor.a = nrMask;\n#endif`)
    }
    const prevKey = mat.customProgramCacheKey.bind(mat)
    const key = `|nrtoon${standard ? 's' : 'l'}${o.gloss}_${o.rim}_${o.lamp}_${o.soft}_${o.wrap}_${glossSize}_${mask}_${wind}_${g?.key ?? ''}`
    mat.customProgramCacheKey = () => prevKey() + key
    mat.userData.toon = true
    mat.needsUpdate = true
}

/** The standard way to get a lit material. See ToonMaterialOptions; everything is optional. */
export function toonMaterial(opts: ToonMaterialOptions = {}): THREE.MeshLambertMaterial {
    const m = new THREE.MeshLambertMaterial({
        color: opts.color ?? 0xffffff, map: opts.map ?? null, alphaMap: opts.alphaMap ?? null, alphaTest: opts.alphaTest ?? 0,
        vertexColors: opts.vertexColors ?? false, flatShading: opts.flatShading ?? false,
        emissive: opts.emissive ?? 0x000000, emissiveMap: opts.emissiveMap ?? null, emissiveIntensity: opts.emissiveIntensity ?? 1,
        side: opts.side ?? THREE.FrontSide, transparent: opts.transparent ?? false, opacity: opts.opacity ?? 1,
        depthWrite: opts.depthWrite ?? !(opts.transparent ?? false),
    })
    if (opts.polygonOffset) { m.polygonOffset = true; m.polygonOffsetFactor = opts.polygonOffset; m.polygonOffsetUnits = opts.polygonOffset * 2 }
    if (opts.name) m.name = opts.name
    patch(m, opts, false, opts.wind ?? 0)
    return m
}

/** Gives a MeshStandard/MeshPhysicalMaterial the same light. Keeps maps, env reflections, clearcoat and emissive. Returns `mat`. */
export function applyToon<T extends THREE.MeshStandardMaterial>(mat: T, opts: ToonOptions = {}): T {
    patch(mat, opts, true)
    return mat
}

/**
 * Inverted-hull ink line: draw the same geometry again with this material. `width` = metres at 10 m distance; the line keeps
 * roughly that screen width up close and thins out (and finally disappears) with distance. Needs smooth normals.
 */
export function outlineMaterial(color: THREE.ColorRepresentation = 0x14121f, width = 0.014): THREE.ShaderMaterial {
    return new THREE.ShaderMaterial({
        uniforms: { uColor: { value: new THREE.Color(color) }, uWidth: { value: width }, uMask: U.uMask, uFogP: U.uFogP, uFogC: U.uFogC },
        vertexShader: /* glsl */`
            uniform float uWidth;
            #include <common>
            #include <batching_pars_vertex>
            #include <skinning_pars_vertex>
            varying float vDist;
            void main() {
                #include <batching_vertex>
                #include <beginnormal_vertex>
                #include <skinbase_vertex>
                #include <skinnormal_vertex>
                #include <defaultnormal_vertex>
                #include <begin_vertex>
                #include <skinning_vertex>
                #include <project_vertex>
                float d = -mvPosition.z;
                vDist = d;
                float w = uWidth * clamp(d / 10.0, 0.25, 2.5) * (1.0 - smoothstep(45.0, 110.0, d));
                mvPosition.xyz += normalize(transformedNormal) * w;
                gl_Position = projectionMatrix * mvPosition;
            }`,
        fragmentShader: /* glsl */`
            uniform vec3 uColor, uFogC; uniform float uMask; uniform vec4 uFogP;
            varying float vDist;
            void main() {
                gl_FragColor = vec4(mix(uColor, uFogC, (1.0 - exp(-max(0.0, vDist - uFogP.x) / uFogP.y)) * uFogP.z), uMask > 0.5 ? 2.0 : 1.0);
                #include <colorspace_fragment>
            }`,
        side: THREE.BackSide,
    })
}

/**
 * Blend state for smoke, dust, glow and decals: ink lines and wet reflections of what is behind fade out under the effect
 * instead of drawing on top of it. Call on any transparent material used in a race. `additive` for flames and sparks.
 */
export function softBlend<T extends THREE.Material>(mat: T, additive = false): T {
    mat.transparent = true
    mat.depthWrite = false
    mat.blending = THREE.CustomBlending
    mat.blendEquation = THREE.AddEquation
    mat.blendSrc = THREE.SrcAlphaFactor
    mat.blendDst = additive ? THREE.OneFactor : THREE.OneMinusSrcAlphaFactor
    mat.blendSrcAlpha = THREE.ZeroFactor
    mat.blendDstAlpha = additive ? THREE.OneFactor : THREE.OneMinusSrcAlphaFactor
    return mat
}

/** GLSL (pars) with the light and fog functions of the toon materials for hand-written ShaderMaterials; pair with `U`. */
export const TOON_PARS = PARS
