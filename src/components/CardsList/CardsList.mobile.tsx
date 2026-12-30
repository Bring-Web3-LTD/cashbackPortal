/** Mobile retailer list + infinite scroll + T&C modal flow. Pure UI — logic
 * in useCardsList. */
import MobileRetailerCard from '../RetailerCard/RetailerCard.mobile'
import MobileRetailerCardModal from '../RetailerCardModal/RetailerCardModal.mobile'
import MobileLegalBar from '../LegalBar/LegalBar.mobile'
import LoginModal from '../Modals/LoginModal/LoginModal'
import { useCardsList, CardsListProps } from './useCardsList'
import styles from './styles.mobile.module.css'

const SKELETON_ROWS = 8

const CardsList = (props: CardsListProps) => {
    const { retailers, metadata, isLoading, hasNextPage, isSearching } = props
    const {
        sentinelRef,
        activeRetailer,
        activeTerms,
        redirectLink,
        failed,
        retry,
        activeIconPath,
        handleCardClick,
        handleCancel,
        handleGoToShop,
        loginOpen,
        onConnect,
        closeLogin,
    } = useCardsList(props)

    if (isLoading || !metadata) {
        return (
            <div className={styles.listWrap}>
                <div className={styles.list}>
                    {Array.from({ length: SKELETON_ROWS }, (_, i) => (
                        <div key={i} className={styles.skeleton_card} aria-hidden="true">
                            <div className={styles.skeleton_left}>
                                <div className={styles.skeleton_logo} />
                                <div className={styles.skeleton_text}>
                                    <div className={`${styles.skeleton_bar} ${styles.skeleton_bar_short}`} />
                                    <div className={`${styles.skeleton_bar} ${styles.skeleton_bar_long}`} />
                                </div>
                            </div>
                            <div className={styles.skeleton_shop} />
                        </div>
                    ))}
                    <MobileLegalBar />
                </div>
                <span className={styles.bottomFog} aria-hidden="true" />
            </div>
        )
    }

    return (
        <>
            <div className={styles.listWrap}>
                <div className={styles.list}>
                    {retailers.map((retailer) => (
                        <MobileRetailerCard
                            key={retailer.id}
                            retailer={retailer}
                            iconPath={`${metadata.retailerIconBasePath}${retailer.iconPath}${metadata.iconQueryParam}`}
                            onClick={handleCardClick}
                            isSearching={isSearching}
                        />
                    ))}
                    {hasNextPage ? <div ref={sentinelRef} className={styles.sentinel} aria-hidden="true" /> : null}
                    <MobileLegalBar />
                </div>
                <span className={styles.bottomFog} aria-hidden="true" />
            </div>
            <MobileRetailerCardModal
                open={activeRetailer !== null}
                retailer={activeRetailer}
                iconPath={activeIconPath}
                terms={activeTerms}
                redirectLink={redirectLink}
                failed={failed}
                onRetry={retry}
                onCancel={handleCancel}
                onGoToShop={handleGoToShop}
            />
            <LoginModal open={loginOpen} onConnect={onConnect} closeFn={closeLogin} />
        </>
    )
}

export default CardsList
