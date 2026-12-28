import { API_URL_PORTAL } from "../config"
import message from "../utils/message"
import { apiFetch } from "./request"

interface Body {
    token: string
    /** CAB only: the country of residence the extension stores. The answer's
     *  asset fields then follow it instead of the country the token was issued with. */
    countryOfResidence?: string
}

interface Response {
    status: number
    info: {
        isCountryAvailable: boolean
        /** The country the user's asset was picked by: the one they declared,
         *  or the detected one until they do. Null when neither is known. */
        countryOfResidence?: string | null
        platform: string
        cryptoSymbols: string[]
        cryptoTokens?: CryptoToken[]
        walletAddress: string | null
        userId: string | undefined
        isTester?: boolean
        autoclaim?: boolean
        /** How the platform pays out. On `noClaim` the platform pays its users
         *  outside the portal, so there is no claim action at all. */
        claimType?: 'manualClaim' | 'autoClaim' | 'noClaim' | null
        /** The platform's wallet cannot sign, so the user's Confirm submits the claim. */
        claimWithoutSignature?: boolean
        /** What the platform is and where the portal runs. `rewards` on
         *  `extension` is the CAB: no wallet, the extension kit's userId is
         *  the identity. */
        platformType?: 'integrated' | 'rewards' | null
        surface?: 'extension' | 'webpage' | null
        theme?: string
        terms?: boolean
        extensionId?: string
        // Optional wallet identity fields passed through from /check/portal
        // and embedded in the issued JWT. Surfaced in the Mobile Portal UI.
        walletEmoji?: string
        walletName?: string
        bringTou?: string
        privacy?: string
        // Dashboard state, resolved server side from the API key.
        isHub?: boolean
        couponsEnabled?: boolean
        firstTimeUser?: boolean
        /** Coupon partner iframe. Null when coupons are off or outside the US. */
        couponsIframeSrc?: string | null
        /** Where the claim guide sends a hub user to install the wallet. */
        chromeStoreUrl?: string
        /** Support site, picked by the backend from the wrapper's origin. */
        supportUrl?: string
        /** `email`: a verified email session issued this token and `walletAddress`
         *  is that identity, not a wallet to show. `wallet` (or absent) otherwise. */
        loginType?: 'email' | 'wallet'
        /** Set when the platform works only inside its own mobile app and the
         *  page is open outside it. */
        openInApp?: OpenInAppInfo | null
        /** Analytics only: the app the page is open in, for such a platform. */
        entrySource?: string | null
    }
}

// reportError false: a failure is the caller's to handle, the wrapper is not told.
// signal: aborts the request and the reading of its answer (a caller's timeout).
const fetchToken = async (body: Body, reportError = true, signal?: AbortSignal): Promise<Response> => {
    let status = 0
    try {
        // The body is the token alone; the backend reads the platform off it,
        // so a 401 here is not refreshed.
        const res = await apiFetch(`${API_URL_PORTAL}verify`, { method: "POST", json: body, signal })
        status = res.status
        const data = await res.json()

        if (!res.ok || data.status !== 200 || !data.info || !Object.keys(data.info).length) {
            throw Error('There was an error while loading the page')
        }

        // No wallet arrives as the string 'null', or as '' on a CAB token
        if (!data.info.walletAddress || data.info.walletAddress === 'null') {
            data.info.walletAddress = null
        }

        return data
    } catch (err) {
        if (reportError) message({ action: 'PORTAL_ERROR', type: 'VERIFY', status })
        throw err
    }
}

export default fetchToken