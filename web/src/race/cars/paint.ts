// The car shader: one toon material draws everything on a car except the glass. Every vertex carries a class (paint, chrome,
// rubber, head lamp, ...); colours, gloss and light are uniforms per class, so tuning a car never rebuilds anything.
import * as THREE from 'three'
import type { Cosmetics } from '../../shared/types'
import { softBlend, toonMaterial } from '../look'
import { liveryAtlas } from './livery'

/** Order must match CLS in tools/blender/cars/kernel.py. */
export const CLS = ['paint', 'trim', 'gap', 'chrome', 'rubber', 'head', 'tail', 'reverse', 'amber', 'interior', 'seat', 'seat2', 'helmet',
    'suit', 'carbon', 'grille', 'plate', 'housing', 'rim', 'rimdark', 'disc', 'caliper', 'under', 'mirror', 'paint2',
    'exhaust', 'sirenR', 'sirenB', 'white', 'cargo', 'drl', 'dash', 'taildark', 'glass', 'liner', 'accent', 'visor', 'skin',
    'hub', 'badge'] as const
export type Cls = typeof CLS[number]
export const N_CLS = CLS.length
export const cid = Object.fromEntries(CLS.map((n, i) => [n, i])) as Record<Cls, number>

/** colour, sun gloss 0..1, reflection 0..1, kind (0 flat, 1 paint, 2 chrome, 3 carbon, 4 plate) */
const BASE: Record<Cls, [string, number, number, number]> = {
    paint: ['#ffffff', 1, 1, 1], trim: ['#343841', 0.25, 0.1, 0], gap: ['#0b0c12', 0, 0, 0], chrome: ['#d5dbe3', 1, 1, 2],
    rubber: ['#2b2d34', 0, 0, 0], head: ['#f4f7fb', 1, 0.35, 0], tail: ['#d11226', 1, 0.25, 0], reverse: ['#eceff2', 1, 0.25, 0],
    amber: ['#f7941d', 1, 0.25, 0], interior: ['#2b2d36', 0, 0, 0], seat: ['#30333d', 0, 0, 0], seat2: ['#c9cbd1', 0, 0, 0],
    helmet: ['#f4f1ea', 0.6, 0.05, 0], suit: ['#d43a22', 0, 0, 0], carbon: ['#1d1f26', 0.8, 0.45, 3], grille: ['#121319', 0.1, 0, 0],
    plate: ['#f6f3ea', 0.2, 0, 4], housing: ['#16171d', 0.6, 0.2, 0], rim: ['#b9bfc7', 1, 0.45, 0], rimdark: ['#22242b', 0.2, 0, 0],
    disc: ['#8d929b', 0.7, 0.3, 0], caliper: ['#e0321c', 0.6, 0.1, 0], under: ['#101116', 0, 0, 0], mirror: ['#9fb6c8', 1, 0.8, 0],
    paint2: ['#1a1b20', 0.9, 0.5, 0], exhaust: ['#6d6a72', 0.8, 0.5, 2], sirenR: ['#e01525', 1, 0.3, 0], sirenB: ['#1f56f0', 1, 0.3, 0],
    white: ['#f3f4f2', 1, 0.8, 0], cargo: ['#b98a58', 0, 0, 0], drl: ['#ffffff', 0, 0, 0], dash: ['#1f2129', 0.1, 0, 0],
    taildark: ['#5b0b16', 0.8, 0.2, 0], glass: ['#0f1722', 1, 0.8, 0], liner: ['#3a3d45', 0, 0, 0], accent: ['#d43a22', 0.1, 0, 0],
    visor: ['#14161d', 1, 0.6, 0], skin: ['#c98d6b', 0, 0, 0], hub: ['#2c2e35', 0.3, 0, 0], badge: ['#e9edf2', 1, 0.6, 0],
}

/** A row of light tubes over the car that the paint mirrors: (height, half length, distance between tubes, half width), z of the middle. */
export interface Studio { rig: THREE.Vector4, z: number }
const NO_RIG = new THREE.Vector4()

