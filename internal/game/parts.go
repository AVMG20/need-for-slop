package game

import (
	"encoding/json"
	"math"
	"slices"
)

// Every slot has the same shelf: what the factory fitted, a cheap street part, and then two kinds of part in three grades.
// The grade sets the PR and how much better the car gets; the kind is a choice: better at one thing, worse at another.

// Grade is how good a part is. All parts of one grade are worth the same PR.
type Grade int

const MaxGrade Grade = 4

var GradeNames = [MaxGrade + 1]string{"Stock", "Street", "Sport", "Race", "Elite"}

// gradeCost is the relative price of a part. Every part is bought for its full price; what you no longer need can be sold.
var gradeCost = [MaxGrade + 1]float64{0, 1, 3, 6.5, 12}

const (
	// costUnit makes CarDef.upgradeBudget the price of going up grade by grade and selling every old part.
	costUnit = 14.5
	// SellShare is the part of the price you get back.
	SellShare = 0.75
)

// kindShare is how much of a kind's character shows at each grade.
var kindShare = [MaxGrade + 1]float64{0, 0, 0.5, 0.75, 1}

// Tilt is what a kind of part does on top of its grade, as shares: 0.04 is 4% better, -0.04 is 4% worse. Drift is added.
type Tilt struct {
	Speed    float64 `json:"speed,omitempty"`
	Accel    float64 `json:"accel,omitempty"`
	Handling float64 `json:"handling,omitempty"`
	Drift    float64 `json:"drift,omitempty"`
	Braking  float64 `json:"braking,omitempty"`
	Nitro    float64 `json:"nitro,omitempty"`
	Kick     float64 `json:"kick,omitempty"`
}

func (t Tilt) plus(o Tilt, share float64) Tilt {
	return Tilt{
		Speed: t.Speed + o.Speed*share, Accel: t.Accel + o.Accel*share, Handling: t.Handling + o.Handling*share, Drift: t.Drift + o.Drift*share,
		Braking: t.Braking + o.Braking*share, Nitro: t.Nitro + o.Nitro*share, Kick: t.Kick + o.Kick*share,
	}
}

func (t Tilt) apply(s CarStats) CarStats {
	s.TopSpeed = round(s.TopSpeed*(1+t.Speed), 1)
	s.Accel = round(s.Accel*(1-t.Accel), 2)
	s.Grip = round(s.Grip*(1+t.Handling), 3)
	s.Handling = round(s.Handling*(1+t.Handling/2), 3)
	s.Driftiness = round(clamp(s.Driftiness+t.Drift, 0.1, 0.95), 3)
	s.Braking = round(s.Braking*(1+t.Braking), 3)
	s.Nitro = round(s.Nitro*(1+t.Nitro), 2)
	s.Kick = round(1+t.Kick, 3)
	return s
}

// words names what the tilt changes, the way the stat bars call it, most important first.
func (t Tilt) words() (good, bad []string) {
	for _, x := range []struct {
		name string
		v    float64
	}{{"Drift", t.Drift}, {"Top speed", t.Speed}, {"Acceleration", t.Accel}, {"Handling", t.Handling}, {"Braking", t.Braking}, {"Nitro time", t.Nitro}, {"Nitro push", t.Kick}} {
		switch {
		case x.v > 0:
			good = append(good, x.name)
		case x.v < 0:
			bad = append(bad, x.name)
		}
	}
	return good, bad
}

// Part is one thing on the shelf of a slot.
type Part struct {
	ID          string   `json:"id"`
	Kind        string   `json:"kind"` // stock, street, or the slot's own two kinds
	Name        string   `json:"name"`
	Grade       Grade    `json:"grade"`
	GradeName   string   `json:"gradeName"`
	Description string   `json:"description"`
	Good        []string `json:"good"`
	Bad         []string `json:"bad"`
	Tilt        Tilt     `json:"tilt"` // at this grade

	slot Slot
}

type kind struct {
	id, name, description string
	tilt                  Tilt // at Elite
}

type shelf struct {
	stock, street string // names
	kinds         [2]kind
}

