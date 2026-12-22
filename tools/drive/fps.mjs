// Frame rate of a real race at full speed: bun tools/drive/fps.mjs "<query>" [seconds] [WxH]
import { launch, openPage } from './browser.mjs'
const [query, secs = '40', size = '1600x900'] = process.argv.slice(2), [w, h] = size.split('x').map(Number)
const b = await launch(w, h), p = await openPage(b, `http://localhost:5173/race.html?autodrive=1&skipintro=1&${query}`)
await p.waitForFunction('window.__race', { timeout: 90000 })
const r = await p.evaluate(secs => new Promise(done => {
    const f = [], s = window.__race; let last = performance.now(), t0 = last, calls = 0, tris = 0, cars = 0, frame = 0, puffs = 0
    const tick = now => {
        f.push(now - last); last = now
        const d = s.debugState(); calls = Math.max(calls, d.calls); tris = Math.max(tris, d.tris); frame = Math.max(frame, d.frameMs); puffs = Math.max(puffs, d.puffs)
        cars = Math.max(cars, [...s.views.values()].filter(v => v.visible).length)
        if (now - t0 < secs * 1000) requestAnimationFrame(tick)
        else { f.splice(0, 30); f.sort((a, b) => a - b); const q = x => +f[Math.floor(f.length * x)].toFixed(1); done({ fps: +(f.length / f.reduce((a, b) => a + b) * 1000).toFixed(1), ms50: q(0.5), ms95: q(0.95), ms99: q(0.99), max: q(0.9999), scale: d.scale, cpuFrameMs: frame, simMs: d.simMs, calls, tris, cars, puffs }) }
    }
    requestAnimationFrame(tick)
}), +secs)
console.log(query, JSON.stringify(r)); p.problems().forEach(x => console.log(x)); b.process().kill(); process.exit(0)