export interface CarUniforms {
    uPal: { value: THREE.Vector3[] }
    uPar: { value: THREE.Vector4[] }
    uEmi: { value: number[] }
    uPaint: { value: THREE.Color }
    uPaintB: { value: THREE.Color }
    uFin: { value: THREE.Vector4 }
    uFin2: { value: THREE.Vector4 }
    uLiv: { value: THREE.Vector4 }
    uLivC: { value: THREE.Color }
    uBox: { value: THREE.Vector4 }
    uRound: { value: THREE.Vector4 }
    uPlate: { value: THREE.Vector4 }
    uDmg: { value: THREE.Vector4 }
    uAtlas: { value: THREE.Texture | null }
    uBlowR: { value: number }
    /** pop-up lamps: hinge y, hinge z, current angle */
    uPop: { value: THREE.Vector3 }
    uRig: { value: THREE.Vector4 }
    uRigZ: { value: number }
}

const lin = (c: string, out = new THREE.Color()) => out.set(c)

export function carUniforms(): CarUniforms {
    const pal: THREE.Vector3[] = [], par: THREE.Vector4[] = [], c = new THREE.Color()
    for (const n of CLS) {
        const b = BASE[n]
        lin(b[0], c)
        pal.push(new THREE.Vector3(c.r, c.g, c.b))
        par.push(new THREE.Vector4(b[1], b[2], b[3], 0))
    }
    return {
        uPal: { value: pal }, uPar: { value: par }, uEmi: { value: CLS.map(() => 0) },
        uPaint: { value: new THREE.Color('#888') }, uPaintB: { value: new THREE.Color('#888') },
        uFin: { value: new THREE.Vector4(1, 0.5, 0, 0) }, uFin2: { value: new THREE.Vector4(0, 0, 0, 0) },
        uLiv: { value: new THREE.Vector4(0, 0, 0, 0) }, uLivC: { value: new THREE.Color('#fff') },
        uBox: { value: new THREE.Vector4(1, 1, 1, 0) }, uRound: { value: new THREE.Vector4(0, 0.5, 0.2, 0) }, uPlate: { value: new THREE.Vector4(0.4, 1.8, 0, 0) },
        uDmg: { value: new THREE.Vector4(0, 0, 0, 0) }, uAtlas: { value: liveryAtlas() }, uBlowR: { value: 0.3 }, uPop: { value: new THREE.Vector3() }, uRig: { value: NO_RIG }, uRigZ: { value: 0 },
    }
}

export function setClassColor(u: CarUniforms, cls: Cls, color: string) {
    const c = lin(color)
    u.uPal.value[cid[cls]].set(c.r, c.g, c.b)
}

const FINISH = { gloss: 0, metallic: 1, matte: 2, pearl: 3, chrome: 4, chameleon: 5 } as const

/** Paint, finish, livery and rim colour: uniforms only. */
export function applyPaint(u: CarUniforms, c: Cosmetics) {
    const paint = u.uPaint.value.set(c.paint)
    const hsl = { h: 0, s: 0, l: 0 }
    paint.getHSL(hsl)
    const b = u.uPaintB.value
    const f = FINISH[c.finish] ?? 0
    //                     sun gloss, reflection, fresnel sheen, flakes
    const p: [number, number, number, number][] = [[1, 0.62, 0.0, 0], [0.9, 0.55, 0.5, 1], [0.0, 0.0, 0.25, 0], [1, 0.6, 1, 0.35], [1, 1, 0, 0], [1, 0.6, 1, 0.5]]
    u.uFin.value.set(...p[f])
    u.uFin2.value.set(f, 0, 0, 0)
    if (f === 3) b.setHSL((hsl.h + 0.12) % 1, Math.min(1, hsl.s * 0.7 + 0.35), Math.min(0.82, hsl.l + 0.25))
    else if (f === 5) b.setHSL((hsl.h + 0.38) % 1, Math.max(0.65, hsl.s), THREE.MathUtils.clamp(hsl.l, 0.32, 0.55))
    else if (f === 1) b.setHSL(hsl.h, hsl.s, Math.min(0.95, hsl.l + (hsl.l < 0.2 ? 0.07 : 0.10)))
    else b.copy(paint)
    u.uLiv.value.x = c.livery
    u.uLivC.value.set(c.liveryColor)
    setClassColor(u, 'rim', c.rimColor)
}

