import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useRouteLoaderData } from 'react-router-dom'
import { useAnalytics } from '../../hooks/useAnalytics'
import { useWalletAddress } from '../../hooks/useWalletAddress'
import { isMobileDevice } from '../../utils/isMobileDevice'

// A page cannot tell whether an app is installed: still being here this long
// after the tap is the only sign that it did not open.
const NOT_OPENED_AFTER_MS = 2000

/**
 * State and labels of the "open in the app" screen: which way in to offer (a
 * button on a phone, a QR code on a computer), and the download link that shows
 * up once the button seems not to have worked.
 */
export const useOpenInApp = ({ appName, appLink, asksToConfirm }: OpenInAppInfo) => {
    const { t } = useTranslation()
    // This screen replaces the whole page, so the legal links live on it too
    const { bringTou, privacy, cryptoSymbols } = useRouteLoaderData('root') as LoaderData
    const { sendAnalyticsEvent } = useAnalytics()
    const { entrySource } = useWalletAddress()
    const [onPhone] = useState(isMobileDevice)
    const [tapped, setTapped] = useState(false)
    const [showDownload, setShowDownload] = useState(false)

    useEffect(() => {
        if (!tapped) return
        const timer = setTimeout(() => setShowDownload(true), NOT_OPENED_AFTER_MS)
        return () => clearTimeout(timer)
    }, [tapped])

    const onOpen = () => {
        setTapped(true)
        void sendAnalyticsEvent('open_in_app_click', { category: 'user_action', action: 'click', entrySource })
    }
    const onDownload = () => {
        void sendAnalyticsEvent('open_in_app_download', { category: 'user_action', action: 'click', entrySource })
    }

    return {
        onDownload,
        // With no link there is nothing to scan or tap: only the text and the download
        showCode: !onPhone && Boolean(appLink),
        onOpen,
        showDownload: showDownload || !appLink,
        privacy,
        bringTou,
        labels: {
            title: t('openInAppTitle', 'Open Rewards in the {{appName}} app', { appName }),
            text: t('openInAppText', 'Shop online with any card. Earn rewards in {{symbol}}.', { symbol: cryptoSymbols?.[0] ?? '' }),
            confirm: asksToConfirm && appLink
                ? t('openInAppConfirm', '{{appName}} will ask you to confirm. Tap Confirm to continue.', { appName })
                : null,
            button: t('openInAppButton', 'Open in {{appName}} app', { appName }),
            download: appLink
                ? t('openInAppDownload', "Didn't open? Download {{appName}}", { appName })
                : t('openInAppDownloadOnly', 'Download {{appName}}', { appName }),
            scanTitle: t('openInAppScanTitle', 'Continue on your phone'),
            scanText: t('openInAppScanText', 'Rewards opens in the {{appName}} app.', { appName }),
            steps: [
                t('openInAppScanStep', "Scan this QR code with your phone's camera"),
                ...(asksToConfirm ? [t('openInAppConfirmStep', 'When {{appName}} asks you to confirm, tap Confirm', { appName })] : []),
                t('openInAppInstallStep', 'No app yet? Install it, then scan the code again'),
            ],
            qrCode: t('openInAppQrCode', 'QR code that opens Rewards in the {{appName}} app', { appName }),
            codeLink: t('openInAppCodeLink', 'Open the link in this QR code'),
            privacy: t('privacy', 'Privacy'),
            termsOfUse: t('termsOfUse', 'Terms of Use'),
        },
    }
}
