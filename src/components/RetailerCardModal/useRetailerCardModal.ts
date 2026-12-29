/**
 * Logic hook for the RetailerCardModal. Owns the logo-fallback + navigating
 * state, the reset-on-open and body-scroll-lock effects, and derives the
 * formatted cashback + token symbol so the view is pure UI.
 */
import { MouseEvent, useEffect, useMemo, useState } from 'react'
import { useRouteLoaderData } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import formatCashback from '../../utils/formatCashback'
import { getInitials } from '../../utils/getInitials'
import { focusDialogOf, useDialogFocus } from '../../hooks/useDialogFocus'
import { useCountryLine } from '../CountryLine/useCountryLine'

export interface RetailerCardModalProps {
    open: boolean
    retailer: Retailer | null
    iconPath: string
    terms: string
    /** Pre-fetched retailer redirect URL. Empty until activate() resolves. */
    redirectLink: string
    /** The store link or the terms could not load: offers to try again. */
    failed: boolean
    onRetry: () => void
    onCancel: () => void
    onGoToShop: () => void
}

export const useRetailerCardModal = ({
    open,
    retailer,
    onRetry,
    onCancel,
    onGoToShop,
}: RetailerCardModalProps) => {
    const { cryptoSymbols, bringTou } = useRouteLoaderData('root') as LoaderData
    const { t } = useTranslation()
    // The sheet is drawn only once there is a retailer to show. Escape does
    // what Cancel does.
    const dialogRef = useDialogFocus<HTMLDivElement>({ open: open && Boolean(retailer), onEscape: onCancel })
    const [fallbackLogo, setFallbackLogo] = useState('')
    // Spinner state set only after tapping "Go to shop"; reset on retailer change.
    const [isNavigating, setIsNavigating] = useState(false)
    // Rewards platforms: the country line under the terms line, and on the CAB
    // the country picker it opens inside the sheet.
    const { line: countryLine, pickerOpen, currentCountry, closePicker, resetPicker } = useCountryLine()

    // Reset logo fallback whenever the retailer changes so a new icon attempts
    // a fresh load instead of inheriting the previous retailer's failure state.
    // The sheet also opens on its first state, never on the country picker.
    useEffect(() => {
        setFallbackLogo('')
        setIsNavigating(false)
        resetPicker()
    }, [retailer?.id, open, resetPicker])

    // Lock background page scroll while the modal is open so the only
    // scrollbar that ever appears is the (hidden) one inside the T&C box.
    // Some mobile browsers scroll <html>, others <body>, so lock both.
    useEffect(() => {
        if (!open) return
        const { documentElement: html, body } = document
        const prevHtml = html.style.overflow
        const prevBody = body.style.overflow
        const prevTouch = body.style.touchAction
        html.style.overflow = 'hidden'
        body.style.overflow = 'hidden'
        body.style.touchAction = 'none'
        return () => {
            html.style.overflow = prevHtml
            body.style.overflow = prevBody
            body.style.touchAction = prevTouch
        }
    }, [open])

    const cashback = useMemo(
        () =>
            retailer
                ? formatCashback(retailer.maxCashback, retailer.cashbackSymbol, retailer.cashbackCurrency)
                : '',
        [retailer],
    )

    const tokenSymbol = cryptoSymbols?.[0] ?? ''

    // Resolve the static labels here so the view stays free of i18n.
    const labels = {
        title: t('cashbackDetails'),
        close: t('close'),
        upTo: t('upTo'),
        in: t('in'),
        termsTitle: t('cashbackTermsTitle'),
        loading: t('loading'),
        error: t('retailerLoadError', 'Something went wrong. Please try again.'),
        tryAgain: t('tryAgain', 'Try Again'),
        cancel: t('cancel'),
        goToShop: t('goToShop'),
        agreeTerms: t('agreeTerms'),
        termsWord: t('termsWord'),
    }

    return {
        labels,
        dialogRef,
        // Same Terms of Use URL the header links to; absent on platforms that
        // don't supply one, in which case the word stays plain text.
        touLink: bringTou,
        countryLine,
        pickerOpen,
        currentCountry,
        closePicker,
        fallbackLogo,
        onLogoError: () => {
            if (retailer) setFallbackLogo(getInitials(retailer.displayName))
        },
        isNavigating,
        onRetryClick: (e: MouseEvent<HTMLButtonElement>) => {
            focusDialogOf(e.currentTarget)
            onRetry()
        },
        onGoToShopClick: () => {
            setIsNavigating(true)
            onGoToShop()
        },
        cashback,
        tokenSymbol,
    }
}
