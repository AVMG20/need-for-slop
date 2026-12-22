// The workshop for the garage screens: a deep room with the hero car on a raised bay under a light rig, other cars parked at
// the back, a mechanic, a mural and the dusk street behind the side door. Baked geometry from tools/blender/cars/garage.py.
import * as THREE from 'three'
import { LightField, softBlend, toonMaterial } from '../look'
import { PALETTES, sunVector, type Palette } from '../look/palettes'
import { createLook } from '../look/scene'
import { getFile, loadFile } from './assets'
import { garageArt, type Card } from './garageArt'
import { createMechanic } from './mechanic'
import type { CarModel, RaceCarModel } from './model'
import { parkedCars, TRAFFIC } from './parked'
import type { Studio } from './paint'

export type GarageView = 'overview' | 'front' | 'side' | 'rear' | 'wheel' | 'hood' | 'spoiler' | 'interior'
export interface GarageShot { pos: THREE.Vector3, target: THREE.Vector3, fov: number }
export interface GarageSet {
    group: THREE.Group
    /** Camera shots for the car on the bay; new objects after every setCar. */
    anchors: Record<GarageView, GarageShot>
    /** The camera may go anywhere inside this box (metres) without meeting a wall or a prop. */
    room: THREE.Box3
    /** Puts a car on the bay (the previous one is only removed, not disposed) and fits the anchors to it. */
    setCar(model: CarModel | null): void
    /** Up to four other cars for the parking spaces at the back, in order of importance. Replaces the previous ones, which are
     *  only removed, not disposed. Empty spaces show covered cars, tyres and an engine crane. */
    setOthers(models: CarModel[]): void
    update(dt: number): void
    dispose(): void
}

/** colour, and for things that shine how much brighter than white */
const COLORS: Record<string, string | [string, number]> = {
    floor: '#74757f', floorDark: '#565d69', joint: '#5c6170', stain: '#5a5c6a', line: '#efe6d2', yellow: '#eab22c', red: '#e2431f', cream: '#efe4cd',
    brick: '#7d6f80', brickA: '#8d7a86', brickB: '#6b6177', dado: '#3a4761', band: '#e2431f', steel: '#a3acb9', steelDark: '#343b49', beam: '#46536b', crane: '#eeae2a',
    ceiling: '#3a4056', duct: '#8b96a6', wood: '#cc9156', woodDark: '#8d5e3a', chestRed: '#d63a20', chestDark: '#2b303a', chrome: '#dde3ea', rubber: '#2c2e37',
    rimSilver: '#c6ccd4', rimGold: '#d79f38', rimDark: '#4a505b', blue: '#33699f', teal: '#1f8f8a', green: '#4c8d5e', white: '#f4f2ea', cardboard: '#c4935c', black: '#1b1d25',
    door: '#5d6f8a', doorLine: '#667a96', bay: '#3f424d', bayEdge: '#c3c9d2', pegboard: '#c08a55', orange: '#f0702a', leather: '#a8452c', canvas: '#8fa0b4', glass: '#223',
    asphalt: '#5b6078', kerb: '#8d8ba0', leaf: '#4b9a52', trunk: '#a58561', wallA: '#a86a5c', wallB: '#7f86a3', wallC: '#c09a78',
    skin: '#e8ab82', suit: '#3b93a0', suitDark: '#2a6f7c', cap: '#e2431f', hair: '#4a2a24', boot: '#6b4630', shirt: '#efe4cd',
    lampWarm: ['#ffd79a', 1.6], lampCool: ['#bcd6ff', 1.6], lampWhite: ['#fff1d8', 1.9], windowLit: ['#ffbe6b', 0.85], shopA: ['#e88f4a', 0.75], shopB: ['#79c3c0', 0.6], windowDusk: ['#5f86c4', 0.75], screenOn: ['#8fdcf0', 0.95], sky: ['#6d7fc0', 0.8],
}

/** Warm key from above, cool violet shade, haze that lifts the back of the room off the car. */
const DUSK: Palette = {
    ...PALETTES.sunset, night: 0.35, sunElev: 58, sunAz: 34, sun: '#ffe0b4', sunI: 1.0, ambSky: '#8690cc', ambGround: '#8d7a90', ambI: 0.38,
    fog: '#3c4068', fogSun: '#544a68', fogStart: 11, fogDist: 38, fogMax: 0.5, ink: '#12131f',
    grade: { exposure: 1.05, saturation: 1.12, contrast: 1.06, shadows: '#eef0ff', highlights: '#fffaf0', bloom: 0.42 },
}
/** Light rig: height, half length, distance between the tubes, half width; must match rig() in garage.py. */
const RIG: Studio = { rig: new THREE.Vector4(4.17, 3.04, 1.45, 0.17), z: -0.45 }
const ROOM = new THREE.Box3(new THREE.Vector3(-6.6, 0.1, -7.2), new THREE.Vector3(6.6, 3.7, 6.3))

