// A Chrome page on the dev server that does not reload while others save files.
import puppeteer from '../shot/node_modules/puppeteer-core/lib/puppeteer/puppeteer-core.js'
export async function launch(width, height) {
    return puppeteer.launch({
        executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', protocolTimeout: 900000,
        args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio', '--autoplay-policy=no-user-gesture-required', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'],
        defaultViewport: { width, height },
    })
}
export async function openPage(browser, url) {
    const page = await browser.newPage(), seen = new Map()
    const log = s => { s = s.slice(0, 700); seen.set(s, (seen.get(s) ?? 0) + 1) }
    page.on('pageerror', e => log('pageerror: ' + e.message))
    page.on('console', m => { if (['error', 'warn'].includes(m.type()) && !m.text().includes('404') && !m.text().includes('WebSocket')) log(m.type() + ': ' + m.text()) })
    await page.evaluateOnNewDocument(() => {
        const Real = window.WebSocket
        window.WebSocket = new Proxy(Real, { construct(T, a) { return String(a[1] ?? '').startsWith('vite') ? Object.assign(new EventTarget(), { close() {}, send() {}, readyState: 0 }) : new T(...a) } })
    })
    // BASE=http://localhost:5182 points the tools at another dev server
    await page.goto(url.replace('http://localhost:5173', process.env.BASE ?? 'http://localhost:5173'), { waitUntil: 'load' })
    page.problems = () => [...seen].map(([s, n]) => `${n}x ${s}`)
    return page
}
