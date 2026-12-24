// The tuning parts as 3D models: loads the files made by tools/blender/cars/parts.py, puts their pieces together and draws them.
// A file holds loose pieces and lists of where they go, so a bolt is stored once however often it is used.
import * as THREE from 'three'
import type { BodyType, Part, UpgradeSlot } from '../../shared/types'
import { toonMaterial } from '../../race/look'
import { GRADE_COLOR } from '../art/parts'

/** colour, sun gloss, reflection, kind (0 painted, 1 bare metal, 2 carbon, 3 woven steel, 4 turned: a brake disc). Names and order as PC in partkit.py. */
const PALETTE: Record<string, [string, number, number, number]> = {
    iron: ['#8c8784', .25, .22, 1], rust: ['#85604f', .1, .05, 0], alu: ['#b3b9c2', .5, .45, 1], billet: ['#dce2ea', 1, 1, 1], steel: ['#9aa3b0', .8, .7, 1],
    dark: ['#3f4553', .4, .2, 0], black: ['#282b34', .5, .15, 0], rubber: ['#2e3038', .15, .04, 0], gap: ['#0e0f15', 0, 0, 0], accent: ['#8a929b', 1, .55, 1], accent2: ['#5f666f', .8, .4, 1],
    copper: ['#d0875a', .9, .7, 1], brass: ['#d9ad55', .9, .7, 1], heat0: ['#c3beb8', .9, .7, 1], heat1: ['#d8a34c', .9, .7, 1], heat2: ['#9a5f9c', .9, .7, 1], heat3: ['#4a7cc4', .9, .7, 1],
    carbon: ['#23262f', 1, .5, 2], braid: ['#a7afba', .6, .4, 3], cream: ['#f3ecdc', .5, .15, 0], print: ['#454b57', 0, 0, 0], red: ['#d8402a', .7, .2, 0], redDark: ['#a32d22', .5, .15, 0],
    wood: ['#c08a55', 0, 0, 0], cloth: ['#4f86b8', 0, 0, 0], hose: ['#30333c', .5, .12, 0], pad: ['#6b5a50', 0, 0, 0], disc: ['#aeb6c2', 0, .4, 4], ceramic: ['#5a5d68', .6, .3, 1],
    bottle: ['#8a929b', 1, .5, 0], spring: ['#8a929b', 1, .45, 0], tyre: ['#34363f', .1, .03, 0], tyreSide: ['#2c2e36', .3, .06, 0], rim: ['#c3c9d2', 1, .7, 1], belt: ['#24262d', .2, .05, 0],
    gold: ['#e0b04e', 1, .8, 1], amber: ['#f0a030', 1, .4, 0], blue: ['#3f7fc0', .8, .3, 0], paint: ['#5b7fa6', .9, .35, 0], lead: ['#d8402a', .6, .15, 0],
}
const N = Object.keys(PALETTE).length
/** painted in the colour of the grade */
const GRADED: Record<string, number> = { accent: 1, accent2: .62, bottle: 1, spring: 1 }

interface Row extends Array<number> {}
interface Meta {
    asm: { i: Row[], g?: [number, number, number, number, number, number, number, 'idle' | 'rev'][] }[]
    cols: number[][]
    models: Record<string, { a: number, yaw: number, lo: number[], hi: number[], [k: string]: unknown }>
    classes: string[]
}
interface Piece { pos: Float32Array, nor: Float32Array, cls: Uint8Array, idx: Uint16Array }
interface PartFile { meta: Meta, pieces: Piece[] }

