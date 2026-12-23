// Package game holds the catalog and every rule and number of Need for Slop: PR and stats formulas, prices,
// rewards, AI generation and star levels. JSON shapes mirror web/src/shared/types.ts.
package game

import (
	"encoding/json"
	"fmt"
	"math/rand/v2"
)

type Tier string

const (
	TierStarter Tier = "starter"
	TierLow     Tier = "low"
	TierMid     Tier = "mid"
	TierHigh    Tier = "high"
	TierLegend  Tier = "legend"
)

type Slot int

const (
	Engine Slot = iota
	Turbo
	Transmission
	Tires
	Suspension
	Brakes
	Nitro
	numSlots
)

var slotNames = [numSlots]string{"engine", "turbo", "transmission", "tires", "suspension", "brakes", "nitro"}

func (s Slot) String() string { return slotNames[s] }

// ParseSlot maps an upgrade slot name to its Slot.
func ParseSlot(name string) (Slot, bool) {
	for i, n := range slotNames {
		if n == name {
			return Slot(i), true
		}
	}
	return 0, false
}

// MaxLevel is the top upgrade level (Elite).
const MaxLevel = 5

var LevelNames = [MaxLevel + 1]string{"Stock", "Street", "Sport", "Race", "Pro", "Elite"}

// Upgrades holds the level 0..5 of each slot; JSON is an object keyed by slot name.
type Upgrades [numSlots]int

func (u Upgrades) MarshalJSON() ([]byte, error) {
	m := make(map[string]int, numSlots)
	for i, lvl := range u {
		m[slotNames[i]] = lvl
	}
	return json.Marshal(m)
}

func (u *Upgrades) UnmarshalJSON(b []byte) error {
	var m map[string]int
	if err := json.Unmarshal(b, &m); err != nil {
		return err
	}
	*u = Upgrades{}
	for k, v := range m {
		s, ok := ParseSlot(k)
		if !ok {
			return fmt.Errorf("unknown upgrade slot %q", k)
		}
		u[s] = v
	}
	return nil
}

func (u Upgrades) Maxed() bool {
	for _, lvl := range u {
		if lvl < MaxLevel {
			return false
		}
	}
	return true
}

type CarStats struct {
	TopSpeed   float64 `json:"topSpeed"`
	Accel      float64 `json:"accel"`
	Grip       float64 `json:"grip"`
	Braking    float64 `json:"braking"`
	Handling   float64 `json:"handling"`
	Driftiness float64 `json:"driftiness"`
	Mass       float64 `json:"mass"`
	Nitro      float64 `json:"nitro"`
	Drive      string  `json:"drive"`
}

type CarVisual struct {
	Body           string  `json:"body"`
	Length         float64 `json:"length"`
	Width          float64 `json:"width"`
	Height         float64 `json:"height"`
	Wheelbase      float64 `json:"wheelbase"`
	WheelRadius    float64 `json:"wheelRadius"`
	CabinPos       float64 `json:"cabinPos"`
	CabinLength    float64 `json:"cabinLength"`
	RoofHeight     float64 `json:"roofHeight"`
	NoseSlope      float64 `json:"noseSlope"`
	TailStyle      string  `json:"tailStyle"`
	HeadlightStyle string  `json:"headlightStyle"`
}

type Cosmetics struct {
	Paint       string  `json:"paint"`
	Finish      string  `json:"finish"`
	Rims        int     `json:"rims"`
	RimColor    string  `json:"rimColor"`
	Spoiler     int     `json:"spoiler"`
	Kit         int     `json:"kit"`
	Hood        int     `json:"hood"`
	Tint        int     `json:"tint"`
	Livery      int     `json:"livery"`
	LiveryColor string  `json:"liveryColor"`
	Underglow   *string `json:"underglow"`
	NitroColor  string  `json:"nitroColor"`
}

type CosmeticOption struct {
	Slot       string `json:"slot"`
	Value      any    `json:"value"` // string, int or nil
	Name       string `json:"name"`
	Cash       int64  `json:"cash"`
	Gems       int    `json:"gems"`
	GemOfferID string `json:"gemOfferId,omitempty"`
}

// Key is the `${slot}:${value}` id used for owned and unlocked cosmetics.
func (o CosmeticOption) Key() string { return CosmeticKey(o.Slot, o.Value) }

func CosmeticKey(slot string, value any) string {
	if value == nil {
		return slot + ":null"
	}
	return fmt.Sprintf("%s:%v", slot, value)
}

type CarDef struct {
	ID               string    `json:"id"`
	Name             string    `json:"name"`
	Maker            string    `json:"maker"`
	Tier             Tier      `json:"tier"`
	ComingSoon       bool      `json:"comingSoon"`
	Price            int64     `json:"price"`
	BasePR           int       `json:"basePR"`
	MaxPR            int       `json:"maxPR"`
	Description      string    `json:"description"`
	Visual           CarVisual `json:"visual"`
	DefaultCosmetics Cosmetics `json:"defaultCosmetics"`
	StockStats       CarStats  `json:"stockStats"`
	MaxStats         CarStats  `json:"maxStats"`

	upgradeBudget int64 // total cash to take every slot from Stock to Elite
}

