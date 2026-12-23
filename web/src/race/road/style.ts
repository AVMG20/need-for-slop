// What each kind of road looks like: paint scheme, asphalt tone, ground, barriers. One entry per setting; tracks pick one.
export type RoadKind = 'city' | 'highway' | 'rural' | 'mountain' | 'circuit' | 'industrial'

export interface RoadStyle {
    kind: RoadKind
    /** asphalt, repaired patches, gutter / hard shoulder */
    asphalt: string
    patch: string
    gutter: string
    dirt: string
    dirtDark: string
    gravel: string
    /** ground right behind the barrier */
    verge: string
    vergeDark: string
    line: string
    centre: string
    /** double solid, single dashed, solid + dashed, none */
    centreStyle: 0 | 1 | 2 | 3
    lanes: number
    sidewalk: boolean
    kerbs: boolean
    /** kerb and corner colours */
    kerbA: string
    kerbB: string
    /** concrete barrier: base, painted stripe */
    wall: string
    wallStripe: string
    brands: string[]
    /** 0..1 */
    cracks: number
    /** guard rails and bridge decks of timber */
    timber?: boolean
}

const city: RoadStyle = {
    kind: 'city', asphalt: '#787a80', patch: '#696b73', gutter: '#96969a', dirt: '#b98d5e', dirtDark: '#94683f', gravel: '#b9ab96', verge: '#a9a7ab', vergeDark: '#97969d',
    line: '#f4f2ea', centre: '#f7bf3a', centreStyle: 0, lanes: 4, sidewalk: true, kerbs: false, kerbA: '#e23b2e', kerbB: '#f4f2ea',
    wall: '#cfcdc8', wallStripe: '#2f6fd0', brands: ['bayline', 'radio', 'hexoil', 'fizz', 'logo', 'mira', 'palmera'], cracks: 0.6,
}

export const ROAD_STYLES = {
    city,
    harbor: { ...city, kind: 'industrial', asphalt: '#817f80', patch: '#706f73', gutter: '#96948f', verge: '#a8a49c', vergeDark: '#96928c', centre: '#f4f2ea', centreStyle: 1, lanes: 2, wallStripe: '#e2572e', brands: ['bayline', 'hexoil', 'palmera', 'zenko'], cracks: 0.7 },
    industrial: { ...city, kind: 'industrial', asphalt: '#7d7a80', patch: '#6c6970', gutter: '#8f8880', dirt: '#b08457', dirtDark: '#8c6440', verge: '#b29a7c', vergeDark: '#a08767', centre: '#f7bf3a', centreStyle: 1, lanes: 2, sidewalk: false, wallStripe: '#f0a72a', brands: ['hexoil', 'zenko', 'torko', 'grid'], cracks: 1 },
    canyon: { ...city, kind: 'rural', asphalt: '#85797c', patch: '#756a6f', gutter: '#a5806a', dirt: '#cf9a6e', dirtDark: '#b17a50', gravel: '#cfa580', verge: '#d39c6c', vergeDark: '#c2875a', centreStyle: 1, lanes: 2, sidewalk: false, wall: '#d8c7b2', wallStripe: '#c8452c', brands: ['hexoil', 'torko', 'zenko'], cracks: 0.9 },
    coast: { ...city, kind: 'highway', asphalt: '#84868a', patch: '#73767d', gutter: '#a29d93', verge: '#b3ab78', vergeDark: '#a39c69', gravel: '#d8c59c', centreStyle: 0, lanes: 4, sidewalk: false, wall: '#dcd8cd', wallStripe: '#1c8ca6', brands: ['palmera', 'fizz', 'bayline', 'radio'], cracks: 0.35 },
    ring: { ...city, kind: 'circuit', asphalt: '#64666e', patch: '#595b64', gutter: '#82848b', verge: '#8fb05f', vergeDark: '#7f9f54', gravel: '#dcc79c', centreStyle: 3, lanes: 1, sidewalk: false, kerbs: true, wall: '#e4e2dc', wallStripe: '#d8262c', brands: ['logo', 'hexoil', 'zenko', 'torko', 'fizz', 'mira', 'grid', 'radio'], cracks: 0.1 },
    summit: { ...city, kind: 'mountain', asphalt: '#787b80', patch: '#696d74', gutter: '#86877f', dirt: '#8f7a5c', dirtDark: '#756047', gravel: '#a8a090', verge: '#6f9160', vergeDark: '#5d7f53', centreStyle: 2, lanes: 2, sidewalk: false, wall: '#c9cbc8', wallStripe: '#d8a02a', brands: ['zenko', 'mira', 'grid'], cracks: 1 },
    forest: { ...city, kind: 'rural', asphalt: '#767c7f', patch: '#676e73', gutter: '#7d765c', dirt: '#a97c56', dirtDark: '#865c40', gravel: '#b3a383', verge: '#64894a', vergeDark: '#54783f', centre: '#ece6d6', centreStyle: 1, lanes: 2, sidewalk: false, wall: '#b9b4a8', wallStripe: '#4f8a3a', brands: ['zenko', 'torko', 'grid'], cracks: 1, timber: true },
    island: { ...city, kind: 'rural', asphalt: '#7f7c82', patch: '#6f6c74', gutter: '#8f867c', dirt: '#a58a66', dirtDark: '#83694c', gravel: '#c9b795', verge: '#8c9560', vergeDark: '#8b7a72', centre: '#f4f2ea', centreStyle: 1, lanes: 2, sidewalk: false, wall: '#b7b0a8', wallStripe: '#d9577a', brands: ['bayline', 'mira', 'radio', 'zenko'], cracks: 0.7 },
    airfield: { ...city, kind: 'highway', asphalt: '#83868a', patch: '#74787d', gutter: '#8f9294', verge: '#a9aaa6', vergeDark: '#9c9d9a', centreStyle: 3, lanes: 1, sidewalk: false, wall: '#dfdfda', wallStripe: '#e8702a', brands: ['bayline', 'hexoil', 'zenko', 'radio', 'grid', 'fizz'], cracks: 0.7 },
} satisfies Record<string, RoadStyle>

export type RoadStyleId = keyof typeof ROAD_STYLES
/** Width of the raised sidewalk behind city barriers, and where it starts behind the barrier face. */
export const SIDEWALK = 4.6
export const SIDEWALK_START = 0.6
export const CURB = 0.16
