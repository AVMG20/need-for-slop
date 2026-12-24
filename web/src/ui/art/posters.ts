// Track art: an emblem for pins and headers, and a flat landscape poster by day and by night for panels and loading.
import type { RaceTime } from '../../shared/types'

// ------------------------------------------------------------------ emblems, 24 px grid, solid
const E: Record<string, string> = {
    'harbor-loop': 'M3 20h18v2H3zM6 20V8H3V5.500L16 3v3l-2 .3V20h-2.200v-4H8.200v4zM8.200 13.500h3.600V7l-3.600.6zM16 6h4v2.500h-1.200V12h-1.600V8.500H16zM15.500 13h5v4h-5z',
    'downtown-dash': 'M2.500 22V11h5V6l5-3.500V22h1V9.500h4V13h4v9zM9 7.500v2h2v-2zM9 11.500v2h2v-2zM9 15.500v2h2v-2zM4 13.500v2h2v-2zM4 17.500v2h2v-2zM17 15v2h2v-2z',
    'foundry-circuit': 'M2.500 22V12l5 3v-3l5 3V3h3.200l.8 12h1V6.500h3L21.500 22zM5 17.500V20h2.500v-2.500zM10 17.500V20h2.500v-2.500zM15 17.500V20h2.500v-2.500z',
    'canyon-run': 'M2 21l2.500-12H10l1.500 7h1.500L14 5.500h6L22 21zM5.800 11l-.5 2.500h4L8.800 11zM15.500 7.500l-.3 3h4l-.3-3z',
    'coastal-highway': 'M9 2h4l.7 3H8.300zM8.600 6.500h4.800L15 17c-3 1-5-1-8-.5zM2 18.500c3-2 4.500 2 7.500 0s4.500 2 7.500 0c2-1.300 3.500-.5 5 0V22H2z',
    'midnight-ring': 'M12 3a9.500 9.500 0 1 1 0 19 9.500 9.500 0 0 1 0-19zm0 4a5.500 5.500 0 1 0 0 11 5.500 5.500 0 0 0 0-11zM10.800 1h2.400v8h-2.400z',
    'summit-pass': 'M1.500 21.500 9.500 5l3.500 6 2-3 7.500 13.500zM9.500 9l-2 4.500 2-1 1.500 1.500 1.200-1zM8 21.500c5-1 1-3.500 5-4.500s2-2.500 1-3l3 1c0 2-1 3-3 4s-1 2.500-1 2.500z',
    'runway-rush': 'M12 1.500 14 8l8 5v2.500l-8-2.500-.4 5 2.400 2v2l-4-1-4 1v-2l2.400-2L10 13l-8 2.500V13l8-5z',
    'dust-devil': 'M10 22V15H7a3 3 0 0 1-3-3V8h2.500v3.500a1 1 0 0 0 1 1H10V5a2 2 0 0 1 4 0v10h2a1 1 0 0 0 1-1V9.500h2.500V14a3.500 3.500 0 0 1-3.500 3.500H14V22z',
    'pinewood-trail': 'M12 1.500 17 8h-2.500l4 5H16l5 6h-7.500v3h-3v-3H3l5-6H5.500l4-5H7z',
    'island-bridge': 'M1 16.500h22V19H1zM5 5h2.500v17H5zM16.500 5H19v17h-2.500zM7.500 6c2 6 7 6 9 0v3c-2.500 5-6.500 5-9 0zM1 12 5 6v3l-4 5zM23 12l-4-6v3l4 5z',
    'container-docks': 'M3 13h8.500v7.500H3zM12.500 13H21v7.500h-8.500zM7.500 4H16v8H7.500zM5 15v3.500h1.200V15zM8 15v3.500h1.200V15zM14.500 15v3.500h1.200V15zM17.500 15v3.500h1.200V15zM9.500 6v4h1.200V6zM12.800 6v4H14V6z',
    'observatory-climb': 'M4 13a8 8 0 0 1 16 0zM11 4l3-2.500 2 9h-3zM5 14.500h14V18H5zM2.500 19.500h19V22h-19z',
}
export const trackEmblem = (id: string): string => `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="${E[id] ?? E['midnight-ring']}"/></svg>`

