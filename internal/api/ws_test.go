package api

import (
	"context"
	"encoding/json"
	"net/http"
	"strings"
	"testing"
	"time"

	"github.com/coder/websocket"

	"nitrorush/internal/game"
	"nitrorush/internal/mp"
)

type wsClient struct {
	t    *testing.T
	conn *websocket.Conn
	id   string
}

func (e *testEnv) ws(t *testing.T, name string) *wsClient {
	c := e.client(t)
	var me meResp
	c.must("POST", "/api/dev/login", map[string]any{"name": name}, &me)
	url := strings.Replace(e.http.URL, "http", "ws", 1) + "/ws"
	conn, _, err := websocket.Dial(context.Background(), url, &websocket.DialOptions{
		HTTPHeader: http.Header{"Cookie": {c.cookieHeader()}},
	})
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { conn.CloseNow() })
	return &wsClient{t: t, conn: conn, id: me.Player.ID}
}

func (w *wsClient) send(msg map[string]any) {
	w.t.Helper()
	b, _ := json.Marshal(msg)
	if err := w.conn.Write(context.Background(), websocket.MessageText, b); err != nil {
		w.t.Fatal(err)
	}
}

// expect reads until a message of type t arrives, skipping others.
func (w *wsClient) expect(t string) map[string]json.RawMessage {
	w.t.Helper()
	ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
	defer cancel()
	for {
		_, data, err := w.conn.Read(ctx)
		if err != nil {
			w.t.Fatalf("waiting for %q: %v", t, err)
		}
		var msg map[string]json.RawMessage
		if err := json.Unmarshal(data, &msg); err != nil {
			w.t.Fatal(err)
		}
		if string(msg["t"]) == `"`+t+`"` {
			return msg
		}
	}
}

func field[T any](t *testing.T, msg map[string]json.RawMessage, key string) T {
	t.Helper()
	var v T
	if err := json.Unmarshal(msg[key], &v); err != nil {
		t.Fatalf("field %s: %v", key, err)
	}
	return v
}

