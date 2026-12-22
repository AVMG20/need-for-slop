// One WebSocket per page (/ws, session cookie auth). OWNER: ui. The race engine uses it during MP races.
export type Msg = { t: string, [k: string]: unknown }
type Handler = (msg: Msg) => void

export interface GameSocket {
    send(msg: Msg): void
    /** Subscribe to a message type ('*' for all). Returns an unsubscribe function. */
    on(type: string, handler: Handler): () => void
    /** Estimated server clock offset: serverNow ≈ Date.now() + offset. */
    readonly clockOffset: number
    readonly connected: boolean
}

/** The browser implementation: auto-reconnect with backoff, ping/pong clock offset. Internal events: '_open', '_close'. */
export class WsSocket implements GameSocket {
    private ws: WebSocket | null = null
    private handlers = new Map<string, Set<Handler>>()
    private queue: Msg[] = []
    private attempt = 0
    private reconnectTimer: ReturnType<typeof setTimeout> | undefined
    private pingTimer: ReturnType<typeof setInterval> | undefined
    private samples: { rtt: number, offset: number }[] = []
    private closedByUser = false
    clockOffset = 0
    connected = false

    constructor(private url = `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`) {}

    connect(): void {
        this.closedByUser = false
        if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) return
        let ws: WebSocket
        try { ws = new WebSocket(this.url) } catch { this.scheduleReconnect(); return }
        this.ws = ws
        ws.onopen = () => {
            this.connected = true
            this.attempt = 0
            // Burst of pings for a quick clock estimate, then a slow keep-alive.
            for (let i = 0; i < 5; i++) setTimeout(() => this.ping(), i * 250)
            clearInterval(this.pingTimer)
            this.pingTimer = setInterval(() => this.ping(), 5000)
            const q = this.queue.splice(0)
            q.forEach(m => this.send(m))
            this.emit({ t: '_open' })
        }
        ws.onmessage = ev => {
            let msg: Msg
            try { msg = JSON.parse(typeof ev.data === 'string' ? ev.data : '') } catch { return }
            if (!msg || typeof msg.t !== 'string') return
            if (msg.t === 'pong') this.onPong(msg)
            this.emit(msg)
        }
        ws.onclose = () => {
            const was = this.connected
            this.connected = false
            this.ws = null
            clearInterval(this.pingTimer)
            if (was) this.emit({ t: '_close' })
            if (!this.closedByUser) this.scheduleReconnect()
        }
        ws.onerror = () => { /* onclose follows */ }
    }

    close(): void {
        this.closedByUser = true
        clearTimeout(this.reconnectTimer)
        clearInterval(this.pingTimer)
        this.ws?.close()
    }

    send(msg: Msg): void {
        if (this.ws && this.ws.readyState === WebSocket.OPEN) {
            this.ws.send(JSON.stringify(msg))
        } else if (msg.t.startsWith('lobby.') || msg.t === 'finish') {
            // Meaningful actions survive a short reconnect; high-rate race state is dropped.
            this.queue.push(msg)
            if (this.queue.length > 20) this.queue.shift()
        }
    }

    on(type: string, handler: Handler): () => void {
        let set = this.handlers.get(type)
        if (!set) this.handlers.set(type, set = new Set())
        set.add(handler)
        return () => { set!.delete(handler) }
    }

    private emit(msg: Msg): void {
        const call = (set?: Set<Handler>) => set?.forEach(h => { try { h(msg) } catch (e) { console.error(e) } })
        call(this.handlers.get(msg.t))
        if (!msg.t.startsWith('_')) call(this.handlers.get('*'))
    }

    private ping(): void { if (this.connected) this.send({ t: 'ping', c: Date.now() }) }

    private onPong(msg: Msg): void {
        const c = Number(msg.c), s = Number(msg.s), now = Date.now()
        if (!isFinite(c) || !isFinite(s)) return
        const rtt = now - c
        this.samples.push({ rtt, offset: s + rtt / 2 - now })
        if (this.samples.length > 12) this.samples.shift()
        // Trust the lowest-latency third of the samples (least queueing noise).
        const best = [...this.samples].sort((a, b) => a.rtt - b.rtt).slice(0, Math.max(1, Math.ceil(this.samples.length / 3)))
        this.clockOffset = best.reduce((a, b) => a + b.offset, 0) / best.length
    }

    private scheduleReconnect(): void {
        clearTimeout(this.reconnectTimer)
        const base = Math.min(10000, 500 * Math.pow(2, this.attempt++))
        this.reconnectTimer = setTimeout(() => this.connect(), base * (0.7 + Math.random() * 0.6))
    }
}

/** What the menus need on top of the race: opening and closing it. */
export interface AppSocket extends GameSocket {
    connect(): void
    close(): void
}
