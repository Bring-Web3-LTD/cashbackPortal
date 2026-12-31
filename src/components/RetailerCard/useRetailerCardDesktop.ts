/**
 * Logic hook for the desktop retailer card. Owns the activation round-trip,
 * the terms, the two modals' state and the derived display strings — so the
 * view is pure UI.
 *
 * Named for the surface because `useRetailerCard` is the mobile card's hook.
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import { useRouteLoaderData } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import activate from '../../api/activate'
import formatCashback from '../../utils/formatCashback'
import { getInitials } from '../../utils/getInitials'
import { useRetailerTerms } from '../../hooks/useRetailerTerms'
import { useAnalytics } from '../../hooks/useAnalytics'
import { useWalletAddress } from '../../hooks/useWalletAddress'
import { useRequestIdentity } from '../../hooks/useRequestIdentity'
import { useResidencyCountry } from '../../hooks/useResidencyCountry'

const isBigCashback = (symbol: string, amount: number) => {
    switch (symbol) {
        case "%":
            return amount > 4
        case "$":
            return amount > 10
        default:
            return false
    }
}

/**
 * Long names are truncated to 20 + "..". A search hit shows "name/section"
 * where the section still fits three characters, otherwise the name alone.
 */
const buildOfferName = (
    label: string, section: string, isSearch: boolean,
) => {
    if (label.length > 22) return label.slice(0, 20) + '..'

    if (isSearch && section) {
        const full = `${label}/${section}`
        if (full.length <= 22) return full
        const availableForSection = 22 - label.length - 1 - 2 // 1 for "/", 2 for ".."
        if (availableForSection >= 3) return `${label}/${section.slice(0, availableForSection)}..`
        return label
    }

    if (isSearch) return label

    return section ? `/${section}` : label
}

interface Args {
    id: string
    name: string
    displayName: string
    section: string
    maxCashback: number
    cashbackSymbol: string
    cashbackCurrency: string
    termsUrl: string
    topGeneralTermsUrl: string
    generalTermsUrl: string
    search: ReactSelectOptionType | null
    isDemo: boolean
    /** True when the user hits "connect" for this store, so the list opens it
     *  once the wallet is there. False when the connect popup opens: that drops
     *  the store of an earlier one. */
    onWaitForWallet?: (waiting: boolean) => void
    /** Marks a card that exists only to open its deal after a connect. Called
     *  when that deal closes. */
    onResumedClose?: () => void
}

