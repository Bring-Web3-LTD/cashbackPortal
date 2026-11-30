/**
 * Desktop dialog shell: the dimmed overlay, the card and its close button.
 * Pure UI — logic in useModal.
 */
import styles from './styles.module.css'
import { ReactNode } from "react"
import Icon from '../Icon/Icon'
import { useModal } from './useModal'


interface Props {
    children: ReactNode
    open: boolean
    /** The dialog's accessible name: the title it shows. */
    label: string
    style?: { [key: string]: string }
    className?: string
    contentClassName?: string
    closeBtnClassName?: string
    xMarkPath?: string
    showCloseBtn?: boolean
    closeFn: () => void
}

const Modal = ({ children, label, style, className, contentClassName, closeBtnClassName, open, closeFn, xMarkPath = 'x-mark.svg', showCloseBtn = true }: Props) => {
    const { dialogRef, closePopup, handleOverlayClick, labels } = useModal({ open, closeFn })

    if (!open) return null

    return (
        <div
            id="modal-overlay"
            style={style}
            className={[styles.overlay, className].filter(Boolean).join(' ')}
            onClick={handleOverlayClick}
        >
            <div
                id="modal-content"
                ref={dialogRef}
                role="dialog"
                aria-modal="true"
                aria-label={label}
                tabIndex={-1}
                className={[styles.modal, contentClassName].filter(Boolean).join(' ')}
            >
                {showCloseBtn ?
                    <button
                        id="modal-close-btn"
                        type="button"
                        className={[styles.close_btn, closeBtnClassName].filter(Boolean).join(' ')}
                        aria-label={labels.close}
                        onClick={closePopup}
                    >
                        <Icon
                            width={20}
                            height={20}
                            name={xMarkPath}
                            fallbackName="x-mark.svg"
                            alt=""
                        />
                    </button> : null}
                {children}
            </div>
        </div>
    )
}

export default Modal
