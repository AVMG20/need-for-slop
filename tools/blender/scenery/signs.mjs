// Draws the sign atlas (shop fascias, billboards, blade signs, small signs) with Chrome and writes signs.webp.
// usage: cd tools/shot && bun ../blender/scenery/signs.mjs [preview.png]
// Grid of 16 x 32 cells of 256 x 64 px; race/scenery/material.ts looks cells up the same way.
import { createRequire } from 'node:module'
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { dirname, resolve } from 'node:path'
const here = dirname(fileURLToPath(import.meta.url))
const puppeteer = createRequire(resolve(here, '../../shot/package.json'))('puppeteer-core')
const root = resolve(here, '../../..')
const font = (f, w) => `@font-face{font-family:'${f.split('-latin')[0]}';font-weight:${w};src:url(data:font/woff2;base64,${readFileSync(`${here}/fonts/${f}.woff2`).toString('base64')})}`

const cells = []
const cell = (x, y, w, h, html, css = '') => cells.push(`<div class="c" style="left:${x * 256}px;top:${y * 64}px;width:${w * 256}px;height:${h * 64}px;${css}">${html}</div>`)

// ---- shop fascias: 32 of 512 x 64 -------------------------------------------------------------------------------------
const F = {
    didot: `font:italic 700 40px Didot,Georgia,serif`, geo: `font:700 36px Georgia,serif`, geoi: `font:italic 700 38px Georgia,serif`,
    fut: `font:700 34px Futura,sans-serif;letter-spacing:5px`, fut2: `font:500 34px Futura,sans-serif;letter-spacing:1px`,
    rock: `font:700 38px Rockwell,serif`, type: `font:700 34px 'American Typewriter',serif`, sai: `font:900 46px saira-condensed;letter-spacing:2px;text-transform:uppercase`,
    bar: `font:700 38px barlow`, script: `font:700 46px 'Snell Roundhand',cursive`, gill: `font:700 38px 'Gill Sans',sans-serif`, cop: `font:700 32px Copperplate,serif;letter-spacing:3px`,
    chalk: `font:700 38px 'Chalkboard SE',sans-serif`, black: `font:900 36px 'Arial Black',sans-serif;letter-spacing:-1px`,
}
const shops = [
    ['Bella Rosa Pizzeria', '#a62b1f', '#fff3dc', F.geoi], ['CORNER DELI', '#1f4d3a', '#f6e7b8', F.cop], ['Sol y Sombra', '#e9a23b', '#4a1f12', F.script], ['Paloma Books', '#26364f', '#f3e9d2', F.geo],
    ['KITE & CO. TOYS', '#f2c230', '#1d3f77', F.black], ["Marlow's Hardware", '#7d2a22', '#ffe9c4', F.rock], ['Fresh Field Market', '#3c7a3a', '#ffffff', F.gill], ['Dolce Vento', '#f3d9d4', '#a83e54', F.didot],
    ['BLUE DOOR RECORDS', '#2d62a3', '#f6f3ec', F.sai], ['Harbor Fish Grill', '#0f3f55', '#f7d9a0', F.type], ['LUMA OPTICS', '#f4f1ea', '#1b1d22', F.fut], ['Noodle Yard', '#c93a24', '#ffe08a', F.chalk],
    ['Casa Verde Flowers', '#e8efe0', '#2f6440', F.didot], ['PRONTO DRY CLEAN', '#2a9aa8', '#ffffff', F.sai], ["Tilly's Bakery", '#f0dcc0', '#7c4320', F.script], ['VOLTA CYCLES', '#1d2025', '#ffc929', F.sai],
    ['Old Quay Barber', '#f4efe4', '#a3282a', F.rock], ['MANGO STREET JUICE', '#ff9a2e', '#ffffff', F.sai], ['Nine Lives Vintage', '#5d3b63', '#f4d6b0', F.type], ['FIXWELL PHONES', '#eef2f4', '#1766b0', F.fut2],
    ['Sundae Club', '#f7b8c2', '#7a2140', F.chalk], ['Taquería Luz', '#1c8a7c', '#fff0c2', F.black], ['MONARCH TAILORS', '#22252b', '#cfae74', F.cop], ['Green Leaf Pharmacy', '#f4f6f1', '#23803f', F.gill],
    ['The Reading Room', '#33261f', '#ead9b8', F.geoi], ['LOOP LAUNDRY', '#f5f3ee', '#2b6fc2', F.fut], ['Kestrel Coffee', '#4a2c1c', '#f6e3c5', F.geo], ['MIDORI RAMEN', '#f3ead9', '#c02a1d', F.sai],
    ['BAY SAVINGS BANK', '#d9d3c4', '#2a3546', F.cop], ['Solara Travel', '#f47a3c', '#ffffff', F.gill], ['COBALT GYM', '#14233c', '#4fb3e8', F.sai], ['Moreno & Sons', '#6d1f2d', '#f2e2c6', F.didot],
]
shops.forEach(([t, bg, fg, f], i) => cell(i % 8 * 2, Math.floor(i / 8), 2, 1,
    `<div style="position:absolute;inset:5px 8px;border:2px solid ${fg};opacity:${i % 3 === 0 ? .55 : 0}"></div><span style="${f};color:${fg}">${t}</span>`, `background:${bg}`))

