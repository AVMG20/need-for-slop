package hub

import (
	"context"
	"errors"

	"nitrorush/internal/store"
)

// Dev stands in for the hub for local dev players: gems live in the local database, stars are accepted as-is.
type Dev struct {
	Store *store.Store
}

// Spend's playerID is the local player id for dev players.
func (d Dev) Spend(ctx context.Context, playerID string, amount int, _ string, key string) (SpendResult, error) {
	spendID, gems, err := d.Store.DevSpend(ctx, playerID, key, amount)
	if errors.Is(err, store.ErrNotEnoughGems) {
		return SpendResult{}, &Error{Status: 400, Message: "Not enough gems"}
	}
	return SpendResult{SpendID: spendID, Gems: gems}, err
}

func (d Dev) Refund(ctx context.Context, spendID string) (int, error) {
	return d.Store.DevRefund(ctx, spendID)
}

func (d Dev) SetStars(_ context.Context, _ string, stars int, _ int64) (StarsResult, error) {
	return StarsResult{Applied: true, Stars: stars, Best: stars}, nil
}

func (d Dev) GetPlayer(ctx context.Context, playerID string) (Player, error) {
	p, err := d.Store.Player(ctx, playerID)
	if err != nil {
		return Player{}, err
	}
	return Player{ID: p.ID, Name: p.Name, Image: p.Image, Gems: p.Gems, Stars: p.Profile.Stars, Title: p.Title}, nil
}
