/**
 * The Go Shopping popup's country line. Pure UI: the popup's hook builds
 * `line` with useCountryLine. Type and color come from the popup's own legal
 * text through `className`, so the line follows every platform theme.
 */
import styles from './styles.module.css'
import type { CountryLineData } from './useCountryLine'

interface Props {
    line: CountryLineData
    className?: string
    /** The mobile sheet: a 44px touch target. */
    mobile?: boolean
}

const CountryLine = ({ line, className, mobile }: Props) => (
    <p className={[styles.line, className].filter(Boolean).join(' ')}>
        {line.before && <>{line.before}{' '}</>}
        {line.onChange ? (
            <button
                ref={line.buttonRef}
                id="retailer-modal-country-btn"
                type="button"
                className={`${styles.country} ${styles.country_btn} ${mobile ? styles.country_btn_mobile : ''}`}
                aria-label={line.changeLabel}
                // aria-disabled, not disabled: it keeps the focus Back hands it
                aria-disabled={line.saving || undefined}
                title={line.fullName}
                onClick={line.onChange}
            >
                {line.name}
            </button>
        ) : line.fullName ? (
            // The short code is for the eye only. A screen reader gets the
            // full name, so the sentence reads as a sentence.
            <span className={styles.country}>
                <span aria-hidden="true" title={line.fullName}>{line.name}</span>
                <span className="sr_only">{line.fullName}</span>
            </span>
        ) : (
            <span className={styles.country}>{line.name}</span>
        )}
        {line.after && <>{' '}{line.after}</>}
    </p>
)

export default CountryLine