/** Reads the GLBs of partkit.py: class and occlusion sit in the spare bytes of the positions, normals are octahedral. */
function parse(buf: ArrayBuffer): PartFile {
    const jl = new DataView(buf).getUint32(12, true), bin = 28 + jl
    const js = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 20, jl))), at = (i: number) => ({ n: js.accessors[i].count as number, off: bin + js.bufferViews[js.accessors[i].bufferView].byteOffset })
    const v = new THREE.Vector3()
    return {
        meta: js.scenes[0].extras,
        pieces: js.nodes.map((node: { mesh: number, scale: number[] }) => {
            const { attributes: a, indices } = js.meshes[node.mesh].primitives[0], p = at(a.POSITION), o = at(a._OCT), ix = at(indices), s = node.scale[0]
            const q = new Int16Array(buf, p.off, p.n * 4), b = new Uint8Array(buf, p.off, p.n * 8), oct = new Int16Array(buf, o.off, p.n * 2)
            const pos = new Float32Array(p.n * 3), nor = new Float32Array(p.n * 3), cls = new Uint8Array(p.n * 2)
            for (let i = 0; i < p.n; i++) {
                for (let k = 0; k < 3; k++) pos[i * 3 + k] = q[i * 4 + k] * s
                cls[i * 2] = b[i * 8 + 6]; cls[i * 2 + 1] = b[i * 8 + 7]
                const x = oct[i * 2] / 32767, y = oct[i * 2 + 1] / 32767, z = 1 - Math.abs(x) - Math.abs(y)
                if (z < 0) v.set((1 - Math.abs(y)) * (x < 0 ? -1 : 1), (1 - Math.abs(x)) * (y < 0 ? -1 : 1), z); else v.set(x, y, z)
                v.normalize().toArray(nor, i * 3)
            }
            return { pos, nor, cls, idx: new Uint16Array(buf, ix.off, ix.n) }
        }),
    }
}

const urls = import.meta.glob('../../assets/models/parts/*.glb', { eager: true, query: '?url', import: 'default' }) as Record<string, string>
const files = new Map<string, Promise<PartFile>>()
function load(name: string): Promise<PartFile> {
    let p = files.get(name)
    if (!p) {
        const url = urls[`../../assets/models/parts/${name}.glb`]
        if (!url) return Promise.reject(new Error(`No parts file '${name}'`))
        p = fetch(url).then(r => { if (!r.ok) throw new Error(`${url}: ${r.status}`); return r.arrayBuffer() }).then(parse)
        p.catch(() => files.delete(name))
        files.set(name, p)
    }
    return p
}
/** Everything the garage may show, one file after the other. */
export async function preloadParts(): Promise<void> { for (const k of Object.keys(urls)) await load(k.slice(k.lastIndexOf('/') + 1, -4)) }

/** A model put together: one still mesh and one for everything that turns. */
export interface PartModel {
    still: THREE.BufferGeometry
    turning: { geo: THREE.BufferGeometry, at: THREE.Vector3, axis: THREE.Vector3, speed: number, idle: boolean }[]
    yaw: number
    box: THREE.Box3
    dispose(): void
}

export async function loadPart(file: string, name: string): Promise<PartModel> {
    const f = await load(file), meta = f.meta, model = meta.models[name]
    if (!model) throw new Error(`No part '${name}' in ${file}`)
    type Bin = { list: { p: Piece, m: THREE.Matrix4, map: Uint8Array | null }[], turn: PartModel['turning'][number] | null }
    const still: Bin = { list: [], turn: null }, bins: Bin[] = [still]
    const walk = (id: number, m: THREE.Matrix4, map: Uint8Array | null, bin: Bin) => {
        const a = meta.asm[id]
        const own = (a.g ?? []).map(g => {
            const b: Bin = { list: [], turn: { geo: null!, at: new THREE.Vector3(g[0], g[1], g[2]).applyMatrix4(m), axis: new THREE.Vector3(g[3], g[4], g[5]).transformDirection(m), speed: g[6], idle: g[7] === 'idle' } }
            bins.push(b)
            return b
        })
        for (const r of a.i) {
            const [what, col, group, x, y, z, qx = 0, qy = 0, qz = 0, qw = 1, sx = 1, sy = sx, sz = sx] = r
            const k = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion(qx, qy, qz, qw), new THREE.Vector3(sx, sy, sz)).premultiply(m)
            let c = map
            if (col >= 0) {
                c = Uint8Array.from({ length: N }, (_, i) => i)
                for (let i = 0, q = meta.cols[col]; i < q.length; i += 2) c[q[i]] = q[i + 1]
                if (map) c = c.map(v => map[v])
            }
            const b = group < 0 ? bin : own[group]
            if (what < 0) walk(-1 - what, k, c, b); else b.list.push({ p: f.pieces[what], m: k, map: c })
        }
    }
    walk(-1 - model.a, new THREE.Matrix4(), null, still)
    const merge = (b: Bin): THREE.BufferGeometry => {
        let nv = 0, ni = 0
        for (const { p } of b.list) { nv += p.pos.length / 3; ni += p.idx.length }
        const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), cls = new Uint8Array(nv * 4), idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni)
        const v = new THREE.Vector3(), nm = new THREE.Matrix3(), o = b.turn?.at
        let iv = 0, ii = 0
        for (const { p: q, m, map } of b.list) {
            const n = q.pos.length / 3
            nm.getNormalMatrix(m)
            for (let i = 0; i < n; i++) {
                v.fromArray(q.pos, i * 3).applyMatrix4(m); if (o) v.sub(o)
                v.toArray(pos, (iv + i) * 3)
                v.fromArray(q.nor, i * 3).applyMatrix3(nm).normalize().toArray(nor, (iv + i) * 3)
                cls[(iv + i) * 4] = map ? map[q.cls[i * 2]] : q.cls[i * 2]
                cls[(iv + i) * 4 + 1] = q.cls[i * 2 + 1]
            }
            // a mirrored piece needs its triangles the other way around
            const flip = m.determinant() < 0 ? 1 : 0
            for (let i = 0; i < q.idx.length; i += 3) { idx[ii + i] = q.idx[i] + iv; idx[ii + i + 1 + flip] = q.idx[i + 1] + iv; idx[ii + i + 2 - flip] = q.idx[i + 2] + iv }
            iv += n; ii += q.idx.length
        }
        const g = new THREE.BufferGeometry()
        g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('aCls', new THREE.BufferAttribute(cls, 4)); g.setIndex(new THREE.BufferAttribute(idx, 1))
        g.computeBoundingSphere()
        return g
    }
    const geo = merge(still), turning = bins.filter(b => b.turn && b.list.length).map(b => ({ ...b.turn!, geo: merge(b) }))
    return {
        still: geo, turning, yaw: model.yaw, box: new THREE.Box3(new THREE.Vector3(...model.lo), new THREE.Vector3(...model.hi)),
        dispose() { geo.dispose(); turning.forEach(t => t.geo.dispose()) },
    }
}

