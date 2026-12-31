/**
 * The retailer grid, a full screen of placeholders while it loads, or a message
 * when there is nothing to show. Beside any of them, the deal that opens by
 * itself after a connect.
 * Pure UI — logic in useCardsListDesktop.
 */
import styles from './styles.module.css'
import RetailerCard from '../RetailerCard/RetailerCard'
import RetailerCardSkeleton from '../RetailerCard/RetailerCardSkeleton'
import ListMessage, { type ListMessageProps } from '../ListMessage/ListMessage'
import { useCardsListDesktop } from './useCardsListDesktop'

interface Metadata {
    iconQueryParam: string
    generalTermsUrl: string
    topGeneralTermsUrl: string
    retailerIconBasePath: string
    retailerTermsBasePath: string
}

interface Props {
    retailers: Retailer[]
    metadata: Metadata | undefined
    loading: boolean
    search: ReactSelectOptionType | null
    isDemo: boolean
    /** Why there are no cards to show, once that is known. */
    message: ListMessageProps | null
}

const CardsList = ({ retailers, metadata, loading, search, isDemo, message }: Props) => {
    const { showSkeleton, waitForWallet, resumedCard, closeResumed } = useCardsListDesktop({
        generalTermsUrl: metadata?.generalTermsUrl,
        topGeneralTermsUrl: metadata?.topGeneralTermsUrl,
        loading,
        hasMetadata: Boolean(metadata),
    })

    const renderList = () => {
        if (message && !loading) return <ListMessage {...message} />

        if (showSkeleton || !metadata) {
            return (
                <div className={styles.container}>
                    {Array.from({ length: 25 }, (_, i) => (
                        <RetailerCardSkeleton key={i} />
                    ))}
                </div>
            )
        }

        return (
            <div id="cards-list" className={styles.container}>
                {retailers.map(retailer => {
                    const cardProps = {
                        ...retailer,
                        ...metadata,
                        isDemo,
                        search,
                        termsUrl: `${metadata.retailerTermsBasePath}${retailer.termsPath}`,
                        iconPath: `${metadata.retailerIconBasePath}${retailer.iconPath}${metadata.iconQueryParam}`,
                    }
                    return (
                        <RetailerCard
                            key={retailer.id}
                            {...cardProps}
                            onWaitForWallet={(waiting) => waitForWallet(waiting ? cardProps : null)}
                        />
                    )
                })}
            </div>
        )
    }

    return (
        <>
            {/* Always first and outside the grid, so the open deal stays
                mounted when the placeholders change to cards. */}
            {resumedCard ? <RetailerCard {...resumedCard} onResumedClose={closeResumed} /> : null}
            {renderList()}
        </>
    )
}

export default CardsList
