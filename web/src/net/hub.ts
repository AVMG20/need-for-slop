// Polynux hub bridge: launch token, relaunch/connect, and the origin-checked postMessage channel.

export const inHub = (() => { try { return window.parent !== window } catch { return true } })()
/** The app id at the hub (sign-in) and the slug of the game (stars); they differ since the rename. */
export const APP_ID = 'nitrorush'
export const GAME_SLUG = 'need-for-slop'
let hubUrl = 'https://polymarket.avmg.nl'
let hubOrigin = new URL(hubUrl).origin

export function setHubUrl(url: string): void {
    try { hubUrl = url.replace(/\/$/, ''); hubOrigin = new URL(hubUrl).origin } catch { /* keep default */ }
    // A hello may have arrived before we knew the hub origin: validate it now.
    if (pendingHello && pendingHello.origin === hubOrigin) deliverHello(pendingHello.gems)
    pendingHello = null
}
export function getHubUrl(): string { return hubUrl }

/** Read `#pnx=<token>` from the URL and strip it immediately. */
export function takeLaunchToken(): string | null {
    const token = new URLSearchParams(location.hash.slice(1)).get('pnx')
    if (token) {
        try { history.replaceState(null, '', location.pathname + location.search) } catch { /* ignore */ }
    }
    return token
}

/** Post a message to the hub (no-op outside the hub iframe). Only after the server has answered. */
export function tellHub(msg: { type: 'wallet', gems: number } | { type: 'star', game: string, stars: number } | { type: 'title', title: string }): void {
    if (!inHub) return
    try { window.parent.postMessage({ source: 'pnx', ...msg }, hubOrigin) } catch { /* ignore */ }
}

let relaunchAsked = 0
/** No session: ask the hub for a fresh token, or go through /connect outside the hub. */
export function needLogin(): void {
    if (inHub) {
        if (Date.now() - relaunchAsked < 30000) return
        relaunchAsked = Date.now()
        try { window.parent.postMessage({ source: 'pnx', type: 'relaunch' }, hubOrigin) } catch { /* ignore */ }
    } else {
        location.href = `${hubUrl}/connect?app=${APP_ID}&return=${encodeURIComponent(location.href)}`
    }
}

// ---------- hub → app ----------
type HelloFn = (gems: number) => void
const helloListeners = new Set<HelloFn>()
let lastHelloGems: number | null = null
let pendingHello: { origin: string, gems: number } | null = null

function deliverHello(gems: number) {
    lastHelloGems = gems
    helloListeners.forEach(f => f(gems))
}

window.addEventListener('message', e => {
    const d = e.data as { source?: string, type?: string, gems?: unknown } | null
    if (!d || typeof d !== 'object' || d.source !== 'pnx') return
    if (d.type !== 'hello' || typeof d.gems !== 'number') return   // ignore unknown types
    if (e.origin === hubOrigin) deliverHello(d.gems)
    else pendingHello = { origin: e.origin, gems: d.gems }
})

export function onHubHello(fn: HelloFn): () => void {
    helloListeners.add(fn)
    if (lastHelloGems !== null) fn(lastHelloGems)
    return () => helloListeners.delete(fn)
}
