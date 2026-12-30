/**
 * Logic hook for the desktop retailer modal. Owns the terms/deal view switch,
 * the country line and its picker (rewards platforms), the logo fallback, the
 * activation message the host acts on, and the labels, so the view is pure UI.
 *
 * Named for the surface because `useRetailerCardModal` is the mobile sheet's.
 */
import { MouseEvent, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useRouteLoaderData } from 'react-router-dom'
import message from '../../../utils/message'
import { useAnalytics } from '../../../hooks/useAnalytics'
import { focusDialogOf } from '../../../hooks/useDialogFocus'
import { getInitials } from '../../../utils/getInitials'
import { useCountryLine } from '../../CountryLine/useCountryLine'

interface Args {
    closeFn: () => void
    onRetry: () => void
    name: string
    cashback: string
    iframeUrl?: string
    token?: string
    domain?: string
    followups?: unknown[]
    fallbackLogo?: string
}

export const useRetailerCardModalDesktop = ({
    closeFn, onRetry, name, cashback, iframeUrl, token, domain, followups, fallbackLogo: fallbackLogoProp,
}: Args) => {
    const { t } = useTranslation()
    const { sendAnalyticsEvent } = useAnalytics()
    const { extensionId, cryptoSymbols, showTerms, countryOfResidence, isCab, kitCountry } = useRouteLoaderData('root') as LoaderData
    const [fallbackLogo, setFallbackLogo] = useState(fallbackLogoProp || '')
    const [showingTerms, setShowingTerms] = useState(false)
    const { line: countryLine, pickerOpen, currentCountry, closePicker, resetPicker } = useCountryLine()

    const onClose = () => {
        setShowingTerms(false)
        resetPicker()
        message({ action: 'POPUP_CLOSED' })
        closeFn()
    }

    return {
        showTerms,
        showingTerms,
        openTerms: () => setShowingTerms(true),
        closeTerms: () => setShowingTerms(false),
        countryLine,
        pickerOpen,
        currentCountry,
        closePicker,
        fallbackLogo,
        useFallbackLogo: () => setFallbackLogo(getInitials(name)),
        onClose,
        onRetryClick: (e: MouseEvent<HTMLButtonElement>) => {
            focusDialogOf(e.currentTarget)
            onRetry()
        },
        activate: () => {
            window.postMessage({
                from: 'bringweb3',
                action: 'PORTAL_ACTIVATE',
                extensionId,
                time: 30 * 60 * 1000, // 30 minutes
                domain,
                iframeUrl,
                token,
                followups,
                // CAB only, and only when the kit had none at load: the first
                // activation declares the country the portal showed. A stored
                // country is never sent back, and a wallet platform has none.
                countryOfResidence: (isCab && kitCountry === 'none' && countryOfResidence) || undefined
            })
            onClose()
            sendAnalyticsEvent('retailer_shop', {
                category: 'user_action',
                action: 'click',
                details: name,
            })
        },
        labels: {
            back: t('back'),
            shopAndEarn: t('shopAndEarn', { cashback, symbol: cryptoSymbols[0] }),
            startShopping: t('startShopping'),
            loadingBtn: t('loadingBtn'),
            error: t('retailerLoadError', 'Something went wrong. Please try again.'),
            tryAgain: t('tryAgain', 'Try Again'),
            termsConsent: t('termsConsent'),
            termsAndExclusions: t('termsAndExclusions'),
        },
    }
}
