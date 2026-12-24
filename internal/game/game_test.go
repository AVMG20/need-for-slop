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
	if available != 26 || soon != 6 {
		t.Errorf("got %d available and %d coming-soon cars", available, soon)
	}
	starter, _ := Car(StarterCarID)
	high, _ := Car(HighEndCarID)
	if s := Stats(starter, Build{}); s.TopSpeed != 165 || s.Accel != 7.9 {
		t.Errorf("starter stock stats %+v", s)
	}
	maxed := Grades{4, 4, 4, 4, 4, 4, 4}
	if s := evenStats(high, maxed); PR(high, maxed) != 500 || s.TopSpeed != 370 || s.Accel != 1.9 {
		t.Errorf("hypercar maxed: PR %d, %+v", PR(high, maxed), s)
	}
	b, err := json.Marshal(c)
	if err != nil || !strings.Contains(string(b), `"gemOfferId":"underglow-kit"`) {
		t.Fatalf("catalog json: %v", err)
	}
}

func TestParts(t *testing.T) {
	p := NewProfile()
	p.Cash = 100_000
	def, cs := Get().Cars[0], p.Cars[0]
	quickID, giantID := "turbo-quick-race", "turbo-giant-race"
	price := PartPrice(def, partsByID[quickID])
	if err := p.FitPart(StarterCarID, quickID, true); err != nil || p.Cash != 100_000-price {
		t.Fatalf("buying a race turbo without the ones before it: %v, $%d", err, p.Cash)
	}
	quick := Stats(def, cs.Fitted)
	if err := p.FitPart(StarterCarID, giantID, false); err != nil || p.Cash != 100_000-2*price || len(cs.Parts) != 2 {
		t.Fatalf("the other race turbo is a part of its own, for the full price: %v, $%d, %v", err, p.Cash, cs.Parts)
	}
	giant, cash := Stats(def, cs.Fitted), p.Cash
	if giant.TopSpeed <= quick.TopSpeed || giant.Accel <= quick.Accel {
		t.Errorf("a giant turbo is faster at the top and slower to get there: %+v, %+v", giant, quick)
	}
	for _, id := range []string{quickID, "turbo-stock", giantID} {
		if err := p.FitPart(StarterCarID, id, true); err != nil || p.Cash != cash || len(cs.Parts) != 2 {
			t.Errorf("fitting %s again should be free and sell nothing: %v", id, err)
		}
	}
	back := SellPrice(def, partsByID[giantID])
	if d := float64(back) / float64(price); d < 0.74 || d > 0.76 {
		t.Errorf("a $%d part sells for $%d", price, back)
	}
	if err := p.SellPart(StarterCarID, quickID); err != nil || p.Cash != cash+back || cs.Fitted.Part(Turbo).ID != giantID {
		t.Errorf("selling the spare turbo: %v, $%d", err, p.Cash)
	}
	if p.SellPart(StarterCarID, quickID) == nil || p.SellPart(StarterCarID, "turbo-stock") == nil {
		t.Error("sold something that is not there")
	}
	elite := partsByID["turbo-giant-elite"]
	p.Cash = PartPrice(def, elite) - back
	if p.FitPart(StarterCarID, elite.ID, false) == nil || cs.Fitted.Part(Turbo).ID != giantID {
		t.Error("bought a part without the money")
	}
	if err := p.FitPart(StarterCarID, elite.ID, true); err != nil || p.Cash != 0 || len(cs.Parts) != 1 {
		t.Errorf("trading in the old turbo: %v, $%d, %v", err, p.Cash, cs.Parts)
	}
	if err := p.SellPart(StarterCarID, elite.ID); err != nil || cs.Fitted != (Build{}) || len(cs.Parts) != 0 {
		t.Errorf("selling the part on the car puts the factory part back: %v, %+v", err, cs)
	}
	if p.FitPart(StarterCarID, "warp-drive", false) == nil {
		t.Error("fitted a part that does not exist")
	}
	for s := range numSlots {
		for _, part := range parts[s] {
			if part.Grade > 1 && (len(part.Good) == 0 || len(part.Bad) == 0) {
				t.Errorf("%s is not a choice: good %v, bad %v", part.ID, part.Good, part.Bad)
			}
		}
	}

	// a save from before there were parts
	var old CarState
	if err := json.Unmarshal([]byte(`{"carId":"hanzo-pip","upgrades":{"engine":5,"turbo":5,"transmission":5,"tires":5,"suspension":5,"brakes":5,"nitro":3}}`), &old); err != nil {
		t.Fatal(err)
	}
	p.Cars = []*CarState{&old}
	p.Loaded()
	if g := old.Fitted.Grades(); g[Engine] != 4 || g[Nitro] != 3 || len(old.Parts) != 7 || p.BestPR() < 185 {
		t.Errorf("old save became %+v, PR %d", old, p.BestPR())
	}
	now, was := Stats(def, old.Fitted), evenStats(def, old.Fitted.Grades())
	if d := now.TopSpeed / was.TopSpeed; d < 0.97 || d > 1.03 {
		t.Errorf("an old car changed: %+v, was %+v", now, was)
	}
	b, _ := json.Marshal(old)
	var again CarState
	if err := json.Unmarshal(b, &again); err != nil || again.Fitted != old.Fitted || again.Levels != nil || len(again.Parts) != len(old.Parts) {
		t.Errorf("saved as %s", b)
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
	for _, power := range []int{80, 100, 150, 250, 380, 500, 530, 600} {
		ai := GenerateAI(rng, Level{Power: power, Skill: 0.7}, 7)
		if len(ai) != 7 {
			t.Fatalf("got %d AI", len(ai))
		}
		names := map[string]bool{}
		for _, a := range ai {
			if names[a.Name] {
				t.Errorf("duplicate AI name %s", a.Name)
			}
			names[a.Name] = true
			if d := a.Car.PR - power; d < -20 || d > 20 {
				t.Errorf("power %d: AI %s in %s has PR %d", power, a.Name, a.Car.CarID, a.Car.PR)
			}
			if *a.Skill < 0.67 || *a.Skill > 0.73 {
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

func TestRounds(t *testing.T) {
	p := NewProfile()
	for _, tr := range Get().Tracks {
		if tr.ComingSoon {
			continue
		}
		if len(tr.Rounds) != MaxPrestige+1 {
			t.Fatalf("%s has %d rounds", tr.ID, len(tr.Rounds))
		}
		for _, r := range tr.Rounds {
			if len(r.Levels) != 4 || r.Levels[1].Power != r.MinPR {
				t.Fatalf("%s: a track opens when Medium is an even race: %+v", tr.ID, r)
			}
			for i, l := range r.Levels {
				if l.Power%PowerStep != 0 || i > 0 && (l.Power <= r.Levels[i-1].Power || l.Skill <= r.Levels[i-1].Skill) {
					t.Errorf("%s: %+v is not a step up", tr.ID, l)
				}
			}
		}
		if p.CanPrestige() {
			t.Error("prestige before everything is completed")
		}
		p.ApplyRace(RaceResult{TrackID: tr.ID, Power: tr.Rounds[0].Levels[1].Power, CarPR: 300, Place: 1, Finished: true, TimeMs: 1})
	}
	if p.CanPrestige() || p.StartPrestige() == nil {
		t.Error("prestige with a slow car")
	}
	fast := &CarState{CarID: HighEndCarID}
	p.Cars = append(p.Cars, fast)
	cash := p.Cash
	if err := p.StartPrestige(); err != nil || p.Prestige != 1 || len(p.Beaten) != 0 || p.Cash != cash || len(p.Records) == 0 || len(p.Cars) != 2 {
		t.Fatalf("prestige: %v %+v", err, p)
	}
	if p.CanPrestige() {
		t.Error("there is no third round")
	}
	harbor, _ := Track("harbor-loop")
	if p.CheckEvent(harbor, harbor.Rounds[0].Levels[1].Power) == nil || p.CheckEvent(harbor, harbor.Rounds[1].Levels[1].Power) != nil {
		t.Error("a prestige player races the second round")
	}
	p.Cars = p.Cars[:1]
	if p.TrackUnlocked(harbor) {
		t.Error("tracks lock again after a prestige")
	}
}
