// Package api is the HTTP layer: sessions, game endpoints, the WebSocket entry and the embedded client.
package api

import (
	"context"
	"encoding/json"
	"errors"
	"io/fs"
	"log/slog"
	"net/http"
	"strings"
	"time"

	"nitrorush/internal/config"
	"nitrorush/internal/game"
	"nitrorush/internal/hub"
	"nitrorush/internal/mp"
	"nitrorush/internal/store"
)

// GameSlug is the Polynux game slug.
const GameSlug = "need-for-slop"

type Server struct {
	cfg      config.Config
	store    *store.Store
	verifier *hub.Verifier
	hub      *hub.Client // nil without PNX_APP_KEY: only dev players work then
	dev      hub.Dev
	MP       *mp.Manager
	static   fs.FS
	secret   []byte
	catalog  []byte

	now       func() time.Time
	failGrant func() error // tests: make granting a purchase fail
}

func New(cfg config.Config, st *store.Store, static fs.FS) (*Server, error) {
	secret := []byte(cfg.SessionSecret)
	if len(secret) == 0 {
		var err error
		if secret, err = st.Secret(context.Background(), "session_secret"); err != nil {
			return nil, err
		}
	}
	catalog, err := json.Marshal(game.Get())
	if err != nil {
		return nil, err
	}
	s := &Server{
		cfg: cfg, store: st, static: static, secret: secret, catalog: catalog,
		verifier: hub.NewVerifier(cfg.HubURL, cfg.AppID),
		dev:      hub.Dev{Store: st},
		now:      time.Now,
	}
	if cfg.AppKey != "" {
		s.hub = hub.NewClient(cfg.HubURL, cfg.AppKey, GameSlug)
	}
	s.MP = mp.New(st, originPatterns(cfg))
	return s, nil
}

// Hub returns the hub client, or nil when no app key is configured.
func (s *Server) Hub() *hub.Client { return s.hub }

func originPatterns(cfg config.Config) []string {
	var out []string
	if host, ok := strings.CutPrefix(cfg.PublicURL, "https://"); ok {
		out = append(out, host)
	} else if host, ok := strings.CutPrefix(cfg.PublicURL, "http://"); ok {
		out = append(out, host)
	}
	if !cfg.Production() {
		out = append(out, "localhost:5173", "127.0.0.1:5173")
	}
	return out
}

func (s *Server) Handler() http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /up", s.up)
	mux.HandleFunc("GET /api/config", s.config)
	mux.HandleFunc("GET /api/catalog", s.getCatalog)
	mux.HandleFunc("POST /api/session", s.session)
	mux.HandleFunc("POST /api/dev/login", s.devLogin)
	mux.HandleFunc("GET /api/me", s.auth(s.me))
	mux.HandleFunc("POST /api/garage/select", s.auth(s.garageSelect))
	mux.HandleFunc("POST /api/garage/buy", s.auth(s.garageBuy))
	mux.HandleFunc("POST /api/garage/part", s.auth(s.garagePart))
	mux.HandleFunc("POST /api/garage/sell", s.auth(s.garageSell))
	mux.HandleFunc("POST /api/garage/cosmetic", s.auth(s.garageCosmetic))
	mux.HandleFunc("GET /api/race/quote", s.auth(s.quote))
	mux.HandleFunc("POST /api/race/start", s.auth(s.raceStart))
	mux.HandleFunc("POST /api/race/finish", s.auth(s.raceFinish))
	mux.HandleFunc("POST /api/prestige", s.auth(s.prestige))
	mux.HandleFunc("GET /api/times", s.auth(s.times))
	mux.HandleFunc("GET /api/ghosts", s.auth(s.ghosts))
	mux.HandleFunc("POST /api/gems/buy", s.auth(s.gemsBuy))
	mux.HandleFunc("GET /ws", s.auth(func(w http.ResponseWriter, r *http.Request, p *store.Player) {
		s.MP.Serve(w, r, p.ID, p.Name)
	}))
	mux.HandleFunc("/api/", func(w http.ResponseWriter, r *http.Request) {
		writeError(w, http.StatusNotFound, "Not found")
	})
	mux.Handle("/", s.staticHandler())
	return securityHeaders(mux)
}

func securityHeaders(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		h := w.Header()
		h.Set("Content-Security-Policy", "frame-ancestors 'self' https://polymarket.avmg.nl")
		h.Set("X-Content-Type-Options", "nosniff")
		h.Set("Referrer-Policy", "strict-origin-when-cross-origin")
		next.ServeHTTP(w, r)
	})
}

func (s *Server) up(w http.ResponseWriter, r *http.Request) {
	if err := s.store.Ping(r.Context()); err != nil {
		writeError(w, http.StatusServiceUnavailable, "database unavailable")
		return
	}
	w.Header().Set("Content-Type", "text/plain")
	w.Write([]byte("ok"))
}

func (s *Server) config(w http.ResponseWriter, r *http.Request) {
	writeJSON(w, http.StatusOK, map[string]any{"appId": s.cfg.AppID, "hubUrl": s.cfg.HubURL, "devLogin": s.cfg.DevLogin})
}

func (s *Server) getCatalog(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("Cache-Control", "no-cache")
	w.Write(s.catalog)
}

func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("Cache-Control", "no-store")
	w.WriteHeader(status)
	if err := json.NewEncoder(w).Encode(v); err != nil {
		slog.Error("write json", "err", err)
	}
}

func writeError(w http.ResponseWriter, status int, msg string) {
	writeJSON(w, status, map[string]string{"error": msg})
}

// fail maps an error to a response: rule violations are 400, unknown rows 404, the rest 500 (logged).
func fail(w http.ResponseWriter, r *http.Request, err error) {
	var ue game.UserError
	switch {
	case errors.As(err, &ue):
		writeError(w, http.StatusBadRequest, ue.Error())
	case errors.Is(err, store.ErrNotFound):
		writeError(w, http.StatusNotFound, "Not found")
	default:
		slog.Error("request failed", "path", r.URL.Path, "err", err)
		writeError(w, http.StatusInternalServerError, "Something went wrong, please try again")
	}
}

func decode(w http.ResponseWriter, r *http.Request, v any) bool { return decodeMax(w, r, v, 64<<10) }

func decodeMax(w http.ResponseWriter, r *http.Request, v any, limit int64) bool {
	dec := json.NewDecoder(http.MaxBytesReader(w, r.Body, limit))
	if err := dec.Decode(v); err != nil {
		writeError(w, http.StatusBadRequest, "Invalid JSON body")
		return false
	}
	return true
}
