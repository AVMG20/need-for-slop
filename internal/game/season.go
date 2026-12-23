package game

// TimesSeason is the season best times and ghosts belong to. Raise it whenever a change lets cars finish faster than
// before (handling, grip, power, nitro, car stats, a shorter track): the old times could not have been beaten fairly
// otherwise. A change that only makes races slower keeps the season. tools/drive/pace.ts measures which one it is.
const TimesSeason = 2

// enterSeason drops records from an earlier season.
func (p *Profile) enterSeason() {
	if p.Records == nil || p.Season != TimesSeason {
		p.Records = map[string]int64{}
		p.Season = TimesSeason
	}
}

// Loaded prepares a profile that was read from storage.
func (p *Profile) Loaded() {
	p.enterSeason()
	if p.Beaten == nil {
		p.Beaten = map[string]int{}
	}
	for _, cs := range p.Cars {
		if cs.Levels != nil {
			cs.fromLevels()
		}
		if cs.Parts == nil {
			cs.Parts = []string{}
		}
	}
}
