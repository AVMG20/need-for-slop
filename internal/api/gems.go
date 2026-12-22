package api

import (
	"context"
	"errors"
	"log/slog"
	"net/http"

	"nitrorush/internal/game"
	"nitrorush/internal/hub"
	"nitrorush/internal/store"
)

// gemsBuy follows the hub spend contract: a pending purchase row keyed by the client's idempotency key, one
// hub spend with that key, delivery once per spendId in one transaction, and a refund when delivery fails.
func (s *Server) gemsBuy(w http.ResponseWriter, r *http.Request, p *store.Player) {
	var body struct {
		OfferID        string `json:"offerId"`
		IdempotencyKey string `json:"idempotencyKey"`
	}
	if !decode(w, r, &body) {
		return
	}
	offer, ok := game.Offer(body.OfferID)
	if !ok {
		writeError(w, http.StatusBadRequest, "Unknown offer")
		return
	}
	if n := len(body.IdempotencyKey); n < 8 || n > 64 {
		writeError(w, http.StatusBadRequest, "idempotencyKey must be 8 to 64 characters")
		return
	}
	api, hubPlayer := s.hubFor(p)
	if api == nil {
		writeError(w, http.StatusServiceUnavailable, "Gem purchases are unavailable right now")
		return
	}
	ctx := r.Context()
	purchase, err := s.store.StartPurchase(ctx, p.ID, offer.ID, body.IdempotencyKey, offer.Gems)
	if errors.Is(err, store.ErrKeyReused) {
		writeError(w, http.StatusConflict, "This idempotency key was used for another offer")
		return
	}
	if err != nil {
		fail(w, r, err)
		return
	}
	switch purchase.Status {
	case store.PurchaseGranted:
		writeJSON(w, http.StatusOK, map[string]any{"me": buildMe(p), "gems": p.Gems})
		return
	case store.PurchaseRefunded:
		writeError(w, http.StatusConflict, "This purchase failed and your gems were refunded, please try again")
		return
	case store.PurchasePending, store.PurchaseFailed:
		// A retry after a failed spend may succeed now (e.g. the player got more gems).
		if err := p.Profile.CheckOffer(offer); err != nil {
			fail(w, r, err)
			return
		}
	}

	// The hub key is scoped per player so two players can't collide on a client-chosen key.
	spend, err := api.Spend(ctx, hubPlayer, offer.Gems, offer.Name, p.ID+":"+body.IdempotencyKey)
	if err != nil {
		var he *hub.Error
		if errors.As(err, &he) && he.Permanent() {
			_ = s.store.SetPurchaseStatus(ctx, purchase.ID, store.PurchaseFailed, nil)
			writeError(w, http.StatusBadRequest, he.Message)
			return
		}
		slog.Error("gem spend", "err", err)
		writeError(w, http.StatusBadGateway, "Could not reach Polynux, please try again")
		return
	}
	if err := s.store.SetPurchaseStatus(ctx, purchase.ID, store.PurchaseCharged, &spend.SpendID); err != nil {
		slog.Error("mark purchase charged", "err", err)
	}

	updated, starUp, err := s.store.Update(ctx, p.ID, func(tx *store.Tx) error {
		tx.Player.Gems = spend.Gems
		granted, err := tx.GrantPurchase(purchase.ID, spend.SpendID)
		if err != nil || !granted {
			return err
		}
		if s.failGrant != nil {
			if err := s.failGrant(); err != nil {
				return err
			}
		}
		tx.Player.Profile.ApplyOffer(offer)
		return nil
	})
	if err != nil {
		s.refund(context.WithoutCancel(ctx), api, purchase.ID, spend.SpendID, err)
		writeError(w, http.StatusInternalServerError, "The purchase failed and your gems were refunded")
		return
	}
	if starUp {
		s.reportStars(ctx, p.ID)
	}
	writeJSON(w, http.StatusOK, map[string]any{"me": buildMe(updated), "gems": updated.Gems})
}

func (s *Server) refund(ctx context.Context, api hub.API, purchaseID int64, spendID string, cause error) {
	slog.Error("granting purchase failed, refunding", "purchase", purchaseID, "err", cause)
	if _, err := api.Refund(ctx, spendID); err != nil {
		slog.Error("refund failed", "purchase", purchaseID, "spend", spendID, "err", err)
		return
	}
	if err := s.store.SetPurchaseStatus(ctx, purchaseID, store.PurchaseRefunded, nil); err != nil {
		slog.Error("mark purchase refunded", "err", err)
	}
}
