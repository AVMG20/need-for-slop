// Shared contract between the Go server (JSON), the race engine (src/race) and the meta UI (src/ui).
// The server is the source of truth for every number here: the client never computes PR, stats, prices or rewards.
// Change this file only together with docs/CONTRACT.md and the Go structs.

export type Tier = 'starter' | 'low' | 'mid' | 'high' | 'legend'
export type BodyType = 'hatch' | 'coupe' | 'muscle' | 'sedan' | 'sports' | 'super' | 'wagon' | 'pickup' | 'roadster'
export type UpgradeSlot = 'engine' | 'turbo' | 'transmission' | 'tires' | 'suspension' | 'brakes' | 'nitro'
export const UPGRADE_SLOTS: UpgradeSlot[] = ['engine', 'turbo', 'transmission', 'tires', 'suspension', 'brakes', 'nitro']
export type CosmeticSlot = 'paint' | 'finish' | 'rims' | 'rimColor' | 'spoiler' | 'kit' | 'hood' | 'tint' | 'livery' | 'liveryColor' | 'underglow' | 'nitroColor'

/** Physical tuning the race engine drives with. Server-computed for every car the player owns and every AI. */
export interface CarStats {
    topSpeed: number      // km/h
    accel: number         // seconds 0-100 km/h
    grip: number          // lateral grip in g (≈0.85 stock hatch … 1.6 hypercar)
    braking: number       // braking decel in g
    handling: number      // 0..1, steering response / yaw agility
    driftiness: number    // 0..1, how easily the rear lets go (muscle high, super low)
    mass: number          // kg
    nitro: number         // seconds of full nitro
    kick?: number         // how hard nitro pushes, 1 when absent
    drive: 'fwd' | 'rwd' | 'awd'
}

/** Procedural model parameters (meters). The race engine builds every car model from this. */
export interface CarVisual {
    body: BodyType
    length: number
    width: number
    height: number
    wheelbase: number
    wheelRadius: number
    /** 0..1 shape knobs */
    cabinPos: number      // 0 = cabin far back, 1 = far forward
    cabinLength: number   // fraction of car length
    roofHeight: number    // fraction of total height that is cabin
    noseSlope: number     // 0 = boxy, 1 = very sloped
    tailStyle: 'hatch' | 'notch' | 'fastback' | 'kamm'
    headlightStyle: 'round' | 'square' | 'slim' | 'popup'
}

export interface Cosmetics {
    paint: string         // '#rrggbb'
    finish: 'gloss' | 'metallic' | 'matte' | 'pearl' | 'chrome' | 'chameleon'
    rims: number          // rim style index (0 = stock)
    rimColor: string      // '#rrggbb'
    spoiler: number       // 0 none, 1 lip, 2 ducktail, 3 wing, 4 gt-wing
    kit: number           // 0 stock, 1 street (skirts + splitter), 2 wide body
    hood: number          // 0 stock, 1 vented, 2 carbon
    tint: number          // 0..3 window darkness
    livery: number        // 0 none, 1 racing stripes, 2 side stripe, 3 number plate roundel, 4 flames
    liveryColor: string
    underglow: string | null   // '#rrggbb' or null (gem cosmetic)
    nitroColor: string    // flame colour, default '#4fc3ff'
}

export interface CosmeticOption {
    slot: CosmeticSlot
    value: string | number | null
    name: string
    cash: number          // 0 = free
    gems: number          // >0 = unlocked once per player with gems via a gem offer
    gemOfferId?: string
}

export interface CarDef {
    id: string
    name: string
    maker: string
    tier: Tier
    comingSoon: boolean
    price: number         // cash; 0 for the starter
    basePR: number
    maxPR: number
    description: string
    visual: CarVisual
    defaultCosmetics: Cosmetics
    /** Stats at stock and fully upgraded, for the dealership compare bars. */
    stockStats: CarStats
    maxStats: CarStats
}

/** What a kind of part does on top of its grade, as shares (0.04 = 4% better). Drift is added. */
export interface Tilt { speed?: number, accel?: number, handling?: number, drift?: number, braking?: number, nitro?: number, kick?: number }

/** One thing on the shelf of a slot. All parts of a grade are worth the same PR; the kind is a choice between strengths. */
export interface Part {
    id: string
    kind: string          // 'stock', 'street' or one of the slot's own two kinds
    name: string
    grade: number         // 0..4
    gradeName: string     // 'Stock' | 'Street' | 'Sport' | 'Race' | 'Elite'
    description: string
    good: string[] | null // names of the stats it is better at, for its grade
    bad: string[] | null
    tilt: Tilt
}
export interface UpgradeSlotInfo { slot: UpgradeSlot, name: string, description: string, parts: Part[] }

/** A part as the owner of this car sees it. */
export interface PartOffer {
    price: number
    sell: number          // what you get back for it
    owned: boolean
    pr: number            // what the car becomes with it
    stats: CarStats
}

export interface OwnedCar {
    carId: string
    fitted: Record<UpgradeSlot, string>     // part ids
    cosmetics: Cosmetics
    /** Cosmetic keys `${slot}:${value}` already paid for on this car. */
    ownedCosmetics: string[]
    pr: number
    stats: CarStats
    /** Every part for this car by id; only there for the car in use. */
    shop?: Record<string, PartOffer>
}

