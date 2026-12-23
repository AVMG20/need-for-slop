// Solara Bay as it is authored: coast, districts, roads and races. Meters, x = east, z = south, y = up.
// Races are roads of this map: their line is added to ROADS, so the map and the 3D race always agree.
import { cityStreets, type Green } from './streets'
import { corners, flowing, noise, type CornerNode, type Line, type TrackPoint, type Vec2 } from './roads'

export type { TrackPoint, Vec2 } from './roads'

export const WORLD_HALF = 3000
export const WORLD_SIZE = WORLD_HALF * 2

export type Theme = 'harbor' | 'downtown' | 'industrial' | 'canyon' | 'coast' | 'ring' | 'summit'
    | 'airport' | 'desert' | 'forest' | 'bridge' | 'docks' | 'observatory'
export type DayLook = 'morning' | 'noon' | 'golden' | 'sunset' | 'overcast'

/** Driving surface. dirt/gravel: less grip, dust, different tyre sound. */
export type Surface = 'asphalt' | 'dirt' | 'gravel'
/** Road edge: solid barriers (wall = concrete, fence = chain-link, rail = guard rail, tyres = tyre wall) or
 *  `open` = a gravel run-off with breakable props you can smash through, soft tyre wall behind. */
export type EdgeType = 'wall' | 'fence' | 'rail' | 'tyres' | 'open'

/** A stretch of the main line between two indices into `points` (fractional ok; circuits may wrap from > to). */
export interface TrackSection {
    from: number
    to: number
    surface?: Surface
    left?: EdgeType
    right?: EdgeType
    /** The road stands on a bridge here: the ground below is left as it is. */
    bridge?: boolean
}

/** Ramp: the road rises `height` m over `length` m (default 16) up to the lip at point index `at` (fractional ok).
 *  `gap` m of chasm without road follow the lip (0/undefined = a kicker that lands on the road). */
export interface TrackJump { at: number, height: number, length?: number, gap?: number }

/** Shortcut: leaves the main line at point index `from`, follows `points`, rejoins at `to`. */
export interface TrackBranch {
    from: number
    to: number
    points: TrackPoint[]
    width?: number
    surface?: Surface
    edge?: EdgeType
    /** Stands on a jetty between these two (fractional) positions in `points`. */
    bridge?: [number, number]
    /** Leaves at a small angle: drivers need a while longer to be off the main road. */
    gentle?: boolean
}

export interface TrackGeo {
    id: string
    theme: Theme
    /** The track's own colour in menus, on the map and on its signs. */
    color: string
    closed: boolean           // circuit = true, sprint = false
    width: number             // default road width in meters (per-point override: TrackPoint[3])
    day: DayLook
    wetNight: boolean
    pin: Vec2                 // where the event pin sits on the map
    /** Smooth, dense line in driving order; empty for coming-soon events. */
    points: TrackPoint[]
    edge?: EdgeType           // default edge for both sides (default 'wall')
    sections?: TrackSection[]
    jumps?: TrackJump[]
    branches?: TrackBranch[]
}

export type DistrictKind = 'city' | 'port' | 'industrial' | 'suburb' | 'hills' | 'canyon' | 'mountain' | 'coast' | 'desert' | 'forest' | 'airport' | 'island'
export interface District { id: string, name: string, kind: DistrictKind, label: Vec2, poly: Vec2[] }

export type RoadKind = 'highway' | 'avenue' | 'street' | 'rural' | 'mountain' | 'dirt'
/** Points are x, z, y, width. */
export interface Road {
    id: string, kind: RoadKind, width: number, points: [number, number, number, number][]
    /** stretches on a bridge, from and to point index */
    bridges?: [number, number][]
}

const loop = (nodes: Vec2[]): Vec2[] => flowing(nodes, true).points.map(p => [p[0], p[1]])

