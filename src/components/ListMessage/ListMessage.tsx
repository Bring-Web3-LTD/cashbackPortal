/**
 * What stands in for the retailer cards when there are none to show: the list
 * (or its next page) could not load, or nothing matches. Pure UI, shared by
 * both layouts.
 */
import styles from './styles.module.css'

export interface ListMessageProps {
    text: string
    hint?: string
    /** Makes it an error with a retry button. */
    retry?: {
        label: string
        /** Trying again now: the button stays, so it keeps the focus. */
        busy?: boolean
        onClick: () => void
    }
}

interface Props extends ListMessageProps {
    /** Under loaded cards, instead of in their place. */
    inline?: boolean
    mobile?: boolean
}

const ListMessage = ({ text, hint, retry, inline, mobile }: Props) => (
    <div className={[styles.message, inline && styles.inline, mobile && styles.mobile].filter(Boolean).join(' ')}>
        <div role={retry ? 'alert' : 'status'}>
            <p className={styles.text}>{text}</p>
            {hint ? <p className={styles.hint}>{hint}</p> : null}
        </div>
        {retry ? (
            <button
                id="retailers-retry-btn"
                type="button"
                className={styles.retry_btn}
                // aria-disabled, not disabled: a disabled button loses the focus
                aria-disabled={retry.busy || undefined}
                onClick={retry.busy ? undefined : retry.onClick}
            >
                {retry.label}
            </button>
        ) : null}
    </div>
)

export default ListMessage