const PARS_V = /* glsl */`
attribute vec4 aCls;
attribute vec4 aRest;
uniform vec3 uPal[${N_CLS}];
uniform vec4 uPar[${N_CLS}];
uniform float uEmi[${N_CLS}];
uniform vec3 uPop;
varying vec3 vPal; varying vec4 vPar; varying vec4 vRest; varying vec3 vAux;
`
/** Light tubes seen in a mirror at vWorld looking along r, with crisp edges; `soft` widens them. */
const RIG_PARS = /* glsl */`
uniform vec4 uRig; uniform float uRigZ;
float rigMirror(vec3 r, float soft) {
    if (uRig.x <= 0.0 || r.y < 0.02) return 0.0;
    vec2 p = vWorld.xz + r.xz * ((uRig.x - vWorld.y) / r.y) - vec2(0.0, uRigZ);
    vec2 fw = fwidth(p), e = min(fw * 0.8, vec2(0.6)) + soft;
    float b = 0.0;
    for (int i = -1; i <= 1; i++) b += 1.0 - smoothstep(uRig.w - e.x * 0.5, uRig.w + e.x, abs(p.x - float(i) * uRig.z));
    // a tight crease squeezes the whole rig into a pixel: let it go instead of sparkling
    b *= 1.0 - smoothstep(uRig.y - e.y * 0.5, uRig.y + e.y, abs(p.y));
    b *= 1.0 - smoothstep(0.06, 0.28, fw.x);
    // a row of lamps along the walls: what doors and hoods catch from a low camera
    float h = length(r.xz) + 1e-3, d = 8.0 - 0.6 * length(vWorld.xz);
    vec2 q = vWorld.xz + r.xz / h * d;
    float y = vWorld.y + r.y / h * d, a = atan(q.x, q.y) * 1.91 + 0.25;
    float wy = fwidth(y) + 0.03, wa = min(fwidth(a), 0.3) + 0.01;
    float s = abs(fract(a) - 0.5);
    float row = smoothstep(2.75 - wy, 2.75 + wy, y) * (1.0 - smoothstep(3.55 - wy, 3.55 + wy, y)) * (1.0 - smoothstep(0.33 - wa, 0.33 + wa, s));
    return max(b, row * 0.75 * (1.0 - smoothstep(0.25, 1.0, wy)));
}
`
const PARS_F = RIG_PARS + /* glsl */`
varying vec3 vPal; varying vec4 vPar; varying vec4 vRest; varying vec3 vAux;
uniform vec3 uPaint, uPaintB, uLivC;
uniform vec4 uFin, uFin2, uLiv, uBox, uRound, uPlate, uDmg;
uniform sampler2D uAtlas;
float aaBand(float x, float a, float b) { float w = fwidth(x) * 0.75 + 1e-5; return smoothstep(a - w, a + w, x) * (1.0 - smoothstep(b - w, b + w, x)); }
float aaStep(float e, float x) { float w = fwidth(x) * 0.75 + 1e-5; return smoothstep(e - w, e + w, x); }
/** The world around the car as flat shapes: ground, a hilly horizon that slides by, sky with two clouds. x = brightness, y = sky amount */
vec2 carEnv(vec3 r) {
    float az = atan(r.x, -r.z);
    float slide = dot(vWorld, vec3(0.045, 0.0, 0.045));
    float a = az * 2.4 + slide;
    float line = 0.07 + 0.035 * sin(a * 1.1) + 0.02 * sin(a * 2.3 + 1.0);
    float w = fwidth(r.y) * 1.5 + 0.014;
    float sky = smoothstep(line - w, line + w, r.y);
    float band = smoothstep(0.40 - w, 0.40 + w, r.y + 0.05 * sin(a * 0.5)) * (1.0 - smoothstep(0.60 - w, 0.60 + w, r.y + 0.04 * sin(a * 0.4 + 1.0)));
    float low = 1.0 - smoothstep(-0.02 - w, -0.02 + w, r.y);
    return vec2(mix(low * 0.10, 0.62 + 0.38 * band, sky), sky);
}
`
const VERT = /* glsl */`
int nrC = int(aCls.x + 0.5);
vPal = uPal[nrC];
vPar = uPar[nrC];
vRest = aRest;
vAux = vec3(aCls.y / 255.0, aCls.z / 255.0, uEmi[nrC]);
if (aCls.w > 0.5) {
    float pc = cos(uPop.z), ps = sin(uPop.z);
    vec2 pq = transformed.yz - uPop.xy;
    transformed.yz = uPop.xy + vec2(pq.x * pc - pq.y * ps, pq.x * ps + pq.y * pc);
    vNormal = normalize(normalMatrix * vec3(objectNormal.x, objectNormal.y * pc - objectNormal.z * ps, objectNormal.y * ps + objectNormal.z * pc));
}
`
const ALBEDO = /* glsl */`
vec3 carCol = vPal;
float isPaint = step(0.5, vPar.z) * step(vPar.z, 1.5), isCarbon = step(2.5, vPar.z) * step(vPar.z, 3.5), isPlate = step(3.5, vPar.z);
float carRefl = vPar.y, carGloss = vPar.x, carPure = 1.0;            // carPure: bare paint, no livery or wear on it
if (!gl_FrontFacing) { carCol = vec3(0.026, 0.028, 0.038); isPaint = 0.0; isCarbon = 0.0; carRefl = 0.0; carGloss = 0.0; }
if (isPaint > 0.5) {
    carCol = uPaint;
#ifdef USE_COLOR
    carCol = vColor;
#endif
    float lv = 0.0, ink = 0.0;
    if (uLiv.x > 0.5) {
        float ax = abs(vRest.x), h = vRest.w;                         // h: height above the shoulder line
        float side = step(uBox.x * 0.62, ax) * step(h, 0.075);
        if (uLiv.x < 1.5) lv = aaBand(ax, 0.055, 0.205) + aaBand(ax, 0.235, 0.255);
        else if (uLiv.x < 2.5) {
            float zz = vRest.z / uBox.y;                              // -1 nose .. 1 tail
            float kick = 0.10 * smoothstep(0.35, 0.95, zz);
            lv = side * (aaBand(h - kick, -0.150, -0.055) + aaBand(h - kick, -0.190, -0.172)) * smoothstep(-0.93, -0.90, zz);
        } else if (uLiv.x < 3.5) {
            vec2 q = vRest.x > 0.0 ? vec2(-(vRest.z - uRound.x), vRest.y - uRound.y) : vec2(vRest.z - uRound.x, vRest.y - uRound.y);
            float on = step(uBox.x * 0.62, ax);
            if (vRest.y > uRound.y + uRound.z * 1.15) { q = vec2(vRest.x, -(vRest.z - uRound.w)) * 0.82; on = 1.0; }
            float d = length(q) / uRound.z;
            float num = texture2D(uAtlas, vec2(0.5 + 0.25 * (q.x / uRound.z * 0.5 + 0.5), 0.5 + 0.5 * (q.y / uRound.z * 0.5 + 0.5)), -0.6).g;
            lv = on * (1.0 - aaStep(1.0, d));
            ink = on * (1.0 - aaStep(0.86, d)) * smoothstep(0.42, 0.58, num);
            ink = max(ink, on * aaBand(d, 0.88, 0.94));
        } else if (uLiv.x > 4.5) {
            // police: white doors and roof, POLICE on the sides and the hood
            float side = step(uBox.x * 0.62, ax);
            float zz = vRest.z + 0.55 * (vRest.y - uRound.y);
            lv = max(side * aaBand(zz, uRound.x - 0.80, uRound.x + 1.42) * step(h, 0.09), step(uBox.z * 0.80, vRest.y));
            vec2 q = vRest.x > 0.0 ? vec2(-(vRest.z - uRound.x - 0.30), vRest.y - uRound.y) : vec2(vRest.z - uRound.x - 0.30, vRest.y - uRound.y);
            vec2 sz = vec2(1.30, 0.30);
            float on = side;
            if (side < 0.5 && vRest.z < uBox.w && vRest.z > -uBox.y * 0.9) { q = vec2(-vRest.x, vRest.z + uBox.y * 0.62); sz = vec2(1.0, 0.26); on = 1.0; }
            vec2 t = q / sz + 0.5;
            float w = texture2D(uAtlas, vec2(clamp(t.x, 0.0, 1.0) * 0.5, clamp(t.y, 0.0, 1.0) * 0.5), -0.6).g * on;
            w = smoothstep(0.42, 0.58, w);
            if (side > 0.5) ink = w; else lv = max(lv, w);
        } else {
            vec2 q; float on;
            if (ax > uBox.x * 0.66 && h < 0.03) { q = vec2((vRest.z + uBox.y) / (uBox.y * 1.45), (vRest.y - 0.16) / max(0.2, vRest.y - h - 0.16)); on = 1.0; }
            else { q = vec2((vRest.z + uBox.y) / (uBox.y * 1.05), 0.5 + 0.5 * vRest.x / (uBox.x * 0.86)); on = step(vRest.z, uBox.w); }
            vec2 t = texture2D(uAtlas, vec2(clamp(q.x, 0.004, 0.996), clamp(q.y, 0.01, 0.99) * 0.5), -0.5).rb * on * step(q.x, 0.99);
            if (q.x < 0.07) t.x = on;
            lv = smoothstep(0.46, 0.54, t.x);
            ink = smoothstep(0.46, 0.54, t.y) * 0.0;
            carCol = mix(carCol, uLivC * 0.45, smoothstep(0.30, 0.36, t.x) * (1.0 - lv));
            carPure = 1.0 - smoothstep(0.30, 0.36, t.x);
            carCol = mix(carCol, uLivC, lv);
            carCol = mix(carCol, mix(uLivC, vec3(1.0, 0.93, 0.55), 0.75), smoothstep(0.72, 0.78, t.x));
            lv = 0.0;
        }
        carPure *= 1.0 - clamp(lv + ink, 0.0, 1.0);
        carCol = mix(carCol, uLivC, clamp(lv, 0.0, 1.0));
        carCol = mix(carCol, uLiv.x > 4.5 ? vec3(0.010, 0.030, 0.12) : vec3(0.012, 0.012, 0.018), ink);
    }
    carRefl = uFin.y; carGloss = uFin.x;
}
if (isCarbon > 0.5) {
    vec2 g = vRest.xz * 55.0; g.y += vRest.y * 55.0;
    float ck = step(0.5, fract((floor(g.x) + floor(g.y)) * 0.5));
    carCol *= mix(1.0, 0.72 + 0.56 * ck, 1.0 - smoothstep(0.2, 0.7, fwidth(g.x) + fwidth(g.y)));
}
if (isPlate > 0.5 && vRest.z > 0.0) {
    vec2 q = vec2(vRest.x / 0.44 + 0.5, (vRest.y - uPlate.x) / 0.112 + 0.5);
    float t = texture2D(uAtlas, vec2(0.75 + 0.25 * clamp(q.x, 0.0, 1.0), 0.5 + 0.5 * clamp(q.y, 0.0, 1.0)), -0.5).g;
    carCol = mix(carCol, vec3(0.02, 0.025, 0.05), smoothstep(0.4, 0.6, t));
}
// wear: scratches and bare metal where the body was hit, soot with heavy damage
{
    float zone = max(max(uDmg.x * smoothstep(0.35, 0.95, -vRest.z / uBox.y), uDmg.y * smoothstep(0.35, 0.95, vRest.z / uBox.y)),
        max(uDmg.z * smoothstep(0.3, 0.9, -vRest.x / uBox.x), uDmg.w * smoothstep(0.3, 0.9, vRest.x / uBox.x)));
    float wear = max(vAux.y * 1.1, zone * 0.52);
    if (wear > 0.02 && gl_FrontFacing) {
        // long scrapes along the car, broken up by patches
        float s1 = nrNoise(vec2((vRest.z - vRest.x * 0.6) * 2.2, (vRest.y + vRest.x * 0.25) * 62.0) + 3.0);
        float s2 = nrNoise(vRest.zy * vec2(5.0, 8.0) + vRest.x * 5.0);
        float k = s1 * 0.62 + s2 * 0.38;
        float m = smoothstep(0.015, 0.04, wear * 0.66 - k + 0.06) * step(0.5, isPaint + isCarbon);
        float deep = smoothstep(0.015, 0.04, wear * 0.66 - k - 0.05) * isPaint;
        carCol = mix(carCol, carCol * 0.52 + 0.035, m);
        carCol = mix(carCol, vec3(0.36, 0.38, 0.42), deep);
        carPure *= 1.0 - m;
        carRefl *= 1.0 - 0.6 * m; carGloss *= 1.0 - 0.8 * m;
        float soot = smoothstep(0.55, 1.0, wear) * smoothstep(0.35, 0.6, nrNoise(vRest.xz * 4.0 + vRest.y * 3.0));
        carCol = mix(carCol, vec3(0.03, 0.028, 0.035), soot * 0.8);
    }
}
float carAo = vAux.x;
carCol *= mix(vec3(0.42, 0.40, 0.56), vec3(1.0), smoothstep(0.12, 0.62, carAo));
diffuseColor.rgb = carCol;
`
const EMISSIVE = /* glsl */`
{
    vec3 V = normalize(vViewPosition);
    vec3 nW = inverseTransformDirection(normal, viewMatrix);
    vec3 rW = inverseTransformDirection(reflect(-V, normal), viewMatrix);
    float nv = saturate(dot(normal, V));
    float fr = 1.0 - nv;
    // colour shift of metallic, pearl and chameleon paint, in clean steps
    if (isPaint > 0.5 && uFin.z > 0.01) {
        float s = smoothstep(0.30, 0.36, fr) * 0.45 + smoothstep(0.58, 0.64, fr) * 0.55;
        if (uFin2.x > 4.5) { s = smoothstep(0.16, 0.24, fr + nW.y * 0.12) * 0.5 + smoothstep(0.42, 0.50, fr + nW.y * 0.12) * 0.5; }
        if (uFin2.x < 1.5) s = (1.0 - smoothstep(0.24, 0.30, fr)) * 0.55;
        if (uFin2.x > 1.5 && uFin2.x < 2.5) s = 0.0;
        diffuseColor.rgb = mix(diffuseColor.rgb, uPaintB * (diffuseColor.rgb / max(uPaint, vec3(0.02))) , s * carPure * 0.85);
        if (uFin.w > 0.01) {
            vec2 g = floor((vRest.xz + vRest.y * vec2(0.7, 1.3)) * 230.0);
            float fl = nrHash(g) ;
            diffuseColor.rgb += uPaintB * step(0.975, fl) * uFin.w * 0.12 * carPure * (1.0 - smoothstep(4.0, 9.0, length(vViewPosition)));
        }
    }
    vec2 env = carEnv(rW);
    if (uRig.x > 0.0) env.x *= 0.42;
    vec3 skyC = mix(uFogC, vec3(1.0), 0.35 * (1.0 - uNight));
    float F = mix(0.26, 1.0, smoothstep(0.35, 0.95, fr) * smoothstep(0.35, 0.95, fr));
    float chrome = step(1.5, vPar.z) * step(vPar.z, 2.5);
    if (isPaint > 0.5 && uFin2.x > 3.5 && uFin2.x < 4.5) chrome = 1.0;
    if (chrome > 0.5) {
        vec3 tint = isPaint > 0.5 ? mix(vec3(1.0), diffuseColor.rgb * 1.5 + 0.12, 0.62) : diffuseColor.rgb;
        vec3 c = mix(vec3(0.10, 0.10, 0.14), skyC, env.x);
        c = mix(c, vec3(0.05, 0.05, 0.08), (1.0 - env.y) * smoothstep(-0.42, -0.36, rW.y) * 0.8);
        totalEmissiveRadiance += c * tint * 0.82 * mix(0.55, 1.0, carAo);
        diffuseColor.rgb *= 0.10;
    } else {
        diffuseColor.rgb *= 1.0 - 0.16 * (1.0 - env.y) * carRefl * step(0.5, isPaint);
        totalEmissiveRadiance += mix(skyC, min(diffuseColor.rgb * 1.7 + 0.03, vec3(1.0)), 0.45 * isPaint) * env.x * env.y * F * carRefl * 0.52 * smoothstep(0.25, 0.6, carAo);
    }
    float rig = rigMirror(rW, 0.015);
    if (rig > 0.0) totalEmissiveRadiance += vec3(1.0, 0.94, 0.84) * rig * (chrome > 0.5 ? 0.9 : carRefl * (0.42 + 0.58 * F)) * smoothstep(0.2, 0.5, carAo);
    // lamp glow, and a little fill so the cars stay readable at night
    totalEmissiveRadiance += diffuseColor.rgb * (vAux.z + 0.14 * uNight);
}
`