// ---- billboards: 12 of 1024 x 512 --------------------------------------------------------------------------------------
const svg = (bg, body) => `<svg viewBox="0 0 1024 512" width="1024" height="512" style="display:block;background:${bg}">${body}</svg>`
const T = (x, y, s, fill, txt, st = '', a = 'start') => `<text x="${x}" y="${y}" font-size="${s}" fill="${fill}" text-anchor="${a}" style="${st}">${txt}</text>`
const S9 = 'font-family:saira-condensed;font-weight:900;letter-spacing:-2px', S7 = 'font-family:saira-condensed;font-weight:700', FU = 'font-family:Futura;font-weight:700', GE = 'font-family:Georgia;font-weight:700;font-style:italic', RK = 'font-family:Rockwell;font-weight:700', SN = "font-family:'Snell Roundhand';font-weight:700"
const rays = (cx, cy, r, n, fill) => Array.from({ length: n }, (_, i) => { const a = i / n * 6.283, b = a + 3.1416 / n; return `<path d="M${cx} ${cy}L${cx + Math.cos(a) * r} ${cy + Math.sin(a) * r}L${cx + Math.cos(b) * r} ${cy + Math.sin(b) * r}Z" fill="${fill}"/>` }).join('')
const boards = [
    svg('#e5352b', rays(790, 300, 900, 18, '#ee4a35') + `<g transform="rotate(12 800 270)"><rect x="700" y="70" width="190" height="400" rx="26" fill="#f6f3ec"/><rect x="700" y="150" width="190" height="230" fill="#ffc929"/><rect x="722" y="50" width="146" height="26" rx="8" fill="#c9ccd1"/><path d="M700 300q50-40 95 0t95 0v80h-190z" fill="#e5352b"/><text x="795" y="262" font-size="82" fill="#14171c" text-anchor="middle" style="${S9}">FIZZO</text><rect x="716" y="84" width="16" height="370" rx="8" fill="#fff" opacity=".7"/></g><circle cx="640" cy="120" r="22" fill="#fff" opacity=".9"/><circle cx="600" cy="190" r="12" fill="#fff" opacity=".9"/><circle cx="950" cy="100" r="16" fill="#fff" opacity=".9"/>` + T(56, 250, 220, '#f6f3ec', 'FIZZO', S9) + T(64, 340, 72, '#ffc929', 'Shake first.', S7) + T(64, 415, 72, '#ffc929', 'Regret nothing.', S7)),
    svg('#8fd0e8', `<circle cx="780" cy="190" r="120" fill="#ffd65c"/><path d="M0 400q200-70 420-20t604-30v162H0z" fill="#1b7f9c"/><path d="M0 440q260-50 520-10t504-20v102H0z" fill="#12627c"/><g transform="translate(590 100) rotate(-9)"><path d="M0 90q30-34 110-34h240q70 0 100 34-30 24-100 24H70Q20 114 0 90z" fill="#f6f3ec"/><path d="M190 96L120 190h52l110-94z" fill="#e85d34"/><path d="M26 82L0 10h40l54 60z" fill="#e85d34"/><path d="M110 74h250v12H110z" fill="#24507a"/></g>` + T(56, 170, 130, '#123f5c', 'SOLARA', S9) + T(56, 290, 130, '#123f5c', 'AIR', S9) + T(240, 252, 48, '#123f5c', 'Forty beaches.', S7) + T(240, 300, 48, '#123f5c', 'One small bag.', S7)),
    svg('#ffc929', `<circle cx="820" cy="256" r="210" fill="#1b1d22"/><circle cx="820" cy="256" r="118" fill="#e9e4d8"/><circle cx="820" cy="256" r="96" fill="#8d939b"/>` + Array.from({ length: 5 }, (_, i) => `<rect x="806" y="168" width="28" height="88" rx="8" fill="#e9e4d8" transform="rotate(${i * 72} 820 256)"/>`).join('') + `<circle cx="820" cy="256" r="24" fill="#1b1d22"/>` + Array.from({ length: 30 }, (_, i) => `<rect x="813" y="44" width="14" height="34" fill="#ffc929" transform="rotate(${i * 12} 820 256)"/>`).join('') + T(52, 240, 190, '#1b1d22', 'HALDEN', S9) + T(58, 330, 84, '#d43b22', 'GRIP HAPPENS', S9) + T(60, 396, 44, '#1b1d22', 'Tyres since you were born', S7)),
    svg('#f2e4cc', `<path d="M620 0h404v512H540z" fill="#6b3b22"/><path d="M690 180h210v150q0 90-105 90t-105-90z" fill="#f6f3ec"/><path d="M900 210q70 0 70 55t-76 60v-30q44-4 44-30t-38-26z" fill="#f6f3ec"/><ellipse cx="795" cy="182" rx="105" ry="24" fill="#3b1d10"/><path d="M750 140q-24-34 6-62t0-54M800 140q-24-34 6-62t0-54M850 140q-24-34 6-62t0-54" stroke="#f2e4cc" stroke-width="12" fill="none" stroke-linecap="round"/>` + T(54, 210, 110, '#6b3b22', 'Kestrel', GE) + T(54, 310, 110, '#6b3b22', 'Coffee', GE) + T(58, 392, 48, '#c2552d', 'Wake up on Mill Street.', S7)),
    svg('#262a4d', `<path d="M512 512L1024 60v452z" fill="#e94f64"/><path d="M700 512L1024 230v282z" fill="#ff8a5c"/>` + Array.from({ length: 17 }, (_, i) => { const h = 40 + Math.abs(Math.sin(i * 1.7)) * 210; return `<rect x="${600 + i * 24}" y="${300 - h / 2}" width="13" height="${h}" rx="6" fill="#f6f3ec"/>` }).join('') + T(56, 230, 210, '#f6f3ec', '98.4', S9) + T(62, 310, 72, '#ffc929', 'BAY RADIO', S9) + T(62, 378, 46, '#c9cdea', 'All summer, no small talk', S7)),
    svg('#f4b73f', `<path d="M600 250q0-140 190-140t190 140z" fill="#c9742b"/><circle cx="720" cy="170" r="7" fill="#fbe3b0"/><circle cx="780" cy="146" r="7" fill="#fbe3b0"/><circle cx="850" cy="172" r="7" fill="#fbe3b0"/><path d="M584 250h412l-20 34-40-16-44 22-50-20-46 20-50-22-44 18-50-18-40 16z" fill="#5fa53b"/><rect x="600" y="286" width="380" height="40" rx="14" fill="#d8372a"/><rect x="594" y="318" width="392" height="50" rx="22" fill="#6b3018"/><path d="M604 372h372q0 60-60 60H664q-60 0-60-60z" fill="#c9742b"/>` + T(44, 200, 138, '#8f1f16', "Peppi's", RK) + T(58, 310, 76, '#3b1d10', 'TWO HANDS.', S9) + T(58, 380, 76, '#3b1d10', 'EVERY TIME.', S9)),
    svg('#f6f3ec', `<rect x="560" width="464" height="512" fill="#1b5d8f"/><rect x="620" y="70" width="110" height="442" fill="#f6f3ec"/><rect x="730" y="150" width="160" height="362" fill="#e8dfcc"/><rect x="890" y="220" width="80" height="292" fill="#f6f3ec"/>` + Array.from({ length: 30 }, (_, i) => `<rect x="${745 + i % 5 * 29}" y="${170 + Math.floor(i / 5) * 48}" width="17" height="28" fill="${i % 4 ? '#1b5d8f' : '#ffc929'}"/>`).join('') + `<path d="M560 512v-40q120-40 464 0v40z" fill="#12805f"/>` + T(50, 190, 80, '#1b5d8f', 'THE MARLIN', FU) + T(54, 262, 44, '#1b5d8f', 'HOTEL ON THE BAY', FU) + T(54, 380, 48, '#d4562e', 'Ask for the balcony.', GE)),
    svg('#f2efe8', Array.from({ length: 6 }, (_, i) => `<path d="M${470 + i * 92} 0h92v${280 + Math.sin(i * 2.2) * 110}a46 46 0 0 1-92 0z" fill="${['#e2452f', '#f28a2e', '#f6c832', '#4b9c55', '#2b77b8', '#6a4593'][i]}"/>`).join('') + T(50, 200, 170, '#1b1d22', 'OSTRA', S9) + T(54, 282, 62, '#1b1d22', 'PAINT', S9) + T(54, 400, 54, '#1b1d22', 'One coat.', S7) + T(54, 456, 54, '#1b1d22', 'Any colour.', S7)),
    svg('#1f7a72', `<circle cx="800" cy="256" r="300" fill="#268c82"/><path d="M640 330q0-160 170-160t170 160z" fill="#f05a3a"/><path d="M640 330q0-160 170-160v160zM700 330q10-150 110-160 100 10 110 160z" fill="#f6f3ec" opacity=".9"/><path d="M760 330q0-150 50-160 50 10 50 160z" fill="#f05a3a"/><path d="M805 330h10v110q0 28-28 28t-28-28h10q0 18 18 18t18-18z" fill="#14171c"/>` + T(50, 190, 130, '#f6f3ec', 'QUILL', S9) + T(56, 250, 48, '#ffc929', 'INSURANCE', S9) + T(54, 380, 72, '#f6f3ec', 'You drive. We worry.', S7)),
    svg('#14171c', `<path d="M430 512L700 0h324v512z" fill="#ff4b1f"/>` + Array.from({ length: 40 }, (_, i) => (i + Math.floor(i / 8)) % 2 ? '' : `<rect x="${704 + i % 8 * 40}" y="${156 + Math.floor(i / 8) * 40}" width="40" height="40" fill="#f6f3ec"/>`).join('') + T(50, 190, 130, '#f6f3ec', 'SOLARA', S9) + T(50, 300, 130, '#f6f3ec', 'STREET GP', S9) + T(54, 376, 52, '#ffc929', 'This weekend.', S7) + T(54, 430, 52, '#ffc929', 'Roads closed. Probably.', S7)),
    svg('#f7c5b5', `<circle cx="760" cy="210" r="150" fill="#fff" opacity=".55"/><path d="M640 300q120-190 330-140-40 200-330 140z" fill="#e2574c"/><path d="M660 296q110-150 290-126" stroke="#f7c5b5" stroke-width="9" fill="none"/><path d="M660 330h300v26H660z" fill="#7a2140"/>` + T(50, 230, 150, '#7a2140', 'Mireille', SN) + T(58, 330, 46, '#7a2140', 'Shoes for the', GE) + T(58, 386, 46, '#7a2140', 'long way home', GE)),
    svg('#3d5a80', `<path d="M0 512L300 180l160 170L640 120l384 392z" fill="#f6f3ec"/><path d="M640 120l110 130-60-10-50 46-40-60-52 20z" fill="#98c1d9"/><path d="M0 512l200-120 240 60 260-90 324 150z" fill="#293f5c"/>` + T(50, 130, 110, '#f6f3ec', 'NORTHPEAK', S9) + T(56, 186, 40, '#ee9b4b', 'JACKETS THAT OUTLAST WINTER', S7)),
]
boards.forEach((h, i) => cell(i % 4 * 4, 4 + Math.floor(i / 4) * 8, 4, 8, h))

