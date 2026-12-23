package game

import (
	"encoding/json"
	"log/slog"

	"nitrorush/web"
)

// fallbackLength is used when a playable track is missing from track-lengths.json.
const fallbackLength = 3000

// roundOf is what a track asks and offers the first time around, or again after a prestige: the car it unlocks at (PR), and
// four events. They are fixed: a better car makes them easier, the rivals never move along with you, so what you could not
// win yesterday you win after an upgrade, and in the end you outgrow the track. Tracks do not have to climb equally. The
// power is that of the rivals' cars; the skill of their drivers climbs as well, so on Brutal a car that is just as good is
// not enough. Tuned with tools/drive/people.ts.
func roundOf(minPR, easy, medium, hard, brutal int) Round {
	return Round{MinPR: minPR, Levels: []Level{{"Easy", easy, 0.3}, {"Medium", medium, 0.55}, {"Hard", hard, 0.7}, {"Brutal", brutal, 0.9}}}
}

// Round returns what the track looks like for a player with this many prestiges.
func (t *TrackMeta) Round(prestige int) Round {
	return t.Rounds[min(prestige, len(t.Rounds)-1)]
}

// Level finds the event with this rival power in a round.
func (r Round) Level(power int) (Level, bool) {
	for _, l := range r.Levels {
		if l.Power == power {
			return l, true
		}
	}
	return Level{}, false
}

func trackDefs() []*TrackMeta {
	tracks := []*TrackMeta{
		{ID: "harbor-loop", Name: "Harbor Loop", District: "Harbor", Type: "circuit", Laps: 3, Rounds: []Round{roundOf(100, 80, 100, 120, 150), roundOf(300, 290, 300, 330, 370)},
			Description: "A short, wide loop between the cranes and the quay. The place to learn how your car moves."},
		{ID: "downtown-dash", Name: "Downtown Dash", District: "Downtown", Type: "sprint", Laps: 1, Rounds: []Round{roundOf(100, 80, 100, 130, 160), roundOf(310, 300, 310, 340, 380)},
			Description: "From the west side through the towers to the north exit. Right-angle corners, one long diagonal, and a park you can cut through."},
		{ID: "foundry-circuit", Name: "Foundry Circuit", District: "Foundry", Type: "circuit", Laps: 3, Rounds: []Round{roundOf(130, 110, 130, 160, 190), roundOf(330, 320, 330, 360, 400)},
			Description: "Around the old steelworks. Wide sweepers, a dirt yard, a nasty hairpin, and a scrapyard that lets you skip it."},
		{ID: "canyon-run", Name: "Canyon Run", District: "Red Rock Canyon", Type: "sprint", Laps: 1, Rounds: []Round{roundOf(160, 140, 160, 190, 220), roundOf(360, 340, 360, 390, 430)},
			Description: "A climb through red rock on tarmac and dirt, with a gap in the road that you have to jump."},
		{ID: "coastal-highway", Name: "Coastal Highway", District: "Shoreline", Type: "sprint", Laps: 1, Rounds: []Round{roundOf(200, 180, 200, 230, 260), roundOf(390, 370, 390, 420, 460)},
			Description: "Flat out above the sea, until the road squeezes through the old village."},
		{ID: "midnight-ring", Name: "Midnight Ring", District: "Stadium Park", Type: "circuit", Laps: 3, Rounds: []Round{roundOf(240, 220, 240, 270, 300), roundOf(420, 400, 420, 450, 490)},
			Description: "The racing circuit around the stadium. A quick chicane, long fast bends and an infield cut."},
		{ID: "summit-pass", Name: "Summit Pass", District: "Summit Ridge", Type: "sprint", Laps: 1, Rounds: []Round{roundOf(280, 260, 280, 310, 340), roundOf(450, 430, 450, 470, 500)},
			Description: "Narrow hairpins all the way up the mountain. Only the best cars and nerves make it to the top."},
		{ID: "runway-rush", Name: "Runway Rush", District: "Solara Airfield", Type: "circuit", Laps: 3, Rounds: []Round{{MinPR: 200}}, LengthM: 4200, ComingSoon: true,
			Description: "Taxiways and a full-length runway after the last flight."},
		{ID: "dust-devil", Name: "Dust Devil", District: "Dust Flats", Type: "sprint", Laps: 1, Rounds: []Round{{MinPR: 260}}, LengthM: 5200, ComingSoon: true,
			Description: "Sand on the asphalt and nothing but heat haze ahead."},
		{ID: "pinewood-trail", Name: "Pinewood Trail", District: "Pinewood", Type: "sprint", Laps: 1, Rounds: []Round{{MinPR: 300}}, LengthM: 4600, ComingSoon: true,
			Description: "A narrow wet forest road at dawn."},
		{ID: "island-bridge", Name: "Island Bridge", District: "Bay Islands", Type: "sprint", Laps: 1, Rounds: []Round{{MinPR: 350}}, LengthM: 4800, ComingSoon: true,
			Description: "Across the suspension bridge to the islands at dusk."},
		{ID: "container-docks", Name: "Container Docks", District: "Docks", Type: "circuit", Laps: 3, Rounds: []Round{{MinPR: 420}}, LengthM: 2600, ComingSoon: true,
			Description: "A maze of container lanes under floodlights."},
		{ID: "observatory-climb", Name: "Observatory Climb", District: "Observatory Hill", Type: "sprint", Laps: 1, Rounds: []Round{{MinPR: 460}}, LengthM: 4400, ComingSoon: true,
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
