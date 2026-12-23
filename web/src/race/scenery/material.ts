// The one material of the scenery kit: the shared toon material plus a small painter that understands the face kinds the
// Blender kit writes (walls that take a tint, windows, shop fronts, lamps, leaves, signs, flags, crowds).
import * as THREE from 'three'
import { toonMaterial } from '../look'
import type { Palette } from '../look/palettes'
import atlasUrl from '../../assets/models/scenery/signs.webp?url'

export interface KitUniforms {
    /** share of windows with the light on at night */
    uLit: { value: number }
    uSkyTop: { value: THREE.Color }
    uSkyLow: { value: THREE.Color }
    /** silhouettes mirrored in the glass */
    uCity: { value: THREE.Color }
    uAtlas: { value: THREE.Texture | null }
    uWind: { value: number }
    uCheer: { value: number }
    /** small sign (number in the atlas) on depots and sheds: whose district this is */
    uDepot: { value: number }
}

/** Cells of the sign atlas (tools/blender/scenery/signs.mjs): 16 x 32 cells of 256 x 64 px. */
const SIGN_CELLS = /* glsl */`
vec4 signCell(float g, float r) {   // x, y, w, h in cells
    if (g < 0.5) { float i = floor(r * 31.99); return vec4(mod(i, 8.0) * 2.0, floor(i / 8.0), 2.0, 1.0); }             // shop fascias
    if (g < 1.5) { float i = floor(r * 11.99); return vec4(mod(i, 4.0) * 4.0, 4.0 + floor(i / 4.0) * 8.0, 4.0, 8.0); } // billboards
    if (g < 2.5) { return vec4(floor(r * 7.99), 28.0, 1.0, 4.0); }                                                    // blade signs
    float k = g - 3.0; return vec4(8.0 + mod(k, 8.0), 28.0 + floor(k / 8.0), 1.0, 1.0);                                // fixed small signs
}`

const PARS_V = /* glsl */`
attribute vec4 fx; attribute vec4 iTint; attribute vec4 iAcc;
flat varying vec4 vFx; flat varying vec3 vTint; flat varying vec3 vAcc; flat varying float vSeed;
varying vec2 vKUv; varying vec3 vKNor;
uniform float uWind; uniform float uCheer;
`
const VERTEX = /* glsl */`
{
    vFx = fx; vTint = iTint.rgb; vSeed = iTint.a; vAcc = iAcc.rgb; vKUv = uv;
    vec3 kw = instanceMatrix[3].xyz;
    float k = fx.x;
    if (k > 5.5 && k < 6.5 && fx.z > 0.5) {
        float w = fx.z / 255.0 * uWind;
        float ph = kw.x * 0.13 + kw.z * 0.17;
        transformed.x += w * (sin(uTime * 1.3 + ph + position.y * 0.25) * 0.22 + sin(uTime * 3.1 + ph + position.x + position.z) * 0.06);
        transformed.z += w * (cos(uTime * 1.1 + ph + position.y * 0.2) * 0.16);
    } else if (k > 7.5 && k < 8.5) {
        float a = uv.x * 7.0 - uTime * 6.0 + kw.x * 0.7;
        transformed += normal * sin(a) * uv.x * 0.018 * fx.z;
        transformed.y -= uv.x * uv.x * 0.012 * fx.z;
    } else if (k > 9.5 && k < 10.5) {
        float r = fract(fx.y / 255.0 * 7.31 + iTint.a * 3.7);
        transformed.y += abs(sin(uTime * (4.0 + r * 3.0) + r * 40.0)) * 0.22 * uCheer * step(0.35, fract(r * 13.7));
    }
    vKNor = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
}
`

