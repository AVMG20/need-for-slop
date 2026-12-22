// Loads and caches the car GLBs and answers which file a catalog car uses.
import { parseCar, type CarFile } from './glb'

const urls = import.meta.glob('../../assets/models/cars/*.glb', { eager: true, query: '?url', import: 'default' }) as Record<string, string>
const byName = new Map(Object.entries(urls).map(([k, v]) => [k.slice(k.lastIndexOf('/') + 1, -4), v]))

const files = new Map<string, CarFile>()
const pending = new Map<string, Promise<void>>()

export const FALLBACK = 'hanzo-pip'
export const hasCar = (id: string) => byName.has(id)

export function loadFile(name: string): Promise<void> {
    let p = pending.get(name)
    if (p) return p
    const url = byName.get(name)
    if (!url) return Promise.reject(new Error(`No car model '${name}'`))
    p = fetch(url).then(r => { if (!r.ok) throw new Error(`${url}: ${r.status}`); return r.arrayBuffer() }).then(b => { files.set(name, parseCar(b)) })
    p.catch(() => pending.delete(name))
    pending.set(name, p)
    return p
}

export function getFile(name: string): CarFile {
    const f = files.get(name)
    if (!f) throw new Error(`Car '${name}' is not loaded: await preloadCars() first`)
    return f
}
export const isLoaded = (name: string) => files.has(name)
