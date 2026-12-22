// Package mp runs multiplayer lobbies in memory and relays race state between their members over WebSockets.
package mp

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"log/slog"
	"net/http"
	"sync"
	"time"

	"github.com/coder/websocket"

	"nitrorush/internal/game"
	"nitrorush/internal/store"
)

const (
	MaxHumans     = 6
	MaxCars       = game.GridSize
	MaxAI         = MaxCars - 1
	StartDelay    = 5 * time.Second
	maxRaceLength = 20 * time.Minute
	placesTTL     = time.Hour
)

// Manager owns all lobbies and connections. One mutex guards all of it: lobby changes are rare and relaying
// only copies a slice of peers under the lock.
type Manager struct {
	store          *store.Store
	originPatterns []string
	ResultsTimeout time.Duration // after the first finisher

	mu      sync.Mutex
	clients map[string]*client // by player id
	lobbies map[string]*lobby
	places  map[string]*racePlaces // by race id
}

type racePlaces struct {
	at     time.Time
	places map[string]int
}

func New(st *store.Store, originPatterns []string) *Manager {
	return &Manager{
		store:          st,
		originPatterns: originPatterns,
		ResultsTimeout: 45 * time.Second,
		clients:        map[string]*client{},
		lobbies:        map[string]*lobby{},
		places:         map[string]*racePlaces{},
	}
}

type client struct {
	id, name string
	conn     *websocket.Conn
	send     chan []byte
	lobby    *lobby
	closed   chan struct{}
	once     sync.Once
}

func (c *client) close() {
	c.once.Do(func() { close(c.closed) })
}

// queue sends without blocking. A full buffer drops relayed state (the next update supersedes it), but a
// client that can't take control messages is too slow to play and gets disconnected.
func (c *client) queue(b []byte, droppable bool) {
	select {
	case c.send <- b:
	default:
		if !droppable {
			c.close()
		}
	}
}

// Serve upgrades an authenticated request to the game socket.
func (m *Manager) Serve(w http.ResponseWriter, r *http.Request, playerID, name string) {
	conn, err := websocket.Accept(w, r, &websocket.AcceptOptions{OriginPatterns: m.originPatterns})
	if err != nil {
		return
	}
	conn.SetReadLimit(64 << 10)
	c := &client{id: playerID, name: name, conn: conn, send: make(chan []byte, 256), closed: make(chan struct{})}

	m.mu.Lock()
	if old := m.clients[playerID]; old != nil {
		m.leaveLocked(old)
		old.close()
	}
	m.clients[playerID] = c
	m.mu.Unlock()

	ctx, cancel := context.WithCancel(r.Context())
	defer cancel()
	go m.writeLoop(ctx, c)
	go func() {
		select {
		case <-c.closed:
			cancel()
		case <-ctx.Done():
		}
	}()
	m.readLoop(ctx, c)

	c.close()
	m.mu.Lock()
	m.leaveLocked(c)
	if m.clients[playerID] == c {
		delete(m.clients, playerID)
	}
	m.mu.Unlock()
	conn.Close(websocket.StatusNormalClosure, "")
}

func (m *Manager) writeLoop(ctx context.Context, c *client) {
	ping := time.NewTicker(30 * time.Second)
	defer ping.Stop()
	for {
		select {
		case <-ctx.Done():
			return
		case b := <-c.send:
			wctx, cancel := context.WithTimeout(ctx, 5*time.Second)
			err := c.conn.Write(wctx, websocket.MessageText, b)
			cancel()
			if err != nil {
				c.close()
				return
			}
		case <-ping.C:
			pctx, cancel := context.WithTimeout(ctx, 10*time.Second)
			err := c.conn.Ping(pctx)
			cancel()
			if err != nil {
				c.close()
				return
			}
		}
	}
}

type inMsg struct {
	T       string          `json:"t"`
	C       json.RawMessage `json:"c"`
	TrackID string          `json:"trackId"`
	Power   int             `json:"power"`
	Time    string          `json:"time"`
	AI      int             `json:"ai"`
	LobbyID string          `json:"lobbyId"`
	Ready   bool            `json:"ready"`
	TimeMs  *int64          `json:"timeMs"`
	AIID    string          `json:"aiId"`
}

func (m *Manager) readLoop(ctx context.Context, c *client) {
	for {
		typ, data, err := c.conn.Read(ctx)
		if err != nil {
			return
		}
		if typ != websocket.MessageText {
			continue
		}
		var msg inMsg
		if err := json.Unmarshal(data, &msg); err != nil {
			c.queue(encode("error", "message", "invalid message"), false)
			continue
		}
		m.handle(ctx, c, msg, data)
	}
}

