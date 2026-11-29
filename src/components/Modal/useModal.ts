/**
 * State and effects for the desktop Modal shell: closing (button, overlay,
 * Escape, host message), the host page's open / closed notices, the scroll
 * lock, and keeping keyboard focus inside the dialog.
 */
import { MouseEvent, useCallback, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import message from '../../utils/message'
import { useDialogFocus } from '../../hooks/useDialogFocus'

interface Options {
    open: boolean
    closeFn: () => void
}

export const useModal = ({ open, closeFn }: Options) => {
    const { t } = useTranslation()

    const closePopup = useCallback(() => {
        closeFn()
        message({ action: 'POPUP_CLOSED' })
    }, [closeFn])

    const handleOverlayClick = useCallback((e: MouseEvent<HTMLDivElement>) => {
        if (e.target === e.currentTarget) {
            closePopup()
        }
    }, [closePopup])

    const dialogRef = useDialogFocus<HTMLDivElement>({ open, onEscape: closePopup })

    useEffect(() => {
        const handleMessage = (event: MessageEvent) => {
            if (event.data?.action === 'CLOSE_POPUP') {
                closePopup()
                message({ action: 'POPUP_CLOSED' })
            }
        }

        if (open) {
            const overlayBgColor = getComputedStyle(document.documentElement).getPropertyValue('--modal-overlay-bg')
            message({ action: 'POPUP_OPENED', overlayBgColor })
            document.body.classList.add('no_scroll')
            window.addEventListener('message', handleMessage)
        }
        return () => {
            document.body.classList.remove('no_scroll')
            window.removeEventListener('message', handleMessage)
        }
    }, [open, closePopup])

    return {
        dialogRef,
        closePopup,
        handleOverlayClick,
        labels: { close: t('close', 'Close') },
    }
}
