/** Mobile portal home page: title + dashboard bar + filter row (categories /
 * search / chip) + retailer list + claim modal. Pure UI — logic in useHomePage. */
import AccountMenu from '../../components/AccountMenu/AccountMenu'
import MobileDashboard from '../../components/Dashboard/Dashboard.mobile'
import MobileCategories from '../../components/Categories/Categories.mobile'
import MobileSearchBar from '../../components/Search/Search.mobile'
import MobileFilterChip from '../../components/FilterChip/FilterChip.mobile'
import MobileCardsList from '../../components/CardsList/CardsList.mobile'
import MobileLegalBar from '../../components/LegalBar/LegalBar.mobile'
import MobileClaimModal from '../../components/ClaimModal/ClaimModal.mobile'
import MobilePairWalletModal from '../../components/PairWalletModal/PairWalletModal.mobile'
import { useHomePage } from './useHomePage'
import styles from './styles.mobile.module.css'

const MobileHome = () => {
    const {
        labels,
        mode,
        setMode,
        couponsIframeSrc,
        category,
        setCategory,
        searchOpen,
        setSearchOpen,
        searchTyping,
        setSearchTyping,
        searchChip,
        isSearching,
        suggestions,
        showDropdown,
        showNoResults,
        handleCloseSearch,
        handleSelectSuggestion,
        handleClearSearchChip,
        categories,
        isLoadingCategories,
        retailers,
        metadata,
        isLoadingRetailers,
        isFetchingNextPage,
        hasNextPage,
        fetchNextPage,
        claimState,
        currentCryptoSymbol,
        claimDisplay,
        claimAmount,
        minimumClaimThreshold,
        totalEstimatedUsd,
        walletAddress,
        walletName,
        walletEmoji,
        claimExplorerLink,
        handleOpenClaim,
        handleCloseClaim,
        handleConfirmClaim,
        handleTryAgain,
        pairOpen,
        handleOpenPair,
        handleClosePair,
    } = useHomePage()

    // Decide what occupies the tabs-row slot. Priority: open input >
    // committed search chip > category chip > full categories row.
    const renderFilterRow = () => {
        if (searchOpen) {
            return (
                <MobileSearchBar
                    value={searchTyping}
                    onChange={setSearchTyping}
                    onClose={handleCloseSearch}
                    suggestions={suggestions}
                    onSelectSuggestion={handleSelectSuggestion}
                    showDropdown={showDropdown}
                    showNoResults={showNoResults}
                />
            )
        }
        if (searchChip) {
            return <MobileFilterChip label={searchChip} onClear={handleClearSearchChip} />
        }
        if (category) {
            return <MobileFilterChip label={category.name} onClear={() => setCategory(null)} />
        }
        return (
            <MobileCategories
                categories={categories}
                selectedId={null}
                isLoading={isLoadingCategories}
                onSelect={setCategory}
                onSearchClick={() => setSearchOpen(true)}
            />
        )
    }

    return (
        <div className={styles.root} data-testid="mobile-home">
            <header className={styles.header}>
                <h1 className={styles.title}>{labels.title}</h1>
                <AccountMenu mobile />
            </header>
            <main className={styles.content}>
                <MobileDashboard
                    mode={mode}
                    onModeChange={setMode}
                    onClaim={handleOpenClaim}
                    onPairWallet={handleOpenPair}
                />
                {mode === 'coupons' ? (
                    <>
                        {couponsIframeSrc ? (
                            <iframe
                                className={styles.couponsFrame}
                                src={couponsIframeSrc}
                                title={labels.coupons}
                            />
                        ) : (
                            <div
                                className={`${styles.couponsFrame} ${styles.couponsSkeleton}`}
                                aria-hidden="true"
                            />
                        )}
                        {/* In cashback mode the retailer list ends with it. */}
                        <MobileLegalBar />
                    </>
                ) : (
                    <>
                        {renderFilterRow()}
                        <MobileCardsList
                            retailers={retailers}
                            metadata={metadata}
                            isLoading={isLoadingRetailers}
                            isFetchingNextPage={isFetchingNextPage}
                            hasNextPage={Boolean(hasNextPage)}
                            onFetchNextPage={fetchNextPage}
                            isSearching={isSearching}
                        />
                    </>
                )}
            </main>
            <MobileClaimModal
                state={claimState}
                tokenSymbol={currentCryptoSymbol}
                tokenAmountDisplay={claimDisplay}
                tokenAmount={claimAmount}
                minimumClaimThreshold={minimumClaimThreshold}
                totalEstimatedUsd={totalEstimatedUsd}
                walletAddress={walletAddress}
                walletName={walletName}
                walletEmoji={walletEmoji}
                explorerLink={claimExplorerLink}
                onClose={handleCloseClaim}
                onConfirm={handleConfirmClaim}
                onTryAgain={handleTryAgain}
            />
            <MobilePairWalletModal open={pairOpen} onClose={handleClosePair} />
        </div>
    )
}

export default MobileHome
