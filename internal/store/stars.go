package store

import (
	"context"
	"database/sql"
)

// StarReport is a star level waiting to be confirmed by the hub.
type StarReport struct {
	PlayerID string
	HubID    string
	Dev      bool
	Stars    int
	Seq      int64
}

// queueStars gives the player's current level a new seq (strictly increasing, ms timestamp when possible).
func queueStars(ctx context.Context, tx *sql.Tx, playerID string) error {
	_, err := tx.ExecContext(ctx, `UPDATE players SET star_seq = MAX(?, star_seq + 1), star_confirmed = 0 WHERE id = ?`, nowMs(), playerID)
	return err
}

// QueueStars re-reports the player's level with a fresh seq (on session start).
func (s *Store) QueueStars(ctx context.Context, playerID string) error {
	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()
	if err := queueStars(ctx, tx, playerID); err != nil {
		return err
	}
	return tx.Commit()
}

const starCols = `id, hub_id, dev, json_extract(profile, '$.stars'), star_seq`

func scanStars(row interface{ Scan(...any) error }) (StarReport, error) {
	var r StarReport
	err := row.Scan(&r.PlayerID, &r.HubID, &r.Dev, &r.Stars, &r.Seq)
	return r, err
}

// PendingStars lists unconfirmed star reports.
func (s *Store) PendingStars(ctx context.Context) ([]StarReport, error) {
	rows, err := s.db.QueryContext(ctx, `SELECT `+starCols+` FROM players WHERE star_confirmed = 0`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []StarReport
	for rows.Next() {
		r, err := scanStars(rows)
		if err != nil {
			return nil, err
		}
		out = append(out, r)
	}
	return out, rows.Err()
}

// PendingStarsFor returns the player's unconfirmed report, if any.
func (s *Store) PendingStarsFor(ctx context.Context, playerID string) (StarReport, bool, error) {
	r, err := scanStars(s.db.QueryRowContext(ctx, `SELECT `+starCols+` FROM players WHERE id = ? AND star_confirmed = 0`, playerID))
	if err == sql.ErrNoRows {
		return r, false, nil
	}
	return r, err == nil, err
}

// ConfirmStars marks a report as delivered unless a newer seq was queued meanwhile.
func (s *Store) ConfirmStars(ctx context.Context, playerID string, seq int64) error {
	_, err := s.db.ExecContext(ctx, `UPDATE players SET star_confirmed = 1 WHERE id = ? AND star_seq = ?`, playerID, seq)
	return err
}