/** Closed coastline; everything outside it is sea at y = 0. */
export const LAND: Vec2[] = [
    ...flowing([
        [2420, -3100], [2380, -2760], [2560, -2380], [2690, -2050], [2640, -1720], [2790, -1330], [2720, -960], [2800, -560], [2740, -180],
        [2800, 220], [2700, 560], [2440, 860], [2240, 1010], [2110, 1190], [2090, 1420], [1930, 1560], [1850, 1720], [1640, 1700], [1450, 1690],
        [1230, 1790], [980, 1880], [800, 2080], [420, 2230], [120, 2440], [-280, 2480], [-620, 2370], [-1060, 2470], [-1500, 2640], [-1960, 2580],
        [-2480, 2670], [-3100, 2590],
    ]).points.map(p => [p[0], p[1]] as Vec2),
    [-3100, -3100],
]
/** The bay islands: Gannet Isle with its village cove, and Old Battery. Each ends in half of the causeway, with the boat channel in between. */
export const ISLANDS: Vec2[][] = [
    [[2235, 2285], [2305, 2290], [2370, 2380], [2480, 2430], [2600, 2450], [2710, 2540], [2750, 2660], [2710, 2780], [2620, 2870], [2510, 2890], [2440, 2850], [2415, 2800], [2395, 2725], [2345, 2682], [2288, 2692],
        [2252, 2748], [2235, 2840], [2150, 2825], [2040, 2768], [1985, 2745], [1995, 2697], [2050, 2712], [2130, 2722], [2162, 2690], [2170, 2600], [2160, 2500], [2180, 2400]],
    [[1945, 2672], [1850, 2636], [1800, 2605], [1790, 2540], [1810, 2450], [1840, 2370], [1880, 2310], [1850, 2250], [1750, 2235], [1620, 2235], [1500, 2260], [1420, 2340], [1370, 2460], [1360, 2600], [1400, 2720],
        [1500, 2770], [1620, 2750], [1720, 2712], [1830, 2706], [1945, 2722]],
]
export const COASTS: Vec2[][] = [LAND, ...ISLANDS]

/** Water that runs through the land above sea level: x, z, water height, width. A wide stretch is a lake. */
export interface Stream { id: string, points: [number, number, number, number][] }
const stream = (id: string, nodes: [number, number, number, number][]): Stream => ({ id, points: flowing(nodes).points as Stream['points'] })
export const STREAMS: Stream[] = [
    // over the falls beside the covered bridge, down the valley and into the sawmill's log pond
    stream('pine-creek', [[-1992, -2604, 89, 4], [-1992, -2624, 88, 5], [-1992, -2633, 86, 6], [-1992, -2640, 52, 13], [-1992, -2668, 49, 15], [-1985, -2730, 45, 13], [-1960, -2810, 39, 12], [-1985, -2910, 33, 13], [-2060, -2996, 29, 22], [-2150, -3046, 28, 70], [-2270, -3070, 28, 110], [-2400, -3074, 28, 110], [-2530, -3110, 27, 60], [-2620, -3290, 24, 14]]),
    stream('north-brook', [[-1600, -2580, 84, 6], [-1580, -2680, 76, 6], [-1590, -2780, 66, 7], [-1574, -2880, 60, 8], [-1600, -2990, 44, 9], [-1650, -3290, 26, 9]]),
]

// ---- ground ------------------------------------------------------------------------------------------------------

/** Ground height before roads are cut in, without fine detail: also the height of roads that have none of their own. */
export function gentleHeight(x: number, z: number): number {
    const bump = (cx: number, cz: number, rx: number, rz: number, h: number) => h * Math.exp(-(((x - cx) / rx) ** 2) - ((z - cz) / rz) ** 2)
    const summit = Math.exp(-(((x + 360) / 640) ** 2)) * ramp(-1050, -2900, z) * 245
    const canyon = ramp(-1080, -2250, x) * ramp(-520, -1400, z) * (1 - ramp(-2450, -3050, z)) * 92
    return 4
        + bump(260, -330, 420, 380, 17)          // downtown stands on a hill
        + bump(-520, 1560, 420, 300, 12)         // the southern suburbs roll a little
        + bump(1500, -240, 380, 420, 15)
        + bump(2420, -380, 230, 620, 40)         // coastal ridge
        + bump(760, -2560, 420, 300, 120)        // observatory hill
        + bump(-2620, 340, 420, 700, 26)
        + summit + canyon
}
const ramp = (from: number, to: number, v: number) => {
    const t = Math.max(0, Math.min(1, (v - from) / (to - from)))
    return t * t * (3 - 2 * t)
}
const settle = (points: TrackPoint[]): TrackPoint[] => points.map(p => [p[0], p[1], p[2] ?? gentleHeight(p[0], p[1]), p[3]])

// ---- downtown grid -------------------------------------------------------------------------------------------------

const TURN = -0.14, COS = Math.cos(TURN), SIN = Math.sin(TURN)
/** Downtown's streets are laid out on their own slightly turned grid. */
const dt = <T extends CornerNode | TrackPoint>(p: T): T => [p[0] * COS - p[1] * SIN, p[0] * SIN + p[1] * COS, ...p.slice(2)] as unknown as T

// ---- races ------------------------------------------------------------------------------------------------------------

