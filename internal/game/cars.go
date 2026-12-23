package game

import "math"

// Car ids the rules refer to.
const (
	StarterCarID = "hanzo-pip"
	HighEndCarID = "aurion-phantom"
)

func vis(body string, length, width, height, wheelbase, wheelRadius, cabinPos, cabinLength, roofHeight, noseSlope float64, tail, lights string) CarVisual {
	return CarVisual{
		Body: body, Length: length, Width: width, Height: height, Wheelbase: wheelbase, WheelRadius: wheelRadius,
		CabinPos: cabinPos, CabinLength: cabinLength, RoofHeight: roofHeight, NoseSlope: noseSlope,
		TailStyle: tail, HeadlightStyle: lights,
	}
}

func paintJob(paint, finish, rimColor string, rims int) Cosmetics {
	return Cosmetics{
		Paint: paint, Finish: finish, Rims: rims, RimColor: rimColor, LiveryColor: "#ffffff", NitroColor: DefaultNitroColor,
	}
}

// availableCars are hand-tuned: their stats drive the race engine directly.
func availableCars() []*CarDef {
	return []*CarDef{
		{
			ID: StarterCarID, Name: "Pip", Maker: "Hanzo", Tier: TierStarter, Price: 0, BasePR: 100, MaxPR: 190,
			Description:      "A boxy 90s hatchback with round lamps, a rattling exhaust and more rust than paint. Everybody starts somewhere.",
			Visual:           vis("hatch", 3.75, 1.66, 1.42, 2.40, 0.29, 0.42, 0.52, 0.46, 0.15, "hatch", "round"),
			DefaultCosmetics: paintJob("#3d7a74", "gloss", "#9aa0a6", 0),
			StockStats:       CarStats{TopSpeed: 165, Accel: 7.9, Grip: 0.85, Braking: 0.85, Handling: 0.55, Driftiness: 0.35, Mass: 1050, Nitro: 2.5, Drive: "fwd"},
			MaxStats:         CarStats{TopSpeed: 225, Accel: 5.2, Grip: 1.05, Braking: 1.05, Handling: 0.72, Driftiness: 0.40, Mass: 990, Nitro: 4.5, Drive: "fwd"},
			upgradeBudget:    14_000,
		},
		{
			ID: "vela-sprint", Name: "Sprint", Maker: "Vela", Tier: TierLow, Price: 8_000, BasePR: 115, MaxPR: 225,
			Description:      "A light little 80s coupe with pop-up lamps and a rear-drive tail that loves a handbrake turn.",
			Visual:           vis("coupe", 4.10, 1.70, 1.28, 2.42, 0.30, 0.50, 0.40, 0.42, 0.55, "fastback", "popup"),
			DefaultCosmetics: paintJob("#e8e4d8", "gloss", "#2b2b2b", 0),
			StockStats:       CarStats{TopSpeed: 180, Accel: 6.9, Grip: 0.90, Braking: 0.90, Handling: 0.64, Driftiness: 0.60, Mass: 1060, Nitro: 2.5, Drive: "rwd"},
			MaxStats:         CarStats{TopSpeed: 245, Accel: 4.5, Grip: 1.12, Braking: 1.10, Handling: 0.80, Driftiness: 0.58, Mass: 1000, Nitro: 4.5, Drive: "rwd"},
			upgradeBudget:    18_000,
		},
		{
			ID: "vela-spyder", Name: "Spyder", Maker: "Vela", Tier: TierLow, Price: 11_000, BasePR: 115, MaxPR: 230,
			Description:      "Roof off, revs up. No power to speak of, but it weighs nothing and dances through corners.",
			Visual:           vis("roadster", 3.95, 1.70, 1.16, 2.30, 0.31, 0.45, 0.26, 0.30, 0.55, "kamm", "popup"),
			DefaultCosmetics: paintJob("#c62828", "gloss", "#c9ced6", 0),
			StockStats:       CarStats{TopSpeed: 174, Accel: 7.0, Grip: 0.98, Braking: 0.96, Handling: 0.72, Driftiness: 0.50, Mass: 930, Nitro: 2.5, Drive: "rwd"},
			MaxStats:         CarStats{TopSpeed: 236, Accel: 4.6, Grip: 1.20, Braking: 1.17, Handling: 0.86, Driftiness: 0.48, Mass: 880, Nitro: 4.5, Drive: "rwd"},
			upgradeBudget:    18_000,
		},
		{
			ID: "torq-courier", Name: "Courier", Maker: "Torq", Tier: TierLow, Price: 12_000, BasePR: 120, MaxPR: 235,
			Description:      "It delivered flowers for thirty years. Then somebody bolted a V8 between the seats. Parcels may shift in transit.",
			Visual:           vis("wagon", 4.60, 1.90, 1.72, 2.75, 0.34, 0.40, 0.66, 0.60, 0.20, "kamm", "round"),
			DefaultCosmetics: paintJob("#d9682a", "gloss", "#c9ced6", 0),
			StockStats:       CarStats{TopSpeed: 190, Accel: 6.0, Grip: 0.86, Braking: 0.84, Handling: 0.50, Driftiness: 0.70, Mass: 1620, Nitro: 3.2, Drive: "rwd"},
			MaxStats:         CarStats{TopSpeed: 262, Accel: 3.7, Grip: 1.06, Braking: 1.02, Handling: 0.67, Driftiness: 0.68, Mass: 1540, Nitro: 5.4, Drive: "rwd"},
			upgradeBudget:    20_000,
		},
		{
			ID: "ironside-brawler", Name: "Brawler", Maker: "Ironside", Tier: TierLow, Price: 14_000, BasePR: 125, MaxPR: 240,
			Description:      "A long-nosed 60s muscle car. Big block, skinny tyres, zero manners: straight-line king, sideways everywhere else.",
			Visual:           vis("muscle", 5.00, 1.92, 1.34, 2.92, 0.34, 0.36, 0.36, 0.40, 0.08, "notch", "round"),
			DefaultCosmetics: paintJob("#1f3f8f", "gloss", "#c9ced6", 0),
			StockStats:       CarStats{TopSpeed: 195, Accel: 6.2, Grip: 0.84, Braking: 0.82, Handling: 0.48, Driftiness: 0.82, Mass: 1560, Nitro: 3.0, Drive: "rwd"},
			MaxStats:         CarStats{TopSpeed: 272, Accel: 3.7, Grip: 1.05, Braking: 1.00, Handling: 0.66, Driftiness: 0.75, Mass: 1490, Nitro: 5.0, Drive: "rwd"},
			upgradeBudget:    22_000,
		},
		{
			ID: "kitsune-raiden", Name: "Raiden", Maker: "Kitsune", Tier: TierLow, Price: 20_000, BasePR: 135, MaxPR: 255,
			Description:      "The tuner's choice: a four-door turbo sedan with all-wheel drive and a garage full of aftermarket parts.",
			Visual:           vis("sedan", 4.60, 1.78, 1.38, 2.68, 0.32, 0.48, 0.46, 0.42, 0.45, "notch", "slim"),
			DefaultCosmetics: paintJob("#d9dde3", "metallic", "#d4af37", 1),
			StockStats:       CarStats{TopSpeed: 200, Accel: 5.6, Grip: 0.95, Braking: 0.95, Handling: 0.65, Driftiness: 0.45, Mass: 1390, Nitro: 3.0, Drive: "awd"},
			MaxStats:         CarStats{TopSpeed: 285, Accel: 3.3, Grip: 1.20, Braking: 1.15, Handling: 0.82, Driftiness: 0.45, Mass: 1310, Nitro: 5.0, Drive: "awd"},
			upgradeBudget:    26_000,
		},
		{
			ID: "nordvik-varg", Name: "Varg", Maker: "Nordvik", Tier: TierMid, Price: 42_000, BasePR: 180, MaxPR: 315,
			Description:      "A rally hatch with box arches and mud in places mud should not be. Pulls out of corners like it is late for dinner.",
			Visual:           vis("hatch", 4.05, 1.84, 1.38, 2.53, 0.33, 0.44, 0.50, 0.42, 0.20, "hatch", "square"),
			DefaultCosmetics: paintJob("#d9432a", "gloss", "#d4af37", 1),
			StockStats:       CarStats{TopSpeed: 222, Accel: 4.2, Grip: 1.09, Braking: 1.05, Handling: 0.76, Driftiness: 0.55, Mass: 1230, Nitro: 3.2, Drive: "awd"},
			MaxStats:         CarStats{TopSpeed: 288, Accel: 2.8, Grip: 1.30, Braking: 1.24, Handling: 0.90, Driftiness: 0.55, Mass: 1160, Nitro: 5.2, Drive: "awd"},
			upgradeBudget:    56_000,
		},
		{
			ID: "kitsune-shogun", Name: "Shogun", Maker: "Kitsune", Tier: TierMid, Price: 56_000, BasePR: 220, MaxPR: 370,
			Description:      "A twin-turbo grand tourer with a computer for a brain. Point it at the exit and hold on.",
			Visual:           vis("coupe", 4.65, 1.88, 1.28, 2.70, 0.355, 0.48, 0.40, 0.38, 0.50, "fastback", "slim"),
			DefaultCosmetics: paintJob("#b0bec5", "metallic", "#5f6368", 3),
			StockStats:       CarStats{TopSpeed: 258, Accel: 3.5, Grip: 1.14, Braking: 1.10, Handling: 0.72, Driftiness: 0.42, Mass: 1580, Nitro: 3.5, Drive: "awd"},
			MaxStats:         CarStats{TopSpeed: 325, Accel: 2.35, Grip: 1.36, Braking: 1.28, Handling: 0.86, Driftiness: 0.40, Mass: 1500, Nitro: 5.5, Drive: "awd"},
			upgradeBudget:    76_000,
		},
		{
			ID: "ironside-thunderhoof", Name: "Thunderhoof", Maker: "Ironside", Tier: TierMid, Price: 58_000, BasePR: 225, MaxPR: 375,
			Description:      "A modern muscle car with a supercharger whine you can hear across town. Rear tires sold separately, and often.",
			Visual:           vis("muscle", 5.05, 1.97, 1.29, 2.95, 0.36, 0.40, 0.36, 0.38, 0.30, "fastback", "slim"),
			DefaultCosmetics: paintJob("#ff6f00", "gloss", "#1c1c1c", 3),
			StockStats:       CarStats{TopSpeed: 272, Accel: 3.5, Grip: 1.06, Braking: 1.04, Handling: 0.64, Driftiness: 0.74, Mass: 1720, Nitro: 3.8, Drive: "rwd"},
			MaxStats:         CarStats{TopSpeed: 342, Accel: 2.3, Grip: 1.28, Braking: 1.22, Handling: 0.78, Driftiness: 0.70, Mass: 1640, Nitro: 6.0, Drive: "rwd"},
			upgradeBudget:    76_000,
		},
		{
			ID: "valkyr-stiletto", Name: "Stiletto", Maker: "Valkyr", Tier: TierMid, Price: 60_000, BasePR: 230, MaxPR: 380,
			Description:      "Mid-engined, short and twitchy. The cabin sits far forward and the engine sings right behind your head.",
			Visual:           vis("sports", 4.35, 1.88, 1.20, 2.55, 0.33, 0.62, 0.38, 0.38, 0.75, "kamm", "slim"),
			DefaultCosmetics: paintJob("#ffb300", "gloss", "#1c1c1c", 2),
			StockStats:       CarStats{TopSpeed: 268, Accel: 3.6, Grip: 1.15, Braking: 1.10, Handling: 0.76, Driftiness: 0.45, Mass: 1350, Nitro: 3.5, Drive: "rwd"},
			MaxStats:         CarStats{TopSpeed: 330, Accel: 2.4, Grip: 1.38, Braking: 1.30, Handling: 0.90, Driftiness: 0.40, Mass: 1280, Nitro: 5.5, Drive: "rwd"},
			upgradeBudget:    80_000,
		},
		{
			ID: HighEndCarID, Name: "Phantom", Maker: "Aurion", Tier: TierHigh, Price: 150_000, BasePR: 340, MaxPR: 500,
			Description:      "Low, wide and silent until it isn't. A carbon hypercar that turns the city into a blur. The end of the road.",
			Visual:           vis("super", 4.70, 2.05, 1.10, 2.75, 0.35, 0.58, 0.34, 0.34, 0.90, "kamm", "slim"),
			DefaultCosmetics: paintJob("#2f6688", "metallic", "#c9ced6", 3),
			StockStats:       CarStats{TopSpeed: 320, Accel: 2.4, Grip: 1.52, Braking: 1.36, Handling: 0.92, Driftiness: 0.30, Mass: 1420, Nitro: 4.0, Drive: "awd"},
			MaxStats:         CarStats{TopSpeed: 370, Accel: 1.9, Grip: 1.81, Braking: 1.58, Handling: 1.00, Driftiness: 0.30, Mass: 1350, Nitro: 6.0, Drive: "awd"},
			upgradeBudget:    260_000,
		},
		{
			ID: "mantis-scythe", Name: "Scythe", Maker: "Mantis", Tier: TierHigh, Price: 220_000, BasePR: 365, MaxPR: 530,
			Description:      "All wings and vents. Looks like an insect, brakes like one hitting a windscreen.",
			Visual:           vis("super", 4.55, 2.08, 1.05, 2.70, 0.35, 0.60, 0.32, 0.33, 0.95, "kamm", "slim"),
			DefaultCosmetics: paintJob("#8fce2a", "gloss", "#1c1c1c", 5),
			StockStats:       CarStats{TopSpeed: 318, Accel: 2.35, Grip: 1.58, Braking: 1.44, Handling: 0.95, Driftiness: 0.26, Mass: 1290, Nitro: 4.0, Drive: "awd"},
			MaxStats:         CarStats{TopSpeed: 374, Accel: 1.82, Grip: 1.88, Braking: 1.68, Handling: 1.02, Driftiness: 0.26, Mass: 1230, Nitro: 6.0, Drive: "awd"},
			upgradeBudget:    330_000,
		},
		{
			ID: "kitsune-kami", Name: "Kami", Maker: "Kitsune", Tier: TierLegend, Price: 320_000, BasePR: 395, MaxPR: 580,
			Description:      "A race car with number plates. Allegedly. It turns so hard that your phone ends up in the other door.",
			Visual:           vis("super", 4.60, 2.00, 1.09, 2.70, 0.35, 0.55, 0.34, 0.33, 0.90, "kamm", "slim"),
			DefaultCosmetics: paintJob("#f2f2ee", "pearl", "#d4af37", 6),
			StockStats:       CarStats{TopSpeed: 326, Accel: 2.25, Grip: 1.66, Braking: 1.50, Handling: 0.97, Driftiness: 0.24, Mass: 1160, Nitro: 4.2, Drive: "rwd"},
			MaxStats:         CarStats{TopSpeed: 386, Accel: 1.72, Grip: 1.98, Braking: 1.76, Handling: 1.05, Driftiness: 0.24, Mass: 1100, Nitro: 6.2, Drive: "rwd"},
			upgradeBudget:    440_000,
		},
		{
			ID: "aurion-wraith", Name: "Wraith", Maker: "Aurion", Tier: TierLegend, Price: 450_000, BasePR: 420, MaxPR: 600,
			Description:      "A one-off prototype nobody has seen in daylight. The Phantom was the end of the road. This is what comes after.",
			Visual:           vis("super", 4.85, 2.10, 1.02, 2.80, 0.36, 0.60, 0.32, 0.32, 0.95, "kamm", "slim"),
			DefaultCosmetics: paintJob("#1a1c2e", "pearl", "#c9a15a", 3),
			StockStats:       CarStats{TopSpeed: 345, Accel: 2.1, Grip: 1.62, Braking: 1.46, Handling: 0.94, Driftiness: 0.28, Mass: 1390, Nitro: 4.5, Drive: "awd"},
			MaxStats:         CarStats{TopSpeed: 418, Accel: 1.58, Grip: 1.94, Braking: 1.70, Handling: 1.02, Driftiness: 0.28, Mass: 1320, Nitro: 6.6, Drive: "awd"},
			upgradeBudget:    560_000,
		},
	}
}