function coloured(part: string, classes: string[]) {
    const p = getFile('garage').parts.get(part)!
    const g = new THREE.BufferGeometry(), n = p.pos.length / 3, col = new Float32Array(n * 3), c = new THREE.Color()
    const pal = classes.map(k => { const v = COLORS[k] ?? '#f0f'; return typeof v === 'string' ? c.clone().set(v) : c.clone().set(v[0]).multiplyScalar(v[1]) })
    const shade = new THREE.Color('#6d6890')
    for (let i = 0; i < n; i++) {
        const a = p.cls[i * 4 + 1] / 255, k = pal[p.cls[i * 4]], s = Math.min(1, Math.max(0, (a - 0.10) / 0.62)), e = s * s * (3 - 2 * s)
        col[i * 3] = k.r * (shade.r + (1 - shade.r) * e); col[i * 3 + 1] = k.g * (shade.g + (1 - shade.g) * e); col[i * 3 + 2] = k.b * (shade.b + (1 - shade.b) * e)
    }
    g.setAttribute('position', new THREE.BufferAttribute(p.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(p.nor, 3))
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(new THREE.BufferAttribute(p.idx, 1))
    g.computeBoundingSphere()
    return g
}

/** Loads the set and lights `scene` for it (sets scene.userData.look; dispose() removes it again). */
export async function createGarage(_renderer: THREE.WebGLRenderer, scene: THREE.Scene): Promise<GarageSet> {
    const [art] = await Promise.all([garageArt(), loadFile('garage'), loadFile(TRAFFIC)])
    const meta = getFile('garage').meta as unknown as { classes: string[], step: number, slots: [number, number, number][], lift: [number, number, number], room: [number, number, number, number] }
    const [RX, ZF, ZB] = meta.room, S = meta.step
    const group = new THREE.Group()
    group.name = 'garage'
    const own: { dispose(): void }[] = [art.texture]
    const keep = <T extends { dispose(): void }>(o: T) => { own.push(o); return o }
    const geo = (part: string) => keep(coloured(part, meta.classes))

    // ------------------------------------------------------------------------------------------------------- light
    const lights = keep(new LightField('low', { minX: -12, maxX: 12, minZ: -12, maxZ: 17 }))
    const warm = '#ffb870', lamp = (x: number, z: number, radius: number, intensity: number, color = warm) => ({ x, y: -S, z, radius, intensity, color })
    lights.addLamps([
        lamp(0, -0.5, 6.4, 0.34, '#ffd9a8'),
        lamp(-8.2, -5.0, 3.6, 0.85), lamp(-8.4, 0.2, 3.6, 0.85), lamp(-8.4, 4.6, 3.9, 0.85), lamp(-7.0, -8.6, 3.0, 0.6),
        lamp(-3.6, 13.2, 3.8, 0.9), lamp(0, 13.2, 3.8, 0.9), lamp(3.6, 13.2, 3.8, 0.9), lamp(-7.2, 10.8, 3.4, 0.5),
        lamp(8.2, -8.2, 3.4, 0.8), lamp(8.2, 4.0, 3.8, 0.75), lamp(7.0, 11.0, 3.2, 0.6, '#ffc777'),
        lamp(-0.4, 6.2, 2.8, 0.75), lamp(8.8, -2.5, 5.2, 0.75, '#7f9cff'), lamp(-0.5, -8.4, 4.4, 0.42),
    ])
    const sunDir = sunVector(DUSK.sunElev, DUSK.sunAz)
    const look = createLook(scene, DUSK, sunDir, 'high', lights, false)
    look.state.wet = 0.6                    // screen-space reflections, only used by the floor
    const oldBg = scene.background
    scene.background = new THREE.Color('#1a1c2b')
    // cool light from behind on the far side: keeps the shadow side of the car readable and draws its edge
    const fill = new THREE.DirectionalLight('#8ea6ff', 0.30 * Math.PI)
    fill.position.set(-6, 5, 5)
    scene.add(fill, fill.target)

    // the key light only comes through an oval hole in an invisible lid
    const top = 5.6, hole = new THREE.Vector3(sunDir.x / sunDir.y * (top - 0.3), top, sunDir.z / sunDir.y * (top - 0.3) - 0.55), rx = 3.25, rz = 4.35

    // -------------------------------------------------------------------------------------------------------- room
    const solid = keep(toonMaterial({ vertexColors: true, ink: 0.7, gloss: 0.1, glossSize: 0.8, name: 'garage' }))
    const glowMat = keep(new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, toneMapped: false }))
    const floorMat = keep(toonMaterial({
        vertexColors: true, ink: 0, gloss: 0, name: 'garageFloor', side: THREE.DoubleSide,
        glsl: {
            key: 'garageFloor', uniforms: { uRig: { value: RIG.rig }, uRigZ: { value: RIG.z }, uKey: { value: new THREE.Vector4(hole.x, hole.y, hole.z, 0) }, uKeyR: { value: new THREE.Vector2(rx, rz) } },
            pars: 'varying float vBay;', vertex: `vBay = smoothstep(${(-S / 2).toFixed(3)}, -0.01, transformed.y);`,
            parsFragment: 'uniform vec4 uRig, uKey; uniform float uRigZ; uniform vec2 uKeyR;',
            // the tubes of the rig mirrored in the sealed floor, soft at the edges
            emissive: /* glsl */`{
                vec3 v = normalize(vWorld - cameraPosition);
                float t = (uRig.x - vWorld.y) / max(-v.y, 0.02);
                vec2 p = vWorld.xz + v.xz * t - vec2(0.0, uRigZ);
                float e = 0.10 + 0.05 * t * (1.0 - vBay), b = 0.0;
                for (int i = -1; i <= 1; i++) b += 1.0 - smoothstep(uRig.w - e * 0.5, uRig.w + e, abs(p.x - float(i) * uRig.z));
                b *= 1.0 - smoothstep(uRig.y - 0.1, uRig.y + 0.3, abs(p.y));
                float f = 1.0 - saturate(-v.y);
                totalEmissiveRadiance += vec3(1.0, 0.90, 0.74) * b * mix(0.10, 0.20, vBay) * (0.35 + 0.9 * f * f);
            }`,
            // the pool of key light ends in a soft edge just inside the hole of the lid, instead of in shadow map texels
            final: /* glsl */`{
                vec2 c = (vWorld.xz + uSunDir.xz / uSunDir.y * (uKey.y - vWorld.y) - uKey.xz) / uKeyR;
                float cut = smoothstep(0.80, 0.955, length(c));
                if (cut > 0.0) outgoingLight = max(vec3(0.0), outgoingLight - diffuseColor.rgb * directionalLights[0].color * nrShadow(vec3(0.0, 1.0, 0.0)) * cut * RECIPROCAL_PI);
            }`,
        },
    }))
    floorMat.defines = { ...floorMat.defines, NR_MASK: '(-mix(0.035, 0.24, vBay))' }
    const add = <T extends THREE.Object3D>(o: T, cast: boolean, receive = true) => { o.castShadow = cast; o.receiveShadow = receive; group.add(o); return o }
    add(new THREE.Mesh(geo('static'), solid), true)
    add(new THREE.Mesh(geo('roof'), solid), false)
    add(new THREE.Mesh(geo('rig'), solid), false)
    add(new THREE.Mesh(geo('floor'), floorMat), false)
    add(new THREE.Mesh(geo('out'), solid), false)
    add(new THREE.Mesh(geo('glow'), glowMat), false, false)
    add(new THREE.Mesh(geo('outglow'), glowMat), false, false)
    const fills = meta.slots.map((_, i) => add(new THREE.Mesh(geo('fill' + i), solid), false))

    // printed and painted things in one mesh
    {
        const pos: number[] = [], nor: number[] = [], uv: number[] = [], idx: number[] = []
        /** Card centred at (x, y, z) facing `n`, `w` metres wide. */
        const card = (c: Card, w: number, x: number, y: number, z: number, n: 'x' | '-x' | 'z' | '-z') => {
            const h = w * c.h / c.w, b = pos.length / 3
            const r = { x: [0, 0, -1], '-x': [0, 0, 1], z: [1, 0, 0], '-z': [-1, 0, 0] }[n], f = { x: [1, 0, 0], '-x': [-1, 0, 0], z: [0, 0, 1], '-z': [0, 0, -1] }[n]
            for (const [a, q] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
                pos.push(x + r[0] * a * w / 2, y - S + q * h / 2, z + r[2] * a * w / 2); nor.push(...f); uv.push(c.u + (a + 1) / 2 * c.w, c.v + (q + 1) / 2 * c.h)
            }
            idx.push(b, b + 1, b + 2, b, b + 2, b + 3)
        }
        card(art.mural, 11.4, -RX + 0.02, 3.50, 3.35, 'x')
        card(art.door, 7.3, 0, 2.45, ZF + 0.125, 'z')
        const [P, B] = [art.posters, art.boards]
        card(P[0], 1.02, RX - 0.03, 2.28, -9.0, '-x'); card(P[2], 1.02, RX - 0.03, 2.28, -7.85, '-x'); card(P[4], 1.02, RX - 0.03, 2.28, -6.7, '-x')
        card(P[1], 1.0, 5.35, 3.3, ZF + 0.03, 'z'); card(P[5], 1.0, 6.5, 3.3, ZF + 0.03, 'z'); card(P[3], 1.0, 7.65, 3.3, ZF + 0.03, 'z')
        card(B[0], 3.0, RX - 0.10, 3.75, 3.7, '-x'); card(B[4], 2.6, RX - 0.10, 3.75, 7.4, '-x')
        card(B[1], 2.7, -3.3, 3.92, ZB - 0.05, '-z'); card(B[5], 2.9, 0.1, 3.92, ZB - 0.05, '-z'); card(B[2], 2.7, 3.5, 3.92, ZB - 0.05, '-z')
        card(B[3], 2.6, -6.4, 3.75, ZF + 0.04, 'z')
        const g = keep(new THREE.BufferGeometry())
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx)
        add(new THREE.Mesh(g, keep(toonMaterial({ map: art.texture, alphaTest: 0.5, ink: 0 }))), false)
    }

    // that lid, and the key light hanging in the air as a pale shaft
    {
        const lid = add(new THREE.Mesh(geo('mask'), keep(new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide }))), true, false)
        lid.position.copy(hole); lid.scale.set(rx, 1, rz)
        const g = keep(new THREE.CylinderGeometry(1, 1, 1, 48, 1, true)), p = g.getAttribute('position')
        for (let i = 0; i < p.count; i++) { const y = p.getY(i) > 0 ? top - 0.6 : -S, d = top - y; p.setXYZ(i, p.getX(i) * rx + hole.x - sunDir.x / sunDir.y * d, y, p.getZ(i) * rz + hole.z - sunDir.z / sunDir.y * d) }
        g.computeVertexNormals(); g.computeBoundingSphere()
        const m = keep(softBlend(new THREE.ShaderMaterial({
            side: THREE.BackSide,         // only behind the car, never a veil in front of it
            vertexShader: 'varying float vH; varying float vF; void main(){ vH = uv.y; vec4 p = modelViewMatrix * vec4(position, 1.0); vF = abs(dot(normalize(normalMatrix * normal), normalize(-p.xyz))); gl_Position = projectionMatrix * p; }',
            fragmentShader: 'varying float vH; varying float vF; void main(){ gl_FragColor = vec4(1.0, 0.86, 0.66, 0.040 * smoothstep(0.0, 0.85, vF) * (0.25 + 0.75 * vH)); }',
        }), true))
        const shaft = add(new THREE.Mesh(g, m), false, false); shaft.renderOrder = 4
    }

    // soft contact shadows under everything that stands outside the pool, and under the hero car
    const blobMat = keep(softBlend(new THREE.ShaderMaterial({
        polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
        vertexShader: 'varying vec2 vP; void main(){ vP = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }',
        fragmentShader: 'varying vec2 vP; void main(){ vec2 q = max(abs(vP) - vec2(0.52, 0.72), 0.0) / vec2(0.48, 0.28); float a = 1.0 - clamp(length(q), 0.0, 1.0); gl_FragColor = vec4(0.03, 0.03, 0.07, a * a * 0.72); }',
    })))
    const blobs = add(new THREE.InstancedMesh(keep(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)), blobMat, 5), false, false)
    blobs.renderOrder = 1; blobs.frustumCulled = false

    // project car on the lift
    const src = (await parkedCars()).find(c => c.name === 'hatch')!
    const lift = add(new THREE.InstancedMesh(src.geometry, src.material, 1), false)
    lift.setMatrixAt(0, new THREE.Matrix4().makeRotationY(-0.0).setPosition(meta.lift[0], meta.lift[1], meta.lift[2]))
    lift.setColorAt(0, new THREE.Color('#d9562f'))

    const mech = keep(createMechanic(p => coloured(p, meta.classes)))
    mech.mesh.position.set(-0.50, -S, 6.75); mech.mesh.rotation.y = -0.28
    group.add(mech.mesh)
    scene.add(group)

    // hooks into the frame: the paint learns about the rig, the mechanic steps aside for a camera that comes too close
    const before = look.state.beforeRender, eye = new THREE.Vector3()
    look.state.beforeRender = (r, sc, cam, dt) => {
        before?.(r, sc, cam, dt)
        mech.mesh.visible = cam.getWorldPosition(eye).distanceToSquared(mech.mesh.position) > 2.6 * 2.6
    }
    scene.userData.studio = RIG

    let car: CarModel | null = null, others: CarModel[] = [], time = 0
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0)
    const layBlobs = () => {
        const put = (i: number, x: number, y: number, z: number, yaw: number, m: CarModel | null, w = 1.8, l = 4.4) => {
            const d = (m as RaceCarModel | null)?.dims
            blobs.setMatrixAt(i, M.compose(new THREE.Vector3(x, y, z), Q.setFromAxisAngle(Y, yaw), new THREE.Vector3((d?.width ?? w) * 1.35, 1, (d?.length ?? l) * 1.16)))
        }
        put(0, 0, car ? 0.012 : -5, 0, 0, car)
        meta.slots.forEach(([x, z, yaw], i) => put(i + 1, x, others[i] || i !== 1 ? -S + 0.012 : -5, z, yaw, others[i] ?? null, 1.7, i === 2 ? 1.6 : 4.4))
        blobs.instanceMatrix.needsUpdate = true
    }
    layBlobs()
    mech.update(0)
    const set: GarageSet = {
        group, room: ROOM.clone(),
        anchors: shots(null),
        setCar(model) {
            if (car && car !== model) group.remove(car.group)
            car = model
            if (model) { model.group.position.set(0, 0, 0); group.add(model.group) }
            set.anchors = shots(model as RaceCarModel | null)
            layBlobs()
        },
        setOthers(models) {
            for (const o of others) if (o !== car) group.remove(o.group)
            others = models.slice(0, meta.slots.length)
            others.forEach((o, i) => {
                const [x, z, yaw] = meta.slots[i]
                o.group.position.set(x, -S, z); o.group.rotation.set(0, yaw, 0)
                o.setLights(0, false)
                o.setBackground?.(true)
                group.add(o.group)
            })
            fills.forEach((f, i) => { f.visible = !others[i] })
            layBlobs()
        },
        update(dt) { time += dt; mech.update(time) },
        dispose() {
            if (car) group.remove(car.group)
            for (const o of others) group.remove(o.group)
            scene.remove(group, fill, fill.target)
            own.forEach(o => o.dispose()); lift.dispose(); blobs.dispose(); fill.dispose()
            delete scene.userData.studio
            look.dispose()
            scene.background = oldBg
        },
    }
    return set
}

