import { Suspense, lazy } from 'react'
import Icon from '../Icon/Icon'
import styles from './styles.module.css'
import { useOpenInApp } from './useOpenInApp'

// Only a computer outside the app needs it: not part of everyone's bundle
const QRCodeSVG = lazy(() => import('qrcode.react').then(({ QRCodeSVG }) => ({ default: QRCodeSVG })))

/**
 * The whole page for a platform that works only inside its own mobile app, when
 * it is opened outside it: a phone gets a button that opens the app, a computer
 * a QR code to scan with the phone. One view for both layouts, since the device
 * decides and not the width.
 */
const OpenInApp = (props: OpenInAppInfo) => {
    const { appLink, downloadUrl } = props
    const { showCode, onOpen, onDownload, showDownload, privacy, bringTou, labels } = useOpenInApp(props)

    return (
        <div className={styles.page}>
            {!showCode ? (
                <main className={styles.phone}>
                    <div className={styles.intro}>
                        <div className={styles.tile}>
                            <Icon name="app-logo.svg" fallbackName="wallet.svg" className={styles.logo} alt="" />
                        </div>
                        <h1 className={styles.title}>{labels.title}</h1>
                        <p className={styles.text}>{labels.text}</p>
                        {labels.confirm && <p className={styles.note}>{labels.confirm}</p>}
                    </div>
                    <div className={styles.actions}>
                        {/* A new tab, as when the QR code is scanned: this page
                            stays, with the download link for whoever comes back */}
                        {appLink && (
                            <a id="open-in-app-btn" className={styles.button} href={appLink} target="_blank" rel="noopener noreferrer" onClick={onOpen}>
                                {labels.button}
                            </a>
                        )}
                        {/* Always there, so its text is announced when it shows up and nothing moves */}
                        <div className={styles.fallback} role="status">
                            {showDownload && downloadUrl && (
                                <a id="open-in-app-download" className={styles.download} href={downloadUrl} target="_blank" rel="noopener noreferrer" onClick={onDownload}>
                                    {labels.download}
                                </a>
                            )}
                        </div>
                    </div>
                </main>
            ) : (
                <main className={styles.computer}>
                    <div className={styles.card}>
                        <div className={styles.qr}>
                            <Suspense fallback={null}>
                                <QRCodeSVG value={appLink!} level="L" title={labels.qrCode} className={styles.code} />
                            </Suspense>
                        </div>
                        <div className={styles.guide}>
                            <h1 className={styles.scanTitle}>{labels.scanTitle}</h1>
                            <p className={styles.text}>{labels.scanText}</p>
                            <ol className={styles.steps}>
                                {labels.steps.map((step) => <li key={step} className={styles.step}><span>{step}</span></li>)}
                            </ol>
                            {/* For whoever cannot scan: seen when reached with the keyboard */}
                            <a id="open-in-app-code-link" className={styles.codeLink} href={appLink} target="_blank" rel="noopener noreferrer" onClick={onOpen}>
                                {labels.codeLink}
                            </a>
                        </div>
                    </div>
                </main>
            )}
            {(privacy || bringTou) && (
                <footer className={styles.legal}>
                    {privacy && <a href={privacy} target="_blank" rel="noreferrer" className={styles.legalLink}>{labels.privacy}</a>}
                    {bringTou && <a href={bringTou} target="_blank" rel="noreferrer" className={styles.legalLink}>{labels.termsOfUse}</a>}
                </footer>
            )}
        </div>
    )
}

export default OpenInApp
