package api

import (
	"context"
	"errors"
	"log/slog"
	"strings"
	"time"

	"nitrorush/internal/game"
	"nitrorush/internal/hub"
	"nitrorush/internal/store"
)

// reportStars sends the player's pending star level to the hub and returns the bounty it paid.
func (s *Server) reportStars(ctx context.Context, playerID string) int {
	r, ok, err := s.store.PendingStarsFor(ctx, playerID)
	if err != nil || !ok {
		return 0
	}
	return s.sendStars(ctx, r)
}

func (s *Server) sendStars(ctx context.Context, r store.StarReport) int {
	var api hub.API = s.hub
	id := r.HubID
	if r.Dev {
		api, id = s.dev, r.PlayerID
	} else if s.hub == nil {
		return 0
	}
	ctx, cancel := context.WithTimeout(ctx, 5*time.Second)
	defer cancel()
	res, err := api.SetStars(ctx, id, r.Stars, r.Seq)
	var he *hub.Error
	switch {
	case errors.As(err, &he) && he.Permanent():
		// Retrying the same report can't succeed (e.g. the player disconnected the app): drop it.
		slog.Warn("star report rejected", "player", r.PlayerID, "status", he.Status, "msg", he.Message)
	case err != nil:
		slog.Warn("star report failed, will retry", "player", r.PlayerID, "err", err)
		return 0
	}
	if err := s.store.ConfirmStars(ctx, r.PlayerID, r.Seq); err != nil {
		slog.Error("confirm stars", "err", err)
	}
	return res.Bounty
}

// RetryStars sends every unconfirmed star report.
func (s *Server) RetryStars(ctx context.Context) {
	pending, err := s.store.PendingStars(ctx)
	if err != nil {
		slog.Error("pending stars", "err", err)
		return
	}
	for _, r := range pending {
		s.sendStars(ctx, r)
	}
}

// Manifest is the game as declared to the hub on every boot.
func Manifest(publicURL string) []hub.Game {
	cover := publicURL + "/brand/cover.jpg"
	var stars []hub.StarDef
	for _, st := range game.Get().Stars {
		stars = append(stars, hub.StarDef{Key: st.Key, Name: st.Name, Description: st.Description})
	}
	return []hub.Game{{
		Slug:    GameSlug,
		Name:    "Need for Slop",
		Tagline: "Street racing, freshly slopped: from a rusty hatch to a hypercar.",
		Description: `Race through **Solara Bay** in a cel-shaded world. Start in a rusty 90s hatchback, beat rivals and friends ` +
			`at the power level you pick, and turn your winnings into upgrades, paint and better cars.

- **10 tracks** on one map: the harbor, downtown, a canyon jump, a forest trail, an airfield, a great bridge to the islands and a mountain pass
- **By day or by night**: night races pay more, but now and then the police is out
- **26 cars** to buy and build your own way, with 49 parts per car, from a $0 hatch and a work truck to a prototype that does over 400 km/h
- Drifting, slipstream, nitro, shortcuts, and damage you can see and feel
- **Multiplayer** with up to 6 players, AI fills the grid
- Gems are optional: cash bundles, double-cash races and premium finishes. Everything is winnable with 0 gems.

Five stars mark your way up: your first win, two tuned cars, the Phantom, and the title Legend of Solara Bay.`,
		PlayPath:   "/",
		Icon:       publicURL + "/brand/icon.svg",
		Cover:      &cover,
		Accent:     "#ff4b1f",
		Visibility: "public",
		Stars:      stars,
	}}
}

// RunHubTasks pushes the manifest (retrying with backoff), pings the hub hourly and retries unconfirmed star
// reports every minute, until ctx ends.
func (s *Server) RunHubTasks(ctx context.Context) {
	if s.hub == nil {
		slog.Warn("PNX_APP_KEY not set: hub calls disabled, only dev players can play")
		return
	}
	go s.pushManifest(ctx)
	ping := time.NewTicker(time.Hour)
	stars := time.NewTicker(time.Minute)
	defer ping.Stop()
	defer stars.Stop()
	s.RetryStars(ctx)
	for {
		select {
		case <-ctx.Done():
			return
		case <-ping.C:
			if err := s.hub.Ping(ctx); err != nil {
				slog.Warn("hub ping failed", "err", err)
			}
		case <-stars.C:
			s.RetryStars(ctx)
		}
	}
}

// pushManifest declares the game on the hub, retrying with backoff. Local servers leave the hub's entry alone.
func (s *Server) pushManifest(ctx context.Context) {
	if !strings.HasPrefix(s.cfg.PublicURL, "https://") {
		slog.Info("no public https URL: manifest not pushed")
		return
	}
	backoff := time.Second
	for {
		err := s.hub.PushManifest(ctx, Manifest(s.cfg.PublicURL))
		if err == nil {
			slog.Info("manifest pushed")
			return
		}
		slog.Warn("manifest push failed", "err", err, "retry_in", backoff)
		select {
		case <-ctx.Done():
			return
		case <-time.After(backoff):
		}
		backoff = min(backoff*2, 5*time.Minute)
	}
}
