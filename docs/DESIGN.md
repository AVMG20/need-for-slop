# Need for Slop — design and contract

A cel-shaded street-racing game for the Polynux hub (`docs/polynux-guide.md`, binding). The full arcade street-racing
loop without the free roam: pick an event on the map of **Solara Bay**, race AI or friends by day or by night with the
police on your tail, earn cash, tune and restyle your car, buy better cars, unlock harder events. Completing it
(high-end car, fully upgraded) takes 30-60 wins. This is an original game: own name, cars, city, art and UI. Never
copy names, cars, liveries, maps or screens of an existing game.

The first version was rejected by the user: "looks like slop, feels like slop", "really low mvp", "I expect better
visuals, better effects, everything better looking, high tier game", "a whole new UI, way cleaner, but feel like an
actual fun game", "less neon, more race game". Everything in the client may be removed, refactored or rebuilt.
Judge your work against a commercial stylised racer, by looking at screenshots and by driving it, not by a feature
checklist.

## Art direction

**A sun-drenched, graphic, cel-shaded racing world.** Think of a well-made animated film about street racing: big clean
shapes, confident colour, crisp shadows, few but well-placed details.

- **Slight cel shading.** Two-tone direct light (lit / shadow, one crisp terminator, tiny soft edge) on top of a strong
  coloured ambient. Shadows are a hue shift (cool blue-violet by day), never black or grey mud. Cast shadows are crisp
  and matter: buildings, trees, poles and cars throw long graphic shadows on the road.
- **Ink lines, restrained.** Thin dark tinted silhouette lines, strongest on cars and near props, fading out with
  distance. No line noise on flat surfaces or foliage.
- **Flat, painted colour.** Clean colour areas with a gradient or a few painted strokes. No noise textures, no
  photographic textures, no blurry canvas text, nothing that reads as "default material".
- **A normal, believable city** (user: "GTA like", "I really dislike neon city"): offices, apartments, shops with
  awnings, houses, warehouses, sidewalks, trees, parked cars, traffic lights, billboards. Neon is a rare accent.
- **Every track has its own palette and time of day**, and must be recognisable from one screenshot. Day events look
  sunny, golden or overcast; the same tracks at night have warm street lamps, lit windows, headlights and police lights.
- **Bloom only for real light sources** (sun glint, brake lights, nitro, police bar). No glow on UI, no chromatic
  fringing, no permanent vignette, no fog soup. Daytime is bright and readable to the horizon.
- **Speed is the main effect**: FOV, camera lag, road texture and roadside rhythm, wind streaks, exhaust pops, tyre
  smoke as stylised cartoon puffs with volume and shadow side (never plain white discs), dust, sparks, debris.
- **Cars are the heroes**: clean, correct proportions, big wheels, tight panel gaps, glass you can see into, a crisp
  highlight band that slides over the paint.

UI identity: **the game fills the screen, the interface floats on it.** Every screen is a real 3D scene edge to edge (map
model, workshop, showroom, start grid), with a few compact dark see-through blocks (`#111419` at 90%) and strong white
condensed type (Archivo). What you have selected inverts to warm white `#f6f3ec` with a vermilion line; vermilion `#ff4b1f`
is the one thing to do on a screen; yellow `#ffc929` is money and rewards only; green is what an upgrade adds. Screens are
places: you walk in, pick one of a few big choices, the camera goes there and only that set of tiles is shown; Back walks out
again. Figures keep their real units (km/h, seconds, g). Real cars are the art. Buttons and purchases feel physical (kick,
sparks, sound). No glow, no halftone, no hazard stripes, no skewed boxes, no purple gradients. Tokens live in
`web/src/styles/tokens.css`.

## Stack and layout

- **Server**: Go stdlib `net/http`, SQLite (pure Go), WebSockets (`github.com/coder/websocket`). One process. Serves the
  built client embedded from `web/dist`. OWNER: lead.
- **Client**: `web/` Vite + TypeScript + three.js 0.170 (bundled, no CDN, no UI framework). Package manager: **bun**.
- **Assets**: made by us. Blender 5.2 runs headless (`/Applications/Blender.app/Contents/MacOS/Blender -b --python x.py`);
  the scripts live in `tools/blender/`, their output GLBs in `web/src/assets/models/` and are imported with `?url` so
  they get hashed names. SVG art lives next to the UI that uses it. Everything the client loads is self-hosted.