type Features = Pick<TrackGeo, 'sections' | 'jumps' | 'branches'>
/** Feature positions are authored in node numbers and converted to point indices here. */
function race(geo: Omit<TrackGeo, 'points' | keyof Features>, path: Line, f: Features = {}): TrackGeo {
    const at = path.at
    return {
        ...geo,
        points: settle(path.points),
        sections: f.sections?.map(s => ({ ...s, from: at(s.from), to: at(s.to) })),
        jumps: f.jumps?.map(j => ({ ...j, at: at(j.at) })),
        branches: f.branches?.map(b => ({ ...b, from: at(b.from), to: at(b.to), points: settle(b.points) })),
    }
}
const soon = (id: string, theme: Theme, color: string, pin: Vec2, day: DayLook, closed = false): TrackGeo =>
    ({ id, theme, color, pin, day, closed, wetNight: false, width: 16, points: [] })

/** Concrete aprons and the runway in use on the airfield, as a0, a1, b0, b1 in its own axes. */
export const APRONS: readonly (readonly [number, number, number, number])[] = [[-235, 330, 345, 452], [160, 345, 140, 345], [-100, 100, 236, 345], [-60, 230, 24, 62], [60, 405, -78, -27], [-430, -150, 128, 178], [-480, -424, 20, 260], [-430, -175, 246, 296]]
export const RUNWAY = [-640, 640, -166, -118] as const
/** The airfield's own axes: a along the runway to the east, b across it to the terminal. */
export const onField = (a: number, b: number): Vec2 => [-2300 + a * 0.9836 - b * 0.1804, 2060 - a * 0.1804 - b * 0.9836]

