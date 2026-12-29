/**
 * React-Query hook that fetches the user's cashback balance via the
 * existing `/cache` endpoint.
 * Returns the raw query result. Callers derive eligible / pending fields
 * via `selectEligible` / `selectPending` so the projection logic lives
 * in one place.
 */
import { useQuery, UseQueryResult } from '@tanstack/react-query'
import { useRouteLoaderData } from 'react-router-dom'
import fetchCache from '../api/fetchCache'
import { useSignedIn } from '../api/request'
import { useWalletAddress } from './useWalletAddress'
import { useRequestIdentity } from './useRequestIdentity'
import { useResidencyCountry } from './useResidencyCountry'

type BalanceResponse = Awaited<ReturnType<typeof fetchCache>>

export const useBalance = (): UseQueryResult<BalanceResponse> => {
    const { platform, flowId } = useRouteLoaderData('root') as LoaderData
    const countryOfResidence = useResidencyCountry()
    const { walletAddress, kitUserId } = useWalletAddress()
    const { identity, isIdentified } = useRequestIdentity()

    return useQuery({
        // The coupons link in the answer pays in the asset of this country
        queryFn: () => fetchCache({ platform, flowId, ...identity, countryOfResidence }),
        // Keyed by whichever identity the balance belongs to; the kit's userId
        // arrives after mount, and the key must move with it.
        queryKey: ['balance', walletAddress, kitUserId],
        enabled: isIdentified,
        // Offline the request fails and says so, instead of waiting in silence;
        // the balance then loads by itself once the connection is back.
        networkMode: 'always',
        refetchOnReconnect: true,
    })
}

/**
 * Whether there is no balance to show because it could not load. Stays true
 * while it is tried again. Not for a signed-out user: they have no balance to
 * load, so they keep the first-visit view.
 */
export const useBalanceFailed = () => {
    const { data, errorUpdateCount } = useBalance()
    const signedOut = useSignedIn() === false
    return !data && errorUpdateCount > 0 && !signedOut
}

// The cache keeps a row at 0 for an asset the user has claimed all of, so the
// first row can be empty while a later one holds the balance.
const firstHeld = (tokens: Token[] | undefined) =>
    tokens?.find(token => token.tokenAmount > 0) ?? tokens?.[0]

/** First eligible (claimable) token with a balance, else the first, or `undefined`. */
export const selectEligible = (data: BalanceResponse | undefined) =>
    firstHeld(data?.data?.eligible)

/**
 * The claimable token to confirm a claim with. Waits when the balance is
 * reloading or its last load failed, so a user never confirms an amount that
 * has changed. `failed` when no fresh balance could be loaded.
 */
export const useFreshEligible = () => {
    const { data, fetchStatus, isError, refetch } = useBalance()

    return async (): Promise<{ eligible?: Token; failed: boolean }> => {
        if (fetchStatus === 'idle' && !isError) return { eligible: selectEligible(data), failed: false }
        // Joins the reload that is already running instead of starting another
        const fresh = await refetch({ cancelRefetch: false })
        return { eligible: selectEligible(fresh.data), failed: fresh.isError }
    }
}

/** First pending token with a balance, else the first, or `undefined`. */
export const selectPending = (data: BalanceResponse | undefined) =>
    firstHeld(data?.data?.totalPendings)

export interface MultiAsset {
    /** The symbols, comma separated, alphabetical so every card lists them alike */
    symbols: string
    /** The sum of the assets' dollar values */
    totalUsd: number
}

/**
 * Two or more assets with a balance: the cards then show the symbols and the
 * summed dollar value in place of one asset's amount. Undefined with one asset
 * or none, where the card shows that asset as before.
 */
const toMultiAsset = (tokens: Token[] | undefined): MultiAsset | undefined => {
    const held = (tokens ?? []).filter(token => token.tokenAmount > 0)
    if (held.length < 2) return undefined
    return {
        // The backend orders pending by purchase and claimable by symbol
        symbols: held.map(token => token.tokenSymbol).sort((a, b) => a.localeCompare(b)).join(', '),
        totalUsd: held.reduce((sum, token) => sum + (token.totalEstimatedUsd || 0), 0),
    }
}

/** The claimable assets, when there are two or more. */
export const selectEligibleAssets = (data: BalanceResponse | undefined) =>
    toMultiAsset(data?.data?.eligible)

/** The pending assets, when there are two or more. */
export const selectPendingAssets = (data: BalanceResponse | undefined) =>
    toMultiAsset(data?.data?.totalPendings)

/**
 * Aggregate "total earned" token (pending + claimable + claimed) from the
 * cache, or `undefined` if the backend doesn't provide it.
 */
export const selectTotalEarned = (data: BalanceResponse | undefined) =>
    data?.data?.totalEarned?.[0]

/**
 * Whether the user has no rewards and no history. Optimistically `true` until
 * /cache resolves, so onboarding shows first and is replaced once the backend
 * says the user already has activity. Also `true` after a failed load, so check
 * `useBalanceFailed` first.
 */
export const selectFirstTimeUser = (data: BalanceResponse | undefined) =>
    typeof data?.data?.firstTimeUser === 'boolean' ? data.data.firstTimeUser : true

/**
 * Whether this platform shows the "Pair wallet" button. The backend decides
 * per platform; hidden until /cache says otherwise.
 */
export const selectCanPairWallet = (data: BalanceResponse | undefined) =>
    data?.data?.canPairWallet === true
