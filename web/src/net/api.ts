// Typed HTTP client for the Need for Slop server (docs/DESIGN.md "HTTP API"). Errors become toasts unless `quiet`.
import type { BestTime, Catalog, GhostTime, Me, Quote, RaceReward, RaceSetup, RaceTime, CosmeticSlot } from '../shared/types'

export class ApiError extends Error {
    constructor(readonly status: number, message: string) { super(message) }
}

export interface Config { appId: string, hubUrl: string, devLogin: boolean }

async function request(method: string, path: string, body?: unknown): Promise<unknown> {
    let res: Response
    try {
        res = await fetch(path, {
            method,
            credentials: 'same-origin',
            headers: body === undefined ? { Accept: 'application/json' } : { 'Content-Type': 'application/json', Accept: 'application/json' },
            body: body === undefined ? undefined : JSON.stringify(body),
        })
    } catch {
        throw new ApiError(0, 'Connection lost. Check your network and try again.')
    }
    const text = await res.text()
    let data: any = null
    try { data = text ? JSON.parse(text) : null } catch { /* not JSON */ }
    if (!res.ok) {
        const msg = (data && typeof data.error === 'string' && data.error) || (res.status >= 500 ? 'Server error, please try again.' : res.statusText || 'Request failed')
        throw new ApiError(res.status, msg)
    }
    return data
}

let errorSink: (msg: string) => void = msg => console.warn(msg)
let unauthorized: () => void = () => {}

export function setErrorSink(fn: (msg: string) => void): void { errorSink = fn }
export function setUnauthorizedHandler(fn: () => void): void { unauthorized = fn }

interface CallOpts { quiet?: boolean }

async function call<T>(method: string, path: string, body?: unknown, opts: CallOpts = {}): Promise<T> {
    try {
        return await request(method, path, body) as T
    } catch (e) {
        const err = e instanceof ApiError ? e : new ApiError(0, e instanceof Error ? e.message : String(e))
        if (!opts.quiet) {
            if (err.status === 401) unauthorized()
            else errorSink(err.message)
        }
        throw err
    }
}

export const api = {
    config: () => call<Config>('GET', '/api/config', undefined, { quiet: true }),
    session: (token: string) => call<Me>('POST', '/api/session', { token }, { quiet: true }),
    devLogin: (name: string) => call<Me>('POST', '/api/dev/login', { name }, { quiet: true }),
    catalog: () => call<Catalog>('GET', '/api/catalog'),
    me: (opts?: CallOpts) => call<Me>('GET', '/api/me', undefined, opts),
    select: (carId: string) => call<Me>('POST', '/api/garage/select', { carId }),
    buyCar: (carId: string) => call<Me>('POST', '/api/garage/buy', { carId }),
    /** Buys the part if you do not have it; tradeIn sells the one it replaces. */
    fitPart: (carId: string, part: string, tradeIn = false) => call<Me>('POST', '/api/garage/part', { carId, part, tradeIn }),
    sellPart: (carId: string, part: string) => call<Me>('POST', '/api/garage/sell', { carId, part }),
    cosmetic: (carId: string, slot: CosmeticSlot, value: string | number | null) => call<Me>('POST', '/api/garage/cosmetic', { carId, slot, value }),
    quote: (track: string, power: number, time: RaceTime) => call<Quote>('GET', `/api/race/quote?track=${encodeURIComponent(track)}&power=${power}&time=${time}`, undefined, { quiet: true }),
    raceStart: (trackId: string, power: number, time: RaceTime) => call<RaceSetup>('POST', '/api/race/start', { trackId, power, time }),
    raceFinish: (b: { raceId: string, finished: boolean, place: number, timeMs: number, bestLapMs: number, damage: number, styleScore: number, ghost?: string }) => call<RaceReward>('POST', '/api/race/finish', b),
    prestige: () => call<Me>('POST', '/api/prestige', {}),
    times: (track: string) => call<{ season: number, times: BestTime[] }>('GET', `/api/times?track=${encodeURIComponent(track)}`, undefined, { quiet: true }).then(r => r.times),
    ghosts: (track: string) => call<{ ghosts: GhostTime[] }>('GET', `/api/ghosts?track=${encodeURIComponent(track)}`, undefined, { quiet: true }).then(r => r.ghosts),
    gemsBuy: (offerId: string, idempotencyKey: string, opts?: CallOpts) => call<{ me: Me, gems: number }>('POST', '/api/gems/buy', { offerId, idempotencyKey }, opts),
}
