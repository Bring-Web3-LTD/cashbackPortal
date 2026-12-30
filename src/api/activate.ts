import { API_URL_PLATFORMS } from "../config"
import { apiFetch } from "./request"

// A hub user sends neither `walletAddress` nor `userId`: the backend then
// credits the session's email identity, and a `userId` in the body would
// override that server-side.
interface Body extends BackendRequestBody {
    itemId: string
    tokenSymbol: string
    search?: string
    platform: string
    isDemo?: boolean
    /** Rewards platforms: the user's country of residence (useResidencyCountry) */
    countryOfResidence?: string
}

interface Response {
    url: string
    cashbackInfoUrl: string | null
    iframeUrl: string
    token: string
    domain: string
    /** For the extension kit, passed on as they are with PORTAL_ACTIVATE */
    followups?: unknown[]
}

const TIMEOUT_MS = 30_000

/**
 * Rejects when there is no store link to give, whatever the reason. Never
 * repeated by itself: every activation counts, also one whose answer got lost.
 */
const activate = async (body: Body): Promise<Response> => {
    const signal = AbortSignal.timeout(TIMEOUT_MS)
    // The signal stops the request itself. The race also ends the wait for a
    // session refresh, which other calls share and so is not aborted.
    const timedOut = new Promise<never>((_, reject) => {
        signal.addEventListener('abort', () => reject(signal.reason), { once: true })
    })
    const res = await Promise.race([
        apiFetch(`${API_URL_PLATFORMS}activate`, { method: "POST", json: body, signal }),
        timedOut,
    ])
    if (!res.ok) throw new Error(`Request failed: ${res.status}`)
    const data = await res.json()
    if (!data?.url) throw new Error('No store link in the answer')
    return data
}

export default activate
