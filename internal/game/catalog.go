package game

import "sync"

const DefaultNitroColor = "#4fc3ff"

// Paints is the free paint palette.
var Paints = []struct{ Hex, Name string }{
	{"#f4f1ea", "Chalk White"}, {"#23262e", "Ink Black"}, {"#a9b0b8", "Silver"}, {"#5a616c", "Gunmetal"},
	{"#d62828", "Race Red"}, {"#8c1c2c", "Garnet"}, {"#ff5a1f", "Vermilion"}, {"#f7a823", "Marigold"},
	{"#ffd23f", "Taxi Yellow"}, {"#8cc63f", "Lime"}, {"#1f7a4d", "Racing Green"}, {"#3d7a74", "Faded Teal"},
	{"#3fb3d3", "Lagoon"}, {"#1f6fd0", "Bay Blue"}, {"#27407f", "Navy"}, {"#6b4a9e", "Plum"},
}

var glowColors = []struct{ Hex, Name string }{
	{"#ff2d6f", "Pink"}, {"#00e5ff", "Cyan"}, {"#7c4dff", "Purple"}, {"#76ff03", "Lime"},
	{"#ff1744", "Red"}, {"#ffffff", "White"}, {"#ff9100", "Amber"}, {"#2979ff", "Blue"},
}

var (
	catalogOnce sync.Once
	catalog     *Catalog
	carsByID    map[string]*CarDef
	tracksByID  map[string]*TrackMeta
	offersByID  map[string]*GemOffer
)

// Get returns the catalog, the single source of truth for every number in the game.
func Get() *Catalog {
	catalogOnce.Do(func() {
		catalog = buildCatalog()
		carsByID = map[string]*CarDef{}
		for _, c := range catalog.Cars {
			carsByID[c.ID] = c
		}
		tracksByID = map[string]*TrackMeta{}
		for _, t := range catalog.Tracks {
			tracksByID[t.ID] = t
		}
		offersByID = map[string]*GemOffer{}
		for _, o := range catalog.GemOffers {
			offersByID[o.ID] = o
		}
	})
	return catalog
}

func Car(id string) (*CarDef, bool) {
	Get()
	c, ok := carsByID[id]
	return c, ok
}

func Track(id string) (*TrackMeta, bool) {
	Get()
	t, ok := tracksByID[id]
	return t, ok
}

func Offer(id string) (*GemOffer, bool) {
	Get()
	o, ok := offersByID[id]
	return o, ok
}

func buildCatalog() *Catalog {
	return &Catalog{
		Cars:   append(availableCars(), comingSoonCars()...),
		Tracks: trackDefs(),
		UpgradeSlots: []UpgradeSlotInfo{
			{"engine", "Engine", "Cams, pistons and a remap. More top speed and acceleration."},
			{"turbo", "Turbo", "Forced induction. Big gains in acceleration and top speed."},
			{"transmission", "Transmission", "Shorter shifts and closer ratios. Faster off the line and to the top."},
			{"tires", "Tires", "Stickier compounds. More cornering grip and shorter braking."},
			{"suspension", "Suspension", "Coilovers and sway bars. Sharper handling and more grip."},
			{"brakes", "Brakes", "Bigger discs and calipers. Brake later."},
			{"nitro", "Nitro", "Bigger bottles. Longer nitro boost."},
		},
		Cosmetics: cosmeticOptions(),
		GemOffers: []*GemOffer{
			{ID: "cash-bundle", Name: "Cash Bundle", Description: "Instant cash: as much as winning a race at your best car's power.", Gems: 5, Kind: "cash"},
			{ID: "double-cash", Name: "Double Cash", Description: "Double cash from your next 3 races.", Gems: 10, Kind: "boost", races: 3},
			{ID: "finish-pearl", Name: "Pearl Finish", Description: "Unlock the pearlescent paint finish for all your cars.", Gems: 15, Kind: "cosmetic"},
			{ID: "nitro-flames", Name: "Nitro Flames", Description: "Unlock six nitro flame colours for all your cars.", Gems: 20, Kind: "cosmetic"},
			{ID: "finish-chrome", Name: "Chrome Finish", Description: "Unlock the mirror chrome paint finish for all your cars.", Gems: 25, Kind: "cosmetic"},
			{ID: "underglow-kit", Name: "Underglow Kit", Description: "Unlock underglow in eight colours for all your cars.", Gems: 30, Kind: "cosmetic"},
			{ID: "finish-chameleon", Name: "Chameleon Finish", Description: "Unlock the colour-shifting chameleon finish for all your cars.", Gems: 40, Kind: "cosmetic"},
		},
		Stars: []StarDef{
			{"fresh-slop", "Fresh Slop", "Win your first race."},
			{"street-slop", "Street Slop", "Tune a car to PR 200."},
			{"premium-slop", "Premium Slop", "Tune a car to PR 300."},
			{"grade-a-slop", "Grade A Slop", "Buy the Aurion Phantom hypercar."},
			{"legend", "Legend of Solara Bay", "Fit every part to the Phantom (PR 500) and win a race at power 480 or higher."},
		},
		Power:   PowerRules{Step: PowerStep, AboveOwn: PowerAboveOwn},
		Rewards: RewardRules{Places: PlaceFractions, MPBonus: MPBonus, NightBonus: NightBonus, StyleMax: StyleMax},
	}
}

