// Painted sky: a clean gradient, sun or moon, cumulus built from round puffs with a lit and a shaded side, thin high strokes,
// stars, and layered silhouettes of hills and the city on the horizon. The clouds are painted once into a texture; the rest is
// evaluated per pixel so it stays razor sharp.
import * as THREE from 'three'
import type { Palette } from './palettes'

const ELEV = 0.96           // radians of elevation covered by the cloud texture

export interface SkyOptions {
    palette: Palette
    sunDir: THREE.Vector3
    seed: number
    quality: 'low' | 'high'
    /** direction (x, z) of the city skyline; null = none */
    city: [number, number] | null
    /** size of the skyline in radians of elevation (0.02..0.12) */
    citySize?: number
    /** height of the hill silhouettes in radians (0 = open sea horizon) */
    hills?: number
    /** direction (x, z) of open sea: hills sink away there */
    sea?: [number, number] | null
}

function mulberry(seed: number) {
    let a = seed >>> 0
    return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
}

/** One puff: centre (azimuth, elevation), radius, cloud base elevation, tone shift, kind (0 cumulus, 1 stroke). */
type Puff = [number, number, number, number, number, number, number]

function makePuffs(o: SkyOptions): Puff[] {
    const r = mulberry(o.seed * 131 + 7), out: Puff[] = []
    const p = o.palette
    const strokes = Math.round(26 * p.cirrus)
    for (let i = 0; i < strokes; i++) {
        const az = r() * 6.283, el = 0.22 + r() * 0.6, n = 2 + Math.floor(r() * 4), dir = 0.1 + r() * 0.12
        for (let k = 0; k < n; k++) out.push([az + k * (0.07 + r() * 0.08), el + k * dir * 0.12 + (r() - 0.5) * 0.02, 0.10 + r() * 0.2, 0.004 + r() * 0.008, 0.35 + r() * 0.4, 1, r() * 50])
    }
    const banks = Math.round(8 + 24 * p.clouds)
    const clouds: { az: number, el: number, w: number }[] = []
    for (let i = 0; i < banks; i++) {
        const far = i < banks * 0.6
        clouds.push({ az: (i + r() * 0.9) / banks * 6.283 * (far ? 1 / 0.6 : 2.4), el: far ? 0.025 + r() * 0.10 : 0.16 + r() * 0.26, w: far ? 0.10 + r() * 0.20 : 0.16 + r() * 0.30 })
    }
    clouds.sort((a, b) => b.el - a.el)
    for (const c of clouds) {
        const h = c.w * (0.26 + r() * 0.22), n = 9 + Math.floor(c.w * 34), list: Puff[] = []
        for (let k = 0; k < n; k++) {
            const u = (k + 0.5 + (r() - 0.5) * 0.8) / n * 2 - 1
            const env = Math.pow(1 - u * u, 0.7)
            const rad = h * (0.24 + 0.40 * env * (0.55 + r() * 0.45))
            const y = c.el + env * h * r() * 0.85 + rad * 0.15
            list.push([c.az + u * c.w * 0.5 / Math.cos(Math.min(1, c.el)), y, rad, c.el, 0, 0, r() * 50])
        }
        // painted back to front: high puffs first, the front row last
        list.sort((a, b) => b[1] - a[1])
        out.push(...list)
    }
    return out
}

const COMMON = /* glsl */`
float h11(float p) { p = fract(p * 0.1031); p *= p + 33.33; p *= p + p; return fract(p); }
float h21(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float n2(vec2 p) { vec2 i = floor(p), g = fract(p); g = g * g * (3.0 - 2.0 * g);
    return mix(mix(h21(i), h21(i + vec2(1, 0)), g.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), g.x), g.y); }`

