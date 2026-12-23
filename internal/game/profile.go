package game

import (
	"fmt"
	"slices"
)

// CarState is a car the player owns.
type CarState struct {
	CarID     string    `json:"carId"`
	Upgrades  Upgrades  `json:"upgrades"`
	Cosmetics Cosmetics `json:"cosmetics"`
	Owned     []string  `json:"owned"` // cosmetic keys bought with cash for this car
}

// Profile is a player's persisted game state. Every mutation goes through its methods.
type Profile struct {
	Cash         int64            `json:"cash"`
	Wins         int              `json:"wins"`
	Races        int              `json:"races"`
	ActiveCar    string           `json:"activeCar"`
	Cars         []*CarState      `json:"cars"`
	Unlocked     []string         `json:"unlocked"` // gem cosmetic keys
	BoostLeft    int              `json:"boostLeft"`
	Records      map[string]int64 `json:"records"` // best time per track, this season
	Season       int              `json:"season"`
	Beaten       map[string]int   `json:"beaten"`   // highest rival power beaten per track
	Prestige     int              `json:"prestige"` // how often the player went on to the next round
	BestWinPower int              `json:"bestWinPower"`
	Stars        int              `json:"stars"` // highest level reached; never drops
}

func NewProfile() *Profile {
	starter, _ := Car(StarterCarID)
	return &Profile{
		Cash:      StartCash,
		ActiveCar: StarterCarID,
		Cars:      []*CarState{{CarID: StarterCarID, Cosmetics: starter.DefaultCosmetics, Owned: []string{}}},
		Unlocked:  []string{},
		Records:   map[string]int64{},
		Beaten:    map[string]int{},
		Season:    TimesSeason,
	}
}

func (p *Profile) Car(id string) *CarState {
	for _, c := range p.Cars {
		if c.CarID == id {
			return c
		}
	}
	return nil
}

func (p *Profile) Active() (*CarState, *CarDef) {
	cs := p.Car(p.ActiveCar)
	if cs == nil {
		cs = p.Cars[0]
	}
	def, _ := Car(cs.CarID)
	return cs, def
}

func (p *Profile) ActivePR() int {
	cs, def := p.Active()
	return PR(def, cs.Upgrades)
}

func (p *Profile) BestPR() int {
	best := 0
	for _, cs := range p.Cars {
		def, _ := Car(cs.CarID)
		best = max(best, PR(def, cs.Upgrades))
	}
	return best
}

func (p *Profile) spend(cost int64) error {
	if p.Cash < cost {
		return UserError(fmt.Sprintf("Not enough cash: you need $%d more", cost-p.Cash))
	}
	p.Cash -= cost
	return nil
}

func (p *Profile) Select(carID string) error {
	if p.Car(carID) == nil {
		return UserError("You don't own that car")
	}
	p.ActiveCar = carID
	return nil
}

// Buy purchases a car and makes it the active car.
func (p *Profile) Buy(carID string) error {
	def, ok := Car(carID)
	switch {
	case !ok:
		return UserError("Unknown car")
	case def.ComingSoon:
		return UserError("This car is coming soon")
	case p.Car(carID) != nil:
		return UserError("You already own this car")
	}
	if err := p.spend(def.Price); err != nil {
		return err
	}
	p.Cars = append(p.Cars, &CarState{CarID: carID, Cosmetics: def.DefaultCosmetics, Owned: []string{}})
	p.ActiveCar = carID
	return nil
}

// Upgrade buys the next level of slot on carID.
func (p *Profile) Upgrade(carID string, slot Slot) error {
	cs := p.Car(carID)
	if cs == nil {
		return UserError("You don't own that car")
	}
	if cs.Upgrades[slot] >= MaxLevel {
		return UserError("Already fully upgraded")
	}
	def, _ := Car(carID)
	if err := p.spend(UpgradeCost(def, slot, cs.Upgrades[slot]+1)); err != nil {
		return err
	}
	cs.Upgrades[slot]++
	return nil
}

