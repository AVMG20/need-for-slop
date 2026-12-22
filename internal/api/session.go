package api

import (
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/base64"
	"errors"
	"log/slog"
	"net/http"
	"strconv"
	"strings"
	"time"
	"unicode/utf8"

	"nitrorush/internal/hub"
	"nitrorush/internal/store"
)

const (
	cookieName = "nr_session"
	sessionTTL = 30 * 24 * time.Hour
	devPrefix  = "dev:"
)

func (s *Server) sign(payload string) string {
	mac := hmac.New(sha256.New, s.secret)
	mac.Write([]byte(payload))
	return base64.RawURLEncoding.EncodeToString(mac.Sum(nil))
}

func (s *Server) setSession(w http.ResponseWriter, r *http.Request, playerID string) {
	exp := s.now().Add(sessionTTL)
	payload := base64.RawURLEncoding.EncodeToString([]byte(playerID + "|" + strconv.FormatInt(exp.Unix(), 10)))
	http.SetCookie(w, &http.Cookie{
		Name: cookieName, Value: payload + "." + s.sign(payload), Path: "/", Expires: exp, MaxAge: int(sessionTTL.Seconds()),
		HttpOnly: true, SameSite: http.SameSiteLaxMode, Secure: s.secureRequest(r),
	})
}

func (s *Server) secureRequest(r *http.Request) bool {
	return r.TLS != nil || r.Header.Get("X-Forwarded-Proto") == "https" || strings.HasPrefix(s.cfg.PublicURL, "https://")
}

// sessionPlayer returns the player id of a valid session cookie.
func (s *Server) sessionPlayer(r *http.Request) (string, bool) {
	c, err := r.Cookie(cookieName)
	if err != nil {
		return "", false
	}
	payload, sig, ok := strings.Cut(c.Value, ".")
	if !ok || !hmac.Equal([]byte(sig), []byte(s.sign(payload))) {
		return "", false
	}
	raw, err := base64.RawURLEncoding.DecodeString(payload)
	if err != nil {
		return "", false
	}
	id, expStr, ok := strings.Cut(string(raw), "|")
	exp, err := strconv.ParseInt(expStr, 10, 64)
	if !ok || err != nil || s.now().Unix() > exp {
		return "", false
	}
	return id, true
}

type authed func(w http.ResponseWriter, r *http.Request, p *store.Player)

func (s *Server) auth(h authed) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		id, ok := s.sessionPlayer(r)
		if !ok {
			writeError(w, http.StatusUnauthorized, "Not signed in")
			return
		}
		p, err := s.store.Player(r.Context(), id)
		if errors.Is(err, store.ErrNotFound) {
			writeError(w, http.StatusUnauthorized, "Not signed in")
			return
		}
		if err != nil {
			fail(w, r, err)
			return
		}
		h(w, r, p)
	}
}

// hubFor returns the hub API for a player and the id the hub knows them by.
func (s *Server) hubFor(p *store.Player) (hub.API, string) {
	if p.Dev {
		return s.dev, p.ID
	}
	if s.hub == nil {
		return nil, ""
	}
	return s.hub, p.HubID
}

func (s *Server) session(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Token string `json:"token"`
	}
	if !decode(w, r, &body) {
		return
	}
	launch, err := s.verifier.Verify(r.Context(), body.Token)
	if err != nil {
		slog.Info("launch token rejected", "err", err)
		writeError(w, http.StatusUnauthorized, "Invalid launch token")
		return
	}
	if err := s.store.UseJTI(r.Context(), launch.JTI, launch.Expires); err != nil {
		if errors.Is(err, store.ErrReplay) {
			writeError(w, http.StatusUnauthorized, "Launch token already used")
			return
		}
		fail(w, r, err)
		return
	}
	if strings.HasPrefix(launch.PlayerID, devPrefix) {
		writeError(w, http.StatusUnauthorized, "Invalid launch token")
		return
	}
	p, err := s.store.UpsertPlayer(r.Context(), launch.PlayerID, launch.Name, launch.Image, launch.Title, false)
	if err != nil {
		fail(w, r, err)
		return
	}
	s.refreshHubData(r.Context(), p, true)
	s.startSession(w, r, p)
}

func (s *Server) devLogin(w http.ResponseWriter, r *http.Request) {
	if !s.cfg.DevLogin {
		writeError(w, http.StatusNotFound, "Not found")
		return
	}
	var body struct {
		Name string `json:"name"`
	}
	if !decode(w, r, &body) {
		return
	}
	name := strings.TrimSpace(body.Name)
	if name == "" || utf8.RuneCountInString(name) > 24 {
		writeError(w, http.StatusBadRequest, "Name must be 1 to 24 characters")
		return
	}
	p, err := s.store.UpsertPlayer(r.Context(), devPrefix+name, name, nil, "Dev driver", true)
	if err != nil {
		fail(w, r, err)
		return
	}
	s.startSession(w, r, p)
}

// startSession sets the cookie, answers Me and re-reports the star level to the hub.
func (s *Server) startSession(w http.ResponseWriter, r *http.Request, p *store.Player) {
	s.setSession(w, r, p.ID)
	if p.Profile.Stars > 0 {
		if err := s.store.QueueStars(r.Context(), p.ID); err != nil {
			slog.Error("queue stars", "err", err)
		}
		go s.reportStars(context.WithoutCancel(r.Context()), p.ID)
	}
	writeJSON(w, http.StatusOK, buildMe(p))
}

// refreshHubData updates the cached gem balance and title from the hub, at most every 30 s unless forced.
func (s *Server) refreshHubData(ctx context.Context, p *store.Player, force bool) {
	if p.Dev || s.hub == nil || (!force && s.now().Sub(p.GemsAt) < 30*time.Second) {
		return
	}
	ctx, cancel := context.WithTimeout(ctx, 3*time.Second)
	defer cancel()
	hp, err := s.hub.GetPlayer(ctx, p.HubID)
	if err != nil {
		slog.Warn("hub get player", "err", err)
		return
	}
	p.Gems = hp.Gems
	if hp.Title != "" {
		p.Title = hp.Title
	}
	if err := s.store.SetHubData(ctx, p.ID, hp.Gems, hp.Title); err != nil {
		slog.Error("store hub data", "err", err)
	}
}
