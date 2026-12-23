package api

import (
	"net/http"

	"nitrorush/internal/game"
	"nitrorush/internal/store"
)

type mePlayer struct {
	ID    string  `json:"id"`
	Name  string  `json:"name"`
	Image *string `json:"image"`
	Title string  `json:"title"`
	Gems  int     `json:"gems"`
}

type ownedCar struct {
	CarID     string                    `json:"carId"`
	Fitted    game.Build                `json:"fitted"`
	Cosmetics game.Cosmetics            `json:"cosmetics"`
	Owned     []string                  `json:"ownedCosmetics"`
	PR        int                       `json:"pr"`
	Stats     game.CarStats             `json:"stats"`
	Shop      map[string]game.PartOffer `json:"shop,omitempty"` // only for the car in use
}

type me struct {
	Player            mePlayer         `json:"player"`
	Cash              int64            `json:"cash"`
	Wins              int              `json:"wins"`
	Races             int              `json:"races"`
	Stars             int              `json:"stars"`
	BestPR            int              `json:"bestPR"`
	ActiveCarID       string           `json:"activeCarId"`
	Cars              []ownedCar       `json:"cars"`
	UnlockedCosmetics []string         `json:"unlockedCosmetics"`
	BoostRacesLeft    int              `json:"boostRacesLeft"`
	TrackRecords      map[string]int64 `json:"trackRecords"`
	Beaten            map[string]int   `json:"beaten"`
	Prestige          int              `json:"prestige"`
	CanPrestige       bool             `json:"canPrestige"`
}

func buildMe(p *store.Player) me {
	pr := p.Profile
	m := me{
		Player: mePlayer{ID: p.ID, Name: p.Name, Image: p.Image, Title: p.Title, Gems: p.Gems},
		Cash:   pr.Cash, Wins: pr.Wins, Races: pr.Races, Stars: pr.Stars, BestPR: pr.BestPR(), ActiveCarID: pr.ActiveCar,
		UnlockedCosmetics: pr.Unlocked, BoostRacesLeft: pr.BoostLeft, TrackRecords: pr.Records, Beaten: pr.Beaten, Prestige: pr.Prestige, CanPrestige: pr.CanPrestige(),
	}
	for _, cs := range pr.Cars {
		def, _ := game.Car(cs.CarID)
		oc := ownedCar{CarID: cs.CarID, Fitted: cs.Fitted, Cosmetics: cs.Cosmetics, Owned: cs.Owned, PR: game.PR(def, cs.Fitted.Grades()), Stats: game.Stats(def, cs.Fitted)}
		if cs.CarID == pr.ActiveCar {
			oc.Shop = cs.Shop()
		}
		m.Cars = append(m.Cars, oc)
	}
	return m
}

func (s *Server) prestige(w http.ResponseWriter, r *http.Request, p *store.Player) {
	s.mutate(w, r, p, (*game.Profile).StartPrestige)
}

func (s *Server) me(w http.ResponseWriter, r *http.Request, p *store.Player) {
	s.refreshHubData(r.Context(), p, false)
	writeJSON(w, http.StatusOK, buildMe(p))
}

// mutate runs a profile change and answers the new Me.
func (s *Server) mutate(w http.ResponseWriter, r *http.Request, p *store.Player, fn func(*game.Profile) error) {
	updated, starUp, err := s.store.Update(r.Context(), p.ID, func(tx *store.Tx) error { return fn(tx.Player.Profile) })
	if err != nil {
		fail(w, r, err)
		return
	}
	if starUp {
		s.reportStars(r.Context(), p.ID)
	}
	s.MP.CarChanged(updated.Profile.Racer(updated.ID, updated.Name))
	writeJSON(w, http.StatusOK, buildMe(updated))
}

type carBody struct {
	CarID   string `json:"carId"`
	Slot    string `json:"slot"`
	Part    string `json:"part"`
	TradeIn bool   `json:"tradeIn"`
	Value   any    `json:"value"`
}

func (s *Server) garageSelect(w http.ResponseWriter, r *http.Request, p *store.Player) {
	var b carBody
	if decode(w, r, &b) {
		s.mutate(w, r, p, func(pr *game.Profile) error { return pr.Select(b.CarID) })
	}
}

func (s *Server) garageBuy(w http.ResponseWriter, r *http.Request, p *store.Player) {
	var b carBody
	if decode(w, r, &b) {
		s.mutate(w, r, p, func(pr *game.Profile) error { return pr.Buy(b.CarID) })
	}
}

func (s *Server) garagePart(w http.ResponseWriter, r *http.Request, p *store.Player) {
	var b carBody
	if decode(w, r, &b) {
		s.mutate(w, r, p, func(pr *game.Profile) error { return pr.FitPart(b.CarID, b.Part, b.TradeIn) })
	}
}

func (s *Server) garageSell(w http.ResponseWriter, r *http.Request, p *store.Player) {
	var b carBody
	if decode(w, r, &b) {
		s.mutate(w, r, p, func(pr *game.Profile) error { return pr.SellPart(b.CarID, b.Part) })
	}
}

func (s *Server) garageCosmetic(w http.ResponseWriter, r *http.Request, p *store.Player) {
	var b carBody
	if decode(w, r, &b) {
		s.mutate(w, r, p, func(pr *game.Profile) error { return pr.SetCosmetic(b.CarID, b.Slot, b.Value) })
	}
}