// SetCosmetic applies a cosmetic option, paying its cash price once per car.
func (p *Profile) SetCosmetic(carID, slot string, value any) error {
	cs := p.Car(carID)
	if cs == nil {
		return UserError("You don't own that car")
	}
	def, _ := Car(carID)
	value = normalize(value)
	if value == defaultValue(def.DefaultCosmetics, slot) {
		return applyCosmetic(&cs.Cosmetics, slot, value)
	}
	opt, ok := FindCosmetic(slot, value)
	if !ok {
		return UserError("Unknown cosmetic option")
	}
	key := opt.Key()
	switch {
	case opt.Gems > 0:
		if !slices.Contains(p.Unlocked, key) {
			return UserError("Unlock this option with gems first")
		}
	case opt.Cash > 0 && !slices.Contains(cs.Owned, key):
		if err := p.spend(opt.Cash); err != nil {
			return err
		}
		cs.Owned = append(cs.Owned, key)
	}
	return applyCosmetic(&cs.Cosmetics, slot, value)
}

func normalize(v any) any {
	if f, ok := v.(float64); ok && f == float64(int(f)) {
		return int(f)
	}
	return v
}

func defaultValue(c Cosmetics, slot string) any {
	switch slot {
	case "paint":
		return c.Paint
	case "finish":
		return c.Finish
	case "rims":
		return c.Rims
	case "rimColor":
		return c.RimColor
	case "spoiler":
		return c.Spoiler
	case "kit":
		return c.Kit
	case "hood":
		return c.Hood
	case "tint":
		return c.Tint
	case "livery":
		return c.Livery
	case "liveryColor":
		return c.LiveryColor
	case "nitroColor":
		return c.NitroColor
	}
	return struct{}{} // never equal to a JSON value
}

func applyCosmetic(c *Cosmetics, slot string, value any) error {
	s, isStr := value.(string)
	n, isInt := value.(int)
	var strField *string
	var intField *int
	switch slot {
	case "paint":
		strField = &c.Paint
	case "finish":
		strField = &c.Finish
	case "rimColor":
		strField = &c.RimColor
	case "liveryColor":
		strField = &c.LiveryColor
	case "nitroColor":
		strField = &c.NitroColor
	case "rims":
		intField = &c.Rims
	case "spoiler":
		intField = &c.Spoiler
	case "kit":
		intField = &c.Kit
	case "hood":
		intField = &c.Hood
	case "tint":
		intField = &c.Tint
	case "livery":
		intField = &c.Livery
	case "underglow":
		if value != nil && !isStr {
			return UserError("Invalid value for underglow")
		}
		c.Underglow = nil
		if isStr {
			c.Underglow = &s
		}
		return nil
	default:
		return UserError("Unknown cosmetic slot")
	}
	switch {
	case strField != nil && isStr:
		*strField = s
	case intField != nil && isInt:
		*intField = n
	default:
		return UserError("Invalid value for " + slot)
	}
	return nil
}

func (p *Profile) TrackUnlocked(t *TrackMeta) bool {
	return !t.ComingSoon && p.BestPR() >= t.Round(p.Prestige).MinPR
}

// MaxPrestige is how many times there are new rounds to go to.
const MaxPrestige = 1

// Completed reports whether the player won the track in this round, on Medium or harder.
func (p *Profile) Completed(t *TrackMeta) bool {
	r := t.Round(p.Prestige)
	return len(r.Levels) > 1 && p.Beaten[t.ID] >= r.Levels[1].Power
}

// PrestigePR is the car needed for the next round: what its first track asks.
func (p *Profile) PrestigePR() int {
	first, _ := Track("harbor-loop")
	return first.Round(p.Prestige + 1).MinPR
}

// CanPrestige reports whether every track is completed and there is a car that can take on the next round.
func (p *Profile) CanPrestige() bool {
	if p.Prestige >= MaxPrestige || p.BestPR() < p.PrestigePR() {
		return false
	}
	for _, t := range Get().Tracks {
		if !t.ComingSoon && !p.Completed(t) {
			return false
		}
	}
	return true
}

// StartPrestige brings every track back with faster rivals, locked again until the car is good enough. Cars, parts, cash,
// stars and best times stay; what is beaten starts over.
func (p *Profile) StartPrestige() error {
	if !p.CanPrestige() {
		return UserError(fmt.Sprintf("Win every track on Medium or harder and reach PR %d first", p.PrestigePR()))
	}
	p.Prestige++
	p.Beaten = map[string]int{}
	return nil
}

