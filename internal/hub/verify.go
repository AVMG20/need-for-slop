package hub

import (
	"context"
	"errors"
	"fmt"
	"net/http"
	"strings"
	"sync"
	"time"

	"github.com/MicahParks/keyfunc/v3"
	"github.com/golang-jwt/jwt/v5"
	"golang.org/x/time/rate"
)

// Launch is the verified content of a launch token.
type Launch struct {
	PlayerID string
	Name     string
	Image    *string
	Title    string
	JTI      string
	Expires  time.Time
}

type launchClaims struct {
	jwt.RegisteredClaims
	Name  string  `json:"name"`
	Image *string `json:"image"`
	Title string  `json:"title"`
}

// Verifier checks launch tokens (ES256) against the hub's JWKS. It does not track jti: the caller must accept
// each jti once.
type Verifier struct {
	issuer   string
	audience string
	jwksURL  string

	once sync.Once
	kf   keyfunc.Keyfunc
	err  error
}

func NewVerifier(hubURL, appID string) *Verifier {
	hubURL = strings.TrimRight(hubURL, "/")
	return &Verifier{issuer: hubURL, audience: appID, jwksURL: hubURL + "/.well-known/jwks.json"}
}

// keys starts the JWKS cache lazily so a hub outage at boot doesn't block startup. Unknown kids trigger a
// refetch (rate limited), which picks up rotated keys.
func (v *Verifier) keys() (keyfunc.Keyfunc, error) {
	v.once.Do(func() {
		v.kf, v.err = keyfunc.NewDefaultOverrideCtx(context.Background(), []string{v.jwksURL}, keyfunc.Override{
			Client:            &http.Client{Timeout: 10 * time.Second},
			RefreshUnknownKID: rate.NewLimiter(rate.Every(30*time.Second), 1),
			RefreshInterval:   time.Hour,
		})
	})
	return v.kf, v.err
}

func (v *Verifier) Verify(ctx context.Context, token string) (Launch, error) {
	kf, err := v.keys()
	if err != nil {
		return Launch{}, fmt.Errorf("jwks: %w", err)
	}
	var claims launchClaims
	_, err = jwt.ParseWithClaims(token, &claims, kf.KeyfuncCtx(ctx),
		jwt.WithValidMethods([]string{"ES256"}),
		jwt.WithIssuer(v.issuer),
		jwt.WithAudience(v.audience),
		jwt.WithExpirationRequired(),
		jwt.WithLeeway(30*time.Second),
	)
	if err != nil {
		return Launch{}, err
	}
	if claims.ID == "" || claims.Subject == "" {
		return Launch{}, errors.New("launch token without jti or sub")
	}
	return Launch{
		PlayerID: claims.Subject, Name: claims.Name, Image: claims.Image, Title: claims.Title,
		JTI: claims.ID, Expires: claims.ExpiresAt.Time,
	}, nil
}
