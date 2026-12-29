/**
 * Stands in for the balance, or for the history that comes with it, when it
 * could not load. Pure UI, shared by both layouts; logic in useBalanceError.
 */
import { useBalanceError } from './useBalanceError'
import styles from './styles.module.css'

interface Props {
    /** A row that fills the dashboard bar, instead of a centered block. */
    bar?: boolean
    mobile?: boolean
    /** The same error is already announced elsewhere on the page. */
    silent?: boolean
}

const BalanceError = ({ bar, mobile, silent }: Props) => {
    const { retryRef, busy, retry, labels } = useBalanceError()

    return (
        <div className={[styles.root, bar && styles.bar, mobile && styles.mobile].filter(Boolean).join(' ')}>
            {/* A new element after each try, so a second failure is announced too. */}
            <p key={busy ? 'busy' : 'failed'} className={styles.text} role={silent || busy ? undefined : 'alert'}>
                {labels.error}
            </p>
            <button
                id={bar ? 'dashboard-balance-retry-btn' : 'history-balance-retry-btn'}
                ref={retryRef}
                type="button"
                className={styles.retry_btn}
                // aria-disabled, not disabled: a disabled button loses the focus
                aria-disabled={busy || undefined}
                onClick={busy ? undefined : retry}
            >
                {labels.tryAgain}
            </button>
        </div>
    )
}

export default BalanceError
