/**
 * React-Query hook for the `/faq` endpoint.
 *
 * Mirrors the desktop FAQ cache key (`['faq', walletAddress, platform]`) so
 * the mobile and desktop surfaces share the same Tanstack cache entry. The
 * hook only deals with data; the MobileFaq page is responsible for rendering.
 */
import { useQuery, type UseQueryResult } from '@tanstack/react-query'
import { useRouteLoaderData } from 'react-router-dom'
import fetchFaq from '../../api/fetchFaq'
import { useWalletAddress } from '../../hooks/useWalletAddress'
import { useResidencyCountry } from '../../hooks/useResidencyCountry'

type FaqResponse = Awaited<ReturnType<typeof fetchFaq>>

export const useFaq = (): UseQueryResult<FaqResponse> => {
    const { platform, userId, flowId, supportUrl } = useRouteLoaderData('root') as LoaderData
    const { walletAddress, kitUserId } = useWalletAddress()
    // The FAQ's asset entries follow the asset of the user's country of residence
    const faqCountry = useResidencyCountry()

    return useQuery({
        queryKey: ['faq', walletAddress, kitUserId, platform, faqCountry],
        queryFn: () => fetchFaq({ walletAddress: walletAddress ?? undefined, platform, userId: kitUserId ?? userId, flowId, supportUrl, countryOfResidence: faqCountry }),
    })
}