type UpgradeLevelInfo struct {
	Level      int      `json:"level"`
	Name       string   `json:"name"`
	Cost       int64    `json:"cost"`
	PRAfter    int      `json:"prAfter"`
	StatsAfter CarStats `json:"statsAfter"`
}

// Level is one event on a track: how fast the rivals' cars are and how well they are driven (0..1).
type Level struct {
	Name  string  `json:"name"`
	Power int     `json:"power"`
	Skill float64 `json:"skill"`
}

// Round is a track at one stage of the game.
type Round struct {
	MinPR  int     `json:"minPR"`
	Levels []Level `json:"levels"`
}

type TrackMeta struct {
	ID          string  `json:"id"`
	Name        string  `json:"name"`
	District    string  `json:"district"`
	Type        string  `json:"type"`
	Laps        int     `json:"laps"`
	Rounds      []Round `json:"rounds"` // the first time around, and after each prestige
	LengthM     int     `json:"lengthM"`
	ComingSoon  bool    `json:"comingSoon"`
	Description string  `json:"description"`
}

type GemOffer struct {
	ID          string `json:"id"`
	Name        string `json:"name"`
	Description string `json:"description"`
	Gems        int    `json:"gems"`
	Kind        string `json:"kind"` // cash | boost | cosmetic

	cash  int64 // kind cash
	races int   // kind boost
}

type StarDef struct {
	Key         string `json:"key"`
	Name        string `json:"name"`
	Description string `json:"description"`
}

type UpgradeSlotInfo struct {
	Slot        string `json:"slot"`
	Name        string `json:"name"`
	Description string `json:"description"`
}

type RewardRules struct {
	Places     []float64 `json:"places"`
	MPBonus    float64   `json:"mpBonus"`
	NightBonus float64   `json:"nightBonus"`
	StyleMax   float64   `json:"styleMax"`
}

type Catalog struct {
	Cars         []*CarDef         `json:"cars"`
	Tracks       []*TrackMeta      `json:"tracks"`
	UpgradeSlots []UpgradeSlotInfo `json:"upgradeSlots"`
	Cosmetics    []CosmeticOption  `json:"cosmetics"`
	GemOffers    []*GemOffer       `json:"gemOffers"`
	Stars        []StarDef         `json:"stars"`
	Rewards      RewardRules       `json:"rewards"`
}

// RacerCar is the car part of a RacerSpec.
type RacerCar struct {
	CarID     string    `json:"carId"`
	Visual    CarVisual `json:"visual"`
	Cosmetics Cosmetics `json:"cosmetics"`
	Stats     CarStats  `json:"stats"`
	PR        int       `json:"pr"`
}

type RacerSpec struct {
	ID    string   `json:"id"`
	Name  string   `json:"name"`
	IsAI  bool     `json:"isAI"`
	Grid  int      `json:"grid"`
	Car   RacerCar `json:"car"`
	Skill *float64 `json:"skill,omitempty"`
}

type RaceSetup struct {
	RaceID    string      `json:"raceId"`
	TrackID   string      `json:"trackId"`
	Laps      int         `json:"laps"`
	Power     int         `json:"power"`
	Mode      string      `json:"mode"`
	Time      RaceTime    `json:"time"`
	Heat      int         `json:"heat"`
	Seed      uint32      `json:"seed"`
	You       RacerSpec   `json:"you"`
	Opponents []RacerSpec `json:"opponents"`
	Remotes   []RacerSpec `json:"remotes"`
	HostID    string      `json:"hostId,omitempty"`
	StartAt   int64       `json:"startAt,omitempty"`
}

// RaceTime is when a race is held: by day it is clean, by night the police joins and it pays more.
type RaceTime string

const (
	Day   RaceTime = "day"
	Night RaceTime = "night"
)

// ParseRaceTime reads a client's choice; an empty string means day.
func ParseRaceTime(s string) (RaceTime, error) {
	switch t := RaceTime(s); t {
	case "", Day:
		return Day, nil
	case Night:
		return Night, nil
	}
	return "", UserError("Race time must be day or night")
}

// PoliceChance is how often a night race meets the police at all.
const PoliceChance = 0.4

// RollHeat decides whether the police is out tonight, and how many: 0 (none) to 3. Never by day.
func RollHeat(rng *rand.Rand, t RaceTime, power int) int {
	if t != Night || rng.Float64() >= PoliceChance {
		return 0
	}
	return MaxHeat(power)
}

// MaxHeat is the most police a night race at this power can bring.
func MaxHeat(power int) int {
	switch {
	case power >= 320:
		return 3
	case power >= 190:
		return 2
	}
	return 1
}

// UserError is a rule violation shown to the player (HTTP 400).
type UserError string

func (e UserError) Error() string { return string(e) }
