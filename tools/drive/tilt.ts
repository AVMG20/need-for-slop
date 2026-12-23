// The Go formula of internal/game/parts.go (Tilt.apply), for measuring builds without a garage.
import type { CarStats, UpgradeSlotInfo } from '../../web/src/shared/types'
export type Tilt = UpgradeSlotInfo['parts'][number]['tilt']
export function fitted(even: CarStats, tilts: Tilt[]): CarStats {
    const sum = (k: keyof Tilt) => tilts.reduce((n, t) => n + (t[k] ?? 0), 0), turn = sum('handling')
    return {
        ...even, topSpeed: even.topSpeed * (1 + sum('speed')), accel: even.accel * (1 - sum('accel')), grip: even.grip * (1 + turn), handling: even.handling * (1 + turn / 2),
        driftiness: Math.max(0.1, Math.min(0.95, even.driftiness + sum('drift'))), braking: even.braking * (1 + sum('braking')), nitro: even.nitro * (1 + sum('nitro')), kick: 1 + sum('kick'),
    }
}
