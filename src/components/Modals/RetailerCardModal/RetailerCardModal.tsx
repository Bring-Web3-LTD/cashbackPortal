import styles from './styles.module.css'
import Modal from '../../Modal/Modal'
import TermsMarkdown from '../../TermsMarkdown/TermsMarkdown'
import { ComponentProps } from 'react'
import { isDesktop } from 'react-device-detect'
import Icon from '../../Icon/Icon'
import CountryLine from '../../CountryLine/CountryLine'
import CountryPicker from '../../CountryPicker/LazyCountryPicker'
import { useRetailerCardModalDesktop } from './useRetailerCardModalDesktop'

interface Props extends Omit<ComponentProps<typeof Modal>, 'children' | 'label'> {
    backgroundColor?: string | undefined,
    iconPath: string
    name: string
    cashback: string
    terms: string
    redirectLink: string
    /** The store link or the terms could not load: offers to try again. */
    failed: boolean
    onRetry: () => void
    iframeUrl?: string
    token?: string
    domain?: string
    followups?: unknown[]
    fallbackLogo?: string
}

// The terms view can sit on its own surface, separate from the rest of the
// modal. Both fall back to the shell the modal already uses, so platforms that
// set neither are unchanged.
const termsShellOverrides = {
    '--custom-modal-bg': 'var(--modal-terms-bg, var(--retailer-custom-modal-bg, var(--modal-bg)))',
    '--custom-modal-radius': 'var(--modal-terms-radius, var(--retailer-custom-modal-radius, var(--modal-radius)))',
}