const PARS_F = /* glsl */`
flat varying vec4 vFx; flat varying vec3 vTint; flat varying vec3 vAcc; flat varying float vSeed;
varying vec2 vKUv; varying vec3 vKNor;
uniform float uLit, uDepot; uniform vec3 uSkyTop, uSkyLow, uCity; uniform sampler2D uAtlas;
#define NR_MASK (vFx.x > 5.5 && vFx.x < 6.5 ? 0.0 : 1.0)
vec3 kitEmit = vec3(0.0);
float kh(float n) { return fract(sin(n * 127.1 + 11.7) * 43758.5453); }
${SIGN_CELLS}
// mirrored sky with a crisp skyline: slides over the panes while you drive past
vec3 kitMirror(vec3 V, vec3 N, float jitter) {
    vec3 r = reflect(-V, N);
    r.y += jitter * 0.05;
    float a = atan(r.z, r.x) * 9.0;
    float c = floor(a), f = fract(a);
    float h = 0.05 + 0.24 * kh(c) ;
    float aa = fwidth(r.y) + 0.002;
    vec3 sky = mix(uSkyLow, uSkyTop, smoothstep(0.0, 0.75, r.y));
    float cloud = smoothstep(0.0, 0.02, sin(r.x * 9.0 + r.y * 21.0 + 1.7) * 0.5 + sin(r.z * 13.0 - r.y * 9.0) * 0.5 - 0.72);
    sky = mix(sky, uSkyLow * 1.12, cloud * 0.5 * (1.0 - uNight));
    return mix(uCity, sky, smoothstep(h - aa, h + aa, r.y));
}
float kitBar(float x, float w, float aa) { return 1.0 - smoothstep(w - aa, w + aa, min(x, 1.0 - x)); }
`

