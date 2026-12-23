// Solara Bay as a model on a table: terrain, sea, buildings, trees. Built once from shared/world.ts, merged and instanced.
import * as THREE from 'three'
import type { RaceTime } from '../../shared/types'
import { APRONS, countryAt, getLots, heightAt, ROADS, type LotKind, onField, RUNWAY } from '../../shared/world'
import { defaultLook, toonMaterial, type ToonGlsl } from '../../race/look'
import { settings } from '../settings'
import { landmarks } from './landmarks'
import { EDGE, Mask, paintLand, paintSea, S } from './ground'

const rand = (seed: number) => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), seed | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }

/** Buildings are quiet blocks in a few light tones: the races are what should stand out. Neighbours share a colour. */
const WALLS: Record<Exclude<LotKind, 'park'>, number[]> = {
    tower: [0xa9bcc6, 0xb7c6cd, 0xc6cfd1], office: [0xd3d8d6, 0xc9d1d2], apartment: [0xe3dccb, 0xdcd5c5], shop: [0xe0d8c4, 0xd6d3c6],
    townhouse: [0xdcd0bd, 0xd5c9b7], house: [0xe6dfd0, 0xe0d9ca], warehouse: [0xd0d5d4, 0xc3ccce], factory: [0xc2a595, 0xb99d8e],
}
const ROOFS = [0xc9a893, 0xc4a28e, 0xcdb09c]
/** Shared by everything on the model: away from the picked race colours fade and darken. */
const FOCUS = { uFocus: { value: new THREE.Vector4(0, 0, 1, 0) } }
const focusGlsl = (key: string): ToonGlsl => ({
    key, uniforms: FOCUS, parsFragment: 'uniform vec4 uFocus;',
    final: 'float fo = uFocus.w * smoothstep(1., 1.75, distance(vWorld.xz, uFocus.xy) / uFocus.z); outgoingLight = mix(outgoingLight, vec3(dot(outgoingLight, vec3(.3, .55, .15))) * vec3(.42, .47, .55), fo * .72);',
})

export class MapModel {
    readonly scene = new THREE.Scene()
    readonly ready: Promise<void>
    /** 0 = day, 1 = night; animated */
    private night = { value: 0 }
    private sun = new THREE.DirectionalLight()
    private sky = new THREE.HemisphereLight()
    private landMat!: THREE.MeshLambertMaterial
    private H!: Float32Array
    private N = 0

