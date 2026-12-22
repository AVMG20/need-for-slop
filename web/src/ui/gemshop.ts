// Gem shop: optional extras paid with Polynux gems. One idempotency key per purchase, reused on every retry.
import { api, ApiError } from '../net/api'
import { needLogin, tellHub } from '../net/hub'
import type { GemOffer } from '../shared/types'
import { fill, fmtNum, h, plural, storageGet, storageSet, svg } from './dom'
import { icon } from './art/icons'
import { optionArt } from './art/parts'
import { catalog, me, setMe, subscribe } from './state'
import { confirm, openDialog, toast } from './dialog'
import { sfx } from './sfx'

/** offerId -> key of a purchase that has not definitely succeeded or failed yet. Survives a reload. */
const pending = new Map<string, string>(Object.entries(JSON.parse(storageGet('nitrorush.pending') ?? '{}') as Record<string, string>))
const savePending = () => storageSet('nitrorush.pending', JSON.stringify(Object.fromEntries(pending)))
const newKey = (): string => Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join('')

function isOwned(o: GemOffer): boolean {
    const opts = catalog().cosmetics.filter(c => c.gemOfferId === o.id)
    return o.kind === 'cosmetic' && opts.length > 0 && opts.every(c => me().unlockedCosmetics.includes(`${c.slot}:${c.value}`))
}
function offerArt(o: GemOffer): Node {
    if (o.kind === 'cash') return svg('<svg viewBox="0 0 64 64"><g><path fill="#178a4c" d="M6 36h52v18H6z"/><path fill="#1fae61" d="M6 26h52v18H6z"/><path fill="#178a4c" d="M8 16h48v18H8z"/><path fill="#1fae61" d="M8 12h48v18H8z"/><circle cx="32" cy="21" r="6" fill="#f6f3ec"/><path fill="#ffc929" d="M26 12h12v42H26z" opacity=".9"/></g></svg>')
    if (o.kind === 'boost') return svg('<svg viewBox="0 0 64 64"><circle cx="24" cy="36" r="20" fill="#d79a00"/><circle cx="24" cy="34" r="20" fill="#ffc929"/><circle cx="42" cy="28" r="20" fill="#d79a00"/><circle cx="42" cy="26" r="20" fill="#ffd95e"/><text x="42" y="34.500" text-anchor="middle" font-size="24" font-weight="800" fill="#7a5400" style="font-stretch:62%">2x</text></svg>')
    const c = catalog().cosmetics.filter(x => x.gemOfferId === o.id), x = c[Math.min(1, c.length - 1)]
    return svg(x ? optionArt(x.slot, x.value, '#ff4b1f', '#c9ced6') : '<svg viewBox="0 0 1 1"></svg>')
}

export function openGemShop(focusId?: string): void {
    const balance = h('b.d4'), grid = h('div.offers')
    const render = () => {
        fill(balance, icon('gem'), fmtNum(me().player.gems))
        fill(grid, catalog().gemOffers.map(o => {
            const own = isOwned(o), short = o.gems - me().player.gems
            return h('div.offer', { class: (o.id === focusId ? 'focus ' : '') + (own ? 'own' : '') },
                h('div.offer-art', offerArt(o)),
                h('b.t1', o.name), h('p.small.dim', o.description),
                o.kind === 'boost' && me().boostRacesLeft ? h('span.tag.money', `${plural(me().boostRacesLeft, 'race')} left`) : null,
                own ? h('p.using', icon('check'), 'Unlocked') : h('button.btn.gem.wide', { 'data-first': o.id === focusId, disabled: short > 0, onclick: (e: Event) => void buy(o, e.currentTarget as HTMLElement) },
                    short > 0 ? `${short} gems short` : [pending.has(o.id) ? 'Try again' : 'Unlock', h('span.price', icon('gem'), o.gems)]))
        }))
    }
    const off = subscribe('me', render)
    const d = openDialog({
        title: 'Gem shop', wide: true, cls: 'gemshop', onClose: off,
        body: [h('div.shop-head', h('p.dim', 'Gems come from Polynux and are never needed: every car, part and race can be earned with cash. They buy a head start or a bit of style.'), balance), grid],
    })
    render()
    if (focusId) d.body.querySelector('.focus')?.scrollIntoView({ block: 'nearest' })

    async function buy(o: GemOffer, btn: HTMLElement): Promise<void> {
        if (!pending.has(o.id)) {
            const ok = await confirm({ title: o.name, tone: 'gem', yes: [`Spend ${o.gems} gems`], text: h('p', `${o.description} You keep ${me().player.gems - o.gems} gems.`) })
            if (!ok) return
            pending.set(o.id, newKey()); savePending()
        }
        btn.classList.add('busy')
        try {
            const res = await api.gemsBuy(o.id, pending.get(o.id)!, { quiet: true })
            pending.delete(o.id); savePending()
            setMe({ ...res.me, player: { ...res.me.player, gems: res.gems } })
            tellHub({ type: 'wallet', gems: res.gems })
            sfx.star()
            toast(o.kind === 'cosmetic' ? `${o.name} unlocked for all your cars` : `${o.name} is yours`, 'good')
        } catch (e) {
            const err = e instanceof ApiError ? e : new ApiError(0, String(e))
            // A 4xx is a definite no, so the next click is a new purchase. After a network error or 5xx the gems may be
            // spent already: keep the key, the retry can never charge twice.
            if (err.status >= 400 && err.status < 500) { pending.delete(o.id); savePending() }
            if (err.status === 401) needLogin()
            toast(err.status === 0 || err.status >= 500 ? 'No answer from the shop. Try again, you will not be charged twice.' : err.message, 'error')
            render()
        }
    }
}
