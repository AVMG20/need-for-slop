// Runway Rush: the airfield on the day of the fly-in. Everything stands in the field's own axes (a along the runway, b across).
import * as THREE from 'three'
import { APRONS, onField, RUNWAY } from '../../shared/world'
import { breathe } from '../road/geo'
import { runway } from '../road/airfield'
import { Drape } from './drape'
import { balloon, helicopter, smoke, spinner } from './life'
import { span } from './pinewood'
import type { Placer, Side } from './place'
import { crowd, flag, parkCar, raceDay, shortcutLamps } from './town'
import { billboards, ground, woods, type Dress } from './tracks'

/** Turns an asset's +x along the runway and its front (+z) to the south. */
const TURN = 0.1814, EAST = TURN, NORTH = TURN + Math.PI / 2, WEST = TURN + Math.PI, SOUTH = TURN - Math.PI / 2
const LIVERY = ['#2f6fa0', '#c8372b', '#2b6f5c', '#e0a02c', '#5a4a8a', '#1c8ca6'], CONCRETE = '#b9b9b2', TARMAC = '#7f8287'
const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), e3 = new THREE.Euler(), v3 = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1)

/** A plane that keeps flying the same stretch: `at` gives a, b, height, pitch for u = 0..1, then it is gone for a while. */
function flight(p: Placer, accent: string, period: number, share: number, start: number, at: (u: number) => [number, number, number, number], dir = 1) {
    const h = p.pool.put('plane_flying', 0, -400, 0, { accent, far: 6000 })
    p.anims.push(t => {
        const u = ((t + start) % period) / (period * share)
        if (u > 1) { p.pool.set(h, m4.makeTranslation(0, -400, 0)); return }
        const [a, b, y, pitch] = at(u), [x, z] = onField(a, b)
        p.pool.set(h, m4.compose(v3.set(x, y, z), q4.setFromEuler(e3.set(0, dir > 0 ? EAST : WEST, pitch, 'YXZ')), one))
    })
}

