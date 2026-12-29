/** Mobile claim flow modal (confirm / minimum / processing / success /
 * failure / instructions / comingSoon). Pure UI — logic in useClaimModal. */
import { createPortal } from 'react-dom'
import Icon from '../Icon/Icon'
import InfoIcon from '../InfoIcon/InfoIcon'
import { tokenIcon } from '../../utils/tokenIcon'
import { useClaimModal, ClaimModalProps } from './useClaimModal'
import styles from './styles.mobile.module.css'

/** "Show in explorer" link. Default + hover icons are per-platform assets;
 *  CSS toggles their opacity on hover (platforms without the hover asset fall
 *  back to the default icon). */
const ExplorerLink = ({ href, label }: { href: string; label: string }) => (
    <a href={href} target="_blank" rel="noreferrer" className={styles.successExplorer}>
        {label}
        <span className={styles.explorerIcon}>
            <Icon
                name="open-website.svg"
                className={`${styles.explorerIconImg} ${styles.explorerIconDefault}`}
                alt=""
            />
            <Icon
                name="open-website-active.svg"
                fallbackName="open-website.svg"
                className={`${styles.explorerIconImg} ${styles.explorerIconActive}`}
                alt=""
            />
        </span>
    </a>
)

const ClaimModal = (props: ClaimModalProps) => {
    const {
        state,
        tokenSymbol,
        tokenAmountDisplay,
        minimumClaimThreshold,
        walletEmoji,
        explorerLink,
        onClose,
        onConfirm,
        onTryAgain,
    } = props
    const {
        labels,
        claimSteps,
        open,
        dialogRef,
        cryptoToken,
        emojiFailed,
        onEmojiError,
        signedAmount,
        shortAddress,
        title,
        downloadUrl,
    } = useClaimModal(props)
    const token = tokenIcon(tokenSymbol)

    if (!open) return null

    return createPortal(
        <div
            className={styles.backdrop}
            onClick={onClose}
        >
            <section
                ref={dialogRef}
                tabIndex={-1}
                className={`${styles.panel} ${state === 'instructions' || state === 'comingSoon' ? styles.panelSheet : ''}`}
                role="dialog"
                aria-modal="true"
                aria-labelledby="mobile-claim-modal-title"
                onClick={(e) => e.stopPropagation()}
            >
                    {(state === 'instructions' || state === 'comingSoon') && (
                        <header className={styles.sheetHeader}>
                            <span className={styles.sheetHeaderSpacer} aria-hidden="true" />
                            <h2 id="mobile-claim-modal-title" className={styles.sheetHeaderTitle}>
                                {title}
                            </h2>
                            {/* The coming-soon sheet is drawn without an X
                                (Figma 3214:9281): Got It and the backdrop close it. */}
                            {state === 'instructions' ? (
                                <button
                                    type="button"
                                    className={styles.sheetHeaderClose}
                                    aria-label={labels.close}
                                    onClick={onClose}
                                >
                                    <Icon name="x-close.svg" className={styles.sheetHeaderCloseIcon} alt="" />
                                </button>
                            ) : (
                                <span className={styles.sheetHeaderSpacer} aria-hidden="true" />
                            )}
                        </header>
                    )}

                    {/* noClaim platform: claiming is coming soon, nothing to
                        start (Figma 3214:9279). */}
                    {state === 'comingSoon' && (
                        <>
                            <div className={styles.comingSoonBody}>
                                <div className={styles.failureIconWrap}>
                                    <Icon name="coming-soon.svg" className={styles.comingSoonIcon} alt="" />
                                </div>
                                <div className={styles.failureText}>
                                    <h3 className={styles.failureTitle}>{labels.comingSoonTitle}</h3>
                                    <p className={`${styles.failureMsg} ${styles.comingSoonMsg}`}>{labels.comingSoonMsg}</p>
                                </div>
                            </div>
                            <footer className={styles.comingSoonFooter}>
                                <button type="button" className={styles.btnPrimaryWide} onClick={onClose}>
                                    {labels.noClaimBtn}
                                </button>
                            </footer>
                        </>
                    )}

                    {state === 'instructions' && (
                        <>
                            <div className={styles.instructionsBody}>
                                <div className={styles.balanceCard}>
                                    <div className={styles.balanceTop}>
                                        <div className={styles.cardHeader}>
                                            <span className={styles.walletBadge}>
                                                <Icon name="wallet-badge.svg" className={styles.walletBadgeIcon} alt="" />
                                            </span>
                                            <span className={styles.claimNowBadge}>{labels.claimNow}</span>
                                        </div>
                                        <div className={styles.balanceSection}>
                                            <p className={styles.balanceLabel}>{labels.yourBalance}</p>
                                            <div className={styles.balanceGroup}>
                                                <div className={styles.heroRow}>
                                                    <p className={styles.heroAmount}>
                                                        {tokenAmountDisplay} {tokenSymbol}
                                                    </p>
                                                    <span className={styles.sparkle}>
                                                        <Icon name="sparkle.svg" className={styles.sparkleIcon} alt="" />
                                                    </span>
                                                </div>
                                                <p className={styles.currentValue}>{labels.currentValue}</p>
                                            </div>
                                        </div>
                                    </div>

                                    <span className={styles.cardDivider} aria-hidden="true" />

                                    <div className={styles.stepsBlock}>
                                        <p className={styles.stepsTitle}>{labels.claimYourToken}</p>
                                        <ol className={styles.stepsList}>
                                            {claimSteps.map((step, i) => (
                                                <li key={step} className={styles.step}>
                                                    <span className={styles.stepNumber}>{i + 1}</span>
                                                    <span className={styles.stepTitle}>{step}</span>
                                                </li>
                                            ))}
                                        </ol>
                                        {downloadUrl && (
                                            <a
                                                href={downloadUrl}
                                                target="_blank"
                                                rel="noreferrer"
                                                className={styles.downloadBtn}
                                            >
                                                {labels.downloadWallet}
                                            </a>
                                        )}
                                    </div>
                                </div>
                            </div>
                        </>
                    )}

                    {(state === 'confirm' || state === 'minimum' || state === 'success' || state === 'failure' || state === 'processing') && (
                        <header className={styles.header}>
                            <span className={styles.headerSpacer} aria-hidden="true" />
                            <h2 id="mobile-claim-modal-title" className={styles.headerTitle}>
                                {title}
                            </h2>
                            {state === 'minimum' ? (
                                <button
                                    type="button"
                                    className={styles.headerClose}
                                    aria-label={labels.close}
                                    onClick={onClose}
                                >
                                    <Icon name="x-mark.svg" alt="" />
                                </button>
                            ) : (
                                <span className={styles.headerSpacer} aria-hidden="true" />
                            )}
                        </header>
                    )}

                    {state === 'confirm' && (
                        <>
                            <div className={styles.body}>
                                <p className={styles.intro}>
                                    {labels.claimIntro}
                                </p>

                                <div className={styles.rowPrimary}>
                                    <span className={styles.rowLeft}>
                                        {cryptoToken && (
                                            <span className={styles.coinIcon}>
                                                {/* The bundled symbol first: the backend leaves some icons empty (USDC on Solana). */}
                                                <img src={token?.src || cryptoToken.icon} style={{ clipPath: token?.clipPath }} alt={cryptoToken.name} />
                                            </span>
                                        )}
                                        <span className={styles.rowLabel}>{cryptoToken?.name || tokenSymbol}</span>
                                    </span>
                                    <span className={styles.rowRight}>
                                        <span className={styles.amountPositive}>
                                            {signedAmount}
                                        </span>
                                        <span className={styles.badge}>{tokenSymbol}</span>
                                    </span>
                                </div>

                                <div className={styles.rowSecondary}>
                                    <span className={styles.rowLeft}>
                                        {(walletEmoji && !emojiFailed) && (
                                            <span className={styles.walletEmoji} aria-hidden="true">
                                                <img src={walletEmoji} alt="" onError={onEmojiError} />
                                            </span>
                                        )}
                                        <span className={styles.rowLabel}>
                                            {labels.walletDisplay}
                                        </span>
                                    </span>
                                    <span className={styles.valueMuted}>{shortAddress}</span>
                                </div>

                                <div className={styles.rowSecondary}>
                                    <span className={styles.rowLabel}>{labels.networkFee}</span>
                                    <span className={styles.valueMuted}>{labels.networkFeeWaived}</span>
                                </div>

                                <div className={styles.rowSecondary}>
                                    <span className={styles.rowLabel}>{labels.minimalAmountClaim}</span>
                                    <span className={styles.valueMuted}>{`${minimumClaimThreshold} ${tokenSymbol}`.trim()}</span>
                                </div>
                            </div>

                            <footer className={styles.footerTwoButtons}>
                                <button type="button" className={styles.btnSecondary} onClick={onClose}>
                                    {labels.close}
                                </button>
                                <button type="button" className={styles.btnPrimary} onClick={onConfirm}>
                                    {labels.confirm}
                                </button>
                            </footer>

                        </>
                    )}

                    {state === 'minimum' && (
                        <>
                            <div className={styles.minimumBody}>
                                <div className={styles.minimumText}>
                                    <h3 className={styles.minimumTitle}>
                                        {labels.minimumOnWayTitle}
                                    </h3>
                                    {/* A platform may collapse this to a single
                                        line — an empty string means "not part
                                        of this platform's copy", not a blank
                                        paragraph holding a line-height. */}
                                    {labels.minimumOnWayMsg1 ? (
                                        <p className={styles.minimumPara}>
                                            {labels.minimumOnWayMsg1}
                                        </p>
                                    ) : null}
                                    {labels.minimumOnWayMsg2 ? (
                                        <p className={styles.minimumPara}>
                                            {labels.minimumOnWayMsg2}
                                        </p>
                                    ) : null}
                                    {labels.minimumKeepShopping ? (
                                        <p className={styles.minimumHint}>
                                            {labels.minimumKeepShopping}
                                        </p>
                                    ) : null}
                                </div>
                            </div>
                            <footer className={styles.footerOneButton}>
                                <button type="button" className={styles.btnSecondaryWide} onClick={onClose}>
                                    {labels.close}
                                </button>
                            </footer>
                        </>
                    )}

                    {state === 'processing' && (
                        <div className={styles.failureBody}>
                            <div className={styles.failureIconWrap}>
                                <span className={styles.spinnerCircle}>
                                    <span className={styles.spinner} aria-hidden="true" />
                                </span>
                            </div>
                            <div className={styles.failureText}>
                                <h3 className={styles.failureTitle}>{labels.claiming}</h3>
                                <p className={styles.failureMsg}>
                                    {labels.claimProcessingMsg}
                                    <br />
                                    {labels.claimProcessingMsg2}
                                </p>
                                {explorerLink ? (
                                    <ExplorerLink href={explorerLink} label={labels.showInExplorer} />
                                ) : null}
                            </div>
                        </div>
                    )}

                    {state === 'success' && (
                        <>
                            <div className={styles.successBody}>
                                <div className={styles.successDesign}>
                                    <span className={styles.successGlow} aria-hidden="true">
                                        <Icon name="success-glow.svg" alt="" />
                                    </span>
                                    <span className={`${styles.successStar} ${styles.successStar1}`} aria-hidden="true">
                                        <Icon name="star-9454.svg" alt="" />
                                    </span>
                                    <span className={`${styles.successStar} ${styles.successStar2}`} aria-hidden="true">
                                        <Icon name="star-9458.svg" alt="" />
                                    </span>
                                    <span className={`${styles.successStar} ${styles.successStar3}`} aria-hidden="true">
                                        <Icon name="star-9459.svg" alt="" />
                                    </span>
                                    <span className={`${styles.successStar} ${styles.successStar4}`} aria-hidden="true">
                                        <Icon name="star-9460.svg" alt="" />
                                    </span>
                                    <span className={`${styles.successStar} ${styles.successStar5}`} aria-hidden="true">
                                        <Icon name="star-9461.svg" alt="" />
                                    </span>
                                    <span className={`${styles.successStar} ${styles.successStar6}`} aria-hidden="true">
                                        <Icon name="star-9462.svg" alt="" />
                                    </span>
                                    <h3 className={styles.successAmount}>
                                        {tokenAmountDisplay} {tokenSymbol}
                                    </h3>
                                </div>
                                <span className={styles.successGlowLine} aria-hidden="true">
                                    <Icon name="success-glow-line.svg" alt="" />
                                </span>
                                <div className={styles.successText}>
                                    <h4 className={styles.successTitle}>{labels.rewardClaimedTitle}</h4>
                                    <p className={styles.successMsg}>
                                        {labels.rewardClaimedMsg}
                                    </p>
                                    {explorerLink ? (
                                        <ExplorerLink href={explorerLink} label={labels.showInExplorer} />
                                    ) : null}
                                </div>
                            </div>
                            <footer className={styles.footerOneButton}>
                                <button type="button" className={styles.btnSecondaryWide} onClick={onClose}>
                                    {labels.close}
                                </button>
                            </footer>
                        </>
                    )}

                    {state === 'failure' && (
                        <>
                            <div className={styles.failureBody}>
                                <div className={styles.failureIconWrap}>
                                    <span className={styles.failureCircle}>
                                        <InfoIcon />
                                    </span>
                                </div>
                                <div className={styles.failureText}>
                                    <h3 className={styles.failureTitle}>{labels.claimFailedTitle}</h3>
                                    <p className={styles.failureMsg}>
                                        {labels.claimFailedMsg}
                                    </p>
                                    {explorerLink ? (
                                        <ExplorerLink href={explorerLink} label={labels.showInExplorer} />
                                    ) : null}
                                </div>
                            </div>
                            {/* Figma 278:5071 — a single full-width accent CTA. */}
                            <footer className={styles.footerOneButton}>
                                <button type="button" className={styles.btnPrimaryWide} onClick={onTryAgain}>
                                    {labels.tryAgain}
                                </button>
                            </footer>
                        </>
                    )}
            </section>
        </div>,
        document.body,
    )
}

export default ClaimModal
