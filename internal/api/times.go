package api

import (
	"net/http"

	"nitrorush/internal/game"
	"nitrorush/internal/store"
)

const (
	topTimes = 5
	// maxGhost is the most a recorded drive may take: 16 bytes per sample, 10 samples a second, for a little over 15 minutes.
	maxGhost = 160 << 10
	// maxFinishBody leaves room for that recording in base64.
	maxFinishBody = 256 << 10
)

// trackArg reads ?track= and answers the request itself when it is not one.
func trackArg(w http.ResponseWriter, r *http.Request) (string, bool) {
	t, ok := game.Track(r.URL.Query().Get("track"))
	if !ok {
		writeError(w, http.StatusBadRequest, "Unknown track")
		return "", false
	}
	return t.ID, true
}

func (s *Server) times(w http.ResponseWriter, r *http.Request, p *store.Player) {
	id, ok := trackArg(w, r)
	if !ok {
		return
	}
	list, err := s.store.TopTimes(r.Context(), id, p.ID, topTimes)
	if err != nil {
		fail(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"season": game.TimesSeason, "times": list})
}

func (s *Server) ghosts(w http.ResponseWriter, r *http.Request, p *store.Player) {
	id, ok := trackArg(w, r)
	if !ok {
		return
	}
	list, err := s.store.Ghosts(r.Context(), id, p.ID)
	if err != nil {
		fail(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"ghosts": list})
}