- **Dev**: `go run .` (:8080) and `cd web && bun run dev` (:5173, proxies `/api`, `/ws`), both already running with HMR:
  don't kill them. `http://localhost:5173/?dev=Alice` signs in as a local player; `race.html` is the engine harness.
- **Looking at it**: `cd tools/shot && bun shot.mjs <url> <outPrefix> [WxH] [steps]` takes GPU screenshots with scripted
  input (see the header of the file). Look at every change you make to anything visible.
- Env: `PNX_HUB_URL`, `PNX_APP_ID`, `PNX_APP_KEY` (secret), `DATA_DIR`, `PORT`, `DEV_LOGIN`, `SESSION_SECRET`, `PUBLIC_URL`.
- Production: `https://needforslop.avmg.nl` on bitploy; hub app id `nitrorush` (the working title), game slug `need-for-slop`.

### Ownership (nobody edits another owner's files; ask through your report or SendMessage)

| Owner | Files |
|---|---|
| lead | `internal/**`, `main.go`, `web/src/shared/types.ts`, `web/src/shared/world.ts`, `web/src/shared/roads.ts`, docs, deploy |
| look | `web/src/race/look/**` (renderer, post, toon materials, sky, light), `web/src/race/road/**` (road, barriers, terrain, water), `race/world.ts` |
| scenery | `web/src/race/scenery/**`, `tools/blender/scenery/**`, `web/src/assets/models/scenery/**` |
| cars | `web/src/race/cars/**` (models, police and parked cars, garage set), `tools/blender/cars/**`, `web/src/assets/models/cars/**` |
| drive | `web/src/race/{index,session,vehicle,ai,police,camera,input,net,track,props,style}.ts`, `web/src/race/fx/**`, `web/src/race/audio/**`, `race/dev*.ts` |
| ui | `web/src/main.ts`, `web/src/ui/**`, `web/src/net/**`, `web/src/styles/**`, `web/public/**`, `web/src/race/hud/**` |

Old files directly under `race/` belong to whoever replaces them: move or delete them in that change, leave no dead code,
and keep `bun run typecheck` green while others work next to you.

### Module contracts

```ts
// race/look/index.ts
createPipeline(container, quality): Pipeline            // renderer + post; render(scene, camera, dt), resize(), setSpeedFx(...)
toonMaterial(opts): THREE.Material                      // the one way to get a lit material: color/map/vertexColors/gloss/emissive/instancing
applyToon(mat, opts) / outlineMaterial(color, width)    // for materials that need more (car paint)
// race/world.ts
buildWorld(scene, renderer, track, { quality, seed, time: 'day'|'night' }): Promise<WorldView>
  // sky + light + road + terrain + water, then calls scenery
// race/scenery/index.ts
buildScenery(ctx: SceneryCtx): Promise<SceneryView>     // ctx: track, index (distance to road), heightAt, theme, time, quality, seed, root
// race/cars/index.ts
preloadCars(carIds: string[]): Promise<void>            // GLBs, cached
buildCar(carId, visual, cosmetics): RaceCarModel        // sync after preload; any catalog id works
buildPoliceCar(kind: 'patrol'|'interceptor'): RaceCarModel & { setSiren(on: boolean, t: number): void }
parkedCars(): Promise<ParkedCarSource[]>                // merged low-poly geometry + material for instancing in scenery
createGarage(renderer, scene): Promise<GarageSet>       // the showroom set for garage and dealership
// race/index.ts
preloadRace(setup): Promise<void>; runRace(container, setup, opts): Promise<RaceOutcome>
```

## The world: one map

`shared/world.ts` is the single source for Solara Bay: coast, height, districts, the road network, city blocks and the
tracks. **Races run on roads of that network**, so the line on the map is the road you drive. The map screen and the 3D race
both read it. `shared/roads.ts` turns road nodes into smooth points. The race world only builds a corridor around the
track, but from the same height, blocks and roads.