// only lamps may be brighter than white, so paint never glows
const FINAL = 'if (vAux.z < 0.9) outgoingLight = min(outgoingLight, vec3(0.97));'

/** A blown tyre sags to the rim and wobbles in shreds. `aBlow` is a per-wheel flag. */
const VERT_WHEEL = VERT + /* glsl */`
#ifdef USE_INSTANCING
float nrBlown = aBlow;
if (nrBlown > 0.5 && nrC == ${cid.rubber} || nrBlown > 0.5 && nrC == ${cid.gap}) {
    float r = length(transformed.yz), a = atan(transformed.z, transformed.y);
    float k = 0.80 + 0.06 * sin(a * 7.0) + 0.05 * sin(a * 17.0 + 1.0);
    transformed.yz *= mix(1.0, k, smoothstep(uBlowR * 0.70, uBlowR * 0.95, r));
    transformed.x *= 1.0 + 0.16 * sin(a * 9.0);
}
#endif
`

/** `u` is shared by all meshes of one car. `wheel` = instanced wheels, `parked` = instanced cars painted by instanceColor. */
export function carMaterial(u: CarUniforms, kind: 'car' | 'wheel' | 'parked' = 'car'): THREE.Material {
    const wheel = kind === 'wheel', parked = kind === 'parked'
    return toonMaterial({
        name: 'car', side: parked ? THREE.FrontSide : THREE.DoubleSide, gloss: 1, glossSize: 0.8, rim: 0.35, hero: !parked, soft: 0.02,
        glsl: {
            key: 'car-' + kind, uniforms: u as unknown as Record<string, THREE.IUniform>,
            parsVertex: PARS_V + (wheel ? 'uniform float uBlowR; attribute float aBlow;' : ''), parsFragment: PARS_F, vertex: wheel ? VERT_WHEEL : VERT, albedo: ALBEDO, emissive: EMISSIVE, final: FINAL,
        },
    })
}

