// The driving surface. One ribbon per route; everything on it (lanes, tar, patches, rubber, dirt ruts, raked gravel) is painted
// by the shader in road metres with exact anti-aliasing, so lines stay thin and clean from the bumper to the horizon.
import * as THREE from 'three'
import { toonMaterial } from '../look'
import { EDGE, SURF } from '../track'
import { Geo, racingLine, type Part } from './geo'
import type { RoadStyle } from './style'
import type { Crossing } from './side'
import type { Nearest, TrackIndex } from './trackIndex'

const PARS = /* glsl */`
varying vec4 vRoad;      // lat, s, half width, distance to the barrier
varying vec4 vInfo;      // dirt, gravel, paint, racing line offset
varying vec2 vMore;      // braking, open run-off
`
const FRAG = /* glsl */`
uniform vec3 uAsph, uPatch, uGutter, uDirt, uDirtD, uGravel, uVerge, uVergeD, uLine, uCentre;
uniform float uWet, uCracks;
float nrRoadMask;
float cov(float x, float a, float b, float w) { return clamp((min(b, x + w * 0.5) - max(a, x - w * 0.5)) / w, 0.0, 1.0); }
float dashI(float x, float k) { return floor(x) * k + min(fract(x), k); }
float dash(float s, float period, float on, float w) { float k = on / period; return clamp((dashI((s + w * 0.5) / period, k) - dashI((s - w * 0.5) / period, k)) * period / w, 0.0, 1.0); }
float stripe(float x, float c, float half_, float w) { return cov(x, c - half_, c + half_, w); }
`
const ALBEDO = (st: RoadStyle) => /* glsl */`
{
    float lat = vRoad.x, s = vRoad.y, hw = vRoad.z, al = abs(lat);
    float fl = max(fwidth(lat), 1e-4), fs = max(fwidth(s), 1e-4);
    float near = 1.0 - smoothstep(0.06, 0.45, fl), mid = 1.0 - smoothstep(0.5, 2.5, fs);
    vec2 w = vWorld.xz;
    float n1 = nrNoise(vec2(lat * 0.16 + 3.7, s * 0.021)), n2 = nrNoise(w * 0.9), n3 = nrNoise(w * 0.23 + 11.0);

    // ---- asphalt ------------------------------------------------------------------------------------------------------
    vec3 a = uAsph * (0.955 + 0.075 * smoothstep(0.42, 0.56, n1));
    float nL = ${st.lanes}.0, lw = 2.0 * hw / nL;
    // repaired rectangles with a tar edge
    float cs = floor(s / 13.0), ln = clamp(floor((lat + hw) / max(3.0, lw * 0.5)), 0.0, 7.0);
    float hc = nrHash(vec2(cs, ln) + 3.1), pw = max(3.0, lw * 0.5);
    if (hc > 0.93) {
        float a0 = cs * 13.0 + 1.0 + 3.0 * nrHash(vec2(cs, 7.0)), a1 = a0 + 3.0 + 6.0 * nrHash(vec2(cs, 9.0));
        float b0 = -hw + ln * pw + 0.25, b1 = b0 + pw - 0.5;
        float in_ = cov(s, a0, a1, fs) * cov(lat, b0, b1, fl), inn = cov(s, a0 + 0.07, a1 - 0.07, fs) * cov(lat, b0 + 0.07, b1 - 0.07, fl);
        a = mix(a, uPatch * 0.84, in_ * 0.9 * step(al, hw)); a = mix(a, uPatch * (0.97 + 0.05 * nrHash(vec2(cs, 1.0))), inn * step(al, hw));
    }
    // rubber on the racing line, skid marks where they brake
    float rl = lat - vInfo.w;
    a *= 1.0 - 0.085 * exp(-rl * rl * 0.32);
    float sk = 0.0;
    for (int k = 0; k < 3; k++) {
        float o = (nrNoise(vec2(s * 0.011, float(k) * 13.0 + 5.0)) - 0.5) * 4.2;
        float gate = smoothstep(0.50, 0.62, nrNoise(vec2(s * 0.045 + float(k) * 31.0, 2.0)));
        sk += (stripe(rl - o, 0.74, 0.10, fl) + stripe(rl - o, -0.74, 0.10, fl)) * gate;
    }
    a *= 1.0 - 0.30 * min(1.0, sk) * smoothstep(0.1, 0.6, vMore.x);
    // tar: lane seams, slab joints, a few long cracks
    float seam = stripe(al, hw * 0.5, 0.022, fl) + stripe(lat + 0.25, 0.0, 0.022, fl);
    float js = s + 0.5 * n3; seam += dash(js, 27.0, 0.05, fs) * 0.8;
    float cr = 0.0;
    for (int k = 0; k < 2; k++) {
        // one long crack per stretch of road: runs along, wanders, and ends somewhere
        float K = 38.0 + 17.0 * float(k), sc = s + float(k) * 21.0, id = floor(sc / K), u = fract(sc / K), h = nrHash(vec2(id, 5.0 + float(k)));
        float c0 = (nrHash(vec2(id, 11.0 + float(k))) * 2.0 - 1.0) * hw * 0.8;
        float wob = (nrNoise(vec2(s * 0.16, id)) - 0.5) * 2.6 + (nrNoise(vec2(s * 0.9, id + 4.0)) - 0.5) * 0.45;
        float len = smoothstep(0.0, 0.12, u) * smoothstep(0.75, 0.6, u);
        cr += stripe(lat, c0 + wob, 0.030 * len + 0.001, fl) * step(1.0 - ${st.cracks.toFixed(2)} * 0.75, h) * step(0.01, len);
        // and a short one across
        float y0 = id * K + K * 0.4 + (nrNoise(vec2(lat * 0.5, id)) - 0.5) * 2.2 + (nrNoise(vec2(lat * 2.6, id)) - 0.5) * 0.4;
        cr += stripe(sc, y0, 0.026, fs) * step(1.0 - ${st.cracks.toFixed(2)} * 0.6, nrHash(vec2(id, 17.0 + float(k)))) * step(lat * (h > 0.5 ? 1.0 : -1.0), hw * 0.3);
    }
    a = mix(a, a * 0.70, clamp(seam * 0.55 + cr * 0.8, 0.0, 1.0) * step(al, hw + 0.4));
    // short painted grain: gives speed at the wheels without becoming noise
    a *= 1.0 + near * 0.035 * (step(0.80, nrNoise(vec2(lat * 7.0, s * 0.9))) - step(0.80, nrNoise(vec2(lat * 6.0 + 40.0, s * 0.8))));
    // hard shoulder / gutter
    float sh = smoothstep(hw - fl, hw + fl, al);
${st.kind === 'city' || st.kind === 'industrial' ? /* glsl */`
    vec3 gut = uGutter * (1.0 - 0.16 * dash(s, 3.0, 0.035, fs));
    a = mix(a, gut, sh * 0.85);
    a *= 1.0 - 0.18 * stripe(al, hw + 0.03, 0.03, fl);
