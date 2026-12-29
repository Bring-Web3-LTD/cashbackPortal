/*
 * More — bottom-sheet overlay. Holds the three help actions (Need Help?,
 * Missing Reward, What's This?) above the full reward history. The previous
 * page renders behind a darkening layer. Pure UI — logic in useHistoryPage.
 *
 * `only="pending"` renders the same sheet as the dashboard's Pending view:
 * the rows filtered to that status, with the help actions dropped.
 */
import BalanceError from '../../components/BalanceError/BalanceError'
import MobileHeader from '../../components/Header/Header.mobile'
import MobileHistoryItem from '../../components/HistoryItem/HistoryItem.mobile'
import MobileHome from '../Home/Home.mobile'
import { useHistoryPage } from './useHistoryPage'
import styles from './styles.mobile.module.css'

interface Props {
    only?: 'pending'
}

const MobileHistory = ({ only }: Props) => {
    const {
        labels,
        rows,
        isLoading,
        showError,
        openId,
        close,
        onToggle,
        goToFaq,
        goToWhatsThis,
        openSupport,
    } = useHistoryPage(only)

    return (
        <div className={styles.root} data-testid={only ? `mobile-${only}` : 'mobile-history'}>
            {/* Previous page, rendered behind and made inert. */}
            <div className={styles.behind} aria-hidden="true">
                <MobileHome />
            </div>

            {/* Darkening layer over the previous page. */}
            <div className={styles.darken} aria-hidden="true" onClick={close} />

            {/* Bottom-sheet overlay. Focusable from code only: BalanceError hands it the focus. */}
            <div className={styles.sheet} role="dialog" aria-modal="true" tabIndex={-1}>
                <MobileHeader title={labels.title} onClose={close} titleClassName={styles.headerTitle} />
                <main className={styles.content}>
                    {only ? null : (
                        <div className={styles.actions}>
                            <button type="button" className={styles.actionBtn} onClick={goToFaq}>
                                {labels.needHelp}
                            </button>
                            <button type="button" className={styles.actionBtn} onClick={openSupport}>
                                {labels.missingReward}
                            </button>
                            <button type="button" className={styles.actionBtn} onClick={goToWhatsThis}>
                                {labels.whatsThis}
                            </button>
                        </div>
                    )}

                    <div className={styles.body}>
                        {showError ? <BalanceError mobile /> : isLoading ? null : rows.length === 0 ? (
                            <div className={styles.empty}>
                                <p className={styles.emptyText}>{labels.empty}</p>
                            </div>
                        ) : (
                            <>
                                <p className={styles.intro}>{labels.rewardHistory}</p>
                                <div className={styles.list}>
                                    {rows.map((row) => (
                                        <MobileHistoryItem
                                            key={row.id}
                                            row={row}
                                            isOpen={openId === row.id}
                                            onToggle={() => onToggle(row.id)}
                                        />
                                    ))}
                                </div>
                            </>
                        )}
                    </div>
                </main>
            </div>
        </div>
    )
}

export default MobileHistory
