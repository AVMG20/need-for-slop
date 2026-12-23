package game

import (
	crand "crypto/rand"
	"encoding/binary"
	"encoding/hex"
	"fmt"
	"math/rand/v2"
)

type cryptoSource struct{}

func (cryptoSource) Uint64() uint64 {
	var b [8]byte
	_, _ = crand.Read(b[:]) // never fails since Go 1.24
	return binary.LittleEndian.Uint64(b[:])
}

// NewRand returns a generator backed by crypto/rand.
func NewRand() *rand.Rand { return rand.New(cryptoSource{}) }

// NewID returns a random hex id of n bytes.
func NewID(n int) string {
	b := make([]byte, n)
	_, _ = crand.Read(b)
	return hex.EncodeToString(b)
}

var racerNames = []string{
	"Viper Valdez", "Lil Turbo", "Midnight Mara", "Drift Daddy", "Kenji 'Redline' Mori", "Vex", "Blue Ghost",
	"Sasha Sideways", "Big Tony", "Nitro Nina", "Apex Andy", "Rook", "Zero", "Duchess", "Ratchet",
	"Smokey Joe", "Jet Lagrange", "Kat Kurve", "Boost Boris", "Lola Launch", "The Mechanic", "Switchblade",
	"Mama Gasket", "Yuki Snowdrift", "Diesel Dee", "Riko Rev", "Captain Clutch", "Pixel", "Static",
	"Tarmac Tess", "Vinnie Vroom", "Ollie Oversteer", "Torque Tanaka", "Rosa Redlight", "Hotshoe Hal",
	"Spark", "Glitch", "Marlowe", "Juno Jumpstart", "Cruz Control",
}

// GenerateAI picks n opponents for a level: cars near its power, drivers near its skill.
func GenerateAI(rng *rand.Rand, l Level, n int) []RacerSpec {
	power := l.Power
	cars := carsForPower(power)
	names := rng.Perm(len(racerNames))
	order := rng.Perm(len(cars))
	out := make([]RacerSpec, 0, n)
	for i := range n {
		def := cars[order[i%len(order)]]
		car := buildFor(rng, gradesFor(rng, def, power+rng.IntN(13)-6))
		skill := round(l.Skill+(rng.Float64()-0.5)*0.06, 3)
		out = append(out, RacerSpec{
			ID:    fmt.Sprintf("ai-%d", i+1),
			Name:  racerNames[names[i%len(names)]],
			IsAI:  true,
			Car:   RacerCar{CarID: def.ID, Visual: def.Visual, Cosmetics: randomCosmetics(rng, def, power), Stats: Stats(def, car), PR: PR(def, car.Grades())},
			Skill: &skill,
		})
	}
	return out
}

// aiSpread is how far (PR) a car may fall short of the power of an event, or be over it, so that grids have more kinds of cars.
const aiSpread = 10

// carsForPower lists cars whose PR range covers power or nearly does, or the closest one.
func carsForPower(power int) []*CarDef {
	var fit []*CarDef
	for _, c := range Get().Cars {
		if c.BasePR <= power+aiSpread && power <= c.MaxPR+aiSpread {
			fit = append(fit, c)
		}
	}
	if len(fit) > 0 {
		return fit
	}
	best, bestDist := Get().Cars[0], 1<<30
	for _, c := range Get().Cars {
		d := max(c.BasePR-power, power-c.MaxPR)
		if d < bestDist {
			best, bestDist = c, d
		}
	}
	return []*CarDef{best}
}

// gradesFor raises random slots, favouring the ones furthest behind, until the car reaches target PR.
func gradesFor(rng *rand.Rand, def *CarDef, target int) Grades {
	var g Grades
	for PR(def, g) < target {
		total := 0
		for _, x := range g {
			total += int(MaxGrade - x)
		}
		if total == 0 {
			break
		}
		pick := rng.IntN(total)
		for s, x := range g {
			if pick < int(MaxGrade-x) {
				g[s]++
				break
			}
			pick -= int(MaxGrade - x)
		}
	}
	return g
}

// buildFor picks a kind of part for each grade: one rival is quick off the line, the next one flies on the straight.
func buildFor(rng *rand.Rand, g Grades) (b Build) {
	for s := range numSlots {
		var fit []*Part
		for _, p := range parts[s] {
			if p.Grade == g[s] {
				fit = append(fit, p)
			}
		}
		b = b.with(fit[rng.IntN(len(fit))])
	}
	return b
}

func randomCosmetics(rng *rand.Rand, def *CarDef, power int) Cosmetics {
	pick := func(slot string) any {
		var vals []any
		for _, o := range Get().Cosmetics {
			if o.Slot == slot {
				vals = append(vals, o.Value)
			}
		}
		return vals[rng.IntN(len(vals))]
	}
	c := def.DefaultCosmetics
	c.Paint = pick("paint").(string)
	c.Finish = []string{"gloss", "gloss", "metallic", "matte"}[rng.IntN(4)]
	if power >= 300 && rng.IntN(4) == 0 {
		c.Finish = []string{"pearl", "chrome", "chameleon"}[rng.IntN(3)]
	}
	c.Rims = pick("rims").(int)
	c.RimColor = pick("rimColor").(string)
	c.Spoiler = pick("spoiler").(int)
	c.Kit = pick("kit").(int)
	c.Hood = pick("hood").(int)
	c.Tint = pick("tint").(int)
	c.Livery = pick("livery").(int)
	c.LiveryColor = pick("liveryColor").(string)
	c.NitroColor = pick("nitroColor").(string)
	c.Underglow = nil
	if rng.IntN(3) == 0 {
		if s, ok := pick("underglow").(string); ok {
			c.Underglow = &s
		}
	}
	return c
}

// GridSize is the number of cars in a full race.
const GridSize = 8

// SoloSetup builds a solo race: the player starts towards the back of a full grid of AI.
func SoloSetup(rng *rand.Rand, raceID string, t *TrackMeta, level Level, at RaceTime, you RacerSpec) RaceSetup {
	power := level.Power
	const playerGrid = 5
	you.Grid = playerGrid
	opponents := GenerateAI(rng, level, GridSize-1)
	grid := 0
	for i := range opponents {
		if grid == playerGrid {
			grid++
		}
		opponents[i].Grid = grid
		grid++
	}
	return RaceSetup{
		RaceID: raceID, TrackID: t.ID, Laps: t.Laps, Power: power, Mode: "solo", Time: at, Heat: RollHeat(rng, at, power), Seed: rng.Uint32(),
		You: you, Opponents: opponents, Remotes: []RacerSpec{},
	}
}

func clamp(v, lo, hi float64) float64 { return max(lo, min(hi, v)) }