// ------------------------------------------------------------------ posters, 640x400
interface Pal { sky: string, glow: string, sun: string, far: string, mid: string, near: string, nearLit: string, ground: string, water: string, road: string, line: string, lit: string }

const day = (sky: string, glow: string, sun: string, far: string, mid: string, near: string, nearLit: string, ground: string, water = '#2f9fb5'): Pal =>
    ({ sky, glow, sun, far, mid, near, nearLit, ground, water, road: '#4a4d57', line: '#f6f3ec', lit: 'none' })
const NIGHT: Pal = { sky: '#1a2644', glow: '#2c3c66', sun: '#f3ead2', far: '#25335a', mid: '#1c2747', near: '#121a31', nearLit: '#1a2542', ground: '#161f3a', water: '#22406b', road: '#0d1222', line: '#c9b98d', lit: '#ffc56b' }

const DAY: Record<string, Pal> = {
    'harbor-loop': day('#8ed3e6', '#c9ecec', '#fff6d8', '#7fb7c6', '#4f8fa5', '#2b5871', '#3f7089', '#c9b48e'),
    'downtown-dash': day('#79c4ee', '#cfeaf5', '#fff8e0', '#9cc3da', '#6d93b4', '#3d587c', '#e8b96c', '#b9b3a6'),
    'foundry-circuit': day('#f3c98b', '#f9e2b8', '#fff2cc', '#d9a777', '#b1714f', '#6a3f3b', '#8b5346', '#a08a72'),
    'canyon-run': day('#f7b267', '#fbd69c', '#fff1c9', '#e08e5a', '#c4603c', '#8e3b2c', '#d9764a', '#d99a5f'),
    'coastal-highway': day('#7fd0ea', '#d8f1ee', '#fff7dc', '#8cc7cf', '#5c9f8e', '#3f7a5a', '#6fa65e', '#d8c391', '#1fa3bd'),
    'island-bridge': day('#7fa9d2', '#ffd694', '#fff2cb', '#a99cba', '#7f8a62', '#2f5a52', '#6fa394', '#80757c', '#356b93'),
    'midnight-ring': day('#f39a7b', '#f9c9a0', '#ffe9b8', '#c9829a', '#8f6190', '#4f3f6e', '#7a5a88', '#8f8390'),
    'pinewood-trail': day('#a4d2cb', '#f3efc8', '#fff6d0', '#9fc9b4', '#5f9a7c', '#1f4b3a', '#35704a', '#7ea552'),
    'runway-rush': day('#6f8fab', '#f1e8cc', '#fff6dc', '#b4c4ca', '#8399a8', '#33475c', '#dfe3e2', '#8da868'),
    'summit-pass': day('#a9cfe8', '#e3eff2', '#ffffff', '#9db6cc', '#6f8bab', '#3f5a6c', '#54806a', '#7f9a6d'),
    'dust-devil': day('#f2b872', '#fbe0ac', '#fff3d0', '#dba06a', '#c07a4c', '#7d4a35', '#a8643f', '#dcae72'),
    'container-docks': day('#8fc1d6', '#d3e4e2', '#fff6dc', '#7fa6b5', '#c8553a', '#2f5670', '#e0a13a', '#a9a596'),
    'observatory-climb': day('#8f86c4', '#f0b79c', '#fff0c8', '#7f78ab', '#4f5a86', '#2b3354', '#4d6a78', '#5f7a62'),
}
/** Night keeps a trace of the place's own colour, so tracks still look different in the dark. */
const NIGHTS: Record<string, Partial<Pal>> = {
    'foundry-circuit': { glow: '#4a3658', far: '#3a2f55', mid: '#33253f', near: '#1e1629', ground: '#221c35' },
    'canyon-run': { glow: '#4d3a63', far: '#4a3355', mid: '#3a2442', near: '#23152c', nearLit: '#4e3050', ground: '#33223c' },
    'coastal-highway': { glow: '#2f5c80', far: '#254a68', mid: '#1b3a4d', near: '#122936', ground: '#203a4c', water: '#1f5478' },
    'island-bridge': { sky: '#121b3c', glow: '#4d446c', far: '#3a3a66', mid: '#232a44', near: '#162c38', nearLit: '#2c5258', ground: '#1c2238', water: '#14294f' },
    'midnight-ring': { glow: '#3d3470', far: '#342e66', mid: '#261f50', near: '#161233', ground: '#1f1a40' },
    'pinewood-trail': { sky: '#0f2a34', glow: '#2b5a5a', far: '#24504e', mid: '#183b3a', near: '#0a201f', nearLit: '#14332e', ground: '#17352d' },
    'runway-rush': { glow: '#4a4a72', far: '#3a3f68', mid: '#2a3050', near: '#141a2e', ground: '#1f2c38', road: '#10141f' },
    'summit-pass': { glow: '#3a5278', far: '#35507a', mid: '#263d61', near: '#13233a', nearLit: '#1d3448', ground: '#1a2d44' },
}