type soonCar struct {
	id, maker, name string
	tier            Tier
	price           int64
	base, max       int
	drive           string
	paint           string
	desc            string
	visual          CarVisual
}

// comingSoonCars are shown in the dealership as silhouettes; AI drivers may already race them.
func comingSoonCars() []*CarDef {
	list := []soonCar{
		{"hanzo-mule", "Hanzo", "Mule", TierStarter, 4_000, 88, 180, "fwd", "#7d8c5a", "A brick of a family wagon. Fold the seats, bolt in a cage, go.",
			vis("wagon", 4.30, 1.68, 1.48, 2.55, 0.29, 0.40, 0.62, 0.46, 0.10, "kamm", "square")},
		{"zippa-pocket", "Zippa", "Pocket", TierStarter, 3_000, 85, 175, "fwd", "#ffd54f", "A tiny city car that weighs less than your sound system.",
			vis("hatch", 3.30, 1.48, 1.50, 2.20, 0.27, 0.48, 0.58, 0.52, 0.30, "hatch", "round")},
		{"torq-hauler", "Torq", "Hauler", TierStarter, 5_000, 90, 185, "rwd", "#8d2b20", "A work truck with a bed full of attitude.",
			vis("pickup", 5.10, 1.85, 1.75, 3.10, 0.36, 0.55, 0.30, 0.44, 0.10, "kamm", "square")},
		{"kitsune-kit", "Kitsune", "Kit", TierLow, 9_000, 115, 225, "fwd", "#ffffff", "A hot hatch with a howling four-cylinder and a stubborn front end.",
			vis("hatch", 3.95, 1.72, 1.40, 2.50, 0.30, 0.45, 0.50, 0.44, 0.40, "hatch", "slim")},
		{"ironside-bandit", "Ironside", "Bandit", TierLow, 16_000, 125, 245, "rwd", "#111111", "A 70s outlaw coupe with gold pinstripes and a T-top.",
			vis("muscle", 4.95, 1.90, 1.30, 2.80, 0.34, 0.40, 0.34, 0.38, 0.20, "fastback", "square")},
		{"ruska-volk", "Ruska", "Volk", TierLow, 10_000, 110, 220, "rwd", "#5d7b8a", "An eastern-block saloon. Square everything, indestructible.",
			vis("sedan", 4.45, 1.68, 1.44, 2.60, 0.30, 0.45, 0.46, 0.44, 0.05, "notch", "round")},
		{"dune-rattler", "Dune", "Rattler", TierLow, 18_000, 130, 250, "awd", "#d7a35c", "A lifted desert pickup with long-travel suspension.",
			vis("pickup", 5.20, 2.00, 1.85, 3.20, 0.40, 0.55, 0.32, 0.42, 0.20, "kamm", "square")},
		{"brio-estate", "Brio", "Estate", TierLow, 22_000, 135, 255, "awd", "#3949ab", "The fast wagon: dog in the back, turbo under the hood.",
			vis("wagon", 4.75, 1.80, 1.45, 2.75, 0.32, 0.42, 0.60, 0.42, 0.35, "kamm", "slim")},
		{"valkyr-mistral", "Valkyr", "Mistral", TierMid, 62_000, 230, 380, "rwd", "#00acc1", "A carbon-tub roadster built for mountain passes.",
			vis("roadster", 4.20, 1.86, 1.15, 2.45, 0.33, 0.55, 0.26, 0.30, 0.70, "kamm", "slim")},
		{"sterling-monarch", "Sterling", "Monarch", TierMid, 70_000, 235, 385, "awd", "#263238", "A four-door executive express with a V8 and a very quiet cabin.",
			vis("sedan", 5.05, 1.92, 1.42, 3.00, 0.35, 0.47, 0.46, 0.40, 0.40, "notch", "slim")},
		{"torq-goliath", "Torq", "Goliath", TierMid, 52_000, 215, 365, "awd", "#455a64", "A supercharged super-truck that should not be this fast.",
			vis("pickup", 5.60, 2.10, 1.90, 3.40, 0.42, 0.52, 0.30, 0.42, 0.25, "kamm", "square")},
		{"nordvik-fjord", "Nordvik", "Fjord RS", TierMid, 66_000, 225, 375, "awd", "#1b5e20", "A long-roof rocket from the north. Safe, sensible, savage.",
			vis("wagon", 4.95, 1.90, 1.46, 2.90, 0.34, 0.44, 0.60, 0.42, 0.40, "kamm", "slim")},
		{"aurion-specter", "Aurion", "Specter", TierHigh, 140_000, 330, 490, "rwd", "#eceff1", "The Phantom's angry sibling: rear drive and no electronics.",
			vis("super", 4.60, 2.02, 1.12, 2.70, 0.35, 0.58, 0.34, 0.34, 0.85, "kamm", "slim")},
		{"valkyr-tempesta", "Valkyr", "Tempesta", TierHigh, 165_000, 345, 500, "rwd", "#d50000", "A V12 with scissor doors and a scream at 9000 rpm.",
			vis("super", 4.75, 2.05, 1.13, 2.72, 0.35, 0.56, 0.34, 0.34, 0.92, "kamm", "popup")},
		{"kitsune-oni", "Kitsune", "Oni", TierHigh, 135_000, 330, 485, "awd", "#4a148c", "A hybrid samurai with active aero and a grudge.",
			vis("sports", 4.50, 1.95, 1.18, 2.65, 0.34, 0.58, 0.38, 0.36, 0.80, "kamm", "slim")},
		{"sterling-regent", "Sterling", "Regent", TierHigh, 155_000, 335, 490, "rwd", "#004d40", "A long-hood grand tourer for crossing continents overnight.",
			vis("coupe", 4.90, 1.98, 1.28, 2.90, 0.36, 0.38, 0.36, 0.36, 0.55, "fastback", "slim")},
		{"celeste-zenith", "Celeste", "Zenith", TierLegend, 450_000, 430, 600, "awd", "#e1f5fe", "An electric hypercar with four motors and no mercy.",
			vis("super", 4.70, 2.06, 1.10, 2.78, 0.35, 0.58, 0.34, 0.34, 0.92, "kamm", "slim")},
		{"ironside-leviathan", "Ironside", "Leviathan", TierLegend, 350_000, 410, 590, "rwd", "#b71c1c", "Two thousand horsepower in a muscle-car suit.",
			vis("muscle", 5.15, 2.05, 1.28, 3.00, 0.37, 0.40, 0.34, 0.36, 0.40, "fastback", "slim")},
	}
	cars := make([]*CarDef, 0, len(list))
	for _, s := range list {
		cars = append(cars, &CarDef{
			ID: s.id, Name: s.name, Maker: s.maker, Tier: s.tier, ComingSoon: true, Price: s.price,
			BasePR: s.base, MaxPR: s.max, Description: s.desc, Visual: s.visual,
			DefaultCosmetics: paintJob(s.paint, "gloss", "#9aa0a6", 0),
			StockStats:       derivedStats(s.base, s.visual.Body, s.drive),
			MaxStats:         derivedStats(s.max, s.visual.Body, s.drive),
			upgradeBudget:    s.price * 6 / 5,
		})
	}
	return cars
}

// derivedStats gives believable stats for a PR when a car is not hand-tuned.
func derivedStats(pr int, body, drive string) CarStats {
	t := float64(pr-100) / 400 // 0 at PR 100, 1 at PR 500
	drift, mass := 0.5, 1300.0
	switch body {
	case "muscle":
		drift, mass = 0.8, 1600
	case "pickup":
		drift, mass = 0.6, 1900
	case "super":
		drift, mass = 0.3, 1400
	case "hatch":
		drift, mass = 0.4, 1050
	case "roadster":
		drift, mass = 0.55, 1000
	case "wagon":
		drift, mass = 0.45, 1450
	}
	return CarStats{
		TopSpeed:   round(165+t*205, 1),
		Accel:      round(1.9+6*math.Pow(max(0, 1-t), 1.6), 2),
		Grip:       round(0.85+t*0.75, 3),
		Braking:    round(0.85+t*0.65, 3),
		Handling:   round(0.55+t*0.4, 3),
		Driftiness: drift,
		Mass:       mass,
		Nitro:      round(2.5+t*3.5, 2),
		Drive:      drive,
	}
}

func round(v float64, decimals int) float64 {
	p := math.Pow(10, float64(decimals))
	return math.Round(v*p) / p
}