export const TRACKS: TrackGeo[] = [
    // The first race of every new player: small, wide and plain.
    race({ id: 'harbor-loop', theme: 'harbor', color: '#1f7fc4', closed: true, width: 18, day: 'morning', wetNight: true, pin: [1330, 1290] },
        corners([[1230, 1050], [1640, 1050, 95], [1720, 1300, 90], [1560, 1500, 95], [1290, 1465, 160], [1010, 1520, 95], [930, 1260, 120], [1000, 1050, 95]], true)),

    race({ id: 'downtown-dash', theme: 'downtown', color: '#ff4b1f', closed: false, width: 17, day: 'noon', wetNight: true, pin: dt([60, 40]) },
        corners(([[-800, 420], [-330, 420, 34], [-330, 180, 32], [120, 180, 60], [570, -300, 70], [570, -540, 34, undefined, 13], [270, -540, 34, undefined, 13], [270, -760, 48], [420, -900, 60], [420, -1130]] as CornerNode[]).map(dt)),
        {
            sections: [{ from: 1.02, to: 1.3, left: 'open' }, { from: 3.9, to: 4.12, right: 'tyres' }, { from: 7.2, to: 8.2, left: 'fence' }],
            // through the park instead of around it
            branches: [{ from: 1.42, to: 2.52, points: ([[-318, 262], [-262, 232], [-205, 226], [-150, 196]] as TrackPoint[]).map(dt), width: 9, surface: 'gravel', edge: 'fence', gentle: true }],
        }),

    race({ id: 'foundry-circuit', theme: 'industrial', color: '#e39a1c', closed: true, width: 15.5, day: 'overcast', wetNight: false, pin: [-1560, 400], edge: 'fence' },
        corners([[-1500, 10], [-1130, 30, 80], [-1070, 270, 75], [-1190, 400, 60], [-1070, 560, 48], [-1240, 650, 34], [-1370, 480, 30], [-1490, 580, 42], [-1440, 790, 70], [-1800, 850, 130], [-2010, 560, 130], [-1960, 20, 110]], true),
        {
            sections: [
                { from: 11.4, to: 0.6, left: 'wall', right: 'wall' }, { from: 5.6, to: 6.4, right: 'tyres' }, { from: 3.6, to: 4.4, left: 'open' },
                { from: 8.6, to: 10.4, surface: 'dirt' }, { from: 9.6, to: 10.3, right: 'open' },
            ],
            // through the scrapyard, skipping the hairpin
            branches: [{ from: 4.55, to: 7.62, points: [[-1210, 735], [-1290, 745], [-1345, 690], [-1395, 700]], width: 10, surface: 'dirt', edge: 'fence' }],
        }),

    race({ id: 'canyon-run', theme: 'canyon', color: '#c9402a', closed: false, width: 14.5, day: 'sunset', wetNight: false, pin: [-1640, -1370], edge: 'rail' },
        flowing([[-1250, -620, 6], [-1300, -850, 10], [-1480, -950, 16], [-1700, -920, 23], [-1820, -1050, 31], [-1700, -1200, 40], [-1450, -1220, 48], [-1350, -1380, 55], [-1500, -1520, 62], [-1700, -1500, 68], [-1880, -1600, 75], [-1870, -1760, 80], [-1790, -1815, 83], [-1690, -1835, 86], [-1590, -1855, 88], [-1490, -1875, 88], [-1400, -1950, 92], [-1450, -2100, 98], [-1650, -2170, 102], [-1950, -2150, 106], [-2150, -2050, 110]]),
        {
            sections: [{ from: 1.5, to: 3.5, surface: 'dirt' }, { from: 3.6, to: 4.5, left: 'open' }, { from: 15.6, to: 16.5, right: 'open' }, { from: 17.3, to: 18.5, surface: 'gravel' }],
            jumps: [{ at: 14, height: 2.8, length: 20, gap: 14 }],
        }),

    race({ id: 'coastal-highway', theme: 'coast', color: '#12938f', closed: false, width: 21, day: 'golden', wetNight: false, pin: [2300, -260], edge: 'rail' },
        flowing([[2030, 860, 8], [2230, 690, 13], [2420, 580, 20], [2480, 350, 28], [2350, 130, 35], [2400, -150, 42], [2540, -360, 47], [2510, -650, 43, 15], [2340, -800, 36, 11], [2290, -1050, 29, 11], [2450, -1250, 24, 17], [2500, -1540, 18], [2360, -1760, 14], [2130, -1880, 12]]),
        { sections: [{ from: 7.4, to: 9.6, left: 'wall', right: 'wall' }], jumps: [{ at: 5, height: 1.1, length: 14 }] }),

    race({ id: 'midnight-ring', theme: 'ring', color: '#7a3fb0', closed: true, width: 18, day: 'noon', wetNight: false, pin: [1060, -1600], edge: 'rail' },
        flowing([[640, -1300], [900, -1300], [1040, -1302], [1085, -1288], [1125, -1318], [1170, -1304], [1300, -1310], [1450, -1340], [1520, -1450], [1480, -1560], [1580, -1660], [1640, -1800], [1580, -1920], [1450, -1930], [1380, -1820], [1250, -1750], [1050, -1850], [850, -1900], [650, -1850], [520, -1720], [600, -1580], [510, -1450], [500, -1350]], true),
        {
            sections: [{ from: 2.5, to: 5.5, left: 'open', right: 'open' }, { from: 8.6, to: 9.5, left: 'tyres' }, { from: 12.3, to: 13.8, right: 'tyres' }, { from: 18.6, to: 20.5, left: 'tyres', right: 'tyres' }],
            branches: [{ from: 15, to: 18, points: [[1090, -1725], [880, -1785]], width: 12, surface: 'asphalt', edge: 'tyres' }],
        }),

    race({ id: 'summit-pass', theme: 'summit', color: '#2f7d4f', closed: false, width: 12, day: 'morning', wetNight: false, pin: [-320, -2050], edge: 'rail' },
        flowing([[-300, -1450, 40], [-250, -1650, 52], [-70, -1800, 65], [-49, -1809, 66], [-40, -1830, 67], [-49, -1851, 69], [-70, -1860, 70], [-400, -1905, 89], [-575, -1950, 99], [-596, -1959, 100], [-605, -1980, 101], [-596, -2001, 103], [-575, -2010, 104], [-250, -2070, 123], [-75, -2135, 133], [-54, -2144, 135], [-45, -2165, 136], [-54, -2186, 137], [-75, -2195, 138], [-420, -2250, 158], [-560, -2340, 167], [-590, -2370, 170], [-611, -2379, 171], [-620, -2400, 172], [-611, -2421, 174], [-590, -2430, 175], [-300, -2480, 192], [-150, -2580, 202], [-250, -2700, 211], [-500, -2760, 225]]),
        {
            sections: [{ from: 1.8, to: 6.3, right: 'open' }, { from: 7.8, to: 12.3, left: 'open' }, { from: 13.8, to: 18.3, right: 'open' }, { from: 20.8, to: 25.3, left: 'open' }, { from: 27.5, to: 28.6, surface: 'gravel' }],
            jumps: [{ at: 13, height: 1.0, length: 14 }],
        }),

    // Down from the ridge, over the creek, through the sawmill and up to the edge of the canyon.
    race({ id: 'pinewood-trail', theme: 'forest', color: '#4f8a3a', closed: false, width: 12.5, day: 'morning', wetNight: true, pin: [-2060, -2740], edge: 'rail' },
        flowing([[-1200, -2520, 104], [-1340, -2560, 100], [-1440, -2650, 93], [-1430, -2780, 82], [-1520, -2880, 74], [-1630, -2870, 71], [-1700, -2780, 72], [-1790, -2700, 72], [-1920, -2665, 68], [-1955, -2662, 67, 9.5], [-2030, -2658, 67, 9.5], [-2070, -2658, 67], [-2200, -2650, 64], [-2310, -2690, 58], [-2310, -2780, 51], [-2210, -2825, 44], [-2125, -2885, 38], [-2155, -2960, 34], [-2250, -2978, 32], [-2340, -2968, 32], [-2425, -2920, 33], [-2450, -2862, 36], [-2520, -2808, 41], [-2622, -2790, 46], [-2740, -2764, 50], [-2890, -2702, 58], [-2972, -2585, 65], [-2950, -2430, 72], [-2850, -2300, 78], [-2730, -2230, 82], [-2600, -2130, 84]]),
        {
            sections: [
                { from: 4.3, to: 4.75, bridge: true }, { from: 9, to: 10, bridge: true }, { from: 5.6, to: 8.7, surface: 'gravel' }, { from: 13.6, to: 25.1, surface: 'dirt' },
                { from: 13.2, to: 15, left: 'open' }, { from: 16.1, to: 17.4, right: 'open' }, { from: 19.6, to: 22.2, left: 'fence', right: 'fence' }, { from: 26, to: 27, right: 'open' },
            ],
            jumps: [{ at: 24.72, height: 1.4, length: 18 }],
            // straight through the sawmill instead of around its yard
            branches: [{ from: 19.5, to: 24.3, points: [[-2435, -2931, 33], [-2490, -2907, 35], [-2590, -2859, 41], [-2690, -2801, 47]], width: 9.5, surface: 'dirt', edge: 'rail', gentle: true }],
        }),

    // Over the big bridge to Gannet Isle, round its cliffs and through the village, across the causeway and through the old battery.
    race({ id: 'island-bridge', theme: 'bridge', color: '#d9577a', closed: false, width: 13, day: 'golden', wetNight: false, pin: [1780, 2430], edge: 'rail' },
        flowing([[1829, 1018, 4, 18], [1868, 1102, 4, 18], [1948, 1184, 4, 17], [2030, 1268, 10, 17], [2061, 1375, 16.5, 17], [2080, 1470, 21, 17], [2118, 1656, 27, 17], [2168, 1901, 31, 17], [2218, 2146, 29, 17], [2256, 2332, 25, 16],
            [2288, 2424, 27], [2370, 2500, 30], [2490, 2522, 29], [2600, 2570, 24], [2650, 2660, 18], [2600, 2760, 12], [2500, 2798, 7, 12], [2432, 2765, 4, 11.8], [2415, 2694, 3.2, 11.6], [2350, 2652, 3, 11.2], [2262, 2660, 3, 11.2], [2218, 2732, 3, 11.8],
            [2130, 2770, 2.6, 12], [2040, 2738, 2.5, 12], [1920, 2694, 2.5, 12], [1830, 2662, 2.7, 12], [1750, 2648, 5], [1660, 2662, 10], [1570, 2692, 15], [1480, 2672, 20], [1440, 2600, 23], [1465, 2520, 26, 11.6], [1490, 2455, 27, 10.6],
            [1515, 2390, 27, 10.6], [1552, 2328, 24], [1635, 2288, 19, 14], [1725, 2288, 14, 14], [1810, 2306, 10, 14]]),
        {
            sections: [
                { from: 2.15, to: 9, bridge: true }, { from: 10.2, to: 11.7, right: 'open' }, { from: 13, to: 14.6, left: 'tyres' }, { from: 14.7, to: 15.4, left: 'open' }, { from: 16, to: 17.2, left: 'tyres' }, { from: 16.7, to: 21.6, right: 'wall' }, { from: 22.4, to: 25, left: 'wall' },
                { from: 26, to: 28, right: 'open' }, { from: 28.3, to: 30, left: 'tyres' }, { from: 30.4, to: 33.3, left: 'wall', right: 'wall' }, { from: 33.8, to: 36, right: 'open' },
            ],
            jumps: [{ at: 23.55, height: 2.6, length: 22, gap: 16 }],
            // straight over the jetty instead of round the harbour
            branches: [{ from: 15.78, to: 22.1, points: [[2440, 2811, 4.4], [2405, 2823, 3.4], [2369, 2821, 3.2], [2338, 2799, 3.2], [2310, 2775, 3.2], [2274, 2768, 3.2], [2239, 2775, 3.2], [2203, 2781, 3]], width: 7, surface: 'dirt', edge: 'rail', bridge: [0.8, 6.2], gentle: true }],
        }),

    // Down the old runway, back over the taxiways, between the hangars and under the wing of a freighter.
    race({ id: 'runway-rush', theme: 'airport', color: '#2f6fa0', closed: true, width: 14, day: 'overcast', wetNight: true, pin: onField(-60, 120), edge: 'wall' },
        corners(([[0, 0, 0, 30], [395, 0, 80, 26], [395, 150, 48, 15], [265, 150, 38, 13], [265, 380, 30, 10], [-50, 380, 60, 16], [-160, 238, 60, 13], [-255, 190, 60, 13], [-310, 235, 70, 13], [-410, 235, 48, 14], [-410, 0, 90, 24], [-250, 0, 0, 30]] as [number, number, number, number][])
            .map(([a, b, r, w]): CornerNode => [...onField(a, b), r, 5, w]), true),
        {
            sections: [{ from: 10.4, to: 1.4, left: 'tyres', right: 'tyres' }, { from: 3.2, to: 3.9, left: 'fence', right: 'fence' }, { from: 6.4, to: 9.6, right: 'tyres', left: 'tyres' }],
            jumps: [{ at: 11.32, height: 1.1, length: 20 }],
            // through the open maintenance hangar
            branches: [{ from: 4.28, to: 6.2, points: ([[92, 352], [60, 334], [-60, 268], [-110, 241]] as const).map(([a, b]): TrackPoint => [...onField(a, b), 5]), width: 9.5, surface: 'asphalt', edge: 'wall', gentle: true }],
        }),

    // Coming soon: at the edges of the map, room to grow.
    soon('dust-devil', 'desert', '#7d8790', [-2700, -330], 'sunset'),
    soon('container-docks', 'docks', '#7d8790', [1760, 1590], 'overcast', true),
    soon('observatory-climb', 'observatory', '#7d8790', [760, -2560], 'golden'),
]