const rect = (x: number, y: number, w: number, h: number, f: string) => f === 'none' ? '' : `<path fill="${f}" d="M${x} ${y}h${w}v${h}h${-w}z"/>`
const path = (d: string, f: string, o = 1) => f === 'none' ? '' : `<path fill="${f}" d="${d}"${o < 1 ? ` opacity="${o}"` : ''}/>`
function rand(seed: number): () => number { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647 }

function skyline(p: Pal, base: number, min: number, max: number, w: number, col: string, side: string, seed: number, from = 0, to = 640): string {
    const r = rand(seed); let out = ''
    for (let x = from; x < to;) {
        const bw = w * (.6 + r() * .8), h = min + (max - min) * r()
        out += rect(x, base - h, bw, h, col) + rect(x + bw * .68, base - h, bw * .32, h, side)
        if (r() > .7) out += rect(x + bw * .4, base - h - 16, 3, 16, col)
        for (let y = base - h + 10; y < base - 14; y += 15) for (let wx = x + 7; wx < x + bw * .62; wx += 12) {
            if (p.lit !== 'none' ? r() > .55 : r() > .25) out += rect(wx, y, 6, 8, p.lit !== 'none' ? p.lit : 'rgba(255,255,255,.28)')
        }
        x += bw + (r() > .6 ? 8 : 0)
    }
    return out
}
/** The road, always running into the picture: that is what this game is about. */
const road = (p: Pal, vx: number, y0: number, l: number, r: number) =>
    path(`M${vx - 5} ${y0}h10L${r} 400H${l}z`, p.road) +
    [[.08, .14], [.2, .32], [.44, .62], [.78, 1]].map(([a, b]) => {
        const at = (t: number, off: number) => [vx + ((l + r) / 2 - vx) * t + off * (.3 + t * 7), y0 + (400 - y0) * t]
        const [ax, ay] = at(a, -1), [bx, by] = at(a, 1), [cx, cy] = at(b, 1), [dx, dy] = at(b, -1)
        return path(`M${ax} ${ay}L${bx} ${by}L${cx} ${cy}L${dx} ${dy}z`, p.line)
    }).join('')
const pine = (x: number, y: number, s: number, c: string) => path(`M${x} ${y - 60 * s}l${16 * s} ${26 * s}h${-7 * s}l${14 * s} ${24 * s}h${-46 * s}l${14 * s} ${-24 * s}h${-7 * s}zM${x - 3 * s} ${y - 12 * s}h${6 * s}v${12 * s}h${-6 * s}z`, c)
const palm = (x: number, y: number, s: number, c: string) => path(`M${x} ${y}c${2 * s} ${-30 * s} ${6 * s} ${-50 * s} ${10 * s} ${-64 * s}l${4 * s} ${1 * s}c${-4 * s} ${20 * s} ${-7 * s} ${40 * s} ${-8 * s} ${63 * s}z`, c) +
    path(`M${x + 12 * s} ${y - 64 * s}c${-10 * s} ${-12 * s} ${-26 * s} ${-8 * s} ${-32 * s} ${6 * s} ${12 * s} ${-6 * s} ${22 * s} ${-6 * s} ${32 * s} ${-3 * s}c${-14 * s} ${4 * s} ${-18 * s} ${14 * s} ${-14 * s} ${24 * s} ${4 * s} ${-12 * s} ${10 * s} ${-18 * s} ${15 * s} ${-23 * s}c${4 * s} ${6 * s} ${10 * s} ${12 * s} ${10 * s} ${24 * s} ${8 * s} ${-12 * s} ${2 * s} ${-20 * s} ${-7 * s} ${-25 * s}c${10 * s} ${-3 * s} ${20 * s} ${-2 * s} ${30 * s} ${5 * s} ${-4 * s} ${-14 * s} ${-20 * s} ${-20 * s} ${-34 * s} ${-8 * s}z`, c)

