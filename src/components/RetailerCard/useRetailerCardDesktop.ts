/**
 * Logic hook for the desktop retailer card. Owns the activation round-trip,
 * the terms fetch, the two modals' state and the derived display strings —
 * so the view is pure UI.
 *
 * Named for the surface because `useRetailerCard` is the mobile card's hook.
 */
import { useEffect, useMemo, useState } from 'react'
import { useRouteLoaderData } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import activate from '../../api/activate'
import fetchTerms from '../../utils/fetchTerms'
import formatCashback from '../../utils/formatCashback'
import injectCashback from '../../utils/injectCashback'
import { injectSupportUrl } from '../../utils/supportUrl'
import { getInitials } from '../../utils/getInitials'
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
    campaignId?: number
    termsUrl: string
    campaignUrl?: string
    topGeneralTerms: string
    generalTerms: string
    search: ReactSelectOptionType | null
    isDemo: boolean
}

export const useRetailerCardDesktop = ({
    id, name, displayName, section, maxCashback, cashbackSymbol, cashbackCurrency,
    campaignId, termsUrl, campaignUrl, topGeneralTerms, generalTerms, search, isDemo,
}: Args) => {
    const { t } = useTranslation()
    const { platform, cryptoSymbols, flowId, iconsPath, supportUrl, isCab } = useRouteLoaderData('root') as LoaderData
    const countryOfResidence = useResidencyCountry()
    const { isTester, kitMissing } = useWalletAddress()
    const { identity, isIdentified } = useRequestIdentity()
    const { sendAnalyticsEvent } = useAnalytics()
    const [fallbackLogo, setFallbackLogo] = useState('')
    const [redirectLink, setRedirectLink] = useState('')
    const [popupData, setPopupData] = useState<{ iframeUrl?: string, token?: string, domain?: string }>({})
    const [modalState, setModalState] = useState('close')
    const [loginModalState, setLoginModalState] = useState('close')
    // Set when the user hits "connect" from this card's login modal, or opens
    // the card in the CAB before the kit has answered, so the card can
    // re-open itself once the identity lands.
    const [reopenAfterConnect, setReopenAfterConnect] = useState(false)
    const [terms, setTerms] = useState('')

    const label = displayName || name
    const cashback = useMemo(() => formatCashback(maxCashback, cashbackSymbol, cashbackCurrency), [cashbackCurrency, cashbackSymbol, maxCashback])
    const isBig = useMemo(() => isBigCashback(cashbackSymbol, maxCashback), [cashbackSymbol, maxCashback])
    const isCampaign = Boolean(campaignId)
    const offerName = useMemo(
        () => buildOfferName(label, section, Boolean(search)),
        [label, section, search],
    )
    // The card's accessible name. In full, because the printed name can be cut
    // short, or be the section alone with only the logo saying whose it is.
    const cardLabel = t(
        isCampaign ? 'retailerCardLabelCampaign' : 'retailerCardLabel',
        isCampaign ? '{{name}}, {{cashback}} cashback' : '{{name}}, up to {{cashback}} cashback',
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

        const res = await activate(body)
        setPopupData({
            iframeUrl: res.iframeUrl,
            token: res.token,
            domain: res.domain
        })
        setRedirectLink(res.url)
        setModalState('open')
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

    useEffect(() => {
        if (!termsUrl || terms.length || modalState === 'close') return

        const fetches = [fetchTerms(termsUrl)]
        if (campaignUrl) fetches.push(fetchTerms(campaignUrl))

        Promise.all(fetches)
            .then(([retailerTerms, campaignTerms]) => {
                setTerms(injectSupportUrl(injectCashback(campaignTerms || topGeneralTerms + retailerTerms + generalTerms, cashback), supportUrl))
            })
            .catch(console.error)
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [modalState])

    return {
        iconsPath,
        label,
        cashback,
        offerName,
        cardLabel,
        isBig,
        isCampaign,
        fallbackLogo,
        useFallbackLogo: () => setFallbackLogo(getInitials(label)),
        handleClick,
        terms,
        redirectLink,
        popupData,
        modalOpen: modalState !== 'close',
        closeModal: () => {
            setModalState('close')
            // Dismissing the card also drops a pending "reopen once identified"
            // (the CAB sets it on open while the kit has not answered yet).
            setReopenAfterConnect(false)
            sendAnalyticsEvent('popup_close', {
                category: 'user_action',
                action: 'click',
                details: 'Retailer',
            })
        },
        loginOpen: loginModalState !== 'close',
        onConnect: () => setReopenAfterConnect(true),
        closeLogin: () => setLoginModalState('close'),
        installPrompt: isCab,
    }
}
