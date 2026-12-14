import styles from './styles.oldMobile.module.css'
import { useRouteLoaderData } from 'react-router-dom'
import { Link, useNavigate } from '../../utils/carryParams'
import { useState } from 'react'
import { createDescription, formatCurrency, formatDate, formatStatus, isPendingStatus } from './helpers'
import { useAnalytics } from '../../hooks/useAnalytics'
import { useTranslation } from 'react-i18next'
import { useBalance } from '../../hooks/useBalance'
import Icon from '../../components/Icon/Icon'
import { getInitials } from '../../utils/getInitials'

interface HistoryMobile {
    status: string
    /** Styled as pending: taken from the API status, since the status text is translated. */
    pending?: boolean
    tokenAmount: string;
    imgSrc: string
    /** Tried in order when `imgSrc` fails to load. */
    imgSrcFallbacks?: string[]
    description: string[][];
    totalEstimatedUsd?: string | number
    imgBg?: string
    retailerName?: string
    /** The claims aggregate only: the token it totals. */
    tokenSymbol?: string
}

interface RowProps extends HistoryMobile {
    isActive: boolean
    toggleFn: () => void
}

interface ClaimToken {
    description: string[][]
    tokenSymbol: string
}

interface ClaimsRes {
    [key: string]: ClaimToken
}

const Row = ({ isActive, toggleFn, tokenSymbol, imgSrc, imgSrcFallbacks, status, pending, tokenAmount, totalEstimatedUsd, imgBg, retailerName, description }: RowProps): JSX.Element => {
    const [fallbackLogo, setFallbackLogo] = useState('')
    const { t } = useTranslation()
    // The claims aggregate: the row with no retailer behind it, not every row
    // whose status reads "Claimed".
    const isClaim = !retailerName
    const name = retailerName || t('historyTotalClaims', { token: tokenSymbol })
    return (
        <div id="history-mobile-row" className={`${styles.collapsible} ${isActive ? styles.collapsible_open : ''}`}>
            <div
                className={`${styles.details_container} ${isClaim ? styles.claim_row : ''}`}
                onClick={toggleFn}
            >
                <div className={styles.name_container}>
                    <div
                        className={`${styles.img_container} ${fallbackLogo ? styles.img_container_fallback : ''} ${isClaim ? styles.img_container_claim : ''}`}
                        style={fallbackLogo || isClaim ? {} : { background: imgBg || 'white' }}
                    >
                        {fallbackLogo ?
                            <div className={`${styles.fallback_logo} ${fallbackLogo.length === 2 ? styles.fallback_logo_two_letters : ''}`}>{fallbackLogo}</div>
                            :
                            <img
                                style={{ height: isClaim ? 'auto' : '100%' }}
                                className={styles.img}
                                src={imgSrc}
                                alt="logo"
                                onError={(e) => {
                                    const img = e.currentTarget
                                    const next = imgSrcFallbacks?.[imgSrcFallbacks.indexOf(img.getAttribute('src') ?? '') + 1]
                                    if (next) {
                                        img.src = next
                                        return
                                    }
                                    setFallbackLogo(getInitials(name))
                                }}
                            />
                        }
                    </div>
                    <span className={`${styles.purchase_name} ${name.length > 20 ? '' : styles.nowrap}`}>{name}</span>
                </div>
                <button
                    id="history-mobile-details-btn"
                    className={`${styles.details_btn} ${isActive ? styles.rotate : ''}`}
                >
                    <Icon name="arrow-down.svg" alt="arrow-down" />
                </button>
                <div className={styles.amount}>
                    <span>{tokenAmount}</span>
                    {
                        totalEstimatedUsd ?
                            <>
                                <span>/</span>
                                <span>{totalEstimatedUsd}</span>
                            </>
                            :
                            null
                    }
                </div>
            </div>
            <hr className={styles.breakline} />
            <div className={styles.status_row}>
                <div className={styles.status_label}>{t('historyColStatus')}:</div>
                <div className={`${styles.status} ${pending ? styles.pending : styles[status.toLowerCase()] || ''}`}>{status}</div>
            </div>
            {isActive && (
                <div className={styles.description_container}>
                    <div>
                        {description.map((item, index) => {
                            
                            return (
                                <div
                                    key={`description-${index}`}
                                    className={styles.description}
                                >
                                    {
                                        item[0] || item[1] ?
                                            <>
                                                <b>{item[0]}</b> - {item[1]}
                                                {item[2] && (
                                                    <span className={styles.txid}>
                                                        TxID: {item[2]}
                                                    </span>
                                                )}
                                            </>
                                            : null
                                    }
                                </div>
                            )
                        })}
                    </div>
                </div>
            )}
        </div >
    )
}

