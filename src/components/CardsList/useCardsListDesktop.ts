/**
 * Logic hook for the desktop cards list. Loads the two shared terms documents
 * ahead of the first popup, decides when placeholders stand in, and remembers
 * the store to open once the wallet is connected — so the view is pure UI.
 *
 * Named for the surface because `useCardsList` is the mobile list's hook.
 */
import { useEffect, useState } from 'react'
import { fetchSharedTerms } from '../../utils/fetchTerms'
import { useRequestIdentity } from '../../hooks/useRequestIdentity'
import { useSkeletonPreview } from '../../hooks/useSkeletonPreview'
import { useWalletAddress } from '../../hooks/useWalletAddress'
import type { RetailerCardProps } from '../RetailerCard/RetailerCard'

interface Args {
    generalTermsUrl?: string
    topGeneralTermsUrl?: string
    loading: boolean
    hasMetadata: boolean
}

export const useCardsListDesktop = ({ generalTermsUrl, topGeneralTermsUrl, loading, hasMetadata }: Args) => {
    const skeletonPreview = useSkeletonPreview()
    const { walletAddress } = useWalletAddress()
    const { isIdentified } = useRequestIdentity()
    // The store to open once the wallet is connected. Kept here and not in its
    // card, which leaves the page when the list loads again for the wallet.
    const [pendingCard, setPendingCard] = useState<RetailerCardProps | null>(null)
    // The deal that opened by itself, and the wallet its link belongs to.
    const [resumed, setResumed] = useState<{ card: RetailerCardProps, walletAddress: string | null } | null>(null)

    // Only a head start: a popup loads them itself when this fails.
    useEffect(() => {
        for (const url of [topGeneralTermsUrl, generalTermsUrl]) {
            if (url) fetchSharedTerms(url).catch(() => {})
        }
    }, [generalTermsUrl, topGeneralTermsUrl])

    useEffect(() => {
        if (!pendingCard || !isIdentified) return
        setResumed({ card: pendingCard, walletAddress })
        setPendingCard(null)
    }, [pendingCard, isIdentified, walletAddress])

    // Another wallet, or none: the open deal would credit the first one.
    useEffect(() => {
        if (resumed && resumed.walletAddress !== walletAddress) setResumed(null)
    }, [resumed, walletAddress])

    // No metadata means no icon or terms paths, so the cards cannot render.
    return {
        showSkeleton: loading || skeletonPreview || !hasMetadata,
        /** Remembers the store to open after a connect; null drops it. */
        waitForWallet: (card: RetailerCardProps | null) => setPendingCard(card),
        /** The store whose deal opens by itself now. */
        resumedCard: resumed && resumed.walletAddress === walletAddress ? resumed.card : null,
        closeResumed: () => setResumed(null),
    }
}