```ts
// shared/world.ts (pure data and functions, no three.js; deterministic)
WORLD_HALF = 3000                       // x east, z south, meters; three.js y up, north = -z
LAND: Vec2[]                            // closed coastline polygon; outside it is sea at y = 0
ISLANDS: Vec2[][]                       // the same for the islands; COASTS = [LAND, ...ISLANDS]
DISTRICTS: { id, name, kind: 'city'|'port'|'industrial'|'suburb'|'hills'|'canyon'|'mountain'|'coast'|'desert'|'forest'|'airport'|'island', label: Vec2, poly: Vec2[] }[]
ROADS: { id, kind: 'highway'|'avenue'|'street'|'rural'|'mountain'|'dirt', width, points: TrackPoint[] }[]   // smooth, dense, incl. the race roads
TRACKS: TrackGeo[]                      // points run on the roads; `day: 'morning'|'noon'|'golden'|'sunset'|'overcast'`, `color`, `wetNight`
heightAt(x, z): number                  // ground height, roads carved in; negative = sea floor
getLots(): Lot[]                        // building plots of the whole map: { x, z, w, d, rot, h, kind, district }
lotsNear(x, z, r): Lot[]
districtAt(x, z): District | null
```

Stretches of a track, and shortcuts, can be a `bridge` (`road/bridge.ts`; a shortcut becomes a timber jetty). `STREAMS` carve
a creek with water. `gentle` on a shortcut that leaves at a small angle makes rivals aim at it in time. Track settings
(`road/settings.ts`) include `damp` for a wet road by day, `paint` for runway markings and `nightWater`. Models that only one
track uses go in their own GLB, loaded for that track only (`OWN` in `scenery/index.ts`).

## Racing

- **Day and night.** Every event can be raced by day (clean) or by night (`nightBonus` cash).
- **Grid of 8**: solo is you against 7 AI. Multiplayer is up to 6 players, AI fills the rest if the host wants.
- **Handling**: weight first, a little arcade. One tyre model for grip and slides, no scripted drift state. A handbrake tap
  eases the car to 15-35 degrees over more than half a second; steering and throttle hold the angle, and it differs per
  car. Countersteer help keeps it forgiving. A slide you steer into on the throttle pulls the car a bit further round
  than steering alone and costs some speed: the tool for corners you arrive at too fast. No exit boost; drifting fills nitro.
- **Rivals** drive and use nitro like people do and hardly adapt to you, so better parts decide races. Every map has four fixed
  events, Easy to Brutal (`Rounds` in `internal/game/tracks.go`): faster cars and better drivers. In a car just as good a
  strong player wins about 90, 50, 20 and 10% of them; 25 PR more turns most of those around. You outgrow a map.
- **Rounds and prestige**: round 1 runs from PR 100 to about 300. With every map won on Medium or harder and a car of PR 300
  you can prestige: all maps lock again and come back for PR 300 to 500, with bigger prizes. Everything you own stays. The
  third round, PR 480 to 600, is for the cars above the Phantom. Tracks where the field stays together have better drivers
  on Hard and Brutal (`sharp`).
- **Chase camera** follows the direction of travel, never the nose or the steering: in a slide the car turns in the
  picture, the picture stays calm.
- **Nitro** fills from drifting, slipstream, near misses, air and takedowns, slowly by itself.
- **Slipstream** behind another car gives a visible, audible pull.
- **Police** is an occasional surprise, never a constant: only at night, and only in about 4 of 10 night races (the server
  rolls `heat` 0-3). You notice a patrol ahead (lights, minimap) and would rather avoid it: keep your distance, take
  another line, or let a rival draw them. They chase whoever they catch, rivals too, and give up after a short while.
  Roadblocks always leave a fair gap. Busted only after really standing still next to them for several seconds.
- **Damage**: zones, engine, four tyres. Scrapes, dents, panels coming loose and flying off, smoke, blown tyres; the car
  gets slower and harder to drive, but always reaches the finish.
- **Best times and ghosts**: every track has a top 5, and your own best and the best of the other players drive along as
  see-through cars with the paint they had then, without collisions. Both belong to a season (`TimesSeason` in
  `internal/game/season.go`). A change that makes cars faster needs a new season, one that makes races slower does not;
  `bun tools/drive/pace.ts` tells which. Recordings are 10 samples a second, format in `web/src/race/ghost.ts`.
- **Style**: drift, air, near misses, takedowns, slipstream add up to a style score that pays a small capped bonus.
- **Track variety**: wide and narrow, dirt and gravel, different barriers, breakable props, jumps, shortcuts. Harbor Loop,
  the first race, stays small and plain.

## Progression and economy (server owns every number)

