/**
 * Logic hook for the "What's This?" sheet (Figma 278:3244). Owns the labels
 * and the close handler — the view stays pure UI.
 *
 * Two modes (Figma 3590:2482): Hybrid (coupons enabled) shows the intro and
 * three cards; Cashback (coupons disabled) is titled "Cashback", has no
 * intro, and drops the Coupons card.
 */
import { useRouteLoaderData } from 'react-router-dom'
import { useNavigate } from '../../utils/carryParams'
import { useTranslation } from 'react-i18next'
import { useAssetCopy } from '../../hooks/useAssetCopy'

export const useWhatsThis = () => {
    const { t } = useTranslation()
    const asset = useAssetCopy()
    const navigate = useNavigate()
    const { chromeStoreUrl, isHub, noClaim, autoclaim, couponsEnabled } = useRouteLoaderData('root') as LoaderData

    // The claim card says how this platform's rewards reach the user.
    const claimCard = () => {
        if (noClaim) return { title: t('noClaimTitle'), text: t('noClaimText', asset) }
        if (autoclaim) return { title: t('autoClaimTitle'), text: t('autoClaimText') }
        return { title: t('claim'), text: t('whatsThisClaim') }
    }

    const close = () => navigate('/')
    const goHome = () => navigate('/')

    return {
        labels: {
            title: couponsEnabled ? t('whatsThisTitle') : t('whatsThisCashbackTitle'),
            intro: couponsEnabled ? t('whatsThisIntro') : null,
            downloadWallet: t('downloadWallet'),
            gotIt: t('gotIt'),
        },
        cards: [
            ...(couponsEnabled ? [{ icon: 'scissors.svg', title: t('coupons'), text: t('whatsThisCoupons') }] : []),
            { icon: 'shopping-bag.svg', title: t('cashback'), text: t('whatsThisCashback') },
            { icon: 'wallet.svg', ...claimCard() },
        ],
        close,
        goHome,
        isHub: !!isHub,
        downloadUrl: chromeStoreUrl,
    }
}
