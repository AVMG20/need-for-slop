// Streams and lakes above sea level: a ribbon of water that the ground cuts to its shape. Where the bed drops it turns white.
import * as THREE from 'three'
import { toonMaterial } from '../look'
import type { Palette } from '../look/palettes'
import { STREAMS } from '../../shared/world'
import { Geo } from './geo'

/** Metres of water under the banks on both sides, so the shore follows the ground. */
const under = (width: number) => Math.min(12, width)

/** Height of the stream or lake whose ribbon covers a place, if any. */
export function streamAt(x: number, z: number): number | null {
    for (const { points: p } of STREAMS) for (let i = 0; i + 1 < p.length; i++) {
        const [ax, az, y, w] = p[i], dx = p[i + 1][0] - ax, dz = p[i + 1][1] - az, u = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)))
        if (Math.hypot(ax + dx * u - x, az + dz * u - z) < w / 2 + under(w)) return y + (p[i + 1][2] - y) * u
    }
    return null
}

export function buildStreams(b: { minX: number, maxX: number, minZ: number, maxZ: number }, P: Palette): THREE.Object3D[] {
    const near = STREAMS.filter(s => s.points.some(p => p[0] > b.minX - 200 && p[0] < b.maxX + 200 && p[1] > b.minZ - 200 && p[1] < b.maxZ + 200))
    if (!near.length) return []
    const g = new Geo({ position: 3, normal: 3, aW: 4 })
    for (const { points: p } of near) {
        let s = 0, prev = -1
        for (let i = 0; i < p.length; i++) {
            const a = p[Math.max(0, i - 1)], c = p[Math.min(p.length - 1, i + 1)], dx = c[0] - a[0], dz = c[1] - a[1], l = Math.hypot(dx, dz) || 1
            if (i) s += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1], p[i][2] - p[i - 1][2])
            const fall = Math.min(1, Math.max(0, (a[2] - c[2]) / l * 1.6 - 0.25)), hw = p[i][3] / 2 + under(p[i][3]) * (1 - fall * 0.7), base = g.n
            for (const u of [-1, 0, 1]) g.v(p[i][0] - dz / l * hw * u, p[i][2], p[i][1] + dx / l * hw * u, dx / l * fall, 1 - fall * 0.6, dz / l * fall, hw * u, s, fall, p[i][3])
            // a real drop is a waterfall: the scenery builds that
            if (prev >= 0 && p[i - 1][2] - p[i][2] < 2) for (const k of [0, 1]) g.quad(prev + k, prev + k + 1, base + k + 1, base + k)
            prev = base
        }
    }
    const c = (s: string) => ({ value: new THREE.Color(s) }), night = P.night > 0.5
    const o = new THREE.Mesh(g.build(), toonMaterial({
        name: 'stream', ink: 0, lamp: 0.7, side: THREE.DoubleSide,
        glsl: {
            key: 'stream', pars: 'varying vec4 vW;', parsVertex: 'attribute vec4 aW;', vertex: 'vW = aW;', parsFragment: 'uniform vec3 uDeepS, uShalS, uSkyS;',
            uniforms: { uDeepS: c(night ? '#1c4560' : '#2f7f86'), uShalS: c(night ? '#2f6478' : '#5fb0a6'), uSkyS: c(P.sky[2]) },
            albedo: /* glsl */`
                vec2 w = vWorld.xz; vec3 V = normalize(cameraPosition - vWorld);
                float still = smoothstep(30.0, 60.0, vW.w), far = smoothstep(60.0, 400.0, length(cameraPosition - vWorld));
                float run = vW.y - uTime * mix(2.6, 0.3, still);
                float n = nrNoise(vec2(vW.x * 0.55, run * 0.16)), n2 = nrNoise(vec2(vW.x * 1.7 + 5.0, run * 0.42));
                vec3 c = mix(uDeepS, uShalS, smoothstep(0.50, 0.54, n * 0.6 + n2 * 0.4) * 0.6);
                c = mix(c, uSkyS, pow(1.0 - max(0.0, V.y), 3.0) * 0.55);
                // foam strokes in the current, a white sheet over the falls and churning water below them
                float foam = smoothstep(0.66, 0.69, n2 * 0.7 + n * 0.3) * (1.0 - still) * (1.0 - far);
                float sheet = vW.z * smoothstep(0.30, 0.36, nrNoise(vec2(vW.x * 1.5, (vWorld.y + uTime * 9.0) * 0.22)) + vW.z * 0.12);
                c = mix(c, vec3(0.90, 0.95, 0.95), max(foam * 0.75, smoothstep(0.1, 0.5, sheet)));
                diffuseColor.rgb = c;`,
        },
    }))
    o.receiveShadow = true
    o.name = 'streams'
    return [o]
}