func (m *Manager) handle(ctx context.Context, c *client, msg inMsg, raw []byte) {
	switch msg.T {
	case "s", "ai", "hit", "fx":
		m.relay(c, msg.T, raw)
	case "ping":
		c.queue(encode("pong", "c", msg.C, "s", time.Now().UnixMilli()), false)
	case "lobby.list":
		m.mu.Lock()
		c.queue(m.lobbiesMsgLocked(), false)
		m.mu.Unlock()
	case "lobby.create":
		m.create(ctx, c, msg)
	case "lobby.set":
		m.set(ctx, c, raw)
	case "lobby.join":
		m.join(ctx, c, msg.LobbyID)
	case "lobby.leave":
		m.mu.Lock()
		m.leaveLocked(c)
		m.mu.Unlock()
	case "lobby.ready":
		m.ready(c, msg.Ready)
	case "lobby.start":
		m.start(ctx, c)
	case "finish":
		m.finish(c, msg)
	default:
		c.queue(encode("error", "message", "unknown message type "+msg.T), false)
	}
}

// relay forwards a race message to the other lobby members with the sender's id appended. The id goes last so
// it wins over any "id" the sender put in (JSON.parse keeps the last duplicate key).
func (m *Manager) relay(c *client, t string, raw []byte) {
	m.mu.Lock()
	l := c.lobby
	if l == nil || l.state != stateRacing || (t == "ai" && l.hostID != c.id) {
		m.mu.Unlock()
		return
	}
	peers := make([]*client, 0, len(l.members))
	for _, mb := range l.members {
		if mb.c != c {
			peers = append(peers, mb.c)
		}
	}
	m.mu.Unlock()
	out := withID(raw, c.id)
	if out == nil {
		return
	}
	for _, p := range peers {
		p.queue(out, t == "s" || t == "ai")
	}
}

func withID(raw []byte, id string) []byte {
	body := bytes.TrimSpace(raw)
	if len(body) < 2 || body[0] != '{' || body[len(body)-1] != '}' {
		return nil
	}
	idJSON, _ := json.Marshal(id)
	out := make([]byte, 0, len(body)+len(idJSON)+8)
	out = append(out, body[:len(body)-1]...)
	if len(bytes.TrimSpace(body[1:len(body)-1])) > 0 {
		out = append(out, ',')
	}
	out = append(out, `"id":`...)
	out = append(out, idJSON...)
	return append(out, '}')
}

// encode builds {"t": t, k1: v1, …}.
func encode(t string, kv ...any) []byte {
	m := make(map[string]any, len(kv)/2+1)
	m["t"] = t
	for i := 0; i+1 < len(kv); i += 2 {
		m[kv[i].(string)] = kv[i+1]
	}
	b, err := json.Marshal(m)
	if err != nil {
		slog.Error("mp encode", "type", t, "err", err)
	}
	return b
}

func (c *client) fail(err error) {
	msg := "something went wrong"
	var ue game.UserError
	if errors.As(err, &ue) {
		msg = ue.Error()
	} else {
		slog.Error("mp", "player", c.id, "err", err)
	}
	c.queue(encode("error", "message", msg), false)
}

// Place returns the player's place in an MP race as the server ranked it.
func (m *Manager) Place(raceID, playerID string) (int, bool) {
	m.mu.Lock()
	defer m.mu.Unlock()
	rp := m.places[raceID]
	if rp == nil {
		return 0, false
	}
	p, ok := rp.places[playerID]
	return p, ok
}

// WaitPlace waits briefly for the server's place, since the HTTP finish may overtake the WS finish message.
func (m *Manager) WaitPlace(ctx context.Context, raceID, playerID string, wait time.Duration) (int, bool) {
	deadline := time.Now().Add(wait)
	for {
		if p, ok := m.Place(raceID, playerID); ok {
			return p, true
		}
		if time.Now().After(deadline) {
			return 0, false
		}
		select {
		case <-ctx.Done():
			return 0, false
		case <-time.After(50 * time.Millisecond):
		}
	}
}

func (m *Manager) setPlaceLocked(raceID, playerID string, place int) {
	rp := m.places[raceID]
	if rp == nil {
		for id, old := range m.places {
			if time.Since(old.at) > placesTTL {
				delete(m.places, id)
			}
		}
		rp = &racePlaces{at: time.Now(), places: map[string]int{}}
		m.places[raceID] = rp
	}
	rp.places[playerID] = place
}