func cosmeticOptions() []CosmeticOption {
	var opts []CosmeticOption
	add := func(slot string, value any, name string, cash int64) {
		opts = append(opts, CosmeticOption{Slot: slot, Value: value, Name: name, Cash: cash})
	}
	gem := func(slot string, value any, name string, gems int, offer string) {
		opts = append(opts, CosmeticOption{Slot: slot, Value: value, Name: name, Gems: gems, GemOfferID: offer})
	}
	for _, p := range Paints {
		add("paint", p.Hex, p.Name, 0)
	}
	add("finish", "gloss", "Gloss", 0)
	add("finish", "metallic", "Metallic", 1_500)
	add("finish", "matte", "Matte", 2_500)
	gem("finish", "pearl", "Pearl", 15, "finish-pearl")
	gem("finish", "chrome", "Chrome", 25, "finish-chrome")
	gem("finish", "chameleon", "Chameleon", 40, "finish-chameleon")
	for i, r := range []struct {
		name string
		cash int64
	}{{"Stock", 0}, {"Five Spoke", 800}, {"Mesh", 1_200}, {"Turbine", 1_600}, {"Deep Dish", 2_000}, {"Split Spoke", 2_500}, {"Monoblock", 3_000}} {
		add("rims", i, r.name, r.cash)
	}
	for _, c := range []struct {
		hex, name string
		cash      int64
	}{{"#9aa0a6", "Silver", 0}, {"#1c1c1c", "Black", 0}, {"#f5f5f5", "White", 0}, {"#5f6368", "Gunmetal", 0},
		{"#d4af37", "Gold", 400}, {"#a0522d", "Bronze", 400}, {"#d6336c", "Raspberry", 400}, {"#00e5ff", "Cyan", 400},
		{"#e53935", "Red", 400}, {"#76ff03", "Lime", 400}, {"#2b2b2b", "Graphite", 0}, {"#c9ced6", "Polished", 0}} {
		add("rimColor", c.hex, c.name, c.cash)
	}
	for i, s := range []struct {
		name string
		cash int64
	}{{"None", 0}, {"Lip", 600}, {"Ducktail", 1_200}, {"Wing", 2_500}, {"GT Wing", 4_000}} {
		add("spoiler", i, s.name, s.cash)
	}
	add("kit", 0, "Stock", 0)
	add("kit", 1, "Street Kit", 3_000)
	add("kit", 2, "Wide Body", 8_000)
	add("hood", 0, "Stock", 0)
	add("hood", 1, "Vented", 1_500)
	add("hood", 2, "Carbon", 3_500)
	for i, t := range []struct {
		name string
		cash int64
	}{{"Clear", 0}, {"Light", 300}, {"Dark", 600}, {"Limo", 900}} {
		add("tint", i, t.name, t.cash)
	}
	for i, l := range []struct {
		name string
		cash int64
	}{{"None", 0}, {"Racing Stripes", 1_000}, {"Side Stripe", 1_200}, {"Roundel", 1_500}, {"Flames", 2_500}} {
		add("livery", i, l.name, l.cash)
	}
	for _, p := range Paints {
		add("liveryColor", p.Hex, p.Name, 0)
	}
	add("underglow", nil, "None", 0)
	for _, c := range glowColors {
		gem("underglow", c.Hex, c.Name, 30, "underglow-kit")
	}
	add("nitroColor", DefaultNitroColor, "Ice Blue", 0)
	for _, c := range []struct{ hex, name string }{{"#ff2d6f", "Pink"}, {"#76ff03", "Toxic"}, {"#b388ff", "Violet"}, {"#ff9100", "Inferno"}, {"#ff1744", "Red"}, {"#ffffff", "White Hot"}} {
		gem("nitroColor", c.hex, c.name, 20, "nitro-flames")
	}
	return opts
}

// FindCosmetic returns the option for slot+value. JSON numbers arrive as float64.
func FindCosmetic(slot string, value any) (CosmeticOption, bool) {
	if f, ok := value.(float64); ok && f == float64(int(f)) {
		value = int(f)
	}
	for _, o := range Get().Cosmetics {
		if o.Slot == slot && o.Value == value {
			return o, true
		}
	}
	return CosmeticOption{}, false
}
