/**
 * Logic hook for the MobileHome page. Owns the category/search/claim state,
 * the claim flow (initiate → SIGN_MESSAGE → submit) and the SESSION message
 * listener, and derives the autocomplete suggestions so the page .tsx is pure
 * UI (it only decides which filter-row variant to render).
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useRouteLoaderData } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { CategoriesItem } from '../../components/Categories/useCategories'
import { useCategories, selectCategories, selectSearchTerms } from './useCategories'
import { useRetailers, selectRetailers, selectRetailersMetadata } from '../../hooks/useRetailers'
import { useBalance, useFreshEligible, selectEligible } from '../../hooks/useBalance'
import { useWalletAddress } from '../../hooks/useWalletAddress'
import { usePortalView } from '../../hooks/usePortalView'
import { useClaimPreview } from '../../hooks/useDevPreview'
import { useListMessages } from '../../components/ListMessage/useListMessages'
import message from '../../utils/message'
import claimInitiate from '../../api/claim/initiate'
import claimSubmit from '../../api/claim/submit'
import { ClaimModalState } from '../../utils/claimFlow'

// Min chars before the autocomplete filters/shows — a single char matches
// too much to be useful.
const SEARCH_MIN_CHARS = 2

export const useHomePage = () => {
    const { t } = useTranslation()
    const { platform, userId, flowId, cryptoSymbols, noClaim, isHub, claimWithoutSignature } = useRouteLoaderData('root') as LoaderData
    const { walletAddress, walletName, walletEmoji, couponsIframeSrc, adoptCouponsIframeSrc } = useWalletAddress()
    const queryClient = useQueryClient()

    const [mode, setMode] = usePortalView()
    const [category, setCategory] = useState<CategoriesItem | null>(null)
    const [searchOpen, setSearchOpen] = useState(false)
    // Text currently typed in the input — drives the autocomplete dropdown only.
    const [searchTyping, setSearchTyping] = useState('')
    // Committed search value — drives the API filter and the chip display.
    const [searchChip, setSearchChip] = useState<string | null>(null)
    const [claimState, setClaimState] = useState<ClaimModalState | null>(null)
    const [pairOpen, setPairOpen] = useState(false)
    // Amount snapshotted when the claim goes in-flight so the success overlay
    // keeps showing it after the balance query refetches to 0.
    const [claimedDisplay, setClaimedDisplay] = useState('0.00')
    // The asset and amount the claim went in for. The submit and the result use
    // these, not the live balance: a refetch meanwhile can make the first asset
    // with a balance another one (or none, after the claim).
    const [claimed, setClaimed] = useState<{ symbol: string; amount: number } | null>(null)
    const claimedRef = useRef(claimed)
    claimedRef.current = claimed
    const [claimExplorerLink, setClaimExplorerLink] = useState<string | null>(null)
    const claimExplorerLinkRef = useRef(claimExplorerLink)
    useEffect(() => { claimExplorerLinkRef.current = claimExplorerLink }, [claimExplorerLink])
    // SIGNATURE is a broadcast, and the reply carries nothing tying it to the
    // request that asked for it. Without this gate the claim flow also answers
    // the signature the pairing flow asked for (usePairWallet gates its own the
    // same way) and submits a claim with it.
    const awaitingSignatureRef = useRef(false)
    const confirmingRef = useRef(false)
    // The confirmation being opened, until its balance is loaded or it is closed.
    const openingRef = useRef<object | null>(null)
    // Whether the started claim's dialog is still open.
    const claimOpenRef = useRef(false)
    const getFreshEligible = useFreshEligible()

    const { data: filters, isLoading: isLoadingCategories } = useCategories()
    const categories = selectCategories(filters)
    const searchTerms = selectSearchTerms(filters)
    const { data: balance } = useBalance()

    // /cache answers under the resolved identity (session or kit userId), so
    // its coupons URL carries the identity the token's one may lack.
    const balanceCouponsSrc = balance?.couponsIframeSrc
    useEffect(() => {
        adoptCouponsIframeSrc(balanceCouponsSrc)
    }, [balanceCouponsSrc, couponsIframeSrc, adoptCouponsIframeSrc])
    const eligible = selectEligible(balance)
    const liveCryptoSymbol = eligible?.tokenSymbol ?? cryptoSymbols?.[0] ?? ''
    const claimAmount = eligible?.tokenAmount ?? 0
    const minimumClaimThreshold = eligible?.minimumClaimThreshold ?? 0
    const liveClaimDisplay = eligible?.tokenAmountDisplay ?? '0.00'
    // Once claiming, freeze the displayed amount and asset (the balance drops
    // to 0 once the post-claim refetch lands, and another asset can come
    // first); the live value only drives confirm/minimum.
    const claimInFlight =
        claimState === 'processing' || claimState === 'success' || claimState === 'failure'
    const claimDisplay = claimInFlight ? claimedDisplay : liveClaimDisplay
    const currentCryptoSymbol = claimInFlight && claimed ? claimed.symbol : liveCryptoSymbol

    // Only the committed chip filters the API. The typed query
    // drives the autocomplete dropdown via local filtering of the already-
    // loaded retailer list — so typing "ali" instantly surfaces "AliExpress",
    // "Alibaba.com", etc. without a server round-trip.
    const trimmedTyping = searchTyping.trim()
    const search: ReactSelectOptionType | null = searchChip
        ? { value: searchChip, label: searchChip }
        : null

    const retailersQuery = useRetailers({ category, search })
    const {
        data: retailersData,
        isLoading: isLoadingRetailers,
        isFetchingNextPage,
        hasNextPage,
        fetchNextPage,
    } = retailersQuery
    const { listMessage, nextPageMessage } = useListMessages(retailersQuery, {
        text: search ? t('searchNoMatches') : t('searchNoResults', 'No results.'),
    })
    const retailers = selectRetailers(retailersData)
    const metadata = selectRetailersMetadata(retailersData)

    const needle = trimmedTyping.toLowerCase()
    const hasMinChars = trimmedTyping.length >= SEARCH_MIN_CHARS
    const suggestions = (searchOpen && hasMinChars)
        ? searchTerms
            .filter(t => {
                const l = t.toLowerCase()
                return l.startsWith(needle) || l.split(/\s+/).some(w => w.startsWith(needle))
            })
            .map(t => ({ id: t, name: t }))
        : []

    const showDropdown = searchOpen && hasMinChars
    const showNoResults =
        showDropdown && !isLoadingCategories && searchTerms.length > 0 && suggestions.length === 0

    const handleCloseSearch = () => {
        setSearchTyping('')
        setSearchOpen(false)
    }

    const handleSelectSuggestion = (name: string) => {
        setSearchChip(name)
        setSearchTyping('')
        setSearchOpen(false)
    }

    const handleClearSearchChip = () => {
        setSearchChip(null)
    }

    const claimPreview = useClaimPreview()
    const handleOpenClaim = () => {
        // Dev preview only enables the look; there is no balance to claim.
        if (claimPreview) return
        // The platform pays out itself (the backend refuses the claim too), so
        // the button explains that claiming is coming soon.
        if (noClaim) {
            setClaimState('comingSoon')
            return
        }
        // No wallet to sign with — show the install steps instead of the flow.
        // A hub user never has one, whatever the token's walletAddress says (an
        // email session carries a synthetic one); same rule as the desktop
        // ClaimContext.
        if (isHub || !walletAddress) {
            setClaimState('instructions')
            return
        }
        if (claimWithoutSignature) {
            openFreshConfirm()
            return
        }
        if (!eligible || claimAmount <= 0) return
        if (claimAmount < minimumClaimThreshold) {
            setClaimState('minimum')
            return
        }
        setClaimState('confirm')
    }

    // Opens the confirmation on a balance that is up to date. Used by Claim
    // when there is no wallet window (our confirmation is then the only place
    // the user sees the amount), and always by Try Again: the claim that
    // failed may have gone through after all.
    const openFreshConfirm = async () => {
        if (openingRef.current) return
        const opening = openingRef.current = {}
        const { eligible: token, failed } = await getFreshEligible()
        // Closed meanwhile: do not bring the dialog back.
        if (openingRef.current !== opening) return
        openingRef.current = null
        if (failed) return setClaimState('failure')
        // Nothing left to claim (it went through after all, or is in process).
        if (!token || token.tokenAmount <= 0) return handleCloseClaim()
        setClaimState(token.tokenAmount < token.minimumClaimThreshold ? 'minimum' : 'confirm')
    }

    const handleCloseClaim = () => {
        openingRef.current = null
        claimOpenRef.current = false
        awaitingSignatureRef.current = false
        setClaimState(null)
        setClaimExplorerLink(null)
    }

    /** Submits the claim snapshotted in `claimedRef` and shows its result. */
    const submitClaim = useCallback(async (approval: { message: string; signature?: string; key?: string }) => {
        const claiming = claimedRef.current
        if (isHub || !walletAddress || !claiming) {
            setClaimState('failure')
            return
        }

        // Left undefined when no answer came back.
        const submitted = await claimSubmit({
            walletAddress,
            targetWalletAddress: walletAddress,
            tokenSymbol: claiming.symbol,
            tokenAmount: claiming.amount,
            ...approval,
            platform,
            userId,
            flowId,
        }).catch(error => { console.error('Claim submit failed', error) })

        setClaimExplorerLink(submitted?.explorerLink ?? claimExplorerLinkRef.current)
        setClaimState(submitted?.ok ? 'success' : 'failure')
        // Also after a failure: the balance may have changed since it was
        // loaded, or the claim may have gone through with only the answer lost.
        queryClient.invalidateQueries({ queryKey: ['balance', walletAddress] })
    }, [flowId, isHub, platform, queryClient, userId, walletAddress])

    /** The claim was refused, or could not be reached, before it was sent. */
    const failBeforeSubmit = () => {
        // Closed meanwhile: with nothing signed there is no result to come back with.
        if (claimWithoutSignature || claimOpenRef.current) setClaimState('failure')
        // The balance may have changed since it was loaded.
        queryClient.invalidateQueries({ queryKey: ['balance', walletAddress] })
    }

    const startClaim = async () => {
        if (isHub || !walletAddress || !eligible) return
        claimOpenRef.current = true
        // Snapshot what is being claimed before the balance refetches.
        const claiming = { symbol: liveCryptoSymbol, amount: claimAmount }
        setClaimedDisplay(liveClaimDisplay)
        setClaimed(claiming)
        claimedRef.current = claiming
        setClaimState('processing')

        const initiated = await claimInitiate({
            platform,
            walletAddress,
            targetWalletAddress: walletAddress,
            tokenSymbol: claiming.symbol,
            tokenAmount: claiming.amount,
            userId,
            flowId,
        })

        setClaimExplorerLink(initiated?.explorerLink ?? null)

        if (!initiated?.messageToSign) {
            failBeforeSubmit()
            return
        }

        // The wallet cannot sign: the user's Confirm is all the claim needs.
        if (claimWithoutSignature) {
            await submitClaim({ message: initiated.messageToSign })
            return
        }

        // Armed only here, so the listener answers this request and no other.
        awaitingSignatureRef.current = true
        message({
            messageToSign: initiated.messageToSign,
            amount: claiming.amount,
            action: 'SIGN_MESSAGE',
            tokenSymbol: claiming.symbol,
        })
    }

    const handleConfirmClaim = async () => {
        // A ref: a fast second tap lands before the dialog leaves "confirm".
        if (confirmingRef.current) return
        confirmingRef.current = true
        try {
            await startClaim()
        } catch (error) {
            // Nothing else would end "processing".
            console.error('Claim failed', error)
            failBeforeSubmit()
        } finally {
            confirmingRef.current = false
        }
    }

    useEffect(() => {
        const handleMessage = async (event: MessageEvent) => {
            if (event.data?.to !== 'bringweb3' || event.origin === window.location.origin) return
            // Not ours: the pairing flow (or any other surface) asked for it.
            if (!awaitingSignatureRef.current) return

            if (event.data.action === 'ABORT_SIGN_MESSAGE') {
                awaitingSignatureRef.current = false
                setClaimState('confirm')
                return
            }

            if (event.data.action !== 'SIGNATURE') return
            awaitingSignatureRef.current = false
            const { signature, message, key } = event.data
            await submitClaim({ signature, message, ...(key && { key }) })
        }

        window.addEventListener('message', handleMessage)
        return () => window.removeEventListener('message', handleMessage)
    }, [submitClaim])

    return {
        // dashboard
        labels: { title: t('rewardsHub'), coupons: t('coupons') },
        mode,
        setMode,
        // coupons — the partner iframe replaces the offers list in this mode
        couponsIframeSrc,
        // filter row
        category,
        setCategory,
        searchOpen,
        setSearchOpen,
        searchTyping,
        setSearchTyping,
        searchChip,
        isSearching: Boolean(searchChip),
        suggestions,
        showDropdown,
        showNoResults,
        handleCloseSearch,
        handleSelectSuggestion,
        handleClearSearchChip,
        categories,
        isLoadingCategories,
        // cards
        retailers,
        metadata,
        isLoadingRetailers,
        isFetchingNextPage,
        hasNextPage,
        fetchNextPage,
        listMessage,
        nextPageMessage,
        // claim
        claimState,
        currentCryptoSymbol,
        claimDisplay,
        claimAmount,
        minimumClaimThreshold,
        totalEstimatedUsd: eligible?.totalEstimatedUsd ?? 0,
        walletAddress,
        walletName,
        walletEmoji,
        claimExplorerLink,
        handleOpenClaim,
        handleCloseClaim,
        handleConfirmClaim,
        handleTryAgain: openFreshConfirm,
        // pair wallet
        pairOpen,
        handleOpenPair: () => setPairOpen(true),
        handleClosePair: () => setPairOpen(false),
    }
}
