import { API_URL_AUTH } from '../config'
import { apiFetch } from './request'

// Ends the email session: the backend clears both HttpOnly cookies and revokes
// the refresh token. Throws when it did not, and the user is still signed in.
const logOut = async (platform: string): Promise<void> => {
    const res = await apiFetch(`${API_URL_AUTH}session/logout`, { method: 'POST', json: { platform } })
    if (!res.ok) throw Error(`logout ${res.status}`)
}

export default logOut
