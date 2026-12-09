/**
 * The user's country of residence, for the requests that use it (activate,
 * cache, faq). It came in the portal's token: the country saved on a Hub
 * user, or the one the extension stores on the CAB. Undefined on wallet
 * platforms, which have none, and when the token carries none.
 *
 * The backend uses it as given where it only changes what the user sees (the
 * FAQ). Where it decides what a Hub user earns, the backend checks the
 * country saved on the user instead; on the CAB this is the only copy.
 */
import { useRouteLoaderData } from 'react-router-dom'

export const useResidencyCountry = (): string | undefined => {
    const { isCab, isHub, countryOfResidence } = useRouteLoaderData('root') as LoaderData
    return ((isCab || isHub) && countryOfResidence) || undefined
}