- **Parts** (`internal/game/parts.go`): seven slots (engine, turbo, gearbox, tires, suspension, brakes, nitro), each with the
  same shelf: the factory part, a street part, and two *kinds* in three grades (Sport, Race, Elite). The **grade** sets the PR
  and how far the stats go from stock to the car's maximum. The **kind** is a trade-off on top (`Tilt`): a giant turbo has more
  top speed and less acceleration than a quick one of the same grade. Both kinds of a grade cost the same and give the same PR.
  Every part is bought by itself for its full price, in any order, and stays in the garage of that car; it can be sold for 75%
  (`SellShare`), also in one go when buying its replacement (trade-in). Rivals drive random kinds too.
  `bun tools/drive/parts.ts` measures laps with every kind and some whole builds: each should win somewhere, lose somewhere.
  The part stands on the trolley in the garage as a 3D model (`tools/blender/cars/parts*.py` → `assets/models/parts/*.glb`, loaded
  when the garage opens; `ui/stage/partModel.ts` picks the engine that fits the car) and the tiles show a cut-out picture of the
  same model (`ui/stage/partPic.ts`).
- **PR (power rating)** of a car = `basePR + (maxPR - basePR) × weighted grades`. Stats per slot: top speed and acceleration
  from engine/turbo/gearbox; grip and handling from tires/suspension; braking from brakes/tires; nitro from nitro.
  Saves from before there were parts had levels 0–5; `fromLevels` turns them into the nearest better part.
- **Cars available now (26)**, fictional names only (no real brands): 3 starters (the free Pip, PR 100→190, and two under $6k),
  8 low-tier cars ($8k–24k, up to PR 258), 7 mid cars ($42k–70k, up to 392), the Regent ($110k, 455) as a step to the Phantom
  ($150k, 340→500) and, for those who want to go on, the Oni ($170k, 510), Tempesta ($190k, 520), Scythe ($220k, 530), Kami
  ($320k, 580), Leviathan ($380k, 590) and Wraith ($450k, 600). Nothing with a Phantom's power is cheaper than the Phantom,
  because stars 4 and 5 ask for that one. A car worth its money costs about as much per PR as its neighbours, or the balance
  test shows everybody buying the same one. Plus 6 **COMING SOON** cars, which rivals already drive.
- **Tracks available now (10)** in `world.ts` + catalog, gates from PR 100 to 280 in the first round. Three more
  **COMING SOON** pins at the map edges.
- **Power level of an event**: the player picks the AI power (`catalog.power`): from the track's `minPR` up to the
  active car's PR + `aboveOwn` (≈30), in steps of 10. Rewards scale with the chosen power, so every track stays
  replayable at every stage. Payout per place: `catalog.rewards.places` × base(power). Losing still pays a little:
  the game is always playable and never stuck. Multiplayer pays `mpBonus` extra.
- **Balance target**: a player who races at their own PR and wins ~60% of races completes the game (Phantom-class
  car fully upgraded) in **30–60 wins**; the Go balance test simulates this and asserts the range. The Phantom is enough for
  all five stars; a fully upgraded Wraith takes about 100 wins.
- Damage is per race only (no repair costs).
- **Stars (5)**, from server state, never drop: 1 first win · 2 any car PR ≥ 200 · 3 any car PR ≥ 300 ·
  4 own the high-end car · 5 a fully upgraded high-end car (PR 500) and a win at power ≥ 480. Reported with
  `PUT /stars` (seq strictly increasing) after the write that earns it, on session start, and retried until confirmed.
- **Gems** (the balance is shown by the hub, not in our bar; the shop opens from the dealership and garage; optional, game fully playable with 0): cash conversion (5 gems → modest cash), double-cash for the next
  3 races (10 gems), premium cosmetics unlocked per player (chrome/pearl/chameleon finishes, underglow, nitro flame
  colours; 15–40 gems). Never stars, never PR directly. Spend flow per the guide (idempotency key stored with the
  pending purchase, grant once per spendId, refund on failure, client posts `wallet` to the hub).

## HTTP API (JSON, session cookie)

All `/api/*` except `/api/session`, `/api/dev/login`, `/api/catalog`, `/api/config` answer 401 without a session.
Errors: `{ "error": "human readable message" }` with 4xx/5xx.

