import { useEffect, useState } from 'react'

/** Seconds the user waits after a code is sent before "Resend code" unlocks. */
const RESEND_COOLDOWN = 60

/**
 * Countdown to the next allowed "Resend code". Counts against the clock rather
 * than ticks: timers stop while the user is away in the mail app, and the wait
 * must not start over from where they left it.
 */
export const useResendCooldown = () => {
    const [until, setUntil] = useState(0)
    const [now, setNow] = useState(0)
    const resendIn = Math.max(0, Math.ceil((until - now) / 1000))

    useEffect(() => {
        if (now >= until) return
        const timer = setTimeout(() => {
            const current = Date.now()
            // The device clock was set back: move the end with it, or the
            // button would stay locked for as long as the clock moved.
            if (current < now) setUntil(until - (now - current))
            setNow(current)
        }, 1000)
        return () => clearTimeout(timer)
    }, [now, until])

    return {
        /** Whole seconds left, 0 when a resend is allowed. */
        resendIn,
        /** The same as m:ss, for the button. */
        resendClock: `${Math.floor(resendIn / 60)}:${String(resendIn % 60).padStart(2, '0')}`,
        startCooldown: () => {
            const sentAt = Date.now()
            setNow(sentAt)
            setUntil(sentAt + RESEND_COOLDOWN * 1000)
        },
    }
}
