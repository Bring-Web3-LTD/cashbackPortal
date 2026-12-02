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

type FaqResponse = Awaited<ReturnType<typeof fetchFaq>>

export const useFaq = (): UseQueryResult<FaqResponse> => {
    const { platform, userId, flowId, supportUrl, isCab, isHub, countryOfResidence } = useRouteLoaderData('root') as LoaderData
    const { walletAddress, kitUserId } = useWalletAddress()
    // Rewards platforms: the FAQ's asset entries follow the asset of the user's
    // country of residence, which the portal already has from its token (the
    // Hub's saved country, or the extension's). Wallet platforms have none.
    const faqCountry = ((isCab || isHub) && countryOfResidence) || undefined

    return useQuery({
        queryKey: ['faq', walletAddress, kitUserId, platform, faqCountry],
        queryFn: () => fetchFaq({ walletAddress: walletAddress ?? undefined, platform, userId: kitUserId ?? userId, flowId, supportUrl, countryOfResidence: faqCountry }),
    })
}