/** One event on a track: `power` = PR of the rivals' cars, `skill` = how well they are driven. */
export interface TrackLevel { name: string, power: number, skill: number }

export interface TrackMeta {
    id: string            // matches world.ts geometry id
    name: string
    district: string
    type: 'circuit' | 'sprint'
    laps: number          // 1 for sprints
    /** the first time around, and after each prestige */
    rounds: { minPR: number, levels: TrackLevel[] | null }[]
    // ---- the round the player is in, filled in by the client (shared/rounds.ts)
    minPR: number         // track unlocks when the player's best car PR >= minPR
    levels: TrackLevel[]  // the events on it, easiest first; fixed, they never move with your car
    lengthM: number
    comingSoon: boolean
    description: string
}

export interface GemOffer {
    id: string
    name: string
    description: string
    gems: number
    kind: 'cash' | 'boost' | 'cosmetic'
}

export interface StarDef { key: string, name: string, description: string }

export interface Catalog {
    cars: CarDef[]
    tracks: TrackMeta[]
    upgradeSlots: UpgradeSlotInfo[]
    cosmetics: CosmeticOption[]
    gemOffers: GemOffer[]
    stars: StarDef[]
    /** payout fraction per place (index 0 = 1st), multipliers, and the most cash style can add (fraction of the win payout) */
    rewards: { places: number[], mpBonus: number, nightBonus: number, styleMax: number }
}

export interface Me {
    player: { id: string, name: string, image: string | null, title: string, gems: number }
    cash: number
    wins: number
    races: number
    stars: number          // current star level 0..5
    bestPR: number
    activeCarId: string
    cars: OwnedCar[]
    unlockedCosmetics: string[]   // gem cosmetic keys `${slot}:${value}`
    boostRacesLeft: number        // double-cash races remaining
    trackRecords: Record<string, number>  // trackId -> best time ms, this season
    beaten: Record<string, number>        // trackId -> highest rival power beaten in this round
    prestige: number                      // rounds finished
    canPrestige: boolean                  // every track won on Medium or harder, and a car for the next round
}

/** Day = clean street race. Night = police heat, and a bigger payout (`rewards.nightBonus`). */
export type RaceTime = 'day' | 'night'

export interface Quote { power: number, time: RaceTime, payouts: number[] }  // cash per place for this track+power+time (boost applied)

export interface RacerSpec {
    id: string             // player id or 'ai-<n>'
    name: string
    isAI: boolean
    grid: number           // 0 = pole
    car: { carId: string, visual: CarVisual, cosmetics: Cosmetics, stats: CarStats, pr: number }
    skill?: number         // AI only, 0..1
}

/** POST /api/race/start response, also the payload of the WS 'race.start' message. */
export interface RaceSetup {
    raceId: string
    trackId: string
    laps: number
    power: number
    mode: 'solo' | 'mp'
    time: RaceTime
    /** Police heat: 0 = none (always by day, and in most night races), 1 = patrol cars, 2 = + roadblocks, 3 = + interceptors and spike strips. */
    heat: 0 | 1 | 2 | 3
    seed: number
    you: RacerSpec
    opponents: RacerSpec[]   // AI (solo: all AI; mp: AI simulated by the host)
    remotes: RacerSpec[]     // other humans (mp only)
    hostId?: string          // mp: player whose client simulates the AI
    startAt?: number         // mp: server epoch ms when the lights go green
}

export interface RaceOutcome {
    finished: boolean      // false = quit / DNF
    place: number          // 1-based
    totalRacers: number
    timeMs: number
    bestLapMs: number
    damage: number         // 0..1 overall damage at the end (stats only)
    busted: boolean        // stopped by the police (counts as not finished)
    style: RaceStyle
    /** the recorded drive for the ghost car, base64 (race/ghost.ts); null when not finished */
    ghost: string | null
}

/** What the driver did besides finishing; `score` pays a small server-capped cash bonus. */
export interface RaceStyle {
    score: number          // 0..10000 (10000 = the full style bonus)
    driftM: number         // meters drifted
    airMs: number
    nearMisses: number
    takedowns: number      // rivals or police wrecked by you
    slipstreamMs: number
    topKmh: number
}

export interface RaceReward {
    place: number
    cash: number           // earned this race, style bonus included
    styleCash: number      // the part of `cash` that came from style
    totalCash: number
    wins: number
    stars: number
    starUp: boolean
    newRecord: boolean
    bounty: number         // gems the hub paid for a new star level (0 while unverified)
}

/** One line of a track's leaderboard, best times of the current season. GET /api/times?track= */
export interface BestTime {
    place: number
    playerId: string
    name: string
    timeMs: number
    night: boolean
    pr: number
    car: { carId: string, cosmetics: Cosmetics }
}
/** A best time with its recorded drive (base64). GET /api/ghosts?track= : your own and the best of anybody else. */
export interface GhostTime extends BestTime { data: string }

export interface LobbyInfo {
    id: string
    trackId: string
    power: number
    time: RaceTime
    ai: number
    hostId: string
    hostName: string
    state: 'open' | 'racing'
    players: { id: string, name: string, carId: string, pr: number, ready: boolean, cosmetics: Cosmetics }[]
    max: number
}
