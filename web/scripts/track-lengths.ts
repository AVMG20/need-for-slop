// Writes the length of every playable race for the Go server. Run after changing shared/worldData.ts (`bun run build` does).
import { TRACKS } from '../src/shared/worldData'
import { Track } from '../src/race/track'

const out = Object.fromEntries(TRACKS.filter(t => t.points.length).map(t => {
    const track = new Track(t)
    return [t.id, Math.round(track.finishS - track.startS)]
}))
await Bun.write(new URL('../src/shared/track-lengths.json', import.meta.url), JSON.stringify(out, null, 2) + '\n')
console.log(out)
