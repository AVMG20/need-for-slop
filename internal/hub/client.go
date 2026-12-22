// Package hub talks to the Polynux hub: launch token verification and the app API (manifest, gems, stars).
package hub

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"strings"
	"time"
)

// Error is a non-2xx answer from the hub; Message is the hub's statusMessage.
type Error struct {
	Status  int
	Message string
}

func (e *Error) Error() string { return fmt.Sprintf("hub %d: %s", e.Status, e.Message) }

// Permanent reports whether retrying the same call cannot succeed.
func (e *Error) Permanent() bool { return e.Status >= 400 && e.Status < 500 && e.Status != 429 }

type SpendResult struct {
	SpendID string `json:"spendId"`
	Gems    int    `json:"gems"`
}

type StarsResult struct {
	Applied bool   `json:"applied"`
	Stars   int    `json:"stars"`
	Best    int    `json:"best"`
	Bounty  int    `json:"bounty"`
	Total   int    `json:"total"`
	Title   string `json:"title"`
}

type Player struct {
	ID    string  `json:"id"`
	Name  string  `json:"name"`
	Image *string `json:"image"`
	Gems  int     `json:"gems"`
	Stars int     `json:"stars"`
	Title string  `json:"title"`
}

type StarDef struct {
	Key         string `json:"key"`
	Name        string `json:"name"`
	Description string `json:"description,omitempty"`
}

type Game struct {
	Slug        string    `json:"slug"`
	Name        string    `json:"name"`
	Tagline     string    `json:"tagline,omitempty"`
	Description string    `json:"description,omitempty"`
	PlayPath    string    `json:"playPath"`
	Icon        string    `json:"icon,omitempty"`
	Cover       *string   `json:"cover"`
	Accent      string    `json:"accent,omitempty"`
	Visibility  string    `json:"visibility,omitempty"`
	Stars       []StarDef `json:"stars"`
}

// API is the per-player part of the hub API. Dev players get a local stub with the same behaviour.
type API interface {
	Spend(ctx context.Context, playerID string, amount int, reason, idempotencyKey string) (SpendResult, error)
	Refund(ctx context.Context, spendID string) (int, error)
	SetStars(ctx context.Context, playerID string, stars int, seq int64) (StarsResult, error)
	GetPlayer(ctx context.Context, playerID string) (Player, error)
}

// Client calls the hub with the app API key.
type Client struct {
	BaseURL string // e.g. https://polymarket.avmg.nl
	Key     string // pnx_…, never logged
	Game    string // game slug
	HTTP    *http.Client
}

func NewClient(baseURL, key, game string) *Client {
	return &Client{BaseURL: strings.TrimRight(baseURL, "/"), Key: key, Game: game, HTTP: &http.Client{Timeout: 10 * time.Second}}
}

func (c *Client) do(ctx context.Context, method, path string, body, out any) error {
	var rd io.Reader
	if body != nil {
		b, err := json.Marshal(body)
		if err != nil {
			return err
		}
		rd = bytes.NewReader(b)
	}
	req, err := http.NewRequestWithContext(ctx, method, c.BaseURL+"/api/v1"+path, rd)
	if err != nil {
		return err
	}
	req.Header.Set("Authorization", "Bearer "+c.Key)
	req.Header.Set("Content-Type", "application/json")
	res, err := c.HTTP.Do(req)
	if err != nil {
		return err
	}
	defer res.Body.Close()
	data, err := io.ReadAll(io.LimitReader(res.Body, 1<<20))
	if err != nil {
		return err
	}
	if res.StatusCode/100 != 2 {
		var e struct {
			StatusMessage string `json:"statusMessage"`
		}
		_ = json.Unmarshal(data, &e)
		if e.StatusMessage == "" {
			e.StatusMessage = http.StatusText(res.StatusCode)
		}
		return &Error{Status: res.StatusCode, Message: e.StatusMessage}
	}
	if out == nil {
		return nil
	}
	return json.Unmarshal(data, out)
}

func (c *Client) PushManifest(ctx context.Context, games []Game) error {
	return c.do(ctx, http.MethodPut, "/manifest", map[string]any{"games": games}, nil)
}

func (c *Client) Ping(ctx context.Context) error {
	return c.do(ctx, http.MethodGet, "/ping", nil, nil)
}

func (c *Client) Spend(ctx context.Context, playerID string, amount int, reason, key string) (SpendResult, error) {
	var r SpendResult
	err := c.do(ctx, http.MethodPost, "/gems/spend", map[string]any{
		"playerId": playerID, "amount": amount, "game": c.Game, "reason": reason, "idempotencyKey": key,
	}, &r)
	return r, err
}

func (c *Client) Refund(ctx context.Context, spendID string) (int, error) {
	var r struct {
		Gems int `json:"gems"`
	}
	err := c.do(ctx, http.MethodPost, "/gems/refund", map[string]any{"spendId": spendID}, &r)
	return r.Gems, err
}

func (c *Client) SetStars(ctx context.Context, playerID string, stars int, seq int64) (StarsResult, error) {
	var r StarsResult
	err := c.do(ctx, http.MethodPut, "/stars", map[string]any{"playerId": playerID, "game": c.Game, "stars": stars, "seq": seq}, &r)
	return r, err
}

func (c *Client) GetPlayer(ctx context.Context, playerID string) (Player, error) {
	var p Player
	err := c.do(ctx, http.MethodGet, "/players/"+url.PathEscape(playerID), nil, &p)
	return p, err
}
