import styles from './styles.module.css'
import Modal from '../../Modal/Modal'
import { ComponentProps } from 'react'
import Icon from '../../Icon/Icon'
import { useLoginModal } from './useLoginModal'

interface Props extends Omit<ComponentProps<typeof Modal>, 'children' | 'label'> {
    backgroundColor?: string | undefined,
    /** Fired only when the user hits "connect" — not when the modal is dismissed. */
    onConnect?: () => void,
    /** CAB with no extension: ask to install it instead of connecting a wallet. */
    install?: boolean,
}

const shellOverrides = {
    '--custom-modal-bg': 'var(--modal-popup-frame-bg, var(--modal-bg))',
    '--custom-modal-radius': 'var(--modal-popup-radius, var(--modal-radius))',
}

const LoginModal = ({
    open,
    closeFn,
    onConnect,
    install,
}: Props) => {

    const { onClose, promptLogin, storeUrl, onInstall, labels } = useLoginModal({ closeFn, onConnect, install })

    return (
        <Modal
            open={open}
            label={labels.title}
            closeFn={onClose}
            className={styles.overlay}
            contentClassName={styles.shell}
            closeBtnClassName={styles.close}
            style={shellOverrides}
        >
            <div className={styles.header} />
            <div className={styles.content}>
                <div className={styles.icon_area}>
                    <div className={styles.icon}>
                        <Icon className={styles.icon_img} name={install ? 'download.svg' : 'wallet.svg'} alt="" />
                    </div>
                </div>
                <div className={styles.paragraph}>
                    <div className={styles.title}>{labels.title}</div>
                    <div className={styles.subtitle}>{labels.subtitle}</div>
                </div>
            </div>
            <div className={styles.footer}>
                {/* A link, not window.open: a click on it is never blocked, and
                    a new top-level tab because the portal runs in an iframe. */}
                {storeUrl ? (
                    <a
                        id="login-modal-install-btn"
                        className={styles.btn}
                        href={storeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={onInstall}
                    >{labels.connect}</a>
                ) : (
                    <button id="login-modal-btn" className={styles.btn} onClick={promptLogin}>{labels.connect}</button>
                )}
            </div>
        </Modal>
    )
}

export default LoginModal