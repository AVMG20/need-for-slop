package api

import (
	"bytes"
	"crypto/ecdsa"
	"crypto/elliptic"
	"crypto/rand"
	"encoding/base64"
	"encoding/json"
	"io"
	"net/http"
	"net/http/cookiejar"
	"net/http/httptest"
	"strings"
	"sync"
	"testing"
	"testing/fstest"
	"time"

	"github.com/golang-jwt/jwt/v5"

	"nitrorush/internal/config"
	"nitrorush/internal/store"
)

const testAppID = "nitrorush"

// fakeHub implements the parts of the Polynux API the server uses, plus the JWKS.
type fakeHub struct {
	t   *testing.T
	srv *httptest.Server
	key *ecdsa.PrivateKey

	mu        sync.Mutex
	gems      map[string]int
	spends    map[string]fakeSpend // by idempotency key
	refunded  map[string]bool
	stars     map[string][2]int64 // player → {stars, seq}
	starCalls int
	manifests int
}

type fakeSpend struct {
	id     string
	player string
	amount int
}

func newFakeHub(t *testing.T) *fakeHub {
	key, err := ecdsa.GenerateKey(elliptic.P256(), rand.Reader)
	if err != nil {
		t.Fatal(err)
	}
	h := &fakeHub{t: t, key: key, gems: map[string]int{}, spends: map[string]fakeSpend{}, refunded: map[string]bool{}, stars: map[string][2]int64{}}
	mux := http.NewServeMux()
	mux.HandleFunc("GET /.well-known/jwks.json", h.jwks)
	mux.HandleFunc("PUT /api/v1/manifest", h.app(func(w http.ResponseWriter, r *http.Request, body map[string]any) {
		h.manifests++
		writeJSON(w, 200, map[string]any{"games": []any{}})
	}))
	mux.HandleFunc("GET /api/v1/ping", h.app(func(w http.ResponseWriter, r *http.Request, _ map[string]any) {
		writeJSON(w, 200, map[string]any{"ok": true})
	}))
	mux.HandleFunc("GET /api/v1/players/{id}", h.app(func(w http.ResponseWriter, r *http.Request, _ map[string]any) {
		id := r.PathValue("id")
		writeJSON(w, 200, map[string]any{"id": id, "name": "Hub " + id, "image": nil, "gems": h.gems[id], "stars": 0, "title": "Racer"})
	}))
	mux.HandleFunc("POST /api/v1/gems/spend", h.app(h.spend))
	mux.HandleFunc("POST /api/v1/gems/refund", h.app(h.refund))
	mux.HandleFunc("PUT /api/v1/stars", h.app(h.setStars))
	h.srv = httptest.NewServer(mux)
	t.Cleanup(h.srv.Close)
	return h
}

func hubError(w http.ResponseWriter, status int, msg string) {
	writeJSON(w, status, map[string]any{"statusCode": status, "statusMessage": msg})
}

func (h *fakeHub) app(fn func(http.ResponseWriter, *http.Request, map[string]any)) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if r.Header.Get("Authorization") != "Bearer pnx_test" {
			hubError(w, 401, "bad key")
			return
		}
		var body map[string]any
		_ = json.NewDecoder(r.Body).Decode(&body)
		h.mu.Lock()
		defer h.mu.Unlock()
		fn(w, r, body)
	}
}

func (h *fakeHub) jwks(w http.ResponseWriter, r *http.Request) {
	pt, err := h.key.PublicKey.Bytes() // 0x04 || X || Y
	if err != nil {
		h.t.Error(err)
	}
	enc := base64.RawURLEncoding.EncodeToString
	writeJSON(w, 200, map[string]any{"keys": []any{map[string]any{
		"kty": "EC", "crv": "P-256", "kid": "k1", "alg": "ES256", "use": "sig", "x": enc(pt[1:33]), "y": enc(pt[33:65]),
	}}})
}

func (h *fakeHub) spend(w http.ResponseWriter, r *http.Request, b map[string]any) {
	key, player, amount := b["idempotencyKey"].(string), b["playerId"].(string), int(b["amount"].(float64))
	if s, ok := h.spends[key]; ok {
		writeJSON(w, 200, map[string]any{"spendId": s.id, "gems": h.gems[s.player]})
		return
	}
	if h.gems[player] < amount {
		hubError(w, 400, "Not enough gems")
		return
	}
	h.gems[player] -= amount
	s := fakeSpend{id: "sp-" + key, player: player, amount: amount}
	h.spends[key] = s
	writeJSON(w, 200, map[string]any{"spendId": s.id, "gems": h.gems[player]})
}