export const airfield: Dress = async p => {
    const t = p.t, br = t.branches[0], run = runway(t), S = t.startS
    const put = (name: string, a: number, b: number, ry: number, o: Parameters<Placer['put']>[4] = {}) => { const [x, z] = onField(a, b); return p.put(name, x, z, ry, { margin: 1.2, ...o }) }
    const glow = (a: number, b: number, r: number, c = '#fff0d0', k = 0.9) => { const [x, z] = onField(a, b); p.glow(x, p.ground(x, z), z, r, c, k) }

    // ---- concrete and tarmac
    const slabs = new Drape(p, 7.5, TURN), tar = new Drape(p)
    const lay = (d: Drape, a0: number, a1: number, b0: number, b1: number, c: string, lift = 0.05) => { const [x, z] = onField((a0 + a1) / 2, (b0 + b1) / 2); d.rect(x, z, TURN, a1 - a0, b1 - b0, c, lift, 2.6) }
    for (const r of APRONS) { lay(slabs, ...r, CONCRETE); await breathe() }
    await breathe(); for (const e of [-1, 1]) lay(tar, -420, 420, e > 0 ? 15 : -26, e > 0 ? 26 : -15, TARMAC, 0.03)
    // the runway in use, with its own markings, and the taxiway that leads to it
    await breathe(); lay(tar, ...RUNWAY, TARMAC); lay(tar, 408, 430, -120, 60, TARMAC, 0.04);
    for (let a = -560; a < 560; a += 50) lay(tar, a, a + 30, -142.5, -141.5, '#efeee6', 0.09)
    for (const e of [-1, 1]) { lay(tar, -640, 640, -142 + e * 22 - 0.4, -142 + e * 22 + 0.4, '#efeee6', 0.09); for (let k = 0; k < 6; k++) for (const s of [-1, 1]) lay(tar, s * 600 - 15, s * 600 + 15, -142 + e * (3 + k * 3) - 0.9, -142 + e * (3 + k * 3) + 0.9, '#efeee6', 0.09); for (const s of [-1, 1]) lay(tar, s * 420 - 22, s * 420 + 22, -142 + e * 9 - 2, -142 + e * 9 + 2, '#efeee6', 0.09) }
    for (const d of [slabs, tar]) { const off = d.build(p.ctx.root); if (off) p.cleanup.push(off) }

    // ---- the freighter with its wing over the road
    await breathe()
    { const [x, z] = onField(62, 398), y = p.ground(x, z); p.pool.put('plane_freighter', x, y, z, { ry: EAST, tint: '#eef0ee', accent: '#e0702a' }); p.reserve(...onField(64, 398), TURN, 82, 13); glow(98, 398, 15, '#ffd9a0'); glow(62, 380, 13) }
    for (const [a, b, r] of [[112, 404, 0], [118, 412, 0.4], [106, 413, 0.1]] as const) put('uld', a, b, EAST + r, { accent: '#e0702a' })
    put('fuel_truck', 40, 412, EAST + 0.1, { tint: '#eef0ee', accent: '#c8372b' }); put('tug', 24, 418, EAST + 0.3, { accent: '#e0a02c' })

    // ---- terminal, gates and tower
    await breathe()
    put('terminal', -62, 466, EAST, { accent: '#c8372b', tint: '#e9e4d8', foot: [100, 22], margin: 2 })
    for (const [i, a] of [-100, -58, -16].entries()) { if (put('plane_airliner', a, 427, NORTH, { tint: '#f4f3ee', accent: LIVERY[i], foot: [38, 30], margin: 1 })) { put('jetbridge', a + 8, 456, EAST, { tint: '#e4e2da', accent: '#5a6a78', foot: [4, 4] }); put('stairs', a - 6, 418, EAST, { accent: '#e0a02c', tint: '#f3f1ea' }); put('tug', a - 14, 408, EAST + 0.2, { accent: LIVERY[i + 2] }) } }
    put('control_tower', 20, 470, EAST, { tint: '#ece8dd', accent: '#c8372b', margin: 2 })
    for (const [i, a] of [150, 196, 242, 288].entries()) put(i % 2 ? 'hangar_b' : 'hangar_a', a, 428, EAST, { tint: '#d9dcd8', accent: ['#4f7488', '#a8553c', '#55775f', '#8d8a80'][i], margin: 2 })
    for (const a of [140, 190, 236]) put('plane_prop', a, 402, EAST + 0.9, { tint: '#f4f3ee', accent: p.pick(LIVERY), foot: [18, 16] })

    // ---- the alley: hangars wall to wall on both sides
    await breathe()
    for (const [i, b] of [184, 228, 272, 316].entries()) {
        put(i % 2 ? 'hangar_a' : 'hangar_b', 240, b, NORTH, { tint: '#d9dcd8', accent: ['#a8553c', '#4f7488', '#8d8a80', '#55775f'][i], foot: [40, 31] })
        put(i % 2 ? 'hangar_b' : 'hangar_a', 290, b, SOUTH, { tint: '#d4d7d2', accent: ['#55775f', '#8d8a80', '#a8553c', '#4f7488'][i], foot: [40, 31] })
    }
    for (let i = 0; i < 9; i++) for (const e of [-1, 1]) if (p.chance(0.7)) put(p.pick(['barrels', 'pallets', 'uld', 'dumpster', 'fuel_truck']), 265 + e * 8, 165 + i * 24, NORTH, { accent: p.pick(LIVERY), tint: '#eef0ee', margin: 0.8 })

    // ---- hangar 7: the shortcut goes straight through it
    await breathe()
    { const c = onField(0, 301), mid = br.track.project(c[0], c[1], -1).s, f = br.track.frameAt(mid), ry = Math.atan2(-f.tan.x, -f.tan.z), inside = (u: number, v: number): [number, number] => [f.pos.x + f.right.x * u - f.tan.x * v, f.pos.z + f.right.z * u - f.tan.z * v]
      span(p, br.track, 'hangar_open', mid, { accent: '#4f7488', tint: '#dfe1dc', y: 0.02 }); p.reserve(f.pos.x, f.pos.z, ry, 47, 50)
      for (const [n, u, v, r] of [['plane_light', -14.5, 5, 1.9], ['plane_biplane', 14, 2, -1.3], ['plane_light', 14.5, 14, 0.4]] as const) { const [x, z] = inside(u, v); p.pool.put(n, x, f.pos.y + 0.05, z, { ry: ry + r, tint: '#f4f3ee', accent: p.pick(LIVERY) }) }
      for (const v of [-14, 0, 14]) { const [x, z] = inside(0, v); p.glow(x, f.pos.y, z, 17, '#ffedc8', 1) } }

    // ---- airliners that fly no more, nose to the road, and the ones waiting beside the runway
    await breathe()
    const old = ['#e6e0d0', '#d5d8d4', '#e2d6bf', '#c9d3d6'], faded = ['#8fa6b5', '#b98a78', '#93a88c', '#c4a86a', '#9a92aa']
    const w0 = t.project(...onField(-215, 190), -1).s
    p.along(37, (s, side) => { p.beside('plane_airliner', s, side, 10.5, { turn: -Math.PI / 2 + 0.2 * side, tint: p.pick(old), accent: p.pick(faded), foot: [38, 30], margin: 1.6 }) }, { from: w0, to: run.from - 60 })
    for (let k = 0; k < 8; k++) put('plane_airliner', 84 + k * 41, -47, NORTH - 0.2, { tint: '#f4f3ee', accent: p.pick(LIVERY), foot: [38, 30], margin: 2 })
    { const [x, z] = onField(-250, -58); p.pool.put('plane_freighter', x, p.ground(x, z), z, { ry: EAST, tint: '#d9dcd6', accent: '#4f7488' }); p.reserve(x, z, TURN, 82, 50) }

    // ---- fly-in: planes on show along the runway, stands and tents behind them
    await breathe()
    for (let i = 0; i < 12; i++) { const a = -40 + i * 22, big = i % 3 === 1; put(big ? 'plane_jet' : i % 3 === 2 ? 'plane_biplane' : 'plane_light', a, big ? 38 : 34, SOUTH + p.range(-0.15, 0.15), { tint: p.pick(['#f4f3ee', '#f0d9a8', '#dfe6ea']), accent: LIVERY[i % 6], foot: big ? [15, 14] : [10, 10] }) }
    for (let i = 0; i < 7; i++) p.beside('grandstand', S - 60 + i * 27, 1, 4, { accent: LIVERY[i % 4], margin: 1.5 })
    for (let i = 0; i < 9; i++) put(p.pick(['tent', 'food_truck', 'tent', 'race_truck']), -30 + i * 27, 54, WEST + Math.PI, { accent: LIVERY[i % 6], tint: '#f3e6cf' })
    raceDay(p, { color: '#2f6fa0', corners: 5 }); crowd(p, S - 90, S + 130, -1, 1, 0.8)
    for (const [k, a] of [[3, 318 - 150], [2, 318 - 100], [1, 318 - 50]] as const) for (const side of [-1, 1] as Side[]) p.beside('dist_' + k, run.s(a), side, 0.9, { margin: 0.6 })
    p.along(26, (s, side, k) => { flag(p, s, side, 0.9, ['#2f6fa0', '#f6f3ec', '#e8702a'][k % 3]) }, { from: S, to: run.to - 40, stagger: true })

    // ---- the grass inside: navigation gear, the fire crew's old hull
    await breathe()
    put('radar_mast', 120, 118, 0.3, { tint: '#f3f1ea', accent: '#e8702a' }); { const [x, z] = onField(120, 118); spinner(p, 'radar_dish', x, p.ground(x, z) + 12.4, z, 0, 0.9, 'y', { accent: '#e8702a' }) }
    put('radome', 60, 130, EAST, { tint: '#eceae2', accent: '#e8702a' }); put('windsock', -20, 60, 0.4); put('windsock', 330, 60, 0.4); put('windsock', -340, 60, 0.6)
    if (put('plane_wreck', -340, 130, EAST + 0.5, { margin: 3 })) { const [x, z] = onField(-338, 130); smoke(p, x, p.ground(x, z) + 4, z, { r: 1.4, color: '#6f6a6c', wind: [3.6, 1.4], n: 11 }); glow(-338, 130, 12, '#ff9a4a') }
    for (const [a, b, r] of [[-318, 112, 2.3], [-362, 112, 0.7], [-300, 140, 3]] as const) put('fire_truck', a, b, EAST + r, { accent: '#d8402c' })
    for (const [n, a, b] of [['taxi_sign_a', 372, 112], ['taxi_sign_hold', 418, 104], ['taxi_sign_b', 300, 128], ['taxi_sign_a', -190, 160], ['taxi_sign_b', -270, 250], ['taxi_sign_hold', -386, 110], ['taxi_sign_a', -386, 200], ['taxi_sign_b', 285, 142]] as const) put(n, a, b, n === 'taxi_sign_hold' ? EAST : NORTH, { margin: 0.6 })
    for (const [a, b] of [[380, -60], [-200, 120], [-120, 90], [20, 160], [-60, 180]] as const) put('taxi_sign_b', a, b, NORTH, {})
    for (const [a, b] of [[455, 150], [455, 156], [455, 162], [455, -10], [455, -4], [455, 2]] as const) put('blast_fence', a, b, SOUTH, { margin: 1 })
    for (let i = 0; i < 7; i++) put('approach_light', 470 + i * 26, 0, SOUTH, {})
    for (const [a, b, n] of [[-420, 330, 'tank_a'], [-400, 330, 'tank_a'], [-440, 312, 'tank_a'], [-330, 330, 'hangar_row'], [-280, 330, 'hangar_row'], [-250, 420, 'warehouse_a'], [-210, 420, 'warehouse_a']] as const) put(n, a, b, EAST, { tint: p.pick(['#e3ddd0', '#d5d8d4']), accent: p.pick(['#4f7488', '#a8553c', '#55775f']) })
    for (let i = 0; i < 9; i++) put(i % 3 ? 'plane_light' : 'plane_prop', -350 + i * 14 * (i % 3 ? 1 : 1.2), 305, SOUTH, { tint: '#f4f3ee', accent: LIVERY[i % 6], foot: i % 3 ? [10, 10] : [18, 18] })
    // apron life wherever there is room
    for (let i = 0; i < 46; i++) put(p.pick(['tug', 'uld', 'stairs', 'fuel_truck', 'people_a', 'people_b', 'tug', 'people_c']), p.range(-220, 320), p.range(396, 448), EAST + p.pick([0, Math.PI, 0.5]), { accent: p.pick(LIVERY), tint: '#eef0ee', margin: 1 })

    // ---- the other half of the fly-in: balloons on their ropes, a line of helicopters, and the people who watch planes for fun
    await breathe()
    for (const [i, [a, b, h, k]] of ([[205, 72, 5, 1], [150, 92, 24, 1.05], [-70, 96, 9, 1], [-165, 62, 30, 1.1], [330, 190, 16, 1], [-30, 200, 34, 1.05], [440, 250, 20, 1.1], [-470, 60, 14, 1.1]] as const).entries()) { const [x, z] = onField(a, b); balloon(p, x, p.ground(x, z) + h, z, ['#c8372b', '#2f6fa0', '#e8702a', '#2b6f5c', '#5a4a8a', '#e0a02c', '#c8372b', '#1c8ca6'][i], k, i % 2 ? '#f3c548' : '#f6f3ec') }
    for (let i = 0; i < 6; i++) { const a = -205 + i * 21, b = 318 - i * 4 + (i % 2) * 5, [x, z] = onField(a, b); if (!p.ok(x, z, NORTH, 9, 13, 2)) continue; p.reserve(x, z, NORTH, 13, 13); p.pool.put('slab', x, p.ground(x, z) + 0.02, z, { ry: EAST, s: [13, 0.08, 13], tint: '#a9aaa6' }); p.pool.put('helicopter', x, p.ground(x, z) + 1.85, z, { ry: SOUTH + (i % 3 - 1) * 0.2 + Math.PI / 2, accent: LIVERY[(i * 2 + 1) % 6] }); p.pool.put('rotor', x, p.ground(x, z) + 3.9, z, { ry: i }) }
    const spotters = (from: number, to: number, sides: Side[], step = 19) => p.along(step, (s, side, k) => {
        const q = p.beside(p.pick(['people_a', 'people_b', 'people_c']), s, side, p.range(1.4, 2.4), { foot: [2, 1.8], margin: 0.8 }); if (!q) return
        const c = p.spot(s + 5, side, 5.5); if (p.ok(c.x, c.z, c.ry, 2.6, 5.4, 1.5)) { p.reserve(c.x, c.z, c.ry, 2.6, 5.4); parkCar(p, c.x, c.y, c.z, c.ry + p.pick([0, Math.PI]) + p.range(-0.12, 0.12), ['van', 'estate', 'hatch', 'van', 'pickup']) }
        if (k % 3 === 0) p.beside(p.pick(['tent', 'food_truck', 'tent']), s + 11, side, 5, { accent: p.pick(LIVERY), tint: '#f3e6cf', margin: 1 }); else p.beside('people_' + p.pick(['a', 'b', 'c']), s + 10, side, p.range(1.4, 3), { foot: [2, 1.8], margin: 0.8 })
    }, { from, to, sides, stagger: true })
    spotters(395, 520, [-1, 1]); spotters(1118, 1300, [-1, 1]); spotters(1700, 1830, [1]); spotters(1880, 1990, [-1], 24); spotters(225, 330, [-1], 24)
    // small planes with their noses to the road
    p.along(27, (s, side, k) => { p.beside(['plane_light', 'plane_biplane', 'plane_prop', 'plane_light'][k % 4], s, side, 14, { turn: Math.PI / 2 * 0.6 * side, tint: p.pick(['#f4f3ee', '#f0d9a8', '#dfe6ea']), accent: LIVERY[k % 6], foot: k % 4 === 2 ? [18, 16] : [10.5, 10], margin: 2 }) }, { from: 1120, to: 1310, stagger: true })
    p.along(31, (s, side, k) => { p.beside(['plane_light', 'plane_biplane', 'plane_light'][k % 3], s, side, 15, { turn: Math.PI / 2 * 0.6 * side, tint: '#f4f3ee', accent: LIVERY[(k + 3) % 6], foot: [10.5, 10], margin: 2 }) }, { from: 400, to: 515, stagger: true })

    // ---- lights: white along the runway, blue on the taxiways, masts over the apron
    await breathe()
    const lamp = (name: string, s: number, side: Side) => { const i = t.idxAt(s), q = p.spot(s, side, 0.34); if (!(side < 0 ? t.openL[i] : t.openR[i])) { p.pool.put(name, q.x, t.heightAtS(s) + 0.88, q.z, { s: 1.2 }); const [x, z] = [q.x + Math.sin(q.ry) * 1.6, q.z + Math.cos(q.ry) * 1.6]; p.glow(x, t.heightAtS(s), z, name === 'taxi_light' ? 3.6 : 6, name === 'taxi_light' ? '#5a8dff' : '#fff0d0', 0.8) } }
    p.along(18, (s, side) => { const onRunway = s < run.to || s > run.from; lamp(onRunway ? 'edge_light' : 'taxi_light', s, side) }); p.along(18, (s, side) => { if (s > run.to && s < run.from) lamp('taxi_light', s, side) }, { from: 9 })
    p.along(88, (s, side) => { if (s < run.to || s > run.from) { if (side < 0) return } const q = p.spot(s, side, 3); for (const o of [0, 9, -9, 18]) { const q2 = p.spot(s + o, side, 3); if (!p.put('floodlight', q2.x, q2.z, q2.ry, { foot: [2, 2], margin: 1 })) continue; q.x = q2.x; q.z = q2.z; q.ry = q2.ry; break }
        p.glow(q.x + Math.sin(q.ry) * 13, t.heightAtS(s), q.z + Math.cos(q.ry) * 13, 28, '#fff0d8', 0.95) }, { stagger: true })
    // the shortcut has its own row of masts on both sides of the hangar
    shortcutLamps(p, 'port_light', 34, 21, '#ffe9c8', 1.8)
    for (let a = -300; a < 330; a += 42) for (const e of [-1, 1]) glow(a, e * 8, 24, '#ffeccb', 0.75)
    for (const [a, b] of [[-140, 400], [-30, 448], [110, 446], [210, 398], [320, 395], [30, 350], [-60, 345]] as const) if (put('port_light', a, b, EAST, { foot: [2, 2] })) glow(a, b - 4, 30, '#ffe9c8', 0.9)

    // ---- around the field
    await ground(p, [['grass_green', 8], ['shrub_flower', 0.3]], 4.5, 70, 7)
    await woods(p, ['tree_plane_a', 'tree_oak', 'tree_plane_b', 'tree_cypress_b'], 150, 420, 0.8, { min: 0.1 })
    billboards(p, [0, 3, 6]); p.along(200, (s, side) => { p.beside('camera_tower', s, side, 3, { accent: '#2f6fa0', foot: [3, 3] }) }, { stagger: true }); for (const c of p.corners) p.beside('marshal_post', c.s1 + 10, c.out, 1.2, {})

    // ---- traffic: one lands on the long runway, one goes around right above the race
    const deck = p.ground(...onField(0, -142))
    flight(p, '#c8372b', 46, 0.52, 20, u => { const a = -1500 + 2300 * u, y = Math.max(0, (-250 - a) * 0.075); return [a, -142, deck + y - 0.2, y > 1 ? 0.035 : 0] })
    flight(p, '#1c8ca6', 58, 0.40, 30, u => { const a = -1300 + 3000 * u, k = Math.max(0, a + 200); return [a, -6, 58 + ((a + 200) / 1300) ** 2 * (a < -200 ? 60 : 0) + k * k * 0.00016, a < -200 ? -0.04 : Math.min(0.22, k * 0.0006)] })
    if (p.night) helicopter(p, '#1d3f77', 40)
}