const SCENES: Record<string, (p: Pal) => string> = {
    'harbor-loop': p => rect(0, 210, 640, 60, p.water) + skyline(p, 212, 14, 46, 34, p.far, p.far, 11, 0, 260) +
        [[352, 1], [486, 1.250]].map(([x, s]) => `<g transform="translate(${x} ${262}) scale(${s})">${path('M0 0V-150H-60V-162L96 -178V-164L20 -154V0H12V-60H8V0zM8 -72h4v-70H8z', p.near)}${path('M-46 -150h3v34h-12v-10h9zM62 -164h3v50h-3z', p.near)}${rect(52, -116, 24, 16, '#ff4b1f')}</g>`).join('') +
        rect(0, 246, 640, 154, p.ground) +
        [[0, 200, '#ff4b1f'], [56, 200, p.near], [0, 226, p.nearLit], [56, 226, '#f2a93b'], [112, 226, p.near], [560, 214, p.nearLit], [600, 240, '#ff4b1f'], [540, 240, p.near]].map(([x, y, c]) => rect(+x, +y, 54, 25, String(c)) + [10, 20, 30, 40].map(d => rect(+x + d, +y + 4, 2, 17, 'rgba(0,0,0,.18)')).join('')).join('') + road(p, 330, 256, 120, 660),
    'downtown-dash': p => skyline(p, 270, 60, 130, 40, p.far, p.far, 5) + skyline(p, 280, 110, 220, 66, p.mid, p.near, 21, -10, 230) + skyline(p, 280, 90, 230, 66, p.mid, p.near, 8, 410, 660) +
        rect(0, 276, 640, 124, p.ground) + path('M0 276h230l-120 40H0zM640 276H410l120 40h110z', p.near, .35) + road(p, 320, 262, 60, 580) +
        [0, 1, 2, 3, 4, 5].map(i => rect(196 + i * 44, 330, 24, 12, p.line)).join('') + rect(560, 180, 6, 160, p.near) + rect(520, 180, 46, 6, p.near) + rect(516, 184, 14, 34, p.near) + `<circle cx="523" cy="192" r="4" fill="#ff4b1f"/><circle cx="523" cy="211" r="4" fill="#57c26b"/>`,
    'foundry-circuit': p => path('M0 250c60-60 120-40 170-70s110 20 170-10 140 10 300-20v120H0z', p.far) +
        [[60, 170, 30], [118, 200, 26], [470, 190, 32], [540, 150, 26]].map(([x, h, w]) => path(`M${x} 290l4-${h}h${w - 8}l4 ${h}z`, p.near) + rect(x + 4, 290 - h + 12, w - 8, 12, '#ff4b1f') + path(`M${x + w / 2} ${290 - h}c-20-24 18-34 6-58 30 10 34 40 10 58z`, p.glow, .85)).join('') +
        path('M150 290v-70l46-26v26l46-26v26l46-26v26l46-26v96zM360 290v-86h96v86z', p.mid) + rect(376, 222, 64, 40, p.near) + [160, 206, 252, 298].map(x => rect(x, 240, 22, 26, p.lit === 'none' ? p.nearLit : p.lit)).join('') +
        rect(0, 284, 640, 116, p.ground) + road(p, 290, 278, 200, 700),
    'canyon-run': p => path('M0 220h70l14-70h90l16 70h60V260H0zM380 260v-60l24-80h110l20 60h40l12 40h54v40z', p.far) +
        path('M-10 300l30-150 34-20h80l26 60 20 10 40 100zM430 300l36-100 14-90 30-14h90l50 20v184z', p.mid) + path('M54 130h80l26 60h-60zM510 96h90l20 80h-70z', p.nearLit) +
        path('M-10 214l190 14 6 14-196-14zM450 222l200-16v14l-206 18z', p.near, .5) + rect(0, 290, 640, 110, p.ground) + path('M0 290h150l-60 60H0zM640 290H500l80 60h60z', p.near) + road(p, 330, 284, 150, 520),
    'coastal-highway': p => rect(0, 214, 640, 70, p.water) + [226, 240, 256].map((y, i) => rect(300 + i * 40, y, 70, 3, p.glow) + rect(460 - i * 50, y + 6, 50, 3, p.glow)).join('') +
        path('M640 400V120l-40 6-34 44-60 20-30 50-46 14-30 40-40 126z', p.mid) + path('M640 400V160l-60 40-50 60-90 30-20 110z', p.near) + rect(588, 62, 18, 66, p.line) + rect(588, 78, 18, 14, '#ff4b1f') + rect(588, 106, 18, 12, '#ff4b1f') + path('M584 62h26l-6-16h-14z', p.near) +
        path('M0 400V276l170-6 160 14 20 116z', p.ground) + path('M250 282c80 6 60 40 0 56s-60 40-40 62h200c-10-30 30-40 20-74s-90-44-180-44z', p.road) + path('M300 290c50 10 40 34-4 50s-50 36-40 60h10c-8-24 0-38 40-54s60-46 4-56z', p.line) + palm(70, 300, 1.700, p.near) + palm(150, 284, 1.150, p.near),
    'midnight-ring': p => skyline(p, 250, 40, 120, 36, p.far, p.far, 9) + skyline(p, 270, 50, 150, 56, p.mid, p.near, 31, -10, 200) + skyline(p, 270, 60, 170, 54, p.mid, p.near, 12, 470, 650) +
        rect(0, 262, 640, 138, p.ground) + path('M640 250c-160-34-300-34-420 0s-160 90-240 150h230c10-60 60-90 150-106s180-12 280 6z', p.road) + path('M640 250c-160-34-300-34-420 0s-160 90-240 150v-14c70-54 120-108 236-140s270-34 424-6z', p.near) + path('M640 276c-130-18-240-16-330 10s-130 60-160 114h12c30-50 66-82 152-106s200-26 326-8z', p.line) + [240, 380, 520].map(x => rect(x, 150, 5, 86, p.near) + rect(x, 150, 34, 4, p.near) + (p.lit === 'none' ? '' : `<circle cx="${x + 34}" cy="156" r="6" fill="${p.lit}"/>`)).join(''),
    'summit-pass': p => path('M0 270 90 150l50 50 90-130 80 110 60-60 120 150z', p.far) + path('M170 300 330 60l60 90 30-24 150 174z', p.mid) + path('M330 60l60 90-24-10-14 22-26-30-22 26-20-4zM230 70l34 48-20-6-14 14-22-22z', '#fff', p.lit === 'none' ? .95 : .55) +
        rect(0, 290, 640, 110, p.ground) + path('M0 300c100-50 200-40 330-10s210 20 310-16v126H0z', p.nearLit) + path('M420 252c-90 0-160 8-160 20s170 10 170 26-240 14-250 40-10 40-30 62h200c0-40 220-46 220-90s-150-24-150-40 40-18 0-18z', p.road) + pine(60, 340, 1.500, p.near) + pine(112, 322, 1.100, p.near) + pine(560, 330, 1.400, p.near) + pine(606, 352, 1.800, p.near) + pine(510, 306, .9, p.near),
    'runway-rush': p => {
        const lit = p.lit === 'none', hull = lit ? '#eef0ee' : '#3a4664', stripe = lit ? '#e0702a' : '#7a4630'
        return skyline(p, 252, 8, 30, 40, p.far, p.far, 3) + path('M0 252v-26q60-44 120 0v26zM126 252v-22q48-36 96 0v22z', p.mid) + rect(22, 226, 76, 26, p.near) + rect(150, 230, 50, 22, p.near) + (lit ? '' : [30, 48, 66, 84].map(x => rect(x, 231, 9, 6, p.lit)).join('')) +
            path('M246 252l4-92h-10l-6-26h36l-6 26h-10l4 92z', p.near) + rect(236, 138, 32, 14, lit ? p.line : p.lit) + rect(251, 116, 2, 18, p.near) + rect(0, 250, 640, 150, p.ground) + road(p, 318, 250, -150, 700) +
            [-3, -2, -1, 1, 2, 3].map(k => path(`M${297 + k * 25 - 7} 322h14L${284 + k * 38 + 12} 366h-24z`, p.line)).join('') +
            path('M640 206H470q-40 2-62 26-6 14 10 18l40 6h202z', hull) + path('M640 226H436l-14 10h218z', stripe) + path('M410 232q8-10 20-15l12 2-8 12z', p.near) + path('M640 176 520 208l-14 12 134-18z', lit ? '#c9d0d3' : '#2c3754') + path('M540 214h44q8 8 0 18h-44q-8-9 0-18z', hull) + path('M540 214q-8 9 0 18 6-9 0-18z', p.near) +
            [456, 560, 580].map(x => rect(x, 250, 5, 10, p.near) + `<circle cx="${x + 2}" cy="262" r="7" fill="${p.near}"/>`).join('') + (lit ? '' : [40, 110, 520, 590].map(x => `<circle cx="${x}" cy="${x < 300 ? 300 : 306}" r="4" fill="#5a8dff"/>`).join(''))
    },
    'dust-devil': p => path('M0 280c120-60 200-20 300-50s200-20 340 10v60H0z', p.far) + path('M0 300c160-40 260 10 380-20s200-10 260 0v120H0z', p.ground) + path('M120 320v-100a12 12 0 0 1 24 0v100zM96 250v-20h10v24h16v10h-20zM164 240v-24h-10v28h-12v10h16z', p.near) + road(p, 400, 282, 200, 660),
    'pinewood-trail': p => path('M0 236c90-60 190-70 300-34s220 10 340-46v144H0z', p.far) + Array.from({ length: 17 }, (_, i) => pine(i * 41 - 6, 268 + (i * 7 % 3) * 5, 1.150 + (i * 5 % 4) * .2, p.mid)).join('') +
        path('M112 290 126 158l40-12 14 26 12-22 46 8 20 132z', p.near) + path('M166 146l26 4 8 140h-44z', p.line, p.lit === 'none' ? .95 : .4) + path('M172 160l4 128h-5zM186 170l5 118h-4z', p.far, .7) + rect(0, 282, 640, 118, p.ground) +
        path('M262 288v-70l78-44 78 44v70z', p.lit === 'none' ? '#b5432f' : '#5c2a33') + path('M250 222 340 170l90 52v-13L340 157l-90 52zM274 288v-52l12-12h108l12 12v52h-10v-46l-7-7h-98l-7 7v46z', p.line) + path('M284 288v-46l7-7h98l7 7v46z', p.near) + path('M322 288v-28h36v28z', p.lit === 'none' ? p.glow : p.near) +
        (p.lit === 'none' ? '' : rect(258, 244, 9, 12, p.lit) + rect(413, 244, 9, 12, p.lit) + rect(330, 240, 20, 5, p.lit)) + road(p, 340, 286, 150, 590) +
        pine(66, 372, 3.400, p.near) + pine(156, 330, 1.900, p.nearLit) + pine(20, 392, 2.600, p.nearLit) + pine(520, 338, 2.200, p.nearLit) + pine(596, 380, 3.800, p.near),
    'island-bridge': p => {
        const day = p.lit === 'none', r3 = (n: number) => n.toFixed(1)
        // left half, mirrored: cable from the near pylon down to the driver, and away to the far one
        const near = (t: number) => [214 - 224 * t, 26 + 250 * t ** 1.500 + 60 * t], far = (t: number) => [214 + 84 * t, 26 + 780 * t * (1 - t) * .82 + 84 * t]
        const cable = (f: (t: number) => number[], w: number) => { const q = Array.from({ length: 15 }, (_, i) => f(i / 14)); return path('M' + q.map(c => c.map(r3).join(' ')).join('L') + 'L' + q.reverse().map(c => `${r3(c[0])} ${r3(c[1] + w)}`).join('L') + 'z', p.near) }
        const half = [.12, .24, .36, .5, .66, .84].map(t => { const [x, y] = near(t); return rect(x, y, 3, 292 + t * 90 - y, p.near) }).join('') + [.1, .2, .3, .4, .5, .6, .7, .8, .9].map(t => { const [x, y] = far(t); return y < 262 - t * 14 ? rect(x, y, 1.500, 268 - t * 16 - y, p.near) : '' }).join('') + cable(near, 8) + cable(far, 4) +
            path('M186 330 204 22h22l-6 308z', p.near) + path('M212 330 215 22h11l-6 308z', p.nearLit) + rect(200, 12, 30, 12, p.near) + path('M291 262 297 108h7l-2 154z', p.near) +
            (day ? '' : [0, .1, .2, .3, .42, .56, .7, .86].map(t => { const [x, y] = near(t); return `<circle cx="${r3(x)}" cy="${r3(y)}" r="3.200" fill="${p.lit}"/>` }).join('') + [.12, .25, .38, .62, .75, .88].map(t => { const [x, y] = far(t); return `<circle cx="${r3(x)}" cy="${r3(y)}" r="1.800" fill="${p.lit}"/>` }).join('') + rect(209, 40, 3, 240, p.lit))
        return rect(0, 238, 640, 162, p.water) + [252, 268, 290, 318].map((y, i) => rect(430 + i * 16 - 40, y, 90 + i * 10, 3, p.glow) + rect(470 - i * 22, y + 7, 60, 3, p.glow)).join('') +
            path('M0 240c40-30 90-34 130-12 40-6 60 4 90 12zM210 240c30-34 60-52 92-40 26-30 70-26 96 8 26-2 46 14 60 32z', p.mid) + path('M352 198l10-14v-26h-3v-5h14v5h-3v26l12 18z', day ? p.line : p.far) + (day ? '' : `<circle cx="366" cy="156" r="5" fill="${p.lit}"/>`) + rect(520, 236, 120, 3, p.far) +
            path('M306 246h28L640 366v34H0v-34z', p.ground) + road(p, 320, 246, 40, 600) + path('M306 246 0 352v14l306-114zM334 246 640 352v14L334 252z', p.nearLit) + half + `<g transform="matrix(-1 0 0 1 640 0)">${half}</g>` +
            [[62, 24], [132, 20]].map(([y, h]) => path(`M218 ${y + h}q102-${h * 1.500} 204 0v-${h}q-102-${h} -204 0z`, p.near)).join('') + `<circle cx="320" cy="66" r="15" fill="${day ? p.sun : p.lit}"/><circle cx="320" cy="66" r="11" fill="${p.near}"/>` + path('M320 56l3 7 7 3-7 3-3 7-3-7-7-3 7-3z', p.line) + rect(300, 128, 40, 7, p.near) + rect(301, 168, 38, 7, p.near)
    },
    'container-docks': p => Array.from({ length: 26 }, (_, i) => rect((i % 8) * 84 - 20 + Math.floor(i / 8) * 20, 270 - Math.floor(i / 8) * 42, 80, 40, [p.mid, p.near, p.nearLit, p.far][i * 7 % 4])).join('') + rect(0, 308, 640, 92, p.ground) + road(p, 320, 300, 80, 560),
    'observatory-climb': p => path('M0 320c120-20 180-140 330-160s200 110 310 150v90H0z', p.mid) + path('M280 164v-26h110v26zM290 138a45 45 0 0 1 90 0z', p.near) + path('M330 96l14-6 14 44h-18z', p.line) + rect(0, 330, 640, 70, p.ground) + road(p, 340, 320, 160, 560),
}