func (h *fakeHub) refund(w http.ResponseWriter, r *http.Request, b map[string]any) {
	id := b["spendId"].(string)
	for _, s := range h.spends {
		if s.id == id && !h.refunded[id] {
			h.refunded[id] = true
			h.gems[s.player] += s.amount
			writeJSON(w, 200, map[string]any{"gems": h.gems[s.player]})
			return
		}
	}
	hubError(w, 404, "spend not found")
}

func (h *fakeHub) setStars(w http.ResponseWriter, r *http.Request, b map[string]any) {
	h.starCalls++
	player, stars, seq := b["playerId"].(string), int64(b["stars"].(float64)), int64(b["seq"].(float64))
	cur := h.stars[player]
	if seq <= cur[1] {
		writeJSON(w, 200, map[string]any{"applied": false, "stars": cur[0], "best": cur[0], "bounty": 0})
		return
	}
	h.stars[player] = [2]int64{stars, seq}
	writeJSON(w, 200, map[string]any{"applied": true, "stars": stars, "best": stars, "bounty": 0, "title": "Racer"})
}

func (h *fakeHub) token(t *testing.T, sub, aud string, exp time.Time, jti string) string {
	tok := jwt.NewWithClaims(jwt.SigningMethodES256, jwt.MapClaims{
		"iss": h.srv.URL, "aud": aud, "sub": sub, "name": "Player " + sub, "image": nil, "title": "Rookie",
		"iat": exp.Add(-5 * time.Minute).Unix(), "exp": exp.Unix(), "jti": jti,
	})
	tok.Header["kid"] = "k1"
	s, err := tok.SignedString(h.key)
	if err != nil {
		t.Fatal(err)
	}
	return s
}

type testEnv struct {
	srv   *Server
	http  *httptest.Server
	store *store.Store
	hub   *fakeHub
}

func newEnv(t *testing.T) *testEnv {
	t.Helper()
	fh := newFakeHub(t)
	st, err := store.Open(t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { st.Close() })
	cfg := config.Config{Port: "0", HubURL: fh.srv.URL, AppID: testAppID, AppKey: "pnx_test", DevLogin: true}
	static := fstest.MapFS{"index.html": {Data: []byte("<!doctype html><title>Need for Slop</title>")}}
	srv, err := New(cfg, st, static)
	if err != nil {
		t.Fatal(err)
	}
	hs := httptest.NewServer(srv.Handler())
	t.Cleanup(hs.Close)
	return &testEnv{srv: srv, http: hs, store: st, hub: fh}
}

// later makes the server believe time has passed (races can't finish faster than wall-clock time).
func (e *testEnv) later(d time.Duration) {
	e.srv.now = func() time.Time { return time.Now().Add(d) }
}

type client struct {
	t    *testing.T
	base string
	http *http.Client
}

func (e *testEnv) client(t *testing.T) *client {
	jar, _ := cookiejar.New(nil)
	return &client{t: t, base: e.http.URL, http: &http.Client{Jar: jar}}
}

// do sends a JSON request and decodes the JSON answer into out (when non-nil). It returns the status code.
func (c *client) do(method, path string, body, out any) int {
	c.t.Helper()
	var rd io.Reader
	if body != nil {
		b, _ := json.Marshal(body)
		rd = bytes.NewReader(b)
	}
	req, _ := http.NewRequest(method, c.base+path, rd)
	req.Header.Set("Content-Type", "application/json")
	res, err := c.http.Do(req)
	if err != nil {
		c.t.Fatal(err)
	}
	defer res.Body.Close()
	data, _ := io.ReadAll(res.Body)
	if out != nil && len(data) > 0 {
		if err := json.Unmarshal(data, out); err != nil {
			c.t.Fatalf("%s %s: decode %q: %v", method, path, data, err)
		}
	}
	return res.StatusCode
}

func (c *client) must(method, path string, body, out any) {
	c.t.Helper()
	var raw json.RawMessage
	if status := c.do(method, path, body, &raw); status != 200 {
		c.t.Fatalf("%s %s: status %d: %s", method, path, status, raw)
	}
	if out != nil {
		if err := json.Unmarshal(raw, out); err != nil {
			c.t.Fatal(err)
		}
	}
}

func (c *client) errorFor(method, path string, body any, want int, wantMsg string) {
	c.t.Helper()
	var e struct{ Error string }
	if status := c.do(method, path, body, &e); status != want || !strings.Contains(e.Error, wantMsg) {
		c.t.Fatalf("%s %s: got %d %q, want %d %q", method, path, status, e.Error, want, wantMsg)
	}
}

func (c *client) cookieHeader() string {
	req, _ := http.NewRequest("GET", c.base, nil)
	var parts []string
	for _, ck := range c.http.Jar.Cookies(req.URL) {
		parts = append(parts, ck.Name+"="+ck.Value)
	}
	return strings.Join(parts, "; ")
}
