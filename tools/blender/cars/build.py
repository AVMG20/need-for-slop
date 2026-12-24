"""blender -b --python build.py -- [car ids...]   Builds the car GLBs into web/src/assets/models/cars. `parts` (or parts:turbo) builds
the tuning parts into models/parts."""
import os, sys, time
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import numpy as np
import kernel, body
from kernel import Mesh, Detail
from export import weld, occlusion, write_glb

OUT = os.path.join(HERE, '..', '..', '..', 'web', 'src', 'assets', 'models', 'cars')


def registry():
    import inspect
    cars = {}
    for mod in ('cars_a', 'cars_b', 'cars_c', 'cars_d', 'cars_e', 'cars_f', 'cars_g'):
        if not os.path.exists(os.path.join(HERE, mod + '.py')): continue
        m = __import__(mod)
        found = [c for _, c in inspect.getmembers(m, inspect.isclass)] + list(getattr(m, 'SOON', []))
        for c in found:
            if issubclass(c, body.Car) and c.name != 'car': cars[c.name] = c
    return cars


def build(cls, ao=True):
    parts, meta = {}, None
    for lod in (0, 1):
        Detail.lod = lod
        car = cls().build()
        if lod == 0: meta = car.meta()
        items = {n: weld(*car.m.merged(n)) for n in car.m.parts}
        # handles, badges and lamps are too small to shade the panel they sit on
        base = []
        for n, lst in car.m.parts.items():
            if n.startswith(('spoiler', 'kit', 'glass', 'hood1', 'hood2')): continue
            base += [(P, N, C, T, 0) for _, P, N, C, T in lst if np.ptp(P, axis=0).max() > 0.55 or n.startswith('mirror')]
        if ao:
            aos = occlusion(list(items.values()), base, 28 if lod == 0 else 16)
        else: aos = [np.ones(len(v[0])) for v in items.values()]
        for (n, v), a in zip(items.items(), aos): parts[n + ('@1' if lod else '')] = (*v, a)
    Detail.lod = 0
    return parts, meta


if __name__ == '__main__':
    args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    if '--list' in args:
        print('\n'.join('ID ' + n for n in ['wheels', 'traffic', 'garage', 'parts', *registry()]))
        sys.exit()
    fast = '--fast' in args
    args = [a for a in args if not a.startswith('--')]
    cars = registry()
    if 'wheels' in args:
        import wheels
        parts = wheels.build_all()
        size = write_glb(os.path.join(OUT, 'wheels.glb'), parts, {})
        print(f'WHEELS {size/1024:.0f} KB ' + ', '.join(f'{n} {len(v[3])}' for n, v in parts.items()), flush=True)
    for name in args:
        if name == 'wheels': continue
        if name == 'garage':
            import garage
            parts, meta = garage.build_garage()
            size = write_glb(os.path.join(OUT, 'garage.glb'), parts, meta)
            print(f'GARAGE {size/1024:.0f} KB ' + ', '.join(f'{n} {len(v[3])}' for n, v in parts.items()), flush=True)
            continue
        if name.split(':')[0] == 'parts':                  # parts, or parts:turbo for one slot
            import parts
            parts.build_parts(os.path.join(OUT, '..', 'parts'), name.split(':')[1:])
            continue
        if name == 'traffic':
            import traffic
            parts, meta = traffic.build_traffic()
            size = write_glb(os.path.join(OUT, 'traffic.glb'), parts, meta)
            print(f'TRAFFIC {size/1024:.0f} KB ' + ', '.join(f'{n} {len(v[3])}' for n, v in parts.items()), flush=True)
            continue
        t = time.time()
        parts, meta = build(cars[name], not fast)
        size = write_glb(os.path.join(OUT, name + '.glb'), parts, meta)
        tri = lambda s: sum(len(v[3]) for n, v in parts.items() if n.endswith('@1') == s and not n.startswith(('spoiler', 'kit', 'hood1', 'hood2')))
        print(f'CAR {name}: {size/1024:.0f} KB, near {tri(False)} tris, far {tri(True)} tris, {time.time()-t:.1f}s', flush=True)