function shots(m: RaceCarModel | null): Record<GarageView, GarageShot> {
    const d = m?.dims ?? { length: 4.4, width: 1.8, height: 1.3, wheelbase: 2.6, wheelRadius: 0.33, trackWidth: 1.5 }
    const L = d.length / 2, W = d.width / 2, H = d.height, k = d.length / 4.4
    const S = (px: number, py: number, pz: number, tx: number, ty: number, tz: number, fov: number): GarageShot => ({ pos: new THREE.Vector3(px, py, pz), target: new THREE.Vector3(tx, ty, tz), fov })
    return {
        // aimed past the car, so it stands right of the middle and above the bottom row of the screen
        overview: S(Math.min(6.4, 4.55 * k), 1.5, Math.max(-7.1, -5.75 * k), 0.60 * k, H * 0.40, 0.42 * k, 32),
        front: S(1.05, 0.85, -L - 3.9 * k, 0, H * 0.42, -L * 0.4, 34),
        side: S(6.1, 1.05, -0.35, 0, H * 0.45, 0, 36),
        rear: S(3.0 * k, 1.45, L + 3.5 * k, 0, H * 0.45, L * 0.25, 36),
        wheel: S(W + 1.85, 0.62, -d.wheelbase / 2 - 1.25, W - 0.05, d.wheelRadius, -d.wheelbase / 2 + 0.12, 30),
        hood: S(1.45, 1.95, -L - 1.75, 0, H * 0.55, -L * 0.55, 34),
        spoiler: S(1.95, 1.75, L + 2.1, 0, H * 0.75, L * 0.72, 34),
        interior: S(W + 1.35, H + 0.28, -1.25, -0.1, H * 0.62, 0.12, 34),
    }
}
