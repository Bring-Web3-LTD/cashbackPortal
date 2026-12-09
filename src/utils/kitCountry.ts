import { v4 } from 'uuid'
import { ENV } from '../config'

// CAB only: the user's country of residence lives in the extension's storage,
// the portal keeps none of it. The extension kit's content script runs in this
// very window; these two messages read the stored country and store the user's
// pick. The kit answers both with COUNTRY_OF_RESIDENCE (no country when none is
// stored yet), echoing the requestId so an answer is matched to its question.
//
// A kit released before the country of residence never answers. The read
// blocks the first render, so it gives up after a second (long enough for a
// sleeping extension worker to wake) and the portal goes on with the country
// its token carries.
const ASK_ATTEMPTS = 4
const ASK_INTERVAL_MS = 250
// A pick is stored once: re-posting it would store and report it again. The
// wait is long because the extension's worker may be asleep and has to wake,
// store the pick and answer: giving up early would tell the user a pick that
// was stored had failed.
const SET_TIMEOUT_MS = 8000

export const isCountryCode = (value: unknown): value is string =>
    typeof value === 'string' && /^[A-Z]{2}$/.test(value)

/** What the kit said. `answered` false: it did not answer in time, which says nothing about what it stores. */
export interface KitAnswer {
    answered: boolean
    country?: string
}

const exchange = (message: Record<string, unknown>, extensionId: string | null, attempts: number, intervalMs: number): Promise<KitAnswer> =>
    new Promise(resolve => {
        const requestId = v4()
        const post = () => window.postMessage({ from: 'bringweb3', extensionId, requestId, ...message }, window.location.origin)
        let posted = 1
        const done = (answer: KitAnswer) => {
            clearInterval(timer)
            window.removeEventListener('message', onAnswer)
            resolve(answer)
        }
        const timer = setInterval(() => {
            if (posted++ >= attempts) return done({ answered: false })
            post()
        }, intervalMs)
        const onAnswer = (event: MessageEvent) => {
            // Outside prod the dev wrapper may stand in for the kit, as for GET_USER_ID
            const fromKit = event.source === window && event.origin === window.location.origin
            const fromDevWrapper = ENV !== 'prod' && event.source === window.parent
            if (!fromKit && !fromDevWrapper) return
            const data = event.data
            if (!data || typeof data !== 'object' || data.to !== 'bringweb3' || data.action !== 'COUNTRY_OF_RESIDENCE') return
            // An answer to another question (an earlier one that came back late)
            if (data.requestId !== requestId) return
            done({ answered: true, country: isCountryCode(data.countryOfResidence) ? data.countryOfResidence : undefined })
        }
        window.addEventListener('message', onAnswer)
        post()
    })

/**
 * Ask the extension for the country it stores. Unlike getKitCountry this
 * tells "the kit answered and holds none" apart from "the kit did not answer":
 * only the first means there is no stored country.
 */
export const askKitCountry = (extensionId: string | null): Promise<KitAnswer> =>
    exchange({ action: 'GET_COUNTRY_OF_RESIDENCE' }, extensionId, ASK_ATTEMPTS, ASK_INTERVAL_MS)

/** The country of residence the extension stores, or undefined (none yet, or no answer). */
export const getKitCountry = (extensionId: string | null) =>
    askKitCountry(extensionId).then(answer => answer.country)

/**
 * Store the user's pick in the extension. `shownCountry` is the country the
 * portal showed before the pick. Resolves to the stored country, or undefined
 * when the extension did not answer.
 */
export const setKitCountry = (extensionId: string | null, countryOfResidence: string, shownCountry?: string | null) =>
    exchange({ action: 'SET_COUNTRY_OF_RESIDENCE', countryOfResidence, shownCountry }, extensionId, 1, SET_TIMEOUT_MS)
        .then(answer => answer.country)
