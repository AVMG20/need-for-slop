// Revving in the workshop: the race's own engine sound, revs that climb and fall, bangs on the overrun.
import type { BodyType } from '../../shared/types'
import { BANDS, engineLoop, engineOf, ENGINES, EngineVoice } from '../../race/audio/engine'
import { clamp } from '../dom'
import { sfx, uiAudio } from '../sfx'

export class Rev {
    /** 0..1 of the redline; 0 = engine off */
    rpm01 = 0
    /** set to 1 when the exhaust bangs; whoever draws it lowers it */
    bang = 0
    private voice: EngineVoice | null = null
    private type = ''
    private rpm = 0
    private held = false
    private off = 0
    private pops = 0
    private popAt = 0
    private warm = 0

    /** Prepare the sound a bit at a time, so the first rev does not stutter. */
    prepare(body: BodyType): void {
        const type = engineOf(body)
        if (type === this.type) return
        this.stop(); this.type = type
        const job = ++this.warm
        BANDS.forEach((_, i) => [true, false].forEach((load, k) => setTimeout(() => { if (job === this.warm) engineLoop(type, i, load) }, 500 + (i * 2 + k) * 90)))
    }
    hold(on: boolean): void {
        if (on === this.held || !this.type) return
        this.held = on
        if (on) {
            const a = uiAudio()
            if (a && !this.voice) this.voice = new EngineVoice(a.ctx, a.out, this.type, true)
            if (!this.rpm) this.rpm = 700
            this.pops = 0
        } else if (this.rpm01 > .55) { this.pops = 1 + Math.floor(Math.random() * 3 * ENGINES[this.type].pops + .4); this.popAt = .1 }
    }
    update(dt: number): boolean {
        if (!this.rpm) return false
        const e = ENGINES[this.type], idle = 950
        if (this.held) { this.rpm += (e.redline * 1.04 - this.rpm * .55) * dt * 2.6; this.off = 0 } else { this.rpm += (idle - this.rpm) * (1 - Math.exp(-dt * 2.1)); this.off += dt }
        const limiter = this.held && this.rpm >= e.redline
        if (limiter) this.rpm = e.redline - 260 * Math.random()
        this.rpm01 = clamp(this.rpm / e.redline, 0, 1)
        const fade = clamp(1.6 - this.off * .55, 0, 1)
        this.voice?.update({ rpm: this.rpm, rpm01: this.rpm01, throttle: this.held ? 1 : 0, boost: this.held ? this.rpm01 : 0, shifting: false, limiter, nitro: false }, .9 * fade, 1, dt)
        if (this.pops && (this.popAt -= dt) < 0) { this.pops--; this.popAt = .09 + Math.random() * .16; this.bang = 1; sfx.bang() }
        if (limiter && Math.random() < dt * 5) this.bang = 1
        if (this.off > 3) this.stop()
        return true
    }
    stop(): void {
        this.held = false
        if (this.voice) { const v = this.voice; v.mute(); setTimeout(() => v.dispose(), 250) }
        this.voice = null
        this.rpm = this.rpm01 = this.pops = this.off = 0
    }
}