var shelves = [numSlots]shelf{
	Engine: {"Factory Engine", "Street Tune", [2]kind{
		{"light", "Light Block", "Less weight over the front wheels. Turns and brakes better, but has less power.", Tilt{Handling: 0.035, Braking: 0.05, Speed: -0.03, Accel: -0.04}},
		{"big", "Big Block", "All the power you can fit under a hood. Heavy, so the car turns and brakes worse.", Tilt{Speed: 0.035, Accel: 0.05, Handling: -0.03, Braking: -0.05}},
	}},
	Turbo: {"Factory Turbo", "Street Turbo", [2]kind{
		{"quick", "Quick Turbo", "Small and always awake. Pulls hard out of corners, runs out of breath at the top.", Tilt{Accel: 0.08, Speed: -0.04}},
		{"giant", "Giant Turbo", "Takes a moment to wake up, then never stops pulling. For long straights.", Tilt{Speed: 0.05, Accel: -0.045}},
	}},
	Transmission: {"Factory Gearbox", "Street Gearbox", [2]kind{
		{"short", "Short Gears", "Gears close together. Fast off the line, but it tops out sooner.", Tilt{Accel: 0.06, Speed: -0.035}},
		{"long", "Long Gears", "Slower to get going, with a lot more speed at the end.", Tilt{Speed: 0.045, Accel: -0.035}},
	}},
	Tires: {"Factory Tires", "Street Tires", [2]kind{
		{"slick", "Slicks", "Soft and sticky. Glued to the corner, but they drag on the straight.", Tilt{Handling: 0.04, Speed: -0.05}},
		{"hard", "Speed Tires", "Hard and narrow. They roll easily and reach a higher top speed, with less grip in corners.", Tilt{Speed: 0.045, Handling: -0.02}},
	}},
	Suspension: {"Factory Springs", "Street Springs", [2]kind{
		{"track", "Track Setup", "Low and stiff. The car stays flat and follows the line, and does not like to slide.", Tilt{Handling: 0.02, Drift: -0.15, Accel: -0.03}},
		{"drift", "Drift Setup", "Loose at the back. Slides are easy to start and easy to hold.", Tilt{Drift: 0.2, Accel: 0.03, Handling: -0.01}},
	}},
	Brakes: {"Factory Brakes", "Street Brakes", [2]kind{
		{"disc", "Giant Discs", "Brake much later. Heavy wheels take longer to spin up.", Tilt{Braking: 0.15, Accel: -0.03}},
		{"ceramic", "Light Discs", "They weigh nothing, so the car picks up speed quicker. Brake a bit earlier.", Tilt{Accel: 0.04, Braking: -0.1}},
	}},
	Nitro: {"Factory Bottle", "Street Bottle", [2]kind{
		{"burn", "Long Burn", "Burns slowly. A long, steady push.", Tilt{Nitro: 0.22, Kick: -0.15}},
		{"shot", "Hard Shot", "Everything at once. A short but brutal push.", Tilt{Kick: 0.35, Nitro: -0.25}},
	}},
}

const partsPerSlot = 8

// parts lists the shelves by slot: stock, street, and both kinds at Sport, Race and Elite.
var parts = func() (all [numSlots][partsPerSlot]*Part) {
	for s := range numSlots {
		sh, i := shelves[s], 0
		add := func(k string, g Grade, name, description string, t Tilt) {
			p := &Part{ID: s.String() + "-" + k, Kind: k, Name: name, Grade: g, GradeName: GradeNames[g], Description: description, Tilt: Tilt{}.plus(t, kindShare[g]), slot: s}
			if g > 1 {
				p.ID += "-" + []string{2: "sport", 3: "race", 4: "elite"}[g]
			}
			p.Good, p.Bad = p.Tilt.words()
			all[s][i] = p
			i++
		}
		add("stock", 0, sh.stock, "What it left the factory with.", Tilt{})
		add("street", 1, sh.street, "A cheap first step. A little better at everything it does.", Tilt{})
		for g := Grade(2); g <= MaxGrade; g++ {
			for _, k := range sh.kinds {
				add(k.id, g, k.name, k.description, k.tilt)
			}
		}
	}
	return all
}()

var partsByID = func() map[string]*Part {
	m := map[string]*Part{}
	for _, shelf := range parts {
		for _, p := range shelf {
			m[p.ID] = p
		}
	}
	return m
}()

// Grades is the grade of the part in each slot.
type Grades [numSlots]Grade

// Build is the part fitted in each slot, as an index on its shelf. The zero value is a stock car.
type Build [numSlots]int

func (b Build) Part(s Slot) *Part { return parts[s][b[s]] }

func (b Build) Grades() (g Grades) {
	for s := range numSlots {
		g[s] = b.Part(s).Grade
	}
	return g
}

func (b Build) Maxed() bool {
	for _, g := range b.Grades() {
		if g < MaxGrade {
			return false
		}
	}
	return true
}

// with is the build after fitting p.
func (b Build) with(p *Part) Build {
	b[p.slot] = slices.Index(parts[p.slot][:], p)
	return b
}

func (b Build) MarshalJSON() ([]byte, error) {
	m := make(map[string]string, numSlots)
	for s := range numSlots {
		m[s.String()] = b.Part(s).ID
	}
	return json.Marshal(m)
}