const TINT: [string, number][] = [['#5d8496', 0.12], ['#2c4250', 0.45], ['#16202a', 0.74], ['#0a0d13', 0.94]]

export function glassMaterial(): THREE.Material & { uniforms2: { uTint: { value: THREE.Color }, uA: { value: number }, uRig: { value: THREE.Vector4 }, uRigZ: { value: number } } } {
    const u = { uTint: { value: new THREE.Color() }, uA: { value: 0.2 }, uRig: { value: NO_RIG }, uRigZ: { value: 0 } }
    const m = toonMaterial({
        name: 'carGlass', color: '#ffffff', transparent: true, gloss: 0.5, glossSize: 0.93, depthWrite: false, hero: true, lamp: 0.2,
        glsl: {
            key: 'carGlass3', uniforms: u, parsVertex: 'attribute vec4 aRest; attribute vec4 aCls; varying vec4 vRest; varying float vWear;', vertex: 'vRest = aRest; vWear = aCls.z / 255.0;',
            parsFragment: RIG_PARS + /* glsl */`varying vec4 vRest; varying float vWear; uniform vec3 uTint; uniform float uA;
uniform vec4 uDummy;`,
            albedo: 'diffuseColor = vec4(uTint, uA);',
            emissive: /* glsl */`
{
    vec3 V = normalize(vViewPosition);
    vec3 rW = inverseTransformDirection(reflect(-V, normal), viewMatrix);
    float fr = 1.0 - saturate(dot(normal, V));
    vec3 skyC = mix(uFogC, vec3(1.0), 0.45 * (1.0 - uNight));
    float w = fwidth(rW.y) + 0.004;
    float sky = smoothstep(0.02 - w, 0.02 + w, rW.y);
    // two diagonal streaks that slide over the glass
    float d = rW.x * 0.9 + rW.z * 0.7 + rW.y * 0.9 + dot(vWorld, vec3(0.02, 0.0, 0.02));
    float wd = fwidth(d) + 0.003, q = fract(d * 1.25);
    float st = smoothstep(0.30 - wd, 0.30 + wd, q) * (1.0 - smoothstep(0.52 - wd, 0.52 + wd, q)) + smoothstep(0.58 - wd, 0.58 + wd, q) * (1.0 - smoothstep(0.63 - wd, 0.63 + wd, q));
    float a = sky * (0.03 + 0.55 * smoothstep(0.45, 0.95, fr)) + st * sky * 0.16;
    float cr = 0.0;
    if (vWear > 0.05) { vec2 g = vRest.zy * 14.0 + vRest.x * 9.0; float n = abs(nrNoise(g) - 0.5) + abs(nrNoise(g * 2.3 + 4.0) - 0.5) * 0.6; cr = (1.0 - smoothstep(0.02, 0.06, n)) * smoothstep(0.1, 0.4, vWear); }
    a = max(a, rigMirror(rW, 0.02) * 0.62);
    a = max(a, cr * 0.85);
    totalEmissiveRadiance += mix(skyC, vec3(0.95), cr) * a;
    diffuseColor.a = a + uA * (1.0 - a);
    diffuseColor.rgb *= (1.0 - a);
}`,
        },
    })
    softBlend(m)
    // colour is premultiplied by hand above so reflections stay bright on clear glass
    m.blendSrc = THREE.OneFactor
    const prev = m.onBeforeCompile
    m.onBeforeCompile = (s, r) => {
        prev.call(m, s, r)
        s.fragmentShader = s.fragmentShader.replace('uniform vec4 uDummy;', '').replace('#include <opaque_fragment>', '#include <opaque_fragment>\n gl_FragColor.rgb = outgoingLight;')
            .replace('albedoPre', '')
    }
    return Object.assign(m, { uniforms2: u })
}

export function applyTint(m: ReturnType<typeof glassMaterial>, tint: number) {
    const [c, a] = TINT[THREE.MathUtils.clamp(tint | 0, 0, 3)]
    m.uniforms2.uA.value = a
    m.uniforms2.uTint.value.set(c).multiplyScalar(a)
}

/** Tells paint and glass which light rig hangs over them (scene.userData.studio), none in a race. */
export function applyStudio(u: CarUniforms, glass: ReturnType<typeof glassMaterial>, s: Studio | undefined) {
    u.uRig.value = glass.uniforms2.uRig.value = s?.rig ?? NO_RIG
    u.uRigZ.value = glass.uniforms2.uRigZ.value = s?.z ?? 0
}
