package store

import (
	"context"
	"database/sql"
	"errors"
)

var (
	ErrKeyReused     = errors.New("idempotency key already used for another offer")
	ErrNotEnoughGems = errors.New("Not enough gems")
)

const (
	PurchasePending  = "pending"
	PurchaseCharged  = "charged"
	PurchaseGranted  = "granted"
	PurchaseFailed   = "failed"
	PurchaseRefunded = "refunded"
)

type Purchase struct {
	ID       int64
	PlayerID string
	OfferID  string
	Key      string
	Gems     int
	Status   string
	SpendID  *string
}

// StartPurchase stores a pending purchase for the idempotency key, or returns the one already stored.
func (s *Store) StartPurchase(ctx context.Context, playerID, offerID, key string, gems int) (Purchase, error) {
	now := nowMs()
	if _, err := s.db.ExecContext(ctx, `
		INSERT INTO purchases (player_id, offer_id, idem_key, gems, status, created_at, updated_at)
		VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT (player_id, idem_key) DO NOTHING`,
		playerID, offerID, key, gems, PurchasePending, now, now); err != nil {
		return Purchase{}, err
	}
	var p Purchase
	err := s.db.QueryRowContext(ctx, `
		SELECT id, player_id, offer_id, idem_key, gems, status, spend_id FROM purchases WHERE player_id = ? AND idem_key = ?`,
		playerID, key).Scan(&p.ID, &p.PlayerID, &p.OfferID, &p.Key, &p.Gems, &p.Status, &p.SpendID)
	if err != nil {
		return p, err
	}
	if p.OfferID != offerID {
		return p, ErrKeyReused
	}
	return p, nil
}

// SetPurchaseStatus moves a purchase that is not granted yet to status (and records the spend id when given).
func (s *Store) SetPurchaseStatus(ctx context.Context, id int64, status string, spendID *string) error {
	_, err := s.db.ExecContext(ctx, `
		UPDATE purchases SET status = ?, spend_id = COALESCE(?, spend_id), updated_at = ?
		WHERE id = ? AND status <> ?`, status, spendID, nowMs(), id, PurchaseGranted)
	return err
}

// GrantPurchase marks the purchase granted for spendID. It reports false when it was granted before, so the
// caller delivers each spend exactly once.
func (t *Tx) GrantPurchase(id int64, spendID string) (bool, error) {
	res, err := t.tx.ExecContext(t.ctx, `
		UPDATE purchases SET status = ?, spend_id = ?, updated_at = ?
		WHERE id = ? AND player_id = ? AND status IN (?, ?)`,
		PurchaseGranted, spendID, nowMs(), id, t.Player.ID, PurchasePending, PurchaseCharged)
	if err != nil {
		return false, err
	}
	n, _ := res.RowsAffected()
	return n == 1, nil
}

// DevSpend charges a dev player's local gems, idempotent per key like the hub.
func (s *Store) DevSpend(ctx context.Context, playerID, key string, amount int) (spendID string, gems int, err error) {
	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return "", 0, err
	}
	defer tx.Rollback()
	err = tx.QueryRowContext(ctx, `SELECT spend_id FROM dev_spends WHERE idem_key = ?`, key).Scan(&spendID)
	if errors.Is(err, sql.ErrNoRows) {
		res, err := tx.ExecContext(ctx, `UPDATE players SET gems = gems - ? WHERE id = ? AND gems >= ?`, amount, playerID, amount)
		if err != nil {
			return "", 0, err
		}
		if n, _ := res.RowsAffected(); n == 0 {
			return "", 0, ErrNotEnoughGems
		}
		spendID = "dev-" + key
		if _, err := tx.ExecContext(ctx, `INSERT INTO dev_spends (idem_key, spend_id, player_id, amount) VALUES (?, ?, ?, ?)`,
			key, spendID, playerID, amount); err != nil {
			return "", 0, err
		}
	} else if err != nil {
		return "", 0, err
	}
	if err := tx.QueryRowContext(ctx, `SELECT gems FROM players WHERE id = ?`, playerID).Scan(&gems); err != nil {
		return "", 0, err
	}
	return spendID, gems, tx.Commit()
}

// DevRefund returns a dev spend's gems once.
func (s *Store) DevRefund(ctx context.Context, spendID string) (gems int, err error) {
	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return 0, err
	}
	defer tx.Rollback()
	var playerID string
	var amount int
	err = tx.QueryRowContext(ctx, `
		UPDATE dev_spends SET refunded = 1 WHERE spend_id = ? AND refunded = 0 RETURNING player_id, amount`, spendID).
		Scan(&playerID, &amount)
	if errors.Is(err, sql.ErrNoRows) {
		return 0, errors.New("spend not found or already refunded")
	}
	if err != nil {
		return 0, err
	}
	if err := tx.QueryRowContext(ctx, `UPDATE players SET gems = gems + ? WHERE id = ? RETURNING gems`, amount, playerID).Scan(&gems); err != nil {
		return 0, err
	}
	return gems, tx.Commit()
}
