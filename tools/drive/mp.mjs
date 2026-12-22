// Multiplayer against the real server with separate browser sessions, each driven by an AI at the wheel of the player's car:
// bun tools/drive/mp.mjs <seconds> [lag ms] [time] [heat] [track] [out] [killHostAt s]
// Compares, at the same server time, where a car says it is with where the other screens show it.
import { launch, openPage } from './browser.mjs'
const [secs = '40', lag = '0', time = 'day', heat = '0', track = 'harbor-loop', out = '/tmp/drive/mp', kill = '0'] = process.argv.slice(2)
const names = ['Alice', 'Bob', ...(+kill ? ['Cleo'] : [])]
const browsers = await Promise.all(names.map(() => launch(960, 540)))
const base = `quality=low&autodrive=1&time=${time}&heat=${heat}&track=${track}&lag=${lag}&ai=3${process.env.LAPS ? '&laps=' + process.env.LAPS : ''}`
const url = (n, x = '') => `http://localhost:5173/race.html?mp=${n}${x}&${base}`
const pages = [await openPage(browsers[0], url(names[0], `&host=${names.length}`))]
await new Promise(r => setTimeout(r, 4000))
for (let i = 1; i < names.length; i++) { pages.push(await openPage(browsers[i], url(names[i]))); await new Promise(r => setTimeout(r, 1500)) }
await Promise.all(pages.map(p => p.waitForFunction('window.__race', { timeout: 60000 })))
// every page writes down where it sees every car, stamped with server time
await Promise.all(pages.map(p => p.evaluate(() => {
    const s = window.__race, log = window.__log = []
    let frames = 0
    const f = () => {
        frames++; window.__frames = frames
        const t = Date.now() + (s.opts.socket?.clockOffset ?? 0)
        log.push({ t, me: s.sim.player.spec.id, cars: s.sim.all.filter(r => !(r.cop && r.cop.mode === 'off')).map(r => [r.spec.id, r.veh.pos.x, r.veh.pos.z, r.veh.vel.x, r.veh.vel.z, r.kind === 'remote' ? 1 : 0, r.veh.yaw]) })
        requestAnimationFrame(f)
    }
    requestAnimationFrame(f)
})))
const t0 = Date.now()
let killed = false
while (Date.now() - t0 < +secs * 1000) {
    await new Promise(r => setTimeout(r, 1000))
    if (+kill && !killed && Date.now() - t0 > +kill * 1000) { killed = true; console.log('closing the host'); await browsers[0].close() }
}
const live = killed ? pages.slice(1) : pages
await Promise.all(live.map((p, i) => p.screenshot({ path: `${out}-${i}.png` })))
const logs = await Promise.all(live.map(p => p.evaluate(() => window.__log)))
for (const [i, p] of live.entries()) {
    const d = await p.evaluate(() => { const s = window.__race; return { ...s.debugState(), frames: window.__frames, host: s.net.isHost, police: s.sim.cops.map(c => c.cop.mode), out: s.outcome, racers: s.sim.ranking().map(r => `${r.spec.id.slice(0, 6)}:${Math.round(r.veh.raceDist)}${r.out ? 'out' : ''}${r.finished ? 'fin' : ''}`) } })
    console.log(names[killed ? i + 1 : i], JSON.stringify({ phase: d.phase, host: d.host, frames: d.frames, kmh: d.kmh, dist: d.dist, dmg: d.dmg, net: d.net, police: d.police, racers: d.racers, out: d.out }))
    p.problems().forEach(x => console.log('  ' + x))
}
// ---- how far apart are the two truths?
const at = (log, id, t) => { let lo = 0, hi = log.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (log[m].t < t) lo = m; else hi = m } const a = log[lo], b = log[hi], ca = a?.cars.find(c => c[0] === id), cb = b?.cars.find(c => c[0] === id); if (!ca || !cb || b.t - a.t > 200 || t < a.t || t > b.t) return null; const u = (t - a.t) / Math.max(1, b.t - a.t); return ca.map((v, i) => typeof v === 'number' && i < 5 ? v + (cb[i] - v) * u : v) }
for (const [i, view] of logs.entries()) {
    const stats = new Map()
    let jumps = 0, n = 0, prev = new Map()
    for (const f of view) for (const c of f.cars) {
        if (!c[5]) continue
        const owner = logs.find((l, k) => k !== i && l.length && (l[0].me === c[0] || l.at(-1).cars.some(o => o[0] === c[0] && !o[5])))
        const truth = owner && at(owner, c[0], f.t), sp = Math.hypot(c[3], c[4])
        if (truth && sp > 8) {
            const dx = c[1] - truth[1], dz = c[2] - truth[2], along = (dx * c[3] + dz * c[4]) / sp, side = Math.abs(dx * -c[4] + dz * c[3]) / sp
            const s = stats.get(c[0]) ?? { n: 0, along: 0, abs: [], side: [] }
            s.n++; s.along += along; s.abs.push(Math.hypot(dx, dz)); s.side.push(side); stats.set(c[0], s)
        }
        // smoothness: how much does a step on screen differ from what its speed says?
        const p = prev.get(c[0])
        if (p && f.t - p.t > 4 && f.t - p.t < 60) { const step = Math.hypot(c[1] - p.x, c[2] - p.z), want = sp * (f.t - p.t) / 1000; n++; if (Math.abs(step - want) > 0.35 + want * 0.5) jumps++ }
        prev.set(c[0], { t: f.t, x: c[1], z: c[2] })
    }
    const q = (a, p) => a.sort((x, y) => x - y)[Math.floor(a.length * p)]
    for (const [id, s] of stats) if (s.n > 50) console.log(`${names[killed ? i + 1 : i]} sees ${id.slice(0, 8)}: off by median ${q(s.abs, 0.5).toFixed(2)} m, 95% ${q(s.abs, 0.95).toFixed(2)} m, sideways 95% ${q(s.side, 0.95).toFixed(2)} m, mean along ${(s.along / s.n).toFixed(2)} m`)
    console.log(`${names[killed ? i + 1 : i]}: uneven steps ${(jumps / Math.max(1, n) * 100).toFixed(2)}% of ${n}`)
}
for (const b of killed ? browsers.slice(1) : browsers) b.process()?.kill()
process.exit(0)