// ---- blade signs / posters: 8 of 256 x 256 ------------------------------------------------------------------------------
const blade = (bg, fg, big, small, f = S9) => `<svg viewBox="0 0 256 256" width="256" height="256" style="display:block;background:${bg}"><rect x="12" y="12" width="232" height="232" fill="none" stroke="${fg}" stroke-width="6"/>${T(128, 146, f === S9 ? 96 : big.length > 4 ? 62 : 76, fg, big, f, 'middle')}${T(128, 200, 34, fg, small, S7, 'middle')}</svg>`
;[blade('#c23a24', '#fff1d6', 'BAR', 'OPEN LATE'), blade('#1d4f7c', '#f6f3ec', 'HOTEL', 'ROOMS'), blade('#2c7a45', '#f6f3ec', '+', 'PHARMACY', FU), blade('#f2c230', '#1b1d22', 'TAXI', 'STAND'),
    blade('#f4efe4', '#8f1f16', 'PIZZA', 'BY THE SLICE', RK), blade('#1b1d22', '#ffc929', 'GYM', '24 HOURS'), blade('#6d2a54', '#ffd9c9', 'CINE', 'TWO SCREENS', FU), blade('#f6f3ec', '#1d4f7c', 'CAFÉ', 'SINCE 7 AM', GE)]
    .forEach((h, i) => cell(i, 28, 1, 4, h))

