package game

import (
	"fmt"
	"slices"
	"strings"
	"testing"
)

type milestone struct {
	race, wins int
	what       string
}

// simulate plays a sensible player: takes the hardest unbeaten event their best car is a match for, or else the best paying
// one, goes on to the next round as soon as possible, wins 6 of
// every 10 races and finishes 2nd or 3rd otherwise, and after each race spends greedily on the move with the
// best PR per dollar, until the goal is fully upgraded. Buying a car counts as its whole path (price + all upgrades) towards its max PR.
func simulate(goal string, at RaceTime, style, leap int) (milestones []milestone, p *Profile, maxStall int) {
	places := []int{1, 2, 1, 1, 3, 1, 2, 1, 3, 1}
	p = NewProfile()
	unlocked := map[string]bool{}
	note := func(race int, what string) {
		milestones = append(milestones, milestone{race, p.Wins, what})
	}
	checkUnlocks := func(race int) {
		for _, t := range Get().Tracks {
			if !unlocked[t.ID] && p.TrackUnlocked(t) {
				unlocked[t.ID] = true
				note(race, fmt.Sprintf("unlock %s, round %d", t.ID, p.Prestige+1))
			}
		}
	}
	checkUnlocks(0)
	lastGain, lastBest := 0, p.BestPR()
	for race := 1; race <= 1000; race++ {
		raceBest(p)
		pr := p.ActivePR()
		var track string
		power, fresh := 0, false
		for _, t := range Get().Tracks {
			if !p.TrackUnlocked(t) {
				continue
			}
			for _, l := range t.Round(p.Prestige).Levels[1:] {
				isNew := l.Power > p.Beaten[t.ID]
				if l.Power <= pr+5 && (isNew && !fresh || isNew == fresh && l.Power > power) {
					track, power, fresh = t.ID, l.Power, isNew
				}
			}
		}
		p.ApplyRace(RaceResult{TrackID: track, Power: power, CarPR: pr, Place: places[(race-1)%len(places)], Finished: true, TimeMs: 1, Time: at, Style: style})
		bought := shop(p, leap)
		for _, what := range bought {
			note(race, what)
		}
		if best := p.BestPR(); best > lastBest || len(bought) > 0 {
			lastGain, lastBest = p.Wins, best
		}
		maxStall = max(maxStall, p.Wins-lastGain)
		if p.UpdateStars() {
			note(race, fmt.Sprintf("star %d", p.Stars))
		}
		if p.CanPrestige() {
			_ = p.StartPrestige()
			unlocked = map[string]bool{}
			note(race, "prestige")
		}
		checkUnlocks(race)
		if car := p.Car(goal); car != nil && car.Fitted.Maxed() {
			note(race, "complete: "+goal+" fully upgraded")
			return milestones, p, maxStall
		}
	}
	return milestones, p, maxStall
}

func raceBest(p *Profile) {
	best, bestPR := p.ActiveCar, 0
	for _, cs := range p.Cars {
		def, _ := Car(cs.CarID)
		if pr := PR(def, cs.Fitted.Grades()); pr > bestPR {
			best, bestPR = cs.CarID, pr
		}
	}
	p.ActiveCar = best
}

// shop buys moves in order of PR per dollar until the best move is unaffordable (then it saves up).
// Only the newest car is upgraded; a car purchase counts as its whole path towards its max PR.
// leap is how many grades at a time: 1 buys every step, more saves up for the better part.
func shop(p *Profile, leap int) (bought []string) {
	type move struct {
		ratio float64
		do    func() error
		label string
	}
	for {
		var best *move
		consider := func(m move) {
			if best == nil || m.ratio > best.ratio {
				best = &m
			}
		}
		newest := p.Cars[len(p.Cars)-1]
		def, _ := Car(newest.CarID)
		for s := range numSlots {
			for _, part := range parts[s] {
				if gain := PR(def, newest.Fitted.with(part).Grades()) - PR(def, newest.Fitted.Grades()); gain > 0 && part.Grade <= newest.Fitted.Part(s).Grade+Grade(leap) {
					consider(move{float64(gain) / float64(PartPrice(def, part)-SellPrice(def, newest.Fitted.Part(s))), func() error { return p.FitPart(def.ID, part.ID, true) }, ""})
				}
			}
		}
		for _, c := range Get().Cars {
			if c.ComingSoon || c.MaxPR <= def.MaxPR || p.Car(c.ID) != nil {
				continue
			}
			gain := float64(c.MaxPR - p.BestPR())
			consider(move{gain / float64(c.Price+c.upgradeBudget), func() error { return p.Buy(c.ID) }, "buy " + c.ID})
		}
		if best == nil || best.do() != nil {
			return bought
		}
		if best.label != "" {
			bought = append(bought, best.label)
		}
	}
}

