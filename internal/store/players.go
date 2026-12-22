package store

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"time"

	"nitrorush/internal/game"
)

// DevStartGems is the local gem balance of a new dev player.
const DevStartGems = 50

type Player struct {
	ID      string
	HubID   string
	Name    string
	Image   *string
	Title   string
	Dev     bool
	Gems    int
	GemsAt  time.Time
	Profile *game.Profile
}

const playerCols = `id, hub_id, name, image, title, dev, gems, gems_at, profile`

func scanPlayer(row interface{ Scan(...any) error }) (*Player, error) {
	var p Player
	var profile string
	var gemsAt int64
	if err := row.Scan(&p.ID, &p.HubID, &p.Name, &p.Image, &p.Title, &p.Dev, &p.Gems, &gemsAt, &profile); err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			return nil, ErrNotFound
		}
		return nil, err
	}
	p.GemsAt = time.UnixMilli(gemsAt)
	p.Profile = &game.Profile{}
	if err := json.Unmarshal([]byte(profile), p.Profile); err != nil {
		return nil, err
	}
	if p.Profile.Records == nil {
		p.Profile.Records = map[string]int64{}
	}
	return &p, nil
}

// UpsertPlayer creates the player on first sign-in and refreshes the display data afterwards.
func (s *Store) UpsertPlayer(ctx context.Context, hubID, name string, image *string, title string, dev bool) (*Player, error) {
	profile, err := json.Marshal(game.NewProfile())
	if err != nil {
		return nil, err
	}
	gems := 0
	if dev {
		gems = DevStartGems
	}
	now := nowMs()
	_, err = s.db.ExecContext(ctx, `
		INSERT INTO players (id, hub_id, name, image, title, dev, gems, profile, created_at, updated_at)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
		ON CONFLICT (hub_id) DO UPDATE SET name = excluded.name, image = excluded.image, title = excluded.title, updated_at = excluded.updated_at`,
		game.NewID(6), hubID, name, image, title, dev, gems, string(profile), now, now)
	if err != nil {
		return nil, err
	}
	return scanPlayer(s.db.QueryRowContext(ctx, `SELECT `+playerCols+` FROM players WHERE hub_id = ?`, hubID))
}

func (s *Store) Player(ctx context.Context, id string) (*Player, error) {
	return scanPlayer(s.db.QueryRowContext(ctx, `SELECT `+playerCols+` FROM players WHERE id = ?`, id))
}

// SetHubData stores the gem balance (and title when non-empty) the hub reported.
func (s *Store) SetHubData(ctx context.Context, id string, gems int, title string) error {
	_, err := s.db.ExecContext(ctx, `UPDATE players SET gems = ?, gems_at = ?, title = CASE WHEN ? = '' THEN title ELSE ? END WHERE id = ?`,
		gems, nowMs(), title, title, id)
	return err
}

// Tx is a write transaction on one player's state.
type Tx struct {
	tx     *sql.Tx
	ctx    context.Context
	Player *Player
}

// Update runs fn on the player's state in one write transaction and saves the profile afterwards. When the
// state earns a higher star level, a new star report seq is queued in the same transaction.
func (s *Store) Update(ctx context.Context, playerID string, fn func(tx *Tx) error) (p *Player, starUp bool, err error) {
	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return nil, false, err
	}
	defer tx.Rollback()
	p, err = scanPlayer(tx.QueryRowContext(ctx, `SELECT `+playerCols+` FROM players WHERE id = ?`, playerID))
	if err != nil {
		return nil, false, err
	}
	if err := fn(&Tx{tx: tx, ctx: ctx, Player: p}); err != nil {
		return nil, false, err
	}
	starUp = p.Profile.UpdateStars()
	profile, err := json.Marshal(p.Profile)
	if err != nil {
		return nil, false, err
	}
	if _, err := tx.ExecContext(ctx, `UPDATE players SET profile = ?, gems = ?, updated_at = ? WHERE id = ?`,
		string(profile), p.Gems, nowMs(), p.ID); err != nil {
		return nil, false, err
	}
	if starUp {
		if err := queueStars(ctx, tx, p.ID); err != nil {
			return nil, false, err
		}
	}
	return p, starUp, tx.Commit()
}