const ALBEDO = /* glsl */`
{
    float k = vFx.x, rnd = vFx.y / 255.0, par = vFx.z, q = max(1.0, vFx.w);
    vec3 col = diffuseColor.rgb;
    vec3 V = normalize(cameraPosition - vWorld), N = normalize(vKNor);
    if (k < 2.5 && par > 0.5) {
        // painted surface marks: 1 loose bricks, 2 weatherboard, 3 corrugated steel, 4 panel joints
        vec3 T = normalize(cross(vec3(0.0, 1.0, 0.0), N) + vec3(1e-5));
        vec2 w = vec2(dot(vWorld, T), vWorld.y); vec2 fw = fwidth(w); float a = 1.0;
        if (abs(N.y) > 0.7) a = 0.0;
        if (par < 1.5) {
            vec2 g = w / vec2(0.52, 0.19); g.x += 0.5 * mod(floor(g.y), 2.0); vec2 c = floor(g), f = fract(g);
            float patch_ = sin(w.x * 0.9 + floor(w.y * 0.7) * 2.1) * sin(w.y * 1.3 + w.x * 0.35);
            float on = step(1.0 - 0.30 * smoothstep(0.1, 0.9, patch_), kh(c.x * 1.31 + c.y * 7.17));
            vec2 e = fw / vec2(0.52, 0.19);
            float m = smoothstep(0.06, 0.06 + e.x, f.x) * (1.0 - smoothstep(0.94 - e.x, 0.94, f.x)) * smoothstep(0.1, 0.1 + e.y, f.y) * (1.0 - smoothstep(0.88 - e.y, 0.88, f.y));
            col *= 1.0 + on * m * (kh(c.x + c.y * 3.3) > 0.4 ? -0.20 : 0.16) * (1.0 - smoothstep(0.35, 0.8, e.y)) * a;
        } else if (par < 2.5) { float y = fract(w.y / 0.24), e = fw.y / 0.24; col *= 1.0 - 0.22 * a * (1.0 - smoothstep(0.10, 0.10 + e, y)) * (1.0 - smoothstep(0.3, 0.7, e)); }
        else if (par < 3.5) { float x = fract(w.x / 0.42), e = fw.x / 0.42; col *= 1.0 - 0.20 * a * smoothstep(0.55 - e, 0.55, x) * (1.0 - smoothstep(0.95, 0.95 + e, x)) * (1.0 - smoothstep(0.3, 0.7, e)); }
        else { vec2 g = fract(w / vec2(3.0, 1.6)), e = fw / vec2(3.0, 1.6); col *= 1.0 - 0.18 * a * max(1.0 - smoothstep(0.012, 0.012 + e.x, g.x), 1.0 - smoothstep(0.02, 0.02 + e.y, g.y)) * (1.0 - smoothstep(0.1, 0.3, e.y)); }
    }
    if (k < 0.5) { }
    else if (k < 1.5) col *= vTint;
    else if (k < 2.5) col *= vAcc;
    else if (k < 3.5 || (k > 4.5 && k < 5.5)) {
        bool shop = k > 4.0;
        vec2 uvw = vKUv; float gx = uvw.x * q; float pane = floor(gx); float x = fract(gx);
        vec2 aa = vec2(fwidth(gx), fwidth(uvw.y));
        float id = rnd * 17.3 + vSeed * 91.7 + pane * 3.17;
        // frame pattern: 0 plain, 1 sash, 2 cross, 3 curtain wall, 4 no frame, 5 french door
        float fw = par > 2.5 && par < 3.5 ? 0.035 : shop ? 0.03 : 0.075;
        if (par > 5.5) { fw = 0.25; col *= vTint; }   // window strip with piers, for towers far away
        float fr = kitBar(x, fw, aa.x);
        if (par < 2.5 || par > 4.5) fr = max(fr, kitBar(uvw.y, shop ? 0.03 : 0.05, aa.y));
        if (par > 0.5 && par < 1.5) fr = max(fr, 1.0 - smoothstep(0.03, 0.03 + aa.y, abs(uvw.y - 0.5)));
        if (par > 1.5 && par < 2.5) { fr = max(fr, 1.0 - smoothstep(0.022, 0.022 + aa.y, abs(uvw.y - 0.62))); fr = max(fr, 1.0 - smoothstep(0.03, 0.03 + aa.x, abs(x - 0.5))); }
        if (par > 4.5) { fr = max(fr, 1.0 - smoothstep(0.03, 0.03 + aa.x, abs(x - 0.5))); fr = max(fr, 1.0 - smoothstep(0.02, 0.02 + aa.y, abs(uvw.y - 0.3))); }
        if (par > 3.5 && par < 4.5) fr = 0.0;
        fr *= 1.0 - smoothstep(0.25, 0.6, max(aa.x, aa.y));
        vec3 T = normalize(cross(vec3(0.0, 1.0, 0.0), N) + vec3(1e-5));
        float vz = max(0.25, dot(V, N));
        vec2 deep = vec2(x, uvw.y) - vec2(dot(V, T), V.y) / vz * (shop ? 0.22 : 0.10);
        float fres = pow(1.0 - max(0.0, dot(V, N)), 2.0);
        vec3 mir = kitMirror(V, N, rnd - 0.5);
        float litW = step(kh(id), shop ? 1.0 : uLit) ;
        vec3 inside, glow;
        if (shop) {
            // goods on two shelves in front of a coloured back wall
            float cell = floor(deep.x * 7.0), sh = step(0.45, deep.y);
            float gh = 0.12 + 0.22 * kh(cell + sh * 9.0 + id);
            float gy = deep.y - sh * 0.45 - 0.06;
            float goods = (par < 0.5 ? 1.0 : 0.0) * step(gy, gh) * step(0.0, gy) * step(0.12, fract(deep.x * 7.0)) * step(deep.y, 0.86);
            vec3 back = mix(vec3(0.72, 0.52, 0.33), vAcc, 0.25) * (0.5 + 0.5 * smoothstep(0.0, 1.0, deep.y));
            float gc = kh(cell * 1.7 + sh * 5.0 + id);
            vec3 g = gc < 0.3 ? vec3(0.86, 0.74, 0.55) : gc < 0.5 ? vec3(0.62, 0.16, 0.09) : gc < 0.68 ? vec3(0.80, 0.45, 0.12) : gc < 0.84 ? vec3(0.16, 0.30, 0.27) : vec3(0.18, 0.25, 0.42);
            inside = mix(back, g, goods);
            inside = mix(inside, vec3(1.0, 0.93, 0.75), step(0.93, deep.y));
            glow = inside * vec3(1.25, 1.05, 0.8);
            inside *= 0.34;
        } else {
            float blind = kh(id + 2.3);
            float bl = blind < 0.55 ? 0.0 : (blind - 0.45) * 1.3;
            float bd = smoothstep(1.0 - bl - aa.y, 1.0 - bl + aa.y, deep.y) * step(0.01, bl);
            float curt = blind < 0.25 ? 1.0 - smoothstep(0.2, 0.2 + aa.x, min(deep.x, 1.0 - deep.x)) : 0.0;
            float cov = max(bd, curt);
            inside = mix(vec3(0.020, 0.030, 0.050), vec3(0.30, 0.27, 0.23), cov);
            float tone = kh(id + 7.7);
            vec3 warm = tone < 0.62 ? vec3(1.0, 0.62, 0.27) : tone < 0.9 ? vec3(1.0, 0.80, 0.52) : vec3(0.70, 0.85, 1.0);
            float lamp = 0.5 + 0.5 * smoothstep(0.0, 1.0, deep.y);
            glow = warm * mix(lamp, 0.72, cov) * (0.55 + 0.5 * kh(id + 4.4));
        }
        float refl = mix(shop ? 0.22 : 0.45, 0.92, fres);
        vec3 day = mix(inside, mir, refl);
        vec3 night = mix(glow * litW, mir, refl * 0.55 * (1.0 - 0.6 * litW)) + inside * 0.08;
        vec3 g = mix(day, night, uNight);
        // glass carries its own light, the frame is lit like the wall
        kitEmit += g * (1.0 - fr);
        col = mix(vec3(0.0), col, fr);
    }
    else if (k < 4.5) { kitEmit += col * (par > 0.5 ? mix(0.55, 1.15, uNight) : mix(0.10, 2.4, uNight)); col *= 1.0 - 0.6 * uNight; }
    else if (k < 6.5) { col *= vTint; }
    else if (k < 7.5) {
        vec4 c = signCell(abs(par - 27.0) < 0.5 ? 3.0 + uDepot : par, fract(vSeed * 7.13 + rnd));
        vec2 s = (c.xy + clamp(vec2(vKUv.x, 1.0 - vKUv.y), 0.004, 0.996) * c.zw) / vec2(16.0, 32.0);
        col = texture2D(uAtlas, s).rgb;
        kitEmit += col * uNight * (q > 1.5 ? 0.95 : 0.22);
    }
    else if (k < 8.5) col *= vAcc;
    else if (k < 9.5) { float on = step(0.6, fract(uTime * 0.7 + rnd + vSeed)); kitEmit += col * on * (0.7 + 2.5 * uNight); }
    else if (k < 10.5) {
        float h = kh(rnd * 31.0 + vSeed * 57.0 + par * 7.0);
        if (par < 0.5) col = mix(vec3(0.80, 0.50, 0.33), vec3(0.22, 0.10, 0.06), step(0.6, h) * 0.8);
        else if (par < 1.5) col = h < 0.16 ? vec3(0.85, 0.09, 0.04) : h < 0.32 ? vec3(0.95, 0.90, 0.82) : h < 0.45 ? vec3(0.05, 0.20, 0.52) : h < 0.58 ? vec3(0.98, 0.58, 0.05) : h < 0.7 ? vec3(0.08, 0.40, 0.36) : h < 0.84 ? vec3(0.13, 0.13, 0.18) : vec3(0.95, 0.40, 0.42);
        else if (par < 2.5) col = h < 0.5 ? vec3(0.06, 0.10, 0.22) : h < 0.8 ? vec3(0.10, 0.10, 0.12) : vec3(0.55, 0.45, 0.32);
        else col = h < 0.5 ? vec3(0.05, 0.03, 0.03) : h < 0.8 ? vec3(0.28, 0.14, 0.06) : vec3(0.75, 0.50, 0.20);
    }
    else col *= mix(vec3(0.80, 0.76, 0.68), vTint, 0.35);
    diffuseColor.rgb = col;
}
`

