// Package web embeds the built client (web/dist).
package web

import (
	"embed"
	"io/fs"
)

//go:embed all:dist
var dist embed.FS

// TrackLengths maps track ids to meters; web/scripts/track-lengths.ts writes it from the world data.
//
//go:embed src/shared/track-lengths.json
var TrackLengths []byte

// Dist is the built client; it holds only .keep until `bun run build` ran.
func Dist() fs.FS {
	sub, err := fs.Sub(dist, "dist")
	if err != nil {
		panic(err)
	}
	return sub
}
