/**
 * Logic hook for the dashboard bar. Owns the onboarding-vs-rewards decision,
 * the two modals' state, the dev wrapper's flag report and its pairing jump —
 * so the view is pure UI.
 */
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useRouteLoaderData } from 'react-router-dom'
import message from '../../utils/message'
import { useBalance, useBalanceFailed, selectFirstTimeUser, selectCanPairWallet } from '../../hooks/useBalance'
import { useSkeletonPreview } from '../../hooks/useSkeletonPreview'
import { ENV } from '../../config'
import { useAssetCopy } from '../../hooks/useAssetCopy'

export const useDashboard = () => {
    const { t } = useTranslation()
    const asset = useAssetCopy()
    const {
        isHub,
        couponsEnabled,
        firstTimeUser: firstTimeOverride,
        canPairWallet: canPairOverride,
    } = useRouteLoaderData('root') as LoaderData

    // Optimistically onboarding until /cache says the user already has
    // activity. Re-derived from the live query, so earning a first reward
    // leaves the onboarding state without waiting for a reload.
    const { data: balance, isLoading: balanceLoading } = useBalance()
    const skeletonPreview = useSkeletonPreview()
    // The dev wrapper's flag picks a view to look at, balance or not.
    const showError = useBalanceFailed() && firstTimeOverride === undefined

    // What /cache says, or the true default when it has not answered — which
    // includes after a disconnect, since the query is keyed on the address and
    // its data goes with it.
    const backendFirstTimeUser = selectFirstTimeUser(balance)
    const backendCanPairWallet = selectCanPairWallet(balance)

    // Only the portal calls /cache, so report the resolved flag back to the
    // dev wrapper for its Dashboard flags panel. Dev only — the embedding host
    // in production has no use for it.
    useEffect(() => {
        if (ENV === 'prod') return
        message({
            action: 'PORTAL_FLAGS',
            isHub: Boolean(isHub),
            couponsEnabled: Boolean(couponsEnabled),
            firstTimeUser: backendFirstTimeUser,
            canPairWallet: backendCanPairWallet,
        })
    }, [isHub, couponsEnabled, backendFirstTimeUser, backendCanPairWallet])

    const [explainOpen, setExplainOpen] = useState(false)
    const [pairOpen, setPairOpen] = useState(false)

    // The dev wrapper's screen picker jumps into the pairing flow, which needs
    // the modal open first. usePairWallet applies the screen itself.
    useEffect(() => {
        if (ENV === 'prod') return
        const openForDev = (event: MessageEvent) => {
            if (event.source !== window.parent) return
            if (event.data?.to !== 'bringweb3' || event.data.action !== 'PAIR_DEV_OPEN') return
            setPairOpen(true)
        }
        window.addEventListener('message', openForDev)
        return () => window.removeEventListener('message', openForDev)
    }, [])

    return {
        // Per-platform backend switch (/cache canPairWallet), so enabling a
        // platform is a config change on the server, not a portal release.
        showPairWallet: canPairOverride ?? backendCanPairWallet,
        couponsEnabled,
        // The error stays while the balance is tried again.
        showSkeleton: (balanceLoading && !showError) || skeletonPreview,
        showError,
        firstTimeUser: firstTimeOverride ?? backendFirstTimeUser,
        explainOpen,
        openExplain: () => setExplainOpen(true),
        closeExplain: () => setExplainOpen(false),
        pairOpen,
        openPair: () => setPairOpen(true),
        closePair: () => setPairOpen(false),
        labels: {
            couponsTab: t('couponsTab'),
            cashbackTab: t('cashbackTab'),
            welcomeTitle: t('welcomeTitle'),
            welcomeText: t('welcomeText', asset),
            pairWallet: t('pairWallet'),
            whatsThis: t('whatsThis'),
        },
    }
}
