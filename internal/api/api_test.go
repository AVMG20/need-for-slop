package api

import (
	"context"
	"errors"
	"testing"
	"time"

	"nitrorush/internal/game"
	"nitrorush/internal/store"
)

type meResp struct {
	Player struct {
		ID    string
		Name  string
		Gems  int
		Title string
	}
	Cash           int64
	Wins           int
	Races          int
	Stars          int
	BestPR         int
	ActiveCarID    string
	Cars           []ownedCar
	BoostRacesLeft int
	TrackRecords   map[string]int64
}

func TestDevPlayerFlow(t *testing.T) {
	e := newEnv(t)
	c := e.client(t)

	c.errorFor("GET", "/api/me", nil, 401, "Not signed in")
	var me meResp
	c.must("POST", "/api/dev/login", map[string]any{"name": "Alice"}, &me)
	if me.Cash != game.StartCash || me.Player.Gems != 50 || len(me.Cars) != 1 || me.ActiveCarID != game.StarterCarID || me.BestPR != 100 {
		t.Fatalf("new player: %+v", me)
	}

	var cat game.Catalog
	c.must("GET", "/api/catalog", nil, &cat)
	if len(cat.Cars) < 26 || len(cat.Tracks) != 13 || len(cat.Stars) != 5 {
		t.Fatalf("catalog: %d cars, %d tracks, %d stars", len(cat.Cars), len(cat.Tracks), len(cat.Stars))
	}

	// Garage: upgrade, a cosmetic, a car we can't afford, a coming-soon car.
	next := me.Cars[0].Shop["engine-street"]
	c.must("POST", "/api/garage/part", map[string]any{"carId": game.StarterCarID, "part": "engine-street"}, &me)
	if me.Cars[0].Fitted.Part(game.Engine).ID != "engine-street" || me.Cash != game.StartCash-next.Price || me.Cars[0].PR != next.PR || !me.Cars[0].Shop["engine-street"].Owned {
		t.Fatalf("after upgrade: %+v", me.Cars[0])
	}
	c.must("POST", "/api/garage/cosmetic", map[string]any{"carId": game.StarterCarID, "slot": "spoiler", "value": 1}, &me)
	if me.Cars[0].Cosmetics.Spoiler != 1 || me.Cash != game.StartCash-next.Price-600 {
		t.Fatalf("after spoiler: cash %d", me.Cash)
	}
	c.must("POST", "/api/garage/part", map[string]any{"carId": game.StarterCarID, "part": "brakes-street"}, &me)
	c.must("POST", "/api/garage/sell", map[string]any{"carId": game.StarterCarID, "part": "brakes-street"}, &me)
	if brakes := me.Cars[0].Shop["brakes-street"]; brakes.Owned || me.Cars[0].Fitted.Part(game.Brakes).ID != "brakes-stock" || me.Cash != game.StartCash-next.Price-600-brakes.Price+brakes.Sell {
		t.Fatalf("after selling the brakes: cash %d", me.Cash)
	}
	c.errorFor("POST", "/api/garage/sell", map[string]any{"carId": game.StarterCarID, "part": "brakes-street"}, 400, "don't have that part")
	c.errorFor("POST", "/api/garage/buy", map[string]any{"carId": "valkyr-stiletto"}, 400, "Not enough cash")
	c.errorFor("POST", "/api/garage/buy", map[string]any{"carId": "celeste-zenith"}, 400, "coming soon")
	c.errorFor("POST", "/api/garage/cosmetic", map[string]any{"carId": game.StarterCarID, "slot": "finish", "value": "chrome"}, 400, "gems")

	// Race: invalid events, then a win paid exactly once.
	c.errorFor("POST", "/api/race/start", map[string]any{"trackId": "summit-pass", "power": 400}, 400, "Reach PR 280")
	c.errorFor("POST", "/api/race/start", map[string]any{"trackId": "harbor-loop", "power": 200}, 400, "Reload the game")
	var quote struct {
		Power   int
		Payouts []int64
	}
	c.must("GET", "/api/race/quote?track=harbor-loop&power=100", nil, &quote)
	if len(quote.Payouts) != game.GridSize || quote.Payouts[0] != game.Base(100) {
		t.Fatalf("quote %+v", quote)
	}
	var setup game.RaceSetup
	c.must("POST", "/api/race/start", map[string]any{"trackId": "harbor-loop", "power": 100}, &setup)
	if len(setup.Opponents) != game.GridSize-1 || setup.Time != game.Day || setup.Heat != 0 || setup.Laps != 3 || setup.You.ID != me.Player.ID || setup.Mode != "solo" {
		t.Fatalf("setup %+v", setup)
	}
	finish := map[string]any{"raceId": setup.RaceID, "place": 1, "timeMs": 150_000, "bestLapMs": 49_000, "damage": 0.1}
	c.errorFor("POST", "/api/race/finish", finish, 400, "too soon")
	e.later(10 * time.Minute)
	c.errorFor("POST", "/api/race/finish", map[string]any{"raceId": setup.RaceID, "place": 1, "timeMs": 20_000}, 400, "Impossible")
	c.errorFor("POST", "/api/race/finish", map[string]any{"raceId": "nope", "place": 1, "timeMs": 150_000}, 400, "Unknown race")
	cashBefore := me.Cash
	var reward raceReward
	c.must("POST", "/api/race/finish", finish, &reward)
	if reward.Place != 1 || reward.Cash != game.Base(100) || reward.TotalCash != cashBefore+reward.Cash ||
		reward.Wins != 1 || reward.Stars != 1 || !reward.StarUp || !reward.NewRecord {
		t.Fatalf("reward %+v", reward)
	}
	c.errorFor("POST", "/api/race/finish", finish, 400, "already finished")

	// A night race brings the police and pays more; style adds a bonus.
	c.errorFor("POST", "/api/race/start", map[string]any{"trackId": "harbor-loop", "power": 100, "time": "noon"}, 400, "day or night")
	c.must("POST", "/api/race/start", map[string]any{"trackId": "harbor-loop", "power": 100, "time": "night"}, &setup)
	if setup.Time != game.Night || setup.Heat > 1 {
		t.Fatalf("night setup %+v", setup)
	}
	e.later(10 * time.Minute)
	c.must("POST", "/api/race/finish", map[string]any{"raceId": setup.RaceID, "finished": true, "place": 2, "timeMs": 160_000, "styleScore": 5_000}, &reward)
	opts := game.PayoutOpts{CarPR: setup.You.Car.PR, Time: game.Night}
	if style := game.StyleCash(100, 5_000, opts); style == 0 || reward.StyleCash != style || reward.Cash != game.Payout(100, 2, opts)+style {
		t.Fatalf("night reward %+v", reward)
	}

	// Another player can't finish Alice's race.
	bob := e.client(t)
	bob.must("POST", "/api/dev/login", map[string]any{"name": "Bob"}, nil)
	bob.errorFor("POST", "/api/race/finish", finish, 400, "Unknown race")

	c.must("GET", "/api/me", nil, &me)
	if me.Wins != 1 || me.Races != 2 || me.Stars != 1 || me.TrackRecords["harbor-loop"] != 150_000 {
		t.Fatalf("me after race: %+v", me)
	}

	// Bob is slower with a ghost; both are on the board, and each gets the other's ghost plus their own.
	bob.must("POST", "/api/race/start", map[string]any{"trackId": "harbor-loop", "power": 100, "time": "day"}, &setup)
	e.later(20 * time.Minute)
	bob.must("POST", "/api/race/finish", map[string]any{"raceId": setup.RaceID, "finished": true, "place": 1, "timeMs": 155_000, "ghost": []byte("drive")}, &reward)
	var board struct{ Times []store.BestTime }
	bob.must("GET", "/api/times?track=harbor-loop", nil, &board)
	if len(board.Times) != 2 || board.Times[0].Name != "Alice" || board.Times[0].TimeMs != 150_000 || board.Times[1].Name != "Bob" || board.Times[1].Car.CarID != game.StarterCarID {
		t.Fatalf("board %+v", board)
	}
	var ghosts struct{ Ghosts []store.Ghost }
	c.must("GET", "/api/ghosts?track=harbor-loop", nil, &ghosts)
	if len(ghosts.Ghosts) != 1 || ghosts.Ghosts[0].Name != "Bob" || string(ghosts.Ghosts[0].Data) != "drive" {
		t.Fatalf("ghosts %+v", ghosts)
	}
	c.errorFor("GET", "/api/times?track=nowhere", nil, 400, "Unknown track")

	// A new season clears the records but nothing else.
	old := game.Profile{Cash: 5, Wins: 3, Season: game.TimesSeason - 1, Records: map[string]int64{"harbor-loop": 1}}
	if old.Loaded(); len(old.Records) != 0 || old.Season != game.TimesSeason || old.Wins != 3 || old.Cash != 5 {
		t.Fatalf("after a new season: %+v", old)
	}

	// Rich enough to reach the top: stars follow the state.
	if _, _, err := e.store.Update(context.Background(), me.Player.ID, func(tx *store.Tx) error {
		tx.Player.Profile.Cash = 10_000_000
		tx.Player.Profile.Prestige = 1
		return nil
	}); err != nil {
		t.Fatal(err)
	}
	c.must("POST", "/api/garage/buy", map[string]any{"carId": game.HighEndCarID}, &me)
	if me.Stars != 4 || me.ActiveCarID != game.HighEndCarID {
		t.Fatalf("after buying the hypercar: stars %d, active %s", me.Stars, me.ActiveCarID)
	}
	for _, part := range []string{"engine-big-elite", "turbo-quick-elite", "transmission-long-elite", "tires-slick-elite", "suspension-drift-elite", "brakes-disc-elite", "nitro-shot-elite"} {
		c.must("POST", "/api/garage/part", map[string]any{"carId": game.HighEndCarID, "part": part}, &me)
	}
	c.errorFor("POST", "/api/garage/part", map[string]any{"carId": game.HighEndCarID, "part": "nitro-warp"}, 400, "Unknown part")
	if me.BestPR != 500 || me.Stars != 4 {
		t.Fatalf("maxed hypercar: PR %d stars %d", me.BestPR, me.Stars)
	}
	c.must("POST", "/api/race/start", map[string]any{"trackId": "summit-pass", "power": 500}, &setup)
	c.must("POST", "/api/race/finish", map[string]any{"raceId": setup.RaceID, "place": 1, "timeMs": 120_000}, &reward)
	if reward.Stars != 5 || !reward.StarUp {
		t.Fatalf("legend star: %+v", reward)
	}
	c.must("POST", "/api/garage/select", map[string]any{"carId": game.StarterCarID}, &me)
	if me.Stars != 5 || me.ActiveCarID != game.StarterCarID {
		t.Fatalf("stars must not drop: %+v", me.Stars)
	}
}

