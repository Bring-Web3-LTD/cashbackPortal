/**
 * Logic hook for the desktop cards list. Loads the two shared terms documents
 * ahead of the first popup and decides when placeholders stand in — so the
 * view is pure UI.
 *
 * Named for the surface because `useCardsList` is the mobile list's hook.
 */
import { useEffect } from 'react'
import { fetchSharedTerms } from '../../utils/fetchTerms'
import { useSkeletonPreview } from '../../hooks/useSkeletonPreview'

interface Args {
    generalTermsUrl?: string
    topGeneralTermsUrl?: string
    loading: boolean
    hasMetadata: boolean
}

export const useCardsListDesktop = ({ generalTermsUrl, topGeneralTermsUrl, loading, hasMetadata }: Args) => {
    const skeletonPreview = useSkeletonPreview()

    // Only a head start: a popup loads them itself when this fails.
    useEffect(() => {
        for (const url of [topGeneralTermsUrl, generalTermsUrl]) {
            if (url) fetchSharedTerms(url).catch(() => {})
        }
    }, [generalTermsUrl, topGeneralTermsUrl])

    // No metadata means no icon or terms paths, so the cards cannot render.
    return { showSkeleton: loading || skeletonPreview || !hasMetadata }
}