    constructor() {
        const look = defaultLook()
        look.ink.strength = .2; look.ink.fade = 1200
        look.grade.bloom = .18
        this.scene.userData.look = look
        this.sun.castShadow = true
        const map = settings.quality === 'high' ? 4096 : 2048
        this.sun.shadow.mapSize.set(map, map)
        const r = EDGE * S * 1.32
        Object.assign(this.sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 100, far: 1500 })
        this.sun.shadow.bias = -.0008; this.sun.shadow.normalBias = .25
        this.sun.shadow.autoUpdate = false
        this.scene.add(this.sun, this.sun.target, this.sky)
        this.setNight(0)
        this.ready = this.build()
    }

    /** The race everything else makes room for (model units), null = none. */
    focus: { x: number, z: number, r: number } | null = null
    /** Returns true while the light around the picked race still changes. */
    update(dt: number): boolean {
        const u = FOCUS.uFocus.value, goal = this.focus ? 1 : 0
        if (this.focus) u.set(this.focus.x, this.focus.z, this.focus.r, u.w)
        if (Math.abs(goal - u.w) < .004) { u.w = goal; return false }
        u.w += (goal - u.w) * (1 - Math.exp(-dt * 5))
        return true
    }

    /** Ground height of the drawn terrain in model units: what you see is what pins and routes stand on. */
    y(x: number, z: number): number {
        const n = this.N, f = (v: number) => Math.max(0, Math.min(n - 1.001, (v + EDGE) / (EDGE * 2) * (n - 1)))
        if (!this.H) return 0
        const a = f(x), b = f(z), i = Math.floor(a), j = Math.floor(b), u = a - i, v = b - j, H = this.H
        const h00 = H[j * n + i], h10 = H[j * n + i + 1], h01 = H[(j + 1) * n + i], h11 = H[(j + 1) * n + i + 1]
        // same diagonal as the triangles of the mesh
        const h = u + v < 1 ? h00 + (h10 - h00) * u + (h01 - h00) * v : h11 + (h01 - h11) * (1 - u) + (h10 - h11) * (1 - v)
        return Math.max(0, h)
    }

    setNight(k: number): void {
        this.night.value = k
        const mix = (a: number, b: number) => new THREE.Color(a).lerp(new THREE.Color(b), k), look = this.scene.userData.look as ReturnType<typeof defaultLook>
        look.sunDir.set(-.52, .8, -.42).normalize()
        look.night = 0
        look.fogColor.copy(mix(0x2b313b, 0x10151f)); look.fogSun.copy(look.fogColor)
        this.scene.background = mix(0x2b313b, 0x10151f)
        this.sun.position.copy(look.sunDir).multiplyScalar(700)
        this.sun.color.copy(mix(0xffefd0, 0x8ea6ea)); this.sun.intensity = 2.9 - 1.95 * k
        this.sky.color.copy(mix(0xb9cff5, 0x4a61a6)); this.sky.groundColor.copy(mix(0xb09a86, 0x2b3054)); this.sky.intensity = 1.75 - .75 * k
        if (this.landMat) this.landMat.emissiveIntensity = k * .55
    }

    private async build(): Promise<void> {
        const high = settings.quality === 'high', idle = () => new Promise<void>(r => setTimeout(r, 0))
        // ---------------------------------------------------------------- terrain
        const n = this.N = high ? 401 : 281, H = this.H = new Float32Array(n * n), step = EDGE * 2 / (n - 1)
        for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) H[j * n + i] = heightAt(i * step - EDGE, j * step - EDGE) * S
        await idle()
        const size = Math.min(high ? 4096 : 2048, 8192), tex = paintLand(size)
        await idle()
        const pos = new Float32Array(n * n * 3), uv = new Float32Array(n * n * 2), idx: number[] = []
        for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
            const k = j * n + i
            pos.set([(i * step - EDGE) * S, Math.max(-2.4, H[k]), (j * step - EDGE) * S], k * 3)
            uv.set([i / (n - 1), 1 - j / (n - 1)], k * 2)
            if (i < n - 1 && j < n - 1) idx.push(k, k + n, k + 1, k + 1, k + n, k + n + 1)
        }
        const g = new THREE.BufferGeometry()
        g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals()
        const focus = focusGlsl('')
        this.landMat = toonMaterial({
            map: tex.map, emissive: 0xffffff, emissiveMap: tex.lights, emissiveIntensity: 0, ink: 0, soft: .12, lamp: 0,
            glsl: {
                key: 'mapland', final: focus.final, uniforms: { uK: this.night, ...FOCUS }, parsFragment: 'uniform float uK; varying vec3 vN2;' + focus.parsFragment, parsVertex: 'varying vec3 vN2;', vertex: 'vN2 = normal;',
                // steep ground shows rock, high ground goes pale, thin contour lines every 25 m
                albedo: `float hy = vWorld.y, st = 1. - normalize(vN2).y;
                    vec3 rock = diffuseColor.rgb * vec3(.66, .52, .54);
                    diffuseColor.rgb = mix(diffuseColor.rgb, rock, smoothstep(.10, .16, st) * smoothstep(1.2, 2.4, hy));
                    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.80,.82,.80), smoothstep(23., 26., hy + st * 6.));
                    float cl = hy / 2.5, cw = fwidth(cl); cl = abs(fract(cl - .5) - .5);
                    diffuseColor.rgb *= 1. - .16 * (1. - smoothstep(cw * .6, cw * 1.5, cl)) * smoothstep(1.5, 2.6, hy) * (1. - smoothstep(.12, .4, cw));`,
            },
        })
        const land = new THREE.Mesh(g, this.landMat)
        land.receiveShadow = land.castShadow = true
        // ---------------------------------------------------------------- sea and the edge of the model
        const e = EDGE * S, seaMat = toonMaterial({ map: paintSea(high ? 2048 : 1024), ink: 0, lamp: 0 })
        const sea = new THREE.Mesh(new THREE.PlaneGeometry(e * 2, e * 2).rotateX(-Math.PI / 2), seaMat)
        sea.receiveShadow = true; sea.position.y = -.02
        this.scene.add(land, sea, this.skirt(n, H))
        const table = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
            uniforms: { uK: this.night, uE: { value: e } }, depthWrite: false,
            vertexShader: 'varying vec2 p; void main(){ p = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
            // the soft contact shadow of the model on the table
            fragmentShader: 'varying vec2 p; uniform float uK, uE; void main(){ vec2 q = abs(p - vec2(14., 16.)) - uE; float d = length(max(q, 0.)); vec3 a = mix(vec3(.0242,.0307,.0437), vec3(.0052,.0075,.0137), uK); gl_FragColor = vec4(a * mix(.45, 1., smoothstep(0., 70., d)), 0.); }',
        }))
        table.position.y = -14; table.renderOrder = -1
        this.scene.add(table)
        await idle()
        this.buildings()
        await idle()
        const mask = new Mask()
        for (const road of ROADS) road.points.forEach(p => mask.disc(p[0], p[1], road.width / 2 + 8))
        for (const l of getLots()) if (l.h) mask.disc(l.x, l.z, Math.hypot(l.w, l.d) / 2 + 4)
        this.scene.add(...landmarks((x, z) => this.y(x, z), mask))
        for (const [a0, a1, b0, b1] of [...APRONS, RUNWAY]) for (let a = a0; a <= a1; a += 16) for (let b = b0; b <= b1; b += 16) mask.disc(...onField(a, b), 14)
        this.trees(mask)
        this.sun.shadow.needsUpdate = true
    }

    private skirt(n: number, H: Float32Array): THREE.Mesh {
        const p: number[] = [], e = EDGE * S, at = (k: number) => -e + k / (n - 1) * e * 2
        const wall = (get: (k: number) => [number, number, number], flip: boolean) => {
            for (let k = 0; k < n - 1; k++) {
                const [ax, ay, az] = get(k), [bx, by, bz] = get(k + 1), y = -14
                const q = [ax, ay, az, bx, by, bz, ax, y, az, bx, by, bz, bx, y, bz, ax, y, az]
                if (flip) for (let i = 0; i < 18; i += 9) { const t = q.slice(i + 3, i + 6); q.splice(i + 3, 3, ...q.slice(i + 6, i + 9)); q.splice(i + 6, 3, ...t) }
                p.push(...q)
            }
        }
        const y = (j: number, i: number) => Math.max(-.02, H[j * n + i])
        wall(k => [at(k), y(n - 1, k), e], true); wall(k => [at(k), y(0, k), -e], false)
        wall(k => [e, y(k, n - 1), at(k)], false); wall(k => [-e, y(k, 0), at(k)], true)
        const g = new THREE.BufferGeometry()
        g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals()
        const m = new THREE.Mesh(g, toonMaterial({ color: 0x8c7763, side: THREE.DoubleSide, ink: 1, lamp: 0 }))
        m.castShadow = true
        return m
    }

    private buildings(): void {
        const focus = focusGlsl('maproof')
        const lots = getLots().filter(l => l.h > 0), r = rand(5)
        const box = new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0)
        const gable = new THREE.BufferGeometry()
        const a = [-.5, 0, .5], b = [.5, 0, .5], c = [.5, 0, -.5], d = [-.5, 0, -.5], t1 = [-.5, 1, 0], t2 = [.5, 1, 0]
        gable.setAttribute('position', new THREE.Float32BufferAttribute([a, b, t2, a, t2, t1, c, d, t1, c, t1, t2, b, c, t2, d, a, t1].flat(), 3)); gable.computeVertexNormals()
        const wallMat = toonMaterial({
            ink: .3, lamp: 0, emissive: 0x000000,
            glsl: {
                key: 'mapwall', final: focus.final, uniforms: { uK: this.night, ...FOCUS }, parsVertex: 'varying vec3 vO, vS2, vNo;', parsFragment: 'uniform float uK; varying vec3 vO, vS2, vNo;' + focus.parsFragment,
                vertex: `#ifdef USE_INSTANCING
                    vS2 = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz)); vO = position * vS2; vNo = normal;
                    #endif`,
                // window bands: quiet by day, lit rooms by night; they fade out before they can shimmer
                albedo: `vec2 w = vec2(abs(vNo.x) > .5 ? vO.z : vO.x, vO.y) / vec2(.42, .38); float side = 1. - step(.5, abs(vNo.y)), wall = side * step(.5, w.y) * step(w.y, vS2.y / .38 - .55);
                    float fw = max(fwidth(w).x, fwidth(w).y), fine = 1. - smoothstep(.25, .6, fw);
                    vec2 q = abs(fract(w) - .5), seed = floor(vWorld.xz * .7);
                    float win = wall * fine * step(q.x, .29) * step(q.y, .27);
                    // from far away whole groups of rooms light up instead of single windows
                    vec2 v3 = w / 2.6, q3 = abs(fract(v3) - .5);
                    float far = wall * (1. - fine) * step(q3.x, .33) * step(q3.y, .33) * step(.62, nrHash(floor(v3) + seed));
                    float lit = (step(.52, nrHash(floor(w) + seed)) * win + far * (1. - smoothstep(.9, 2., fw) * .55)) * uK;
                    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.16,.22,.29), win * .62);
                    diffuseColor.rgb *= 1. + .10 * step(.5, vNo.y);`,
                emissive: `totalEmissiveRadiance += vec3(1., .62, .24) * lit * 1.05;`,
            },
        })
        const isHouse = (l: { kind: LotKind }) => l.kind === 'house' || l.kind === 'townhouse'
        const houses = lots.filter(isHouse)
        const walls = new THREE.InstancedMesh(box, wallMat, lots.length * 2), roofs = new THREE.InstancedMesh(gable, toonMaterial({ ink: .25, lamp: 0, glsl: focus }), Math.max(1, houses.length))
        const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), col = new THREE.Color()
        let nw = 0, nr = 0
        for (const l of lots) {
            const y = Math.min(this.y(l.x, l.z), this.y(l.x + l.w / 3, l.z + l.d / 3), this.y(l.x - l.w / 3, l.z - l.d / 3)) - .05
            // tall buildings are drawn taller than they are, so the skyline survives the distance
            const pal = WALLS[l.kind as Exclude<LotKind, 'park'>], h = l.h * S * (l.kind === 'tower' ? 1.35 : 1.15)
            const block = Math.abs(Math.sin(Math.floor(l.x / 130) * 12.9 + Math.floor(l.z / 130) * 78.2)) * 997 % 1
            q.setFromAxisAngle(up, l.rot)
            col.set(pal[Math.floor(block * pal.length)]).multiplyScalar(.965 + r() * .06)
            walls.setMatrixAt(nw, m.compose(new THREE.Vector3(l.x * S, y, l.z * S), q, new THREE.Vector3(l.w * S, h, l.d * S)))
            walls.setColorAt(nw++, col)
            if (isHouse(l)) {
                const along = l.w >= l.d
                const q2 = along ? q.clone() : q.clone().multiply(new THREE.Quaternion().setFromAxisAngle(up, Math.PI / 2)), w = (along ? l.w : l.d) * S * 1.08, dd = (along ? l.d : l.w) * S * 1.14
                roofs.setMatrixAt(nr, m.compose(new THREE.Vector3(l.x * S, y + h, l.z * S), q2, new THREE.Vector3(w, dd * .42, dd)))
                roofs.setColorAt(nr++, col.set(ROOFS[Math.floor(block * ROOFS.length)]).multiplyScalar(.96 + r() * .08))
            } else if (l.h > 26 && r() > .35) {
                // a step back on tall buildings gives the skyline some shape
                const f = .5 + r() * .25
                walls.setMatrixAt(nw, m.compose(new THREE.Vector3(l.x * S, y + h, l.z * S), q, new THREE.Vector3(l.w * S * f, h * (.1 + r() * .22), l.d * S * f)))
                walls.setColorAt(nw++, col)
            }
        }
        walls.count = nw; roofs.count = nr
        for (const x of [walls, roofs]) { x.castShadow = x.receiveShadow = true; x.frustumCulled = false; this.scene.add(x) }
    }

    private trees(mask: Mask): void {
        const r = rand(11)
        const spots: { x: number, z: number, s: number, cone: boolean }[] = [], max = settings.quality === 'high' ? 9000 : 5000, step = 46
        for (let z = -EDGE; z < EDGE; z += step) for (let x = -EDGE; x < EDGE; x += step) {
            const px = x + r() * step, pz = z + r() * step, a = r(), b = r()
            if (spots.length >= max || !mask.free(px, pz)) continue
            const c = countryAt(px, pz), bare = Math.max(c.canyon, c.desert), clump = Math.sin(px * .0061 + 1.3) * Math.sin(pz * .0073) > -.1 ? 1.25 : .45
            const wanted = Math.max(c.forest * .95, (clump > 1 ? 1 : 0) * Math.max(c.mountain * .3, c.hills * .26), clump > 1 ? .1 : 0) * (1 - bare)
            if (a > wanted) continue
            const y = this.y(px, pz)
            if (y < .25 || y > 22 || heightAt(px, pz) < 0) continue
            spots.push({ x: px, z: pz, s: 1.45 + b * 1.15, cone: b < Math.max(c.forest, c.mountain, .22) })
        }
        for (const l of getLots()) if (l.kind === 'park') for (let i = 0; i < 16; i++) {
            const u = (r() - .5) * l.w * .92, v = (r() - .5) * l.d * .92, c = Math.cos(l.rot), s = Math.sin(l.rot)
            if (Math.abs(Math.abs(u / l.w) - Math.abs(v / l.d)) > .07) spots.push({ x: l.x + c * u + s * v, z: l.z - s * u + c * v, s: 1.15 + r() * .5, cone: false })
        }
        const m = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color()
        for (const cone of [true, false]) {
            const list = spots.filter(s => s.cone === cone)
            if (!list.length) continue
            const geo = cone ? new THREE.ConeGeometry(.62, 2, 6).translate(0, 1.05, 0) : new THREE.IcosahedronGeometry(.72, 0).translate(0, .85, 0)
            const mesh = new THREE.InstancedMesh(geo, toonMaterial({ ink: 0, soft: .1, lamp: 0, glsl: focusGlsl('maptree') }), list.length)
            list.forEach((s, i) => {
                q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), s.x)
                mesh.setMatrixAt(i, m.compose(new THREE.Vector3(s.x * S, this.y(s.x, s.z) - .1, s.z * S), q, new THREE.Vector3(s.s, s.s * (cone ? 1.1 : .95), s.s)))
                mesh.setColorAt(i, c.set(cone ? 0x3f7f55 : 0x6fa657).multiplyScalar(.88 + (s.s - 1.25) * .24))
            })
            mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false
            this.scene.add(mesh)
        }
    }
}