| Call | Body | Response |
|---|---|---|
| `GET /api/config` | | `{ appId, hubUrl, devLogin }` |
| `POST /api/session` | `{ token }` (launch JWT) | `Me` (sets cookie). Replayed/invalid token → 401 |
| `POST /api/dev/login` | `{ name }` (only when `DEV_LOGIN=true`) | `Me` (dev player, gems kept locally, hub calls stubbed) |
| `GET /api/catalog` | | `Catalog` |
| `GET /api/me` | | `Me` (refreshes `player.gems/title` from the hub at most every 30 s) |
| `POST /api/garage/select` | `{ carId }` | `Me` |
| `POST /api/garage/buy` | `{ carId }` | `Me` (400 not enough cash / coming soon / owned) |
| `POST /api/garage/part` | `{ carId, part, tradeIn? }` | `Me` (fits a part, buying it first; `tradeIn` sells the one it replaces) |
| `POST /api/garage/sell` | `{ carId, part }` | `Me` (75% back; a fitted part makes way for the factory one) |
| `POST /api/garage/cosmetic` | `{ carId, slot, value }` | `Me` (pays cash once per car+option; gem options need the unlock) |
| `GET /api/race/quote?track=&power=&time=` | | `Quote` |
| `POST /api/race/start` | `{ trackId, power, time }` | `RaceSetup` (solo; server picks 7 AI with CSPRNG) |
| `POST /api/race/finish` | `{ raceId, finished, place, timeMs, bestLapMs, damage, styleScore, ghost? }` | `RaceReward` (once per raceId; MP uses the server's standings for place). `ghost` = the recorded drive, base64, kept when it is a new best time |
| `POST /api/prestige` | `{}` | `Me`, in the next round |
| `GET /api/times?track=` | | `{ season, times: BestTime[] }`: the top 5, plus yourself when further down |
| `GET /api/ghosts?track=` | | `{ ghosts: GhostTime[] }`: your own best and the best of anybody else |
| `POST /api/gems/buy` | `{ offerId, idempotencyKey }` | `{ me: Me, gems: number }` (400 `Not enough gems` passed through) |

## WebSocket `/ws` (session cookie; JSON messages `{ t, ... }`)

Client → server:
- `ping {c}` → `pong {c, s}` (server epoch ms, for clock offset)
- `lobby.list` → `lobbies {lobbies: LobbyInfo[]}` (also pushed to everyone whenever any lobby changes)
- `lobby.create {trackId, power, time, ai}` (`ai` = how many AI may join, the grid never exceeds 8) → `lobby {lobby}`; `lobby.set {trackId?, power?, time?, ai?}` (host, open lobby; everyone gets unready); `lobby.join {lobbyId}`; `lobby.leave`; `lobby.ready {ready}`
- `lobby.start` (host only, ≥1 player) → everyone in the lobby gets `race.start {setup: RaceSetup}` (each player gets
  their own `you`/`remotes`; same `raceId`, `seed`, `opponents`, `hostId`, `startAt = now + 5000`). The server creates
  the race rows so `/api/race/finish` works for each player.
- In race (server relays to the other lobby members, adding `id` = sender player id):
  `s {p:[x,y,z], q:[x,y,z,w], v:[x,y,z], st, th, br, n, lap, prog, dmg}` ~15 Hz (own car state);
  `ai {cars:[{id, p, q, v, st, lap, prog, dmg}]}` (host only; police cars are in here too, with ids `cop-<n>`); `hit {target, imp:[x,y,z]}` (you hit a remote car; the
  target applies the impulse to itself); `fx {...}` (free-form effects, relayed as-is).
- `finish {timeMs}` (own car) / `finish {aiId, timeMs}` (host, for AI) → server broadcasts `finished {id, timeMs}`.
  When all humans finished, or 45 s after the first finisher, or everyone left: `race.results {standings: [{id, name,
  isAI, timeMs|null, place}]}`, and the lobby returns to `open`.
- Host leaves mid-race → server picks a new `hostId` and broadcasts `race.host {hostId}`; that client takes over the
  AI from the last relayed states.
- Server → client also: `lobby {lobby}` for your current lobby, `error {message}`.

Multiplayer is **local-first**: your car is simulated only on your client (zero input lag); remote cars are rendered
from relayed states with ~100 ms interpolation + extrapolation; collisions against remote cars push only you and send
a `hit` so they push themselves. Cheating is accepted (friends only).


In multiplayer the host simulates the AI and the police. A busted player just leaves the race as not finished.
