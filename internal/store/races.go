package store

import (
	"context"
	"database/sql"
	"errors"
	"time"

	"nitrorush/internal/game"
)

// Race is one player's entry in a race.
type Race struct {
	ID        string
	PlayerID  string
	TrackID   string
	Mode      string // solo | mp
	Time      game.RaceTime
	Power     int
	Laps      int
	CarPR     int
	Racers    int
	CreatedAt time.Time
	Finished  bool
}

// CreateRaces inserts race rows (one per human racer) in one transaction.
func (s *Store) CreateRaces(ctx context.Context, races []Race) error {
	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()
	for _, r := range races {
		if _, err := tx.ExecContext(ctx, `
			INSERT INTO races (id, player_id, track_id, mode, time, power, laps, car_pr, racers, created_at)
			VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
			r.ID, r.PlayerID, r.TrackID, r.Mode, r.Time, r.Power, r.Laps, r.CarPR, r.Racers, nowMs()); err != nil {
			return err
		}
	}
	return tx.Commit()
}

const raceCols = `id, player_id, track_id, mode, time, power, laps, car_pr, racers, created_at, finished_at`

func scanRace(row *sql.Row) (Race, error) {
	var r Race
	var created int64
	var finished sql.NullInt64
	err := row.Scan(&r.ID, &r.PlayerID, &r.TrackID, &r.Mode, &r.Time, &r.Power, &r.Laps, &r.CarPR, &r.Racers, &created, &finished)
	if errors.Is(err, sql.ErrNoRows) {
		return r, ErrNotFound
	}
	r.CreatedAt = time.UnixMilli(created)
	r.Finished = finished.Valid
	return r, err
}

// Race loads one of the player's races.
func (s *Store) Race(ctx context.Context, playerID, id string) (Race, error) {
	return scanRace(s.db.QueryRowContext(ctx, `SELECT `+raceCols+` FROM races WHERE id = ? AND player_id = ?`, id, playerID))
}

// Race loads one of the transaction player's races.
func (t *Tx) Race(id string) (Race, error) {
	return scanRace(t.tx.QueryRowContext(t.ctx, `SELECT `+raceCols+` FROM races WHERE id = ? AND player_id = ?`, id, t.Player.ID))
}

// FinishRace records the result of an unfinished race.
func (t *Tx) FinishRace(id string, place int, cash, timeMs int64) error {
	res, err := t.tx.ExecContext(t.ctx, `
		UPDATE races SET finished_at = ?, place = ?, cash = ?, time_ms = ?
		WHERE id = ? AND player_id = ? AND finished_at IS NULL`, nowMs(), place, cash, timeMs, id, t.Player.ID)
	if err != nil {
		return err
	}
	if n, _ := res.RowsAffected(); n == 0 {
		return ErrNotFound
	}
	return nil
}
