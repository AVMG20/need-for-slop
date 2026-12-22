// Boot: launch token, session cookie or dev login, then catalog and menus.
import './styles/tokens.css'
import './styles/base.css'
import './styles/components.css'
import './styles/shell.css'
import './styles/bench.css'
import './styles/event.css'
import './styles/screens.css'
import { api, ApiError, setErrorSink, setUnauthorizedHandler, type Config } from './net/api'
import { inHub, needLogin, setHubUrl, takeLaunchToken } from './net/hub'
import { WsSocket } from './net/socket'
import type { Me } from './shared/types'
import { store, setMe } from './ui/state'
import { toast } from './ui/dialog'
import { h } from './ui/dom'

const params = new URLSearchParams(location.search)
const bootEl = document.getElementById('boot')!, statusEl = document.getElementById('boot-status')!, actionsEl = document.getElementById('boot-actions')!
const status = (text: string): void => { statusEl.textContent = text }
const actions = (...els: HTMLElement[]): void => { actionsEl.replaceChildren(...els); bootEl.classList.toggle('waiting', els.length > 0) }
const retry = (): HTMLElement => h('button.btn.hot', { onclick: () => void boot() }, 'Try again')

async function boot(): Promise<void> {
    actions()
    status('Warming up the engine')
    setErrorSink(msg => toast(msg, 'error'))
    let config: Config
    try { config = await api.config() } catch { config = { appId: 'nitrorush', hubUrl: 'https://polymarket.avmg.nl', devLogin: false } }
    store.config = config
    setHubUrl(config.hubUrl)

    let me: Me | null = null, failure: ApiError | null = null
    const attempt = async (f: () => Promise<Me>) => { try { me = await f() } catch (e) { failure = e as ApiError } }
    const token = takeLaunchToken(), dev = params.get('dev')
    if (token) await attempt(() => api.session(token))
    if (!me && dev && config.devLogin) await attempt(() => api.devLogin(dev))
    if (!me) await attempt(() => api.me({ quiet: true }))
    if (!me) return signedOut(config, failure)

    status('Opening the garage')
    try { store.catalog = await api.catalog() } catch { status('The game data did not load'); actions(retry()); return }
    setMe(me)
    setUnauthorizedHandler(() => { toast('Your session ended. Signing you in again.', 'error'); needLogin() })
    store.socket ??= new WsSocket()

    await document.fonts?.ready.catch(() => {})
    const { startApp } = await import('./ui/app')
    await startApp(document.getElementById('app')!)
    bootEl.classList.add('done')
    setTimeout(() => bootEl.remove(), 500)
}

function signedOut(config: Config, err: ApiError | null): void {
    if (err && err.status !== 401) { status(err.status === 0 ? 'The Need for Slop server is not answering' : err.message); actions(retry()); return }
    if (config.devLogin && !inHub) {
        status('Local game: pick a driver name')
        const input = h<HTMLInputElement>('input', { value: 'Alice', maxlength: 24, 'aria-label': 'Driver name' })
        const start = () => {
            const u = new URL(location.href), name = input.value.trim() || 'Alice'
            u.searchParams.set('dev', name); params.set('dev', name)
            history.replaceState(null, '', u)
            void boot()
        }
        input.addEventListener('keydown', e => { if (e.key === 'Enter') start() })
        actions(input, h('button.btn.hot', { onclick: start }, 'Drive'))
        input.focus(); input.select()
        return
    }
    if (inHub) { status('Signing in with Polynux'); needLogin(); actions(retry()) }
    else { status('Taking you to Polynux to sign in'); actions(h('button.btn.hot', { onclick: needLogin }, 'Sign in with Polynux')); setTimeout(needLogin, 700) }
}

void boot()