function bakeClouds(renderer: THREE.WebGLRenderer, o: SkyOptions): THREE.WebGLRenderTarget {
    const w = o.quality === 'high' ? 6144 : 3072, h = o.quality === 'high' ? 1280 : 640
    const rt = new THREE.WebGLRenderTarget(w, h, { depthBuffer: false, generateMipmaps: false })
    rt.texture.wrapS = THREE.RepeatWrapping
    const puffs = makePuffs(o)
    const geo = new THREE.InstancedBufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3))
    geo.setIndex([0, 1, 2, 0, 2, 3])
    const all: Puff[] = []
    for (const p of puffs) for (const k of [-1, 0, 1]) {
        const az = p[0] % 6.2832 + k * 6.283185
        if (az > -0.8 && az < 7.1) all.push([az, p[1], p[2], p[3], p[4], p[5], p[6]])
    }
    const A = new Float32Array(all.length * 4), B = new Float32Array(all.length * 3)
    all.forEach((p, i) => { A.set([p[0], p[1], p[2], p[3]], i * 4); B.set([p[4], p[5], p[6]], i * 3) })
    geo.setAttribute('iA', new THREE.InstancedBufferAttribute(A, 4))
    geo.setAttribute('iB', new THREE.InstancedBufferAttribute(B, 3))
    geo.instanceCount = all.length
    const sunAz = (Math.atan2(o.sunDir.x, -o.sunDir.z) + 6.283185) % 6.283185, sunEl = Math.asin(o.sunDir.y)
    const P = o.palette
    const mat = new THREE.ShaderMaterial({
        uniforms: {
            uSun: { value: new THREE.Vector2(sunAz, sunEl) }, uLit: { value: new THREE.Color(P.cloudLit) }, uMid: { value: new THREE.Color(P.cloudMid) }, uShade: { value: new THREE.Color(P.cloudShade) },
            uHor: { value: new THREE.Color(P.sky[3]) },
        },
        vertexShader: /* glsl */`
            attribute vec4 iA; attribute vec3 iB; varying vec2 vP; varying vec4 vA; varying vec3 vB;
            void main() {
                vP = position.xy * 1.15; vA = iA; vB = iB;
                float cs = 1.0 / max(0.3, cos(iA.y));
                vec2 r = iB.y > 0.5 ? vec2(iA.z * cs, iA.w * 4.0 + 0.01) : vec2(iA.z * cs, iA.z);
                vec2 c = vec2(iA.x, iA.y) + vP * r;
                gl_Position = vec4(c.x / 6.2831853 * 2.0 - 1.0, c.y / ${ELEV} * 2.0 - 1.0, 0.0, 1.0);
            }`,
        fragmentShader: /* glsl */`
            varying vec2 vP; varying vec4 vA; varying vec3 vB; uniform vec2 uSun; uniform vec3 uLit, uMid, uShade, uHor;
            ${COMMON}
            void main() {
                vec3 col; float a;
                float el = vA.y + vP.y * vA.z;
                if (vB.y > 0.5) {
                    float y = vP.y + (n2(vec2(vP.x * 3.0 + vB.z, vB.z)) - 0.5) * 0.7;
                    float w = (1.0 - vP.x * vP.x) * (0.35 + 0.65 * n2(vec2(vP.x * 5.0 + vB.z, y * 3.0 + vB.z)));
                    float d = w * 0.8 - abs(y);
                    a = smoothstep(-0.05, 0.25, d) * vB.x;
                    col = mix(uMid, uLit, 0.65);
                } else {
                    float ang = atan(vP.y, vP.x);
                    float R = 0.93 + 0.10 * (n2(vec2(cos(ang), sin(ang)) * 2.1 + vB.z) - 0.5) + 0.05 * (n2(vec2(cos(ang), sin(ang)) * 6.0 + vB.z) - 0.5);
                    float r = length(vP), fw = fwidth(r);
                    a = 1.0 - smoothstep(R - fw * 1.2, R, r);
                    // soft flat base
                    float base = (vA.y + vP.y * vA.z - vA.w) + 0.004 * sin(vA.x * 60.0 + vP.x * 5.0);
                    a *= smoothstep(-0.002, 0.004, base);
                    if (a < 0.003) discard;
                    vec2 q = vP / R; vec3 n = vec3(q, sqrt(max(0.0, 1.0 - dot(q, q))));
                    float dAz = uSun.x - vA.x; dAz -= 6.2831853 * floor(dAz / 6.2831853 + 0.5);
                    vec3 L = normalize(vec3(sin(dAz) * 0.55, uSun.y + 0.75, 0.45 + 0.25 * cos(dAz)));
                    float nl = dot(n, L);
                    float high = clamp(base / max(0.02, vA.z * 1.6), 0.0, 1.0);
                    float t = nl * 0.58 + high * 0.62 - 0.24;
                    col = mix(uShade, uMid, smoothstep(0.10, 0.16, t));
                    col = mix(col, uLit, smoothstep(0.42, 0.50, t));
                    col = mix(col, uHor, 0.45 * (1.0 - smoothstep(0.0, 0.16, el)));
                }
                gl_FragColor = vec4(col * a, a);
            }`,
        transparent: true, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, depthTest: false, depthWrite: false,
    })
    const mesh = new THREE.Mesh(geo, mat)
    mesh.frustumCulled = false
    const prev = renderer.getRenderTarget(), col = renderer.getClearColor(new THREE.Color()), al = renderer.getClearAlpha()
    renderer.setRenderTarget(rt)
    renderer.setClearColor(0x000000, 0)
    renderer.clear()
    const auto = renderer.autoClear
    renderer.autoClear = false
    renderer.render(mesh, new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1))
    renderer.autoClear = auto
    renderer.setRenderTarget(prev)
    renderer.setClearColor(col, al)
    geo.dispose(); mat.dispose()
    return rt
}

