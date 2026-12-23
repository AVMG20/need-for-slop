package mp

import (
	"context"
	"encoding/json"
	"slices"
	"sort"
	"time"

	"nitrorush/internal/game"
	"nitrorush/internal/store"
)

const (
	stateOpen   = "open"
	stateRacing = "racing"
)

// event is what the host picked: where, against how strong a field, when, and how many AI may fill the grid.
type event struct {
	trackID string
	power   int
	level   game.Level
	time    game.RaceTime
	ai      int
}

type lobby struct {
	id string
	event
	hostID  string
	state   string
	members []*member
	race    *race
}

type member struct {
	c     *client
	car   game.RacerCar
	ready bool
}

type race struct {
	id       string
	racers   []racer
	finished map[string]int64 // racer id → time ms
	running  map[string]bool  // humans still in the race
	timer    *time.Timer      // results deadline
}

type racer struct {
	id, name string
	isAI     bool
}

type LobbyPlayer struct {
	ID        string         `json:"id"`
	Name      string         `json:"name"`
	CarID     string         `json:"carId"`
	PR        int            `json:"pr"`
	Ready     bool           `json:"ready"`
	Cosmetics game.Cosmetics `json:"cosmetics"`
}

type LobbyInfo struct {
	ID       string        `json:"id"`
	TrackID  string        `json:"trackId"`
	Power    int           `json:"power"`
	Time     game.RaceTime `json:"time"`
	AI       int           `json:"ai"`
	HostID   string        `json:"hostId"`
	HostName string        `json:"hostName"`
	State    string        `json:"state"`
	Players  []LobbyPlayer `json:"players"`
	Max      int           `json:"max"`
}

type Standing struct {
	ID     string `json:"id"`
	Name   string `json:"name"`
	IsAI   bool   `json:"isAI"`
	TimeMs *int64 `json:"timeMs"`
	Place  int    `json:"place"`
}

func (l *lobby) info() LobbyInfo {
	info := LobbyInfo{ID: l.id, TrackID: l.trackID, Power: l.power, Time: l.time, AI: l.ai, HostID: l.hostID, State: l.state,
		Players: make([]LobbyPlayer, 0, len(l.members)), Max: MaxHumans}
	for _, mb := range l.members {
		if mb.c.id == l.hostID {
			info.HostName = mb.c.name
		}
		info.Players = append(info.Players, LobbyPlayer{ID: mb.c.id, Name: mb.c.name, CarID: mb.car.CarID, PR: mb.car.PR, Ready: mb.ready, Cosmetics: mb.car.Cosmetics})
	}
	return info
}

func (l *lobby) member(id string) *member {
	for _, mb := range l.members {
		if mb.c.id == id {
			return mb
		}
	}
	return nil
}

func (m *Manager) lobbiesMsgLocked() []byte {
	list := make([]LobbyInfo, 0, len(m.lobbies))
	for _, l := range m.lobbies {
		list = append(list, l.info())
	}
	sort.Slice(list, func(i, j int) bool { return list[i].ID < list[j].ID })
	return encode("lobbies", "lobbies", list)
}

// changedLocked pushes the lobby to its members and the lobby list to everyone.
func (m *Manager) changedLocked(l *lobby) {
	if l != nil {
		msg := encode("lobby", "lobby", l.info())
		for _, mb := range l.members {
			mb.c.queue(msg, false)
		}
	}
	list := m.lobbiesMsgLocked()
	for _, c := range m.clients {
		c.queue(list, false)
	}
}

func (m *Manager) racer(ctx context.Context, playerID string) (game.RacerSpec, error) {
	p, err := m.store.Player(ctx, playerID)
	if err != nil {
		return game.RacerSpec{}, err
	}
	return p.Profile.Racer(p.ID, p.Name), nil
}

