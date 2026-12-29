/** Mobile T&C modal: retailer logo, cashback pill, terms, then Cancel + Go to shop (a target="_blank" anchor to the pre-fetched redirect URL so it opens a top-level tab). */
/** Mobile T&C modal: retailer logo, cashback pill, terms, then Cancel + Go to
 * shop (a target="_blank" anchor to the pre-fetched redirect URL so it opens a
 * top-level tab). Pure UI — logic in useRetailerCardModal. */
import { createPortal } from 'react-dom'
import TermsMarkdown from '../TermsMarkdown/TermsMarkdown'
import CountryLine from '../CountryLine/CountryLine'
import CountryPicker from '../CountryPicker/LazyCountryPicker'
import { useRetailerCardModal, RetailerCardModalProps } from './useRetailerCardModal'
import styles from './styles.mobile.module.css'

const RetailerCardModal = (props: RetailerCardModalProps) => {
    const { open, retailer, iconPath, terms, redirectLink, failed, onCancel } = props
    const {
        labels,
        dialogRef,
        fallbackLogo,
        onLogoError,
        isNavigating,
        onRetryClick,
        onGoToShopClick,
        cashback,
        tokenSymbol,
        touLink,
        countryLine,
        pickerOpen,
        currentCountry,
        closePicker,
    } = useRetailerCardModal(props)

    // Portal to <body> so ancestor `transform`s (framer-motion on the
    // MobileOutlet root) don't make `position: fixed` resolve against the
    // width-capped layout container instead of the viewport — which would
    // push the action buttons below the visible area.
    return createPortal(
        <>
            {open && retailer ? (
                <div
                    className={styles.backdrop}
                    onClick={onCancel}
                >
                    <div
                        ref={dialogRef}
                        tabIndex={-1}
                        className={styles.panel}
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="mobile-retailer-modal-title"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <header className={styles.header}>
                            <h2 id="mobile-retailer-modal-title" className={styles.header_title}>
                                {labels.title}
                            </h2>
                        </header>

                        {pickerOpen ? (
                        <div className={styles.picker}>
                            <CountryPicker mobile currentCountry={currentCountry} onBack={closePicker} />
                        </div>
                        ) : (
                        <div className={styles.body}>
                            <div className={styles.text}>
                                <div className={styles.retailer}>
                                    <div
                                        className={styles.logo}
                                        style={
                                            !fallbackLogo
                                                ? { backgroundColor: retailer.backgroundColor || 'white' }
                                                : undefined
                                        }
                                    >
                                        {fallbackLogo ? (
                                            <span
                                                className={`${styles.fallback} ${
                                                    fallbackLogo.length === 2 ? styles.fallback_two : ''
                                                }`}
                                            >
                                                {fallbackLogo}
                                            </span>
                                        ) : (
                                            <img
                                                className={styles.logo_img}
                                                src={iconPath}
                                                alt={`${retailer.displayName} logo`}
                                                onError={onLogoError}
                                            />
                                        )}
                                    </div>
                                    <div className={styles.retailer_info}>
                                        <span className={styles.name}>{retailer.displayName}</span>
                                        <span className={styles.cashback_pill}>
                                            {labels.upTo} {cashback} {labels.in} {tokenSymbol}
                                        </span>
                                    </div>
                                </div>

                                <section className={styles.terms_box}>
                                    <h3 className={styles.terms_title}>{labels.termsTitle}</h3>
                                    <div className={styles.terms_body}>
                                        {terms ? (
                                            <TermsMarkdown terms={terms} />
                                        ) : failed ? null : (
                                            <span className={styles.terms_loading}>{labels.loading}</span>
                                        )}
                                    </div>
                                </section>
                            </div>

                            <div className={styles.footer}>
                                <div className={styles.actions}>
                                    <button
                                        type="button"
                                        className={`${styles.cancel_btn} ${(isNavigating || !(failed || (redirectLink && terms))) ? styles.cancel_btn_processing : ''}`}
                                        disabled={isNavigating}
                                        onClick={onCancel}
                                    >
                                        {labels.cancel}
                                    </button>
                                    {redirectLink && terms ? (
                                        <a
                                            className={styles.shop_btn}
                                            href={redirectLink}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            aria-busy={isNavigating}
                                            // Keeps its name while the spinner
                                            // stands in for the words.
                                            aria-label={labels.goToShop}
                                            onClick={onGoToShopClick}
                                        >
                                            {isNavigating ? (
                                                <span className={styles.spinner} aria-hidden="true" />
                                            ) : (
                                                labels.goToShop
                                            )}
                                        </a>
                                    ) : failed ? (
                                        <button
                                            type="button"
                                            className={styles.shop_btn}
                                            onClick={onRetryClick}
                                        >
                                            {labels.tryAgain}
                                        </button>
                                    ) : (
                                        <button
                                            type="button"
                                            className={styles.shop_btn}
                                            disabled
                                            aria-label={labels.goToShop}
                                        >
                                            <span className={styles.spinner} aria-hidden="true" />
                                        </button>
                                    )}
                                </div>
                                {/* The error takes the place of the consent words:
                                    there is nothing to agree to until it loads. */}
                                <p className={failed ? styles.error : styles.disclaimer}>
                                    {failed ? <span role="alert">{labels.error}</span> : labels.agreeTerms}{' '}
                                    {touLink ? (
                                        <a
                                            href={touLink}
                                            target="_blank"
                                            rel="noreferrer"
                                            className={styles.disclaimer_link}
                                            onClick={e => e.stopPropagation()}
                                        >
                                            {labels.termsWord}
                                        </a>
                                    ) : failed ? null : (
                                        <span className={styles.disclaimer_link}>{labels.termsWord}</span>
                                    )}
                                </p>
                                {countryLine && <CountryLine mobile line={countryLine} className={styles.declaration} />}
                            </div>
                        </div>
                        )}
                    </div>
                </div>
            ) : null}
        </>,
        document.body,
    )
}

export default RetailerCardModal
