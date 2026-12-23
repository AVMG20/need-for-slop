package api

import (
	"errors"
	"net/http"
	"strconv"
	"time"

	"nitrorush/internal/game"
	"nitrorush/internal/store"
)

const (
	raceExpiry = 3 * time.Hour
	// clockSlack allows for client/server timing differences when comparing a race time to wall-clock time.
	clockSlack = 15 * time.Second
)

func (s *Server) quote(w http.ResponseWriter, r *http.Request, p *store.Player) {
	if _, ok := game.Track(r.URL.Query().Get("track")); !ok {
		writeError(w, http.StatusBadRequest, "Unknown track")
		return
	}
	power, err := strconv.Atoi(r.URL.Query().Get("power"))
	if err != nil || power < 0 || power > 1000 || power%game.PowerStep != 0 {
		writeError(w, http.StatusBadRequest, "Invalid power")
		return
	}
	at, err := game.ParseRaceTime(r.URL.Query().Get("time"))
	if err != nil {
		fail(w, r, err)
		return
	}
	opts := game.PayoutOpts{CarPR: p.Profile.ActivePR(), Time: at, Boost: p.Profile.BoostLeft > 0}
	writeJSON(w, http.StatusOK, map[string]any{"power": power, "time": at, "payouts": game.Quote(power, opts, game.GridSize)})
}

func (s *Server) raceStart(w http.ResponseWriter, r *http.Request, p *store.Player) {
	var body struct {
		TrackID string `json:"trackId"`
		Power   int    `json:"power"`
		Time    string `json:"time"`
	}
	if !decode(w, r, &body) {
		return
	}
	t, ok := game.Track(body.TrackID)
	if !ok {
		writeError(w, http.StatusBadRequest, "Unknown track")
		return
	}
	if err := p.Profile.CheckEvent(t, body.Power); err != nil {
		fail(w, r, err)
		return
	}
	at, err := game.ParseRaceTime(body.Time)
	if err != nil {
		fail(w, r, err)
		return
	}
	you := p.Profile.Racer(p.ID, p.Name)
	level, _ := t.Round(p.Profile.Prestige).Level(body.Power)
	setup := game.SoloSetup(game.NewRand(), game.NewID(8), t, level, at, you)
	err = s.store.CreateRaces(r.Context(), []store.Race{{
		ID: setup.RaceID, PlayerID: p.ID, TrackID: t.ID, Mode: "solo", Time: at, Power: body.Power, Laps: t.Laps,
		CarPR: you.Car.PR, Racers: 1 + len(setup.Opponents),
	}})
	if err != nil {
		fail(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, setup)
}

type raceReward struct {
	Place     int   `json:"place"`
	Cash      int64 `json:"cash"`
	StyleCash int64 `json:"styleCash"`
	TotalCash int64 `json:"totalCash"`
	Wins      int   `json:"wins"`
	Stars     int   `json:"stars"`
	StarUp    bool  `json:"starUp"`
	NewRecord bool  `json:"newRecord"`
	Bounty    int   `json:"bounty"`
}

func (s *Server) raceFinish(w http.ResponseWriter, r *http.Request, p *store.Player) {
	var body struct {
		RaceID     string `json:"raceId"`
		Place      int    `json:"place"`
		TimeMs     int64  `json:"timeMs"`
		StyleScore int    `json:"styleScore"`
		Finished   *bool  `json:"finished"`
		Ghost      []byte `json:"ghost"` // the recorded drive, sent when it could be a new record
	}
	if !decodeMax(w, r, &body, maxFinishBody) {
		return
	}
	finished := (body.Finished == nil || *body.Finished) && body.TimeMs > 0

	// For MP the place comes from the server's standings; look it up before taking the write lock.
	mpPlace, mpKnown := 0, false
	if race, err := s.store.Race(r.Context(), p.ID, body.RaceID); err == nil && race.Mode == "mp" && finished {
		mpPlace, mpKnown = s.MP.WaitPlace(r.Context(), body.RaceID, p.ID, 2*time.Second)
	}

	var reward raceReward
	updated, starUp, err := s.store.Update(r.Context(), p.ID, func(tx *store.Tx) error {
		race, err := tx.Race(body.RaceID)
		if errors.Is(err, store.ErrNotFound) {
			return game.UserError("Unknown race")
		}
		if err != nil {
			return err
		}
		if race.Finished {
			return game.UserError("This race was already finished")
		}
		elapsed := s.now().Sub(race.CreatedAt)
		if elapsed > raceExpiry {
			return game.UserError("This race expired")
		}
		t, _ := game.Track(race.TrackID)
		place, unpaid := min(max(body.Place, 1), race.Racers), false
		switch {
		case !finished:
			// a driven race still pays last place, leaving at the start does not
			place, unpaid = race.Racers, elapsed.Milliseconds() < game.MinRaceMs(t, race.Laps)
		case body.TimeMs < game.MinRaceMs(t, race.Laps):
			return game.UserError("Impossible race time")
		case time.Duration(body.TimeMs)*time.Millisecond > elapsed+clockSlack:
			return game.UserError("Race finished too soon")
		case mpKnown:
			place = mpPlace
		}
		pr := tx.Player.Profile
		pay := pr.ApplyRace(game.RaceResult{
			TrackID: race.TrackID, Power: race.Power, CarPR: race.CarPR, Place: place, Finished: finished,
			TimeMs: body.TimeMs, MP: race.Mode == "mp", Time: race.Time, Style: body.StyleScore, Unpaid: unpaid,
		})
		reward = raceReward{Place: place, Cash: pay.Cash, StyleCash: pay.Style, TotalCash: pr.Cash, Wins: pr.Wins, NewRecord: pay.NewRecord}
		if pay.NewRecord {
			if len(body.Ghost) == 0 || len(body.Ghost) > maxGhost {
				body.Ghost = nil
			}
			car, _ := pr.Active()
			best := store.BestTime{TimeMs: body.TimeMs, RaceTime: race.Time, PR: race.CarPR, Car: store.TimeCar{CarID: car.CarID, Cosmetics: car.Cosmetics}}
			if err := tx.SaveTime(race.TrackID, best, body.Ghost); err != nil {
				return err
			}
		}
		return tx.FinishRace(race.ID, place, pay.Cash, body.TimeMs)
	})
	if err != nil {
		fail(w, r, err)
		return
	}
	reward.Stars, reward.StarUp = updated.Profile.Stars, starUp
	if starUp {
		reward.Bounty = s.reportStars(r.Context(), p.ID)
	}
	writeJSON(w, http.StatusOK, reward)
}