// checkEvent validates a host's choice against what they unlocked.
func (m *Manager) checkEvent(ctx context.Context, c *client, trackID string, power int, at string, ai int) (event, game.RacerSpec, error) {
	t, ok := game.Track(trackID)
	if !ok {
		return event{}, game.RacerSpec{}, game.UserError("Unknown track")
	}
	p, err := m.store.Player(ctx, c.id)
	if err != nil {
		return event{}, game.RacerSpec{}, err
	}
	if err := p.Profile.CheckEvent(t, power); err != nil {
		return event{}, game.RacerSpec{}, err
	}
	when, err := game.ParseRaceTime(at)
	if err != nil {
		return event{}, game.RacerSpec{}, err
	}
	if ai < 0 || ai > MaxAI {
		return event{}, game.RacerSpec{}, game.UserError("AI opponents must be between 0 and 7")
	}
	level, _ := t.Round(p.Profile.Prestige).Level(power)
	return event{trackID: t.ID, power: power, level: level, time: when, ai: ai}, p.Profile.Racer(p.ID, p.Name), nil
}

func (m *Manager) create(ctx context.Context, c *client, msg inMsg) {
	ev, spec, err := m.checkEvent(ctx, c, msg.TrackID, msg.Power, msg.Time, msg.AI)
	if err != nil {
		c.fail(err)
		return
	}
	m.mu.Lock()
	defer m.mu.Unlock()
	m.leaveLocked(c)
	l := &lobby{id: game.NewID(4), event: ev, hostID: c.id, state: stateOpen}
	l.members = []*member{{c: c, car: spec.Car}}
	c.lobby = l
	m.lobbies[l.id] = l
	m.changedLocked(l)
}

// set changes an open lobby's event. Fields the host leaves out keep their value; everyone has to get ready again.
func (m *Manager) set(ctx context.Context, c *client, raw []byte) {
	m.mu.Lock()
	l := c.lobby
	if l == nil || l.hostID != c.id || l.state != stateOpen {
		m.mu.Unlock()
		c.fail(game.UserError("Only the host can change an open lobby"))
		return
	}
	msg := struct {
		TrackID string `json:"trackId"`
		Power   int    `json:"power"`
		Time    string `json:"time"`
		AI      int    `json:"ai"`
	}{l.trackID, l.power, string(l.time), l.ai}
	m.mu.Unlock()
	if err := json.Unmarshal(raw, &msg); err != nil {
		c.fail(game.UserError("Invalid lobby settings"))
		return
	}
	ev, _, err := m.checkEvent(ctx, c, msg.TrackID, msg.Power, msg.Time, msg.AI)
	if err != nil {
		c.fail(err)
		return
	}
	m.mu.Lock()
	defer m.mu.Unlock()
	if c.lobby != l || l.hostID != c.id || l.state != stateOpen || l.event == ev {
		return
	}
	l.event = ev
	for _, mb := range l.members {
		mb.ready = false
	}
	m.changedLocked(l)
}

// CarChanged shows a player's new car, parts or paint to the lobby they wait in.
func (m *Manager) CarChanged(spec game.RacerSpec) {
	m.mu.Lock()
	defer m.mu.Unlock()
	c := m.clients[spec.ID]
	if c == nil || c.lobby == nil {
		return
	}
	c.lobby.member(c.id).car = spec.Car
	m.changedLocked(c.lobby)
}

func (m *Manager) join(ctx context.Context, c *client, lobbyID string) {
	spec, err := m.racer(ctx, c.id)
	if err != nil {
		c.fail(err)
		return
	}
	m.mu.Lock()
	defer m.mu.Unlock()
	l := m.lobbies[lobbyID]
	switch {
	case l == nil:
		c.fail(game.UserError("That lobby is gone"))
		return
	case c.lobby == l:
		c.queue(encode("lobby", "lobby", l.info()), false)
		return
	case l.state != stateOpen:
		c.fail(game.UserError("That lobby is racing, wait for the results"))
		return
	case len(l.members) >= MaxHumans:
		c.fail(game.UserError("That lobby is full"))
		return
	}
	m.leaveLocked(c)
	l.members = append(l.members, &member{c: c, car: spec.Car})
	c.lobby = l
	m.changedLocked(l)
}