` : st.kind === 'circuit' ? /* glsl */`
    a = mix(a, mix(uGutter, vec3(0.05, 0.22, 0.42), 0.30), sh * 0.55);
` : /* glsl */`
    float rag = hw + 0.35 + (n2 - 0.5) * 0.7 + (nrNoise(w * 3.1) - 0.5) * 0.25;
    a = mix(a, uGutter, smoothstep(rag - fl, rag + fl + 0.02, al));
`}

    // ---- paint --------------------------------------------------------------------------------------------------------
    float chip = mix(0.93, 1.0 - 0.75 * smoothstep(0.66, 0.70, nrNoise(w * 5.0) * 0.6 + nrNoise(w * 13.0) * 0.4), near) * vInfo.z;
    float edge = stripe(al, hw - 0.32, ${st.kind === 'circuit' ? '0.10' : '0.075'}, fl), cen = 0.0, lane = 0.0;
${st.centreStyle === 0 ? 'cen = stripe(al, 0.16, 0.065, fl);' : st.centreStyle === 1 ? 'cen = stripe(lat, 0.0, 0.07, fl) * dash(s, 9.0, 3.6, fs);' : st.centreStyle === 2 ? 'cen = stripe(lat, -0.14, 0.055, fl) + stripe(lat, 0.14, 0.055, fl) * dash(s, 9.0, 3.6, fs);' : ''}
${st.lanes >= 4 ? 'lane = stripe(al, hw * 0.5, 0.065, fl) * dash(s, 9.0, 3.0, fs);' : ''}
    a = mix(a, uLine, (edge + lane) * chip * 0.95);
    a = mix(a, uCentre, cen * chip * 0.95);

    // ---- dirt road ----------------------------------------------------------------------------------------------------
    float dn = nrNoise(vec2(lat * 0.55, s * 0.07)), dn2 = nrNoise(w * 1.7);
    float dMask = smoothstep(0.5 - 0.02, 0.5 + 0.02, vInfo.x + (nrNoise(w * 0.7) - 0.5) * 0.7 * step(0.01, vInfo.x) * step(vInfo.x, 0.99));
    if (vInfo.x > 0.001) {
        vec3 d = mix(uDirt, uDirtD, 0.45 * smoothstep(0.52, 0.56, dn));
        float rut = 0.0;
        for (int k = -1; k <= 1; k += 2) { float r = lat - float(k) * 1.7 - (nrNoise(vec2(s * 0.02, float(k) + 9.0)) - 0.5) * 1.6; rut += smoothstep(0.62 + fl, 0.5 - fl, abs(r) + (dn2 - 0.5) * 0.18); }
        d = mix(d, uDirtD * 0.92, min(1.0, rut) * 0.62);
        // loose stones: little lit chips with a dark side
        vec2 g = w * 1.9, gi = floor(g), gf = fract(g) - 0.5 - (vec2(nrHash(gi), nrHash(gi + 9.0)) - 0.5) * 0.5;
        float st_ = step(0.80, nrHash(gi + 4.0)) * near, r_ = 0.07 + 0.09 * nrHash(gi + 2.0);
        d = mix(d, uDirtD * 0.6, st_ * smoothstep(r_ + 0.05, r_, length(gf - vec2(0.03, 0.03))));
        d = mix(d, uDirt * 1.28, st_ * smoothstep(r_ + 0.03, r_ - 0.01, length(gf)));
        // ragged edges run out into the ground
        float re = hw - 0.5 + (n2 - 0.5) * 1.5;
        d = mix(d, mix(uDirt, uVerge, 0.35) * 1.05, smoothstep(re - 0.03 - fl, re + 0.03 + fl, al));
        a = mix(a, d, dMask);
    }
    // ---- gravel road and run-off --------------------------------------------------------------------------------------
    float ro = vMore.y * smoothstep(hw + 0.25 - fl, hw + 0.25 + fl, al + (n2 - 0.5) * 0.35);
    float gv = max(ro, smoothstep(0.48, 0.52, vInfo.y));
    if (gv > 0.001) {
        vec3 g = uGravel;
        float rake = ro > 0.0 ? abs(fract((al + 0.12 * sin(s * 0.35)) * 1.6) - 0.5) * 2.0 : nrNoise(vec2(lat * 1.4, s * 0.12));
        g *= 1.0 - 0.11 * smoothstep(0.45, 0.6, rake) * (1.0 - smoothstep(0.1, 0.35, fl));
        vec2 q = w * 3.2, qi = floor(q); float k = nrHash(qi);
        g *= 1.0 + near * (step(0.88, k) * 0.12 - step(k, 0.10) * 0.12) * step(length(fract(q) - 0.5), 0.34);
        a = mix(a, g, gv);
        a *= 1.0 - 0.14 * vMore.y * stripe(al, hw + 0.25, 0.05, fl);
    }
    // ---- behind the barrier -------------------------------------------------------------------------------------------
    float vg = smoothstep(vRoad.w + 0.25, vRoad.w + 0.35, al);
    a = mix(a, mix(uVerge, uVergeD, smoothstep(0.50, 0.54, n3)), vg);

    // ---- wet ----------------------------------------------------------------------------------------------------------
    nrRoadMask = 0.0;
    if (uWet > 0.0) {
        float pud = smoothstep(0.50, 0.58, nrNoise(vec2(lat * 0.22, s * 0.055) + 21.0) * 0.75 + n2 * 0.18 + 0.10 * smoothstep(hw * 0.7, hw, al));
        float k = (1.0 - vg) * (1.0 - gv) * (1.0 - dMask) * uWet;
        a *= 1.0 - (0.30 + 0.16 * pud) * k;
        nrRoadMask = -(0.42 + 0.50 * pud) * k;
    }
    diffuseColor.rgb = a;
}`

