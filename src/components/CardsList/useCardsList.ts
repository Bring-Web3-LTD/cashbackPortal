/**
 * Logic hook for the CardsList feature (mobile flow). Owns the infinite-scroll
 * observer, the cached general/top terms, the T&C modal flow (active retailer,
 * its terms, pre-fetched redirect URL) and the card/cancel/go-to-shop handlers
 * so the view stays pure UI. Platform-agnostic — desktop can adopt it later in
 * place of its per-card duplication.
 */
import { useEffect, useRef, useState } from 'react'
import { useRouteLoaderData } from 'react-router-dom'
import activate from '../../api/activate'
import fetchTerms from '../../utils/fetchTerms'
import formatCashback from '../../utils/formatCashback'
import injectCashback from '../../utils/injectCashback'
import { injectSupportUrl } from '../../utils/supportUrl'
import { isCountryCode, setKitCountry } from '../../utils/kitCountry'
import { useRequestIdentity } from '../../hooks/useRequestIdentity'
import { useAnalytics } from '../../hooks/useAnalytics'
import type { RetailersMetadata } from '../../hooks/useRetailers'
import { useResidencyCountry } from '../../hooks/useResidencyCountry'

export interface CardsListProps {
    retailers: Retailer[]
    metadata: RetailersMetadata | undefined
    isLoading: boolean
    isFetchingNextPage: boolean
    hasNextPage: boolean
    onFetchNextPage: () => void
    /** True while a committed search filters the list — cards show "name/section". */
    isSearching?: boolean
}

export const useCardsList = ({
    retailers,
    metadata,
    isFetchingNextPage,
    hasNextPage,
    onFetchNextPage,
}: CardsListProps) => {
    const { platform, cryptoSymbols, flowId, supportUrl, isCab, extensionId, countryOfResidence, kitCountry } = useRouteLoaderData('root') as LoaderData
    const residencyCountry = useResidencyCountry()
    const { identity, isIdentified } = useRequestIdentity()
    const { sendAnalyticsEvent } = useAnalytics()

    const sentinelRef = useRef<HTMLDivElement>(null)

    // Cached general + topGeneral terms. Fetched once per metadata change so
    // each retailer modal only has to fetch its own retailer-specific terms.
    const [generalTerms, setGeneralTerms] = useState('')
    const [topGeneralTerms, setTopGeneralTerms] = useState('')

    // Modal state.
    const [activeRetailer, setActiveRetailer] = useState<Retailer | null>(null)
    const [activeTerms, setActiveTerms] = useState('')
    // Retailer redirect URL, pre-fetched via activate() when the modal opens.
    const [redirectLink, setRedirectLink] = useState('')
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
    useEffect(() => {
        const node = sentinelRef.current
        if (!node || !hasNextPage) return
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
    }, [hasNextPage, isFetchingNextPage, onFetchNextPage, retailers.length])

    // ── Prefetch general + topGeneral terms ───────────────────────────
    useEffect(() => {
        if (!metadata?.generalTermsUrl || !metadata?.topGeneralTermsUrl) return
        if (generalTerms && topGeneralTerms) return

        const controller = new AbortController()
        Promise.all([
            fetchTerms(metadata.topGeneralTermsUrl),
            fetchTerms(metadata.generalTermsUrl),
        ])
            .then(([top, general]) => {
                if (controller.signal.aborted) return
                setTopGeneralTerms(top)
                setGeneralTerms(general)
            })
            .catch((err) => {
                if (!controller.signal.aborted) console.error('Failed to fetch general terms', err)
            })
        return () => controller.abort()
    }, [metadata?.generalTermsUrl, metadata?.topGeneralTermsUrl, generalTerms, topGeneralTerms])

    // ── Fetch retailer-specific terms whenever a modal opens ──────────
    useEffect(() => {
        if (!activeRetailer || !metadata?.retailerTermsBasePath) return

        const controller = new AbortController()
        const termsUrl = `${metadata.retailerTermsBasePath}${activeRetailer.termsPath}`
        const campaignUrl = activeRetailer.campaignPath
            ? `${metadata.retailerTermsBasePath}${activeRetailer.campaignPath}`
            : undefined

        const fetches = [fetchTerms(termsUrl)]
        if (campaignUrl) fetches.push(fetchTerms(campaignUrl))

        Promise.all(fetches)
            .then(([retailerTerms, campaignTerms]) => {
                if (controller.signal.aborted) return
                const cashback = formatCashback(activeRetailer.maxCashback, activeRetailer.cashbackSymbol, activeRetailer.cashbackCurrency)
                setActiveTerms(injectSupportUrl(injectCashback(campaignTerms || topGeneralTerms + retailerTerms + generalTerms, cashback), supportUrl))
            })
            .catch((err) => {
                if (!controller.signal.aborted) console.error('Failed to fetch retailer terms', err)
            })

        return () => controller.abort()
    }, [activeRetailer, metadata?.retailerTermsBasePath, topGeneralTerms, generalTerms, supportUrl])

    // Pre-activate on modal open to fetch the redirect URL so "Go to shop" can be a target="_blank" anchor.
    useEffect(() => {
        setRedirectLink('')
        if (!activeRetailer || !isIdentified) return

        let cancelled = false
        activate({
            platform,
            itemId: activeRetailer.id,
            flowId,
            tokenSymbol: cryptoSymbols[0],
            countryOfResidence: residencyCountry,
            ...identity,
        })
            .then((res) => {
                if (!cancelled && res?.url) setRedirectLink(res.url)
            })
            .catch((err) => {
                if (!cancelled) console.error('Failed to activate retailer', err)
            })

        return () => {
            cancelled = true
        }
    }, [activeRetailer, isIdentified, identity, platform, flowId, cryptoSymbols, residencyCountry])

    // ── Handlers ──────────────────────────────────────────────────────
    const openRetailer = (retailer: Retailer) => {
        sendAnalyticsEvent('retailer_open', {
            category: 'user_action',
            action: 'click',
            details: retailer.displayName,
            process: 'view_terms',
        })
        setActiveTerms('')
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
        setActiveTerms('')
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
        setActiveTerms('')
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
        activeIconPath,
        handleCardClick,
        handleCancel,
        handleGoToShop,
        loginOpen,
        onConnect: () => setPendingRetailer(clickedRetailer.current),
        closeLogin: () => setLoginOpen(false),
    }
}
