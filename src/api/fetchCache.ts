import { API_URL_PLATFORMS } from "../config"
import { apiFetch, setSignedIn } from "./request"

interface Body extends BackendRequestBody {
    type?: "default" | "aggregated"
    platform: string
    /** Rewards platforms: the user's country of residence (useResidencyCountry) */
    countryOfResidence?: string
}

interface Data {
    eligible: Token[]
    totalPendings: Token[]
    totalEarned?: Token[]
    movements: Movements
    /** No rewards and no history at all. Absent until the call resolves. */
    firstTimeUser?: boolean
    /** Backend per-platform switch for the "Pair wallet" button. Absent = hidden. */
    canPairWallet?: boolean
}

interface Response {
    tokenIconBasePath: string
    retailerIconBasePath: string
    data: Data
    /** Coupons iframe URL carrying the identity this balance belongs to. */
    couponsIframeSrc?: string | null
}

const fetchCache = async (body: Body): Promise<Response> => {
    body.type = "aggregated"

    const res = await apiFetch(`${API_URL_PLATFORMS}cache`, { method: "POST", json: body })

    // Without a wallet the backend answers from the session cookie: a 400
    // ("Missing walletAddress") means it found none, a 200 means it did.
    if (!body.walletAddress && (res.ok || res.status === 400)) setSignedIn(res.ok)

    // An error body has none of the balance fields; returned as data it would
    // render as an empty, first-time account. Let the query fail instead.
    if (!res.ok) throw new Error(`cache ${res.status}`)

    const data = await res.json()
    return data
}

export default fetchCache