func TestLeavingARace(t *testing.T) {
	e := newEnv(t)
	c := e.client(t)
	c.must("POST", "/api/dev/login", map[string]any{"name": "Alice"}, nil)
	leave := func(after time.Duration) (r raceReward) {
		var setup game.RaceSetup
		c.must("POST", "/api/race/start", map[string]any{"trackId": "harbor-loop", "power": 100}, &setup)
		e.later(after)
		c.must("POST", "/api/race/finish", map[string]any{"raceId": setup.RaceID, "finished": false}, &r)
		return r
	}
	if r := leave(0); r.Cash != 0 {
		t.Fatalf("leaving at the start paid %d", r.Cash)
	}
	if r := leave(5 * time.Minute); r.Cash == 0 || r.Wins != 0 || r.Place != game.GridSize {
		t.Fatalf("a driven race pays last place, got %+v", r)
	}
}

func TestStaticAndHeaders(t *testing.T) {
	e := newEnv(t)
	c := e.client(t)
	for _, path := range []string{"/", "/garage/whatever"} {
		res, err := c.http.Get(e.http.URL + path)
		if err != nil {
			t.Fatal(err)
		}
		res.Body.Close()
		if res.StatusCode != 200 || res.Header.Get("Cache-Control") != "no-cache" ||
			res.Header.Get("Content-Security-Policy") != "frame-ancestors 'self' https://polymarket.avmg.nl" {
			t.Fatalf("%s: %d %v", path, res.StatusCode, res.Header)
		}
	}
	res, _ := c.http.Get(e.http.URL + "/assets/missing.js")
	res.Body.Close()
	if res.StatusCode != 404 {
		t.Fatalf("missing asset: %d", res.StatusCode)
	}
	res, _ = c.http.Get(e.http.URL + "/up")
	res.Body.Close()
	if res.StatusCode != 200 {
		t.Fatalf("/up: %d", res.StatusCode)
	}
}