// CheckEvent validates a solo event choice: the track is unlocked and has a level with this power.
func (p *Profile) CheckEvent(t *TrackMeta, power int) error {
	if t.ComingSoon {
		return UserError("This event is coming soon")
	}
	if !p.TrackUnlocked(t) {
		return UserError(fmt.Sprintf("Reach PR %d to unlock %s", t.Round(p.Prestige).MinPR, t.Name))
	}
	if _, ok := t.Round(p.Prestige).Level(power); !ok {
		return UserError("This event has changed. Reload the game to see the new levels.")
	}
	return nil
}

// RaceResult is a finished race as the server accepted it.
type RaceResult struct {
	TrackID  string
	Power    int
	CarPR    int
	Place    int
	Finished bool
	TimeMs   int64
	MP       bool
	Time     RaceTime
	Style    int  // style score, 0..MaxStyleScore
	Unpaid   bool // left right after the start
}

// RacePay is what a race paid.
type RacePay struct {
	Cash      int64 // total, style included
	Style     int64
	NewRecord bool
}

// ApplyRace pays the race and updates counters and records.
func (p *Profile) ApplyRace(r RaceResult) (pay RacePay) {
	if r.Unpaid {
		return RacePay{}
	}
	opts := PayoutOpts{CarPR: r.CarPR, MP: r.MP, Time: r.Time, Boost: p.BoostLeft > 0}
	pay.Cash = Payout(r.Power, r.Place, opts)
	if r.Finished {
		pay.Style = StyleCash(r.Power, r.Style, opts)
		pay.Cash += pay.Style
	}
	if opts.Boost {
		p.BoostLeft--
	}
	p.Cash += pay.Cash
	p.Races++
	if r.Finished && r.Place == 1 {
		p.Wins++
		p.BestWinPower = max(p.BestWinPower, r.Power)
		p.Beaten[r.TrackID] = max(p.Beaten[r.TrackID], r.Power)
	}
	if r.Finished && r.TimeMs > 0 {
		if old, ok := p.Records[r.TrackID]; !ok || r.TimeMs < old {
			p.Records[r.TrackID] = r.TimeMs
			pay.NewRecord = true
		}
	}
	return pay
}

// CheckOffer rejects gem offers that would deliver nothing.
func (p *Profile) CheckOffer(o *GemOffer) error {
	if o.Kind != "cosmetic" {
		return nil
	}
	for _, opt := range Get().Cosmetics {
		if opt.GemOfferID == o.ID && !slices.Contains(p.Unlocked, opt.Key()) {
			return nil
		}
	}
	return UserError("You already unlocked this")
}

// OfferCash is what the cash bundle pays this player.
func (p *Profile) OfferCash() int64 {
	return Base(max(StarterPower, p.BestPR()/PowerStep*PowerStep))
}

// ApplyOffer delivers a gem offer.
func (p *Profile) ApplyOffer(o *GemOffer) {
	switch o.Kind {
	case "cash":
		p.Cash += p.OfferCash()
	case "boost":
		p.BoostLeft += o.races
	case "cosmetic":
		for _, opt := range Get().Cosmetics {
			if opt.GemOfferID == o.ID && !slices.Contains(p.Unlocked, opt.Key()) {
				p.Unlocked = append(p.Unlocked, opt.Key())
			}
		}
	}
}

func (p *Profile) computeStars() int {
	best := p.BestPR()
	high := p.Car(HighEndCarID)
	conds := []bool{
		p.Wins >= 1,
		best >= 200,
		best >= 300,
		high != nil,
		high != nil && high.Upgrades.Maxed() && p.BestWinPower >= 480,
	}
	n := 0
	for _, ok := range conds {
		if !ok {
			break
		}
		n++
	}
	return n
}

// UpdateStars raises the star level to what the state earns; it never lowers it. Reports whether it rose.
func (p *Profile) UpdateStars() bool {
	if n := p.computeStars(); n > p.Stars {
		p.Stars = n
		return true
	}
	return false
}

// Racer builds the player's RacerSpec from the active car.
func (p *Profile) Racer(id, name string) RacerSpec {
	cs, def := p.Active()
	return RacerSpec{
		ID: id, Name: name,
		Car: RacerCar{CarID: def.ID, Visual: def.Visual, Cosmetics: cs.Cosmetics, Stats: Stats(def, cs.Upgrades), PR: PR(def, cs.Upgrades)},
	}
}