export interface PartCar { id: string, body: BodyType }
type Engine = 'i4' | 'i6' | 'v8' | 'v12'
const ENGINE: Record<BodyType, Engine> = { hatch: 'i4', wagon: 'i4', roadster: 'i4', coupe: 'i6', sedan: 'i6', sports: 'i6', muscle: 'v8', pickup: 'v8', super: 'v12' }
const ENGINE_OF: Record<string, Engine> = {
    'vela-sprint': 'i4', 'nordvik-fjord': 'i6', 'valkyr-mistral': 'v8', 'sterling-monarch': 'v8', 'sterling-regent': 'v12',
}
/** What stands on the trolley for this part: file and model. */
export function modelOf(slot: UpgradeSlot, part: Pick<Part, 'kind' | 'grade'>, car: PartCar): [string, string] {
    const name = part.grade > 1 ? part.kind + part.grade : part.kind
    return [slot, slot === 'engine' ? `${ENGINE_OF[car.id] ?? ENGINE[car.body]}-${name}` : name]
}

export interface PartMaterial extends THREE.Material { grade(n: number): void }
/** One shader for all parts: a colour and a finish per class, metal mirrors a bright ceiling and a dark floor in clean bands. */
export function partMaterial(picture = false): PartMaterial {
    const c = new THREE.Color(), keys = Object.keys(PALETTE)
    const uPal = { value: keys.map(k => { c.set(PALETTE[k][0]); return new THREE.Vector3(c.r, c.g, c.b) }) }
    const uPar = { value: keys.map(k => new THREE.Vector3(PALETTE[k][1], PALETTE[k][2], PALETTE[k][3])) }
    const m = toonMaterial({
        name: 'part', side: THREE.DoubleSide, hero: true, gloss: 0, rim: .35, soft: .03,
        glsl: {
            key: picture ? 'partPic' : 'part', uniforms: { uPal, uPar },
            pars: 'varying vec3 vPal; varying vec3 vPar; varying float vAo; varying vec3 vObj; varying vec3 vOut;',
            parsVertex: `attribute vec4 aCls; uniform vec3 uPal[${N}]; uniform vec3 uPar[${N}];`,
            vertex: 'int pc = int(aCls.x + .5); vPal = uPal[pc]; vPar = uPar[pc]; vAo = aCls.y / 255.; vObj = position; vOut = (modelMatrix * vec4(position, 0.)).xyz;',
            albedo: /* glsl */`
vec3 pCol = vPal;
float pMetal = step(.5, vPar.z) * step(vPar.z, 1.5), pCarbon = step(1.5, vPar.z) * step(vPar.z, 2.5), pBraid = step(2.5, vPar.z) * step(vPar.z, 3.5), pTurned = step(3.5, vPar.z);
if (pCarbon > .5) {
    vec3 q = vObj * 90.; vec2 g = vec2(q.x + q.z, q.y + q.z * .5);
    float ck = step(.5, fract((floor(g.x) + floor(g.y)) * .5));
    pCol *= mix(1., .62 + .9 * ck, 1. - smoothstep(.25, .8, fwidth(g.x) + fwidth(g.y)));
}
if (pBraid > .5) {
    vec3 q = vObj * 210.; vec2 g = vec2(q.x + q.y + q.z, q.x - q.y + q.z * .6);
    float ck = step(.5, fract((floor(g.x) + floor(g.y)) * .5));
    pCol *= mix(1., .66 + .5 * ck, 1. - smoothstep(.3, .9, fwidth(g.x) + fwidth(g.y)));
}
pCol *= mix(vec3(.30, .28, .42), vec3(1.), smoothstep(.10, .62, vAo));
${picture ? 'pCol = pCol * .94 + vec3(.040, .044, .054);      // dark parts must not drown in a dark tile' : ''}
diffuseColor.rgb = pCol;`,
            emissive: /* glsl */`{
    vec3 V = normalize(vViewPosition);
    vec3 r = inverseTransformDirection(reflect(-V, normal), viewMatrix);
    float fr = 1. - saturate(dot(normal, V)), w = fwidth(r.y) + .02;
    // a workshop in flat shapes: dark floor, wall, a row of tubes
    float wall = smoothstep(-.10 - w, -.10 + w, r.y), line = wall * (1. - smoothstep(.10 - w, .10 + w, r.y)), tube = smoothstep(.40 - w, .40 + w, r.y) * (1. - smoothstep(.62 - w, .62 + w, r.y)), top = smoothstep(.88 - w, .88 + w, r.y);
    float shade = smoothstep(.2, .55, vAo);
    if (pTurned > .5) {
        // light runs across fine rings as two beams through the middle
        vec3 n = inverseTransformDirection(normal, viewMatrix), t = normalize(cross(n, vOut)), v = normalize(cameraPosition - vWorld);
        float a = abs(dot(t, normalize(v + vec3(.2, 1., -.1)))), b = abs(dot(t, normalize(v + vec3(-1., .1, 0.)))), e = fwidth(a) + .012;
        float beam = (1. - smoothstep(.10 - e, .10 + e, a)) * .8 + (1. - smoothstep(.24 - e, .24 + e, a)) * .35 + (1. - smoothstep(.07 - e, .07 + e, b)) * .4;
        diffuseColor.rgb *= vec3(.70, .76, .90);
        totalEmissiveRadiance += vPal * beam * .55 * shade;
    } else if (pMetal > .5) {
        float k = vPar.y;
        diffuseColor.rgb *= mix(vec3(1.), mix(vec3(.30, .33, .46), mix(vec3(.80, .86, 1.), vec3(.50, .54, .68), line), wall), k);
        totalEmissiveRadiance += (vPal * .6 + .14) * (tube * .62 + top * .35) * k * shade;
    } else {
        float F = mix(.35, 1., smoothstep(.4, .95, fr));
        totalEmissiveRadiance += vec3(1., .96, .9) * (tube + top * .5) * F * vPar.y * .8 * shade;
    }
${picture ? '    totalEmissiveRadiance += vec3(.42, .48, .60) * smoothstep(.80, .87, fr);' : ''}
    // the sun as one hard spot
    vec3 h = normalize(normalize((viewMatrix * vec4(uSunDir, 0.)).xyz) + V);
    float nh = saturate(dot(normal, h)), aa = fwidth(nh) + 1e-4;
    totalEmissiveRadiance += vec3(1., .95, .86) * smoothstep(.985 - aa, .985 + aa, nh) * vPar.x * .55 * shade;
}`,
            final: 'outgoingLight = min(outgoingLight, vec3(.98));',
        },
    })
    return Object.assign(m, {
        grade(n: number) {
            c.set(GRADE_COLOR[n])
            for (const [k, s] of Object.entries(GRADED)) uPal.value[keys.indexOf(k)].set(c.r * s, c.g * s, c.b * s)
        },
    })
}