func TestLaunchToken(t *testing.T) {
	e := newEnv(t)
	h := e.hub
	h.gems["hub-p1"] = 42
	now := time.Now()

	c := e.client(t)
	valid := h.token(t, "hub-p1", testAppID, now.Add(5*time.Minute), "jti-1")
	var me meResp
	c.must("POST", "/api/session", map[string]any{"token": valid}, &me)
	if me.Player.Name != "Player hub-p1" || me.Player.Gems != 42 {
		t.Fatalf("me %+v", me.Player)
	}
	c.must("GET", "/api/me", nil, &me)

	other := e.client(t)
	other.errorFor("POST", "/api/session", map[string]any{"token": valid}, 401, "already used")
	other.errorFor("POST", "/api/session", map[string]any{"token": h.token(t, "hub-p1", "other-app", now.Add(5*time.Minute), "jti-2")}, 401, "Invalid")
	other.errorFor("POST", "/api/session", map[string]any{"token": h.token(t, "hub-p1", testAppID, now.Add(-time.Minute), "jti-3")}, 401, "Invalid")
	other.errorFor("POST", "/api/session", map[string]any{"token": "not.a.jwt"}, 401, "Invalid")
	// Within the 30 s clock tolerance.
	other.must("POST", "/api/session", map[string]any{"token": h.token(t, "hub-p1", testAppID, now.Add(-10*time.Second), "jti-4")}, nil)

	// A token signed by someone else.
	forger := newFakeHub(t)
	forged := forger.token(t, "hub-p1", testAppID, now.Add(5*time.Minute), "jti-5")
	other.errorFor("POST", "/api/session", map[string]any{"token": forged}, 401, "Invalid")
}