// leaveLocked removes c from its lobby: hands over the host role, ends the race when nobody is left racing and
// deletes empty lobbies.
func (m *Manager) leaveLocked(c *client) {
	l := c.lobby
	if l == nil {
		return
	}
	c.lobby = nil
	l.members = slices.DeleteFunc(l.members, func(mb *member) bool { return mb.c == c })
	c.queue(encode("lobby", "lobby", nil), true)
	if len(l.members) == 0 {
		if l.race != nil && l.race.timer != nil {
			l.race.timer.Stop()
		}
		delete(m.lobbies, l.id)
		m.changedLocked(nil)
		return
	}
	if l.hostID == c.id {
		l.hostID = l.members[0].c.id
		if l.state == stateRacing {
			msg := encode("race.host", "hostId", l.hostID)
			for _, mb := range l.members {
				mb.c.queue(msg, false)
			}
		}
	}
	if r := l.race; r != nil && l.state == stateRacing {
		delete(r.running, c.id)
		if m.allHumansDoneLocked(r) {
			m.resultsLocked(l)
			return
		}
	}
	m.changedLocked(l)
}

func (m *Manager) ready(c *client, ready bool) {
	m.mu.Lock()
	defer m.mu.Unlock()
	l := c.lobby
	if l == nil || l.state != stateOpen {
		return
	}
	l.member(c.id).ready = ready
	m.changedLocked(l)
}

func (m *Manager) start(ctx context.Context, c *client) {
	m.mu.Lock()
	l := c.lobby
	switch {
	case l == nil:
		m.mu.Unlock()
		c.fail(game.UserError("You are not in a lobby"))
		return
	case l.hostID != c.id:
		m.mu.Unlock()
		c.fail(game.UserError("Only the host can start the race"))
		return
	case l.state != stateOpen:
		m.mu.Unlock()
		c.fail(game.UserError("The race already started"))
		return
	}
	ev := l.event
	ids := make([]string, len(l.members))
	for i, mb := range l.members {
		ids[i] = mb.c.id
	}
	m.mu.Unlock()

	// Load the cars outside the lock, then check that nobody joined or left meanwhile.
	humans := make([]game.RacerSpec, len(ids))
	for i, id := range ids {
		spec, err := m.racer(ctx, id)
		if err != nil {
			c.fail(err)
			return
		}
		humans[i] = spec
	}
	t, _ := game.Track(ev.trackID)
	rng := game.NewRand()
	ai := game.GenerateAI(rng, ev.level, min(ev.ai, MaxCars-len(humans)))
	order := rng.Perm(len(humans) + len(ai))
	for i := range humans {
		humans[i].Grid = order[i]
	}
	for i := range ai {
		ai[i].Grid = order[len(humans)+i]
	}
	raceID := game.NewID(8)
	rows := make([]store.Race, len(humans))
	for i, h := range humans {
		rows[i] = store.Race{ID: raceID, PlayerID: h.ID, TrackID: t.ID, Mode: "mp", Time: ev.time, Power: ev.power, Laps: t.Laps,
			CarPR: h.Car.PR, Racers: len(humans) + len(ai)}
	}

	m.mu.Lock()
	defer m.mu.Unlock()
	if m.lobbies[l.id] != l || l.state != stateOpen || l.hostID != c.id || l.event != ev || !sameMembers(l, ids) {
		c.fail(game.UserError("The lobby changed, try again"))
		return
	}
	if err := m.store.CreateRaces(ctx, rows); err != nil {
		c.fail(err)
		return
	}
	r := &race{id: raceID, finished: map[string]int64{}, running: map[string]bool{}}
	for _, h := range humans {
		r.racers = append(r.racers, racer{id: h.ID, name: h.Name})
		r.running[h.ID] = true
	}
	for _, a := range ai {
		r.racers = append(r.racers, racer{id: a.ID, name: a.Name, isAI: true})
	}
	l.race, l.state = r, stateRacing
	r.timer = time.AfterFunc(maxRaceLength, func() { m.timeout(l, r) })

	setup := game.RaceSetup{RaceID: raceID, TrackID: t.ID, Laps: t.Laps, Power: ev.power, Mode: "mp", Time: ev.time,
		Heat: game.RollHeat(rng, ev.time, ev.power), Seed: rng.Uint32(),
		Opponents: ai, HostID: l.hostID, StartAt: time.Now().Add(StartDelay).UnixMilli()}
	for i, mb := range l.members {
		s := setup
		s.You = humans[i]
		s.Remotes = make([]game.RacerSpec, 0, len(humans)-1)
		for j, h := range humans {
			if j != i {
				s.Remotes = append(s.Remotes, h)
			}
		}
		mb.c.queue(encode("race.start", "setup", s), false)
	}
	m.changedLocked(l)
}