export function roadMaterial(st: RoadStyle, wet: number, branch: boolean): THREE.Material {
    const c = (s: string) => ({ value: new THREE.Color(s) })
    const m = toonMaterial({
        ink: 0, polygonOffset: branch ? 1 : 0, name: 'road',
        glsl: {
            key: `road-${st.kind}-${st.centreStyle}-${st.lanes}-${st.cracks}`,
            uniforms: {
                uAsph: c(st.asphalt), uPatch: c(st.patch), uGutter: c(st.gutter), uDirt: c(st.dirt), uDirtD: c(st.dirtDark), uGravel: c(st.gravel), uVerge: c(st.verge), uVergeD: c(st.vergeDark),
                uLine: c(st.line), uCentre: c(st.centre), uWet: { value: wet }, uCracks: { value: st.cracks },
            },
            pars: PARS, parsVertex: 'attribute vec4 aRoad, aInfo; attribute vec2 aMore;', parsFragment: FRAG,
            vertex: 'vRoad = aRoad; vInfo = aInfo; vMore = aMore;', albedo: ALBEDO(st),
        },
    })
    m.defines = { ...m.defines, NR_MASK: 'nrRoadMask' }
    return m
}

const VERGE = 3.6

export function buildSurface(p: Part, index: TrackIndex, cross: Crossing[] = []): THREE.BufferGeometry {
    const { t, i0, i1, branch } = p
    const g = new Geo({ position: 3, normal: 3, aRoad: 4, aInfo: 4, aMore: 2 })
    const { line, brake } = racingLine(t)
    const main: Nearest = { t: null, idx: -1, dist: Infinity, lat: 0, wall: 0 }
    let prev = -1
    for (let i = i0; i <= i1; i++) {
        const hw = t.hw[i], wl = t.wallL[i], wr = t.wallR[i]
        const verge = t.bridge[i] ? 0.45 : VERGE, vL = t.openL[i] ? 0.2 : verge, vR = t.openR[i] ? 0.2 : verge
        const lats = [-wl - vL, -wl - 0.3, -hw, -hw * 0.5, 0, hw * 0.5, hw, wr + 0.3, wr + vR]
        // surface normal: right x tangent (roads have no camber)
        const nx = -t.ty[i] * t.tx[i], ny = 1 - t.ty[i] * t.ty[i], nz = -t.ty[i] * t.tz[i], nl = Math.hypot(nx, ny, nz) || 1
        const dirt = t.surf[i] === SURF.dirt ? 1 : 0, grav = t.surf[i] === SURF.gravel ? 1 : 0
        const s = i * t.ds
        // no paint inside junctions and on shortcuts
        const paint = branch || cross.some(c => Math.abs(t.deltaS(c.s, s)) < c.hw + (c.city ? 5.2 : 1.4)) ? 0 : 1
        const base = g.n
        lats.forEach((lat, k) => {
            const out = k === 0 || k === lats.length - 1
            const open = lat < 0 ? t.edgeL[i] === EDGE.open : t.edgeR[i] === EDGE.open
            const drop = out && !(lat < 0 ? t.openL[i] : t.openR[i]) ? 0.55 : 0
            const x = t.px[i] + t.rx[i] * lat, z = t.pz[i] + t.rz[i] * lat
            let y = t.py[i] - drop
            // a shortcut slips under the main road where the two overlap
            if (branch) { const n = index.nearest(x, z, 40, main, t); if (n.t && n.dist < n.t.hw[n.idx] + 1) y = Math.min(y, n.t.py[n.idx] - 0.07) }
            g.v(x, y, z, nx / nl, ny / nl, nz / nl,
                lat, s, hw, lat < 0 ? wl : wr, dirt, grav, paint, line[i], brake[i], open ? 1 : 0)
        })
        if (prev >= 0 && !(t.gap[i] && t.gap[i - 1] !== undefined && (t.gap[i] || t.gap[i - 1]))) {
            for (let k = 0; k < lats.length - 1; k++) g.quad(prev + k, prev + k + 1, base + k + 1, base + k)
        }
        prev = base
    }
    return g.build()
}