func TestGemPurchases(t *testing.T) {
	e := newEnv(t)
	h := e.hub
	h.gems["hub-p1"] = 30
	c := e.client(t)
	var me meResp
	c.must("POST", "/api/session", map[string]any{"token": h.token(t, "hub-p1", testAppID, time.Now().Add(time.Minute), "j1")}, &me)

	type buyResp struct {
		Me   meResp
		Gems int
	}
	var r buyResp
	buy := map[string]any{"offerId": "double-cash", "idempotencyKey": "key-00000001"}
	c.must("POST", "/api/gems/buy", buy, &r)
	c.must("POST", "/api/gems/buy", buy, &r) // retry with the same key
	if r.Gems != 20 || r.Me.BoostRacesLeft != 3 || h.gems["hub-p1"] != 20 || len(h.spends) != 1 {
		t.Fatalf("idempotent buy: gems %d, boost %d, hub gems %d, spends %d", r.Gems, r.Me.BoostRacesLeft, h.gems["hub-p1"], len(h.spends))
	}
	c.errorFor("POST", "/api/gems/buy", map[string]any{"offerId": "cash-bundle", "idempotencyKey": "key-00000001"}, 409, "another offer")
	c.errorFor("POST", "/api/gems/buy", map[string]any{"offerId": "finish-chrome", "idempotencyKey": "key-00000002"}, 400, "Not enough gems")

	// Granting fails: the spend is refunded and the purchase not delivered.
	e.srv.failGrant = func() error { return errors.New("disk full") }
	cashBefore := r.Me.Cash
	c.errorFor("POST", "/api/gems/buy", map[string]any{"offerId": "cash-bundle", "idempotencyKey": "key-00000003"}, 500, "refunded")
	e.srv.failGrant = nil
	c.must("GET", "/api/me", nil, &me)
	if h.gems["hub-p1"] != 20 || len(h.refunded) != 1 || me.Cash != cashBefore {
		t.Fatalf("after refund: hub gems %d, refunds %d, cash %d", h.gems["hub-p1"], len(h.refunded), me.Cash)
	}
	c.errorFor("POST", "/api/gems/buy", map[string]any{"offerId": "cash-bundle", "idempotencyKey": "key-00000003"}, 409, "refunded")

	c.must("POST", "/api/gems/buy", map[string]any{"offerId": "cash-bundle", "idempotencyKey": "key-00000004"}, &r)
	if r.Me.Cash != cashBefore+game.Base(100) || r.Gems != 15 {
		t.Fatalf("cash bundle: cash %d gems %d", r.Me.Cash, r.Gems)
	}

	// Dev players spend local gems with the same rules.
	dev := e.client(t)
	dev.must("POST", "/api/dev/login", map[string]any{"name": "Dee"}, nil)
	dev.must("POST", "/api/gems/buy", map[string]any{"offerId": "finish-pearl", "idempotencyKey": "dev-key-0001"}, &r)
	dev.must("POST", "/api/gems/buy", map[string]any{"offerId": "finish-pearl", "idempotencyKey": "dev-key-0001"}, &r)
	if r.Gems != 35 || r.Me.Player.Gems != 35 {
		t.Fatalf("dev gems %d", r.Gems)
	}
	dev.errorFor("POST", "/api/gems/buy", map[string]any{"offerId": "finish-pearl", "idempotencyKey": "dev-key-0002"}, 400, "already unlocked")
	dev.must("POST", "/api/garage/cosmetic", map[string]any{"carId": game.StarterCarID, "slot": "finish", "value": "pearl"}, nil)
}

