// Reader for the car GLBs written by tools/blender/cars/export.py (quantised positions, class + occlusion bytes).
export interface CarMeta {
    name: string, length: number, width: number, height: number, wheelbase: number, wheelRadius: number
    /** tyre width, track of the axles (stock, wide body) */
    tyre: number, track: [number, number], trackWide: [number, number]
    anchors: { exhausts: Vec[], headlights: Vec[], taillights: Vec[] }
    /** height of the shoulder line at 33 stations from nose to tail */
    shoulder: number[]
    head: Vec
    /** which stock rim design (0-3) */
    stockRim: number
    /** height, depth and tilt of the number plate */
    plate?: Vec
    /** hinge height, hinge depth and opening angle of pop-up lamps */
    popups?: Vec
    lowTyre?: boolean
    /** size of the rear wheels compared with the front ones */
    rearWheel?: number
    roofZ?: number
    hoodEnd?: number
    roundel?: Vec
    /** class colours of this car */
    colors?: Record<string, string>
    [key: string]: unknown
}
export type Vec = [number, number, number]

export interface Part {
    /** metres */
    pos: Float32Array
    nor: Float32Array
    /** class, occlusion, wear, pop-up lamp flag */
    cls: Uint8Array
    idx: Uint16Array | Uint32Array
    /** the first `hull` triangles belong to the painted outside */
    hull: number
}
export interface CarFile { meta: CarMeta, parts: Map<string, Part> }

export function parseCar(buf: ArrayBuffer): CarFile {
    const dv = new DataView(buf)
    if (dv.getUint32(0, true) !== 0x46546c67) throw new Error('not a GLB')
    const jl = dv.getUint32(12, true)
    const js = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 20, jl)))
    const bin = 20 + jl + 8
    const parts = new Map<string, Part>()
    js.nodes.forEach((n: { name: string, mesh: number, scale: number[] }) => {
        const m = js.meshes[n.mesh], pr = m.primitives[0]
        const at = (i: number) => { const a = js.accessors[i]; return { count: a.count as number, type: a.componentType as number, off: bin + js.bufferViews[a.bufferView].byteOffset } }
        const p = at(pr.attributes.POSITION), nn = at(pr.attributes._OCT), c = at(pr.attributes._CLS), ix = at(pr.indices)
        const q = new Int16Array(buf, p.off, p.count * 4), s = n.scale[0]
        const pos = new Float32Array(p.count * 3)
        for (let i = 0, j = 0; i < q.length; i += 4) { pos[j++] = q[i] * s; pos[j++] = q[i + 1] * s; pos[j++] = q[i + 2] * s }
        const o = new Int16Array(buf, nn.off, nn.count * 2), nor = new Float32Array(nn.count * 3)
        for (let i = 0; i < nn.count; i++) {
            let x = o[i * 2] / 32767, y = o[i * 2 + 1] / 32767
            const z = 1 - Math.abs(x) - Math.abs(y)
            if (z < 0) { const t = x; x = (1 - Math.abs(y)) * (x >= 0 ? 1 : -1); y = (1 - Math.abs(t)) * (y >= 0 ? 1 : -1) }
            const l = 1 / Math.hypot(x, y, z)
            nor[i * 3] = x * l; nor[i * 3 + 1] = y * l; nor[i * 3 + 2] = z * l
        }
        parts.set(n.name, {
            pos, nor, cls: new Uint8Array(buf, c.off, c.count * 4),
            idx: ix.type === 5125 ? new Uint32Array(buf, ix.off, ix.count) : new Uint16Array(buf, ix.off, ix.count), hull: m.extras?.hull ?? 0,
        })
    })
    return { meta: js.scenes[0].extras as CarMeta, parts }
}
