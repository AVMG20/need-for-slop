// Gzips the built client in place; the server sends the packed bytes as they are.
import { Glob } from 'bun'
import { readFileSync, unlinkSync, writeFileSync } from 'fs'
import { gzipSync } from 'zlib'

const dist = new URL('../dist/', import.meta.url).pathname
let before = 0, after = 0
for (const file of new Glob('**/*.{js,css,html,svg,json,glb}').scanSync(dist)) {
    const raw = readFileSync(dist + file), packed = gzipSync(raw, { level: 9 })
    before += raw.length; after += packed.length
    writeFileSync(`${dist}${file}.gz`, packed)
    unlinkSync(dist + file)
}
writeFileSync(dist + '.keep', '')      // web/embed.go needs a file here before the first build
console.log(`packed ${(before / 1e6).toFixed(1)} MB to ${(after / 1e6).toFixed(1)} MB`)
