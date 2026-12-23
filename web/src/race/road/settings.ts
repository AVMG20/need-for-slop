// The look of each track beyond what the map says: road style, ground, sun direction, sea and small palette changes that make
// one screenshot enough to tell the tracks apart.
import type { Palette } from '../look/palettes'
import type { Track } from '../track'
import { runwayPaint } from './airfield'
import type { Decals } from './decals'
import { ROAD_STYLES, type RoadStyle } from './style'
import type { SeaColors } from './water'

export interface TrackSetting {
    /** degrees added to the sun azimuth of the palette, so light and shadow fall across the road */
    sunTurn: number
    road: RoadStyle
    water: SeaColors
    nightWater?: SeaColors
    /** direction of the street grid (radians), for paving */
    grid: number
    /** hill silhouettes, radians */
    hills: number
    sea?: [number, number]
    skyline?: [number, number]
    /** paint on the road beyond lanes and grid */
    paint?: (t: Track, d: Decals) => void
    /** how wet the road still is by day, 0..1 */
    damp?: number
    /** what makes this day / night different from other tracks with the same palette */
    day?: Partial<Palette>
    night?: Partial<Palette>
}

const BLUE: SeaColors = { deep: '#1f78b8', mid: '#2f9ccb', shallow: '#66c9d6' }

