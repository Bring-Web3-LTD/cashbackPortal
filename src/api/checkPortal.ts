import { API_URL_PLATFORMS, STANDALONE_API_KEY } from "../config"
import { refreshSession } from "./request"
import { campaignId } from "../utils/campaignId"
import { declaredCountry } from "../utils/declaredCountry"

// Standalone mode only: the session token a wrapper would otherwise have put on
// the iframe URL. The portal key decides the platform (and isHub).
const checkPortal = async (flowId: string | null): Promise<{ token: string, email?: string }> => {
    // Without a key API Gateway 403s with no CORS headers, which the browser
    // only reports as "Failed to fetch"
    if (!STANDALONE_API_KEY) throw Error('Standalone mode needs VITE_STANDALONE_API_KEY')
    const send = () => fetch(`${API_URL_PLATFORMS}check/portal`, {
        method: "POST",
        // The session lives in HttpOnly cookies: send them, so a signed-in user
        // gets the JWT of their email identity rather than an anonymous one
        credentials: "include",
        headers: {
            "x-api-key": STANDALONE_API_KEY,
            "Content-Type": "application/json",
        },
        // campaignId: a preview campaign (a partner review link) skips the
        // platform's deactivated geos (TODO#802)
        // declaredCountry: the country picked on the landing page, saved as a
        // Hub user's country of residence on their first signed-in check
        body: JSON.stringify({
            flowId: flowId || undefined,
            campaignId: campaignId || undefined,
            declaredCountry: declaredCountry || undefined,
        })
    })
    let res = await send()
    // 401: the ID cookie's token expired (hourly) while the cookie itself lives
    // on. Refresh it and ask again. A refresh that answers 401 clears both
    // cookies, so the second call comes back anonymous and the sign-in shows.
    if (res.status === 401 && await refreshSession()) res = await send()
    const data = await res.json()
    if (!res.ok || typeof data.token !== 'string') throw Error('There was an error while loading the page')
    // email: the signed-in user's own, next to the token and never inside it
    return { token: data.token, email: data.email }
}

export default checkPortal
