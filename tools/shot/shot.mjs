// Screenshot tool on the real GPU. usage: bun shot.mjs <url> <outPrefix> [WxH] [steps]
// steps (';' separated): wait|ms  key|Code  down|Code  up|Code  click|selector  text|visible text  hover|selector  eval|js  shot|name
import puppeteer from 'puppeteer-core'
const [url, out, size = '1600x900', steps = 'wait|3000;shot|0'] = process.argv.slice(2)
const [w, h] = size.split('x').map(Number)
const browser = await puppeteer.launch({
    executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new',
    args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--mute-audio'],
    defaultViewport: { width: w, height: h },
})
const page = await browser.newPage()
page.on('pageerror', e => console.log('pageerror:', e.message))
page.on('console', m => { if (['error', 'warn'].includes(m.type())) console.log(m.type() + ':', m.text().slice(0, 400)) })
try {
    await page.goto(url, { waitUntil: 'load' })
    for (const step of steps.split(';').filter(Boolean)) {
        const i = step.indexOf('|'), kind = i < 0 ? step : step.slice(0, i), arg = i < 0 ? '' : step.slice(i + 1)
        if (kind === 'wait') await new Promise(r => setTimeout(r, +arg))
        else if (kind === 'key') await page.keyboard.press(arg)
        else if (kind === 'down') await page.keyboard.down(arg)
        else if (kind === 'up') await page.keyboard.up(arg)
        else if (kind === 'click') await page.click(arg)
        else if (kind === 'hover') await page.hover(arg)
        else if (kind === 'text') await page.evaluate(t => {
            const el = [...document.querySelectorAll('button,a,[role=button]')].find(e => e.textContent.toLowerCase().includes(t.toLowerCase()))
            if (!el) throw new Error('no element with text ' + t)
            el.click()
        }, arg)
        else if (kind === 'eval') console.log('eval:', JSON.stringify(await page.evaluate(arg)))
        else if (kind === 'shot') await page.screenshot({ path: `${out}-${arg}.png` })
    }
} catch (e) { console.log('FAILED:', e.message) } finally { await browser.close() }
