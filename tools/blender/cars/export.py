"""Compact GLB writer (int16 positions in 0.2 mm, octahedral int16 normals, class + occlusion bytes) and baked ambient occlusion."""
import json, math, struct
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from kernel import CLS, CI

Q = 0.0002


def weld(P, N, C, T, hull):
    """Joins identical vertices."""
    k = np.concatenate([np.round(P / Q), np.round(N * 400), C[:, None]], 1).astype(np.int32)
    _, first, inv = np.unique(k, axis=0, return_index=True, return_inverse=True)
    inv = inv.reshape(-1)
    T = inv[T]
    ok = (T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2])
    hull = int(ok[:hull].sum())
    T = T[ok]
    # vertices in order of use, good for the vertex cache
    seen = np.full(len(first), -1); o = 0
    order = []
    for i in T.ravel():
        if seen[i] < 0: seen[i] = o; o += 1; order.append(i)
    f = first[np.array(order, int)]
    return P[f], N[f], C[f], seen[T], hull


def occlusion(parts, blockers, rays=40, dist=0.9, seed=1):
    """Vertex ambient occlusion against the assembled car and the ground."""
    Ps, Ts, o = [], [], 0
    for P, N, C, T, _ in blockers: Ps.append(P); Ts.append(T + o); o += len(P)
    P = np.concatenate(Ps); T = np.concatenate(Ts)
    bvh = BVHTree.FromPolygons([tuple(map(float, p)) for p in P], [tuple(map(int, t)) for t in T])
    rng = np.random.default_rng(seed)
    d = rng.normal(size=(rays, 3)); d /= np.linalg.norm(d, axis=1, keepdims=True)
    out = []
    for P, N, C, T, _ in parts:
        ao = np.ones(len(P))
        cache = {}
        for i in range(len(P)):
            key = (round(P[i, 0], 3), round(P[i, 1], 3), round(P[i, 2], 3), round(N[i, 0], 1), round(N[i, 1], 1), round(N[i, 2], 1))
            if key in cache: ao[i] = cache[key]; continue
            n = N[i]
            org = P[i] + n * 0.006
            hit = tot = 0.0
            for r in d:
                w = float(r @ n)
                v = r if w > 0 else -r
                w = abs(w)
                tot += w
                h = bvh.ray_cast(Vector(org), Vector(v), dist)
                if h[0] is not None: hit += w * (1 - h[3] / dist) ** 0.7
                elif v[1] < -0.05 and org[1] / -v[1] < dist: hit += w * (1 - org[1] / -v[1] / dist) * 0.6
            ao[i] = cache[key] = 1 - hit / tot
        out.append(ao)
    return out


def octa(N):
    n = N / np.maximum(np.abs(N).sum(1, keepdims=True), 1e-9)
    o = n[:, :2].copy()
    f = n[:, 2] < 0
    o[f] = (1 - np.abs(n[f][:, 1::-1])) * np.where(n[f][:, :2] >= 0, 1, -1)
    return np.round(o * 32767).astype(np.int16)


def write_glb(path, parts, meta):
    """parts: {name: (P, N, C, T, hull, ao)}"""
    buf = bytearray(); views, acc, meshes, nodes = [], [], [], []
    def view(b, target, stride=None):
        while len(buf) % 4: buf.append(0)
        v = {'buffer': 0, 'byteOffset': len(buf), 'byteLength': len(b), 'target': target}
        if stride: v['byteStride'] = stride
        views.append(v); buf.extend(b); return len(views) - 1
    for name, (P, N, C, T, hull, ao) in parts.items():
        n = len(P)
        q = Q if np.abs(P).max() < 6.5 else float(np.abs(P).max() / 32000)
        p = np.zeros((n, 4), np.int16); p[:, :3] = np.clip(np.round(P / q), -32767, 32767)
        nn = octa(N)
        c = np.zeros((n, 4), np.uint8); c[:, 0] = C; c[:, 1] = np.clip(ao * 255, 0, 255)
        big = n > 65535
        t = T.astype(np.uint32 if big else np.uint16)
        v0, v1, v2, v3 = view(p.tobytes(), 34962, 8), view(nn.tobytes(), 34962, 4), view(c.tobytes(), 34962, 4), view(t.tobytes(), 34963)
        a = len(acc)
        acc.extend([
            {'bufferView': v0, 'componentType': 5122, 'count': n, 'type': 'VEC3', 'min': p[:, :3].min(0).tolist(), 'max': p[:, :3].max(0).tolist()},
            {'bufferView': v1, 'componentType': 5122, 'normalized': True, 'count': n, 'type': 'VEC2'},
            {'bufferView': v2, 'componentType': 5121, 'count': n, 'type': 'VEC4'},
            {'bufferView': v3, 'componentType': 5125 if big else 5123, 'count': int(t.size), 'type': 'SCALAR'}])
        meshes.append({'name': name, 'extras': {'hull': hull}, 'primitives': [{'attributes': {'POSITION': a, '_OCT': a + 1, '_CLS': a + 2}, 'indices': a + 3}]})
        nodes.append({'name': name, 'mesh': len(meshes) - 1, 'scale': [q, q, q]})
    while len(buf) % 4: buf.append(0)
    js = {'asset': {'version': '2.0', 'generator': 'need for slop car kernel'}, 'extensionsUsed': ['KHR_mesh_quantization'], 'extensionsRequired': ['KHR_mesh_quantization'],
          'scene': 0, 'scenes': [{'nodes': list(range(len(nodes))), 'extras': meta}], 'nodes': nodes, 'meshes': meshes, 'accessors': acc, 'bufferViews': views, 'buffers': [{'byteLength': len(buf)}]}
    j = json.dumps(js, separators=(',', ':')).encode()
    while len(j) % 4: j += b' '
    with open(path, 'wb') as f:
        f.write(struct.pack('<III', 0x46546C67, 2, 28 + len(j) + len(buf)))
        f.write(struct.pack('<II', len(j), 0x4E4F534A)); f.write(j)
        f.write(struct.pack('<II', len(buf), 0x004E4942)); f.write(bytes(buf))
    return 28 + len(j) + len(buf)
