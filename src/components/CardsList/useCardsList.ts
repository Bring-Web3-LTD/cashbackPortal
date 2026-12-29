/**
 * Logic hook for the CardsList feature (mobile flow). Owns the infinite-scroll
 * observer, a head start on the general terms, the T&C modal flow (active retailer,
 * its terms, pre-fetched redirect URL) and the card/cancel/go-to-shop handlers
 * so the view stays pure UI. Platform-agnostic — desktop can adopt it later in
 * place of its per-card duplication.
 */
import { useEffect, useRef, useState } from 'react'
import { useRouteLoaderData } from 'react-router-dom'
import activate from '../../api/activate'
import { fetchSharedTerms } from '../../utils/fetchTerms'
import formatCashback from '../../utils/formatCashback'
import { useRetailerTerms } from '../../hooks/useRetailerTerms'
import { isCountryCode, setKitCountry } from '../../utils/kitCountry'
import { useRequestIdentity } from '../../hooks/useRequestIdentity'
import { useAnalytics } from '../../hooks/useAnalytics'
import type { RetailersMetadata } from '../../hooks/useRetailers'
import { useResidencyCountry } from '../../hooks/useResidencyCountry'
import type { ListMessageProps } from '../ListMessage/ListMessage'

export interface CardsListProps {
    retailers: Retailer[]
    metadata: RetailersMetadata | undefined
    isLoading: boolean
    isFetchingNextPage: boolean
    hasNextPage: boolean
    onFetchNextPage: () => void
    /** Why there are no cards to show, once that is known. */
    message: ListMessageProps | null
    /** Set when the next page could not load. */
    nextPageMessage: ListMessageProps | null
    /** The committed search that filters the list: cards show "name/section", and
     * a store opens on its results for the word. */
    search: string | null
}

