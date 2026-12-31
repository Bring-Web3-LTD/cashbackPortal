/**
 * One retailer tile in the grid: logo, name and cashback rate, opening the
 * terms modal on click. With `onResumedClose` there is no tile, only the deal
 * that opens by itself after a connect. Pure UI — logic in useRetailerCardDesktop.
 */
import styles from './styles.module.css'
import RetailerCardModal from '../Modals/RetailerCardModal/RetailerCardModal'
import LoginModal from '../Modals/LoginModal/LoginModal'
import { useRetailerCardDesktop } from './useRetailerCardDesktop'

export interface RetailerCardProps extends Retailer {
    topGeneralTermsUrl: string
    generalTermsUrl: string
    termsUrl: string
    search: ReactSelectOptionType | null
    isDemo: boolean
}

interface Props extends RetailerCardProps {
    onWaitForWallet?: (waiting: boolean) => void
    onResumedClose?: () => void
}

const RetailerCard = ({
    id,
    iconPath,
    name,
    displayName,
    section,
    backgroundColor,
    maxCashback,
    cashbackSymbol,
    cashbackCurrency,
    termsUrl,
    topGeneralTermsUrl,
    generalTermsUrl,
    search,
    isDemo,
    onWaitForWallet,
    onResumedClose,
}: Props) => {
    const {
        label,
        cashback,
        offerName,
        cardLabel,
        isBig,
        fallbackLogo,
        useFallbackLogo,
        handleClick,
        terms,
        redirectLink,
        failed,
        retry,
        popupData,
        modalOpen,
        closeModal,
        loginOpen,
        onConnect,
        closeLogin,
        installPrompt,
    } = useRetailerCardDesktop({
        id, name, displayName, section, maxCashback, cashbackSymbol, cashbackCurrency,
        termsUrl, topGeneralTermsUrl, generalTermsUrl, search, isDemo,
        onWaitForWallet, onResumedClose,
    })

    return (
        <>
            {/* A real button, so Tab reaches the card and Enter / Space open
                it. Spans inside: a button may only hold phrasing content. */}
            {onResumedClose ? null : (
                <button
                    type="button"
                    id={`retailer-card-${name}`}
                    className={styles.card}
                    aria-label={cardLabel}
                    onClick={handleClick}
                >
                    {isBig ? <span className={styles.flag}>{cashback}</span> : null}
                    <span
                        id={`retailer-logo-container-${name}`}
                        className={fallbackLogo ? styles.fallback_logo_container : styles.logo_container}
                        style={!fallbackLogo ? { backgroundColor: backgroundColor || 'white' } : undefined}
                    >
                        {fallbackLogo ?
                            <span className={`${styles.fallback_logo} ${fallbackLogo.length === 2 ? styles.fallback_logo_two_letters : ''}`}>{fallbackLogo}</span>
                            :
                            <img
                                id={`retailer-logo-${name}`}
                                className={styles.logo}
                                loading='eager'
                                src={iconPath}
                                alt=""
                                onError={useFallbackLogo}
                            />
                        }
                    </span>
                    <span id={`retailer-name-${name}`} className={styles.retailer_name}>{offerName}</span>
                    <span id={`retailer-cashback-rate-${name}`} className={styles.cashback_rate}>Up to {cashback} cashback</span>
                </button>
            )}
            <RetailerCardModal
                open={modalOpen}
                closeFn={closeModal}
                {...(!fallbackLogo && { backgroundColor })}
                iconPath={iconPath}
                name={label}
                cashback={cashback}
                terms={terms}
                redirectLink={redirectLink}
                failed={failed}
                onRetry={retry}
                fallbackLogo={fallbackLogo}
                {...popupData}
            />
            <LoginModal
                open={loginOpen}
                onConnect={onConnect}
                closeFn={closeLogin}
                install={installPrompt}
            />
        </>
    )
}

export default RetailerCard