const HistoryMobile = () => {
    const [activeRow, setActiveRow] = useState(-1)
    const { sendAnalyticsEvent } = useAnalytics()
    const { t } = useTranslation()

    const { iconsPath, baseIconsPath, defaultIconsPath, noClaim } = useRouteLoaderData('root') as LoaderData
    const navigate = useNavigate()

    const { data } = useBalance()

    const balance = data?.data

    const createClaims = (claims: Claim[] | undefined, totals: ClaimsTotal[] | undefined): HistoryMobile[] => {
        if (!claims) return []
        const res: ClaimsRes = {}

        claims.map(claim => {
            const { tokenSymbol, tokenAmount, tokenAmountDisplay, date, txid } = claim
            if (!res[tokenSymbol]) res[tokenSymbol] = { tokenSymbol, description: [] }
            
            const descriptionItem: string[] = [formatDate(date), `${tokenAmountDisplay ?? tokenAmount} ${tokenSymbol}`]
            if (txid) {
                descriptionItem.push(txid)
            }
            
            res[tokenSymbol].description.push(descriptionItem)
        })

        const arr = Object.keys(res).map(key => ({
            ...res[key]
            , tokenAmount: `${totals?.find(total => total.tokenSymbol === key)?.tokenAmountDisplay ?? ''} ${key}`,
            imgSrc: `${iconsPath}/gift.svg`,
            imgSrcFallbacks: [...(baseIconsPath ? [`${baseIconsPath}/gift.svg`] : []), `${defaultIconsPath}/gift.svg`],
            tokenSymbol: key,
            status: formatStatus('claimed'),
        }))

        return arr
    }

    const createDeals = (deals: Deal[] | undefined, retailerIconBasePath: string | undefined): HistoryMobile[] => {
        if (!deals || !retailerIconBasePath) return []
        return deals.map(deal => ({
            tokenAmount: `${deal.tokenAmountDisplay ?? deal.tokenAmount} ${deal.tokenSymbol}`,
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
            description: deal.history?.map(history => createDescription(history)) || [['']]
        }))
    }
    const [imgExists, setImgExists] = useState(true)
    const history = createClaims(balance?.movements.claims, balance?.movements.claimsTotal).concat(createDeals(balance?.movements.deals, data?.retailerIconBasePath))

    return (
        <div className={styles.container}>
            <Link
                id="history-mobile-back-btn"
                className={styles.back_btn}
                to='..'
                onClick={e => {
                    e.preventDefault()
                    sendAnalyticsEvent('topbar_back', {
                        category: 'user_action',
                        action: 'click',
                        details: 'to: /'
                    })
                    navigate('/')
                }}
            >
                <Icon name="arrow-left.svg" alt="" />

            </Link>
            {balance?.movements.claims.length || balance?.movements.deals.length ? (
                <>
                    <h1 className={styles.title}>{t('historyTitle')}</h1>
                    <div className={styles.table}>
                        {
                            history.map((item, i) =>
                                <Row
                                    key={`history-${i}`}
                                    isActive={activeRow === i}
                                    toggleFn={() => {
                                        if (activeRow !== i) {
                                            setActiveRow(i)
                                            sendAnalyticsEvent('history_expand', {
                                                category: 'user_action',
                                                action: 'click',
                                                details: item.retailerName || 'Total claims',
                                            })
                                        } else {
                                            setActiveRow(-1)
                                        }
                                    }}
                                    {...item}
                                />
                            )
                        }
                    </div>
                </>
            ) : (
                <div className={styles.empty_container}>
                    {imgExists ? (
                        <Icon
                            name="no-history.svg"
                            alt="history"
                            onError={() => setImgExists(false)}
                        />
                    ) : null}
                    <div className={styles.empty_history}>{t('emptyHistory')}</div>
                </div>
            )}
        </div>
    )
}

export default HistoryMobile;