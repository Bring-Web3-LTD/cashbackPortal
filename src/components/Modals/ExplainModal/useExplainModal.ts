/**
 * Logic hook for the What's This modal. Resolves the cards and the labels —
 * so the view is pure UI.
 *
 * Two modes (Figma Core Components 201:119): Hybrid (coupons enabled) shows
 * the intro text and three cards; Cashback (coupons disabled) is titled
 * "Cashback", has no intro, and drops the Coupons card.
 */
import { useTranslation } from 'react-i18next'
import { useRouteLoaderData } from 'react-router-dom'
import { useAssetCopy } from '../../../hooks/useAssetCopy'

const CARDS = ['coupons', 'cashback', 'claim'] as const

export const useExplainModal = () => {
    const { t } = useTranslation()
    const asset = useAssetCopy()
    const { noClaim, autoclaim, couponsEnabled } = useRouteLoaderData('root') as LoaderData

    // The claim card says how this platform's rewards reach the user.
    const claimCard = () => {
        if (noClaim) return { title: t('noClaimTitle'), text: t('noClaimText', asset) }
        if (autoclaim) return { title: t('autoClaimTitle'), text: t('autoClaimText') }
        return { title: t('explain_claim_title'), text: t('explain_claim_text') }
    }

    return {
        cards: CARDS.filter(card => couponsEnabled || card !== 'coupons').map(card => ({
            key: card,
            icon: `explain-${card}.svg`,
            ...(card === 'claim'
                ? claimCard()
                : { title: t(`explain_${card}_title`), text: t(`explain_${card}_text`) }),
        })),
        labels: {
            title: couponsEnabled ? t('explainTitle') : t('explainCashbackTitle'),
            subtitle: couponsEnabled ? t('explainSubtitle') : null,
            gotIt: t('gotIt', 'Got it'),
        },
    }
}
