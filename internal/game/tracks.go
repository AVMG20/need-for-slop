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

// sharp is for tracks where the field stays together, on a long bridge or a wide runway, which helps whoever chases:
// better drivers on Hard and Brutal make up for it.
func (r Round) sharp() Round {
	r.Levels[2].Skill, r.Levels[3].Skill = 0.87, 0.95
	return r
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
		{ID: "harbor-loop", Name: "Harbor Loop", District: "Harbor", Type: "circuit", Laps: 3, Rounds: []Round{roundOf(100, 80, 100, 120, 150), roundOf(300, 290, 300, 330, 370), roundOf(480, 460, 480, 500, 520)},
			Description: "A short, wide loop between the cranes and the quay. The place to learn how your car moves."},
		{ID: "downtown-dash", Name: "Downtown Dash", District: "Downtown", Type: "sprint", Laps: 1, Rounds: []Round{roundOf(100, 80, 100, 130, 160), roundOf(310, 300, 310, 340, 380), roundOf(490, 470, 490, 510, 530)},
			Description: "From the west side through the towers to the north exit. Right-angle corners, one long diagonal, and a park you can cut through."},
		{ID: "foundry-circuit", Name: "Foundry Circuit", District: "Foundry", Type: "circuit", Laps: 3, Rounds: []Round{roundOf(130, 110, 130, 160, 190), roundOf(330, 320, 330, 360, 400), roundOf(500, 480, 500, 520, 540)},
			Description: "Around the old steelworks. Wide sweepers, a dirt yard, a nasty hairpin, and a scrapyard that lets you skip it."},
		{ID: "canyon-run", Name: "Canyon Run", District: "Red Rock Canyon", Type: "sprint", Laps: 1, Rounds: []Round{roundOf(160, 140, 160, 190, 220), roundOf(360, 340, 360, 390, 430), roundOf(510, 490, 510, 530, 550)},
			Description: "A climb through red rock on tarmac and dirt, with a gap in the road that you have to jump."},
		{ID: "pinewood-trail", Name: "Pinewood Trail", District: "Pinewood", Type: "sprint", Laps: 1, Rounds: []Round{roundOf(180, 160, 180, 210, 240), roundOf(380, 360, 380, 410, 450), roundOf(520, 500, 520, 540, 560)},
			Description: "Down through tall wet pines on tarmac, gravel and mud. Cross the creek under the falls, then cut through the sawmill if you dare."},
		{ID: "coastal-highway", Name: "Coastal Highway", District: "Shoreline", Type: "sprint", Laps: 1, Rounds: []Round{roundOf(200, 180, 200, 230, 260), roundOf(390, 370, 390, 420, 460), roundOf(530, 510, 530, 550, 570)},
			Description: "Flat out above the sea, until the road squeezes through the old village."},
		{ID: "runway-rush", Name: "Runway Rush", District: "Solara Airfield", Type: "circuit", Laps: 3, Rounds: []Round{roundOf(220, 200, 220, 250, 280).sharp(), roundOf(400, 380, 400, 430, 470).sharp(), roundOf(530, 510, 530, 550, 570).sharp()},
			Description: "Flat out down the old runway, then back between the hangars and under the wing of a freighter. One hangar has both doors open."},
		{ID: "midnight-ring", Name: "Midnight Ring", District: "Stadium Park", Type: "circuit", Laps: 3, Rounds: []Round{roundOf(240, 220, 240, 270, 300), roundOf(420, 400, 420, 450, 490), roundOf(540, 520, 540, 560, 580)},
			Description: "The racing circuit around the stadium. A quick chicane, long fast bends and an infield cut."},
		{ID: "island-bridge", Name: "Island Bridge", District: "Bay Islands", Type: "sprint", Laps: 1, Rounds: []Round{roundOf(260, 240, 260, 290, 320).sharp(), roundOf(430, 410, 430, 460, 490).sharp(), roundOf(550, 530, 550, 570, 590).sharp()},
			Description: "Over the great bridge to Gannet Isle, round the fishing harbour or straight across its jetty, over a lifting bridge that stuck half open, and through the old battery."},
		{ID: "summit-pass", Name: "Summit Pass", District: "Summit Ridge", Type: "sprint", Laps: 1, Rounds: []Round{roundOf(280, 260, 280, 310, 340), roundOf(450, 430, 450, 470, 500), roundOf(560, 540, 560, 580, 600)},
			Description: "Narrow hairpins all the way up the mountain. Only the best cars and nerves make it to the top."},
		{ID: "dust-devil", Name: "Dust Devil", District: "Dust Flats", Type: "sprint", Laps: 1, Rounds: []Round{{MinPR: 260}}, LengthM: 5200, ComingSoon: true,
			Description: "Sand on the asphalt and nothing but heat haze ahead."},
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
