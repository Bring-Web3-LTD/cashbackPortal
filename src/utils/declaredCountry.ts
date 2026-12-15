// Declared country: the landing page's "I declare X is my country of residence"
// line sends the country it shows as `?residence=<alpha-2>` on its sign-up and
// login links. The standalone /check/portal passes it on as `declaredCountry`,
// and the backend saves it as a Hub user's country of residence on their first
// signed-in check (a user who already has one keeps theirs).
//
// Kept in sessionStorage like the campaign id, so it survives the sign-in
// screen and the reload that follows it. The URL wins over a stored value: a
// user who goes Back to the landing page, picks another country and signs in
// again sends the new pick. Cleared once a signed-in check has carried it, so it
// never reaches another account that signs up later in the same tab.
//
// Removed from the address bar on load, so a copied portal URL or a page view
// never carries someone's country. Not named `country`: outside prod the backend
// reads `country` in the query as an override of the detected country.
import { countryName } from './countryCodes'

const KEY = 'rh_declared_country'
const PARAM = 'residence'

// Only a listed country: two letters that are not one (UK, ZZ) are dropped
const readCode = (value: string | null): string | null => {
  const code = value?.trim().toUpperCase()
  return code && countryName(code) ? code : null
}

const load = (): string | null => {
  const fromUrl = readCode(new URLSearchParams(window.location.search).get(PARAM))
  try {
    if (fromUrl) sessionStorage.setItem(KEY, fromUrl)
    return fromUrl ?? readCode(sessionStorage.getItem(KEY))
  } catch {
    // Storage blocked: the pick holds for this page load only, so the
    // anonymous check carries it but the reload after sign-in does not
    return fromUrl
  }
}

export let declaredCountry = load()

// Always out of the address bar, whether or not it was stored: page views
// report the URL, and a reload must not bring the country back after it has
// been cleared
if (new URLSearchParams(window.location.search).has(PARAM)) {
  const url = new URL(window.location.href)
  url.searchParams.delete(PARAM)
  window.history.replaceState(window.history.state, '', url)
}

/** A signed-in check has carried it: the backend has saved it, or the user already had a country. */
export const clearDeclaredCountry = () => {
  declaredCountry = null
  try {
    sessionStorage.removeItem(KEY)
  } catch {
    // Storage blocked: nothing was stored
  }
}