// ---- districts (the first match counts) ----------------------------------------------------------------------------------

const district = (id: string, name: string, kind: DistrictKind, label: Vec2, nodes: Vec2[]): District => ({ id, name, kind, label, poly: loop(nodes) })
export const DISTRICTS: District[] = [
    district('downtown', 'Downtown', 'city', [20, -190], ([[-860, -640], [-300, -820], [180, -1010], [350, -1240], [540, -1180], [720, -840], [860, -300], [800, 250], [620, 590], [0, 610], [-620, 620], [-900, 420], [-900, -200]] as Vec2[]).map(p => dt(p) as Vec2)),
    district('harbor', 'Harbor', 'port', [1330, 1400], [[820, 960], [1300, 860], [1820, 860], [2160, 960], [2240, 1300], [2060, 1660], [1660, 1840], [1150, 1960], [860, 1800], [760, 1330]]),
    district('foundry', 'Foundry', 'industrial', [-1600, 640], [[-2180, -40], [-1700, -190], [-1150, -170], [-900, 60], [-880, 520], [-960, 830], [-1450, 1010], [-2020, 1000], [-2230, 520]]),
    district('stadium', 'Stadium Park', 'suburb', [1000, -1130], [[330, -1210], [640, -980], [1500, -1000], [1900, -1250], [1990, -1720], [1760, -2100], [1200, -2130], [700, -2130], [340, -1950], [250, -1500]]),
    district('shoreline', 'Shoreline', 'coast', [2370, -1420], [[1900, 820], [2080, 420], [2020, -60], [2060, -560], [1960, -1000], [2020, -1500], [1900, -1960], [2150, -2380], [2400, -3000], [2900, -3000], [2950, -1300], [2950, 300], [2700, 900], [2250, 1080]]),
    district('eastside', 'Eastside', 'suburb', [1400, -80], [[860, -900], [1500, -1080], [2060, -960], [2160, -300], [2130, 420], [1900, 880], [1200, 900], [760, 800], [800, 0]]),
    district('southside', 'Southside', 'suburb', [-300, 1450], [[-1180, 860], [-500, 520], [300, 520], [900, 880], [920, 1500], [700, 1960], [100, 2180], [-700, 2190], [-1240, 1900]]),
    district('summit', 'Summit Ridge', 'mountain', [-330, -1620], [[-880, -1380], [-300, -1240], [200, -1380], [370, -1900], [330, -2500], [60, -3140], [-700, -3140], [-1010, -2600], [-1060, -1950]]),
    district('redrock', 'Red Rock Canyon', 'canyon', [-1640, -720], [[-1040, -420], [-1700, -480], [-2300, -720], [-2600, -1400], [-2580, -2050], [-2150, -2460], [-1500, -2470], [-1090, -2100], [-990, -1400], [-960, -850]]),
    district('observatory', 'Observatory Hill', 'hills', [760, -2380], [[330, -2020], [900, -2060], [1700, -2060], [2060, -2300], [1900, -2800], [1500, -3140], [500, -3140], [220, -2700]]),
    district('pinewood', 'Pinewood', 'forest', [-1500, -2700], [[-880, -2300], [-1500, -2380], [-2150, -2360], [-2600, -2000], [-3200, -1900], [-3200, -3200], [-1800, -3200], [-600, -3200]]),
    district('airfield', 'Solara Airfield', 'airport', [-2220, 1650], [[-2760, 1320], [-2200, 1240], [-1650, 1360], [-1460, 1900], [-1760, 2330], [-2450, 2420], [-2880, 2050]]),
    district('flats', 'Dust Flats', 'desert', [-2700, -120], [[-2150, 820], [-2150, 60], [-1900, -420], [-2300, -900], [-2500, -1700], [-3200, -1950], [-3200, 0], [-3200, 1100], [-2700, 1130]]),
    district('islands', 'Bay Islands', 'island', [2560, 2960], [[1250, 2150], [2900, 2150], [2980, 2600], [2900, 3080], [1250, 3080], [1200, 2600]]),
    district('southshore', 'South Shore', 'coast', [-500, 2330], [[1000, 1880], [400, 2080], [-300, 2230], [-1100, 2150], [-1700, 2320], [-2500, 2420], [-3200, 2350], [-3200, 2800], [0, 2800], [1300, 2100]]),
]

