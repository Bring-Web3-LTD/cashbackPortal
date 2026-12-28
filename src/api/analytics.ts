import { API_URL_PLATFORMS } from "../config"
import { apiFetch } from "./request"

interface Body {
    type: string
    platform: string
    userId?: string
    walletAddress?: string
    category?: string
    action?: string
    process?: string
    details?: unknown
    retailer?: string
    flowId: string
    timestamp?: number
}

const analytics = async (body: Body) => {
    body.timestamp = Date.now()

    // keepalive: a tap that opens a mobile app puts this page away before the request is done
    const res = await apiFetch(`${API_URL_PLATFORMS}analytics`, { method: 'POST', json: body, keepalive: true })
    const data = await res.json();
    return data;
}

export default analytics;
