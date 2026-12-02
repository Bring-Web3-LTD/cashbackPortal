import { ENV } from '../config'

// CAB only: the user's country of residence lives in the extension's storage,
// the portal keeps none of it. The extension kit's content script runs in this
// very window; these two messages read the stored country and store the user's
// pick. The kit answers both with COUNTRY_OF_RESIDENCE (no country when none is
// stored yet). A kit released before the country of residence never answers, so
// the wait is short and the portal goes on with the country its token carries.
const ASK_ATTEMPTS = 3
const ASK_INTERVAL_MS = 150

export const isCountryCode = (value: unknown): value is string =>
    typeof value === 'string' && /^[A-Z]{2}$/.test(value)

const exchange = (message: Record<string, unknown>, extensionId: string | null): Promise<string | undefined> =>
    new Promise(resolve => {
        const post = () => window.postMessage({ from: 'bringweb3', extensionId, ...message }, window.location.origin)
        let attempts = 1
        const done = (country?: string) => {
            clearInterval(timer)
            window.removeEventListener('message', onAnswer)
            resolve(country)
        }
        const timer = setInterval(() => {
            if (attempts++ >= ASK_ATTEMPTS) return done()
            post()
        }, ASK_INTERVAL_MS)
        const onAnswer = (event: MessageEvent) => {
            // Outside prod the dev wrapper may stand in for the kit, as for GET_USER_ID
            const fromKit = event.source === window && event.origin === window.location.origin
            const fromDevWrapper = ENV !== 'prod' && event.source === window.parent
            if (!fromKit && !fromDevWrapper) return
            const data = event.data
            if (!data || typeof data !== 'object' || data.to !== 'bringweb3' || data.action !== 'COUNTRY_OF_RESIDENCE') return
            done(isCountryCode(data.countryOfResidence) ? data.countryOfResidence : undefined)
        }
        window.addEventListener('message', onAnswer)
        post()
    })

/** The country of residence the extension stores, or undefined (none yet, or no answer). */
export const getKitCountry = (extensionId: string | null) =>
    exchange({ action: 'GET_COUNTRY_OF_RESIDENCE' }, extensionId)

/**
 * Store the user's pick in the extension. `shownCountry` is the country the
 * portal showed before the pick. Resolves to the stored country, or undefined
 * when the extension did not answer.
 */
export const setKitCountry = (extensionId: string | null, countryOfResidence: string, shownCountry?: string | null) =>
    exchange({ action: 'SET_COUNTRY_OF_RESIDENCE', countryOfResidence, shownCountry }, extensionId)
