/**
 * Logic hook for the connect-wallet modal. Owns the two messages it posts to
 * the host and resolves the labels — so the view is pure UI.
 *
 * With `install` (the CAB, where the extension never answered) there is no
 * wallet to connect: the modal asks the user to install the extension
 * instead, since without it the portal gets no userId.
 */
import { useRouteLoaderData } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import message from '../../../utils/message'

interface Args {
    closeFn: () => void
    onConnect?: () => void
    install?: boolean
}

/** Chrome adds the extension only to pages loaded after the install, so once
 *  the user comes back from the store the page has to load again. Not this
 *  iframe alone: its token is short-lived and long expired by then, so the
 *  host reloads the whole page and with it gets a fresh one. */
const reloadOnReturn = () => {
    const onVisible = () => {
        if (document.visibilityState !== 'visible') return
        document.removeEventListener('visibilitychange', onVisible)
        message({ action: 'RELOAD' })
    }
    document.addEventListener('visibilitychange', onVisible)
}

export const useLoginModal = ({ closeFn, onConnect, install }: Args) => {
    const { t } = useTranslation()
    const { chromeStoreUrl } = useRouteLoaderData('root') as LoaderData

    return {
        onClose: () => {
            message({ action: 'POPUP_CLOSED' })
            closeFn()
        },
        /** Install mode: the store page the button links to. Without one
         *  there is nothing to install from and the button only closes. */
        storeUrl: install ? chromeStoreUrl : undefined,
        /** The store link was followed: wait for the user to come back. */
        onInstall: () => {
            reloadOnReturn()
            message({ action: 'POPUP_CLOSED' })
            closeFn()
        },
        promptLogin: () => {
            if (install) {
                message({ action: 'POPUP_CLOSED' })
                closeFn()
                return
            }
            message({ action: 'LOGIN' })
            onConnect?.()
            closeFn()
        },
        labels: install
            ? {
                title: t('installExtensionTitle', 'Install the extension to get started'),
                subtitle: t('installExtensionHint', 'It takes a few seconds to unlock cashback on this portal'),
                connect: t('installExtensionBtn', 'Install'),
            }
            : {
                title: t('connectYourWallet'),
                subtitle: t('connectWalletHint'),
                connect: t('connect'),
            },
    }
}
