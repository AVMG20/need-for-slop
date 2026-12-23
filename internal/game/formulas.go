package game

import "math"

const (
	PowerStep = 10
	// StarterPower is the power of a stock starter car.
	StarterPower = 100
	MPBonus      = 1.25
	NightBonus   = 1.3
	// StyleMax is the most a perfect style score adds, as a fraction of the payout for a win.
	StyleMax      = 0.2
	MaxStyleScore = 10_000
	StartCash     = 1_500
	// MaxSpeedKmh is the fastest average speed a finish time may imply.
	MaxSpeedKmh = 400
)

// PlaceFractions is the payout per place (index 0 = 1st) as a fraction of Base(power).
var PlaceFractions = []float64{1.0, 0.55, 0.35, 0.2, 0.18, 0.16, 0.15, 0.15}

// prWeights is how much each slot contributes to PR; it sums to 1.
var prWeights = [numSlots]float64{0.22, 0.18, 0.12, 0.16, 0.12, 0.08, 0.12}

// Which slots drive each stat (relative weights).
var (
	speedSlots    = [numSlots]float64{Engine: 0.4, Turbo: 0.3, Transmission: 0.3}
	accelSlots    = [numSlots]float64{Engine: 0.35, Turbo: 0.35, Transmission: 0.3}
	gripSlots     = [numSlots]float64{Tires: 0.6, Suspension: 0.4}
	handlingSlots = [numSlots]float64{Suspension: 0.6, Tires: 0.4}
	brakingSlots  = [numSlots]float64{Brakes: 0.7, Tires: 0.3}
	nitroSlots    = [numSlots]float64{Nitro: 1}
	driftSlots    = [numSlots]float64{Suspension: 1}
)

func progress(g Grades, weights [numSlots]float64) float64 {
	sum, total := 0.0, 0.0
	for i, w := range weights {
		sum += w * float64(g[i]) / float64(MaxGrade)
		total += w
	}
	return sum / total
}

// PR is the car's power rating: basePR + (maxPR - basePR) × weighted progress of the grades.
func PR(car *CarDef, g Grades) int {
	return car.BasePR + int(math.Round(float64(car.MaxPR-car.BasePR)*progress(g, prWeights)))
}

func lerp(a, b, t float64) float64 { return a + (b-a)*t }

// Stats are the car's figures with these parts: how good they are, and then what kind they are.
func Stats(car *CarDef, b Build) CarStats {
	var t Tilt
	for s := range numSlots {
		t = t.plus(b.Part(s).Tilt, 1)
	}
	return t.apply(evenStats(car, b.Grades()))
}

// evenStats interpolates stock → max stats per slot, for parts without a character.
func evenStats(car *CarDef, u Grades) CarStats {
	s, m := car.StockStats, car.MaxStats
	overall := progress(u, prWeights)
	return CarStats{
		TopSpeed:   round(lerp(s.TopSpeed, m.TopSpeed, progress(u, speedSlots)), 1),
		Accel:      round(lerp(s.Accel, m.Accel, progress(u, accelSlots)), 2),
		Grip:       round(lerp(s.Grip, m.Grip, progress(u, gripSlots)), 3),
		Braking:    round(lerp(s.Braking, m.Braking, progress(u, brakingSlots)), 3),
		Handling:   round(lerp(s.Handling, m.Handling, progress(u, handlingSlots)), 3),
		Driftiness: round(lerp(s.Driftiness, m.Driftiness, progress(u, driftSlots)), 3),
		Mass:       math.Round(lerp(s.Mass, m.Mass, overall)),
		Nitro:      round(lerp(s.Nitro, m.Nitro, progress(u, nitroSlots)), 2),
		Drive:      s.Drive,
	}
}

// Base is the payout for a win at the given power.
func Base(power int) int64 {
	return roundTo(1_300*math.Pow(float64(power)/100, 1.7), 10)
}

// PayoutOpts are the modifiers of a race payout.
type PayoutOpts struct {
	CarPR int // PR of the car the player raced with
	Time  RaceTime
	MP    bool // multiplayer race
	Boost bool // double-cash boost active
}

// Payout is the cash for finishing at place (1-based) at power.
func Payout(power, place int, o PayoutOpts) int64 {
	if place < 1 {
		place = 1
	}
	if place > 3 && o.CarPR > 0 {
		// no podium, no danger money: coming last against much faster cars must not beat winning a fair race
		power = min(power, o.CarPR)
	}
	frac := PlaceFractions[min(place, len(PlaceFractions))-1]
	cash := float64(Base(power)) * frac * underdog(power, o.CarPR)
	if o.MP {
		cash *= MPBonus
	}
	if o.Time == Night {
		cash *= NightBonus
	}
	if o.Boost {
		cash *= 2
	}
	return roundTo(cash, 10)
}

// StyleCash is the bonus for driving with style: a small share of what a win pays.
func StyleCash(power, score int, o PayoutOpts) int64 {
	share := clamp(float64(score)/MaxStyleScore, 0, 1) * StyleMax
	return roundTo(float64(Payout(power, 1, o))*share, 10)
}

// underdog pays up to +30% for racing AI stronger than your car.
func underdog(power, carPR int) float64 {
	if carPR <= 0 || power <= carPR {
		return 1
	}
	return 1 + math.Min(0.3, float64(power-carPR)/100)
}

// Quote returns the payout for every place.
func Quote(power int, o PayoutOpts, racers int) []int64 {
	out := make([]int64, racers)
	for i := range out {
		out[i] = Payout(power, i+1, o)
	}
	return out
}

// MinRaceMs is the fastest believable finish time on a track.
func MinRaceMs(t *TrackMeta, laps int) int64 {
	meters := float64(t.LengthM * laps)
	return int64(meters / (MaxSpeedKmh / 3.6) * 1000)
}

func roundTo(v float64, step int64) int64 {
	return int64(math.Round(v/float64(step))) * step
}
