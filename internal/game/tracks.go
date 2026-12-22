package game

import (
	"encoding/json"
	"log/slog"

	"nitrorush/web"
)

// fallbackLength is used when a playable track is missing from track-lengths.json.
const fallbackLength = 3000

func trackDefs() []*TrackMeta {
	tracks := []*TrackMeta{
		{ID: "harbor-loop", Name: "Harbor Loop", District: "Harbor", Type: "circuit", Laps: 3, MinPR: 100,
			Description: "A short, wide loop between the cranes and the quay. The place to learn how your car moves."},
		{ID: "downtown-dash", Name: "Downtown Dash", District: "Downtown", Type: "sprint", Laps: 1, MinPR: 100,
			Description: "From the west side through the towers to the north exit. Right-angle corners, one long diagonal, and a park you can cut through."},
		{ID: "foundry-circuit", Name: "Foundry Circuit", District: "Foundry", Type: "circuit", Laps: 3, MinPR: 140,
			Description: "Around the old steelworks. Wide sweepers, a dirt yard, a nasty hairpin, and a scrapyard that lets you skip it."},
		{ID: "canyon-run", Name: "Canyon Run", District: "Red Rock Canyon", Type: "sprint", Laps: 1, MinPR: 190,
			Description: "A climb through red rock on tarmac and dirt, with a gap in the road that you have to jump."},
		{ID: "coastal-highway", Name: "Coastal Highway", District: "Shoreline", Type: "sprint", Laps: 1, MinPR: 250,
			Description: "Flat out above the sea, until the road squeezes through the old village."},
		{ID: "midnight-ring", Name: "Midnight Ring", District: "Stadium Park", Type: "circuit", Laps: 3, MinPR: 320,
			Description: "The racing circuit around the stadium. A quick chicane, long fast bends and an infield cut."},
		{ID: "summit-pass", Name: "Summit Pass", District: "Summit Ridge", Type: "sprint", Laps: 1, MinPR: 400,
			Description: "Narrow hairpins all the way up the mountain. Only the best cars and nerves make it to the top."},
		{ID: "runway-rush", Name: "Runway Rush", District: "Solara Airfield", Type: "circuit", Laps: 3, MinPR: 200, LengthM: 4200, ComingSoon: true,
			Description: "Taxiways and a full-length runway after the last flight."},
		{ID: "dust-devil", Name: "Dust Devil", District: "Dust Flats", Type: "sprint", Laps: 1, MinPR: 260, LengthM: 5200, ComingSoon: true,
			Description: "Sand on the asphalt and nothing but heat haze ahead."},
		{ID: "pinewood-trail", Name: "Pinewood Trail", District: "Pinewood", Type: "sprint", Laps: 1, MinPR: 300, LengthM: 4600, ComingSoon: true,
			Description: "A narrow wet forest road at dawn."},
		{ID: "island-bridge", Name: "Island Bridge", District: "Bay Islands", Type: "sprint", Laps: 1, MinPR: 350, LengthM: 4800, ComingSoon: true,
			Description: "Across the suspension bridge to the islands at dusk."},
		{ID: "container-docks", Name: "Container Docks", District: "Docks", Type: "circuit", Laps: 3, MinPR: 420, LengthM: 2600, ComingSoon: true,
			Description: "A maze of container lanes under floodlights."},
		{ID: "observatory-climb", Name: "Observatory Climb", District: "Observatory Hill", Type: "sprint", Laps: 1, MinPR: 460, LengthM: 4400, ComingSoon: true,
			Description: "The hill climb to the observatory under the stars."},
	}
	lengths := map[string]int{}
	if err := json.Unmarshal(web.TrackLengths, &lengths); err != nil {
		slog.Error("track-lengths.json", "err", err)
	}
	for _, t := range tracks {
		if n, ok := lengths[t.ID]; ok {
			t.LengthM = (n + 5) / 10 * 10
		} else if !t.ComingSoon {
			slog.Warn("no length for track, run `bun run build` in web/", "track", t.ID)
			t.LengthM = fallbackLength
		}
	}
	return tracks
}
