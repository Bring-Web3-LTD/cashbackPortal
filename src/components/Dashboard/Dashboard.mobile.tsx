/** Generic mobile dashboard bar. Slots are driven by `firstTimeUser`,
 * `couponsEnabled`, `isHub` and `showPairWallet`, or give way to an error when
 * the balance could not load. Pure UI — logic in useDashboard. */
import BalanceError from '../BalanceError/BalanceError'
import Icon from '../Icon/Icon'
import { useDashboard, DashboardProps, DashboardMode } from './useDashboard.mobile'
import styles from './styles.mobile.module.css'

const TABS: DashboardMode[] = ['coupons', 'cashback']

type Tile = ReturnType<typeof useDashboard>['pending']

/**
 * One asset: its amount and symbol, its name below, the $ badge in the corner.
 * Two or more: their symbols (cut with "…") and "Total $x" below, no badge.
 */
const TileValue = ({ tile, total }: { tile: Tile; total: (amount: string) => string }) =>
    tile.multi ? (
        <span className={styles.tileValue}>
            <span className={styles.symbols}>{tile.multi.symbols}</span>
            <span className={styles.total}>{total(tile.multi.total)}</span>
        </span>
    ) : (
        <>
            <span className={styles.usd}>{tile.usd}</span>
            <span className={styles.tileValue}>
                <span className={styles.amountRow}>
                    <span className={styles.amount}>{tile.amount}</span>
                    <span className={styles.symbol}>{tile.symbol}</span>
                </span>
                {tile.name ? <span className={styles.name}>{tile.name}</span> : null}
            </span>
        </>
    )

const Dashboard = ({ mode, onModeChange, onClaim, onPairWallet }: DashboardProps) => {
    const {
        firstTimeUser,
        showError,
        couponsEnabled,
        isHub,
        showPairWallet,
        pending,
        claim,
        labels,
        goToPending,
        goToMore,
        goToWhatsThis,
    } = useDashboard()

    // The Hub without coupons, and any platform with neither coupons nor the
    // Pair Wallet pill, shows the Smart Cashback logo and a narrow What's This.
    const showBrand = !couponsEnabled && (isHub || !showPairWallet)

    return (
        <section className={styles.root} aria-label={labels.rewards}>
            {couponsEnabled ? (
                <div className={styles.tabs} role="tablist">
                    {TABS.map((tab) => (
                        <button
                            key={tab}
                            type="button"
                            role="tab"
                            aria-selected={mode === tab}
                            className={`${styles.tab} ${mode === tab ? styles.tabActive : ''}`}
                            onClick={() => onModeChange(tab)}
                        >
                            {labels[tab]}
                        </button>
                    ))}
                </div>
            ) : null}

            {showError ? <BalanceError bar mobile /> : firstTimeUser ? (
                <>
                    {showBrand ? (
                        <div className={styles.brand}>
                            <Icon
                                name="smart-cashback.svg"
                                className={styles.brandIcon}
                                aria-hidden="true"
                            />
                            <p className={styles.brandText}>{labels.smartCashback}</p>
                        </div>
                    ) : null}
                    {showPairWallet ? (
                        <button
                            type="button"
                            className={`${styles.pill} ${styles.pillAccent}`}
                            onClick={onPairWallet}
                        >
                            {labels.pairWallet}
                        </button>
                    ) : null}
                    <button
                        type="button"
                        className={`${styles.pill} ${isHub || showBrand ? styles.pillNarrow : ''}`}
                        onClick={goToWhatsThis}
                    >
                        {labels.whatsThis}
                    </button>
                </>
            ) : (
                <>
                    <button type="button" className={styles.tile} onClick={goToPending}>
                        <span className={styles.tileLabel}>{labels.pending}</span>
                        <TileValue tile={pending} total={labels.total} />
                    </button>
                    <button type="button" className={`${styles.tile} ${styles.tileClaim}`} onClick={onClaim}>
                        <span className={styles.tileLabel}>{labels.claim}</span>
                        <TileValue tile={claim} total={labels.total} />
                    </button>
                </>
            )}

            <button
                type="button"
                className={styles.iconBtn}
                onClick={goToMore}
                aria-label={labels.more}
            >
                <Icon
                    name={firstTimeUser ? 'chat.svg' : 'more-dots.svg'}
                    className={firstTimeUser ? styles.chatIcon : styles.moreIcon}
                    aria-hidden="true"
                />
            </button>
        </section>
    )
}

export default Dashboard