// ---- fixed small signs: 32 of 256 x 64, numbered from 0 ---------------------------------------------------------------------
const chev = d => `<svg viewBox="0 0 256 64" width="256" height="64" style="display:block;background:#f6f3ec">${[0, 1, 2, 3].map(i => `<path d="${d > 0 ? `M${i * 64 + 8} 0h26l22 32-22 32h-26l22-32z` : `M${i * 64 + 56} 0h-26l-22 32 22 32h26l-22-32z`}" fill="#d8301f"/>`).join('')}</svg>`
const chk = `<svg viewBox="0 0 256 64" width="256" height="64" style="display:block;background:#f6f3ec">${Array.from({ length: 64 }, (_, i) => (i + Math.floor(i / 16)) % 2 ? '' : `<rect x="${i % 16 * 16}" y="${Math.floor(i / 16) * 16}" width="16" height="16" fill="#14171c"/>`).join('')}</svg>`
const small = [
    ['NEED FOR SLOP', '#ff4b1f', '#f6f3ec', F.sai], ['START', '#14171c', '#f6f3ec', F.sai], ['FINISH', '#ff4b1f', '#f6f3ec', F.sai], chk,
    chev(1), chev(-1), ['HALDEN', '#ffc929', '#1b1d22', F.sai], ['FIZZO', '#e5352b', '#f6f3ec', F.sai],
    ['BAY RADIO 98.4', '#262a4d', '#ffc929', F.sai], ['SOLARA AIR', '#8fd0e8', '#123f5c', F.sai], ['QUILL', '#1f7a72', '#f6f3ec', F.sai], ['OSTRA PAINT', '#f2efe8', '#1b1d22', F.sai],
    ['↑ DOWNTOWN', '#1f6b45', '#f6f3ec', F.bar], ['HARBOR →', '#1f6b45', '#f6f3ec', F.bar], ['← SUMMIT', '#1f6b45', '#f6f3ec', F.bar], ['COAST HWY →', '#1f6b45', '#f6f3ec', F.bar],
    ['MILL ST', '#1d4f7c', '#f6f3ec', F.bar], ['PALM AVE', '#1d4f7c', '#f6f3ec', F.bar], ['STOP', '#c8261b', '#f6f3ec', F.sai], ['P', '#1d5fae', '#f6f3ec', F.black],
    ['BUS', '#1d5fae', '#f6f3ec', F.sai], ['1.59  1.72', '#14171c', '#ffc929', F.sai], ['CALLOWAY FUEL', '#f6f3ec', '#c8261b', F.sai], ['DINER', '#c8261b', '#fff1d6', F.sai],
    ['SOLARA PORT', '#f6f3ec', '#1d4f7c', F.sai], ['FOUNDRY No. 9', '#33302c', '#e9a23b', F.sai], ['MOTEL', '#1c8a7c', '#fff0c2', F.sai], ['VACANCY', '#14171c', '#ff6a3c', F.sai],
    ['SUMMIT LODGE', '#4a2c1c', '#f6e3c5', F.cop], ['ELEV. 1420 m', '#4a2c1c', '#f6e3c5', F.bar], ['GRAND HOTEL', '#22252b', '#cfae74', F.cop], ['POLICE', '#1d3f77', '#f6f3ec', F.sai],
]
small.forEach((s, i) => cell(8 + i % 8, 28 + Math.floor(i / 8), 1, 1, typeof s === 'string' ? s : `<span style="${s[3]};color:${s[2]};${s[0].length > 10 ? 'font-size:28px;letter-spacing:0' : ''}">${s[0]}</span>`, typeof s === 'string' ? '' : `background:${s[1]}`))

const html = `<style>${font('saira-condensed-latin-900-normal', 900)}${font('saira-condensed-latin-700-normal', 700)}${font('barlow-latin-700-normal', 700)}
body{margin:0;width:4096px;height:2048px;background:#888;position:relative}.c{position:absolute;overflow:hidden;display:flex;align-items:center;justify-content:center;white-space:nowrap}</style>${cells.join('')}`
const tmp = '/tmp/nr-signs.html'
writeFileSync(tmp, html)
const browser = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', defaultViewport: { width: 4096, height: 2048 } })
const page = await browser.newPage()
await page.goto(pathToFileURL(tmp).href)
await page.evaluate(() => document.fonts.ready)
await page.screenshot({ path: resolve(root, 'web/src/assets/models/scenery/signs.webp'), type: 'webp', quality: 86 })
if (process.argv[2]) await page.screenshot({ path: process.argv[2] })
await browser.close()