export function poster(id: string, time: RaceTime): string {
    const n = time === 'night'
    const p = n ? { ...NIGHT, ...NIGHTS[id] } : DAY[id] ?? DAY['downtown-dash']
    const r = rand(77)
    const sun = n
        ? `<circle cx="508" cy="70" r="24" fill="${p.sun}"/><circle cx="518" cy="63" r="21" fill="${p.sky}"/>` + Array.from({ length: 26 }, () => `<circle cx="${(r() * 640).toFixed()}" cy="${(r() * 150).toFixed()}" r="${(1 + r()).toFixed(1)}" fill="#dfe6f7" opacity=".7"/>`).join('')
        : `<circle cx="452" cy="112" r="44" fill="${p.sun}"/>` + path('M60 86h120a14 14 0 0 0 0-28 22 22 0 0 0-40-8 24 24 0 0 0-44 6 16 16 0 0 0-36 30zM250 132h84a10 10 0 0 0-4-20 16 16 0 0 0-28-4 14 14 0 0 0-26 6 10 10 0 0 0-26 18z', '#fff', .75)
    return `<svg class="poster" viewBox="0 0 640 400" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${rect(0, 0, 640, 400, p.sky)}${rect(0, 150, 640, 160, p.glow)}${sun}${(SCENES[id] ?? SCENES['downtown-dash'])(p)}</svg>`
}

