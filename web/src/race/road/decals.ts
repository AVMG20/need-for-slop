// Painted shapes on the road: crosswalks, stop lines, turn arrows, start grid, checkered lines, manholes, shortcut lanes.
import * as THREE from 'three'
import { softBlend, toonMaterial } from '../look'
import type { Track } from '../track'
import { at, Geo } from './geo'
import { SIGN_GLSL, signUv } from './signs'

export const enum Decal { Solid, Zebra, Checker, Grid, Atlas, Manhole, Hatch, Dashes }

export class Decals {
    private g = new Geo({ position: 3, normal: 3, uv: 2, aD: 4, aE: 4 })
    private p = new THREE.Vector3()
    private c = new THREE.Color()
    constructor(private signs: THREE.Texture, private wet: number) {}

    /** Rectangle on the road from s0 to s1 (metres along) and lat0 to lat1 (metres across). */
    add(t: Track, type: Decal, s0: number, s1: number, lat0: number, lat1: number, color: string, cell?: string, flip = false) {
        const n = Math.max(1, Math.ceil((s1 - s0) / 1.5)), w = lat1 - lat0, h = s1 - s0
        const u = cell ? signUv(cell) : [0, 0, 1, 1]
        this.c.set(color)
        let prev = -1
        for (let k = 0; k <= n; k++) {
            const y = h * k / n, i = t.idxAt(s0 + y), ny = 1 - t.ty[i] * t.ty[i], nx = -t.ty[i] * t.tx[i], nz = -t.ty[i] * t.tz[i], l = Math.hypot(nx, ny, nz) || 1
            const base = this.g.n
            for (const x of [0, 1]) {
                at(t, s0 + y, lat0 + w * x, 0.012, this.p)
                const fx = flip ? 1 - x : x, fy = flip ? 1 - y / h : y / h
                this.g.v(this.p.x, this.p.y, this.p.z, nx / l, ny / l, nz / l, u[0] + (u[2] - u[0]) * fx, u[1] + (u[3] - u[1]) * fy, w * x, y, w, h, type, this.c.r, this.c.g, this.c.b)
            }
            if (prev >= 0) this.g.quad(prev, prev + 1, base + 1, base)
            prev = base
        }
    }

    build(): THREE.Mesh | null {
        if (this.g.empty) return null
        const m = softBlend(toonMaterial({
            name: 'road-paint', transparent: true, polygonOffset: -2, ink: 0,
            glsl: {
                key: 'decals', pars: 'varying vec4 vD; varying vec4 vE; varying vec2 vDUv;', parsVertex: 'attribute vec4 aD, aE;', vertex: 'vD = aD; vE = aE; vDUv = uv;',
                uniforms: { uSigns: { value: this.signs }, uWet: { value: this.wet } },
                parsFragment: SIGN_GLSL + /* glsl */`
                    uniform float uWet;
                    float bx(float x, float a, float b, float w) { return clamp((min(b, x + w * 0.5) - max(a, x - w * 0.5)) / w, 0.0, 1.0); }
                    float per(float x, float k) { return floor(x) * k + min(fract(x), k); }
                    float bars(float x, float period, float on, float w) { float k = on / period; return clamp((per((x + w * 0.5) / period, k) - per((x - w * 0.5) / period, k)) * period / w, 0.0, 1.0); }`,
                albedo: /* glsl */`
                    vec2 p = vD.xy, sz = vD.zw; vec2 f = max(fwidth(p), vec2(1e-4)); float ty = vE.x;
                    float a = bx(p.x, 0.0, sz.x, f.x) * bx(p.y, 0.0, sz.y, f.y);
                    vec3 col = vE.yzw;
                    vec2 sgn = signAt(vDUv);
                    if (ty < 0.5) { }
                    else if (ty < 1.5) a *= bars(p.x, 1.0, 0.52, f.x);
                    else if (ty < 2.5) { float q = 0.55; float cx = bars(p.x, q * 2.0, q, f.x), cy = bars(p.y, q * 2.0, q, f.y); col = mix(vec3(0.035, 0.037, 0.05), vec3(0.88, 0.87, 0.83), cx * cy + (1.0 - cx) * (1.0 - cy)); }
                    else if (ty < 3.5) { a *= max(bx(p.y, sz.y - 0.16, sz.y, f.y), max(bx(p.x, 0.0, 0.16, f.x), bx(p.x, sz.x - 0.16, sz.x, f.x)) * bx(p.y, sz.y - 1.5, sz.y, f.y)); }
                    else if (ty < 4.5) a = sgn.x;
                    else if (ty < 5.5) { vec2 q = p - sz * 0.5; float r = length(q), w = max(f.x, f.y); a = bx(r, 0.0, sz.x * 0.46, w);
                        float ring = bx(r, sz.x * 0.38, sz.x * 0.41, w) + bx(r, sz.x * 0.44, sz.x * 0.46, w); col *= 1.0 - 0.45 * ring - 0.25 * bars(q.x + 2.0, 0.12, 0.05, f.x) * bx(r, 0.0, sz.x * 0.36, w) * bars(q.y + 2.0, 0.12, 0.05, f.y); }
                    else if (ty < 6.5) a *= bars(p.x + p.y, 1.8, 0.8, f.x + f.y);
                    else a *= bars(p.y, 4.0, 2.2, f.y);
                    float near = 1.0 - smoothstep(0.02, 0.12, f.x);
                    a *= mix(0.94, 1.0 - 0.6 * smoothstep(0.72, 0.76, nrNoise(vWorld.xz * 4.0) * 0.55 + nrNoise(vWorld.xz * 11.0) * 0.45), near);
                    diffuseColor = vec4(col, a * (1.0 - 0.35 * uWet));`,
            },
        }))
        const o = new THREE.Mesh(this.g.build(), m)
        o.receiveShadow = true
        o.renderOrder = -5
        return o
    }
}
