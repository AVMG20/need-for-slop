// Drives the real game by script and takes screenshots, independent of how fast the machine draws.
// bun tools/drive/shoot.mjs "<query>" <outPrefix> "<script>" [WxH]
// script: commands separated by spaces, keys held for a time and shots, e.g.  "W:4 WA_:0.3 WA:0.8 shot:drift dbg"
//   letters W A S D, _ = handbrake, N = nitro, R = reset, C = camera, Q = look back, . = nothing; run:<js> evaluates; dbg prints
import { launch, openPage } from './browser.mjs'
const [query, out, script, size = '1600x900'] = process.argv.slice(2)
const [width, height] = size.split('x').map(Number)
const CODE = { W: 'KeyW', A: 'KeyA', S: 'KeyS', D: 'KeyD', _: 'Space', N: 'ShiftLeft', R: 'KeyR', C: 'KeyC', Q: 'KeyQ', P: 'KeyP' }
const browser = await launch(width, height)
const page = await openPage(browser, `http://localhost:5173/race.html?manual=1&${query}`)
try {
    await page.waitForFunction('window.__race', { timeout: 90000, polling: 200 })
    let held = []
    for (const cmd of script.split(/\s+/).filter(Boolean)) {
        const [a, b] = [cmd.split(':')[0], cmd.slice(cmd.indexOf(':') + 1)]
        if (a === 'shot') await page.screenshot({ path: `${out}-${b}.png` })
        else if (a === 'dbg') console.log(JSON.stringify(await page.evaluate('window.__race.advance(1/60)')))
        else if (a === 'run') console.log(JSON.stringify(await page.evaluate(b)))
        else {
            const keys = [...a].map(k => CODE[k]).filter(Boolean)
            for (const k of held) if (!keys.includes(k)) await page.keyboard.up(k)
            for (const k of keys) if (!held.includes(k)) await page.keyboard.down(k)
            held = keys
            await page.evaluate(s => { window.__race.advance(s) }, +b)
        }
    }
} catch (e) { console.log('FAILED:', e.message) } finally { await browser.close() }
page.problems().forEach(p => console.log(p))