export interface Sky {
    mesh: THREE.Mesh
    update(time: number): void
    /** Stylised reflection environment for car paint and glass (sky, horizon line, dark ground). */
    envMap: THREE.Texture
    dispose(): void
}

export function createSky(renderer: THREE.WebGLRenderer, o: SkyOptions): Sky {
    const P = o.palette
    const clouds = bakeClouds(renderer, o)
    const cityAz = o.city ? Math.atan2(o.city[0], -o.city[1]) : 0
    const c = (s: string) => new THREE.Color(s)
    const uniforms = {
        uClouds: { value: clouds.texture }, uTime: { value: 0 }, uSun: { value: o.sunDir }, uEnv: { value: 0 },
        uS0: { value: c(P.sky[0]) }, uS1: { value: c(P.sky[1]) }, uS2: { value: c(P.sky[2]) }, uS3: { value: c(P.sky[3]) },
        uGlow: { value: c(P.glow).multiplyScalar(P.glowI) }, uDisc: { value: c(P.disc) },
        uH0: { value: c(P.hills[0]) }, uH1: { value: c(P.hills[1]) }, uH2: { value: c(P.hills[2]) },
        uFog: { value: c(P.fog) }, uFogS: { value: c(P.fogSun) },
        uCity: { value: new THREE.Vector3(o.city ? Math.sin(cityAz) : 0, o.city ? -Math.cos(cityAz) : 0, o.city ? o.citySize ?? 0.06 : 0) },
        uSea: { value: new THREE.Vector3(o.sea?.[0] ?? 0, o.sea?.[1] ?? 0, o.sea ? 1 : 0) },
        uHills: { value: o.hills ?? 0.05 }, uNight: { value: P.night }, uStars: { value: P.stars }, uSeed: { value: (o.seed % 97) * 1.37 },
        uOver: { value: P.id === 'overcast' ? 1 : 0 },
    }
    const mat = new THREE.ShaderMaterial({
        uniforms,
        vertexShader: /* glsl */`
            varying vec3 vDir;
            void main() {
                vec4 p = vec4(position.xy, 1.0, 1.0);
                vec4 v = inverse(projectionMatrix) * p;
                vDir = transpose(mat3(viewMatrix)) * (v.xyz / v.w);
                gl_Position = vec4(position.xy, 0.999999, 1.0);
            }`,
        fragmentShader: /* glsl */`
            varying vec3 vDir;
            uniform sampler2D uClouds; uniform vec3 uSun, uS0, uS1, uS2, uS3, uGlow, uDisc, uH0, uH1, uH2, uFog, uFogS, uCity, uSea;
            uniform float uTime, uEnv, uHills, uNight, uStars, uSeed, uOver;
            ${COMMON}
            float ridge(vec2 d, float f, float s) {      // periodic in azimuth: sampled on a circle
                vec2 p = d * f + s;
                return n2(p) * 0.6 + n2(p * 2.3 + 5.0) * 0.27 + n2(p * 5.1 + 9.0) * 0.13;
            }
            void main() {
                vec3 d = normalize(vDir);
                vec2 hd = normalize(d.xz + vec2(1e-6));
                float el = asin(clamp(d.y, -1.0, 1.0));
                float az = atan(d.x, -d.z); if (az < 0.0) az += 6.2831853;
                float sunH = dot(hd, normalize(uSun.xz + vec2(1e-5)));
                float sd = dot(d, uSun);
                // gradient
                float e = max(0.0, el);
                vec3 col = mix(uS3, uS2, smoothstep(0.0, 0.13, e));
                col = mix(col, uS1, smoothstep(0.08, 0.42, e));
                col = mix(col, uS0, smoothstep(0.32, 1.15, e));
                float near = pow(max(0.0, sunH * 0.5 + 0.5), 4.0);
                col += uGlow * near * exp(-e * 5.0) * 0.55 * (1.0 - uNight * 0.6);
                // stars
                if (uStars > 0.0 && el > 0.02) {
                    vec3 q = d * 190.0; vec3 id = floor(q); float s = h21(id.xy + id.z * 31.7);
                    float r = length(fract(q) - 0.5 - (vec3(h11(s * 91.0), h11(s * 47.0), h11(s * 13.0)) - 0.5) * 0.4);
                    float tw = 0.75 + 0.25 * sin(uTime * (1.0 + s * 3.0) + s * 60.0);
                    col += vec3(0.85, 0.9, 1.0) * step(0.985, s) * smoothstep(0.24, 0.05, r) * uStars * tw * smoothstep(0.02, 0.35, el) * (0.4 + 1.2 * h11(s * 77.0));
                }
                // sun / moon with painted rings
                float ang = acos(clamp(sd, -1.0, 1.0)), fw = fwidth(ang) + 1e-5;
                if (uOver < 0.5) {
                    float R = mix(0.030, 0.026, uNight);
                    float disc = 1.0 - smoothstep(R - fw, R + fw, ang);
                    col = mix(col, uDisc, 0.16 * (1.0 - smoothstep(0.115 - fw, 0.115 + fw * 2.0, ang)) * (1.0 - uNight * 0.7));
                    col = mix(col, uDisc, 0.26 * (1.0 - smoothstep(0.062 - fw, 0.062 + fw * 2.0, ang)) * (1.0 - uNight * 0.6));
                    col += uGlow * 0.5 * exp(-ang * 6.0);
                    vec3 dc = uDisc * mix(3.2, 1.25, step(0.5, uNight));
                    if (uNight > 0.5) {
                        vec3 rt = normalize(cross(vec3(0, 1, 0), uSun)); vec2 m = vec2(dot(d - uSun, rt), d.y - uSun.y) / R;
                        float cr = smoothstep(0.36, 0.30, length(m - vec2(-0.25, 0.3))) + smoothstep(0.24, 0.19, length(m - vec2(0.4, -0.05))) + smoothstep(0.17, 0.12, length(m - vec2(-0.1, -0.45)));
                        dc *= 1.0 - 0.16 * min(1.0, cr);
                    }
                    col = mix(col, dc, disc);
                }
                // clouds
                float cv = el / ${ELEV};
                if (cv > 0.0 && cv < 1.0) {
                    vec4 k = texture2D(uClouds, vec2(az / 6.2831853 + uTime * 0.00006, cv));
                    k *= smoothstep(1.0, 0.8, cv);
                    vec3 cc = k.rgb + uGlow * k.a * 0.35 * exp(-ang * 2.6);
                    col = col * (1.0 - k.a) + cc;
                }
                // silhouettes on the horizon, far to near
                vec3 haze = mix(uFog, uFogS, pow(sunH * 0.5 + 0.5, 3.0));
                float open = uSea.z > 0.5 ? smoothstep(-0.2, 0.55, dot(hd, uSea.xy)) : 0.0;
                float hs = uHills * (1.0 - open), a2 = fwidth(el) + 1e-5;
                if (hs > 0.001) {
                    float r2 = (ridge(hd, 2.6, 3.0 + uSeed) * 1.5 - 0.15) * hs;
                    col = mix(col, mix(uH2, haze, 0.35), smoothstep(-a2, a2, r2 - el));
                    float r1 = (ridge(hd, 3.7, 19.0 + uSeed) * 1.25 - 0.22) * hs * 0.72;
                    col = mix(col, mix(uH1, haze, 0.18 + 0.4 * smoothstep(r1, 0.0, el)), smoothstep(-a2, a2, r1 - el));
                }
                if (uCity.z > 0.0) {
                    float ca = dot(hd, uCity.xy), side = hd.x * uCity.y - hd.y * uCity.x;
                    float off = atan(side, ca);
                    for (int L = 0; L < 2; L++) {
                        float fl = float(L), N = mix(70.0, 46.0, fl), x = off * N + fl * 13.3, id = floor(x), fx = fract(x);
                        float env = exp(-off * off * mix(9.0, 7.0, fl));
                        float hh = (0.25 + 0.75 * pow(h11(id * 3.1 + fl * 77.0 + 200.0), 1.8)) * uCity.z * env * mix(1.0, 0.62, fl);
                        // setback on some towers
                        float inset = step(0.55, h11(id + 9.0 + fl * 31.0)) * step(0.62 * hh, el) * 0.22;
                        float m = smoothstep(-a2, a2, hh - el) * step(inset, fx) * step(inset, 1.0 - fx) * step(0.02, env);
                        vec3 tone = mix(mix(uH1, haze, 0.35), mix(uH0, haze, 0.25), fl);
                        tone *= 1.0 - 0.10 * step(fx, 0.5) * (1.0 - uNight);
                        if (uNight > 0.5) {
                            vec2 g = vec2(fx * 7.0, el * mix(520.0, 420.0, fl)); vec2 gi = floor(g), gf = fract(g);
                            float on = step(0.62, h21(gi + id * 17.0 + fl * 5.0)) * step(0.2, gf.x) * step(gf.x, 0.8) * step(0.3, gf.y) * step(gf.y, 0.75);
                            tone += on * mix(vec3(1.0, 0.72, 0.38), vec3(0.75, 0.85, 1.0), step(0.8, h11(gi.y + id * 7.0))) * 0.5;
                        }
                        col = mix(col, tone, m);
                    }
                }
                if (hs > 0.001) {
                    float r0 = (ridge(hd, 5.2, 41.0 + uSeed) * 1.1 - 0.25) * hs * 0.42;
                    col = mix(col, mix(uH0, haze, 0.10 + 0.5 * smoothstep(r0, 0.0, el)), smoothstep(-a2, a2, r0 - el));
                }
                col = mix(col, haze, smoothstep(0.004, -0.012, el));
                if (uNight > 0.5) col += vec3(0.42, 0.25, 0.13) * exp(-max(0.0, el) * 9.0) * (uCity.z > 0.0 ? smoothstep(-0.4, 1.0, dot(hd, uCity.xy)) : 0.25) * 0.5;
                if (uEnv > 0.5 && d.y < 0.0) {
                    float g = -d.y;
                    col = mix(mix(uFog, uH0, 0.6) * 0.5, uH0 * 0.55 + 0.05, smoothstep(0.0, 0.6, g));
                }
                if (uEnv > 0.5) col = min(col, vec3(2.0));
                gl_FragColor = vec4(col, 0.0);
            }`,
        depthWrite: false, depthTest: true, fog: false, toneMapped: false,
    })
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3))
    const mesh = new THREE.Mesh(geo, mat)
    mesh.frustumCulled = false
    mesh.renderOrder = 900
    mesh.name = 'sky'

    const pm = new THREE.PMREMGenerator(renderer)
    const envScene = new THREE.Scene()
    const envMat = new THREE.ShaderMaterial({ uniforms: { ...uniforms, uEnv: { value: 1 } }, vertexShader: mat.vertexShader, fragmentShader: mat.fragmentShader, depthWrite: false, toneMapped: false })
    envScene.add(new THREE.Mesh(geo, envMat))
    envScene.children[0].frustumCulled = false
    const env = pm.fromScene(envScene, 0, 0.1, 100)
    pm.dispose(); envMat.dispose()

    return {
        mesh, envMap: env.texture,
        update(time) { uniforms.uTime.value = time },
        dispose() { geo.dispose(); mat.dispose(); clouds.dispose(); env.dispose() },
    }
}
