/**
 * Logic hook for the desktop history page. Reads the shared balance query and
 * owns the projection of claims and deals into table rows, the open-row state
 * and the labels — so the page view is pure UI.
 *
 * Named for the surface because `useHistoryPage` is the mobile page's hook.
 */
import { useState } from 'react'
import { useLocation, useRouteLoaderData } from 'react-router-dom'
import { useNavigate } from '../../utils/carryParams'
import { useTranslation } from 'react-i18next'
import { useAnalytics } from '../../hooks/useAnalytics'
import { useBalance } from '../../hooks/useBalance'
import { usePortalView } from '../../hooks/usePortalView'
import { createDescription, formatCurrency, formatDate, formatShortDate, formatStatus, isPendingStatus } from './helpers'
import { tokenIcon, type TokenIcon } from '../../utils/tokenIcon'

export interface HistoryRow {
    status: string
    /** Styled as pending: taken from the API status, since the status text is translated. */
    pending?: boolean
    tokenAmount: string
    date: string
    imgSrc: string
    /** Tried in order when `imgSrc` fails to load. */
    imgSrcFallbacks?: string[]
    description: string[][]
    totalEstimatedUsd?: string | number
    imgBg?: string
    retailerName?: string
    /** The claims aggregate only: its "Total <token> claim" name. */
    claimLabel?: string
    /** The claims aggregate only: the token's symbol, when one is shipped. */
    token?: TokenIcon
    /** The first purchase bonus only: the tag beside its name. */
    bonusTag?: string
}

interface ClaimToken {
    description: string[][]
    tokenSymbol: string
    /** Most recent claim in the group — the row stands for all of them. */
    date: string
}

/* A deal that has been paid out or written off is no longer a reward the two
   dashboard cards count, so the details view leaves it out. Anything else -
   including a status the backend adds later, which renders as pending - stays. */
const SETTLED_STATUSES = ['claimed', 'cancelled']

export const useHistoryDesktop = () => {
    const { t } = useTranslation()
    const navigate = useNavigate()
    const { sendAnalyticsEvent } = useAnalytics()
    const { iconsPath, baseIconsPath, defaultIconsPath, noClaim } = useRouteLoaderData('root') as LoaderData
    const [activeRow, setActiveRow] = useState(-1)
    const rewardsOnly = Boolean((useLocation().state as { rewardsOnly?: boolean } | null)?.rewardsOnly)
    const [view] = usePortalView()

    const { data } = useBalance()

    const balance = data?.data

    /** Every claim of a token collapses into one row carrying the total. */
    const createClaims = (claims: Claim[] | undefined, totals: ClaimsTotal[] | undefined): HistoryRow[] => {
        if (!claims) return []
        const res: { [key: string]: ClaimToken } = {}

        claims.forEach(claim => {
            const { tokenSymbol, tokenAmount, tokenAmountDisplay, date, txid } = claim
            if (!res[tokenSymbol]) res[tokenSymbol] = { tokenSymbol, description: [], date }
            if (new Date(date) > new Date(res[tokenSymbol].date)) res[tokenSymbol].date = date

            const descriptionItem: string[] = [formatDate(date), `${tokenAmountDisplay ?? tokenAmount} ${tokenSymbol}`]
            if (txid) descriptionItem.push(txid)

            res[tokenSymbol].description.push(descriptionItem)
        })

        return Object.keys(res).map(key => ({
            ...res[key],
            tokenAmount: `${totals?.find(total => total.tokenSymbol === key)?.tokenAmountDisplay ?? ''} ${key}`,
            date: formatShortDate(res[key].date),
            claimLabel: t('historyTotalClaims', { token: key }),
            token: tokenIcon(key),
            // The gift stands in for a token with no symbol of its own.
            imgSrc: `${iconsPath}/gift.svg`,
            imgSrcFallbacks: [...(baseIconsPath ? [`${baseIconsPath}/gift.svg`] : []), `${defaultIconsPath}/gift.svg`],
            tokenSymbol: key,
            status: formatStatus('claimed'),
        }))
    }

    const createDeals = (deals: Deal[] | undefined, retailerIconBasePath: string | undefined): HistoryRow[] => {
        if (!deals || !retailerIconBasePath) return []
        return deals.map(deal => ({
            tokenAmount: `${deal.tokenAmountDisplay ?? deal.tokenAmount} ${deal.tokenSymbol}`,
            // The purchase date, which is what the row is about.
            date: formatShortDate(deal.date ?? deal.startDate),
            totalEstimatedUsd: formatCurrency(deal.totalEstimatedUsd),
            // /cache calls every approved reward claimable, but on a noClaim
            // platform there is nothing to claim: it is saved for the user.
            status: noClaim && deal.status === 'claimable'
                ? t('statusApproved')
                : formatStatus(deal.status, deal.eligibleDate),
            pending: isPendingStatus(deal.status),
            retailerName: deal.retailerDisplayName,
            imgSrc: `${retailerIconBasePath}${deal.retailerIconPath}`,
            imgBg: deal.retailerBackgroundColor,
            description: deal.history?.map(history => createDescription(history)) || [['']],
            // The bonus has no retailer behind it: its name and text are ours.
            ...(deal.rewardType === 'bonus' && {
                retailerName: t('historyBonusName'),
                bonusTag: t('historyBonusTag'),
                description: [['', t('historyBonusDescription')]],
            }),
        }))
    }

    // Arrived from the dashboard's details button, which stands for the two
    // reward cards rather than for the ledger: it shows what is still in its
    // return window and what is ready to claim, and nothing that has already
    // settled. Filtering on the raw status, not the rendered one - formatStatus
    // turns "pending" into "In 5 days".
    const deals = rewardsOnly
        ? balance?.movements.deals?.filter(deal => !SETTLED_STATUSES.includes(deal.status))
        : balance?.movements.deals
    // The claims aggregate is a settled row by definition, so it goes too.
    const rows = (rewardsOnly ? [] : createClaims(balance?.movements.claims, balance?.movements.claimsTotal))
        .concat(createDeals(deals, data?.retailerIconBasePath))

    return {
        rows,
        isOpen: (index: number) => activeRow === index,
        toggleRow: (index: number, row: HistoryRow) => {
            if (activeRow === index) {
                setActiveRow(-1)
                return
            }
            setActiveRow(index)
            sendAnalyticsEvent('history_expand', {
                category: 'user_action',
                action: 'click',
                details: row.retailerName || 'Total claims',
            })
        },
        view,
        goToView: (next: 'coupons' | 'cashback') => navigate(`/?view=${next}`),
        goBack: () => {
            sendAnalyticsEvent('topbar_back', {
                category: 'user_action',
                action: 'click',
                details: 'to: /'
            })
            navigate('/')
        },
        labels: {
            back: t('back'),
            title: t(rewardsOnly ? 'detailsTitle' : 'historyTitle'),
            colPurchase: t('historyColPurchase'),
            colDate: t('historyColDate'),
            colAmount: t('historyColAmount'),
            colStatus: t('historyColStatus'),
            colDetails: t('historyColDetails'),
            emptyHistory: t('emptyHistory'),
        },
    }
}