func TestBalance(t *testing.T) {
	ms, p, stall := simulate(HighEndCarID, Day, 2_000, 1)
	last := ms[len(ms)-1]
	for _, m := range ms {
		t.Logf("race %3d  wins %3d  %s", m.race, m.wins, m.what)
	}
	t.Logf("cash left $%d, best PR %d, races %d, wins %d, longest save-up %d wins", p.Cash, p.BestPR(), p.Races, p.Wins, stall)

	if !slices.ContainsFunc(ms, func(m milestone) bool { return strings.HasPrefix(m.what, "complete") }) {
		t.Fatal("never completed the game")
	}
	if last.wins < 30 || last.wins > 60 {
		t.Errorf("completion took %d wins, want 30..60", last.wins)
	}
	_, saver, _ := simulate(HighEndCarID, Day, 2_000, 4)
	t.Logf("skipping grades: %d wins", saver.Wins)
	_, fast, _ := simulate(HighEndCarID, Night, 6_000, 1)
	t.Logf("only night races with a lot of style: %d wins", fast.Wins)
	if fast.Wins < 30 {
		t.Errorf("the fastest way takes %d wins, want at least 30", fast.Wins)
	}
	// the cars above the high-end one are for those who want more; that road ends as well, with every track open
	far, top, farStall := simulate("aurion-wraith", Day, 2_000, 1)
	end := far[len(far)-1]
	for _, m := range far[len(ms):] {
		t.Logf("after that: wins %3d  %s", m.wins, m.what)
	}
	if !strings.HasPrefix(end.what, "complete") || end.wins > 4*last.wins {
		t.Errorf("the very best car: %q after %d wins, want within %d", end.what, end.wins, 4*last.wins)
	}
	if farStall > 25 {
		t.Errorf("%d wins without any gain on the way to the very best car, want ≤ 25", farStall)
	}
	at := func(what string) int {
		for _, m := range ms {
			if strings.HasPrefix(m.what, what) {
				return m.wins
			}
		}
		t.Fatalf("milestone %q never happened", what)
		return 0
	}
	firstCar := -1
	for _, m := range ms {
		if strings.HasPrefix(m.what, "buy ") {
			firstCar = m.wins
			break
		}
	}
	if firstCar < 2 || firstCar > 8 {
		t.Errorf("first car bought after %d wins, want 2..8", firstCar)
	}
	mid := slices.IndexFunc(Get().Cars, func(c *CarDef) bool {
		return c.Tier == TierMid && slices.ContainsFunc(ms, func(m milestone) bool { return m.what == "buy "+c.ID })
	})
	if mid < 0 {
		t.Fatal("went from the street cars straight to a hypercar")
	}
	if w := at("buy " + Get().Cars[mid].ID); w < last.wins/5 || w > last.wins/2 {
		t.Errorf("mid car bought after %d wins, want within 20..50%% of %d", w, last.wins)
	}
	if w := at("buy " + HighEndCarID); w < last.wins*2/5 || w > last.wins*4/5 {
		t.Errorf("high-end car bought after %d wins, want within 40..80%% of %d", w, last.wins)
	}
	if w := at("prestige"); w < last.wins/3 || w > last.wins*2/3 {
		t.Errorf("prestige after %d wins, want around the middle of %d", w, last.wins)
	}
	if w := at("unlock foundry-circuit"); w > 8 {
		t.Errorf("second-tier track unlocked after %d wins, want ≤ 8", w)
	}
	if stall > 10 {
		t.Errorf("grind wall: %d wins without any PR gain or car purchase, want ≤ 10", stall)
	}
	for _, tr := range Get().Tracks {
		if !tr.ComingSoon && p.BestPR() < tr.Round(1).MinPR {
			t.Errorf("track %s, round 2, still locked at completion", tr.ID)
		}
		if !tr.ComingSoon && !top.TrackUnlocked(tr) {
			t.Errorf("track %s still locked with the very best car", tr.ID)
		}
	}
}