// ---- roads ---------------------------------------------------------------------------------------------------------------

const full = (points: TrackPoint[], width: number) => points.map((p): [number, number, number, number] => [p[0], p[1], p[2] ?? gentleHeight(p[0], p[1]), p[3] ?? width])
const road = (id: string, kind: RoadKind, width: number, l: Line): Road => ({ id, kind, width, points: full(l.points, width) })

const MAIN: Road[] = [
    // port and industry
    road('quay-1', 'street', 12, corners([[1180, 1050], [1180, 1480]])),
    road('quay-2', 'street', 12, corners([[1440, 1050], [1440, 1480]])),
    road('quay-3', 'street', 12, corners([[935, 1260], [1720, 1260]])),
    road('quay-4', 'street', 12, corners([[1010, 1520], [1100, 1680, 60], [1560, 1640, 60], [1560, 1500]])),
    road('works-1', 'street', 12, corners([[-1620, 10], [-1640, 400, 60], [-1600, 830]])),
    road('works-2', 'street', 12, corners([[-1985, 320], [-1640, 330], [-1300, 300], [-1075, 280]])),
    // main roads
    road('freeway', 'highway', 24, flowing([[-3080, 1130], [-2500, 1080], [-1900, 1090], [-1300, 1040], [-820, 800], [-300, 770], [250, 790], [620, 900], [1000, 1050]])),
    road('harbor-avenue', 'avenue', 17, flowing([[1640, 1050], [1800, 1030], [1920, 960], [2030, 860]])),
    road('north-avenue', 'avenue', 17, flowing([dt([420, -1130]), [330, -1230], [430, -1290], [520, -1320]])),
    road('canyon-road', 'rural', 13, flowing([dt([-780, -180]), [-930, -200], [-1080, -330], [-1210, -470], [-1250, -620, 6]])),
    road('foundry-road', 'avenue', 16, flowing([dt([-780, 180]), [-900, 270], [-1070, 280]])),
    road('west-road', 'rural', 13, flowing([[-1990, 420], [-2250, 390], [-2600, 460], [-3080, 380]])),
    road('mesa-road', 'rural', 12, flowing([[-2150, -2050, 110], [-2340, -1960, 100], [-2560, -1700, 70], [-2720, -1200, 44], [-2700, -600, 30], [-2560, 0, 28], [-2600, 460]])),
    road('summit-road', 'mountain', 11, flowing([dt([-180, -660]), [-330, -820], [-360, -1100], [-300, -1450, 40]])),
    road('ridge-road', 'mountain', 11, flowing([[-500, -2760, 225], [-690, -2820, 214], [-820, -2660, 176], [-960, -2480, 130], [-1200, -2520, 104]])),
    road('pine-road', 'rural', 11, flowing([[-2955, -2480, 70], [-3080, -2520, 66]])),
    road('forest-road', 'rural', 12, flowing([[-2600, -2130, 84], [-2640, -1960, 82], [-2630, -1820, 77], [-2560, -1700, 70]])),
    road('shore-road', 'rural', 14, flowing([[2130, -1880, 12], [1950, -1990], [1700, -2160], [1500, -2420], [1560, -2760], [1480, -3080]])),
    road('stadium-road', 'avenue', 16, flowing([[1620, -1730], [1800, -1760], [1980, -1830], [2130, -1880, 12]])),
    road('observatory-road', 'mountain', 10, flowing([[1500, -2420], [1290, -2400], [1130, -2520], [960, -2440], [840, -2520]])),
    road('eastern-avenue', 'avenue', 16, flowing([[1450, -1340], [1390, -1180], [1420, -960], [1360, -760], [1330, -560]])),
    road('coast-link', 'rural', 13, flowing([[1700, -60], [1890, -30], [2060, 20], [2200, 60], [2350, 130, 35]])),
    road('south-road', 'rural', 14, flowing([[1100, 1680], [900, 1760], [650, 1900], [330, 2090], [-150, 2230], [-650, 2200], [-1150, 2160], [-1500, 1960], [-1620, 1600], [-1580, 1250], [-1500, 1060]])),
    road('airfield-road', 'rural', 12, flowing([[-1620, 1600], [-1800, 1560], [-2000, 1600]])),
    road('terminal-road', 'rural', 12, flowing([[-2000, 1600], [-2050, 1612], [-2106, 1640, 5]])),
]

