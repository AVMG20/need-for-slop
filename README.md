# Need for Slop

Cel-shaded street racing for the [Polynux](https://polymarket.avmg.nl) hub: Go server, three.js client, SQLite.
Design, contracts and file ownership are in [docs/DESIGN.md](docs/DESIGN.md), the hub's rules in [docs/polynux-guide.md](docs/polynux-guide.md).

## Run

```sh
go run .                          # server on :8080, reads .env
cd web && bun install && bun run dev   # client on :5173
```

Open `http://localhost:5173/?dev=Alice` to play as a local player (50 local gems, no hub calls). Two names in two windows
give you a multiplayer lobby. `race.html?track=canyon-run&time=night` starts a race without the menus.

`.env`: `PNX_HUB_URL`, `PNX_APP_ID`, `PNX_APP_KEY`. Without a key only local players work. Other settings: `PORT`,
`DATA_DIR` (default `./data`), `DEV_LOGIN`, `SESSION_SECRET`, `PUBLIC_URL`, `APP_ENV`.

## Test and build

```sh
go test ./...                     # rules, API, hub, multiplayer; -run Balance -v prints the progression timeline
cd web && bun run typecheck
cd web && bun run build           # writes web/dist (gzipped), embedded by the next `go build`
cd tools/shot && bun shot.mjs <url> <outPrefix> 1600x900 'wait|3000;shot|a'
```

- Numbers (cars, prices, payouts, PR) live in `internal/game`.
- The map, roads and races live in `web/src/shared/worldData.ts`; run `bun scripts/track-lengths.ts` in `web/` after changing them.
- Models are made in Blender: `tools/blender/cars/b.sh`, `tools/blender/scenery/build.sh`.

## Deploy

One container (`Dockerfile`): `/data` holds the database, port 8080, health check `/up`. Set `PNX_APP_KEY`, `SESSION_SECRET`
and `PUBLIC_URL`.
