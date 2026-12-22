// Stylised sea at y = 0: three flat tones by depth, slow painted strokes, a sun path and foam lines that run up the shore.
import * as THREE from 'three'
import { toonMaterial } from '../look'
import type { Palette } from '../look/palettes'

export interface SeaColors { deep: string, mid: string, shallow: string }

export function buildSea(bounds: { minX: number, maxX: number, minZ: number, maxZ: number }, ground: (x: number, z: number) => number, colors: SeaColors, P: Palette, y = 0): THREE.Mesh | null {
    const pad = 900, x0 = bounds.minX - pad, z0 = bounds.minZ - pad, w = bounds.maxX - bounds.minX + pad * 2, d = bounds.maxZ - bounds.minZ + pad * 2
    const N = 320, data = new Uint8Array(N * N)
    let any = false
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        const h = y - ground(x0 + (i + 0.5) / N * w, z0 + (j + 0.5) / N * d)
        if (h > 0) any = true
        // 0.5 = shoreline, 16 m of depth range
        data[j * N + i] = Math.max(0, Math.min(255, Math.round((h / 16 + 0.5) * 255)))
    }
    if (!any) return null
    const tex = new THREE.DataTexture(data, N, N, THREE.RedFormat)
    tex.magFilter = tex.minFilter = THREE.LinearFilter
    tex.unpackAlignment = 1
    tex.needsUpdate = true
    const S = 14000
    const geo = new THREE.PlaneGeometry(S, S, 40, 40).rotateX(-Math.PI / 2)
    const c = (s: string) => ({ value: new THREE.Color(s) })
    const m = toonMaterial({
        name: 'sea', ink: 0, lamp: 0.6,
        glsl: {
            key: 'sea', uniforms: { uDepth: { value: tex }, uRect: { value: new THREE.Vector4(x0, z0, 1 / w, 1 / d) }, uDeep: c(colors.deep), uMidC: c(colors.mid), uShal: c(colors.shallow), uSkyC: c(P.sky[2]), uSunC: c(P.sun) },
            parsFragment: /* glsl */`
                uniform sampler2D uDepth; uniform vec4 uRect; uniform vec3 uDeep, uMidC, uShal, uSkyC, uSunC;
                float nrGlint;`,
            albedo: /* glsl */`
                vec2 w = vWorld.xz; vec3 V = normalize(cameraPosition - vWorld);
                vec2 uv = (w - uRect.xy) * uRect.zw;
                float dep = (uv.x > 0.0 && uv.y > 0.0 && uv.x < 1.0 && uv.y < 1.0) ? (texture2D(uDepth, uv).r - 0.5) * 16.0 : 8.0;
                float dist = length(cameraPosition - vWorld), far = smoothstep(150.0, 900.0, dist);
                float n = nrNoise(w * 0.05 + uTime * 0.02), n2 = nrNoise(vec2(w.x * 0.11 + uTime * 0.10, w.y * 0.35 - uTime * 0.04)), n3 = nrNoise(vec2(w.x * 0.30 - uTime * 0.18, w.y * 0.9 + uTime * 0.10));
                float dj = dep + (n - 0.5) * 1.6;
                vec3 c = mix(uShal, uMidC, smoothstep(1.3, 1.5, dj)); c = mix(c, uDeep, smoothstep(4.6, 4.9, dj));
                // long brush strokes on the swell
                float str = smoothstep(0.60, 0.64, n2 * 0.65 + n3 * 0.35) * (1.0 - far);
                c = mix(c, mix(uShal, uSkyC, 0.35), str * 0.32);
                c *= 1.0 - 0.12 * smoothstep(0.62, 0.66, nrNoise(vec2(w.x * 0.10 - uTime * 0.08, w.y * 0.31 + 9.0))) * (1.0 - far);
                // sky on the far water
                float fr = pow(1.0 - max(0.0, V.y), 4.0); c = mix(c, uSkyC, fr * 0.28);
                // foam: a solid lip at the shore and two thin lines running in
                float fw = max(fwidth(dep), 1e-3), wob = (nrNoise(w * 0.35) - 0.5) * 0.7 + (nrNoise(w * 1.1 + uTime * 0.15) - 0.5) * 0.35;
                float lip = 1.0 - smoothstep(0.32, 0.36 + fw, dep + wob * 0.6 + 0.10 * sin(uTime * 0.8 + n * 9.0));
                float q = fract((dep + wob * 0.5) * 0.62 + uTime * 0.11);
                float line = smoothstep(0.90, 0.93, q) * (1.0 - smoothstep(1.4, 2.6, dep)) * step(0.30, nrNoise(w * 0.22 + 4.0));
                c = mix(c, vec3(0.94, 0.96, 0.95), max(lip, line * 0.85) * (1.0 - far));
                // sun path: broken into horizontal strokes
                vec3 R = reflect(-V, normalize(vec3((n2 - 0.5) * 0.10, 1.0, (n3 - 0.5) * 0.22)));
                nrGlint = smoothstep(0.9865, 0.989, dot(R, uSunDir)) * (0.6 + 0.4 * n3);
                diffuseColor.rgb = c;`,
            emissive: 'totalEmissiveRadiance += uSunC * nrGlint * mix(0.95, 0.45, uNight);',
        },
    })
    // the horizon stays a clear line of sea
    m.defines = { ...m.defines, NR_FOG: '0.42' }
    m.userData.depth = tex
    const o = new THREE.Mesh(geo, m)
    o.position.set((bounds.minX + bounds.maxX) / 2, y, (bounds.minZ + bounds.maxZ) / 2)
    o.receiveShadow = true
    o.renderOrder = 5
    o.name = 'sea'
    m.addEventListener('dispose', () => tex.dispose())
    return o
}
