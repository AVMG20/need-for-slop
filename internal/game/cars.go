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
			ID: "zippa-pocket", Name: "Pocket", Maker: "Zippa", Tier: TierStarter, Price: 3_000, BasePR: 102, MaxPR: 198,
			Description:      "A tiny city car that weighs less than your sound system. Parks anywhere, corners everywhere, fears every hill.",
			Visual:           vis("hatch", 3.30, 1.50, 1.49, 2.20, 0.285, 0.48, 0.58, 0.52, 0.30, "hatch", "round"),
			DefaultCosmetics: paintJob("#ffd54f", "gloss", "#f2ead6", 0),
			StockStats:       CarStats{TopSpeed: 160, Accel: 7.9, Grip: 0.93, Braking: 0.90, Handling: 0.70, Driftiness: 0.40, Mass: 780, Nitro: 2.5, Drive: "fwd"},
			MaxStats:         CarStats{TopSpeed: 218, Accel: 5.3, Grip: 1.13, Braking: 1.10, Handling: 0.85, Driftiness: 0.42, Mass: 730, Nitro: 4.5, Drive: "fwd"},
			upgradeBudget:    14_000,
		},
		{
			ID: "torq-hauler", Name: "Hauler", Maker: "Torq", Tier: TierStarter, Price: 5_000, BasePR: 106, MaxPR: 208,
			Description:      "A work truck with forty years of scratches and a bed full of somebody else's stuff. Drives like it, too.",
			Visual:           vis("pickup", 5.10, 1.88, 1.74, 3.10, 0.37, 0.55, 0.30, 0.44, 0.10, "kamm", "round"),
			DefaultCosmetics: paintJob("#6f95a0", "matte", "#efe5cd", 0),
			StockStats:       CarStats{TopSpeed: 176, Accel: 7.2, Grip: 0.84, Braking: 0.84, Handling: 0.48, Driftiness: 0.74, Mass: 1560, Nitro: 2.8, Drive: "rwd"},
			MaxStats:         CarStats{TopSpeed: 240, Accel: 4.7, Grip: 1.03, Braking: 1.02, Handling: 0.64, Driftiness: 0.72, Mass: 1480, Nitro: 4.8, Drive: "rwd"},
			upgradeBudget:    15_000,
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
			ID: "ironside-bandit", Name: "Bandit", Maker: "Ironside", Tier: TierLow, Price: 16_000, BasePR: 128, MaxPR: 246,
			Description:      "A 70s outlaw coupe with gold pinstripes and a T-top. Built for bridges that are not quite finished.",
			Visual:           vis("muscle", 4.95, 1.92, 1.25, 2.80, 0.35, 0.40, 0.34, 0.38, 0.20, "fastback", "round"),
			DefaultCosmetics: paintJob("#1d4033", "gloss", "#d9ab3a", 0),
			StockStats:       CarStats{TopSpeed: 201, Accel: 6.0, Grip: 0.88, Braking: 0.85, Handling: 0.53, Driftiness: 0.78, Mass: 1540, Nitro: 3.1, Drive: "rwd"},
			MaxStats:         CarStats{TopSpeed: 278, Accel: 3.55, Grip: 1.10, Braking: 1.04, Handling: 0.71, Driftiness: 0.72, Mass: 1470, Nitro: 5.2, Drive: "rwd"},
			upgradeBudget:    23_000,
		},
		{
			ID: "dune-rattler", Name: "Rattler", Maker: "Dune", Tier: TierLow, Price: 18_000, BasePR: 130, MaxPR: 250,
			Description:      "A lifted desert pickup with suspension you could sleep on. Dirt, kerbs, flower beds: all the same to it.",
			Visual:           vis("pickup", 5.20, 2.06, 1.92, 3.20, 0.43, 0.55, 0.32, 0.42, 0.20, "kamm", "slim"),
			DefaultCosmetics: paintJob("#d7a35c", "gloss", "#2b2b2b", 0),
			StockStats:       CarStats{TopSpeed: 188, Accel: 5.5, Grip: 0.95, Braking: 0.90, Handling: 0.60, Driftiness: 0.62, Mass: 1820, Nitro: 3.0, Drive: "awd"},
			MaxStats:         CarStats{TopSpeed: 262, Accel: 3.25, Grip: 1.18, Braking: 1.09, Handling: 0.77, Driftiness: 0.62, Mass: 1730, Nitro: 5.0, Drive: "awd"},
			upgradeBudget:    24_000,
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
			ID: "brio-estate", Name: "Estate", Maker: "Brio", Tier: TierLow, Price: 24_000, BasePR: 138, MaxPR: 258,
			Description:      "The fast wagon: dog in the back, turbo under the hood. The dog has stopped complaining.",
			Visual:           vis("wagon", 4.75, 1.82, 1.44, 2.75, 0.342, 0.42, 0.60, 0.42, 0.35, "kamm", "slim"),
			DefaultCosmetics: paintJob("#3949ab", "metallic", "#c9ced6", 1),
			StockStats:       CarStats{TopSpeed: 208, Accel: 5.4, Grip: 0.96, Braking: 0.98, Handling: 0.64, Driftiness: 0.44, Mass: 1470, Nitro: 3.0, Drive: "awd"},
			MaxStats:         CarStats{TopSpeed: 293, Accel: 3.2, Grip: 1.21, Braking: 1.18, Handling: 0.81, Driftiness: 0.44, Mass: 1390, Nitro: 5.0, Drive: "awd"},
			upgradeBudget:    30_000,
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
			ID: "torq-goliath", Name: "Goliath", Maker: "Torq", Tier: TierMid, Price: 52_000, BasePR: 212, MaxPR: 358,
			Description:      "A supercharged super-truck that should not be this fast. It does not overtake so much as remove the view.",
			Visual:           vis("pickup", 5.60, 2.12, 1.90, 3.40, 0.465, 0.52, 0.30, 0.42, 0.25, "kamm", "square"),
			DefaultCosmetics: paintJob("#455a64", "metallic", "#1c1c1c", 3),
			StockStats:       CarStats{TopSpeed: 264, Accel: 3.35, Grip: 1.06, Braking: 1.03, Handling: 0.62, Driftiness: 0.52, Mass: 2150, Nitro: 4.0, Drive: "awd"},
			MaxStats:         CarStats{TopSpeed: 332, Accel: 2.2, Grip: 1.27, Braking: 1.20, Handling: 0.76, Driftiness: 0.52, Mass: 2050, Nitro: 6.2, Drive: "awd"},
			upgradeBudget:    68_000,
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
			ID: "valkyr-mistral", Name: "Mistral", Maker: "Valkyr", Tier: TierMid, Price: 62_000, BasePR: 232, MaxPR: 382,
			Description:      "A carbon-tub roadster built for mountain passes. No roof, no radio, no excuses.",
			Visual:           vis("roadster", 4.20, 1.88, 1.10, 2.45, 0.342, 0.55, 0.26, 0.30, 0.70, "kamm", "slim"),
			DefaultCosmetics: paintJob("#0097a7", "metallic", "#1c1c1c", 2),
			StockStats:       CarStats{TopSpeed: 260, Accel: 3.55, Grip: 1.19, Braking: 1.15, Handling: 0.81, Driftiness: 0.50, Mass: 1180, Nitro: 3.4, Drive: "rwd"},
			MaxStats:         CarStats{TopSpeed: 321, Accel: 2.4, Grip: 1.43, Braking: 1.35, Handling: 0.95, Driftiness: 0.46, Mass: 1120, Nitro: 5.4, Drive: "rwd"},
			upgradeBudget:    82_000,
		},
		{
			ID: "sterling-monarch", Name: "Monarch", Maker: "Sterling", Tier: TierMid, Price: 70_000, BasePR: 240, MaxPR: 392,
			Description:      "A four-door executive express with a V8 and a very quiet cabin. Your meeting got moved. So did the horizon.",
			Visual:           vis("sedan", 5.05, 1.92, 1.42, 3.00, 0.366, 0.47, 0.46, 0.40, 0.40, "notch", "slim"),
			DefaultCosmetics: paintJob("#263238", "metallic", "#9aa3ad", 3),
			StockStats:       CarStats{TopSpeed: 280, Accel: 3.4, Grip: 1.13, Braking: 1.12, Handling: 0.71, Driftiness: 0.38, Mass: 1790, Nitro: 3.8, Drive: "awd"},
			MaxStats:         CarStats{TopSpeed: 345, Accel: 2.28, Grip: 1.36, Braking: 1.31, Handling: 0.85, Driftiness: 0.38, Mass: 1700, Nitro: 5.9, Drive: "awd"},
			upgradeBudget:    90_000,
		},
		{
			ID: "sterling-regent", Name: "Regent", Maker: "Sterling", Tier: TierHigh, Price: 110_000, BasePR: 300, MaxPR: 455,
			Description:      "A long-hood grand tourer for crossing continents overnight. Twelve cylinders, two seats, one toothbrush.",
			Visual:           vis("coupe", 4.92, 1.98, 1.27, 2.95, 0.365, 0.38, 0.36, 0.36, 0.55, "fastback", "slim"),
			DefaultCosmetics: paintJob("#004d40", "metallic", "#c9a15a", 3),
			StockStats:       CarStats{TopSpeed: 312, Accel: 2.75, Grip: 1.33, Braking: 1.25, Handling: 0.81, Driftiness: 0.50, Mass: 1640, Nitro: 4.0, Drive: "rwd"},
			MaxStats:         CarStats{TopSpeed: 362, Accel: 2.05, Grip: 1.60, Braking: 1.46, Handling: 0.93, Driftiness: 0.48, Mass: 1560, Nitro: 6.0, Drive: "rwd"},
			upgradeBudget:    170_000,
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
			ID: "kitsune-oni", Name: "Oni", Maker: "Kitsune", Tier: TierHigh, Price: 170_000, BasePR: 350, MaxPR: 510,
			Description:      "A hybrid samurai with active aero and a grudge. Silent until the lights go green.",
			Visual:           vis("sports", 4.50, 1.97, 1.13, 2.65, 0.345, 0.58, 0.38, 0.36, 0.80, "kamm", "slim"),
			DefaultCosmetics: paintJob("#2b2f6e", "metallic", "#c9a15a", 5),
			StockStats:       CarStats{TopSpeed: 314, Accel: 2.25, Grip: 1.55, Braking: 1.41, Handling: 0.95, Driftiness: 0.32, Mass: 1450, Nitro: 4.6, Drive: "awd"},
			MaxStats:         CarStats{TopSpeed: 364, Accel: 1.78, Grip: 1.85, Braking: 1.63, Handling: 1.03, Driftiness: 0.32, Mass: 1380, Nitro: 6.8, Drive: "awd"},
			upgradeBudget:    285_000,
		},
		{
			ID: "valkyr-tempesta", Name: "Tempesta", Maker: "Valkyr", Tier: TierHigh, Price: 190_000, BasePR: 356, MaxPR: 520,
			Description:      "A V12 with scissor doors and a scream at 9000 rpm. Bedroom walls all over the world know its face.",
			Visual:           vis("super", 4.72, 2.05, 1.09, 2.72, 0.35, 0.56, 0.34, 0.34, 0.92, "kamm", "popup"),
			DefaultCosmetics: paintJob("#d50000", "gloss", "#d4af37", 2),
			StockStats:       CarStats{TopSpeed: 330, Accel: 2.4, Grip: 1.52, Braking: 1.38, Handling: 0.91, Driftiness: 0.42, Mass: 1480, Nitro: 4.0, Drive: "rwd"},
			MaxStats:         CarStats{TopSpeed: 386, Accel: 1.86, Grip: 1.81, Braking: 1.60, Handling: 0.99, Driftiness: 0.40, Mass: 1410, Nitro: 6.0, Drive: "rwd"},
			upgradeBudget:    305_000,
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
			ID: "ironside-leviathan", Name: "Leviathan", Maker: "Ironside", Tier: TierLegend, Price: 380_000, BasePR: 408, MaxPR: 590,
			Description:      "Two thousand horsepower in a muscle-car suit. Steering is available, but nobody has asked for it yet.",
			Visual:           vis("muscle", 5.08, 2.08, 1.26, 3.00, 0.36, 0.40, 0.34, 0.36, 0.40, "fastback", "slim"),
			DefaultCosmetics: paintJob("#c8500f", "metallic", "#1c1c1c", 3),
			StockStats:       CarStats{TopSpeed: 352, Accel: 2.0, Grip: 1.54, Braking: 1.38, Handling: 0.86, Driftiness: 0.62, Mass: 1780, Nitro: 4.8, Drive: "rwd"},
			MaxStats:         CarStats{TopSpeed: 428, Accel: 1.5, Grip: 1.84, Braking: 1.60, Handling: 0.95, Driftiness: 0.60, Mass: 1690, Nitro: 7.0, Drive: "rwd"},
			upgradeBudget:    500_000,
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
		{"kitsune-kit", "Kitsune", "Kit", TierLow, 9_000, 115, 225, "fwd", "#ffffff", "A hot hatch with a howling four-cylinder and a stubborn front end.",
			vis("hatch", 3.95, 1.72, 1.40, 2.50, 0.30, 0.45, 0.50, 0.44, 0.40, "hatch", "slim")},
		{"ruska-volk", "Ruska", "Volk", TierLow, 10_000, 110, 220, "rwd", "#5d7b8a", "An eastern-block saloon. Square everything, indestructible.",
			vis("sedan", 4.45, 1.68, 1.44, 2.60, 0.30, 0.45, 0.46, 0.44, 0.05, "notch", "round")},
		{"nordvik-fjord", "Nordvik", "Fjord RS", TierMid, 66_000, 225, 375, "awd", "#1b5e20", "A long-roof rocket from the north. Safe, sensible, savage.",
			vis("wagon", 4.95, 1.90, 1.46, 2.90, 0.34, 0.44, 0.60, 0.42, 0.40, "kamm", "slim")},
		{"aurion-specter", "Aurion", "Specter", TierHigh, 140_000, 330, 490, "rwd", "#eceff1", "The Phantom's angry sibling: rear drive and no electronics.",
			vis("super", 4.60, 2.02, 1.12, 2.70, 0.35, 0.58, 0.34, 0.34, 0.85, "kamm", "slim")},
		{"celeste-zenith", "Celeste", "Zenith", TierLegend, 450_000, 430, 600, "awd", "#e1f5fe", "An electric hypercar with four motors and no mercy.",
			vis("super", 4.70, 2.06, 1.10, 2.78, 0.35, 0.58, 0.34, 0.34, 0.92, "kamm", "slim")},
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