// ------------------------------------------------------------------ badges
const MEDALS = [['#ffc929', '#d79a00', '#8a5f00'], ['#d5dade', '#a5adb4', '#5b636b'], ['#e2935a', '#b7652d', '#6d3512']]
/** 1st, 2nd, 3rd: a medal on a ribbon. Others get nothing. */
export function medal(place: number): string {
    const c = MEDALS[place - 1]
    if (!c) return ''
    return `<svg viewBox="0 0 48 64" aria-hidden="true"><path fill="#ff4b1f" d="M8 0h14l6 28H16z"/><path fill="#b32a07" d="M40 0H26l-6 28h12z"/><circle cx="24" cy="42" r="20" fill="${c[1]}"/><circle cx="24" cy="41" r="20" fill="${c[0]}"/><circle cx="24" cy="41" r="15" fill="none" stroke="${c[1]}" stroke-width="2"/><text x="24" y="50" text-anchor="middle" font-size="26" font-weight="800" fill="${c[2]}" style="font-stretch:62%">${place}</text></svg>`
}

/** The cup for a level, easiest first: bronze, silver, gold and the red one for Brutal. Empty ones are a shadow. */
export const CUP_NAMES = ['bronze', 'silver', 'gold', 'champion']
const CUPS = [['#d18a5b', '#9c5a32'], ['#ccd4db', '#8f99a3'], ['#ffc929', '#c98f00'], ['#ff4b1f', '#b32a07']]
export function cup(level: number, won: boolean): string {
    const [c, d] = CUPS[Math.min(level, 3)]
    return `<svg class="cup" viewBox="0 0 24 24" aria-hidden="true">${won
        ? `<path fill="${d}" d="M2 4h5v3H5c0 2 1 3.600 3 4l-.6 2.800C4 13 2 10 2 7zM22 4h-5v3h2c0 2-1 3.600-3 4l.6 2.800C20 13 22 10 22 7zM10.500 14h3v4h-3zM6.500 18h11v4h-11z"/><path fill="${c}" d="M6 2h12v7a6 6 0 0 1-12 0z"/><path fill="#fff" opacity=".45" d="M8 4h2v6.500A4 4 0 0 1 8 9z"/>`
        : '<path fill="currentColor" opacity=".24" d="M2 4h4V2h12v2h4v3c0 3-2 6-5 6.700A6 6 0 0 1 13.500 15v3h4v4h-11v-4h4v-3A6 6 0 0 1 7 13.700C4 13 2 10 2 7zm3 3c0 1.400.4 2.500 1.100 3.200V7zm14 0h-1.100v3.200C18.600 9.500 19 8.400 19 7z"/>'}</svg>`
}

