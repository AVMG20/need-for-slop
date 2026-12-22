// Plays the built game through its real menus with an AI on the wheel, in one or two browser sessions.
// usage: bun play.mjs <base url> <outPrefix> solo|mp
import puppeteer from 'puppeteer-core'
const [base, out, mode = 'solo'] = process.argv.slice(2)
const sleep = ms => new Promise(r => setTimeout(r, ms))
const browser = await puppeteer.launch({
    executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', protocolTimeout: 120000,
    args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'],
})
async function open(name) {
    const context = await browser.createBrowserContext(), page = await context.newPage()
    await page.setViewport({ width: 1280, height: 720 })
    page.on('framenavigated', f => console.log(name, 'opened', f.url()))
    page.on('error', e => console.log(name, 'crashed:', e.message))
    page.on('pageerror', e => console.log(name, 'pageerror:', e.message))
    page.on('console', m => { if (m.type() === 'error') console.log(name, 'console:', m.text().slice(0, 300)) })
    page.on('response', async r => { if (r.url().includes('/api/race/')) console.log(name, r.status(), new URL(r.url()).pathname, (await r.text().catch(() => '')).slice(0, 260)) })
    await page.setRequestInterception(true)
    page.on('request', async q => {
        if (!/\/assets\/[^/]+\.js$/.test(q.url())) return q.continue()
        const body = (await (await fetch(q.url())).text()).replace(/(this\.opts|[\w$]+)\.autodrive/g, '(!0)')
        await q.respond({ status: 200, contentType: 'text/javascript', body })
    })
    await page.goto(`${base}/?dev=${name}`, { waitUntil: 'load' })
    await sleep(6000)
    const click = text => page.evaluate(t => {
        const el = [...document.querySelectorAll('button,a,[role=button]')].filter(e => e.offsetParent).find(e => e.textContent.trim().toLowerCase().includes(t.toLowerCase()))
        if (!el) throw new Error(`no "${t}" in: ` + [...document.querySelectorAll('button')].filter(e => e.offsetParent).map(e => e.textContent.trim().slice(0, 20)).join(' | '))
        el.click()
    }, text)
    return { page, name, click, shot: k => page.screenshot({ path: `${out}-${name}-${k}.png` }), text: () => page.evaluate(() => document.body.innerText.replace(/\s+/g, ' ').slice(0, 500)) }
}
async function finish(p) {
    for (let i = 0; i < 100; i++) { await sleep(3000); if (/next race|earned/i.test(await p.text())) return true }
    return false
}
try {
    const a = await open('Ann')
    if (mode === 'solo') {
        await a.click('Start your first race'); await sleep(22000); await a.shot('race')
        console.log('finished', await finish(a)); await sleep(4000); await a.shot('result'); console.log(await a.text())
    } else {
        const b = await open('Ben')
        globalThis.a = a; globalThis.b = b
        for (const p of [a, b]) await p.click('Look around')
        await sleep(3000)
        for (const step of mode.split(';').slice(1)) {
            const [who, kind, arg] = step.split('|'), p = who === 'b' ? b : a
            if (kind === 'click') await p.click(arg)
            else if (kind === 'wait') await sleep(+arg)
            else if (kind === 'shot') await p.shot(arg)
            else if (kind === 'text') console.log(p.name, await p.text())
            else if (kind === 'finish') console.log(p.name, 'finished', await finish(p))
        }
    }
} catch (e) { console.log('FAILED', e.message) } finally { await browser.close() }