export interface KitMaterial { material: THREE.Material, uniforms: KitUniforms, dispose(): void }

let atlas: Promise<THREE.Texture> | null = null
/** The sign atlas is decoded once and kept; dispose() of a world only frees the GPU copy. */
export function loadAtlas(): Promise<THREE.Texture> {
    return atlas ??= new THREE.TextureLoader().loadAsync(atlasUrl).then(t => {
        t.colorSpace = THREE.SRGBColorSpace
        t.flipY = false
        t.anisotropy = 8
        t.generateMipmaps = true
        t.minFilter = THREE.LinearMipmapLinearFilter
        return t
    })
}

export async function makeKitMaterial(palette: Palette): Promise<KitMaterial> {
    const tex = await loadAtlas()
    const night = palette.night > 0.5
    const uniforms: KitUniforms = {
        uLit: { value: night ? 0.46 : 0.12 },
        uSkyTop: { value: new THREE.Color(palette.sky[1]) }, uSkyLow: { value: new THREE.Color(palette.sky[2]) },
        uCity: { value: new THREE.Color(palette.sky[0]).lerp(new THREE.Color(palette.ambGround), night ? 0.1 : 0.35).multiplyScalar(night ? 0.5 : 0.55) },
        uAtlas: { value: tex }, uWind: { value: 1 }, uCheer: { value: 1 }, uDepot: { value: 24 },
    }
    const material = toonMaterial({
        vertexColors: true, name: 'scenery-kit',
        glsl: { key: 'kit', uniforms: uniforms as unknown as Record<string, THREE.IUniform>, parsVertex: PARS_V, vertex: VERTEX, parsFragment: PARS_F, albedo: ALBEDO, emissive: 'totalEmissiveRadiance += kitEmit;' },
    })
    return { material, uniforms, dispose() { material.dispose(); tex.dispose() } }
}
