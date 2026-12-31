import styles from './styles.module.css'
import { Link } from '../../utils/carryParams'
import { useState } from 'react'
import Icon from '../../components/Icon/Icon'
import Dashboard from '../../components/Dashboard/Dashboard'
import { getInitials } from '../../utils/getInitials'
import { useHistoryDesktop, type HistoryRow } from './useHistoryDesktop'

interface RowProps extends HistoryRow {
    isActive: boolean
    toggleFn: () => void
    /** Unique per row: ties the toggle button to the panel it opens. */
    panelId: string
    /** The "Details" column name, which names the toggle button. */
    detailsLabel: string
}

const Row = ({ isActive, toggleFn, panelId, detailsLabel, claimLabel, token, imgSrc, imgSrcFallbacks, status, pending, tokenAmount, date, totalEstimatedUsd, imgBg, retailerName, bonusTag, description }: RowProps): JSX.Element => {
    const [fallbackLogo, setFallbackLogo] = useState('')
    // The claims aggregate: one row standing for every claim of a token. It is
    // the row with no retailer behind it — not every row whose status reads
    // "Claimed", which is an ordinary purchase that has been paid out.
    const isClaim = !retailerName
    const name = retailerName || claimLabel || ''
    return (
        <div id="history-desktop-row" className={`${styles.collapsible} ${isActive ? styles.collapsible_open : ''}`}>
            <div
                className={`${styles.details_container} ${isClaim ? styles.claim_row : ''}`}
                onClick={toggleFn}
            >
                <div className={`${styles.cell} ${styles.cell_first}`}>
                <div className={styles.name_container}>
                    {bonusTag ?
                        <div className={styles.bonus_icon}>
                            <Icon name="bonus.svg" alt="" />
                        </div>
                        :
                        <div
                            className={`${styles.img_container} ${fallbackLogo ? styles.img_container_fallback : ''} ${token ? styles.img_container_token : isClaim ? styles.img_container_claim : ''}`}
                            style={fallbackLogo ? {} : isClaim ? (token?.bg ? { background: token.bg } : {}) : { background: imgBg || 'white' }}
                        >
                            {fallbackLogo ?
                                <div className={`${styles.fallback_logo} ${fallbackLogo.length === 2 ? styles.fallback_logo_two_letters : ''}`}>{fallbackLogo}</div>
                                :
                                <img
                                    style={{ height: isClaim ? 'auto' : '100%', clipPath: token?.clipPath }}
                                    className={`${styles.img} ${token ? styles.img_token : isClaim ? styles.img_claim : ''}`}
                                    src={token?.src ?? imgSrc}
                                    // Decorative: the name is printed beside it.
                                    alt=""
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
                    }
                    {bonusTag ?
                        <div className={styles.bonus_name}>
                            <span className={styles.purchase_name}>{name}</span>
                            <span className={styles.bonus_tag}>{bonusTag}</span>
                        </div>
                        :
                        <span className={styles.purchase_name}>{name}</span>
                    }
                </div>
                </div>
                <div className={styles.cell}>
                    <span className={styles.date}>{date}</span>
                </div>
                <div className={styles.cell}>
                    <div className={styles.amount}>
                        {totalEstimatedUsd ?
                            <>
                                <span>{tokenAmount}</span>
                                {
                                    totalEstimatedUsd !== 0 ?
                                        <>
                                            <span>/</span>
                                            <span>{totalEstimatedUsd}</span>
                                        </>
                                        :
                                        null
                                }
                            </>
                            :
                            <span>{tokenAmount}</span>
                        }
                    </div>
                </div>
                <div className={styles.cell}>
                    <div className={`${styles.status} ${pending ? styles.pending : styles[status.toLowerCase()] || ''}`}>{status}</div>
                </div>
                <div className={`${styles.cell} ${styles.cell_details}`}>
                    {/* The keyboard's way into the row: it has no handler of
                        its own, its click bubbles to the row's toggle. */}
                    <button
                        id="history-desktop-details-btn"
                        type="button"
                        className={`${styles.details_btn} ${isActive ? styles.rotate : ''}`}
                        aria-label={`${detailsLabel}: ${name}`}
                        aria-expanded={isActive}
                        aria-controls={panelId}
                    >
                        <Icon name="arrow-down.svg" alt="" />
                    </button>
                </div>
            </div>
            {isActive && (
                <div id={panelId} className={styles.description_container}>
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
                                                {item[0] ? <><b>{item[0]}</b> - </> : null}{item[1]}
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

const HistoryDesktop = () => {
    const { rows, isOpen, toggleRow, view, goToView, goBack, labels } = useHistoryDesktop()
    const [imgExists, setImgExists] = useState(true)

    return (
        <div className={styles.container}>
            <main className={styles.main}>
            {/* Same row as the home page; switching view leaves for it. */}
            <Dashboard
                view={view}
                onViewChange={goToView}
            />
            <div className={styles.toolbar}>
            <Link
                id="history-desktop-back-btn"
                className={styles.back_btn}
                to='..'
                onClick={e => { e.preventDefault(); goBack() }}
            >
                <span className={styles.back_icon}>
                    <Icon name="arrow-left.svg" alt="" />
                </span>
                <span className={styles.back_btn_text}>
                    {labels.back}
                </span>
            </Link>
                <h1 className={styles.title}>{labels.title}</h1>
            </div>
            {rows.length ? (
                    <div className={styles.table_scroll}>
                    <div className={styles.table}>
                        <div className={styles.table_header}>
                            {/* Every label is a platform's to rename (SOLFLARE
                                and GERO both do); DEFAULT holds the wording the
                                rest fall back to. */}
                            <span className={styles.table_header_cell}>{labels.colPurchase}</span>
                            <span className={styles.table_header_cell}>{labels.colDate}</span>
                            <span className={styles.table_header_cell}>{labels.colAmount}</span>
                            <span className={styles.table_header_cell}>{labels.colStatus}</span>
                            <span className={styles.table_header_cell}>{labels.colDetails}</span>
                        </div>
                        {
                            rows.map((item, i) =>
                                <Row
                                    key={`history-${i}`}
                                    isActive={isOpen(i)}
                                    toggleFn={() => toggleRow(i, item)}
                                    panelId={`history-desktop-details-${i}`}
                                    detailsLabel={labels.colDetails}
                                    {...item}
                                />
                            )
                        }
                    </div>
                    </div>
            ) : (
                <div className={styles.empty_container}>
                    <div className={styles.placeholder}>
                        {imgExists ? (
                            <Icon
                                name="no-history.svg"
                                alt=""
                                onError={() => setImgExists(false)}
                            />
                        ) : null}
                        <div className={styles.empty_history}>{labels.emptyHistory}</div>
                    </div>
                </div>
            )}
            </main>
        </div>
    )
}

export default HistoryDesktop;