export const useRetailerCardDesktop = ({
    id, name, displayName, section, maxCashback, cashbackSymbol, cashbackCurrency,
    termsUrl, topGeneralTermsUrl, generalTermsUrl, search, isDemo,
    onWaitForWallet, onResumedClose,
}: Args) => {
    const { t } = useTranslation()
    const { platform, cryptoSymbols, flowId, isCab } = useRouteLoaderData('root') as LoaderData
    const countryOfResidence = useResidencyCountry()
    const { isTester, kitMissing } = useWalletAddress()
    const { identity, isIdentified } = useRequestIdentity()
    const { sendAnalyticsEvent } = useAnalytics()
    const [fallbackLogo, setFallbackLogo] = useState('')
    const [redirectLink, setRedirectLink] = useState('')
    const [linkFailed, setLinkFailed] = useState(false)
    // Numbers the activations, so the answer to one the user has closed or
    // replaced is dropped.
    const activation = useRef(0)
    const [popupData, setPopupData] = useState<{ iframeUrl?: string, token?: string, domain?: string }>({})
    const [modalState, setModalState] = useState('close')
    const [loginModalState, setLoginModalState] = useState('close')
    // Set when the user opens the card in the CAB before the kit has answered,
    // so the card can re-open itself once the identity lands. Set from the
    // start on a card the list renders to open its deal after a connect.
    const [reopenAfterConnect, setReopenAfterConnect] = useState(Boolean(onResumedClose))

    const label = displayName || name
    const cashback = useMemo(() => formatCashback(maxCashback, cashbackSymbol, cashbackCurrency), [cashbackCurrency, cashbackSymbol, maxCashback])
    const { terms, termsFailed, reloadTerms } = useRetailerTerms({
        enabled: modalState !== 'close', url: termsUrl, topGeneralTermsUrl, generalTermsUrl, cashback,
    })
    const isBig = useMemo(() => isBigCashback(cashbackSymbol, maxCashback), [cashbackSymbol, maxCashback])
    const offerName = useMemo(
        () => buildOfferName(label, section, Boolean(search)),
        [label, section, search],
    )
    // The card's accessible name. In full, because the printed name can be cut
    // short, or be the section alone with only the logo saying whose it is.
    const cardLabel = t(
        'retailerCardLabel',
        '{{name}}, up to {{cashback}} cashback',
        { name: section ? `${label} / ${section}` : label, cashback },
    )

    const activateDeal = async () => {
        if (!isIdentified) return

        const body: Parameters<typeof activate>[0] = {
            platform,
            itemId: id,
            flowId,
            tokenSymbol: cryptoSymbols[0],
            countryOfResidence,
            ...identity,
        }

        if (search?.value) body['search'] = search.value

        if (isTester && isDemo) body.isDemo = true

        const current = ++activation.current
        setLinkFailed(false)
        setRedirectLink('')
        try {
            const res = await activate(body)
            if (current !== activation.current) return
            setPopupData({
                iframeUrl: res.iframeUrl,
                token: res.token,
                domain: res.domain
            })
            setRedirectLink(res.url)
            setModalState('open')
        } catch (error) {
            if (current !== activation.current) return
            console.error('Failed to activate retailer', error)
            setLinkFailed(true)
        }
    }

    /** Loads again only what failed: the store link, the terms, or both. */
    const retry = () => {
        if (linkFailed) activateDeal()
        if (termsFailed) reloadTerms()
    }

    const handleClick = () => {
        if (!isIdentified) {
            // The CAB has no wallet to connect: open the card with its shop
            // button still loading, and activate once the kit's userId lands.
            // With no kit to answer, ask the user to install the extension.
            if (isCab && kitMissing) {
                setLoginModalState('open')
                return
            }
            if (isCab) {
                setModalState('loading')
                setReopenAfterConnect(true)
                return
            }
            onWaitForWallet?.(false)
            setLoginModalState('open')
            return
        }
        activateDeal()
        setModalState('loading')
        sendAnalyticsEvent('retailer_open', {
            category: 'user_action',
            action: 'click',
            details: label,
            process: 'activate'
        })
    }

    useEffect(() => {
        if (!reopenAfterConnect || !isIdentified) return
        setReopenAfterConnect(false)
        handleClick()
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [reopenAfterConnect, isIdentified])

    // CAB: the card was opened while the kit was still being asked, and the
    // kit never answered. Swap the loading card for the install popup.
    useEffect(() => {
        if (!isCab || !kitMissing || !reopenAfterConnect) return
        setReopenAfterConnect(false)
        setModalState('close')
        setLoginModalState('open')
    }, [isCab, kitMissing, reopenAfterConnect])

    // CAB: the kit answered after all while the install popup was up (a slow
    // extension start). The extension is there, so go on to the store card.
    useEffect(() => {
        if (!isCab || !isIdentified || loginModalState === 'close') return
        setLoginModalState('close')
        handleClick()
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isCab, isIdentified, loginModalState])

    return {
        label,
        cashback,
        offerName,
        cardLabel,
        isBig,
        fallbackLogo,
        useFallbackLogo: () => setFallbackLogo(getInitials(label)),
        handleClick,
        terms,
        redirectLink,
        /** The store link or the terms could not load. */
        failed: linkFailed || termsFailed,
        retry,
        popupData,
        modalOpen: modalState !== 'close',
        closeModal: () => {
            activation.current++
            setModalState('close')
            // Dismissing the card also drops a pending "reopen once identified"
            // (the CAB sets it on open while the kit has not answered yet).
            setReopenAfterConnect(false)
            sendAnalyticsEvent('popup_close', {
                category: 'user_action',
                action: 'click',
                details: 'Retailer',
            })
            onResumedClose?.()
        },
        loginOpen: loginModalState !== 'close',
        // The list opens the store, not this card: the card leaves the page
        // when the list loads again for the connected wallet.
        onConnect: () => onWaitForWallet?.(true),
        closeLogin: () => setLoginModalState('close'),
        installPrompt: isCab,
    }
}