export const SETTINGS: Record<string, TrackSetting> = {
    'harbor-loop': {
        sunTurn: 0, road: ROAD_STYLES.harbor, water: BLUE, grid: 0, hills: 0.035, sea: [0.6, 0.8],
        night: { sky: ['#050d1f', '#0c2140', '#1f3f60', '#4f6f86'], fog: '#223c58', fogSun: '#3a566c' },
    },
    'downtown-dash': { sunTurn: 0, road: ROAD_STYLES.city, water: BLUE, grid: -0.14, hills: 0.05, skyline: [0.3, -0.95] },
    'foundry-circuit': {
        sunTurn: 0, road: ROAD_STYLES.industrial, water: BLUE, grid: 0, hills: 0.05,
        night: { sky: ['#0c0d1c', '#1c1c36', '#433a4e', '#8a6650'], fog: '#3a3444', fogSun: '#6b5148', ambSky: '#7476a8', cloudLit: '#6a5866', cloudMid: '#443c54', cloudShade: '#28253c', clouds: 1.4, stars: 0.4 },
    },
    'canyon-run': {
        // sun low in the mouth of the canyon, high enough to reach the road between the walls
        sunTurn: -16, road: ROAD_STYLES.canyon, water: BLUE, grid: 0, hills: 0.06, day: { sunElev: 24 },
        night: { sky: ['#070b22', '#151a48', '#3a2d62', '#7a4f6e'], fog: '#33294f', fogSun: '#5c4260', ambSky: '#7a78c0', stars: 1.5, clouds: 0.1, sunElev: 56 },
    },
    'coastal-highway': {
        // the sun stands over the sea, half ahead
        sunTurn: -202, road: ROAD_STYLES.coast, water: { deep: '#1a7aa8', mid: '#2aa0b8', shallow: '#7ed3c8' }, grid: 0, hills: 0.05, sea: [1, 0],
        night: { sky: ['#041022', '#0b2c48', '#1c5468', '#5a8f92'], fog: '#1e4456', fogSun: '#4a7480', ambSky: '#5c8ab4', sunAz: 262, sunElev: 28, sunI: 0.26 },
    },
    'midnight-ring': {
        // late, clear afternoon: long shadows, turquoise sky with high streaks instead of downtown's big noon clouds
        sunTurn: 60, road: ROAD_STYLES.ring, water: BLUE, grid: 0, hills: 0.05,
        day: { sky: ['#1d86c4', '#54b4d8', '#a5dcdf', '#f3f0cf'], sunElev: 31, sun: '#ffefca', glow: '#fff0b8', glowI: 0.5, clouds: 0.14, cirrus: 1.7, fog: '#b4dbdd', fogSun: '#ece8c6', hills: ['#5f9d9d', '#8cbdb8', '#bbdad0'] },
        night: { sky: ['#070918', '#13183a', '#2b2f5c', '#6a5a78'], fog: '#2a2c4e', fogSun: '#4a4460', clouds: 0.15 },
    },
    'island-bridge': {
        // the sun hangs low over the bay, ahead and to the right of the bridge: cables throw their shadows across the deck
        sunTurn: -44, road: ROAD_STYLES.island, water: { deep: '#24587f', mid: '#33789a', shallow: '#7fb3b4' }, grid: 0, hills: 0.035, sea: [0.75, 0.66],
        nightWater: { deep: '#0c1a38', mid: '#14294f', shallow: '#2c5577' },
        day: { sunElev: 15, fogStart: 140, fogDist: 1650 },
        night: { sky: ['#050a1c', '#101d40', '#2c3a66', '#7d6c80'], fog: '#26305a', fogSun: '#564f70', stars: 1.4, clouds: 0.2 },
    },
    'summit-pass': {
        sunTurn: 18, road: ROAD_STYLES.summit, water: BLUE, grid: 0, hills: 0.10,
        night: { sky: ['#040a1e', '#0a1c44', '#1a3c72', '#40709c'], fog: '#1c3a62', fogSun: '#38608a', stars: 1.7, clouds: 0.15, sunI: 0.28 },
    },
    'pinewood-trail': {
        // first light through the trees: mist in the valley, everything wet and green
        sunTurn: 34, road: ROAD_STYLES.forest, water: BLUE, grid: 0, hills: 0.08, damp: 0.4,
        day: {
            sunElev: 21, sun: '#ffe7b0', sunI: 0.92, ambSky: '#a3c6cf', ambGround: '#9fb09a', ambI: 0.55, sky: ['#6fb0c4', '#a4d2cb', '#d8ead0', '#fff0c4'], glow: '#fff0b0', glowI: 0.8,
            clouds: 0.12, cirrus: 1.3, fog: '#c4dfd0', fogSun: '#fbf0c6', fogStart: 45, fogDist: 480, fogMax: 0.82, hills: ['#6fa396', '#9ac4b4', '#c6dfcd'],
        },
        night: { sky: ['#04101c', '#0a2530', '#1c4448', '#4a7468'], fog: '#1b3d42', fogSun: '#3b655c', fogStart: 40, fogDist: 420, ambSky: '#5f8fa0', sun: '#b4e0dc', clouds: 0.1, stars: 1.4 },
    },
    'runway-rush': {
        // the shower has just moved off: a slate wall of cloud, silver light under it and puddles on the concrete
        sunTurn: 70, road: ROAD_STYLES.airfield, water: { deep: '#3f6f8c', mid: '#5b8ea4', shallow: '#8fbcc2' }, grid: -0.1814, hills: 0.03, sea: [-0.2, 0.98], damp: 0.75, paint: runwayPaint,
        day: {
            sunElev: 26, sun: '#fff1d2', sunI: 0.9, ambSky: '#9db2d2', ambI: 0.56, sky: ['#36526f', '#5f819f', '#aebfc6', '#fbeec8'], glow: '#fff0c4', glowI: 1.1, clouds: 2.8, cirrus: 0.4,
            cloudLit: '#c3cdd2', cloudMid: '#8496a9', cloudShade: '#5a6d86', fog: '#b7cad3', fogSun: '#f1ead2', fogStart: 160, fogDist: 1500, fogMax: 0.8, hills: ['#5f7f95', '#86a3b2', '#b3c7cc'],
        },
        night: { sky: ['#070a1c', '#131a3c', '#2a3560', '#6a6480'], fog: '#2a3354', fogSun: '#4c4c68', fogStart: 140, fogDist: 1300, clouds: 0.5, stars: 0.8 },
    },
}