const RetailerCardModal = ({
    open,
    closeFn,
    backgroundColor,
    iconPath,
    name,
    cashback,
    terms,
    redirectLink,
    failed,
    onRetry,
    iframeUrl,
    token,
    domain,
    followups,
    fallbackLogo: fallbackLogoProp
}: Props) => {

    const {
        showTerms,
        showingTerms,
        openTerms,
        closeTerms,
        countryLine,
        pickerOpen,
        currentCountry,
        closePicker,
        fallbackLogo,
        useFallbackLogo,
        onClose,
        onRetryClick,
        activate,
        labels,
    } = useRetailerCardModalDesktop({
        closeFn, onRetry, name, cashback, iframeUrl, token, domain, followups, fallbackLogo: fallbackLogoProp,
    })

    if (isDesktop && !showTerms && pickerOpen) {
        return (
            <Modal
                className={`${styles.retailer_overlay} ${styles.retailer_overlay_desktop}`}
                contentClassName={styles.shell_picker}
                closeBtnClassName={styles.close}
                open={open}
                label={name}
                closeFn={onClose}
            >
                <CountryPicker currentCountry={currentCountry} onBack={closePicker} />
            </Modal>
        )
    }

    if (isDesktop && !showTerms) {
        return (
            <Modal
                showCloseBtn={!showingTerms}
                className={`${styles.retailer_overlay} ${styles.retailer_overlay_desktop}`}
                contentClassName={showingTerms ? styles.shell_terms : `${styles.shell} ${countryLine ? styles.shell_country : ''}`}
                closeBtnClassName={styles.close}
                style={showingTerms ? termsShellOverrides : undefined}
                open={open}
                label={name}
                closeFn={onClose}
            >
                {showingTerms && (
                    <button
                        id="retailer-modal-back-btn"
                        className={styles.back_btn}
                        onClick={closeTerms}
                    >
                        <span className={styles.back_icon}>
                            <Icon name="arrow-left.svg" alt="" />
                        </span>
                        <span className={styles.back_btn_text}>
                            {labels.back}
                        </span>
                    </button>
                )}
                {!showingTerms && <div className={styles.header} />}
                <div className={styles.modal_container}>
                    {/* Swapped outright, not animated. Both framer modes read as
                        a fault here: `wait` empties the shell for the length of
                        the exit, and `popLayout` keeps both panels mounted so
                        the leaving text slides across the arriving text for
                        200ms. Measuring the box proved nothing moves or re-wraps
                        - the overlap itself was what looked like the wording
                        settling. The shell is a fixed 288, so an instant swap
                        has nothing to blink. */}
                    {showingTerms ? (
                            <div className={styles.modal}>
                                {terms ? (
                            <TermsMarkdown
                                terms={terms}
                                className={`${styles.markdown} ${styles.markdown_short}`}
                            />
                                ) : failed ? (
                                    <div className={`${styles.markdown} ${styles.center} ${styles.panel_error}`}>
                                        <span role="alert">{labels.error}</span>
                                        <button
                                            id="retailer-modal-terms-retry-btn"
                                            type="button"
                                            className={styles.start_btn}
                                            onClick={onRetryClick}
                                        >
                                            {labels.tryAgain}
                                        </button>
                                    </div>
                                ) : (
                                    <div className={`${styles.markdown} ${styles.center}`}>
                                        Loading...
                                    </div>
                                )}
                            </div>
                        ) : (
                            <div className={styles.go_shop}>
                                <div className={styles.content}>
                                    <div className={styles.body}>
                                        <div className={styles.text_section}>
                                            <div className={styles.provider}>
                                                <div className={styles.avatar}>
                                                    <div
                                                        className={styles.avatar_image}
                                                        style={{ backgroundColor: backgroundColor || 'white' }}
                                                    >
                                                        {fallbackLogo ?
                                                            <div className={styles.avatar_fallback}>{fallbackLogo}</div>
                                                            :
                                                            <img
                                                                className={styles.avatar_logo}
                                                                loading='eager'
                                                                src={iconPath}
                                                                alt={`${name} logo`}
                                                                onError={useFallbackLogo}
                                                            />
                                                        }
                                                    </div>
                                                </div>
                                                <div className={styles.wrapper}>
                                                    <div className={styles.title_row}>
                                                        <div className={styles.title}>
                                                            {labels.shopAndEarn}
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                                <div className={styles.footer}>
                                    {redirectLink && terms ?
                                        <a
                                            id="retailer-modal-start-shopping-btn"
                                            className={styles.start_btn}
                                            onClick={activate}
                                            href={redirectLink}
                                            target='_blank'
                                            rel="noopener noreferrer"
                                        >
                                            {labels.startShopping}
                                        </a>
                                        : failed ?
                                        <button
                                            id="retailer-modal-retry-btn"
                                            type="button"
                                            className={styles.start_btn}
                                            onClick={onRetryClick}
                                        >
                                            {labels.tryAgain}
                                        </button>
                                        :
                                        <button
                                            id="retailer-modal-loading-btn"
                                            className={`${styles.start_btn} ${styles.loading_btn}`}
                                            disabled={true}
                                            aria-label={labels.loadingBtn}
                                        >
                                            <span className={styles.loader} />
                                        </button>
                                    }
                                    {/* The error takes the place of the consent words:
                                        there is nothing to agree to until it loads. */}
                                    <div className={styles.terms}>
                                        <span className={styles.terms_text}>
                                            {failed ?
                                                <span className={styles.error} role="alert">{labels.error}</span>
                                                :
                                                labels.termsConsent
                                            }{' '}
                                            <button
                                                id="retailer-modal-terms-btn"
                                                className={styles.terms_btn}
                                                onClick={openTerms}
                                            >{labels.termsAndExclusions}</button>
                                        </span>
                                    </div>
                                    {countryLine && <CountryLine line={countryLine} className={styles.declaration} />}
                                </div>
                            </div>
                        )}
                </div>
            </Modal>
        )
    }

    if (pickerOpen) {
        return (
            <Modal
                className={styles.retailer_overlay}
                open={open}
                label={name}
                closeFn={onClose}
            >
                <div className={styles.picker_full}>
                    <CountryPicker currentCountry={currentCountry} onBack={closePicker} />
                </div>
            </Modal>
        )
    }

    return (
        <Modal
            className={styles.retailer_overlay}
            open={open}
            label={name}
            closeFn={onClose}
        >
            <div className={styles.modal}>
                <div className={styles.full}>
                    <div
                        className={styles.logo_container}
                        style={{ backgroundColor: backgroundColor || 'white' }}
                    >
                        {fallbackLogo ?
                            <div className={styles.fallback_logo}>{fallbackLogo}</div>
                            :
                            <img
                                className={styles.logo}
                                loading='eager'
                                src={iconPath}
                                alt={`${name} logo`}
                                onError={useFallbackLogo}
                            />
                        }
                    </div>
                    <div className={styles.details}>
                        <div className={styles.retailer_name}>Shop at {name}</div>
                        <div className={styles.cashback_rate}>
                            Up to {cashback} cashback
                        </div>
                    </div>
                </div>
                {terms ?
                    <TermsMarkdown
                        terms={terms}
                        className={styles.markdown}
                    />
                    :
                    <div className={`${styles.markdown} ${styles.center}`}>
                        {failed ? null : 'Loading...'}
                    </div>
                }
                {redirectLink && terms ?
                    <a
                        id="retailer-modal-start-shopping-mobile-btn"
                        className={styles.start_btn}
                        onClick={activate}
                        href={redirectLink}
                        target='_blank'
                    >
                        {labels.startShopping}
                    </a>
                    : failed ?
                    <button
                        id="retailer-modal-retry-mobile-btn"
                        type="button"
                        className={styles.start_btn}
                        onClick={onRetryClick}
                    >
                        {labels.tryAgain}
                    </button>
                    :
                    <button
                        id="retailer-modal-loading-mobile-btn"
                        className={styles.start_btn}
                        disabled={true}
                    >
                        {labels.loadingBtn}
                    </button>
                }
                {failed ?
                    <div className={`${styles.consent_txt} ${styles.error_full}`} role="alert">{labels.error}</div>
                    :
                    <div className={styles.consent_txt}>
                        By clicking Go Shopping, you accept the {labels.termsAndExclusions} above.
                    </div>
                }
                {countryLine && <CountryLine line={countryLine} className={styles.declaration_full} />}
            </div>
        </Modal>
    )
}

export default RetailerCardModal