func TestStarsReachHub(t *testing.T) {
	e := newEnv(t)
	h := e.hub
	c := e.client(t)
	c.must("POST", "/api/session", map[string]any{"token": h.token(t, "hub-p2", testAppID, time.Now().Add(time.Minute), "s1")}, nil)
	var setup game.RaceSetup
	c.must("POST", "/api/race/start", map[string]any{"trackId": "downtown-dash", "power": 100}, &setup)
	e.later(10 * time.Minute)
	c.must("POST", "/api/race/finish", map[string]any{"raceId": setup.RaceID, "place": 1, "timeMs": 100_000}, nil)

	h.mu.Lock()
	got := h.stars["hub-p2"]
	h.mu.Unlock()
	if got[0] != 1 || got[1] <= 0 {
		t.Fatalf("hub stars %v", got)
	}
	pending, _ := e.store.PendingStars(context.Background())
	if len(pending) != 0 {
		t.Fatalf("unconfirmed reports: %+v", pending)
	}

	// A new session re-reports with a higher seq.
	c.must("POST", "/api/session", map[string]any{"token": h.token(t, "hub-p2", testAppID, time.Now().Add(time.Minute), "s2")}, nil)
	deadline := time.Now().Add(2 * time.Second)
	for {
		h.mu.Lock()
		again := h.stars["hub-p2"]
		h.mu.Unlock()
		if again[1] > got[1] {
			break
		}
		if time.Now().After(deadline) {
			t.Fatal("stars not re-reported on session start")
		}
		time.Sleep(20 * time.Millisecond)
	}
}
