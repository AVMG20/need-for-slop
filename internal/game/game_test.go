package game

import (
	"encoding/json"
	"strings"
	"testing"
)

func TestCatalogShape(t *testing.T) {
	c := Get()
	available, soon := 0, 0
	seen := map[string]bool{}
	for _, car := range c.Cars {
		if seen[car.ID] {
			t.Errorf("duplicate car id %s", car.ID)
		}
		seen[car.ID] = true
		if car.ComingSoon {
			soon++
		} else {
			available++
		}
		if car.BasePR >= car.MaxPR {
			t.Errorf("%s: basePR %d >= maxPR %d", car.ID, car.BasePR, car.MaxPR)
		}
		if car.StockStats.TopSpeed >= car.MaxStats.TopSpeed || car.StockStats.Accel <= car.MaxStats.Accel {
			t.Errorf("%s: max stats are not better than stock", car.ID)
		}
	}
	if available != 6 || soon < 20 {
		t.Errorf("got %d available and %d coming-soon cars", available, soon)
	}
	starter, _ := Car(StarterCarID)
	high, _ := Car(HighEndCarID)
	if s := Stats(starter, Upgrades{}); s.TopSpeed != 165 || s.Accel != 7.9 {
		t.Errorf("starter stock stats %+v", s)
	}
	maxed := Upgrades{5, 5, 5, 5, 5, 5, 5}
	if PR(high, maxed) != 500 || Stats(high, maxed).TopSpeed != 370 || Stats(high, maxed).Accel != 1.9 {
		t.Errorf("hypercar maxed: PR %d, %+v", PR(high, maxed), Stats(high, maxed))
	}
	b, err := json.Marshal(c)
	if err != nil || !strings.Contains(string(b), `"gemOfferId":"underglow-kit"`) {
		t.Fatalf("catalog json: %v", err)
	}
}

func TestTrackLengths(t *testing.T) {
	for _, tr := range Get().Tracks {
		if tr.LengthM < 1500 || tr.LengthM > 6000 || tr.LengthM == fallbackLength {
			t.Errorf("track %s is %d m", tr.ID, tr.LengthM)
		}
	}
}

func TestNightAndStylePay(t *testing.T) {
	day, night := PayoutOpts{CarPR: 200, Time: Day}, PayoutOpts{CarPR: 200, Time: Night}
	if d, n := Payout(200, 1, day), Payout(200, 1, night); float64(n) < 1.25*float64(d) {
		t.Errorf("night pays %d, day %d", n, d)
	}
	if got, want := StyleCash(200, 99_999, day), roundTo(float64(Payout(200, 1, day))*StyleMax, 10); got != want {
		t.Errorf("style bonus %d is not capped at %d", got, want)
	}
	met := 0
	for range 2000 {
		if RollHeat(NewRand(), Day, 500) != 0 {
			t.Fatal("police by day")
		}
		if h := RollHeat(NewRand(), Night, 200); h == 2 {
			met++
		} else if h != 0 {
			t.Fatalf("heat %d at power 200", h)
		}
	}
	if met < 650 || met > 950 {
		t.Errorf("met the police in %d of 2000 night races", met)
	}
	p := NewProfile()
	if pay := p.ApplyRace(RaceResult{Power: 100, CarPR: 100, Place: 8, Style: 5000, Unpaid: true}); pay.Cash != 0 || p.Races != 0 {
		t.Errorf("leaving at the start paid %+v", pay)
	}
}

func TestGenerateAINearPower(t *testing.T) {
	rng := NewRand()
	for _, power := range []int{100, 150, 250, 380, 500, 530} {
		ai := GenerateAI(rng, power, 7)
		if len(ai) != 7 {
			t.Fatalf("got %d AI", len(ai))
		}
		names := map[string]bool{}
		for _, a := range ai {
			if names[a.Name] {
				t.Errorf("duplicate AI name %s", a.Name)
			}
			names[a.Name] = true
			if d := a.Car.PR - power; d < -10 || d > 20 {
				t.Errorf("power %d: AI %s in %s has PR %d", power, a.Name, a.Car.CarID, a.Car.PR)
			}
			if *a.Skill < 0.55 || *a.Skill > 0.9 {
				t.Errorf("skill %v out of range", *a.Skill)
			}
		}
	}
}

func TestCosmeticsAndOffers(t *testing.T) {
	p := NewProfile()
	p.Cash = 3_000
	if err := p.SetCosmetic(StarterCarID, "spoiler", 3.0); err != nil { // JSON numbers arrive as float64
		t.Fatal(err)
	}
	if p.Cash != 500 {
		t.Errorf("cash after wing = %d", p.Cash)
	}
	_ = p.SetCosmetic(StarterCarID, "spoiler", 0.0)
	if err := p.SetCosmetic(StarterCarID, "spoiler", 3.0); err != nil || p.Cash != 500 {
		t.Errorf("re-selecting an owned option should be free: %v, cash %d", err, p.Cash)
	}
	if err := p.SetCosmetic(StarterCarID, "finish", "chrome"); err == nil {
		t.Error("chrome without the gem unlock")
	}
	chrome, _ := Offer("finish-chrome")
	p.ApplyOffer(chrome)
	if err := p.SetCosmetic(StarterCarID, "finish", "chrome"); err != nil {
		t.Error(err)
	}
	if err := p.CheckOffer(chrome); err == nil {
		t.Error("buying an unlocked cosmetic twice")
	}
	if err := p.SetCosmetic(StarterCarID, "underglow", nil); err != nil || p.Car(StarterCarID).Cosmetics.Underglow != nil {
		t.Errorf("underglow none: %v", err)
	}
	if err := p.SetCosmetic(StarterCarID, "paint", "#123456"); err == nil {
		t.Error("paint outside the palette")
	}
}

func TestStarsNeverDrop(t *testing.T) {
	p := NewProfile()
	p.Wins = 1
	if !p.UpdateStars() || p.Stars != 1 {
		t.Fatalf("stars = %d", p.Stars)
	}
	p.Wins = 0
	if p.UpdateStars() || p.Stars != 1 {
		t.Fatalf("stars dropped to %d", p.Stars)
	}
}