func sameMembers(l *lobby, ids []string) bool {
	if len(l.members) != len(ids) {
		return false
	}
	for i, mb := range l.members {
		if mb.c.id != ids[i] {
			return false
		}
	}
	return true
}

func (m *Manager) finish(c *client, msg inMsg) {
	if msg.TimeMs == nil || *msg.TimeMs <= 0 {
		return
	}
	m.mu.Lock()
	defer m.mu.Unlock()
	l := c.lobby
	if l == nil || l.state != stateRacing {
		return
	}
	r := l.race
	id := c.id
	if msg.AIID != "" {
		if l.hostID != c.id || !slices.ContainsFunc(r.racers, func(x racer) bool { return x.isAI && x.id == msg.AIID }) {
			return
		}
		id = msg.AIID
	}
	if _, done := r.finished[id]; done {
		return
	}
	r.finished[id] = *msg.TimeMs
	if msg.AIID == "" {
		place := 1
		for _, t := range r.finished {
			if t < *msg.TimeMs {
				place++
			}
		}
		m.setPlaceLocked(r.id, id, place)
	}
	out := encode("finished", "id", id, "timeMs", *msg.TimeMs)
	for _, mb := range l.members {
		mb.c.queue(out, false)
	}
	if len(r.finished) == 1 {
		r.timer.Stop()
		r.timer = time.AfterFunc(m.ResultsTimeout, func() { m.timeout(l, r) })
	}
	if m.allHumansDoneLocked(r) {
		m.resultsLocked(l)
	}
}

func (m *Manager) allHumansDoneLocked(r *race) bool {
	for id := range r.running {
		if _, ok := r.finished[id]; !ok {
			return false
		}
	}
	return true
}

func (m *Manager) timeout(l *lobby, r *race) {
	m.mu.Lock()
	defer m.mu.Unlock()
	if l.race == r && l.state == stateRacing {
		m.resultsLocked(l)
	}
}

// resultsLocked ranks finishers by time, then everyone else, and reopens the lobby.
func (m *Manager) resultsLocked(l *lobby) {
	r := l.race
	r.timer.Stop()
	standings := make([]Standing, 0, len(r.racers))
	for _, x := range r.racers {
		s := Standing{ID: x.id, Name: x.name, IsAI: x.isAI}
		if t, ok := r.finished[x.id]; ok {
			s.TimeMs = &t
		}
		standings = append(standings, s)
	}
	sort.SliceStable(standings, func(i, j int) bool {
		a, b := standings[i].TimeMs, standings[j].TimeMs
		if a == nil || b == nil {
			return a != nil && b == nil
		}
		return *a < *b
	})
	for i := range standings {
		standings[i].Place = i + 1
		if !standings[i].IsAI {
			m.setPlaceLocked(r.id, standings[i].ID, i+1)
		}
	}
	out := encode("race.results", "standings", standings)
	for _, mb := range l.members {
		mb.c.queue(out, false)
		mb.ready = false
	}
	l.state = stateOpen
	if m.lobbies[l.id] == l {
		m.changedLocked(l)
	}
}
