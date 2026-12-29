/**
 * Logic hook for the More page and its Pending variant. Owns the open-row
 * state, the three help actions and the close handler; surfaces the history
 * rows + loading flag so the page view is pure UI.
 *
 * `only` narrows the rows to a single status — the Pending sheet is the same
 * screen with the help actions dropped, so it lives here rather than in a page
 * of its own.
 */
import { useState } from 'react'
import { useRouteLoaderData } from 'react-router-dom'
import { useNavigate } from '../../utils/carryParams'
import { useTranslation } from 'react-i18next'
import { useBalanceFailed } from '../../hooks/useBalance'
import { useHistory } from '../../hooks/useHistory'
import { useWalletAddress } from '../../hooks/useWalletAddress'
import { buildSupportUrl } from '../../utils/supportUrl'

export const useHistoryPage = (only?: 'pending') => {
    const { t } = useTranslation()
    const navigate = useNavigate()
    const { platform, supportUrl: supportBase } = useRouteLoaderData('root') as LoaderData
    const { walletAddress, kitUserId } = useWalletAddress()
    const { rows, isLoading } = useHistory()
    const showError = useBalanceFailed()
    const [openId, setOpenId] = useState<string | null>(null)

    const supportUrl = buildSupportUrl(supportBase, platform, walletAddress ?? kitUserId)

    const labels = {
        title: t(only === 'pending' ? 'pendingTitle' : 'more'),
        empty: t('emptyHistory'),
        rewardHistory: t('rewardHistory'),
        needHelp: t('needHelp'),
        missingReward: t('missingReward'),
        whatsThis: t('whatsThis'),
    }

    return {
        labels,
        rows: only ? rows.filter((row) => row.rawStatus === only) : rows,
        isLoading,
        showError,
        openId,
        close: () => navigate('/'),
        onToggle: (id: string) => setOpenId((cur) => (cur === id ? null : id)),
        goToFaq: () => navigate('/faq'),
        goToWhatsThis: () => navigate('/whats-this'),
        openSupport: () => window.open(supportUrl, '_blank', 'noopener,noreferrer'),
    }
}