const wrapped = (t: TrackGeo): TrackPoint[] => t.closed ? [...t.points, t.points[0]] : t.points
const RACE_KIND: Partial<Record<Theme, RoadKind>> = { downtown: 'avenue', harbor: 'street', industrial: 'street', ring: 'avenue', coast: 'highway', canyon: 'rural', summit: 'mountain', forest: 'mountain', bridge: 'highway' }

const RACES: Road[] = TRACKS.filter(t => t.points.length).flatMap(t => [
    { id: t.id, kind: RACE_KIND[t.theme] ?? 'street', width: t.width, points: full(wrapped(t), t.width), bridges: t.sections?.filter(s => s.bridge).map(s => [s.from, s.to] as [number, number]) },
    ...(t.branches ?? []).map((b, i): Road => ({
        bridges: b.bridge && [b.bridge.map(k => 1 + flowing(b.points).at(k)) as [number, number]],
        id: `${t.id}-cut-${i}`, kind: b.surface === 'asphalt' ? 'street' : 'dirt', width: b.width ?? 10,
        points: full([t.points[Math.round(b.from) % t.points.length], ...flowing(b.points).points, t.points[Math.round(b.to) % t.points.length]].map(p => [p[0], p[1], p[2]]), b.width ?? 10),
    })),
])
const loopOf = (id: string): Vec2[] => TRACKS.find(t => t.id === id)!.points.map(p => [p[0], p[1]])

