/**
 * Logic hook for the status modal. Resolves every state's copy and wraps the
 * close so the host hears about it — so the view is pure UI.
 *
 * One hook for all the states rather than one per card: they are variants of
 * the same dialog, and the view picks between them on `status`.
 */
import { useTranslation } from 'react-i18next'
import message from '../../../utils/message'
import { shortenWalletAddress } from '../../../utils/claimFlow'
import { useAssetCopy } from '../../../hooks/useAssetCopy'

export const CLAIM_STEPS = [1, 2, 3, 4] as const

interface Args {
    closeFn: () => void
    /** `confirm`: what is being claimed, named in its title. */
    amount?: string
    address?: string | null
    usdValue?: string | number
    /** `pairFailed` only: key for the reason, defaulting to email-not-found. */
    messageKey?: string
    /** `comingSoon`: the token being claimed. Without it, the user's current asset. */
    tokenSymbol?: string
}

export const useStatusModal = ({ closeFn, amount, address, usdValue, messageKey, tokenSymbol }: Args) => {
    const { t } = useTranslation()
    const userAsset = useAssetCopy()
    const asset = tokenSymbol ? { context: tokenSymbol, symbol: tokenSymbol } : userAsset

    return {
        close: () => {
            message({ action: 'POPUP_CLOSED' })
            closeFn()
        },
        claimSteps: CLAIM_STEPS.map(n => ({ n, text: t(`claimGuideStep${n}`) })),
        labels: {
            close: t('statusCloseBtn'),
            confirmTitle: t('claimConfirmTitle', { amount }),
            confirmMsg: t('claimConfirmMsg', { address: shortenWalletAddress(address) }),
            confirmBtn: t('confirm'),
            cancelBtn: t('close'),
            processingTitle: t('statusProcessingTitle'),
            processingMsg: t('statusProcessingMsg'),
            processingMsg2: t('statusProcessingMsg2'),
            successTitle: t('statusSuccessTitle'),
            successMsg: t('statusSuccessMsg', { address: shortenWalletAddress(address) }),
            errorTitle: t('statusErrorTitle'),
            errorMsg: t('statusErrorMsg'),
            pairSuccessTitle: t('pairSuccessTitle'),
            pairFailedMsg: t(messageKey ?? 'pairFailedMsg'),
            pairFailedBtn: t('pairFailedBtn'),
            claimBalance: t('claimGuideBalance'),
            claimBadge: t('claimGuideBadge'),
            // Empty when there is no value to show, so the view can skip the row.
            claimCurrentValue: usdValue ? t('claimGuideCurrentValue', { value: usdValue }) : '',
            claimTitle: t('claimGuideTitle'),
            claimCta: t('claimGuideCta'),
            comingSoonTitle: t('noClaimTitle'),
            comingSoonMsg: t('noClaimText', asset),
            noClaimBtn: t('noClaimBtn', 'Keep Earning'),
        },
    }
}

export type StatusLabels = ReturnType<typeof useStatusModal>['labels']