/** Class badge: one, two, three... bars like a rank on a race suit. */
const TIER_N: Record<string, number> = { starter: 1, low: 2, mid: 3, high: 4, legend: 5 }
const TIER_C: Record<string, string> = { starter: '#7d858c', low: '#178a4c', mid: '#1f74d6', high: '#ff4b1f', legend: '#c79200' }
export function classBadge(tier: string): string {
    const n = TIER_N[tier] ?? 1
    return `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="${TIER_C[tier] ?? '#7d858c'}" d="M3 2h18v14l-9 6-9-6z"/>${Array.from({ length: n }, (_, i) => `<path fill="#fff" d="M${(12 - (n * 3 - 1) / 2 + i * 3).toFixed(1)} 6h2v8.500h-2z"/>`).join('')}</svg>`
}

/** Police heat 0-3 as beacons. */
export function heatArt(heat: number): string {
    return `<svg viewBox="0 0 66 20" aria-hidden="true">${[0, 1, 2].map(i => `<g transform="translate(${i * 23} 0)" fill="${i < heat ? (i % 2 ? '#ff4b1f' : '#2f6fe0') : 'currentColor'}" opacity="${i < heat ? 1 : .22}"><path d="M3 14V9a7 7 0 0 1 14 0v5zM1 15.500h18V20H1z"/></g>`).join('')}</svg>`
}