export const useCardsList = ({
    retailers,
    metadata,
    isFetchingNextPage,
    hasNextPage,
    onFetchNextPage,
    nextPageMessage,
    search,
}: CardsListProps) => {
    const { platform, cryptoSymbols, flowId, isCab, extensionId, countryOfResidence, kitCountry } = useRouteLoaderData('root') as LoaderData
    const residencyCountry = useResidencyCountry()
    const { identity, isIdentified } = useRequestIdentity()
    const { sendAnalyticsEvent } = useAnalytics()

    const sentinelRef = useRef<HTMLDivElement>(null)

    // Modal state.
    const [activeRetailer, setActiveRetailer] = useState<Retailer | null>(null)
    const { terms: activeTerms, termsFailed, reloadTerms } = useRetailerTerms({
        enabled: activeRetailer !== null,
        url: activeRetailer && metadata ? `${metadata.retailerTermsBasePath}${activeRetailer.termsPath}` : undefined,
        topGeneralTermsUrl: metadata?.topGeneralTermsUrl,
        generalTermsUrl: metadata?.generalTermsUrl,
        cashback: activeRetailer
            ? formatCashback(activeRetailer.maxCashback, activeRetailer.cashbackSymbol, activeRetailer.cashbackCurrency)
            : '',
    })
    // Retailer redirect URL, pre-fetched via activate() when the modal opens.
    const [redirectLink, setRedirectLink] = useState('')
    const [linkFailed, setLinkFailed] = useState(false)
    // Bumped by "Try Again" to activate once more.
    const [linkAttempt, setLinkAttempt] = useState(0)
    // Connect prompt for a store tapped before the wallet was connected: the
    // store it was tapped for, and the one to open once the session lands
    // (set only when the user hits Connect, not when they dismiss it).
    const [loginOpen, setLoginOpen] = useState(false)
    const clickedRetailer = useRef<Retailer | null>(null)
    const [pendingRetailer, setPendingRetailer] = useState<Retailer | null>(null)

    // ── Infinite scroll ───────────────────────────────────────────────
    // Observe the sentinel against its own scroll container (.list) and start
    // fetching the next page a large margin (1500px ≈ ~20 cards) before the
    // bottom, so a new batch is ready well before the user scrolls to it.
    // After a failure only Try Again asks for the page: the sentinel is still in
    // view, so observing it would repeat the request without end.
    const nextPageFailed = nextPageMessage !== null
    useEffect(() => {
        const node = sentinelRef.current
        if (!node || !hasNextPage || nextPageFailed) return
        const observer = new IntersectionObserver(
            (entries) => {
                if (entries.some((e) => e.isIntersecting) && !isFetchingNextPage) {
                    onFetchNextPage()
                }
            },
            { root: node.parentElement, rootMargin: '1500px 0px' },
        )
        observer.observe(node)
        return () => observer.disconnect()
    }, [hasNextPage, nextPageFailed, isFetchingNextPage, onFetchNextPage, retailers.length])

    // ── Prefetch general + topGeneral terms ───────────────────────────
    // Only a head start: the modal loads them itself when this fails.
    useEffect(() => {
        for (const url of [metadata?.topGeneralTermsUrl, metadata?.generalTermsUrl]) {
            if (url) fetchSharedTerms(url).catch(() => {})
        }
    }, [metadata?.generalTermsUrl, metadata?.topGeneralTermsUrl])

    // Pre-activate on modal open to fetch the redirect URL so "Go to shop" can be a target="_blank" anchor.
    useEffect(() => {
        setRedirectLink('')
        setLinkFailed(false)
        if (!activeRetailer || !isIdentified) return

        let cancelled = false
        activate({
            platform,
            itemId: activeRetailer.id,
            flowId,
            tokenSymbol: cryptoSymbols[0],
            countryOfResidence: residencyCountry,
            ...(search ? { search } : {}),
            ...identity,
        })
            .then((res) => {
                if (!cancelled) setRedirectLink(res.url)
            })
            .catch((err) => {
                if (cancelled) return
                console.error('Failed to activate retailer', err)
                setLinkFailed(true)
            })

        return () => {
            cancelled = true
        }
    }, [activeRetailer, isIdentified, identity, platform, flowId, cryptoSymbols, residencyCountry, search, linkAttempt])

    // ── Handlers ──────────────────────────────────────────────────────
    /** Loads again only what failed: the store link, the terms, or both. */
    const retry = () => {
        if (linkFailed) setLinkAttempt((n) => n + 1)
        if (termsFailed) reloadTerms()
    }

    const openRetailer = (retailer: Retailer) => {
        sendAnalyticsEvent('retailer_open', {
            category: 'user_action',
            action: 'click',
            details: retailer.displayName,
            process: 'view_terms',
        })
        setActiveRetailer(retailer)
    }

    // A wallet platform with no wallet connected yet: without an address the
    // shop link can never be fetched, so ask to connect first and open the
    // store once the wrapper sends the session. The CAB keeps its own flow:
    // the sheet waits for the kit's userId.
    const handleCardClick = (retailer: Retailer) => {
        if (!isIdentified && !isCab) {
            clickedRetailer.current = retailer
            setLoginOpen(true)
            return
        }
        openRetailer(retailer)
    }

    useEffect(() => {
        if (!pendingRetailer || !isIdentified) return
        setPendingRetailer(null)
        openRetailer(pendingRetailer)
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [pendingRetailer, isIdentified])

    const handleCancel = () => {
        setActiveRetailer(null)
        setRedirectLink('')
    }

    // The anchor opens the new tab; here we only log analytics and close the modal.
    const handleGoToShop = () => {
        if (!activeRetailer) return
        sendAnalyticsEvent('retailer_shop', {
            category: 'user_action',
            action: 'click',
            details: activeRetailer.displayName,
        })
        // CAB: the first activation declares the country the portal showed.
        // The desktop flow sends it with PORTAL_ACTIVATE; this flow posts no
        // such message, so it hands the kit the country directly, and only
        // when the kit answered at load that it has none: a stored country is
        // the user's own and is never replaced from here. No answer is not
        // "none": then nothing is sent.
        if (isCab && kitCountry === 'none' && isCountryCode(countryOfResidence)) {
            void setKitCountry(extensionId, countryOfResidence, countryOfResidence)
        }
        setActiveRetailer(null)
        setRedirectLink('')
    }

    const activeIconPath = activeRetailer && metadata
        ? `${metadata.retailerIconBasePath}${activeRetailer.iconPath}${metadata.iconQueryParam}`
        : ''

    return {
        sentinelRef,
        activeRetailer,
        activeTerms,
        redirectLink,
        /** The store link or the terms could not load. */
        failed: linkFailed || termsFailed,
        retry,
        activeIconPath,
        handleCardClick,
        handleCancel,
        handleGoToShop,
        loginOpen,
        onConnect: () => setPendingRetailer(clickedRetailer.current),
        closeLogin: () => setLoginOpen(false),
    }
}
