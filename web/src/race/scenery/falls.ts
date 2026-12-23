// Falling water: curtains that bend over a lip, break into strands and run white, with foam where they land and mist above it.
import * as THREE from 'three'
import { softBlend, toonMaterial } from '../look'
import type { Placer } from './place'

/** One strand in the axes of the cliff: from (x0, y0, z0) down to (x1, y1), thrown `out` metres forward, w = width at lip and foot. */
export interface Strand { x0: number, y0: number, z0: number, x1: number, y1: number, out: number, w: [number, number] }

export function falls(p: Placer, x: number, y: number, z: number, ry: number, strands: Strand[], mist: { x: number, y: number, z: number, r: number }[]) {
    const pos: number[] = [], fall: number[] = [], idx: number[] = [], NV = 14, NU = 4
    strands.forEach((s, k) => {
        const base = pos.length / 3
        for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) {
            // the first rows run over the lip, then it drops in an arc
            const v = Math.max(0, (j - 1) / (NV - 1)), u = i / NU * 2 - 1, w = (s.w[0] + (s.w[1] - s.w[0]) * v ** 0.7) / 2
            pos.push(s.x0 + (s.x1 - s.x0) * v + u * w, s.y0 + (s.y1 - s.y0) * v ** 1.15, s.z0 + s.out * Math.sqrt(v) - (j ? 0 : 2.2) - u * u * (0.5 + v))
            fall.push(u * w, (s.y0 - s.y1) * v, u, k * 7.3 + v)
            if (i < NU && j < NV) { const a = base + j * (NU + 1) + i; idx.push(a, a + NU + 1, a + 1, a + 1, a + NU + 1, a + NU + 2) }
        }
    })
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aFall', new THREE.Float32BufferAttribute(fall, 4)); g.setIndex(idx); g.computeVertexNormals()
    const m = toonMaterial({
        name: 'falls', ink: 0, lamp: 0.7, side: THREE.DoubleSide,
        glsl: {
            key: 'falls', pars: 'varying vec4 vF;', parsVertex: 'attribute vec4 aFall;', vertex: 'vF = aFall;',
            albedo: /* glsl */`
                float v = fract(vF.w / 7.3) * 7.3, run = vF.y * 0.085 - uTime * 1.5, wob = nrNoise(vec2(vF.w * 0.9, run * 1.4)) - 0.5;
                float a = nrNoise(vec2(vF.x * 1.05 + wob + floor(vF.w) * 3.1, run)), b = nrNoise(vec2(vF.x * 2.7 + 9.0 + wob, run * 1.8));
                // torn edges, and gaps lower down where the rock shows through
                if (abs(vF.z) > 1.02 - 0.42 * nrNoise(vec2(vF.z * 2.0 + floor(vF.w), run * 2.2))) discard;
                if (a * 0.6 + b * 0.4 < 0.17 + 0.11 * min(1.0, vF.y * 0.05)) discard;
                float s = a * 0.55 + b * 0.45;
                vec3 c = mix(vec3(0.30, 0.52, 0.56), vec3(0.62, 0.80, 0.82), smoothstep(0.34, 0.37, s));
                c = mix(c, vec3(0.93, 0.97, 0.96), smoothstep(0.52, 0.55, s + 0.10 * smoothstep(14.0, 34.0, vF.y)));
                diffuseColor.rgb = c;`,
            // moonlight on white water
            emissive: 'totalEmissiveRadiance += diffuseColor.rgb * vec3(0.55, 0.75, 1.0) * uNight * 0.20;',
        },
    }), o = new THREE.Mesh(g, m)
    o.position.set(x, y, z); o.rotation.y = ry; o.receiveShadow = true; o.name = 'falls'; o.updateMatrixWorld(); p.ctx.root.add(o)
    p.pool.put('fall_foam', ...o.localToWorld(new THREE.Vector3(mist[0].x, mist[0].y, mist[0].z)).toArray(), { ry })
    // soft banks of spray that breathe; they always turn to the camera
    const q = new THREE.InstancedBufferGeometry(), n = mist.length * 3, at = new Float32Array(n * 4), v = new THREE.Vector3()
    q.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); q.setIndex([0, 1, 2, 0, 2, 3])
    for (let i = 0; i < n; i++) { const c = mist[i % mist.length]; o.localToWorld(v.set(c.x + p.range(-1, 1) * c.r * 0.5, c.y + p.range(0, 0.4) * c.r, c.z + p.range(-0.3, 0.7) * c.r)); at.set([v.x, v.y, v.z, c.r * p.range(0.8, 1.3)], i * 4) }
    q.setAttribute('iAt', new THREE.InstancedBufferAttribute(at, 4)); q.instanceCount = n
    const time = { value: 0 }, sm = softBlend(new THREE.ShaderMaterial({
        uniforms: { uT: time, uC: { value: new THREE.Color(p.night ? '#8fa9c4' : '#f2f8f5') } },
        vertexShader: /* glsl */`attribute vec4 iAt; uniform float uT; varying vec2 vP; varying float vA;
            void main() { float t = fract(uT * 0.09 + iAt.x * 0.37 + iAt.w); vP = position.xy; vA = sin(t * 3.1416);
                vec4 c = viewMatrix * vec4(iAt.xyz + vec3(0.0, t * iAt.w * 0.9, 0.0), 1.0); c.xy += position.xy * iAt.w * (0.7 + t * 0.6); gl_Position = projectionMatrix * c; }`,
        fragmentShader: 'uniform vec3 uC; varying vec2 vP; varying float vA; void main() { float d = max(0.0, 1.0 - dot(vP, vP)); gl_FragColor = vec4(uC, d * d * vA * 0.34); }',
    })), spray = new THREE.Mesh(q, sm)
    spray.frustumCulled = false; spray.renderOrder = 7; p.ctx.root.add(spray)
    p.anims.push(t => { time.value = t })
    p.cleanup.push(() => { for (const x of [o, spray]) x.removeFromParent(); g.dispose(); m.dispose(); q.dispose(); sm.dispose() })
}
