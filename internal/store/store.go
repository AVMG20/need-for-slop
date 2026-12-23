// Package store persists players, races, purchases and pending star reports in SQLite.
package store

import (
	"context"
	"crypto/rand"
	"database/sql"
	"encoding/hex"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"time"

	_ "modernc.org/sqlite"
)

var (
	ErrNotFound = errors.New("not found")
	ErrReplay   = errors.New("launch token already used")
)

type Store struct {
	db *sql.DB
}

// Open opens (and migrates) DATA_DIR/nitrorush.sqlite.
func Open(dir string) (*Store, error) {
	if err := os.MkdirAll(dir, 0o755); err != nil {
		return nil, err
	}
	dsn := "file:" + filepath.Join(dir, "nitrorush.sqlite") +
		"?_pragma=journal_mode(WAL)&_pragma=busy_timeout(10000)&_pragma=foreign_keys(1)&_pragma=synchronous(NORMAL)&_txlock=immediate"
	db, err := sql.Open("sqlite", dsn)
	if err != nil {
		return nil, err
	}
	db.SetMaxOpenConns(8)
	s := &Store{db: db}
	if err := s.migrate(context.Background()); err != nil {
		db.Close()
		return nil, fmt.Errorf("migrate: %w", err)
	}
	return s, nil
}

func (s *Store) Close() error { return s.db.Close() }

func (s *Store) Ping(ctx context.Context) error { return s.db.PingContext(ctx) }

// migrations are forward-only; append, never edit.
var migrations = []string{
	`CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
	CREATE TABLE players (
		id TEXT PRIMARY KEY,
		hub_id TEXT NOT NULL UNIQUE,
		name TEXT NOT NULL,
		image TEXT,
		title TEXT NOT NULL DEFAULT '',
		dev INTEGER NOT NULL DEFAULT 0,
		gems INTEGER NOT NULL DEFAULT 0,
		gems_at INTEGER NOT NULL DEFAULT 0,
		profile TEXT NOT NULL,
		star_seq INTEGER NOT NULL DEFAULT 0,
		star_confirmed INTEGER NOT NULL DEFAULT 1,
		created_at INTEGER NOT NULL,
		updated_at INTEGER NOT NULL
	);
	CREATE TABLE used_jti (jti TEXT PRIMARY KEY, expires_at INTEGER NOT NULL);
	CREATE TABLE races (
		id TEXT NOT NULL,
		player_id TEXT NOT NULL REFERENCES players(id),
		track_id TEXT NOT NULL,
		mode TEXT NOT NULL,
		power INTEGER NOT NULL,
		laps INTEGER NOT NULL,
		car_pr INTEGER NOT NULL,
		racers INTEGER NOT NULL,
		created_at INTEGER NOT NULL,
		finished_at INTEGER,
		place INTEGER,
		cash INTEGER,
		time_ms INTEGER,
		PRIMARY KEY (id, player_id)
	);
	CREATE INDEX races_player ON races(player_id, created_at);
	CREATE TABLE purchases (
		id INTEGER PRIMARY KEY AUTOINCREMENT,
		player_id TEXT NOT NULL REFERENCES players(id),
		offer_id TEXT NOT NULL,
		idem_key TEXT NOT NULL,
		gems INTEGER NOT NULL,
		status TEXT NOT NULL,
		spend_id TEXT UNIQUE,
		created_at INTEGER NOT NULL,
		updated_at INTEGER NOT NULL,
		UNIQUE (player_id, idem_key)
	);
	CREATE TABLE dev_spends (
		idem_key TEXT PRIMARY KEY,
		spend_id TEXT NOT NULL UNIQUE,
		player_id TEXT NOT NULL REFERENCES players(id),
		amount INTEGER NOT NULL,
		refunded INTEGER NOT NULL DEFAULT 0
	);`,
	`ALTER TABLE races ADD COLUMN time TEXT NOT NULL DEFAULT 'day'`,
	`CREATE TABLE best_times (
		player_id TEXT NOT NULL REFERENCES players(id),
		track_id TEXT NOT NULL,
		season INTEGER NOT NULL,
		time_ms INTEGER NOT NULL,
		time_of_day TEXT NOT NULL,
		car_pr INTEGER NOT NULL,
		car TEXT NOT NULL,
		ghost BLOB,
		set_at INTEGER NOT NULL,
		PRIMARY KEY (player_id, track_id, season)
	);
	CREATE INDEX best_times_track ON best_times(track_id, season, time_ms);`,
}

func (s *Store) migrate(ctx context.Context) error {
	if _, err := s.db.ExecContext(ctx, `CREATE TABLE IF NOT EXISTS schema_version (version INTEGER NOT NULL)`); err != nil {
		return err
	}
	var version int
	if err := s.db.QueryRowContext(ctx, `SELECT COALESCE(MAX(version), 0) FROM schema_version`).Scan(&version); err != nil {
		return err
	}
	for i := version; i < len(migrations); i++ {
		tx, err := s.db.BeginTx(ctx, nil)
		if err != nil {
			return err
		}
		if _, err := tx.ExecContext(ctx, migrations[i]); err != nil {
			tx.Rollback()
			return fmt.Errorf("migration %d: %w", i+1, err)
		}
		if _, err := tx.ExecContext(ctx, `INSERT INTO schema_version (version) VALUES (?)`, i+1); err != nil {
			tx.Rollback()
			return err
		}
		if err := tx.Commit(); err != nil {
			return err
		}
	}
	return nil
}

// Secret returns a random secret stored under name, creating it on first use.
func (s *Store) Secret(ctx context.Context, name string) ([]byte, error) {
	b := make([]byte, 32)
	_, _ = rand.Read(b)
	if _, err := s.db.ExecContext(ctx, `INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT DO NOTHING`, name, hex.EncodeToString(b)); err != nil {
		return nil, err
	}
	var v string
	if err := s.db.QueryRowContext(ctx, `SELECT value FROM meta WHERE key = ?`, name).Scan(&v); err != nil {
		return nil, err
	}
	return hex.DecodeString(v)
}

// UseJTI records a launch token id; a second use returns ErrReplay.
func (s *Store) UseJTI(ctx context.Context, jti string, expires time.Time) error {
	if _, err := s.db.ExecContext(ctx, `DELETE FROM used_jti WHERE expires_at < ?`, time.Now().Add(-time.Hour).UnixMilli()); err != nil {
		return err
	}
	res, err := s.db.ExecContext(ctx, `INSERT INTO used_jti (jti, expires_at) VALUES (?, ?) ON CONFLICT DO NOTHING`, jti, expires.UnixMilli())
	if err != nil {
		return err
	}
	if n, _ := res.RowsAffected(); n == 0 {
		return ErrReplay
	}
	return nil
}

func nowMs() int64 { return time.Now().UnixMilli() }
