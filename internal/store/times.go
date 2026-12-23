package store

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"

	"nitrorush/internal/game"
)

// TimeCar is the car a best time was driven in, as it looked then.
type TimeCar struct {
	CarID     string         `json:"carId"`
	Cosmetics game.Cosmetics `json:"cosmetics"`
}

// BestTime is a player's best time on a track in the current season.
type BestTime struct {
	Place    int           `json:"place"`
	PlayerID string        `json:"playerId"`
	Name     string        `json:"name"`
	TimeMs   int64         `json:"timeMs"`
	Night    bool          `json:"night"`
	PR       int           `json:"pr"`
	Car      TimeCar       `json:"car"`
	RaceTime game.RaceTime `json:"-"`
}

// Ghost is a best time with its recorded drive.
type Ghost struct {
	BestTime
	Data []byte `json:"data"` // base64 in JSON; the client owns the format
}

// SaveTime stores the transaction player's new best time on a track.
func (t *Tx) SaveTime(trackID string, b BestTime, ghost []byte) error {
	car, err := json.Marshal(b.Car)
	if err != nil {
		return err
	}
	_, err = t.tx.ExecContext(t.ctx, `
		INSERT INTO best_times (player_id, track_id, season, time_ms, time_of_day, car_pr, car, ghost, set_at)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
		ON CONFLICT (player_id, track_id, season) DO UPDATE SET
			time_ms = excluded.time_ms, time_of_day = excluded.time_of_day, car_pr = excluded.car_pr, car = excluded.car,
			ghost = excluded.ghost, set_at = excluded.set_at
		WHERE excluded.time_ms < best_times.time_ms`,
		t.Player.ID, trackID, game.TimesSeason, b.TimeMs, b.RaceTime, b.PR, string(car), ghost, nowMs())
	return err
}

// ranked gives every time of the season on one track its place. The first to set a time keeps the place on a tie.
const ranked = `WITH ranked AS (
	SELECT ROW_NUMBER() OVER (ORDER BY b.time_ms, b.set_at) AS place, b.player_id, p.name, b.time_ms, b.time_of_day, b.car_pr, b.car, b.ghost
	FROM best_times b JOIN players p ON p.id = b.player_id
	WHERE b.track_id = ? AND b.season = ?)
	SELECT place, player_id, name, time_ms, time_of_day, car_pr, car, `

func scanTime(row interface{ Scan(...any) error }, extra ...any) (BestTime, error) {
	var b BestTime
	var car string
	if err := row.Scan(append([]any{&b.Place, &b.PlayerID, &b.Name, &b.TimeMs, &b.RaceTime, &b.PR, &car}, extra...)...); err != nil {
		return b, err
	}
	b.Night = b.RaceTime == game.Night
	return b, json.Unmarshal([]byte(car), &b.Car)
}

// TopTimes lists the best n players on a track, plus the player when they are further down.
func (s *Store) TopTimes(ctx context.Context, trackID, playerID string, n int) ([]BestTime, error) {
	rows, err := s.db.QueryContext(ctx, ranked+`NULL FROM ranked WHERE place <= ? OR player_id = ? ORDER BY place`, trackID, game.TimesSeason, n, playerID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	list := []BestTime{}
	for rows.Next() {
		var skip any
		b, err := scanTime(rows, &skip)
		if err != nil {
			return nil, err
		}
		list = append(list, b)
	}
	return list, rows.Err()
}

// Ghosts returns the recorded drives to race against: the player's own best, and the best one of anybody else.
func (s *Store) Ghosts(ctx context.Context, trackID, playerID string) ([]Ghost, error) {
	list := []Ghost{}
	for _, whose := range []string{`player_id = ?`, `player_id <> ?`} {
		var g Ghost
		b, err := scanTime(s.db.QueryRowContext(ctx, ranked+`ghost FROM ranked WHERE ghost IS NOT NULL AND `+whose+` ORDER BY place LIMIT 1`, trackID, game.TimesSeason, playerID), &g.Data)
		if errors.Is(err, sql.ErrNoRows) {
			continue
		}
		if err != nil {
			return nil, err
		}
		g.BestTime = b
		list = append(list, g)
	}
	return list, nil
}