// UnmarshalJSON reads part ids by slot; a part that no longer exists becomes stock.
func (b *Build) UnmarshalJSON(raw []byte) error {
	var m map[string]string
	if err := json.Unmarshal(raw, &m); err != nil {
		return err
	}
	*b = Build{}
	for s := range numSlots {
		if p := partsByID[m[s.String()]]; p != nil && p.slot == s {
			*b = b.with(p)
		}
	}
	return nil
}

func (cs *CarState) hasPart(p *Part) bool { return p.Grade == 0 || slices.Contains(cs.Parts, p.ID) }

// PartPrice is what a part costs on this car.
func PartPrice(car *CarDef, p *Part) int64 {
	if p.Grade == 0 {
		return 0
	}
	return max(50, roundTo(float64(car.upgradeBudget)*prWeights[p.slot]*gradeCost[p.Grade]/costUnit, 50))
}

// SellPrice is what it brings in again.
func SellPrice(car *CarDef, p *Part) int64 {
	return roundTo(float64(PartPrice(car, p))*SellShare, 10)
}

// PartOffer is a part as this car's owner sees it: what it costs and what the car becomes with it.
type PartOffer struct {
	Price int64    `json:"price"`
	Sell  int64    `json:"sell"`
	Owned bool     `json:"owned"`
	PR    int      `json:"pr"`
	Stats CarStats `json:"stats"`
}

// Shop is every part for this car, by id.
func (cs *CarState) Shop() map[string]PartOffer {
	def, _ := Car(cs.CarID)
	out := make(map[string]PartOffer, len(partsByID))
	for id, p := range partsByID {
		b := cs.Fitted.with(p)
		out[id] = PartOffer{Price: PartPrice(def, p), Sell: SellPrice(def, p), Owned: cs.hasPart(p), PR: PR(def, b.Grades()), Stats: Stats(def, b)}
	}
	return out
}

func (p *Profile) carAndPart(carID, partID string) (*CarState, *Part, error) {
	cs, part := p.Car(carID), partsByID[partID]
	if cs == nil {
		return nil, nil, UserError("You don't own that car")
	}
	if part == nil {
		return nil, nil, UserError("Unknown part")
	}
	return cs, part, nil
}

// FitPart puts a part on a car, buying it first when it is not in the garage yet. With tradeIn the part it replaces is sold
// to help pay for it.
func (p *Profile) FitPart(carID, partID string, tradeIn bool) error {
	cs, part, err := p.carAndPart(carID, partID)
	if err != nil {
		return err
	}
	if !cs.hasPart(part) {
		def, _ := Car(carID)
		old, cost := cs.Fitted.Part(part.slot), PartPrice(def, part)
		tradeIn = tradeIn && old.Grade > 0
		if tradeIn {
			cost -= SellPrice(def, old)
		}
		if cost > 0 {
			err = p.spend(cost)
		} else {
			p.Cash -= cost
		}
		if err != nil {
			return err
		}
		if tradeIn {
			cs.drop(old)
		}
		cs.Parts = append(cs.Parts, part.ID)
	}
	cs.Fitted = cs.Fitted.with(part)
	return nil
}

// SellPart turns a part you bought back into cash. If it was on the car, the factory part goes back on.
func (p *Profile) SellPart(carID, partID string) error {
	cs, part, err := p.carAndPart(carID, partID)
	if err != nil {
		return err
	}
	if part.Grade == 0 || !cs.hasPart(part) {
		return UserError("You don't have that part")
	}
	def, _ := Car(carID)
	p.Cash += SellPrice(def, part)
	cs.drop(part)
	return nil
}

func (cs *CarState) drop(part *Part) {
	cs.Parts = slices.DeleteFunc(cs.Parts, func(id string) bool { return id == part.ID })
	if cs.Fitted.Part(part.slot) == part {
		cs.Fitted[part.slot] = 0
	}
}

// fromLevels turns the five upgrade levels of older saves into parts, rounding up, with a combination that drives the way
// their car did.
func (cs *CarState) fromLevels() {
	for name, level := range cs.Levels {
		s, ok := ParseSlot(name)
		if !ok || level <= 0 {
			continue
		}
		g := min(MaxGrade, Grade(math.Ceil(float64(level)*0.8)))
		for _, p := range parts[s] {
			if p.Grade == g && (g == 1 || p.Kind == evenKinds[s]) {
				cs.Parts = append(cs.Parts, p.ID)
				cs.Fitted = cs.Fitted.with(p)
			}
		}
	}
	slices.Sort(cs.Parts)
	cs.Levels = nil
}

// evenKinds together cancel out: a car without a character of its own.
var evenKinds = [numSlots]string{"big", "quick", "long", "slick", "track", "disc", "burn"}
