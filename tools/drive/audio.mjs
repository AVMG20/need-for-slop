// Renders the sound of a driven race to a wav and prints its levels: bun tools/drive/audio.mjs <out.wav> <seconds> "<query>" ["<script>"]
// The script is a list of keys:seconds as in shoot.mjs (default: autodrive). Buses can be soloed with solo=music|sfx in the query.
import { writeFileSync } from 'node:fs'
import { launch, openPage } from './browser.mjs'
const [out, secs, query, script = ''] = process.argv.slice(2)
const CODE = { W: 'KeyW', A: 'KeyA', S: 'KeyS', D: 'KeyD', _: 'Space', N: 'ShiftLeft' }
const browser = await launch(320, 180)
const page = await openPage(browser, `http://localhost:5173/race.html?manual=1&quality=low&record=${secs}&${script ? '' : 'autodrive=1&'}${query}`)
await page.waitForFunction('window.__race', { timeout: 90000 })
const plan = script.split(/\s+/).filter(Boolean).map(c => ({ keys: [...c.split(':')[0]].map(k => CODE[k]).filter(Boolean), t: +c.split(':')[1] }))
const b64 = await page.evaluate(async (secs, plan, solo) => {
    const ctx = window.__offline, s = window.__race
    if (solo === 'music') s.audio.setLevels({ sfx: 0, music: 0.5 }); else if (solo === 'sfx') s.audio.setLevels({ sfx: 0.8, music: 0 }); else s.audio.setLevels({ sfx: 0.8, music: 0.5 })
    let step = 0, left = plan[0]?.t ?? 1e9, held = []
    const key = (type, code) => window.dispatchEvent(new KeyboardEvent(type, { code }))
    const set = keys => { held.filter(k => !keys.includes(k)).forEach(k => key('keyup', k)); keys.filter(k => !held.includes(k)).forEach(k => key('keydown', k)); held = keys }
    if (plan.length) set(plan[0].keys)
    // the context stops every 1/60 s so the game can move on
    for (let i = 1; i < secs * 60; i++) ctx.suspend(i / 60).then(() => {
        left -= 1 / 60
        if (left <= 0 && step < plan.length - 1) { step++; left = plan[step].t; set(plan[step].keys) }
        s.advance(1 / 60); s.audio.music?.schedule(); ctx.resume()
    })
    const buf = await ctx.startRendering()
    const L = buf.getChannelData(0), R = buf.getChannelData(1), pcm = new Int16Array(L.length * 2)
    for (let i = 0; i < L.length; i++) { pcm[i * 2] = Math.max(-1, Math.min(1, L[i])) * 32767; pcm[i * 2 + 1] = Math.max(-1, Math.min(1, R[i])) * 32767 }
    let bin = ''; const u = new Uint8Array(pcm.buffer)
    for (let i = 0; i < u.length; i += 32768) bin += String.fromCharCode(...u.subarray(i, i + 32768))
    return btoa(bin)
}, +secs, plan, new URLSearchParams(query).get('solo'))
page.problems().forEach(p => console.log(p))
await browser.close()
const pcm = Buffer.from(b64, 'base64'), h = Buffer.alloc(44)
h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(2, 22); h.writeUInt32LE(44100, 24); h.writeUInt32LE(176400, 28); h.writeUInt16LE(4, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(pcm.length, 40)
writeFileSync(out, Buffer.concat([h, pcm]))
// levels per second, and the share of each octave band over the whole take
const x = new Int16Array(pcm.buffer, pcm.byteOffset, pcm.length / 2), sec = []
for (let s = 0; s < +secs; s++) { let e = 0, p = 0; for (let i = s * 88200; i < (s + 1) * 88200 && i < x.length; i++) { const v = x[i] / 32768; e += v * v; p = Math.max(p, Math.abs(v)) } sec.push(`${(10 * Math.log10(e / 88200 + 1e-9)).toFixed(0)}/${(20 * Math.log10(p + 1e-6)).toFixed(0)}`) }
console.log('rms/peak dB per second:', sec.join(' '))