const city = cityStreets(p => dt([p[0], p[1]] as TrackPoint) as unknown as Vec2, {
    roads: [...RACES, ...MAIN].map(r => ({ line: r.points, width: r.width, highway: r.kind === 'highway' && r.id !== 'coastal-highway' })),
    closed: [loopOf('harbor-loop'), loopOf('foundry-circuit'), loopOf('midnight-ring')],
    land: LAND,
})
/** City blocks left green. */
export const PARKS: Green[] = city.greens

export const ROADS: Road[] = [
    ...RACES,
    ...MAIN,
    ...city.streets.map((c): Road => ({ id: c.id, kind: c.avenue ? 'avenue' : 'street', width: c.avenue ? 17 : 11, points: full(c.line, c.avenue ? 17 : 11) })),
]

/** Hills, mesas and dunes on top of the gentle ground. */
export function detailHeight(x: number, z: number, kind: DistrictKind | undefined): number {
    const n = noise(x / 260, z / 260), m = noise(x / 95 + 40, z / 95)
    switch (kind) {
        case 'city': case 'port': case 'industrial': case 'airport': return 0
        case 'suburb': return n * 2
        case 'coast': return 3 + n * 9 + m * 3
        case 'canyon': {
            // flat-topped rocks with steep sides
            const v = noise(x / 210 + 9, z / 210) * 0.65 + noise(x / 80, z / 80 + 5) * 0.35
            return 26 + 34 * plateau(v + 0.12) + 20 * plateau(v - 0.2) + m * 4
        }
        case 'mountain': return 22 + n * 34 + m * 13
        case 'hills': return n * 16 + m * 6
        case 'desert': return 4 + n * 7 + m * 2
        case 'forest': return 8 + n * 16 + m * 5
        case 'island': return 3 + n * 7 + m * 3 + knoll(x, z, 2510, 2650, 62, 66) + knoll(x, z, 2440, 2600, 40, 26) + knoll(x, z, 2228, 2540, 40, 30) + knoll(x, z, 2660, 2540, 34, 16) + knoll(x, z, 1648, 2480, 50, 34)
        default: return 3 + n * 9 + m * 2.5
    }
}
const knoll = (x: number, z: number, cx: number, cz: number, r: number, h: number) => h * Math.exp(-(((x - cx) / r) ** 2) - ((z - cz) / r) ** 2)
const plateau = (v: number) => ramp(-0.08, 0.1, v)