func TestMultiplayerFlow(t *testing.T) {
	e := newEnv(t)
	e.srv.MP.ResultsTimeout = 500 * time.Millisecond
	ann, ben := e.ws(t, "Ann"), e.ws(t, "Ben")

	ann.send(map[string]any{"t": "ping", "c": 123})
	if pong := ann.expect("pong"); string(pong["c"]) != "123" {
		t.Fatalf("pong %v", pong)
	}

	ann.send(map[string]any{"t": "lobby.create", "trackId": "harbor-loop", "power": 100, "ai": 2})
	lobby := field[mp.LobbyInfo](t, ann.expect("lobby"), "lobby")
	if lobby.HostID != ann.id || len(lobby.Players) != 1 || lobby.Max != mp.MaxHumans || lobby.Time != game.Day {
		t.Fatalf("lobby %+v", lobby)
	}
	ben.send(map[string]any{"t": "lobby.list"})
	if list := field[[]mp.LobbyInfo](t, ben.expect("lobbies"), "lobbies"); len(list) != 1 || list[0].ID != lobby.ID {
		t.Fatalf("lobbies %+v", list)
	}
	ben.send(map[string]any{"t": "lobby.join", "lobbyId": lobby.ID})
	ben.expect("lobby")
	ben.send(map[string]any{"t": "lobby.set", "power": 120})
	if msg := field[string](t, ben.expect("error"), "message"); !strings.Contains(msg, "host") {
		t.Fatalf("guest changed the lobby: %q", msg)
	}
	ann.send(map[string]any{"t": "lobby.set", "time": "night", "power": 120})
	for {
		l := field[mp.LobbyInfo](t, ben.expect("lobby"), "lobby")
		if l.Time == game.Night && l.Power == 120 && l.TrackID == "harbor-loop" && l.AI == 2 {
			break
		}
	}
	// A change in the garage shows up in the lobby.
	garage := e.client(t)
	garage.must("POST", "/api/dev/login", map[string]any{"name": "Ben"}, nil)
	garage.must("POST", "/api/garage/part", map[string]any{"carId": game.StarterCarID, "part": "engine-street"}, nil)
	for {
		l := field[mp.LobbyInfo](t, ben.expect("lobby"), "lobby")
		if len(l.Players) == 2 && l.Players[1].PR > 100 {
			break
		}
	}
	ben.send(map[string]any{"t": "lobby.ready", "ready": true})
	for {
		l := field[mp.LobbyInfo](t, ann.expect("lobby"), "lobby")
		if len(l.Players) == 2 && l.Players[1].Ready {
			break
		}
	}

	ben.send(map[string]any{"t": "lobby.start"})
	if msg := field[string](t, ben.expect("error"), "message"); !strings.Contains(msg, "host") {
		t.Fatalf("non-host start: %q", msg)
	}
	ann.send(map[string]any{"t": "lobby.start"})
	sa := field[game.RaceSetup](t, ann.expect("race.start"), "setup")
	sb := field[game.RaceSetup](t, ben.expect("race.start"), "setup")
	if sa.RaceID != sb.RaceID || sa.Seed != sb.Seed || sa.Mode != "mp" || sa.Time != game.Night || sa.Heat != sb.Heat || sa.HostID != ann.id || sa.StartAt == 0 ||
		sa.You.ID != ann.id || sb.You.ID != ben.id || len(sa.Remotes) != 1 || sa.Remotes[0].ID != ben.id ||
		len(sa.Opponents) != 2 || sa.Opponents[0].ID != sb.Opponents[0].ID {
		t.Fatalf("setups:\n%+v\n%+v", sa, sb)
	}

	// Relay adds the sender id; only the host may send AI state.
	ann.send(map[string]any{"t": "s", "p": []float64{1, 2, 3}, "id": "spoofed"})
	s := ben.expect("s")
	if field[string](t, s, "id") != ann.id || string(s["p"]) != "[1,2,3]" {
		t.Fatalf("relayed %v", s)
	}
	ben.send(map[string]any{"t": "ai", "cars": []any{}})
	ann.send(map[string]any{"t": "ai", "cars": []any{map[string]any{"id": "ai-1"}}})
	if ai := ben.expect("ai"); field[string](t, ai, "id") != ann.id {
		t.Fatalf("ai relay %v", ai)
	}
	ben.send(map[string]any{"t": "hit", "target": ann.id, "imp": []float64{0, 0, 5}})
	if hit := ann.expect("hit"); field[string](t, hit, "id") != ben.id {
		t.Fatalf("hit relay %v", hit)
	}

	// Finishes: AI first, then Ben, then Ann; ai-2 never finishes.
	ann.send(map[string]any{"t": "finish", "aiId": "ai-1", "timeMs": 150_000})
	ben.expect("finished")
	ben.send(map[string]any{"t": "finish", "timeMs": 160_000})
	ann.send(map[string]any{"t": "finish", "timeMs": 170_000})
	results := field[[]mp.Standing](t, ben.expect("race.results"), "standings")
	want := []string{"ai-1", ben.id, ann.id, "ai-2"}
	for i, s := range results {
		if s.ID != want[i] || s.Place != i+1 {
			t.Fatalf("standings %+v", results)
		}
	}
	if results[3].TimeMs != nil {
		t.Fatal("DNF must have no time")
	}

	// The HTTP finish uses the server's place, whatever the client claims.
	e.later(10 * time.Minute)
	benHTTP := e.client(t)
	benHTTP.must("POST", "/api/dev/login", map[string]any{"name": "Ben"}, nil)
	var reward raceReward
	benHTTP.must("POST", "/api/race/finish", map[string]any{"raceId": sb.RaceID, "place": 1, "timeMs": 160_000}, &reward)
	want2 := game.Payout(120, 2, game.PayoutOpts{CarPR: sb.You.Car.PR, MP: true, Time: game.Night})
	if reward.Place != 2 || reward.Cash != want2 {
		t.Fatalf("mp reward %+v, want place 2 cash %d", reward, want2)
	}

	// Second race: the host leaves mid-race and Ben takes over the AI.
	ann.expect("lobby")
	ann.send(map[string]any{"t": "lobby.start"})
	ann.expect("race.start")
	ben.expect("race.start")
	ann.send(map[string]any{"t": "lobby.leave"})
	if host := ben.expect("race.host"); field[string](t, host, "hostId") != ben.id {
		t.Fatalf("race.host %v", host)
	}
	ben.send(map[string]any{"t": "finish", "timeMs": 100_000})
	results = field[[]mp.Standing](t, ben.expect("race.results"), "standings")
	if results[0].ID != ben.id {
		t.Fatalf("standings %+v", results)
	}

	// The last member leaving removes the lobby.
	ben.send(map[string]any{"t": "lobby.leave"})
	for {
		if list := field[[]mp.LobbyInfo](t, ann.expect("lobbies"), "lobbies"); len(list) == 0 {
			break
		}
	}
}

func TestWSRequiresSession(t *testing.T) {
	e := newEnv(t)
	url := strings.Replace(e.http.URL, "http", "ws", 1) + "/ws"
	_, res, err := websocket.Dial(context.Background(), url, nil)
	if err == nil || res == nil || res.StatusCode != 401 {
		t.Fatalf("dial without session: %v %v", err, res)
	}
}
